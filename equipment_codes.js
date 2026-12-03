// Business identifiers; old identifiers remain aliases for imports and historical links.
(function(root){
  'use strict';
  const copy=x=>x==null?x:JSON.parse(JSON.stringify(x));
  function prefix(item){return /xe|đầu kéo|rơ.?mo[oó]c/i.test(item.type||'')?'X':item.type?'M':/^X/i.test(item.id)?'X':'M'}
  function nextOrder(rows,p){let n=0;for(const row of rows||[]){const m=String(row.id||'').match(new RegExp('^'+p+'-(\\d{8})$'));if(m)n=Math.max(n,Number(m[1]))}if(n>=99999999)throw Error('Đã hết dãy mã '+p);return p+'-'+String(n+1).padStart(8,'0')}
  function create(items=[]){
    const byId=new Map(items.filter(x=>x?.id).map(x=>[x.id,x])),map=new Map(),used=new Set();
    for(const item of byId.values())if(new RegExp('^'+prefix(item)+'\\d{5}$').test(item.id)){map.set(item.id,item.id);used.add(item.id);if(item.legacyAssetId)map.set(item.legacyAssetId,item.id)}
    for(const item of [...byId.values()].sort((a,b)=>Number(/^[XM]\d+$/i.test(b.id))-Number(/^[XM]\d+$/i.test(a.id))||a.id.localeCompare(b.id))){if(map.has(item.id))continue;const p=prefix(item),digits=item.id.match(/^(?:X|M)0*(\d+)$/i);let n=digits?Number(digits[1]):1,id=p+String(n).padStart(5,'0');if(digits&&used.has(id))throw Error('Trùng mã sau quy đổi: '+item.id+' → '+id+'. Cần đối chiếu hai thiết bị trước.');while(used.has(id)){n++;id=p+String(n).padStart(5,'0')}if(n<1||n>99999)throw Error('Mã thiết bị vượt dãy 5 chữ số: '+item.id);map.set(item.id,id);used.add(id);if(item.legacyAssetId)map.set(item.legacyAssetId,id)}
    function assetId(value){return map.get(value)||value}
    function remap(value,extra=new Map(),key=''){if(['legacyAssetId','legacyOrderId','legacyReference','originalReference','importFingerprint'].includes(key))return copy(value);if(typeof value==='string')return extra.get(value)||assetId(value);if(Array.isArray(value))return value.map(v=>remap(v,extra,key));if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([k,v])=>[extra.get(k)||assetId(k),remap(v,extra,k)]));return value}
    function equipment(rows){return rows.map(item=>({...remap(item),id:assetId(item.id),...(assetId(item.id)!==item.id?{legacyAssetId:item.legacyAssetId||item.id}:{})}))}
    function maintenance(input,known={}){
      const state=remap(input),links=new Map();
      state.legacyLogs=(state.legacyLogs||[]).map((r,i)=>({...r,id:r.id||`legacy-history-${i}`}));
      for(const[key,p]of [['workOrders','MO'],['repairRequests','RO']]){
        const category=p==='MO'?'maintenance':'repair',records=state[key]||[],rows=[...records,...state.legacyLogs.filter(r=>r.category===category)],canonical=rows.filter(r=>new RegExp('^'+p+'-\\d{8}$').test(r.id||'')),prior=[...(known?.[key]||[]),...(known?.legacyLogs||[]).filter(r=>r.category===category)].filter(r=>new RegExp('^'+p+'-\\d{8}$').test(r.id||''));for(const r of [...prior,...canonical])if(r.legacyOrderId)links.set(r.legacyOrderId,r.id);
        for(const r of canonical){const other=prior.find(x=>x.id===r.id);if(other&&(other.legacyOrderId&&r.legacyOrderId&&other.legacyOrderId!==r.legacyOrderId||other.createdAt&&r.createdAt&&other.createdAt!==r.createdAt&&(!other.legacyOrderId||other.legacyOrderId!==r.legacyOrderId)))throw Error('Mã '+r.id+' trùng giữa hai phiếu khác nhau. Cần đối soát trước khi hợp nhất.')}
        const assigned=[...canonical,...prior];for(const row of rows.filter(r=>!new RegExp('^'+p+'-\\d{8}$').test(r.id||'')).sort((a,b)=>String(a.createdAt||a.date||'9999').localeCompare(String(b.createdAt||b.date||'9999'))||String(a.id).localeCompare(String(b.id)))){if(!links.has(row.id)){const id=nextOrder(assigned,p);links.set(row.id,id);assigned.push({id})}}
        const convert=r=>{const id=links.get(r.id)||r.id;return {...r,id,...(id!==r.id?{legacyOrderId:r.legacyOrderId||r.id}:{})}};
        state[key]=records.filter(r=>!canonical.some(c=>c.legacyOrderId===r.id)).map(convert);state.legacyLogs=state.legacyLogs.map(r=>r.category===category?convert(r):r);
      }
      const result=remap(state,links);result.identifierVersion=1;return result;
    }
    function nextAsset(type,rows=[]){const p=prefix({type}),ids=new Set([...used,...rows.map(r=>r.id)]);let n=0;for(const id of ids){const m=String(id).match(new RegExp('^'+p+'(\\d{5})$'));if(m)n=Math.max(n,Number(m[1]))}if(n>=99999)throw Error('Đã hết dãy mã thiết bị '+p);return p+String(n+1).padStart(5,'0')}
    return{assetId,remap,equipment,maintenance,nextAsset,nextOrder,prefix};
  }
  const api={create,nextOrder,prefix};if(typeof module!=='undefined')module.exports=api;
  else{
    try{
    const raw={},db=root.ERP_DB||{};for(let i=0;i<root.localStorage.length;i++){const key=root.localStorage.key(i);if(/^beton_/.test(key)&&!/_backup|pre_import|pre_merge|pre_migration/.test(key))raw[key]=root.localStorage.getItem(key)}
    let saved=[];if(raw.beton_equipment_master_v1){saved=JSON.parse(raw.beton_equipment_master_v1);if(!Array.isArray(saved))throw Error('Danh mục thiết bị đã lưu không hợp lệ.')}
    const numbering=create([...(db.equipment||[]),...saved]);numbering.backup={at:new Date().toISOString(),database:copy(db),storage:raw};
    numbering.readJSON=(key,fallback=null)=>{const text=root.localStorage.getItem(key);if(text===null)return fallback;const value=JSON.parse(text);return key==='beton_equipment_master_v1'?numbering.equipment(value):numbering.remap(value)};
    const original=db.equipment||[];for(const key of Object.keys(db))db[key]=key==='equipment'?numbering.equipment(original):numbering.remap(db[key]);
    root.EquipmentCodes=numbering;
    }catch(error){root.EquipmentCodesError=error.message;root.document.addEventListener('DOMContentLoaded',()=>{const box=root.document.createElement('div');box.style.cssText='padding:40px;font:16px Arial;color:#991b1b;background:white';box.textContent='Chưa đổi mã thiết bị: '+error.message+' Dữ liệu đã lưu được giữ nguyên. Cần đối chiếu danh mục trước khi tiếp tục.';root.document.body.replaceChildren(box)});}
  }
})(typeof window!=='undefined'?window:globalThis);
