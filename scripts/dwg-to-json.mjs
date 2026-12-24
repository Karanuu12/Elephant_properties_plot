// Convert a DWG to the JSON dump consumed by scripts/extract-elephant-dwg.py.
// Usage: node scripts/dwg-to-json.mjs <input.dwg> <output.json>
import { LibreDwg, Dwg_File_Type } from '@mlightcad/libredwg-web';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const [input, output] = process.argv.slice(2);
if (!input || !output) { console.error('usage: node scripts/dwg-to-json.mjs <input.dwg> <output.json>'); process.exit(1); }
const wasmDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'node_modules', '@mlightcad', 'libredwg-web', 'wasm') + '/';
const l = await LibreDwg.create(wasmDir);
const buf = fs.readFileSync(input);
const d = l.dwg_read_data(buf.buffer, Dwg_File_Type.DWG);
const db = l.convert(d);
fs.mkdirSync(path.dirname(path.resolve(output)), { recursive: true });
fs.writeFileSync(output, JSON.stringify(db, (k, v) => (typeof v === 'bigint' ? Number(v) : v)));
console.log(`${input} -> ${output} (${db.entities.length} top-level entities)`);
