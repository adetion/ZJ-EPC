/* ============================================================
   中建数智平台 · 费控中心（Biz 实时业务）
   报销（f016 审批 → 付款 → 预算占用）/ 发票 / 收付款 / 预算执行
   ============================================================ */
import { icon } from '../core/icons.js';
import * as UI from '../core/ui.js';
import * as C from '../core/charts.js';
import { Biz } from '../core/biz.js';
import { navigate } from '../core/router.js';
import {
  ensurePurchaseSeed, approveInstance, flowTrailHTML, bindFlowActions, exportRows
} from '../modules/purchase.js';
import {
  ensureFinanceSeed, createExpense, submitExpense, payExpense as payClaim, budgetOf, budgetUsage, adjustBudget, createPaymentRecord,
  createFinanceRequest, submitFinanceRequest, payFinanceRequest, createVoucher, startVoucherAuditFlow
} from '../modules/finance.js';

const money = (n) => Number(n || 0).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const today = () => new Date().toISOString().slice(0, 10);
const date = (v) => v ? String(v).slice(0, 10) : '--';
const EXP_TAG = { '草稿': 'gray', '审批中': 'blue', '已通过': 'green', '已驳回': 'red', '已付款': 'cyan' };
const INV_TAG = { '已开票': 'blue', '已验真': 'green', '待验真': 'orange', '待开票': 'gray', '已作废': 'red' };
const TABS = [
  { key: 'expense', label: '费用报销', icon: 'receipt' },
  { key: 'invoice', label: '发票管理', icon: 'file-stack' },
  { key: 'payment', label: '收付款', icon: 'banknote' },
  { key: 'budget', label: '预算执行', icon: 'chart-column' },
  { key: 'request', label: '资金申请', icon: 'credit-card' },
  { key: 'voucher', label: '记账凭证', icon: 'book-open' }
];
const HEAD_LABEL = { expense: '新建报销单', invoice: '按合同开票', payment: '登记收款', budget: '预算说明', request: '新建资金申请', voucher: '新建凭证' };
let state = null;
const st = () => state;

/* ================= 统计 ================= */
function statsData() {
  const claims = Biz.all('expenseClaims');
  const month = today().slice(0, 7);
  const invoices = Biz.all('invoices');
  const budgets = Biz.all('budgets');
  const payments = Biz.all('payments');
  const monthClaims = claims.filter(e => String(e.createdAt || '').slice(0, 7) === month);
  const claimTotal = claims.reduce((s, e) => s + Number(e.amount || 0), 0);
  const budgetTotal = budgets.reduce((s, b) => s + Number(b.total || 0), 0);
  const budgetUsed = budgets.reduce((s, b) => s + Number(b.used || 0), 0);
  return {
    claims, invoices, budgets, payments, monthClaims,
    monthAmount: monthClaims.reduce((s, e) => s + Number(e.amount || 0), 0),
    claimTotal,
    pending: claims.filter(e => e.status === '审批中').length,
    approved: claims.filter(e => e.status === '已通过'),
    paidAmount: claims.filter(e => e.status === '已付款').reduce((s, e) => s + Number(e.amount || 0), 0),
    invoiceAmount: invoices.reduce((s, i) => s + Number(i.amount || 0), 0),
    budgetTotal, budgetUsed,
    receive: payments.filter(p => p.type === '收款').reduce((s, p) => s + Number(p.amount || 0), 0),
    pay: payments.filter(p => p.type === '付款').reduce((s, p) => s + Number(p.amount || 0), 0)
  };
}

function statHTML() {
  const s = statsData();
  const rate = s.budgetTotal ? Math.round(s.budgetUsed / s.budgetTotal * 1000) / 10 : 0;
  const items = [
    { label: '报销单总额', value: (s.claimTotal / 10000).toFixed(2), unit: '万元', sub: `共 ${s.claims.length} 张报销单 · 本月 ${s.monthClaims.length} 张`, icon: 'receipt', cls: '' },
    { label: '待审批报销', value: s.pending, unit: '单', sub: '财务审批（f016）流程中', icon: 'git-branch', cls: 'cyan' },
    { label: '待付款报销', value: s.approved.length, unit: '单', sub: `合计 ${(s.approved.reduce((x, e) => x + Number(e.amount || 0), 0) / 10000).toFixed(2)} 万元`, icon: 'credit-card', cls: 'gold' },
    { label: '已付款总额', value: (s.paidAmount / 10000).toFixed(2), unit: '万元', sub: `付款后自动占用部门预算`, icon: 'wallet', cls: 'green' },
    { label: '发票总额', value: (s.invoiceAmount / 10000).toFixed(2), unit: '万元', sub: `${s.invoices.length} 张发票`, icon: 'file-stack', cls: 'purple' },
    { label: '预算执行率', value: rate, unit: '%', sub: `预算总额 ${(s.budgetTotal / 10000).toFixed(2)} 万元`, icon: 'chart-column', cls: 'teal' }
  ];
  return `<div class="biz-stats">${items.map(it => `<div class="biz-stat ${it.cls}">
    <div class="biz-stat-label">${icon(it.icon, 14)} ${it.label}</div>
    <div class="biz-stat-value">${it.value}<span>${it.unit}</span></div>
    <div class="biz-stat-sub">${it.sub}</div>
  </div>`).join('')}</div>`;
}

/* ================= 报销 ================= */
function claimRows() {
  let rows = Biz.all('expenseClaims').slice();
  const { q, status } = st();
  if (q) rows = rows.filter(e => `${e.code}${e.title}${e.applicant}${e.dept}`.toLowerCase().includes(q.toLowerCase()));
  if (status) rows = rows.filter(e => e.status === status);
  return rows.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
}

function claimTable() {
  const rows = claimRows();
  const size = 10; const page = st().page || 1;
  const paged = rows.slice((page - 1) * size, page * size);
  return UI.table({
    className: 'cf-table biz-table', rowKey: 'id', onRowClick: false,
    columns: [
      { title: '报销单号', width: '128px', render: e => `<span class="mono text-2">${e.code}</span>` },
      { title: '报销事由', render: e => `<span class="biz-title" title="${UI.esc(e.title)}">${UI.esc(e.title)}</span>` },
      { title: '费用类型', width: '104px', render: e => `<span class="tag tag-gray">${UI.esc(e.type || '--')}</span>` },
      { title: '申请人', width: '90px', render: e => UI.esc(e.applicant || '--') },
      { title: '部门', width: '130px', render: e => UI.esc(e.dept || '--') },
      { title: '报销金额（元）', width: '128px', cellClass: 'cell-money', render: e => money(e.amount) },
      { title: '关联预算', width: '150px', render: e => { const b = budgetOf(Biz, e); return b ? `<span class="td-ellipsis">${b.dept}</span>` : '<span class="text-3">--</span>'; } },
      { title: '状态', width: '96px', render: e => UI.tag(e.status, EXP_TAG[e.status] || 'gray') },
      {
        title: '操作', width: '220px', render: e => `<div class="biz-actions">
          ${(e.status === '草稿' || e.status === '已驳回') ? `<button class="btn btn-xs btn-primary" data-act="submit-claim" data-id="${e.id}">${e.status === '已驳回' ? '重新提交' : '提交审批'}</button>` : ''}
          ${e.status === '审批中' ? `<button class="btn btn-xs btn-primary" data-act="approve-claim" data-inst="${e.instanceId || ''}">审批</button>` : ''}
          ${e.status === '已通过' ? `<button class="btn btn-xs btn-primary" data-act="pay-claim" data-id="${e.id}">付款</button>` : ''}
          <button class="btn btn-xs" data-act="detail-claim" data-id="${e.id}">查看</button></div>`
      }
    ],
    rows: paged, emptyText: '暂无报销单，点击右上角「新建报销单」'
  }) + `<div class="table-footer"><span class="table-tip">共 ${rows.length} 条记录</span><div class="spacer"></div>${UI.pager(rows.length, page, size)}</div>`;
}

/* ================= 发票 ================= */
function invoiceRows() {
  let rows = Biz.all('invoices').slice();
  const { q, status } = st();
  if (q) rows = rows.filter(i => `${i.code}${i.contractName}${i.customerName}`.toLowerCase().includes(q.toLowerCase()));
  if (status) rows = rows.filter(i => i.status === status);
  return rows.sort((a, b) => String(b.issueDate || '').localeCompare(String(a.issueDate || '')));
}

function invoiceTable() {
  const rows = invoiceRows();
  const size = 10; const page = st().page || 1;
  return UI.table({
    className: 'cf-table biz-table', rowKey: 'id', onRowClick: false,
    columns: [
      { title: '发票号码', width: '140px', render: i => `<span class="mono text-2">${i.code}</span>` },
      { title: '关联合同', render: i => `<span class="biz-title" title="${UI.esc(i.contractName || '')}">${UI.esc(i.contractName || '--')}</span>` },
      { title: '客户 / 供应商', width: '210px', render: i => `<span class="td-ellipsis">${UI.esc(i.customerName || i.supplierName || '--')}</span>` },
      { title: '发票类型', width: '130px', render: i => `<span class="tag tag-gray">${UI.esc(i.type || '--')}</span>` },
      { title: '金额（元）', width: '130px', cellClass: 'cell-money', render: i => money(i.amount) },
      { title: '开票日期', width: '108px', cellClass: 'mono text-2', render: i => date(i.issueDate) },
      { title: '状态', width: '96px', render: i => UI.tag(i.status, INV_TAG[i.status] || 'gray') },
      {
        title: '操作', width: '140px', render: i => `<div class="biz-actions">
          ${i.status === '待验真' ? `<button class="btn btn-xs btn-primary" data-act="verify-invoice" data-id="${i.id}">验真</button>` : ''}
          <button class="btn btn-xs" data-act="detail-invoice" data-id="${i.id}">查看</button></div>`
      }
    ],
    rows: rows.slice((page - 1) * size, page * size), emptyText: '暂无发票记录'
  }) + `<div class="table-footer"><span class="table-tip">共 ${rows.length} 张发票。</span><div class="spacer"></div>${UI.pager(rows.length, page, size)}</div>`;
}

/* ================= 收付款 ================= */
function paymentRows() {
  let rows = Biz.all('payments').slice();
  const { q, status: typeFilter } = st();
  if (q) rows = rows.filter(p => `${p.code}${p.contractName}${p.customerName || p.supplierName}`.toLowerCase().includes(q.toLowerCase()));
  if (typeFilter) rows = rows.filter(p => p.type === typeFilter);
  return rows.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
}

function paymentTable() {
  const rows = paymentRows();
  const size = 10; const page = st().page || 1;
  return UI.table({
    className: 'cf-table biz-table', rowKey: 'id', onRowClick: false,
    columns: [
      { title: '流水号', width: '130px', render: p => `<span class="mono text-2">${p.code}</span>` },
      { title: '类型', width: '80px', render: p => UI.tag(p.type, p.type === '收款' ? 'green' : 'orange') },
      { title: '关联合同 / 订单', render: p => `<span class="biz-title" title="${UI.esc(p.contractName || '')}">${UI.esc(p.contractName || '--')}</span>` },
      { title: '客户 / 供应商', width: '220px', render: p => `<span class="td-ellipsis">${UI.esc(p.customerName || p.supplierName || '--')}</span>` },
      { title: '金额（元）', width: '130px', cellClass: 'cell-money', render: p => money(p.amount) },
      { title: '日期', width: '108px', cellClass: 'mono text-2', render: p => date(p.date) },
      { title: '状态', width: '96px', render: p => UI.tag(p.status, p.status === '已到账' || p.status === '已支付' ? 'green' : 'orange') },
      { title: '操作', width: '90px', render: p => `<button class="btn btn-xs" data-act="detail-payment" data-id="${p.id}">查看</button>` }
    ],
    rows: rows.slice((page - 1) * size, page * size), emptyText: '暂无收付款流水'
  }) + `<div class="table-footer"><span class="table-tip">共 ${rows.length} 条收付款流水</span><div class="spacer"></div>${UI.pager(rows.length, page, size)}</div>`;
}

/* ================= 预算 ================= */
function budgetTable() {
  let rows = Biz.all('budgets').slice();
  const { q } = st();
  if (q) rows = rows.filter(b => `${b.dept}${b.owner}`.toLowerCase().includes(q.toLowerCase()));
  return `<div class="biz-budget-top">
      <div class="biz-budget-summary">
        ${(() => { const s = statsData(); const u = budgetUsage({ total: s.budgetTotal, used: s.budgetUsed, frozen: 0 }); return `<div><div class="biz-stat-label">部门预算总额</div><div class="biz-budget-big">${(s.budgetTotal / 10000).toFixed(2)}<span>万元</span></div></div>
        <div><div class="biz-stat-label">已占预算</div><div class="biz-budget-big">${(s.budgetUsed / 10000).toFixed(2)}<span>万元</span></div></div>
        <div><div class="biz-stat-label">整体执行率</div><div class="biz-budget-big">${u.rate}<span>%</span></div></div>`; })()}
      </div>
      <div class="biz-budget-chart"><div class="chart xs" data-echart="fcBudgetChart"></div></div>
    </div>
    ${UI.table({
      className: 'cf-table biz-table', rowKey: 'id', onRowClick: false,
      columns: [
        { title: '部门', width: '180px', render: b => `<b>${UI.esc(b.dept)}</b>` },
        { title: '年度', width: '80px', cellClass: 'mono text-2', render: b => b.year },
        { title: '预算总额（元）', width: '150px', cellClass: 'cell-money', render: b => money(b.total) },
        { title: '已用（元）', width: '140px', cellClass: 'cell-money', render: b => money(b.used) },
        { title: '冻结（元）', width: '130px', cellClass: 'cell-money', render: b => money(b.frozen) },
        { title: '可用（元）', width: '140px', cellClass: 'cell-money', render: b => money(budgetUsage(b).available) },
        { title: '执行率', width: '190px', render: b => { const u = budgetUsage(b); return `<div class="biz-rate">${UI.progress(u.rate, u.rate >= 90 ? 'red' : u.rate >= 75 ? 'orange' : '')}<span>${u.rate}%</span></div>`; } },
        { title: '操作', width: '110px', render: b => `<button class="btn btn-xs" data-act="adjust-budget" data-id="${b.id}">调整预算</button>` }
      ],
      rows
    })}`;
}


/* ================= 第二轮：资金申请 / 记账凭证 ================= */
function financeRequestTab() {
  let rows = Biz.all('financeRequests').slice();
  const { q, status } = st();
  if (q) rows = rows.filter(r => `${r.code}${r.title}${r.applicant}${r.type}`.toLowerCase().includes(q.toLowerCase()));
  if (status) rows = rows.filter(r => r.status === status);
  rows.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  return UI.table({
    className: 'cf-table biz-table', rowKey: 'id', onRowClick: false,
    columns: [
      { title: '申请单号', width: '130px', render: r => `<span class="mono text-2">${r.code}</span>` },
      { title: '申请类型', width: '100px', render: r => { const flow = { '借款申请': 'f074', '付款申请': 'f075', '请款申请': 'f075', '预算申请': 'f076', '预算调整': 'f077', '资金计划': 'f081' }[r.type]; return `<span class="tag tag-blue">${UI.esc(r.type)}</span>${flow ? `<div class="f11 text-3">${flow}</div>` : ''}`; } },
      { title: '申请标题', render: r => `<span class="biz-title">${UI.esc(r.title)}</span>` },
      { title: '申请人', width: '96px', render: r => UI.esc(r.applicant || '--') },
      { title: '金额（元）', width: '140px', cellClass: 'cell-money', render: r => money(r.amount) },
      { title: '用途', width: '180px', render: r => `<span class="td-ellipsis">${UI.esc(r.purpose || '--')}</span>` },
      { title: '状态', width: '96px', render: r => UI.tag(r.status, { '草稿': 'gray', '审批中': 'blue', '已通过': 'green', '已驳回': 'red', '已付款': 'cyan', '已批准': 'green' }[r.status] || 'gray') },
      { title: '付款', width: '90px', render: r => UI.tag(r.payStatus || '未支付', r.payStatus === '已支付' ? 'green' : 'gray') },
      { title: '操作', width: '240px', render: r => `<div class="biz-actions">
        ${['草稿', '已驳回'].includes(r.status) ? `<button class="btn btn-xs btn-primary" data-act="fin-request-submit" data-id="${r.id}">提交审批</button>` : ''}
        ${r.status === '审批中' ? `<button class="btn btn-xs btn-primary" data-act="fin-request-approve" data-id="${r.id}">审批</button>` : ''}
        ${(r.status === '已通过' || r.status === '已批准') && r.payStatus !== '已支付' ? `<button class="btn btn-xs btn-primary" data-act="fin-request-pay" data-id="${r.id}">付款</button>` : ''}
        <button class="btn btn-xs" data-act="fin-request-detail" data-id="${r.id}">详情</button></div>` }
    ],
    rows, emptyText: '暂无资金申请，点击右上角「新建资金申请」'
  }) + `<div class="table-footer"><span class="table-tip">共 ${rows.length} 条资金申请</span></div>`;
}

function voucherTab() {
  let rows = Biz.all('vouchers').slice();
  if (st().status) rows = rows.filter(v => v.status === st().status);
  rows.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  return UI.table({
    className: 'cf-table biz-table', rowKey: 'id', onRowClick: false,
    columns: [
      { title: '凭证号', width: '120px', render: v => `<span class="mono text-2">${v.code}</span>` },
      { title: '期间', width: '90px', cellClass: 'mono text-2', render: v => v.period },
      { title: '摘要', render: v => `<span class="biz-title">${UI.esc(v.title)}</span>` },
      { title: '借方', width: '140px', render: v => UI.esc(v.debit) },
      { title: '贷方', width: '140px', render: v => UI.esc(v.credit) },
      { title: '金额（元）', width: '140px', cellClass: 'cell-money', render: v => money(v.amount) },
      { title: '制单人', width: '90px', render: v => UI.esc(v.creator) },
      { title: '状态', width: '96px', render: v => UI.tag(v.status, v.status === '已审核' ? 'green' : v.status === '审核中' ? 'blue' : 'orange') },
      { title: '操作', width: '210px', render: v => `<div class="biz-actions">
        ${v.status === '待审核' ? `<button class="btn btn-xs btn-primary" data-act="fin-voucher-audit" data-id="${v.id}">发起审核</button>` : ''}
        ${v.status === '审核中' ? `<button class="btn btn-xs" data-act="fin-voucher-flow" data-id="${v.id}">审批</button>` : ''}
        <button class="btn btn-xs" data-act="fin-voucher-detail" data-id="${v.id}">详情</button></div>` }
    ],
    rows, emptyText: '暂无记账凭证'
  }) + `<div class="table-footer"><span class="table-tip">共 ${rows.length} 张凭证</span></div>`;
}

function openFinanceRequestForm() {
  UI.modal({
    title: '新建资金申请', size: 'sm',
    body: `<div class="form-item"><label class="form-label"><span class="required">*</span>申请类型</label><select class="select" data-f="type">${['借款申请', '付款申请', '请款申请', '预算申请', '预算调整', '资金计划'].map(t => `<option>${t}</option>`).join('')}</select></div>
      <div class="form-item"><label class="form-label"><span class="required">*</span>申请标题</label><input class="input" data-f="title" placeholder="请输入申请标题"></div>
      <div class="form-grid"><div class="form-item"><label class="form-label"><span class="required">*</span>金额（元）</label><input class="input" type="number" step="0.01" min="0" data-f="amount"></div>
      <div class="form-item"><label class="form-label">关联预算</label><select class="select" data-f="budgetId"><option value="">不关联</option>${Biz.all('budgets').map(b => `<option value="${b.id}">${UI.esc(b.dept)}</option>`).join('')}</select></div></div>
      <div class="form-item"><label class="form-label">用途说明</label><textarea class="textarea" data-f="purpose" placeholder="请说明资金用途">业务开展所需资金申请。</textarea></div>`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-ok>创建并提交审批</button>`,
    onMount(el, close) {
      el.querySelector('[data-ok]').addEventListener('click', () => {
        try {
          const title = el.querySelector('[data-f="title"]').value.trim();
          const amount = Number(el.querySelector('[data-f="amount"]').value);
          if (!title) throw new Error('请填写申请标题');
          if (!(amount > 0)) throw new Error('申请金额必须大于 0');
          const req = createFinanceRequest(Biz, { type: el.querySelector('[data-f="type"]').value, title, amount, purpose: el.querySelector('[data-f="purpose"]').value.trim(), budgetId: el.querySelector('[data-f="budgetId"]').value });
          submitFinanceRequest(Biz, req.id);
          close(); UI.toast('资金申请已提交审批'); st().tab = 'request'; refresh();
        } catch (e) { UI.toast(e.message, 'error'); }
      });
    }
  });
}

function openFinanceVoucherForm() {
  UI.modal({
    title: '新建记账凭证', size: 'sm',
    body: `<div class="form-item"><label class="form-label"><span class="required">*</span>凭证摘要</label><input class="input" data-f="title" placeholder="如：采购付款凭证"></div>
      <div class="form-grid">
        <div class="form-item"><label class="form-label">借方科目</label><select class="select" data-f="debit">${['应付账款', '银行存款', '管理费用', '其他应收款', '库存商品'].map(x => `<option>${x}</option>`).join('')}</select></div>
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
          close(); UI.toast('凭证已保存，待审核'); st().tab = 'voucher'; refresh();
        } catch (e) { UI.toast(e.message, 'error'); }
      });
    }
  });
}

/* ================= 报销表单 ================= */
function openClaimForm() {
  const budgets = Biz.all('budgets');
  const types = ['差旅费', '业务招待费', '办公用品', '培训费', '市场活动', '交通费', '其他'];
  const rowHTML = () => `<tr data-item-row><td><input class="input input-sm" data-item="name" placeholder="费用说明"></td><td style="width:150px"><input class="input input-sm" type="number" min="0" step="0.01" data-item="amount" value="0"></td><td style="width:60px"><button class="btn btn-xs" data-del-item>移除</button></td></tr>`;
  UI.modal({
    title: '新建报销单',
    size: 'lg',
    body: `<div class="form-grid cols-3">
        <div class="form-item"><label class="form-label"><span class="required">*</span>报销事由</label><input class="input" data-f="title" placeholder="如：中建三局客户拜访差旅费"></div>
        <div class="form-item"><label class="form-label"><span class="required">*</span>费用类型</label><select class="select" data-f="type">${types.map(t => `<option>${t}</option>`).join('')}</select></div>
        <div class="form-item"><label class="form-label">所属部门</label><select class="select" data-f="dept">${['数字化管理部', '市场营销部', '采购管理部', '项目管理部', '客户服务部', '财务资金部', '行政服务部'].map(d => `<option ${d === Biz.currentUser().dept ? 'selected' : ''}>${d}</option>`).join('')}</select></div>
        <div class="form-item"><label class="form-label"><span class="required">*</span>关联预算</label><select class="select" data-f="budgetId">${budgets.map(b => { const u = budgetUsage(b); return `<option value="${b.id}" data-avail="${u.available}">${b.dept}（可用 ${money(u.available)} 元）</option>`; }).join('')}</select></div>
        <div class="form-item"><label class="form-label">费用发生日期</label><input class="input" type="date" data-f="occurDate" value="${today()}"></div>
        <div class="form-item"><label class="form-label">附件</label><input class="input" type="file" data-f="attachment"></div>
      </div>
      <div class="biz-items-head"><div class="cf-section-title">报销明细</div><button class="btn btn-xs" data-add-item>${icon('plus', 12)} 添加明细</button></div>
      <table class="data-table biz-items-table"><thead><tr><th>费用说明</th><th>金额（元）</th><th></th></tr></thead><tbody data-item-body>${rowHTML()}${rowHTML()}</tbody></table>
      <div class="biz-form-total">报销合计：<b data-total>0.00</b> 元 <span class="biz-budget-tip" data-budget-tip></span></div>
      <div class="cf-section-title">发票信息</div>
      <div class="form-grid cols-3">
        <div class="form-item"><label class="form-label">发票号码</label><input class="input" data-f="invoiceCode" placeholder="请输入发票号码"></div>
        <div class="form-item"><label class="form-label">发票金额（元）</label><input class="input" type="number" step="0.01" data-f="invoiceAmount" value="0"></div>
        <div class="form-item"><label class="form-label">发票类型</label><select class="select" data-f="invoiceType"><option>增值税专用发票</option><option>增值税普通发票</option><option>电子发票</option></select></div>
      </div>
      <div class="form-item"><label class="form-label">报销说明</label><textarea class="textarea" data-f="remark" placeholder="请补充费用用途、参与人员等信息">按公司费用管理办法执行，发票已查验。</textarea></div>`,
    foot: `<button class="btn" data-close>取消</button><button class="btn" data-save-draft>保存草稿</button><button class="btn btn-primary" data-submit-flow>提交审批</button>`,
    onMount(el, close) {
      const body = el.querySelector('[data-item-body]');
      const total = () => [...el.querySelectorAll('[data-item-row]')].reduce((s, row) => s + (Number(row.querySelector('[data-item="amount"]').value) || 0), 0);
      const recalc = () => {
        const t = total();
        el.querySelectorAll('[data-item-row]').forEach(row => { row.querySelector('[data-item="amount"]').value = Number(row.querySelector('[data-item="amount"]').value || 0).toFixed(2); });
        el.querySelector('[data-total]').textContent = money(t);
        const sel = el.querySelector('[data-f="budgetId"]');
        const avail = Number(sel.selectedOptions[0]?.dataset.avail || 0);
        const tip = el.querySelector('[data-budget-tip]');
        tip.textContent = avail ? (t > avail ? `超出预算可用额度 ${money(t - avail)} 元` : `预算可用 ${money(avail)} 元`) : '';
        tip.className = 'biz-budget-tip' + (avail && t > avail ? ' over' : '');
      };
      el.addEventListener('input', (e) => { if (e.target.closest('[data-item]')) recalc(); });
      el.addEventListener('change', (e) => { if (e.target.closest('[data-f="budgetId"]')) recalc(); });
      el.addEventListener('click', (e) => {
        if (e.target.closest('[data-add-item]')) { body.insertAdjacentHTML('beforeend', rowHTML()); recalc(); }
        if (e.target.closest('[data-del-item]')) { const rows = el.querySelectorAll('[data-item-row]'); if (rows.length <= 1) return UI.toast('至少保留一行明细', 'warn'); e.target.closest('[data-item-row]').remove(); recalc(); }
      });
      recalc();
      const collect = () => {
        const title = el.querySelector('[data-f="title"]').value.trim();
        if (!title) throw new Error('请填写报销事由');
        const items = [...el.querySelectorAll('[data-item-row]')].map(row => {
          const name = row.querySelector('[data-item="name"]').value.trim();
          const amount = Number(row.querySelector('[data-item="amount"]').value) || 0;
          return { name, amount };
        }).filter(it => it.name);
        if (!items.length) throw new Error('请至少填写一行报销明细');
        if (items.some(it => !(it.amount > 0))) throw new Error('报销明细金额必须大于 0');
        const amount = Math.round(items.reduce((s, it) => s + it.amount, 0) * 100) / 100;
        const budgetId = el.querySelector('[data-f="budgetId"]').value;
        const budget = Biz.get('budgets', budgetId);
        const usage = budget ? budgetUsage(budget) : null;
        return {
          title, type: el.querySelector('[data-f="type"]').value, dept: el.querySelector('[data-f="dept"]').value,
          amount, budgetId, items, occurDate: el.querySelector('[data-f="occurDate"]').value,
          invoices: (() => {
            const code = el.querySelector('[data-f="invoiceCode"]').value.trim();
            const invAmount = Number(el.querySelector('[data-f="invoiceAmount"]').value) || 0;
            return code ? [{ code, amount: invAmount || amount, type: el.querySelector('[data-f="invoiceType"]').value, status: '已验真' }] : [];
          })(),
          remark: el.querySelector('[data-f="remark"]').value.trim(), usage
        };
      };
      const save = (submit) => {
        try {
          const data = collect();
          if (submit) {
            if (data.usage && data.amount > data.usage.available) throw new Error(`预算超限：本单 ${money(data.amount)} 元超出「${data.usage.dept}」可用额度 ${money(data.usage.available)} 元`);
            if (data.invoices.length && data.invoices[0].amount > data.amount) throw new Error('发票金额不能大于报销金额');
          }
          const { usage, ...payload } = data;
          const row = createExpense(Biz, payload);
          close();
          if (submit) { submitExpense(Biz, row.id); UI.toast('报销单已提交审批（f016）'); }
          else UI.toast('报销单已保存为草稿');
          st().tab = 'expense';
          root.querySelectorAll('.biz-tab').forEach(t => t.classList.toggle('active', t.dataset.tab === 'expense'));
          refresh();
        } catch (e) { UI.toast(e.message, 'error'); }
      };
      el.querySelector('[data-save-draft]').addEventListener('click', () => save(false));
      el.querySelector('[data-submit-flow]').addEventListener('click', () => save(true));
    }
  });
}

function openFinanceFlow(instanceId) {
  if (!instanceId) return UI.toast('该记录尚未发起审批流程', 'warn');
  UI.modal({
    title: '审批流程', size: 'lg', body: flowTrailHTML(Biz, instanceId, { actions: true }),
    foot: `<button class="btn" data-close>关闭</button><button class="btn btn-primary" data-flow-all>同意（全部节点）</button>`,
    onMount(el, close) {
      bindFlowActions(el, Biz, instanceId, () => { close(); refresh(); });
      el.querySelector('[data-flow-all]').addEventListener('click', () => { try { approveInstance(Biz, instanceId, '同意（费控中心审批）'); UI.toast('审批通过，业务台账已回写'); close(); refresh(); } catch (e) { UI.toast(e.message, 'error'); } });
    }
  });
}

/* ================= 主渲染 ================= */
function bodyHTML() {
  const tab = st().tab;
  if (tab === 'expense') return claimTable();
  if (tab === 'invoice') return invoiceTable();
  if (tab === 'payment') {
    const rows = paymentRows();
    const inSum = rows.filter(p => p.type === '收款').reduce((s, p) => s + Number(p.amount || 0), 0);
    const outSum = rows.filter(p => p.type === '付款').reduce((s, p) => s + Number(p.amount || 0), 0);
    return `<div class="biz-hint">${icon('banknote', 13)} 收款合计 <b>${money(inSum)}</b> 元 · 付款合计 <b>${money(outSum)}</b> 元 · 净现金流 <b>${money(inSum - outSum)}</b> 元（按当前筛选口径统计）</div>${paymentTable()}`;
  }
  if (tab === 'request') return financeRequestTab();
  if (tab === 'voucher') return voucherTab();
  return budgetTable();
}

function toolbarHTML() {
  const tab = st().tab;
  if (tab === 'budget') {
    return `<div class="biz-toolbar"><div class="search-box">${icon('search', 14)}<input data-q placeholder="搜索部门 / 预算负责人" value="${UI.esc(st().q)}"></div>
      <button class="btn btn-sm" data-act="reset-filter">${icon('refresh-cw', 13)} 重置</button><div class="spacer"></div>
      <span class="table-tip">预算执行率 = 已用预算 / 年度预算，达到 80% 自动预警</span></div>`;
  }
  const statuses = tab === 'expense' ? ['草稿', '审批中', '已通过', '已驳回', '已付款']
    : tab === 'invoice' ? ['待开票', '已开票', '待验真', '已验真']
      : tab === 'request' ? ['草稿', '审批中', '已通过', '已驳回', '已付款', '已批准']
        : tab === 'voucher' ? ['待审核', '审核中', '已审核']
          : ['收款', '付款'];
  return `<div class="biz-toolbar">
    <div class="search-box">${icon('search', 14)}<input data-q placeholder="搜索单号 / 名称 / 部门 / 客户" value="${UI.esc(st().q)}"></div>
    <select class="select" data-filter-status style="width:150px"><option value="">${tab === 'payment' ? '全部类型' : '全部状态'}</option>${statuses.map(s => `<option value="${s}" ${st().status === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
    <button class="btn btn-sm" data-act="reset-filter">${icon('refresh-cw', 13)} 重置</button>
    <div class="spacer"></div>
    <span class="table-tip">数据来源：业务中台 Biz</span></div>`;
}

let root = null;
function refresh() {
  document.querySelector('#bizfStats').innerHTML = statHTML();
  document.querySelector('#bizfToolbar').innerHTML = toolbarHTML();
  document.querySelector('#bizfBody').innerHTML = bodyHTML();
  if (st().tab === 'budget') renderBudgetChart();
  bindInputs();
}
function refreshBodyOnly() {
  document.querySelector('#bizfBody').innerHTML = bodyHTML();
  if (st().tab === 'budget') renderBudgetChart();
  bindInputs();
}
function bindInputs() {
  const q = document.querySelector('#bizfToolbar [data-q]');
  if (q) {
    q.addEventListener('input', () => { st().q = q.value.trim(); st().page = 1; refreshBodyOnly(); });
    q.addEventListener('keydown', (e) => { if (e.key === 'Enter') { st().q = q.value.trim(); refreshBodyOnly(); } });
  }
  const sel = document.querySelector('#bizfToolbar [data-filter-status]');
  if (sel) sel.addEventListener('change', () => { st().status = sel.value; st().page = 1; refreshBodyOnly(); });
}
function renderBudgetChart() {
  const budgets = Biz.all('budgets');
  C.render('fcBudgetChart', C.bar({
    categories: budgets.map(b => b.dept.replace('部', '').replace('中心', '')),
    series: [
      { name: '已用（万元）', data: budgets.map(b => Math.round(Number(b.used || 0) / 100) / 100), color: '#2f7fe0' },
      { name: '可用（万元）', data: budgets.map(b => Math.round(budgetUsage(b).available / 100) / 100), color: '#cfe0f5' }
    ],
    showLegend: true, stacked: true, barWidth: 12
  }));
}

function openClaimDetail(id) {
  const e = Biz.get('expenseClaims', id);
  if (!e) return;
  const b = budgetOf(Biz, e);
  const usage = b ? budgetUsage(b) : null;
  UI.modal({
    title: `报销单 ${e.code}`,
    size: 'lg',
    body: `<div class="biz-detail-head"><div><span class="tag tag-blue">${UI.esc(e.type || '费用报销')}</span>${UI.tag(e.status, EXP_TAG[e.status] || 'gray')}</div><div class="spacer"></div><span class="f12 text-3">申请人：${UI.esc(e.applicant)} · ${UI.esc(e.dept)}</span></div>
      <div class="detail-list">${[['报销事由', UI.esc(e.title)], ['报销金额', money(e.amount) + ' 元'], ['费用发生日期', date(e.occurDate)], ['关联预算', b ? `${b.dept}（可用 ${money(usage.available)} 元）` : '--'], ['提交时间', date(e.submittedAt)], ['审批结果', e.status === '已驳回' ? (e.approveResult || '已驳回') : e.approvedAt ? `已通过（${date(e.approvedAt)}）` : '--'], ['付款时间', date(e.paidAt)]].map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${v}</b></div>`).join('')}</div>
      <div class="cf-section-title mt16">报销明细</div>
      ${UI.table({ columns: [{ title: '费用说明', key: 'name' }, { title: '金额（元）', width: '150px', cellClass: 'cell-money', render: it => money(it.amount) }], rows: e.items || [], onRowClick: false })}
      ${(e.invoices || []).length ? `<div class="cf-section-title mt16">发票信息</div>${UI.table({ columns: [{ title: '发票号码', key: 'code' }, { title: '类型', key: 'type' }, { title: '金额（元）', width: '140px', cellClass: 'cell-money', render: i => money(i.amount) }, { title: '状态', width: '100px', render: i => UI.tag(i.status || '已验真', 'green') }], rows: e.invoices, onRowClick: false })}` : ''}
      ${e.remark ? `<div class="biz-detail-remark mt16">报销说明：${UI.esc(e.remark)}</div>` : ''}
      <div class="cf-section-title mt16">审批流程</div>
      ${flowTrailHTML(Biz, e.instanceId, { actions: true })}`,
    foot: `<button class="btn" data-close>关闭</button>${(e.status === '草稿' || e.status === '已驳回') ? `<button class="btn btn-primary" data-d-submit>提交审批</button>` : ''}${e.status === '已通过' ? `<button class="btn btn-primary" data-d-pay>付款</button>` : ''}`,
    onMount(el, close) {
      bindFlowActions(el, Biz, e.instanceId, () => { close(); refresh(); });
      el.querySelector('[data-d-submit]')?.addEventListener('click', () => { try { close(); submitExpense(Biz, e.id); UI.toast('已提交审批'); refresh(); } catch (err) { UI.toast(err.message, 'error'); } });
      el.querySelector('[data-d-pay]')?.addEventListener('click', () => { try { close(); payClaim(Biz, e.id); UI.toast('报销已付款，部门预算已同步占用'); refresh(); } catch (err) { UI.toast(err.message, 'error'); } });
    }
  });
}

/* ---------------- 开票 / 收款表单 ---------------- */
function openInvoiceForm() {

const contracts = Biz.all('contracts').filter(c => (c.amount || 0) > (c.invoiced || 0));
if (!contracts.length) throw new Error('暂无可开票合同');
UI.modal({
  title: '按合同开票', size: 'sm',
  body: `<div class="form-item"><label class="form-label"><span class="required">*</span>选择合同</label><select class="select" data-f="contract">${contracts.map(c => `<option value="${c.id}">${UI.esc(c.name)}（待开票 ${money((c.amount || 0) - (c.invoiced || 0))} 元）</option>`).join('')}</select></div>
    <div class="form-grid">
      <div class="form-item"><label class="form-label"><span class="required">*</span>开票金额（元）</label><input class="input" type="number" step="0.01" data-f="amount"></div>
      <div class="form-item"><label class="form-label">发票类型</label><select class="select" data-f="type"><option>增值税专用发票</option><option>电子发票</option></select></div>
    </div>`,
  foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-ok>确认开票</button>`,
  onMount(mEl, close) {
    mEl.querySelector('[data-ok]').addEventListener('click', () => {
      try {
        const c = Biz.get('contracts', mEl.querySelector('[data-f="contract"]').value);
        const amount = Number(mEl.querySelector('[data-f="amount"]').value);
        if (!(amount > 0)) throw new Error('开票金额必须大于 0');
        if (amount > (c.amount || 0) - (c.invoiced || 0)) throw new Error('开票金额不能超过合同待开票金额');
        Biz.invoiceContract(c.id, amount, mEl.querySelector('[data-f="type"]').value);
        UI.toast('发票已开具并写入发票台账'); close(); refresh();
      } catch (err) { UI.toast(err.message, 'error'); }
    });
  }
});
}

function openPaymentForm() {

const contracts = Biz.all('contracts');
UI.modal({
  title: '登记收款', size: 'sm',
  body: `<div class="form-item"><label class="form-label"><span class="required">*</span>收款合同</label><select class="select" data-f="contract">${contracts.map(c => `<option value="${c.id}">${UI.esc(c.name)}（已收 ${money(c.received)} 元）</option>`).join('')}</select></div>
    <div class="form-grid">
      <div class="form-item"><label class="form-label"><span class="required">*</span>收款金额（元）</label><input class="input" type="number" step="0.01" data-f="amount"></div>
      <div class="form-item"><label class="form-label">结算方式</label><select class="select" data-f="method"><option>银行转账</option><option>承兑汇票</option><option>现金</option></select></div>
    </div>`,
  foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-ok>确认收款</button>`,
  onMount(mEl, close) {
    mEl.querySelector('[data-ok]').addEventListener('click', () => {
      try {
        const amount = Number(mEl.querySelector('[data-f="amount"]').value);
        if (!(amount > 0)) throw new Error('收款金额必须大于 0');
        Biz.receivePayment(mEl.querySelector('[data-f="contract"]').value, amount, { method: mEl.querySelector('[data-f="method"]').value });
        UI.toast('收款已入账，合同收款计划已更新'); close(); refresh();
      } catch (err) { UI.toast(err.message, 'error'); }
    });
  }
});
}


export default {
  render(ctx) {
    if (!Biz.can('finance')) return `<div class="page"><div class="empty-state" style="padding:90px 0"><div class="empty-icon">${icon('lock', 30)}</div><div class="empty-title">暂无财务管理访问权限</div><div class="empty-desc">当前角色（${UI.esc(Biz.currentUser().role)}）未开通财务管理权限，可在头像菜单切换演示角色</div></div></div>`;
    ensurePurchaseSeed(Biz);
    ensureFinanceSeed(Biz);
    state = { tab: (ctx.query && ctx.query.tab) || 'expense', q: '', status: '', page: 1 };
    root = null;
    return `<div class="page biz-page bizf-page">
      <div class="page-head">
        <div><div class="page-title">费控中心</div><div class="page-desc">费用报销（f016 审批 → 付款 → 部门预算占用）、发票管理、收付款流水与预算执行管控</div></div>
        <div class="spacer"></div>
        <button class="btn" data-act="goto-claim-center">${icon('receipt', 14)} 采购中心</button>
        <button class="btn" data-act="export">${icon('download', 14)} 导出</button>
        <button class="btn btn-primary" data-head-act="new">${icon('plus', 14)} ${HEAD_LABEL[st().tab]}</button>
      </div>
      <div id="bizfStats">${statHTML()}</div>
      <section class="card biz-center">
        <div class="biz-tabs">${TABS.map(t => `<div class="biz-tab ${st().tab === t.key ? 'active' : ''}" data-tab="${t.key}">${icon(t.icon, 14)}${t.label}</div>`).join('')}</div>
        <div id="bizfToolbar">${toolbarHTML()}</div>
        <div id="bizfBody">${bodyHTML()}</div>
      </section>
    </div>`;
  },

  mount(ctx) {
    root = document.querySelector('.bizf-page');
    if (!root) return;
    if (st().tab === 'budget') setTimeout(renderBudgetChart, 60);
    bindInputs();

    root.addEventListener('click', (e) => {
      const tab = e.target.closest('.biz-tab');
      if (tab) {
        st().tab = tab.dataset.tab; st().page = 1; st().q = ''; st().status = '';
        root.querySelectorAll('.biz-tab').forEach(t => t.classList.toggle('active', t === tab));
        const headBtn = root.querySelector('[data-head-act="new"]');
        if (headBtn) headBtn.innerHTML = `${'<svg class="icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="M12 5v14"/></svg>'} ${HEAD_LABEL[st().tab]}`;
        document.querySelector('#bizfToolbar').innerHTML = toolbarHTML();
        document.querySelector('#bizfBody').innerHTML = bodyHTML();
        if (st().tab === 'budget') renderBudgetChart();
        bindInputs();
        return;
      }
      const pg = e.target.closest('.pager .pg');
      if (pg) { if (!pg.classList.contains('disabled') && !pg.classList.contains('active')) { st().page = Number(pg.dataset.page) || 1; document.querySelector('#bizfBody').innerHTML = bodyHTML(); if (st().tab === 'budget') renderBudgetChart(); } return; }
      const el = e.target.closest('[data-act]');
      if (!el) return;
      const act = el.dataset.act; const id = el.dataset.id;
      try {
        if (act === 'new-claim') openClaimForm();
        else if (act === 'export') {
          const map = { expense: ['expenseClaims', '报销单'], invoice: ['invoices', '发票'], payment: ['payments', '收付款流水'], budget: ['budgets', '预算执行'], request: ['financeRequests', '资金申请'], voucher: ['vouchers', '记账凭证'] };
          const [entity, label] = map[st().tab] || ['expenseClaims', '财务数据'];
          const rows = st().tab === 'expense' ? claimRows() : st().tab === 'invoice' ? invoiceRows() : st().tab === 'payment' ? paymentRows() : Biz.all(entity);
          exportRows(Biz, '费控-' + label, entity, rows);
        }
        else if (act === 'reset-filter') { st().q = ''; st().status = ''; st().page = 1; refresh(); }
        else if (act === 'goto-claim-center') navigate('/purchase/center');
        else if (act === 'detail-claim') openClaimDetail(id);
        else if (act === 'submit-claim') { submitExpense(Biz, id); UI.toast('报销单已提交审批（f016）'); refresh(); }
        else if (act === 'approve-claim') {
          const instId = el.dataset.inst;
          if (!instId) throw new Error('未找到关联审批流程');
          UI.modal({
            title: '财务审批 · 费用报销', size: 'lg', body: flowTrailHTML(Biz, instId, { actions: true }),
            foot: `<button class="btn" data-close>关闭</button><button class="btn btn-primary" data-flow-all>同意（全部节点）</button>`,
            onMount(mEl, close) {
              bindFlowActions(mEl, Biz, instId, () => { close(); refresh(); });
              mEl.querySelector('[data-flow-all]').addEventListener('click', () => { try { approveInstance(Biz, instId, '同意（费控中心审批）'); UI.toast('报销审批通过'); close(); refresh(); } catch (err) { UI.toast(err.message, 'error'); } });
            }
          });
        }
        else if (act === 'pay-claim') {
          const e2 = Biz.get('expenseClaims', id);
          const b = budgetOf(Biz, e2); const usage = b ? budgetUsage(b) : null;
          UI.confirm({
            title: '报销付款确认',
            text: `确认支付「${e2.title}」报销款 ${money(e2.amount)} 元？付款后将占用${b ? `「${b.dept}」` : '部门'}预算 ${money(e2.amount)} 元，可用额度变为 ${usage ? money(usage.available - e2.amount) : '--'} 元。`,
            onOk() { try { payClaim(Biz, id); UI.toast('付款完成，部门预算已同步减少'); refresh(); } catch (err) { UI.toast(err.message, 'error'); } }
          });
        }
        else if (act === 'verify-invoice') { Biz.update('invoices', id, { status: '已验真', verifiedAt: today() }); Biz.audit('发票', '发票查验通过：' + id); UI.toast('发票查验通过'); refresh(); }
        else if (act === 'detail-invoice') {
          const inv = Biz.get('invoices', id);
          UI.modal({
            title: `发票 ${inv.code}`, size: 'sm',
            body: `<div class="detail-list">${[['发票号码', inv.code], ['关联合同', UI.esc(inv.contractName || '--')], ['客户', UI.esc(inv.customerName || '--')], ['发票类型', inv.type], ['金额', money(inv.amount) + ' 元'], ['税率', (inv.taxRate || 6) + '%'], ['开票日期', date(inv.issueDate)], ['状态', inv.status]].map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${v}</b></div>`).join('')}</div>`,
            foot: `<button class="btn" data-close>关闭</button>`
          });
        }
        else if (act === 'detail-payment') {
          const p = Biz.get('payments', id);
          UI.modal({
            title: `收付款流水 ${p.code}`, size: 'sm',
            body: `<div class="detail-list">${[['流水号', p.code], ['类型', p.type], ['关联单据', UI.esc(p.contractName || '--')], ['往来单位', UI.esc(p.customerName || p.supplierName || '--')], ['金额', money(p.amount) + ' 元'], ['结算方式', p.method || '银行转账'], ['日期', date(p.date)], ['状态', p.status]].map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${v}</b></div>`).join('')}</div>`,
            foot: `<button class="btn" data-close>关闭</button>`
          });
        }
        else if (act === 'adjust-budget') {
          const b = Biz.get('budgets', id); const u = budgetUsage(b);
          UI.modal({
            title: `调整预算 · ${b.dept}`, size: 'sm',
            body: `<div class="detail-list">${[['部门', b.dept], ['当前预算总额', money(b.total) + ' 元'], ['已用', money(b.used) + ' 元'], ['冻结', money(b.frozen) + ' 元'], ['可用', money(u.available) + ' 元']].map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${v}</b></div>`).join('')}</div>
              <div class="form-grid mt16">
                <div class="form-item"><label class="form-label"><span class="required">*</span>调整后预算总额（元）</label><input class="input" type="number" data-f="total" value="${b.total}"></div>
                <div class="form-item"><label class="form-label">调整说明</label><input class="input" data-f="remark" placeholder="如：Q4 预算追加"></div>
              </div>`,
            foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-ok>保存调整</button>`,
            onMount(mEl, close) {
              mEl.querySelector('[data-ok]').addEventListener('click', () => { try { adjustBudget(Biz, b.id, mEl.querySelector('[data-f="total"]').value, mEl.querySelector('[data-f="remark"]').value); close(); UI.toast('预算已调整'); refresh(); } catch (err) { UI.toast(err.message, 'error'); } });
            }
          });
        }
        else if (act === 'new-invoice') openInvoiceForm();
        else if (act === 'new-payment') openPaymentForm();
        else if (act === 'fin-request-submit') { const inst = submitFinanceRequest(Biz, id); UI.toast('资金申请已提交审批'); refresh(); }
        else if (act === 'fin-request-approve') { const r = Biz.get('financeRequests', id); if (!r.instanceId) throw new Error('未找到审批流程'); openFinanceFlow(r.instanceId); }
        else if (act === 'fin-request-pay') { const res = payFinanceRequest(Biz, id); UI.toast(`付款完成：${res.payment.code} · 凭证 ${res.voucher.code}`); refresh(); }
        else if (act === 'fin-request-detail') {
          const r = Biz.get('financeRequests', id);
          UI.modal({
            title: `${r.type} · ${r.code}`, size: 'sm',
            body: `<div class="detail-list">${[['申请类型', r.type], ['申请标题', r.title], ['申请人', r.applicant], ['申请金额', money(r.amount) + ' 元'], ['用途', r.purpose || '--'], ['审批状态', r.status], ['付款状态', r.payStatus || '未支付'], ['付款时间', date(r.paidAt)]].map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${v}</b></div>`).join('')}</div>
              ${r.instanceId ? `<div class="cf-section-title mt16">审批流程</div>${flowTrailHTML(Biz, r.instanceId, { actions: true })}` : ''}`,
            foot: `<button class="btn" data-close>关闭</button>`
          });
        }
        else if (act === 'fin-voucher-audit') { const inst = startVoucherAuditFlow(Biz, id); UI.toast('凭证审核已发起（f080）'); refresh(); openFinanceFlow(inst.id); }
        else if (act === 'fin-voucher-flow') { const v = Biz.get('vouchers', id); openFinanceFlow(v.instanceId); }
        else if (act === 'fin-voucher-detail') {
          const v = Biz.get('vouchers', id);
          UI.modal({ title: `凭证详情 ${v.code}`, size: 'sm', body: `<div class="detail-list">${[['凭证号', v.code], ['期间', v.period], ['摘要', v.title], ['借方科目', v.debit], ['贷方科目', v.credit], ['金额', money(v.amount) + ' 元'], ['制单人', v.creator], ['状态', v.status], ['审核人', v.auditor || '--']].map(([k, val]) => `<div class="detail-row"><span>${k}</span><b>${val}</b></div>`).join('')}</div>`, foot: `<button class="btn" data-close>关闭</button>` });
        }
      } catch (err) { UI.toast(err.message, 'error'); }
    });

    // 顶部按钮：报销新开 / 发票开票 / 收付款登记，按当前页签动态处理
    root.querySelector('.page-head').addEventListener('click', (e) => {
      const el = e.target.closest('[data-head-act]');
      if (!el || el.dataset.headAct !== 'new') return;
      if (st().tab === 'expense') openClaimForm();
      else if (st().tab === 'invoice') openInvoiceForm();
      else if (st().tab === 'payment') openPaymentForm();
      else if (st().tab === 'request') openFinanceRequestForm();
      else if (st().tab === 'voucher') openFinanceVoucherForm();
      else UI.toast('预算调整请点击表格行内「调整预算」');
    });

    if (ctx.query && ctx.query.action === 'new') setTimeout(openClaimForm, 200);
    window.addEventListener('biz:change', () => { /* 数据变更由页面主动刷新 */ });
  },
  manualTabs: true
};
