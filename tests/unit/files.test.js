'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const root = path.join(__dirname, '../..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
const cached = [...read('sw.js').match(/const FILES = \[([^\]]+)\]/)[1].matchAll(/'([^']+)'/g)].map(m => m[1]);

test('ทุกไฟล์ที่หน้าเว็บใช้ ถูกเก็บไว้ใช้ออฟไลน์', () => {
  const used = [...read('index.html').matchAll(/(?:src|href)="([^"#]+)"/g)].map(m => m[1])
    .concat([...read('css/style.css').matchAll(/url\(\.\.\/([^)]+)\)/g)].map(m => m[1]), JSON.parse(read('manifest.webmanifest')).icons.map(i => i.src));
  assert.deepEqual([...new Set(used)].filter(f => !cached.includes(f)), []);
});
test('ไฟล์ในรายการออฟไลน์มีจริงครบ', () => assert.deepEqual(cached.filter(f => f !== './' && !fs.existsSync(path.join(root, f))), []));
test('เลขเวอร์ชันตรงกันทุกที่', () => {
  const v = JSON.parse(read('package.json')).version;
  assert.match(read('js/version.js'), new RegExp(`'${v}'`)); assert.match(read('sw.js'), new RegExp(`VERSION = '${v}'`));
});
test('ไม่มีการโหลดจากเว็บอื่น', () => { for (const f of cached.filter(f => /\.(html|js|css)$/.test(f))) assert.doesNotMatch(read(f), /https?:\/\//, f); });
