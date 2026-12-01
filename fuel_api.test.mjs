import test from 'node:test';
import assert from 'node:assert/strict';
import { createMaintenanceHandler } from './maintenance_api.mjs';
import { openMaintenanceStore } from './maintenance_store.mjs';
import { openFuelStore } from './fuel_store.mjs';

function call(handler, method, url, payload) {
  const request={method,url,async *[Symbol.asyncIterator](){if(payload!==undefined)yield Buffer.from(JSON.stringify(payload))}};
  const response={status:null,headers:null,body:null,writeHead(status,headers){this.status=status;this.headers=headers},end(body){this.body=body}};
  return handler(request,response).then(()=>response);
}

test('API SQLite nhiên liệu đọc, ghi, lọc thiết bị và chặn ghi đè phiên bản cũ',async()=>{
  const maintenance=openMaintenanceStore(':memory:'),fuel=openFuelStore(':memory:'),handler=createMaintenanceHandler(maintenance,undefined,fuel);
  try{
    const empty=await call(handler,'GET','/api/fuel/state');
    assert.equal(empty.status,200);assert.equal(JSON.parse(empty.body).revision,0);
    const state={version:1,norms:[{id:'N1',assetId:'X001',stationId:'T01',value:40,unit:'km',effectiveFrom:'2026-11-01',status:'Hiệu lực',createdBy:'admin'}],issues:[{id:'I1',assetId:'X001',stationId:'T01',date:'2026-11-15',liters:100,unitPrice:20000,total:2000000,status:'Hợp lệ',createdBy:'admin'}],readings:[],anomalies:[],audit:[]};
    const payload={baseRevision:0,state,assets:[{id:'X001',stationId:'T01',type:'Xe bồn',plate:'51C-001'}]};
    assert.equal((await call(handler,'PUT','/api/fuel/state',payload)).status,200);
    const saved=JSON.parse((await call(handler,'GET','/api/fuel/state')).body);
    assert.equal(saved.revision,1);assert.equal(saved.state.norms[0].value,40);assert.equal(saved.state.issues[0].total,2000000);
    assert.equal((await call(handler,'PUT','/api/fuel/state',payload)).status,409);
    const overlap={...state,norms:[...state.norms,{id:'N2',assetId:'X001',stationId:'T01',value:45,unit:'km',effectiveFrom:'2026-11-20',createdBy:'admin'}]};
    const rejected=await call(handler,'PUT','/api/fuel/state',{baseRevision:1,state:overlap,assets:payload.assets});
    assert.equal(rejected.status,400);
    assert.match(JSON.parse(rejected.body).error,/chồng lấn/);
    const equipment=JSON.parse((await call(handler,'GET','/api/fuel/equipment?page=1&limit=25&station=T01')).body);
    assert.equal(equipment.total,1);assert.equal(equipment.items[0].id,'X001');
  }finally{fuel.close();maintenance.close();}
});
