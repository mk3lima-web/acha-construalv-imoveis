-- Record only the rule revision at intake. Never duplicate agents' contact details in a lead.
alter table imoveis_web.contatos add column versao_rota integer;
create function imoveis_web.fixar_rota() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  select max(r.versao) into new.versao_rota from imoveis_web.rotas r
    where r.imovel=new.property_id;
  return new;
end $$;
revoke all on function imoveis_web.fixar_rota() from public,anon,authenticated;
create trigger trg_fixar_rota before insert on imoveis_web.contatos
  for each row execute function imoveis_web.fixar_rota();

-- The CRM reserves "Locação · Cidade/UF" for automatic rental routing.
-- Generic sectors may still be shared by deliberate selection on both sites.
create function imoveis_web.setor_permitido(marca text, setor text) returns boolean
language sql stable set search_path='' as $$
  select setor is null or exists (
    select from public.attendant_sectors s
    where s.organization_id='bccce3d7-9537-48a6-bb6c-60cafd9dcf35'
      and s.id::text=setor
      and (marca='construalv' or lower(trim(s.name)) not like 'locação · %')
  )
$$;
revoke all on function imoveis_web.setor_permitido(text,text) from public,anon,authenticated;

do $migration$
declare
  definition text := pg_get_functiondef('public.imoveis_site(text,jsonb)'::regprocedure);
  gate text := 'or not exists(select from imoveis_web.candidatos(r.value))';
begin
  if strpos(definition,gate)=0 then raise exception 'Unexpected routing validation'; end if;
  execute replace(definition,gate,
    'or not imoveis_web.setor_permitido(r.key,r.value->>''sector'') '||gate);
end $migration$;

-- Replace only the site-owned adapter. The CRM city and portfolio triggers keep their order.
create or replace function imoveis_web.rotear() returns trigger
language plpgsql security definer set search_path='' as $$
<<rotear>>
declare
  pedido imoveis_web.contatos%rowtype;
  regra jsonb;
  revisao int;
  escolhido uuid;
  motivo text := 'padrão';
  aviso_id uuid;
begin
  -- The signed, stored submission is authoritative. Ignore arbitrary webhook fields.
  select * into pedido from imoveis_web.contatos c where c.id=new.external_id
    and c.status='sending'
    and imoveis_web.canal(c.brand)=new.webhook_source_id
    and new.pipeline_id=case c.brand when 'acha' then '9d8ced60-c7df-44f8-9896-a2cb01857cc5'::uuid
      else '04dca73a-b393-4d85-973a-d200274668a0'::uuid end;
  if not found then return new; end if;

  if tg_when='AFTER' then
    -- Observe the final owner after city and portfolio triggers. Never alert a different person.
    select d.escolhido,d.motivo into escolhido,motivo from imoveis_web.distribuicao d where d.negocio=new.id;
    if not found then return new; end if;
    -- A city selection is made after our BEFORE trigger. Require its exact sector,
    -- a current eligible member, and no previous owner or portfolio fallback.
    if pedido.brand='construalv' and escolhido is null and motivo<>'responsável anterior'
      and new.owner_user_id is not null and new.owner_agent_id is null
      and not ('Triagem de locação'=any(coalesce(new.tags,'{}'::text[])))
      and exists (
        select from public.attendant_sectors s
        join public.attendant_sector_members sm on sm.sector_id=s.id and sm.organization_id=s.organization_id
        join imoveis_web.integrantes i on i.id=sm.user_id
        where s.organization_id=new.organization_id and sm.user_id=new.owner_user_id
          and lower(trim(s.name))=lower(new.custom_fields->>'setor_atendimento')
          and new.custom_fields->>'setor_atendimento' like 'Locação · %'
      ) then
      escolhido := new.owner_user_id;
      motivo := case when motivo='padrão' then 'setor da cidade' else motivo||' · setor da cidade' end;
    elsif motivo='padrão' and new.owner_user_id is null and new.owner_agent_id is null then
      motivo := case pedido.brand when 'construalv' then 'triagem de locação' else 'aguarda atribuição' end;
    end if;
    if escolhido=new.owner_user_id then
      insert into public.agent_inbox_items(organization_id,para_user_id,kind,severity,title,body,ref_kind,ref_id)
      values (new.organization_id,escolhido,'other','info',
        case pedido.brand when 'acha' then 'Acha Seu Imóvel · Novo interesse em compra'
          else 'Construalv · Novo interesse em locação' end,
        case when pedido.property_id is null then 'Abra o negócio para atender a solicitação do site.'
          else 'Abra o negócio para atender a solicitação do imóvel '||pedido.property_id||'.' end,
        'lead',new.id)
      returning id into aviso_id;
    end if;
    update imoveis_web.distribuicao as d set responsavel=new.owner_user_id,aviso=aviso_id,
      escolhido=rotear.escolhido,motivo=rotear.motivo where d.negocio=new.id;
    return new;
  end if;

  select r.regras->pedido.brand,r.versao into regra,revisao from imoveis_web.rotas r
    where r.imovel=pedido.property_id and r.versao=pedido.versao_rota;
  if new.owner_user_id is not null or new.owner_agent_id is not null then
    motivo := 'responsável anterior';
  elsif regra is not null then
    if not exists(select from imoveis_web.imoveis i where i.id=pedido.property_id
      and i.dados->>'status'='published' and (i.dados->'brands') ? pedido.brand
      and btrim(i.dados->>'city')<>'' and i.dados->>'state' ~ '^[A-Z]{2}$') then
      motivo := 'conferir anúncio e endereço';
    elsif not imoveis_web.setor_permitido(pedido.brand,regra->>'sector') then
      motivo := 'conferir setor e marca';
    else
      select id into escolhido from imoveis_web.candidatos(regra) id
        order by md5(new.id::text || id::text) limit 1;
      if escolhido is null then
        motivo := 'sem integrante ativo';
      else
        motivo := case when regra ? 'sector' then 'setor do imóvel' else 'equipe do imóvel' end;
        new.owner_user_id := escolhido;
        new.owner_kind := 'user';
        new.assigned_at := now();
      end if;
    end if;
    if escolhido is null then
      new.tags := array_append(new.tags,'Revisar atendimento do imóvel');
    end if;
  end if;
  insert into imoveis_web.distribuicao(contato,negocio,versao,escolhido,motivo)
    values(pedido.id,new.id,revisao,escolhido,motivo) on conflict do nothing;
  return new;
end $$;
