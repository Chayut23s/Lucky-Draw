const { test, expect } = require('@playwright/test');
const { spawn } = require('node:child_process'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
test.use({ serviceWorkers: 'allow' });
test('เวอร์ชันใหม่: ไม่รีโหลดเอง รอคนคุมงานกด และข้อมูลยังอยู่', async ({ page }) => {
  const root = path.join(__dirname, '../..'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'claw-'));
  for (const f of ['index.html', 'sw.js', 'manifest.webmanifest', 'package.json', 'js', 'css', 'fonts', 'icons', 'tools']) fs.cpSync(path.join(root, f), path.join(dir, f), { recursive: true });
  const srv = spawn(process.execPath, ['tools/serve.js'], { cwd: dir, env: { ...process.env, PORT: '4199' } }); await new Promise(r => srv.stdout.once('data', r));
  try {
    const url = 'http://localhost:4199/lucky-claw/'; await page.goto(url);
    await page.evaluate(() => { const { Core, Store } = Claw, s = Store.create(localStorage); s.commit(x => Core.add(x, ['มะลิ'], 1)); s.setPrefs({ pin: Core.makePin('2468', '1', 's') }); });
    await page.evaluate(() => navigator.serviceWorker.ready); await page.waitForTimeout(500);
    await new Promise(r => spawn(process.execPath, ['tools/release.js', '9.9.9'], { cwd: dir }).once('exit', r));
    await page.reload(); await page.waitForTimeout(1500);
    expect(await page.evaluate(() => Claw.VERSION)).not.toBe('9.9.9');
    const b = await page.locator('#top').boundingBox(); await page.mouse.move(b.x + 50, b.y + 30); await page.mouse.down(); await page.waitForTimeout(3200); await page.mouse.up();
    await page.fill('#pin-input', '2468'); await page.click('#pin-form [type=submit]'); await page.click('[data-tab=settings]');
    await page.click('#update'); await expect.poll(() => page.evaluate(() => Claw.VERSION).catch(() => ''), { timeout: 15000 }).toBe('9.9.9');
    await expect(page.locator('.d')).toHaveCount(1);
  } finally { srv.kill(); fs.rmSync(dir, { recursive: true, force: true }); }
});
