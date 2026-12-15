-- Change just the public catalog expression, retaining the deployed function's
-- installation-specific configuration, ownership, permissions and other actions.
do $migration$
declare
  definition text := pg_get_functiondef('public.imoveis_site(text,jsonb)'::regprocedure);
  previous constant text := $old$case when marca_site='construalv' and (i.dados->'brands') ? 'acha'$old$;
  replacement constant text := $new$case when (i.dados->>'priceVisibility') is distinct from 'show'
          or (marca_site='construalv' and (i.dados->'brands') ? 'acha')$new$;
begin
  if strpos(definition, replacement) > 0 then return; end if;
  if array_length(string_to_array(definition, previous), 1) is distinct from 2 then
    raise exception 'Unexpected catalog definition, no changes applied';
  end if;
  execute replace(definition, previous, replacement);
end;
$migration$;
