import test from 'node:test';
import assert from 'node:assert/strict';
import { gcm } from '@noble/ciphers/aes.js';
import { createCache,compactStorage } from '../tools/cache_crypto.js';
const secret=Buffer.alloc(32,7).toString('base64'),namespace='test-user:',encoder=new TextEncoder();
const legacy=(name,value)=>{const nonce=crypto.getRandomValues(new Uint8Array(12)),encrypted=gcm(Buffer.from(secret,'base64'),nonce,encoder.encode(namespace+':'+name)).encrypt(encoder.encode(value));return 'v1.'+Buffer.from(nonce).toString('base64')+'.'+Buffer.from(encrypted).toString('base64')};
test('cache nén vẫn mã hóa, đọc lại bản cũ và chống đổi tài khoản/khóa/tên/version',()=>{
 const cache=createCache(secret,namespace),value=JSON.stringify(Array.from({length:1000},(_,id)=>({id,description:'Dữ liệu sửa chữa và phụ tùng đã nhập'}))),packed=cache.seal('records',value);
 assert.ok(packed.startsWith('v2.'));assert.equal(cache.open('records',packed),value);assert.equal(cache.open('records',legacy('records',value)),value);assert.ok(packed.length<value.length/5);
 assert.throws(()=>createCache(secret,'another-user:').open('records',packed));assert.throws(()=>createCache(Buffer.alloc(32,8).toString('base64'),namespace).open('records',packed));assert.throws(()=>cache.open('wrong-name',packed));assert.throws(()=>cache.open('records',packed.replace(/^v2/,'v1')));
 assert.equal(cache.open('small',cache.seal('small','OK')),'OK');
});
test('nén tại chỗ chỉ cache tài khoản hiện tại, đối chiếu nguyên vẹn và giải phóng quota',()=>{
 const cache=createCache(secret,namespace),value=JSON.stringify(Array.from({length:2000},(_,id)=>({id,text:'Thông tin danh mục thiết bị, nhiên liệu và pháp lý'}))),old=legacy('records',value),map=new Map([[namespace+'records',old],['another-user:records','unchanged']]);
 const storage={get length(){return map.size},key:i=>[...map.keys()][i],getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
 assert.ok(compactStorage(storage,namespace,cache)>old.length/2);assert.equal(map.get('another-user:records'),'unchanged');assert.equal(cache.open('records',map.get(namespace+'records')),value);assert.equal(compactStorage(storage,namespace,cache),0);
});
