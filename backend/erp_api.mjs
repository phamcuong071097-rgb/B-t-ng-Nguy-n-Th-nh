// Only frontend is served. Authentication, authorization and station scope are enforced here.
import { createServer } from 'node:http';
import { readFileSync,existsSync,realpathSync,statSync } from 'node:fs';
import { resolve,dirname,extname,join,relative,isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import { timingSafeEqual } from 'node:crypto';
import { openMaintenanceStore } from './maintenance_store.mjs';
import { openFuelStore } from './fuel_store.mjs';
import { openAuthStore } from './auth.mjs';
import { openMovementStore } from './movement_store.mjs';
import { openSharedStore } from './shared_store.mjs';
import { openSalesOrderStore } from './sales_order_store.mjs';
import EquipmentCodes from '../frontend/equipment_codes.js';
import sharedKeys from '../frontend/shared_keys.js';
import { ACTIONS,ROLES,MODULES,defaults,isAdmin,inScope,requirePermission,scopedState,prepareWrite,HttpError } from './security.mjs';
import { loadBootstrap,bootstrapFor } from './bootstrap.mjs';
const root=dirname(fileURLToPath(import.meta.url)),port=Number(process.env.BTNT_MAINTENANCE_PORT||5001);
const type={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.svg':'image/svg+xml'};
const safeJSON=value=>JSON.stringify(value).replaceAll('<',String.fromCharCode(92)+'u003c');
const equal=(a,b)=>{const x=Buffer.from(String(a||'')),y=Buffer.from(String(b||''));return x.length===y.length&&timingSafeEqual(x,y)};
function send(res,status,data,contentType='application/json; charset=utf-8',extra={}){
 const body=contentType.startsWith('application/json')?JSON.stringify(data):data;
 res.writeHead(status,{'Content-Type':contentType,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer','Permissions-Policy':'camera=(), microphone=(), geolocation=()','Content-Security-Policy':"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",...extra});res.end(body);
}
async function bodyJSON(req){
 if(!/^application\/json(?:;|$)/i.test(req.headers?.['content-type']||''))throw new HttpError(415,'Chỉ nhận dữ liệu JSON.');
 const chunks=[];let size=0;for await(const chunk of req){size+=Buffer.byteLength(chunk);if(size>10*1024*1024)throw new HttpError(413,'Dữ liệu vượt 10 MB.');chunks.push(Buffer.from(chunk))}
 try{return JSON.parse(Buffer.concat(chunks).toString('utf8'),(key,value)=>{if(['__proto__','constructor','prototype'].includes(key))throw Error();return value})}catch{throw new HttpError(400,'JSON không hợp lệ.')}
}
function allRefs(store){const list=[];for(let page=1;page<=10000;page++){const r=store.listEquipment(page,100);list.push(...r.items);if(list.length>=r.total)break;}return list}
export function createErpHandler(store,staticRoot=join(root,'../frontend'),fuelStore=null,auth=null,options={}){
 const publicRoot=realpathSync(staticRoot),baseData=options.bootstrap||loadBootstrap(join(root,'../database/bootstrap.cjs')),shared=options.sharedStore||null,movements=options.movementStore||null,salesOrders=options.salesOrderStore||null;
 const mergeData=()=> {
  const overlaid=shared?shared.overlay(baseData):{...baseData};
  if(salesOrders)overlaid.orders=salesOrders.overlayOrders(overlaid.orders,overlaid);
  return overlaid;
 };
 const movementSync=()=>{if(!movements)return null;try{return{ok:true,...movements.syncSources(mergeData(),store.read().state)}}catch(e){console.warn('[Lịch sử di chuyển] Chưa đồng bộ nguồn:',e.message);return{ok:false,error:'Chưa đồng bộ lịch sử di chuyển; mở lại tab Lịch sử di chuyển để thử lại.'}}};
 let data=mergeData();
 const allowedHosts=options.allowedHosts||[`127.0.0.1:${port}`,`localhost:${port}`];
 const cookie=token=>`btnt_session=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${token?28800:0}${options.secureCookie?'; Secure':''}`;
 const handler=async(req,res)=>{try{
  const host=req.headers?.host;
  if(!allowedHosts.includes(host))throw new HttpError(403,'Host không được phép.');
  const url=new URL(req.url,`http://${host}`),origin=req.headers?.origin;
  const entryNavigation=req.method==='GET'&&['/','/index.html','/login.html'].includes(url.pathname)&&req.headers?.['sec-fetch-mode']==='navigate'&&req.headers?.['sec-fetch-dest']==='document';
  if(origin&&(origin!==`${options.secureCookie?'https':'http'}://${host}`)||req.headers?.['sec-fetch-site']==='cross-site'&&!entryNavigation)throw new HttpError(403,'Yêu cầu khác nguồn bị chặn.');
  if(shared&&(url.pathname.startsWith('/api/')||['/','/index.html','/erp_data.js'].includes(url.pathname)))data=mergeData();
  if(url.pathname==='/api/auth/quick-entry'||url.pathname==='/quick-entry.html'||url.pathname==='/quick-entry.js')throw new HttpError(410,'Lối vào demo đã ngừng. Mở /index.html và đăng nhập tài khoản.');
  const token=(req.headers?.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('btnt_session='))?.slice(13)||'';
  const session=auth?auth.verifyToken(token):{ok:false};
  if(session.ok&&!['/api/auth/session','/api/auth/logout'].includes(url.pathname)&&req.headers?.['x-btnt-context']&&req.headers['x-btnt-context']!==session.context)throw new HttpError(409,'Phiên hoặc quyền đã thay đổi; tải lại trang.');
  if(url.pathname==='/api/auth/health'&&req.method==='GET')return send(res,200,{ok:!!auth,setupRequired:auth?auth.listUsers().length===0:false});
  if(url.pathname==='/api/auth/login'&&req.method==='POST'){
   if(!auth)throw new HttpError(503,'Máy chủ chưa cấu hình xác thực.');
   const payload=await bodyJSON(req),r=await auth.login(payload.username,payload.password,req.socket?.remoteAddress||'local');
   if(!r.ok)return send(res,r.status||401,{error:r.error});
   if(token)auth.revokeToken(token);
   const {token:secret,...publicResult}=r;return send(res,200,publicResult,'application/json; charset=utf-8',{'Set-Cookie':payload.remember===false?cookie(secret).replace('; Max-Age=28800',''):cookie(secret)});
  }
  if(url.pathname==='/api/auth/session'&&req.method==='GET')return send(res,session.ok?200:401,session.ok?{ok:true,user:session.user,permissions:session.permissions,csrf:session.csrf,context:session.context,cacheKey:session.cacheKey,expiry:session.expiry}:{error:'Cần đăng nhập.'});
  if(req.method==='GET'&&['/login.html','/login.js','/login.css','/logo.png','/vendor/tailwind.css','/vendor/lucide.min.js'].includes(url.pathname))return send(res,200,readFileSync(join(publicRoot,url.pathname.slice(1))),type[extname(url.pathname)]);
  if(!session.ok){if(req.method==='GET'&&['/','/index.html','/demo.html'].includes(url.pathname)){res.writeHead(303,{'Location':'/login.html','Cache-Control':'no-store'});return res.end()};throw new HttpError(401,'Cần đăng nhập.')}
  if(!['GET','HEAD'].includes(req.method)&&!equal(req.headers?.['x-csrf-token'],session.csrf))throw new HttpError(403,'Mã bảo vệ yêu cầu không hợp lệ.');
  if(url.pathname==='/api/fuel/movement-norms'&&req.method==='GET'){if(!movements)throw new HttpError(503,'Chưa cấu hình lịch sử di chuyển.');return send(res,200,movements.fuelNorms(url.searchParams.get('from')||'',url.searchParams.get('to')||'',session,data))}
  if(url.pathname.startsWith('/api/movements')||url.pathname==='/api/hr/movements'){
   if(!movements)throw new HttpError(503,'Phân hệ lịch sử di chuyển chưa được cấu hình.');
   if(url.pathname==='/api/hr/movements'&&req.method==='GET')return send(res,200,movements.summary(url.searchParams.get('period')||'',session,data));
   if(url.pathname==='/api/movements/catalog'&&req.method==='GET')return send(res,200,movements.catalog(session,data));
   if(url.pathname==='/api/movements'&&req.method==='GET')return send(res,200,movements.list(session,data));
   if(url.pathname==='/api/movements/audit'&&req.method==='GET')return send(res,200,movements.logs(session,data,url.searchParams.get('id')||''));
   if(req.method!=='POST')throw new HttpError(405,'Phương thức không được phép.');
   const payload=await bodyJSON(req);
   const actions={journey:()=>movements.createJourney(payload,session,data),save:()=>movements.save(payload,session,data),confirm:()=>movements.confirm(payload,session,data),revert:()=>movements.revert(payload,session,data),'confirm-group':()=>movements.journeyAction(payload,session,data,'confirm'),'revert-group':()=>movements.journeyAction(payload,session,data,'revert'),cancel:()=>movements.cancel(payload,session,data),configure:()=>movements.configure(payload,session),assign:()=>movements.assign(payload,session,data),'close-period':()=>movements.closePeriod(payload,session,data),adjustment:()=>movements.adjustment(payload,session,data),sync:()=>{requirePermission(session,'movements','create');return movementSync()}};
   const action=url.pathname.slice('/api/movements/'.length);if(!actions[action])throw new HttpError(404,'Không tìm thấy chức năng di chuyển.');return send(res,200,actions[action]());
  }
  if(url.pathname==='/api/sales/orders'||url.pathname.startsWith('/api/sales/orders/')){
   if(!salesOrders)throw new HttpError(503,'Phân hệ đơn đặt hàng chưa được cấu hình.');
   if(url.pathname==='/api/sales/orders'&&req.method==='GET'){
    const filters=Object.fromEntries(url.searchParams.entries());
    return send(res,200,salesOrders.list(filters,session,data));
   }
   if(url.pathname==='/api/sales/orders'&&req.method==='POST')return send(res,201,salesOrders.create(await bodyJSON(req),session,data));
   if(url.pathname==='/api/sales/orders/check'&&req.method==='POST')return send(res,200,salesOrders.check(await bodyJSON(req),session,data));
   if(url.pathname==='/api/sales/orders/sync-deliveries'&&req.method==='POST'){
    requirePermission(session,'sales','edit');
    const p=await bodyJSON(req);
    return send(res,200,salesOrders.syncFromSalesState(p?.salesState||data,session));
   }
   const attDl=url.pathname.match(/^\/api\/sales\/orders\/([^/]+)\/attachments\/([^/]+)$/);
   if(attDl){
    const orderId=decodeURIComponent(attDl[1]),attId=decodeURIComponent(attDl[2]);
    if(req.method==='GET'){
     const row=salesOrders.getAttachment(orderId,attId,session);
     return send(res,200,row.content_blob,row.mime_type,{'Content-Disposition':`attachment; filename*=UTF-8''${encodeURIComponent(row.file_name)}`});
    }
    if(req.method==='DELETE')return send(res,200,salesOrders.deleteAttachment(orderId,attId,await bodyJSON(req).catch(()=>({})),session));
    throw new HttpError(405,'Phương thức không được phép.');
   }
   const attAdd=url.pathname.match(/^\/api\/sales\/orders\/([^/]+)\/attachments$/);
   if(attAdd&&req.method==='POST')return send(res,201,salesOrders.addAttachment(decodeURIComponent(attAdd[1]),await bodyJSON(req),session));
   const actMatch=url.pathname.match(/^\/api\/sales\/orders\/([^/]+)\/(transition|copy)$/);
   if(actMatch&&req.method==='POST'){
    const orderId=decodeURIComponent(actMatch[1]);
    if(actMatch[2]==='copy')return send(res,201,salesOrders.copyOrder(orderId,session,data));
    return send(res,200,salesOrders.transition(orderId,await bodyJSON(req),session,data));
   }
   const itemMatch=url.pathname.match(/^\/api\/sales\/orders\/([^/]+)$/);
   if(itemMatch){
    const orderId=decodeURIComponent(itemMatch[1]);
    if(req.method==='GET')return send(res,200,salesOrders.getById(orderId,session,data));
    if(req.method==='PUT')return send(res,200,salesOrders.update(orderId,await bodyJSON(req),session,data));
    throw new HttpError(405,'Phương thức không được phép.');
   }
   throw new HttpError(404,'Không tìm thấy API đơn đặt hàng.');
  }
  if(url.pathname==='/api/shared'&&req.method==='GET'){if(!shared)throw new HttpError(503,'Chưa cấu hình lưu dữ liệu dùng chung.');return send(res,200,shared.snapshot(session,data))}
  if(url.pathname==='/api/shared/batch'&&req.method==='POST'){
   if(!shared)throw new HttpError(503,'Chưa cấu hình lưu dữ liệu dùng chung.');
   const items=(await bodyJSON(req)).items,result=shared.writeBatch(items,session,data);
   if(items.some(x=>['beton_sales_module_v2'].includes(x.key))){
    if(salesOrders&&result.beton_sales_module_v2?.value){
     const synced=salesOrders.syncFromSalesState(result.beton_sales_module_v2.value,session);
     if(synced?.sharedSync){result.beton_sales_module_v2.revision=synced.sharedSync.revision;result.beton_sales_module_v2.value=synced.sharedSync.value}
    }
    result._movementSync=movementSync();
   }
   return send(res,200,result);
  }
  const sharedKey=url.pathname.match(/^\/api\/shared\/(beton_[a-z0-9_]+)$/);
  if(sharedKey&&req.method==='PUT'){
   if(!shared)throw new HttpError(503,'Chưa cấu hình lưu dữ liệu dùng chung.');
   const result=shared.write(sharedKey[1],await bodyJSON(req),session,data);
   if(['beton_sales_module_v2'].includes(sharedKey[1])){
    if(salesOrders&&result?.value){
     const synced=salesOrders.syncFromSalesState(result.value,session);
     if(synced?.sharedSync){result.revision=synced.sharedSync.revision;result.value=synced.sharedSync.value}
    }
    result.movementSync=movementSync();
   }
   return send(res,200,result);
  }
  if(url.pathname==='/api/auth/logout'&&req.method==='POST'){auth.revokeToken(token);return send(res,200,{ok:true},'application/json; charset=utf-8',{'Set-Cookie':cookie('')})}
  if(url.pathname==='/api/auth/password'&&req.method==='POST'){
   const p=await bodyJSON(req),check=await auth.login(session.user.username,p.currentPassword,req.socket?.remoteAddress||'local');if(!check.ok)throw new HttpError(403,'Mật khẩu hiện tại không đúng.');auth.revokeToken(check.token);await auth.updatePassword(session.user.id,p.password,session.user.id);return send(res,200,{ok:true},'application/json; charset=utf-8',{'Set-Cookie':cookie('')});
  }
  if(url.pathname.startsWith('/api/admin/')){
   if(!isAdmin(session.user))throw new HttpError(403,'Chỉ Quản trị hệ thống được quản lý tài khoản và quyền.');
   if(url.pathname==='/api/admin/audit'&&req.method==='GET')return send(res,200,auth.listAudit());
   if(url.pathname==='/api/admin/users'){
    if(req.method==='GET')return send(res,200,auth.listUsers());
    if(req.method==='POST'){const p=await bodyJSON(req);return send(res,201,await auth.createUser({username:p.username,displayName:p.displayName,role:p.role,password:p.password,stationScope:p.stationScope},session.user.id))}
   }
   const match=url.pathname.match(/^\/api\/admin\/users\/(\d+)$/);
   if(match&&req.method==='PATCH'){const p=await bodyJSON(req),allowed=Object.fromEntries(Object.entries(p).filter(([k])=>['displayName','role','stationScope','active','password'].includes(k)));if(p.active!==undefined&&typeof p.active!=='boolean')throw new HttpError(400,'Trạng thái không hợp lệ.');await auth.updateUser(Number(match[1]),allowed,session.user.id);return send(res,200,{ok:true})}
   if(match&&req.method==='DELETE'){await auth.deleteUser(Number(match[1]),session.user.id);return send(res,200,{ok:true})}
   if(url.pathname==='/api/admin/permissions'){
    if(req.method==='GET')return send(res,200,{overrides:auth.listPermissions(),roles:ROLES,modules:MODULES,defaults:Object.fromEntries(ROLES.flatMap(r=>MODULES.map(m=>[`${m}|${r}`,defaults(r,m)])))});
    if(req.method==='POST')return send(res,200,auth.savePermissions((await bodyJSON(req)).overrides,session.user.id));
   }
   throw new HttpError(404,'Không tìm thấy chức năng quản trị.');
  }
  const health=url.pathname.match(/^\/api\/(maintenance|fuel)\/health$/);if(health&&req.method==='GET'){requirePermission(session,health[1]);const target=health[1]==='fuel'?fuelStore:store;return send(res,200,{ok:true,revision:target.revision()});}
  const match=url.pathname.match(/^\/api\/(maintenance|fuel)\/(state|equipment)$/);
  if(match){
   const module=match[1],target=module==='fuel'?fuelStore:store;if(!target)throw new HttpError(503,'Phân hệ chưa sẵn sàng.');requirePermission(session,module);
   const refMap=new Map((data.equipment||[]).map(e=>[e.id,{id:e.id,stationId:e.stationId,type:e.type,name:e.plate||e.name}]));for(const ref of allRefs(target))if(!refMap.has(ref.id))refMap.set(ref.id,ref);const refs=[...refMap.values()];
   if(match[2]==='state'&&req.method==='GET'){const value=target.read();return send(res,200,{...value,state:scopedState(value.state,session.user,refs)})}
   if(match[2]==='state'&&req.method==='PUT'){
    if(!session.permissions[module].edit&&!session.permissions[module].create)throw new HttpError(403,'Không có quyền ghi dữ liệu.');
    const payload=await bodyJSON(req),old=target.read().state,prepared=prepareWrite(payload,old,session.user,session.permissions,refs,module);
    try{const result=target.write(prepared.state,prepared.assets,payload.baseRevision);return send(res,200,result);}catch(error){if(error.code)throw error;throw new HttpError(400,error.message); }
   }
   if(match[2]==='equipment'&&req.method==='GET'){
    const list=refs.filter(r=>inScope(session.user,r.stationId)&&(!url.searchParams.get('station')||url.searchParams.get('station')==='ALL'||r.stationId===url.searchParams.get('station'))),page=Math.max(1,Number(url.searchParams.get('page'))||1),limit=Math.min(100,Math.max(1,Number(url.searchParams.get('limit'))||25));return send(res,200,{items:list.slice((page-1)*limit,page*limit),total:list.length,page,limit});
   }
   throw new HttpError(405,'Phương thức không được phép.');
  }
  if(url.pathname.startsWith('/api/'))throw new HttpError(404,'Không tìm thấy API.');
  if(req.method!=='GET')throw new HttpError(405,'Phương thức không được phép.');
  if(url.pathname==='/erp_data.js')return send(res,200,'window.ERP_DB='+safeJSON(bootstrapFor(data,session))+';',type['.js']);
  if(url.pathname==='/tracking_inbox.js'){
   requirePermission(session,'fuel');const inbox=options.trackingInbox||JSON.parse(readFileSync(join(root,'../tracking_inbox.json'),'utf8')),plates=new Set((data.equipment||[]).filter(e=>inScope(session.user,e.stationId)).map(e=>String(e.plate||e.name||'').toUpperCase().replace(/[^A-Z0-9]/g,'')));
   return send(res,200,'window.BTNT_TRACKING_INBOX='+safeJSON({...inbox,reports:inbox.reports.filter(r=>session.user.stationScope==='ALL'||plates.has(String(r.plate).toUpperCase().replace(/[^A-Z0-9]/g,'')))})+';',type['.js']);
  }
  if(url.pathname==='/demo.html'){res.writeHead(303,{'Location':'/index.html','Cache-Control':'no-store'});return res.end()}
  if(url.pathname==='/'){res.writeHead(303,{'Location':'/index.html','Cache-Control':'no-store'});return res.end()}
  const requested=url.pathname==='/'?'index.html':decodeURIComponent(url.pathname).replace(/^\/+/,''),file=resolve(publicRoot,requested),outside=relative(publicRoot,file);
  if(outside.startsWith('..')||isAbsolute(outside)||requested.split(/[\\/]/).some(x=>x.startsWith('.')))throw new HttpError(404,'Không tìm thấy tệp.');
  if(!['.html','.js','.css','.png','.svg'].includes(extname(file))||/\.test\.|_test|browser\.test/i.test(requested)||!existsSync(file)||!statSync(file).isFile())throw new HttpError(404,'Không tìm thấy tệp.');
  const actual=relative(publicRoot,realpathSync(file));if(actual.startsWith('..')||isAbsolute(actual))throw new HttpError(404,'Không tìm thấy tệp.');
  let body=readFileSync(file);if(requested==='index.html'){
   const recoveryFile=options.recoveryFile??(options.bootstrap?null:join(root,'../database/recovered_browser_storage.json'));
   const recovery=recoveryFile&&isAdmin(session.user)&&session.user.stationScope==='ALL'&&existsSync(recoveryFile)?JSON.parse(readFileSync(recoveryFile,'utf8')):null;
   body=body.toString('utf8').replace('<head>','<head><script>window.__BTNT_SESSION='+safeJSON({user:session.user,permissions:session.permissions,csrf:session.csrf,context:session.context,cacheKey:session.cacheKey,sharedData:shared?.snapshot(session,data),sharedBatch:!!shared,retiredCaches:auth.retiredCaches?.(session.user)||[]})+';'+(recovery?'window.__BTNT_RECOVERY='+safeJSON(recovery)+';':'')+'</script>');
  }
  return send(res,200,body,type[extname(file)]);
 }catch(error){if(error.code==='CONFLICT')return send(res,409,{error:'Dữ liệu đã thay đổi; cần tải lại trước khi ghi.'});send(res,error.status||500,{error:error.status?error.message:'Không xử lý được yêu cầu. Dữ liệu được giữ nguyên.',...(error.status&&error.key?{key:error.key}:{})})}};
 return handler;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const filename=process.env.BTNT_MAINTENANCE_DB||join(root,'../database/erp.sqlite'),store=openMaintenanceStore(filename),fuel=openFuelStore(filename),auth=openAuthStore(process.env.BTNT_AUTH_DB||join(root,'../database/auth.sqlite'));
 const recovered=join(root,'../database/recovered_browser_storage.json'),seed=existsSync(recovered)?JSON.parse(readFileSync(recovered,'utf8')).storage:{},initialData=loadBootstrap(join(root,'../database/bootstrap.cjs')),numbering=EquipmentCodes.create(initialData.equipment);
 for(const[key,config]of Object.entries(sharedKeys))if(config.dataset&&initialData[config.dataset]!==undefined)seed[key]=JSON.stringify(initialData[config.dataset]);
 const shared=openSharedStore(filename,Object.fromEntries(Object.entries(seed).map(([k,v])=>[k,numbering.remap(JSON.parse(v))])));
 const movements=openMovementStore(filename),salesOrders=openSalesOrderStore(filename);
 const server=createServer(createErpHandler(store,join(root,'../frontend'),fuel,auth,{sharedStore:shared,movementStore:movements,salesOrderStore:salesOrders}));server.requestTimeout=30000;server.headersTimeout=10000;server.maxHeadersCount=50;
 server.listen(port,'127.0.0.1',()=>console.log(`BTNT: http://127.0.0.1:${port}/ - tài khoản local, dữ liệu riêng trong database/`));
 process.on('SIGINT',()=>server.close(()=>{salesOrders.close();movements.close();shared.close();fuel.close();store.close();auth.close()}));
}
