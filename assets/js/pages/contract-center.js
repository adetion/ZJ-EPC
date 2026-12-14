/* ============================================================
   中建数智平台 · 合同中心（全生命周期管理）
   草稿 → 审批(f004) → 生效/执行 → 收款/开票 → 变更(f006) / 用印(f005) → 完成/终止/归档
   数据与流程全部通过业务中台 Biz，操作写入通知与审计
   ============================================================ */
import { icon } from '../core/icons.js';
import * as UI from '../core/ui.js';
import { Biz } from '../core/biz.js';
import { navigate } from '../core/router.js';
import { openForm } from '../core/crud.js';
import {
  register as registerContractDomain, syncPlan, buildPaymentPlan, contractOutstanding, contractRiskRows,
  contractInstances, contractPendingTasks, contractStatusType, riskLevelType, createProjectDraft,
  CONTRACT_STATUSES, CONTRACT_TYPES, CONTRACT_TERMS, money as fmt, today
} from '../modules/contract.js';

const S = { q: '', type: '', status: '', customerId: '', amount: '', page: 1, pageSize: 10, tab: 'base', detailId: null, lastCreated: null };

/* ISO 时间安全格式化（避免 UI.fmtDate 对 ISO 串解析失败） */
const fmtDT = (v) => {
  if (!v) return '--';
  const s = String(v);
  if (/^\d{4}-\d{2}-\d{2}T/.test(s)) return s.slice(0, 16).replace('T', ' ');
  return s;
};


const TABS = [
  { key: 'base', label: '基本信息' },
  { key: 'plan', label: '收付款计划' },
  { key: 'invoice', label: '发票' },
  { key: 'change', label: '变更' },
  { key: 'risk', label: '风险' },
  { key: 'file', label: '附件' },
  { key: 'flow', label: '审批轨迹' },
  { key: 'log', label: '操作日志' }
];

/* ---------------- 查询 ---------------- */
function matchAmount(c, band) {
  const a = Number(c.amount) || 0;
  if (band === '0-50') return a < 500000;
  if (band === '50-200') return a >= 500000 && a < 2000000;
  if (band === '200-500') return a >= 2000000 && a < 5000000;
  if (band === '500+') return a >= 5000000;
  return true;
}

function queryContracts() {
  const kw = S.q.trim().toLowerCase();
  let rows = Biz.all('contracts').filter(c => {
    if (S.type && c.type !== S.type) return false;
    if (S.status && c.status !== S.status) return false;
    if (S.customerId && c.customerId !== S.customerId) return false;
    if (!matchAmount(c, S.amount)) return false;
    if (kw && ![c.name, c.code, c.customerName, c.owner, c.type].some(v => String(v || '').toLowerCase().includes(kw))) return false;
    return true;
  });
  rows.sort((a, b) => String(b.updatedAt || b.signDate).localeCompare(String(a.updatedAt || a.signDate)));
  const total = rows.length;
  const maxPage = Math.max(1, Math.ceil(total / S.pageSize));
  if (S.page > maxPage) S.page = maxPage;
  const start = (S.page - 1) * S.pageSize;
  return { rows: rows.slice(start, start + S.pageSize), total };
}

function listStats() {
  const rows = Biz.all('contracts');
  const amount = rows.reduce((s, c) => s + (Number(c.amount) || 0), 0);
  const received = rows.reduce((s, c) => s + (Number(c.received) || 0), 0);
  const invoiced = rows.reduce((s, c) => s + (Number(c.invoiced) || 0), 0);
  const executing = rows.filter(c => ['执行中', '已生效'].includes(c.status)).length;
  const risk = rows.filter(c => contractRiskRows(c).some(r => r.status !== '已处置' && r.status !== '已忽略')).length;
  const overdue = rows.reduce((s, c) => s + contractRiskRows(c).filter(r => r.source === 'auto' && r.type === '收款逾期').length, 0);
  return { total: rows.length, amount, received, invoiced, executing, risk, overdue, rate: amount ? (received / amount * 100).toFixed(1) : '0.0' };
}

/* ---------------- 列表 ---------------- */
function tableRegionHTML() {
  const { rows, total } = queryContracts();
  const body = rows.length ? rows.map(c => {
    const rate = c.amount ? Math.round((Number(c.received) || 0) / c.amount * 100) : 0;
    const risks = contractRiskRows(c).filter(r => r.status !== '已处置' && r.status !== '已忽略').length;
    return `<tr data-bc-row="${c.id}" style="cursor:pointer">
      <td class="mono text-2">${c.code}</td>
      <td><span class="bc-name ellipsis" title="${UI.esc(c.name)}">${UI.esc(c.name)}${risks ? `<span class="tag tag-red" style="margin-left:6px">风险 ${risks}</span>` : ''}</span></td>
      <td><span class="ellipsis" style="display:block;max-width:180px">${UI.esc(c.customerName || c.customer)}</span></td>
      <td>${UI.tag(c.type || '销售合同', c.type === '采购合同' ? 'orange' : 'blue')}</td>
      <td class="cell-money">${fmt(c.amount)}</td>
      <td><div class="bc-progress">${UI.progress(rate, rate >= 80 ? 'green' : rate > 0 ? '' : 'orange')}<span>${rate}%</span></div></td>
      <td>${UI.tag(c.status, contractStatusType(c.status))}</td>
      <td class="mono text-2">${c.signDate || '--'}</td>
      <td class="bc-row-actions">
        <button class="btn btn-xs" data-bc-act="view" data-id="${c.id}">详情</button>
        ${['草稿', '已驳回'].includes(c.status) ? `<button class="btn btn-xs btn-primary" data-bc-act="submit" data-id="${c.id}">提交审批</button>` : ''}
        ${['执行中', '已生效'].includes(c.status) ? `<button class="btn btn-xs" data-bc-act="pay" data-id="${c.id}">登记收款</button>` : ''}
      </td>
    </tr>`;
  }).join('') : `<tr><td colspan="9"><div class="table-empty">${icon('inbox', 32)}<div>没有符合条件的合同</div></div></td></tr>`;
  return `<div class="table-wrap"><table class="data-table bc-table">
    <colgroup><col style="width:172px"><col><col style="width:190px"><col style="width:92px"><col style="width:120px"><col style="width:140px"><col style="width:88px"><col style="width:100px"><col style="width:196px"></colgroup>
    <thead><tr><th>合同编号</th><th>合同名称</th><th>客户名称</th><th>合同类型</th><th>合同金额（元）</th><th>回款进度</th><th>状态</th><th>签订日期</th><th>操作</th></tr></thead>
    <tbody>${body}</tbody></table></div>
    <div class="table-footer"><span class="table-tip">共 ${total} 份合同 · 本页 ${rows.length} 份</span><div class="spacer"></div>${UI.pager(total, S.page, S.pageSize)}</div>`;
}

function renderList(ctx) {
  registerContractDomain(Biz);
  const s = listStats();
  const customers = Biz.all('customers');
  return `<div class="page bc-page">
    <div class="page-head">
      <div>
        <div class="page-title">合同中心</div>
        <div class="page-desc">合同起草 · 审批用印 · 履约收付款 · 变更风险 · 归档，全生命周期在线管控</div>
      </div>
      <div class="spacer"></div>
      <button class="btn" data-bc-act="export">${icon('download', 14)} 导出</button>
      <button class="btn" data-bc-act="goto-portal">${icon('file-pen-line', 14)} 合同门户</button>
      <button class="btn btn-primary" data-bc-act="create">${icon('plus', 14)} 新建合同</button>
    </div>

    <div class="cf-stats bc-stats">
      ${[
        { label: '合同总数', value: s.total, unit: '份', icon: 'file-stack', sub: `执行中 ${s.executing} 份` },
        { label: '合同总金额', value: fmt(s.amount / 10000), unit: '万元', icon: 'wallet', sub: '含销售与采购合同' },
        { label: '已收款', value: fmt(s.received / 10000), unit: '万元', icon: 'coins', sub: `回款率 ${s.rate}%` },
        { label: '待收款', value: fmt((s.amount - s.received) / 10000), unit: '万元', icon: 'banknote', sub: `逾期应收 ${s.overdue} 笔` },
        { label: '已开票', value: fmt(s.invoiced / 10000), unit: '万元', icon: 'receipt', sub: '发票台账实时汇总' },
        { label: '风险合同', value: s.risk, unit: '份', icon: 'triangle-alert', sub: '含逾期应收与手工风险项' }
      ].map(it => `<div class="cf-stat ${it.label === '风险合同' ? 'danger' : ''}">
        <div class="cf-stat-label">${icon(it.icon, 14)} ${it.label}</div>
        <div class="cf-stat-value">${it.value}<span>${it.unit}</span></div>
        <div class="cf-stat-sub">${it.sub}</div>
      </div>`).join('')}
    </div>

    <div class="card cf-filter-card"><div class="filter-bar">
      <div class="search-box">${icon('search', 14)}<input data-bc-q placeholder="搜索合同名称 / 编号 / 客户 / 负责人" value="${UI.esc(S.q)}"></div>
      <select class="select" data-bc-filter="type" style="width:132px"><option value="">全部类型</option>${CONTRACT_TYPES.map(t => `<option value="${t}" ${S.type === t ? 'selected' : ''}>${t}</option>`).join('')}</select>
      <select class="select" data-bc-filter="status" style="width:132px"><option value="">全部状态</option>${CONTRACT_STATUSES.map(t => `<option value="${t}" ${S.status === t ? 'selected' : ''}>${t}</option>`).join('')}</select>
      <select class="select" data-bc-filter="customerId" style="width:200px"><option value="">全部客户</option>${customers.map(c => `<option value="${c.id}" ${S.customerId === c.id ? 'selected' : ''}>${UI.esc(c.short || c.name)}</option>`).join('')}</select>
      <select class="select" data-bc-filter="amount" style="width:150px"><option value="">全部金额区间</option>
        <option value="0-50" ${S.amount === '0-50' ? 'selected' : ''}>50 万以下</option>
        <option value="50-200" ${S.amount === '50-200' ? 'selected' : ''}>50-200 万</option>
        <option value="200-500" ${S.amount === '200-500' ? 'selected' : ''}>200-500 万</option>
        <option value="500+" ${S.amount === '500+' ? 'selected' : ''}>500 万以上</option>
      </select>
      <button class="btn btn-sm" data-bc-act="reset">${icon('refresh-cw', 13)} 重置</button>
    </div></div>

    <div class="card"><div id="bcTableRegion">${tableRegionHTML()}</div></div>
  </div>`;
}

/* ---------------- 详情片段 ---------------- */
function kpi(label, value, unit, iconName, extra = '') {
  return `<div class="cf-stat"><div class="cf-stat-label">${icon(iconName, 14)} ${label}</div><div class="cf-stat-value">${value}<span>${unit}</span></div>${extra ? `<div class="cf-stat-sub">${extra}</div>` : ''}</div>`;
}

function baseTab(c) {
  const rate = c.amount ? Math.round((c.received || 0) / c.amount * 100) : 0;
  const invRate = c.amount ? Math.round((c.invoiced || 0) / c.amount * 100) : 0;
  return `<div class="bc-grid2">
    <div class="cf-card">
      <h4 class="cf-section-title">${icon('file-text', 14)} 基础信息</h4>
      <div class="detail-list">
        ${[
          ['合同编号', `<span class="mono">${c.code}</span>`],
          ['合同名称', UI.esc(c.name)],
          ['合同类型', UI.tag(c.type || '销售合同', 'blue')],
          ['客户名称', `<span class="link-btn" data-bc-act="goto-customer" data-id="${c.customerId}">${UI.esc(c.customerName || c.customer)}</span>`],
          ['合同金额', `<b class="mono">${fmt(c.amount)} 元</b>`],
          ['负责人', `${UI.avatar(c.owner, 'sm', 'mr6')}${UI.esc(c.owner)}`],
          ['签订日期', `<span class="mono">${c.signDate || '--'}</span>`],
          ['生效日期', `<span class="mono">${c.effectiveDate || '--'}</span>`],
          ['付款方式', UI.esc(c.paymentTerms || '--')],
          ['税率', UI.esc(c.taxRate || '--')],
          ['用印状态', UI.tag(c.sealStatus || '未用印', c.sealStatus === '已用印' ? 'green' : c.sealStatus === '用印驳回' ? 'red' : 'gray')],
          ['关联项目', c.projectId ? `<span class="link-btn" data-bc-act="goto-project" data-id="${c.projectId}">${UI.esc(c.projectName || '查看项目')}</span>` : '<span class="text-3">未关联项目</span>'],
          ['备注/条款', UI.esc(c.remark || '--')]
        ].map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${v}</b></div>`).join('')}
      </div>
    </div>
    <div class="cf-card">
      <h4 class="cf-section-title">${icon('gauge', 14)} 履约与资金</h4>
      <div class="bc-metric"><span>回款进度</span>${UI.progressRow(rate, rate >= 80 ? 'green' : rate > 0 ? '' : 'orange')}</div>
      <div class="bc-metric"><span>开票进度</span>${UI.progressRow(invRate, invRate >= 80 ? 'green' : invRate > 0 ? '' : 'orange')}</div>
      <div class="bc-mini-grid">
        <div><label>合同金额</label><b class="mono">${fmt(c.amount)}</b></div>
        <div><label>已收款</label><b class="mono text-green">${fmt(c.received)}</b></div>
        <div><label>待收款</label><b class="mono text-gold">${fmt(contractOutstanding(c))}</b></div>
        <div><label>已开票</label><b class="mono">${fmt(c.invoiced)}</b></div>
      </div>
      <h4 class="cf-section-title" style="margin-top:16px">${icon('git-branch', 14)} 流程状态</h4>
      ${contractInstances(c).length ? contractInstances(c).map(i => `<div class="bc-flow-line"><span>${UI.esc(i.title || i.flowName)}</span>${UI.tag(i.status === 'approved' ? '已办结' : i.status === 'rejected' ? '已驳回' : i.status === 'withdrawn' ? '已撤回' : '审批中', i.status === 'approved' ? 'green' : i.status === 'rejected' ? 'red' : 'blue')}<span class="text-3 f12">${fmtDT(i.startedAt)}</span></div>`).join('') : `<div class="text-3 f12">暂无关联流程，提交审批后可查看轨迹</div>`}
      <h4 class="cf-section-title" style="margin-top:16px">${icon('file-check', 14)} 合同条款</h4>
      <div class="bc-clauses">
        <div><b>标的与范围</b><p>按合同约定交付中建数智平台软件许可、实施服务与一年期运维服务，范围以双方确认的需求说明书为准。</p></div>
        <div><b>付款与结算</b><p>${UI.esc(c.paymentTerms || '按里程碑付款')}，需方在收到合规发票后 30 日内付款，逾期按日万分之五计息。</p></div>
        <div><b>违约责任</b><p>任一方违约应赔偿守约方直接损失；因不可抗力导致无法履行的，双方协商变更或终止。</p></div>
      </div>
    </div>
  </div>`;
}

function planTab(c) {
  const total = (c.paymentPlan || []).reduce((s, p) => s + (Number(p.amount) || 0), 0);
  const payments = Biz.all('payments').filter(p => p.contractId === c.id);
  return `<div class="bc-plan-summary">
      <div class="bc-mini-grid">
        <div><label>计划收款合计</label><b class="mono">${fmt(total)}</b></div>
        <div><label>已收款</label><b class="mono text-green">${fmt(c.received)}</b></div>
        <div><label>未收款</label><b class="mono text-gold">${fmt(contractOutstanding(c))}</b></div>
        <div><label>收款计划笔数</label><b class="mono">${(c.paymentPlan || []).length}</b></div>
      </div>
      <div class="row-gap" style="margin:12px 0"><button class="btn btn-sm btn-primary" data-bc-act="pay" data-id="${c.id}">${icon('plus', 13)} 登记收款</button>
        <button class="btn btn-sm" data-bc-act="invoice" data-id="${c.id}">${icon('receipt', 13)} 登记开票</button>
        <span class="text-3 f12">登记收款将自动更新收款计划、回款率并写入通知与审计</span></div>
    </div>
    <div class="table-wrap"><table class="data-table bc-table">
      <colgroup><col style="width:120px"><col style="width:80px"><col style="width:130px"><col style="width:130px"><col style="width:130px"><col style="width:110px"><col></colgroup>
      <thead><tr><th>期次</th><th>比例</th><th>计划金额（元）</th><th>已收金额（元）</th><th>应收日期</th><th>状态</th><th>操作</th></tr></thead>
      <tbody>${(c.paymentPlan || []).map((p, i) => {
        const late = p.status !== '已收款' && p.dueDate && p.dueDate < today();
        return `<tr><td>${p.name || '第' + (i + 1) + '期款'}</td><td class="mono">${Math.round((p.ratio || 0) * 100)}%</td>
          <td class="cell-money">${fmt(p.amount)}</td><td class="cell-money">${fmt(p.received)}</td>
          <td class="mono ${late ? 'text-red' : 'text-2'}">${p.dueDate || '--'}${late ? ' · 逾期' : ''}</td>
          <td>${UI.tag(p.status, p.status === '已收款' ? 'green' : p.status === '逾期' ? 'red' : p.status === '部分收款' ? 'orange' : 'gray')}</td>
          <td>${p.status !== '已收款' ? `<button class="btn btn-xs" data-bc-act="pay" data-id="${c.id}">收款</button>` : '<span class="text-3 f12">已结清</span>'}</td></tr>`;
      }).join('')}</tbody></table></div>
    <h4 class="cf-section-title" style="margin-top:18px">${icon('coins', 14)} 收款记录</h4>
    ${payments.length ? `<div class="table-wrap"><table class="data-table bc-table lite-table">
      <thead><tr><th>收款单号</th><th>收款金额（元）</th><th>收款日期</th><th>收款方式</th><th>状态</th></tr></thead>
      <tbody>${payments.map(p => `<tr><td class="mono text-2">${p.code || p.id}</td><td class="cell-money">${fmt(p.amount)}</td><td class="mono text-2">${p.date || '--'}</td><td>${UI.esc(p.method || '银行转账')}</td><td>${UI.tag(p.status || '已到账', 'green')}</td></tr>`).join('')}</tbody></table></div>`
    : `<div class="empty-state"><div class="empty-title">暂无收款记录</div><div class="empty-desc">登记收款后自动生成收款记录</div></div>`}`;
}

function invoiceTab(c) {
  const invoices = Biz.all('invoices').filter(i => i.contractId === c.id);
  return `<div class="bc-plan-summary">
    <div class="bc-mini-grid">
      <div><label>已开票金额</label><b class="mono">${fmt(c.invoiced)}</b></div>
      <div><label>开票比例</label><b class="mono">${c.amount ? Math.round((c.invoiced || 0) / c.amount * 100) : 0}%</b></div>
      <div><label>发票数量</label><b class="mono">${invoices.length}</b></div>
      <div><label>可开票余额</label><b class="mono text-gold">${fmt(Math.max(0, (c.amount || 0) - (c.invoiced || 0)))}</b></div>
    </div>
    <div class="row-gap" style="margin:12px 0"><button class="btn btn-sm btn-primary" data-bc-act="invoice" data-id="${c.id}">${icon('plus', 13)} 登记开票</button>
      <span class="text-3 f12">登记开票自动更新已开票金额并生成发票记录</span></div>
  </div>
  ${invoices.length ? `<div class="table-wrap"><table class="data-table bc-table">
    <thead><tr><th>发票号码</th><th>发票类型</th><th>开票金额（元）</th><th>税率</th><th>开票日期</th><th>状态</th></tr></thead>
    <tbody>${invoices.map(i => `<tr><td class="mono text-2">${i.code || i.id}</td><td>${UI.esc(i.type || '增值税专用发票')}</td><td class="cell-money">${fmt(i.amount)}</td><td>${i.taxRate || 6}%</td><td class="mono text-2">${i.issueDate || '--'}</td><td>${UI.tag(i.status || '已开票', 'green')}</td></tr>`).join('')}</tbody></table></div>`
    : `<div class="empty-state"><div class="empty-title">暂无发票记录</div><div class="empty-desc">登记开票后自动生成发票记录</div></div>`}`;
}

function changeTab(c) {
  const rows = c.changes || [];
  return `<div class="row-gap" style="margin-bottom:12px">
      <button class="btn btn-sm btn-primary" data-bc-act="change" data-id="${c.id}">${icon('git-branch', 13)} 发起合同变更（f006）</button>
      <span class="text-3 f12">变更审批通过后自动生效并调整合同金额与收款计划</span>
    </div>
    ${rows.length ? `<div class="table-wrap"><table class="data-table bc-table">
      <thead><tr><th>变更主题</th><th>变更类型</th><th>变更金额（元）</th><th>变更原因</th><th>发起日期</th><th>状态</th><th>生效日期</th></tr></thead>
      <tbody>${rows.map(ch => `<tr>
        <td>${UI.esc(ch.title || '合同变更')}</td><td>${UI.esc(ch.type || '金额变更')}</td>
        <td class="cell-money ${Number(ch.amount) < 0 ? 'text-red' : ''}">${fmt(ch.amount || 0)}</td>
        <td><span class="ellipsis" style="display:block;max-width:240px" title="${UI.esc(ch.reason || '')}">${UI.esc(ch.reason || '--')}</span></td>
        <td class="mono text-2">${ch.date || '--'}</td>
        <td>${UI.tag(ch.status || '审批中', ch.status === '已生效' ? 'green' : ch.status === '已驳回' ? 'red' : 'blue')}</td>
        <td class="mono text-2">${ch.appliedAt || '--'}</td>
      </tr>`).join('')}</tbody></table></div>`
    : `<div class="empty-state"><div class="empty-title">暂无变更记录</div><div class="empty-desc">合同变更将保留完整的审批与生效记录</div></div>`}`;
}

function riskTab(c) {
  const rows = contractRiskRows(c);
  return `<div class="row-gap" style="margin-bottom:12px">
      <button class="btn btn-sm btn-primary" data-bc-act="risk-add" data-id="${c.id}">${icon('plus', 13)} 新增风险项</button>
      <span class="text-3 f12">逾期应收由系统按应收日期实时计算，手工风险项支持处置与删除</span>
    </div>
    ${rows.length ? `<div class="table-wrap"><table class="data-table bc-table">
      <thead><tr><th style="width:130px">风险类型</th><th>风险描述</th><th style="width:90px">等级</th><th style="width:90px">来源</th><th style="width:100px">处置状态</th><th style="width:170px">操作</th></tr></thead>
      <tbody>${rows.map(r => `<tr>
        <td>${UI.esc(r.type)}</td>
        <td><span class="ellipsis" style="display:block;max-width:420px" title="${UI.esc(r.text)}">${UI.esc(r.text)}</span></td>
        <td>${UI.tag(r.level, riskLevelType(r.level))}</td>
        <td>${r.source === 'auto' ? '<span class="tag tag-blue">系统计算</span>' : '<span class="tag tag-gray">手工登记</span>'}</td>
        <td>${UI.tag(r.status, r.status === '已处置' ? 'green' : r.status === '已忽略' ? 'gray' : 'orange')}</td>
        <td>${r.source === 'manual'
          ? `${r.status !== '已处置' ? `<button class="btn btn-xs" data-bc-act="risk-handle" data-id="${c.id}" data-idx="${r.index}">处置</button>` : ''}<button class="btn btn-xs" data-bc-act="risk-del" data-id="${c.id}" data-idx="${r.index}">删除</button>`
          : `<button class="btn btn-xs" data-bc-act="pay" data-id="${c.id}">登记收款</button>`}</td>
      </tr>`).join('')}</tbody></table></div>`
    : `<div class="empty-state"><div class="empty-title">当前没有风险项</div><div class="empty-desc">系统未检测到逾期应收，且暂无手工登记风险</div></div>`}`;
}

function fileTab(c) {
  const files = c.files || [];
  return `<div class="row-gap" style="margin-bottom:12px">
      <button class="btn btn-sm btn-primary" data-bc-act="file-add" data-id="${c.id}">${icon('upload', 13)} 上传附件</button>
      <span class="text-3 f12">合同正文、审批单、签署文件统一归档</span></div>
    ${files.length ? `<div class="table-wrap"><table class="data-table bc-table">
      <thead><tr><th>文件名称</th><th style="width:120px">大小</th><th style="width:130px">上传时间</th><th style="width:160px">操作</th></tr></thead>
      <tbody>${files.map((f, i) => `<tr><td><span class="bc-file"><i>${icon('file-text', 15)}</i>${UI.esc(f.name)}</span></td><td class="text-2">${f.size || '--'}</td><td class="mono text-2">${f.uploadAt || '--'}</td>
        <td><button class="btn btn-xs" data-bc-act="file-download" data-id="${c.id}" data-idx="${i}">下载</button><button class="btn btn-xs" data-bc-act="file-del" data-id="${c.id}" data-idx="${i}">删除</button></td></tr>`).join('')}</tbody></table></div>`
    : `<div class="empty-state"><div class="empty-title">暂无附件</div><div class="empty-desc">上传合同正文或签署文件后在此查看</div></div>`}`;
}

function flowTab(c) {
  const instances = contractInstances(c);
  const pending = contractPendingTasks(c);
  const pendingHTML = pending.length ? `<div class="cf-card bc-pending">
      <h4 class="cf-section-title">${icon('timer', 14)} 待办审批（${pending.length}）</h4>
      ${pending.map(t => `<div class="bc-pending-row">
        <div class="bc-pending-main"><b>${UI.esc(t.nodeName)}</b><span class="text-3 f12">审批人：${UI.esc(t.assignee)} · 流程：${UI.esc(t.title)}</span></div>
        <div class="row-gap"><input class="input input-sm" style="width:150px" data-opinion="${t.id}" placeholder="审批意见（选填）">
        <button class="btn btn-xs btn-primary" data-bc-act="task-approve" data-task="${t.id}">同意</button>
        <button class="btn btn-xs btn-danger" data-bc-act="task-reject" data-task="${t.id}">驳回</button></div>
      </div>`).join('')}
      <div class="text-3 f12" style="margin-top:8px">当前账号具备流程管理权限，可处理全部节点；审批完成后业务状态自动回写。</div>
    </div>` : '';
  const instHTML = instances.length ? instances.map(inst => `
    <div class="cf-card">
      <div class="bc-flow-head"><b>${UI.esc(inst.title || inst.flowName)}</b>
        ${UI.tag(inst.status === 'approved' ? '已办结' : inst.status === 'rejected' ? '已驳回' : inst.status === 'withdrawn' ? '已撤回' : '审批中', inst.status === 'approved' ? 'green' : inst.status === 'rejected' ? 'red' : 'blue')}
        <span class="text-3 f12">发起人 ${UI.esc(inst.initiator)} · ${fmtDT(inst.startedAt)}</span>
        <span class="mono text-3 f12">${inst.flowName} · ${inst.code}</span></div>
      <div class="timeline mt12">${(inst.history || []).map((h, i) => `<div class="timeline-item ${i === (inst.history || []).length - 1 ? (inst.status === 'running' ? 'active' : 'done') : 'done'}"><span class="timeline-dot"></span>
        <div class="timeline-title">${UI.esc(h.node)} · ${UI.esc(h.user)} <span class="text-3 f12">${UI.esc(h.action)}</span></div>
        <div class="timeline-meta">${h.time}</div>${h.opinion ? `<div class="timeline-content">${UI.esc(h.opinion)}</div>` : ''}</div>`).join('')}</div>
      <div class="mt8"><button class="btn btn-sm" data-bc-act="goto-workflow" data-id="${inst.id}">查看流程详情</button></div>
    </div>`).join('') : `<div class="empty-state"><div class="empty-title">暂无审批流程</div><div class="empty-desc">合同提交审批后在此查看完整轨迹</div></div>`;
  return pendingHTML + instHTML;
}

function logTab(c) {
  const logs = Biz.all('audit').filter(a => [c.code, c.name].some(k => k && (a.detail || '').includes(k))).slice(0, 30);
  return logs.length ? `<div class="table-wrap"><table class="data-table bc-table">
    <thead><tr><th style="width:150px">时间</th><th style="width:110px">操作人</th><th style="width:100px">动作</th><th>操作详情</th></tr></thead>
    <tbody>${logs.map(a => `<tr><td class="mono text-2">${a.time}</td><td>${UI.avatar(a.user, 'sm', 'mr6')}${UI.esc(a.user)}</td><td>${UI.tag(a.action, 'blue')}</td><td>${UI.esc(a.detail || '')}</td></tr>`).join('')}</tbody></table></div>`
    : `<div class="empty-state"><div class="empty-title">暂无操作日志</div><div class="empty-desc">合同创建与审批操作将自动写入审计日志</div></div>`;
}

function detailTabBody(c, tab) {
  if (tab === 'plan') return planTab(c);
  if (tab === 'invoice') return invoiceTab(c);
  if (tab === 'change') return changeTab(c);
  if (tab === 'risk') return riskTab(c);
  if (tab === 'file') return fileTab(c);
  if (tab === 'flow') return flowTab(c);
  if (tab === 'log') return logTab(c);
  return baseTab(c);
}

/* ---------------- 详情页 ---------------- */
function renderDetail(ctx) {
  registerContractDomain(Biz);
  const c = Biz.get('contracts', ctx.query.id);
  if (!c) return `<div class="page bc-page"><div class="empty-state"><div class="empty-title">合同不存在</div><div class="empty-desc">该合同可能已被删除</div><div class="mt16"><button class="btn btn-primary" data-bc-act="back">返回合同列表</button></div></div></div>`;
  if (S.detailId !== c.id) { S.detailId = c.id; S.tab = 'base'; }
  if (ctx.query && ctx.query.tab && TABS.some(t => t.key === ctx.query.tab)) S.tab = ctx.query.tab;
  const rate = c.amount ? Math.round((c.received || 0) / c.amount * 100) : 0;
  const invRate = c.amount ? Math.round((c.invoiced || 0) / c.amount * 100) : 0;
  const pending = contractPendingTasks(c);
  const actions = [];
  if (['草稿', '已驳回'].includes(c.status)) {
    actions.push(`<button class="btn btn-primary" data-bc-act="submit" data-id="${c.id}">${icon('send', 14)} 提交审批</button>`);
    actions.push(`<button class="btn" data-bc-act="edit" data-id="${c.id}">${icon('edit-3', 14)} 编辑草稿</button>`);
  }
  if (['执行中', '已生效'].includes(c.status)) {
    actions.push(`<button class="btn btn-primary" data-bc-act="pay" data-id="${c.id}">${icon('coins', 14)} 登记收款</button>`);
    actions.push(`<button class="btn" data-bc-act="invoice" data-id="${c.id}">${icon('receipt', 14)} 登记开票</button>`);
    if (!c.projectId) actions.push(`<button class="btn" data-bc-act="project" data-id="${c.id}">${icon('folder-kanban', 14)} 生成项目</button>`);
  }
  if (c.sealStatus !== '已用印' && ['已生效', '执行中', '已完成'].includes(c.status)) actions.push(`<button class="btn" data-bc-act="seal" data-id="${c.id}">${icon('stamp', 14)} 合同用印</button>`);
  if (['执行中', '已生效', '已完成'].includes(c.status)) actions.push(`<button class="btn" data-bc-act="change" data-id="${c.id}">${icon('git-branch', 14)} 合同变更</button>`);
  if (['执行中', '已生效'].includes(c.status) && (c.received || 0) >= (c.amount || 0) * 0.999) actions.push(`<button class="btn" data-bc-act="complete" data-id="${c.id}">${icon('check-circle', 14)} 完成履约</button>`);
  if (pending.length) actions.push(`<button class="btn btn-primary" data-bc-act="open-flow" data-id="${c.id}">${icon('timer', 14)} 处理审批（${pending.length}）</button>`);
  if (['已完成', '已终止'].includes(c.status)) actions.push(`<button class="btn" data-bc-act="archive" data-id="${c.id}">${icon('archive', 14)} 归档</button>`);
  if (!['已归档', '已终止', '已完成'].includes(c.status)) actions.push(`<button class="btn btn-danger" data-bc-act="terminate" data-id="${c.id}">${icon('x', 14)} 终止合同</button>`);
  return `<div class="page bc-page">
    <div class="page-head">
      <button class="icon-btn" data-bc-act="back" title="返回列表">${icon('chevron-left', 18)}</button>
      <div style="min-width:0">
        <div class="page-title ellipsis" style="max-width:640px">${UI.esc(c.name)}</div>
        <div class="page-desc"><span class="mono">${c.code}</span> · ${UI.esc(c.customerName || c.customer)} · 签订 ${c.signDate || '--'} · 负责人 ${UI.esc(c.owner)}</div>
      </div>
      <div class="spacer"></div>
      <div class="row-gap" style="flex-wrap:wrap;justify-content:flex-end">
        ${UI.tag(c.status, contractStatusType(c.status))}
        ${UI.tag(c.sealStatus || '未用印', c.sealStatus === '已用印' ? 'green' : 'gray')}
        ${pending.length ? `<span class="tag tag-orange">待审批 ${pending.length}</span>` : ''}
      </div>
    </div>
    <div class="cf-stats bc-stats">
      ${kpi('合同金额', fmt(c.amount / 10000), '万元', 'wallet', `签订日期 ${c.signDate || '--'}`)}
      ${kpi('已收款', fmt(c.received / 10000), '万元', 'coins', `回款率 ${rate}%`)}
      ${kpi('待收款', fmt(contractOutstanding(c) / 10000), '万元', 'banknote', rate >= 80 ? '回款进度良好' : '请关注收款节点')}
      ${kpi('已开票', fmt(c.invoiced / 10000), '万元', 'receipt', `开票率 ${invRate}%`)}
      ${kpi('风险项', contractRiskRows(c).filter(r => r.status === '待处置').length, '项', 'triangle-alert', '逾期应收与手工风险')}
      ${kpi('流程待办', pending.length, '条', 'timer', pending.length ? '可在审批轨迹中处理' : '暂无待办')}
    </div>
    <div class="row-gap bc-action-bar" style="flex-wrap:wrap;margin-bottom:14px">${actions.join('')}
      <span class="spacer"></span>
      <button class="btn btn-sm" data-bc-act="goto-customer" data-id="${c.customerId}">${icon('users', 13)} 客户档案</button>
      ${c.projectId ? `<button class="btn btn-sm" data-bc-act="goto-project" data-id="${c.projectId}">${icon('folder-kanban', 13)} 关联项目</button>` : ''}
      <button class="btn btn-sm" data-bc-act="goto-portal">${icon('file-pen-line', 13)} 合同门户</button>
    </div>
    <div class="card bc-detail-card">
      <div class="cf-detail-tabs bc-tabs">${TABS.map(t => `<span class="cf-dtab ${S.tab === t.key ? 'active' : ''}" data-bc-tab="${t.key}">${t.label}${t.key === 'risk' && contractRiskRows(c).filter(r => r.status === '待处置').length ? `<span class="bc-tab-dot"></span>` : ''}</span>`).join('')}</div>
      <div class="bc-detail-body" id="bcDetailBody">${detailTabBody(c, S.tab)}</div>
    </div>
  </div>`;
}

/* ---------------- 弹窗与业务操作 ---------------- */
function contractFields(values = {}) {
  return [
    { key: 'name', label: '合同名称', required: true, span: 2, defaultValue: values.name || '' },
    { key: 'customerId', label: '客户名称', type: 'relation', relation: 'customers', required: true, defaultValue: values.customerId || '' },
    { key: 'type', label: '合同类型', type: 'select', options: CONTRACT_TYPES, defaultValue: values.type || '销售合同' },
    { key: 'amount', label: '合同金额（元）', type: 'money', required: true, defaultValue: values.amount != null ? values.amount : '' },
    { key: 'signDate', label: '签订日期', type: 'date', defaultValue: values.signDate || today() },
    { key: 'paymentTerms', label: '付款方式', type: 'select', options: CONTRACT_TERMS, defaultValue: values.paymentTerms || '3-4-3 分期' },
    { key: 'taxRate', label: '税率', type: 'select', options: ['6%', '9%', '13%'], defaultValue: values.taxRate || '6%' },
    { key: 'projectId', label: '关联项目（选填）', type: 'relation', relation: 'projects', defaultValue: values.projectId || '' },
    { key: 'attach', label: '合同正文附件名称', defaultValue: (values.files && values.files[0] && values.files[0].name) || '' },
    { key: 'remark', label: '合同条款与备注', type: 'textarea', span: 2, defaultValue: values.remark || '按公司合同管理办法执行，交付范围以双方确认的需求说明书为准。' }
  ];
}

function openCreate(ctx) {
  openForm({
    title: '新建合同', fields: contractFields(), ctx, submitText: '保存草稿',
    onSubmit(data) {
      const customer = Biz.get('customers', data.customerId);
      if (!customer) throw new Error('请选择客户');
      const amount = Number(data.amount);
      if (!(amount > 0)) throw new Error('合同金额必须大于 0');
      if (String(data.name).trim().length < 4) throw new Error('合同名称至少 4 个字');
      const dup = Biz.all('contracts').find(c => c.name === String(data.name).trim() && c.customerId === customer.id && !['已终止', '已归档'].includes(c.status));
      if (dup) throw new Error('该客户下已存在同名合同：' + dup.code);
      const project = data.projectId ? Biz.get('projects', data.projectId) : null;
      const row = Biz.create('contracts', {
        code: Biz.nextCode('ZJZH-XS', 'contract'), name: String(data.name).trim(), title: String(data.name).trim(),
        customerId: customer.id, customerName: customer.name, customer: customer.name,
        type: data.type, amount, received: 0, invoiced: 0, signDate: data.signDate || today(),
        status: '草稿', paymentPlan: buildPaymentPlan(amount, { terms: data.paymentTerms }),
        paymentTerms: data.paymentTerms, taxRate: data.taxRate,
        manager: Biz.currentUser().name, owner: Biz.currentUser().name, signer: Biz.currentUser().name,
        projectId: project ? project.id : null, projectName: project ? project.name : '',
        changes: [], files: data.attach ? [{ name: data.attach, size: '1.2 MB', uploadAt: today() }] : [],
        riskItems: [], riskLevel: '低风险', sealStatus: '未用印', remark: data.remark
      });
      Biz.notify({ type: '合同', title: `合同草稿已创建：${row.name}`, detail: `合同编号 ${row.code}，金额 ${fmt(row.amount)} 元`, link: '/contracts?id=' + row.id });
      Biz.audit('合同', `新建合同草稿 ${row.code}，金额 ${fmt(row.amount)} 元`);
      S.lastCreated = row.id; S.detailId = row.id; S.tab = 'base';
      document.querySelectorAll('.modal-mask').forEach(m => m.remove());
      UI.toast('合同草稿已创建，可提交审批');
      navigate('/contracts?id=' + row.id);
    }
  });
}

function openEdit(ctx, c) {
  if (!['草稿', '已驳回'].includes(c.status)) return UI.toast('仅草稿/已驳回状态可编辑', 'warn');
  openForm({
    title: '编辑合同草稿', fields: contractFields(c), values: c, ctx, submitText: '保存修改',
    onSubmit(data) {
      const amount = Number(data.amount);
      if (!(amount > 0)) throw new Error('合同金额必须大于 0');
      const customer = Biz.get('customers', data.customerId);
      if (!customer) throw new Error('请选择客户');
      const plan = (c.paymentPlan || []).length && amount === c.amount ? c.paymentPlan : buildPaymentPlan(amount, { terms: data.paymentTerms });
      const project = data.projectId ? Biz.get('projects', data.projectId) : null;
      Biz.update('contracts', c.id, {
        name: String(data.name).trim(), title: String(data.name).trim(),
        customerId: customer.id, customerName: customer.name, customer: customer.name,
        type: data.type, amount, signDate: data.signDate, paymentTerms: data.paymentTerms, taxRate: data.taxRate,
        projectId: project ? project.id : null, projectName: project ? project.name : '',
        paymentPlan: syncPlan({ ...c, amount, paymentPlan: plan }), remark: data.remark
      });
      Biz.audit('合同', `编辑合同草稿 ${c.code}`);
      document.querySelectorAll('.modal-mask').forEach(m => m.remove());
      UI.toast('合同草稿已保存');
      ctx.refresh();
    }
  });
}

function submitApproval(ctx, c) {
  if (!['草稿', '已驳回'].includes(c.status)) return UI.toast('当前状态不可提交审批', 'warn');
  if (!(Number(c.amount) > 0)) return UI.toast('合同金额无效，请先编辑合同', 'error');
  const inst = Biz.startFlow('f004', {
    title: '合同审批：' + c.name, amount: c.amount,
    related: { entity: 'contracts', id: c.id },
    form: { contractId: c.id, code: c.code, customerName: c.customerName, amount: c.amount, autoProject: true }
  });
  Biz.update('contracts', c.id, { status: '审批中', instanceId: inst.id });
  Biz.notify({ type: '合同', title: `合同已提交审批：${c.name}`, detail: `审批流程：${inst.flowName} · ${inst.code}`, link: '/contracts?id=' + c.id });
  Biz.audit('合同', `提交合同审批 ${c.code}，流程 ${inst.code}`);
  S.tab = 'flow';
  UI.toast('已提交合同审批，可在「审批轨迹」中处理');
  ctx.refresh();
}

function openPayment(ctx, c) {
  const outstanding = contractOutstanding(c);
  if (outstanding <= 0) return UI.toast('该合同已收款完毕', 'warn');
  UI.modal({
    title: '登记收款 · ' + c.code, size: 'sm',
    body: `<div class="bc-modal-summary">
        <div><label>合同金额</label><b class="mono">${fmt(c.amount)}</b></div>
        <div><label>已收款</label><b class="mono text-green">${fmt(c.received)}</b></div>
        <div><label>未收款</label><b class="mono text-gold">${fmt(outstanding)}</b></div>
      </div>
      ${UI.formItem('收款金额（元）', UI.input({ value: String(outstanding), name: 'amount', type: 'number' }), { required: true })}
      ${UI.formItem('收款方式', UI.select({ options: ['银行转账', '电子汇款', '承兑汇票', '现金'], value: '银行转账', name: 'method' }))}
      ${UI.formItem('收款说明', UI.input({ value: '客户按合同节点支付款项', name: 'note' }))}
      ${UI.notice('登记后自动更新收款计划、合同回款率，并生成收款记录与到账通知')}`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-pay-ok>确认收款</button>`,
    onMount(el, close) {
      el.querySelector('[data-pay-ok]').addEventListener('click', () => {
        try {
          const amt = Number(el.querySelector('[name="amount"]').value);
          if (!(amt > 0)) throw new Error('收款金额必须大于 0');
          if (amt > outstanding + 0.001) throw new Error('收款金额不能超过未收金额 ' + fmt(outstanding) + ' 元');
          const method = (el.querySelector('[name="method"]') || el.querySelector('select')).value;
          Biz.receivePayment(c.id, amt, { method });
          Biz.audit('合同', `合同 ${c.code} 登记收款 ${fmt(amt)} 元`);
          close();
          UI.toast('收款登记成功，回款率已更新');
          ctx.refresh();
        } catch (e) { UI.toast(e.message, 'error'); }
      });
    }
  });
}

function openInvoice(ctx, c) {
  const balance = Math.max(0, (Number(c.amount) || 0) - (Number(c.invoiced) || 0));
  if (balance <= 0) return UI.toast('该合同已开票完毕', 'warn');
  UI.modal({
    title: '登记开票 · ' + c.code, size: 'sm',
    body: `<div class="bc-modal-summary">
        <div><label>合同金额</label><b class="mono">${fmt(c.amount)}</b></div>
        <div><label>已开票</label><b class="mono">${fmt(c.invoiced)}</b></div>
        <div><label>可开票余额</label><b class="mono text-gold">${fmt(balance)}</b></div>
      </div>
      ${UI.formItem('开票金额（元）', UI.input({ value: String(balance), name: 'amount', type: 'number' }), { required: true })}
      ${UI.formItem('发票类型', UI.select({ options: ['增值税专用发票', '增值税普通发票', '电子发票'], value: '增值税专用发票', name: 'type' }))}
      ${UI.notice('开票后自动更新合同已开票金额，并生成发票台账记录')}`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-inv-ok>确认开票</button>`,
    onMount(el, close) {
      el.querySelector('[data-inv-ok]').addEventListener('click', () => {
        try {
          const amt = Number(el.querySelector('[name="amount"]').value);
          if (!(amt > 0)) throw new Error('开票金额必须大于 0');
          if (amt > balance + 0.001) throw new Error('开票金额不能超过可开票余额 ' + fmt(balance) + ' 元');
          const type = (el.querySelector('[name="type"]') || el.querySelector('select')).value;
          Biz.invoiceContract(c.id, amt, type);
          close();
          UI.toast('开票登记成功，已开票金额已更新');
          ctx.refresh();
        } catch (e) { UI.toast(e.message, 'error'); }
      });
    }
  });
}

function openSeal(ctx, c) {
  if (c.sealStatus === '已用印') return UI.toast('该合同已完成用印', 'warn');
  UI.modal({
    title: '合同用印申请（f005）', size: 'sm',
    body: `<div class="bc-modal-summary"><div><label>合同名称</label><b>${UI.esc(c.name)}</b></div><div><label>合同状态</label><b>${c.status}</b></div></div>
      ${UI.formItem('用印类型', UI.select({ options: ['合同专用章', '公章', '法人章'], value: '合同专用章' }), { required: true })}
      ${UI.formItem('用印份数', UI.select({ options: ['1', '2', '3', '4', '5'], value: '3' }))}
      ${UI.formItem('用印说明', `<textarea class="textarea" rows="2">合同审批已完成，申请电子签章用印。</textarea>`)}
      ${UI.notice('提交后生成用印审批流程，审批通过自动回写「已用印」并通知负责人')}`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-seal-ok>提交用印审批</button>`,
    onMount(el, close) {
      el.querySelector('[data-seal-ok]').addEventListener('click', () => {
        const selects = el.querySelectorAll('select');
        const sealType = selects[0].value;
        const copies = selects[1].value;
        const inst = Biz.startFlow('f005', {
          title: `合同用印申请：${c.name}`, amount: 0,
          related: { entity: 'contracts', id: c.id },
          form: { contractId: c.id, sealType, copies, kind: 'seal' }
        });
        Biz.update('contracts', c.id, { sealStatus: '用印审批中', sealInstanceId: inst.id });
        Biz.notify({ type: '合同', title: `合同用印审批已发起：${c.name}`, detail: `${sealType} · ${copies} 份`, link: '/contracts?id=' + c.id });
        Biz.audit('合同', `发起合同用印 ${sealType}（${copies} 份）`);
        close(); S.tab = 'flow'; UI.toast('用印审批已发起'); ctx.refresh();
      });
    }
  });
}

function openChange(ctx, c) {
  openForm({
    title: '发起合同变更（f006）', fields: [
      { key: 'title', label: '变更主题', required: true, span: 2, defaultValue: '合同范围补充协议' },
      { key: 'type', label: '变更类型', type: 'select', options: ['金额变更', '范围变更', '工期变更', '付款方式变更'], defaultValue: '金额变更' },
      { key: 'amount', label: '变更金额（元，可为负）', type: 'money', defaultValue: 0, tip: '正数为增补，负数为核减' },
      { key: 'reason', label: '变更原因', type: 'textarea', required: true, span: 2, defaultValue: '' }
    ],
    ctx, submitText: '提交变更审批',
    onSubmit(data) {
      if (String(data.reason).trim().length < 5) throw new Error('请填写至少 5 个字的变更原因');
      const change = {
        id: 'ch_' + Date.now().toString(36),
        title: data.title || '合同变更', type: data.type, amount: Number(data.amount) || 0,
        reason: data.reason, date: today(), status: '审批中'
      };
      const inst = Biz.startFlow('f006', {
        title: `合同变更：${c.name}（${change.title}）`, amount: Math.abs(change.amount || c.amount),
        related: { entity: 'contracts', id: c.id },
        form: { contractId: c.id, changeId: change.id, amountDiff: change.amount, reason: change.reason }
      });
      change.flowInstanceId = inst.id;
      const changes = [change, ...(c.changes || [])];
      Biz.update('contracts', c.id, { changes });
      Biz.notify({ type: '合同', title: `合同变更已提交：${c.name}`, detail: `${change.title} · ${change.type}`, link: '/contracts?id=' + c.id });
      Biz.audit('合同', `发起合同变更 ${c.code}：${change.title}`);
      document.querySelectorAll('.modal-mask').forEach(m => m.remove());
      S.tab = 'flow'; UI.toast('合同变更已提交审批'); ctx.refresh();
    }
  });
}

function addRisk(ctx, c) {
  openForm({
    title: '新增合同风险项', fields: [
      { key: 'title', label: '风险名称', required: true, span: 2, defaultValue: '' },
      { key: 'level', label: '风险等级', type: 'select', options: ['高风险', '中风险', '低风险'], defaultValue: '中风险' },
      { key: 'note', label: '风险说明', type: 'textarea', span: 2, defaultValue: '' }
    ],
    ctx, submitText: '保存风险项',
    onSubmit(data) {
      if (String(data.title).trim().length < 2) throw new Error('请填写风险名称');
      const riskItems = [...(c.riskItems || []), { title: data.title, level: data.level, note: data.note || data.title, status: '待处置', createdAt: today() }];
      Biz.update('contracts', c.id, { riskItems, riskLevel: data.level });
      Biz.audit('合同', `合同 ${c.code} 新增风险项：${data.title}`);
      document.querySelectorAll('.modal-mask').forEach(m => m.remove());
      S.tab = 'risk'; UI.toast('风险项已登记'); ctx.refresh();
    }
  });
}

function handleTask(ctx, c, taskId, approve) {
  const task = (Biz.db.workflow.tasks || []).find(t => t.id === taskId);
  if (!task) return UI.toast('任务不存在', 'error');
  const opinionEl = document.querySelector(`[data-opinion="${taskId}"]`);
  const opinion = opinionEl ? opinionEl.value : '';
  try {
    if (approve) Biz.approveTask(taskId, opinion || '同意');
    else Biz.rejectTask(taskId, opinion || '驳回，请补充材料后重新提交');
    Biz.audit('合同', `合同 ${c.code} 审批${approve ? '同意' : '驳回'}：${task.nodeName}`);
    UI.toast(approve ? '审批已通过' : '已驳回该审批节点');
    ctx.refresh();
  } catch (e) { UI.toast(e.message, 'error'); }
}

function exportCSV(ctx) {
  const rows = queryContracts().rows;
  const csv = Biz.toCSV('contracts', rows);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = '合同台账_' + today() + '.csv';
  a.click();
  Biz.audit('导出', `导出合同台账 ${rows.length} 条`);
  UI.toast(`已导出 ${rows.length} 条合同数据`);
}

/* ---------------- 事件 ---------------- */
function bindList(ctx) {
  const root = document.querySelector('.bc-page');
  const rerenderRegion = () => {
    const region = document.querySelector('#bcTableRegion');
    if (region) region.innerHTML = tableRegionHTML();
  };
  const q = root.querySelector('[data-bc-q]');
  if (q) q.addEventListener('input', () => { S.q = q.value; S.page = 1; rerenderRegion(); });
  root.querySelectorAll('[data-bc-filter]').forEach(sel => sel.addEventListener('change', () => {
    S[sel.dataset.bcFilter] = sel.value; S.page = 1; rerenderRegion();
  }));
  UI.delegate(root, 'click', '[data-bc-act="reset"]', () => {
    S.q = ''; S.type = ''; S.status = ''; S.customerId = ''; S.amount = ''; S.page = 1;
    ctx.refresh();
  });
  UI.delegate(root, 'click', '.pager .pg', (e, el) => {
    if (el.classList.contains('disabled') || el.classList.contains('active')) return;
    const p = Number(el.dataset.page);
    if (p > 0) { S.page = p; rerenderRegion(); }
  });
  UI.delegate(root, 'click', '[data-bc-row]', (e, tr) => {
    if (e.target.closest('button')) return;
    navigate('/contracts?id=' + tr.dataset.bcRow);
  });
  UI.delegate(root, 'click', '[data-bc-act="create"]', () => openCreate(ctx));
  UI.delegate(root, 'click', '[data-bc-act="export"]', () => exportCSV(ctx));
  UI.delegate(root, 'click', '[data-bc-act="goto-portal"]', () => navigate('/portal/contract'));
  UI.delegate(root, 'click', '[data-bc-act="view"]', (e, el) => navigate('/contracts?id=' + el.dataset.id));
  UI.delegate(root, 'click', '[data-bc-act="submit"]', (e, el) => {
    const c = Biz.get('contracts', el.dataset.id);
    if (c) submitApproval(ctx, c);
  });
  UI.delegate(root, 'click', '[data-bc-act="pay"]', (e, el) => {
    const c = Biz.get('contracts', el.dataset.id);
    if (c) openPayment(ctx, c);
  });
}

function bindDetail(ctx, c) {
  const root = document.querySelector('.bc-page');
  UI.delegate(root, 'click', '[data-bc-tab]', (e, tab) => {
    S.tab = tab.dataset.bcTab;
    root.querySelectorAll('[data-bc-tab]').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    const body = document.querySelector('#bcDetailBody');
    if (body) body.innerHTML = detailTabBody(Biz.get('contracts', c.id), S.tab);
  });
  const getC = () => Biz.get('contracts', c.id) || c;
  UI.delegate(root, 'click', '[data-bc-act="back"]', () => navigate('/contracts'));
  UI.delegate(root, 'click', '[data-bc-act="submit"]', (e, el) => { const row = Biz.get('contracts', el.dataset.id); if (row) submitApproval(ctx, row); });
  UI.delegate(root, 'click', '[data-bc-act="edit"]', (e, el) => { const row = Biz.get('contracts', el.dataset.id); if (row) openEdit(ctx, row); });
  UI.delegate(root, 'click', '[data-bc-act="pay"]', (e, el) => { const row = Biz.get('contracts', el.dataset.id); if (row) openPayment(ctx, row); });
  UI.delegate(root, 'click', '[data-bc-act="invoice"]', (e, el) => { const row = Biz.get('contracts', el.dataset.id); if (row) openInvoice(ctx, row); });
  UI.delegate(root, 'click', '[data-bc-act="seal"]', (e, el) => { const row = Biz.get('contracts', el.dataset.id); if (row) openSeal(ctx, row); });
  UI.delegate(root, 'click', '[data-bc-act="change"]', (e, el) => { const row = Biz.get('contracts', el.dataset.id); if (row) openChange(ctx, row); });
  UI.delegate(root, 'click', '[data-bc-act="risk-add"]', (e, el) => { const row = Biz.get('contracts', el.dataset.id); if (row) addRisk(ctx, row); });
  UI.delegate(root, 'click', '[data-bc-act="risk-handle"]', (e, el) => {
    const row = Biz.get('contracts', el.dataset.id); if (!row) return;
    const items = (row.riskItems || []).slice();
    const idx = Number(el.dataset.idx);
    if (!items[idx]) return;
    items[idx] = { ...items[idx], status: '已处置', handledAt: today(), handledBy: Biz.currentUser().name };
    Biz.update('contracts', row.id, { riskItems: items });
    Biz.audit('合同', `处置合同风险：${items[idx].title}`);
    UI.toast('风险项已处置'); ctx.refresh();
  });
  UI.delegate(root, 'click', '[data-bc-act="risk-del"]', (e, el) => {
    const row = Biz.get('contracts', el.dataset.id); if (!row) return;
    const items = (row.riskItems || []).slice();
    const idx = Number(el.dataset.idx);
    if (!items[idx]) return;
    UI.confirm({
      title: '删除风险项', text: `确认删除风险项「${items[idx].title}」？`, danger: true,
      onOk: () => {
        items.splice(idx, 1);
        Biz.update('contracts', row.id, { riskItems: items });
        Biz.audit('合同', `删除合同风险项 ${row.code}`);
        UI.toast('风险项已删除'); ctx.refresh();
      }
    });
  });
  UI.delegate(root, 'click', '[data-bc-act="file-add"]', (e, el) => {
    const row = Biz.get('contracts', el.dataset.id); if (!row) return;
    UI.modal({
      title: '上传合同附件', size: 'sm',
      body: `${UI.formItem('文件名称', UI.input({ value: row.name + '_补充材料.pdf', name: 'fname' }), { required: true })}
        ${UI.formItem('文件类型', UI.select({ options: ['合同正文', '补充协议', '签署文件', '验收材料'], value: '补充协议' }))}
        ${UI.notice('演示环境以文件名称模拟上传，文件信息写入合同附件台账')}`,
      foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-file-ok>确认上传</button>`,
      onMount(m, close) {
        m.querySelector('[data-file-ok]').addEventListener('click', () => {
          const fname = m.querySelector('[name="fname"]').value;
          if (!fname) return UI.toast('请填写文件名称', 'error');
          const files = [...(row.files || []), { name: fname, size: (1 + Math.random() * 2).toFixed(1) + ' MB', uploadAt: today() }];
          Biz.update('contracts', row.id, { files });
          Biz.audit('合同', `上传合同附件：${fname}`);
          close(); S.tab = 'file'; UI.toast('附件上传成功'); ctx.refresh();
        });
      }
    });
  });
  UI.delegate(root, 'click', '[data-bc-act="file-download"]', (e, el) => {
    const row = Biz.get('contracts', el.dataset.id); if (!row) return;
    const f = (row.files || [])[Number(el.dataset.idx)];
    if (f) { Biz.audit('合同', `下载合同附件：${f.name}`); UI.toast('开始下载：' + f.name); }
  });
  UI.delegate(root, 'click', '[data-bc-act="file-del"]', (e, el) => {
    const row = Biz.get('contracts', el.dataset.id); if (!row) return;
    const idx = Number(el.dataset.idx);
    const files = (row.files || []).slice();
    if (!files[idx]) return;
    UI.confirm({
      title: '删除附件', text: `确认删除附件「${files[idx].name}」？`, danger: true,
      onOk: () => {
        files.splice(idx, 1);
        Biz.update('contracts', row.id, { files });
        Biz.audit('合同', `删除合同附件 ${row.code}`);
        UI.toast('附件已删除'); ctx.refresh();
      }
    });
  });
  UI.delegate(root, 'click', '[data-bc-act="open-flow"]', () => { S.tab = 'flow'; ctx.refresh(); });
  UI.delegate(root, 'click', '[data-bc-act="task-approve"]', (e, el) => handleTask(ctx, getC(), el.dataset.task, true));
  UI.delegate(root, 'click', '[data-bc-act="task-reject"]', (e, el) => handleTask(ctx, getC(), el.dataset.task, false));
  UI.delegate(root, 'click', '[data-bc-act="project"]', (e, el) => {
    const row = Biz.get('contracts', el.dataset.id); if (!row) return;
    if (row.projectId) return navigate('/projects?id=' + row.projectId);
    const p = createProjectDraft(Biz, row);
    Biz.update('contracts', row.id, { projectId: p.id, projectName: p.name, status: row.status === '已生效' ? '执行中' : row.status });
    UI.toast('已生成项目草稿：' + p.name);
    ctx.refresh();
  });
  UI.delegate(root, 'click', '[data-bc-act="complete"]', (e, el) => {
    const row = Biz.get('contracts', el.dataset.id); if (!row) return;
    if ((row.received || 0) < (row.amount || 0) * 0.999) return UI.toast('请先完成全部收款再标记履约完成', 'error');
    UI.confirm({
      title: '完成履约', text: '确认该合同已全部履约完成？完成后可进行归档操作。',
      onOk: () => {
        Biz.update('contracts', row.id, { status: '已完成', completedAt: today() });
        Biz.notify({ type: '合同', title: `合同履约完成：${row.name}`, detail: '合同已标记为已完成', link: '/contracts?id=' + row.id });
        Biz.audit('合同', `合同 ${row.code} 履约完成`);
        UI.toast('合同已标记为已完成'); ctx.refresh();
      }
    });
  });
  UI.delegate(root, 'click', '[data-bc-act="terminate"]', (e, el) => {
    const row = Biz.get('contracts', el.dataset.id); if (!row) return;
    UI.modal({
      title: '终止合同', size: 'sm',
      body: `${UI.notice('终止后合同不可继续登记收款与开票，操作将写入通知与审计。', 'warn')}
        ${UI.formItem('终止原因', `<textarea class="textarea" rows="3">因客户需求变更，双方协商一致终止合同。</textarea>`)}`,
      foot: `<button class="btn" data-close>取消</button><button class="btn btn-danger" data-term-ok>确认终止</button>`,
      onMount(m, close) {
        m.querySelector('[data-term-ok]').addEventListener('click', () => {
          Biz.update('contracts', row.id, { status: '已终止', terminatedAt: today() });
          Biz.notify({ type: '合同', title: `合同已终止：${row.name}`, detail: '合同终止操作已完成', link: '/contracts?id=' + row.id });
          Biz.audit('合同', `终止合同 ${row.code}`);
          close(); UI.toast('合同已终止'); ctx.refresh();
        });
      }
    });
  });
  UI.delegate(root, 'click', '[data-bc-act="archive"]', (e, el) => {
    const row = Biz.get('contracts', el.dataset.id); if (!row) return;
    if (!['已完成', '已终止'].includes(row.status)) return UI.toast('仅已完成/已终止合同可归档', 'warn');
    UI.confirm({
      title: '合同归档', text: '确认将该合同归档？归档后可在合同台账中查询历史合同。',
      onOk: () => {
        Biz.update('contracts', row.id, { status: '已归档', archivedAt: today() });
        Biz.notify({ type: '合同', title: `合同已归档：${row.name}`, detail: '合同正文与审批资料已归档', link: '/contracts?id=' + row.id });
        Biz.audit('合同', `合同 ${row.code} 归档`);
        UI.toast('合同已归档'); ctx.refresh();
      }
    });
  });
  UI.delegate(root, 'click', '[data-bc-act="goto-customer"]', () => navigate('/crm/customers'));
  UI.delegate(root, 'click', '[data-bc-act="goto-project"]', (e, el) => navigate('/projects?id=' + el.dataset.id));
  UI.delegate(root, 'click', '[data-bc-act="goto-workflow"]', () => navigate('/workflow'));
  UI.delegate(root, 'click', '[data-bc-act="goto-portal"]', () => navigate('/portal/contract'));
}

/* ---------------- 页面导出 ---------------- */
export default {
  render(ctx) {
    if (!Biz.can('contract')) {
      return `<div class="page"><div class="empty-state"><div class="empty-title">暂无访问权限</div><div class="empty-desc">当前角色（${Biz.currentUser().role}）未开通合同管理权限</div></div></div>`;
    }
    if (ctx.query && ctx.query.id) return renderDetail(ctx);
    return renderList(ctx);
  },
  mount(ctx) {
    if (!Biz.can('contract')) return;
    if (ctx.query && ctx.query.id) {
      const c = Biz.get('contracts', ctx.query.id);
      if (c) bindDetail(ctx, c);
      if (S.lastCreated === c.id) { UI.toast('合同草稿已创建，请提交审批'); S.lastCreated = null; }
    } else {
      bindList(ctx);
      if (ctx.query && ctx.query.create === '1') setTimeout(() => openCreate(ctx), 60);
    }
  },
  manualTabs: true
};
