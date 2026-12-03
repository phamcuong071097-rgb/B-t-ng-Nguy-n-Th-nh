(function(root){
'use strict';
function commit(storage,key,candidate){
 const payload=JSON.stringify(candidate),dirtyKey='beton_maintenance_sync_dirty',oldDirty=storage.getItem(dirtyKey);
 // The state key is the commit point. Never expose candidate in application memory before this succeeds.
 try{storage.setItem(dirtyKey,'1');storage.setItem(key,payload)}catch(error){
  try{if(oldDirty==null)storage.removeItem(dirtyKey);else storage.setItem(dirtyKey,oldDirty)}catch{}
  if(error.name==='QuotaExceededError'||/quota/i.test(error.message||'')){const e=Error('Bộ nhớ trình duyệt không đủ để lưu lô nhập này. Không có phiếu mới nào được thêm; dữ liệu trước nhập vẫn giữ nguyên. Bản sao JSON đã được tải xuống. Không nhập lại liên tục; cần lưu dữ liệu trên máy chủ hoặc chuyển bộ lưu trữ.');e.code='STORAGE_FULL';throw e}
  throw error;
 }
 return payload.length;
}
root.MaintenanceImportCommit={commit};if(typeof module!=='undefined')module.exports=root.MaintenanceImportCommit;
})(typeof window!=='undefined'?window:globalThis);
