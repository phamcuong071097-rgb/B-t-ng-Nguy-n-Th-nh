// Local accounts. Passwords are salted scrypt hashes; sessions are opaque random values.
import { DatabaseSync } from 'node:sqlite';
import { scrypt, randomBytes, createHash, createHmac, timingSafeEqual, randomUUID } from 'node:crypto';
import { promisify } from 'node:util';
import { ADMIN,ROLES,MODULES,ACTIONS,isAdmin,permissions,contextId,HttpError } from './security.mjs';
const derive=promisify(scrypt),PARAMS={N:32768,r:8,p:3,maxmem:64*1024*1024},TTL=8*3600000,IDLE=30*60000,WINDOW=15*60000;
export const SCRYPT_PARAMS=PARAMS;
const digest=value=>createHash('sha256').update(value).digest('hex');
export async function hashPassword(value){const salt=randomBytes(16).toString('hex');return `scrypt-v2:${salt}:${(await derive(value,salt,32,PARAMS)).toString('hex')}`}
async function verifyPassword(value,stored){
 const [scheme,salt,hex]=String(stored).split(':');if(!['scrypt','scrypt-v2'].includes(scheme)||!salt||!hex||hex.length!==64)return false;
 const actual=await derive(value,scheme==='scrypt'?Buffer.from(salt,'hex'):salt,32,scheme==='scrypt'?{N:16384,r:8,p:1}:PARAMS);return timingSafeEqual(actual,Buffer.from(hex,'hex'));
}
function passwordValid(p){if(typeof p!=='string'||p.length<12||Buffer.byteLength(p)>1024||['123456789012','password1234','1234567890123456'].includes(p.toLowerCase()))throw new HttpError(400,'Mật khẩu cần ít nhất 12 ký tự, tối đa 1024 byte và không dùng chuỗi phổ biến.')}
export function openAuthStore(filename){
 const db=new DatabaseSync(filename);db.exec(`PRAGMA foreign_keys=ON;PRAGMA busy_timeout=5000;
 CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY AUTOINCREMENT,username TEXT NOT NULL UNIQUE COLLATE NOCASE,display_name TEXT NOT NULL DEFAULT '',role TEXT NOT NULL,password_hash TEXT NOT NULL,station_scope TEXT NOT NULL DEFAULT 'ALL',active INTEGER NOT NULL DEFAULT 1,created_at TEXT NOT NULL,updated_at TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS auth_meta(key TEXT PRIMARY KEY,value TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS permission_overrides(module_key TEXT NOT NULL,role TEXT NOT NULL,action TEXT NOT NULL,enabled INTEGER NOT NULL,PRIMARY KEY(module_key,role,action));
 CREATE TABLE IF NOT EXISTS secure_sessions(token_hash TEXT PRIMARY KEY,user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,csrf TEXT NOT NULL,created INTEGER NOT NULL,expires INTEGER NOT NULL,last_seen INTEGER NOT NULL);
 CREATE TABLE IF NOT EXISTS auth_audit(id INTEGER PRIMARY KEY AUTOINCREMENT,actor_id INTEGER,action TEXT NOT NULL,detail TEXT,created_at TEXT NOT NULL);`);
 if(!db.prepare('PRAGMA table_info(users)').all().some(c=>c.name==='system_account'))db.exec('ALTER TABLE users ADD COLUMN system_account INTEGER NOT NULL DEFAULT 0');
 const keyRow=db.prepare("SELECT value FROM auth_meta WHERE key='cacheKey'").get();
 const cacheMaster=keyRow?.value||randomBytes(32).toString('base64');if(!keyRow)db.prepare("INSERT INTO auth_meta VALUES('cacheKey',?)").run(cacheMaster);
 const failures=new Map();let hashing=0;
 const audit=(actor,action,detail={})=>db.prepare('INSERT INTO auth_audit(actor_id,action,detail,created_at) VALUES(?,?,?,?)').run(actor??null,action,JSON.stringify(detail),new Date().toISOString());
 db.exec("DELETE FROM secure_sessions WHERE user_id IN (SELECT id FROM users WHERE system_account=1);UPDATE users SET active=0 WHERE system_account=1;DELETE FROM auth_meta WHERE key IN ('quickKeyHash','quickExpiry')");
 const publicUser=u=>({id:u.id,username:u.username,displayName:u.display_name,role:u.role,stationScope:u.station_scope,active:!!u.active});
 const revision=()=>Number(db.prepare("SELECT value FROM auth_meta WHERE key='permissionRevision'").get()?.value||0);
 const listPermissions=()=>{const map={};for(const r of db.prepare('SELECT * FROM permission_overrides').all())(map[r.module_key+'|'+r.role]||={})[r.action]=!!r.enabled;return map};
 const decorate=user=>{const context=contextId(user,revision());return{user,permissions:permissions(user,listPermissions()),context,cacheKey:createHmac('sha256',cacheMaster).update('cache:'+context).digest('base64')}};
 const revokeAll=id=>db.prepare('DELETE FROM secure_sessions WHERE user_id=?').run(id);
 function issueSession(user,action='login.success'){
  const now=Date.now(),token=randomBytes(32).toString('base64url'),csrf=randomBytes(32).toString('base64url');
  const expires=now+TTL;
  db.prepare('DELETE FROM secure_sessions WHERE expires<? OR last_seen<?').run(now,now-IDLE);
  db.prepare('INSERT INTO secure_sessions VALUES(?,?,?,?,?,?)').run(digest(token),user.id,csrf,now,expires,now);audit(user.id,action);
  return{ok:true,token,csrf,expiresAt:expires,...decorate(publicUser(user))};
 }
 function retiredCaches(user){
  if(!isAdmin(user))return[];const result=[];
  for(const row of db.prepare('SELECT * FROM users WHERE system_account=1').all())for(let rev=0;rev<=Math.min(revision(),1000);rev++){
   const context=contextId(publicUser(row),rev),namespace=row.id+':'+context;
   result.push({prefix:'btnt:user:'+namespace+':',namespace,cacheKey:createHmac('sha256',cacheMaster).update('cache:'+context).digest('base64')});
  }
  return result;
 }
 function validateUser(data){
  if(!ROLES.includes(data.role))throw new HttpError(400,'Vai trò không hợp lệ.');
  if(typeof data.stationScope!=='string'||!(/^(ALL|[A-Z0-9_-]+(?:,[A-Z0-9_-]+)*)$/).test(data.stationScope))throw new HttpError(400,'Phạm vi trạm không hợp lệ.');
  if(data.role===ADMIN&&data.stationScope!=='ALL')throw new HttpError(400,'Quản trị hệ thống dùng phạm vi ALL.');
  if(String(data.displayName||'').length>100)throw new HttpError(400,'Tên hiển thị quá dài.');
 }
 async function createUser(data,actorId=null){
  const username=String(data.username||'').trim().toLowerCase();if(!/^[a-z0-9._@-]{3,64}$/.test(username))throw new HttpError(400,'Tên đăng nhập dài 3–64 ký tự chữ, số, . _ @ -');
  validateUser(data);passwordValid(data.password);const hash=await hashPassword(data.password),now=new Date().toISOString();
  try{const r=db.prepare('INSERT INTO users(username,display_name,role,password_hash,station_scope,active,created_at,updated_at) VALUES(?,?,?,?,?,1,?,?)').run(username,data.displayName||username,data.role,hash,data.stationScope,now,now);audit(actorId,'user.create',{username,role:data.role});return publicUser(db.prepare('SELECT * FROM users WHERE id=?').get(r.lastInsertRowid))}catch(e){if(String(e.message).includes('UNIQUE'))throw new HttpError(400,'Tên đăng nhập đã tồn tại.');throw e}
 }
 async function login(username,password,ip='local'){
  const name=typeof username==='string'?username.trim().toLowerCase():'';
  if(!name||name.length>64||typeof password!=='string'||Buffer.byteLength(password)>1024)return{ok:false,error:'Sai tên đăng nhập hoặc mật khẩu.'};
  const now=Date.now(),keys=['ip:'+ip,'user:'+name];
  for(const [k,v]of failures)if(now-v.first>WINDOW)failures.delete(k);
  if(failures.size>10000)failures.clear();
  if(keys.some(k=>(failures.get(k)?.count||0)>=(k.startsWith('ip:')?30:5)))return{ok:false,status:429,error:'Tạm khóa đăng nhập. Thử lại sau 15 phút.'};
  if(hashing>=2)return{ok:false,status:429,error:'Đang xử lý đăng nhập; vui lòng thử lại.'};
  hashing++;
  let user,valid=false;
  try{user=db.prepare('SELECT * FROM users WHERE username=? COLLATE NOCASE').get(name);valid=await verifyPassword(password,user?.password_hash||'scrypt-v2:00000000000000000000000000000000:'+'00'.repeat(32))}finally{hashing--}
  if(!valid||!user?.active||user.system_account){for(const k of keys){const f=failures.get(k)||{count:0,first:now};f.count++;failures.set(k,f)}audit(null,'login.failure',{username:name});return{ok:false,error:'Sai tên đăng nhập hoặc mật khẩu.'}}
  failures.delete('user:'+name);return issueSession(user);
 }
 function verifyToken(token){
  if(typeof token!=='string'||!/^[-_A-Za-z0-9]{43}$/.test(token))return{ok:false};
  const session=db.prepare('SELECT * FROM secure_sessions WHERE token_hash=?').get(digest(token)),now=Date.now();
  if(!session||session.expires<=now||session.last_seen+IDLE<=now)return{ok:false};
  const u=db.prepare('SELECT * FROM users WHERE id=?').get(session.user_id);if(!u?.active||u.system_account)return{ok:false};
  db.prepare('UPDATE secure_sessions SET last_seen=? WHERE token_hash=?').run(now,digest(token));return{ok:true,...decorate(publicUser(u)),csrf:session.csrf,expiry:session.expires};
 }
 function lastAdminGuard(userId,next){const target=db.prepare('SELECT * FROM users WHERE id=?').get(userId);if(!target||target.system_account)throw new HttpError(404,'Không tìm thấy tài khoản.');if(target.role===ADMIN&&target.active&&(next.active===false||next.role&&next.role!==ADMIN)&&db.prepare('SELECT count(*) AS n FROM users WHERE role=? AND active=1 AND system_account=0').get(ADMIN).n<=1)throw new HttpError(400,'Cần giữ ít nhất một tài khoản quản trị hoạt động.');return target}
 async function updateUser(id,changes,actor){
  const target=lastAdminGuard(id,changes);
  if(Number(id)===Number(actor)&&(changes.active===false||changes.role&&changes.role!==ADMIN))throw new HttpError(400,'Không được tự khóa hoặc bỏ quyền quản trị của mình.');
  const data={...publicUser(target),...changes};validateUser(data);let hash=target.password_hash;
  if(changes.password!==undefined){passwordValid(changes.password);hash=await hashPassword(changes.password)}
  db.prepare('UPDATE users SET display_name=?,role=?,station_scope=?,active=?,password_hash=?,updated_at=? WHERE id=?').run(String(data.displayName),data.role,data.stationScope,data.active?1:0,hash,new Date().toISOString(),id);revokeAll(id);failures.delete('user:'+target.username.toLowerCase());audit(actor,'user.update',{id,role:data.role,active:data.active,passwordChanged:changes.password!==undefined});
 }
 function savePermissions(overrides,actor){
  if(!overrides||Array.isArray(overrides)||typeof overrides!=='object')throw new HttpError(400,'Bảng quyền không hợp lệ.');
  for(const [key,actions]of Object.entries(overrides)){const [m,r,...rest]=key.split('|');if(rest.length||!MODULES.includes(m)||!ROLES.includes(r)||!actions||typeof actions!=='object'||Object.entries(actions).some(([a,v])=>!ACTIONS.includes(a)||typeof v!=='boolean'))throw new HttpError(400,'Module, vai trò hoặc thao tác phân quyền không hợp lệ.');if(m==='admin'&&r!==ADMIN&&Object.values(actions).some(Boolean))throw new HttpError(400,'Quản lý tài khoản chỉ dành cho Quản trị hệ thống.');}
  if(overrides['admin|'+ADMIN]?.view===false)throw new HttpError(400,'Không được bỏ quyền xem quản trị của chính mình.');
  db.exec('BEGIN IMMEDIATE');try{db.prepare('DELETE FROM permission_overrides').run();const insert=db.prepare('INSERT INTO permission_overrides VALUES(?,?,?,?)');for(const[k,p]of Object.entries(overrides)){const[m,r]=k.split('|');for(const[a,v]of Object.entries(p))insert.run(m,r,a,v?1:0)}const rev=revision()+1;db.prepare("INSERT INTO auth_meta VALUES('permissionRevision',?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").run(String(rev));audit(actor,'permissions.save',{revision:rev});db.exec('COMMIT');return{revision:rev}}catch(e){db.exec('ROLLBACK');throw e}
 }
 return{retiredCaches,login,verifyToken,createUser,updateUser,listUsers:()=>db.prepare('SELECT * FROM users WHERE system_account=0 ORDER BY username').all().map(publicUser),listPermissions,savePermissions,permissionRevision:revision,
 revokeToken:token=>db.prepare('DELETE FROM secure_sessions WHERE token_hash=?').run(digest(String(token))),revokeAll,
 updatePassword:(id,p,actor)=>updateUser(id,{password:p},actor),setUserActive:(id,active,actor)=>updateUser(id,{active},actor),
 changeOwnPassword:async(id,current,next)=>{const u=db.prepare('SELECT * FROM users WHERE id=?').get(id);if(!u||!await verifyPassword(String(current||''),u.password_hash))throw new HttpError(400,'Mật khẩu hiện tại không đúng.');return updateUser(id,{password:next},id)},
 listAudit:()=>db.prepare('SELECT actor_id AS actorId,action,detail,created_at AS createdAt FROM auth_audit ORDER BY id DESC LIMIT 100').all(),
 deleteUser:(id,actor)=>updateUser(id,{active:false},actor),audit,close:()=>db.close()};
}
