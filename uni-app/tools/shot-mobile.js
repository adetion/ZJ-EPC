/* 移动端页面截图/自检工具：node tools/shot-mobile.js <hash路由> <输出文件> [mode] */
const puppeteer = require('/tmp/crawl/node_modules/puppeteer-core');
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
const route = process.argv[2] || '/pages/launch/index';
const out = process.argv[3] || '/tmp/mobile-shot.png';
const mode = process.argv[4] || 'lead';
(async () => {
  const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: 'new', args: ['--no-sandbox', '--lang=zh-CN'] });
  const p = await b.newPage();
  await p.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const errs = []; p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); }); p.on('pageerror', e => errs.push('PE:' + e.message.slice(0, 250)));
  // 关键：在页面脚本执行前设置移动端模式，避免 dev 环境 hostname 无法区分 lead/pm
  await p.evaluateOnNewDocument((m) => { try { localStorage.setItem('zj.mobile.mode', m); } catch (e) {} }, mode);
  await p.goto('http://localhost:5173/#' + route, { waitUntil: 'networkidle2', timeout: 60000 });
  await sleep(2800);
  await p.screenshot({ path: out, fullPage: false });
  const txt = await p.evaluate(() => document.body.innerText);
  const overflow = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
  console.log('ROUTE:', route, '| MODE:', mode, '| OUT:', out, '| OVERFLOW:', overflow.sw > overflow.iw + 2 ? 'YES(' + overflow.sw + ')' : 'no');
  console.log('TEXT:', txt.slice(0, 500).replace(/\n/g, ' | '));
  console.log('ERRORS:', errs.length ? [...new Set(errs)].slice(0, 6).join(' | ') : 'none');
  await b.close();
})();
