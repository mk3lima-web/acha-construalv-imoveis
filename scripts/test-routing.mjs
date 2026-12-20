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
    create table crm_leads(id uuid default gen_random_uuid(),organization_id uuid,source text,webhook_source_id uuid,
      pipeline_id uuid,external_id text unique,owner_user_id uuid,owner_agent_id uuid,owner_kind text,
      assigned_at timestamptz,tags text[]);
    create table agent_inbox_items(id uuid default gen_random_uuid(),organization_id uuid,para_user_id uuid,
      kind text,severity text,title text,body text,ref_kind text,ref_id uuid,status text default 'open');
    insert into organizations values ('${org}','active');
    insert into auth.users values ('${agent}','{}','a@example.org'),('${agent2}','{}','b@example.org');
    insert into user_organizations values ('${org}','${agent}',now(),null,'admin'),('${org}','${agent2}',now(),null,'agent');
    insert into attendant_sectors values ('${sector}','${org}','Locação');
    insert into attendant_sector_members values ('${sector}','${org}','${agent2}');`);
  await db.exec(readFileSync('ops/migrations/listing_routing.sql','utf8'));
}

export async function testRouting({ call, query, rpc, p }) {
  const id = 'teste-rotas';
  const path = 'admin/routing&id=' + id;
  await assert.rejects(rpc('routing', { id }), /denied/);
  const rules = { acha: { members: [{ id: agent, phone: '+5511999999999' }] }, construalv: { sector } };
  const listing = { ...p, id, rules };
  await call('admin/properties', { ...listing, rules: { acha: { members: [{ id: agent }, { id: agent }] } } }, 400);
  await call('admin/properties', { ...listing, rules: { acha: { members: [{ id: sector }] } } }, 409);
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
  const multi = await call('admin/properties/' + id, { ...created, rules: {
    ...rules, acha: { members: [{ id: agent }, { id: agent2 }] },
  } },200,'PUT');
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
  console.log('Routing, privacy, ownership, duplicate alerts and stale updates passed.');
}
