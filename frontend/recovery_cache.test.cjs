const test=require('node:test'),assert=require('node:assert/strict'),{merge,apply}=require('./recovery_cache.js');
test('khôi phục danh mục đã sửa, giữ thay đổi mới và các mã riêng',()=>{
 const base=[{id:'A',name:'old',meter:10}],current=[{id:'A',name:'old',meter:20},{id:'NEW',name:'new'}],saved=[{id:'A',name:'restored',meter:10},{id:'OLD',name:'imported'}];
 const rows=merge(base,current,saved);assert.deepEqual(rows.find(r=>r.id==='A'),{id:'A',name:'restored',meter:20});assert.equal(rows.length,3);
});
test('không gộp mất tài liệu không có id và nhật ký dùng chung id',()=>{
 assert.equal(merge(undefined,[{file:'new'}],[{file:'old'}]).length,2);
 assert.equal(merge(undefined,[],[{id:'A',action:'create'},{id:'A',action:'edit'}]).length,2);
});
test('khôi phục một lần, giữ bản sao trước ghi và không chèn lại khi tải trang',()=>{
 const map=new Map([['beton_test',JSON.stringify([{id:'NEW'}])]]),storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
 const payload={id:'test',storage:{beton_test:JSON.stringify([{id:'OLD'}])}};
 assert.equal(apply(storage,payload),true);assert.equal(JSON.parse(map.get('beton_test')).length,2);assert.ok(map.has('beton_recovery_cache_backup_test'));assert.equal(apply(storage,payload),false);
});
test('lỗi dung lượng hoàn tác tất cả khóa, không đánh dấu đã khôi phục',()=>{
 const map=new Map([['beton_one','[]']]);let failed=false;
 const storage={getItem:k=>map.get(k)??null,setItem:(k,v)=>{if(k==='beton_two'&&!failed){failed=true;throw Error('quota')}map.set(k,v)},removeItem:k=>map.delete(k)};
 assert.throws(()=>apply(storage,{id:'fail',storage:{beton_one:'[1]',beton_two:'[2]'}}),/quota/);assert.equal(map.get('beton_one'),'[]');assert.ok(!map.has('beton_two'));assert.ok(!map.has('beton_data_recovery_applied_v1'));
});
