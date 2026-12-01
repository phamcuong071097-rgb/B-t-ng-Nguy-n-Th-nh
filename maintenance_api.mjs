import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname, extname, join, relative, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import { openMaintenanceStore } from './maintenance_store.mjs';
import { openFuelStore } from './fuel_store.mjs';

const root = dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.BTNT_MAINTENANCE_PORT || 5001);
const type = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.svg':'image/svg+xml'};

function send(res,status,data,contentType='application/json; charset=utf-8') {
  const body=contentType.startsWith('application/json')?JSON.stringify(data):data;
  res.writeHead(status,{'Content-Type':contentType,'Cache-Control':'no-store'});
  res.end(body);
}
async function bodyJSON(req) {
  const chunks=[];let length=0;
  for await (const chunk of req){length+=chunk.length;if(length>10*1024*1024)throw new Error('Gói dữ liệu vượt 10 MB.');chunks.push(chunk)}
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
export function createMaintenanceHandler(store,staticRoot=root,fuelStore=null) { return async (req,res)=>{
  try {
    const url=new URL(req.url,`http://localhost:${port}`);
    // Reject browser requests originating outside this local application.
    // This is origin protection, not account authentication.
    const origin=req.headers?.origin,host=req.headers?.host;
    if(origin&&(!host||new URL(origin).host!==host))return send(res,403,{error:'Nguồn yêu cầu không được phép.'});
    if(req.headers?.['sec-fetch-site']==='cross-site')return send(res,403,{error:'Yêu cầu khác nguồn bị chặn.'});
    if(url.pathname==='/api/maintenance/health')return send(res,200,{ok:true,revision:store.revision()});
    if(url.pathname==='/api/maintenance/state'){
      if(req.method==='GET')return send(res,200,store.read());
      if(req.method==='PUT'){
        const payload=await bodyJSON(req);
        try { return send(res,200,store.write(payload.state,payload.assets,payload.baseRevision)); }
        catch(error){ return send(res,error.code==='CONFLICT'?409:400,{error:error.message,revision:store.revision()}); }
      }
      return send(res,405,{error:'Phương thức không được hỗ trợ.'});
    }
    if(url.pathname==='/api/maintenance/equipment'&&req.method==='GET')return send(res,200,store.listEquipment(url.searchParams.get('page'),url.searchParams.get('limit'),url.searchParams.get('station')||'ALL'));
    if(url.pathname==='/api/fuel/health'&&fuelStore)return send(res,200,{ok:true,revision:fuelStore.revision()});
    if(url.pathname==='/api/fuel/state'&&fuelStore){
      if(req.method==='GET')return send(res,200,fuelStore.read());
      if(req.method==='PUT'){
        const payload=await bodyJSON(req);
        try{return send(res,200,fuelStore.write(payload.state,payload.assets,payload.baseRevision));}
        catch(error){return send(res,error.code==='CONFLICT'?409:400,{error:error.message,revision:fuelStore.revision()});}
      }
      return send(res,405,{error:'Phương thức không được hỗ trợ.'});
    }
    if(url.pathname==='/api/fuel/equipment'&&req.method==='GET'&&fuelStore)return send(res,200,fuelStore.listEquipment(url.searchParams.get('page'),url.searchParams.get('limit'),url.searchParams.get('station')||'ALL'));
    if(req.method!=='GET')return send(res,405,{error:'Phương thức không được hỗ trợ.'});
    const relativePath=url.pathname==='/'?'demo.html':decodeURIComponent(url.pathname).replace(/^\/+/, '');
    const file=resolve(staticRoot,relativePath);
    const outside=relative(staticRoot,file);
    if(outside.startsWith('..')||isAbsolute(outside))return send(res,403,{error:'Đường dẫn không hợp lệ.'});
    if(!['.html','.js','.css','.png','.svg','.webmanifest'].includes(extname(file))||!existsSync(file))return send(res,404,{error:'Không tìm thấy tệp.'});
    return send(res,200,readFileSync(file),type[extname(file)]||'application/octet-stream');
  } catch(error){send(res,500,{error:error.message})}
}; }
if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const filename=process.env.BTNT_MAINTENANCE_DB || join(root,'maintenance.sqlite');
  const store=openMaintenanceStore(filename);
  const fuelStore=openFuelStore(filename);
  const server=createServer(createMaintenanceHandler(store,root,fuelStore));
  server.listen(port,'127.0.0.1',()=>console.log(`BTNT Maintenance API: http://127.0.0.1:${port}/demo.html`));
  process.on('SIGINT',()=>{fuelStore.close();store.close();server.close()});
}
