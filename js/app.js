/* ต่อทุกส่วนเข้าด้วยกัน */
(function (Claw) {
  'use strict';
  const { Core, Store, machine, audio, fireworks } = Claw, $ = id => document.getElementById(id);
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  let disk; try { disk = localStorage; } catch { disk = { getItem: () => null, setItem() { throw new Error('no storage'); } }; }
  const store = Store.create(disk);
  let busy = false;

  Claw.speed = p => ['normal', 'fast', 'skip'].includes(p.speed) ? p.speed : calm ? 'skip' : 'normal';

  const label = () => {
    const n = Core.inBox(store.state).length, any = store.state.people.length;
    $('left').textContent = n ? `เหลือในตู้ ${n} ชื่อ` : any ? 'คีบครบทุกคนแล้ว' : '';
    $('empty').hidden = n > 0; $('empty').textContent = any ? 'คีบครบทุกคนแล้ว' : 'ยังไม่มีชื่อในตู้';
    $('go').disabled = busy || !n; $('go').textContent = busy ? 'กำลังคีบ…' : 'คีบเลย'; $('go').style.opacity = n || busy ? '' : .5; $('next').hidden = !n;
    $('mute').setAttribute('aria-pressed', !!store.prefs.muted); $('mute').setAttribute('aria-label', store.prefs.muted ? 'เปิดเสียง' : 'ปิดเสียง');
  };
  const refresh = () => { if (!busy) { label(); machine.build(Core.inBox(store.state)); } };
  const act = fn => { const before = store.state; store.commit(fn); if (store.state !== before) refresh(); };

  const show = p => {
    $('big').innerHTML = Claw.plush(p.name).replace('0 0 120 84', '-2 -20 124 106'); $('big').setAttribute('aria-label', p.name);
    if (!$('show').open) $('show').showModal();
    audio.mode('idle'); audio.duck(3600); audio.play('fanfare');
    if (!calm || store.prefs.speed) fireworks.fire($('sky'), () => $('show').open, () => audio.play('boom'));
    ($('next').hidden ? $('close') : $('next')).focus();
  };

  const draw = async () => {
    if (busy) return;
    busy = true; fireworks.stop($('sky')); $('show').close();
    // สุ่มและบันทึกก่อนเล่นแอนิเมชัน: ปิดแอปกลางคันผลก็ไม่หาย
    const before = store.state; store.commit(s => Core.draw(s, Core.randomInt, Date.now()));
    const won = store.state !== before && Core.find(store.state, store.state.pending);
    if (!won) { busy = false; return refresh(); }
    $('go').disabled = true; $('go').textContent = 'กำลังคีบ…'; audio.play('press'); audio.mode('tense');
    const speed = Claw.speed(store.prefs), guard = setTimeout(machine.skip, 25000);
    try { if (speed !== 'skip') await machine.grab(won.id, speed === 'fast' ? .35 : 1); }
    catch (e) { console.error(e); }
    clearTimeout(guard); store.commit(Core.reveal); busy = false; refresh(); show(won);
  };

  $('go').onclick = $('next').onclick = draw;
  $('close').onclick = () => $('show').close();
  $('show').addEventListener('close', () => fireworks.stop($('sky')));
  $('mute').onclick = () => { store.setPrefs({ muted: !store.prefs.muted }); prefs(); };
  const prefs = () => { audio.apply(store.prefs); label(); };

  /* ---------- ใช้ออฟไลน์ ---------- */
  let reg = null;
  const offlineStatus = async () => {
    if (location.protocol === 'file:') return 'เปิดจากไฟล์ในเครื่อง ไม่ต้องใช้เน็ต';
    if (!('serviceWorker' in navigator)) return 'เบราว์เซอร์นี้ใช้ออฟไลน์ไม่ได้';
    return reg?.active ? 'พร้อมใช้ออฟไลน์' : 'กำลังเตรียมใช้ออฟไลน์ อย่าเพิ่งปิดเน็ต';
  };
  const admin = Claw.createAdmin({ store, act, onPrefs: prefs, offlineStatus });
  if ('serviceWorker' in navigator && location.protocol !== 'file:' && location.port !== '5500') {
    let updating = false;
    const offer = () => { $('update').hidden = !reg.waiting; admin.status(); };
    navigator.serviceWorker.register('sw.js').then(r => {
      reg = r; offer(); navigator.serviceWorker.ready.then(offer);
      r.addEventListener('updatefound', () => r.installing?.addEventListener('statechange', offer));
    }).catch(e => console.warn('service worker', e));
    // อัปเดตเมื่อคนคุมงานกดเท่านั้น จะได้ไม่รีโหลดกลางงาน
    $('update').onclick = () => { updating = true; reg.waiting?.postMessage('update'); };
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (updating) location.reload(); });
  }
  navigator.storage?.persist?.().catch(() => {});

  /* ---------- แตะค้างที่ป้าย 3 วินาที ---------- */
  let hold = 0, at = null; const cancel = () => { clearTimeout(hold); hold = 0; };
  $('top').addEventListener('pointerdown', e => {
    if (!e.isPrimary) return cancel(); cancel(); at = [e.clientX, e.clientY];
    hold = setTimeout(() => { hold = 0; busy ? machine.skip() : admin.open(); }, 3000);
  });
  addEventListener('pointermove', e => { if (hold && Math.hypot(e.clientX - at[0], e.clientY - at[1]) > 40) cancel(); });
  for (const t of ['pointerup', 'pointercancel', 'blur']) addEventListener(t, cancel);
  document.querySelector('main').addEventListener('contextmenu', e => e.preventDefault());

  /* ---------- จอไม่ดับ และเสียง ---------- */
  let lock = null;
  const awake = async () => { if (document.hidden || (lock && !lock.released)) return; try { lock = await navigator.wakeLock?.request('screen'); } catch { /* เครื่องไม่รองรับหรือแบตต่ำ */ } };
  for (const t of ['pointerup', 'click', 'keydown']) addEventListener(t, () => { audio.unlock(); awake(); }, true);
  document.addEventListener('visibilitychange', () => { audio.hidden(document.hidden); awake(); });

  addEventListener('storage', e => { if (e.key === Store.KEY && !busy && store.refresh()) { refresh(); if (admin.isOpen) admin.render(); } });
  let late = 0; const ro = new ResizeObserver(() => { clearTimeout(late); late = setTimeout(function f() { busy ? late = setTimeout(f, 400) : refresh(); }, 120); }); ro.observe($('win'));

  machine.sound = Object.assign(machine.sound, { motor: audio.motor, play: audio.play });
  prefs(); refresh(); awake();
  document.fonts?.load('600 20px Mitr', 'กA').then(refresh).catch(() => {});
  // แอปถูกปิดระหว่างคีบ: ผลถูกบันทึกแล้ว เปิดให้ดูเลย
  const left = store.state.pending !== null && Core.find(store.state, store.state.pending);
  if (left) { store.commit(Core.reveal); show(left); }
})(self.Claw);
