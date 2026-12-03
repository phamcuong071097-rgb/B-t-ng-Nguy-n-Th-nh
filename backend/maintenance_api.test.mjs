import test from 'node:test';
import assert from 'node:assert/strict';
import { createErpHandler } from './erp_api.mjs';
import { openMaintenanceStore } from './maintenance_store.mjs';

import {adminAuth,requestHeaders} from './test_support.mjs';
let testSession;
function call(handler,method,url,payload) {
  const request={method,url,headers:requestHeaders(testSession),async *[Symbol.asyncIterator](){if(payload!==undefined)yield Buffer.from(JSON.stringify(payload))}};
  const response={status:null,headers:null,body:null,writeHead(status,headers){this.status=status;this.headers=headers},end(body){this.body=body}};
  return handler(request,response).then(()=>response);
}

test('API đọc/ghi SQLite, chặn xung đột và phục vụ file giao diện', async () => {
  const {auth,session}=await adminAuth();testSession=session;const store=openMaintenanceStore(':memory:'),handler=createErpHandler(store,undefined,null,auth,{bootstrap:{equipment:[]}});
  try {
    const health=await call(handler,'GET','/api/maintenance/health');
    assert.equal(health.status,200);
    const blocked={writeHead(code){this.status=code},end(){}};
    await handler({method:'PUT',url:'/api/maintenance/state',headers:{origin:'https://outside.example',host:'127.0.0.1:5001'}},blocked);
    assert.equal(blocked.status,403);
    assert.equal(store.revision(),0);
    assert.equal(JSON.parse(health.body).revision,0);
    const file=await call(handler,'GET','/maintenance_module.js');
    assert.equal(file.status,200);
    assert.match(String(file.body),/MaintenanceApp/);
    const empty={version:2,settings:{},legacyLogs:[],plans:[],boms:[],baselines:[],readings:[],anomalies:[],workOrders:[],repairRequests:[],paymentRequests:[],tires:[],tireEvents:[],alerts:[],audit:[]};
    const payload={baseRevision:0,state:empty,assets:[{id:'X001',stationId:'T01',type:'Xe bồn',name:'Xe 1'}]};
    const write=await call(handler,'PUT','/api/maintenance/state',payload);
    assert.equal(write.status,200);
    const saved=await call(handler,'GET','/api/maintenance/state');
    assert.equal(JSON.parse(saved.body).revision,1);
    assert.equal((await call(handler,'PUT','/api/maintenance/state',payload)).status,409);
    const page=await call(handler,'GET','/api/maintenance/equipment?page=1&limit=25&station=T01');
    assert.equal(JSON.parse(page.body).total,1);
  } finally {store.close();auth.close()}
});
