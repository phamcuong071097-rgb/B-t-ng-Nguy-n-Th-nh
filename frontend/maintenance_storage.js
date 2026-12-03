// IndexedDB owns maintenance v2; localStorage is only a migration source.
(function(root){
'use strict';
const clone=x=>x==null?x:JSON.parse(JSON.stringify(x));
const equal=(a,b)=>{const stable=v=>Array.isArray(v)?v.map(stable):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,stable(v[k])])):v;return JSON.stringify(stable(a))===JSON.stringify(stable(b))};
// Merge independent edits against the migration copy; retain both original snapshots.
function reconcile(current,legacy,base,preference){
 const conflicts=[],details=[];
 function merge(a,b,old,path){
  if(equal(a,b))return clone(a);if(equal(b,old))return clone(a);if(equal(a,old))return clone(b);
  if(path.endsWith('.updatedAt')&&Number.isFinite(Date.parse(a))&&Number.isFinite(Date.parse(b)))return Date.parse(a)>Date.parse(b)?a:b;
  if(Array.isArray(a)&&Array.isArray(b)&&[...a,...b].every(r=>r&&typeof r==='object'&&r.id)){
   const am=new Map(a.map(r=>[r.id,r])),bm=new Map(b.map(r=>[r.id,r])),om=new Map((old||[]).map(r=>[r.id,r]));
   if(am.size!==a.length||bm.size!==b.length){conflicts.push(path);return clone(a)}
   return [...new Set([...am.keys(),...bm.keys()])].map(id=>merge(am.get(id),bm.get(id),om.get(id),path+'.'+id)).filter(r=>r!==undefined);
  }
  if(a&&b&&typeof a==='object'&&typeof b==='object'&&!Array.isArray(a)&&!Array.isArray(b)){
   return Object.fromEntries([...new Set([...Object.keys(a),...Object.keys(b)])].map(k=>[k,merge(a[k],b[k],old?.[k],path+'.'+k)]).filter(([,v])=>v!==undefined));
  }
  conflicts.push(path);details.push({path,indexeddb:clone(a),localStorage:clone(b)});return clone(preference==='localStorage'?b:a);
 }
 const state=merge(current,legacy,base,'state');return{state,conflicts,details};
}
function openDriver(indexedDB,name){return new Promise((resolve,reject)=>{
 if(!indexedDB)return reject(Error('Trình duyệt không hỗ trợ IndexedDB. Dữ liệu cũ được giữ nguyên.'));
 const pack=(k,v)=>root.BTNTCache&&k!=='meta'?root.BTNTCache.seal(k,JSON.stringify(v)):clone(v),unpack=(k,v)=>v===undefined?v:root.BTNTCache&&k!=='meta'?JSON.parse(root.BTNTCache.open(k,v)):v;
 const request=indexedDB.open(name,1);let blocked=false;
 request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains('kv'))request.result.createObjectStore('kv')};
 request.onerror=()=>reject(request.error||Error('Không mở được IndexedDB.'));
 request.onblocked=()=>{blocked=true;reject(Error('IndexedDB đang bị tab khác chặn. Đóng các tab ứng dụng khác và tải lại.'))};
 request.onsuccess=()=>{const db=request.result;if(blocked){db.close();return}db.onversionchange=()=>db.close();
  resolve({readMany:keys=>new Promise((yes,no)=>{const tx=db.transaction('kv','readonly'),store=tx.objectStore('kv'),values={};for(const key of keys){const r=store.get(key);r.onsuccess=()=>{try{values[key]=unpack(key,r.result)}catch(e){tx.abort();no(e)}}}tx.oncomplete=()=>yes(values);tx.onerror=tx.onabort=()=>no(tx.error||Error('Không đọc được IndexedDB.'))}),
   read:key=>new Promise((yes,no)=>{const tx=db.transaction('kv','readonly'),r=tx.objectStore('kv').get(key);let value;r.onsuccess=()=>{try{value=unpack(key,r.result)}catch(e){tx.abort();no(e)}};tx.oncomplete=()=>yes(value);tx.onerror=tx.onabort=()=>no(tx.error||Error('Không đọc được IndexedDB.'))}),
   commit:(state,expected,meta,backups={})=>new Promise((yes,no)=>{const tx=db.transaction('kv','readwrite'),store=tx.objectStore('kv'),r=store.get('meta');let error,version;
    r.onsuccess=()=>{const prior=r.result||{version:0};if(prior.version!==expected){error=Error('Dữ liệu Bảo dưỡng đã thay đổi ở tab khác. Tải lại trang trước khi sửa tiếp.');error.code='CONFLICT';tx.abort();return}version=expected+1;store.put(pack('state',state),'state');store.put({...prior,...meta,version},'meta');for(const [key,value]of Object.entries(backups))store.put(pack('backup:'+key,value),'backup:'+key)};
    tx.oncomplete=()=>yes(version);tx.onabort=tx.onerror=()=>no(error||tx.error||Error('Không lưu được IndexedDB; giao dịch đã hoàn tác.'));
   }),close:()=>db.close()});
 };
})}
function create({indexedDB=root.indexedDB,localStorage=root.localStorage,name='btnt-maintenance-v2'+(root.BTNT_STORAGE_NAMESPACE?':'+root.BTNT_STORAGE_NAMESPACE:''),driver:provided}={}){
 let driver,cache=null,meta={version:0,dirty:false,remoteRevision:0},initialized=false,tail=Promise.resolve(),failed=null,pending=null;
 const channel=!provided&&typeof window!=='undefined'&&root.BroadcastChannel?new root.BroadcastChannel(name):null;
 const announce=version=>{try{channel?.postMessage({version})}catch{/* Notifications must not turn a committed write into a reported failure. */}};
 const readCurrent=async()=>driver.readMany?driver.readMany(['state','meta']):{state:await driver.read('state'),meta:await driver.read('meta')};
 if(channel)channel.onmessage=event=>{if(initialized&&Number(event.data?.version)>meta.version){failed=Error('Dữ liệu Bảo dưỡng vừa được sửa ở tab khác. Tải lại trang để lấy phiên bản mới.');failed.code='CONFLICT'}};
 const api={
  async initialize(){if(initialized)return api.read();driver=provided||await openDriver(indexedDB,name);const current=await readCurrent(),stored=current.state;meta=current.meta||meta;
   const raw=localStorage?.getItem('beton_maintenance_v2');let legacy=null;
   if(!stored&&raw){try{legacy=JSON.parse(raw)}catch{throw Error('Dữ liệu bảo dưỡng cũ bị lỗi JSON; đã giữ nguyên, không khởi tạo dữ liệu rỗng.')}if(legacy?.version!==2)throw Error('Phiên bản dữ liệu cũ không hợp lệ; cần đối chiếu trước khi chuyển.')}
   if(!stored&&legacy){const migratedMeta={dirty:localStorage.getItem('beton_maintenance_sync_dirty')==='1',remoteRevision:Number(localStorage.getItem('beton_maintenance_remote_revision')||0),migratedAt:new Date().toISOString()};
    await driver.commit(legacy,meta.version,migratedMeta,{localStorage_v2:legacy});
    const checked=await readCurrent();if(JSON.stringify(checked.state)!==JSON.stringify(legacy))throw Error('Đối chiếu sau chuyển đổi không khớp. Bản localStorage vẫn được giữ.');cache=checked.state;meta=checked.meta;
   }else{cache=stored||null;if(cache&&cache.version!==2)throw Error('Dữ liệu IndexedDB không đúng phiên bản v2.')}
   // Remove only the exact verified legacy copy; never remove a newer edit from another old tab.
   if(raw&&cache){
    let local;try{local=JSON.parse(raw)}catch{throw Error('Dữ liệu bảo dưỡng cũ bị lỗi JSON; đã giữ nguyên.')}
    if(local?.version!==2)throw Error('Phiên bản dữ liệu cũ không hợp lệ.');
    const backup=await driver.read('backup:localStorage_v2');
    if(!equal(backup,local)&&!equal(cache,local)){
     const normalize=v=>v&&root.EquipmentCodes?root.EquipmentCodes.maintenance(v,cache):v;
     const result=reconcile(normalize(cache),normalize(local),normalize(backup));
     if(result.conflicts.length){pending={raw,local,current:cache,base:backup,version:meta.version,conflicts:result.conflicts,details:result.details};const error=Error('Hai bản Bảo dưỡng có '+result.conflicts.length+' trường cùng thay đổi. Cần chọn bản chuẩn sau khi sao lưu.');error.code='RECONCILE';error.conflicts=result.conflicts;throw error}
     if(localStorage.getItem('beton_maintenance_v2')!==raw)throw Error('Dữ liệu cũ vừa thay đổi. Đóng tab cũ và tải lại.');
     await driver.commit(result.state,meta.version,{dirty:true,reconciledAt:new Date().toISOString()},{localStorage_v2:local,pre_reconcile_indexeddb:cache,pre_reconcile_localStorage:local});
     const checked=await readCurrent();if(!equal(checked.state,result.state))throw Error('Đối chiếu sau hợp nhất không khớp. Bản cũ vẫn được giữ.');cache=checked.state;meta=checked.meta;
    }
    if(localStorage.getItem('beton_maintenance_v2')!==raw)throw Error('Dữ liệu cũ vừa thay đổi. Đóng tab cũ và tải lại.');localStorage.removeItem('beton_maintenance_v2');
   }
   initialized=true;announce(meta.version);return api.read();
  },
  read(){if(!initialized)throw Error('IndexedDB chưa sẵn sàng.');return clone(cache)},
  conflict(){return clone(pending)},
  async resolveConflict(preference){
   if(!pending||!['indexeddb','localStorage'].includes(preference))throw Error('Chưa chọn bản chuẩn hợp lệ.');
   if(localStorage.getItem('beton_maintenance_v2')!==pending.raw)throw Error('Bản cũ vừa thay đổi; tải lại để đối chiếu.');
   const normalize=v=>v&&root.EquipmentCodes?root.EquipmentCodes.maintenance(v,pending.current):v;
   const result=reconcile(normalize(pending.current),normalize(pending.local),normalize(pending.base),preference);
   await driver.commit(result.state,pending.version,{dirty:true,reconciledAt:new Date().toISOString(),reconcilePreference:preference},{localStorage_v2:pending.local,pre_reconcile_indexeddb:pending.current,pre_reconcile_localStorage:pending.local});
   const checked=await readCurrent();if(!equal(checked.state,result.state))throw Error('Đối chiếu không khớp; hai bản gốc vẫn được giữ.');
   if(localStorage.getItem('beton_maintenance_v2')!==pending.raw)throw Error('Bản cũ vừa thay đổi; tải lại để đối chiếu.');
   localStorage.removeItem('beton_maintenance_v2');cache=checked.state;meta=checked.meta;pending=null;initialized=true;announce(meta.version);return api.read();
  },
  getSnapshot(){return initialized?clone(cache):null},
  metadata(){return {...meta}},isReady:()=>initialized,isFailed:()=>!!failed,
  write(value,options={}){const candidate=clone(value);const run=tail.catch(()=>{}).then(async()=>{if(!initialized)throw Error('IndexedDB chưa sẵn sàng.');if(failed)throw failed;const nextMeta={dirty:options.dirty??true,remoteRevision:options.remoteRevision??meta.remoteRevision};try{const version=await driver.commit(candidate,meta.version,nextMeta,options.backups||{});cache=candidate;meta={...meta,...nextMeta,version};announce(version);return api.read()}catch(error){if(error.code==='CONFLICT')failed=error;throw error}});tail=run;return run},
  async markSynced(revision,expectedVersion){if(meta.version!==expectedVersion)return false;await api.write(cache,{dirty:false,remoteRevision:revision});return true},
  close(){channel?.close();driver?.close()}
 };return api;
}
const exported={create,openDriver,reconcile};if(typeof module!=='undefined')module.exports=exported;else{root.MaintenanceStorageFactory=exported;root.MaintenanceStorage=create()}
})(typeof window!=='undefined'?window:globalThis);
