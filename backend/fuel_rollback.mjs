import { DatabaseSync } from 'node:sqlite';
import { readFileSync, copyFileSync, existsSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

if (!process.argv.includes('--confirm')) {
  console.error('Dừng máy chủ trước, rồi chạy lại với --confirm. Script tạo bản sao lưu trước khi gỡ bảng nhiên liệu.');
  process.exit(1);
}
const filename = resolve(process.argv[2] || 'maintenance.sqlite');
if (!existsSync(filename)) throw new Error(`Không tìm thấy ${filename}`);
const backup = `${filename}.backup-${new Date().toISOString().replace(/[:.]/g, '-')}`;
copyFileSync(filename, backup);
const database = new DatabaseSync(filename);
try {
  database.exec(readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'fuel_rollback.sql'), 'utf8'));
  console.log(`Đã gỡ schema nhiên liệu. Bản sao lưu: ${backup}`);
} finally { database.close(); }
