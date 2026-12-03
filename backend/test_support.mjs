import { openAuthStore } from './auth.mjs';
import { ADMIN } from './security.mjs';
export async function adminAuth(){const auth=openAuthStore(':memory:');await auth.createUser({username:'test-admin',displayName:'Test',role:ADMIN,password:'Local-Test-Password-2026',stationScope:'ALL'});const session=await auth.login('test-admin','Local-Test-Password-2026');return{auth,session}}
export function requestHeaders(session={}){return{host:'127.0.0.1:5001','content-type':'application/json',...(session.token?{cookie:'btnt_session='+session.token,'x-csrf-token':session.csrf}: {})}}
export async function call(handler,method,url,payload,session={},extra={}){
 const req={method,url,headers:{...requestHeaders(session),...extra},socket:{remoteAddress:'127.0.0.1'},async *[Symbol.asyncIterator](){if(payload!==undefined)yield Buffer.from(typeof payload==='string'?payload:JSON.stringify(payload))}};
 const res={status:null,headers:null,body:null,writeHead(status,headers){this.status=status;this.headers=headers},end(body){this.body=body}};await handler(req,res);return res;
}
