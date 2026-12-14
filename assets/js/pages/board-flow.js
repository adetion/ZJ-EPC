/* ============================================================
   中建数智平台 · 流程看板（流程效率 / 待办排行 / 超时预警 / 流程分类）
   —— 数据来源：业务中台 Biz 流程引擎（workflow.instances / tasks / defs）
   ============================================================ */
import { icon } from '../core/icons.js';
import * as UI from '../core/ui.js';
import * as C from '../core/charts.js';
import { Biz } from '../core/biz.js';
import { navigate } from '../core/router.js';

const TABS = [
  { key: 'efficiency', label: '流程效率', icon: 'gauge' },
  { key: 'ranking', label: '待办排行', icon: 'trophy' },
  { key: 'overdue', label: '超时预警', icon: 'alarm-clock' },
  { key: 'category', label: '流程分类', icon: 'pie-chart' }
];
const STATUS_META = {
  running: { label: '审批中', type: 'blue' }, approved: { label: '已办结', type: 'green' },
  rejected: { label: '已驳回', type: 'red' }, withdrawn: { label: '已撤回', type: 'gray' }
};
const CAT_TYPE = {
  '市场审批': 'cyan', '销售审批': 'gold', '合同审批': 'green', '项目审批': 'teal', '采购审批': 'orange',
  '客服审批': 'purple', '人事审批': 'blue', '财务审批': 'cyan', '行政审批': 'gold'
};

/* ---------------- 工具 ---------------- */
const esc = UI.esc;
const me = () => Biz.currentUser().name;
const asDate = (v) => (v instanceof Date ? v : new Date(v));
const fmtDT = (v) => (v ? UI.fmtDate(asDate(v), 'YYYY-MM-DD HH:mm') : '--');
const fmtD = (v) => (v ? UI.fmtDate(asDate(v), 'YYYY-MM-DD') : '--');
const today = () => UI.fmtDate(new Date(), 'YYYY-MM-DD');
const insts = () => Biz.instances({ pageSize: 99999 }).rows;
const tasks = () => Biz.db.workflow.tasks.slice();
const defs = () => Biz.flowDefs;
const pendingTasks = () => tasks().filter(t => t.status === 'pending');
const isOverdue = (t) => !!(t.dueAt && new Date(t.dueAt).getTime() < Date.now());
const remainHours = (t) => (t.dueAt ? (new Date(t.dueAt).getTime() - Date.now()) / 3600000 : 0);
function durText(ms) {
  if (!ms || ms < 0) return '--';
  const d = Math.floor(ms / 86400000);
  const h = Math.floor((ms % 86400000) / 3600000);
  const m = Math.round((ms % 3600000) / 60000);
  if (d > 30) return '30天+';
  if (d > 0) return `${d}天${h}小时`;
  if (h > 0) return `${h}小时${m}分`;
  return `${Math.max(1, m)}分钟`;
}
function avgHours(list) {
  const done = list.filter(i => i.completedAt);
  if (!done.length) return 0;
  return done.reduce((s, i) => s + (new Date(i.completedAt) - new Date(i.startedAt)) / 3600000, 0) / done.length;
}
function monthKeys(n = 6) {
  const out = [];
  const now = new Date();
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    out.push({ key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, label: `${d.getMonth() + 1}月` });
  }
  return out;
}
function defStats() {
  const list = insts();
  return defs().map(d => {
    const rows = list.filter(i => i.flowKey === d.key);
    const done = rows.filter(i => i.completedAt);
    const running = rows.filter(i => i.status === 'running').length;
    const approved = rows.filter(i => i.status === 'approved').length;
    const rejected = rows.filter(i => i.status === 'rejected').length;
    return {
      key: d.key, name: d.name, category: d.category, owner: d.owner,
      total: rows.length, running, approved, rejected, done: done.length,
      avg: avgHours(rows), rate: rows.length ? Math.round(approved / rows.length * 100) : 0
    };
  }).sort((a, b) => b.total - a.total || b.avg - a.avg);
}
function categoryStats() {
  const list = insts();
  const cats = [...new Set(defs().map(d => d.category))];
  return cats.map(c => {
    const rows = list.filter(i => i.category === c);
    return {
      category: c, total: rows.length,
      running: rows.filter(i => i.status === 'running').length,
      approved: rows.filter(i => i.status === 'approved').length,
      rejected: rows.filter(i => i.status === 'rejected').length,
      avg: avgHours(rows)
    };
  }).sort((a, b) => b.total - a.total);
}
function personRank() {
  const map = new Map();
  pendingTasks().forEach(t => {
    const rec = map.get(t.assignee) || { name: t.assignee, total: 0, overdue: 0, urgent: 0, cat: new Set(), oldest: null, tasks: [] };
    rec.total += 1;
    if (isOverdue(t)) rec.overdue += 1;
    if (remainHours(t) < 4) rec.urgent += 1;
    rec.cat.add(t.category);
    if (!rec.oldest || new Date(t.createdAt) < new Date(rec.oldest)) rec.oldest = t.createdAt;
    rec.tasks.push(t);
    map.set(t.assignee, rec);
  });
  return [...map.values()].sort((a, b) => b.total - a.total).slice(0, 20);
}

/* ---------------- KPI ---------------- */
function kpiHTML() {
  const list = insts();
  const fs = Biz.flowStats();
  const completed = list.filter(i => i.completedAt);
  const doneToday = list.filter(i => (i.completedAt || '').slice(0, 10) === today()).length;
  const overdue = pendingTasks().filter(isOverdue).length;
  const autoRate = completed.length ? Math.round(list.filter(i => i.status === 'approved').length / completed.length * 100) : 0;
  const avgMs = completed.length ? completed.reduce((sum, i) => sum + (new Date(i.completedAt) - new Date(i.startedAt)), 0) / completed.length : 0;
  const cards = [
    { label: '流程定义', value: defs().length, unit: '个', icon: 'git-branch', color: 'blue', sub: `覆盖 ${new Set(defs().map(d => d.category)).size} 类业务流程` },
    { label: '在办流程', value: fs.running, unit: '个', icon: 'activity', color: 'cyan', sub: `待处理任务 ${fs.pending} 条` },
    { label: '今日办结', value: doneToday, unit: '个', icon: 'check-check', color: 'green', sub: `累计办结 ${fs.approved} 个` },
    { label: '超时预警', value: overdue, unit: '条', icon: 'alarm-clock', color: 'red', sub: overdue ? '请及时处理超时任务' : '当前无超时任务' },
    { label: '平均处理时长', value: avgMs ? durText(avgMs) : '--', unit: '', icon: 'timer', color: 'orange', sub: `基于 ${completed.length} 个已办结实例` },
    { label: '自动化办结率', value: autoRate, unit: '%', icon: 'gauge', color: 'purple', sub: '审批通过自动归档占比' }
  ];
  return `<div class="cf-stats docs-kpis">${cards.map(c => `<div class="cf-stat docs-kpi ${c.color}">
    <div class="cf-stat-label">${icon(c.icon, 14)} ${c.label}</div>
    <div class="cf-stat-value">${c.value}<span>${c.unit}</span></div>
    <div class="cf-stat-sub">${c.sub}</div></div>`).join('')}</div>`;
}

/* ---------------- 流程效率 ---------------- */
function efficiencyHTML() {
  const catRows = categoryStats();
  const stats = defStats();
  return `<div class="bf-grid">
    <section class="card"><div class="card-head"><div class="card-title">各流程类型平均耗时</div><div class="card-extra"><span class="chart-legend"><span class="legend-item"><i style="background:#2f7fe0"></i>平均耗时（小时）</span></span></div></div>
      <div class="card-body tight"><div class="chart sm" data-bf-chart="avgByCat"></div></div></section>
    <section class="card"><div class="card-head"><div class="card-title">近 6 个月流程发起 / 办结趋势</div><div class="card-extra"><span class="tag tag-blue">实时统计</span></div></div>
      <div class="card-body tight"><div class="chart sm" data-bf-chart="trend"></div></div></section>
  </div>
  <section class="card">
    <div class="card-head"><div class="card-title">流程定义效率排行</div><div class="card-extra"><span class="text-3 f12">按实例数排序 · 点击行查看流程监控</span></div></div>
    <div class="table-wrap"><table class="data-table docs-table">
      <thead><tr><th>流程定义</th><th style="width:100px">分类</th><th style="width:120px">归属部门</th><th style="width:90px;text-align:right">实例数</th><th style="width:80px;text-align:right">在办</th><th style="width:90px;text-align:right">已办结</th><th style="width:90px;text-align:right">已驳回</th><th style="width:110px;text-align:right">平均耗时</th><th style="width:170px">办结率</th></tr></thead>
      <tbody>${stats.slice(0, 12).map(s => `<tr data-bf-def="${esc(s.key)}">
        <td><div class="docs-title">${esc(s.name)}</div><div class="docs-sub">${esc(s.key)}</div></td>
        <td>${UI.tag(s.category, CAT_TYPE[s.category] || 'blue')}</td>
        <td class="text-2">${esc(s.owner || '--')}</td>
        <td class="cell-money">${s.total}</td><td class="cell-money">${s.running}</td><td class="cell-money">${s.approved}</td><td class="cell-money">${s.rejected}</td>
        <td class="cell-money">${s.avg ? durText(s.avg * 3600000) : '--'}</td>
        <td>${UI.progressRow(s.rate)}</td>
      </tr>`).join('') || `<tr><td colspan="9">${UI.empty('暂无流程数据', '发起流程后这里会展示流程效率', 'git-branch')}</td></tr>`}</tbody>
    </table></div>
  </section>`;
}

/* ---------------- 待办排行 ---------------- */
function rankingHTML() {
  const ranks = personRank();
  const total = ranks.reduce((s, r) => s + r.total, 0);
  return `<div class="bf-grid">
    <section class="card"><div class="card-head"><div class="card-title">人员待办排行 TOP8</div><div class="card-extra"><span class="text-3 f12">待处理 ${total} 条</span></div></div>
      <div class="card-body tight"><div class="chart sm" data-bf-chart="rank"></div></div></section>
    <section class="card"><div class="card-head"><div class="card-title">待办压力分布</div><div class="card-extra"><span class="chart-legend"><span class="legend-item"><i style="background:#e4555f"></i>超时</span><span class="legend-item"><i style="background:#f2a93b"></i>加急</span><span class="legend-item"><i style="background:#2f7fe0"></i>正常</span></span></div></div>
      <div class="card-body tight"><div class="chart sm" data-bf-chart="pressure"></div></div></section>
  </div>
  <section class="card">
    <div class="card-head"><div class="card-title">待办责任人排行</div><div class="card-extra"><span class="text-3 f12">点击行查看该成员待办明细</span></div></div>
    <div class="table-wrap"><table class="data-table docs-table">
      <thead><tr><th style="width:60px">排名</th><th>处理人</th><th style="width:110px;text-align:right">待处理</th><th style="width:100px;text-align:right">超时</th><th style="width:100px;text-align:right">临近超时</th><th style="width:150px">涉及流程类型</th><th style="width:130px">最早待办</th><th style="width:120px">操作</th></tr></thead>
      <tbody>${ranks.slice(0, 10).map((r, i) => `<tr data-bf-person="${esc(r.name)}">
        <td><span class="bf-rank ${i < 3 ? 'top' : ''}">${i + 1}</span></td>
        <td>${UI.avatar(r.name, 'sm')} <span style="margin-left:6px">${esc(r.name)}</span>${r.name === me() ? '<span class="tag tag-blue" style="margin-left:6px">我</span>' : ''}</td>
        <td class="cell-money">${r.total}</td>
        <td class="cell-money ${r.overdue ? 'text-red' : ''}">${r.overdue}</td>
        <td class="cell-money ${r.urgent ? 'text-gold' : ''}">${r.urgent}</td>
        <td class="text-2 f12">${[...r.cat].slice(0, 3).map(c => esc(c)).join('、')}</td>
        <td class="mono text-2">${esc(UI.fmtDate(asDate(r.oldest), 'MM-DD HH:mm'))}</td>
        <td><button class="btn btn-ghost btn-xs" data-bf-act="person" data-person="${esc(r.name)}">${icon('eye', 12)} 明细</button></td>
      </tr>`).join('') || `<tr><td colspan="8">${UI.empty('暂无待办任务', '所有流程任务均已处理完成', 'check-circle')}</td></tr>`}</tbody>
    </table></div>
  </section>`;
}

/* ---------------- 超时预警 ---------------- */
function overdueHTML() {
  const list = pendingTasks();
  const overdue = list.filter(isOverdue).sort((a, b) => new Date(a.dueAt) - new Date(b.dueAt));
  const soon = list.filter(t => !isOverdue(t) && remainHours(t) < 4).sort((a, b) => new Date(a.dueAt) - new Date(b.dueAt));
  const byCat = [...new Set(overdue.map(t => t.category))].map(c => ({ name: c, value: overdue.filter(t => t.category === c).length }));
  return `<div class="bf-grid bf-grid-3">
    ${[
      { label: '超时任务', value: overdue.length, cls: 'red', icon: 'alarm-clock', sub: '已超过承诺处理时限' },
      { label: '临近超时', value: soon.length, cls: 'orange', icon: 'timer', sub: '4 小时内到期' },
      { label: '全部待办', value: list.length, cls: 'blue', icon: 'clipboard-list', sub: `涉及 ${personRank().length} 位处理人` }
    ].map(c => `<div class="cf-stat docs-kpi ${c.cls}">
      <div class="cf-stat-label">${icon(c.icon, 14)} ${c.label}</div>
      <div class="cf-stat-value">${c.value}<span>条</span></div>
      <div class="cf-stat-sub">${c.sub}</div></div>`).join('')}
  </div>
  <div class="bf-grid">
    <section class="card"><div class="card-head"><div class="card-title">超时任务分类分布</div><div class="card-extra"><span class="tag tag-red">需优先处理</span></div></div>
      <div class="card-body tight"><div class="chart sm" data-bf-chart="overdueCat"></div></div></section>
    <section class="card"><div class="card-head"><div class="card-title">处理人超时排名</div><div class="card-extra"><span class="text-3 f12">按超时任务数排序</span></div></div>
      <div class="card-body tight"><div class="chart sm" data-bf-chart="overduePerson"></div></div></section>
  </div>
  <section class="card">
    <div class="card-head"><div class="card-title">超时任务清单</div><div class="card-extra"><span class="text-3 f12">共 ${overdue.length} 条 · 点击办理进入流程详情</span></div></div>
    <div class="table-wrap"><table class="data-table docs-table">
      <thead><tr><th>流程标题</th><th style="width:100px">分类</th><th style="width:130px">当前节点</th><th style="width:100px">处理人</th><th style="width:120px">发起人</th><th style="width:130px">应处理时间</th><th style="width:120px">超时时长</th><th style="width:110px">操作</th></tr></thead>
      <tbody>${overdue.slice(0, 20).map(t => `<tr data-bf-task="${esc(t.id)}">
        <td><div class="docs-title">${esc(t.title)}</div><div class="docs-sub">${esc(t.instanceId)}</div></td>
        <td>${UI.tag(t.category, CAT_TYPE[t.category] || 'blue')}</td>
        <td>${UI.tag(t.nodeName, 'orange')}</td>
        <td>${UI.avatar(t.assignee, 'sm')} ${esc(t.assignee)}</td>
        <td class="text-2">${esc(t.initiator || '--')}</td>
        <td class="mono text-2">${fmtDT(t.dueAt)}</td>
        <td class="text-red">${durText(Date.now() - new Date(t.dueAt).getTime())}</td>
        <td><button class="btn btn-primary btn-xs" data-bf-act="handle" data-task="${esc(t.id)}">${icon('pen-line', 12)} 办理</button></td>
      </tr>`).join('') || `<tr><td colspan="8">${UI.empty('暂无超时任务', '当前所有待办均在承诺时限内', 'check-circle')}</td></tr>`}</tbody>
    </table></div>
  </section>
  ${soon.length ? `<section class="card">
    <div class="card-head"><div class="card-title">临近超时任务（4 小时内）</div><div class="card-extra"><span class="tag tag-gold">请提前处理</span></div></div>
    <div class="table-wrap"><table class="data-table lite-table">
      <thead><tr><th>流程标题</th><th style="width:110px">分类</th><th style="width:140px">当前节点</th><th style="width:100px">处理人</th><th style="width:130px">应处理时间</th><th style="width:110px">剩余</th></tr></thead>
      <tbody>${soon.slice(0, 10).map(t => `<tr data-bf-task="${esc(t.id)}">
        <td>${esc(t.title)}</td><td>${UI.tag(t.category, 'blue')}</td><td>${esc(t.nodeName)}</td><td>${esc(t.assignee)}</td>
        <td class="mono text-2">${fmtDT(t.dueAt)}</td><td class="text-gold">${durText(new Date(t.dueAt).getTime() - Date.now())}</td>
      </tr>`).join('')}</tbody>
    </table></div>
  </section>` : ''}`;
}

/* ---------------- 流程分类 ---------------- */
function categoryHTML() {
  const cats = categoryStats();
  return `<div class="bf-grid">
    <section class="card"><div class="card-head"><div class="card-title">流程分类分布</div><div class="card-extra"><span class="text-3 f12">共 ${cats.reduce((s, c) => s + c.total, 0)} 个实例</span></div></div>
      <div class="card-body tight"><div class="chart sm" data-bf-chart="catDonut"></div></div></section>
    <section class="card"><div class="card-head"><div class="card-title">各分类在办 / 办结对比</div><div class="card-extra"><span class="chart-legend"><span class="legend-item"><i style="background:#2f7fe0"></i>在办</span><span class="legend-item"><i style="background:#22b573"></i>已办结</span><span class="legend-item"><i style="background:#e4555f"></i>已驳回</span></span></div></div>
      <div class="card-body tight"><div class="chart sm" data-bf-chart="catStack"></div></div></section>
  </div>
  <section class="card">
    <div class="card-head"><div class="card-title">分类运行统计</div><div class="card-extra"><span class="text-3 f12">按流程分类聚合实例数据</span></div></div>
    <div class="table-wrap"><table class="data-table docs-table">
      <thead><tr><th>流程分类</th><th style="width:90px;text-align:right">实例数</th><th style="width:80px;text-align:right">在办</th><th style="width:90px;text-align:right">已办结</th><th style="width:90px;text-align:right">已驳回</th><th style="width:120px;text-align:right">平均耗时</th><th style="width:160px">办结率</th><th style="width:130px">操作</th></tr></thead>
      <tbody>${cats.map(c => `<tr data-bf-cat="${esc(c.category)}">
        <td>${UI.tag(c.category, CAT_TYPE[c.category] || 'blue')}</td>
        <td class="cell-money">${c.total}</td><td class="cell-money">${c.running}</td><td class="cell-money">${c.approved}</td><td class="cell-money">${c.rejected}</td>
        <td class="cell-money">${c.avg ? durText(c.avg * 3600000) : '--'}</td>
        <td>${UI.progressRow(c.total ? Math.round(c.approved / c.total * 100) : 0)}</td>
        <td><button class="btn btn-ghost btn-xs" data-bf-act="cat" data-cat="${esc(c.category)}">${icon('eye', 12)} 查看实例</button></td>
      </tr>`).join('') || `<tr><td colspan="8">${UI.empty('暂无分类数据', '流程发起后将按分类统计', 'pie-chart')}</td></tr>`}</tbody>
    </table></div>
  </section>`;
}

/* ---------------- 页面 ---------------- */
function render(ctx = {}) {
  const tab = TABS.some(t => t.key === ctx.query?.tab) ? ctx.query.tab : 'efficiency';
  return `<div class="page docs-page bf-page">
    <div class="page-head">
      <div><div class="page-title">流程看板</div>
        <div class="page-desc">流程效率、待办压力、超时预警与分类分布，数据实时来自流程引擎实例与任务</div></div>
      <div class="spacer"></div>
      <button class="btn" data-bf-go="workflow">${icon('git-branch', 14)} 流程中心</button>
      <button class="btn" data-bf-go="monitor">${icon('activity', 14)} 流程监控</button>
    </div>
    <div id="bfKpis">${kpiHTML()}</div>
    <section class="card docs-main-card">
      <div class="widget-head-tabs">
        <div class="card-title">流程运营</div>
        <div class="tabs" id="bfTabs">${TABS.map(t => `<div class="tab ${tab === t.key ? 'active' : ''}" data-bf-tab="${t.key}">${t.label}</div>`).join('')}</div>
        <div class="card-extra"><span class="icon-refresh" data-bf-refresh title="刷新">${icon('refresh-cw', 13)}</span></div>
      </div>
      <div id="bfBody"></div>
    </section>
  </div>`;
}

let chartNodes = [];
function mount(ctx) {
  const root = document.querySelector('.bf-page');
  if (!root) return;
  let state = TABS.some(t => t.key === ctx.query?.tab) ? ctx.query.tab : 'efficiency';
  const body = root.querySelector('#bfBody');
  const tabsBox = root.querySelector('#bfTabs');
  const kpis = root.querySelector('#bfKpis');

  const disposeCharts = () => { chartNodes.forEach(n => { try { C.dispose(n); } catch (e) { /* ignore */ } }); chartNodes = []; };
  const drawCharts = () => {
    disposeCharts();
    const instsList = insts();
    if (state === 'efficiency') {
      const catNode = body.querySelector('[data-bf-chart="avgByCat"]');
      const trendNode = body.querySelector('[data-bf-chart="trend"]');
      if (!catNode || !trendNode) return;
      chartNodes = [catNode, trendNode];
      const cats = categoryStats();
      C.render(catNode, C.bar({ categories: cats.map(c => c.category.replace('审批', '')), series: [{ name: '平均耗时', data: cats.map(c => +c.avg.toFixed(1)) }], yName: '小时' }));
      const months = monthKeys(6);
      C.render(trendNode, C.line({
        categories: months.map(m => m.label),
        series: [
          { name: '发起量', data: months.map(m => instsList.filter(i => (i.startedAt || '').slice(0, 7) === m.key).length), area: true },
          { name: '办结量', data: months.map(m => instsList.filter(i => (i.completedAt || '').slice(0, 7) === m.key).length), color: '#22b573' }
        ], showLegend: true
      }));
    } else if (state === 'ranking') {
      const rankNode = body.querySelector('[data-bf-chart="rank"]');
      const pressureNode = body.querySelector('[data-bf-chart="pressure"]');
      if (!rankNode || !pressureNode) return;
      chartNodes = [rankNode, pressureNode];
      const ranks = personRank().slice(0, 8);
      C.render(rankNode, C.horizontalRank({ data: ranks.map(r => ({ name: r.name, value: r.total })).reverse() }));
      C.render(pressureNode, C.bar({
        categories: ranks.map(r => r.name),
        series: [
          { name: '超时', data: ranks.map(r => r.overdue), color: '#e4555f' },
          { name: '加急', data: ranks.map(r => r.urgent), color: '#f2a93b' },
          { name: '正常', data: ranks.map(r => Math.max(0, r.total - r.overdue - r.urgent)), color: '#2f7fe0' }
        ], stacked: true, showLegend: false
      }));
    } else if (state === 'overdue') {
      const catNode = body.querySelector('[data-bf-chart="overdueCat"]');
      const personNode = body.querySelector('[data-bf-chart="overduePerson"]');
      if (!catNode || !personNode) return;
      chartNodes = [catNode, personNode];
      const overdue = pendingTasks().filter(isOverdue);
      const byCat = [...new Set(overdue.map(t => t.category))].map(c => ({ name: c, value: overdue.filter(t => t.category === c).length }));
      C.render(catNode, C.donut({ data: byCat, centerText: String(overdue.length), centerSub: '条超时', showLegend: true }));
      const byPerson = [...new Set(overdue.map(t => t.assignee))].map(p => ({ name: p, value: overdue.filter(t => t.assignee === p).length }));
      C.render(personNode, C.horizontalRank({ data: byPerson, color: '#e4555f' }));
    } else if (state === 'category') {
      const donutNode = body.querySelector('[data-bf-chart="catDonut"]');
      const stackNode = body.querySelector('[data-bf-chart="catStack"]');
      if (!donutNode || !stackNode) return;
      chartNodes = [donutNode, stackNode];
      const cats = categoryStats();
      C.render(donutNode, C.donut({ data: cats.map(c => ({ name: c.category, value: c.total })), centerText: String(cats.reduce((s, c) => s + c.total, 0)), centerSub: '个实例', showLegend: true }));
      C.render(stackNode, C.bar({
        categories: cats.map(c => c.category.replace('审批', '')),
        series: [
          { name: '在办', data: cats.map(c => c.running) },
          { name: '已办结', data: cats.map(c => c.approved), color: '#22b573' },
          { name: '已驳回', data: cats.map(c => c.rejected), color: '#e4555f' }
        ], stacked: true, showLegend: false
      }));
    }
  };
  const renderPage = () => {
    kpis.innerHTML = kpiHTML();
    body.innerHTML = state === 'efficiency' ? efficiencyHTML()
      : state === 'ranking' ? rankingHTML()
        : state === 'overdue' ? overdueHTML()
          : categoryHTML();
    tabsBox.querySelectorAll('[data-bf-tab]').forEach(t => t.classList.toggle('active', t.dataset.bfTab === state));
    drawCharts();
  };
  tabsBox.addEventListener('click', (e) => {
    const tab = e.target.closest('[data-bf-tab]');
    if (!tab || tab.dataset.bfTab === state) return;
    state = tab.dataset.bfTab;
    renderPage();
  });
  root.querySelector('[data-bf-refresh]')?.addEventListener('click', () => { renderPage(); UI.toast('流程看板数据已刷新'); });
  root.querySelectorAll('[data-bf-go]').forEach(btn => btn.addEventListener('click', () => {
    if (btn.dataset.bfGo === 'monitor') navigate('/workflow?tab=monitor');
    else navigate('/workflow');
  }));
  body.addEventListener('click', (e) => {
    const act = e.target.closest('[data-bf-act]');
    if (act) {
      if (act.dataset.bfAct === 'handle') { navigate('/workflow/task/' + act.dataset.task); return; }
      if (act.dataset.bfAct === 'person') { openPersonDrawer(act.dataset.person); return; }
      if (act.dataset.bfAct === 'cat') { openCategoryDrawer(act.dataset.cat); return; }
    }
    const taskRow = e.target.closest('[data-bf-task]');
    if (taskRow) { navigate('/workflow/task/' + taskRow.dataset.bfTask); return; }
    const defRow = e.target.closest('[data-bf-def]');
    if (defRow) { navigate('/workflow?tab=monitor'); return; }
    const personRow = e.target.closest('[data-bf-person]');
    if (personRow) { openPersonDrawer(personRow.dataset.bfPerson); return; }
    const catRow = e.target.closest('[data-bf-cat]');
    if (catRow) { openCategoryDrawer(catRow.dataset.bfCat); return; }
  });
  renderPage();
}

/* 人员待办明细抽屉 */
function openPersonDrawer(name) {
  const list = pendingTasks().filter(t => t.assignee === name)
    .sort((a, b) => new Date(a.dueAt || 0) - new Date(b.dueAt || 0));
  UI.drawer({
    title: `<div class="row-gap">${icon('clipboard-list', 16)} ${esc(name)} · 待办明细<span class="tag tag-blue">${list.length} 条</span></div>`,
    width: 660,
    body: `<div class="docs-detail">
      ${list.length ? list.map(t => `<div class="bf-task-item">
        <div class="bf-task-main">
          <div class="docs-title">${esc(t.title)}${isOverdue(t) ? '<span class="tag tag-red" style="margin-left:6px">超时</span>' : remainHours(t) < 4 ? '<span class="tag tag-gold" style="margin-left:6px">临近超时</span>' : ''}</div>
          <div class="docs-sub">${esc(t.category)} · ${esc(t.nodeName)} · 发起人 ${esc(t.initiator || '--')} · 到达 ${fmtDT(t.createdAt)}</div>
        </div>
        <button class="btn btn-primary btn-xs" data-bf-open="${esc(t.id)}">办理</button>
      </div>`).join('') : UI.empty('该成员暂无待办', '所有任务均已处理完成', 'check-circle')}
    </div>`,
    onMount(el, close) {
      el.querySelectorAll('[data-bf-open]').forEach(b => b.addEventListener('click', () => { close(); navigate('/workflow/task/' + b.dataset.bfOpen); }));
    }
  });
}
/* 分类实例明细抽屉 */
function openCategoryDrawer(cat) {
  const list = insts().filter(i => i.category === cat).sort((a, b) => new Date(b.startedAt || 0) - new Date(a.startedAt || 0)).slice(0, 30);
  UI.drawer({
    title: `<div class="row-gap">${icon('pie-chart', 16)} ${esc(cat)} · 流程实例<span class="tag tag-blue">${list.length} 个</span></div>`,
    width: 700,
    body: `<div class="docs-detail">
      <div class="table-wrap"><table class="data-table lite-table">
        <thead><tr><th>流程标题</th><th style="width:120px">发起人</th><th style="width:130px">发起时间</th><th style="width:100px">状态</th><th style="width:80px">操作</th></tr></thead>
        <tbody>${list.map(i => `<tr>
          <td>${esc(i.title)}<div class="docs-sub">${esc(i.code || i.id)}</div></td>
          <td>${esc(i.initiator)}</td>
          <td class="mono text-2">${fmtDT(i.startedAt)}</td>
          <td>${UI.tag((STATUS_META[i.status] || {}).label || i.status, (STATUS_META[i.status] || {}).type || 'gray')}</td>
          <td><button class="btn btn-ghost btn-xs" data-bf-open="${esc(i.id)}">查看</button></td>
        </tr>`).join('') || `<tr><td colspan="5">${UI.empty('暂无实例', '', 'inbox')}</td></tr>`}</tbody>
      </table></div>
    </div>`,
    onMount(el, close) {
      el.querySelectorAll('[data-bf-open]').forEach(b => b.addEventListener('click', () => { close(); navigate('/workflow/task/' + b.dataset.bfOpen); }));
    }
  });
}

export default { render, mount, manualTabs: true };
