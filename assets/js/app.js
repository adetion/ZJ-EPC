/* ============================================================
   中建数智平台 · 应用入口（路由 / 鉴权 / 页面装载）
   ============================================================ */
import { store, applyTheme } from './core/store.js';
import { Biz } from './core/biz.js';
import { icon } from './core/icons.js';
import { parseHash, matchRoute, navigate } from './core/router.js';
import { renderShell, bindShell, openGlobalSearch, openPortalMap, setCurrentPath } from './core/shell.js';
import * as UI from './core/ui.js';
import { disposeAll } from './core/charts.js';

/* 构建版本：用于检测线上发版，自动提示用户刷新，避免新旧文件混用 */
const BUILD_VERSION = '20261117e';
async function checkNewVersion() {
  try {
    const txt = await fetch('/index.html?ts=' + Date.now(), { cache: 'no-store' }).then(r => r.text());
    const m = txt.match(/assets\/js\/app\.js\?v=([\w.-]+)/);
    if (m && m[1] !== BUILD_VERSION) {
      console.info('[版本更新] 线上版本', m[1], '当前版本', BUILD_VERSION);
      UI.toast('检测到平台新版本，正在自动刷新…', 'info', 3000);
      setTimeout(() => location.reload(), 900);
    }
  } catch (e) { /* 忽略 */ }
}

/* 路由表：path -> 页面模块（懒加载） */
const ROUTES = [
  { path: '/login', module: './pages/login.js', title: '登录', public: true },
  { path: '/workbench', module: './pages/workbench.js', title: '工作桌面' },
  { path: '/shared', module: './pages/shared.js', title: '共享中心' },
  { path: '/portal/market', module: './pages/portal-market.js', title: '市场门户' },
  { path: '/portal/sales', module: './pages/portal-sales.js', title: '销售门户' },
  { path: '/portal/purchase', module: './pages/portal-purchase.js', title: '采购门户' },
  { path: '/portal/contract', module: './pages/portal-contract.js', title: '合同门户' },
  { path: '/portal/project', module: './pages/portal-project.js', title: '项目门户' },
  { path: '/portal/service', module: './pages/portal-service.js', title: '客服门户' },
  { path: '/portal/hr', module: './pages/portal-hr.js', title: '人事门户' },
  { path: '/portal/finance', module: './pages/portal-finance.js', title: '财务门户' },
  { path: '/portal/admin', module: './pages/portal-admin.js', title: '行政门户' },
  { path: '/boards/market', module: './pages/board-market.js', title: '市场看板', perm: 'crm' },
  { path: '/boards/sales', module: './pages/board-sales.js', title: '销售看板', perm: 'crm' },
  { path: '/project/card/:id', module: './pages/project-card.js', title: '项目卡片', perm: 'project' },
  { path: '/boards/project', module: './pages/board-project.js', title: '项目看板', perm: 'project' },
  { path: '/boards/contract', module: './pages/board-contract.js', title: '合同看板', perm: 'contract' },
  { path: '/boards/purchase', module: './pages/board-purchase.js', title: '采购看板', perm: 'purchase' },
  { path: '/boards/finance', module: './pages/board-finance.js', title: '财务看板', perm: 'finance' },
  { path: '/boards/admin', module: './pages/board-admin.js', title: '行政看板', perm: 'admin' },
  { path: '/boards/hr', module: './pages/board-hr.js', title: '人事看板', perm: 'hr' },
  { path: '/boards/flow', module: './pages/board-flow.js', title: '流程看板', perm: 'workflow' },
  { path: '/docs/official', module: './pages/official-docs.js', title: '公文管理', perm: 'admin' },
  { path: '/docs/archive', module: './pages/archives.js', title: '档案管理', perm: 'admin' },
  { path: '/crm/customers', module: './pages/crm-customers.js', title: '客户中心', perm: 'crm' },
  { path: '/crm/opportunities', module: './pages/crm-opportunities.js', title: '商机管道', perm: 'crm' },
  { path: '/crm/quotes', module: './pages/crm-quotes.js', title: '报价管理', perm: 'crm' },
  { path: '/contracts', module: './pages/contract-center.js', title: '合同中心', perm: 'contract' },
  { path: '/projects', module: './pages/project-center.js', title: '项目中心', perm: 'project' },
  { path: '/purchase/center', module: './pages/purchase-center.js', title: '采购中心', perm: 'purchase' },
  { path: '/suppliers', module: './pages/supplier-center.js', title: '供应商管理', perm: 'purchase' },
  { path: '/finance/center', module: './pages/finance-center.js', title: '费控中心', perm: 'finance' },
  { path: '/hr/center', module: './pages/hr-center.js', title: '人事中心', perm: 'hr' },
  { path: '/service/tickets', module: './pages/ticket-center.js', title: '服务工单', perm: 'service' },
  { path: '/admin/facility', module: './pages/facility-center.js', title: '行政资源', perm: 'admin' },
  { path: '/model/runtime', module: './pages/model-runtime.js', title: '应用数据', perm: 'engine' },
  { path: '/reports', module: './pages/reports.js', title: '数据报表' },
  { path: '/analysis/customer', module: './pages/analysis-customer.js', title: '智能客户分析' },
  { path: '/analysis/sales', module: './pages/analysis-sales.js', title: '智能销售分析' },
  { path: '/business-process', module: './pages/business-process.js', title: '业务过程' },
  { path: '/experience', module: './pages/experience.js', title: '平台体验', standalone: true },
  { path: '/workflow', module: './pages/workflow-center.js', title: '流程中心' },
  { path: '/workflow/task/:id', module: './pages/workflow-detail.js', title: '流程办理' },
  { path: '/knowledge', module: './pages/knowledge.js', title: '知识文档' },
  { path: '/engine', module: './pages/engine-home.js', title: '低代码中心' },
  { path: '/engine/flow-designer', module: './pages/engine-flow-designer.js', title: '流程引擎' },
  { path: '/engine/form-designer', module: './pages/engine-form-designer.js', title: '表单引擎' },
  { path: '/engine/portal-designer', module: './pages/engine-portal-designer.js', title: '门户引擎' },
  { path: '/engine/model-designer', module: './pages/engine-model-designer.js', title: '建模引擎' },
  { path: '/platform/org', module: './pages/platform-org.js', title: '组织权限' },
  { path: '/platform/integration', module: './pages/platform-integration.js', title: '集成中心' },
  { path: '/platform/audit', module: './pages/platform-audit.js', title: '审计日志' },
  { path: '/platform/settings', module: './pages/platform-settings.js', title: '系统设置' }
];

const cache = new Map();
async function loadModule(path, retry = true) {
  if (!cache.has(path)) {
    cache.set(path, import(path).catch(async err => {
      console.error('[页面加载失败]', path, err);
      // 常见于发版后浏览器缓存了旧模块：清除缓存并重试一次
      if (retry) {
        cache.delete(path);
        try { const fresh = await import(path + '?retry=' + Date.now()); return fresh; } catch (e2) { console.error('[页面加载失败-重试]', path, e2); }
      }
      return null;
    }));
  }
  return cache.get(path);
}

/* 业务域模块：在首次渲染页面前完成注册（种子扩展/流程回调/运行时），避免深层页面抢先渲染报错 */
const DOMAINS = ['./modules/crm.js', './modules/contract.js', './modules/project.js', './modules/purchase.js', './modules/finance.js', './modules/hr.js', './modules/service.js', './modules/admin.js', './modules/portal-runtime.js', './modules/form-runtime.js', './modules/analytics.js', './modules/docs.js'];
async function loadDomains() {
  await Promise.all(DOMAINS.map(async m => {
    try {
      const mod = await import(m);
      if (mod && typeof mod.register === 'function') mod.register(Biz);
    } catch (err) {
      console.error('[业务域模块加载失败]', m, err);
    }
  }));
  window.__domainsReady = true;
}

const app = () => document.querySelector('#app');
let currentSeq = 0;

/* ---------------- 登录页 ---------------- */
async function renderLogin() {
  const mod = await loadModule('./pages/login.js');
  const root = app();
  if (!mod || !mod.default) {
    root.innerHTML = `<div class="page-error"><h3>登录页加载失败</h3><p>请检查静态资源是否完整</p></div>`;
    return;
  }
  const page = mod.default;
  const ctx = { store, navigate, toast: UI.toast, modal: UI.modal, el: root };
  root.innerHTML = await page.render(ctx);
  page.mount && page.mount(ctx);
  document.title = '登录 · 中建数智平台';
}

/* ---------------- 主应用路由 ---------------- */
async function renderRoute() {
  const { path, query } = parseHash();
  const matched = matchRoute(path, ROUTES);

  if (!store.isAuthed) {
    if (path !== '/login') { navigate('/login'); return; }
    await renderLogin();
    return;
  }
  if (path === '/login') { navigate('/workbench'); return; }

  if (!matched) {
    const root = app();
    root.innerHTML = renderShell(path); bindShell(); setCurrentPath(path);
    document.querySelector('#pageContent').innerHTML = `<div class="page-error"><h3>页面未找到</h3><p>您访问的页面不存在，请从左侧导航重新进入</p><div class="mt16"><button class="btn btn-primary" onclick="location.hash='#/workbench'">返回工作桌面</button></div></div>`;
    return;
  }

  const seq = ++currentSeq;
  const { route, params } = matched;
  document.title = (route.title || '工作桌面') + ' · 中建数智平台';

  if (route.perm && !Biz.canModule(route.perm)) {
    app().innerHTML = renderShell(path); bindShell(); setCurrentPath(path);
    document.querySelector('#pageContent').innerHTML = `<div class="page"><div class="empty-state" style="padding:80px 0"><div class="empty-icon">${icon('lock', 30)}</div><div class="empty-title">暂无访问权限</div><div class="empty-desc">当前角色（${UI.esc(Biz.currentUser().role)}）未开通该模块权限<br>可在右上角头像菜单「切换演示角色」体验不同角色</div></div></div>`;
    return;
  }

  const ctxBase = {
    store, path, query, params, navigate,
    toast: UI.toast, modal: UI.modal, drawer: UI.drawer, confirm: UI.confirm,
    refresh: () => renderRoute(),
    openSearch: openGlobalSearch,
    openPortalMap
  };

  // 独立页面（不套用应用外壳，如平台体验门户）
  if (route.standalone) {
    const modS = await loadModule(route.module);
    if (seq !== currentSeq) return;
    const pageS = modS && modS.default;
    app().innerHTML = '<div class="page-loading" style="height:100vh"><span class="loader"></span>页面加载中…</div>';
    if (!pageS || typeof pageS.render !== 'function') {
      app().innerHTML = `<div class="page-error" style="height:100vh;display:flex;flex-direction:column;justify-content:center"><h3>页面未装载</h3></div>`;
      return;
    }
    try {
      disposeAll();
      const htmlS = await pageS.render(ctxBase);
      if (seq !== currentSeq) return;
      app().innerHTML = htmlS;
      pageS.mount && pageS.mount(ctxBase);
    } catch (err) {
      console.error('[独立页渲染异常]', err);
      app().innerHTML = `<div class="page-error" style="height:100vh"><h3>页面渲染出现异常</h3><p>${UI.esc(err.message || '')}</p></div>`;
    }
    return;
  }

  // 播放骨架
  app().innerHTML = renderShell(path);
  bindShell();
  setCurrentPath(path);
  const content = document.querySelector('#pageContent');

  const mod = await loadModule(route.module);
  if (seq !== currentSeq) return; // 已被更新的导航取代

  const ctx = ctxBase;
  const page = mod && mod.default;
  if (!page || typeof page.render !== 'function') {
    content.innerHTML = `<div class="page-error">
      <div style="font-size:34px;margin-bottom:10px">🚧</div>
      <h3>「${route.title}」页面尚未装载</h3>
      <p>该页面正在由实施团队构建中，请稍后刷新重试</p>
      <div class="mt16"><button class="btn btn-primary" id="retryPage">重新加载</button></div>
    </div>`;
    const btn = document.querySelector('#retryPage');
    if (btn) btn.addEventListener('click', () => { cache.delete(route.module); renderRoute(); });
    return;
  }
  try {
    disposeAll();
    const html = await page.render(ctx);
    if (seq !== currentSeq) return;
    content.innerHTML = html;
    content.scrollTop = 0;
    if (page.mount) page.mount(ctx);
    // 通用页签绑定
    if (!page.manualTabs) UI.bindTabs(content, (key) => page.onTab && page.onTab(key, ctx));
    window.__zjOverlays = window.__zjOverlays || {};
  } catch (err) {
    console.error('[页面渲染异常]', err);
    content.innerHTML = `<div class="page-error"><h3>页面渲染出现异常</h3><p>${UI.esc(err.message || '')}</p><div class="mt16"><button class="btn btn-primary" id="retryErr">重新加载</button></div></div>`;
    const rb = content.querySelector('#retryErr'); if (rb) rb.addEventListener('click', () => { cache.delete(route.module); location.reload(); });
  }
}

/* ---------------- 启动 ---------------- */
async function boot() {
  applyTheme(store.state.settings);
  const { path } = parseHash();
  if (!store.isAuthed && path !== '/login') {
    // 首次访问直接进入登录页
    location.hash = '#/login';
  }
  if (!store.isAuthed) {
    // 未登录：先渲染登录页，业务域模块在后台预热（登录成功后整页刷新）
    await renderRoute();
    loadDomains();
  } else {
    // 已登录（含刷新/直达深层路由）：先完成业务域模块注册，再渲染页面，避免模块未就绪导致渲染异常
    await loadDomains();
    await renderRoute();
  }
  // 预加载全局弹层模块（可由团队实现增强版）
  import('./pages/overlays.js').then(m => { if (m) window.__zjOverlays = m; }).catch(() => {});
  console.info('[中建数智平台] 构建版本', BUILD_VERSION);
  setTimeout(checkNewVersion, 2500);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(checkNewVersion, 800); });
  setTimeout(() => {
    const bootEl = document.querySelector('#bootScreen');
    if (bootEl) { bootEl.classList.add('hide'); setTimeout(() => bootEl.remove(), 320); }
  }, 260);
}

window.addEventListener('hashchange', renderRoute);
window.addEventListener('shell:refresh', () => { /* 页面内部自行刷新 */ });
boot();

/* 全局快捷入口（便于演示与调试） */
window.ZJ = { store, navigate, openGlobalSearch, openPortalMap };
