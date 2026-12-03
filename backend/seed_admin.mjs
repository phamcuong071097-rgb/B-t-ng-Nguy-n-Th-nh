// Bootstrap only. Subsequent users are created by Admin in the interface.
// Credentials arrive through stdin, never command arguments or temporary files.
import { openAuthStore } from './auth.mjs';
import { ADMIN } from './security.mjs';
import { fileURLToPath } from 'node:url';
const auth=openAuthStore(process.env.BTNT_AUTH_DB||fileURLToPath(new URL('../database/auth.sqlite',import.meta.url)));
try{
 if(auth.listUsers().some(u=>u.role===ADMIN))throw Error('Đã có tài khoản quản trị. Hãy đăng nhập Admin để quản lý tài khoản.');
 let input='';for await(const chunk of process.stdin){input+=chunk;if(Buffer.byteLength(input)>8192)throw Error('Dữ liệu quá dài.')}
 const data=JSON.parse(input.replace(/^\uFEFF/,''));
 await auth.createUser({...data,role:ADMIN,stationScope:'ALL'});
 console.log('Đã tạo tài khoản quản trị. Mật khẩu không được ghi ra log.');
}catch(error){console.error(error.message);process.exitCode=1}finally{auth.close()}
