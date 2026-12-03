// Disposable in-memory server, exclusively for the browser regression test.
if(process.env.BTNT_SECURITY_TEST!=='1')throw Error('Test fixture only.');
const {createServer}=await import('node:http');
const {openAuthStore}=await import('./auth.mjs');
const {openMaintenanceStore}=await import('./maintenance_store.mjs');
const {openFuelStore}=await import('./fuel_store.mjs');
const {openMovementStore}=await import('./movement_store.mjs');
const {openSharedStore}=await import('./shared_store.mjs');
const {createErpHandler}=await import('./erp_api.mjs');
const {ADMIN}=await import('./security.mjs');
const {loadBootstrap}=await import('./bootstrap.mjs');
const {fileURLToPath}=await import('node:url');
const bootstrap=Object.fromEntries(Object.entries(loadBootstrap(fileURLToPath(new URL('../database/bootstrap.cjs',import.meta.url)))).map(([k,v])=>[k,Array.isArray(v)?[]:typeof v==='object'?{}:null]));
bootstrap.equipment=[{id:'X00001',plate:'TEST01',type:'Xe bồn trộn',unit:'km',stationId:'T01',odoCurrent:0},{id:'X00002',plate:'TEST02',type:'Xe bồn trộn',unit:'km',stationId:'T02',odoCurrent:0}];bootstrap.stations=[{id:'T01',name:'Trạm kiểm thử 1',type:'Trạm bê tông'},{id:'T02',name:'Trạm kiểm thử 2',type:'Trạm bê tông'}];
const auth=openAuthStore(':memory:'),maintenance=openMaintenanceStore(':memory:'),fuel=openFuelStore(':memory:'),movements=openMovementStore(':memory:'),shared=openSharedStore(':memory:',{beton_equipment_master_v1:bootstrap.equipment});
await auth.createUser({username:'test-admin',displayName:'Security test Admin',password:'Test-Only-Password-2026',role:ADMIN,stationScope:'ALL'});
await auth.createUser({username:'test-driver',displayName:'Security test Driver',password:'Test-Only-Password-2026',role:'Lái Xe',stationScope:'T01'});
const server=createServer(createErpHandler(maintenance,undefined,fuel,auth,{allowedHosts:['127.0.0.1:5019'],bootstrap,sharedStore:shared,movementStore:movements,trackingInbox:{provider:'tracking.vn',precision:'web-decimal',reports:[]}}));
server.listen(5019,'127.0.0.1',()=>console.log('Security browser fixture ready'));
