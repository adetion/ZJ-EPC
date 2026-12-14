/* ============================================================
   中建数智平台 · 采购中心（Biz 实时业务）
   采购需求 → 采购申请(f009 审批) → 询价比价(f010) → 采购订单 → 收货 → 付款
   ============================================================ */
import { icon } from '../core/icons.js';
import * as UI from '../core/ui.js';
import * as C from '../core/charts.js';
import { Biz } from '../core/biz.js';
import { navigate } from '../core/router.js';
import {
  ensurePurchaseSeed, pendingTasksOf, approveInstance, rejectInstance, flowTrailHTML, bindFlowActions,
  createRequest, submitRequest, startSourcingFlow, quotesOf, selectQuote, requestToOrder,
  isOverdue, exportRows, createInquiry, inquiryQuoteRows, selectInquirySupplier, inquiryToOrder,
  startQualityFlow, startReturnFlow, submitPurchaseFlow
} from '../modules/purchase.js';

const money = (n) => Number(n || 0).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const date = (v) => v ? String(v).slice(0, 10) : '--';
const today = () => new Date().toISOString().slice(0, 10);
const STATUS_TAG = { '草稿': 'gray', '审批中': 'blue', '已通过': 'green', '已驳回': 'red', '已转订单': 'cyan', '寻源完成': 'purple', '执行中': 'blue', '已收货': 'cyan', '已付款': 'green', '已完成': 'green' };
const statusTag = (s) => UI.tag(s, STATUS_TAG[s] || 'gray');
const REQ_TABS = [
  { key: 'requirement', label: '采购需求', icon: 'clipboard-list' },
  { key: 'request', label: '采购申请', icon: 'shopping-cart' },
  { key: 'order', label: '采购订单', icon: 'receipt' },
  { key: 'receive', label: '收货管理', icon: 'package' },
  { key: 'pay', label: '付款管理', icon: 'banknote' },
  { key: 'compare', label: '询价比价', icon: 'scale' },
  { key: 'inquiry', label: '询价单', icon: 'search' },
  { key: 'quality', label: '到货质检', icon: 'badge-check' },
  { key: 'return', label: '采购退货', icon: 'truck' },
  { key: 'stats', label: '采购统计', icon: 'chart-column' }
];

let state = null;
const st = () => state;

/* ================= 数据计算 ================= */
function statsData() {
  const requests = Biz.all('purchaseRequests');
  const orders = Biz.all('purchaseOrders');
  const pendingApprove = requests.filter(r => r.status === '审批中').length;
  const approved = requests.filter(r => r.status === '已通过' || r.status === '寻源完成').length;
  const toReceive = orders.filter(o => !o.received).length;
  const toPay = orders.filter(o => o.received && !o.paid).length;
  const orderAmount = orders.reduce((s, o) => s + (Number(o.amount) || 0), 0);
  const suppliers = Biz.all('suppliers').filter(s => s.status === '合格').length;
  const overdue = orders.filter(o => isOverdue(o)).length;
  return { requests, orders, pendingApprove, approved, toReceive, toPay, orderAmount, suppliers, overdue };
}

function statHTML() {
  const s = statsData();
  const items = [
    { label: '采购订单总额', value: (s.orderAmount / 10000).toFixed(2), unit: '万元', sub: `共 ${s.orders.length} 张采购订单`, icon: 'shopping-cart' },
    { label: '审批中申请', value: s.pendingApprove, unit: '条', sub: '采购审批（f009）流程处理中', icon: 'git-branch' },
    { label: '待转订单', value: s.approved, unit: '条', sub: '审批已通过，可询价转订单', icon: 'badge-check' },
    { label: '待收货订单', value: s.toReceive, unit: '单', sub: s.overdue ? `其中 ${s.overdue} 单已逾期` : '全部在交期内', icon: 'package' },
    { label: '待付款订单', value: s.toPay, unit: '单', sub: '收货确认后可发起付款', icon: 'banknote' },
    { label: '合格供应商', value: s.suppliers, unit: '家', sub: '准入审批通过供应商', icon: 'factory' }
  ];
  return `<div class="biz-stats">${items.map(it => `<div class="biz-stat">
    <div class="biz-stat-label">${icon(it.icon, 14)} ${it.label}</div>
    <div class="biz-stat-value">${it.value}<span>${it.unit}</span></div>
    <div class="biz-stat-sub">${it.sub}</div>
  </div>`).join('')}</div>`;
}

function filteredRequests(type) {
  let rows = Biz.all('purchaseRequests').filter(r => r.type === type);
  const { q, status } = st();
  if (q) rows = rows.filter(r => `${r.code}${r.title}${r.projectName || ''}${r.applicant}`.toLowerCase().includes(q.toLowerCase()));
  if (status) rows = rows.filter(r => r.status === status);
  return rows.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
}

function filteredOrders(mode) {
  let rows = Biz.all('purchaseOrders').slice();
  if (mode === 'receive') rows = rows.filter(o => !o.received);
  if (mode === 'pay') rows = rows.filter(o => o.received);
  const { q, status } = st();
  if (q) rows = rows.filter(o => `${o.code}${o.title}${o.supplierName}${o.projectName || ''}`.toLowerCase().includes(q.toLowerCase()));
  if (status) rows = rows.filter(o => o.status === status);
  return rows.sort((a, b) => String(b.orderDate || '').localeCompare(String(a.orderDate || '')));
}

/* ================= 表格片段 ================= */
function reqColumns(type) {
  const reqType = type === 'requirement' ? '采购需求' : '采购申请';
  const cols = [
    { title: '编号', width: '132px', render: r => `<span class="mono text-2">${r.code}</span>` },
    { title: reqType + '名称', render: r => `<span class="biz-title" title="${UI.esc(r.title)}">${UI.esc(r.title)}</span>` },
    { title: '关联项目', width: '210px', render: r => `<span class="td-ellipsis" title="${UI.esc(r.projectName || '')}">${UI.esc(r.projectName || '--')}</span>` },
    { title: '申请人', width: '90px', render: r => UI.esc(r.applicant || '--') },
    { title: '金额（元）', width: '128px', cellClass: 'cell-money', render: r => money(r.amount) },
    { title: '期望到货', width: '110px', cellClass: 'mono text-2', render: r => date(r.deadline) },
    { title: '状态', width: '100px', render: r => statusTag(r.status) }
  ];
  if (type === 'requirement') {
    cols.push({
      title: '操作', width: '150px', render: r => `<div class="biz-actions">
        ${r.status === '草稿' ? `<button class="btn btn-xs btn-primary" data-act="convert-requirement" data-id="${r.id}">转采购申请</button>` : ''}
        <button class="btn btn-xs" data-act="detail-request" data-id="${r.id}">查看</button></div>`
    });
  } else {
    cols.push({
      title: '操作', width: '230px', render: r => `<div class="biz-actions">
        ${(r.status === '草稿' || r.status === '已驳回') ? `<button class="btn btn-xs btn-primary" data-act="submit-request" data-id="${r.id}">提交审批</button>` : ''}
        ${r.status === '审批中' ? `<button class="btn btn-xs btn-primary" data-act="approve-flow" data-inst="${r.instanceId || ''}">审批</button>` : ''}
        ${(r.status === '已通过' || r.status === '寻源完成') ? `<button class="btn btn-xs btn-primary" data-act="to-order" data-id="${r.id}">转订单</button><button class="btn btn-xs" data-act="compare" data-id="${r.id}">比价</button>` : ''}
        ${r.status === '草稿' ? `<button class="btn btn-xs btn-danger" data-act="del-request" data-id="${r.id}">删除</button>` : ''}
        <button class="btn btn-xs" data-act="detail-request" data-id="${r.id}">查看</button></div>`
    });
  }
  return cols;
}

function orderColumns(mode) {
  const cols = [
    { title: '订单编号', width: '132px', render: o => `<span class="mono text-2">${o.code}</span>` },
    { title: '订单名称', render: o => `<span class="biz-title" title="${UI.esc(o.title)}">${UI.esc(o.title)}</span>${isOverdue(o) ? ' <span class="tag tag-red">逾期</span>' : ''}` },
    { title: '供应商', width: '210px', render: o => `<span class="td-ellipsis">${UI.esc(o.supplierName || '--')}</span>` },
    { title: '订单金额（元）', width: '130px', cellClass: 'cell-money', render: o => money(o.amount) },
    { title: '下单日期', width: '104px', cellClass: 'mono text-2', render: o => date(o.orderDate) },
    { title: '交付日期', width: '104px', cellClass: 'mono text-2', render: o => date(o.deliveryDate) },
    { title: '状态', width: '96px', render: o => statusTag(o.status) }
  ];
  if (mode === 'receive') {
    cols.push({ title: '操作', width: '120px', render: o => `<button class="btn btn-xs btn-primary" data-act="receive-order" data-id="${o.id}">确认收货</button>` });
  } else if (mode === 'pay') {
    cols.push({
      title: '操作', width: '120px', render: o => o.paid
        ? `<button class="btn btn-xs" data-act="detail-order" data-id="${o.id}">查看</button>`
        : `<button class="btn btn-xs btn-primary" data-act="pay-order" data-id="${o.id}">发起付款</button>`
    });
  } else {
    cols.push({
      title: '操作', width: '170px', render: o => `<div class="biz-actions">
        ${!o.received ? `<button class="btn btn-xs btn-primary" data-act="receive-order" data-id="${o.id}">确认收货</button>` : ''}
        ${o.received && !o.paid ? `<button class="btn btn-xs btn-primary" data-act="pay-order" data-id="${o.id}">付款</button>` : ''}
        <button class="btn btn-xs" data-act="detail-order" data-id="${o.id}">查看</button></div>`
    });
  }
  return cols;
}

function tableCard(columns, rows, emptyText, total) {
  const size = 10;
  const page = st().page || 1;
  const paged = rows.slice((page - 1) * size, page * size);
  return `<div class="biz-table-wrap">${UI.table({ columns, rows: paged, rowKey: 'id', className: 'cf-table biz-table', emptyText, onRowClick: false })}
    <div class="table-footer"><span class="table-tip">共 ${total} 条记录</span><div class="spacer"></div>${UI.pager(total, page, size)}</div></div>`;
}

/* ================= 各页签内容 ================= */
function requirementTab() {
  const rows = filteredRequests('采购需求');
  return tableCard(reqColumns('requirement'), rows, '暂无可转申请采购需求，可点击右上角新建', rows.length);
}

function requestTab() {
  const rows = filteredRequests('采购申请');
  return tableCard(reqColumns('request'), rows, '暂无采购申请，点击右上角「新建采购申请」创建', rows.length);
}

function orderTab() {
  const rows = filteredOrders('order');
  return `<div class="biz-hint">${icon('info', 13)} 审批通过的采购申请可转订单；订单确认收货后可发起付款，形成「申请 → 订单 → 收货 → 付款」闭环。</div>
    ${tableCard(orderColumns('order'), rows, '暂无采购订单', rows.length)}`;
}

function receiveTab() {
  const rows = filteredOrders('receive');
  const overdue = rows.filter(o => isOverdue(o));
  return `<div class="biz-hint ${overdue.length ? 'warn' : ''}">${icon(overdue.length ? 'triangle-alert' : 'info', 13)}
    ${overdue.length ? `当前有 ${overdue.length} 张订单到货逾期，请及时联系供应商并确认收货。` : '所有在途订单均在约定交期内。'}</div>
    ${tableCard(orderColumns('receive'), rows, '暂无待收货订单', rows.length)}`;
}

function payTab() {
  const rows = filteredOrders('pay');
  const waitPay = rows.filter(o => !o.paid);
  const amount = waitPay.reduce((s, o) => s + Number(o.amount || 0), 0);
  return `<div class="biz-hint">${icon('banknote', 13)} 待付款 ${waitPay.length} 单，合计 <b>${money(amount)}</b> 元。付款后自动生成付款流水并写入财务收付款台账。</div>
    ${tableCard(orderColumns('pay'), rows, '暂无收货订单', rows.length)}`;
}

function compareTab() {
  const requests = Biz.all('purchaseRequests').filter(r => ['已通过', '寻源完成', '已转订单'].includes(r.status));
  const selectedId = st().compareReq || (requests[0] && requests[0].id);
  const req = requests.find(r => r.id === selectedId);
  const quotes = req ? quotesOf(Biz, req.id) : [];
  const min = quotes.length ? Math.min(...quotes.map(q => Number(q.price))) : 0;
  const body = !requests.length
    ? `<div class="empty-state"><div class="empty-icon">${icon('scale', 28)}</div><div class="empty-title">暂无待比价采购申请</div><div class="empty-desc">采购申请审批通过后可进行多供应商询价比价</div></div>`
    : `<div class="biz-compare-head">
        <div class="row-gap"><span class="text-3 f12">比价申请</span>
          <select class="select" style="width:380px" data-compare-select>${requests.map(r => `<option value="${r.id}" ${r.id === selectedId ? 'selected' : ''}>${UI.esc(r.code + ' · ' + r.title)}</option>`).join('')}</select></div>
        <div class="spacer"></div>
        <button class="btn btn-sm" data-act="sourcing-flow" data-id="${req ? req.id : ''}">${icon('git-branch', 13)} 发起寻源审批</button>
      </div>
      <div class="biz-compare-grid">${quotes.map(q => `<div class="biz-quote ${q.selected ? 'selected' : ''} ${q.price === min ? 'best' : ''}">
        <div class="biz-quote-head"><div class="biz-quote-sup">${UI.esc(q.supplierName)}</div>${q.price === min ? '<span class="tag tag-green">最低价</span>' : ''}${q.selected ? '<span class="tag tag-blue">已选定</span>' : ''}</div>
        <div class="biz-quote-price">${money(q.price)}<span>元</span></div>
        <div class="biz-quote-meta">${[['交货周期', q.deliveryDays + ' 天'], ['质保期', q.warranty], ['供应商评分', q.rating + ' 分'], ['报价有效期', q.validUntil]].map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('')}</div>
        <div class="biz-quote-remark">${UI.esc(q.remark || '')}</div>
        <div class="biz-quote-actions">
          <button class="btn btn-sm" data-act="select-quote" data-qid="${q.id}">选定该报价</button>
          <button class="btn btn-sm btn-primary" data-act="award-quote" data-qid="${q.id}">选定并转订单</button>
        </div>
      </div>`).join('')}</div>
      ${quotes.length === 0 ? UI.empty('该申请暂无供应商报价', '可发起寻源审批后补充报价') : ''}`;
  return `<div class="biz-compare">${body}</div>`;
}

function statsTab() {
  return `<div class="biz-stats-detail">
    <div class="grid-2">
      <section class="card"><div class="card-head"><div class="card-title">供应商采购额占比</div><div class="card-extra"><span class="tag tag-blue">按订单金额</span></div></div><div class="card-body tight"><div class="chart sm" data-echart="purchaseSupChart"></div></div></section>
      <section class="card"><div class="card-head"><div class="card-title">采购月度趋势</div><div class="card-extra"><span class="tag tag-blue">订单金额（万元）</span></div></div><div class="card-body tight"><div class="chart sm" data-echart="purchaseTrendChart"></div></div></section>
    </div>
    <div class="grid-3 mt16">
      <section class="card"><div class="card-head"><div class="card-title">到货及时率</div></div><div class="card-body tight"><div class="chart xs" data-echart="purchaseOnTimeChart"></div></div></section>
      <section class="card"><div class="card-head"><div class="card-title">采购申请状态分布</div></div><div class="card-body tight"><div class="chart xs" data-echart="purchaseStatusChart"></div></div></section>
      <section class="card"><div class="card-head"><div class="card-title">供应商绩效排行</div></div><div class="card-body" id="purchaseSupRank"></div></section>
    </div>
  </div>`;
}

function renderCharts() {
  const orders = Biz.all('purchaseOrders');
  const supMap = {};
  orders.forEach(o => { supMap[o.supplierName] = (supMap[o.supplierName] || 0) + Number(o.amount || 0); });
  const supData = Object.entries(supMap).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([name, v]) => ({ name: name.replace('有限公司', '').replace('股份有限公司', ''), value: Math.round(v / 10000 * 100) / 100 }));
  C.render('purchaseSupChart', C.pie({ data: supData, showLegend: true }));
  const monthMap = {};
  orders.forEach(o => { const m = String(o.orderDate || o.createdAt || '').slice(0, 7) || today().slice(0, 7); monthMap[m] = (monthMap[m] || 0) + Number(o.amount || 0); });
  const months = Object.keys(monthMap).sort();
  C.render('purchaseTrendChart', C.bar({ categories: months, series: [{ name: '采购金额', data: months.map(m => Math.round(monthMap[m] / 10000 * 100) / 100) }], showLegend: false }));
  const received = orders.filter(o => o.received);
  const onTime = received.filter(o => !o.receivedAt || !o.deliveryDate || o.receivedAt <= o.deliveryDate).length;
  C.render('purchaseOnTimeChart', C.gauge({ value: received.length ? Math.round(onTime / received.length * 100) : 100, name: '到货及时率', color: '#22b573' }));
  const statusMap = {};
  Biz.all('purchaseRequests').forEach(r => { statusMap[r.status] = (statusMap[r.status] || 0) + 1; });
  C.render('purchaseStatusChart', C.pie({ data: Object.entries(statusMap).map(([name, value]) => ({ name, value })), showLegend: true }));
  const rank = document.querySelector('#purchaseSupRank');
  if (rank) {
    const list = supData.slice(0, 5);
    const max = Math.max(...list.map(x => x.value), 1);
    rank.innerHTML = list.length ? list.map((s, i) => `<div class="biz-rank-row"><span class="biz-rank-no">${i + 1}</span><span class="biz-rank-name">${UI.esc(s.name)}</span><span class="biz-rank-bar"><i style="width:${Math.round(s.value / max * 100)}%"></i></span><span class="biz-rank-val">${s.value} 万</span></div>`).join('') : '<div class="text-3 f12">暂无数据</div>';
  }
}


/* ================= 第二轮：询价 / 质检 / 退货台账 ================= */
function inquiryListTab() {
  const rows = Biz.all('purchaseInquiries');
  return `<div class="biz-toolbar" style="border-top:none">
      <div class="search-box">${icon('search', 14)}<input data-inq-q placeholder="搜索询价单号 / 标题" value=""></div>
      <div class="spacer"></div>
      <button class="btn btn-sm btn-primary" data-act="center-new-inquiry">${icon('plus', 13)} 新建询价单</button></div>
    ${UI.table({
      className: 'cf-table biz-table', rowKey: 'id', onRowClick: false,
      columns: [
        { title: '询价单号', width: '126px', render: q => `<span class="mono text-2">${q.code}</span>` },
        { title: '询价标题', render: q => `<span class="biz-title">${UI.esc(q.title)}</span>` },
        { title: '关联项目', width: '190px', render: q => `<span class="td-ellipsis">${UI.esc(q.projectName || '--')}</span>` },
        { title: '供应商数', width: '86px', cellClass: 'cell-center', render: q => (q.suppliers || []).length },
        { title: '最低报价（元）', width: '140px', cellClass: 'cell-money', render: q => money(Math.min(...(q.quotes || [0]))) },
        { title: '中选供应商', width: '180px', render: q => q.selectedSupplier ? `<span class="tag tag-green">${UI.esc(q.selectedSupplier)}</span>` : '<span class="text-3">未选定</span>' },
        { title: '状态', width: '96px', render: q => UI.tag(q.status, { '比价中': 'blue', '已选定': 'cyan', '已转订单': 'green', '已驳回': 'red', '招标中': 'purple' }[q.status] || 'gray') },
        { title: '操作', width: '320px', render: q => `<div class="biz-actions">
          <button class="btn btn-xs" data-act="center-inquiry-detail" data-id="${q.id}">比价详情</button>
          ${!q.instanceId ? `<button class="btn btn-xs" data-act="center-inquiry-flow" data-id="${q.id}">发起询价审批</button>` : ''}
          ${q.selectedSupplier && !q.orderId ? `<button class="btn btn-xs btn-primary" data-act="center-inquiry-order" data-id="${q.id}">转订单</button>` : ''}</div>` }
      ],
      rows, emptyText: '暂无询价单'
    })}`;
}

function qualityListTab() {
  const rows = Biz.all('qualityChecks');
  return `<div class="biz-toolbar" style="border-top:none"><div class="spacer"></div><button class="btn btn-sm btn-primary" data-act="center-new-quality">${icon('plus', 13)} 发起到货质检</button></div>
    ${UI.table({
      className: 'cf-table biz-table', rowKey: 'id', onRowClick: false,
      columns: [
        { title: '质检单号', width: '120px', render: q => `<span class="mono text-2">${q.code}</span>` },
        { title: '质检标题', render: q => `<span class="biz-title">${UI.esc(q.title)}</span>` },
        { title: '关联订单', width: '150px', render: q => `<span class="mono text-2">${UI.esc(q.orderCode || q.orderId || '--')}</span>` },
        { title: '供应商', width: '190px', render: q => `<span class="td-ellipsis">${UI.esc(q.supplierName || '--')}</span>` },
        { title: '质检结果', width: '100px', render: q => UI.tag(q.result || '待检', q.result === '合格' ? 'green' : q.result === '不合格' ? 'red' : 'orange') },
        { title: '评分', width: '80px', cellClass: 'cell-center', render: q => q.score || '--' },
        { title: '状态', width: '100px', render: q => UI.tag(q.status, q.status === '质检合格' ? 'green' : q.status === '审批中' ? 'blue' : 'gray') },
        { title: '操作', width: '160px', render: q => `<div class="biz-actions"><button class="btn btn-xs" data-act="center-quality-detail" data-id="${q.id}">详情</button>${q.status !== '质检合格' ? `<button class="btn btn-xs btn-primary" data-act="center-quality-flow" data-id="${q.id}">${q.instanceId ? '审批' : '发起质检'}</button>` : ''}</div>` }
      ],
      rows, emptyText: '暂无质检记录'
    })}`;
}

function returnListTab() {
  const rows = Biz.all('purchaseReturns');
  return `<div class="biz-toolbar" style="border-top:none"><div class="spacer"></div><button class="btn btn-sm btn-primary" data-act="center-new-return">${icon('plus', 13)} 发起采购退货</button></div>
    ${UI.table({
      className: 'cf-table biz-table', rowKey: 'id', onRowClick: false,
      columns: [
        { title: '退货单号', width: '120px', render: r => `<span class="mono text-2">${r.code}</span>` },
        { title: '退货标题', render: r => `<span class="biz-title">${UI.esc(r.title)}</span>` },
        { title: '供应商', width: '200px', render: r => `<span class="td-ellipsis">${UI.esc(r.supplierName)}</span>` },
        { title: '退货金额（元）', width: '140px', cellClass: 'cell-money', render: r => money(r.amount) },
        { title: '退货原因', width: '140px', render: r => UI.esc(r.reason || '--') },
        { title: '状态', width: '100px', render: r => UI.tag(r.status, { '处理中': 'orange', '已完成': 'green', '已驳回': 'red', '审批中': 'blue' }[r.status] || 'gray') },
        { title: '操作', width: '160px', render: r => `<div class="biz-actions"><button class="btn btn-xs" data-act="center-return-detail" data-id="${r.id}">详情</button>${r.instanceId ? `<button class="btn btn-xs btn-primary" data-act="center-return-flow" data-id="${r.id}">审批</button>` : `<button class="btn btn-xs btn-primary" data-act="center-return-flow" data-id="${r.id}">发起退货</button>`}</div>` }
      ],
      rows, emptyText: '暂无退货记录'
    })}`;
}

function openCenterInquiryForm() {
  const suppliers = Biz.all('suppliers').filter(s => s.status === '合格').slice(0, 6);
  const rowHTML = (i) => `<div class="form-grid cols-3" data-sup-row style="margin-bottom:8px">
    <div class="form-item"><label class="form-label">供应商 ${i + 1}</label><select class="select" data-sup><option value="">请选择</option>${suppliers.map(s => `<option value="${UI.esc(s.name)}">${UI.esc(s.name)}</option>`).join('')}</select></div>
    <div class="form-item"><label class="form-label">报价（元）</label><input class="input" type="number" min="0" step="0.01" data-price></div></div>`;
  UI.modal({
    title: '新建询价单', size: 'sm',
    body: `<div class="form-item"><label class="form-label"><span class="required">*</span>询价标题</label><input class="input" data-f="title" placeholder="如：服务器框架采购询价"></div>
      <div class="form-item"><label class="form-label">关联项目</label><select class="select" data-f="project"><option value="">不关联</option>${Biz.all('projects').map(p => `<option value="${UI.esc(p.name)}">${UI.esc(p.name)}</option>`).join('')}</select></div>
      <div>${rowHTML(0)}${rowHTML(1)}${rowHTML(2)}</div>`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-ok>创建询价单</button>`,
    onMount(el, close) {
      el.querySelector('[data-ok]').addEventListener('click', () => {
        try {
          const title = el.querySelector('[data-f="title"]').value.trim();
          const rows = [...el.querySelectorAll('[data-sup-row]')].map(r => ({ supplier: r.querySelector('[data-sup]').value, price: Number(r.querySelector('[data-price]').value) || 0 })).filter(r => r.supplier && r.price > 0);
          if (rows.length < 2) throw new Error('请至少选择 2 家供应商并填写报价');
          const inq = createInquiry(Biz, { title, projectName: el.querySelector('[data-f="project"]').value, suppliers: rows.map(r => r.supplier), quotes: rows.map(r => r.price) });
          close(); UI.toast(`询价单 ${inq.code} 已创建`); st().tab = 'inquiry'; refresh();
        } catch (e) { UI.toast(e.message, 'error'); }
      });
    }
  });
}

function openCenterInquiryDetail(id) {
  const q = Biz.get('purchaseInquiries', id);
  if (!q) return;
  const quotes = inquiryQuoteRows(q);
  UI.modal({
    title: `询价比价 · ${q.title}`, size: 'lg',
    body: `<div class="detail-list">${[['询价单号', q.code], ['关联项目', q.projectName || '--'], ['报价截止', q.deadline], ['当前状态', q.status], ['中选供应商', q.selectedSupplier || '未选定']].map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${v}</b></div>`).join('')}</div>
      <div class="biz-quote-grid" style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-top:14px">${quotes.map(x => `<div class="biz-quote ${x.selected ? 'selected' : ''} ${x.lowest ? 'best' : ''}">
        <div class="biz-quote-head"><div class="biz-quote-sup">${UI.esc(x.supplierName)}</div>${x.lowest ? '<span class="tag tag-green">最低价</span>' : ''}${x.selected ? '<span class="tag tag-blue">已选定</span>' : ''}</div>
        <div class="biz-quote-price">${money(x.price)}<span>元</span></div>
        <div class="biz-quote-meta"><div><span>交货周期</span><b>${x.deliveryDays || 7} 天</b></div><div><span>质保</span><b>${x.warranty || '3 年'}</b></div></div>
        <div class="biz-quote-actions"><button class="btn btn-sm" data-act="center-select-quote" data-id="${q.id}" data-sup="${UI.esc(x.supplierName)}">选定</button><button class="btn btn-sm btn-primary" data-act="center-select-order" data-id="${q.id}" data-sup="${UI.esc(x.supplierName)}">选定并转订单</button></div>
      </div>`).join('')}</div>
      ${q.instanceId ? `<div class="cf-section-title mt16">询价审批流程</div>${flowTrailHTML(Biz, q.instanceId, { actions: true })}` : ''}`,
    foot: `<button class="btn" data-close>关闭</button>`,
    onMount(el, close) {
      el.querySelectorAll('[data-act="center-select-quote"]').forEach(btn => btn.addEventListener('click', () => {
        try { selectInquirySupplier(Biz, q.id, btn.dataset.sup); UI.toast(`已选定：${btn.dataset.sup}`); close(); refresh(); } catch (e) { UI.toast(e.message, 'error'); }
      }));
      el.querySelectorAll('[data-act="center-select-order"]').forEach(btn => btn.addEventListener('click', () => {
        try { selectInquirySupplier(Biz, q.id, btn.dataset.sup); const o = inquiryToOrder(Biz, q.id, btn.dataset.sup); close(); UI.toast(`已选定并生成订单 ${o.code}`); refresh(); } catch (e) { UI.toast(e.message, 'error'); }
      }));
      if (q.instanceId) bindFlowActions(el, Biz, q.instanceId, () => { close(); refresh(); });
    }
  });
}

function openCenterQualityForm() {
  const orders = Biz.all('purchaseOrders');
  UI.modal({
    title: '发起到货质检', size: 'sm',
    body: `<div class="form-item"><label class="form-label">关联采购订单</label><select class="select" data-f="order">${orders.map(o => `<option value="${o.id}">${UI.esc(o.code + ' · ' + o.title)}</option>`).join('')}</select></div>
      <div class="form-grid"><div class="form-item"><label class="form-label">质检结论</label><select class="select" data-f="result"><option>合格</option><option>不合格</option></select></div><div class="form-item"><label class="form-label">评分</label><input class="input" type="number" min="0" max="100" value="92" data-f="score"></div></div>`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-ok>提交质检申请</button>`,
    onMount(el, close) {
      el.querySelector('[data-ok]').addEventListener('click', () => {
        try {
          const o = Biz.get('purchaseOrders', el.querySelector('[data-f="order"]').value);
          const check = Biz.create('qualityChecks', { code: Biz.nextCode('ZJ', 'quality'), title: `${o.title}-到货质检`, orderId: o.id, orderCode: o.code, supplierName: o.supplierName, result: el.querySelector('[data-f="result"]').value, score: Number(el.querySelector('[data-f="score"]').value) || 0, checker: Biz.currentUser().name, date: today(), issues: [], status: '审批中' });
          startQualityFlow(Biz, check.id);
          close(); UI.toast('质检申请已提交（f048）'); st().tab = 'quality'; refresh();
        } catch (e) { UI.toast(e.message, 'error'); }
      });
    }
  });
}

function openCenterReturnForm() {
  UI.modal({
    title: '发起采购退货', size: 'sm',
    body: `<div class="form-item"><label class="form-label"><span class="required">*</span>退货标题</label><input class="input" data-f="title" placeholder="如：服务器到货破损退货"></div>
      <div class="form-grid"><div class="form-item"><label class="form-label">退货金额（元）</label><input class="input" type="number" min="0" data-f="amount" value="0"></div>
      <div class="form-item"><label class="form-label">退货原因</label><select class="select" data-f="reason"><option>到货破损</option><option>型号不符</option><option>数量差异</option><option>质量问题</option></select></div></div>
      <div class="form-item"><label class="form-label">供应商</label><select class="select" data-f="supplier">${Biz.all('suppliers').map(s => `<option value="${UI.esc(s.name)}">${UI.esc(s.name)}</option>`).join('')}</select></div>`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-ok>提交退货申请</button>`,
    onMount(el, close) {
      el.querySelector('[data-ok]').addEventListener('click', () => {
        try {
          const title = el.querySelector('[data-f="title"]').value.trim();
          if (!title) throw new Error('请填写退货标题');
          const ret = Biz.create('purchaseReturns', { code: Biz.nextCode('TH', 'return'), title, supplierName: el.querySelector('[data-f="supplier"]').value, amount: Number(el.querySelector('[data-f="amount"]').value) || 0, reason: el.querySelector('[data-f="reason"]').value, status: '审批中', date: today(), handler: Biz.currentUser().name });
          startReturnFlow(Biz, ret.id);
          close(); UI.toast('采购退货已提交（f049）'); st().tab = 'return'; refresh();
        } catch (e) { UI.toast(e.message, 'error'); }
      });
    }
  });
}

/* ================= 主渲染 ================= */
function activeRows() {
  const tab = st().tab;
  if (tab === 'requirement') return filteredRequests('采购需求');
  if (tab === 'request') return filteredRequests('采购申请');
  if (tab === 'order') return filteredOrders('order');
  if (tab === 'receive') return filteredOrders('receive');
  if (tab === 'pay') return filteredOrders('pay');
  if (tab === 'inquiry') return Biz.all('purchaseInquiries');
  if (tab === 'quality') return Biz.all('qualityChecks');
  if (tab === 'return') return Biz.all('purchaseReturns');
  return [];
}

function bodyHTML() {
  const tab = st().tab;
  if (tab === 'requirement') return requirementTab();
  if (tab === 'request') return requestTab();
  if (tab === 'order') return orderTab();
  if (tab === 'receive') return receiveTab();
  if (tab === 'pay') return payTab();
  if (tab === 'compare') return compareTab();
  if (tab === 'inquiry') return inquiryListTab();
  if (tab === 'quality') return qualityListTab();
  if (tab === 'return') return returnListTab();
  return statsTab();
}

function toolbarHTML() {
  const tab = st().tab;
  const statuses = tab === 'order' || tab === 'receive' || tab === 'pay'
    ? ['执行中', '已收货', '已付款', '已完成']
    : ['草稿', '审批中', '已通过', '已驳回', '已转订单', '寻源完成'];
  if (tab === 'compare' || tab === 'stats' || tab === 'inquiry' || tab === 'quality' || tab === 'return') return '';
  return `<div class="biz-toolbar">
    <div class="search-box">${icon('search', 14)}<input data-q placeholder="搜索编号 / 标题 / 项目 / 申请人" value="${UI.esc(st().q)}"></div>
    <select class="select" data-filter-status style="width:150px"><option value="">全部状态</option>${statuses.map(s => `<option value="${s}" ${st().status === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
    <button class="btn btn-sm" data-act="reset-filter">${icon('refresh-cw', 13)} 重置</button>
    <div class="spacer"></div>
    <span class="table-tip">数据来源：业务中台 Biz · 共 ${activeRows().length} 条</span>
  </div>`;
}

export default {
  render(ctx) {
    if (!Biz.can('purchase')) return `<div class="page"><div class="empty-state" style="padding:90px 0"><div class="empty-icon">${icon('lock', 30)}</div><div class="empty-title">暂无采购管理访问权限</div><div class="empty-desc">当前角色（${UI.esc(Biz.currentUser().role)}）未开通采购管理权限，可在头像菜单切换演示角色</div></div></div>`;
    ensurePurchaseSeed(Biz);
    state = { tab: (ctx.query && ctx.query.tab) || 'request', q: '', status: '', page: 1, compareReq: null };
    return `<div class="page biz-page bizp-page">
      <div class="page-head">
        <div><div class="page-title">采购中心</div><div class="page-desc">采购需求 → 申请审批（f009）→ 询价比价（f010）→ 采购订单 → 收货确认 → 付款记账，全链路业务闭环</div></div>
        <div class="spacer"></div>
        <button class="btn" data-act="goto-supplier">${icon('factory', 14)} 供应商管理</button>
        <button class="btn" data-act="export">${icon('download', 14)} 导出</button>
        <button class="btn btn-primary" data-act="new-request">${icon('plus', 14)} 新建采购申请</button>
      </div>
      <div id="bizpStats">${statHTML()}</div>
      <section class="card biz-center">
        <div class="biz-tabs">${REQ_TABS.map(t => `<div class="biz-tab ${st().tab === t.key ? 'active' : ''}" data-tab="${t.key}">${icon(t.icon, 14)}${t.label}</div>`).join('')}</div>
        <div id="bizpToolbar">${toolbarHTML()}</div>
        <div id="bizpBody">${bodyHTML()}</div>
      </section>
    </div>`;
  },

  mount(ctx) {
    const root = document.querySelector('.bizp-page');
    if (!root) return;

    const refresh = () => {
      document.querySelector('#bizpStats').innerHTML = statHTML();
      document.querySelector('#bizpToolbar').innerHTML = toolbarHTML();
      const body = document.querySelector('#bizpBody');
      body.innerHTML = bodyHTML();
      if (st().tab === 'stats') renderCharts();
      bindInputs();
    };
    const bindInputs = () => {
      const q = document.querySelector('#bizpToolbar [data-q]');
      if (q) {
        q.addEventListener('keydown', (e) => { if (e.key === 'Enter') { st().q = q.value.trim(); st().page = 1; refresh(); } });
        q.addEventListener('input', () => { st().q = q.value.trim(); st().page = 1; refreshBodyOnly(); });
      }
      const sel = document.querySelector('#bizpToolbar [data-filter-status]');
      if (sel) sel.addEventListener('change', () => { st().status = sel.value; st().page = 1; refreshBodyOnly(); });
      const cmp = document.querySelector('#bizpBody [data-compare-select]');
      if (cmp) cmp.addEventListener('change', () => { st().compareReq = cmp.value; refreshBodyOnly(); });
    };
    const refreshBodyOnly = () => {
      const body = document.querySelector('#bizpBody');
      const qVal = st().q;
      body.innerHTML = bodyHTML();
      const q = document.querySelector('#bizpToolbar [data-q]');
      if (q && q.value !== qVal) q.value = qVal;
      if (st().tab === 'stats') renderCharts();
      bindInputs();
      if (q) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); }
    };

    /* ---------- 采购申请表单 ---------- */
    const openRequestForm = (presetType = '采购申请') => {
      const projects = Biz.all('projects');
      const depts = ['采购管理部', '数字化管理部', '项目管理部', '行政服务部', '财务资金部', '市场营销部', '客户服务部'];
      const rowHTML = () => `<tr data-item-row>
        <td><input class="input input-sm" data-item="name" placeholder="物品 / 服务名称"></td>
        <td><input class="input input-sm" data-item="spec" placeholder="规格型号"></td>
        <td style="width:80px"><input class="input input-sm" type="number" min="1" data-item="qty" value="1"></td>
        <td style="width:120px"><input class="input input-sm" type="number" min="0" step="0.01" data-item="price" value="0"></td>
        <td style="width:120px" class="cell-money" data-item-amount>0.00</td>
        <td style="width:60px"><button class="btn btn-xs" data-del-item>移除</button></td></tr>`;
      const m = UI.modal({
        title: presetType === '采购需求' ? '新建采购需求' : '新建采购申请',
        size: 'lg',
        body: `<div class="form-grid cols-3">
            <div class="form-item"><label class="form-label"><span class="required">*</span>${presetType}名称</label><input class="input" data-f="title" placeholder="请输入采购标题"></div>
            <div class="form-item"><label class="form-label"><span class="required">*</span>关联项目</label><select class="select" data-f="projectId"><option value="">请选择项目</option>${projects.map(p => `<option value="${p.id}">${UI.esc(p.name)}</option>`).join('')}</select></div>
            <div class="form-item"><label class="form-label">需求部门</label><select class="select" data-f="dept">${depts.map(d => `<option value="${d}" ${d === Biz.currentUser().dept ? 'selected' : ''}>${d}</option>`).join('')}</select></div>
            <div class="form-item"><label class="form-label">期望到货日期</label><input class="input" type="date" data-f="deadline" value="${new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10)}"></div>
            <div class="form-item"><label class="form-label">采购类别</label><select class="select" data-f="category">${['IT 设备', '主辅料', '固定资产', '服务采购', '办公用品'].map(c => `<option>${c}</option>`).join('')}</select></div>
            <div class="form-item"><label class="form-label">附件</label><input class="input" type="file" data-f="attachment"></div>
          </div>
          <div class="biz-items-head"><div class="cf-section-title">采购明细</div><button class="btn btn-xs" data-add-item>${icon('plus', 12)} 添加明细行</button></div>
          <table class="data-table biz-items-table"><thead><tr><th>物品名称</th><th>规格型号</th><th>数量</th><th>单价（元）</th><th>金额（元）</th><th></th></tr></thead><tbody data-item-body>${rowHTML()}${rowHTML()}</tbody></table>
          <div class="biz-form-total">合计金额：<b data-total>0.00</b> 元</div>
          <div class="form-grid">
            <div class="form-item" style="grid-column:1/-1"><label class="form-label">申请说明</label><textarea class="textarea" data-f="remark" placeholder="请说明采购背景、用途与交付要求">项目交付需要，请优先安排采购。</textarea></div>
          </div>
          <div class="notice-bar">${icon('info', 14)}提交后将发起「采购申请」审批流程（f009），审批通过后可选择供应商转为采购订单。</div>`,
        foot: `<button class="btn" data-close>取消</button><button class="btn" data-save-draft>保存草稿</button><button class="btn btn-primary" data-submit-flow>提交审批</button>`,
        onMount(el, close) {
          const body = el.querySelector('[data-item-body]');
          const recalc = () => {
            let total = 0;
            el.querySelectorAll('[data-item-row]').forEach(row => {
              const qty = Number(row.querySelector('[data-item="qty"]').value) || 0;
              const price = Number(row.querySelector('[data-item="price"]').value) || 0;
              const amount = qty * price;
              row.querySelector('[data-item-amount]').textContent = money(amount);
              total += amount;
            });
            el.querySelector('[data-total]').textContent = money(total);
          };
          el.addEventListener('input', (e) => { if (e.target.closest('[data-item]')) recalc(); });
          el.addEventListener('click', (e) => {
            if (e.target.closest('[data-add-item]')) { body.insertAdjacentHTML('beforeend', rowHTML()); recalc(); }
            if (e.target.closest('[data-del-item]')) {
              const rows = el.querySelectorAll('[data-item-row]');
              if (rows.length <= 1) return UI.toast('至少保留一行采购明细', 'warn');
              e.target.closest('[data-item-row]').remove(); recalc();
            }
          });
          recalc();
          const collect = () => {
            const title = el.querySelector('[data-f="title"]').value.trim();
            if (!title) throw new Error('请填写采购名称');
            const projectId = el.querySelector('[data-f="projectId"]').value;
            if (!projectId) throw new Error('请选择关联项目');
            const project = Biz.get('projects', projectId);
            const items = [...el.querySelectorAll('[data-item-row]')].map(row => {
              const name = row.querySelector('[data-item="name"]').value.trim();
              const spec = row.querySelector('[data-item="spec"]').value.trim();
              const qty = Number(row.querySelector('[data-item="qty"]').value) || 0;
              const price = Number(row.querySelector('[data-item="price"]').value) || 0;
              return { name, spec, qty, price, amount: Math.round(qty * price * 100) / 100 };
            }).filter(it => it.name);
            if (!items.length) throw new Error('请至少填写一行有效采购明细');
            if (items.some(it => !(it.qty > 0))) throw new Error('采购数量必须大于 0');
            if (items.some(it => !(it.price > 0))) throw new Error('采购单价必须大于 0');
            const amount = items.reduce((s, it) => s + it.amount, 0);
            const file = el.querySelector('[data-f="attachment"]');
            return {
              title, projectId, projectName: project ? project.name : '', dept: el.querySelector('[data-f="dept"]').value,
              deadline: el.querySelector('[data-f="deadline"]').value, category: el.querySelector('[data-f="category"]').value,
              amount, items, remark: el.querySelector('[data-f="remark"]').value.trim(),
              attachment: file && file.files && file.files[0] ? file.files[0].name : ''
            };
          };
          const save = (submit) => {
            try {
              const data = collect();
              const row = createRequest(Biz, { type: presetType, ...data });
              close();
              if (submit) { submitRequest(Biz, row.id); UI.toast('采购申请已提交审批（f009）'); }
              else UI.toast('采购申请已保存为草稿');
              st().tab = presetType === '采购需求' ? 'requirement' : 'request';
              root.querySelectorAll('.biz-tab').forEach(t => t.classList.toggle('active', t.dataset.tab === st().tab));
              refresh();
            } catch (e) { UI.toast(e.message, 'error'); }
          };
          el.querySelector('[data-save-draft]').addEventListener('click', () => save(false));
          el.querySelector('[data-submit-flow]').addEventListener('click', () => save(true));
        }
      });
      return m;
    };

    /* ---------- 通用详情 ---------- */
    const openRequestDetail = (id) => {
      const r = Biz.get('purchaseRequests', id);
      if (!r) return;
      const m = UI.modal({
        title: `${r.title}`,
        size: 'lg',
        body: `<div class="biz-detail-head">
            <div><span class="tag tag-blue">${r.type}</span><span class="mono text-3">${r.code}</span>${statusTag(r.status)}</div>
            <div class="spacer"></div><span class="f12 text-3">申请人：${UI.esc(r.applicant)} · ${UI.esc(r.dept || '')}</span>
          </div>
          <div class="detail-list">
            ${[['关联项目', UI.esc(r.projectName || '--')], ['采购金额', money(r.amount) + ' 元'], ['期望到货', date(r.deadline)], ['创建日期', date(r.createdAt)], ['当前状态', r.status], ['审批结果', r.approveResult || '--']].map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${v}</b></div>`).join('')}
          </div>
          <div class="cf-section-title mt16">采购明细</div>
          ${UI.table({ columns: [{ title: '物品名称', key: 'name' }, { title: '规格型号', key: 'spec' }, { title: '数量', width: '80px', cellClass: 'cell-center', key: 'qty' }, { title: '单价（元）', width: '120px', cellClass: 'cell-money', render: it => money(it.price) }, { title: '金额（元）', width: '130px', cellClass: 'cell-money', render: it => money(it.amount) }], rows: r.items || [], onRowClick: false })}
          <div class="biz-form-total">合计：<b>${money(r.amount)}</b> 元${r.attachment ? ` · 附件：${UI.esc(r.attachment)}` : ''}</div>
          ${r.remark ? `<div class="biz-detail-remark">说明：${UI.esc(r.remark)}</div>` : ''}
          <div class="cf-section-title mt16">审批流程</div>
          ${flowTrailHTML(Biz, r.instanceId, { actions: true })}`,
        foot: `<button class="btn" data-close>关闭</button>${(r.status === '草稿' || r.status === '已驳回') ? `<button class="btn btn-primary" data-detail-submit>提交审批</button>` : ''}${r.status === '已通过' || r.status === '寻源完成' ? `<button class="btn btn-primary" data-detail-order>转采购订单</button>` : ''}`,
        onMount(el, close) {
          bindFlowActions(el, Biz, r.instanceId, () => { close(); refresh(); });
          el.querySelector('[data-detail-submit]')?.addEventListener('click', () => { try { close(); submitRequest(Biz, r.id); UI.toast('已提交审批'); refresh(); } catch (e) { UI.toast(e.message, 'error'); } });
          el.querySelector('[data-detail-order]')?.addEventListener('click', () => { close(); openToOrder(r.id); });
        }
      });
      return m;
    };

    const openOrderDetail = (id) => {
      const o = Biz.get('purchaseOrders', id);
      if (!o) return;
      UI.modal({
        title: `采购订单 ${o.code}`,
        size: 'lg',
        body: `<div class="biz-detail-head"><div><span class="tag tag-blue">采购订单</span>${statusTag(o.status)}</div><div class="spacer"></div><span class="f12 text-3">采购员：${UI.esc(o.buyer || '--')}</span></div>
          <div class="detail-list">
            ${[['订单名称', UI.esc(o.title)], ['供应商', UI.esc(o.supplierName)], ['关联项目', UI.esc(o.projectName || '--')], ['订单金额', money(o.amount) + ' 元'], ['下单日期', date(o.orderDate)], ['交付日期', date(o.deliveryDate)], ['收货状态', o.received ? `已收货（${date(o.receivedAt)}）` : (isOverdue(o) ? '已逾期未收货' : '待收货')], ['付款状态', o.paid ? `已付款（${date(o.paidAt)}）` : '待付款']].map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${v}</b></div>`).join('')}
          </div>
          <div class="cf-section-title mt16">订单明细</div>
          ${UI.table({ columns: [{ title: '物品名称', key: 'name' }, { title: '规格型号', key: 'spec' }, { title: '数量', width: '80px', cellClass: 'cell-center', key: 'qty' }, { title: '单价（元）', width: '120px', cellClass: 'cell-money', render: it => money(it.price) }, { title: '金额（元）', width: '130px', cellClass: 'cell-money', render: it => money(it.amount) }], rows: o.items || [], onRowClick: false })}`,
        foot: `<button class="btn" data-close>关闭</button>${!o.received ? `<button class="btn btn-primary" data-detail-receive>确认收货</button>` : (!o.paid ? `<button class="btn btn-primary" data-detail-pay>发起付款</button>` : '')}`,
        onMount(el, close) {
          el.querySelector('[data-detail-receive]')?.addEventListener('click', () => { try { Biz.receiveOrder(o.id); UI.toast('收货确认成功'); close(); refresh(); } catch (e) { UI.toast(e.message, 'error'); } });
          el.querySelector('[data-detail-pay]')?.addEventListener('click', () => { try { Biz.payOrder(o.id); UI.toast('付款成功，已生成付款流水'); close(); refresh(); } catch (e) { UI.toast(e.message, 'error'); } });
        }
      });
    };

    const openToOrder = (requestId) => {
      const r = Biz.get('purchaseRequests', requestId);
      if (!r) return;
      const quotes = quotesOf(Biz, requestId);
      const suppliers = Biz.all('suppliers').filter(s => s.status === '合格');
      const best = quotes.find(q => q.selected) || quotes.slice().sort((a, b) => a.price - b.price)[0];
      const defaultSup = r.selectedSupplierId || (best && best.supplierId) || r.supplierId || (suppliers[0] || {}).id;
      UI.modal({
        title: '采购申请转订单',
        size: 'sm',
        body: `<div class="detail-list">${[['申请编号', r.code], ['申请名称', UI.esc(r.title)], ['采购金额', money(r.amount) + ' 元'], ['关联项目', UI.esc(r.projectName || '--')]].map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${v}</b></div>`).join('')}</div>
          <div class="form-grid mt16">
            <div class="form-item"><label class="form-label"><span class="required">*</span>选择供应商</label><select class="select" data-f="supplier">${suppliers.map(s => `<option value="${s.id}" ${s.id === defaultSup ? 'selected' : ''}>${UI.esc(s.name)}</option>`).join('')}</select></div>
            <div class="form-item"><label class="form-label">交付日期</label><input class="input" type="date" data-f="delivery" value="${new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)}"></div>
          </div>
          ${best ? `<div class="notice-bar">${icon('scale', 14)}比价建议：${UI.esc(best.supplierName)} 报价 ${money(best.price)} 元，交货 ${best.deliveryDays} 天${best.selected ? '（已选定）' : ''}</div>` : `<div class="notice-bar warn">${icon('info', 14)}该申请尚未进行询价比价，可直接指定合格供应商下单。</div>`}`,
        foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-ok>生成采购订单</button>`,
        onMount(el, close) {
          el.querySelector('[data-ok]').addEventListener('click', () => {
            try {
              const supplierId = el.querySelector('[data-f="supplier"]').value;
              const delivery = el.querySelector('[data-f="delivery"]').value;
              const order = requestToOrder(Biz, r.id, supplierId, delivery);
              close(); UI.toast(`采购订单 ${order.code} 已生成`);
              st().tab = 'order'; root.querySelectorAll('.biz-tab').forEach(t => t.classList.toggle('active', t.dataset.tab === 'order'));
              refresh();
            } catch (e) { UI.toast(e.message, 'error'); }
          });
        }
      });
    };

    const openFlowModal = (instanceId) => {
      if (!instanceId) return UI.toast('未找到关联审批流程', 'warn');
      UI.modal({
        title: '审批流程 · 采购申请',
        size: 'lg',
        body: flowTrailHTML(Biz, instanceId, { actions: true }),
        foot: `<button class="btn" data-close>关闭</button><button class="btn btn-primary" data-flow-all>同意（全部节点）</button>`,
        onMount(el, close) {
          const done = () => { close(); refresh(); };
          bindFlowActions(el, Biz, instanceId, done);
          el.querySelector('[data-flow-all]').addEventListener('click', () => {
            try { approveInstance(Biz, instanceId, '同意（采购中心审批）'); UI.toast('采购申请审批通过'); done(); } catch (e) { UI.toast(e.message, 'error'); }
          });
        }
      });
    };

    /* ---------- 事件委托 ---------- */
    root.addEventListener('click', (e) => {
      const tab = e.target.closest('.biz-tab');
      if (tab) {
        st().tab = tab.dataset.tab; st().page = 1; st().q = ''; st().status = '';
        root.querySelectorAll('.biz-tab').forEach(t => t.classList.toggle('active', t === tab));
        document.querySelector('#bizpToolbar').innerHTML = toolbarHTML();
        document.querySelector('#bizpBody').innerHTML = bodyHTML();
        if (st().tab === 'stats') renderCharts();
        bindInputs();
        return;
      }
      const pg = e.target.closest('.pager .pg');
      if (pg) { if (!pg.classList.contains('disabled') && !pg.classList.contains('active')) { st().page = Number(pg.dataset.page) || 1; document.querySelector('#bizpBody').innerHTML = bodyHTML(); } return; }
      const el = e.target.closest('[data-act]');
      if (!el) return;
      const act = el.dataset.act;
      const id = el.dataset.id;
      try {
        if (act === 'new-request') openRequestForm(st().tab === 'requirement' ? '采购需求' : '采购申请');
        else if (act === 'export') {
          const map = { requirement: ['purchaseRequests', '采购需求'], request: ['purchaseRequests', '采购申请'], order: ['purchaseOrders', '采购订单'], receive: ['purchaseOrders', '收货管理'], pay: ['purchaseOrders', '付款管理'], inquiry: ['purchaseInquiries', '询价单'], quality: ['qualityChecks', '到货质检'], return: ['purchaseReturns', '采购退货'], compare: ['purchaseInquiries', '询价比价'], stats: ['purchaseOrders', '采购统计'] };
          const [entity, label] = map[st().tab] || ['purchaseRequests', '采购数据'];
          exportRows(Biz, '采购-' + label, entity, activeRows().length ? activeRows() : Biz.all(entity));
        }
        else if (act === 'goto-supplier') navigate('/suppliers');
        else if (act === 'reset-filter') { st().q = ''; st().status = ''; st().page = 1; refresh(); }
        else if (act === 'detail-request') openRequestDetail(id);
        else if (act === 'detail-order') openOrderDetail(id);
        else if (act === 'submit-request') { submitRequest(Biz, id); UI.toast('已提交采购审批（f009）'); refresh(); }
        else if (act === 'approve-flow') openFlowModal(el.dataset.inst);
        else if (act === 'to-order') openToOrder(id);
        else if (act === 'compare') { st().tab = 'compare'; st().compareReq = id; root.querySelectorAll('.biz-tab').forEach(t => t.classList.toggle('active', t.dataset.tab === 'compare')); document.querySelector('#bizpToolbar').innerHTML = ''; document.querySelector('#bizpBody').innerHTML = bodyHTML(); bindInputs(); }
        else if (act === 'receive-order') {
          UI.confirm({ title: '确认收货', text: '确认该采购订单已到货并验收合格？确认后订单状态更新为已收货，可发起付款。', onOk() { try { Biz.receiveOrder(id); UI.toast('收货确认成功'); refresh(); } catch (err) { UI.toast(err.message, 'error'); } } });
        }
        else if (act === 'pay-order') {
          UI.confirm({ title: '采购付款', text: '确认对该订单发起付款？付款后将生成付款流水，并占用对应部门预算。', onOk() { try { Biz.payOrder(id); UI.toast('付款成功，付款流水已生成'); refresh(); } catch (err) { UI.toast(err.message, 'error'); } } });
        }
        else if (act === 'del-request') {
          UI.confirm({ title: '删除采购申请', text: '确认删除该草稿采购申请？', danger: true, onOk() { Biz.remove('purchaseRequests', id); UI.toast('已删除'); refresh(); } });
        }
        else if (act === 'convert-requirement') {
          const r = Biz.get('purchaseRequests', id);
          if (r) { Biz.update('purchaseRequests', id, { type: '采购申请', status: '草稿' }); UI.toast('采购需求已转为采购申请'); refresh(); }
        }
        else if (act === 'select-quote') { selectQuote(Biz, el.dataset.qid); UI.toast('已选定该供应商报价'); refreshBodyOnly(); }
        else if (act === 'award-quote') {
          const q = selectQuote(Biz, el.dataset.qid);
          openToOrder(q.requestId);
        }
        else if (act === 'sourcing-flow') {
          const r = Biz.get('purchaseRequests', id || st().compareReq);
          startSourcingFlow(Biz, r.id); UI.toast('已发起采购寻源审批（f010）'); refresh(); renderCharts();
        }
        else if (act === 'center-new-inquiry') openCenterInquiryForm();
        else if (act === 'center-inquiry-detail') openCenterInquiryDetail(id);
        else if (act === 'center-inquiry-flow') {
          const q = Biz.get('purchaseInquiries', id);
          if (q.instanceId) { UI.modal({ title: '询价审批', size: 'lg', body: flowTrailHTML(Biz, q.instanceId, { actions: true }), foot: `<button class="btn" data-close>关闭</button>` }); return; }
          submitPurchaseFlow(Biz, 'f045', { title: `询价单发起：${q.title}`, amount: Math.min(...(q.quotes || [0])), related: { entity: 'purchaseInquiries', id: q.id }, form: { suppliers: q.suppliers } });
          UI.toast('询价审批已发起（f045）'); refresh();
        }
        else if (act === 'center-inquiry-order') { const o = inquiryToOrder(Biz, id); UI.toast(`订单 ${o.code} 已生成`); refresh(); }
        else if (act === 'center-select-quote') { selectInquirySupplier(Biz, id, el.dataset.sup); UI.toast(`已选定：${el.dataset.sup}`); document.querySelectorAll('.modal-mask').forEach(m => m.remove()); refresh(); }
        else if (act === 'center-select-order') { selectInquirySupplier(Biz, id, el.dataset.sup); const o = inquiryToOrder(Biz, id, el.dataset.sup); document.querySelectorAll('.modal-mask').forEach(m => m.remove()); UI.toast(`已选定并生成订单 ${o.code}`); refresh(); }
        else if (act === 'center-new-quality') openCenterQualityForm();
        else if (act === 'center-quality-flow') { const q = Biz.get('qualityChecks', id); if (q.instanceId) throw new Error('质检审批流程已发起，请至流程中心处理'); startQualityFlow(Biz, id); UI.toast('质检申请已发起（f048）'); refresh(); }
        else if (act === 'center-quality-detail') { const q = Biz.get('qualityChecks', id); UI.modal({ title: `质检详情 ${q.code}`, size: 'sm', body: `<div class="detail-list">${[['质检标题', q.title], ['关联订单', q.orderCode || q.orderId], ['供应商', q.supplierName], ['质检结果', q.result], ['评分', q.score], ['问题描述', (q.issues || []).join('、') || '无'], ['状态', q.status]].map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${v}</b></div>`).join('')}</div>${q.instanceId ? `<div class="cf-section-title mt16">审批流程</div>${flowTrailHTML(Biz, q.instanceId, { actions: true })}` : ''}`, foot: `<button class="btn" data-close>关闭</button>` }); }
        else if (act === 'center-new-return') openCenterReturnForm();
        else if (act === 'center-return-flow') { const r = Biz.get('purchaseReturns', id); if (r.instanceId) throw new Error('退货审批流程已发起，请至流程中心处理'); startReturnFlow(Biz, id); UI.toast('退货申请已发起（f049）'); refresh(); }
        else if (act === 'center-return-detail') { const r = Biz.get('purchaseReturns', id); UI.modal({ title: `退货详情 ${r.code}`, size: 'sm', body: `<div class="detail-list">${[['退货标题', r.title], ['供应商', r.supplierName], ['退货金额', money(r.amount) + ' 元'], ['退货原因', r.reason], ['处理人', r.handler], ['状态', r.status]].map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${v}</b></div>`).join('')}</div>${r.instanceId ? `<div class="cf-section-title mt16">审批流程</div>${flowTrailHTML(Biz, r.instanceId, { actions: true })}` : ''}`, foot: `<button class="btn" data-close>关闭</button>` }); }
      } catch (err) { UI.toast(err.message, 'error'); }
    });

    bindInputs();
    if (ctx.query && ctx.query.action === 'new') setTimeout(() => openRequestForm('采购申请'), 200);
  },
  manualTabs: true
};
