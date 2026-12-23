const { test, expect } = require('@playwright/test');
const PIN = '2468', CODE = '13572468';
const NAMES = Array.from({ length: 43 }, (_, i) => 'คนที่ ' + (i + 1));

test.beforeEach(async ({ page }) => { page.errors = []; page.on('pageerror', e => page.errors.push(String(e))); page.on('console', m => { if (m.type() === 'error') page.errors.push(m.text()); }); });
test.afterEach(async ({ page }) => { expect(page.errors).toEqual([]); });

// เตรียมข้อมูลด้วยโค้ดจริงของแอป แล้วโหลดหน้าใหม่
const seed = async (page, names, prefs = {}) => {
  await page.goto('./');
  await page.evaluate(([names, prefs, PIN, CODE]) => {
    const { Core, Store } = Claw, s = Store.create(localStorage);
    s.commit(x => Core.add(x, names, 1)); s.setPrefs({ pin: Core.makePin(PIN, CODE, 's'), ...prefs });
  }, [names, prefs, PIN, CODE]);
  await page.reload();
};
const hold = async (page, ms = 3200) => { const b = await page.locator('#top').boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.waitForTimeout(ms); await page.mouse.up(); };
const admin = async (page, pin = PIN) => { await hold(page); await page.fill('#pin-input', pin); await page.click('#pin-form [type=submit]'); await expect(page.locator('#admin')).toBeVisible(); };
const tab = (page, t) => page.click(`[data-tab=${t}]`);
const state = page => page.evaluate(() => JSON.parse(localStorage.getItem('lucky-claw')));
const by = async (page, status) => (await state(page)).people.filter(p => p.status === status).map(p => p.name);

test('เปิดครั้งแรก: ตู้ว่าง และไม่มีอะไรบอกว่ามีเมนูซ่อน', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('#empty')).toHaveText('ยังไม่มีชื่อในตู้');
  await expect(page.locator('#go')).toBeDisabled();
  await expect(page.locator('main button:visible')).toHaveCount(2);
  await hold(page, 1200); await expect(page.locator('#pin')).toBeHidden();
});
test('ตั้ง PIN ครั้งแรก ได้รหัสกู้คืน แล้ววางรายชื่อ', async ({ page }) => {
  await page.goto('./'); await hold(page);
  const send = async v => { await page.fill('#pin-input', v); await page.click('#pin-form [type=submit]'); };
  await send('12'); await expect(page.locator('#pin-error')).toContainText('4 ถึง 6');
  await send('1234'); await send('9999'); await expect(page.locator('#pin-error')).toContainText('ไม่ตรงกัน');
  await send('1234'); await send('1234'); await expect(page.locator('#code')).toHaveText(/^\d{4} \d{4}$/);
  const code = (await page.locator('#code').textContent()).replace(' ', ''); await page.click('#pin-saved');
  await tab(page, 'names'); await page.fill('#names', '1. มะลิ\n2. ต้น\n3. ฝน'); await page.click('#add');
  await page.click('#admin-close'); await expect(page.locator('.d')).toHaveCount(3);
  await admin(page, code);
});
test('PIN ผิดเข้าไม่ได้ และผิดครบ 5 ครั้งต้องรอ', async ({ page }) => {
  await seed(page, ['ก']); await hold(page);
  for (let i = 0; i < 5; i++) { await page.fill('#pin-input', '0000'); await page.click('#pin-form [type=submit]'); }
  await expect(page.locator('#pin-error')).toContainText('30');
  await page.fill('#pin-input', PIN); await page.click('#pin-form [type=submit]');
  await expect(page.locator('#admin')).toBeHidden();
});
test('คีบเต็มจังหวะ: ผลที่โชว์ตรงกับที่บันทึก', async ({ page }) => {
  await seed(page, NAMES); await page.click('#go');
  await expect(page.locator('#show')).toBeVisible({ timeout: 30_000 });
  expect(await by(page, 'won')).toEqual([await page.locator('#big').getAttribute('aria-label')]);
  await page.click('#close'); await expect(page.locator('.d')).toHaveCount(42); await expect(page.locator('#left')).toContainText('42');
});
test('กดรัวๆ ได้ผลแค่คนเดียว', async ({ page }) => {
  await seed(page, NAMES, { speed: 'fast' });
  await page.evaluate(() => { for (let i = 0; i < 6; i++) document.getElementById('go').click(); });
  await expect(page.locator('#show')).toBeVisible({ timeout: 30_000 });
  expect(await by(page, 'won')).toHaveLength(1);
});
test('ปิดแอประหว่างคีบ: เปิดใหม่แล้วเห็นผลเดิม ไม่จับซ้ำ', async ({ page }) => {
  await seed(page, NAMES); await page.click('#go'); await page.waitForTimeout(1500);
  const won = await by(page, 'won'); expect(won).toHaveLength(1); await page.reload();
  await expect(page.locator('#big')).toHaveAttribute('aria-label', won[0]); await expect(page.locator('#show')).toBeVisible();
  await page.reload(); await expect(page.locator('#show')).toBeHidden(); expect(await by(page, 'won')).toEqual(won);
});
test('แตะค้างที่ป้ายระหว่างคีบ: ข้ามไปที่ผล', async ({ page }) => {
  await seed(page, NAMES); await page.click('#go'); const t = Date.now(); await hold(page);
  await expect(page.locator('#show')).toBeVisible({ timeout: 2500 }); expect(Date.now() - t).toBeLessThan(6500);
  await expect(page.locator('#pin')).toBeHidden();
});
test('จับครบ 43 คน ไม่ซ้ำ แล้วเริ่มใหม่ได้', async ({ page }) => {
  await seed(page, NAMES, { speed: 'skip' }); await page.click('#go');
  for (let i = 1; i < 43; i++) await page.click('#next');
  await expect(page.locator('#next')).toBeHidden(); expect((await by(page, 'won')).sort()).toEqual([...NAMES].sort());
  await page.click('#close'); await expect(page.locator('#go')).toBeDisabled();
  await admin(page); await tab(page, 'names'); await page.click('#reset'); expect(await by(page, 'in')).toHaveLength(0);
  await page.click('#reset'); expect(await by(page, 'in')).toHaveLength(43);
});
test('manual fix: สละสิทธิ์ ใส่กลับ บันทึกเอง แก้ชื่อ ลบ ย้อน', async ({ page }) => {
  await seed(page, ['มะลิ', 'ต้น', 'ฝน'], { speed: 'skip' }); await page.click('#go'); await page.click('#close');
  const [w] = await by(page, 'won'); await admin(page);
  await page.click(`#won [data-op=waive]`); expect(await by(page, 'waived')).toEqual([w]); expect(await by(page, 'won')).toEqual([]);
  await page.click(`#waived [data-op=back]`); expect(await by(page, 'in')).toHaveLength(3);
  await page.selectOption('#manual-pick', { label: 'ฝน' }); await page.click('#manual-add'); await expect(page.locator('#won .tag')).toHaveText('บันทึกเอง');
  await page.click('#won [data-op=edit]'); await page.fill('#edit-name', 'ฝนทิพย์'); await page.press('#edit-name', 'Enter'); expect(await by(page, 'won')).toEqual(['ฝนทิพย์']);
  await page.click('#undo'); expect(await by(page, 'won')).toEqual(['ฝน']);
  await page.click('#undo'); expect(await by(page, 'in')).toHaveLength(3);
  await tab(page, 'names'); await page.click('#pool [data-op=remove] >> nth=0'); expect((await state(page)).people).toHaveLength(2);
  await page.click('#clear'); await page.click('#clear'); expect((await state(page)).people).toHaveLength(0);
  await tab(page, 'result'); await page.click('#undo'); expect((await state(page)).people).toHaveLength(2);
  await tab(page, 'history'); expect(await page.locator('#log li').count()).toBeGreaterThan(8);
  await page.click('#admin-close'); await expect(page.locator('.d')).toHaveCount(2);
});
test('ชื่อซ้ำ: ให้เลือกข้ามหรือเพิ่ม', async ({ page }) => {
  await seed(page, ['มะลิ']); await admin(page); await tab(page, 'names');
  await page.fill('#names', 'มะลิ\nต้น\nต้น'); await page.click('#add'); await expect(page.locator('#dup-text')).toContainText('2 ชื่อ');
  await page.click('#dup-skip'); expect(await by(page, 'in')).toEqual(['มะลิ', 'ต้น']);
});
test('อัปโหลด .txt: ชื่อเข้าตู้เลย เลือกไฟล์เดิมซ้ำแล้วถามเรื่องชื่อซ้ำ ไฟล์ผิดชนิดไม่รับ', async ({ page }) => {
  await seed(page, []); await admin(page); await tab(page, 'names'); await page.fill('#names', 'พิมพ์ค้างไว้');
  const up = (name, buffer) => page.setInputFiles('#file', { name, mimeType: 'text/plain', buffer }), list = Buffer.from('\uFEFF1. มะลิ\r\n2. ต้น\r\n\r\n');
  await up('รายชื่อ.txt', list); await expect.poll(() => by(page, 'in')).toEqual(['มะลิ', 'ต้น']);
  await expect(page.locator('#names')).toHaveValue('พิมพ์ค้างไว้');
  await up('รายชื่อ.txt', list); await expect(page.locator('#dup-text')).toContainText('2 ชื่อ'); await page.click('#dup-skip');
  expect(await by(page, 'in')).toEqual(['มะลิ', 'ต้น']);
  await up('x.txt', Buffer.from([0x50, 0x4b, 3, 4, 0, 0, 255])); await expect(page.locator('#toast')).toContainText('ไม่ใช่ไฟล์ข้อความ');
  await up('ว่าง.txt', Buffer.from('\n\n')); await expect(page.locator('#toast')).toContainText('ไม่มีชื่อ');
  expect(await by(page, 'in')).toHaveLength(2);
  const chooser = page.waitForEvent('filechooser'); await page.click('#pick'); await chooser;
  await page.click('#admin-close'); await expect(page.locator('.d')).toHaveCount(2);
});
test('สำรองจากเครื่องหนึ่ง กู้คืนอีกเครื่อง แล้วจับต่อได้', async ({ page, browser }) => {
  await seed(page, NAMES, { speed: 'skip' }); await page.click('#go'); await page.click('#close'); await admin(page); await tab(page, 'backup');
  const code = await page.locator('#backup').inputValue(), won = await by(page, 'won');
  const other = await (await browser.newContext()).newPage(); await seed(other, ['เดิม'], { speed: 'skip' }); await admin(other); await tab(other, 'backup');
  await other.fill('#restore-text', code.slice(0, -9)); await other.click('#restore'); await other.click('#restore'); await expect(other.locator('#toast')).toContainText('ไม่ครบ');
  await other.fill('#restore-text', code); await other.click('#restore'); await other.click('#restore');
  expect(await by(other, 'won')).toEqual(won); expect(await by(other, 'in')).toHaveLength(42);
  await other.click('#admin-close'); await other.click('#go'); expect(await by(other, 'won')).toHaveLength(2);
});
test('เปิดสองแท็บ: จับสลับกันไม่ได้คนซ้ำ', async ({ page, context }) => {
  await seed(page, NAMES, { speed: 'skip' }); const two = await context.newPage(); await two.goto('./');
  for (let i = 0; i < 5; i++) for (const p of [page, two]) { await p.evaluate(() => document.getElementById('go').click()); await p.waitForTimeout(40); }
  const won = (await state(page)).people.filter(p => p.status === 'won'); expect(won).toHaveLength(10); expect(new Set(won.map(p => p.turn)).size).toBe(10);
});
test('ชื่อที่มีโค้ด HTML แสดงเป็นตัวอักษร ไม่ถูกรัน', async ({ page }) => {
  await seed(page, ['<img src=x onerror="window.bad=1">'], { speed: 'skip' }); await admin(page); await tab(page, 'names'); await page.click('#pool [data-op=edit]'); await page.click('[data-op=cancel]'); await page.click('#admin-close'); await page.click('#go');
  expect(await page.evaluate(() => window.bad)).toBeUndefined(); await expect(page.locator('img')).toHaveCount(0);
});
for (const [w, h] of [[1180, 740], [820, 1080], [1024, 690], [744, 1050], [390, 800]])
  test(`จอ ${w}x${h}: เห็นตุ๊กตาครบทุกตัว ไม่ล้นจอ`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h }); await seed(page, NAMES); await page.waitForTimeout(400);
    const r = await page.evaluate(() => { const b = document.getElementById('win').getBoundingClientRect(); return { wide: document.documentElement.scrollWidth, tall: document.documentElement.scrollHeight, out: [...document.querySelectorAll('.d')].filter(d => { const r = d.getBoundingClientRect(); return r.left < b.left - 2 || r.right > b.right + 2 || r.top < b.top || r.bottom > b.bottom + 6; }).length }; });
    expect(r).toEqual({ wide: w, tall: h, out: 0 });
  });
test('เสียง: เริ่มหลังแตะจอ ปิดได้ และทุกเสียงดังพอดีไม่แตก', async ({ page }) => {
  await seed(page, NAMES, { speed: 'skip' }); expect(await page.evaluate(() => Claw.audio.running)).toBe(false);
  await page.click('#go'); await expect.poll(() => page.evaluate(() => Claw.audio.running)).toBe(true);
  await page.click('#close'); await page.click('#mute'); await expect(page.locator('#mute')).toHaveAttribute('aria-pressed', 'true');
  const peaks = await page.evaluate(async () => {
    const render = async (sec, f) => { const c = new OfflineAudioContext(1, 44100 * sec, 44100), e = Claw.audio.engine(c); f(e); const d = (await c.startRendering()).getChannelData(0); let m = 0; for (const v of d) m = Math.max(m, Math.abs(v)); return m; };
    const o = {}; for (const n of Claw.audio.FX_NAMES) o[n] = await render(3, e => e.FX[n](0));
    for (const m of ['idle', 'tense']) o[m] = await render(32, e => { for (let i = 0; i < 128; i++) e.step(i, i * .238, m); }); return o;
  });
  console.log(JSON.stringify(peaks, (k, v) => typeof v === 'number' ? +v.toFixed(2) : v));
  for (const [k, v] of Object.entries(peaks)) { expect(v, k).toBeGreaterThan(.12); expect(v, k).toBeLessThan(1); }
});
test.describe('ออฟไลน์', () => {
  test.use({ serviceWorkers: 'allow' });
  test('ปิดเน็ตแล้วรีเฟรช ยังเปิดและจับต่อได้', async ({ page, context }) => {
    await seed(page, NAMES, { speed: 'skip' }); await page.evaluate(() => navigator.serviceWorker.ready); await page.waitForTimeout(500);
    await context.setOffline(true); await page.reload(); await expect(page.locator('.d')).toHaveCount(43);
    expect(await page.evaluate(() => document.fonts.check('600 20px Mitr', 'กA'))).toBe(true);
    await page.click('#go'); await expect(page.locator('#show')).toBeVisible(); await page.click('#close');
    await admin(page); await tab(page, 'settings'); await expect(page.locator('#sys')).toContainText('พร้อมใช้ออฟไลน์');
  });
});
