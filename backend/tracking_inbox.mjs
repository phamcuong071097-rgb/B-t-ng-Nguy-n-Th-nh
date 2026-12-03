// Store verified decimal report rows collected through Tracking.vn's visible UI.
import {readFile,writeFile,rename} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import TrackingDaily from '../frontend/tracking_daily.js';
export function validateCapture(capture){
  if(capture?.provider!=='tracking.vn'||capture.precision!=='web-decimal'||!Array.isArray(capture.reports)||!capture.reports.length)throw Error('Cần dữ liệu web-decimal đã kiểm tra từ tracking.vn.');
  if(capture.expectedCount!==capture.reports.length||!Number.isFinite(capture.expectedTotalKm)||capture.expectedTotalKm<0)throw Error('Thiếu đối chiếu số dòng và tổng km toàn báo cáo.');
  const seen=new Set(),today=new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Ho_Chi_Minh'});
  for(const row of capture.reports){
    const d=new Date(row.date+'T00:00:00Z'),key=TrackingDaily.plate(row.plate)+'|'+row.date;
    if(!TrackingDaily.plate(row.plate)||!/^\d{4}-\d{2}-\d{2}$/.test(row.date||'')||!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==row.date||row.date>=today||!Number.isFinite(row.totalKm)||row.totalKm<0||seen.has(key))throw Error('Dòng trùng, sai ngày hoặc tổng km không hợp lệ.');
    for(const k of ['gpsKm','errorKm','runningHours'])if(row[k]!=null&&(!Number.isFinite(row[k])||row[k]<0))throw Error('Giá trị '+k+' không hợp lệ.');
    seen.add(key);
  }
  const sum=capture.reports.reduce((n,r)=>n+r.totalKm,0);
  if(Math.abs(sum-capture.expectedTotalKm)>0.005*capture.reports.length+0.011)throw Error('Tổng km các dòng không khớp tổng báo cáo.');
  return capture;
}
export async function writeInbox(capture,outputDir=resolve(dirname(fileURLToPath(import.meta.url)),'..')){
  validateCapture(capture);const filename=resolve(outputDir,'tracking_inbox.json');let previous={reports:[]};
  try{previous=JSON.parse(await readFile(filename,'utf8'));if(!Array.isArray(previous.reports))throw Error('Hộp nhận cũ không hợp lệ.');}catch(error){if(error.code!=='ENOENT')throw error;}
  const rows=new Map(previous.reports.map(r=>[TrackingDaily.plate(r.plate)+'|'+r.date,r]));
  for(const r of capture.reports){const key=TrackingDaily.plate(r.plate)+'|'+r.date,old=rows.get(key);if(old&&old.totalKm!==r.totalKm)throw Error('Báo cáo đã lưu có tổng km khác: '+key+'. Cần đối chiếu, không tự ghi đè.');rows.set(key,{plate:r.plate,date:r.date,totalKm:r.totalKm,gpsKm:r.gpsKm??null,errorKm:r.errorKm??null,runningHours:r.runningHours??null});}
  const reports=[...rows.values()].sort((a,b)=>a.date.localeCompare(b.date)||a.plate.localeCompare(b.plate));
  const revision=createHash('sha256').update(JSON.stringify(reports)).digest('hex');
  const data={version:1,provider:'tracking.vn',precision:'web-decimal',revision,updatedAt:new Date().toISOString(),reports};
  const json=JSON.stringify(data,null,2),js='window.BTNT_TRACKING_INBOX='+JSON.stringify(data)+';\n';
  // Publish the script last: the app always sees one complete snapshot.
  await writeFile(filename+'.tmp',json,'utf8');await rename(filename+'.tmp',filename);
  const script=resolve(outputDir,'tracking_inbox.js');await writeFile(script+'.tmp',js,'utf8');await rename(script+'.tmp',script);
  return {revision,rows:reports.length,dates:[...new Set(reports.map(r=>r.date))]};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{if(!process.argv[2])throw Error('Cách dùng: node tracking_inbox.mjs <capture.json>. Capture gồm provider, precision, expectedCount, expectedTotalKm, reports.');const capture=JSON.parse(await readFile(resolve(process.argv[2]),'utf8'));console.log(JSON.stringify(await writeInbox(capture)));}
  catch(error){console.error(error.message);process.exitCode=1;}
}
