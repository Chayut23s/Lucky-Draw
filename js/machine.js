/* ตู้คีบ: จัดวางตุ๊กตาและเล่นแอนิเมชัน ไม่รู้เรื่องการสุ่ม รับแค่ว่าต้องคีบใคร */
(function (Claw) {
  'use strict';
  const $ = id => document.getElementById(id);
  let dolls = [], G = {}, skipping = false;
  const claw = { x: 0, y: 0 };
  const sound = { motor() {}, play() {} };

  const wait = ms => skipping ? Promise.resolve() : run(ms, () => {});
  const run = (ms, f) => new Promise(done => {
    if (skipping) { f(1); return done(); }
    const t0 = performance.now(), step = now => {
      const t = skipping ? 1 : Math.min(1, Math.max(0, (now - t0) / ms));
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

  // speed 1 = เต็มจังหวะพร้อมหลอก, น้อยกว่า 1 = เร็วขึ้นและไม่หลอก
  const grab = async (id, speed) => {
    const i = dolls.findIndex(d => d.id === id); if (i < 0) return;
    skipping = false;
    const d = dolls[i], W = $('win').clientWidth, k = speed, mid = e => e.x + G.w / 2, down = e => e.y - G.k * .4;
    const somewhere = () => G.ch + G.w / 2 + Math.random() * Math.max(0, W - G.ch - G.w);
    try {
      await go(somewhere(), G.home, 800 * k);
      if (k >= 1) {
        await go(W - G.w * .7, G.home, 700); await go(somewhere(), G.home, 600);
        const others = dolls.filter(e => e !== d);
        if (others.length) {
          const e = others[Math.floor(Math.random() * others.length)];
          await go(mid(e), G.home, 600); await wait(250);
          await go(mid(e), G.home + (down(e) - G.home) * .6, 700); sound.play('tease'); await wait(450);
          await go(claw.x, G.home, 450);
        }
      }
      await go(mid(d), G.home, 800 * k); await wait(400 * k);
      await go(mid(d), down(d), 950 * k); d.el.style.zIndex = 800;
      await jaws(false, 380 * k); sound.play('grab');
      await go(claw.x, G.home, 1000 * k, d);
      const up = dolls.filter(e => e !== d && e.c === d.c && e.r > d.r), from = up.map(e => e.y);
      up.forEach(e => { e.r--; e.el.style.zIndex = 10 + e.r; });
      const fall = up.length ? run(420 * k, t => up.forEach((e, j) => { const [x, y] = spot(e); put(e, x, from[j] + (y - from[j]) * t * t, e.a0); })).then(() => sound.play('thud')) : null;
      await go(G.x0, G.home, 1100 * k, d); await fall; await wait(150 * k);
      await jaws(true, 120 * k); sound.play('drop');
      const y0 = d.y, H = $('win').clientHeight;
      await run(520 * k, t => put(d, d.x, y0 + (H + 20 - y0) * t * t, d.a0)); sound.play('thud');
    } finally { sound.motor(false); d.el.remove(); dolls = dolls.filter(e => e !== d); skipping = false; }
  };

  Claw.machine = { build, grab, skip: () => { skipping = true; }, sound };
})(self.Claw);
