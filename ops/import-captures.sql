-- Recover confirmed website submissions with no outgoing messages or CRM mutations.
insert into imoveis_web.contatos(id,brand,property_id,payload,status,attempts,created_at,confirmado)
select l.external_id,case when c.webhook_source_id=imoveis_web.canal('acha') then 'acha' else 'construalv' end,
 c.fields->>'imovel_id', coalesce(c.fields,'{}'::jsonb) || jsonb_build_object('external_id',l.external_id,
 'name',coalesce(c.captured_name,'Contato'), 'phone',coalesce(c.captured_phone,''), 'email',c.captured_email),
 'sent',1,c.received_at,c.received_at
from public.webhook_lead_captures c join public.crm_leads l on l.id=c.lead_id and l.organization_id=c.organization_id
where c.webhook_source_id in (imoveis_web.canal('acha'),imoveis_web.canal('construalv'))
 and c.organization_id='bccce3d7-9537-48a6-bb6c-60cafd9dcf35' and c.outcome='criado'
 and l.external_id is not null
on conflict (id) do nothing;
