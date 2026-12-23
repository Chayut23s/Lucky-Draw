// เซิร์ฟเวอร์ทดสอบในเครื่อง ไม่ต้องติดตั้งอะไรเพิ่ม: npm start
'use strict';
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const root = path.resolve(__dirname, '..'), port = +process.env.PORT || 4173;
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
http.createServer((q, s) => {
  // อยู่ใต้ /lucky-claw/ เหมือน GitHub Pages เพื่อจับลิงก์ที่เขียนผิดเป็น path เต็ม
  let p; try { p = decodeURIComponent(new URL(q.url, 'http://x').pathname); } catch { p = ''; }
  if (p === '/') { s.writeHead(302, { location: '/lucky-claw/' }); return s.end(); }
  if (!p.startsWith('/lucky-claw/')) { s.writeHead(404); return s.end(); }
  const f = path.join(root, p.slice(12) || 'index.html');
  if (!f.startsWith(root + path.sep)) { s.writeHead(403); return s.end(); }
  fs.readFile(f, (e, b) => { if (e) { s.writeHead(404); return s.end(); } s.writeHead(200, { 'content-type': TYPE[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache' }); s.end(b); });
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}/lucky-claw/`));
