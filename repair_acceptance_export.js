// Fill the printable Artifact Tool template with the selected repair record.
(function(root){
  'use strict';
  const template=typeof module!=='undefined'?require('./repair_acceptance_template.js'):root.RepairAcceptanceTemplate;
  const xml=v=>String(v??'').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
  const serial=date=>/^\d{4}-\d{2}-\d{2}$/.test(date||'')?(Date.parse(date+'T00:00:00Z')-Date.UTC(1899,11,30))/86400000:null;
  function sheets(row,item={},station=''){
    const acceptance=row.acceptance||{},date=acceptance.date||row.completedAt?.slice(0,10)||'',start=row.date||'';
    const parts=row.parts?.length?row.parts:row.quote?.parts?.length?row.quote.parts:row.description||row.actualCost!=null?[{name:row.description||'Theo hồ sơ sửa chữa',amount:row.actualCost}]:[];
    const pages=Math.max(1,Math.ceil(parts.length/10)),result=[];
    for(let page=0;page<pages;page++){
      const values={D5:acceptance.number||'',D6:row.id||'',D7:[item.id||row.assetId,item.plate||item.name].filter(Boolean).join(' - '),D8:station,D9:serial(start),H9:serial(date),D11:row.provider||'',D12:acceptance.garageRepresentative||'',D13:acceptance.acceptedBy||'',D14:acceptance.assetRepresentative||'',H12:acceptance.garageRepresentativeTitle||'',H13:acceptance.acceptedByTitle||'',H14:acceptance.assetRepresentativeTitle||'',B29:acceptance.conclusion||'',B37:acceptance.garageRepresentative||'',E37:acceptance.acceptedBy||'',G37:acceptance.assetRepresentative||'',B38:acceptance.garageRepresentativeTitle||'',E38:acceptance.acceptedByTitle||'',G38:acceptance.assetRepresentativeTitle||'',B27:pages>1?'Tổng chi phí trang này (VNĐ):':'Tổng chi phí nghiệm thu (VNĐ):',B39:`Trang ${page+1}/${pages}${!row.acceptance||row.acceptanceDraft?' - Dự thảo, chưa lưu nghiệm thu':''}`};
      const first=page*10;
      parts.slice(first,first+10).forEach((p,i)=>{const r=17+i;Object.assign(values,{['B'+r]:first+i+1,['C'+r]:p.name||'',['D'+r]:p.unit||'',['E'+r]:p.qty??null,['F'+r]:p.price??null,['G'+r]:p.amount??null,['H'+r]:p.warrantyDays?`Bảo hành ${p.warrantyDays} ngày`:''})});
      let source=template['xl/worksheets/sheet1.xml'];
      // Preserve native styles and formulas. User strings are always text cells.
      source=source.replace(/<x:c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/x:c>)/g,(whole,attrs)=>{
        const address=attrs.match(/\br="([^"]+)"/)?.[1];if(!Object.hasOwn(values,address))return whole;
        const value=values[address],clean=attrs.replace(/\s+t="[^"]*"/g,'');
        if(value==null||value==='')return `<x:c${clean}/>`;
        return typeof value==='number'?`<x:c${clean}><x:v>${Number.isFinite(value)?value:0}</x:v></x:c>`:`<x:c${clean} t="inlineStr"><x:is><x:t xml:space="preserve">${xml(value)}</x:t></x:is></x:c>`;
      });
      source=source.replace(/(<x:c\b[^>]*r="(?:H10|G27)"[^>]*?) t="[^"]*"/g,'$1');
      source=source.replace(/<x:row\b([^>]*?)>/g,(whole,attrs)=>{const r=Number(attrs.match(/\br="(\d+)"/)?.[1]);if(r<17||r>26)return whole;const part=parts[first+r-17];if(!part)return whole;const lines=Math.max(Math.ceil(String(part.name||'').length/26),Math.ceil(String(part.unit||'').length/10),1);return `<x:row${attrs.replace(/\s+ht="[^"]*"/,'')} ht="${Math.max(26,lines*14)}">`});
      const days=serial(date)!=null&&serial(start)!=null?serial(date)-serial(start)+1:null;
      source=source.replace(/(<x:c\b[^>]*r="H10"[^>]*>)[\s\S]*?<\/x:c>/,`$1<x:f>IF(OR(D9=&quot;&quot;,H9=&quot;&quot;),&quot;&quot;,H9-D9+1)</x:f>${days==null?'':`<x:v>${days}</x:v>`}</x:c>`);
      // Each continuation has its own total and signatures; no hạng mục is truncated.
      const subtotal=parts.slice(first,first+10).reduce((sum,p)=>sum+(Number(p.amount)||0),0);
      source=source.replace(/(<x:c\b[^>]*r="G27"[^>]*>)[\s\S]*?<\/x:c>/,`$1<x:f>SUM(G17:G26)</x:f><x:v>${subtotal}</x:v></x:c>`);
      result.push(source);
    }
    return result;
  }
  function workbook(row,item,station,zip){
    if(!zip)throw Error('Chưa nạp bộ xuất Excel.');
    const files={...template},pages=sheets(row,item,station),ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main',rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
    const names=pages.map((_,i)=>`Nghiem thu${pages.length>1?' '+(i+1):''}`);
    pages.forEach((page,i)=>files[`xl/worksheets/sheet${i+1}.xml`]=page);
    files['xl/workbook.xml']=`<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="${ns}" xmlns:r="${rel}"><sheets>${names.map((name,i)=>`<sheet name="${name}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join('')}</sheets><definedNames>${names.map((name,i)=>`<definedName name="_xlnm.Print_Area" localSheetId="${i}">'${name}'!$B$2:$H$39</definedName>`).join('')}</definedNames><calcPr calcMode="autoNoTable" iterate="1" iterateCount="100" iterateDelta="0.001"/></workbook>`;
    files['xl/_rels/workbook.xml.rels']=`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${pages.map((_,i)=>`<Relationship Id="rId${i+1}" Type="${rel}/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join('')}<Relationship Id="rIdStyles" Type="${rel}/styles" Target="styles.xml"/>${files['xl/sharedStrings.xml']?`<Relationship Id="rIdStrings" Type="${rel}/sharedStrings" Target="sharedStrings.xml"/>`:''}${files['xl/theme/theme1.xml']?`<Relationship Id="rIdTheme" Type="${rel}/theme" Target="theme/theme1.xml"/>`:''}</Relationships>`;
    files['[Content_Types].xml']=files['[Content_Types].xml'].replace(/<(?:\w+:)?Override\b[^>]*PartName="\/xl\/worksheets\/[^\"]*"[^>]*\/>/g,'').replace(/<\/(?:\w+:)?Types>/,`${pages.map((_,i)=>`<Override xmlns="http://schemas.openxmlformats.org/package/2006/content-types" PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`);
    // Content_Types produced by some formatters has a namespace prefix.
    files['[Content_Types].xml']=files['[Content_Types].xml'].replace(/(<(\w+):Types\b[^>]*>)([\s\S]*)<\/Types>/, '$1$3</$2:Types>');
    return zip(files);
  }
  const api={sheets,workbook};if(typeof module!=='undefined')module.exports=api;else root.RepairAcceptanceExport=api;
})(typeof window!=='undefined'?window:globalThis);
