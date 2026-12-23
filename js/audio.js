/* เพลงและเสียงทั้งหมดสังเคราะห์สดด้วย Web Audio: ไม่มีไฟล์เสียง ไม่ติดลิขสิทธิ์ ใช้ออฟไลน์ได้ */
(function (Claw) {
  'use strict';
  const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const midi = n => 12 * (+n.slice(-1) + 1) + SEMI[n[0]] + (n[1] === '#' ? 1 : 0);
  const hz = m => 440 * 2 ** ((m - 69) / 12);

  // ทำนองแต่งขึ้นใหม่ 16 ห้อง ห้องละ 8 ช่อง (เขบ็ตหนึ่งชั้น)
  const TUNE = `E5 - G5 - C6 - G5 E5|A5 - C6 - A5 - E5 -|F5 - A5 - C6 - A5 F5|G5 - B5 - D6 - - -|E6 - D6 C6 - G5 - E5|A5 - C6 E6 - C6 - -|D6 C6 A5 F5 G5 A5 B5 D6|C6 - - G5 C6 - - -|A5 - F5 A5 C6 - - -|B5 - G5 B5 D6 - - -|G5 - B5 - E6 - D6 B5|C6 - A5 - E5 - - -|F5 - A5 - D6 - C6 A5|B5 - D6 - G6 - F6 D6|E6 - C6 - G5 - E5 -|D5 E5 F5 G5 A5 B5 D6 -`.split('|').map(b => b.split(' '));
  const CHORDS = 'C Am F G C Am F C F G Em Am Dm G C G'.split(' ');
  const TRIAD = { C: ['C3', 'E4', 'G4', 'C5'], Am: ['A2', 'E4', 'A4', 'C5'], F: ['F2', 'F4', 'A4', 'C5'], G: ['G2', 'D4', 'G4', 'B4'], Em: ['E2', 'E4', 'G4', 'B4'], Dm: ['D3', 'F4', 'A4', 'D5'] };
  // เพลงตอนคีบ: มาริมบาย่องเบาๆ 4 ห้อง ห้องสุดท้ายไล่ขึ้นให้ลุ้น
  const SNEAK = `A4 - C5 E5 - C5 A4 -|F4 - A4 C5 - A4 F4 -|G4 - C5 E5 - C5 G4 -|G4 - B4 D5 E5 F5 G5 -`.split('|').map(b => b.split(' '));
  const SNEAK_BASS = ['A2', 'F2', 'C3', 'G2'];
  const BPM = 126, STEP = 60 / BPM / 2;

  // engine แยกจากการเปิดปิด เพื่อให้เทสต์เรนเดอร์ผ่าน OfflineAudioContext ได้
  const engine = ctx => {
    // ทุกเสียงรวมกันแล้วผ่าน soft clip (tanh) จึงไม่มีทางเกิน 0.95 ต่อให้พลุแตกพร้อมเพลง
    const clip = ctx.createWaveShaper(), curve = new Float32Array(2049);
    for (let i = 0; i < curve.length; i++) curve[i] = .95 * Math.tanh(4 * (i / 1024 - 1));
    clip.curve = curve; const mix = ctx.createGain(); mix.gain.value = 1 / 4; mix.connect(clip).connect(ctx.destination);
    const music = ctx.createGain(), sfx = ctx.createGain(), boost = ctx.createGain(); boost.gain.value = 1.7; music.connect(mix); sfx.connect(boost).connect(mix);
    const noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate), data = noiseBuf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    const tone = (bus, t, f, dur, { type = 'sine', gain = .2, attack = .005, to = 0, cut = 0 } = {}) => {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(f, t);
      if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + attack + dur);
      let tail = o; if (cut) { const b = ctx.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = cut; o.connect(b); tail = b; }
      tail.connect(g).connect(bus); o.start(t); o.stop(t + attack + dur + .02);
    };
    const noise = (bus, t, dur, { gain = .2, type = 'highpass', f = 6000, to = 0, q = .7 } = {}) => {
      const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noiseBuf; s.loop = true;
      b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + dur);
      g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(b).connect(g).connect(bus); s.start(t, Math.random() * .5); s.stop(t + dur + .02);
    };
    const bell = (t, m, gain) => { tone(music, t, hz(m), .5, { type: 'triangle', gain }); tone(music, t, hz(m) * 3, .18, { gain: gain * .25 }); };

    // เสียงไม้นุ่มๆ: คลื่นไซน์ล้วน ไม่มีคลื่นเหลี่ยมหรือฟันเลื่อยที่บาดหู
    const wood = (bus, t, m, gain, dur = .4) => { tone(bus, t, hz(m), dur, { gain, attack: .008 }); tone(bus, t, hz(m + 24), .07, { gain: gain * .1, attack: .004 }); };

    const step = (i, t, mode) => {
      if (mode === 'tense') {
        const bar = Math.floor(i / 8) % SNEAK.length, k = i % 8, n = SNEAK[bar][k];
        if (n !== '-') wood(music, t, midi(n), .24);
        if (k === 0 || k === 4) tone(music, t, hz(midi(SNEAK_BASS[bar]) + (k ? 7 : 0)), .32, { type: 'triangle', gain: .2, attack: .015, cut: 500 });
        return;
      }
      const bar = Math.floor(i / 8) % TUNE.length, k = i % 8, n = TUNE[bar][k], tri = TRIAD[CHORDS[bar]];
      if (n !== '-') bell(t, midi(n), .17);
      if (k === 0 || k === 4) tone(music, t, hz(midi(tri[0]) + (k ? 7 : 0)), .34, { type: 'triangle', gain: .3 });
      if (k % 4 === 2) for (const c of tri.slice(1)) tone(music, t, hz(midi(c)), .16, { type: 'triangle', gain: .055 });
      noise(music, t, .05, { gain: k % 2 ? .05 : .025, f: 8000 });
    };

    const FX = {
      press: t => { wood(sfx, t, 72, .22, .2); wood(sfx, t + .09, 79, .22, .3); },
      clank: t => { tone(sfx, t, 440, .1, { gain: .3, attack: .006, to: 330 }); tone(sfx, t, 880, .05, { gain: .05, attack: .006 }); },
      tease: t => { tone(sfx, t, 392, .22, { gain: .22, attack: .03, to: 349 }); tone(sfx, t + .2, 330, .32, { gain: .22, attack: .03, to: 262 }); },
      grab: t => { wood(sfx, t, 76, .24, .22); wood(sfx, t + .08, 84, .22, .35); },
      drop: t => [84, 79, 76, 72].forEach((m, i) => wood(sfx, t + i * .07, m, .2, .25)),
      thud: t => tone(sfx, t, 130, .2, { gain: .4, attack: .01, to: 65 }),
      fanfare: t => {
        [['G4', 0], ['C5', .12], ['E5', .24], ['G5', .36], ['E5', .54], ['G5', .66]].forEach(([n, d]) => tone(sfx, t + d, hz(midi(n)), .2, { type: 'sawtooth', gain: .16, cut: 2600, attack: .01 }));
        for (const n of ['C4', 'C5', 'E5', 'G5', 'C6']) tone(sfx, t + .84, hz(midi(n)), 1.3, { type: 'sawtooth', gain: .1, cut: 3000, attack: .02 });
        noise(sfx, t + .84, .9, { gain: .14, f: 5000 });
      },
      boom: t => { tone(sfx, t, 130, .32, { gain: .35, to: 40 }); noise(sfx, t, .38, { gain: .2, type: 'lowpass', f: 2600, to: 300 }); noise(sfx, t + .16, .5, { gain: .05, f: 7000 }); }
    };
    return { ctx, music, sfx, step, FX };
  };

  let E = null, prefs = { music: true, sfx: true, musicVol: .5, sfxVol: .8, muted: false }, mode = 'idle', i = 0, next = 0, timer = 0, duck = 0, hum = null;
  const level = () => {
    if (!E) return; const t = E.ctx.currentTime, on = !prefs.muted;
    E.music.gain.setTargetAtTime(on && prefs.music ? prefs.musicVol * (performance.now() < duck ? .15 : 1) : 0, t, .08);
    E.sfx.gain.setTargetAtTime(on && prefs.sfx ? prefs.sfxVol : 0, t, .02);
  };
  const tick = () => {
    if (!E || E.ctx.state !== 'running') return;
    const now = E.ctx.currentTime; if (next < now) next = now + .05; // กลับมาหลังพักหน้าจอ ไม่ไล่เล่นโน้ตที่ค้าง
    while (next < now + .3) { if (prefs.music && !prefs.muted) E.step(i, next, mode); i++; next += mode === 'tense' ? STEP * .85 : STEP; }
  };
  const unlock = () => { // เบราว์เซอร์ให้เริ่มเสียงได้หลังผู้ใช้แตะจอเท่านั้น
    const AC = self.AudioContext || self.webkitAudioContext; if (!AC || document.hidden) return;
    try {
      if (!E) {
        if (navigator.audioSession) navigator.audioSession.type = 'playback';
        E = engine(new AC()); E.music.gain.value = E.sfx.gain.value = 0; level(); timer = setInterval(tick, 90);
      }
      if (E.ctx.state !== 'running') E.ctx.resume().catch(() => {});
    } catch { E = null; clearInterval(timer); }
  };
  Claw.audio = {
    engine, FX_NAMES: ['press', 'clank', 'tease', 'grab', 'drop', 'thud', 'fanfare', 'boom'], unlock,
    apply(p) { prefs = { ...prefs, ...p }; level(); },
    mode(m) { if (m !== mode) { mode = m; i = 0; } },
    duck(ms) { duck = performance.now() + ms; level(); setTimeout(level, ms + 30); },
    play(n) { if (E && E.ctx.state === 'running' && prefs.sfx && !prefs.muted) E.FX[n](E.ctx.currentTime + .005); },
    motor(on) {
      if (!E || E.ctx.state !== 'running') { hum = null; return; }
      const t = E.ctx.currentTime;
      if (hum) { hum.g.gain.setTargetAtTime(0, t, .08); hum.o.stop(t + .6); hum.p.stop(t + .6); hum = null; }
      if (!on || !prefs.sfx || prefs.muted) return;
      const o = E.ctx.createOscillator(), p = E.ctx.createOscillator(), f = E.ctx.createBiquadFilter(), g = E.ctx.createGain();
      // เสียงเลื่อนเบาๆ แทนเสียงมอเตอร์ ปรับความดังที่ .012 ใส่ 0 = เงียบ
      o.type = p.type = 'sine'; o.frequency.setValueAtTime(196, t); o.frequency.linearRampToValueAtTime(220, t + .5); p.frequency.value = 294; f.type = 'lowpass'; f.frequency.value = 400;
      g.gain.setValueAtTime(0, t); g.gain.setTargetAtTime(.012, t, .1); o.connect(f); p.connect(f); f.connect(g).connect(E.sfx); o.start(t); p.start(t); hum = { o, p, g };
    },
    hidden(h) { if (E) (h ? E.ctx.suspend() : E.ctx.resume()).catch(() => {}); },
    get running() { return !!E && E.ctx.state === 'running'; }
  };
})(self.Claw);