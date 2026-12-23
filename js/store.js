/* เก็บสถานะลงเครื่อง: เขียนไฟล์หลักพร้อมสำเนาก่อนหน้า และรวมการแก้จากแท็บอื่นก่อนเขียนทุกครั้ง */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./core.js'));
  else root.Claw.Store = factory(root.Claw.Core);
})(typeof self !== 'undefined' ? self : this, function (Core) {
  'use strict';
  const KEY = 'lucky-claw', BAK = KEY + '-bak', PREFS = KEY + '-prefs';
  const PREFS0 = { music: true, sfx: true, musicVol: 0.5, sfxVol: 0.8, speed: null, muted: false, pin: null };

  const create = disk => {
    let raw = null;
    const st = { state: Core.empty(), prefs: { ...PREFS0 }, saved: true, recovered: false };
    const read = k => { try { return disk.getItem(k); } catch { st.saved = false; return null; } };
    const parse = t => { try { return Core.normalize(JSON.parse(t)); } catch { return null; } };

    st.refresh = () => { // คืน true ถ้ามีของใหม่จากแท็บอื่น
      const t = read(KEY); if (t === null || t === raw) return false;
      const s = parse(t); if (!s) return false;
      raw = t; st.state = s; return true;
    };
    st.commit = fn => {
      st.refresh();
      const next = fn(st.state); if (next === st.state) return next;
      st.state = next;
      try {
        const t = JSON.stringify(next);
        if (raw !== null) disk.setItem(BAK, raw);
        disk.setItem(KEY, t); raw = t; st.saved = true;
      } catch { st.saved = false; }
      return next;
    };
    st.setPrefs = patch => { st.prefs = { ...st.prefs, ...patch }; try { disk.setItem(PREFS, JSON.stringify(st.prefs)); } catch { st.saved = false; } };

    const main = read(KEY);
    if (main !== null && !st.refresh()) {
      const b = read(BAK), s = b === null ? null : parse(b);
      if (s) { st.state = s; st.recovered = true; }
    }
    try { const p = JSON.parse(read(PREFS)); if (p && typeof p === 'object') st.prefs = { ...PREFS0, ...p }; } catch { /* ใช้ค่าเริ่มต้น */ }
    return st;
  };
  return { KEY, PREFS, create };
});
