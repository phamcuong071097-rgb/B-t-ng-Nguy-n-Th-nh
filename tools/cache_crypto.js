import { gcm } from '@noble/ciphers/aes.js';
import { deflateSync,inflateSync } from 'fflate';
const utf8=new TextEncoder(),text=new TextDecoder();
const decode=value=>Uint8Array.from(atob(value),c=>c.charCodeAt(0));
function encode(bytes){let value='';for(let i=0;i<bytes.length;i+=8192)value+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(value)}
export function createCache(secret,namespace){
  const key=decode(secret);
  return{
    seal(name,value){
      const raw=utf8.encode(value),compressed=raw.length>=256?deflateSync(raw,{level:6}):raw,useCompression=compressed.length<raw.length;
      const version=useCompression?'v2':'v1',nonce=crypto.getRandomValues(new Uint8Array(12)),aad=namespace+':'+name+(useCompression?':v2':'');
      const cipher=gcm(key,nonce,utf8.encode(aad)).encrypt(useCompression?compressed:raw);return version+'.'+encode(nonce)+'.'+encode(cipher);
    },
    open(name,value){
      if(value===null)return null;const[v,iv,cipher]=String(value).split('.');if(!['v1','v2'].includes(v)||!iv||!cipher)throw Error('Cache không đúng định dạng mã hóa.');
      const raw=gcm(key,decode(iv),utf8.encode(namespace+':'+name+(v==='v2'?':v2':''))).decrypt(decode(cipher));return text.decode(v==='v2'?inflateSync(raw):raw);
    }
  };
}
export function compactStorage(storage,prefix,cache){
  let saved=0;
  const keys=Array.from({length:storage.length},(_,i)=>storage.key(i)).filter(k=>k?.startsWith(prefix));
  for(const key of keys){const before=storage.getItem(key);if(!before?.startsWith('v1.'))continue;const name=key.slice(prefix.length),plain=cache.open(name,before),after=cache.seal(name,plain);
    if(after.length>=before.length)continue;
    if(cache.open(name,after)!==plain)throw Error('Không đối chiếu được cache sau nén; giữ nguyên bản cũ.');
    storage.setItem(key,after);saved+=before.length-after.length;
  }
  return saved;
}
