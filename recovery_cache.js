// Restore recovered application caches once per account, retaining edits and a rollback copy.
(function(root){
'use strict';
const copy=v=>v===undefined?undefined:JSON.parse(JSON.stringify(v));
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function merge(base,current,incoming){
 if(current===undefined||equal(current,base))return copy(incoming);
 if(incoming===undefined||equal(incoming,base)||equal(current,incoming))return copy(current);
 if(Array.isArray(current)&&Array.isArray(incoming)){
  const id=r=>r?.id||r?.code||r?.slipNo||r?.orderNo||(r?.whCode&&r?.matId?JSON.stringify([r.whCode,r.matId]):null);
  const keyed=rows=>rows.every(r=>r&&typeof r==='object'&&id(r))&&new Set(rows.map(id)).size===rows.length;
  if(keyed(current)&&keyed(incoming)){
   const cm=new Map(current.map(r=>[id(r),r])),im=new Map(incoming.map(r=>[id(r),r])),bm=new Map((Array.isArray(base)?base:[]).map(r=>[id(r),r]));
   return [...new Set([...im.keys(),...cm.keys()])].map(id=>merge(bm.get(id),cm.get(id),im.get(id)));
  }
  return [...new Map([...incoming,...current].map(r=>[JSON.stringify(r),copy(r)])).values()];
 }
 if(current&&incoming&&typeof current==='object'&&typeof incoming==='object'&&!Array.isArray(current)&&!Array.isArray(incoming))return Object.fromEntries([...new Set([...Object.keys(incoming),...Object.keys(current)])].map(k=>[k,merge(base?.[k],current[k],incoming[k])]));
 return copy(current);
}
function apply(storage,payload){
 if(!payload?.id||!payload.storage)return false;
 const marker='beton_data_recovery_applied_v1';if(storage.getItem(marker)===payload.id)return false;
 const entries=Object.entries(payload.storage),before=Object.fromEntries(entries.map(([k])=>[k,storage.getItem(k)]));
 const backupKey='beton_recovery_cache_backup_'+payload.id;
 try{
  storage.setItem(backupKey,JSON.stringify(before));
  for(const[k,text]of entries){
   if(!/^beton_/.test(k)||/auth|password|token|session|permission|server_url|sync_dirty|sync_base_revision|restore_pending/i.test(k))throw Error('Khóa khôi phục không hợp lệ.');
   const parse=v=>v===null||v===undefined?undefined:JSON.parse(v);
   const value=merge(parse(payload.baseStorage?.[k]),parse(before[k]),JSON.parse(text));storage.setItem(k,JSON.stringify(value));
  }
  storage.setItem(marker,payload.id);return true;
 }catch(error){for(const[k,v]of Object.entries(before))if(v===null)storage.removeItem(k);else storage.setItem(k,v);throw error}
}
const api={merge,apply};if(typeof module!=='undefined')module.exports=api;else root.RecoveryCache=api;
})(typeof window!=='undefined'?window:globalThis);
