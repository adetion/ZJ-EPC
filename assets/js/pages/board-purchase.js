/* ============================================================
   中建数智平台 · 采购看板（Biz 实时业务）
   采购任务看板 / 询价比价 / 到货质检 / 采购退货 / 供应商绩效 / 采购分析
   ============================================================ */
import { icon } from '../core/icons.js';
import * as UI from '../core/ui.js';
import * as C from '../core/charts.js';
import { Biz } from '../core/biz.js';
import { navigate } from '../core/router.js';
import { optDonut, optLine, optRank } from '../core/board.js';
import {
  ensurePurchaseSeed, approveInstance, flowTrailHTML, bindFlowActions, exportRows,
  createInquiry, inquiryQuoteRows, selectInquirySupplier, inquiryToOrder,
  startQualityFlow, startReturnFlow, startSupplierRatingFlow, submitPurchaseFlow, isOverdue
} from '../modules/purchase.js';

const money = (n) => Number(n || 0).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const wan = (n) => (Number(n || 0) / 10000).toFixed(2);
const date = (v) => v ? String(v).slice(0, 10) : '--';
const today = () => new Date().toISOString().slice(0, 10);
const STATUS_TAG = { '比价中': 'blue', '已选定': 'cyan', '已转订单': 'green', '已完成': 'green', '已驳回': 'red', '招标中': 'purple', '待质检': 'orange', '质检合格': 'green', '质检不合格': 'red', '审批中': 'blue', '处理中': 'orange' };
const TABS = [
  { key: 'board', label: '采购任务看板', icon: 'layout-dashboard' },
  { key: 'inquiry', label: '询价比价', icon: 'search' },
  { key: 'quality', label: '到货质检', icon: 'badge-check' },
  { key: 'return', label: '采购退货', icon: 'truck' },
  { key: 'supplier', label: '供应商绩效', icon: 'star' },
  { key: 'analysis', label: '采购分析', icon: 'chart-column' }
];
let state = { tab: 'board' };
const st = () => state;

/* ================= 数据 ================= */
function data() {
  const inquiries = Biz.all('purchaseInquiries');
  const checks = Biz.all('qualityChecks');
  const returns = Biz.all('purchaseReturns');
  const orders = Biz.all('purchaseOrders');
  const suppliers = Biz.all('suppliers');
  const requests = Biz.all('purchaseRequests');
  const received = orders.filter(o => o.received);
  const onTime = received.filter(o => !o.receivedAt || !o.deliveryDate || o.receivedAt <= o.deliveryDate).length;
  const checked = checks.filter(c => ['合格', '不合格'].includes(c.result));
  const passed = checked.filter(c => c.result === '合格').length;
  return { inquiries, checks, returns, orders, suppliers, requests, received, onTime, checked, passed };
}

function kpiHTML() {
  const d = data();
  const items = [
    { label: '采购总额', value: wan(d.orders.reduce((s, o) => s + Number(o.amount || 0), 0)), unit: '万元', sub: `${d.orders.length} 张采购订单`, icon: 'shopping-cart' },
    { label: '在途订单', value: d.orders.filter(o => !o.received).length, unit: '单', sub: `待收货金额 ${wan(d.orders.filter(o => !o.received).reduce((s, o) => s + Number(o.amount || 0), 0))} 万元`, icon: 'package' },
    { label: '到货及时率', value: d.received.length ? Math.round(d.onTime / d.received.length * 100) : 100, unit: '%', sub: `已收货 ${d.received.length} 单`, icon: 'timer' },
    { label: '质检合格率', value: d.checked.length ? Math.round(d.passed / d.checked.length * 100) : 100, unit: '%', sub: `已质检 ${d.checked.length} 单`, icon: 'badge-check' },
    { label: '退货金额', value: wan(d.returns.reduce((s, r) => s + Number(r.amount || 0), 0)), unit: '万元', sub: `退货 ${d.returns.length} 单`, icon: 'truck' },
    { label: '合格供应商', value: d.suppliers.filter(s => s.status === '合格').length, unit: '家', sub: `在库 ${d.suppliers.length} 家`, icon: 'factory' }
  ];
  return `<div class="biz-stats">${items.map(it => `<div class="biz-stat">
    <div class="biz-stat-label">${icon(it.icon, 14)} ${it.label}</div>
    <div class="biz-stat-value">${it.value}<span>${it.unit}</span></div>
    <div class="biz-stat-sub">${it.sub}</div></div>`).join('')}</div>`;
}

/* ================= 任务看板 ================= */
function boardTab() {
  const d = data();
  const cols = [
    { key: 'plan', label: '需求计划', color: 'gray', rows: d.requests.filter(r => r.status === '草稿').map(r => ({ entity: 'purchaseRequests', id: r.id, title: r.title, code: r.code, owner: r.applicant, amount: r.amount, sub: '待提交' })) },
    { key: 'approve', label: '审批中', color: 'blue', rows: d.requests.filter(r => r.status === '审批中').map(r => ({ entity: 'purchaseRequests', id: r.id, title: r.title, code: r.code, owner: r.applicant, amount: r.amount, sub: '采购审批 f009' })) },
    { key: 'inquiry', label: '询比价中', color: 'cyan', rows: d.inquiries.filter(q => ['比价中', '招标中'].includes(q.status)).map(q => ({ entity: 'purchaseInquiries', id: q.id, title: q.title, code: q.code, owner: q.owner, amount: Math.min(...(q.quotes || [0])), sub: `${(q.suppliers || []).length} 家报价` })) },
    { key: 'award', label: '已选定待下单', color: 'purple', rows: d.inquiries.filter(q => q.status === '已选定').map(q => ({ entity: 'purchaseInquiries', id: q.id, title: q.title, code: q.code, owner: q.owner, amount: q.selectedPrice || 0, sub: `中选 ${q.selectedSupplier}` })) },
    { key: 'order', label: '订单执行', color: 'orange', rows: d.orders.filter(o => !o.received && !o.paid).map(o => ({ entity: 'purchaseOrders', id: o.id, title: o.title, code: o.code, owner: o.supplierName, amount: o.amount, sub: isOverdue(o) ? '到货逾期' : `交期 ${date(o.deliveryDate)}`, warn: isOverdue(o) })) },
    { key: 'done', label: '已收货 / 已付款', color: 'green', rows: d.orders.filter(o => o.received).map(o => ({ entity: 'purchaseOrders', id: o.id, title: o.title, code: o.code, owner: o.supplierName, amount: o.amount, sub: o.paid ? '已付款' : '待付款' })) }
  ];
  return `<div class="bd2-kanban">${cols.map(c => `<div class="bd2-col">
    <div class="bd2-col-head ${c.color}"><span class="bd2-dot"></span>${c.label}<span class="bd2-count">${c.rows.length}</span></div>
    <div class="bd2-col-body">${c.rows.slice(0, 6).map(r => `<div class="bd2-card" data-recdet="${r.entity}:${r.id}">
      <div class="bd2-card-title">${UI.esc(r.title)}</div>
      <div class="bd2-card-meta"><span>${UI.esc(r.code)}</span><span>${UI.esc(r.owner || '--')}</span></div>
      <div class="bd2-card-foot"><span class="bd2-amount">${money(r.amount)} 元</span><span class="tag ${r.warn ? 'tag-red' : 'tag-gray'}">${UI.esc(r.sub)}</span></div>
    </div>`).join('') || '<div class="bd2-empty">暂无任务</div>'}
    ${c.rows.length > 6 ? `<div class="bd2-more">另有 ${c.rows.length - 6} 条</div>` : ''}
    <div class="bd2-sum">合计 ${wan(c.rows.reduce((s, r) => s + Number(r.amount || 0), 0))} 万元</div></div>
  </div>`).join('')}</div>
  <div class="biz-hint" style="margin:10px 0 0">${icon('info', 13)} 点击任务卡可查看业务详情；采购申请审批通过后可转订单，询价单选定供应商后可一键转订单。</div>`;
}

/* ================= 询价比价 ================= */
function inquiryTab() {
  const rows = Biz.all('purchaseInquiries');
  return `<div class="biz-hint">${icon('search', 13)} 询价单支持多供应商报价对比，选定中选供应商后可一键转采购订单。<button class="btn btn-sm btn-primary" style="margin-left:auto" data-act="new-inquiry">${icon('plus', 13)} 新建询价单</button></div>
    ${UI.table({
      className: 'cf-table biz-table', rowKey: 'id', onRowClick: false,
      columns: [
        { title: '询价单号', width: '126px', render: q => `<span class="mono text-2">${q.code}</span>` },
        { title: '询价标题', render: q => `<span class="biz-title">${UI.esc(q.title)}</span>` },
        { title: '关联项目', width: '190px', render: q => `<span class="td-ellipsis">${UI.esc(q.projectName || '--')}</span>` },
        { title: '供应商数', width: '86px', cellClass: 'cell-center', render: q => (q.suppliers || []).length },
        { title: '最低报价（元）', width: '140px', cellClass: 'cell-money', render: q => money(Math.min(...(q.quotes || [0]))) },
        { title: '中选供应商', width: '180px', render: q => q.selectedSupplier ? `<span class="tag tag-green">${UI.esc(q.selectedSupplier)}</span>` : '<span class="text-3">未选定</span>' },
        { title: '状态', width: '96px', render: q => UI.tag(q.status, STATUS_TAG[q.status] || 'gray') },
        { title: '截止日期', width: '110px', cellClass: 'mono text-2', render: q => q.deadline },
        { title: '操作', width: '260px', render: q => `<div class="biz-actions">
          <button class="btn btn-xs" data-act="inquiry-detail" data-id="${q.id}">比价详情</button>
          ${!q.instanceId ? `<button class="btn btn-xs" data-act="inquiry-flow" data-id="${q.id}">发起询价审批</button>` : ''}
          ${q.status === '已选定' && !q.orderId ? `<button class="btn btn-xs btn-primary" data-act="inquiry-order" data-id="${q.id}">转订单</button>` : ''}
        </div>` }
      ],
      rows, emptyText: '暂无询价单'
    })}`;
}

function inquiryDetail(id) {
  const q = Biz.get('purchaseInquiries', id);
  if (!q) return;
  const quotes = inquiryQuoteRows(q);
  UI.modal({
    title: `询价比价 · ${q.title}`, size: 'lg',
    body: `<div class="biz-detail-head"><div><span class="tag tag-blue">${q.code}</span>${UI.tag(q.status, STATUS_TAG[q.status] || 'gray')}</div><div class="spacer"></div><span class="f12 text-3">关联项目：${UI.esc(q.projectName || '--')} · 截止 ${q.deadline}</span></div>
      <div class="bd2-quote-grid">${quotes.map(x => `<div class="bd2-quote ${x.selected ? 'selected' : ''} ${x.lowest ? 'best' : ''}">
        <div class="bd2-quote-head"><b>${UI.esc(x.supplierName)}</b>${x.lowest ? '<span class="tag tag-green">最低价</span>' : ''}${x.selected ? '<span class="tag tag-blue">已选定</span>' : ''}</div>
        <div class="bd2-quote-price">${money(x.price)}<span>元</span></div>
        <div class="bd2-quote-meta"><span>交货周期 <b>${x.deliveryDays || 7} 天</b></span><span>质保 <b>${x.warranty || '3 年'}</b></span></div>
        <div class="biz-actions" style="margin-top:10px">
          <button class="btn btn-xs" data-act="select-quote" data-id="${q.id}" data-sup="${UI.esc(x.supplierName)}">选定该供应商</button>
          <button class="btn btn-xs btn-primary" data-act="select-and-order" data-id="${q.id}" data-sup="${UI.esc(x.supplierName)}">选定并转订单</button>
        </div>
      </div>`).join('')}</div>
      <div class="cf-section-title mt16">询价流程</div>
      ${q.instanceId ? flowTrailHTML(Biz, q.instanceId, { actions: true }) : '<div class="text-3 f12">尚未发起询价审批流程（f045）</div>'}`,
    foot: `<button class="btn" data-close>关闭</button>${!q.instanceId ? '<button class="btn btn-primary" data-start-flow>发起询价审批（f045）</button>' : (q.status === '已选定' ? '<button class="btn btn-primary" data-to-order>选定并转采购订单</button>' : '')}`,
    onMount(el, close) {
      if (q.instanceId) bindFlowActions(el, Biz, q.instanceId, () => { close(); refresh(); });
      el.querySelectorAll('[data-act="select-quote"]').forEach(btn => btn.addEventListener('click', () => {
        try { selectInquirySupplier(Biz, q.id, btn.dataset.sup); UI.toast(`已选定供应商：${btn.dataset.sup}`); close(); refresh(); } catch (e) { UI.toast(e.message, 'error'); }
      }));
      el.querySelectorAll('[data-act="select-and-order"]').forEach(btn => btn.addEventListener('click', () => {
        try { selectInquirySupplier(Biz, q.id, btn.dataset.sup); const o = inquiryToOrder(Biz, q.id, btn.dataset.sup); close(); UI.toast(`已选定并生成订单 ${o.code}`); refresh(); } catch (e) { UI.toast(e.message, 'error'); }
      }));
      el.querySelector('[data-start-flow]')?.addEventListener('click', () => {
        try {
          submitPurchaseFlow(Biz, 'f045', { title: `询价单发起：${q.title}`, amount: Math.min(...(q.quotes || [0])), related: { entity: 'purchaseInquiries', id: q.id }, form: { suppliers: q.suppliers } });
          close(); UI.toast('询价审批已发起（f045）'); refresh();
        } catch (e) { UI.toast(e.message, 'error'); }
      });
      el.querySelector('[data-to-order]')?.addEventListener('click', () => {
        try { const o = inquiryToOrder(Biz, q.id); close(); UI.toast(`采购订单 ${o.code} 已生成`); refresh(); } catch (e) { UI.toast(e.message, 'error'); }
      });
    }
  });
}

/* ================= 质检 ================= */
function qualityTab() {
  const rows = Biz.all('qualityChecks');
  return `<div class="biz-hint">${icon('badge-check', 13)} 到货后发起质检（f048），审批通过后质检结果回写采购订单。<button class="btn btn-sm btn-primary" style="margin-left:auto" data-act="new-quality">${icon('plus', 13)} 发起到货质检</button></div>
    ${UI.table({
      className: 'cf-table biz-table', rowKey: 'id', onRowClick: false,
      columns: [
        { title: '质检单号', width: '120px', render: q => `<span class="mono text-2">${q.code}</span>` },
        { title: '质检标题', render: q => `<span class="biz-title">${UI.esc(q.title)}</span>` },
        { title: '关联订单', width: '150px', render: q => `<span class="mono text-2">${UI.esc(q.orderCode || q.orderId || '--')}</span>` },
        { title: '供应商', width: '190px', render: q => `<span class="td-ellipsis">${UI.esc(q.supplierName || '--')}</span>` },
        { title: '质检结果', width: '100px', render: q => UI.tag(q.result || '待检', q.result === '合格' ? 'green' : q.result === '不合格' ? 'red' : 'orange') },
        { title: '评分', width: '80px', cellClass: 'cell-center', render: q => q.score || '--' },
        { title: '状态', width: '100px', render: q => UI.tag(q.status, STATUS_TAG[q.status] || 'gray') },
        { title: '操作', width: '180px', render: q => `<div class="biz-actions">
          <button class="btn btn-xs" data-act="quality-detail" data-id="${q.id}">详情</button>
          ${q.status !== '质检合格' ? `<button class="btn btn-xs btn-primary" data-act="quality-flow" data-id="${q.id}">${q.instanceId ? '审批' : '发起质检'}</button>` : ''}</div>` }
      ],
      rows, emptyText: '暂无质检记录'
    })}`;
}

/* ================= 退货 ================= */
function returnTab() {
  const rows = Biz.all('purchaseReturns');
  return `<div class="biz-hint">${icon('truck', 13)} 质检不合格或到货异常可发起采购退货（f049），审批通过后自动登记退款流水。<button class="btn btn-sm btn-primary" style="margin-left:auto" data-act="new-return">${icon('plus', 13)} 发起采购退货</button></div>
    ${UI.table({
      className: 'cf-table biz-table', rowKey: 'id', onRowClick: false,
      columns: [
        { title: '退货单号', width: '120px', render: r => `<span class="mono text-2">${r.code}</span>` },
        { title: '退货标题', render: r => `<span class="biz-title">${UI.esc(r.title)}</span>` },
        { title: '供应商', width: '200px', render: r => `<span class="td-ellipsis">${UI.esc(r.supplierName)}</span>` },
        { title: '退货金额（元）', width: '140px', cellClass: 'cell-money', render: r => money(r.amount) },
        { title: '退货原因', width: '140px', render: r => UI.esc(r.reason || '--') },
        { title: '处理人', width: '100px', render: r => UI.esc(r.handler || '--') },
        { title: '状态', width: '100px', render: r => UI.tag(r.status, STATUS_TAG[r.status] || 'gray') },
        { title: '操作', width: '170px', render: r => `<div class="biz-actions">
          <button class="btn btn-xs" data-act="return-detail" data-id="${r.id}">详情</button>
          ${r.instanceId ? `<button class="btn btn-xs" data-act="return-flow" data-id="${r.id}">审批</button>` : `<button class="btn btn-xs btn-primary" data-act="return-flow" data-id="${r.id}">发起退货审批</button>`}</div>` }
      ],
      rows, emptyText: '暂无退货记录'
    })}`;
}

/* ================= 供应商绩效 ================= */
function supplierRows() {
  const orders = Biz.all('purchaseOrders');
  const returns = Biz.all('purchaseReturns');
  return Biz.all('suppliers').map(s => {
    const so = orders.filter(o => o.supplierId === s.id || o.supplierName === s.name);
    const rt = returns.filter(r => r.supplierName === s.name);
    const rate = s.ratings || {};
    const total = Math.round(((Number(rate.quality) || 0) + (Number(rate.delivery) || 0) + (Number(rate.service) || 0) + (Number(rate.price) || 0)) / 4 * 10) / 10;
    return { ...s, orderCount: so.length, orderAmount: so.reduce((a, o) => a + Number(o.amount || 0), 0), returnCount: rt.length, total };
  }).sort((a, b) => b.total - a.total);
}

function supplierTab() {
  const rows = supplierRows();
  return `<div class="biz-hint">${icon('star', 13)} 供应商四维评级（质量/交付/服务/价格）实时计算，可发起评级调整审批（f050）后生效。</div>
    ${UI.table({
      className: 'cf-table biz-table', rowKey: 'id', onRowClick: false,
      columns: [
        { title: '供应商名称', render: s => `<span class="biz-title">${UI.esc(s.name)}</span>${s.top ? ' <span class="sup-top">战略</span>' : ''}` },
        { title: '类型', width: '110px', render: s => `<span class="tag tag-gray">${UI.esc(s.type || '--')}</span>` },
        { title: '合作订单', width: '90px', cellClass: 'cell-center', render: s => s.orderCount },
        { title: '采购金额（万元）', width: '130px', cellClass: 'cell-money', render: s => wan(s.orderAmount) },
        { title: '退货次数', width: '90px', cellClass: 'cell-center', render: s => s.returnCount },
        { title: '综合评级', width: '160px', render: s => UI.progressRow(Math.round(s.total)) },
        { title: '等级', width: '76px', render: s => UI.tag((s.level || '--') + ' 级', s.level === 'A' ? 'blue' : 'cyan') },
        { title: '操作', width: '150px', render: s => `<div class="biz-actions"><button class="btn btn-xs" data-act="supplier-detail" data-id="${s.id}">详情</button><button class="btn btn-xs btn-primary" data-act="rating-flow" data-id="${s.id}">评级调整</button></div>` }
      ],
      rows, emptyText: '暂无供应商'
    })}`;
}

/* ================= 采购分析 ================= */
function analysisTab() {
  const d = data();
  return `<div class="grid-2">
      <section class="card"><div class="card-head"><div class="card-title">采购金额月度趋势（万元）</div></div><div class="card-body tight"><div class="chart sm" data-echart="bdpTrend"></div></div></section>
      <section class="card"><div class="card-head"><div class="card-title">供应商采购额排行（万元）</div></div><div class="card-body tight"><div class="chart sm" data-echart="bdpRank"></div></div></section>
    </div>
    <div class="grid-3 mt16">
      <section class="card"><div class="card-head"><div class="card-title">到货及时率</div></div><div class="card-body tight"><div class="chart xs" data-echart="bdpOnTime"></div></div></section>
      <section class="card"><div class="card-head"><div class="card-title">质检结果分布</div></div><div class="card-body tight"><div class="chart xs" data-echart="bdpQuality"></div></div></section>
      <section class="card"><div class="card-head"><div class="card-title">询价品类分布</div></div><div class="card-body tight"><div class="chart xs" data-echart="bdpCat"></div></div></section>
    </div>
    <div class="grid-2 mt16">
      <section class="card"><div class="card-head"><div class="card-title">重点供应商绩效</div></div><div class="table-wrap">${UI.table({ className: 'lite-table', onRowClick: false, columns: [{ title: '供应商', key: 'name' }, { title: '类型', key: 'type' }, { title: '采购额（万元）', cellClass: 'cell-money', render: s => wan(s.orderAmount) }, { title: '综合评级', width: '150px', render: s => UI.progressRow(Math.round(s.total)) }], rows: supplierRows().slice(0, 6) })}</div></section>
      <section class="card"><div class="card-head"><div class="card-title">采购风险提示</div></div><div class="card-body">
        ${d.orders.filter(o => isOverdue(o)).slice(0, 3).map(o => `<div class="bd2-risk"><span class="tag tag-red">逾期</span><span class="bd2-risk-text">${UI.esc(o.title)}</span><span class="bd2-risk-amt">${money(o.amount)} 元</span></div>`).join('') || '<div class="text-3 f12">暂无到货逾期订单</div>'}
        ${d.checks.filter(c => c.result === '不合格').slice(0, 3).map(c => `<div class="bd2-risk"><span class="tag tag-orange">质检不合格</span><span class="bd2-risk-text">${UI.esc(c.title)}</span><span class="bd2-risk-amt">${c.score} 分</span></div>`).join('')}
        ${d.returns.filter(r => r.status !== '已完成').slice(0, 2).map(r => `<div class="bd2-risk"><span class="tag tag-gray">退货处理中</span><span class="bd2-risk-text">${UI.esc(r.title)}</span><span class="bd2-risk-amt">${money(r.amount)} 元</span></div>`).join('')}
      </div></section>
    </div>`;
}

function renderAnalysisCharts() {
  const d = data();
  const monthMap = {};
  d.orders.forEach(o => { const m = String(o.orderDate || o.createdAt || '').slice(0, 7); if (m) monthMap[m] = (monthMap[m] || 0) + Number(o.amount || 0); });
  const months = Object.keys(monthMap).sort();
  C.render('bdpTrend', optLine(months, [{ name: '采购金额', data: months.map(m => Math.round(monthMap[m] / 10000 * 100) / 100) }]));
  const supAmount = {};
  d.orders.forEach(o => { supAmount[o.supplierName] = (supAmount[o.supplierName] || 0) + Number(o.amount || 0); });
  C.render('bdpRank', optRank(Object.entries(supAmount).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([name, value]) => ({ name: name.replace('有限公司', ''), value: Math.round(value / 10000 * 100) / 100 }))));
  C.render('bdpOnTime', C.gauge({ value: d.received.length ? Math.round(d.onTime / d.received.length * 100) : 100, name: '到货及时率', color: '#22b573' }));
  const qualityMap = {};
  d.checks.forEach(c => { qualityMap[c.result || '待检'] = (qualityMap[c.result || '待检'] || 0) + 1; });
  C.render('bdpQuality', optDonut(Object.entries(qualityMap).map(([name, value]) => ({ name, value }))));
  const catMap = {};
  d.inquiries.forEach(q => { const k = (q.title || '').includes('服务器') ? 'IT 设备' : (q.title || '').includes('BIM') ? '软件许可' : '硬件与服务'; catMap[k] = (catMap[k] || 0) + 1; });
  C.render('bdpCat', optDonut(Object.entries(catMap).map(([name, value]) => ({ name, value }))));
}

function renderPersistentCharts() {
  const d = data();
  const supAmount = {};
  d.orders.forEach(o => { supAmount[o.supplierName] = (supAmount[o.supplierName] || 0) + Number(o.amount || 0); });
  C.render('bdpSupShare', optDonut(Object.entries(supAmount).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([name, value]) => ({ name: name.replace('有限公司', ''), value: Math.round(value / 10000 * 100) / 100 }))));
  const statusMap = {};
  d.requests.forEach(r => { statusMap[r.status] = (statusMap[r.status] || 0) + 1; });
  C.render('bdpReqStatus', optDonut(Object.entries(statusMap).map(([name, value]) => ({ name, value }))));
}

/* ================= 通用流程弹窗 ================= */
function openFlowModal(instanceId, onDone) {
  if (!instanceId) return UI.toast('该记录尚未发起审批流程', 'warn');
  UI.modal({
    title: '审批流程', size: 'lg', body: flowTrailHTML(Biz, instanceId, { actions: true }),
    foot: `<button class="btn" data-close>关闭</button><button class="btn btn-primary" data-flow-all>同意（全部节点）</button>`,
    onMount(el, close) {
      bindFlowActions(el, Biz, instanceId, () => { close(); onDone && onDone(); });
      el.querySelector('[data-flow-all]').addEventListener('click', () => {
        try { approveInstance(Biz, instanceId, '同意（采购看板审批）'); UI.toast('审批通过，业务状态已回写'); close(); onDone && onDone(); } catch (e) { UI.toast(e.message, 'error'); }
      });
    }
  });
}

/* ================= 表单 ================= */
function openInquiryForm() {
  const suppliers = Biz.all('suppliers').filter(s => s.status === '合格').slice(0, 6);
  const projects = Biz.all('projects');
  const supplierRow = (i) => `<div class="form-grid cols-3" data-sup-row style="margin-bottom:8px">
    <div class="form-item"><label class="form-label">供应商 ${i + 1}</label><select class="select" data-sup><option value="">请选择</option>${suppliers.map(s => `<option value="${UI.esc(s.name)}">${UI.esc(s.name)}</option>`).join('')}</select></div>
    <div class="form-item"><label class="form-label">报价（元）</label><input class="input" type="number" min="0" step="0.01" data-price></div>
    <div class="form-item"><label class="form-label">交货周期（天）</label><input class="input" type="number" value="7" data-days></div>
  </div>`;
  UI.modal({
    title: '新建询价单', size: 'lg',
    body: `<div class="form-grid cols-3">
        <div class="form-item" style="grid-column:span 2"><label class="form-label"><span class="required">*</span>询价标题</label><input class="input" data-f="title" placeholder="如：服务器框架采购询价"></div>
        <div class="form-item"><label class="form-label">关联项目</label><select class="select" data-f="project"><option value="">不关联</option>${projects.map(p => `<option value="${UI.esc(p.name)}">${UI.esc(p.name)}</option>`).join('')}</select></div>
        <div class="form-item"><label class="form-label">报价截止日期</label><input class="input" type="date" data-f="deadline" value="${new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10)}"></div>
      </div>
      <div class="cf-section-title">供应商报价（至少 2 家）</div>
      <div>${supplierRow(0)}${supplierRow(1)}${supplierRow(2)}</div>
      <div class="notice-bar">${icon('info', 14)}创建后可在「询价详情」中对比报价，发起询价审批（f045）并选定中选供应商转订单。</div>`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-ok>创建询价单</button>`,
    onMount(el, close) {
      el.querySelector('[data-ok]').addEventListener('click', () => {
        try {
          const title = el.querySelector('[data-f="title"]').value.trim();
          const rows = [...el.querySelectorAll('[data-sup-row]')].map(r => ({ supplier: r.querySelector('[data-sup]').value, price: Number(r.querySelector('[data-price]').value) || 0 }));
          const valid = rows.filter(r => r.supplier && r.price > 0);
          if (valid.length < 2) throw new Error('请至少选择 2 家供应商并填写报价');
          const names = valid.map(r => r.supplier);
          if (new Set(names).size !== names.length) throw new Error('供应商不可重复选择');
          const inq = createInquiry(Biz, { title, projectName: el.querySelector('[data-f="project"]').value, suppliers: names, quotes: valid.map(r => r.price), deadline: el.querySelector('[data-f="deadline"]').value });
          close(); UI.toast(`询价单 ${inq.code} 已创建`); refresh();
        } catch (e) { UI.toast(e.message, 'error'); }
      });
    }
  });
}

function openQualityForm() {
  const orders = Biz.all('purchaseOrders');
  if (!orders.length) return UI.toast('暂无可质检的采购订单', 'warn');
  UI.modal({
    title: '发起到货质检', size: 'sm',
    body: `<div class="form-item"><label class="form-label"><span class="required">*</span>关联采购订单</label><select class="select" data-f="order">${orders.map(o => `<option value="${o.id}">${UI.esc(o.code + ' · ' + o.title)}</option>`).join('')}</select></div>
      <div class="form-grid">
        <div class="form-item"><label class="form-label">质检结论</label><select class="select" data-f="result"><option>合格</option><option>不合格</option><option>待检</option></select></div>
        <div class="form-item"><label class="form-label">质检评分</label><input class="input" type="number" min="0" max="100" data-f="score" value="92"></div>
      </div>
      <div class="form-item"><label class="form-label">问题描述</label><textarea class="textarea" data-f="issues" placeholder="质检发现的问题（选填）"></textarea></div>
      <div class="notice-bar">${icon('info', 14)}提交后将发起「到货质检申请」审批流程（f048），审批通过后质检结果回写采购订单。</div>`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-ok>提交质检申请</button>`,
    onMount(el, close) {
      el.querySelector('[data-ok]').addEventListener('click', () => {
        try {
          const o = Biz.get('purchaseOrders', el.querySelector('[data-f="order"]').value);
          const check = Biz.create('qualityChecks', {
            code: Biz.nextCode('ZJ', 'quality'), title: `${o.title}-到货质检`, orderId: o.id, orderCode: o.code, orderTitle: o.title,
            supplierName: o.supplierName, result: el.querySelector('[data-f="result"]').value, score: Number(el.querySelector('[data-f="score"]').value) || 0,
            checker: Biz.currentUser().name, date: today(), issues: el.querySelector('[data-f="issues"]').value ? [el.querySelector('[data-f="issues"]').value] : [], status: '审批中'
          });
          startQualityFlow(Biz, check.id);
          close(); UI.toast('到货质检申请已提交（f048）'); refresh();
        } catch (e) { UI.toast(e.message, 'error'); }
      });
    }
  });
}

function openReturnForm() {
  const orders = Biz.all('purchaseOrders');
  UI.modal({
    title: '发起采购退货', size: 'sm',
    body: `<div class="form-item"><label class="form-label"><span class="required">*</span>退货标题</label><input class="input" data-f="title" placeholder="如：服务器到货破损退货"></div>
      <div class="form-grid">
        <div class="form-item"><label class="form-label">关联订单</label><select class="select" data-f="order"><option value="">不关联</option>${orders.map(o => `<option value="${o.id}">${UI.esc(o.code + ' · ' + o.title)}</option>`).join('')}</select></div>
        <div class="form-item"><label class="form-label">退货金额（元）</label><input class="input" type="number" min="0" step="0.01" data-f="amount" value="0"></div>
        <div class="form-item"><label class="form-label">退货原因</label><select class="select" data-f="reason"><option>到货破损</option><option>型号不符</option><option>数量差异</option><option>质量问题</option></select></div>
        <div class="form-item"><label class="form-label">供应商</label><select class="select" data-f="supplier">${Biz.all('suppliers').map(s => `<option value="${UI.esc(s.name)}">${UI.esc(s.name)}</option>`).join('')}</select></div>
      </div>
      <div class="notice-bar">${icon('info', 14)}提交后将发起「采购退货申请」审批流程（f049），通过后自动登记退款流水。</div>`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-ok>提交退货申请</button>`,
    onMount(el, close) {
      el.querySelector('[data-ok]').addEventListener('click', () => {
        try {
          const title = el.querySelector('[data-f="title"]').value.trim();
          if (!title) throw new Error('请填写退货标题');
          const ret = Biz.create('purchaseReturns', {
            code: Biz.nextCode('TH', 'return'), title, supplierName: el.querySelector('[data-f="supplier"]').value,
            amount: Number(el.querySelector('[data-f="amount"]').value) || 0, reason: el.querySelector('[data-f="reason"]').value,
            status: '审批中', date: today(), handler: Biz.currentUser().name
          });
          startReturnFlow(Biz, ret.id);
          close(); UI.toast('采购退货申请已提交（f049）'); refresh();
        } catch (e) { UI.toast(e.message, 'error'); }
      });
    }
  });
}

function openRatingForm(supplierId) {
  const s = Biz.get('suppliers', supplierId);
  if (!s) return;
  const rt = s.ratings || {};
  const dims = [['quality', '产品质量'], ['delivery', '交付能力'], ['service', '服务响应'], ['price', '价格竞争力']];
  UI.modal({
    title: `供应商评级调整 · ${s.name}`, size: 'sm',
    body: `<div class="form-grid">${dims.map(([k, label]) => `<div class="form-item"><label class="form-label">${label}（0-100）</label><input class="input" type="number" min="0" max="100" data-r="${k}" value="${Number(rt[k]) || 80}"></div>`).join('')}</div>
      <div class="notice-bar">${icon('info', 14)}提交后发起「供应商评级调整」审批流程（f050），审批通过后评级与等级自动生效。</div>`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-ok>提交评级调整</button>`,
    onMount(el, close) {
      el.querySelector('[data-ok]').addEventListener('click', () => {
        try {
          const ratings = {};
          dims.forEach(([k]) => { const v = Number(el.querySelector(`[data-r="${k}"]`).value); if (!(v > 0) || v > 100) throw new Error('评级分数需在 1-100 之间'); ratings[k] = v; });
          const inst = startSupplierRatingFlow(Biz, s.id, ratings);
          close(); UI.toast('评级调整已提交审批（f050）'); refresh(); openFlowModal(inst.id, refresh);
        } catch (e) { UI.toast(e.message, 'error'); }
      });
    }
  });
}

/* ================= 详情 ================= */
function showDetail(entity, id) {
  if (entity === 'purchaseInquiries') return inquiryDetail(id);
  if (entity === 'purchaseOrders') {
    const o = Biz.get('purchaseOrders', id);
    if (!o) return;
    return UI.modal({
      title: `采购订单 ${o.code}`, size: 'sm',
      body: `<div class="detail-list">${[['订单名称', o.title], ['供应商', o.supplierName], ['关联项目', o.projectName || '--'], ['订单金额', money(o.amount) + ' 元'], ['下单日期', date(o.orderDate)], ['交付日期', date(o.deliveryDate)], ['收货状态', o.received ? '已收货' : isOverdue(o) ? '已逾期未收货' : '待收货'], ['付款状态', o.paid ? '已付款' : '待付款'], ['质检结果', o.qualityStatus || '未质检']].map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${v}</b></div>`).join('')}</div>`,
      foot: `<button class="btn" data-close>关闭</button><button class="btn btn-primary" data-goto>采购中心</button>`,
      onMount(el, close) { el.querySelector('[data-goto]').addEventListener('click', () => { close(); navigate('/purchase/center?tab=order'); }); }
    });
  }
  if (entity === 'purchaseRequests') return navigate('/purchase/center?tab=request');
}

function showQualityDetail(id) {
  const q = Biz.get('qualityChecks', id);
  if (!q) return;
  UI.modal({
    title: `质检详情 ${q.code}`, size: 'sm',
    body: `<div class="detail-list">${[['质检标题', q.title], ['关联订单', q.orderCode || q.orderId || '--'], ['供应商', q.supplierName || '--'], ['质检结论', q.result], ['质检评分', (q.score || 0) + ' 分'], ['问题描述', (q.issues || []).join('、') || '无'], ['质检人', q.checker], ['质检日期', q.date], ['当前状态', q.status]].map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${v}</b></div>`).join('')}</div>
      ${q.instanceId ? `<div class="cf-section-title mt16">审批流程</div>${flowTrailHTML(Biz, q.instanceId, { actions: true })}` : ''}`,
    foot: `<button class="btn" data-close>关闭</button>`,
    onMount(el) { if (q.instanceId) bindFlowActions(el, Biz, q.instanceId, () => { document.querySelectorAll('.modal-mask').forEach(m => m.remove()); refresh(); }); }
  });
}

function showReturnDetail(id) {
  const r = Biz.get('purchaseReturns', id);
  if (!r) return;
  UI.modal({
    title: `退货详情 ${r.code}`, size: 'sm',
    body: `<div class="detail-list">${[['退货标题', r.title], ['供应商', r.supplierName], ['退货金额', money(r.amount) + ' 元'], ['退货原因', r.reason], ['处理人', r.handler || '--'], ['退货日期', r.date], ['当前状态', r.status]].map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${v}</b></div>`).join('')}</div>
      ${r.instanceId ? `<div class="cf-section-title mt16">审批流程</div>${flowTrailHTML(Biz, r.instanceId, { actions: true })}` : ''}`,
    foot: `<button class="btn" data-close>关闭</button>`,
    onMount(el) { if (r.instanceId) bindFlowActions(el, Biz, r.instanceId, () => { document.querySelectorAll('.modal-mask').forEach(m => m.remove()); refresh(); }); }
  });
}

/* ================= 主渲染 ================= */
let root = null;
function bodyHTML() {
  const tab = st().tab;
  if (tab === 'board') return boardTab();
  if (tab === 'inquiry') return inquiryTab();
  if (tab === 'quality') return qualityTab();
  if (tab === 'return') return returnTab();
  if (tab === 'supplier') return supplierTab();
  return analysisTab();
}
function refresh() {
  document.querySelector('#bdpKpis').innerHTML = kpiHTML();
  document.querySelector('#bdpBody').innerHTML = bodyHTML();
  if (st().tab === 'analysis') renderAnalysisCharts();
}

export default {
  render(ctx) {
    if (!Biz.canModule('purchase')) return `<div class="page"><div class="empty-state" style="padding:90px 0"><div class="empty-icon">${icon('lock', 30)}</div><div class="empty-title">暂无采购看板访问权限</div><div class="empty-desc">当前角色（${UI.esc(Biz.currentUser().role)}）未开通采购管理权限，可在头像菜单切换演示角色</div></div></div>`;
    ensurePurchaseSeed(Biz);
    state = { tab: (ctx.query && ctx.query.tab) || 'board' };
    return `<div class="page biz-page bizp-board">
      <div class="page-head">
        <div><div class="page-title">采购看板</div><div class="page-desc">采购任务全流程看板：需求计划 → 询价比价 → 订单执行 → 到货质检 → 退货处理 → 供应商绩效分析</div></div>
        <div class="spacer"></div>
        <button class="btn" data-act="goto-center">${icon('shopping-cart', 14)} 采购中心</button>
        <button class="btn" data-act="export">${icon('download', 14)} 导出</button>
        <button class="btn btn-primary" data-act="new-inquiry">${icon('plus', 14)} 新建询价单</button>
      </div>
      <div id="bdpKpis">${kpiHTML()}</div>
      <section class="card biz-center">
        <div class="biz-tabs">${TABS.map(t => `<div class="biz-tab ${st().tab === t.key ? 'active' : ''}" data-biz-tab="${t.key}">${icon(t.icon, 14)}${t.label}</div>`).join('')}</div>
        <div id="bdpBody">${bodyHTML()}</div>
      </section>
      <div class="grid-2 mt16">
        <section class="card"><div class="card-head"><div class="card-title">供应商采购额占比</div></div><div class="card-body tight"><div class="chart sm" data-echart="bdpSupShare"></div></div></section>
        <section class="card"><div class="card-head"><div class="card-title">采购申请状态分布</div></div><div class="card-body tight"><div class="chart sm" data-echart="bdpReqStatus"></div></div></section>
      </div>
    </div>`;
  },

  mount(ctx) {
    root = document.querySelector('.bizp-board');
    if (!root) return;
    renderPersistentCharts();
    if (st().tab === 'analysis') setTimeout(renderAnalysisCharts, 80);

    root.querySelectorAll('[data-biz-tab]').forEach(t => t.addEventListener('click', () => {
      root.querySelectorAll('[data-biz-tab]').forEach(x => x.classList.remove('active'));
      t.classList.add('active'); st().tab = t.dataset.bizTab; refresh();
    }));

    root.addEventListener('click', (e) => {
      const det = e.target.closest('[data-recdet]');
      if (det) { const [entity, id] = det.dataset.recdet.split(':'); return showDetail(entity, id); }
      const el = e.target.closest('[data-act]');
      if (!el) return;
      const act = el.dataset.act; const id = el.dataset.id;
      try {
        if (act === 'export') {
          const map = { board: ['purchaseOrders', '采购任务'], inquiry: ['purchaseInquiries', '询价单'], quality: ['qualityChecks', '到货质检'], return: ['purchaseReturns', '采购退货'], supplier: ['suppliers', '供应商绩效'], analysis: ['purchaseOrders', '采购分析'] };
          const [entity, label] = map[st().tab] || ['purchaseOrders', '采购数据'];
          exportRows(Biz, '采购看板-' + label, entity, Biz.all(entity));
        }
        else if (act === 'goto-center') navigate('/purchase/center');
        else if (act === 'new-inquiry') openInquiryForm();
        else if (act === 'inquiry-detail') inquiryDetail(id);
        else if (act === 'inquiry-flow') {
          const q = Biz.get('purchaseInquiries', id);
          if (q.instanceId) return openFlowModal(q.instanceId, refresh);
          submitPurchaseFlow(Biz, 'f045', { title: `询价单发起：${q.title}`, amount: Math.min(...(q.quotes || [0])), related: { entity: 'purchaseInquiries', id: q.id }, form: { suppliers: q.suppliers } });
          UI.toast('询价审批已发起（f045）'); refresh();
        }
        else if (act === 'inquiry-order') { const o = inquiryToOrder(Biz, id); UI.toast(`采购订单 ${o.code} 已生成`); refresh(); }
        else if (act === 'select-quote') { selectInquirySupplier(Biz, id, el.dataset.sup); UI.toast(`已选定供应商：${el.dataset.sup}`); document.querySelectorAll('.modal-mask').forEach(m => m.remove()); refresh(); }
        else if (act === 'select-and-order') { selectInquirySupplier(Biz, id, el.dataset.sup); const o = inquiryToOrder(Biz, id, el.dataset.sup); document.querySelectorAll('.modal-mask').forEach(m => m.remove()); UI.toast(`已选定并生成订单 ${o.code}`); refresh(); }
        else if (act === 'new-quality') openQualityForm();
        else if (act === 'quality-flow') {
          const q = Biz.get('qualityChecks', id);
          if (q.instanceId) return openFlowModal(q.instanceId, refresh);
          startQualityFlow(Biz, id); UI.toast('质检申请已发起（f048）'); refresh();
        }
        else if (act === 'quality-detail') showQualityDetail(id);
        else if (act === 'new-return') openReturnForm();
        else if (act === 'return-flow') {
          const r = Biz.get('purchaseReturns', id);
          if (r.instanceId) return openFlowModal(r.instanceId, refresh);
          startReturnFlow(Biz, id); UI.toast('退货申请已发起（f049）'); refresh();
        }
        else if (act === 'return-detail') showReturnDetail(id);
        else if (act === 'supplier-detail') navigate('/suppliers');
        else if (act === 'rating-flow') openRatingForm(id);
      } catch (err) { UI.toast(err.message, 'error'); }
    });
  },
  manualTabs: true
};
