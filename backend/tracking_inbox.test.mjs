import test from 'node:test';import assert from 'node:assert/strict';import {mkdtemp,readFile,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';import {writeInbox,validateCapture} from './tracking_inbox.mjs';
test('hộp nhận giữ số thập phân, chống trùng, chặn đổi báo cáo cũ',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'btnt-tracking-'));try{
 const data={provider:'tracking.vn',precision:'web-decimal',expectedCount:1,expectedTotalKm:138.73,reports:[{plate:'50F09144',date:'2026-11-30',totalKm:138.73,gpsKm:138.73}]};
 const first=await writeInbox(data,dir),second=await writeInbox(data,dir);assert.equal(second.rows,1);assert.equal(first.revision,second.revision);assert.match(await readFile(join(dir,'tracking_inbox.js'),'utf8'),/138.73/);
 await assert.rejects(writeInbox({...data,expectedTotalKm:139,reports:[{...data.reports[0],totalKm:139}]},dir),/khác/);
 assert.throws(()=>validateCapture({...data,expectedCount:2}),/số dòng/);assert.throws(()=>validateCapture({...data,expectedTotalKm:100}),/không khớp/);
 }finally{await rm(dir,{recursive:true,force:true})}
});
