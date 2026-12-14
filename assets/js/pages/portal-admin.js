/* ============================================================
   中建数智平台 · 行政门户（数字化的行政管理 · Biz 实时数据）
   ============================================================ */
import { icon } from '../core/icons.js';
import * as UI from '../core/ui.js';
import * as C from '../core/charts.js';
import { Biz } from '../core/biz.js';
import { navigate } from '../core/router.js';
import { ensurePurchaseSeed } from '../modules/purchase.js';
import { ensureAdminSeed, rooms, freeRooms, availableVehicles, assetStats, moveAsset } from '../modules/admin.js';

const money = (n) => Number(n || 0).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const wan = (n) => (Number(n || 0) / 10000).toFixed(2);
const date = (v) => v ? String(v).slice(0, 10) : '--';
const today = () => new Date().toISOString().slice(0, 10);

function adminData() {
  const meetings = Biz.all('meetings').filter(m => m.status !== '已取消');
  const todayMeetings = meetings.filter(m => m.date === today());
  const vehicles = Biz.all('vehicles');
  const assets = Biz.all('assets');
  const visitors = Biz.all('visitors');
  const claims = Biz.all('expenseClaims');
  const budgets = Biz.all('budgets');
  const todayVisitors = visitors.filter(v => v.visitDate === today());
  const pendingBookings = vehicles.flatMap(v => (v.bookings || []).filter(b => b.status === '待审批').map(b => ({ ...b, plate: v.plate, model: v.model })));
  const repairing = assets.filter(a => a.status === '维修中');
  const needCheck = assets.filter(a => !a.lastCheckAt);
  const adminBudget = budgets.find(b => b.dept === '行政服务部') || budgets[0];
  const adminExpense = claims.filter(e => ['业务招待费', '办公用品', '差旅费'].includes(e.type)).reduce((s, e) => s + Number(e.amount || 0), 0);
  return { meetings, todayMeetings, vehicles, assets, visitors, claims, budgets, todayVisitors, pendingBookings, repairing, needCheck, adminBudget, adminExpense };
}

function profileUser() {
  const emp = Biz.all('employees').find(e => e.post === '行政专员') || Biz.all('employees')[0];
  return emp ? { name: emp.name, dept: emp.dept, post: emp.post } : { name: '郑晓峰', dept: '行政服务部', post: '行政专员' };
}

/* ---------------- 行政审批表 ---------------- */
function approveTable(tab) {
  const d = adminData();
  if (tab === 'car') {
    const rows = d.vehicles.flatMap(v => (v.bookings || []).map(b => ({ ...b, plate: v.plate, driver: v.driver })));
    return UI.table({
      className: 'adm-approve-table', rowKey: 'id', onRowClick: false,
      columns: [
        { title: '用车事由', render: b => `<span class="adm-link">${UI.esc(b.reason || '公务用车')}</span>` },
        { title: '车牌号', width: '120px', cellClass: 'mono', render: b => UI.esc(b.plate) },
        { title: '用车人', width: '110px', render: b => UI.esc(b.applicant || '--') },
        { title: '用车日期', width: '130px', cellClass: 'mono text-2', render: b => b.date },
        { title: '目的地', width: '180px', render: b => `<span class="td-ellipsis">${UI.esc(b.destination || '--')}</span>` },
        { title: '状态', width: '100px', render: b => UI.tag(b.status, b.status === '已审批' ? 'green' : b.status === '待审批' ? 'orange' : 'gray') }
      ],
      rows: rows.length ? rows : [],
      emptyText: '暂无用车预约记录'
    });
  }
  if (tab === 'reception') {
    return UI.table({
      className: 'adm-approve-table', rowKey: 'id', onRowClick: false,
      columns: [
        { title: '来访单位', render: v => `<span class="adm-link">${UI.esc(v.company || '--')}</span>` },
        { title: '来访人', width: '110px', render: v => UI.esc(v.name) },
        { title: '来访事由', width: '130px', render: v => UI.esc(v.purpose || '--') },
        { title: '被访人', width: '110px', render: v => UI.esc(v.host || '--') },
        { title: '来访日期', width: '130px', cellClass: 'mono text-2', render: v => v.visitDate },
        { title: '状态', width: '100px', render: v => UI.tag(v.status, v.status === '已完成' ? 'green' : v.status === '已到访' ? 'cyan' : 'blue') }
      ],
      rows: d.visitors.slice(0, 6), emptyText: '暂无接待记录'
    });
  }
  if (tab === 'asset') {
    const groups = {};
    d.assets.forEach(a => { groups[a.dept] = groups[a.dept] || { dept: a.dept, amount: 0, count: 0 }; groups[a.dept].amount += Number(a.value || 0); groups[a.dept].count += 1; });
    return UI.table({
      className: 'adm-asset-table', rowKey: 'dept', onRowClick: false,
      columns: [
        { title: '部门', render: g => `<span class="adm-asset-dept">${UI.esc(g.dept)}</span>` },
        { title: '资产总额', cellClass: 'cell-money', render: g => `${money(g.amount)}<span class="adm-unit"> 元</span>` },
        { title: '资产数量', width: '140px', cellClass: 'cell-center', render: g => `${g.count}<span class="adm-unit"> 件</span>` },
        { title: '操作', width: '150px', cellClass: 'cell-center', render: g => `<button class="btn btn-xs btn-primary" data-check-dept="${UI.esc(g.dept)}">发起盘点</button>` }
      ],
      rows: Object.values(groups)
    });
  }
  const rows = d.meetings.slice().sort((a, b) => `${b.date}${b.start}`.localeCompare(`${a.date}${a.start}`)).slice(0, 6);
  return UI.table({
    className: 'adm-approve-table', rowKey: 'id', onRowClick: false,
    columns: [
      { title: '会议名称', render: m => `<span class="adm-link">${UI.esc(m.title)}</span>` },
      { title: '会议类型', width: '130px', render: m => UI.esc(m.type || '现场会议') },
      { title: '会议室', width: '150px', render: m => UI.esc(m.room) },
      { title: '召集人', width: '110px', render: m => UI.esc(m.organizer || '--') },
      { title: '开始日期', width: '120px', cellClass: 'mono text-2', render: m => m.date },
      { title: '时间', width: '110px', cellClass: 'mono text-2', render: m => `${m.start}-${m.end}` }
    ],
    rows: rows.length ? rows : [],
    emptyText: '暂无会议预订记录'
  });
}

/* ---------------- 流程待办 ---------------- */
function flowRows(tab) {
  if (tab === 'pending') return Biz.myTasks('todo').slice(0, 6).map(t => ({ title: t.title, creator: t.initiator, date: date(t.createdAt), id: t.id, kind: 'task', category: t.category }));
  if (tab === 'done') return Biz.myTasks('done').slice(0, 6).map(t => ({ title: t.title, creator: t.initiator, date: date(t.doneAt || t.createdAt), id: t.id, kind: 'task' }));
  if (tab === 'finish') return Biz.myInstances().filter(i => i.status !== 'running').slice(0, 6).map(i => ({ title: i.title, creator: i.initiator, date: date(i.completedAt || i.startedAt), id: i.id, kind: 'inst', status: i.status }));
  return Biz.myInstances().slice(0, 6).map(i => ({ title: i.title, creator: i.initiator, date: date(i.startedAt), id: i.id, kind: 'inst', status: i.status }));
}

function flowTableHTML(tab) {
  const rows = flowRows(tab);
  if (!rows.length) return `<div class="adm-flow-empty">${UI.empty(tab === 'pending' ? '暂无待办流程' : '暂无相关流程记录', '审批完成后将自动归档')}</div>`;
  return `<div class="adm-flow-list">${rows.map((r, i) => `<div class="adm-flow-row" data-adm-flow="${i}">
    <div class="adm-flow-title" title="${UI.esc(r.title)}">${UI.esc(r.title)}</div>
    <div class="adm-flow-creator">${UI.esc(r.creator)}</div>
    <div class="adm-flow-date mono">${r.date}</div>
  </div>`).join('')}</div>`;
}

/* ---------------- 物资跟踪 ---------------- */
function assetTrackTable() {
  const groups = {};
  Biz.all('assets').forEach(a => { groups[a.dept] = groups[a.dept] || { dept: a.dept, amount: 0, count: 0 }; groups[a.dept].amount += Number(a.value || 0); groups[a.dept].count += 1; });
  return UI.table({
    className: 'adm-asset-table', rowKey: 'dept', onRowClick: false,
    columns: [
      { title: '部门', render: g => `<span class="adm-asset-dept">${UI.esc(g.dept)}</span>` },
      { title: '资产总额', cellClass: 'cell-money', render: g => `${money(g.amount)}<span class="adm-unit"> 元</span>` },
      { title: '资产数量', width: '140px', cellClass: 'cell-center', render: g => `${g.count}<span class="adm-unit"> 件</span>` },
      { title: '操作', width: '150px', cellClass: 'cell-center', render: g => `<button class="btn btn-xs btn-primary" data-check-dept="${UI.esc(g.dept)}">发起盘点</button>` }
    ],
    rows: Object.values(groups)
  });
}

/* ---------------- 右侧卡片 ---------------- */
function profileCard() {
  const u = profileUser();
  const d = adminData();
  const stat = assetStats(Biz);
  const free = freeRooms(Biz, today());
  const groups = [
    { label: '空闲情况', icon: 'chart-no-axes-combined', items: [[String(free.length), '空闲会议室'], [String(availableVehicles(Biz, today()).length), '空闲车辆']] },
    { label: '资产情况', icon: 'chart-line', items: [[`${wan(stat.value)}万元`, '固定资产总额'], [String(stat.count), '资产数量']] },
    { label: '接待情况', icon: 'receipt', items: [[`${d.todayVisitors.length}次`, '今日接待次数'], [`${wan(d.adminExpense)}万元`, '行政相关支出']] }
  ];
  return `<section class="adm-profile">
    <div class="adm-profile-hero">
      ${UI.avatar(u.name, 'lg')}
      <div class="adm-profile-main"><div class="adm-profile-name">${UI.esc(u.name)}</div><div class="adm-profile-role">${UI.esc(u.dept)} | ${UI.esc(u.post)}</div></div>
      <span class="adm-profile-badge">${icon('building-2', 58)}</span>
    </div>
    <div class="adm-groups">${groups.map(g => `<div class="adm-group">
      <div class="adm-group-icon">${icon(g.icon, 18)}</div>
      <div class="adm-group-main">
        <div class="adm-group-label">${g.label}</div>
        <div class="adm-group-cols">${g.items.map(([value, label]) => `<div class="adm-group-col"><div class="adm-group-val">${value}</div><div class="adm-group-sub">${label}</div></div>`).join('')}</div>
      </div>
    </div>`).join('')}</div>
  </section>`;
}

function warnCard() {
  const d = adminData();
  const groups = [
    { name: '用车待审批', count: d.pendingBookings.length, items: d.pendingBookings.slice(0, 2).map(b => `${b.plate} · ${b.destination}（${b.applicant}）`) },
    { name: '今日来访接待', count: d.todayVisitors.length, items: d.todayVisitors.slice(0, 2).map(v => `${v.company} ${v.name} · ${v.purpose}`) },
    { name: '资产维修中', count: d.repairing.length, items: d.repairing.slice(0, 2).map(a => `${a.name}（${a.code}）`) },
    { name: '资产待盘点', count: d.needCheck.length, items: d.needCheck.slice(0, 2).map(a => `${a.dept} · ${a.name}`) }
  ].filter(g => g.count > 0);
  const total = groups.reduce((s, g) => s + g.count, 0);
  return `<section class="card">
    <div class="card-head"><div class="card-title">预警提醒</div><div class="card-extra">${UI.refreshIcon()}</div></div>
    <div class="adm-warn-hero" data-warn-all>
      <div class="adm-warn-ico">${icon('triangle-alert', 20)}</div>
      <div class="adm-warn-main"><div class="adm-warn-name">行政提醒</div><div class="adm-warn-desc">${total ? '当前存在行政待办提醒' : '当前无行政风险提醒'}</div></div>
      <div class="adm-warn-total">${total}</div>
    </div>
    <div class="adm-warn-groups">${groups.length ? groups.map(g => `<div class="adm-warn-group">
      <div class="adm-warn-head" data-warn-group="${g.name}" data-warn-count="${g.count}"><span class="adm-warn-square"></span>${g.name}<span class="adm-warn-badge">${g.count}</span></div>
      ${g.items.map(it => `<div class="adm-warn-item" data-warn-item="${UI.esc(it)}"><i></i>${UI.esc(it)}</div>`).join('')}
    </div>`).join('') : '<div class="text-3 f12" style="padding:6px 0 12px">暂无待处理事项</div>'}</div>
  </section>`;
}

function assetUseCard() {
  const groups = {};
  Biz.all('assets').forEach(a => { groups[a.dept] = groups[a.dept] || { dept: a.dept, amount: 0, count: 0 }; groups[a.dept].amount += Number(a.value || 0); groups[a.dept].count += 1; });
  const total = Object.values(groups).reduce((s, g) => s + g.amount, 0) || 1;
  const list = Object.values(groups).sort((a, b) => b.amount - a.amount).slice(0, 4);
  return `<section class="card">
    <div class="card-head"><div class="card-title">部门资产分布</div><div class="card-extra">${UI.refreshIcon()}</div></div>
    <div class="adm-use-list">${list.map((u, i) => `<div class="adm-use-row">
      <div class="adm-use-main">
        <div class="adm-use-top"><span class="adm-use-dept">${UI.esc(u.dept)}</span><span class="adm-use-count">${u.count} 件 · ${wan(u.amount)} 万元</span></div>
        <div class="adm-use-progress">${UI.progress(Math.round(u.amount / total * 1000) / 10)}</div>
      </div>
      <button class="btn btn-xs" data-use-dept="${UI.esc(u.dept)}">领用申请</button>
    </div>`).join('')}</div>
  </section>`;
}

export default {
  render() {
    ensurePurchaseSeed(Biz);
    ensureAdminSeed(Biz);
    const d = adminData();
    const chips = [`今日会议 ${d.todayMeetings.length} 场`, `空闲会议室 ${freeRooms(Biz, today()).length} 间`, `资产 ${wan(assetStats(Biz).value)} 万元`];
    return `<div class="page portal-page admin-page">
      <div class="grid-main-side">
        <div class="portal-stack">
          <div class="portal-banner admin">
            <div class="banner-copy">
              <div class="banner-eyebrow">ADMINISTRATION OPERATION</div>
              <div class="banner-title">数字化的行政管理</div>
              <div class="banner-desc">行政审批 · 会议用车 · 物资跟踪 · 来访接待，一站式行政服务支撑集团高效运营</div>
            </div>
            <div class="banner-art">
              <div class="art-ring"></div>
              ${icon('building-2', 92, 'art-icon-big')}
              <div class="art-chips">${chips.map(c => `<span class="art-chip">${c}</span>`).join('')}</div>
            </div>
          </div>

          <section class="card adm-approve-card">
            <div class="widget-head-tabs">
              <div class="card-title">行政审批</div>
              <div class="tabs" id="admApproveTabs">
                <div class="tab active" data-adm-tab="meeting">会议审批</div>
                <div class="tab" data-adm-tab="car">用车审批</div>
                <div class="tab" data-adm-tab="reception">接待审批</div>
                <div class="tab" data-adm-tab="asset">资产领用</div>
              </div>
              <div class="card-extra">${UI.refreshIcon()}<span class="more-link" data-more="approve">MORE ${icon('chevron-right', 12)}</span></div>
            </div>
            <div id="admApproveBody">${approveTable('meeting')}</div>
          </section>

          <section class="card adm-flow-card">
            <div class="widget-head-tabs">
              <div class="card-title">流程待办</div>
              <div class="tabs" id="admFlowTabs">
                <div class="tab active" data-flow-tab="pending">待办事宜</div>
                <div class="tab" data-flow-tab="done">已办事宜</div>
                <div class="tab" data-flow-tab="finish">办结事宜</div>
                <div class="tab" data-flow-tab="mine">我的请求</div>
              </div>
              <div class="card-extra">${UI.refreshIcon()}<span class="more-link" data-more="flow">MORE ${icon('chevron-right', 12)}</span></div>
            </div>
            <div id="admFlowBody">${flowTableHTML('pending')}</div>
          </section>

          <section class="card">
            <div class="card-head">
              <div class="card-title">物资跟踪</div>
              <div class="card-extra"><span class="adm-tip">共 ${Biz.all('assets').length} 件资产在册</span>${UI.refreshIcon()}<span class="more-link" data-more="asset">MORE ${icon('chevron-right', 12)}</span></div>
            </div>
            <div id="admAssetBody">${assetTrackTable()}</div>
          </section>

          <div class="grid-2">
            <section class="card">
              <div class="card-head"><div class="card-title">行政费用构成</div><div class="card-extra"><span class="tag tag-blue">费用报销口径</span></div></div>
              <div class="card-body tight"><div class="chart sm" data-echart="admExpense"></div></div>
            </section>
            <section class="card">
              <div class="card-head"><div class="card-title">会议室使用率</div><div class="card-extra"><span class="chart-legend"><span class="legend-item"><i style="background:#2f7fe0"></i>已预订场次</span></span></div></div>
              <div class="card-body tight"><div class="chart sm" data-echart="admMeetingRate"></div></div>
            </section>
          </div>
        </div>

        <div class="portal-stack">
          ${profileCard()}
          ${warnCard()}
          ${assetUseCard()}
        </div>
      </div>
    </div>`;
  },

  mount(ctx) {
    const root = document.querySelector('.admin-page');
    if (!root) return;
    const boundDepts = new Set();

    /* ---- 行政审批页签 ---- */
    const bindApproveActions = () => {
      root.querySelectorAll('#admApproveBody [data-check-dept]').forEach(btn => btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const dept = btn.dataset.checkDept;
        startCheck(dept);
      }));
    };
    const startCheck = (dept) => {
      UI.confirm({
        title: '发起资产盘点',
        text: `确认对「${dept}」发起资产盘点？盘点将覆盖该部门全部在册资产，并写入台账与审计记录。`,
        okText: '发起盘点',
        onOk() {
          const list = Biz.all('assets').filter(a => a.dept === dept);
          list.forEach(a => moveAsset(Biz, a.id, '盘点', { note: `门户发起部门盘点：${dept}` }));
          boundDepts.add(dept);
          Biz.notify({ type: '行政', title: `资产盘点完成：${dept}`, detail: `共盘点 ${list.length} 件资产`, link: '/admin/facility' });
          UI.toast(`已完成「${dept}」${list.length} 件资产盘点`);
          ctx.refresh();
        }
      });
    };
    root.querySelectorAll('[data-adm-tab]').forEach(tab => tab.addEventListener('click', () => {
      root.querySelectorAll('[data-adm-tab]').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      root.querySelector('#admApproveBody').innerHTML = approveTable(tab.dataset.admTab);
      bindApproveActions();
      ctx.toast(`已切换至「${tab.textContent.trim()}」`);
    }));
    bindApproveActions();
    root.querySelectorAll('#admAssetBody [data-check-dept]').forEach(btn => btn.addEventListener('click', () => startCheck(btn.dataset.checkDept)));

    /* ---- 流程待办 ---- */
    let currentTab = 'pending';
    let currentRows = flowRows(currentTab);
    const bindFlow = () => {
      root.querySelectorAll('[data-adm-flow]').forEach(row => row.addEventListener('click', () => {
        const r = currentRows[Number(row.dataset.admFlow)];
        if (!r) return;
        if (r.kind === 'task') navigate('/workflow/task/' + r.id);
        else {
          const inst = Biz.instance(r.id);
          if (inst) navigate('/workflow');
        }
      }));
    };
    bindFlow();
    root.querySelectorAll('[data-flow-tab]').forEach(tab => tab.addEventListener('click', () => {
      root.querySelectorAll('[data-flow-tab]').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      currentTab = tab.dataset.flowTab;
      currentRows = flowRows(currentTab);
      root.querySelector('#admFlowBody').innerHTML = flowTableHTML(currentTab);
      bindFlow();
      ctx.toast(`已切换至「${tab.textContent.trim()}」`);
    }));

    /* ---- 预警提醒 / 部门资产 ---- */
    root.querySelector('[data-warn-all]')?.addEventListener('click', () => {
      const d = adminData();
      const total = d.pendingBookings.length + d.todayVisitors.length + d.repairing.length + d.needCheck.length;
      ctx.modal({
        title: '行政预警清单', size: 'sm',
        body: `<div class="adm-warn-summary"><span>当前存在行政提醒 <b>${total}</b> 条</span><span class="text-3 f12">建议当日处理</span></div>
          <div class="timeline">
            ${d.pendingBookings.map(b => `<div class="timeline-item active"><span class="timeline-dot"></span><div class="timeline-title">用车待审批：${b.plate} · ${b.destination}</div><div class="timeline-meta">申请人 ${b.applicant} · ${b.date}</div></div>`).join('')}
            ${d.todayVisitors.map(v => `<div class="timeline-item done"><span class="timeline-dot"></span><div class="timeline-title">今日来访：${v.company} ${v.name}</div><div class="timeline-meta">被访人 ${v.host} · ${v.visitDate}</div></div>`).join('')}
            ${d.repairing.map(a => `<div class="timeline-item done"><span class="timeline-dot"></span><div class="timeline-title">资产维修中：${a.name}</div><div class="timeline-meta">${a.dept} · ${a.code}</div></div>`).join('')}
          </div>`,
        foot: `<button class="btn" data-close>关闭</button><button class="btn btn-primary" data-goto>进入行政资源</button>`,
        onMount(el, close) { el.querySelector('[data-goto]').addEventListener('click', () => { close(); navigate('/admin/facility'); }); }
      });
    });
    root.querySelectorAll('[data-warn-group]').forEach(el => el.addEventListener('click', () => {
      const items = [...el.parentElement.querySelectorAll('.adm-warn-item')].map(it => it.textContent);
      ctx.modal({
        title: `${el.dataset.warnGroup} · 共 ${el.dataset.warnCount} 条`, size: 'sm',
        body: `<div class="timeline">${items.map((it, i) => `<div class="timeline-item ${i === 0 ? 'active' : 'done'}"><span class="timeline-dot"></span><div class="timeline-title">${it}</div><div class="timeline-meta">系统自动提醒 · 请及时处理</div></div>`).join('') || '<div class="text-3 f12">暂无明细</div>'}</div>`,
        foot: `<button class="btn" data-close>关闭</button>`
      });
    }));
    root.querySelectorAll('[data-warn-item]').forEach(el => el.addEventListener('click', (e) => { e.stopPropagation(); ctx.toast(el.dataset.warnItem); }));
    root.querySelectorAll('[data-use-dept]').forEach(el => el.addEventListener('click', () => navigate('/admin/facility?tab=asset')));

    /* ---- 通用 ---- */
    const MORE = { approve: () => navigate('/admin/facility?tab=room'), flow: () => navigate('/workflow'), asset: () => navigate('/admin/facility?tab=asset') };
    root.querySelectorAll('[data-more]').forEach(el => el.addEventListener('click', () => { const fn = MORE[el.dataset.more]; if (fn) fn(); }));
    root.querySelectorAll('[data-refresh]').forEach(el => el.addEventListener('click', () => { el.classList.add('spin'); setTimeout(() => el.classList.remove('spin'), 600); ctx.toast('行政数据已刷新'); }));

    /* ---- 图表：真实费用构成与会议室使用 ---- */
    const claims = Biz.all('expenseClaims');
    const typeMap = {};
    claims.forEach(e => { typeMap[e.type || '其他'] = (typeMap[e.type || '其他'] || 0) + Number(e.amount || 0); });
    C.render('admExpense', C.donut({
      data: Object.entries(typeMap).map(([name, value]) => ({ name, value: Math.round(value / 1000) })),
      centerText: wan(claims.reduce((s, e) => s + Number(e.amount || 0), 0)),
      centerSub: '费用报销（万元）', radius: ['56%', '78%'], legendRight: true
    }));
    const roomMap = {};
    Biz.all('meetings').filter(m => m.status !== '已取消').forEach(m => { roomMap[m.room] = (roomMap[m.room] || 0) + 1; });
    C.render('admMeetingRate', C.bar({
      categories: Object.keys(roomMap),
      series: [{ name: '已预订场次', data: Object.values(roomMap), color: '#3f8cf2' }],
      showLegend: false, barWidth: 18
    }));
  }
};
