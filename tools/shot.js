/**
 * 页面截图与错误自查工具（团队共用）
 * 用法：node tools/shot.js <路由> <输出文件> [宽度] [高度]
 * 例：node tools/shot.js /portal/sales /tmp/sales.png
 * 说明：自动完成本地登录（admin/123456），等待渲染，输出控制台错误。
 * 依赖：/tmp/crawl/node_modules/puppeteer-core（团队环境已安装）
 */
const path = require('path');
const puppeteer = require('/tmp/crawl/node_modules/puppeteer-core');
const ROUTE = process.argv[2] || '/workbench';
const OUT = process.argv[3] || '/tmp/shot.png';
const W = Number(process.argv[4] || 1700), H = Number(process.argv[5] || 1050);
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
(async () => {
  const browser = await puppeteer.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: 'new', args: ['--no-sandbox', '--lang=zh-CN'], protocolTimeout: 120000
  });
  const page = await browser.newPage();
  await page.setViewport({ width: W, height: H });
  const errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push('CONSOLE: ' + m.text().slice(0, 300)); });
  page.on('pageerror', e => errs.push('PAGEERROR: ' + e.message.slice(0, 300)));
  await page.goto('http://127.0.0.1:8899/index.html#/login', { waitUntil: 'networkidle2', timeout: 60000 });
  await sleep(800);
  // 登录（若已登录自动跳过）
  if (await page.$('#loginBtn')) { await page.click('#loginBtn'); await sleep(2600); }
  await page.goto('http://127.0.0.1:8899/index.html#' + ROUTE, { waitUntil: 'networkidle2', timeout: 60000 });
  await sleep(3200);
  await page.screenshot({ path: OUT, fullPage: false });
  const text = await page.evaluate(() => document.body.innerText.slice(0, 1500));
  console.log('ROUTE:', ROUTE, '| OUT:', OUT);
  console.log('ERRORS:', errs.length ? '\n' + errs.slice(0, 12).join('\n') : 'none');
  console.log('TEXT:', text.replace(/\n+/g, ' | ').slice(0, 800));
  await browser.close();
})();
