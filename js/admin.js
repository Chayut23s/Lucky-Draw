/* หน้าคนคุมงาน: PIN, manual fix, สำรองข้อมูล และตั้งค่า */
(function (Claw) {
  'use strict';
  const { Core, esc } = Claw, $ = id => document.getElementById(id);

  Claw.createAdmin = ({ store, act, onPrefs, offlineStatus }) => {
    let editing = null, waiting = [], typed = false, toastTimer = 0, wrong = 0, lockedUntil = 0, first = null, afterPin = null;

    const toast = t => { $('toast').textContent = t; $('toast').hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { $('toast').hidden = true; }, 3200); };
    const now = () => Date.now();

    /* ---------- PIN ---------- */
    const ask = (title, note) => {
      $('pin-title').textContent = title; $('pin-note').textContent = note; $('pin-error').textContent = ''; $('pin-input').value = '';
      $('pin-form').hidden = false; $('pin-code').hidden = true; if (!$('pin').open) $('pin').showModal(); $('pin-input').focus();
    };
    const setup = () => { first = null; ask('ตั้ง PIN คนคุมงาน', 'ตัวเลข 4 ถึง 6 หลัก'); };
    const open = () => {
      if ($('admin').open || $('pin').open) return;
      afterPin = enter; store.prefs.pin ? (first = undefined, ask('ใส่ PIN', 'ถ้าลืม ใส่รหัสกู้คืน 8 หลัก')) : setup();
    };
    const enter = () => { $('pin').close(); $('names').value ||= ''; render(); if (!$('admin').open) $('admin').showModal(); };
    $('pin-form').onsubmit = e => {
      e.preventDefault(); const v = $('pin-input').value.trim(), fail = t => { $('pin-error').textContent = t; $('pin-input').value = ''; $('pin-input').focus(); };
      if (first === undefined) {
        if (now() < lockedUntil) return fail(`ใส่ผิดหลายครั้ง รออีก ${Math.ceil((lockedUntil - now()) / 1000)} วินาที`);
        if (Core.checkPin(store.prefs.pin, v)) { wrong = 0; return enter(); }
        if (++wrong >= 5) { wrong = 0; lockedUntil = now() + 30000; return fail('ใส่ผิดครบ 5 ครั้ง รอ 30 วินาที'); }
        return fail('PIN ไม่ถูกต้อง');
      }
      if (!/^\d{4,6}$/.test(v)) return fail('ใช้ตัวเลข 4 ถึง 6 หลัก');
      if (first === null) { ask('ใส่ PIN อีกครั้ง', 'เพื่อยืนยัน'); first = v; return; }
      if (v !== first) { setup(); $('pin-error').textContent = 'สองครั้งไม่ตรงกัน ตั้งใหม่อีกครั้ง'; return; }
      const digits = n => Array.from({ length: n }, () => Core.randomInt(10)).join(''), code = digits(8);
      store.setPrefs({ pin: Core.makePin(v, code, digits(12)) });
      $('code').textContent = code.slice(0, 4) + ' ' + code.slice(4); $('pin-form').hidden = true; $('pin-code').hidden = false;
    };
    $('pin-input').oninput = e => { e.target.value = e.target.value.replace(/\D/g, ''); };
    $('pin-saved').onclick = () => afterPin();
    $('pin-cancel').onclick = () => $('pin').close();
    $('pin').addEventListener('cancel', e => { if (!$('pin-code').hidden) e.preventDefault(); });
    $('pin').addEventListener('close', () => { $('code').textContent = ''; });
    $('pin-change').onclick = () => { afterPin = () => { $('pin').close(); toast('เปลี่ยน PIN แล้ว'); }; setup(); };

    /* ---------- แสดงผล ---------- */
    const btn = (op, id, label, name) => `<button data-op="${op}" data-id="${id}" aria-label="${label} ${esc(name)}">${label}</button>`;
    const row = (p, lead, ops) => editing === p.id
      ? `<li><input type="text" id="edit-name" maxlength="${Core.MAX_NAME}" value="${esc(p.name)}" aria-label="แก้ชื่อ">${btn('save', p.id, 'บันทึก', p.name)}${btn('cancel', p.id, 'ยกเลิก', p.name)}</li>`
      : `<li>${lead}<span class="n">${esc(p.name)}</span>${p.manual ? '<span class="tag">บันทึกเอง</span>' : ''}${ops}${btn('edit', p.id, 'แก้ชื่อ', p.name)}</li>`;
    const none = t => `<li class="note">${t}</li>`;
    const time = at => new Date(at).toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

    const render = () => {
      const s = store.state, won = Core.winners(s), box = Core.inBox(s), out = s.people.filter(p => p.status === 'waived'), last = s.undo.at(-1);
      $('undo').disabled = !last; $('undo-text').textContent = last ? last.text : 'ไม่มีอะไรให้ย้อน';
      $('won-count').textContent = won.length ? `${won.length} คน` : ''; $('pool-count').textContent = `${box.length} คน`;
      $('won').innerHTML = won.map((p, i) => row(p, `<b>${i + 1}</b>`, btn('waive', p.id, 'ไม่อยู่ / สละสิทธิ์', p.name) + btn('back', p.id, 'ใส่กลับตู้', p.name))).reverse().join('') || none('ยังไม่มีผู้โชคดี');
      $('waived').innerHTML = out.map(p => row(p, '', btn('back', p.id, 'ใส่กลับตู้', p.name))).join('') || none('ไม่มี');
      $('pool').innerHTML = box.map(p => row(p, '', btn('remove', p.id, 'ลบ', p.name))).join('') || none('ยังไม่มีชื่อในตู้');
      $('manual-pick').innerHTML = '<option value="">เลือกชื่อ</option>' + box.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join('');
      $('copy-won').disabled = !won.length; $('reset').disabled = box.length === s.people.length; $('clear').disabled = !s.people.length;
      $('backup').value = s.people.length ? Core.exportText(s) : ''; $('copy-backup').disabled = !s.people.length;
      $('log').innerHTML = s.log.map(l => `<li><time>${time(l.at)}</time><span class="n">${esc(l.text)}</span></li>`).reverse().join('') || none('ยังไม่มีประวัติ');
      const p = store.prefs; $('music').checked = p.music; $('sfx').checked = p.sfx; $('music-vol').value = p.musicVol; $('sfx-vol').value = p.sfxVol; $('speed').value = Claw.speed(p);
      status();
    };
    const status = async () => {
      const text = await offlineStatus();
      $('sys').textContent = `เวอร์ชัน ${Claw.VERSION} · ${text}` + (store.saved ? '' : ' · เครื่องนี้บันทึกข้อมูลไม่ได้ ให้คัดลอกข้อมูลสำรองไว้') + (store.recovered ? ' · ข้อมูลล่าสุดเสีย จึงใช้สำเนาก่อนหน้า ตรวจผลอีกครั้ง' : '');
    };
    const run = (fn, msg) => { const before = store.state; act(fn); if (store.state !== before && msg) toast(msg); render(); return store.state !== before; };

    /* ---------- รายการ ---------- */
    const OPS = {
      waive: id => run(s => Core.waive(s, id, now()), 'เอาออกจากผู้โชคดีแล้ว ปิดหน้านี้แล้วคีบใหม่ได้'),
      back: id => run(s => Core.putBack(s, id, now()), 'กลับเข้าตู้แล้ว'),
      remove: id => run(s => Core.remove(s, id, now()), 'ลบแล้ว กดย้อนได้ที่ผลการจับ'),
      edit: id => { editing = id; render(); $('edit-name').focus(); $('edit-name').select(); },
      cancel: () => { editing = null; render(); },
      save: id => { const v = $('edit-name').value; if (!v.trim()) return toast('ชื่อว่างไม่ได้'); editing = null; run(s => Core.rename(s, id, v, now()), 'แก้ชื่อแล้ว'); }
    };
    $('admin').addEventListener('click', e => { const b = e.target.closest('[data-op]'); if (b) OPS[b.dataset.op](+b.dataset.id); });
    $('admin').addEventListener('keydown', e => {
      if (e.target.id !== 'edit-name' || e.isComposing) return;
      if (e.key === 'Enter') OPS.save(editing); else if (e.key === 'Escape') { e.preventDefault(); OPS.cancel(); }
    });

    $('undo').onclick = () => run(s => Core.undo(s, now()), 'ย้อนแล้ว');
    $('manual-add').onclick = () => { const id = +$('manual-pick').value; id ? run(s => Core.manualWin(s, id, now()), 'บันทึกผลแล้ว') : toast('เลือกชื่อก่อน'); };

    const addAll = list => {
      const room = Core.MAX_PEOPLE - store.state.people.length, n = Math.min(room, list.length);
      $('dup').hidden = true; waiting = [];
      if (n <= 0) return toast(list.length ? `ใส่ได้ไม่เกิน ${Core.MAX_PEOPLE} ชื่อ` : 'ไม่มีชื่อใหม่ให้เพิ่ม');
      if (typed) $('names').value = ''; run(s => Core.add(s, list, now()), n < list.length ? `เพิ่มได้ ${n} ชื่อ เต็ม ${Core.MAX_PEOPLE} แล้ว` : `เพิ่ม ${n} ชื่อแล้ว`);
    };
    const submit = (list, fromBox) => {
      typed = fromBox; $('dup').hidden = true;
      const dup = Core.duplicates(store.state, list); if (!dup.length) return addAll(list);
      waiting = list; $('dup-text').textContent = `มีชื่อซ้ำ ${dup.length} ชื่อ: ${dup.slice(0, 5).join(', ')}${dup.length > 5 ? ' …' : ''}`; $('dup').hidden = false;
    };
    $('add').onclick = () => { const list = Core.parseNames($('names').value); if (!list.length) { toast('ยังไม่มีชื่อ'); return $('names').focus(); } submit(list, true); };
    $('pick').onclick = () => $('file').click();
    $('file').onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      try {
        if (f.size > 200000) throw new Error('ไฟล์ใหญ่เกินไป ใช้ไฟล์ .txt ที่มีแค่รายชื่อ');
        const bytes = await f.arrayBuffer(); e.target.value = ''; // ให้เลือกไฟล์เดิมซ้ำได้
        const list = Core.parseNames(Core.decodeText(bytes)); if (!list.length) throw new Error('ในไฟล์ไม่มีชื่อ');
        submit(list, false);
      } catch (err) { e.target.value = ''; toast(/[ก-๙]/.test(err.message) ? err.message : 'อ่านไฟล์ไม่ได้ ลองวางชื่อแทน'); }
    };
    $('dup-skip').onclick = () => { const seen = new Set(store.state.people.map(p => p.name)); addAll(waiting.filter(n => !seen.has(n) && seen.add(n))); };
    $('dup-all').onclick = () => addAll(waiting);
    $('names').oninput = () => { $('dup').hidden = true; };

    const twice = (id, fn) => { let t = 0; const label = $(id).textContent, off = () => { t = 0; $(id).textContent = label; }; $(id).onclick = () => { if (t) { clearTimeout(t); off(); fn(); } else { $(id).textContent = 'แตะอีกครั้งเพื่อยืนยัน'; t = setTimeout(off, 3000); } }; };
    twice('reset', () => run(s => Core.reset(s, now()), 'ทุกคนกลับเข้าตู้แล้ว'));
    twice('clear', () => run(s => Core.clear(s, now()), 'ลบทั้งหมดแล้ว กดย้อนได้ที่ผลการจับ'));
    twice('restore', () => {
      let incoming; try { incoming = Core.importText($('restore-text').value); } catch (e) { return toast(e.message); }
      $('restore-text').value = ''; run(s => Core.restore(s, incoming, now()), `กู้คืน ${incoming.people.length} คนแล้ว`);
    });

    const copy = async (text, field) => {
      try { await navigator.clipboard.writeText(text); toast('คัดลอกแล้ว'); }
      catch { if (field) { field.focus(); field.select(); } toast(field ? 'คัดลอกเองไม่ได้ เลือกข้อความให้แล้ว กดคัดลอกได้เลย' : 'เบราว์เซอร์ไม่ให้คัดลอก'); }
    };
    $('copy-backup').onclick = () => copy($('backup').value, $('backup'));
    $('copy-won').onclick = () => copy(Core.winners(store.state).map((p, i) => `${i + 1}. ${p.name}`).join('\n'));

    /* ---------- ตั้งค่า ---------- */
    const pref = p => { store.setPrefs(p); onPrefs(); };
    $('music').onchange = e => pref({ music: e.target.checked, muted: false }); $('sfx').onchange = e => pref({ sfx: e.target.checked, muted: false });
    $('music-vol').oninput = e => pref({ musicVol: +e.target.value }); $('sfx-vol').oninput = e => pref({ sfxVol: +e.target.value });
    $('speed').onchange = e => pref({ speed: e.target.value });
    $('sound-test').onclick = () => { Claw.audio.play('fanfare'); if (store.prefs.muted) toast('ปิดเสียงอยู่ที่ปุ่มลำโพงหน้าตู้'); };

    const tabs = [...document.querySelectorAll('[data-tab]')];
    tabs.forEach(t => { t.onclick = () => { tabs.forEach(o => { const on = o === t; o.setAttribute('aria-selected', on); $('tab-' + o.dataset.tab).hidden = !on; }); }; });
    $('admin-close').onclick = () => $('admin').close();
    $('admin').addEventListener('close', () => { editing = null; $('dup').hidden = true; tabs[0].click(); });

    return { open, render, status, get isOpen() { return $('admin').open; } };
  };
})(self.Claw);
