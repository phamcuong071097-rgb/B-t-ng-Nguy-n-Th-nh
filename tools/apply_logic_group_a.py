from pathlib import Path
import re
root=Path(__file__).resolve().parents[1]
p=root/'frontend/index.html';s=p.read_text(encoding='utf-8')
def block(start,end,new):
 global s
 a=s.index(start);b=s.index(end,a);s=s[:a]+new+'\n\n'+s[b:]
block('    function parseEquipmentCSV(text)', '    function exportStationEquipmentList()', '''    function parseEquipmentCSV(text) { return window.ERPUtils.parseEquipmentCSV(text); }

    async function importEquipmentCSV(input) {
      const file=input?.files?.[0];if(!file)return;
      try{
        const rows=parseEquipmentCSV(await file.text()),db=window.ERP_DB,U=window.ERPUtils,stations=new Set((db.stations||[]).map(r=>r.id));
        const fields=['year','cost','deprecMonths','monthlyDeprec','stdFuel','axleCount'];let added=0,updated=0;const skipped=[];
        for(const row of rows){
          try{
            if(row.$error)throw Error(row.$error);
            const originalId=row.id||row['Mã thiết bị']||row.equipmentId||'';if(!originalId||/^T\\d+$/.test(originalId))throw Error('Thiếu mã thiết bị hoặc dùng nhầm mã trạm.');
            const existing=(db.equipment||[]).find(r=>r.id===(window.EquipmentCodes?.assetId(originalId)||originalId)||r.legacyAssetId===originalId);
            const changes=Object.fromEntries(Object.entries(row).filter(([,v])=>v!==''));
            const type=changes.type||existing?.type||(/^X/i.test(originalId)?'Xe':'Thiết bị'),stationId=changes.stationId||changes['Mã trạm']||existing?.stationId;
            if(!stationId||!stations.has(stationId))throw Error('Mã trạm trống hoặc không có trong danh mục.');
            if(window.__BTNT_SESSION){const user=window.__BTNT_SESSION.user,policy=window.__BTNT_SESSION.permissions.equipment;if(!(existing?policy?.edit:policy?.create)||(user.stationScope!=='ALL'&&!user.stationScope.split(',').includes(stationId)))throw Error('Không có quyền nhập thiết bị tại trạm này.');}
            const id=existing?.id||(window.EquipmentCodes?(new RegExp('^'+window.EquipmentCodes.prefix({type})+'\\\\d{5}$').test(originalId)?originalId:window.EquipmentCodes.nextAsset(type,db.equipment||[])):originalId);
            for(const key of ['id','equipmentId','Mã thiết bị','Mã trạm','stationName','odoInitial','odoCurrent','odoUpdatedAt'])delete changes[key];
            for(const key of fields)if(changes[key]!==undefined){const n=U.number(changes[key],key,false);if(n<0||(['year','axleCount'].includes(key)&&!Number.isInteger(n)))throw Error(key+' phải là số không âm hợp lệ.');changes[key]=n;}
            const record={...changes,id,type,stationId,...(id!==originalId?{legacyAssetId:existing?.legacyAssetId||originalId}:{})};
            if(existing){Object.assign(existing,record);updated++;syncEquipmentLegalDocuments(existing)}
            else{const fresh={cost:null,deprecMonths:null,monthlyDeprec:null,year:null,...record,odoInitial:0,odoCurrent:0};db.equipment.push(fresh);added++;syncEquipmentLegalDocuments(fresh)}
          }catch(error){skipped.push('Dòng '+row.$line+': '+error.message)}
        }
        persistEquipmentMaster();persistEquipmentOperations();syncRealFleetItems(false);handleStationFilterChange(currentStationFilter);
        const summary='Đã thêm mới '+added+' / cập nhật '+updated+' / bỏ qua '+skipped.length+' dòng.';showToast(summary);if(skipped.length)alert(summary+'\\n'+skipped.join('\\n'));
      }catch(error){alert('Không nhập CSV: '+error.message)}finally{input.value=''}
    }''')
# Fractional years, money and cost fields must be valid HTML number inputs.
def step(m):
 tag=m.group(0);tag=re.sub(r'\sstep="[^"]*"','',tag);return tag[:-1]+' step="any">'
s=re.sub(r'<input\b[^>]*\bid="(?:new-eq-cost|edit-eq-cost|new-eq-deprec|edit-eq-deprec|legal-appointment-cost|legal-complete-cost|maint-cost|legal-appointment-cost-input)"[^>]*>',step,s)
p.write_text(s,encoding='utf-8')
