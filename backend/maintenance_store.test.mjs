import test from 'node:test';
import assert from 'node:assert/strict';
import { openMaintenanceStore } from './maintenance_store.mjs';

test('migration SQLite, khóa ngoại, phân trang và chống ghi đè đồng thời', () => {
  const store=openMaintenanceStore(':memory:');
  try {
    const now='2026-11-26T00:00:00Z';
    const row=(id,assetId,extra={})=>({id,assetId,createdAt:now,updatedAt:now,createdBy:'test',...extra});
    const state={version:2,settings:{warningKm:500},legacyLogs:[],plans:[row('P1','X001',{name:'Cấp 1',cycleKm:5000})],boms:[row('B1',null,{planId:'P1',version:1})],baselines:[row('L1','X001',{planId:'P1',lastKm:10000})],readings:[],anomalies:[],workOrders:[row('W1','X001',{planId:'P1',status:'Hoàn thành'})],repairRequests:[],paymentRequests:[row('PAY1','X001',{sourceType:'maintenance',sourceId:'W1',amount:215000,date:'2026-11-26',status:'Chờ duyệt'})],tires:[],tireEvents:[],alerts:[],audit:[]};
    state.maintenanceTrackingResetVersion=1;
    state.maintenanceTrackingReset={at:now,baselineIds:['old-baseline'],completedOrderIds:['old-order']};
    state.legacyBomImports=['X001'];
    assert.equal(store.read().revision,0);
    assert.equal(store.write(state,[{id:'X001',stationId:'T01',type:'Xe bồn',name:'Xe 1'}],0).revision,1);
    assert.equal(store.read().state.workOrders[0].id,'W1');
    assert.deepEqual(store.read().state.maintenanceTrackingReset,state.maintenanceTrackingReset);
    assert.deepEqual(store.read().state.legacyBomImports,['X001']);
    assert.equal(store.read().state.maintenanceTrackingResetVersion,1);
    assert.equal(store.read().state.paymentRequests[0].amount,215000);
    assert.equal(store.listEquipment(1,25,'T01').total,1);
    assert.throws(()=>store.write(state,[],0),/đã thay đổi/);
    assert.equal(store.write({...state,workOrders:[]},[],1).revision,2);
    assert.ok(store.read().state.workOrders.find(item=>item.id==='W1').deletedAt);
    assert.throws(()=>store.write({...state,workOrders:[row('W2','NO-ASSET',{planId:'P1'})]},[],2),/FOREIGN KEY/);
    assert.equal(store.revision(),2);
  } finally {store.close();}
});
