// Tracking.vn daily kilometre report: HTML exported with an .xls extension.
(function(root){
  'use strict';
  const plate=value=>String(value||'').normalize('NFKC').toUpperCase().replace(/[^A-Z0-9]/g,'');
  const decode=value=>String(value).replace(/<[^>]*>/g,' ').replace(/&#(x[\da-f]+|\d+);/gi,(_,n)=>{const code=n[0].toLowerCase()==='x'?parseInt(n.slice(1),16):Number(n);return code<=0x10ffff?String.fromCodePoint(code):''}).replace(/&(nbsp|amp|lt|gt|quot|apos);/g,(_,n)=>({nbsp:' ',amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"}[n])).replace(/\s+/g,' ').trim();
  const number=value=>/^\d+(?:[.,]\d+)?$/.test(value)?Number(value.replace(',','.')):null;
  function date(value){const m=value.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);if(!m)return null;const iso=`${m[3]}-${m[2]}-${m[1]}`;const parsed=new Date(iso+'T00:00:00Z');return Number.isFinite(parsed.getTime())&&parsed.toISOString().slice(0,10)===iso?iso:null;}
  function previousDay(iso){const d=new Date(iso+'T00:00:00Z');d.setUTCDate(d.getUTCDate()-1);return d.toISOString().slice(0,10);}
  function effectiveOdo(item,readings,through=new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Ho_Chi_Minh'})){
    if(item.unit!=='km')return null;
    const valid=v=>v!=null&&v!==''&&Number.isFinite(Number(v))&&Number(v)>=0;
    const rows=readings.filter(r=>r.assetId===item.id&&!r.deletedAt&&r.status!=='Đã hủy'&&r.status!=='Cần kiểm tra'&&!r.issueId&&!/^Phiếu cấp/i.test(r.source||'')&&String(r.date).slice(0,10)<=through);
    const gps=[...new Map(rows.filter(r=>r.tracking?.provider==='tracking.vn').sort((a,b)=>String(a.date).localeCompare(String(b.date))).map(r=>[String(r.date).slice(0,10),r])).values()];
    const manual=rows.filter(r=>r.tracking?.provider!=='tracking.vn'&&valid(r.km)).sort((a,b)=>String(b.date).localeCompare(String(a.date))||String(b.updatedAt||b.createdAt||'').localeCompare(String(a.updatedAt||a.createdAt||'')))[0];
    if(!manual&&!gps.length)return null;
    const first=gps[0],base=manual?Number(manual.km):Number(first.tracking.baselineKm)||0,baseDate=String(manual?.date||first.tracking.baselineDate||previousDay(first.date)).slice(0,10);
    const after=gps.filter(r=>String(r.date).slice(0,10)>baseDate);
    return {value:Math.round((base+after.reduce((sum,r)=>sum+Number(r.tracking.totalKm||0),0))*1000)/1000,date:after.at(-1)?.date||baseDate,baselineKm:base,baselineDate:baseDate,baselineId:manual?.id||first.tracking.baselineId||null};
  }
  function parse(html){
    if(!/<table\b/i.test(html))throw Error('Cần file báo cáo HTML .xls xuất từ Tracking.vn.');
    const rows=[...html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].map(m=>[...m[1].matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)].map(c=>decode(c[1])));
    const header=rows.findIndex(r=>r.includes('Biển số')&&r.includes('Ngày')&&r.includes('Tổng Km(cả Km lỗi)'));
    if(header<0)throw Error('Không tìm thấy các cột Biển số, Ngày, Tổng Km(cả Km lỗi).');
    const columns=new Map(rows[header].map((v,i)=>[v,i])),reports=[],errors=[];
    for(let i=header+1;i<rows.length;i++){
      const cells=rows[i];if(!cells.some(Boolean))continue;const get=k=>cells[columns.get(k)]||'',day=date(get('Ngày')),total=number(get('Tổng Km(cả Km lỗi)'));
      if(!get('Biển số')||!day||total==null){errors.push(`Dòng ${i+1}: biển số, ngày hoặc tổng km không hợp lệ.`);continue;}
      reports.push({plate:get('Biển số'),date:day,totalKm:total,gpsKm:number(get('Km GPS')),errorKm:number(get('Km lỗi')),runningHours:number(get('Chạy(giờ)')),line:i+1});
    }
    if(!reports.length)throw Error(errors[0]||'Báo cáo không có dữ liệu.');return {reports,errors};
  }
  function prepare(report,equipment,readings,{now=new Date().toISOString(),actor='Nhập báo cáo Tracking.vn',filename=''}={}){
    const byPlate=new Map();for(const item of equipment){const key=plate(item.plate||item.name);if(!key)continue;byPlate.set(key,[...(byPlate.get(key)||[]),item]);}
    const preview=[],records=[],working=[...readings],groups=new Map();
    for(const row of report.reports){const key=plate(row.plate)+'|'+row.date;groups.set(key,[...(groups.get(key)||[]),row]);}
    const reports=[...groups.values()].sort((a,b)=>a[0].date.localeCompare(b[0].date));
    for(const group of reports){const row=group[0],entry={...row,status:'blocked',message:''},matches=byPlate.get(plate(row.plate))||[];preview.push(entry);
      if(group.some(r=>r.totalKm!==row.totalKm)){entry.message='Trùng biển số/ngày nhưng tổng km khác nhau trong file.';continue;}
      if(matches.length!==1){entry.message=matches.length?'Biển số trùng trong danh mục, cần đối chiếu.':'Chưa ghép được biển số với thiết bị.';continue;}
      const item=matches[0];entry.assetId=item.id;
      if(item.unit!=='km'){entry.message='Thiết bị dùng giờ máy; giờ chạy GPS không phải giờ động cơ.';continue;}
      if(row.date>=new Date(now).toLocaleDateString('en-CA',{timeZone:'Asia/Ho_Chi_Minh'})){entry.message='Chỉ nhận ngày đã kết thúc; báo cáo ngày hiện tại chưa đủ cả ngày.';continue;}
      const own=working.filter(r=>r.assetId===item.id&&!r.deletedAt&&r.status!=='Cần kiểm tra'&&!r.issueId&&!/^Phiếu cấp/i.test(r.source||''));
      const gpsRows=own.filter(r=>r.tracking?.provider==='tracking.vn'),existing=gpsRows.filter(r=>r.date.slice(0,10)===row.date);
      entry.currentKm=item.odoCurrent==null||item.odoCurrent===''?null:Number(item.odoCurrent);
      if(existing.length){const same=existing.find(r=>r.tracking.totalKm===row.totalKm);entry.status=same?'duplicate':'blocked';entry.gpsIndex=same?effectiveOdo(item,working,row.date)?.value:null;entry.message=same?'Đã nhận GPS; không cộng lại.':'Báo cáo GPS ngày này đã có tổng km khác; cần đối chiếu.';continue;}
      if(gpsRows.some(r=>r.date.slice(0,10)>row.date)){entry.message='Đã có chỉ số GPS ngày mới hơn; cần đối chiếu trước khi bổ sung ngày cũ.';continue;}
      const valid=value=>value!=null&&value!==''&&Number.isFinite(Number(value))&&Number(value)>=0;
      const nearest=rows=>rows.sort((a,b)=>String(b.date).localeCompare(String(a.date))||String(b.updatedAt||b.createdAt||'').localeCompare(String(a.updatedAt||a.createdAt||'')))[0];
      const priorGPS=nearest(gpsRows.filter(r=>r.date.slice(0,10)<row.date&&valid(r.gpsIndex??r.km)));
      const priorManual=nearest(own.filter(r=>r.tracking?.provider!=='tracking.vn'&&r.unit==='km'&&r.date.slice(0,10)<=row.date&&valid(r.km)));
      const manualWins=priorManual&&(!priorGPS||priorManual.date>=priorGPS.date),prior=manualWins?priorManual:priorGPS;
      const baselineKm=manualWins?Number(priorManual.km):priorGPS?effectiveOdo(item,working,priorGPS.date).value:valid(item.odoCurrent)?Number(item.odoCurrent):0;
      const baselineSource=manualWins?'Mốc thủ công chuẩn':priorGPS?'GPS gần nhất':valid(item.odoCurrent)?'Km hiện tại':'Mặc định 0';
      const value=Math.round((baselineKm+(manualWins&&priorManual.date===row.date?0:row.totalKm))*1000)/1000;
      const record={id:`GPS-TRACKING-${item.id}-${row.date}`,assetId:item.id,stationId:item.stationId,date:row.date,unit:'km',km:null,gpsIndex:value,hours:null,source:'Tracking.vn · Báo cáo km theo ngày',reason:`Tổng Km (cả Km lỗi): ${row.totalKm} km; ${baselineSource}: ${baselineKm} km`,status:'Hợp lệ',tracking:{provider:'tracking.vn',...row,filename,baselineId:prior?.id||null,baselineDate:prior?.date||previousDay(row.date),baselineKm,baselineSource,metric:'totalKm'},createdAt:now,updatedAt:now,createdBy:actor};
      if(working.some(r=>r.id===record.id)){entry.message='Bản ghi Tracking của ngày này đã tồn tại hoặc bị vô hiệu; cần đối chiếu.';continue;}
      entry.status='ready';entry.previousKm=baselineKm;entry.gpsIndex=value;entry.message=`Sẵn sàng nhập GPS · ${baselineSource}: ${baselineKm} km`;records.push(record);working.push(record);
    }
    return {records,preview,errors:report.errors};
  }
  const api={parse,prepare,plate,previousDay,effectiveOdo};if(typeof module!=='undefined')module.exports=api;else root.TrackingDaily=api;
})(typeof window!=='undefined'?window:globalThis);
