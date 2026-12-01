import { DatabaseSync } from 'node:sqlite';
import { readFileSync, copyFileSync, existsSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

if(!process.argv.includes('--confirm')){
  console.error('Cần --confirm sau khi dừng máy chủ. Script sẽ sao lưu rồi gỡ bảng bảo dưỡng.');
  process.exit(1);
}
const filename=resolve(process.argv[2]||'maintenance.sqlite');
if(!existsSync(filename))throw Error(`Không tìm thấy ${filename}`);
const checkDb=new DatabaseSync(filename);
try {
  const fuelTable=checkDb.prepare("SELECT 1 AS existsFlag FROM sqlite_master WHERE type='table' AND name='fuel_meta'").get();
  if(fuelTable)throw Error('Hãy gỡ schema nhiên liệu trước bằng fuel_rollback.mjs rồi mới gỡ schema bảo dưỡng.');
} finally {checkDb.close();}
const backup=`${filename}.backup-${new Date().toISOString().replace(/[:.]/g,'-')}`;
copyFileSync(filename,backup);
const db=new DatabaseSync(filename);
try {
  db.exec(readFileSync(join(dirname(fileURLToPath(import.meta.url)),'maintenance_rollback.sql'),'utf8'));
  console.log(`Đã gỡ schema. Bản sao lưu: ${backup}`);
} finally {db.close();}
