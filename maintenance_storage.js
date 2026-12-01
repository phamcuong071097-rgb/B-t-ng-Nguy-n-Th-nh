// IndexedDB owns maintenance v2; localStorage is only a migration source.
(function(root){
'use strict';
const clone=x=>x==null?x:JSON.parse(JSON.stringify(x));
function openDriver(indexedDB,name){return new Promise((resolve,reject)=>{
 if(!indexedDB)return reject(Error('Trình duyệt không hỗ trợ IndexedDB. Dữ liệu cũ được giữ nguyên.'));
 const request=indexedDB.open(name,1);let blocked=false;
 request.onupgradeneeded=()=>{if(!request.result.objectStoreNames.contains('kv'))request.result.createObjectStore('kv')};
 request.onerror=()=>reject(request.error||Error('Không mở được IndexedDB.'));
 request.onblocked=()=>{blocked=true;reject(Error('IndexedDB đang bị tab khác chặn. Đóng các tab ứng dụng khác và tải lại.'))};
 request.onsuccess=()=>{const db=request.result;if(blocked){db.close();return}db.onversionchange=()=>db.close();
  resolve({readMany:keys=>new Promise((yes,no)=>{const tx=db.transaction('kv','readonly'),store=tx.objectStore('kv'),values={};for(const key of keys){const r=store.get(key);r.onsuccess=()=>values[key]=r.result}tx.oncomplete=()=>yes(values);tx.onerror=tx.onabort=()=>no(tx.error||Error('Không đọc được IndexedDB.'))}),
   read:key=>new Promise((yes,no)=>{const tx=db.transaction('kv','readonly'),r=tx.objectStore('kv').get(key);let value;r.onsuccess=()=>value=r.result;tx.oncomplete=()=>yes(value);tx.onerror=tx.onabort=()=>no(tx.error||Error('Không đọc được IndexedDB.'))}),
   commit:(state,expected,meta,backups={})=>new Promise((yes,no)=>{const tx=db.transaction('kv','readwrite'),store=tx.objectStore('kv'),r=store.get('meta');let error,version;
    r.onsuccess=()=>{const prior=r.result||{version:0};if(prior.version!==expected){error=Error('Dữ liệu Bảo dưỡng đã thay đổi ở tab khác. Tải lại trang trước khi sửa tiếp.');error.code='CONFLICT';tx.abort();return}version=expected+1;store.put(clone(state),'state');store.put({...prior,...meta,version},'meta');for(const [key,value]of Object.entries(backups))store.put(clone(value),'backup:'+key)};
    tx.oncomplete=()=>yes(version);tx.onabort=tx.onerror=()=>no(error||tx.error||Error('Không lưu được IndexedDB; giao dịch đã hoàn tác.'));
   }),close:()=>db.close()});
 };
})}
function create({indexedDB=root.indexedDB,localStorage=root.localStorage,name='btnt-maintenance-v2',driver:provided}={}){
 let driver,cache=null,meta={version:0,dirty:false,remoteRevision:0},initialized=false,tail=Promise.resolve(),failed=null;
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
   if(raw&&cache){const backup=await driver.read('backup:localStorage_v2');if(backup&&JSON.stringify(backup)===JSON.stringify(JSON.parse(raw))){if(localStorage.getItem('beton_maintenance_v2')!==raw)throw Error('Dữ liệu cũ vừa thay đổi. Đóng tab cũ và tải lại.');localStorage.removeItem('beton_maintenance_v2')}else if(!legacy)throw Error('Đang có cả bản localStorage và IndexedDB khác nhau. Cần đối chiếu trước khi ghi; không tự ghi đè.')}
   initialized=true;announce(meta.version);return api.read();
  },
  read(){if(!initialized)throw Error('IndexedDB chưa sẵn sàng.');return clone(cache)},
  getSnapshot(){return initialized?clone(cache):null},
  metadata(){return {...meta}},isReady:()=>initialized,isFailed:()=>!!failed,
  write(value,options={}){const candidate=clone(value);const run=tail.catch(()=>{}).then(async()=>{if(!initialized)throw Error('IndexedDB chưa sẵn sàng.');if(failed)throw failed;const nextMeta={dirty:options.dirty??true,remoteRevision:options.remoteRevision??meta.remoteRevision};try{const version=await driver.commit(candidate,meta.version,nextMeta,options.backups||{});cache=candidate;meta={...meta,...nextMeta,version};announce(version);return api.read()}catch(error){if(error.code==='CONFLICT')failed=error;throw error}});tail=run;return run},
  async markSynced(revision,expectedVersion){if(meta.version!==expectedVersion)return false;await api.write(cache,{dirty:false,remoteRevision:revision});return true},
  close(){channel?.close();driver?.close()}
 };return api;
}
const exported={create,openDriver};if(typeof module!=='undefined')module.exports=exported;else{root.MaintenanceStorageFactory=exported;root.MaintenanceStorage=create()}
})(typeof window!=='undefined'?window:globalThis);
