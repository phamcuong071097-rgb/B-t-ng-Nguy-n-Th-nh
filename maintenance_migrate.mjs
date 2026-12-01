import { resolve } from 'node:path';
import { openMaintenanceStore } from './maintenance_store.mjs';

const filename=resolve(process.argv[2]||'maintenance.sqlite');
const store=openMaintenanceStore(filename);
console.log(`Đã áp dụng schema bảo dưỡng tại ${filename}; revision ${store.revision()}.`);
store.close();
