// Same-origin cookies only; no password or session token in browser storage.
(function(){
 'use strict';
 const context=window.__BTNT_SESSION;
 if(!context){if(location.protocol==='file:')document.addEventListener('DOMContentLoaded',()=>{document.body.replaceChildren(Object.assign(document.createElement('p'),{textContent:'Hãy mở qua Chay-BTNT.cmd để đăng nhập và kiểm tra quyền trên máy chủ.'}))});return;}
 const originalFetch=window.fetch.bind(window),nativeStorage=window.localStorage,prefix='btnt:user:'+context.user.id+':'+context.context+':';
 window.BTNTCache=BTNTCrypto.createCache(context.cacheKey,prefix);
 BTNTCrypto.compactStorage(nativeStorage,prefix,window.BTNTCache);
 const keys=()=>Array.from({length:nativeStorage.length},(_,i)=>nativeStorage.key(i)).filter(k=>k.startsWith(prefix));
 const scoped={getItem:k=>window.BTNTCache.open(k,nativeStorage.getItem(prefix+k)),setItem:(k,v)=>nativeStorage.setItem(prefix+k,window.BTNTCache.seal(k,String(v))),removeItem:k=>nativeStorage.removeItem(prefix+k),key:i=>keys()[i]?.slice(prefix.length)??null,clear:()=>keys().forEach(k=>nativeStorage.removeItem(k))};
 Object.defineProperty(scoped,'length',{get:()=>keys().length});Object.defineProperty(window,'localStorage',{value:scoped});
 window.BTNT_STORAGE_NAMESPACE=context.user.id+':'+context.context;
 const recoveryBase=window.__BTNT_RECOVERY?.storage||{};
 if(context.retiredCaches?.length&&scoped.getItem('beton_retired_cache_import_v1')!=='1'){
  const before={},incoming={};
  for(const source of context.retiredCaches){const cache=BTNTCrypto.createCache(source.cacheKey,source.prefix);for(let i=0;i<nativeStorage.length;i++){const full=nativeStorage.key(i);if(!full.startsWith(source.prefix))continue;const key=full.slice(source.prefix.length);if(!window.BTNT_SHARED_KEYS?.[key])continue;const value=cache.open(key,nativeStorage.getItem(full));if(value!==null)incoming[key]=value;}}
  for(const[key,value]of Object.entries(incoming)){before[key]=scoped.getItem(key);const parse=v=>v==null?undefined:JSON.parse(v);scoped.setItem(key,JSON.stringify(window.RecoveryCache.merge(parse(recoveryBase[key]),parse(before[key]),JSON.parse(value))))}
  if(Object.keys(before).length)scoped.setItem('beton_retired_cache_backup_v1',JSON.stringify({before,incoming}));
  scoped.setItem('beton_retired_cache_import_v1','1');
 }
 delete context.retiredCaches;
 if(window.__BTNT_RECOVERY){try{window.BTNT_RECOVERY_ID=window.__BTNT_RECOVERY.id;window.RecoveryCache.apply(scoped,window.__BTNT_RECOVERY)}catch(error){document.addEventListener('DOMContentLoaded',()=>{document.body.replaceChildren(Object.assign(document.createElement('p'),{textContent:'Chưa áp dụng được bản khôi phục: '+error.message+'. Dữ liệu gốc vẫn được giữ trong bản sao lưu.'}))});throw error}finally{delete window.__BTNT_RECOVERY}}
 const channel=typeof BroadcastChannel==='function'?new BroadcastChannel('btnt-auth'):null;
 if(channel)channel.onmessage=()=>location.replace('/login.html');
 async function request(path,options={}){
  const url=new URL(path,location.href);if(url.origin!==location.origin)throw Error('Không gửi dữ liệu hoặc phiên đăng nhập sang máy chủ khác.');
  const headers=new Headers(options.headers);if(url.pathname.startsWith('/api/')){headers.set('X-BTNT-Context',context.context);if(!['GET','HEAD'].includes(String(options.method||'GET').toUpperCase()))headers.set('X-CSRF-Token',context.csrf);}
  const r=await originalFetch(url,{...options,headers,credentials:'same-origin',cache:'no-store'});
  if(r.status===401){channel?.postMessage('logout');window.__BTNT_SESSION=null;window.currentUserRole='';document.body.replaceChildren();location.replace('/login.html');}
  if(r.status===409&&url.pathname==='/api/auth/session')location.reload();
  return r;
 }
 window.fetch=request;
 if(context.sharedData&&window.SharedData){
  let button;
  const onStatus=value=>{if(!button)return;button.textContent=value.conflicts?.length?'Cần đối chiếu dữ liệu':value.pending?'Đang chờ lưu ('+value.pending+')':'Đã lưu';button.style.background=value.pending?'#fef3c7':'#ecfdf5';button.title=value.error||'Trạng thái lưu dữ liệu dùng chung';};
  const sync=window.SharedData.create({storage:scoped,snapshot:context.sharedData,keys:window.BTNT_SHARED_KEYS,permissions:context.permissions,isAdmin:!!context.permissions.admin?.edit,baseStorage:recoveryBase,fetch:request,merge:window.RecoveryCache.merge,batch:context.sharedBatch===true,onStatus});
  window.SharedDataSync=sync;
  for(const[key,config]of Object.entries(window.BTNT_SHARED_KEYS))if(config.dataset&&context.sharedData[key]?.value!==null&&scoped.getItem(key)!==null)window.ERP_DB[config.dataset]=JSON.parse(scoped.getItem(key));
  const start=()=>{button=document.createElement('button');button.type='button';button.id='shared-save-status';button.style.cssText='position:fixed;bottom:6px;left:12px;z-index:60;border:1px solid #d1d5db;border-radius:6px;padding:5px 10px;font:600 11px system-ui;color:#14532d';document.body.appendChild(button);onStatus(sync.status());
   button.onclick=async()=>{const conflicts=sync.status().conflicts;if(!conflicts.length){await sync.flush();return}const key=conflicts[0],dialog=document.createElement('dialog');dialog.style.cssText='max-width:520px;border-radius:12px;padding:24px;font:14px system-ui';dialog.innerHTML='<h3 style="font-weight:700">Đối chiếu dữ liệu</h3><p>Máy chủ có bản mới hơn. Dữ liệu trên máy vẫn được giữ. Bản trước lựa chọn được sao lưu riêng.</p><button data-local>Giữ bản trên máy này</button> <button data-server>Nhận bản máy chủ</button> <button data-close>Để sau</button><p role="alert"></p>';document.body.appendChild(dialog);dialog.showModal();dialog.querySelector('[data-close]').onclick=()=>dialog.remove();for(const choice of ['local','server'])dialog.querySelector('[data-'+choice+']').onclick=async()=>{try{await sync.resolve(key,choice);if(!sync.status().pending)location.reload();dialog.remove()}catch(e){dialog.querySelector('[role=alert]').textContent=e.message}};};
   const watched=Object.entries(window.BTNT_SHARED_KEYS).filter(([key,c])=>c.dataset&&c.module!=='reports'&&context.sharedData[key]&&(context.permissions[c.module]?.edit||context.permissions[c.module]?.create));
   const captured=Object.fromEntries(watched.map(([key,c])=>[key,JSON.stringify(window.ERP_DB[c.dataset])]));let captureTimer;
   const capture=()=>{for(const[key,c]of watched){const text=JSON.stringify(window.ERP_DB[c.dataset]);if(text!==undefined&&text!==captured[key]){scoped.setItem(key,text);captured[key]=text}}};
   for(const event of ['submit','change','click'])document.addEventListener(event,()=>{clearTimeout(captureTimer);captureTimer=setTimeout(capture,500)},true);
   sync.flush();setInterval(()=>sync.flush(),10000);};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
  window.addEventListener('beforeunload',e=>{if(sync.status().pending){e.preventDefault();e.returnValue=''}});
 }
 async function raw(method,path,body){const r=await request(path,{method,headers:body===undefined?{}:{'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});let data;try{data=await r.json()}catch{data={error:'Máy chủ không trả dữ liệu hợp lệ.'}}return{ok:r.ok,status:r.status,data}}
 window.AuthAPI={context,apiBase:()=>location.origin,authFetch:request,session:()=>raw('GET','/api/auth/session'),
 logout:async()=>{try{await raw('POST','/api/auth/logout',{})}finally{channel?.postMessage('logout');window.__BTNT_SESSION=null;window.currentUserRole='';document.body.replaceChildren();location.replace('/login.html')}},
 changePassword:(currentPassword,password)=>raw('POST','/api/auth/password',{currentPassword,password}),audit:()=>raw('GET','/api/admin/audit'),
 listUsers:()=>raw('GET','/api/admin/users'),createUser:body=>raw('POST','/api/admin/users',body),updateUser:(id,body)=>raw('PATCH','/api/admin/users/'+id,body),deleteUser:id=>raw('DELETE','/api/admin/users/'+id),getPermissions:()=>raw('GET','/api/admin/permissions'),savePermissions:overrides=>raw('POST','/api/admin/permissions',{overrides}),
 importLegacyFile:async(file,source='indexeddb')=>{
  if(context.user.role!=='Quản trị hệ thống')throw Error('Chỉ quản trị hệ thống được nhập dữ liệu cũ.');
  if(file.size>30*1024*1024)throw Error('Tệp vượt 30 MB.');
  const doc=JSON.parse(await file.text());if(doc.format!=='BTNT-legacy-browser'||doc.version!==1)throw Error('Tệp không đúng định dạng dữ liệu cũ BTNT.');
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(doc.payload))))).map(v=>v.toString(16).padStart(2,'0')).join('');if(hash!==doc.sha256)throw Error('SHA-256 không khớp, không nhập tệp.');
  const incoming=doc.payload.storage||{},legacy=source==='localStorage'?JSON.parse(incoming.beton_maintenance_v2||'null'):doc.payload.maintenance||JSON.parse(incoming.beton_maintenance_v2||'null');
  for(const[k,v]of Object.entries(incoming))if(!/^beton_/.test(k)||/auth|password|token|session|permission|server_url/i.test(k)||typeof v!=='string')throw Error('Tệp chứa khóa không được nhập.');
  if(legacy&&legacy.version!==2)throw Error('Bảo dưỡng không đúng phiên bản v2.');
  await window.MaintenanceApp.ready;
  if(!confirm('Nhập '+Object.keys(incoming).length+' nhóm dữ liệu cũ, '+(legacy?.repairRequests?.length||0)+' phiếu sửa chữa? Bản hiện tại sẽ được sao lưu; đồng bộ máy chủ sẽ tạm dừng để đối chiếu.'))return false;
  const before=Object.fromEntries(Array.from({length:scoped.length},(_,i)=>{const k=scoped.key(i);return[k,scoped.getItem(k)]})),previous=window.MaintenanceStorage.read();
  await window.MaintenanceStorage.write(previous,{dirty:window.MaintenanceStorage.metadata().dirty,backups:{before_local_account_import:{storage:before,maintenance:previous}}});
  try{
   scoped.setItem('beton_equipment_restore_pending_v1','1');
   for(const[k,v]of Object.entries(incoming))if(k!=='beton_maintenance_v2')scoped.setItem(k,v);
   if(legacy)await window.MaintenanceStorage.write(window.EquipmentCodes?.maintenance(legacy,previous)||legacy,{dirty:true});
   scoped.setItem('beton_maintenance_sync_dirty','1');scoped.setItem('beton_fuel_sync_dirty','1');return true;
  }catch(error){scoped.clear();for(const[k,v]of Object.entries(before))scoped.setItem(k,v);await window.MaintenanceStorage.write(previous,{dirty:true});throw error}
 },
 importLegacyLocal:()=>{if(context.user.role!=='Quản trị hệ thống')throw Error('Chỉ quản trị được chuyển dữ liệu cũ.');const legacy=Array.from({length:nativeStorage.length},(_,i)=>nativeStorage.key(i)).filter(k=>/^beton_/.test(k)&&!/auth|token|permission|server_url/.test(k));let copied=0;for(const k of legacy)if(scoped.getItem(k)===null){scoped.setItem(k,nativeStorage.getItem(k));copied++}return copied;}
 };
 window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
 window.addEventListener('storage',e=>{if(e.key===null)location.reload()});
 setInterval(async()=>{try{const r=await raw('GET','/api/auth/session');if(r.ok&&r.data.context!==context.context)location.reload()}catch{}},60000);
})();
