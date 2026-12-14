-- Apply once. Replace the placeholder with the SHA-256 hex digest of a random
-- server-only token. Never put the token in this file or client-side code.
create schema imoveis_web;
revoke all on schema imoveis_web from public, anon, authenticated;
create table imoveis_web.visitas (
  dia date not null, marca text not null check (marca in ('acha','construalv')),
  pagina text not null, total bigint not null default 1,
  primary key (dia,marca,pagina)
);
create table imoveis_web.musica (
  marca text primary key check (marca in ('acha','construalv')),
  faixas jsonb not null, versao int not null default 1, habilitada boolean not null
);
alter table imoveis_web.visitas enable row level security;
alter table imoveis_web.musica enable row level security;
create function public.imoveis_painel(acao text, dados jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  marca_site text := dados->>'brand';
  pagina_site text := dados->>'page';
  out_data jsonb;
begin
  if encode(sha256(convert_to(coalesce(current_setting('request.headers',true)::jsonb->>'x-painel-key',''),'UTF8')),'hex')
    is distinct from '__SHA256__' then raise insufficient_privilege; end if;
  if acao='visit' and marca_site in ('acha','construalv') and pagina_site ~ '^(inicio|imoveis|favoritos|imovel/[a-z0-9-]{3,80})$' then
    insert into imoveis_web.visitas values (hoje,marca_site,pagina_site,1)
      on conflict (dia,marca,pagina) do update set total=imoveis_web.visitas.total+1;
    return 'true'::jsonb;
  elsif acao='stats' then
    return coalesce((select jsonb_agg(jsonb_build_object('day',dia,'brand',marca,'page',pagina,'views',total) order by dia)
      from imoveis_web.visitas where dia>=hoje-89),'[]'::jsonb);
  elsif acao='save' and marca_site in ('acha','construalv') and jsonb_typeof(dados->'tracks')='array'
    and jsonb_array_length(dados->'tracks')<=30 then
    if (dados->>'version')::int=0 then
      insert into imoveis_web.musica (marca,faixas,habilitada)
        values (marca_site,dados->'tracks',(dados->>'enabled')::boolean) on conflict do nothing;
    else
      update imoveis_web.musica set faixas=dados->'tracks',versao=versao+1,habilitada=(dados->>'enabled')::boolean
        where marca=marca_site and versao=(dados->>'version')::int;
    end if;
    if not found then return '{"conflict":true}'::jsonb; end if;
  elsif acao not in ('music','library') then
    raise exception 'invalid operation';
  end if;
  select jsonb_build_object('enabled',habilitada,'version',versao,'tracks',
    case when acao='music' and not habilitada then '[]'::jsonb else faixas end)
    into out_data from imoveis_web.musica where marca=marca_site;
  return coalesce(out_data,'{"enabled":false,"version":0,"tracks":[]}'::jsonb);
end;
$$;
revoke all on function public.imoveis_painel(text,jsonb) from public, authenticated;
grant execute on function public.imoveis_painel(text,jsonb) to anon;
