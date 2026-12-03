(function(root){
'use strict';
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b),clone=v=>v===undefined?undefined:JSON.parse(JSON.stringify(v));
function create({storage,snapshot={},keys,permissions,isAdmin=false,baseStorage={},fetch:request,merge,batch=false,onStatus=()=>{}}){
 const OUTBOX='beton_shared_outbox_v1',MARKER='beton_shared_migrated_v1',writeLocal=storage.setItem.bind(storage),removeLocal=storage.removeItem.bind(storage),revisions={},bases={},conflicts={};
 const parse=text=>text===null||text===undefined?undefined:JSON.parse(text);
 let pending=parse(storage.getItem(OUTBOX))||{},busy=false,timer;
 const canWrite=key=>keys[key]&&(!keys[key].adminWrite||isAdmin)&&(permissions[keys[key].module]?.edit||permissions[keys[key].module]?.create);
 function status(){onStatus({pending:Object.keys(pending).length,conflicts:Object.keys(conflicts),busy})}
 function persist(){writeLocal(OUTBOX,JSON.stringify(pending));status()}
 const first=storage.getItem(MARKER)!=='1';
 for(const[key,remote]of Object.entries(snapshot)){
  revisions[key]=remote.revision;bases[key]=clone(remote.value);
  if(pending[key])continue;
  const local=parse(storage.getItem(key));
  if(first&&local!==undefined&&canWrite(key)){
   const value=remote.value===null?local:merge(parse(baseStorage[key]),local,remote.value);
   writeLocal(key,JSON.stringify(value));if(!equal(value,remote.value))pending[key]={value,baseRevision:remote.revision,base:clone(remote.value)};
  }else if(remote.value!==null)writeLocal(key,JSON.stringify(remote.value));
 }
 persist();writeLocal(MARKER,'1');
 function setItem(key,text){
  writeLocal(key,text);if(!canWrite(key))return;
  const value=JSON.parse(text);if(equal(value,bases[key])){if(pending[key]){delete pending[key];delete conflicts[key];persist()}return;}
  pending[key]={value,baseRevision:pending[key]?.baseRevision??revisions[key]??0,base:pending[key]?.base??clone(bases[key])};persist();
  clearTimeout(timer);timer=setTimeout(()=>flush(),350);
 }
 async function flush(){
  if(busy||storage.getItem('beton_equipment_restore_pending_v1')==='1')return false;busy=true;status();
  try{
   if(batch){
    if(Object.keys(conflicts).length)return false;
    const names=Object.keys(pending).filter(key=>!conflicts[key]);if(!names.length)return Object.keys(pending).length===0;
    const sent=Object.fromEntries(names.map(key=>[key,JSON.stringify(pending[key].value)]));
    try{const response=await request('/api/shared/batch',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({items:names.map(key=>({key,baseRevision:pending[key].baseRevision,value:pending[key].value}))})}),data=await response.json();
     if(!response.ok){if(response.status===409){conflicts[data.key||names[0]]=data;return false}throw Error(data.error||'Chưa lưu được lô dữ liệu.');}
     for(const key of names){revisions[key]=data[key].revision;bases[key]=clone(data[key].value);if(pending[key]&&JSON.stringify(pending[key].value)===sent[key])delete pending[key];else if(pending[key]){pending[key].baseRevision=data[key].revision;pending[key].base=clone(data[key].value)}}persist();
    }catch(error){onStatus({pending:Object.keys(pending).length,conflicts:Object.keys(conflicts),error:error.message})}
    return Object.keys(pending).length===0;
   }
   for(const key of Object.keys(pending)){
    if(conflicts[key])continue;const item=pending[key],sent=JSON.stringify(item.value);
    try{
     const r=await request('/api/shared/'+encodeURIComponent(key),{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({baseRevision:item.baseRevision,value:item.value})}),body=await r.json();
     if(!r.ok){if(r.status===409){conflicts[key]=body;status();continue;}throw Error(body.error||'Chưa lưu được dữ liệu.');}
     revisions[key]=body.revision;bases[key]=clone(body.value);
     if(pending[key]&&JSON.stringify(pending[key].value)===sent)delete pending[key];else if(pending[key]){pending[key].baseRevision=body.revision;pending[key].base=clone(body.value)}
     persist();
    }catch(error){onStatus({pending:Object.keys(pending).length,conflicts:Object.keys(conflicts),error:error.message});break}
   }
  }finally{busy=false;status()}
  return Object.keys(pending).length===0;
 }
 async function resolve(key,choice){
  const r=await request('/api/shared',{cache:'no-store'}),data=await r.json();if(!r.ok||!data[key])throw Error(data.error||'Chưa đọc được máy chủ.');
  const remote=data[key];writeLocal('beton_shared_conflict_backup_'+Date.now(),JSON.stringify({key,local:pending[key],remote}));
  if(choice==='server'){writeLocal(key,JSON.stringify(remote.value));delete pending[key]}else{pending[key].baseRevision=remote.revision;pending[key].base=clone(remote.value)}
  revisions[key]=remote.revision;bases[key]=clone(remote.value);delete conflicts[key];persist();return choice==='server'?true:flush();
 }
 storage.setItem=setItem;
 storage.removeItem=key=>removeLocal(key);
 function acceptRemote(key,revision,value){
  if(!key||value===undefined)return false;
  if(pending[key]||conflicts[key])return false;
  revisions[key]=revision;bases[key]=clone(value);writeLocal(key,JSON.stringify(value));status();return true;
 }
 return{flush,resolve,acceptRemote,status:()=>({pending:Object.keys(pending).length,conflicts:Object.keys(conflicts),busy}),pending:()=>clone(pending),restorePending:value=>{clearTimeout(timer);pending=clone(value);persist()},snapshot:()=>clone(bases)};
}
const api={create};if(typeof module!=='undefined')module.exports=api;else root.SharedData=api;
})(typeof window!=='undefined'?window:globalThis);
