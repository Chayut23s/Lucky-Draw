const { defineConfig, devices } = require('@playwright/test');
const exe = process.env.CHROME_PATH; // ใช้ Chrome ที่มีในเครื่องแทนตัวที่ Playwright โหลดมา
module.exports = defineConfig({
  testDir: 'tests/e2e', timeout: 60_000, fullyParallel: true, workers: 2,
  use: { baseURL: 'http://localhost:4173/lucky-claw/', viewport: { width: 1180, height: 740 }, serviceWorkers: 'block' },
  webServer: { command: 'node tools/serve.js', url: 'http://localhost:4173/lucky-claw/', reuseExistingServer: true },
  projects: [
    { name: 'chromium', use: { launchOptions: exe ? { executablePath: exe } : {} } },
    { name: 'ipad', use: { ...devices['iPad Pro 11 landscape'] } } // WebKit ใกล้เคียง Safari บน iPad ที่สุด
  ]
});
