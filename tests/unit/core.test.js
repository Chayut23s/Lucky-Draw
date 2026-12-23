'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Core = require('../../js/core.js');

const NOW = 1_800_000_000_000;
const names = (s, status) => s.people.filter(p => p.status === status).map(p => p.name);
const make = (...list) => Core.add(Core.empty(), list, NOW);
const idOf = (s, name) => s.people.find(p => p.name === name).id;

test('parseNames: แยกบรรทัด จุลภาค และตัดช่องว่าง', () => {
  assert.deepEqual(Core.parseNames(' มะลิ \r\nต้น,ฝน\n\n  \n'), ['มะลิ', 'ต้น', 'ฝน']);
});
test('parseNames: ตัดเลขลำดับที่ติดมาจากรายการ แต่ไม่ตัดตัวเลขในชื่อ', () => {
  assert.deepEqual(Core.parseNames('1. มะลิ\n2) ต้น\n10.ฝน\nทีม 7\n7up'), ['มะลิ', 'ต้น', 'ฝน', 'ทีม 7', '7up']);
});
test('parseNames: ตัดอักขระที่มองไม่เห็นและยุบช่องว่าง', () => {
  assert.deepEqual(Core.parseNames('\uFEFFมะลิ\u200B\nสม  ชาย\tใจดี'), ['มะลิ', 'สม ชาย ใจดี']);
});
test('parseNames: จำกัดความยาวชื่อ', () => {
  assert.equal(Core.parseNames('ก'.repeat(500))[0].length, Core.MAX_NAME);
});
const thai874 = t => Uint8Array.from(t, c => c.charCodeAt(0) >= 0xE01 ? c.charCodeAt(0) - 0xE00 + 0xA0 : c.charCodeAt(0));
test('decodeText: อ่านไฟล์ไทยได้ทุกแบบที่ Notepad เซฟ', () => {
  const t = 'มะลิ\r\nต้น', b = Buffer.from(t);
  assert.equal(Core.decodeText(b), t);
  assert.equal(Core.decodeText(Buffer.concat([Buffer.from([0xEF, 0xBB, 0xBF]), b])), t);
  assert.equal(Core.decodeText(thai874(t)), t);
  const le = Buffer.from('\uFEFF' + t, 'utf16le');
  assert.equal(Core.decodeText(le), t);
  assert.equal(Core.decodeText(Buffer.from(le).swap16()), t);
});
test('decodeText: ไฟล์ที่ไม่ใช่ข้อความต้องไม่กลายเป็นชื่อขยะ', () => {
  assert.throws(() => Core.decodeText(Buffer.from('PK\x03\x04\x00\x00\xff\xfe', 'latin1')), /ไม่ใช่ไฟล์ข้อความ/);
  assert.throws(() => Core.decodeText(Buffer.from('{\\rtf1\\ansi x}')), /ไม่ใช่ไฟล์ข้อความ/);
});
test('duplicates: พบชื่อซ้ำทั้งกับของเดิมและในชุดที่วาง', () => {
  const s = make('มะลิ');
  assert.deepEqual(Core.duplicates(s, ['มะลิ', 'ต้น', 'ต้น']), ['มะลิ', 'ต้น']);
});
test('add: ทุกคนได้ id ไม่ซ้ำ แม้ชื่อเหมือนกัน', () => {
  const s = make('ต้น', 'ต้น');
  assert.equal(new Set(s.people.map(p => p.id)).size, 2);
});
test('add: ไม่เกินจำนวนสูงสุด', () => {
  const s = make(...Array.from({ length: Core.MAX_PEOPLE + 20 }, (_, i) => 'n' + i));
  assert.equal(s.people.length, Core.MAX_PEOPLE);
});
test('ทุกคำสั่งไม่แก้สถานะเดิม', () => {
  const s = make('มะลิ', 'ต้น');
  const before = JSON.stringify(s);
  Core.draw(s, () => 0, NOW); Core.rename(s, idOf(s, 'ต้น'), 'ตูน', NOW); Core.clear(s, NOW);
  assert.equal(JSON.stringify(s), before);
});

test('draw: ผู้โชคดีถูกบันทึกทันที ออกจากตู้ และเป็นผลที่รอเปิด', () => {
  const s = Core.draw(make('มะลิ', 'ต้น'), n => n - 1, NOW);
  assert.deepEqual(names(s, 'in'), ['มะลิ']);
  assert.deepEqual(Core.winners(s).map(p => p.name), ['ต้น']);
  assert.equal(s.pending, idOf(s, 'ต้น'));
});
test('draw: ตู้ว่างแล้วไม่เปลี่ยนอะไร', () => {
  const s = Core.empty();
  assert.equal(Core.draw(s, () => 0, NOW), s);
});
test('reveal: ล้างผลที่รอเปิด', () => {
  const s = Core.reveal(Core.draw(make('มะลิ'), () => 0, NOW));
  assert.equal(s.pending, null);
});
test('จับครบ 43 คน ไม่มีซ้ำและไม่มีตกหล่น', () => {
  let s = make(...Array.from({ length: 43 }, (_, i) => 'คน' + i));
  for (let i = 0; i < 43; i++) s = Core.draw(s, Core.randomInt, NOW);
  assert.equal(new Set(Core.winners(s).map(p => p.id)).size, 43);
  assert.equal(names(s, 'in').length, 0);
});
test('randomInt: กระจายสม่ำเสมอ (chi-square, 43 ช่อง)', () => {
  const n = 43, rounds = 43_000, hits = Array(n).fill(0);
  for (let i = 0; i < rounds; i++) hits[Core.randomInt(n)]++;
  const chi = hits.reduce((a, h) => a + (h - rounds / n) ** 2 / (rounds / n), 0);
  assert.ok(chi < 90, 'chi=' + chi); // df=42, p≈0.00002
});

test('waive: สละสิทธิ์แล้วไม่อยู่ในผู้โชคดีและไม่กลับเข้าตู้', () => {
  let s = Core.draw(make('มะลิ', 'ต้น'), () => 0, NOW);
  s = Core.waive(s, idOf(s, 'มะลิ'), NOW);
  assert.deepEqual(names(s, 'waived'), ['มะลิ']);
  assert.deepEqual(names(s, 'in'), ['ต้น']);
  assert.equal(Core.winners(s).length, 0);
});
test('putBack: กลับเข้าตู้ได้ทั้งผู้โชคดีและผู้สละสิทธิ์', () => {
  let s = Core.draw(make('มะลิ'), () => 0, NOW);
  assert.deepEqual(names(Core.putBack(s, idOf(s, 'มะลิ'), NOW), 'in'), ['มะลิ']);
  s = Core.waive(s, idOf(s, 'มะลิ'), NOW);
  assert.deepEqual(names(Core.putBack(s, idOf(s, 'มะลิ'), NOW), 'in'), ['มะลิ']);
});
test('manualWin: บันทึกผลเองและมีป้ายกำกับ', () => {
  let s = make('มะลิ', 'ต้น');
  s = Core.manualWin(s, idOf(s, 'ต้น'), NOW);
  assert.equal(Core.winners(s)[0].name, 'ต้น');
  assert.equal(Core.winners(s)[0].manual, true);
  assert.equal(s.pending, null);
});
test('manualWin: ใช้กับคนที่ได้ไปแล้วไม่ได้', () => {
  const s = Core.draw(make('มะลิ'), () => 0, NOW);
  assert.equal(Core.manualWin(s, idOf(s, 'มะลิ'), NOW), s);
});
test('ป้ายบันทึกเองหายไปเมื่อใส่กลับแล้วถูกจับจริง', () => {
  let s = make('มะลิ'); const id = idOf(s, 'มะลิ');
  s = Core.draw(Core.putBack(Core.manualWin(s, id, NOW), id, NOW), () => 0, NOW);
  assert.equal(Core.winners(s)[0].manual, false);
});
test('winners: เรียงตามลำดับที่ได้ แม้มีการใส่กลับ', () => {
  let s = make('ก', 'ข', 'ค');
  s = Core.draw(s, () => 2, NOW); s = Core.draw(s, () => 0, NOW);
  s = Core.putBack(s, idOf(s, 'ค'), NOW); s = Core.draw(s, () => 1, NOW);
  assert.deepEqual(Core.winners(s).map(p => p.name), ['ก', 'ค']);
});
test('rename: แก้ชื่อได้ทั้งในตู้และผู้โชคดี ชื่อว่างไม่รับ', () => {
  let s = Core.draw(make('มะลิ', 'ต้น'), () => 0, NOW);
  s = Core.rename(s, idOf(s, 'มะลิ'), ' มะลิวัลย์ ', NOW);
  assert.equal(Core.winners(s)[0].name, 'มะลิวัลย์');
  assert.equal(Core.rename(s, idOf(s, 'ต้น'), '   ', NOW), s);
});
test('remove: ลบคนที่กำลังรอเปิดผล ต้องไม่ค้าง pending', () => {
  let s = Core.draw(make('มะลิ'), () => 0, NOW);
  s = Core.remove(s, idOf(s, 'มะลิ'), NOW);
  assert.equal(s.pending, null);
  assert.equal(s.people.length, 0);
});
test('reset: ทุกคนกลับเข้าตู้ รวมผู้สละสิทธิ์', () => {
  let s = Core.draw(make('ก', 'ข'), () => 0, NOW);
  s = Core.reset(Core.waive(s, idOf(s, 'ก'), NOW), NOW);
  assert.deepEqual(names(s, 'in'), ['ก', 'ข']);
});

test('undo: ย้อนการจับ การลบทั้งหมด และย้อนต่อเนื่องได้', () => {
  const a = make('ก', 'ข'), b = Core.draw(a, () => 0, NOW), c = Core.clear(b, NOW);
  const u1 = Core.undo(c, NOW);
  assert.deepEqual(u1.people, b.people);
  const u2 = Core.undo(u1, NOW);
  assert.deepEqual(u2.people, a.people);
});
test('undo: ไม่มีอะไรให้ย้อนก็ไม่พัง', () => {
  const s = Core.empty();
  assert.equal(Core.undo(s, NOW), s);
});
test('undo: จำกัดจำนวนขั้น และย้อนแล้ว id ใหม่ไม่ชนของเดิม', () => {
  let s = Core.empty();
  for (let i = 0; i < 60; i++) s = Core.add(s, ['n' + i], NOW);
  assert.equal(s.undo.length, Core.MAX_UNDO);
  s = Core.add(Core.undo(s, NOW), ['ใหม่'], NOW);
  assert.equal(new Set(s.people.map(p => p.id)).size, s.people.length);
});
test('log: ทุกการแก้มีเวลาและข้อความ ใหม่สุดอยู่ท้าย', () => {
  let s = Core.draw(make('มะลิ'), () => 0, NOW + 5);
  assert.equal(s.log.at(-1).at, NOW + 5);
  assert.match(s.log.at(-1).text, /มะลิ/);
  s = Core.undo(s, NOW + 9);
  assert.match(s.log.at(-1).text, /ย้อน/);
});

test('backup: สำรองแล้วกู้คืนได้เท่าเดิม แม้ข้อความถูกตัดบรรทัด', () => {
  let s = Core.draw(make('ทดสอบ(หนึ่ง)', 'มะลิ', '😀'), () => 0, NOW);
  const code = Core.exportText(s);
  const wrapped = ' ' + code.replace(/(.{40})/g, '$1\n') + '\n';
  assert.deepEqual(Core.importText(wrapped).people, s.people);
});
test('backup: ข้อความเสีย ไม่ครบ หรือไม่ใช่ของเรา ต้องแจ้งข้อผิดพลาด', () => {
  const code = Core.exportText(make('มะลิ', 'ต้น'));
  for (const bad of ['', 'สวัสดี', code.slice(0, -6), code.replace(/.$/, c => c === 'A' ? 'B' : 'A'), 'CLAW1.0.e30'])
    assert.throws(() => Core.importText(bad), /ข้อมูลสำรอง/);
});
test('restore: ใช้ข้อมูลสำรองแล้วย้อนกลับได้', () => {
  const old = make('เดิม'), incoming = Core.importText(Core.exportText(make('ก', 'ข')));
  const s = Core.restore(old, incoming, NOW);
  assert.deepEqual(names(s, 'in'), ['ก', 'ข']);
  assert.deepEqual(names(Core.undo(s, NOW), 'in'), ['เดิม']);
});

test('normalize: ข้อมูลเพี้ยนต้องซ่อมหรือปฏิเสธ', () => {
  assert.equal(Core.normalize(null), null);
  assert.equal(Core.normalize({ people: 'x' }), null);
  const s = Core.normalize({ v: 1, people: [{ id: 1, name: 'ก', status: 'in' }, { id: 1, name: 'ข', status: 'แปลก' }, { name: '' }], pending: 99 });
  assert.deepEqual(names(s, 'in'), ['ก', 'ข']);
  assert.equal(new Set(s.people.map(p => p.id)).size, 2);
  assert.equal(s.pending, null);
});
test('pin: ตรวจ PIN และรหัสกู้คืนได้ และไม่เก็บตัวเลขตรงๆ', () => {
  const p = Core.makePin('2468', '13572468', 'salt');
  assert.equal(Core.checkPin(p, '2468'), true);
  assert.equal(Core.checkPin(p, '13572468'), true);
  assert.equal(Core.checkPin(p, '2469'), false);
  assert.ok(!JSON.stringify(p).includes('2468'));
});
test('ตู้ใหม่ต้องว่าง ไม่มีชื่อใครฝังมา', () => {
  assert.deepEqual(Core.empty().people, []);
});
