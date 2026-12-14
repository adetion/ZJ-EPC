/* ============================================================
   中建数智平台 · 流程中心（业务中台 Biz 流程引擎驱动）
   待办 / 已办 / 办结 / 我发起的 / 抄送我的 / 流程监控
   ============================================================ */
import { icon } from '../core/icons.js';
import * as UI from '../core/ui.js';
import * as C from '../core/charts.js';
import { Biz } from '../core/biz.js';
import { navigate } from '../core/router.js';

const PAGE_SIZE = 10;
const TABS = [
  { key: 'todo', label: '待办流程', icon: 'clipboard-list', kind: 'task' },
  { key: 'done', label: '已办流程', icon: 'check-check', kind: 'task' },
  { key: 'closed', label: '办结流程', icon: 'archive', kind: 'instance' },
  { key: 'mine', label: '我发起的', icon: 'send', kind: 'instance' },
  { key: 'cc', label: '抄送我的', icon: 'users-round', kind: 'instance' },
  { key: 'monitor', label: '流程监控', icon: 'activity', kind: 'instance' }
];
const STATUS_META = {
  running: { label: '审批中', type: 'blue' },
  approved: { label: '已办结', type: 'green' },
  rejected: { label: '已驳回', type: 'red' },
  withdrawn: { label: '已撤回', type: 'gray' }
};
const CATEGORY_TYPE = {
  '市场审批': 'cyan', '销售审批': 'gold', '合同审批': 'green', '项目审批': 'teal',
  '采购审批': 'orange', '客服审批': 'purple', '人事审批': 'blue', '财务审批': 'cyan', '行政审批': 'gold'
};
const ENTITY_LABEL = {
  contracts: '合同', projects: '项目', customers: '客户', opportunities: '商机', quotes: '报价单',
  purchaseRequests: '采购申请', purchaseOrders: '采购订单', expenseClaims: '费用报销', tickets: '服务工单',
  suppliers: '供应商', knowledgeDocs: '知识文档', employees: '员工', jobs: '招聘岗位'
};
const RELATED_ROUTE = {
  contracts: '/contracts', projects: '/projects', customers: '/crm/customers', opportunities: '/crm/opportunities',
  quotes: '/crm/quotes', purchaseRequests: '/purchase/center', purchaseOrders: '/purchase/center',
  expenseClaims: '/finance/center?tab=expense', tickets: '/service/tickets', suppliers: '/suppliers',
  knowledgeDocs: '/knowledge', employees: '/hr/center', jobs: '/hr/center'
};
const QUICK_OPINIONS = ['同意，请继续办理', '情况属实，同意', '已核实，同意', '同意，按流程约定执行'];

/* ---------------- 工具 ---------------- */
const esc = UI.esc;
const me = () => Biz.currentUser().name;
const money = (n) => Number(n || 0).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const asDate = (v) => (v instanceof Date ? v : new Date(v));
const fmtDT = (v) => (v ? UI.fmtDate(asDate(v), 'YYYY-MM-DD HH:mm') : '--');
const fmtMD = (v) => (v ? UI.fmtDate(asDate(v), 'MM-DD HH:mm') : '--');
const categories = () => [...new Set(Biz.flowDefs.map(d => d.category))];
const instanceOf = (task) => Biz.instance(task.instanceId) || {};
const statusTag = (s) => { const m = STATUS_META[s] || { label: s || '--', type: 'gray' }; return UI.tag(m.label, m.type, true); };

function durText(from, to) {
  const start = new Date(from || 0).getTime();
  const end = to ? new Date(to).getTime() : Date.now();
  if (!start || isNaN(start)) return '--';
  const ms = Math.max(0, end - start);
  const days = Math.floor(ms / 86400000);
  const hours = Math.floor((ms % 86400000) / 3600000);
  const mins = Math.round((ms % 3600000) / 60000);
  if (days > 30) return '30天+';
  if (days > 0) return `${days}天${hours}小时`;
  if (hours > 0) return `${hours}小时${mins}分`;
  return `${Math.max(1, mins)}分钟`;
}
function dueInfo(task) {
  if (!task.dueAt) return { text: '--', cls: '' };
  const due = new Date(task.dueAt).getTime();
  if (isNaN(due)) return { text: '--', cls: '' };
  const diff = due - Date.now();
  if (diff < 0) return { text: '超期 ' + durText(task.dueAt).replace('分钟', '分'), cls: 'text-red', overdue: true };
  const mins = Math.round(diff / 60000);
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return { text: h > 0 ? `剩余 ${h}小时${m}分` : `剩余 ${m}分钟`, cls: h < 4 ? 'text-gold' : 'text-2', urgent: h < 4 };
}
const isOverdue = (task) => !!(task.dueAt && new Date(task.dueAt).getTime() < Date.now());

function instanceCompletedRows() {
  const doneIds = new Set(Biz.myTasks('done').map(t => t.instanceId));
  return Biz.instances({ pageSize: 9999 }).rows.filter(i =>
    i.status !== 'running' && (i.initiator === me() || doneIds.has(i.id)));
}
function ccRows() {
  return Biz.instances({ pageSize: 9999 }).rows.filter(i =>
    (i.ccUsers || []).includes(me()) || (i.ccList || []).includes(me()));
}
function tabCount(key) {
  switch (key) {
    case 'todo': return Biz.myTasks('todo').length;
    case 'done': return Biz.myTasks('done').length;
    case 'closed': return instanceCompletedRows().length;
    case 'mine': return Biz.myInstances().length;
    case 'cc': return ccRows().length;
    default: return Biz.instances({ pageSize: 9999 }).rows.length;
  }
}

/* ---------------- 数据行 ---------------- */
function taskRows(scope) {
  return Biz.myTasks(scope).map(t => {
    const inst = instanceOf(t);
    return {
      kind: 'task', id: t.id, instanceId: t.instanceId, title: t.title, category: t.category,
      initiator: t.initiator, nodeName: t.nodeName, createdAt: t.createdAt, dueAt: t.dueAt,
      doneAt: t.doneAt, action: t.action, opinion: t.opinion, mode: t.mode,
      status: t.status, code: inst.code || '--', flowName: inst.flowName || '--',
      amount: inst.amount || 0, startedAt: inst.startedAt, related: inst.related || null,
      instanceStatus: inst.status
    };
  });
}

function filterRows(state) {
  const kw = String(state.q || '').trim().toLowerCase();
  const cutoff = state.range === '全部' ? 0 : Date.now() - Number(state.range) * 86400000;
  const hit = (r) => !kw || [r.title, r.code, r.initiator, r.nodeName, r.flowName].join(' ').toLowerCase().includes(kw);
  const inRange = (v) => !cutoff || (v && new Date(v).getTime() >= cutoff);

  if (state.tab === 'todo' || state.tab === 'done') {
    let rows = taskRows(state.tab);
    if (state.category !== '全部') rows = rows.filter(r => r.category === state.category);
    if (state.q) rows = rows.filter(hit);
    if (state.range !== '全部') rows = rows.filter(r => inRange(r.createdAt));
    if (state.extra === 'overdue') rows = rows.filter(r => isOverdue(r));
    if (state.extra === 'normal') rows = rows.filter(r => !isOverdue(r));
    return rows;
  }
  let rows;
  if (state.tab === 'closed') rows = instanceCompletedRows();
  else if (state.tab === 'mine') rows = Biz.myInstances();
  else if (state.tab === 'cc') rows = ccRows();
  else rows = Biz.instances({ pageSize: 9999 }).rows;
  if (state.category !== '全部') rows = rows.filter(r => r.category === state.category);
  if (state.status !== '全部') rows = rows.filter(r => r.status === state.status);
  if (state.range !== '全部') rows = rows.filter(r => inRange(r.startedAt));
  if (state.q) rows = rows.filter(hit);
  rows.sort((a, b) => new Date(b.startedAt || b.createdAt || 0) - new Date(a.startedAt || a.createdAt || 0));
  return rows;
}

function paginate(rows, state) {
  const total = rows.length;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(state.page, pages);
  return { total, pages, page, rows: rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE) };
}

/* ---------------- 统计卡 ---------------- */
function statsHTML() {
  const fs = Biz.flowStats();
  const todo = Biz.myTasks('todo');
  const overdue = todo.filter(isOverdue).length;
  const cards = [
    { cls: 'blue', icon: 'clipboard-list', value: todo.length, label: '待我审批', sub: overdue ? `其中超期 ${overdue} 条，请优先处理` : '全部待办均在处理时限内' },
    { cls: 'orange', icon: 'timer', value: fs.avgHours, unit: 'h', label: '平均处理时长', sub: `共 ${fs.tasks} 个审批任务 · ${fs.pending} 条待处理` },
    { cls: 'green', icon: 'check-check', value: fs.approved, label: '已办结流程', sub: `已驳回 ${fs.rejected} 条 · 已撤回 ${fs.withdrawn} 条` },
    { cls: 'cyan', icon: 'activity', value: fs.running, label: '在办流程', sub: `累计发起 ${fs.total} 个流程实例` }
  ];
  return `<div class="wf-stats">${cards.map((c, i) => `<div class="wf-stat ${c.cls}" data-stat="${i}">
      <div class="wf-stat-ico">${icon(c.icon, 21)}</div>
      <div class="wf-stat-main">
        <div class="wf-stat-val">${typeof c.value === 'number' && c.unit ? UI.fmtNum(c.value, 1) : UI.fmtNum(c.value)}${c.unit ? `<span class="unit">${c.unit}</span>` : ''}</div>
        <div class="wf-stat-label">${c.label}</div>
        <div class="wf-stat-sub">${c.sub}</div>
      </div><span class="wf-stat-ring"></span></div>`).join('')}</div>`;
}

/* ---------------- 工具栏 ---------------- */
function toolbarHTML(state) {
  const isTask = state.tab === 'todo' || state.tab === 'done';
  return `<div class="wf-toolbar">
    <div class="filter-bar">
      <select class="select wf-filter-select" data-filter="category">
        <option value="全部">全部流程类型</option>
        ${categories().map(c => `<option value="${esc(c)}" ${state.category === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
      </select>
      ${isTask ? `<select class="select wf-filter-select" data-filter="extra">
          <option value="全部">全部时限</option>
          <option value="overdue" ${state.extra === 'overdue' ? 'selected' : ''}>已超期</option>
          <option value="normal" ${state.extra === 'normal' ? 'selected' : ''}>未超期</option>
        </select>` : `<select class="select wf-filter-select" data-filter="status">
          <option value="全部">全部状态</option>
          ${Object.entries(STATUS_META).map(([k, v]) => `<option value="${k}" ${state.status === k ? 'selected' : ''}>${v.label}</option>`).join('')}
        </select>`}
      <select class="select wf-filter-select" data-filter="range">
        <option value="全部">全部时间</option>
        <option value="7" ${state.range === '7' ? 'selected' : ''}>近 7 天</option>
        <option value="30" ${state.range === '30' ? 'selected' : ''}>近 30 天</option>
        <option value="90" ${state.range === '90' ? 'selected' : ''}>近 90 天</option>
      </select>
      <div class="search-box wf-search">${icon('search', 14)}<input data-q placeholder="搜索标题 / 编号 / 发起人 / 节点" value="${esc(state.q)}"></div>
      <button class="btn btn-sm" data-act="reset">${icon('refresh-cw', 13)} 重置</button>
    </div>
    <div class="wf-toolbar-actions">
      ${state.tab === 'todo' ? `<span class="wf-sel-tip" data-sel-tip>勾选流程后可批量处理</span>
        <button class="btn btn-sm" data-act="batch-transfer">${icon('users-round', 14)} 批量转办</button>
        <button class="btn btn-primary btn-sm" data-act="batch-approve">${icon('check-check', 14)} 批量同意</button>` : ''}
      <button class="btn btn-sm" data-act="export">${icon('download', 14)} 导出</button>
    </div>
  </div>`;
}

/* ---------------- 表格 ---------------- */
function baseTitleCell(r) {
  const ov = r.kind === 'task' ? isOverdue(r) : false;
  return `<div class="wf-title">
      ${ov ? '<span class="tag tag-red">超期</span>' : ''}
      <span class="t" title="${esc(r.title)}">${esc(r.title)}</span>
    </div>
    <div class="wf-sub-id mono">${esc(r.code || r.id)} · ${esc(r.flowName || r.category || '')}</div>`;
}
function personCell(name) {
  return `<div class="wf-people">${UI.avatar(name, 'sm')}<span class="ellipsis">${esc(UI.avatarText(name))}</span></div>`;
}

function tableHTML(state, pageData) {
  const tab = state.tab;
  let head = '';
  let bodyRows = '';
  if (tab === 'todo') {
    head = `<th class="wf-chk-col"><input type="checkbox" class="wf-chk" data-check-all></th><th>流程标题</th><th style="width:104px">流程类型</th><th style="width:126px">发起人</th><th style="width:132px">到达时间</th><th style="width:132px">当前节点</th><th style="width:126px">处理时限</th><th style="width:150px">操作</th>`;
    bodyRows = pageData.rows.map(r => {
      const due = dueInfo(r);
      return `<tr data-row-id="${esc(r.id)}" data-kind="task" class="${state.selected.has(r.id) ? 'row-checked' : ''}">
        <td class="wf-chk-col"><input type="checkbox" class="wf-chk" data-row-chk="${esc(r.id)}" ${state.selected.has(r.id) ? 'checked' : ''}></td>
        <td>${baseTitleCell(r)}</td>
        <td>${UI.tag(r.category, CATEGORY_TYPE[r.category] || 'blue')}</td>
        <td>${personCell(r.initiator)}</td>
        <td class="mono text-2" title="${esc(fmtDT(r.createdAt))}">${esc(fmtMD(r.createdAt))}</td>
        <td>${UI.tag(r.nodeName, 'blue')}</td>
        <td class="${due.cls}">${due.urgent ? `<span class="tag tag-gold" style="margin-right:4px">临近</span>` : ''}${due.text}</td>
        <td class="wf-ops"><button class="btn btn-primary btn-xs" data-act="handle" data-id="${esc(r.id)}">${icon('pen-line', 12)} 办理</button></td>
      </tr>`;
    }).join('');
  } else if (tab === 'done') {
    head = `<th>流程标题</th><th style="width:104px">流程类型</th><th style="width:126px">发起人</th><th style="width:120px">处理节点</th><th style="width:132px">我的处理</th><th style="width:132px">处理时间</th><th style="width:120px">操作</th>`;
    bodyRows = pageData.rows.map(r => `<tr data-row-id="${esc(r.id)}" data-kind="task">
      <td>${baseTitleCell(r)}</td>
      <td>${UI.tag(r.category, CATEGORY_TYPE[r.category] || 'blue')}</td>
      <td>${personCell(r.initiator)}</td>
      <td>${UI.tag(r.nodeName, 'gray')}</td>
      <td>${r.action === '驳回' ? UI.tag('驳回', 'red') : UI.tag('同意', 'green')}</td>
      <td class="mono text-2">${esc(fmtMD(r.doneAt))}</td>
      <td class="wf-ops"><button class="btn btn-ghost btn-xs" data-act="handle" data-id="${esc(r.id)}">${icon('eye', 12)} 查看</button></td>
    </tr>`).join('');
  } else {
    head = `<th style="width:120px">流程编号</th><th>流程标题</th><th style="width:100px">流程类型</th><th style="width:126px">发起人</th><th style="width:126px">发起时间</th><th style="width:126px">当前节点</th><th style="width:100px">耗时</th><th style="width:100px">金额(元)</th><th style="width:96px">状态</th><th style="width:126px">操作</th>`;
    bodyRows = pageData.rows.map(r => `<tr data-row-id="${esc(r.id)}" data-kind="instance">
      <td class="mono text-2">${esc(r.code || r.id)}</td>
      <td><div class="wf-title"><span class="t" title="${esc(r.title)}">${esc(r.title)}</span></div>
        <div class="wf-sub-id">${esc(r.flowName || '')}${r.ccUsers && r.ccUsers.length ? ' · 抄送 ' + esc(r.ccUsers.slice(0, 2).join('、')) : ''}</div></td>
      <td>${UI.tag(r.category, CATEGORY_TYPE[r.category] || 'blue')}</td>
      <td>${personCell(r.initiator)}</td>
      <td class="mono text-2">${esc(fmtMD(r.startedAt))}</td>
      <td>${r.status === 'running' ? UI.tag(r.currentNodeName || '审批中', 'blue') : UI.tag(r.status === 'approved' ? '流程归档' : STATUS_META[r.status].label, 'gray')}</td>
      <td class="mono text-2">${durText(r.startedAt, r.completedAt)}</td>
      <td class="cell-money">${r.amount ? money(r.amount) : '--'}</td>
      <td>${statusTag(r.status)}</td>
      <td class="wf-ops">
        <button class="btn btn-ghost btn-xs" data-act="handle" data-id="${esc(r.id)}">${icon('eye', 12)} 查看</button>
        ${(tab === 'mine' && r.status === 'running' && r.initiator === me()) ? `<button class="btn btn-danger btn-xs" data-act="withdraw" data-id="${esc(r.id)}">撤回</button>` : ''}
      </td>
    </tr>`).join('');
  }
  const empty = `<tr><td colspan="12">${UI.empty('暂无流程数据', '当前筛选条件下没有匹配的流程，可调整筛选条件后重试', 'inbox')}</td></tr>`;
  return `<div class="table-wrap"><table class="data-table wf-table">
      <thead><tr>${head}</tr></thead>
      <tbody>${pageData.rows.length ? bodyRows : empty}</tbody>
    </table></div>
    <div class="table-footer">
      <span class="table-tip">共 <b>${pageData.total}</b> 条${state.selected.size ? ` · 已选 <b class="text-primary">${state.selected.size}</b> 条` : ''}</span>
      <span class="spacer"></span>
      ${UI.pager(pageData.total, pageData.page, PAGE_SIZE)}
    </div>`;
}

/* ---------------- 监控 ---------------- */
function monitorHTML() {
  const fs = Biz.flowStats();
  const insts = Biz.instances({ pageSize: 9999 }).rows;
  const defs = Biz.flowDefs;
  const defRows = defs.map(d => {
    const list = insts.filter(i => i.flowKey === d.key);
    const done = list.filter(i => i.completedAt);
    const avg = done.length ? done.reduce((s, i) => s + (new Date(i.completedAt) - new Date(i.startedAt)), 0) / done.length : 0;
    return { name: d.name, category: d.category, owner: d.owner, total: list.length, running: list.filter(i => i.status === 'running').length, done: done.length, avg };
  }).sort((a, b) => b.total - a.total);
  return `<div class="wf-mon">
    <div class="wf-mon-stats">
      ${[['在办流程', fs.running, 'blue'], ['已办结', fs.approved, 'green'], ['已驳回', fs.rejected, 'red'], ['已撤回', fs.withdrawn, 'gray'], ['平均处理时长', fs.avgHours + 'h', 'orange'], ['待处理任务', fs.pending, 'cyan']]
        .map(([l, v, c]) => `<div class="wf-mon-stat ${c}"><div class="v">${v}</div><div class="l">${l}</div></div>`).join('')}
    </div>
    <div class="grid-2 wf-mon-charts">
      <section class="card">
        <div class="card-head"><div class="card-title">各流程类型实例分布</div><div class="card-extra"><span class="chart-legend"><span class="legend-item"><i style="background:#2f7fe0"></i>在办</span><span class="legend-item"><i style="background:#22b573"></i>已办结</span></span></div></div>
        <div class="card-body tight"><div class="chart sm" data-echart="wfMonCat"></div></div>
      </section>
      <section class="card">
        <div class="card-head"><div class="card-title">近 6 个月流程发起量</div><div class="card-extra"><span class="tag tag-blue">实时统计</span></div></div>
        <div class="card-body tight"><div class="chart sm" data-echart="wfMonTrend"></div></div>
      </section>
    </div>
    <section class="card">
      <div class="card-head"><div class="card-title">流程定义运行统计</div><div class="card-extra"><span class="text-3 f12">共 ${defs.length} 个流程定义</span></div></div>
      <div class="table-wrap"><table class="data-table lite-table">
        <thead><tr><th>流程名称</th><th>分类</th><th>归属部门</th><th style="text-align:right">实例总数</th><th style="text-align:right">在办</th><th style="text-align:right">已办结</th><th style="text-align:right">平均耗时</th><th style="width:170px">办结率</th></tr></thead>
        <tbody>${defRows.slice(0, 12).map(d => `<tr>
          <td class="cell-title-link">${esc(d.name)}</td>
          <td>${UI.tag(d.category, CATEGORY_TYPE[d.category] || 'blue')}</td>
          <td class="text-2">${esc(d.owner || '--')}</td>
          <td class="cell-money">${d.total}</td>
          <td class="cell-money">${d.running}</td>
          <td class="cell-money">${d.done}</td>
          <td class="cell-money">${d.avg ? durText(0, d.avg) : '--'}</td>
          <td>${UI.progressRow(d.total ? Math.round(d.done / d.total * 100) : 0)}</td>
        </tr>`).join('')}</tbody>
      </table></div>
    </section>
  </div>`;
}

/* ---------------- 页面 ---------------- */
function render(ctx = {}) {
  const tab = TABS.some(t => t.key === ctx.query?.tab) ? ctx.query.tab : 'todo';
  return `<div class="page wf-page" data-init-tab="${tab}">
    <div class="page-head">
      <div>
        <div class="page-title">流程中心</div>
        <div class="page-desc">基于业务中台的流程引擎：发起、审批、转办、加签、撤回全链路在线办理，审批结果实时回写业务单据</div>
      </div>
      <div class="spacer"></div>
      <div class="wf-head-actions">
        <button class="btn" data-wf-design>${icon('puzzle', 15)} 流程设计</button>
        <button class="btn btn-primary" data-wf-new>${icon('plus', 15)} 发起流程</button>
      </div>
    </div>
    <div id="wfStats">${statsHTML()}</div>
    <section class="card wf-main-card">
      <div class="widget-head-tabs">
        <div class="card-title">业务流程</div>
        <div class="tabs" id="wfTabs">
          ${TABS.map(t => `<div class="tab ${t.key === tab ? 'active' : ''}" data-wf-tab="${t.key}">${t.label}<span class="tab-count">${tabCount(t.key)}</span></div>`).join('')}
        </div>
        <div class="card-extra">${UI.refreshIcon('data-wf-refresh')}</div>
      </div>
      <div id="wfBody"></div>
    </section>
  </div>`;
}

/* ---------------- 发起流程 ---------------- */
async function loadFormRuntime() {
  try {
    const m = await import('../modules/form-runtime.js');
    if (m && typeof m === 'object') return m;
  } catch (e) { /* 运行时不可用则回退通用表单 */ }
  return null;
}

function openFlowPicker(ctx, afterStart) {
  const state = { cat: '全部', kw: '' };
  const m = UI.modal({
    title: '发起流程 · 选择流程定义',
    size: 'lg',
    body: `<div class="wf-picker-bar">
        <div class="search-box">${icon('search', 14)}<input id="fpSearch" placeholder="搜索流程名称 / 归属部门"></div>
        ${UI.select({ options: ['全部', ...categories()], value: '全部', className: 'wf-filter-select', name: 'fpCat' })}
        <span class="text-3 f12" id="fpCount"></span>
      </div>
      <div class="wf-flow-grid" id="fpGrid"></div>`,
    foot: `<button class="btn" data-close>取消</button><span class="text-3 f12" style="margin-right:auto">选择流程后填写表单，提交即进入真实审批流转</span>`,
    onMount(el, close) {
      const grid = el.querySelector('#fpGrid');
      const input = el.querySelector('#fpSearch');
      const catSel = el.querySelector('[name="fpCat"]');
      const countEl = el.querySelector('#fpCount');
      const draw = () => {
        const kw = state.kw.toLowerCase();
        const defs = Biz.flowDefs.filter(d => d.published !== false)
          .filter(d => state.cat === '全部' || d.category === state.cat)
          .filter(d => !kw || (d.name + d.category + (d.owner || '')).toLowerCase().includes(kw));
        countEl.textContent = `共 ${defs.length} 个可发起流程`;
        grid.innerHTML = defs.length ? defs.map(d => `<div class="wf-flow-item" data-flow-key="${esc(d.key)}">
            <div class="wf-flow-ico ${CATEGORY_TYPE[d.category] === 'gold' ? 'orange' : CATEGORY_TYPE[d.category] === 'green' ? 'green' : (d.color || 'blue')}">${icon(d.icon || 'workflow', 19)}</div>
            <div class="wf-flow-main">
              <div class="wf-flow-name">${esc(d.name)}</div>
              <div class="wf-flow-meta">${esc(d.category)} · ${esc(d.owner || '业务中台')}${d.formKey ? ' · 已绑定动态表单' : ''}</div>
            </div>
            <span class="wf-flow-go">${icon('chevron-right', 14)}</span>
          </div>`).join('') : UI.empty('未找到流程定义', '可调整搜索关键词或分类，也可前往流程设计器发布新流程', 'git-branch');
        grid.querySelectorAll('[data-flow-key]').forEach(item => item.addEventListener('click', async () => {
          const def = Biz.flowDef(item.dataset.flowKey);
          if (!def) return;
          await startFlowStep(def, m, ctx, afterStart);
        }));
      };
      input.addEventListener('input', () => { state.kw = input.value; draw(); });
      catSel.addEventListener('change', () => { state.cat = catSel.value; draw(); });
      draw();
    }
  });
  return m;
}

function buildExtrasHTML() {
  const entities = ['contracts', 'projects', 'customers', 'opportunities', 'quotes', 'purchaseRequests', 'purchaseOrders', 'expenseClaims', 'tickets', 'suppliers'];
  return `<div class="wf-dyn-extra">
    <div class="wf-sec-title">${icon('link', 14)} 关联业务与抄送</div>
    <div class="form-grid">
      ${UI.formItem('关联业务（可选）', `<select class="select" id="sfEntity"><option value="">不关联业务单据</option>${entities.map(k => `<option value="${k}">${ENTITY_LABEL[k]}</option>`).join('')}</select>`)}
      ${UI.formItem('关联单据', `<select class="select" id="sfRecord" disabled><option value="">请先选择关联业务类型</option></select>`)}
    </div>
    ${UI.formItem('抄送人（可选，审批进度将通知对方）', `<div class="wf-cc-picker" id="sfCc">${Biz.userOptions().filter(u => u !== me()).map(u => `<span class="wf-cc-item" data-cc="${esc(u)}">${esc(u)}</span>`).join('')}</div>`)}
  </div>`;
}

function bindExtras(scope) {
  const ccSet = new Set();
  const entitySel = scope.querySelector('#sfEntity');
  const recordSel = scope.querySelector('#sfRecord');
  scope.querySelectorAll('[data-cc]').forEach(chip => chip.addEventListener('click', () => {
    const u = chip.dataset.cc;
    if (ccSet.has(u)) ccSet.delete(u); else ccSet.add(u);
    chip.classList.toggle('on', ccSet.has(u));
  }));
  entitySel?.addEventListener('change', () => {
    const entity = entitySel.value;
    if (!entity) { recordSel.innerHTML = '<option value="">请先选择关联业务类型</option>'; recordSel.disabled = true; return; }
    const rows = Biz.all(entity).slice(0, 150);
    recordSel.innerHTML = `<option value="">不关联具体单据</option>` + rows.map(r => `<option value="${esc(r.id)}">${esc(r.name || r.title || r.code || r.id)}${r.status ? '（' + esc(r.status) + '）' : ''}</option>`).join('');
    recordSel.disabled = false;
  });
  return {
    ccSet,
    related() {
      const entity = entitySel?.value || '';
      const id = recordSel?.value || '';
      return entity && id ? { entity, id } : null;
    }
  };
}

function finishStartFlow(inst, def, extras, afterStart) {
  const ccSet = extras ? extras.ccSet : new Set();
  const related = inst.related || null;
  if (related && ENTITY_LABEL[related.entity]) {
    try {
      const record = Biz.get(related.entity, related.id);
      if (record && !record.instanceId) Biz.update(related.entity, record.id, { instanceId: inst.id });
    } catch (e) { /* 关联单据可能不可写，忽略 */ }
  }
  if (ccSet.size) {
    inst.ccUsers = [...ccSet];
    Biz.persist();
    ccSet.forEach(u => Biz.notify({ type: '抄送', title: `流程抄送：${inst.title}`, detail: `${me()} 邀请您关注该流程`, link: '/workflow/task/' + inst.id, to: u }));
  }
  Biz.notify({ type: '流程', title: `流程发起成功：${inst.title}`, detail: `${def.name} · 当前节点：${inst.currentNodeName || '审批中'}`, link: '/workflow/task/' + inst.id, to: me() });
  Biz.audit('流程', `发起「${inst.title}」${related ? '，关联' + (ENTITY_LABEL[related.entity] || related.entity) : ''}${ccSet.size ? '，抄送 ' + [...ccSet].join('、') : ''}`);
  UI.toast('流程发起成功，已进入审批流转');
  if (afterStart) afterStart(inst); else navigate('/workflow/task/' + inst.id);
}

function dynamicStart(runtime, def, formDef, modalToClose, afterStart) {
  if (modalToClose) modalToClose.close();
  const dyn = runtime.openDynamicForm(formDef.key || formDef.id, {}, (values, opt) => {
    const root = (opt && opt.root) || document.querySelector('.modal-mask');
    const extras = (root && root.__wfExtras) || { ccSet: new Set(), related: () => null };
    let inst = null;
    try {
      inst = Biz.startFlow(def.key, {
        title: values.title || `${def.name}-${me()}-${UI.fmtDate(new Date(), 'YYYY-MM-DD')}`,
        amount: Number(values.amount) || 0,
        form: values, formKey: formDef.key, formName: formDef.name,
        related: extras.related()
      });
    } catch (e) { UI.toast(e.message || '流程发起失败', 'error'); return false; }
    finishStartFlow(inst, def, extras, afterStart);
    if (opt && typeof opt.close === 'function') opt.close();
    return true;
  }, { title: `发起流程 · ${def.name}`, submitText: '提交审批' });
  if (dyn && dyn.el) {
    const host = dyn.el.querySelector('.fr-body') || dyn.el.querySelector('.modal-body');
    if (host) {
      host.insertAdjacentHTML('beforeend', buildExtrasHTML());
      dyn.el.__wfExtras = bindExtras(dyn.el);
    }
  }
  return dyn;
}

async function startFlowStep(def, modal, ctx, afterStart) {
  const runtime = await loadFormRuntime();
  let forms = [];
  if (runtime && typeof runtime.listForms === 'function') {
    try { forms = runtime.listForms({ publishedOnly: true }) || []; } catch (e) { forms = []; }
  }
  if (!forms.length) forms = (Biz.formDefs() || []).filter(f => f.published !== false && f.status !== '草稿' && f.status !== 'draft');

  let boundForm = null;
  if (def.formKey) {
    if (runtime && typeof runtime.getForm === 'function') {
      try { boundForm = runtime.getForm(def.formKey); } catch (e) { boundForm = null; }
    }
    if (!boundForm) boundForm = Biz.formDef(def.formKey);
  }
  if (!boundForm && runtime && typeof runtime.getForm === 'function') {
    /* 兼容 core.saveFlowDef 旧版本未完成表单单绑定的情况：按引擎默认绑定映射探测一次 */
    const DEFAULT_FLOW_FORMS = { f009: 'form-purchase', f016: 'form-expense', f018: 'form-leave' };
    const mappedKey = DEFAULT_FLOW_FORMS[def.key];
    if (mappedKey) { try { boundForm = runtime.getForm(mappedKey); } catch (e) { boundForm = null; } }
    if (!boundForm) {
      const sameCategory = forms.find(f => f.category === def.category);
      if (sameCategory) boundForm = sameCategory;
    }
  }

  /* 优先：流程定义已绑定表单 → 动态表单真实渲染 */
  if (runtime && boundForm && typeof runtime.openDynamicForm === 'function') {
    dynamicStart(runtime, def, boundForm, modal, afterStart);
    return;
  }

  /* 兜底：通用字段表单（运行时可手动选择动态表单） */
  modal.close();
  const formModal = UI.modal({
    title: `发起流程 · ${def.name}`,
    size: 'lg',
    body: `<div class="wf-start-hero">
        <div class="wf-flow-ico ${CATEGORY_TYPE[def.category] === 'green' ? 'green' : 'blue'}">${icon(def.icon || 'workflow', 22)}</div>
        <div><div class="fw7 f14">${esc(def.name)}</div>
          <div class="text-3 f12 mt8">${esc(def.category)} · ${esc(def.owner || '业务中台')} · 审批节点 ${(def.nodes || []).filter(n => n.type === 'approve').length} 个</div></div>
      </div>
      <div class="form-grid">
        ${UI.formItem('流程标题', `<input class="input" id="sfTitle" value="${esc(def.name + '-' + me() + '-' + UI.fmtDate(new Date(), 'YYYY-MM-DD'))}">`, { required: true })}
        ${UI.formItem('涉及金额（元）', `<input class="input" id="sfAmount" type="number" min="0" step="0.01" placeholder="0.00">`)}
      </div>
      ${UI.formItem('申请事由', `<textarea class="textarea" id="sfReason" placeholder="请填写申请背景、诉求与期望处理时限...">${esc(def.name)}审批申请，请相关部门按流程办理。</textarea>`)}
      ${forms.length && runtime ? `<div class="notice-bar">${icon('info', 14)} 本流程未绑定动态表单，也可选择已发布表单在线填写：<span class="link-btn" id="sfPickForm" style="margin-left:6px">选择动态表单</span></div>` : ''}
      ${buildExtrasHTML()}`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" id="sfSubmit">${icon('send', 14)} 提交审批</button>`,
    onMount(el, close) {
      const extras = bindExtras(el);
      const pick = el.querySelector('#sfPickForm');
      if (pick && runtime) {
        pick.addEventListener('click', () => {
          const form = forms[0];
          if (form) dynamicStart(runtime, def, form, { close }, afterStart);
        });
      }
      el.querySelector('#sfSubmit').addEventListener('click', () => {
        try {
          const title = el.querySelector('#sfTitle').value.trim();
          if (!title) throw new Error('请填写流程标题');
          const amount = Number(el.querySelector('#sfAmount').value) || 0;
          if (amount < 0) throw new Error('金额不能为负数');
          const reason = el.querySelector('#sfReason').value.trim();
          const inst = Biz.startFlow(def.key, {
            title, amount, related: extras.related(),
            form: { title, amount, reason, entity: extras.related()?.entity || '' }
          });
          finishStartFlow(inst, def, extras, afterStart);
          close();
        } catch (e) { UI.toast(e.message || '流程发起失败', 'error'); }
      });
    }
  });
  return formModal;
}

/* ---------------- 交互 ---------------- */
function mount(ctx) {
  const root = document.querySelector('.wf-page');
  if (!root) return;
  const state = {
    tab: root.dataset.initTab || 'todo', category: '全部', status: '全部', extra: '全部',
    range: '全部', q: '', page: 1, selected: new Set()
  };
  const body = root.querySelector('#wfBody');
  const tabsBox = root.querySelector('#wfTabs');
  const statsEl = root.querySelector('#wfStats');
  let chartNodes = [];

  const rowsNow = () => filterRows(state);
  const drawCharts = () => {
    chartNodes.forEach(n => { try { C.dispose(n); } catch (e) { /* ignore */ } });
    chartNodes = [];
    if (state.tab !== 'monitor') return;
    const catNode = body.querySelector('[data-echart="wfMonCat"]');
    const trendNode = body.querySelector('[data-echart="wfMonTrend"]');
    if (!catNode || !trendNode) return;
    chartNodes = [catNode, trendNode];
    const insts = Biz.instances({ pageSize: 9999 }).rows;
    const cats = categories();
    C.render(catNode, C.bar({
      categories: cats.map(c => c.replace('审批', '')),
      series: [
        { name: '在办', data: cats.map(c => insts.filter(i => i.category === c && i.status === 'running').length) },
        { name: '已办结', data: cats.map(c => insts.filter(i => i.category === c && i.status === 'approved').length), color: '#22b573' }
      ],
      showLegend: false
    }));
    const months = [];
    const now = new Date();
    for (let i = 5; i >= 0; i--) { const d = new Date(now.getFullYear(), now.getMonth() - i, 1); months.push({ key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, label: `${d.getMonth() + 1}月` }); }
    C.render(trendNode, C.line({
      categories: months.map(m => m.label),
      series: [
        { name: '发起量', data: months.map(m => insts.filter(i => (i.startedAt || '').slice(0, 7) === m.key).length), area: true },
        { name: '办结量', data: months.map(m => insts.filter(i => (i.completedAt || '').slice(0, 7) === m.key).length), color: '#21b3a3' }
      ],
      showLegend: true
    }));
  };

  const drawTableWrap = () => {
    const rows = rowsNow();
    const pageData = paginate(rows, state);
    const wrap = body.querySelector('#wfTableWrap');
    if (wrap) wrap.innerHTML = tableHTML(state, pageData);
  };
  const drawBody = () => {
    if (state.tab === 'monitor') {
      body.innerHTML = toolbarHTML(state) + monitorHTML() +
        `<section class="card wf-mon-list"><div class="card-head"><div class="card-title">流程实例列表</div><div class="card-extra"><span class="text-3 f12">支持按流程类型 / 状态 / 关键词筛选</span></div></div><div id="wfTableWrap"></div></section>`;
    } else {
      body.innerHTML = toolbarHTML(state) + `<div id="wfTableWrap"></div>`;
    }
    drawTableWrap();
    updateSelTip();
    drawCharts();
  };
  const drawAll = () => { statsEl.innerHTML = statsHTML(); drawBody(); refreshTabCounts(); };
  const refreshTabCounts = () => {
    tabsBox.querySelectorAll('[data-wf-tab]').forEach(t => {
      const el = t.querySelector('.tab-count');
      if (el) el.textContent = tabCount(t.dataset.wfTab);
    });
  };
  const updateSelTip = () => {
    const tip = body.querySelector('[data-sel-tip]');
    if (tip) tip.innerHTML = state.selected.size ? `已选 <b class="text-primary">${state.selected.size}</b> 条` : '勾选流程后可批量处理';
  };

  /* 页签 */
  tabsBox.addEventListener('click', (e) => {
    const tab = e.target.closest('[data-wf-tab]');
    if (!tab || tab.dataset.wfTab === state.tab) return;
    state.tab = tab.dataset.wfTab;
    state.page = 1;
    state.selected.clear();
    tabsBox.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t === tab));
    drawBody();
  });

  /* 顶部操作 */
  root.querySelector('[data-wf-new]').addEventListener('click', () => openFlowPicker(ctx));
  root.querySelector('[data-wf-design]').addEventListener('click', () => navigate('/engine/flow-designer'));
  root.querySelector('[data-wf-refresh]')?.addEventListener('click', () => { drawAll(); UI.toast('流程数据已刷新'); });
  root.querySelectorAll('[data-stat]').forEach(card => card.addEventListener('click', () => {
    const idx = Number(card.dataset.stat);
    if (idx === 0) tabsBox.querySelector('[data-wf-tab="todo"]')?.click();
    else if (idx === 2) tabsBox.querySelector('[data-wf-tab="closed"]')?.click();
    else if (idx === 3) tabsBox.querySelector('[data-wf-tab="monitor"]')?.click();
  }));

  /* 列表事件（委托在持久容器上） */
  body.addEventListener('click', (e) => {
    const t = e.target;
    const row = t.closest('tr[data-row-id]');
    const actEl = t.closest('[data-act]');
    if (actEl) {
      const act = actEl.dataset.act;
      if (act === 'handle') {
        e.stopPropagation();
        navigate('/workflow/task/' + actEl.dataset.id);
        return;
      }
      if (act === 'withdraw') {
        e.stopPropagation();
        const inst = Biz.instance(actEl.dataset.id);
        if (!inst) return;
        UI.confirm({
          title: '撤回流程', danger: true, okText: '确认撤回',
          text: `确定撤回流程「${esc(inst.title)}」吗？撤回后所有未处理节点将终止，流程状态变为「已撤回」。`,
          onOk() {
            try { Biz.withdrawInstance(inst.id); UI.toast('流程已撤回'); drawAll(); }
            catch (err) { UI.toast(err.message, 'error'); }
          }
        });
        return;
      }
      if (act === 'reset') { resetFilters(); return; }
      if (act === 'batch-approve') { batchApprove(); return; }
      if (act === 'batch-transfer') { batchTransfer(); return; }
      if (act === 'export') { exportCSV(); return; }
    }
    if (row) {
      const id = row.dataset.rowId;
      navigate('/workflow/task/' + id);
    }
  });

  body.addEventListener('change', (e) => {
    const t = e.target;
    if (t.matches('[data-filter]')) {
      state[t.dataset.filter] = t.value;
      state.page = 1;
      drawBody();
      return;
    }
    if (t.matches('[data-row-chk]')) {
      if (t.checked) state.selected.add(t.dataset.rowChk); else state.selected.delete(t.dataset.rowChk);
      t.closest('tr')?.classList.toggle('row-checked', t.checked);
      const all = body.querySelector('[data-check-all]');
      const rows = paginate(rowsNow(), state).rows;
      if (all) all.checked = rows.length > 0 && rows.every(r => state.selected.has(r.id));
      updateSelTip();
      return;
    }
    if (t.matches('[data-check-all]')) {
      const rows = paginate(rowsNow(), state).rows;
      rows.forEach(r => { if (t.checked) state.selected.add(r.id); else state.selected.delete(r.id); });
      drawTableWrap();
    }
  });

  let qTimer = null;
  body.addEventListener('input', (e) => {
    if (!e.target.matches('[data-q]')) return;
    const v = e.target.value;
    clearTimeout(qTimer);
    qTimer = setTimeout(() => { state.q = v; state.page = 1; drawTableWrap(); }, 220);
  });

  const resetFilters = () => {
    state.category = '全部'; state.status = '全部'; state.extra = '全部'; state.range = '全部'; state.q = ''; state.page = 1;
    state.selected.clear();
    drawBody();
  };

  const batchApprove = () => {
    const ids = [...state.selected];
    if (!ids.length) { UI.toast('请先勾选需要审批的流程', 'warn'); return; }
    UI.confirm({
      title: '批量同意',
      okText: `同意 ${ids.length} 条`,
      text: `确定对已勾选的 <b class="text-primary">${ids.length}</b> 条流程执行「同意」操作吗？<div class="text-3 f12 mt8">审批结果将实时写入流程轨迹、业务单据与审计日志。</div>`,
      onOk() {
        let ok = 0; const fails = [];
        ids.forEach(id => {
          try { Biz.approveTask(id, '同意（流程中心批量审批）'); ok++; }
          catch (err) { fails.push(err.message); }
        });
        state.selected.clear();
        if (ok) UI.toast(`批量审批完成：成功 ${ok} 条${fails.length ? `，失败 ${fails.length} 条` : ''}`);
        else UI.toast(fails[0] || '批量审批失败', 'error');
        drawAll();
      }
    });
  };

  const batchTransfer = () => {
    const ids = [...state.selected];
    if (!ids.length) { UI.toast('请先勾选需要转办的流程', 'warn'); return; }
    const users = Biz.userOptions().filter(u => u !== me());
    UI.modal({
      title: '批量转办',
      size: 'sm',
      body: `${UI.formItem('转办对象', UI.select({ options: users, name: 'toUser' }), { required: true })}
        ${UI.formItem('转办说明', `<textarea class="textarea" placeholder="请输入转办说明...">因工作安排调整，请协助处理以下 ${ids.length} 条流程。</textarea>`)}`,
      foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" id="transferOk">确认转办</button>`,
      onMount(el, close) {
        el.querySelector('#transferOk').addEventListener('click', () => {
          const toUser = el.querySelector('[name="toUser"]').value;
          if (!toUser) { UI.toast('请选择转办对象', 'warn'); return; }
          let ok = 0; const fails = [];
          ids.forEach(id => { try { Biz.transferTask(id, toUser); ok++; } catch (err) { fails.push(err.message); } });
          state.selected.clear();
          close();
          if (ok) UI.toast(`已转办 ${ok} 条流程给 ${toUser}${fails.length ? `，失败 ${fails.length} 条` : ''}`);
          else UI.toast(fails[0] || '转办失败', 'error');
          drawAll();
        });
      }
    });
  };

  const exportCSV = () => {
    const rows = rowsNow();
    if (!rows.length) { UI.toast('当前列表暂无可导出的数据', 'warn'); return; }
    const head = state.tab === 'todo' || state.tab === 'done'
      ? ['任务编号', '流程编号', '流程标题', '流程类型', '发起人', '当前节点', '任务状态', '创建时间', '处理时间']
      : ['流程编号', '流程标题', '流程类型', '发起人', '当前节点', '状态', '发起时间', '办结时间', '金额'];
    const data = rows.map(r => state.tab === 'todo' || state.tab === 'done'
      ? [r.id, r.code, r.title, r.category, r.initiator, r.nodeName, r.status, fmtDT(r.createdAt), fmtDT(r.doneAt)]
      : [r.code, r.title, r.category, r.initiator, r.currentNodeName || '', STATUS_META[r.status]?.label || r.status, fmtDT(r.startedAt), fmtDT(r.completedAt), r.amount || 0]);
    const csv = '\ufeff' + [head, ...data].map(cols => cols.map(c => `"${String(c == null ? '' : c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `中建数智平台_流程中心_${TABS.find(t => t.key === state.tab)?.label}_${UI.fmtDate(new Date(), 'YYYY-MM-DD')}.csv`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1200);
    Biz.audit('导出', `导出流程中心「${TABS.find(t => t.key === state.tab)?.label}」${rows.length} 条`);
    UI.toast(`已导出 ${rows.length} 条流程数据`);
  };

  drawBody();
  refreshTabCounts();
}

export default { render, mount, manualTabs: true };
