-- After lead_delivery_audit.sql. Only authenticated site deliveries pass rotear's
-- source, tenant, pipeline and in-flight submission checks. Never use webhook
-- free text to select a recipient or read data from another customer's profile.
create function imoveis_web.imovel_do_pedido(p imoveis_web.contatos)
returns text language sql immutable set search_path='' as $$
  select case p.brand when 'acha' then 'Compra' else 'Locação' end || ' · ' ||
    coalesce(nullif(trim(p.payload->>'imovel_titulo'),''),p.property_id,'Contato geral')
$$;
revoke all on function imoveis_web.imovel_do_pedido(imoveis_web.contatos) from public,anon,authenticated;

create function imoveis_web.resumo_pedido(p imoveis_web.contatos, completo boolean)
returns text language plpgsql stable set search_path='' as $$
declare
  dados jsonb := p.payload;
  mensagem text := btrim(dados->>'mensagem');
  cidade text;
  assunto text;
begin
  if p.brand='construalv' and mensagem like '[Locação | %' then
    cidade := substring(split_part(mensagem, E'\n', 1) from '^\[Locação \| ([^]]+)\]$');
    if cidade is not null then
      mensagem := substr(mensagem,length(split_part(mensagem,E'\n',1))+2);
      if cidade='Triagem' then cidade := 'A confirmar'; end if;
    end if;
  elsif p.property_id is not null then
    select nullif(trim(i.dados->>'city'),'') || '/' || nullif(trim(i.dados->>'state'),'')
      into cidade from imoveis_web.imoveis i where i.id=p.property_id;
  end if;
  assunto := concat_ws(' · ',
    case when dados->>'tipo_interesse'='visita' then 'Visita' else 'Informações' end,
    imoveis_web.imovel_do_pedido(p),
    cidade, 'Ref. ' || p.property_id);
  if not completo then return left(assunto, 500); end if;
  if dados->>'privacidade_aceita' is distinct from 'true'
     or dados->>'external_id' is distinct from p.id then return assunto; end if;
  return concat_ws(' • ',assunto,
    'Cliente: ' || nullif(trim(dados->>'name'),''),
    'WhatsApp: ' || nullif(trim(dados->>'phone'),''),
    'E-mail: ' || nullif(trim(dados->>'email'),''),
    'Mensagem: ' || nullif(btrim(mensagem,E' \n\r\t'),''));
end $$;
revoke all on function imoveis_web.resumo_pedido(imoveis_web.contatos,boolean) from public,anon,authenticated;

-- Keep the verified routing implementation, including duplicate suppression.
-- The individual notice is written once. No customer data in the event title.
do $patch$
declare
  def text := pg_get_functiondef('imoveis_web.rotear()'::regprocedure);
  heading text := $old$case pedido.brand when 'acha' then 'Acha Seu Imóvel · Novo interesse em compra'
          else 'Construalv · Novo interesse em locação' end$old$;
  previous text := $old$case when pedido.property_id is null then 'Abra o negócio para atender a solicitação do site.'
          else 'Abra o negócio para atender a solicitação do imóvel '||pedido.property_id||'.' end$old$;
  marker text := 'select r.regras->pedido.brand,r.versao into regra,revisao';
begin
  if strpos(def,heading)=0 or strpos(def,previous)=0 or strpos(def,marker)=0 then
    raise exception 'Unexpected listing router version';
  end if;
  def := replace(def,heading,'imoveis_web.imovel_do_pedido(pedido)');
  def := replace(def,previous,$body$imoveis_web.resumo_pedido(pedido,exists(
          select from public.contacts c where c.id=new.contact_id and c.organization_id=new.organization_id
            and not c.is_anonymized and c.is_merged_into is null and not coalesce(c.is_personal,false)
        ))$body$);
  execute replace(def,marker,$lead$if nullif(trim(new.description),'') is null then
    new.description := imoveis_web.resumo_pedido(pedido,false);
  end if;
  -- Match the CRM tag editor's lowercase / 40 character convention.
  declare
    etiqueta text := rtrim(left(lower(imoveis_web.imovel_do_pedido(pedido)),40));
  begin
    if not coalesce(etiqueta=any(new.tags),false) then
      new.tags := array_append(new.tags,etiqueta);
    end if;
  end;
  $lead$ || marker);
end $patch$;

-- Both site funnels already receive the form keys. Deskcomm renders only fields
-- registered in the pipeline. Keep all existing definitions and their order.
with campos as (select '[
  {"key":"tipo_interesse","label":"Interesse","type":"text"},
  {"key":"mensagem","label":"Mensagem do formulário","type":"textarea"},
  {"key":"imovel_titulo","label":"Imóvel","type":"text"},
  {"key":"imovel_id","label":"Código do imóvel","type":"text"},
  {"key":"pagina_url","label":"Página de origem","type":"url"},
  {"key":"site_origem","label":"Site de origem","type":"text"}
]'::jsonb as defs)
update public.crm_pipelines p set settings=jsonb_set(coalesce(p.settings,'{}'),'{fields}',
  coalesce(p.settings->'fields','[]') || coalesce((
    select jsonb_agg(n.value order by n.ord) from jsonb_array_elements(campos.defs) with ordinality n(value,ord)
    where not exists (select from jsonb_array_elements(p.settings->'fields') f where f->>'key'=n.value->>'key')
  ),'[]'))
from campos where p.organization_id='bccce3d7-9537-48a6-bb6c-60cafd9dcf35'
  and p.id in ('9d8ced60-c7df-44f8-9896-a2cb01857cc5','04dca73a-b393-4d85-973a-d200274668a0');

-- A notice has its own lifetime. Remove personal details when its owner loses
-- the lead, a contact becomes private, or the business record is removed.
create function imoveis_web.retirar_dados_aviso() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  v_negocio uuid;
  pessoa uuid;
  integrante uuid;
begin
  if tg_table_name='crm_leads' then
    v_negocio := old.id;
  elsif tg_table_name='contacts' then
    pessoa := old.id;
  elsif tg_table_name='user_organizations' then
    integrante := old.user_id;
  end if;
  update public.agent_inbox_items a
    set body='Os dados deste pedido não estão mais disponíveis neste aviso.',
        status='resolved',resolved_at=coalesce(a.resolved_at,now())
    from imoveis_web.distribuicao d
    where d.aviso=a.id and a.organization_id=old.organization_id and a.ref_kind='lead'
      and d.negocio=a.ref_id and a.para_user_id=d.escolhido
      and (d.negocio=v_negocio or a.para_user_id=integrante or (pessoa is not null and exists(
        select from public.crm_leads l where l.id=d.negocio and l.contact_id=pessoa and l.organization_id=old.organization_id
      )));
  return null;
end $$;
revoke all on function imoveis_web.retirar_dados_aviso() from public,anon,authenticated;
create trigger trg_imoveis_retirar_aviso after update of owner_user_id,owner_agent_id,contact_id,pipeline_id,organization_id on public.crm_leads
  for each row when (old.organization_id='bccce3d7-9537-48a6-bb6c-60cafd9dcf35' and old.source='webhook'
    and (old.owner_user_id,old.owner_agent_id,old.contact_id,old.pipeline_id,old.organization_id)
     is distinct from (new.owner_user_id,new.owner_agent_id,new.contact_id,new.pipeline_id,new.organization_id))
  execute function imoveis_web.retirar_dados_aviso();
create trigger trg_imoveis_excluir_aviso after delete on public.crm_leads
  for each row when (old.organization_id='bccce3d7-9537-48a6-bb6c-60cafd9dcf35' and old.source='webhook')
  execute function imoveis_web.retirar_dados_aviso();
create trigger trg_imoveis_privacidade_aviso after update of is_anonymized,is_merged_into,is_personal on public.contacts
  for each row when (old.organization_id='bccce3d7-9537-48a6-bb6c-60cafd9dcf35'
    and (new.is_anonymized or new.is_merged_into is not null or new.is_personal))
  execute function imoveis_web.retirar_dados_aviso();
create trigger trg_imoveis_revogar_aviso after update of revoked_at,role,accepted_at,provisional_until_handover on public.user_organizations
  for each row when (old.organization_id='bccce3d7-9537-48a6-bb6c-60cafd9dcf35' and
    (new.revoked_at is not null or new.role not in ('admin','manager','agent') or new.accepted_at is null or new.provisional_until_handover))
  execute function imoveis_web.retirar_dados_aviso();
create trigger trg_imoveis_remover_aviso after delete on public.user_organizations
  for each row when (old.organization_id='bccce3d7-9537-48a6-bb6c-60cafd9dcf35')
  execute function imoveis_web.retirar_dados_aviso();
