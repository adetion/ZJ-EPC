/* ============================================================
   中建数智平台 · 档案管理（档案台账 / 借阅 / 归档 / 统计）
   —— 业务中台 Biz 实时数据 + 真实借阅流程（f092）
   ============================================================ */
import { icon } from '../core/icons.js';
import * as UI from '../core/ui.js';
import * as C from '../core/charts.js';
import { Biz } from '../core/biz.js';
import { navigate } from '../core/router.js';
import { openForm } from '../core/crud.js';

const PAGE_SIZE = 10;
const TABS = [
  { key: 'ledger', label: '档案台账', icon: 'library' },
  { key: 'borrow', label: '借阅管理', icon: 'book-open' },
  { key: 'archive', label: '归档管理', icon: 'archive' },
  { key: 'stats', label: '档案统计', icon: 'pie-chart' }
];
const ARCH_STATUS = { '已归档': 'green', '待归档': 'orange', '借阅中': 'blue', '审批中': 'blue' };
const RETENTION = ['永久', '30年', '10年', '5年'];
const CATS = ['项目档案', '合同档案', '制度档案', '证照档案', '财务档案', '人事档案'];
const BORROW_STATUS = { '审批中': 'blue', '借阅中': 'blue', '已归还': 'green', '已驳回': 'red', '逾期': 'red' };

const esc = UI.esc;
const me = () => Biz.currentUser().name;
const asDate = (v) => (v instanceof Date ? v : new Date(v));
const fmtD = (v) => (v ? UI.fmtDate(asDate(v), 'YYYY-MM-DD') : '--');
const today = () => UI.fmtDate(new Date(), 'YYYY-MM-DD');
const dayDiff = (a, b) => Math.round((new Date(a).getTime() - new Date(b).getTime()) / 86400000);
const archives = () => Biz.all('archives').slice();
const tag = (t, c) => UI.tag(t, c || 'gray', true);
const findInstance = (record) => (record && record.instanceId ? Biz.instance(record.instanceId) : null);
const isRunning = (record) => { const i = findInstance(record); return !!(i && i.status === 'running'); };

/* 借阅记录拍平 */
function borrowRows() {
  const rows = [];
  archives().forEach(a => (a.borrowRecords || []).forEach(r => {
    const overdue = r.status === '借阅中' && r.dueDate && r.dueDate < today();
    rows.push({ ...r, archiveId: a.id, archiveTitle: a.title, archiveCode: a.code, category: a.category, overdue, displayStatus: overdue ? '逾期' : r.status });
  }));
  return rows.sort((a, b) => String(b.borrowDate || '').localeCompare(String(a.borrowDate || '')));
}
function kpisHTML() {
  const list = archives();
  const borrow = borrowRows();
  const borrowing = borrow.filter(r => r.status === '借阅中').length;
  const overdue = borrow.filter(r => r.overdue).length;
  const cards = [
    { label: '档案总数', value: list.length, unit: '卷', icon: 'library', color: 'blue', sub: `覆盖 ${new Set(list.map(a => a.category)).size} 个分类` },
    { label: '已归档', value: list.filter(a => a.status === '已归档').length, unit: '卷', icon: 'archive', color: 'green', sub: `归档率 ${list.length ? Math.round(list.filter(a => a.status === '已归档').length / list.length * 100) : 0}%` },
    { label: '借阅中', value: borrowing, unit: '卷', icon: 'book-open', color: 'cyan', sub: `累计借阅 ${borrow.length} 次` },
    { label: '待归档', value: list.filter(a => a.status === '待归档').length, unit: '卷', icon: 'folder-clock', color: 'orange', sub: '请及时办理归档入库' },
    { label: '到期提醒', value: overdue, unit: '卷', icon: 'alarm-clock', color: 'red', sub: overdue ? `逾期 ${overdue} 卷，请催还` : '暂无逾期未还' }
  ];
  return `<div class="cf-stats docs-kpis">${cards.map(c => `<div class="cf-stat docs-kpi ${c.color}">
    <div class="cf-stat-label">${icon(c.icon, 14)} ${c.label}</div>
    <div class="cf-stat-value">${c.value}<span>${c.unit}</span></div>
    <div class="cf-stat-sub">${c.sub}</div></div>`).join('')}</div>`;
}
function tabCount(key) {
  if (key === 'ledger') return archives().length;
  if (key === 'borrow') return borrowRows().length;
  if (key === 'archive') return archives().filter(a => a.status !== '已归档').length;
  return archives().length;
}

/* ---------------- 工具栏 / 列表 ---------------- */
function toolbarHTML(state) {
  const isBorrow = state.tab === 'borrow';
  const statusOptions = isBorrow ? ['审批中', '借阅中', '已归还', '已驳回']
    : state.tab === 'archive' ? ['待归档', '已归档']
      : Object.keys(ARCH_STATUS);
  return `<div class="docs-toolbar">
    <div class="filter-bar">
      <div class="search-box docs-search">${icon('search', 14)}<input data-arc-q placeholder="搜索档号 / 档案名称 / 保管人 / 存放位置" value="${esc(state.q)}"></div>
      <select class="select" data-arc-filter="category" style="width:132px">
        <option value="全部">全部分类</option>${CATS.map(c => `<option value="${esc(c)}" ${state.category === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
      </select>
      <select class="select" data-arc-filter="status" style="width:132px">
        <option value="全部">全部状态</option>${statusOptions.map(s => `<option value="${esc(s)}" ${state.status === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}
      </select>
      <button class="btn btn-sm" data-arc-act="reset">${icon('refresh-cw', 13)} 重置</button>
    </div>
    <div class="docs-toolbar-actions">
      <button class="btn btn-sm" data-arc-act="export">${icon('download', 14)} 导出</button>
      ${state.tab === 'ledger' ? `<button class="btn btn-primary btn-sm" data-arc-act="create">${icon('plus', 14)} 新建档案</button>` : ''}
    </div>
  </div>`;
}
function ledgerTable(pageData) {
  const rows = pageData.rows.map(a => {
    const running = isRunning(a);
    return `<tr data-arc-id="${esc(a.id)}" data-arc-kind="ledger">
      <td class="mono text-2" style="width:132px">${esc(a.code)}</td>
      <td><div class="docs-title">${esc(a.title)}</div><div class="docs-sub">保管人：${esc(a.keeper || '--')} · 存放：${esc(a.location || '--')} · 附件 ${(a.attachmentsList || []).length} 个</div></td>
      <td style="width:96px">${tag(a.category, 'blue')}</td>
      <td style="width:88px">${tag(a.retention || '--', 'gray')}</td>
      <td style="width:110px" class="mono text-2">${fmtD(a.storageDate)}</td>
      <td style="width:100px">${tag(a.status, ARCH_STATUS[a.status])}</td>
      <td style="width:84px" class="cell-money">${a.downloads || 0}</td>
      <td style="width:230px" class="docs-ops">
        ${running ? `<button class="btn btn-ghost btn-xs" data-arc-act="view-flow" data-id="${esc(a.id)}">${icon('activity', 12)} 审批中</button>` : ''}
        ${a.status === '借阅中' ? `<button class="btn btn-primary btn-xs" data-arc-act="return" data-id="${esc(a.id)}">${icon('check-check', 12)} 归还登记</button>` : ''}
        ${a.status !== '借阅中' && !running ? `<button class="btn btn-primary btn-xs" data-arc-act="borrow" data-id="${esc(a.id)}">${icon('book-open', 12)} 借阅申请</button>` : ''}
        ${a.status === '待归档' ? `<button class="btn btn-primary btn-xs" data-arc-act="archive" data-id="${esc(a.id)}">${icon('archive', 12)} 归档</button>` : ''}
        <button class="btn btn-ghost btn-xs" data-arc-act="download" data-id="${esc(a.id)}">${icon('download', 12)} 下载</button>
        <button class="btn btn-ghost btn-xs" data-arc-act="detail" data-id="${esc(a.id)}">${icon('eye', 12)} 详情</button>
      </td>
    </tr>`;
  }).join('');
  return `<div class="table-wrap"><table class="data-table docs-table">
    <thead><tr><th>档号</th><th>档案名称 / 保管信息</th><th>分类</th><th>保管期限</th><th>归档日期</th><th>状态</th><th class="cell-money">下载</th><th>操作</th></tr></thead>
    <tbody>${pageData.rows.length ? rows : `<tr><td colspan="8">${UI.empty('暂无档案数据', '点击「新建档案」登记档案，或前往归档管理办理归档', 'library')}</td></tr>`}</tbody>
  </table></div>`;
}
function borrowTable(pageData) {
  const rows = pageData.rows.map(r => `<tr data-arc-id="${esc(r.archiveId)}" data-arc-borrow="${esc(r.id)}" data-arc-kind="borrow">
      <td>${UI.avatar(r.borrower || '--', 'sm')} ${esc(r.borrower || '--')}</td>
      <td><div class="docs-title">${esc(r.archiveTitle)}</div><div class="docs-sub">${esc(r.archiveCode)} · ${esc(r.category || '--')}</div></td>
      <td style="width:110px" class="mono text-2">${fmtD(r.borrowDate)}</td>
      <td style="width:110px" class="mono ${r.overdue ? 'text-red' : 'text-2'}">${fmtD(r.dueDate)}</td>
      <td style="width:100px">${tag(r.displayStatus, BORROW_STATUS[r.displayStatus] || 'gray')}</td>
      <td style="width:96px" class="${r.overdue ? 'text-red' : 'text-2'}">${r.overdue ? '逾期 ' + dayDiff(today(), r.dueDate) + ' 天' : r.status === '借阅中' ? '剩余 ' + Math.max(0, dayDiff(r.dueDate, today())) + ' 天' : '--'}</td>
      <td style="width:190px" class="docs-ops">
        ${r.status === '借阅中' ? `<button class="btn btn-primary btn-xs" data-arc-act="return-record" data-id="${esc(r.archiveId)}" data-rid="${esc(r.id)}">${icon('check-check', 12)} 归还</button>` : ''}
        ${r.overdue ? `<button class="btn btn-sm btn-ghost btn-xs" data-arc-act="urge" data-id="${esc(r.archiveId)}">${icon('bell', 12)} 催还</button>` : ''}
        ${r.instanceId ? `<button class="btn btn-ghost btn-xs" data-arc-act="view-flow-rec" data-id="${esc(r.instanceId)}">${icon('git-branch', 12)} 流程</button>` : ''}
      </td>
    </tr>`).join('');
  return `<div class="table-wrap"><table class="data-table docs-table">
    <thead><tr><th>借阅人</th><th>档案名称</th><th>借阅日期</th><th>应还日期</th><th>状态</th><th>期限</th><th>操作</th></tr></thead>
    <tbody>${pageData.rows.length ? rows : `<tr><td colspan="7">${UI.empty('暂无借阅记录', '在档案台账中发起借阅申请，审批通过后记录会显示在这里', 'book-open')}</td></tr>`}</tbody>
  </table></div>`;
}
function archiveTable(pageData) {
  const rows = pageData.rows.map(a => `<tr data-arc-id="${esc(a.id)}" data-arc-kind="archive">
      <td class="mono text-2" style="width:132px">${esc(a.code)}</td>
      <td><div class="docs-title">${esc(a.title)}</div><div class="docs-sub">保管人：${esc(a.keeper || '--')} · 存放：${esc(a.location || '--')}</div></td>
      <td style="width:96px">${tag(a.category, 'blue')}</td>
      <td style="width:110px" class="mono text-2">${fmtD(a.storageDate)}</td>
      <td style="width:100px">${tag(a.status, ARCH_STATUS[a.status])}</td>
      <td style="width:170px" class="docs-ops">
        ${a.status !== '已归档' ? `<button class="btn btn-primary btn-xs" data-arc-act="archive" data-id="${esc(a.id)}">${icon('archive', 12)} 办理归档</button>` : ''}
        <button class="btn btn-ghost btn-xs" data-arc-act="detail" data-id="${esc(a.id)}">${icon('eye', 12)} 详情</button>
      </td>
    </tr>`).join('');
  return `<div class="table-wrap"><table class="data-table docs-table">
    <thead><tr><th>档号</th><th>档案名称 / 保管信息</th><th>分类</th><th>归档日期</th><th>状态</th><th>操作</th></tr></thead>
    <tbody>${pageData.rows.length ? rows : `<tr><td colspan="6">${UI.empty('暂无待归档档案', '所有档案均已完成归档入库', 'archive')}</td></tr>`}</tbody>
  </table></div>`;
}
function statsHTML() {
  const list = archives();
  const borrow = borrowRows();
  return `<div class="arc-stats">
    <div class="grid-2">
      <section class="card"><div class="card-head"><div class="card-title">档案分类占比</div><div class="card-extra"><span class="tag tag-blue">实时</span></div></div>
        <div class="card-body tight"><div class="chart sm" data-arc-chart="cat"></div></div></section>
      <section class="card"><div class="card-head"><div class="card-title">借阅状态分布</div><div class="card-extra"><span class="text-3 f12">共 ${borrow.length} 次借阅</span></div></div>
        <div class="card-body tight"><div class="chart sm" data-arc-chart="borrow"></div></div></section>
    </div>
    <section class="card">
      <div class="card-head"><div class="card-title">分类汇总</div><div class="card-extra"><span class="text-3 f12">共 ${list.length} 卷档案</span></div></div>
      <div class="table-wrap"><table class="data-table lite-table">
        <thead><tr><th>档案分类</th><th style="text-align:right">卷数</th><th style="text-align:right">已归档</th><th style="text-align:right">借阅中</th><th style="text-align:right">保管期限（永久/长期）</th><th style="width:180px">归档率</th></tr></thead>
        <tbody>${CATS.map(c => {
          const rows = list.filter(a => a.category === c);
          if (!rows.length) return '';
          const archived = rows.filter(a => a.status === '已归档').length;
          const borrowing = rows.filter(a => a.status === '借阅中').length;
          const longKeep = rows.filter(a => ['永久', '30年'].includes(a.retention)).length;
          return `<tr><td>${esc(c)}</td><td class="cell-money">${rows.length}</td><td class="cell-money">${archived}</td><td class="cell-money">${borrowing}</td><td class="cell-money">${longKeep}</td><td>${UI.progressRow(Math.round(archived / rows.length * 100))}</td></tr>`;
        }).join('')}</tbody>
      </table></div>
    </section>
  </div>`;
}
function listHTML(state) {
  if (state.tab === 'stats') return statsHTML();
  let rows;
  const kw = String(state.q || '').trim().toLowerCase();
  if (state.tab === 'borrow') {
    rows = borrowRows();
    if (state.category !== '全部') rows = rows.filter(r => r.category === state.category);
    if (state.status !== '全部') rows = rows.filter(r => (r.overdue ? '逾期' : r.status) === state.status);
    if (kw) rows = rows.filter(r => [r.borrower, r.archiveTitle, r.archiveCode].join(' ').toLowerCase().includes(kw));
  } else {
    rows = archives();
    if (state.tab === 'archive') rows = rows.filter(a => a.status !== '已归档');
    if (state.category !== '全部') rows = rows.filter(a => a.category === state.category);
    if (state.status !== '全部') rows = rows.filter(a => a.status === state.status);
    if (kw) rows = rows.filter(a => [a.code, a.title, a.keeper, a.location].join(' ').toLowerCase().includes(kw));
  }
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const page = Math.min(state.page, pages);
  const pageData = { rows: rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), total: rows.length, page };
  const table = state.tab === 'borrow' ? borrowTable(pageData) : state.tab === 'archive' ? archiveTable(pageData) : ledgerTable(pageData);
  return table + `<div class="table-footer"><span class="table-tip">共 <b>${pageData.total}</b> 条记录</span><span class="spacer"></span>${UI.pager(pageData.total, pageData.page, PAGE_SIZE)}</div>`;
}

/* ---------------- 借阅流程 ---------------- */
function borrowArchive(ar, refresh) {
  const running = isRunning(ar);
  if (running) { const inst = findInstance(ar); UI.toast('该档案已有借阅流程在审批中', 'warn'); setTimeout(() => navigate('/workflow/task/' + inst.id), 400); return; }
  openForm({
    title: `档案借阅申请 · ${ar.title}`,
    submitText: '提交借阅审批',
    fields: [
      { key: 'borrower', label: '借阅人', type: 'user', required: true, defaultValue: me() },
      { key: 'dueDate', label: '预计归还日期', type: 'date', required: true, defaultValue: (() => { const d = new Date(Date.now() + 15 * 86400000); return d.toISOString().slice(0, 10); })() },
      { key: 'reason', label: '借阅事由', type: 'textarea', span: 2, required: true, placeholder: '请填写借阅用途，如项目审计、合同核对等' }
    ],
    onSubmit(data) {
      try {
        const inst = Biz.startFlow('f092', {
          title: `档案借阅：${ar.title}`, amount: 0,
          related: { entity: 'archives', id: ar.id },
          form: { docId: ar.id, archiveId: ar.id, borrower: data.borrower, dueDate: data.dueDate, reason: data.reason }
        });
        const records = (ar.borrowRecords || []).slice();
        records.push({ id: 'br_' + Date.now().toString(36), borrower: data.borrower, borrowDate: today(), dueDate: data.dueDate, status: '审批中', instanceId: inst.id, note: data.reason });
        Biz.update('archives', ar.id, { borrowRecords: records, instanceId: inst.id });
        Biz.notify({ type: '档案', title: `档案借阅申请已提交：${ar.title}`, detail: `借阅人 ${data.borrower} · 流程 ${inst.code}`, link: '/workflow/task/' + inst.id, to: me() });
        Biz.audit('档案', `发起档案借阅「${ar.code}」流程 ${inst.code}`);
        UI.toast('借阅申请已提交，等待审批通过');
        document.querySelectorAll('.modal-mask').forEach((m, i, arr) => { if (i === arr.length - 1) m.remove(); });
        refresh();
      } catch (e) { UI.toast(e.message || '借阅申请失败', 'error'); }
    }
  });
}

function returnArchive(ar, recordId, refresh) {
  const records = (ar.borrowRecords || []).slice();
  const idx = records.findIndex(r => r.id === recordId);
  if (idx < 0) return;
  UI.confirm({
    title: '档案归还登记',
    okText: '确认归还',
    text: `确认档案「${esc(ar.title)}」已归还入库吗？<div class="text-3 f12 mt8">归还后档案状态恢复为已归档，借阅记录更新为已归还。</div>`,
    onOk() {
      try {
        const todayStr = today();
        const updated = records.map(r => r.status === '借阅中' || r.id === recordId ? { ...r, status: '已归还', returnDate: r.returnDate || todayStr } : r);
        Biz.update('archives', ar.id, { borrowRecords: updated, status: '已归档', downloads: (ar.downloads || 0) + 1 });
        const bor = updated[idx];
        Biz.notify({ type: '档案', title: `档案已归还：${ar.title}`, detail: `借阅人 ${bor.borrower} · 归还日期 ${today()}`, link: '/docs/archive?tab=borrow', to: bor.borrower });
        Biz.audit('档案', `档案「${ar.code}」归还入库，借阅人 ${bor.borrower}`);
        UI.toast('档案已归还并恢复归档状态');
        refresh();
      } catch (e) { UI.toast(e.message || '归还失败', 'error'); }
    }
  });
}

function archiveRecord(ar, refresh) {
  UI.confirm({
    title: '档案归档办理', okText: '确认归档',
    text: `确定将「${esc(ar.title)}」正式归档入库吗？<div class="text-3 f12 mt8">归档后状态更新为已归档，可在借阅管理中发起借阅。</div>`,
    onOk() {
      try {
        Biz.update('archives', ar.id, { status: '已归档', storageDate: ar.storageDate || today(), archivedAt: today() });
        Biz.notify({ type: '档案', title: `档案已归档：${ar.title}`, detail: `${ar.code} · 存放位置 ${ar.location || '档案室'}`, link: '/docs/archive' });
        Biz.audit('档案', `办理档案归档「${ar.code}」`);
        UI.toast('档案已归档入库');
        refresh();
      } catch (e) { UI.toast(e.message || '归档失败', 'error'); }
    }
  });
}

function createArchive(refresh) {
  openForm({
    title: '新建档案',
    submitText: '登记入库',
    fields: [
      { key: 'title', label: '档案名称', required: true, span: 2, placeholder: '如：中建三局智慧工地项目档案' },
      { key: 'category', label: '档案分类', type: 'select', required: true, options: CATS.map(x => ({ value: x, label: x })) },
      { key: 'keeper', label: '保管人', type: 'user', required: true, defaultValue: me() },
      { key: 'retention', label: '保管期限', type: 'select', required: true, defaultValue: '10年', options: RETENTION.map(x => ({ value: x, label: x })) },
      { key: 'location', label: '存放位置', required: true, placeholder: '如：档案室 A 区 3 柜' },
      { key: 'files', label: '卷内文件数', type: 'number', defaultValue: 10 }
    ],
    onSubmit(data) {
      const rec = Biz.create('archives', {
        code: Biz.nextCode('ZJZH-DA', 'archive'), ...data,
        storageDate: today(), status: '待归档', downloads: 0,
        attachmentsList: [{ name: `${data.title}_卷内目录.pdf`, size: '2.4 MB' }], borrowRecords: []
      });
      Biz.audit('档案', `新建档案「${rec.title}」，档号 ${rec.code}`);
      Biz.notify({ type: '档案', title: `新建档案：${rec.title}`, detail: `档号 ${rec.code} · ${rec.category}`, link: '/docs/archive' });
      UI.toast('档案已登记，可在归档管理中办理归档');
      document.querySelectorAll('.modal-mask').forEach((m, i, arr) => { if (i === arr.length - 1) m.remove(); });
      refresh();
    }
  });
}

/* ---------------- 详情 ---------------- */
function openArchiveDetail(id, refresh) {
  const ar = Biz.get('archives', id);
  if (!ar) return;
  const inst = findInstance(ar);
  const borrows = (ar.borrowRecords || []).slice().reverse();
  UI.drawer({
    title: `<div class="row-gap">${icon('library', 16)} ${esc(ar.title)}<span class="tag tag-blue">${esc(ar.code)}</span></div>`,
    width: 680,
    body: `<div class="docs-detail">
      <div class="detail-list">
        ${[['档号', ar.code], ['档案名称', ar.title], ['分类', ar.category], ['保管期限', ar.retention], ['保管人', ar.keeper], ['存放位置', ar.location],
          ['归档日期', fmtD(ar.storageDate)], ['状态', tag(ar.status, ARCH_STATUS[ar.status])], ['下载次数', ar.downloads || 0]]
          .map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${typeof v === 'string' ? esc(v) : v}</b></div>`).join('')}
      </div>
      <div class="docs-sec-title">借阅记录</div>
      ${borrows.length ? `<div class="timeline docs-timeline">${borrows.map((r, i) => `<div class="timeline-item ${i === 0 && r.status === '借阅中' ? 'active' : 'done'}">
        <span class="timeline-dot"></span>
        <div class="timeline-title">${esc(r.borrower)} · ${esc(r.status)} ${r.overdue ? tag('逾期', 'red') : ''}</div>
        <div class="timeline-meta">借阅 ${esc(r.borrowDate || '--')} · 应还 ${esc(r.dueDate || '--')}${r.returnDate ? ' · 归还 ' + esc(r.returnDate) : ''}</div>
        ${r.note ? `<div class="timeline-content">${esc(r.note)}</div>` : ''}
      </div>`).join('')}</div>` : '<div class="text-3 f12">暂无借阅记录</div>'}
      <div class="docs-sec-title">附件</div>
      <div class="docs-files">${(ar.attachmentsList || []).map(f => `<div class="wf-attach"><div class="wf-file-ico pdf">PDF</div><div class="wf-attach-main"><div class="wf-attach-name">${esc(f.name)}</div><div class="wf-attach-meta">${esc(f.size || '--')}</div></div><span class="wf-attach-act">下载</span></div>`).join('') || '<div class="text-3 f12">暂无附件</div>'}</div>
      <div class="docs-detail-actions">
        ${ar.status !== '已归档' ? `<button class="btn btn-primary btn-sm" data-arc-dd="archive">办理归档</button>` : ''}
        ${ar.status !== '借阅中' ? `<button class="btn btn-primary btn-sm" data-arc-dd="borrow">借阅申请</button>` : ''}
        ${inst ? `<button class="btn btn-sm" data-arc-dd="flow">查看借阅流程</button>` : ''}
        <button class="btn btn-sm" data-arc-dd="download">下载档案</button>
      </div>
    </div>`,
    onMount(el, close) {
      el.querySelector('[data-arc-dd="archive"]')?.addEventListener('click', () => { close(); archiveRecord(ar, refresh); });
      el.querySelector('[data-arc-dd="borrow"]')?.addEventListener('click', () => { close(); borrowArchive(ar, refresh); });
      el.querySelector('[data-arc-dd="flow"]')?.addEventListener('click', () => { close(); navigate('/workflow/task/' + inst.id); });
      el.querySelector('[data-arc-dd="download"]')?.addEventListener('click', () => {
        Biz.update('archives', ar.id, { downloads: (ar.downloads || 0) + 1 });
        Biz.audit('下载', `下载档案「${ar.code}」`);
        UI.toast(`开始下载：${ar.title}.pdf`);
        close(); refresh();
      });
    }
  });
}

/* ---------------- 页面 ---------------- */
function shellHTML(state) {
  return `<div class="page docs-page arc-page">
    <div class="page-head">
      <div><div class="page-title">档案管理</div>
        <div class="page-desc">档案台账、借阅审批、归档入库与统计管理，借阅审批通过自动更新档案状态，归还后恢复归档</div></div>
      <div class="spacer"></div>
      <button class="btn" data-arc-act="official">${icon('file-check', 14)} 公文管理</button>
    </div>
    <div id="arcKpis">${kpisHTML()}</div>
    <section class="card docs-main-card">
      <div class="widget-head-tabs">
        <div class="card-title">档案业务</div>
        <div class="tabs" id="arcTabs">${TABS.map(t => `<div class="tab ${state.tab === t.key ? 'active' : ''}" data-arc-tab="${t.key}">${t.label}<span class="tab-count">${tabCount(t.key)}</span></div>`).join('')}</div>
        <div class="card-extra"><span class="icon-refresh" data-arc-refresh title="刷新">${icon('refresh-cw', 13)}</span></div>
      </div>
      <div id="arcBody"></div>
    </section>
  </div>`;
}

let drawAllArc = () => { };
let chartNodes = [];
function initCharts() {
  chartNodes.forEach(n => { try { C.dispose(n); } catch (e) { /* ignore */ } });
  chartNodes = [];
  const catNode = document.querySelector('[data-arc-chart="cat"]');
  const borrowNode = document.querySelector('[data-arc-chart="borrow"]');
  if (!catNode || !borrowNode) return;
  chartNodes = [catNode, borrowNode];
  const list = archives();
  C.render(catNode, C.donut({
    data: CATS.map(c => ({ name: c, value: list.filter(a => a.category === c).length })).filter(d => d.value),
    centerText: String(list.length), centerSub: '卷档案', showLegend: true
  }));
  const borrow = borrowRows();
  const statuses = ['审批中', '借阅中', '已归还', '已驳回'];
  C.render(borrowNode, C.donut({
    data: statuses.map(s => ({ name: s, value: borrow.filter(r => (r.overdue ? '逾期' : r.status) === s).length })).filter(d => d.value),
    centerText: String(borrow.length), centerSub: '次借阅', showLegend: true
  }));
}
function mount(ctx) {
  const root = document.querySelector('.arc-page');
  if (!root) return;
  const state = { tab: ['ledger', 'borrow', 'archive', 'stats'].includes(ctx.query?.tab) ? ctx.query.tab : 'ledger', q: '', category: '全部', status: '全部', page: 1 };
  const body = root.querySelector('#arcBody');
  const tabsBox = root.querySelector('#arcTabs');
  const kpis = root.querySelector('#arcKpis');
  const drawTable = () => { const wrap = body.querySelector('#arcTableWrap'); if (wrap) wrap.innerHTML = listHTML(state); };
  const renderPage = () => {
    kpis.innerHTML = kpisHTML();
    if (state.tab === 'stats') {
      body.innerHTML = listHTML(state);
      initCharts();
    } else {
      body.innerHTML = toolbarHTML(state) + '<div id="arcTableWrap"></div>';
      drawTable();
    }
    tabsBox.querySelectorAll('[data-arc-tab]').forEach(t => {
      const cnt = t.querySelector('.tab-count');
      if (cnt) cnt.textContent = tabCount(t.dataset.arcTab);
      t.classList.toggle('active', t.dataset.arcTab === state.tab);
    });
  };
  drawAllArc = renderPage;
  const refresh = () => renderPage();

  tabsBox.addEventListener('click', (e) => {
    const tab = e.target.closest('[data-arc-tab]');
    if (!tab || tab.dataset.arcTab === state.tab) return;
    state.tab = tab.dataset.arcTab; state.page = 1; state.status = '全部'; state.category = '全部';
    renderPage();
  });
  body.addEventListener('click', (e) => {
    const act = e.target.closest('[data-arc-act]');
    if (act) {
      const action = act.dataset.arcAct;
      const id = act.dataset.id;
      if (action === 'official') return navigate('/docs/official');
      if (action === 'reset') { state.q = ''; state.category = '全部'; state.status = '全部'; state.page = 1; renderPage(); return; }
      if (action === 'export') return exportArc(state);
      if (action === 'create') return createArchive(refresh);
      if (action === 'view-flow') { const ar = Biz.get('archives', id); const inst = findInstance(ar); if (inst) navigate('/workflow/task/' + inst.id); return; }
      if (action === 'view-flow-rec') { navigate('/workflow/task/' + id); return; }
      if (action === 'borrow') { const ar = Biz.get('archives', id); if (ar) borrowArchive(ar, refresh); return; }
      if (action === 'return') {
        const ar = Biz.get('archives', id);
        const rec = (ar.borrowRecords || []).find(r => r.status === '借阅中');
        if (ar && rec) returnArchive(ar, rec.id, refresh); else UI.toast('未找到借阅中的记录', 'warn');
        return;
      }
      if (action === 'return-record') {
        const ar = Biz.get('archives', id);
        if (ar) returnArchive(ar, act.dataset.rid, refresh);
        return;
      }
      if (action === 'archive') { const ar = Biz.get('archives', id); if (ar) archiveRecord(ar, refresh); return; }
      if (action === 'urge') {
        const ar = Biz.get('archives', id);
        if (ar) {
          Biz.notify({ type: '档案', title: `借阅到期催还：${ar.title}`, detail: `档案 ${ar.code} 已逾期，请尽快归还`, link: '/docs/archive?tab=borrow' });
          Biz.audit('档案', `催还档案「${ar.code}」`);
          UI.toast('已发送催还通知给借阅人');
        }
        return;
      }
      if (action === 'download') {
        const ar = Biz.get('archives', id);
        if (ar) { Biz.update('archives', ar.id, { downloads: (ar.downloads || 0) + 1 }); Biz.audit('下载', `下载档案「${ar.code}」`); UI.toast(`开始下载：${ar.title}.pdf`); renderPage(); }
        return;
      }
      if (action === 'detail') { openArchiveDetail(id, refresh); return; }
      return;
    }
    const row = e.target.closest('tr[data-arc-id]');
    if (row) { openArchiveDetail(row.dataset.arcId, refresh); return; }
    const pg = e.target.closest('.pager .pg');
    if (pg) { if (pg.classList.contains('disabled') || pg.classList.contains('active')) return; const p = Number(pg.dataset.page); if (p > 0) { state.page = p; drawTable(); } }
  });
  body.addEventListener('change', (e) => {
    const sel = e.target.closest('[data-arc-filter]');
    if (!sel) return;
    state[sel.dataset.arcFilter] = sel.value; state.page = 1; drawTable();
  });
  let qTimer = null;
  body.addEventListener('input', (e) => {
    if (!e.target.matches('[data-arc-q]')) return;
    const v = e.target.value;
    clearTimeout(qTimer);
    qTimer = setTimeout(() => { state.q = v; state.page = 1; drawTable(); }, 220);
  });
  root.querySelector('[data-arc-refresh]')?.addEventListener('click', () => { renderPage(); UI.toast('档案数据已刷新'); });
  renderPage();
}

function exportArc(state) {
  const rows = state.tab === 'borrow' ? borrowRows() : archives();
  if (!rows.length) { UI.toast('暂无可导出的数据', 'warn'); return; }
  const head = state.tab === 'borrow' ? ['借阅人', '档案名称', '档号', '借阅日期', '应还日期', '状态'] : ['档号', '档案名称', '分类', '保管期限', '保管人', '存放位置', '状态', '下载次数'];
  const data = rows.map(r => state.tab === 'borrow'
    ? [r.borrower, r.archiveTitle, r.archiveCode, fmtD(r.borrowDate), fmtD(r.dueDate), r.displayStatus || r.status]
    : [r.code, r.title, r.category, r.retention, r.keeper, r.location, r.status, r.downloads || 0]);
  const csv = '\ufeff' + [head, ...data].map(cols => cols.map(c => `"${String(c == null ? '' : c).replace(/"/g, '""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `中建数智平台_档案管理_${today()}.csv`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1200);
  Biz.audit('导出', `导出档案数据 ${rows.length} 条`);
  UI.toast(`已导出 ${rows.length} 条数据`);
}

export default { render(ctx = {}) { return shellHTML({ tab: ['ledger', 'borrow', 'archive', 'stats'].includes(ctx.query?.tab) ? ctx.query.tab : 'ledger' }); }, mount, manualTabs: true };
