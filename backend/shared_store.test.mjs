import test from 'node:test';import assert from 'node:assert/strict';
import {openSharedStore} from './shared_store.mjs';import {openAuthStore} from './auth.mjs';import {openMaintenanceStore} from './maintenance_store.mjs';import {createErpHandler} from './erp_api.mjs';import {call} from './test_support.mjs';import {ADMIN} from './security.mjs';
test('index dùng chung SQLite giữa tài khoản, kiểm tra scope/quyền/CSRF và chặn ghi đè bản cũ',async()=>{
 const bootstrap={equipment:[{id:'X00001',stationId:'T01'},{id:'X00002',stationId:'T02'}],stations:[{id:'T01'},{id:'T02'}]},seed={beton_equipment_master_v1:bootstrap.equipment,beton_sales_module_v2:{version:2,quotes:[{id:'Q1',stationId:'T01',status:'Nháp'},{id:'Q2',stationId:'T02',status:'Nháp'}],settings:{vatRate:10},audit:[]}};
 const auth=openAuthStore(':memory:'),shared=openSharedStore(':memory:',seed),store=openMaintenanceStore(':memory:');
 try{
  for(const [username,role,stationScope]of [['admin',ADMIN,'ALL'],['dispatch','Điều Độ Trạm','T01'],['driver','Lái Xe','T01']])await auth.createUser({username,role,stationScope,password:'Test-Only-Password-2026'});
  const admin=await auth.login('admin','Test-Only-Password-2026'),dispatch=await auth.login('dispatch','Test-Only-Password-2026'),driver=await auth.login('driver','Test-Only-Password-2026');
  const handler=createErpHandler(store,undefined,null,auth,{bootstrap,sharedStore:shared});
  assert.equal((await call(handler,'GET','/api/shared')).status,401);
  const navigation={'sec-fetch-site':'cross-site','sec-fetch-mode':'navigate','sec-fetch-dest':'document'};
  assert.equal((await call(handler,'GET','/index.html',undefined,{},navigation)).headers.Location,'/login.html');
  assert.equal((await call(handler,'GET','/api/shared',undefined,{},navigation)).status,403);
  const scoped=JSON.parse((await call(handler,'GET','/api/shared',undefined,dispatch)).body).beton_sales_module_v2;
  assert.deepEqual(scoped.value.quotes.map(r=>r.id),['Q1']);
  scoped.value.quotes[0].name='Updated by dispatch';
  assert.equal((await call(handler,'PUT','/api/shared/beton_sales_module_v2',{baseRevision:scoped.revision,value:scoped.value},dispatch)).status,200);
  const seen=JSON.parse((await call(handler,'GET','/api/shared',undefined,admin)).body).beton_sales_module_v2;
  assert.equal(seen.value.quotes.find(r=>r.id==='Q1').name,'Updated by dispatch');assert.ok(seen.value.quotes.some(r=>r.id==='Q2'));assert.equal(seen.value.settings.vatRate,10);
  assert.equal((await call(handler,'PUT','/api/shared/beton_sales_module_v2',{baseRevision:scoped.revision,value:scoped.value},dispatch)).status,200);
  const stale=structuredClone(scoped.value);stale.quotes[0].name='Another stale edit';
  assert.equal((await call(handler,'PUT','/api/shared/beton_sales_module_v2',{baseRevision:scoped.revision,value:stale},dispatch)).status,409);
  const approved={...scoped.value,quotes:[{...scoped.value.quotes[0],status:'Đã duyệt'}]};
  assert.equal((await call(handler,'PUT','/api/shared/beton_sales_module_v2',{baseRevision:seen.revision,value:approved},dispatch)).status,403);
  const forged=structuredClone(scoped.value);forged.quotes[0].approvedAt='2026-12-02T00:00:00Z';
  assert.equal((await call(handler,'PUT','/api/shared/beton_sales_module_v2',{baseRevision:seen.revision,value:forged},dispatch)).status,403);
  assert.equal((await call(handler,'PUT','/api/shared/beton_legal_records_v1',{baseRevision:0,value:[{id:'FORGED',assetId:'X00002',stationId:'T01'}]},dispatch)).status,403);
  assert.equal((await call(handler,'PUT','/api/shared/beton_equipment_master_v1',{baseRevision:1,value:bootstrap.equipment},driver)).status,403);
  assert.equal((await call(handler,'PUT','/api/shared/beton_sales_module_v2',{baseRevision:seen.revision,value:seen.value},admin,{'x-csrf-token':''})).status,403);
  assert.equal((await call(handler,'PUT','/api/shared/beton_auth_token',{baseRevision:0,value:{}},admin)).status,404);
  const index=await call(handler,'GET','/index.html',undefined,admin);assert.equal(index.status,200);assert.match(String(index.body),/sharedData/);
  assert.equal((await call(handler,'GET','/',undefined,admin)).headers.Location,'/index.html');
  assert.equal((await call(handler,'POST','/api/auth/quick-entry',{key:'old-key'})).status,410);
  assert.equal((await call(handler,'GET','/quick-entry.html')).status,410);
 }finally{auth.close();shared.close();store.close()}
});

test('batch ghi tất cả hoặc rollback khi revision/scope của một mục thất bại',async()=>{
 const bootstrap={equipment:[{id:'X1',stationId:'T01'}],stations:[{id:'T01'}]},auth=openAuthStore(':memory:'),shared=openSharedStore(':memory:',{}),store=openMaintenanceStore(':memory:');
 try{await auth.createUser({username:'batch-admin',role:ADMIN,stationScope:'ALL',password:'Test-Only-Password-2026'});const session=await auth.login('batch-admin','Test-Only-Password-2026'),handler=createErpHandler(store,undefined,null,auth,{bootstrap,sharedStore:shared});const request=(secondRevision=0)=>({items:[{key:'beton_dataset_issueslips',baseRevision:0,value:[{slipNo:'PX1',stationId:'T01'}]},{key:'beton_dataset_inventorybalances',baseRevision:secondRevision,value:[{whCode:'K1',matId:'XM',stationId:'T01',closeQty:5}]}]});
 const rejected=await call(handler,'POST','/api/shared/batch',request(99),session);assert.equal(rejected.status,409);assert.equal(shared.read('beton_dataset_issueslips').revision,0);assert.equal(shared.read('beton_dataset_inventorybalances').revision,0);
 assert.equal((await call(handler,'POST','/api/shared/batch',request(),session)).status,200);assert.equal(shared.read('beton_dataset_issueslips').revision,1);assert.equal(shared.read('beton_dataset_inventorybalances').revision,1);
 assert.equal((await call(handler,'POST','/api/shared/batch',request(),session,{'x-csrf-token':''})).status,403);
 }finally{auth.close();shared.close();store.close()}
});
