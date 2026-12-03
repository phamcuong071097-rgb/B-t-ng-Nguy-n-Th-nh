import test from 'node:test';
import assert from 'node:assert/strict';
import Core from '../frontend/maintenance_core.js';
test('ghép bản khôi phục không hồi sinh mốc cũ đã bỏ; vẫn giữ mốc nhập tay và bản gốc',()=>{
 const original={version:2,baselines:[{id:'legacy-baseline-BD-M001',lastDate:'2026-09-04',lastHours:18500,deletedAt:'2026-11-26T07:17:12Z'}],maintenanceTrackingResetVersion:1,maintenanceTrackingReset:{baselineIds:[],completedOrderIds:[]}};
 const migrated={version:2,baselines:[{id:'legacy-baseline-BD-M001',lastDate:'2026-09-04',lastHours:18500,updatedAt:'2026-12-01T09:09:18Z'},{id:'BASE-MANUAL',lastDate:'2026-12-02',lastHours:10,manualAnchor:true}]};
 const result=Core.mergeStates(migrated,original).state;
 assert.ok(result.maintenanceTrackingReset.baselineIds.includes('legacy-baseline-BD-M001'));assert.ok(!result.maintenanceTrackingReset.baselineIds.includes('BASE-MANUAL'));assert.equal(result.baselines.length,2);assert.equal(original.baselines[0].lastHours,18500);
});
