import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { openAuthStore,hashPassword } from './auth.mjs';
import { openMaintenanceStore } from './maintenance_store.mjs';
import { openFuelStore } from './fuel_store.mjs';
import { createErpHandler } from './erp_api.mjs';
import { ADMIN } from './security.mjs';
import { call } from './test_support.mjs';
import { gcm } from '@noble/ciphers/aes.js';

const password='Test-Only-Password-2026';
const blank=()=>({version:2,settings:{},legacyLogs:[],plans:[],boms:[],baselines:[],readings:[],anomalies:[],workOrders:[],repairRequests:[],paymentRequests:[],tires:[],tireEvents:[],alerts:[],audit:[]});
const bootstrap={equipment:[{id:'X00001',plate:'TEST01',stationId:'T01',unit:'km'},{id:'X00002',plate:'TEST02',stationId:'T02',unit:'km'}],stations:[{id:'T01'},{id:'T02'}],customers:[{id:'PRIVATE-CUSTOMER'}],employees:[{id:'E1',code:'E1',name:'Test Employee',stationId:'T01',salary:999999}],payroll:[{id:'PRIVATE-SALARY',stationId:'T02'}],bankAccounts:[{id:'PRIVATE-BANK'}]};

test('tài khoản local, phiên cookie, CSRF, quyền và phạm vi trạm được kiểm tra ở backend',async t=>{
 const auth=openAuthStore(':memory:'),maintenance=openMaintenanceStore(':memory:'),fuel=openFuelStore(':memory:');
 const handler=createErpHandler(maintenance,undefined,fuel,auth,{bootstrap});
 try{
  const admin=await auth.createUser({username:'test-admin',role:ADMIN,password,stationScope:'ALL'}),tech=await auth.createUser({username:'test-tech',role:'Kỹ thuật bảo trì',password,stationScope:'T01'}),driver=await auth.createUser({username:'test-driver',role:'Lái Xe',password,stationScope:'T01'});
  const root=await auth.login('test-admin',password),worker=await auth.login('test-tech',password),reader=await auth.login('test-driver',password);
  await t.test('chưa đăng nhập không đọc được dữ liệu hoặc tệp nghiệp vụ',async()=>{
   for(const path of ['/api/maintenance/state','/api/fuel/state','/erp_data.js','/tracking_inbox.js','/database/auth.sqlite'])assert.equal((await call(handler,'GET',path)).status,401);
   const r=await call(handler,'GET','/');assert.equal(r.status,303);assert.equal(r.headers.Location,'/login.html');
  });
  await t.test('cookie HttpOnly SameSite, token không xuất hiện trong JSON',async()=>{
   const r=await call(handler,'POST','/api/auth/login',{username:'test-admin',password});assert.equal(r.status,200);assert.match(r.headers['Set-Cookie'],/HttpOnly/);assert.match(r.headers['Set-Cookie'],/SameSite=Strict/);assert.equal(JSON.parse(r.body).token,undefined);assert.ok(!r.body.includes('password_hash'));
  });
  await t.test('chặn CORS, CSRF, Host giả và token giả',async()=>{
   assert.equal((await call(handler,'GET','/api/maintenance/state',null,root,{origin:'https://outside.invalid'})).status,403);
   assert.equal((await call(handler,'GET','/api/maintenance/state',null,root,{host:'evil.invalid:5001'})).status,403);
   assert.equal((await call(handler,'POST','/api/admin/users',{},root,{'x-csrf-token':''})).status,403);
   assert.equal((await call(handler,'GET','/api/admin/users',null,{token:'forged'})).status,401);
   assert.equal((await call(handler,'POST','/api/admin/users','{"__proto__":{}}',root)).status,400);
  });
  await t.test('người thường không xem tài khoản, nâng quyền hoặc ghi dữ liệu',async()=>{
   for(const route of ['/api/admin/users','/api/admin/permissions'])assert.equal((await call(handler,'GET',route,null,reader)).status,403);
   assert.equal((await call(handler,'POST','/api/admin/users',{role:ADMIN},worker)).status,403);
   assert.equal((await call(handler,'PUT','/api/maintenance/state',{state:blank(),assets:[],baseRevision:0},reader)).status,403);
  });
  await t.test('lọc dữ liệu bootstrap và loại bỏ thông tin nhân sự/tài chính ngoài quyền',async()=>{
   const r=await call(handler,'GET','/erp_data.js',null,worker),data=JSON.parse(String(r.body).replace(/^window.ERP_DB=/,'').replace(/;$/,''));assert.equal(data.equipment.length,1);assert.equal(data.equipment[0].stationId,'T01');assert.deepEqual(data.bankAccounts,[]);assert.deepEqual(data.customers,[]);assert.deepEqual(data.payroll,[]);assert.equal(data.employees[0].salary,undefined);
  });
  const state=blank();state.repairRequests=[{id:'R1',assetId:'X00001',stationId:'T01',status:'Phê duyệt'},{id:'R2',assetId:'X00002',stationId:'T02',status:'Phê duyệt'}];maintenance.write(state,bootstrap.equipment,0);
  await t.test('không đọc trạm khác; ghi cục bộ không xóa phiếu của trạm khác',async()=>{
   const visible=JSON.parse((await call(handler,'GET','/api/maintenance/state',null,worker)).body);assert.equal(visible.state.repairRequests.length,1);
   visible.state.repairRequests[0].description='Sửa mô tả';const r=await call(handler,'PUT','/api/maintenance/state',{...visible,baseRevision:visible.revision,assets:[bootstrap.equipment[0]]},worker);assert.equal(r.status,200);assert.equal(maintenance.read().state.repairRequests.length,2);
  });
  await t.test('không giả trạm, đọc ID trạm khác hoặc tự phê duyệt qua gói đồng bộ',async()=>{
   const snapshot=JSON.parse((await call(handler,'GET','/api/maintenance/state',null,worker)).body),payload={baseRevision:snapshot.revision,state:snapshot.state,assets:[{...bootstrap.equipment[1],stationId:'T01'}]};assert.equal((await call(handler,'PUT','/api/maintenance/state',payload,worker)).status,403);
   payload.assets=[bootstrap.equipment[0]];payload.state.repairRequests[0].status='Garage BG';assert.equal((await call(handler,'PUT','/api/maintenance/state',payload,worker)).status,403);
   payload.state.repairRequests[0].status='Phê duyệt';payload.state.repairRequests[0].approvedBy='test-admin';assert.equal((await call(handler,'PUT','/api/maintenance/state',payload,worker)).status,403);
   delete payload.state.repairRequests[0].approvedBy;payload.state.settings={approvalLimit:0};assert.equal((await call(handler,'PUT','/api/maintenance/state',payload,worker)).status,403);
  });
  await t.test('đổi quyền có tác dụng ngay, chặn phân quyền sai và giữ Admin cuối cùng',async()=>{
   const staleRoot=await auth.login('test-admin',password);
   auth.savePermissions({'maintenance|Kỹ thuật bảo trì':{view:false,edit:false}},admin.id);
   assert.equal((await call(handler,'POST','/api/auth/logout',{},staleRoot,{'x-btnt-context':staleRoot.context})).status,200);assert.equal(auth.verifyToken(staleRoot.token).ok,false);assert.equal((await call(handler,'GET','/api/maintenance/state',null,worker)).status,403);
   assert.throws(()=>auth.savePermissions({'admin|Lái Xe':{edit:true}},admin.id));
   await assert.rejects(auth.updateUser(admin.id,{active:false},tech.id),/ít nhất/);
  });
  await t.test('khóa tài khoản, đổi mật khẩu và đăng xuất thu hồi phiên',async()=>{
   await auth.updateUser(tech.id,{active:false},admin.id);assert.equal(auth.verifyToken(worker.token).ok,false);
   await auth.updateUser(driver.id,{password:'New-Test-Password-2026'},admin.id);assert.equal(auth.verifyToken(reader.token).ok,false);assert.equal((await auth.login('test-driver',password)).ok,false);
   auth.revokeToken(root.token);assert.equal(auth.verifyToken(root.token).ok,false);
  });
  await t.test('hết hạn phiên, idle timeout, chống đoán mật khẩu và SQL injection',async()=>{
   const login=await auth.login('test-admin',password),original=Date.now;try{Date.now=()=>original()+31*60000;assert.equal(auth.verifyToken(login.token).ok,false)}finally{Date.now=original}
   for(let i=0;i<5;i++)assert.equal((await auth.login('test-admin','wrong')).ok,false);
   assert.equal((await auth.login('TEST-ADMIN',password)).status,429);
   assert.equal((await auth.login("' OR 1=1 --",password)).ok,false);
  });
  await t.test('không lộ thư mục backend, database, backup hoặc báo lỗi nội bộ',async()=>{
   const active=await auth.login('test-driver','New-Test-Password-2026');
   for(const path of ['/database/bootstrap.cjs','/backend/auth.mjs','/backups/any.json','/.tracking-private/credentials.xml','/%2e%2e%5cbackend%5cauth.mjs'])assert.equal((await call(handler,'GET',path,null,active)).status,404);
   assert.match((await call(handler,'GET','/index.html',null,active)).headers['Content-Security-Policy'],/connect-src 'self'/);
  });
 }finally{auth.close();maintenance.close();fuel.close()}
});

test('salt mật khẩu khác nhau và ciphertext AES-GCM không dùng được với khóa người khác',async()=>{
 assert.notEqual(await hashPassword(password),await hashPassword(password));
 const key=new Uint8Array(32).fill(1),nonce=new Uint8Array(12).fill(2),data=new TextEncoder().encode('PRIVATE'),cipher=gcm(key,nonce).encrypt(data);
 assert.deepEqual(gcm(key,nonce).decrypt(cipher),data);assert.throws(()=>gcm(new Uint8Array(32).fill(3),nonce).decrypt(cipher));cipher[0]^=1;assert.throws(()=>gcm(key,nonce).decrypt(cipher));
});
