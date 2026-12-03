import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync,writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openAuthStore } from './auth.mjs';
import { openMaintenanceStore } from './maintenance_store.mjs';
import { createErpHandler } from './erp_api.mjs';
import { ADMIN } from './security.mjs';
import { call } from './test_support.mjs';
test('bản cache phục hồi chỉ gửi cho Admin ALL; phiên nhân viên không nhận dữ liệu phục hồi',async()=>{
 const folder=mkdtempSync(join(tmpdir(),'btnt-recovery-')),file=join(folder,'recovery.json');
 writeFileSync(file,JSON.stringify({id:'TEST-RECOVERY',storage:{beton_test:JSON.stringify([{id:'PRIVATE-RECOVERY',name:'</script><script>bad()</script>'}])}}));
 const auth=openAuthStore(':memory:'),store=openMaintenanceStore(':memory:');
 try{
  for(const [username,role,stationScope]of [['normal-admin',ADMIN,'ALL'],['driver','Lái Xe','T01']])await auth.createUser({username,role,stationScope,password:'Local-Test-Password-2026'});
  const handler=createErpHandler(store,undefined,null,auth,{bootstrap:{equipment:[]},recoveryFile:file});
  const admin=await auth.login('normal-admin','Local-Test-Password-2026'),driver=await auth.login('driver','Local-Test-Password-2026');
  const root=await call(handler,'GET','/index.html',undefined,admin),scoped=await call(handler,'GET','/index.html',undefined,driver);
  assert.equal(root.status,200);assert.match(String(root.body),/window\.__BTNT_RECOVERY=/);assert.match(String(root.body),/PRIVATE-RECOVERY/);assert.ok(!String(root.body).includes('</script><script>bad()'));
  assert.equal(scoped.status,200);assert.ok(!String(scoped.body).includes('PRIVATE-RECOVERY'));assert.ok(!String(scoped.body).includes('window.__BTNT_RECOVERY='));
 }finally{auth.close();store.close()}
});
