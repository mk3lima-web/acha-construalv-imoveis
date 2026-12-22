-- After seller_inbox.sql. Interest belongs to a submission, never to an ad.
create function imoveis_web.interesse(p imoveis_web.contatos) returns text
language sql immutable set search_path='' as $$
  select case
    when p.payload->>'tipo_interesse'='visita' then 'Agendamento'
    when p.brand='construalv' then 'Locação'
    when p.payload->>'tipo_interesse'='venda' and p.property_id is null then 'Venda'
    else 'Compra' end
$$;

create function imoveis_web.titulo_aviso(p imoveis_web.contatos) returns text
language sql immutable set search_path='' as $$
  select imoveis_web.interesse(p)||' · '||
    coalesce(nullif(trim(p.payload->>'imovel_titulo'),''),p.property_id,'Contato geral')
$$;

-- Leave the original page, interest code and message in the immutable intake.
-- Deskcomm gets a readable interest and keeps the property in the description.
create function imoveis_web.etiquetas_interesse(p imoveis_web.contatos, anteriores text[], setor text)
returns text[] language sql immutable set search_path='' as $$
  select array_prepend(lower(imoveis_web.interesse(p)),array(
    select tag from unnest(anteriores) with ordinality as t(tag,ord)
    where tag is not null and lower(trim(tag)) not in
      ('compra','venda','locação','agendamento',rtrim(left(lower(imoveis_web.imovel_do_pedido(p)),40)))
      and tag <> 'Revisar atendimento do imóvel'
      and not (p.brand='construalv' and (tag in ('Aluguel','Triagem de locação')
        or (coalesce(setor,'') like 'Locação · %' and tag=setor)))
    order by ord
  ))
$$;
revoke all on function imoveis_web.interesse(imoveis_web.contatos),
  imoveis_web.titulo_aviso(imoveis_web.contatos),
  imoveis_web.etiquetas_interesse(imoveis_web.contatos,text[],text) from public,anon,authenticated;

-- The routing adapter authorizes the source and recipient. The city trigger
-- still receives its routing prefix and the portfolio trigger keeps its order.
do $patch$
declare
  router text := pg_get_functiondef('imoveis_web.rotear()'::regprocedure);
  summary text := pg_get_functiondef('imoveis_web.resumo_pedido(imoveis_web.contatos,boolean)'::regprocedure);
  old_tags text := $old$  -- Match the CRM tag editor's lowercase / 40 character convention.
  declare
    etiqueta text := rtrim(left(lower(imoveis_web.imovel_do_pedido(pedido)),40));
  begin
    if not coalesce(etiqueta=any(new.tags),false) then
      new.tags := array_append(new.tags,etiqueta);
    end if;
  end;$old$;
  old_check text := $old$not ('Triagem de locação'=any(coalesce(new.tags,'{}'::text[])))$old$;
  old_heading text := $old$case when dados->>'tipo_interesse'='visita' then 'Visita' else 'Informações' end,
    imoveis_web.imovel_do_pedido(p),$old$;
begin
  if strpos(router,old_tags)=0 or strpos(router,old_check)=0 or strpos(summary,old_heading)=0
    or strpos(router,'imoveis_web.imovel_do_pedido(pedido),')=0 then
    raise exception 'Unexpected routing version before lead_interest';
  end if;
  router := replace(router,old_tags,'');
  router := replace(router,old_check,$new$coalesce(new.custom_fields->>'triagem_site','false') <> 'true'$new$);
  execute replace(router,'imoveis_web.imovel_do_pedido(pedido),','imoveis_web.titulo_aviso(pedido),');
  execute replace(summary,old_heading,$new$case when imoveis_web.interesse(p)='Agendamento'
      then 'Agendamento de visita · '||imoveis_web.imovel_do_pedido(p)
      else imoveis_web.titulo_aviso(p) end,$new$);
end $patch$;

-- Runs last, only for a delivery recognized by the site router in this same
-- transaction. Keep queue details in fields instead of adding more badges.
create function imoveis_web.classificar_pedido() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  p imoveis_web.contatos%rowtype;
begin
  select c.* into p from imoveis_web.contatos c
    join imoveis_web.distribuicao d on d.contato=c.id and d.negocio=new.id
    where c.id=new.external_id and c.status='sending' and imoveis_web.canal(c.brand)=new.webhook_source_id;
  if not found then return new; end if;
  new.custom_fields := coalesce(new.custom_fields,'{}') ||
    jsonb_build_object('tipo_interesse',imoveis_web.interesse(p));
  if p.brand='construalv' then
    new.custom_fields := new.custom_fields || jsonb_build_object(
      'triagem_site',coalesce('Triagem de locação'=any(new.tags),false));
  end if;
  new.tags := imoveis_web.etiquetas_interesse(p,new.tags,new.custom_fields->>'setor_atendimento');
  return new;
end $$;
revoke all on function imoveis_web.classificar_pedido() from public,anon,authenticated;
create trigger trg_zz_interesse_site before insert on public.crm_leads for each row
  when (new.organization_id='bccce3d7-9537-48a6-bb6c-60cafd9dcf35' and new.source='webhook'
    and new.webhook_source_id in ('9c3ea2bb-796d-41b2-9613-c8e5311bdd02','7abf83eb-fbc1-4fe5-9e93-516670bd4439'))
  execute function imoveis_web.classificar_pedido();

-- Fixed choices, independent of the number or lifecycle of properties.
update public.crm_pipelines p set settings=jsonb_set(coalesce(p.settings,'{}'),'{canonical_tags}',
  (case when p.id='9d8ced60-c7df-44f8-9896-a2cb01857cc5' then '["compra","venda","agendamento"]'
    else '["locação","agendamento"]' end)::jsonb ||
  coalesce((select jsonb_agg(v order by ord) from jsonb_array_elements_text(p.settings->'canonical_tags')
    with ordinality as t(v,ord) where lower(trim(v)) not in ('compra','venda','locação','agendamento')),'[]'))
where p.organization_id='bccce3d7-9537-48a6-bb6c-60cafd9dcf35'
  and p.id in ('9d8ced60-c7df-44f8-9896-a2cb01857cc5','04dca73a-b393-4d85-973a-d200274668a0');

-- Classify only extant site deals. Do not recreate contacts, repopulate
-- redacted data, change owners or create notifications.
update public.crm_leads l set
  tags=imoveis_web.etiquetas_interesse(c,l.tags,l.custom_fields->>'setor_atendimento'),
  custom_fields=l.custom_fields || jsonb_build_object('tipo_interesse',imoveis_web.interesse(c))
from imoveis_web.contatos c
where l.organization_id='bccce3d7-9537-48a6-bb6c-60cafd9dcf35' and l.source='webhook'
  and l.external_id=c.id and l.webhook_source_id=imoveis_web.canal(c.brand)
  and l.pipeline_id=case c.brand when 'acha' then '9d8ced60-c7df-44f8-9896-a2cb01857cc5'::uuid
    else '04dca73a-b393-4d85-973a-d200274668a0'::uuid end
  and l.custom_fields ? 'tipo_interesse' and l.status='open';

-- Correct the heading of matching open notices in place. Never rewrite the
-- body here, since some fields may have been removed for privacy.
update public.agent_inbox_items a set title=imoveis_web.titulo_aviso(c)
from imoveis_web.distribuicao d
join imoveis_web.contatos c on c.id=d.contato
join public.crm_leads l on l.id=d.negocio and l.external_id=c.id
where a.id=d.aviso and a.ref_kind='lead' and a.ref_id=l.id and a.organization_id=l.organization_id
  and l.organization_id='bccce3d7-9537-48a6-bb6c-60cafd9dcf35'
  and a.para_user_id=l.owner_user_id and a.para_user_id=d.escolhido
  and l.webhook_source_id=imoveis_web.canal(c.brand) and a.status='open' and l.status='open'
  and a.title=imoveis_web.imovel_do_pedido(c) and a.title is distinct from imoveis_web.titulo_aviso(c);
