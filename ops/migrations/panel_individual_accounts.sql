-- Preserve the installed catalog configuration and bind existing sessions to their owner.
do $migration$
declare
  definition text := pg_get_functiondef('public.imoveis_site(text,jsonb)'::regprocedure);
  first_pos int := strpos(definition, '  select exists(select 1 from imoveis_web.sessoes');
  last_pos int := strpos(definition, '  elsif acao=''capture'' then');
begin
  if strpos(definition, '  email_sessao text;') > 0 then return; end if;
  if first_pos=0 or last_pos<=first_pos or strpos(definition, '  ativo boolean;')=0
      or md5(substr(definition,first_pos,last_pos-first_pos)) <> 'd8b00ac45e116f98df60756f98ba2d92' then
    raise exception 'Unrecognized panel authentication logic';
  end if;
  lock table imoveis_web.conta, imoveis_web.sessoes in access exclusive mode;
  if (select count(*) from imoveis_web.conta) > 1 then raise exception 'Ambiguous session owner'; end if;
  alter table imoveis_web.conta drop column unica, add primary key(email),
    add check (email = lower(btrim(email)) and email <> '');
  alter table imoveis_web.sessoes add column email text references imoveis_web.conta(email) on delete cascade;
  update imoveis_web.sessoes set email=(select email from imoveis_web.conta);
  alter table imoveis_web.sessoes alter column email set not null;
  definition := overlay(definition placing $replacement$  select email into email_sessao from imoveis_web.sessoes where resumo=sid and expira>agora;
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
$replacement$ from first_pos for last_pos-first_pos);
  execute replace(definition,'  ativo boolean;', E'  email_sessao text;\n  ativo boolean;');
end;
$migration$;
