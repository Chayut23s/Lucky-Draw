// เปลี่ยนเลขเวอร์ชันให้ตรงกันทุกที่: npm run release -- 1.0.1
'use strict';
const fs = require('node:fs'), path = require('node:path'), v = process.argv[2];
if (!/^\d+\.\d+\.\d+$/.test(v || '')) { console.error('ใช้: npm run release -- 1.0.1'); process.exit(1); }
for (const [f, re] of [['js/version.js', /(VERSION = ')[^']+/], ['sw.js', /(VERSION = ')[^']+/], ['package.json', /("version": ")[^"]+/]]) {
  const p = path.join(__dirname, '..', f); fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace(re, '$1' + v));
}
console.log('เวอร์ชัน ' + v);
