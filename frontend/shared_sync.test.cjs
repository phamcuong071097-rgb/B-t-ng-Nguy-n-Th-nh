const test=require('node:test'),assert=require('node:assert/strict'),{create}=require('./shared_sync.js'),{merge}=require('./recovery_cache.js');
function fixture(fetch){const values=new Map(),storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};const sync=create({storage,snapshot:{beton_test:{value:[{id:'A',name:'old'}],revision:1}},keys:{beton_test:{module:'sales'}},permissions:{sales:{view:true,edit:true,create:true}},isAdmin:true,fetch,merge});return{storage,values,sync}}
test('ghi local trước rồi lưu database; lần nạp sau lấy bản máy chủ',async()=>{
 let request;const f=fixture(async(url,options)=>{request=JSON.parse(options.body);return{ok:true,json:async()=>({value:request.value,revision:2})}});
 f.storage.setItem('beton_test',JSON.stringify([{id:'A',name:'new'}]));assert.equal(f.sync.status().pending,1);assert.equal(await f.sync.flush(),true);assert.equal(request.baseRevision,1);assert.equal(f.sync.status().pending,0);
});
test('409 giữ nguyên bản chưa lưu, báo xung đột; undo không gửi dữ liệu sai',async()=>{
 const f=fixture(async()=>({ok:false,status:409,json:async()=>({error:'conflict'})}));f.storage.setItem('beton_test','[{"id":"A","name":"new"}]');await f.sync.flush();assert.equal(f.sync.status().conflicts.length,1);assert.equal(f.sync.pending().beton_test.value[0].name,'new');f.storage.setItem('beton_test','[{"id":"A","name":"old"}]');assert.equal(f.sync.status().pending,0);
});
test('khôi phục đang tạm dừng không gửi dữ liệu lên máy chủ',async()=>{
 let calls=0;const f=fixture(async()=>{calls++;throw Error('unexpected')});f.storage.setItem('beton_equipment_restore_pending_v1','1');f.storage.setItem('beton_test','[{"id":"A","name":"new"}]');assert.equal(await f.sync.flush(),false);assert.equal(calls,0);
});

test('batch giữ chỉnh sửa mới khi request cũ đang chạy; không xóa outbox phát sinh sau',async()=>{
 const values=new Map(),storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};let release;
 const sync=create({storage,keys:{a:{module:'inventory'},b:{module:'inventory'}},permissions:{inventory:{edit:true}},batch:true,fetch:()=>new Promise(r=>release=r),merge});storage.setItem('a','[{"id":"A","qty":1}]');storage.setItem('b','[{"id":"B","qty":1}]');const job=sync.flush();storage.setItem('a','[{"id":"A","qty":2}]');release({ok:true,json:async()=>({a:{revision:1,value:[{id:'A',qty:1}]},b:{revision:1,value:[{id:'B',qty:1}]}})});await job;assert.deepEqual(Object.keys(sync.pending()),['a']);assert.equal(sync.pending().a.value[0].qty,2);assert.equal(sync.pending().a.baseRevision,1);sync.restorePending({});
});
test('batch xung đột một khóa giữ nguyên toàn bộ lô, không gửi riêng kho hoặc phiếu',async()=>{
 const values=new Map(),storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)};let calls=0;
 const sync=create({storage,keys:{a:{module:'inventory'},b:{module:'inventory'}},permissions:{inventory:{edit:true}},batch:true,fetch:async()=>{calls++;return{ok:false,status:409,json:async()=>({key:'b',error:'Xung đột'})}},merge});storage.setItem('a','[{"id":"A"}]');storage.setItem('b','[{"id":"B"}]');assert.equal(await sync.flush(),false);assert.equal(await sync.flush(),false);assert.equal(calls,1);assert.equal(sync.status().pending,2);assert.deepEqual(sync.status().conflicts,['b']);sync.restorePending({});
});
