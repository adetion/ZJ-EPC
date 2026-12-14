/* ============================================================
   中建数智平台 · 应用外壳（侧边导航 / 顶栏 / 门户总图 / 全局搜索）
   ============================================================ */
import { icon } from './icons.js';
import { store } from './store.js';
import { PLATFORM, CUSTOMERS, PROJECTS, CONTRACTS, USERS, FLOW_TEMPLATES } from './db.js';
import { Biz } from './biz.js';
import * as UI from './ui.js';
import { navigate } from './router.js';

/* ---------------- 品牌 Logo ---------------- */
export const BRAND_LOGO_SVG = `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
  <path d="M4 19.5V8.6L12 4.5l8 4.1v10.9" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M8 11v8.5M12 9.2v10.3M16 11v8.5" stroke="#fff" stroke-width="1.7" stroke-linecap="round"/>
  <path d="M2.8 19.5h18.4" stroke="#fff" stroke-width="1.7" stroke-linecap="round"/>
</svg>`;

/* ---------------- 菜单定义 ---------------- */
export const MENU = [
  { title: '工作桌面', icon: 'layout-dashboard', route: '/workbench' },
  { title: '共享中心', icon: 'database', route: '/shared' },
  { sep: '业务门户' },
  { title: '市场门户', icon: 'store', route: '/portal/market', perm: 'crm' },
  { title: '销售门户', icon: 'trending-up', route: '/portal/sales', perm: 'crm' },
  { title: '采购门户', icon: 'shopping-cart', route: '/portal/purchase', perm: 'purchase' },
  { title: '合同门户', icon: 'file-pen-line', route: '/portal/contract', perm: 'contract' },
  { title: '项目门户', icon: 'folder-kanban', route: '/portal/project', perm: 'project' },
  { title: '客服门户', icon: 'headset', route: '/portal/service', perm: 'service' },
  { title: '人事门户', icon: 'users', route: '/portal/hr', perm: 'hr' },
  { title: '财务门户', icon: 'wallet', route: '/portal/finance', perm: 'finance' },
  { title: '行政门户', icon: 'building-2', route: '/portal/admin', perm: 'admin' },
  { sep: '业务中台' },
  { title: '客户中心', icon: 'users', route: '/crm/customers', perm: 'crm' },
  { title: '商机管道', icon: 'target', route: '/crm/opportunities', perm: 'crm' },
  { title: '报价管理', icon: 'file-text', route: '/crm/quotes', perm: 'crm' },
  { title: '合同中心', icon: 'file-pen-line', route: '/contracts', perm: 'contract' },
  { title: '项目中心', icon: 'folder-kanban', route: '/projects', perm: 'project' },
  { title: '采购中心', icon: 'shopping-cart', route: '/purchase/center', perm: 'purchase' },
  { title: '供应商管理', icon: 'factory', route: '/suppliers', perm: 'purchase' },
  { title: '费控中心', icon: 'receipt', route: '/finance/center', perm: 'finance' },
  { title: '人事中心', icon: 'users-round', route: '/hr/center', perm: 'hr' },
  { title: '工单中心', icon: 'headset', route: '/service/tickets', perm: 'service' },
  { title: '行政资源', icon: 'building-2', route: '/admin/facility', perm: 'admin' },
  { title: '公文管理', icon: 'file-check', route: '/docs/official', perm: 'admin' },
  { title: '档案管理', icon: 'library', route: '/docs/archive', perm: 'admin' },
  { title: '业务看板', icon: 'layout-dashboard', perm: 'project', children: [
    { title: '项目看板', route: '/boards/project' },
    { title: '市场看板', route: '/boards/market' },
    { title: '销售看板', route: '/boards/sales' },
    { title: '合同看板', route: '/boards/contract' },
    { title: '采购看板', route: '/boards/purchase' },
    { title: '财务看板', route: '/boards/finance' },
    { title: '人事看板', route: '/boards/hr' },
    { title: '行政看板', route: '/boards/admin' },
    { title: '流程看板', route: '/boards/flow' }
  ] },
  { title: '数据报表', icon: 'bar-chart-3', perm: 'reports', children: [
    { title: '报表中心', route: '/reports' },
    { title: '经营分析看板', route: '/reports?tab=board' },
    { title: '我的报表', route: '/reports?tab=mine' },
    { title: '报表订阅', route: '/reports?tab=subscribe' }
  ] },
  { title: '智能客户分析', icon: 'brain-circuit', route: '/analysis/customer', perm: 'analysis' },
  { title: '智能销售分析', icon: 'line-chart', route: '/analysis/sales', perm: 'analysis' },
  { sep: '平台能力' },
  { title: '平台体验', icon: 'sparkles', route: '/experience' },
  { title: '业务过程', icon: 'workflow', route: '/business-process' },
  { title: '流程中心', icon: 'git-branch', route: '/workflow', badgeKey: 'todos', perm: 'workflow' },
  { title: '知识文档', icon: 'book-open', route: '/knowledge', perm: 'knowledge' },
  { title: '低代码中心', icon: 'puzzle', perm: 'engine', children: [
    { title: '引擎总览', route: '/engine' },
    { title: '流程引擎', route: '/engine/flow-designer' },
    { title: '表单引擎', route: '/engine/form-designer' },
    { title: '门户引擎', route: '/engine/portal-designer' },
    { title: '建模引擎', route: '/engine/model-designer' }
  ] },
  { title: '系统管理', icon: 'settings', perm: 'platform', children: [
    { title: '组织权限', route: '/platform/org' },
    { title: '集成中心', route: '/platform/integration' },
    { title: '审计日志', route: '/platform/audit' },
    { title: '系统设置', route: '/platform/settings' }
  ] }
];

const PAGE_TITLES = {
  '/workbench': '工作桌面', '/shared': '共享中心', '/portal/market': '市场门户', '/portal/sales': '销售门户',
  '/portal/purchase': '采购门户', '/portal/contract': '合同门户', '/portal/project': '项目门户', '/portal/service': '客服门户',
  '/portal/hr': '人事门户', '/portal/finance': '财务门户', '/portal/admin': '行政门户', '/reports': '数据报表',
  '/boards/market': '市场看板', '/boards/sales': '销售看板', '/boards/project': '项目看板', '/project/card': '项目卡片', '/boards/contract': '合同看板', '/boards/purchase': '采购看板', '/boards/finance': '财务看板', '/boards/admin': '行政看板', '/boards/hr': '人事看板', '/boards/flow': '流程看板', '/docs/official': '公文管理', '/docs/archive': '档案管理',
  '/crm/customers': '客户中心', '/crm/opportunities': '商机管道', '/crm/quotes': '报价管理', '/contracts': '合同中心', '/projects': '项目中心', '/purchase/center': '采购中心', '/suppliers': '供应商管理', '/finance/center': '费控中心', '/hr/center': '人事中心', '/service/tickets': '服务工单', '/admin/facility': '行政资源', '/model/runtime': '应用数据',
  '/analysis/customer': '智能客户分析', '/analysis/sales': '智能销售分析', '/business-process': '业务过程', '/experience': '平台体验',
  '/workflow': '流程中心', '/knowledge': '知识文档', '/engine': '低代码中心', '/platform/org': '组织权限',
  '/platform/integration': '集成中心', '/platform/audit': '审计日志', '/platform/settings': '系统设置'
};

/* ---------------- 侧边栏 ---------------- */
function renderSidebar(path, user) {
  const todoCount = Biz.myTasks('todo').length;
  const buildItem = (m) => {
    if (m.sep) return `<div class="side-section">${m.sep}</div>`;
    if (m.perm && !Biz.can(m.perm)) return '';
    if (m.children) {
      const active = m.children.some(c => path === c.route.split('?')[0]);
      return `<div class="menu-group" data-menu-group>
        <div class="menu-item ${active ? 'submenu-open' : ''}" data-submenu-toggle>
          <span class="menu-icon">${icon(m.icon, 18)}</span>
          <span class="menu-label">${m.title}</span>
          <span class="menu-arrow ${active ? 'open' : ''}">${icon('chevron-right', 13)}</span>
        </div>
        <div class="submenu" ${active ? '' : 'style="display:none"'}>
          ${m.children.map(c => `<div class="menu-item ${path === c.route.split('?')[0] ? 'active' : ''}" data-route="${c.route}">
            <span class="menu-label">${c.title}</span></div>`).join('')}
        </div>
      </div>`;
    }
    const active = path === m.route;
    const badge = m.badgeKey === 'todos' ? `<span class="menu-badge">${todoCount}</span>` : '';
    return `<div class="menu-item ${active ? 'active' : ''}" data-route="${m.route}">
      <span class="menu-icon">${icon(m.icon, 18)}</span>
      <span class="menu-label">${m.title}</span>${badge}
    </div>`;
  };
  return `<aside class="sidebar" id="sidebar">
    <div class="brand">
      <div class="brand-logo">${BRAND_LOGO_SVG}</div>
      <div class="brand-text">
        <div class="brand-name">中建数智平台</div>
        <div class="brand-sub">全程数字化运营平台</div>
      </div>
    </div>
    <button class="side-collapse" id="sideCollapse" title="收起/展开导航">${icon('chevron-left', 13)}</button>
    <div class="side-scroll" id="sideScroll">${MENU.map(buildItem).join('')}</div>
    <div class="side-footer">
      <div class="menu-item" data-help><span class="menu-icon">${icon('circle-help', 18)}</span><span class="menu-label">帮助中心</span></div>
      <div class="menu-item" data-feedback><span class="menu-icon">${icon('message-square', 18)}</span><span class="menu-label">意见反馈</span></div>
    </div>
  </aside>`;
}

/* ---------------- 顶栏 ---------------- */
function renderTopbar(user, path) {
  const unread = Biz.unreadCount();
  const todoCount = Biz.myTasks('todo').length;
  const portals = [
    { title: '门户导航', items: [
      { label: '工作桌面', icon: 'layout-dashboard', route: '/workbench' },
      { label: '共享中心', icon: 'database', route: '/shared' },
      { label: '市场门户', icon: 'store', route: '/portal/market' },
      { label: '销售门户', icon: 'trending-up', route: '/portal/sales' },
      { label: '采购门户', icon: 'shopping-cart', route: '/portal/purchase' },
      { label: '合同门户', icon: 'file-pen-line', route: '/portal/contract' },
      { label: '项目门户', icon: 'folder-kanban', route: '/portal/project' },
      { label: '客服门户', icon: 'headset', route: '/portal/service' },
      { label: '人事门户', icon: 'users', route: '/portal/hr' },
      { label: '财务门户', icon: 'wallet', route: '/portal/finance' },
      { label: '行政门户', icon: 'building-2', route: '/portal/admin' }
    ] }
  ];
  return `<header class="topbar">
    <div class="topbar-left">
      <button class="icon-btn" id="menuToggle" title="展开/收起导航">${icon('layout-grid', 19)}</button>
      <div class="portal-switch" id="portalSwitch">
        <span>信息门户</span>${icon('chevron-down', 13)}
      </div>
      <div class="topbar-divider"></div>
      <div class="top-search" id="topSearch">
        <span class="search-scope" id="searchScope">微搜 ${icon('chevron-down', 11)}</span>
        <input id="globalSearchInput" placeholder="请输入关键词搜索（客户 / 项目 / 合同 / 流程）" autocomplete="off">
        <button class="search-btn" id="globalSearchBtn" title="搜索">${icon('search', 15)}</button>
      </div>
    </div>
    <div class="topbar-right">
      <div class="pill-btn" id="businessProcessBtn">${icon('workflow', 15)}<span>业务过程</span></div>
      <div class="pill-btn" id="attendanceBtn">${icon('calendar-days', 15)}<span>考勤</span></div>
      <div class="topbar-divider"></div>
      <button class="icon-btn" id="noticeBtn" title="消息通知">${icon('bell', 18)}${unread ? '<i class="red-dot"></i>' : ''}</button>
      <button class="icon-btn" id="todoBtn" title="我的待办">${icon('file-text', 18)}${todoCount ? '<i class="red-dot"></i>' : ''}</button>
      <button class="icon-btn" id="assistantBtn" title="中建数智助手">${icon('sparkles', 18)}</button>
      <button class="icon-btn" id="scanBtn" title="扫一扫">${icon('scan-face', 18)}</button>
      <div class="user-entry" id="userEntry">
        ${UI.avatar(user.displayName, '')}
        <div class="user-meta">
          <div class="user-name">${user.displayName || user.name}</div>
          <div class="user-sub">${user.dept} · ${Biz.currentUser().role}</div>
        </div>
        ${icon('chevron-down', 12, 'text-3')}
      </div>
    </div>
  </header>`;
}

/* ---------------- 门户总图弹窗 ---------------- */
export function openPortalMap() {
  const frontGroups = [
    { title: '工作门户', items: ['工作桌面', '领导门户', '共享中心'] },
    { title: '职能门户', items: ['市场门户', '销售门户', '采购门户', '合同门户'] },
    { title: '组织门户', items: ['项目门户', '客服门户', '人事门户', '财务门户', '行政门户'] },
    { title: '共享门户', items: ['数据报表', '知识文档', '智能分析'] },
    { title: '专项门户', items: ['业务过程', '低代码中心', '系统管理'] }
  ];
  const mid = [
    { title: '用户管理', items: ['统一用户信息', '统一用户授权', '统一用户认证', '统一用户审计'] },
    { title: '门户前端资源', items: ['门户模板库', '门户框架库', '门户主题库', '数据报表库', '移动门户库'] },
    { title: '门户智能组件', items: ['智能助手', '智能搜索', '智能推荐', '可视化编辑器'] },
    { title: '门户权限管理', items: ['页面权限', '栏目权限', '流程权限', '数据权限', '分级授权'] }
  ];
  const back = [
    { title: '低代码平台', items: ['门户引擎', '组织引擎', '流程引擎', '表单引擎', '建模引擎', '报表引擎'] },
    { title: '运维中心', items: ['访问控制', '访问统计', '下载管理', '定时任务'] },
    { title: '安全管理', items: ['终端安全', '接入安全', '数据安全', '水印管理'] },
    { title: '权限管控', items: ['统一用户认证', '多维组织架构', '分级分权管控', '安全审计'] }
  ];
  const dataSync = [
    { title: '流程数据', items: ['流程运行数据', '流程效率数据', '流程监控数据'], icon: 'git-branch' },
    { title: '业务数据', items: ['销售数据', '采购数据', '合同数据', '项目数据', '财务数据'], icon: 'database' },
    { title: '办公数据', items: ['日程数据', '考勤数据', '邮件数据', '文档数据'], icon: 'calendar' },
    { title: '集成数据', items: ['供应商数据集成', '客户数据集成', '资金数据集成', 'SAP / 财务集成'], icon: 'plug' }
  ];
  const block = (title, groups, cls = '') => `<div class="pm-block ${cls}">
    <div class="pm-label">${title}</div>
    <div class="pm-groups">${groups.map(g => `<div class="pm-group">
      <div class="pm-group-title">${g.title}</div>
      <div class="pm-chips">${g.items.map(it => `<span class="pm-chip" data-pm-item="${it}">${it}</span>`).join('')}</div>
    </div>`).join('')}</div></div>`;
  const body = `<div class="portal-map">
    <div class="pm-arch">
      <div class="pm-col pm-col-left">${block('前端入口', frontGroups)}</div>
      <div class="pm-col pm-col-mid">${block('中台技术', mid)}</div>
      <div class="pm-col pm-col-back">${block('后台支撑', back)}</div>
    </div>
    <div class="pm-side">
      <div class="pm-side-title">${icon('network', 15)} 数据协同</div>
      ${dataSync.map(g => `<div class="pm-side-group">
        <div class="pm-side-head">${icon(g.icon, 13)} ${g.title}</div>
        ${g.items.map(it => `<span class="pm-side-chip">${it}</span>`).join('')}
      </div>`).join('')}
    </div>
  </div>`;
  const m = UI.modal({
    title: '门户总图 · 中建数智平台整体架构', size: 'xl', hero: true, body,
    foot: `<span class="text-3 f12" style="margin-right:auto">平台围绕“一个数字化底座 + 六大引擎 + 多类门户”构建，实现数据关联、业务协同、全程数字化运营</span>
      <button class="btn" data-close>关闭</button>`,
    onMount(el) {
      el.querySelectorAll('[data-pm-item]').forEach(chip => chip.addEventListener('click', () => {
        const name = chip.dataset.pmItem;
        const map = { '工作桌面': '/workbench', '共享中心': '/shared', '市场门户': '/portal/market', '销售门户': '/portal/sales', '采购门户': '/portal/purchase', '合同门户': '/portal/contract', '项目门户': '/portal/project', '客服门户': '/portal/service', '人事门户': '/portal/hr', '财务门户': '/portal/finance', '行政门户': '/portal/admin', '数据报表': '/reports', '知识文档': '/knowledge', '智能分析': '/analysis/sales', '业务过程': '/business-process', '低代码中心': '/engine', '系统管理': '/platform/settings' };
        if (map[name]) { m.close(); navigate(map[name]); }
        else UI.toast('该能力属于平台底层组件，已在各业务门户中应用', 'warn');
      }));
    }
  });
  return m;
}

/* ---------------- 全局搜索 ---------------- */
export function openGlobalSearch(keyword = '') {
  const m = UI.modal({
    title: '微搜 · 全平台智能搜索', size: 'lg',
    body: `<div class="search-box" style="width:100%;height:42px;margin-bottom:14px">
        ${icon('search', 16)}<input id="msInput" value="${UI.esc(keyword)}" placeholder="搜索客户、商机、合同、项目、供应商、工单、文档、流程、人员..." style="font-size:14px">
        <button class="btn btn-primary btn-sm" id="msGo">搜索</button>
      </div>
      <div class="ms-tabs" id="msTabs">
        <span class="ms-tab active" data-ms="all">全部</span>
        <span class="ms-tab" data-ms="customers">客户</span>
        <span class="ms-tab" data-ms="opportunities">商机</span>
        <span class="ms-tab" data-ms="contracts">合同</span>
        <span class="ms-tab" data-ms="projects">项目</span>
        <span class="ms-tab" data-ms="tickets">工单</span>
        <span class="ms-tab" data-ms="knowledgeDocs">文档</span>
        <span class="ms-tab" data-ms="workflow">流程</span>
        <span class="ms-tab" data-ms="users">人员</span>
      </div>
      <div id="msResults" style="min-height:340px"></div>`,
    onMount(el) {
      const input = el.querySelector('#msInput');
      const results = el.querySelector('#msResults');
      let activeTab = 'all';
      const renderResults = (kw, tab) => {
        const groups = Biz.searchAll(kw);
        const list = tab === 'all' ? groups : groups.filter(g => g.key === tab);
        if (!list.length) { results.innerHTML = UI.empty('未找到相关内容', '换个关键词试试，或到对应业务模块中查看'); return; }
        results.innerHTML = list.map(g => `<div class="ms-group">
          <div class="ms-group-title">${icon(g.icon, 14)} ${g.title}<span class="text-3 f11">${g.items.length} 条</span></div>
          ${g.items.map(it => `<div class="ms-item" data-route="${it.route}">
            <div class="ms-title">${UI.esc(it.title)}</div>
            <div class="ms-sub">${UI.esc(it.sub)}</div>
          </div>`).join('')}</div>`).join('');
        results.querySelectorAll('.ms-item').forEach(item => item.addEventListener('click', () => {
          m.close();
          const r = item.dataset.route;
          navigate(r);
        }));
      };
      renderResults(keyword, 'all');
      el.querySelectorAll('.ms-tab').forEach(t => t.addEventListener('click', () => {
        el.querySelectorAll('.ms-tab').forEach(x => x.classList.remove('active'));
        t.classList.add('active'); activeTab = t.dataset.ms; renderResults(input.value, activeTab);
      }));
      const go = () => renderResults(input.value, activeTab);
      input.addEventListener('input', go);
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
      el.querySelector('#msGo').addEventListener('click', go);
      setTimeout(() => input.focus(), 60);
    }
  });
  return m;
}

/* ---------------- 全局弹层桥接 ---------------- */
function overlay(name) {
  const o = window.__zjOverlays || {};
  if (o && typeof o[name] === 'function') return o[name]();
  const fallback = {
    openAttendance() {
      const now = new Date();
      UI.modal({
        title: '考勤打卡', size: 'sm',
        body: `<div class="attend-hero">
            <div class="attend-time">${UI.fmtDate(now, 'HH:mm')}</div>
            <div class="attend-date">${UI.fmtDate(now, 'YYYY年MM月DD日')} 星期一</div>
            <div class="attend-status">${tagLine('已进入办公区 Wi-Fi', 'blue')}</div>
          </div>
          <div class="attend-btns">
            <button class="btn btn-primary btn-lg" data-punch="上班">上班打卡</button>
            <button class="btn btn-lg" data-punch="下班">下班打卡</button>
          </div>
          <div class="notice-bar" style="margin-top:16px">${icon('info', 14)}今日应出勤 8 小时，本月已出勤 ${Biz.all('attendance').filter(a => a.user === Biz.currentUser().name).length} 天</div>`,
        onMount(el) {
          el.querySelectorAll('[data-punch]').forEach(b => b.addEventListener('click', () => {
            try { const rec = Biz.punch(b.dataset.punch); UI.toast(`${b.dataset.punch}打卡成功 · ${rec.clockIn || rec.clockOut}`); }
            catch (e) { UI.toast(e.message, 'error'); }
          }));
        }
      });
    },
    openNotifications() {
      const notices = Biz.myNotices();
      UI.drawer({
        title: '消息通知', width: 440,
        body: `<div class="drawer-toolbar"><span>未读 ${store.unreadCount} 条</span><button class="btn btn-ghost btn-sm" id="readAll">全部已读</button></div>
          <div class="notice-list">${notices.map(n => `<div class="notice-item ${n.read ? 'read' : ''}">
            <div class="notice-ico">${icon(n.icon || 'bell', 16)}</div>
            <div class="notice-main"><div class="notice-title">${n.title}</div><div class="notice-meta">${n.type} · ${n.time}${n.detail ? ' · ' + n.detail : ''}</div></div>
            ${!n.read ? '<i class="unread-dot"></i>' : ''}
          </div>`).join('')}</div>`,
        onMount(el, close) {
          el.querySelector('#readAll').addEventListener('click', () => { Biz.markAllNoticesRead(); UI.toast('已全部标记为已读'); close(); renderShellRefresh(); });
          el.querySelectorAll('.notice-item').forEach((it, i) => it.addEventListener('click', () => {
            Biz.markNoticeRead(notices[i].id); it.classList.add('read');
            if (notices[i].link) { close(); navigate(notices[i].link); }
          }));
        }
      });
    },
    openAssistant() {
      UI.drawer({
        title: '中建数智助手', width: 420,
        body: `<div class="assistant-box">
          <div class="assistant-hero">${icon('sparkles', 26)}<div><div class="fw7">中建数智助手</div><div class="f12 text-3">AI 业务助理 · 支持流程问答 / 数据洞察 / 文档生成</div></div></div>
          <div class="assistant-msgs" id="asMsgs">
            <div class="as-msg bot">您好，我是中建数智助手。您可以问我：<br>· 本月合同签约额是多少？<br>· 哪些项目存在收款风险？<br>· 帮我起草一份会议通知</div>
          </div>
          <div class="assistant-input"><input class="input" id="asInput" placeholder="输入您的问题..."><button class="btn btn-primary" id="asSend">${icon('send', 14)}</button></div>
        </div>`,
        onMount(el) {
          const send = () => {
            const inp = el.querySelector('#asInput'); const q = inp.value.trim(); if (!q) return;
            const box = el.querySelector('#asMsgs');
            box.insertAdjacentHTML('beforeend', `<div class="as-msg user">${UI.esc(q)}</div>`);
            inp.value = '';
            const st = Biz.stats();
            const answer = /合同|签约/.test(q) ? `平台合同总额为 <b>${st.contractAmount.toLocaleString()} 万元</b>，已回款 <b>${st.receivedAmount.toLocaleString()} 万元</b>；当前共 ${st.totalContracts} 份合同，在办流程 ${st.runningFlows} 条。` :
              /风险|预警/.test(q) ? `当前有 <b>${Biz.all('projects').filter(p => p.risk).length} 个风险项目</b>、<b>${Biz.all('contracts').filter(c => c.riskLevel !== '低风险').length} 份风险合同</b>、<b style="color:#b8434d">${Biz.myTasks('todo').length} 条待办</b>，建议优先跟进。` :
                /待办/.test(q) ? `您当前有 <b>${Biz.myTasks('todo').length} 条待办流程</b>，${Biz.myTasks('todo').slice(0, 3).map(t => '「' + t.title.slice(0, 18) + '…」').join('、')}。` :
                  `已为您检索业务中台数据：客户 ${st.totalCustomers} 家、商机 ${st.myOpportunities} 个、项目 ${st.totalProjects} 个、待办 ${st.todos} 条。`;
            setTimeout(() => box.insertAdjacentHTML('beforeend', `<div class="as-msg bot">${answer}</div>`), 420);
          };
          el.querySelector('#asSend').addEventListener('click', send);
          el.querySelector('#asInput').addEventListener('keydown', e => { if (e.key === 'Enter') send(); });
        }
      });
    },
    openPersonalCenter() {
      const u = store.user;
      UI.modal({
        title: '个人中心', size: 'sm',
        body: `<div class="row-gap" style="gap:14px;margin-bottom:18px">${UI.avatar(u.displayName, 'xl')}
          <div><div class="f16 fw7">${u.name}</div><div class="text-3 f12 mt8">${u.dept} · ${u.post}</div><div class="text-3 f12">${u.phone} · ${u.email}</div></div></div>
          <div class="divider"></div>
          <div class="form-grid">
            ${UI.formItem('登录账号', `<div class="field-static">${u.loginId}</div>`)}
            ${UI.formItem('所属单位', `<div class="field-static">${u.company}</div>`)}
            ${UI.formItem('平台角色', `<div class="field-static">${u.role}</div>`)}
            ${UI.formItem('安全等级', `<div class="field-static">三级等保</div>`)}
          </div>`,
        foot: `<button class="btn" data-close>关闭</button><button class="btn btn-primary" id="pcOk">进入设置</button>`,
        onMount(el, close) { el.querySelector('#pcOk').addEventListener('click', () => { close(); navigate('/platform/settings'); }); }
      });
    }
  };
  if (fallback[name]) return fallback[name]();
  UI.toast('功能加载中…', 'warn');
}
function tagLine(t, c) { return `<span class="tag tag-${c}">${t}</span>`; }

/* ---------------- 外壳渲染 ---------------- */
export function renderShell(path) {
  const user = store.user;
  const collapsed = store.state.sidebarCollapsed;
  return `<div class="app-shell ${collapsed ? 'sidebar-collapsed' : ''}">
    ${renderSidebar(path, user)}
    <div class="main-col">
      ${renderTopbar(user, path)}
      <main class="content" id="pageContent"><div class="page-loading"><span class="loader"></span>页面加载中…</div></main>
    </div>
    <div class="portal-map-fab" id="portalMapFab">${icon('network', 17)}<span>门户<br>总图</span></div>
  </div>`;
}

export function renderShellRefresh() {
  const app = document.querySelector('.app-shell');
  if (!app) return;
  const content = document.querySelector('#pageContent');
  const scrollTop = content ? content.scrollTop : 0;
  app.outerHTML = renderShell(currentRoutePath);
  bindShell();
  const newContent = document.querySelector('#pageContent');
  if (newContent) { newContent.innerHTML = content ? content.innerHTML : ''; newContent.scrollTop = scrollTop; }
  window.dispatchEvent(new CustomEvent('shell:refresh'));
}

let currentRoutePath = '/workbench';
export function setCurrentPath(p) { currentRoutePath = p; }
export function getCurrentPath() { return currentRoutePath; }

/* ---------------- 外壳事件绑定 ---------------- */
export function bindShell() {
  const app = document.querySelector('.app-shell');
  if (!app) return;
  // 侧边栏导航
  app.querySelectorAll('[data-route]').forEach(item => {
    item.addEventListener('click', () => navigate(item.dataset.route));
  });
  // 子菜单展开
  app.querySelectorAll('[data-submenu-toggle]').forEach(t => t.addEventListener('click', () => {
    const group = t.closest('[data-menu-group]');
    const sub = group.querySelector('.submenu');
    const open = sub.style.display !== 'none';
    sub.style.display = open ? 'none' : '';
    t.classList.toggle('submenu-open', !open);
    t.querySelector('.menu-arrow')?.classList.toggle('open', !open);
  }));
  // 收起
  const toggleSidebar = () => { store.toggleSidebar(); app.classList.toggle('sidebar-collapsed'); };
  document.querySelector('#sideCollapse')?.addEventListener('click', toggleSidebar);
  document.querySelector('#menuToggle')?.addEventListener('click', toggleSidebar);
  // 门户总图
  document.querySelector('#portalMapFab')?.addEventListener('click', openPortalMap);
  // 顶栏按钮
  document.querySelector('#businessProcessBtn')?.addEventListener('click', () => navigate('/business-process'));
  document.querySelector('#attendanceBtn')?.addEventListener('click', () => overlay('openAttendance'));
  document.querySelector('#noticeBtn')?.addEventListener('click', () => overlay('openNotifications'));
  document.querySelector('#todoBtn')?.addEventListener('click', () => navigate('/workflow'));
  document.querySelector('#assistantBtn')?.addEventListener('click', () => overlay('openAssistant'));
  document.querySelector('#scanBtn')?.addEventListener('click', () => UI.toast('请使用「中建数智」移动端扫码登录', 'warn'));
  // 信息门户下拉
  const ps = document.querySelector('#portalSwitch');
  if (ps) ps.addEventListener('click', () => {
    UI.dropdown(ps, [
      { title: '切换门户' },
      ...['工作桌面|layout-dashboard|/workbench', '共享中心|database|/shared', '市场门户|store|/portal/market', '销售门户|trending-up|/portal/sales',
        '采购门户|shopping-cart|/portal/purchase', '合同门户|file-pen-line|/portal/contract', '项目门户|folder-kanban|/portal/project',
        '客服门户|headset|/portal/service', '人事门户|users|/portal/hr', '财务门户|wallet|/portal/finance', '行政门户|building-2|/portal/admin']
        .map(s => { const [label, iconName, route] = s.split('|'); return { label, icon: iconName, route, active: currentRoutePath === route }; }),
      { sep: true },
      { label: '数据报表', icon: 'bar-chart-3', route: '/reports' },
      { label: '智能客户分析', icon: 'brain-circuit', route: '/analysis/customer' },
      { label: '智能销售分析', icon: 'line-chart', route: '/analysis/sales' },
      { sep: true },
      { label: '门户总图', icon: 'network', key: 'map' }
    ], {
      onSelect(it) { if (it.key === 'map') openPortalMap(); else if (it.route) navigate(it.route); }
    });
  });
  // 全局搜索
  const searchBox = document.querySelector('#topSearch');
  const searchInput = document.querySelector('#globalSearchInput');
  const doSearch = () => openGlobalSearch(searchInput?.value || '');
  document.querySelector('#globalSearchBtn')?.addEventListener('click', doSearch);
  searchInput?.addEventListener('keydown', e => { if (e.key === 'Enter') doSearch(); });
  document.querySelector('#searchScope')?.addEventListener('click', () => {
    UI.dropdown(document.querySelector('#searchScope'), [
      { label: '微搜 · 全平台', active: true, key: 'all' },
      { label: '客户', key: 'customer' },
      { label: '项目', key: 'project' },
      { label: '合同', key: 'contract' },
      { label: '流程', key: 'flow' },
      { label: '文档', key: 'doc' }
    ], { onSelect(it) { UI.toast(`已切换搜索范围：${it.label}`); } });
  });
  // 用户菜单
  const ue = document.querySelector('#userEntry');
  if (ue) ue.addEventListener('click', () => {
    UI.dropdown(ue, [
      { title: `${store.user.name} · ${store.user.role}` },
      { label: '个人中心', icon: 'user', key: 'profile' },
      { label: '我的待办', icon: 'clipboard-list', key: 'todo', suffix: `<span class="badge">${store.todos.length}</span>` },
      { label: '偏好设置', icon: 'settings', key: 'settings' },
      { label: '切换主题', icon: 'palette', key: 'theme' },
      { sep: true },
      { title: '切换演示角色 · 体验权限差异' },
      ...Biz.roles().map(r => ({ label: r, icon: 'user-cog', key: 'role:' + r, active: r === Biz.currentUser().role })),
      { sep: true },
      { label: '重置演示数据', icon: 'refresh-cw', key: 'reset' },
      { label: '退出登录', icon: 'log-out', key: 'logout' }
    ], {
      align: 'right',
      onSelect(it) {
        if (it.key && it.key.startsWith('role:')) {
          Biz.setRole(it.key.slice(5));
          UI.toast('已切换角色：' + it.key.slice(5));
          setTimeout(() => location.reload(), 500);
          return;
        }
        if (it.key === 'profile') overlay('openPersonalCenter');
        else if (it.key === 'todo') navigate('/workflow');
        else if (it.key === 'settings') navigate('/platform/settings');
        else if (it.key === 'theme') toggleTheme();
        else if (it.key === 'reset') UI.confirm({ title: '重置演示数据', text: '将清空本地演示数据并恢复初始状态，是否继续？', danger: true, onOk: () => { store.reset(); location.reload(); } });
        else if (it.key === 'logout') {
          UI.confirm({ title: '退出登录', text: '确定要退出中建数智平台吗？', onOk: () => { store.logout(); location.hash = '#/login'; location.reload(); } });
        }
      }
    });
  });
  // 帮助 / 反馈
  document.querySelector('[data-help]')?.addEventListener('click', () => UI.modal({
    title: '帮助中心', size: 'lg',
    body: `<div class="help-grid">
      ${[['快速开始', '了解平台门户、流程中心、报表中心的基础操作', 'rocket'], ['流程审批', '如何发起流程、处理待办、查看流程轨迹', 'git-branch'], ['数据报表', '报表查询、订阅、导出与看板配置', 'bar-chart-3'], ['低代码引擎', '使用流程、表单、门户、建模引擎搭建应用', 'puzzle'], ['权限管理', '组织架构、角色权限与数据权限说明', 'shield'], ['联系支持', '服务热线：400-880-6688 转 3', 'headset']].map(([t, d, ic]) => `<div class="help-item"><div class="help-ico">${icon(ic, 20)}</div><div><div class="fw6">${t}</div><div class="f12 text-3 mt8">${d}</div></div></div>`).join('')}
    </div>`
  }));
  document.querySelector('[data-feedback]')?.addEventListener('click', () => UI.modal({
    title: '意见反馈', size: 'sm',
    body: `${UI.formItem('反馈类型', UI.select({ options: ['功能建议', '问题反馈', '体验优化', '其他'] }))}
      ${UI.formItem('反馈内容', `<textarea class="textarea" placeholder="请描述您的建议或遇到的问题..."></textarea>`)}`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-close onclick="void 0" id="fbSubmit">提交反馈</button>`,
    onMount(el) { el.querySelector('#fbSubmit').addEventListener('click', () => UI.toast('反馈已提交，感谢您对中建数智平台的支持！')); }
  }));
  // 键盘快捷键
  if (!window.__zjKeysBound) {
    window.__zjKeysBound = true;
    document.addEventListener('keydown', e => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openGlobalSearch(); }
    });
  }
}

function toggleTheme() {
  const cur = store.state.settings.themeColor;
  const next = cur === '#1f6fd6' ? '#0b6e63' : cur === '#0b6e63' ? '#8a4b12' : '#1f6fd6';
  store.updateSettings({ themeColor: next });
  document.documentElement.style.setProperty('--primary', next);
  UI.toast('已切换平台主题色');
}

/* ---------------- 加载态样式注入 ---------------- */
const style = document.createElement('style');
style.textContent = `
.page-loading{display:flex;align-items:center;justify-content:center;gap:10px;height:300px;color:#8a99ad;font-size:13px}
.loader{width:18px;height:18px;border-radius:50%;border:2px solid #dbe6f3;border-top-color:#1f6fd6;animation:spin .8s linear infinite;display:inline-block}
@keyframes spin{to{transform:rotate(360deg)}}
.page-error{padding:60px 20px;text-align:center;color:#55637a}
.page-error h3{font-size:16px;margin-bottom:8px;color:#1d2b45}
.portal-map{display:flex;gap:16px}
.pm-arch{flex:1;display:flex;gap:12px;min-width:0}
.pm-col{flex:1;min-width:0}
.pm-block{border:1px solid #e4edf8;border-radius:6px;overflow:hidden;margin-bottom:12px;background:#fbfdff}
.pm-label{height:40px;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:700;color:#fff;background:linear-gradient(135deg,#1f6fd6,#3f8cf2)}
.pm-col-mid .pm-label{background:linear-gradient(135deg,#2a70cd,#4a9ce0)}
.pm-col-back .pm-label{background:linear-gradient(135deg,#245f9e,#3b76b8)}
.pm-groups{padding:10px}
.pm-group{border:1px solid #e7eef8;border-radius:5px;padding:9px;margin-bottom:8px;background:#fff}
.pm-group:last-child{margin-bottom:0}
.pm-group-title{font-size:12px;font-weight:600;color:#33415c;margin-bottom:7px;text-align:center}
.pm-chips{display:flex;flex-wrap:wrap;gap:5px;justify-content:center}
.pm-chip{font-size:11px;color:#4a6a94;background:#f2f7fd;border:1px solid #e2edfa;padding:3px 7px;border-radius:3px;cursor:pointer;white-space:nowrap}
.pm-chip:hover{background:#e5f0fe;border-color:#bcd8f8;color:#1f6fd6}
.pm-side{width:180px;flex:none;background:#f7faff;border:1px solid #e6eef8;border-radius:6px;padding:10px}
.pm-side-title{display:flex;align-items:center;gap:6px;font-size:13px;font-weight:700;color:#1f4f8f;padding:2px 2px 8px}
.pm-side-group{margin-bottom:10px}
.pm-side-head{display:flex;align-items:center;gap:5px;font-size:11.5px;color:#6b7f9c;margin-bottom:5px}
.pm-side-chip{display:block;font-size:11px;color:#4a6a94;background:#eef5fd;border:1px solid #e0ebf9;border-radius:3px;padding:4px 7px;margin-bottom:4px}
.search-box{display:flex;align-items:center;gap:8px;border:1px solid #dce3ec;border-radius:5px;padding:0 12px;background:#fff}
.search-box input{flex:1;border:none;outline:none;font-size:13px}
.ms-tabs{display:flex;gap:18px;border-bottom:1px solid #e8edf3;margin-bottom:12px}
.ms-tab{font-size:13px;color:#55637a;padding:8px 0;cursor:pointer;position:relative}
.ms-tab.active{color:#1f6fd6;font-weight:600}
.ms-tab.active::after{content:"";position:absolute;left:0;right:0;bottom:-1px;height:2px;background:#1f6fd6}
.ms-group{margin-bottom:16px}
.ms-group-title{display:flex;align-items:center;gap:6px;font-size:12.5px;font-weight:600;color:#33415c;margin-bottom:6px}
.ms-group-title span:last-child{margin-left:auto;font-weight:400}
.ms-item{padding:9px 12px;border-radius:4px;cursor:pointer;border:1px solid transparent}
.ms-item:hover{background:#f5f9ff;border-color:#e3eefb}
.ms-title{font-size:13px;color:#1d2b45}
.ms-sub{font-size:11.5px;color:#8a99ad;margin-top:3px}
.help-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.help-item{display:flex;gap:12px;padding:14px;border:1px solid #e8edf3;border-radius:6px;cursor:pointer}
.help-item:hover{border-color:#bcd8f8;background:#f8fbff}
.help-ico{width:38px;height:38px;border-radius:9px;background:#eef5ff;color:#1f6fd6;display:flex;align-items:center;justify-content:center;flex:none}
.attend-hero{text-align:center;padding:6px 0 16px}
.attend-time{font-size:40px;font-weight:700;font-family:DIN Alternate,Arial;color:#1d2b45;letter-spacing:1px}
.attend-date{font-size:12.5px;color:#8a99ad;margin-top:6px}
.attend-status{margin-top:14px}
.attend-btns{display:flex;gap:12px}
.attend-btns .btn{flex:1}
.drawer-toolbar{display:flex;align-items:center;justify-content:space-between;padding:10px 18px;border-bottom:1px solid #e8edf3;font-size:12px;color:#8a99ad}
.notice-item{display:flex;gap:12px;padding:14px 18px;border-bottom:1px solid #f0f3f7;position:relative;cursor:pointer}
.notice-item:hover{background:#f9fbff}
.notice-ico{width:32px;height:32px;border-radius:8px;background:#eef5ff;color:#1f6fd6;display:flex;align-items:center;justify-content:center;flex:none}
.notice-title{font-size:13px;color:#1d2b45;line-height:1.5}
.notice-meta{font-size:11.5px;color:#8a99ad;margin-top:4px}
.notice-item.read .notice-title{color:#8a99ad}
.unread-dot{position:absolute;right:16px;top:20px;width:6px;height:6px;border-radius:50%;background:#e4555f}
.assistant-box{display:flex;flex-direction:column;height:calc(100vh - 130px)}
.assistant-hero{display:flex;align-items:center;gap:12px;padding:14px 18px;background:linear-gradient(120deg,#eef5ff,#e3efff);color:#1f4f8f}
.assistant-msgs{flex:1;overflow-y:auto;padding:16px}
.as-msg{max-width:86%;padding:10px 13px;border-radius:8px;font-size:12.5px;line-height:1.7;margin-bottom:10px;background:#f3f6fa;color:#33415c}
.as-msg.user{margin-left:auto;background:#1f6fd6;color:#fff}
.as-msg.bot{background:#f3f6fa;border-top-left-radius:2px}
.assistant-input{display:flex;gap:8px;padding:12px 16px;border-top:1px solid #e8edf3}
`;
document.head.appendChild(style);
