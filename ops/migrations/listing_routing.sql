-- Apply once, in one transaction after site.sql. Only the two site sources participate.
create view imoveis_web.integrantes as
select u.user_id as id, left(coalesce(nullif(trim(a.raw_user_meta_data->>'full_name'),''),
  nullif(trim(a.raw_user_meta_data->>'name'),''),a.email),120) as name,
  a.email, u.whatsapp_e164 as phone
from public.user_organizations u join auth.users a on a.id=u.user_id
join public.organizations o on o.id=u.organization_id
where o.id='bccce3d7-9537-48a6-bb6c-60cafd9dcf35' and o.status='active'
  and u.accepted_at is not null and u.revoked_at is null and not coalesce(u.provisional_until_handover,false)
  and u.role in ('admin','manager','agent') and a.deleted_at is null
  and (a.banned_until is null or a.banned_until < now());

-- Immutable versions, separate from public listing JSON. An empty object removes a binding.
create table imoveis_web.rotas (
  imovel text references imoveis_web.imoveis(id), versao int, regras jsonb not null,
  autor text not null, criado timestamptz not null default now(), primary key(imovel,versao)
);
create table imoveis_web.distribuicao (
  contato text primary key references imoveis_web.contatos(id) on delete cascade,
  negocio uuid unique not null, versao int, escolhido uuid, motivo text not null,
  responsavel uuid, aviso uuid, criado timestamptz not null default now()
);
alter table imoveis_web.rotas enable row level security;
alter table imoveis_web.distribuicao enable row level security;
revoke all on imoveis_web.integrantes, imoveis_web.rotas, imoveis_web.distribuicao from public,anon,authenticated;

create function imoveis_web.candidatos(regra jsonb) returns setof uuid
language sql stable set search_path='' as $$
  select i.id from imoveis_web.integrantes i
  where exists (select from jsonb_array_elements(regra->'members') m where m->>'id'=i.id::text)
     or exists (select from public.attendant_sector_members sm
       join public.attendant_sectors s on s.id=sm.sector_id and s.organization_id=sm.organization_id
       where sm.organization_id='bccce3d7-9537-48a6-bb6c-60cafd9dcf35'
       and s.id::text=regra->>'sector' and sm.user_id=i.id)
$$;

create function imoveis_web.rotear() returns trigger
language plpgsql security definer set search_path='' as $$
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
    and c.status='sending' and c.property_id is not null
    and imoveis_web.canal(c.brand)=new.webhook_source_id
    and new.pipeline_id=case c.brand when 'acha' then '9d8ced60-c7df-44f8-9896-a2cb01857cc5'::uuid
      else '04dca73a-b393-4d85-973a-d200274668a0'::uuid end;
  if not found then return new; end if;

  if tg_when='AFTER' then
    -- Observe the final owner after city and portfolio triggers. Never alert a different person.
    select d.escolhido into escolhido from imoveis_web.distribuicao d where d.negocio=new.id;
    if not found then return new; end if;
    if escolhido=new.owner_user_id then
      insert into public.agent_inbox_items(organization_id,para_user_id,kind,severity,title,body,ref_kind,ref_id)
      values (new.organization_id,escolhido,'other','info',
        case pedido.brand when 'acha' then 'Acha Seu Imóvel · Novo interesse em compra'
          else 'Construalv · Novo interesse em locação' end,
        'Abra o negócio para atender a solicitação do imóvel '||pedido.property_id||'.','lead',new.id)
      returning id into aviso_id;
    end if;
    update imoveis_web.distribuicao set responsavel=new.owner_user_id,aviso=aviso_id where negocio=new.id;
    return new;
  end if;

  select r.regras->pedido.brand,r.versao into regra,revisao from imoveis_web.rotas r
    where r.imovel=pedido.property_id order by r.versao desc limit 1;
  if new.owner_user_id is not null or new.owner_agent_id is not null then
    motivo := 'responsável anterior';
  elsif regra is not null then
    if not exists(select from imoveis_web.imoveis i where i.id=pedido.property_id
      and i.dados->>'status'='published' and (i.dados->'brands') ? pedido.brand
      and btrim(i.dados->>'city')<>'' and i.dados->>'state' ~ '^[A-Z]{2}$') then
      motivo := 'conferir anúncio e endereço';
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
revoke all on function imoveis_web.rotear(), imoveis_web.candidatos(jsonb) from public,anon,authenticated;

-- BEFORE triggers run alphabetically. City fallback and portfolio still run afterwards.
create trigger trg_acha_imovel before insert on public.crm_leads for each row
when (new.organization_id='bccce3d7-9537-48a6-bb6c-60cafd9dcf35' and new.source='webhook'
 and new.webhook_source_id in ('9c3ea2bb-796d-41b2-9613-c8e5311bdd02','7abf83eb-fbc1-4fe5-9e93-516670bd4439'))
execute function imoveis_web.rotear();
create trigger trg_acha_aviso after insert on public.crm_leads for each row
when (new.organization_id='bccce3d7-9537-48a6-bb6c-60cafd9dcf35' and new.source='webhook'
 and new.webhook_source_id in ('9c3ea2bb-796d-41b2-9613-c8e5311bdd02','7abf83eb-fbc1-4fe5-9e93-516670bd4439'))
execute function imoveis_web.rotear();

-- Keep the installed site key, session checks and the optimistic listing lock.
do $migration$
declare
  definition text := pg_get_functiondef('public.imoveis_site(text,jsonb)'::regprocedure);
  admin_gate text := '  if not ativo then return ''{"denied":true}''::jsonb; end if;';
  saved text := '    return coalesce(saida,''{"conflict":true}''::jsonb);';
  fields text := 'select id,brand,property_id,payload::text,attempts,created_at,';
begin
  if strpos(definition,admin_gate)=0 or strpos(definition,saved)<=strpos(definition,admin_gate)
    or strpos(definition,fields)=0 then raise exception 'Unrecognized imoveis_site'; end if;
  definition := replace(definition,admin_gate,admin_gate || $admin$
  if acao='routing' then
    return jsonb_build_object(
      'members',coalesce((select jsonb_agg(i order by i.name) from imoveis_web.integrantes i),'[]'),
      'sectors',coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'name',s.name,
        'size',(select count(*) from imoveis_web.candidatos(jsonb_build_object('sector',s.id)))) order by s.name)
        from public.attendant_sectors s where s.organization_id='bccce3d7-9537-48a6-bb6c-60cafd9dcf35'),'[]'),
      'rules',coalesce((select regras from imoveis_web.rotas where imovel=ident order by versao desc limit 1),'{}'));
  end if;
  if acao in ('create','update') and dados ? 'rules' then
    if exists(select from jsonb_each(dados->'rules') r where r.key not in ('acha','construalv')
      or not (doc->'brands' ? r.key)
      or not exists(select from imoveis_web.candidatos(r.value))
      or exists(select from jsonb_array_elements(r.value->'members') m
        where not exists(select from imoveis_web.integrantes i where i.id::text=m->>'id'))) then
      return '{"invalidRoute":true}'::jsonb;
    end if;
  end if;
$admin$);
  definition := replace(definition,saved,$save$
    if saida is not null then
      declare
        anterior jsonb;
        atual jsonb;
      begin
        select regras into anterior from imoveis_web.rotas where imovel=ident order by versao desc limit 1;
        select coalesce(jsonb_object_agg(key,value),'{}') into atual
          from jsonb_each(coalesce(dados->'rules',anterior,'{}'))
          where (doc->'brands') ? key and doc->>'description'<>'[deleted-listing:v1]';
        if atual<>coalesce(anterior,'{}') then
          insert into imoveis_web.rotas(imovel,versao,regras,autor)
            values (ident,(saida->>'version')::int,atual,email_sessao);
        end if;
      end;
    end if;
$save$ || saved);
  definition := replace(definition,fields,fields || $report$
        (select jsonb_build_object('reason',d.motivo,'owner',i.name,'alert',a.status)
          from imoveis_web.distribuicao d left join imoveis_web.integrantes i on i.id=d.responsavel
          left join public.agent_inbox_items a on a.id=d.aviso
          where d.contato=contatos.id) as routing,
$report$);
  execute definition;
end $migration$;
