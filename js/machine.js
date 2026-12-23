/* ตู้คีบ: จัดวางตุ๊กตาและเล่นแอนิเมชัน ไม่รู้เรื่องการสุ่ม รับแค่ว่าต้องคีบใคร */
(function (Claw) {
  'use strict';
  const $ = id => document.getElementById(id);

  /* ===== ปรับความเร็วตรงนี้ที่เดียว (มิลลิวินาที, 1000 = 1 วินาที) ===== */
  const PACE = 1; // ตัวคูณรวมทุกจังหวะ: 0.8 = เร็วขึ้น 20%, 1.2 = ช้าลง 20%
  const T = {
    sweep: 450, hop: 350,                                                   // วิ่งไปมาก่อนเลือก
    teaseGo: 300, teaseAim: 100, teaseDown: 320, teaseHold: 250, teaseUp: 220, // หลอก: ไปหา เล็ง หย่อน ค้าง ดึงกลับ
    aim: 450, aimHold: 200, down: 480, grip: 260,                           // ไปหาตัวจริง เล็ง ลง หนีบ
    lift: 500, carry: 550, settle: 60, open: 80, drop: 300, fall: 260       // ยก พาไปช่อง หยุด ปล่อย ร่วง, ตัวข้างบนหล่นแทนที่
  };

  // โอกาสหลอกในแต่ละรอบ: คีบได้เลย 40%, หลอก 1 ครั้ง 40%, หลอก 2 ครั้ง 20% (ไม่มีผลกับว่าใครได้ ผู้โชคดีถูกสุ่มไว้ก่อนแล้ว)
  const TEASE = [.4, .4, .2];
  const teaseTimes = () => { let r = Math.random(), n = 0; while (n < TEASE.length - 1 && r >= TEASE[n]) r -= TEASE[n++]; return n; };

  let dolls = [], G = {}, skipping = false;
  const claw = { x: 0, y: 0 };
  const sound = { motor() {}, play() {} };

  const wait = ms => skipping ? Promise.resolve() : run(ms, () => {});
  const run = (ms, f) => new Promise(done => {
    if (skipping) { f(1); return done(); }
    const t0 = performance.now(), step = now => {
      const t = skipping ? 1 : Math.min(1, Math.max(0, (now - t0) / (ms * PACE)));
      f(t); t < 1 ? requestAnimationFrame(step) : done();
    };
    requestAnimationFrame(step);
  });
  const ease = v => v * v * (3 - 2 * v);

  const put = (d, x, y, a) => { d.x = x; d.y = y; d.a = a; d.el.style.transform = `translate3d(${x}px,${y}px,0) rotate(${a}deg)`; };
  const spot = d => [G.ch + G.pad + d.c * G.cw + (G.cw - G.w) / 2 + d.jx, $('win').clientHeight - G.h - 3 - d.r * G.step];
  const hang = (x, y, a = 0) => {
    claw.x = x; claw.y = y;
    $('claw').style.transform = `translate3d(${x - G.k / 2}px,${y}px,0) rotate(${a}deg)`;
    $('car').style.transform = `translate3d(${x}px,0,0)`;
  };

  const build = people => {
    const W = $('win').clientWidth, H = $('win').clientHeight, n = people.length; if (!W || !H) return;
    G.ch = Math.max(46, Math.min(120, W * .1)); G.top = Math.min(120, H * .2);
    let best = 0, cols = 1; // เลือกจำนวนคอลัมน์ที่ทำให้ป้ายชื่อใหญ่ที่สุดโดยยังเห็นครบทุกคน
    for (let c = 2; c <= 30; c++) {
      const w = Math.min((W - G.ch - 12) / c, (H - G.top - 10) / ((Math.ceil(n / c) - 1) * .62 + .8), 170);
      if (w > best) { best = w; cols = c; }
    }
    G.w = best * .97; G.h = G.w * .7; G.step = best * .62; G.cw = Math.min((W - G.ch - 12) / cols, best * 1.12);
    G.pad = 6 + (W - G.ch - 12 - G.cw * cols) / 2; G.k = Math.max(60, G.w * 1.08); G.home = 22; G.x0 = Math.max(G.ch / 2, G.k / 2 + 2);
    $('chute').style.width = G.ch + 'px'; $('claw').style.width = G.k + 'px'; $('claw').classList.add('open');
    $('dolls').innerHTML = people.map((p, i) => `<div class="d" style="width:${G.w}px;z-index:${10 + Math.floor(i / cols)}">${Claw.plush(p.name)}</div>`).join('');
    dolls = [...$('dolls').children].map((el, i) => ({ el, id: people[i].id, c: i % cols, r: Math.floor(i / cols), jx: (i * 37 % 7 - 3) * (G.cw - G.w) / 7, a0: (i * 53) % 9 - 4 }));
    dolls.forEach(d => put(d, ...spot(d), d.a0)); hang(G.x0, G.home);
  };

  const go = async (x, y, ms, held) => {
    const x0 = claw.x, y0 = claw.y; sound.motor(true);
    await run(ms, t => {
      const q = ease(t), sw = t < 1 ? Math.sin(t * Math.PI * 2) * (x0 - x) / 90 * (1 - t * .5) : 0;
      hang(x0 + (x - x0) * q, y0 + (y - y0) * q, sw);
      if (held) put(held, claw.x - G.w / 2, claw.y + G.k * .4, held.a0 * .9 + sw * .4);
    });
    sound.motor(false);
  };
  const jaws = async (open, ms) => { $('claw').classList.toggle('open', open); sound.play('clank'); await wait(ms); };

  // speed 1 = เต็มจังหวะ อาจมีหลอก, น้อยกว่า 1 = เร็วขึ้นและไม่หลอก
  const grab = async (id, speed) => {
    const i = dolls.findIndex(d => d.id === id); if (i < 0) return;
    skipping = false;
    const d = dolls[i], W = $('win').clientWidth, k = speed, mid = e => e.x + G.w / 2, down = e => e.y - G.k * .4;
    const somewhere = () => G.ch + G.w / 2 + Math.random() * Math.max(0, W - G.ch - G.w);
    try {
      await go(somewhere(), G.home, T.sweep * k);
      if (k >= 1) {
        await go(somewhere(), G.home, T.hop);
        let last = null;
        for (let n = teaseTimes(); n > 0; n--) {
          const others = dolls.filter(e => e !== d && e !== last); if (!others.length) break;
          const e = last = others[Math.floor(Math.random() * others.length)];
          await go(mid(e), G.home, T.teaseGo); await wait(T.teaseAim);
          await go(mid(e), G.home + (down(e) - G.home) * .6, T.teaseDown); sound.play('tease'); await wait(T.teaseHold);
          await go(claw.x, G.home, T.teaseUp);
        }
      }
      await go(mid(d), G.home, T.aim * k); await wait(T.aimHold * k);
      await go(mid(d), down(d), T.down * k); d.el.style.zIndex = 800;
      await jaws(false, T.grip * k); sound.play('grab');
      await go(claw.x, G.home, T.lift * k, d);
      const up = dolls.filter(e => e !== d && e.c === d.c && e.r > d.r), from = up.map(e => e.y);
      up.forEach(e => { e.r--; e.el.style.zIndex = 10 + e.r; });
      const fall = up.length ? run(T.fall * k, t => up.forEach((e, j) => { const [x, y] = spot(e); put(e, x, from[j] + (y - from[j]) * t * t, e.a0); })).then(() => sound.play('thud')) : null;
      await go(G.x0, G.home, T.carry * k, d); await fall; await wait(T.settle * k);
      await jaws(true, T.open * k); sound.play('drop');
      const y0 = d.y, H = $('win').clientHeight;
      await run(T.drop * k, t => put(d, d.x, y0 + (H + 20 - y0) * t * t, d.a0)); sound.play('thud');
    } finally { sound.motor(false); d.el.remove(); dolls = dolls.filter(e => e !== d); skipping = false; }
  };

  Claw.machine = { build, grab, skip: () => { skipping = true; }, sound };
})(self.Claw);