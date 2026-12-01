import { resolve } from 'node:path';
import { openFuelStore } from './fuel_store.mjs';

const filename = resolve(process.argv[2] || 'maintenance.sqlite');
const store = openFuelStore(filename);
console.log(`Đã áp dụng schema nhiên liệu tại ${filename}; revision ${store.revision()}.`);
store.close();
