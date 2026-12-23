'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Core = require('../../js/core.js');
const Store = require('../../js/store.js');

const memory = () => {
  const m = new Map();
  return { m, getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => void m.set(k, String(v)), removeItem: k => void m.delete(k) };
};
const add = (...n) => s => Core.add(s, n, 1);

test('บันทึกแล้วเปิดใหม่ได้ข้อมูลเดิม', () => {
  const disk = memory();
  Store.create(disk).commit(add('มะลิ'));
  assert.equal(Store.create(disk).state.people[0].name, 'มะลิ');
});
test('ไฟล์หลักเสีย ใช้สำเนาก่อนหน้าแทน', () => {
  const disk = memory(), a = Store.create(disk);
  a.commit(add('มะลิ')); a.commit(add('ต้น'));
  disk.setItem(Store.KEY, '{พัง');
  const b = Store.create(disk);
  assert.equal(b.recovered, true);
  assert.equal(b.state.people[0].name, 'มะลิ');
});
test('เปิดสองแท็บ การแก้ของอีกแท็บไม่ถูกเขียนทับ', () => {
  const disk = memory(), a = Store.create(disk), b = Store.create(disk);
  a.commit(add('มะลิ')); b.commit(add('ต้น'));
  assert.deepEqual(Store.create(disk).state.people.map(p => p.name), ['มะลิ', 'ต้น']);
});
test('เครื่องบันทึกไม่ได้ ยังใช้ต่อได้และแจ้งเตือน', () => {
  const s = Store.create({ getItem() { throw Error('x'); }, setItem() { throw Error('x'); }, removeItem() {} });
  s.commit(add('มะลิ')); s.commit(add('ต้น'));
  assert.equal(s.saved, false);
  assert.equal(s.state.people.length, 2);
});
test('คำสั่งที่ไม่เปลี่ยนอะไร ไม่เขียนลงเครื่อง', () => {
  const disk = memory(), s = Store.create(disk);
  s.commit(x => x);
  assert.equal(disk.m.size, 0);
});
test('ค่าตั้งและ PIN แยกจากรายชื่อ', () => {
  const disk = memory(), s = Store.create(disk);
  s.setPrefs({ speed: 'fast' }); s.commit(add('มะลิ'));
  assert.equal(Store.create(disk).prefs.speed, 'fast');
  assert.ok(!Core.exportText(s.state).includes('fast'));
});
