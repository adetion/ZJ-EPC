/* ============================================================
   中建数智平台 · 财务看板（Biz 实时业务）
   收付款 / 预算执行 / 借款 / 付款 / 请款 / 凭证 / 资金计划
   ============================================================ */
import { icon } from '../core/icons.js';
import * as UI from '../core/ui.js';
import * as C from '../core/charts.js';
import { Biz } from '../core/biz.js';
import { navigate } from '../core/router.js';
import { optBar, optDonut, optLine } from '../core/board.js';
import {
  ensurePurchaseSeed, approveInstance, flowTrailHTML, bindFlowActions, exportRows
} from '../modules/purchase.js';
import {
  ensureFinanceSeed, budgetUsage, createFinanceRequest, submitFinanceRequest,
  payFinanceRequest, createVoucher, startVoucherAuditFlow, capitalPlan
} from '../modules/finance.js';

const money = (n) => Number(n || 0).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const wan = (n) => (Number(n || 0) / 10000).toFixed(2);
const date = (v) => v ? String(v).slice(0, 10) : '--';
const today = () => new Date().toISOString().slice(0, 10);
const TABS = [
  { key: 'payment', label: '收付款', icon: 'banknote' },
  { key: 'budget', label: '预算执行', icon: 'chart-column' },
  { key: 'loan', label: '借款', icon: 'hand-coins' },
  { key: 'payreq', label: '付款申请', icon: 'credit-card' },
  { key: 'request', label: '请款', icon: 'receipt' },
  { key: 'voucher', label: '凭证', icon: 'book-open' },
  { key: 'plan', label: '资金计划', icon: 'wallet' }
];
const REQ_TAG = { '草稿': 'gray', '审批中': 'blue', '已通过': 'green', '已驳回': 'red', '已付款': 'cyan', '已批准': 'green', '已支付': 'green' };
let state = { tab: 'payment' };
const st = () => state;

/* ================= 数据 / KPI ================= */
function data() {
  const payments = Biz.all('payments');
  const contracts = Biz.all('contracts');
  const orders = Biz.all('purchaseOrders');
  const budgets = Biz.all('budgets');
  const vouchers = Biz.all('vouchers');
  const requests = Biz.all('financeRequests');
  const income = payments.filter(p => p.type === '收款').reduce((s, p) => s + Number(p.amount || 0), 0);
  const expense = payments.filter(p => p.type === '付款').reduce((s, p) => s + Number(p.amount || 0), 0);
  const received = contracts.reduce((s, c) => s + Number(c.received || 0), 0);
  const receivable = contracts.reduce((s, c) => s + Math.max(0, Number(c.amount || 0) - Number(c.received || 0)), 0);
  const payable = orders.filter(o => !o.paid).reduce((s, o) => s + Number(o.amount || 0), 0);
  const budgetTotal = budgets.reduce((s, b) => s + Number(b.total || 0), 0);
  const budgetUsed = budgets.reduce((s, b) => s + Number(b.used || 0), 0);
  return { payments, contracts, orders, budgets, vouchers, requests, income, expense, received, receivable, payable, budgetTotal, budgetUsed, rate: budgetTotal ? Math.round(budgetUsed / budgetTotal * 1000) / 10 : 0 };
}

function kpiHTML() {
  const d = data();
  const items = [
    { label: '收入合计', value: wan(d.income), unit: '万元', sub: `${d.payments.filter(p => p.type === '收款').length} 笔收款`, icon: 'trending-up', cls: '' },
    { label: '合同回款', value: wan(d.received), unit: '万元', sub: `${d.contracts.length} 份合同累计回款`, icon: 'coins', cls: 'green' },
    { label: '支出合计', value: wan(d.expense), unit: '万元', sub: `${d.payments.filter(p => p.type === '付款').length} 笔付款`, icon: 'credit-card', cls: 'gold' },
    { label: '预算执行率', value: d.rate, unit: '%', sub: `已用 ${wan(d.budgetUsed)} / ${wan(d.budgetTotal)} 万元`, icon: 'chart-column', cls: 'cyan' },
    { label: '应收账款', value: wan(d.receivable), unit: '万元', sub: '合同待收款金额', icon: 'wallet', cls: 'purple' },
    { label: '应付账款', value: wan(d.payable), unit: '万元', sub: '采购订单待付款', icon: 'banknote', cls: 'teal' },
    { label: '记账凭证', value: d.vouchers.length, unit: '张', sub: `待审核 ${d.vouchers.filter(v => v.status === '待审核').length} 张`, icon: 'book-open', cls: 'purple' }
  ];
  return `<div class="biz-stats">${items.map(it => `<div class="biz-stat ${it.cls}">
    <div class="biz-stat-label">${icon(it.icon, 14)} ${it.label}</div>
    <div class="biz-stat-value">${it.value}<span>${it.unit}</span></div>
    <div class="biz-stat-sub">${it.sub}</div></div>`).join('')}</div>`;
}

/* ================= 收付款 ================= */
function paymentTab() {
  let rows = Biz.all('payments').slice();
  if (st().payFilter) rows = rows.filter(p => p.type === st().payFilter);
  rows.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  const income = rows.filter(p => p.type === '收款').reduce((s, p) => s + Number(p.amount || 0), 0);
  const expense = rows.filter(p => p.type === '付款').reduce((s, p) => s + Number(p.amount || 0), 0);
  return `<div class="biz-hint">${icon('banknote', 13)} 收款合计 <b>${money(income)}</b> 元 · 付款合计 <b>${money(expense)}</b> 元 · 净现金流 <b>${money(income - expense)}</b> 元
      <div class="spacer"></div>
      <select class="select" data-pay-filter style="width:130px"><option value="">全部类型</option>${['收款', '付款'].map(t => `<option ${st().payFilter === t ? 'selected' : ''}>${t}</option>`).join('')}</select>
      <button class="btn btn-sm" data-act="new-receive">${icon('plus', 13)} 登记收款</button>
      <button class="btn btn-sm btn-primary" data-act="new-pay">${icon('plus', 13)} 登记付款</button>
    </div>${UI.table({
      className: 'cf-table biz-table', rowKey: 'id', onRowClick: false,
      columns: [
        { title: '流水号', width: '130px', render: p => `<span class="mono text-2">${p.code}</span>` },
        { title: '类型', width: '80px', render: p => UI.tag(p.type, p.type === '收款' ? 'green' : 'orange') },
        { title: '关联业务', render: p => `<span class="biz-title">${UI.esc(p.contractName || '--')}</span>` },
        { title: '往来单位', width: '210px', render: p => `<span class="td-ellipsis">${UI.esc(p.customerName || p.supplierName || '--')}</span>` },
        { title: '金额（元）', width: '140px', cellClass: 'cell-money', render: p => money(p.amount) },
        { title: '结算方式', width: '110px', render: p => UI.esc(p.method || '--') },
        { title: '日期', width: '108px', cellClass: 'mono text-2', render: p => date(p.date) },
        { title: '状态', width: '90px', render: p => UI.tag(p.status, p.status === '已到账' || p.status === '已支付' ? 'green' : 'orange') }
      ],
      rows: rows.slice(0, 20), emptyText: '暂无收付款流水'
    })}`;
}

/* ================= 预算执行 ================= */
function budgetTab() {
  const rows = Biz.all('budgets');
  return `<div class="biz-hint">${icon('chart-column', 13)} 预算执行率 = 已用预算 / 年度预算，达到 80% 自动预警；可发起预算申请（f076）或预算调整（f077）。
      <div class="spacer"></div>
      <button class="btn btn-sm" data-act="budget-apply">${icon('scale', 13)} 发起预算申请</button>
      <button class="btn btn-sm btn-primary" data-act="budget-adjust">${icon('sliders-horizontal', 13)} 发起预算调整</button></div>
    <div class="biz-stats" style="grid-template-columns:repeat(4,1fr);margin:0 0 12px">
      <div class="biz-stat"><div class="biz-stat-label">${icon('wallet', 14)} 预算总额</div><div class="biz-stat-value">${wan(rows.reduce((s, b) => s + Number(b.total || 0), 0))}<span>万元</span></div></div>
      <div class="biz-stat"><div class="biz-stat-label">${icon('receipt', 14)} 已用预算</div><div class="biz-stat-value">${wan(rows.reduce((s, b) => s + Number(b.used || 0), 0))}<span>万元</span></div></div>
      <div class="biz-stat"><div class="biz-stat-label">${icon('scale', 14)} 冻结预算</div><div class="biz-stat-value">${wan(rows.reduce((s, b) => s + Number(b.frozen || 0), 0))}<span>万元</span></div></div>
      <div class="biz-stat teal"><div class="biz-stat-label">${icon('banknote', 14)} 可用预算</div><div class="biz-stat-value">${wan(rows.reduce((s, b) => s + budgetUsage(b).available, 0))}<span>万元</span></div></div>
    </div>${UI.table({
      className: 'cf-table biz-table', rowKey: 'id', onRowClick: false,
      columns: [
        { title: '部门', width: '180px', render: b => `<b>${UI.esc(b.dept)}</b>` },
        { title: '年度', width: '80px', cellClass: 'mono text-2', render: b => b.year },
        { title: '预算总额（元）', width: '150px', cellClass: 'cell-money', render: b => money(b.total) },
        { title: '已用（元）', width: '140px', cellClass: 'cell-money', render: b => money(b.used) },
        { title: '冻结（元）', width: '130px', cellClass: 'cell-money', render: b => money(b.frozen) },
        { title: '可用（元）', width: '140px', cellClass: 'cell-money', render: b => money(budgetUsage(b).available) },
        { title: '执行率', width: '190px', render: b => { const u = budgetUsage(b); return `<div class="biz-rate">${UI.progress(u.rate, u.rate >= 90 ? 'red' : u.rate >= 75 ? 'orange' : '')}<span>${u.rate}%</span></div>`; } }
      ],
      rows
    })}`;
}

/* ================= 资金申请（借款 / 付款 / 请款） ================= */
function requestTab(type) {
  const rows = Biz.all('financeRequests').filter(r => r.type === type);
  const labels = { '借款申请': ['借款申请', 'f074', '借款'], '付款申请': ['付款申请', 'f075', '付款'], '请款申请': ['请款申请', 'f075', '请款'] };
  const [title, flowKey, short] = labels[type] || [type, 'f075', type];
  return `<div class="biz-hint">${icon('hand-coins', 13)} ${title}审批通过后自动生成付款流水与记账凭证（流程 ${flowKey}）。
      <div class="spacer"></div><button class="btn btn-sm btn-primary" data-act="new-request" data-type="${type}">${icon('plus', 13)} 新建${short}</button></div>
    ${UI.table({
      className: 'cf-table biz-table', rowKey: 'id', onRowClick: false,
      columns: [
        { title: '申请单号', width: '130px', render: r => `<span class="mono text-2">${r.code}</span>` },
        { title: '申请标题', render: r => `<span class="biz-title">${UI.esc(r.title)}</span>` },
        { title: '申请人', width: '100px', render: r => UI.esc(r.applicant || '--') },
        { title: '部门', width: '130px', render: r => UI.esc(r.dept || '--') },
        { title: '金额（元）', width: '140px', cellClass: 'cell-money', render: r => money(r.amount) },
        { title: '用途', width: '180px', render: r => `<span class="td-ellipsis">${UI.esc(r.purpose || '--')}</span>` },
        { title: '状态', width: '96px', render: r => UI.tag(r.status, REQ_TAG[r.status] || 'gray') },
        { title: '付款状态', width: '96px', render: r => UI.tag(r.payStatus || '未支付', r.payStatus === '已支付' ? 'green' : 'gray') },
        { title: '操作', width: '240px', render: r => `<div class="biz-actions">
          <button class="btn btn-xs" data-act="request-detail" data-id="${r.id}">详情</button>
          ${['草稿', '已驳回'].includes(r.status) ? `<button class="btn btn-xs btn-primary" data-act="request-submit" data-id="${r.id}">提交审批</button>` : ''}
          ${r.status === '审批中' ? `<button class="btn btn-xs btn-primary" data-act="request-approve" data-id="${r.id}">审批</button>` : ''}
          ${(r.status === '已通过' || r.status === '已批准') && r.payStatus !== '已支付' ? `<button class="btn btn-xs btn-primary" data-act="request-pay" data-id="${r.id}">付款</button>` : ''}
        </div>` }
      ],
      rows, emptyText: `暂无${short}申请`
    })}`;
}

/* ================= 凭证 ================= */
function voucherTab() {
  const rows = Biz.all('vouchers').slice().sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  const pending = rows.filter(v => v.status === '待审核');
  return `<div class="biz-hint">${icon('book-open', 13)} 待审核凭证 <b>${pending.length}</b> 张，审核通过后进入总账；可发起凭证审核审批流程（f080）。
      <div class="spacer"></div><button class="btn btn-sm btn-primary" data-act="new-voucher">${icon('plus', 13)} 新建凭证</button></div>
    ${UI.table({
      className: 'cf-table biz-table', rowKey: 'id', onRowClick: false,
      columns: [
        { title: '凭证号', width: '120px', render: v => `<span class="mono text-2">${v.code}</span>` },
        { title: '期间', width: '90px', cellClass: 'mono text-2', render: v => v.period },
        { title: '摘要', render: v => `<span class="biz-title">${UI.esc(v.title)}</span>` },
        { title: '借方科目', width: '140px', render: v => UI.esc(v.debit) },
        { title: '贷方科目', width: '140px', render: v => UI.esc(v.credit) },
        { title: '金额（元）', width: '140px', cellClass: 'cell-money', render: v => money(v.amount) },
        { title: '制单人', width: '90px', render: v => UI.esc(v.creator) },
        { title: '状态', width: '96px', render: v => UI.tag(v.status, v.status === '已审核' ? 'green' : v.status === '审核中' ? 'blue' : 'orange') },
        { title: '操作', width: '150px', render: v => `<div class="biz-actions">
          <button class="btn btn-xs" data-act="voucher-detail" data-id="${v.id}">详情</button>
          ${v.status === '待审核' ? `<button class="btn btn-xs btn-primary" data-act="voucher-audit" data-id="${v.id}">发起审核</button>` : ''}
          ${v.status === '审核中' ? `<button class="btn btn-xs" data-act="voucher-flow" data-id="${v.id}">审批</button>` : ''}
        </div>` }
      ],
      rows, emptyText: '暂无凭证'
    })}`;
}

/* ================= 资金计划 ================= */
function planTab() {
  const plan = capitalPlan(Biz);
  const requests = Biz.all('financeRequests').filter(r => ['借款申请', '付款申请', '请款申请', '资金计划'].includes(r.type));
  const pendingAmount = requests.filter(r => ['草稿', '审批中', '已通过', '已批准'].includes(r.status)).reduce((s, r) => s + Number(r.amount || 0), 0);
  const current = plan.plans.find(p => p.month === plan.currentMonth) || { inflow: 0, outflow: 0, count: 0 };
  return `<div class="biz-hint">${icon('wallet', 13)} 资金计划基于收付款流水按月汇总，可发起资金计划审批（f081）确认月度资金安排。
      <div class="spacer"></div><button class="btn btn-sm btn-primary" data-act="new-plan">${icon('plus', 13)} 新建资金计划</button></div>
    <div class="biz-stats" style="grid-template-columns:repeat(4,1fr);margin:0 0 12px">
      <div class="biz-stat"><div class="biz-stat-label">${icon('trending-up', 14)} 本月流入</div><div class="biz-stat-value">${wan(current.inflow)}<span>万元</span></div><div class="biz-stat-sub">${current.count} 笔收付款</div></div>
      <div class="biz-stat gold"><div class="biz-stat-label">${icon('credit-card', 14)} 本月流出</div><div class="biz-stat-value">${wan(current.outflow)}<span>万元</span></div><div class="biz-stat-sub">含采购付款与报销</div></div>
      <div class="biz-stat green"><div class="biz-stat-label">${icon('wallet', 14)} 本月净额</div><div class="biz-stat-value">${wan(current.inflow - current.outflow)}<span>万元</span></div><div class="biz-stat-sub">流入 - 流出</div></div>
      <div class="biz-stat purple"><div class="biz-stat-label">${icon('clock', 14)} 在途资金申请</div><div class="biz-stat-value">${wan(pendingAmount)}<span>万元</span></div><div class="biz-stat-sub">待审批 / 待付款</div></div>
    </div>
    <div class="grid-2">
      <section class="card"><div class="card-head"><div class="card-title">月度资金计划（万元）</div></div><div class="table-wrap">${UI.table({ className: 'lite-table', onRowClick: false, columns: [{ title: '月份', key: 'month' }, { title: '流入（万元）', cellClass: 'cell-money', render: p => wan(p.inflow) }, { title: '流出（万元）', cellClass: 'cell-money', render: p => wan(p.outflow) }, { title: '净额（万元）', cellClass: 'cell-money', render: p => wan(p.inflow - p.outflow) }, { title: '笔数', width: '80px', cellClass: 'cell-center', key: 'count' }], rows: plan.plans })}</div></section>
      <section class="card"><div class="card-head"><div class="card-title">资金计划审批单</div></div><div class="table-wrap">${UI.table({ className: 'lite-table', onRowClick: false, columns: [{ title: '申请单号', width: '130px', render: r => `<span class="mono text-2">${r.code}</span>` }, { title: '标题', key: 'title' }, { title: '金额（元）', width: '130px', cellClass: 'cell-money', render: r => money(r.amount) }, { title: '状态', width: '100px', render: r => UI.tag(r.status, REQ_TAG[r.status] || 'gray') }, { title: '操作', width: '150px', render: r => `<div class="biz-actions">${['草稿', '已驳回'].includes(r.status) ? `<button class="btn btn-xs btn-primary" data-act="request-submit" data-id="${r.id}">提交审批</button>` : ''}${r.status === '审批中' ? `<button class="btn btn-xs" data-act="request-approve" data-id="${r.id}">审批</button>` : ''}</div>` }], rows: requests.filter(r => r.type === '资金计划').concat(requests.filter(r => r.type !== '资金计划')).slice(0, 8) })}</div></section>
    </div>`;
}

/* ================= 图表 ================= */
function renderCharts() {
  const d = data();
  const monthMap = {};
  d.payments.forEach(p => { const m = String(p.date || '').slice(0, 7); if (!m) return; monthMap[m] = monthMap[m] || { in: 0, out: 0 }; if (p.type === '收款') monthMap[m].in += Number(p.amount || 0); else monthMap[m].out += Number(p.amount || 0); });
  const months = Object.keys(monthMap).sort().slice(-6);
  C.render('bdfTrend', optLine(months, [
    { name: '收款', data: months.map(m => Math.round(monthMap[m].in / 10000 * 100) / 100) },
    { name: '付款', data: months.map(m => Math.round(monthMap[m].out / 10000 * 100) / 100) }
  ]));
  C.render('bdfBudget', optBar(rows().map(b => b.dept.replace('部', '').replace('中心', '')), [
    { name: '已用', data: rows().map(b => Math.round(Number(b.used || 0) / 10000 * 100) / 100) },
    { name: '可用', data: rows().map(b => Math.round(budgetUsage(b).available / 10000 * 100) / 100) }
  ]));
  const typeMap = {};
  Biz.all('expenseClaims').forEach(e => { typeMap[e.type || '其他'] = (typeMap[e.type || '其他'] || 0) + Number(e.amount || 0); });
  C.render('bdfExpense', optDonut(Object.entries(typeMap).map(([name, value]) => ({ name, value: Math.round(value / 1000) }))));
  const reqMap = {};
  d.requests.forEach(r => { reqMap[r.type] = (reqMap[r.type] || 0) + 1; });
  C.render('bdfReqType', optDonut(Object.entries(reqMap).map(([name, value]) => ({ name, value }))));
}
function rows() { return Biz.all('budgets'); }

/* ================= 通用流程弹窗 ================= */
function openFlowModal(instanceId, onDone) {
  if (!instanceId) return UI.toast('该记录尚未发起审批流程', 'warn');
  UI.modal({
    title: '审批流程', size: 'lg', body: flowTrailHTML(Biz, instanceId, { actions: true }),
    foot: `<button class="btn" data-close>关闭</button><button class="btn btn-primary" data-flow-all>同意（全部节点）</button>`,
    onMount(el, close) {
      bindFlowActions(el, Biz, instanceId, () => { close(); onDone && onDone(); });
      el.querySelector('[data-flow-all]').addEventListener('click', () => {
        try { approveInstance(Biz, instanceId, '同意（财务看板审批）'); UI.toast('审批通过，付款记录与凭证已生成'); close(); onDone && onDone(); } catch (e) { UI.toast(e.message, 'error'); }
      });
    }
  });
}

/* ================= 表单 ================= */
function openReceiveForm() {
  const contracts = Biz.all('contracts');
  UI.modal({
    title: '登记收款', size: 'sm',
    body: `<div class="form-item"><label class="form-label"><span class="required">*</span>收款合同</label><select class="select" data-f="contract">${contracts.map(c => `<option value="${c.id}">${UI.esc(c.name)}（已收 ${money(c.received)} 元）</option>`).join('')}</select></div>
      <div class="form-grid"><div class="form-item"><label class="form-label"><span class="required">*</span>收款金额（元）</label><input class="input" type="number" step="0.01" min="0" data-f="amount"></div>
      <div class="form-item"><label class="form-label">结算方式</label><select class="select" data-f="method"><option>银行转账</option><option>承兑汇票</option><option>现金</option></select></div></div>
      <div class="notice-bar">${icon('info', 14)}收款将自动更新合同收款计划并生成收款流水。</div>`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-ok>确认收款</button>`,
    onMount(el, close) {
      el.querySelector('[data-ok]').addEventListener('click', () => {
        try {
          const amount = Number(el.querySelector('[data-f="amount"]').value);
          if (!(amount > 0)) throw new Error('收款金额必须大于 0');
          Biz.receivePayment(el.querySelector('[data-f="contract"]').value, amount, { method: el.querySelector('[data-f="method"]').value });
          close(); UI.toast('收款已入账'); refresh();
        } catch (e) { UI.toast(e.message, 'error'); }
      });
    }
  });
}

function openPayForm() {
  UI.modal({
    title: '登记付款', size: 'sm',
    body: `<div class="form-item"><label class="form-label"><span class="required">*</span>付款事由</label><input class="input" data-f="title" placeholder="如：供应商货款支付"></div>
      <div class="form-grid"><div class="form-item"><label class="form-label">收款方</label><input class="input" data-f="supplier" placeholder="供应商名称"></div>
      <div class="form-item"><label class="form-label"><span class="required">*</span>付款金额（元）</label><input class="input" type="number" step="0.01" min="0" data-f="amount"></div></div>
      <div class="notice-bar">${icon('info', 14)}付款后自动生成付款流水与待审核记账凭证。</div>`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-ok>确认付款</button>`,
    onMount(el, close) {
      el.querySelector('[data-ok]').addEventListener('click', () => {
        try {
          const title = el.querySelector('[data-f="title"]').value.trim();
          const amount = Number(el.querySelector('[data-f="amount"]').value);
          if (!title) throw new Error('请填写付款事由');
          if (!(amount > 0)) throw new Error('付款金额必须大于 0');
          Biz.create('payments', { code: Biz.nextCode('FK', 'paymentOut'), type: '付款', contractName: title, supplierName: el.querySelector('[data-f="supplier"]').value || '--', amount, date: today(), status: '已支付', method: '银行转账' });
          createVoucher(Biz, { title: title + '付款凭证', debit: '应付账款', credit: '银行存款', amount, source: '手工登记' });
          Biz.audit('财务', `登记付款：${title} ${money(amount)} 元`);
          close(); UI.toast('付款完成，凭证已生成'); refresh();
        } catch (e) { UI.toast(e.message, 'error'); }
      });
    }
  });
}

function openRequestForm(type) {
  const budgets = Biz.all('budgets');
  const isBudget = type.includes('预算');
  UI.modal({
    title: `新建${type}`, size: 'sm',
    body: `<div class="form-item"><label class="form-label"><span class="required">*</span>申请标题</label><input class="input" data-f="title" placeholder="请输入申请标题"></div>
      <div class="form-grid">
        <div class="form-item"><label class="form-label"><span class="required">*</span>申请金额（元）</label><input class="input" type="number" step="0.01" min="0" data-f="amount"></div>
        <div class="form-item"><label class="form-label">${isBudget ? '关联预算' : '期望付款日期'}</label>${isBudget ? `<select class="select" data-f="budgetId">${budgets.map(b => `<option value="${b.id}">${UI.esc(b.dept)}</option>`).join('')}</select>` : `<input class="input" type="date" data-f="dueDate" value="${new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10)}">`}</div>
      </div>
      <div class="form-item"><label class="form-label">申请用途</label><textarea class="textarea" data-f="purpose" placeholder="请说明资金用途">业务开展所需资金申请。</textarea></div>
      <div class="notice-bar">${icon('info', 14)}提交后发起对应审批流程，审批通过后自动生成付款流水与记账凭证。</div>`,
    foot: `<button class="btn" data-close>取消</button><button class="btn" data-save>保存草稿</button><button class="btn btn-primary" data-ok>创建并提交审批</button>`,
    onMount(el, close) {
      const collect = () => {
        const title = el.querySelector('[data-f="title"]').value.trim();
        if (!title) throw new Error('请填写申请标题');
        const amount = Number(el.querySelector('[data-f="amount"]').value);
        if (!(amount > 0)) throw new Error('申请金额必须大于 0');
        return { type, title, amount, purpose: el.querySelector('[data-f="purpose"]').value.trim(), budgetId: (el.querySelector('[data-f="budgetId"]') || {}).value || '', dueDate: (el.querySelector('[data-f="dueDate"]') || {}).value || '' };
      };
      el.querySelector('[data-save]').addEventListener('click', () => { try { createFinanceRequest(Biz, collect()); close(); UI.toast('申请已保存为草稿'); refresh(); } catch (e) { UI.toast(e.message, 'error'); } });
      el.querySelector('[data-ok]').addEventListener('click', () => {
        try { const req = createFinanceRequest(Biz, collect()); const inst = submitFinanceRequest(Biz, req.id); close(); UI.toast('申请已提交审批'); refresh(); openFlowModal(inst.id, refresh); } catch (e) { UI.toast(e.message, 'error'); }
      });
    }
  });
}

function openBudgetFlow(kind) {
  const budgets = Biz.all('budgets');
  UI.modal({
    title: kind === 'apply' ? '发起预算申请' : '发起预算调整', size: 'sm',
    body: `<div class="form-item"><label class="form-label"><span class="required">*</span>选择部门预算</label><select class="select" data-f="budget">${budgets.map(b => `<option value="${b.id}">${UI.esc(b.dept)}（总额 ${money(b.total)} / 已用 ${money(b.used)}）</option>`).join('')}</select></div>
      <div class="form-grid"><div class="form-item"><label class="form-label"><span class="required">*</span>${kind === 'apply' ? '申请金额（元）' : '调整后预算总额（元）'}</label><input class="input" type="number" step="0.01" min="0" data-f="amount"></div>
      <div class="form-item"><label class="form-label">说明</label><input class="input" data-f="remark" placeholder="申请/调整原因"></div></div>`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-ok>提交审批</button>`,
    onMount(el, close) {
      el.querySelector('[data-ok]').addEventListener('click', () => {
        try {
          const b = Biz.get('budgets', el.querySelector('[data-f="budget"]').value);
          const amount = Number(el.querySelector('[data-f="amount"]').value);
          if (!(amount > 0)) throw new Error('金额必须大于 0');
          if (kind === 'adjust' && amount < (b.used || 0) + (b.frozen || 0)) throw new Error('调整后预算不能小于已用 + 冻结金额');
          const type = kind === 'apply' ? '预算申请' : '预算调整';
          const req = createFinanceRequest(Biz, { type, title: `${type}-${b.dept}`, amount, purpose: el.querySelector('[data-f="remark"]').value, budgetId: b.id });
          const flowKey = kind === 'apply' ? 'f076' : 'f077';
          const inst = Biz.startFlow(flowKey, { title: `${type}：${b.dept}`, amount, related: { entity: 'financeRequests', id: req.id }, form: { budgetId: b.id, newTotal: kind === 'adjust' ? amount : undefined, amount } });
          Biz.update('financeRequests', req.id, { status: '审批中', instanceId: inst.id });
          close(); UI.toast(`${type}已提交审批`); refresh(); openFlowModal(inst.id, refresh);
        } catch (e) { UI.toast(e.message, 'error'); }
      });
    }
  });
}

function openVoucherForm() {
  UI.modal({
    title: '新建记账凭证', size: 'sm',
    body: `<div class="form-item"><label class="form-label"><span class="required">*</span>凭证摘要</label><input class="input" data-f="title" placeholder="如：采购付款凭证"></div>
      <div class="form-grid">
        <div class="form-item"><label class="form-label">借方科目</label><select class="select" data-f="debit">${['应付账款', '银行存款', '管理费用', '其他应收款', '库存商品', '主营业务成本'].map(x => `<option>${x}</option>`).join('')}</select></div>
        <div class="form-item"><label class="form-label">贷方科目</label><select class="select" data-f="credit">${['银行存款', '应收账款', '应付账款', '其他应付款'].map(x => `<option>${x}</option>`).join('')}</select></div>
        <div class="form-item"><label class="form-label"><span class="required">*</span>金额（元）</label><input class="input" type="number" step="0.01" min="0" data-f="amount"></div>
      </div>`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-ok>保存凭证</button>`,
    onMount(el, close) {
      el.querySelector('[data-ok]').addEventListener('click', () => {
        try {
          const title = el.querySelector('[data-f="title"]').value.trim();
          const amount = Number(el.querySelector('[data-f="amount"]').value);
          if (!title) throw new Error('请填写凭证摘要');
          if (!(amount > 0)) throw new Error('凭证金额必须大于 0');
          createVoucher(Biz, { title, debit: el.querySelector('[data-f="debit"]').value, credit: el.querySelector('[data-f="credit"]').value, amount });
          close(); UI.toast('凭证已保存，待审核'); refresh();
        } catch (e) { UI.toast(e.message, 'error'); }
      });
    }
  });
}

function openPlanForm() {
  UI.modal({
    title: '新建资金计划', size: 'sm',
    body: `<div class="form-item"><label class="form-label"><span class="required">*</span>计划标题</label><input class="input" data-f="title" value="${today().slice(0, 7)} 月度资金计划"></div>
      <div class="form-grid">
        <div class="form-item"><label class="form-label">计划流入（元）</label><input class="input" type="number" step="0.01" min="0" data-f="amount" value="500000"></div>
        <div class="form-item"><label class="form-label">计划月份</label><input class="input" type="month" data-f="month" value="${today().slice(0, 7)}"></div>
      </div>
      <div class="form-item"><label class="form-label">计划说明</label><textarea class="textarea" data-f="purpose">月度资金收支计划安排。</textarea></div>
      <div class="notice-bar">${icon('info', 14)}提交后发起资金计划审批（f081），批准后作为本月资金调度依据。</div>`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-ok>提交资金计划</button>`,
    onMount(el, close) {
      el.querySelector('[data-ok]').addEventListener('click', () => {
        try {
          const title = el.querySelector('[data-f="title"]').value.trim();
          const amount = Number(el.querySelector('[data-f="amount"]').value);
          if (!title) throw new Error('请填写计划标题');
          if (!(amount > 0)) throw new Error('计划金额必须大于 0');
          const req = createFinanceRequest(Biz, { type: '资金计划', title, amount, purpose: el.querySelector('[data-f="purpose"]').value.trim() });
          const inst = Biz.startFlow('f081', { title: `资金计划：${title}`, amount, related: { entity: 'financeRequests', id: req.id }, form: { month: el.querySelector('[data-f="month"]').value } });
          Biz.update('financeRequests', req.id, { status: '审批中', instanceId: inst.id });
          close(); UI.toast('资金计划已提交审批（f081）'); refresh(); openFlowModal(inst.id, refresh);
        } catch (e) { UI.toast(e.message, 'error'); }
      });
    }
  });
}

/* ================= 详情 ================= */
function requestDetail(id) {
  const r = Biz.get('financeRequests', id);
  if (!r) return;
  UI.modal({
    title: `${r.type} · ${r.code}`, size: 'sm',
    body: `<div class="detail-list">${[['申请标题', r.title], ['申请类型', r.type], ['申请人', r.applicant], ['所属部门', r.dept], ['申请金额', money(r.amount) + ' 元'], ['用途', r.purpose || '--'], ['提交时间', date(r.submittedAt)], ['审批状态', r.status], ['付款状态', r.payStatus || '未支付'], ['付款时间', date(r.paidAt)]].map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${v}</b></div>`).join('')}</div>
      ${r.instanceId ? `<div class="cf-section-title mt16">审批流程</div>${flowTrailHTML(Biz, r.instanceId, { actions: true })}` : ''}
      ${r.paymentId || r.voucherId ? `<div class="biz-hint mt16">${icon('info', 13)} 已生成付款流水与记账凭证，可在「收付款 / 凭证」页签查看。</div>` : ''}`,
    foot: `<button class="btn" data-close>关闭</button>${r.instanceId ? `<button class="btn" data-open-flow>审批流程</button>` : ''}`,
    onMount(el, close) {
      if (r.instanceId) {
        bindFlowActions(el, Biz, r.instanceId, () => { close(); refresh(); });
        el.querySelector('[data-open-flow]').addEventListener('click', () => { close(); openFlowModal(r.instanceId, refresh); });
      }
    }
  });
}

/* ================= 主渲染 ================= */
let root = null;
function bodyHTML() {
  const tab = st().tab;
  if (tab === 'payment') return paymentTab();
  if (tab === 'budget') return budgetTab();
  if (tab === 'loan') return requestTab('借款申请');
  if (tab === 'payreq') return requestTab('付款申请');
  if (tab === 'request') return requestTab('请款申请');
  if (tab === 'voucher') return voucherTab();
  return planTab();
}
function refresh() {
  document.querySelector('#bdfKpis').innerHTML = kpiHTML();
  document.querySelector('#bdfBody').innerHTML = bodyHTML();
  renderCharts();
}

export default {
  render(ctx) {
    if (!Biz.canModule('finance')) return `<div class="page"><div class="empty-state" style="padding:90px 0"><div class="empty-icon">${icon('lock', 30)}</div><div class="empty-title">暂无财务看板访问权限</div><div class="empty-desc">当前角色（${UI.esc(Biz.currentUser().role)}）未开通财务管理权限，可在头像菜单切换演示角色</div></div></div>`;
    ensurePurchaseSeed(Biz);
    ensureFinanceSeed(Biz);
    state = { tab: (ctx.query && ctx.query.tab) || 'payment' };
    return `<div class="page biz-page bizf-board">
      <div class="page-head">
        <div><div class="page-title">财务看板</div><div class="page-desc">收付款 · 预算执行 · 借款/付款/请款 · 凭证审核 · 资金计划，财务全流程实时管控</div></div>
        <div class="spacer"></div>
        <button class="btn" data-act="goto-center">${icon('receipt', 14)} 费控中心</button>
        <button class="btn" data-act="export">${icon('download', 14)} 导出</button>
        <button class="btn btn-primary" data-act="new-request" data-type="借款申请">${icon('plus', 14)} 新建资金申请</button>
      </div>
      <div id="bdfKpis">${kpiHTML()}</div>
      <section class="card biz-center">
        <div class="biz-tabs">${TABS.map(t => `<div class="biz-tab ${st().tab === t.key ? 'active' : ''}" data-biz-tab="${t.key}">${icon(t.icon, 14)}${t.label}</div>`).join('')}</div>
        <div id="bdfBody">${bodyHTML()}</div>
      </section>
      <div class="grid-2 mt16">
        <section class="card"><div class="card-head"><div class="card-title">月度收支趋势（万元）</div></div><div class="card-body tight"><div class="chart sm" data-echart="bdfTrend"></div></div></section>
        <section class="card"><div class="card-head"><div class="card-title">部门预算执行（万元）</div></div><div class="card-body tight"><div class="chart sm" data-echart="bdfBudget"></div></div></section>
      </div>
      <div class="grid-2 mt16">
        <section class="card"><div class="card-head"><div class="card-title">费用类型分布（千元）</div></div><div class="card-body tight"><div class="chart xs" data-echart="bdfExpense"></div></div></section>
        <section class="card"><div class="card-head"><div class="card-title">资金申请类型分布</div></div><div class="card-body tight"><div class="chart xs" data-echart="bdfReqType"></div></div></section>
      </div>
    </div>`;
  },

  mount(ctx) {
    root = document.querySelector('.bizf-board');
    if (!root) return;
    renderCharts();

    root.querySelectorAll('[data-biz-tab]').forEach(t => t.addEventListener('click', () => {
      root.querySelectorAll('[data-biz-tab]').forEach(x => x.classList.remove('active'));
      t.classList.add('active'); st().tab = t.dataset.bizTab; refresh();
    }));

    root.addEventListener('change', (e) => {
      if (e.target.closest('[data-pay-filter]')) { st().payFilter = e.target.closest('[data-pay-filter]').value; refresh(); }
    });
    root.addEventListener('click', (e) => {
      const el = e.target.closest('[data-act]');
      if (!el) return;
      const act = el.dataset.act; const id = el.dataset.id;
      try {
        if (act === 'export') {
          const map = { payment: ['payments', '收付款'], budget: ['budgets', '预算执行'], voucher: ['vouchers', '凭证'], plan: ['financeRequests', '资金计划'] };
          const [entity, label] = map[st().tab] || ['financeRequests', '资金申请'];
          exportRows(Biz, '财务看板-' + label, entity, Biz.all(entity));
        }
        else if (act === 'goto-center') navigate('/finance/center');
        else if (act === 'new-receive') openReceiveForm();
        else if (act === 'new-pay') openPayForm();
        else if (act === 'budget-apply') openBudgetFlow('apply');
        else if (act === 'budget-adjust') openBudgetFlow('adjust');
        else if (act === 'new-request') openRequestForm(el.dataset.type || '借款申请');
        else if (act === 'request-detail') requestDetail(id);
        else if (act === 'request-submit') { const inst = submitFinanceRequest(Biz, id); UI.toast('申请已提交审批'); refresh(); openFlowModal(inst.id, refresh); }
        else if (act === 'request-approve') { const r = Biz.get('financeRequests', id); openFlowModal(r.instanceId, refresh); }
        else if (act === 'request-pay') { const res = payFinanceRequest(Biz, id); UI.toast(`付款完成：${res.payment.code}，凭证 ${res.voucher.code}`); refresh(); }
        else if (act === 'new-voucher') openVoucherForm();
        else if (act === 'voucher-audit') { const inst = startVoucherAuditFlow(Biz, id); UI.toast('凭证审核已发起（f080）'); refresh(); openFlowModal(inst.id, refresh); }
        else if (act === 'voucher-flow') { const v = Biz.get('vouchers', id); openFlowModal(v.instanceId, refresh); }
        else if (act === 'voucher-detail') { const v = Biz.get('vouchers', id); UI.modal({ title: `凭证详情 ${v.code}`, size: 'sm', body: `<div class="detail-list">${[['凭证号', v.code], ['期间', v.period], ['摘要', v.title], ['借方科目', v.debit], ['贷方科目', v.credit], ['金额', money(v.amount) + ' 元'], ['制单人', v.creator], ['状态', v.status], ['审核人', v.auditor || '--']].map(([k, val]) => `<div class="detail-row"><span>${k}</span><b>${val}</b></div>`).join('')}</div>`, foot: `<button class="btn" data-close>关闭</button>` }); }
        else if (act === 'new-plan') openPlanForm();
      } catch (err) { UI.toast(err.message, 'error'); }
    });
  },
  manualTabs: true
};
