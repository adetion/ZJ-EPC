/* ============================================================
   中建数智平台 · 工作桌面（全部数据来自业务中台 Biz）
   ============================================================ */
import { icon } from '../core/icons.js';
import * as UI from '../core/ui.js';
import { Biz } from '../core/biz.js';
import { navigate } from '../core/router.js';

const fmt = (n) => Number(n || 0).toLocaleString('zh-CN', { maximumFractionDigits: 1 });
const catOf = (t) => t.category || '行政审批';
const isUrgent = (t) => t.dueAt && new Date(t.dueAt).getTime() - Date.now() < 4 * 3600 * 1000;

function kpiItems() {
  const s = Biz.stats();
  return [
    { v: s.myCustomers, l: '我的客户', route: '/crm/customers' },
    { v: s.myOpportunities, l: '我的商机', route: '/crm/opportunities' },
    { v: s.myContracts, l: '我的合同', route: '/contracts' },
    { v: s.myProjects, l: '我的项目', route: '/projects' },
    { v: fmt(s.contractAmount), l: '合同金额（万元）', route: '/contracts' },
    { v: fmt(s.receivedAmount), l: '回款金额（万元）', route: '/contracts' },
    { v: fmt(s.purchaseAmount), l: '采购金额（万元）', route: '/purchase/center' }
  ];
}

function todoTable(type = '全部') {
  let rows = Biz.myTasks('todo');
  if (type !== '全部') rows = rows.filter(t => catOf(t) === type);
  rows = rows.slice(0, 8);
  if (!rows.length) return `<div class="empty-state"><div class="empty-icon">${icon('check-circle', 28)}</div><div class="empty-title">暂无待办流程</div><div class="empty-desc">所有流程均已处理完成</div></div>`;
  return `<div class="table-wrap cf-todo-table"><table class="data-table"><thead><tr><th>标题</th><th style="width:120px">流程类型</th><th style="width:118px">发起人</th><th style="width:100px">到达时间</th></tr></thead>
    <tbody>${rows.map(t => `<tr data-task-id="${t.id}" style="cursor:pointer">
      <td><span class="td-ellipsis" title="${UI.esc(t.title)}">${UI.esc(t.title)}</span>${isUrgent(t) ? '<span class="tag tag-red" style="margin-left:6px">加急</span>' : ''}</td>
      <td>${UI.tag(t.category, 'blue')}</td>
      <td>${UI.avatar(t.initiator, 'sm', 'mr6')}${UI.avatarText(t.initiator)}</td>
      <td class="mono text-2">${UI.fmtDate(t.createdAt, 'MM-DD HH:mm')}</td>
    </tr>`).join('')}</tbody></table></div>`;
}

function bizTable(tab = 'customer') {
  if (tab === 'customer') {
    const rows = Biz.list('customers', { pageSize: 8 }).rows;
    return `<div class="table-wrap"><table class="data-table lite-table"><thead><tr><th>客户名称</th><th>等级</th><th>客户经理</th><th>最近联系</th><th style="text-align:right">商机数</th></tr></thead>
      <tbody>${rows.map(c => `<tr data-nav="/crm/customers"><td class="cell-title-link">${UI.esc(c.name)}</td><td>${UI.tag(c.level + '类', c.level === 'A' ? 'green' : c.level === 'B' ? 'blue' : 'gray')}</td><td>${UI.esc(c.manager || c.contact)}</td><td class="mono text-2">${c.lastFollowAt || '--'}</td><td style="text-align:right">${Biz.all('opportunities').filter(o => o.customerId === c.id).length}</td></tr>`).join('')}</tbody></table></div>`;
  }
  if (tab === 'opportunity') {
    const rows = Biz.all('opportunities').slice(0, 8);
    return `<div class="table-wrap"><table class="data-table lite-table"><thead><tr><th>商机名称</th><th>客户</th><th>阶段</th><th>负责人</th><th style="text-align:right">金额（元）</th></tr></thead>
      <tbody>${rows.map(o => `<tr data-nav="/crm/opportunities"><td class="cell-title-link">${UI.esc(o.name)}</td><td>${UI.esc(o.customerName)}</td><td>${UI.tag(o.stage, o.stage === '赢单' ? 'green' : o.stage === '输单' ? 'gray' : 'blue')}</td><td>${o.owner}</td><td class="cell-money">${fmt(o.amount)}</td></tr>`).join('')}</tbody></table></div>`;
  }
  if (tab === 'contract') {
    const rows = Biz.all('contracts').slice(0, 8);
    return `<div class="table-wrap"><table class="data-table lite-table"><thead><tr><th>合同名称</th><th>客户</th><th>状态</th><th>签订日期</th><th style="text-align:right">合同金额（元）</th></tr></thead>
      <tbody>${rows.map(c => `<tr data-nav="/contracts"><td class="cell-title-link">${UI.esc(c.name)}</td><td>${UI.esc(c.customerName)}</td><td>${UI.tag(c.status, c.status === '执行中' ? 'green' : c.status === '草稿' ? 'gray' : 'blue')}</td><td class="mono text-2">${c.signDate}</td><td class="cell-money">${fmt(c.amount)}</td></tr>`).join('')}</tbody></table></div>`;
  }
  const rows = Biz.all('projects').slice(0, 8);
  return `<div class="table-wrap"><table class="data-table lite-table"><thead><tr><th>项目名称</th><th>阶段</th><th>项目经理</th><th style="width:150px">进度</th><th style="text-align:right">回款率</th></tr></thead>
    <tbody>${rows.map(p => `<tr data-nav="/projects"><td class="cell-title-link">${UI.esc(p.name)}</td><td>${UI.tag(p.stage, 'blue')}</td><td>${p.manager}</td><td>${UI.progressRow(p.progress)}</td><td style="text-align:right">${p.receivedRate || 0}%</td></tr>`).join('')}</tbody></table></div>`;
}

/* ---------------- 日历 ---------------- */
function calendarHTML(year, month) {
  const todayD = new Date();
  const first = new Date(year, month - 1, 1);
  const startWeek = (first.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month, 0).getDate();
  const prevDays = new Date(year, month - 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < startWeek; i++) cells.push({ d: prevDays - startWeek + i + 1, out: true });
  for (let d = 1; d <= daysInMonth; d++) cells.push({ d, out: false });
  while (cells.length % 7 !== 0 || cells.length < 42) cells.push({ d: cells.length - startWeek - daysInMonth + 1, out: true });
  const meetings = Biz.all('meetings').filter(m => m.date && m.date.slice(0, 7) === `${year}-${String(month).padStart(2, '0')}`);
  const tasksDue = Biz.myTasks('todo').filter(t => t.dueAt && t.dueAt.slice(0, 7) === `${year}-${String(month).padStart(2, '0')}`);
  const eventDays = new Set([...meetings.map(m => Number(m.date.slice(8, 10))), ...tasksDue.map(t => Number(t.dueAt.slice(8, 10)))]);
  return `<div class="cal-head">
      <div class="cal-nav">
        <button class="icon-btn" data-cal-prev>${icon('chevron-left', 14)}</button>
        <span class="cal-title">${year}年${month}月</span>
        <button class="icon-btn" data-cal-next>${icon('chevron-right', 14)}</button>
      </div>
      <span class="cal-today-link" data-cal-today>返回今天</span>
    </div>
    <div class="cal-week"><span>一</span><span>二</span><span>三</span><span>四</span><span>五</span><span>六</span><span>日</span></div>
    <div class="cal-grid">${cells.map(c => {
      const isToday = !c.out && c.d === todayD.getDate() && month === todayD.getMonth() + 1 && year === todayD.getFullYear();
      const has = !c.out && eventDays.has(c.d);
      return `<div class="cal-cell ${c.out ? 'out' : ''} ${isToday ? 'today' : ''}" ${has ? 'data-cal-day="' + c.d + '" data-has-event="1"' : ''}>
        <span class="cal-day">${String(c.d).padStart(2, '0')}</span>${has ? '<i class="cal-dot"></i>' : ''}</div>`;
    }).join('')}</div>`;
}

function agendaHTML(year, month, day = null) {
  const meetings = Biz.all('meetings').filter(m => m.date && m.date.slice(0, 7) === `${year}-${String(month).padStart(2, '0')}` && (!day || Number(m.date.slice(8, 10)) === day));
  const tasks = Biz.myTasks('todo').filter(t => t.dueAt && t.dueAt.slice(0, 7) === `${year}-${String(month).padStart(2, '0')}` && (!day || Number(t.dueAt.slice(8, 10)) === day));
  const items = [
    ...meetings.slice(0, 3).map(m => ({ time: `${m.start}-${m.end}`, title: `会议：${m.title}（${m.room}）`, color: 'blue' })),
    ...tasks.slice(0, 3).map(t => ({ time: UI.fmtDate(t.dueAt, 'MM-DD HH:mm'), title: `待办：${t.title}`, color: 'orange' }))
  ];
  if (!items.length) return `<div class="schedule-list"><div class="text-3 f12" style="padding:10px 0">当日暂无日程安排</div></div>`;
  return `<div class="schedule-list">${items.map(s => `<div class="schedule-item"><span class="sch-bar ${s.color}"></span><span class="sch-time">${s.time}</span><span class="sch-title">${UI.esc(s.title)}</span></div>`).join('')}</div>`;
}

/* ---------------- 费用 ---------------- */
function expenseHTML() {
  const me = Biz.currentUser().name;
  const claims = Biz.all('expenseClaims').filter(e => e.applicant === me || Biz.can('finance'));
  const monthClaims = claims.filter(e => (e.createdAt || '').slice(0, 7) === new Date().toISOString().slice(0, 7));
  const total = monthClaims.reduce((s, e) => s + (e.amount || 0), 0);
  const paid = claims.filter(e => e.status === '已付款').reduce((s, e) => s + (e.amount || 0), 0);
  const invoiceAmount = claims.reduce((s, e) => s + ((e.invoices || []).reduce((a, i) => a + (i.amount || 0), 0)), 0);
  return `<div class="expense-summary">
      <div class="expense-top">
        <div><div class="exp-label">发票夹总金额</div><div class="exp-value">${fmt(invoiceAmount)}</div></div>
        <div class="exp-links"><span data-exp-link="查看当前发票夹">查看当前发票夹</span><span data-exp-link="添加发票">添加发票</span></div>
      </div>
      <div class="expense-mid">
        <div class="exp-label">报销流程数 <b>${claims.length}</b></div>
        <span class="exp-btn" data-exp-link="一键发起报销申请">一键发起报销申请</span>
      </div>
      <div class="expense-stats">
        <div><div class="es-val">${fmt(total)}</div><div class="es-label">本月报销金额</div></div>
        <div><div class="es-val">${fmt(paid)}</div><div class="es-label">已报销总金额</div></div>
        <div><div class="es-val">${claims.filter(e => e.status === '审批中').length}</div><div class="es-label">审批中流程</div></div>
      </div>
    </div>
    <div class="expense-list">${claims.slice(0, 3).map(e => `<div class="expense-item" data-claim="${e.id}">
      <div class="exp-ico ${e.status === '已付款' ? 'teal' : e.status === '审批中' ? 'orange' : 'blue'}">${icon('receipt', 17)}</div>
      <div class="exp-main"><div class="exp-title">${UI.esc(e.title)}</div><div class="exp-sub">${e.type} · ${e.status} · ${UI.fmtDate(e.createdAt, 'MM-DD')}</div></div>
      <div class="exp-amount">${fmt(e.amount)}</div>
    </div>`).join('') || '<div class="text-3 f12" style="padding:12px 0">暂无报销记录</div>'}</div>`;
}

/* ---------------- 渲染 ---------------- */
function render(ctx) {
  // 引擎-门户：若已发布自定义门户配置且运行时可用，则渲染自定义门户
  try {
    if (Biz.db.portalConfig && window.__portalRuntime && typeof window.__portalRuntime.render === 'function') {
      const custom = window.__portalRuntime.render(ctx);
      if (custom) return `<div class="page workbench custom-portal">${custom}</div>`;
    }
  } catch (e) { console.warn('[portal-runtime]', e); }
  const now = new Date();
  const catTabs = ['全部', ...new Set(Biz.myTasks('todo').map(catOf))];
  const notices = Biz.myNotices().slice(0, 4);
  const projects = Biz.all('projects').slice().sort((a, b) => new Date(b.updatedAt || b.start) - new Date(a.updatedAt || a.start)).slice(0, 5);
  const docs = Biz.all('knowledgeDocs').slice().sort((a, b) => (b.views || 0) - (a.views || 0)).slice(0, 3);
  return `<div class="page workbench">
    <div class="kpi-strip wb-kpi" id="wbKpi">${kpiItems().map((it, i) => `
      <div class="kpi-item pointer" data-kpi="${i}"><div class="kpi-value">${it.v}</div><div class="kpi-label">${it.l}</div></div>`).join('')}</div>

    <div class="wb-grid">
      <div class="wb-left">
        <section class="card">
          <div class="widget-head-tabs">
            <div class="card-title">我的待办</div>
            <div class="tabs" id="todoTabs">${catTabs.map((t, i) => `<div class="tab ${i === 0 ? 'active' : ''}" data-todo-tab="${t}">${t}<span class="tab-count">${t === '全部' ? Biz.myTasks('todo').length : Biz.myTasks('todo').filter(x => catOf(x) === t).length}</span></div>`).join('')}</div>
            <div class="card-extra"><span class="more-link" data-more="/workflow">进入流程中心 ${icon('chevron-right', 12)}</span></div>
          </div>
          <div id="todoTableWrap">${todoTable()}</div>
        </section>

        <section class="card">
          <div class="widget-head-tabs">
            <div class="card-title">业务数据</div>
            <div class="tabs" id="bizTabs">${[['customer', '我的客户', Biz.stats().myCustomers], ['opportunity', '我的商机', Biz.stats().myOpportunities], ['contract', '我的合同', Biz.stats().myContracts], ['project', '我的项目', Biz.stats().myProjects]].map(([k, l, n], i) => `<div class="tab ${i === 0 ? 'active' : ''}" data-biz-tab="${k}">${l}<span class="tab-count">${n}</span></div>`).join('')}</div>
            <div class="card-extra"><span class="more-link" data-more="/crm/customers">业务中台 ${icon('chevron-right', 12)}</span></div>
          </div>
          <div id="bizTableWrap">${bizTable('customer')}</div>
        </section>

        <div class="wb-two">
          <section class="card">
            <div class="card-head"><div class="card-title">项目动态</div><div class="card-extra"><span class="more-link" data-more="/projects">全部项目 ${icon('chevron-right', 12)}</span></div></div>
            <div class="plain-list">
              ${projects.map(p => `<div class="list-item pointer" data-project="${p.id}"><div class="proj-ico">${icon('folder-kanban', 15)}</div><div class="li-title">${p.name}</div><div class="li-progress">${UI.progressRow(p.progress)}</div><span class="tag ${p.stage === '项目结项' ? 'tag-green' : 'tag-blue'}">${p.stage}</span></div>`).join('')}
            </div>
          </section>
          <section class="card">
            <div class="card-head"><div class="card-title">消息与公告</div><div class="card-extra"><span class="more-link" data-more="/workflow">消息中心 ${icon('chevron-right', 12)}</span></div></div>
            <div class="doc-list plain-list">
              ${notices.map(n => `<div class="list-item pointer" data-notice="${n.id}"><div class="li-title">${n.type === '预警' ? '<span class="tag tag-red" style="margin-right:6px">预警</span>' : n.type === '待办' ? '<span class="tag tag-blue" style="margin-right:6px">待办</span>' : ''}${UI.esc(n.title)}</div><div class="li-date">${UI.fmtDate(n.time, 'MM-DD')}</div></div>`).join('') || '<div class="text-3 f12" style="padding:12px 0">暂无消息</div>'}
            </div>
          </section>
        </div>
      </div>

      <div class="wb-right">
        <section class="card cal-card">
          <div class="segmented sm cal-switch" id="calSwitch"><span class="seg-item" data-cal-view="week">周</span><span class="seg-item" data-cal-view="biweek">双周</span><span class="seg-item active" data-cal-view="month">月</span></div>
          <div id="calendarWrap">${calendarHTML(now.getFullYear(), now.getMonth() + 1)}</div>
          <div id="agendaWrap">${agendaHTML(now.getFullYear(), now.getMonth() + 1)}</div>
        </section>

        <section class="card">
          <div class="widget-head-tabs">
            <div class="card-title">费用管理</div>
            <div class="tabs" id="expTabs"><div class="tab active" data-exp-tab="mine">我的费用</div><div class="tab" data-exp-tab="dept">部门费用</div></div>
            <div class="card-extra"><span class="more-link" data-more="/finance/center">费控中心 ${icon('chevron-right', 12)}</span></div>
          </div>
          <div id="expenseWrap">${expenseHTML()}</div>
        </section>

        <section class="card">
          <div class="card-head"><div class="card-title">待我审批 · 快捷操作</div><div class="card-extra"><span class="more-link" data-more="/workflow">批量审批 ${icon('chevron-right', 12)}</span></div></div>
          <div class="card-body tight">
            <div class="wb-quick-approve">
              ${Biz.myTasks('todo').slice(0, 3).map(t => `<div class="wqa-item"><div class="wqa-title">${UI.esc(t.title.slice(0, 24))}${t.title.length > 24 ? '…' : ''}</div><div class="wqa-meta">${t.category} · ${t.nodeName} · ${t.initiator}</div><div class="wqa-btns"><button class="btn btn-xs btn-primary" data-quick-approve="${t.id}">同意</button><button class="btn btn-xs" data-quick-task="${t.id}">查看</button></div></div>`).join('') || '<div class="text-3 f12" style="padding:10px">暂无待办</div>'}
            </div>
          </div>
        </section>

        <section class="card">
          <div class="card-head"><div class="card-title">常用应用</div><div class="card-extra"><span class="more-link" data-app-setting>${icon('settings', 12)} 自定义</span></div></div>
          <div class="quick-grid">
            ${[
              { n: '发起流程', i: 'git-branch', c: 'blue', r: '/workflow' },
              { n: '客户中心', i: 'users', c: 'teal', r: '/crm/customers' },
              { n: '合同中心', i: 'file-pen-line', c: 'green', r: '/contracts' },
              { n: '费控中心', i: 'receipt', c: 'orange', r: '/finance/center' },
              { n: '项目中心', i: 'folder-kanban', c: 'blue', r: '/projects' },
              { n: '知识文档', i: 'book-open', c: 'teal', r: '/knowledge' },
              { n: '数据报表', i: 'bar-chart-3', c: 'purple', r: '/reports' },
              { n: '智能助手', i: 'sparkles', c: 'orange', r: '', assistant: true }
            ].map(a => `<div class="quick-item" ${a.r ? `data-app-route="${a.r}"` : 'data-app-assistant="1"'}>
              <div class="qi-icon ${a.c}">${icon(a.i, 18)}</div><span>${a.n}</span></div>`).join('')}
          </div>
        </section>

        <section class="card">
          <div class="card-head"><div class="card-title">知识推荐</div><div class="card-extra"><span class="more-link" data-more="/knowledge">知识库 ${icon('chevron-right', 12)}</span></div></div>
          <div class="doc-list plain-list">
            ${docs.map(d => `<div class="list-item pointer" data-doc="${d.id}"><div class="li-title">${UI.esc(d.title)}<div class="li-desc">${d.category} · ${d.author}</div></div><div class="li-date">${UI.fmtDate(d.updatedAt, 'MM-DD')}</div></div>`).join('')}
          </div>
        </section>
      </div>
    </div>
  </div>`;
}

/* ---------------- 交互 ---------------- */
function mount(ctx) {
  const root = document.querySelector('.workbench');
  try {
    if (Biz.db.portalConfig && window.__portalRuntime && typeof window.__portalRuntime.mount === 'function' && document.querySelector('.custom-portal')) {
      window.__portalRuntime.mount(ctx, document.querySelector('.custom-portal'));
      return;
    }
  } catch (e) { console.warn('[portal-runtime mount]', e); }
  root.querySelectorAll('[data-kpi]').forEach(el => el.addEventListener('click', () => {
    const it = kpiItems()[Number(el.dataset.kpi)];
    if (it.route) navigate(it.route);
  }));
  root.querySelectorAll('[data-todo-tab]').forEach(tab => tab.addEventListener('click', () => {
    root.querySelectorAll('[data-todo-tab]').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    document.querySelector('#todoTableWrap').innerHTML = todoTable(tab.dataset.todoTab);
    bindTodoRows();
  }));
  const bindTodoRows = () => {
    document.querySelectorAll('[data-task-id]').forEach(tr => tr.addEventListener('click', () => navigate('/workflow/task/' + tr.dataset.taskId)));
  };
  bindTodoRows();
  root.querySelectorAll('[data-biz-tab]').forEach(tab => tab.addEventListener('click', () => {
    root.querySelectorAll('[data-biz-tab]').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    document.querySelector('#bizTableWrap').innerHTML = bizTable(tab.dataset.bizTab);
    document.querySelectorAll('#bizTableWrap [data-nav]').forEach(tr => tr.addEventListener('click', () => navigate(tr.dataset.nav)));
  }));
  document.querySelectorAll('#bizTableWrap [data-nav]').forEach(tr => tr.addEventListener('click', () => navigate(tr.dataset.nav)));

  let calYear = new Date().getFullYear(), calMonth = new Date().getMonth() + 1;
  const refreshCal = () => {
    document.querySelector('#calendarWrap').innerHTML = calendarHTML(calYear, calMonth);
    document.querySelector('#agendaWrap').innerHTML = agendaHTML(calYear, calMonth);
    bindCal();
  };
  const bindCal = () => {
    root.querySelector('[data-cal-prev]')?.addEventListener('click', () => { calMonth--; if (calMonth < 1) { calMonth = 12; calYear--; } refreshCal(); });
    root.querySelector('[data-cal-next]')?.addEventListener('click', () => { calMonth++; if (calMonth > 12) { calMonth = 1; calYear++; } refreshCal(); });
    root.querySelector('[data-cal-today]')?.addEventListener('click', () => { calYear = new Date().getFullYear(); calMonth = new Date().getMonth() + 1; refreshCal(); });
    root.querySelectorAll('[data-cal-day]').forEach(c => c.addEventListener('click', () => {
      root.querySelectorAll('.cal-cell').forEach(x => x.classList.remove('selected'));
      c.classList.add('selected');
      const d = Number(c.dataset.calDay);
      document.querySelector('#agendaWrap').innerHTML = agendaHTML(calYear, calMonth, d);
    }));
  };
  bindCal();
  root.querySelectorAll('[data-cal-view]').forEach(s => s.addEventListener('click', () => {
    root.querySelectorAll('[data-cal-view]').forEach(x => x.classList.remove('active'));
    s.classList.add('active'); ctx.toast(`已切换为${s.textContent}视图`);
  }));
  root.querySelectorAll('[data-exp-tab]').forEach(tab => tab.addEventListener('click', () => {
    root.querySelectorAll('[data-exp-tab]').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    if (tab.dataset.expTab === 'dept') {
      const budgets = Biz.all('budgets');
      document.querySelector('#expenseWrap').innerHTML = `<div class="table-wrap"><table class="data-table lite-table"><thead><tr><th>部门</th><th style="text-align:right">年度预算(元)</th><th style="text-align:right">已使用(元)</th><th style="text-align:right">执行率</th></tr></thead>
        <tbody>${budgets.slice(0, 6).map(r => `<tr><td>${r.dept}</td><td class="cell-money">${fmt(r.total)}</td><td class="cell-money">${fmt(r.used)}</td><td style="width:150px">${UI.progressRow(Math.round(r.used / r.total * 100))}</td></tr>`).join('')}</tbody></table></div>`;
    } else document.querySelector('#expenseWrap').innerHTML = expenseHTML();
    bindExpense();
  }));
  const bindExpense = () => {
    document.querySelectorAll('[data-claim]').forEach(el => el.addEventListener('click', () => navigate('/finance/center?tab=expense')));
    document.querySelectorAll('[data-exp-link]').forEach(el => el.addEventListener('click', () => navigate('/finance/center?tab=expense')));
  };
  bindExpense();

  root.querySelectorAll('[data-more]').forEach(m => m.addEventListener('click', () => navigate(m.dataset.more)));
  root.querySelectorAll('[data-app-route]').forEach(a => a.addEventListener('click', () => navigate(a.dataset.appRoute)));
  root.querySelector('[data-app-assistant]')?.addEventListener('click', () => { if (window.__zjOverlays?.openAssistant) window.__zjOverlays.openAssistant(); else ctx.toast('智能助手加载中'); });
  root.querySelector('[data-app-setting]')?.addEventListener('click', () => navigate('/engine/portal-designer'));

  root.querySelectorAll('[data-notice]').forEach(el => el.addEventListener('click', () => {
    const n = Biz.myNotices().find(x => x.id === el.dataset.notice);
    if (n) { Biz.markNoticeRead(n.id); ctx.toast('已查看消息'); if (n.link) navigate(n.link); }
  }));
  root.querySelectorAll('[data-project]').forEach(el => el.addEventListener('click', () => navigate('/projects')));
  root.querySelectorAll('[data-doc]').forEach(el => el.addEventListener('click', () => navigate('/knowledge')));
  root.querySelectorAll('[data-quick-approve]').forEach(b => b.addEventListener('click', () => {
    try { Biz.approveTask(b.dataset.quickApprove, '同意（工作桌面快捷审批）'); UI.toast('审批已通过'); setTimeout(() => ctx.refresh(), 300); }
    catch (e) { UI.toast(e.message, 'error'); }
  }));
  root.querySelectorAll('[data-quick-task]').forEach(b => b.addEventListener('click', () => navigate('/workflow/task/' + b.dataset.quickTask)));
}

export default { render, mount, manualTabs: true };
