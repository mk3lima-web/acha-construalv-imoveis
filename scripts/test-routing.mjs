import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const org = 'bccce3d7-9537-48a6-bb6c-60cafd9dcf35';
const agent = '10000000-0000-4000-8000-000000000001';
const agent2 = '10000000-0000-4000-8000-000000000002';
const sector = '10000000-0000-4000-8000-000000000003';

export async function installRouting(db) {
  await db.exec(`
    create schema auth;
    create table auth.users(id uuid,raw_user_meta_data jsonb,email text,deleted_at timestamptz,banned_until timestamptz);
    create table organizations(id uuid,status text);
    create table user_organizations(organization_id uuid,user_id uuid,accepted_at timestamptz,revoked_at timestamptz,
      role text,whatsapp_e164 text, provisional_until_handover boolean);
    create table attendant_sectors(id uuid,organization_id uuid,name text);
    create table attendant_sector_members(sector_id uuid,organization_id uuid,user_id uuid);
    create table crm_pipelines(id uuid,organization_id uuid,settings jsonb default '{"fields":[]}');
    insert into crm_pipelines(id,organization_id) values ('9d8ced60-c7df-44f8-9896-a2cb01857cc5','${org}'),('04dca73a-b393-4d85-973a-d200274668a0','${org}');
    create table contacts(id uuid, organization_id uuid, is_anonymized boolean default false, is_merged_into uuid, is_personal boolean default false);
    create table crm_leads(status text default 'open',contact_id uuid,description text,id uuid default gen_random_uuid(),organization_id uuid,source text,webhook_source_id uuid,
      pipeline_id uuid,external_id text unique,owner_user_id uuid,owner_agent_id uuid,owner_kind text,
      assigned_at timestamptz,tags text[], custom_fields jsonb default '{}');
    create table agent_inbox_items(id uuid default gen_random_uuid(),organization_id uuid,para_user_id uuid,
      kind text,severity text,title text,body text,ref_kind text,ref_id uuid,resolved_at timestamptz,status text default 'open');
    insert into organizations values ('${org}','active');
    insert into auth.users values ('${agent}','{}','a@example.org'),('${agent2}','{}','b@example.org');
    insert into user_organizations values ('${org}','${agent}',now(),null,'admin'),('${org}','${agent2}',now(),null,'agent');
    insert into attendant_sectors values ('${sector}','${org}','Locação · Araraquara/SP');
    insert into attendant_sector_members values ('${sector}','${org}','${agent2}');`);
  await db.exec(readFileSync('ops/migrations/listing_routing.sql','utf8'));
  await db.exec(readFileSync('ops/migrations/lead_delivery_audit.sql','utf8'));
  await db.exec(readFileSync('ops/migrations/seller_inbox.sql','utf8'));
  await db.exec(readFileSync('ops/migrations/lead_interest.sql','utf8'));
  // Simulate Deskcomm's independent city trigger and its position before portfolio assignment.
  await db.exec(`
    create function public.city_test() returns trigger language plpgsql as $$
    begin
      if new.custom_fields->>'mensagem' = '[Locação | Araraquara/SP]' then
        new.tags := coalesce(new.tags,'{}') || array['Aluguel','Locação · Araraquara/SP'];
        new.custom_fields := new.custom_fields || '{"setor_atendimento":"Locação · Araraquara/SP"}';
        if new.owner_user_id is null and new.owner_agent_id is null then
          new.owner_user_id := '${agent2}';
          new.owner_kind := 'user';
          new.assigned_at := now();
        end if;
      else
        new.tags := array_append(new.tags,'Triagem de locação');
      end if;
      return new;
    end $$;
    create trigger trg_construalv_locacao_por_cidade before insert on crm_leads for each row
      when (new.webhook_source_id='7abf83eb-fbc1-4fe5-9e93-516670bd4439') execute function public.city_test();`);

}

export async function testRouting({ call, query, rpc, p }) {
  for (const [pipeline,expected] of [
    ['9d8ced60-c7df-44f8-9896-a2cb01857cc5',['compra','venda','agendamento']],
    ['04dca73a-b393-4d85-973a-d200274668a0',['locação','agendamento']],
  ]) {
    const config = await query("select settings from crm_pipelines where id=$1",[pipeline]);
    assert.deepEqual(config.settings.canonical_tags,expected);
  }
  const id = 'teste-rotas';
  const path = 'admin/routing&id=' + id;
  await assert.rejects(rpc('routing', { id }), /denied/);
  const rules = { acha: { members: [{ id: agent, phone: '+5511999999999' }] }, construalv: { sector } };
  const listing = { ...p, id, rules };
  await call('admin/properties', { ...listing, rules: { acha: { members: [{ id: agent }, { id: agent }] } } }, 400);
  await call('admin/properties', { ...listing, rules: { acha: { members: [{ id: sector }] } } }, 409);
  await call('admin/properties', { ...listing, rules: { acha: { sector } } }, 409);
  await call('admin/properties', { ...listing, rules: { acha: { members: [] } } }, 400);
  const created = await call('admin/properties', listing, 201);
  const directory = await call(path);
  assert.deepEqual(directory.rules, rules);
  assert.equal(directory.members.length, 2);
  assert.equal(directory.sectors[0].size, 1);
  assert.ok(!JSON.stringify(await rpc('catalog',{ brand:'acha' })).includes(agent));
  const insert = async (brand, owner = null, wrong = false) => {
    const external = crypto.randomUUID();
    await query("insert into imoveis_web.contatos(id,brand,property_id,status,payload) values ($1,$2,$3,'sending','{}')",[external,brand,id]);
    const sql = `insert into crm_leads(organization_id,source,webhook_source_id,pipeline_id,external_id,owner_user_id)
      values ($1,'webhook',imoveis_web.canal($2),$3,$4,$5) on conflict do nothing returning *`;
    const params = [org,brand,(brand === 'acha') !== wrong ? '9d8ced60-c7df-44f8-9896-a2cb01857cc5'
      : '04dca73a-b393-4d85-973a-d200274668a0',external,owner];
    const row = await query(sql, params);
    await query(sql, params);
    return row;
  };
  assert.equal((await insert('acha')).owner_user_id, agent);
  assert.equal((await insert('construalv')).owner_user_id, agent2);
  assert.equal((await insert('construalv', agent)).owner_user_id, agent);
  assert.equal((await insert('acha', null, true)).owner_user_id, null);
  assert.equal((await query('select count(*)::int as n from agent_inbox_items')).n,2);
  assert.equal((await call('admin/leads')).filter(l => l.routing?.alert === 'open').length,2);
  await testSellerAlert(query, id);
  const delayed = crypto.randomUUID();
  await query("insert into imoveis_web.contatos(id,brand,property_id,status,payload) values ($1,'acha',$2,'error','{}')",[delayed,id]);
  const multi = await call('admin/properties/' + id, { ...created, rules: {
    ...rules, acha: { members: [{ id: agent }, { id: agent2 }] },
  } },200,'PUT');
  await query("update imoveis_web.contatos set status='sending' where id=$1",[delayed]);
  await query(`insert into crm_leads(organization_id,source,webhook_source_id,pipeline_id,external_id)
    values ($1,'webhook',imoveis_web.canal('acha'),'9d8ced60-c7df-44f8-9896-a2cb01857cc5',$2)`,[org,delayed]);
  const retry = await query("select versao,escolhido from imoveis_web.distribuicao where contato=$1",[delayed]);
  assert.deepEqual(retry, { versao: created.version, escolhido: agent },'use original rule on retry');
  const owners = new Set();
  for (let i=0; i<32; i++) owners.add((await insert('acha')).owner_user_id);
  assert.deepEqual(owners, new Set([agent,agent2]));
  await query('update user_organizations set revoked_at=now() where user_id=$1',[agent]);
  assert.equal((await insert('acha')).owner_user_id,agent2);
  const update = 'admin/properties/' + id;
  const edited = await call(update,{ ...multi, city:'',brands:['construalv'] },200,'PUT');
  assert.deepEqual((await call(path)).rules,{ construalv: rules.construalv });
  assert.equal((await insert('construalv')).owner_user_id,null);
  await call(update,{ ...created, rules:{} },409,'PUT');
  assert.deepEqual((await call(path)).rules,{ construalv: rules.construalv });
  await call(update,{ ...edited, rules:{}, status:'archived',description:'[deleted-listing:v1]' },200,'PUT');
  assert.deepEqual((await call(path)).rules,{});
  for (const property of [null, p.id]) {
    const external = crypto.randomUUID();
    await query("insert into imoveis_web.contatos(id,brand,property_id,status,payload) values ($1,'construalv',$2,'sending','{}')",[external,property]);
    const sql = `insert into crm_leads(organization_id,source,webhook_source_id,pipeline_id,external_id,custom_fields)
      values ($1,'webhook',imoveis_web.canal('construalv'),'04dca73a-b393-4d85-973a-d200274668a0',$2,
      '{"mensagem":"[Locação | Araraquara/SP]"}') on conflict do nothing`;
    await query(sql,[org,external]);
    await query(sql,[org,external]);
    const alerts = await query(`select count(*)::int n from agent_inbox_items i join crm_leads l on i.ref_id=l.id
       where l.external_id=$1 and i.para_user_id=$2 and l.owner_user_id=i.para_user_id`,[external,agent2]);
    assert.equal(alerts.n,1,'one alert for the city assignee');
    const row = await query(`select i.title,i.body,l.tags from agent_inbox_items i join crm_leads l on i.ref_id=l.id
      where l.external_id=$1`,[external]);
    assert.equal(row.title, 'Locação · ' + (property || 'Contato geral'));
    assert.deepEqual(row.tags,['locação']);
    assert.ok(!row.body.includes('WhatsApp'));
  }
  const sale = crypto.randomUUID();
  await query(`insert into imoveis_web.contatos(id,brand,status,payload)
    values ($1,'acha','sending','{"tipo_interesse":"venda"}')`,[sale]);
  const seller = await query(`insert into crm_leads(organization_id,source,webhook_source_id,pipeline_id,external_id,tags)
    values ($1,'webhook',imoveis_web.canal('acha'),'9d8ced60-c7df-44f8-9896-a2cb01857cc5',$2,
    array['vip','venda','venda']) returning *`,[org,sale]);
  assert.deepEqual(seller.tags,['venda','vip']);
  assert.equal(seller.custom_fields.tipo_interesse,'Venda');
  assert.match(seller.description,/Venda · Contato geral/);
  console.log('Routing, privacy, ownership, duplicate alerts and stale updates passed.');
}

async function testSellerAlert(query, id) {
  const contact = crypto.randomUUID();
  await query('insert into contacts(id,organization_id) values($1,$2)',[contact,org]);
  const request = async (brand, email, message, interest = 'visita') => {
    const external = crypto.randomUUID();
    const payload = { external_id:external, name:'Cliente fictício', phone:'+12025550197', email,
      mensagem:message, tipo_interesse:interest, imovel_titulo:'Casa Jardim', imovel_id:id,
      privacidade_aceita:true, utm_campaign:'interno', pagina_url:'https://example.org/imovel/teste' };
    await query("insert into imoveis_web.contatos(id,brand,property_id,status,payload) values ($1,$2,$3,'sending',$4)",[external,brand,id,payload]);
    const args = [org,brand,brand==='acha'?'9d8ced60-c7df-44f8-9896-a2cb01857cc5':'04dca73a-b393-4d85-973a-d200274668a0',external,contact];
    const sql = `insert into crm_leads(organization_id,source,webhook_source_id,pipeline_id,external_id,contact_id)
      values ($1,'webhook',imoveis_web.canal($2),$3,$4,$5) on conflict do nothing returning *`;
    const lead = await query(sql,args);
    await query(sql,args);
    const notice = () => query('select *,count(*) over()::int n from agent_inbox_items where ref_id=$1',[lead.id]);
    const a = await notice();
    assert.equal(a.n,1);
    assert.equal(a.para_user_id,brand==='acha'?agent:agent2);
    const label = interest==='visita'?'Agendamento':brand==='acha'?'Compra':'Locação';
    for (const field of ['Cliente fictício','+12025550197','Casa Jardim',id,interest==='visita'?'Agendamento de visita':label,message.split('\n').at(-1)]) {
      assert.ok(a.body.includes(field),'Missing seller alert field: '+field.slice(0,30));
    }
    assert.equal(a.body.includes('cliente@example.org'),!!email);
    assert.ok(!a.body.includes('interno') && !a.body.includes('undefined'));
    assert.equal(a.title,label+' · Casa Jardim');
    assert.deepEqual(lead.tags,[label.toLowerCase()]);
    assert.equal(lead.custom_fields.tipo_interesse,label);
    assert.ok(!a.title.includes(payload.phone));
    assert.ok(lead.description.includes('Casa Jardim'));
    assert.ok(lead.description.includes(brand==='acha'?'Compra':'Locação'));
    return {lead,notice};
  };
  await request('acha',undefined,'Quero informações','informacoes');
  await request('construalv','cliente@example.org','[Locação | Araraquara/SP]\nTem garagem?','informacoes');
  const sale = await request('acha','cliente@example.org','Primeira mensagem');
  await query('update crm_leads set owner_user_id=$1 where id=$2',[agent2,sale.lead.id]);
  assert.ok(!(await sale.notice()).body.includes('cliente@example.org'));
  const rental = await request('construalv',undefined,'[Locação | Araraquara/SP]\nPosso visitar no sábado?');
  assert.match((await rental.notice()).body,/Araraquara\/SP/);
  await query('delete from crm_leads where id=$1',[rental.lead.id]);
  assert.ok(!(await rental.notice())?.body.includes('Cliente fictício'));
  const detached = await request('acha','cliente@example.org','Retirar vínculo');
  await query('update crm_leads set contact_id=null where id=$1',[detached.lead.id]);
  assert.equal((await detached.notice()).status,'resolved');
  assert.ok(!(await detached.notice()).body.includes('cliente@example.org'));
  const privacy = await request('acha',undefined,'x'.repeat(2000));
  await query('update contacts set is_anonymized=true where id=$1',[contact]);
  assert.ok(!(await privacy.notice()).body.includes('+12025550197'));
  const fields = await query(`select count(*)::int as n from crm_pipelines where settings->'fields' @> '[{"key":"mensagem"}]'`);
  assert.equal(fields.n,2);
}
