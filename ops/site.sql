-- This schema already contains non-identifying visit counters and playlists.
-- Only the Vercel server has the independent site API key. Substitute its
-- SHA-256 digest at provisioning time, never the plaintext key.
create table imoveis_web.imoveis (
  id text primary key, dados jsonb not null, versao int not null check (versao>0),
  alterado timestamptz not null, ordem int generated always as identity,
  check (id=dados->>'id' and dados->>'status' in ('archived','published','draft'))
);
create table imoveis_web.config (
  marca text primary key check (marca in ('acha','construalv')), dados jsonb not null
);
create table imoveis_web.conta (
  email text primary key check (email = lower(btrim(email)) and email <> ''),
  senha text, revisao int not null default 0, codigo text, validade timestamptz,
  recuperacao text, expira timestamptz
);
create table imoveis_web.sessoes (
  resumo text primary key, expira timestamptz not null, origem text not null,
  email text not null references imoveis_web.conta(email) on delete cascade
);
create table imoveis_web.limite (
  chave text primary key, ate timestamptz not null, total integer not null
);
create table imoveis_web.contatos (
  id text primary key, brand text not null check(brand in ('acha','construalv')),
  property_id text, payload jsonb not null, status text not null default 'pending',
  attempts int not null default 0, error text, created_at timestamptz default now() not null,
  tentado timestamptz, envio uuid, confirmado timestamptz
);
create index contatos_data on imoveis_web.contatos(created_at desc);
create index limite_validade on imoveis_web.limite(ate);
alter table imoveis_web.imoveis enable row level security;
alter table imoveis_web.config enable row level security;
alter table imoveis_web.conta enable row level security;
alter table imoveis_web.sessoes enable row level security;
alter table imoveis_web.limite enable row level security;
alter table imoveis_web.contatos enable row level security;
revoke all on all tables in schema imoveis_web from public, anon, authenticated;
revoke all on all sequences in schema imoveis_web from public, anon, authenticated;

-- Only sign a stored submission. The integration secrets never leave Postgres.
create function imoveis_web.canal(marca text) returns uuid language sql immutable set search_path='' as $$
 select case marca when 'acha' then '9c3ea2bb-796d-41b2-9613-c8e5311bdd02'::uuid
  when 'construalv' then '7abf83eb-fbc1-4fe5-9e93-516670bd4439'::uuid end
$$;
revoke all on function imoveis_web.canal(text) from public, anon, authenticated;

create function public.imoveis_site(acao text,dados jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  sid text:=dados->>'session';
  ident text:=dados->>'id';
  marca_site text:=dados->>'brand';
  doc jsonb:=dados->'value';
  registro imoveis_web.contatos%rowtype;
  dono imoveis_web.conta%rowtype;
  email_sessao text;
  ativo boolean;
  saida jsonb;
  tentativas int;
  canal text;
  assinatura text;
  agora timestamptz:=clock_timestamp();
begin
  if encode(sha256(convert_to(coalesce(current_setting('request.headers',true)::jsonb->>'x-site-key',''),'UTF8')),'hex')
    is distinct from '__SITE_SHA256__' then raise insufficient_privilege; end if;

  if acao='catalog' and marca_site in ('acha','construalv') then
    return jsonb_build_object('settings',(select dados_cfg.dados from imoveis_web.config dados_cfg where marca=marca_site),
      'properties',coalesce((select jsonb_agg(
        case when (i.dados->>'priceVisibility') is distinct from 'show'
          or (marca_site='construalv' and (i.dados->'brands') ? 'acha')
          then i.dados||'{"priceVisibility":"on_request","priceCents":null}'::jsonb else i.dados end
        order by i.ordem) from imoveis_web.imoveis i where i.dados->>'status'='published' and (i.dados->'brands') ? marca_site),'[]'::jsonb));
  elsif acao='limit' then
    delete from imoveis_web.limite where ate<agora;
    insert into imoveis_web.limite as l values (dados->>'bucket',agora+interval '10 minutes',1)
      on conflict (chave) do update set total=l.total+1 returning total into tentativas;
    return to_jsonb(tentativas);
  end if;

  select email into email_sessao from imoveis_web.sessoes where resumo=sid and expira>agora;
  ativo := found;
  if acao='session' then
    if not ativo then return '{"authorized":false,"authenticated":false,"canClaim":false}'::jsonb; end if;
    return jsonb_build_object('authorized',true,'authenticated',true,'canClaim',false,'name','Proprietário',
      'email',email_sessao,'authMode',(select origem from imoveis_web.sessoes where resumo=sid));
  elsif acao='logout' then
    delete from imoveis_web.sessoes where resumo=sid;
    return 'true'::jsonb;
  elsif acao='credentials' then
    select * into dono from imoveis_web.conta
      where email=case when dados ? 'session' then email_sessao else dados->>'email' end;
    if not found then return '{}'::jsonb; end if;
    return jsonb_build_object('hash',dono.senha,'revision',dono.revisao);
  elsif acao='request' then
    update imoveis_web.conta set recuperacao=dados->>'digest',expira=agora+interval '15 minutes'
      where email=dados->>'email';
    return to_jsonb(found);
  elsif acao in ('activate','change','login','google') then
    select * into dono from imoveis_web.conta
      where email=case when acao='change' then email_sessao else dados->>'email' end for update;
    if not found then return 'false'::jsonb; end if;
    if acao='activate' then
      if not coalesce((dono.codigo=dados->>'digest' and dono.validade>agora) or
                      (dono.recuperacao=dados->>'digest' and dono.expira>agora),false) then return 'false'::jsonb; end if;
    elsif acao='change' then
      if not ativo or not exists(select 1 from imoveis_web.sessoes where resumo=sid and email=dono.email and expira>agora)
        or dono.revisao is distinct from (dados->>'revision')::int then return 'false'::jsonb; end if;
    elsif acao='login' and (dono.senha is null or dono.revisao is distinct from (dados->>'revision')::int)
      then return 'false'::jsonb;
    end if;
    if acao in ('activate','change') then
      if length(coalesce(dados->>'hash',''))<64 then return 'false'::jsonb; end if;
      update imoveis_web.conta set senha=dados->>'hash',revisao=revisao+1,codigo=null,validade=null,recuperacao=null,expira=null
        where email=dono.email;
      delete from imoveis_web.sessoes where email=dono.email;
    end if;
    delete from imoveis_web.sessoes where expira<=agora;
    insert into imoveis_web.sessoes(resumo,expira,origem,email) values (dados->>'newSession',agora+interval '8 hours',
      case when acao='google' then 'google' else 'password' end,dono.email);
    return 'true'::jsonb;
  elsif acao='capture' then
    if doc->>'external_id' is distinct from ident then return 'false'::jsonb; end if;
    insert into imoveis_web.contatos(id,brand,property_id,payload) values (ident,marca_site,doc->>'imovel_id',doc)
      on conflict (id) do nothing;
    return to_jsonb(found);
  elsif acao='deliver' then
    update imoveis_web.contatos set status='sending', attempts=attempts+1, tentado=agora, envio=gen_random_uuid(), error=null
      where id=ident and (status in ('pending','error') or (status='sending' and tentado<agora-interval '2 minutes'))
      returning * into registro;
    if not found then return '{}'::jsonb; end if;
    select w.path_token,encode(extensions.hmac(registro.payload::text, public.fn_decrypt_oauth(w.secret_encrypted),'sha256'),'hex')
      into canal,assinatura from public.webhook_sources w where w.id=imoveis_web.canal(registro.brand)
      and w.is_active and w.kind='lead_capture' and w.organization_id='bccce3d7-9537-48a6-bb6c-60cafd9dcf35'::uuid;
    return jsonb_build_object('body',registro.payload::text,'signature',assinatura,'channel',canal,'attempt',registro.envio);
  elsif acao='finish' then
    update imoveis_web.contatos set status=case when dados->>'ok'='true' then 'sent' else 'error' end,
      error=case when dados->>'ok'='true' then null else 'O Deskcomm não confirmou o recebimento.' end,
      confirmado=case when dados->>'ok'='true' then agora end
      where id=ident and status='sending' and envio=(dados->>'attempt')::uuid;
    return to_jsonb(found);
  end if;

  if not ativo then return '{"denied":true}'::jsonb; end if;
  if acao='properties' then
    return coalesce((select jsonb_agg(i.dados order by i.alterado desc,i.ordem) from imoveis_web.imoveis i
      where not (i.dados->>'status'='archived' and i.dados->>'description'='[deleted-listing:v1]')),'[]'::jsonb);
  elsif acao in ('create','update') then
    if acao='create' then
      insert into imoveis_web.imoveis(id,dados,versao,alterado)
        values (ident,doc||jsonb_build_object('version',1,'updatedAt',agora),1,agora)
        on conflict do nothing returning imoveis.dados into saida;
    else
      update imoveis_web.imoveis as i set versao=versao+1,alterado=agora,
        dados=doc||jsonb_build_object('version',versao+1,'updatedAt',agora)
        where i.id=ident and versao=(doc->>'version')::int and not
        (i.dados->>'status'='archived' and i.dados->>'description'='[deleted-listing:v1]')
        returning i.dados into saida;
    end if;
    return coalesce(saida,'{"conflict":true}'::jsonb);
  elsif acao='settings' then
    return jsonb_build_object('brands',(select jsonb_agg(c.dados order by c.marca) from imoveis_web.config c),
     'crm',(select jsonb_object_agg(c.marca,exists(select 1 from public.webhook_sources w where w.id=imoveis_web.canal(c.marca)
       and w.is_active and w.secret_encrypted is not null)) from imoveis_web.config c));
  elsif acao='configure' then
    update imoveis_web.config set dados=doc where marca=marca_site;
    return doc;
  elsif acao='leads' then
    return coalesce((select jsonb_agg(to_jsonb(c) order by c.created_at desc) from (
      select id,brand,property_id,payload::text,attempts,created_at,
       case when status='sending' and tentado<agora-interval '2 minutes' then 'error' else status end as status,error
      from imoveis_web.contatos order by created_at desc limit 200) c),'[]'::jsonb);
  end if;
  raise exception 'unknown site operation';
end;
$$;
revoke all on function public.imoveis_site(text,jsonb) from public, authenticated;
grant execute on function public.imoveis_site(text,jsonb) to anon;
