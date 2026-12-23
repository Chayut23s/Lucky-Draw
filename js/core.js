/* กติกาทั้งหมดของการจับฉลาก: ฟังก์ชันล้วน ไม่แตะหน้าจอหรือที่เก็บข้อมูล จึงเทสต์ใน Node ได้
   ทุกคำสั่งรับสถานะเดิมแล้วคืนสถานะใหม่ ถ้าไม่มีอะไรเปลี่ยนจะคืนตัวเดิม */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.Claw = root.Claw || {}).Core = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const MAX_NAME = 40, MAX_PEOPLE = 300, MAX_UNDO = 20, MAX_LOG = 400;
  const STATUS = ['in', 'won', 'waived'];

  const empty = () => ({ v: 1, people: [], nextId: 1, nextTurn: 1, pending: null, undo: [], log: [] });

  const cleanName = t => Array.from(String(t).normalize('NFC')
    .replace(/[\u200B-\u200D\u2060\uFEFF]/g, '').replace(/\s+/g, ' ').trim()).slice(0, MAX_NAME).join('').trim();
  // "1. มะลิ" หรือ "10)ต้น" คือเลขลำดับ ส่วน "7up" หรือ "ทีม 7" เป็นชื่อ
  const parseNames = text => String(text).split(/[\r\n,]+/).map(l => cleanName(cleanName(l).replace(/^\d{1,3}[.)]\s*/, ''))).filter(Boolean);

  // Notepad รุ่นเก่าเซฟภาษาไทยเป็น windows-874 ส่วนรุ่นใหม่เป็น UTF-8 หรือ UTF-16
  const decodeText = bytes => {
    const b = new Uint8Array(bytes), as = (enc, o) => new TextDecoder(enc, o).decode(b); let t;
    if (b[0] === 0xFF && b[1] === 0xFE) t = as('utf-16le');
    else if (b[0] === 0xFE && b[1] === 0xFF) t = as('utf-16be');
    else try { t = as('utf-8', { fatal: true }); } catch { t = as('windows-874'); }
    if (/[\x00-\x08\x0E-\x1F]/.test(t) || t.startsWith('{\\rtf')) throw new Error('ไม่ใช่ไฟล์ข้อความ .txt');
    return t;
  };

  const duplicates = (s, list) => {
    const seen = new Set(s.people.map(p => p.name)), dup = new Set();
    for (const n of list) seen.has(n) ? dup.add(n) : seen.add(n);
    return [...dup];
  };

  const find = (s, id) => s.people.find(p => p.id === id);
  const winners = s => s.people.filter(p => p.status === 'won').sort((a, b) => a.turn - b.turn);
  const inBox = s => s.people.filter(p => p.status === 'in');

  // เปลี่ยนรายชื่อหนึ่งครั้ง = เก็บของเดิมไว้ย้อนหนึ่งขั้น + ลงประวัติหนึ่งบรรทัด
  const change = (s, now, text, patch) => {
    const n = { ...s, ...patch };
    n.undo = [...s.undo, { people: s.people, nextTurn: s.nextTurn, text }].slice(-MAX_UNDO);
    n.log = [...s.log, { at: now, text }].slice(-MAX_LOG);
    if (n.pending !== null && !n.people.some(p => p.id === n.pending && p.status === 'won')) n.pending = null;
    return n;
  };
  const edit = (s, id, patch) => s.people.map(p => p.id === id ? { ...p, ...patch } : p);
  const fresh = { status: 'in', turn: null, at: null, manual: false };

  const add = (s, list, now) => {
    const names = list.map(cleanName).filter(Boolean).slice(0, MAX_PEOPLE - s.people.length);
    if (!names.length) return s;
    let id = s.nextId;
    const more = names.map(name => ({ id: id++, name, ...fresh }));
    return change(s, now, names.length === 1 ? `เพิ่มชื่อ ${names[0]}` : `เพิ่ม ${names.length} ชื่อ`, { people: [...s.people, ...more], nextId: id });
  };
  const rename = (s, id, name, now) => {
    const p = find(s, id), n = cleanName(name);
    return !p || !n || n === p.name ? s : change(s, now, `แก้ชื่อ ${p.name} เป็น ${n}`, { people: edit(s, id, { name: n }) });
  };
  const remove = (s, id, now) => {
    const p = find(s, id);
    return p ? change(s, now, `ลบชื่อ ${p.name}`, { people: s.people.filter(x => x.id !== id) }) : s;
  };
  const win = (s, p, now, manual) => change(s, now, manual ? `บันทึกผลเอง: ${p.name}` : `จับได้ ${p.name}`, {
    people: edit(s, p.id, { status: 'won', turn: s.nextTurn, at: now, manual }), nextTurn: s.nextTurn + 1, pending: manual ? s.pending : p.id
  });
  const draw = (s, rnd, now) => { const box = inBox(s); return box.length ? win(s, box[rnd(box.length)], now, false) : s; };
  const reveal = s => s.pending === null ? s : { ...s, pending: null };
  const manualWin = (s, id, now) => { const p = find(s, id); return p && p.status === 'in' ? win(s, p, now, true) : s; };
  const waive = (s, id, now) => {
    const p = find(s, id);
    return p && p.status !== 'waived' ? change(s, now, `${p.name} ไม่อยู่ / สละสิทธิ์`, { people: edit(s, id, { ...fresh, status: 'waived' }) }) : s;
  };
  const putBack = (s, id, now) => {
    const p = find(s, id);
    return p && p.status !== 'in' ? change(s, now, `ใส่ ${p.name} กลับเข้าตู้`, { people: edit(s, id, fresh) }) : s;
  };
  const reset = (s, now) => s.people.some(p => p.status !== 'in') ? change(s, now, 'เริ่มใหม่ ทุกคนกลับเข้าตู้', { people: s.people.map(p => ({ ...p, ...fresh })), nextTurn: 1 }) : s;
  const clear = (s, now) => s.people.length ? change(s, now, `ลบรายชื่อทั้งหมด ${s.people.length} คน`, { people: [], nextTurn: 1 }) : s;
  const undo = (s, now) => {
    const last = s.undo[s.undo.length - 1];
    if (!last) return s;
    return { ...s, people: last.people, nextTurn: last.nextTurn, pending: null, undo: s.undo.slice(0, -1), log: [...s.log, { at: now, text: `ย้อน: ${last.text}` }].slice(-MAX_LOG) };
  };
  const restore = (s, incoming, now) => ({
    ...change(s, now, `กู้คืนข้อมูลสำรอง ${incoming.people.length} คน`, { people: incoming.people, nextTurn: incoming.nextTurn, pending: null }),
    nextId: Math.max(s.nextId, incoming.nextId)
  });

  // ข้อมูลจากเครื่องหรือจากข้อความสำรองเชื่อไม่ได้เสมอ ซ่อมเท่าที่ซ่อมได้
  const people = list => {
    const used = new Set(); let id = 1 + list.reduce((m, p) => Math.max(m, Number.isInteger(p?.id) ? p.id : 0), 0), turn = 0;
    return list.slice(0, MAX_PEOPLE).flatMap(p => {
      const name = cleanName(p?.name ?? ''); if (!name) return [];
      const pid = Number.isInteger(p.id) && p.id > 0 && !used.has(p.id) ? p.id : id++; used.add(pid);
      const status = STATUS.includes(p.status) ? p.status : 'in', won = status === 'won';
      turn++;
      return [{ id: pid, name, status, turn: won ? (Number.isInteger(p.turn) ? p.turn : turn) : null, at: won && Number.isFinite(p.at) ? p.at : null, manual: won && p.manual === true }];
    });
  };
  const normalize = o => {
    if (!o || typeof o !== 'object' || !Array.isArray(o.people)) return null;
    const list = people(o.people);
    return {
      v: 1, people: list,
      nextId: Math.max(Number.isInteger(o.nextId) ? o.nextId : 1, 1 + list.reduce((m, p) => Math.max(m, p.id), 0)),
      nextTurn: Math.max(Number.isInteger(o.nextTurn) ? o.nextTurn : 1, 1 + list.reduce((m, p) => Math.max(m, p.turn || 0), 0)),
      pending: list.some(p => p.id === o.pending && p.status === 'won') ? o.pending : null,
      undo: (Array.isArray(o.undo) ? o.undo : []).filter(u => Array.isArray(u?.people)).slice(-MAX_UNDO).map(u => ({ people: people(u.people), nextTurn: Number.isInteger(u.nextTurn) ? u.nextTurn : 1, text: String(u.text ?? '') })),
      log: (Array.isArray(o.log) ? o.log : []).filter(l => Number.isFinite(l?.at)).slice(-MAX_LOG).map(l => ({ at: l.at, text: String(l.text) }))
    };
  };

  const hash = t => { // cyrb53: ตรวจข้อความเสียและพราง PIN ไม่ใช่การเข้ารหัสลับ
    let a = 0xdeadbeef, b = 0x41c6ce57;
    for (let i = 0; i < t.length; i++) { const c = t.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
    b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
  };
  const b64 = t => { let s = ''; for (const c of new TextEncoder().encode(t)) s += String.fromCharCode(c); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const unb64 = t => new TextDecoder().decode(Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)));
  const exportText = s => { const d = b64(JSON.stringify({ v: 1, people: s.people, nextId: s.nextId, nextTurn: s.nextTurn, log: s.log.slice(-60) })); return `CLAW1.${hash(d)}.${d}`; };
  const importText = text => {
    const m = /^CLAW1\.([0-9a-z]+)\.([\w-]+)$/.exec(String(text).replace(/\s+/g, ''));
    if (!m) throw new Error('ไม่ใช่ข้อมูลสำรองของตู้คีบ หรือคัดลอกมาไม่ครบ');
    if (hash(m[2]) !== m[1]) throw new Error('ข้อมูลสำรองไม่ครบหรือถูกแก้ไข ให้คัดลอกใหม่ทั้งหมด');
    let s = null; try { s = normalize(JSON.parse(unb64(m[2]))); } catch { /* แจ้งด้านล่าง */ }
    if (!s) throw new Error('อ่านข้อมูลสำรองไม่ได้');
    return s;
  };

  // สุ่มด้วยตัวสุ่มของระบบ และทิ้งค่าช่วงท้ายเพื่อให้ทุกคนมีโอกาสเท่ากันจริง
  const randomInt = n => {
    const a = new Uint32Array(1), limit = Math.floor(2 ** 32 / n) * n;
    do globalThis.crypto.getRandomValues(a); while (a[0] >= limit);
    return a[0] % n;
  };

  const makePin = (pin, recovery, salt) => ({ salt, pin: hash(salt + pin), recovery: hash(salt + recovery) });
  const checkPin = (p, text) => { const h = hash(p.salt + text); return h === p.pin || h === p.recovery; };

  return { MAX_NAME, MAX_PEOPLE, MAX_UNDO, empty, parseNames, decodeText, duplicates, find, winners, inBox, add, rename, remove, draw, reveal, manualWin, waive, putBack, reset, clear, undo, restore, normalize, exportText, importText, randomInt, makePin, checkPin };
});
