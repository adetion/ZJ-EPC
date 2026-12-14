/* ============================================================
   中建数智平台 · 财务门户（数字化的财务管理 · Biz 实时数据）
   ============================================================ */
import { icon } from '../core/icons.js';
import * as UI from '../core/ui.js';
import * as C from '../core/charts.js';
import { Biz } from '../core/biz.js';
import { navigate } from '../core/router.js';
import { ensurePurchaseSeed } from '../modules/purchase.js';
import { ensureFinanceSeed, budgetUsage } from '../modules/finance.js';

const money = (n) => Number(n || 0).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const wan = (n) => (Number(n || 0) / 10000).toFixed(2);
const date = (v) => v ? String(v).slice(0, 10) : '--';
const month = () => new Date().toISOString().slice(0, 7);

/* ---------------- 数据 ---------------- */
function financeData() {
  const payments = Biz.all('payments');
  const claims = Biz.all('expenseClaims');
  const budgets = Biz.all('budgets');
  const invoices = Biz.all('invoices');
  const orders = Biz.all('purchaseOrders');
  const receiveList = payments.filter(p => p.type === '收款');
  const payList = payments.filter(p => p.type === '付款');
  const m = month();
  const inMonth = (list, key = 'date') => list.filter(x => String(x[key] || '').slice(0, 7) === m);
  const budgetTotal = budgets.reduce((s, b) => s + Number(b.total || 0), 0);
  const budgetUsed = budgets.reduce((s, b) => s + Number(b.used || 0), 0);
  const budgetAvail = budgets.reduce((s, b) => s + budgetUsage(b).available, 0);
  const receiveSum = receiveList.reduce((s, p) => s + Number(p.amount || 0), 0);
  const paySum = payList.reduce((s, p) => s + Number(p.amount || 0), 0);
  const paidClaims = claims.filter(e => e.status === '已付款');
  const claimSum = claims.reduce((s, e) => s + Number(e.amount || 0), 0);
  const pendingClaims = claims.filter(e => e.status === '审批中');
  const approvedClaims = claims.filter(e => e.status === '已通过');
  const overBudget = budgets.filter(b => budgetUsage(b).rate >= 90);
  const pendingInvoices = invoices.filter(i => i.status === '待验真');
  const todayS = new Date().toISOString().slice(0, 10);
  const overdueOrders = orders.filter(o => !o.received && o.deliveryDate && o.deliveryDate < todayS);
  return { payments, claims, budgets, invoices, orders, receiveList, payList, inMonth, budgetTotal, budgetUsed, budgetAvail, receiveSum, paySum, paidClaims, claimSum, pendingClaims, approvedClaims, overBudget, pendingInvoices, overdueOrders };
}

function profileUser() {
  const emp = Biz.all('employees').find(e => e.post === '财务专员') || Biz.all('employees')[0];
  return emp ? { name: emp.name, dept: emp.dept, post: emp.post } : { name: '高远志', dept: '财务资金部', post: '财务专员' };
}

/* ---------------- 流程中心 ---------------- */
function flowRows(tab) {
  const d = financeData();
  if (tab === 'pay') {
    return d.payList.slice().sort((a, b) => String(b.date || '').localeCompare(String(a.date || ''))).slice(0, 5)
      .map(p => ({ title: `付款执行-${p.contractName || p.supplierName || '--'}（金额 ${money(p.amount)} 元）`, creator: p.supplierName || '--', date: p.date, route: '/finance/center?tab=payment' }));
  }
  if (tab === 'expense') {
    return d.claims.slice().sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || ''))).slice(0, 5)
      .map(e => ({ title: `${e.title}（${e.type || '费用'}·${money(e.amount)} 元）`, creator: e.applicant || '--', date: date(e.createdAt), route: '/finance/center?tab=expense' }));
  }
  return d.budgets.slice().sort((a, b) => budgetUsage(b).rate - budgetUsage(a).rate).slice(0, 5)
    .map(b => { const u = budgetUsage(b); return { title: `部门预算执行-${b.dept}（执行率 ${u.rate}%，可用 ${money(u.available)} 元）`, creator: b.owner || '--', date: b.updatedAt || '--', route: '/finance/center?tab=budget' }; });
}

function flowTableHTML(tab) {
  const rows = flowRows(tab);
  if (!rows.length) return `<div class="empty-state" style="padding:30px 0"><div class="empty-title">暂无${tab === 'pay' ? '付款' : tab === 'expense' ? '报销' : '预算'}业务数据</div></div>`;
  return `<div class="fin-flow-list">${rows.map((r, i) => `<div class="fin-flow-row" data-flow="${i}">
    <div class="fin-flow-title" title="${UI.esc(r.title)}">${UI.esc(r.title)}</div>
    <div class="fin-flow-creator">${UI.esc(r.creator)}</div>
    <div class="fin-flow-date mono">${r.date}</div>
  </div>`).join('')}</div>`;
}

/* ---------------- 右侧卡片 ---------------- */
function profileCard() {
  const u = profileUser();
  const d = financeData();
  const stats = [
    { value: wan(d.receiveSum), unit: '万元', label: '收款金额', icon: 'coins' },
    { value: wan(d.paySum), unit: '万元', label: '合同支付', icon: 'banknote' },
    { value: wan(d.claimSum), unit: '万元', label: '费用报销', icon: 'receipt' },
    { value: wan(d.budgetAvail), unit: '万元', label: '预算结余', icon: 'scale' },
    { value: wan(d.receiveSum - d.paySum), unit: '万元', label: '现金结余', icon: 'wallet' },
    { value: wan(d.approvedClaims.reduce((s, e) => s + Number(e.amount || 0), 0)), unit: '万元', label: '待付款报销', icon: 'credit-card' }
  ];
  return `<section class="fin-profile">
    <div class="fin-profile-hero">
      ${UI.avatar(u.name, 'lg')}
      <div class="fin-profile-main"><div class="fin-profile-name">${UI.esc(u.name)}</div><div class="fin-profile-role">${UI.esc(u.dept)} | ${UI.esc(u.post)}</div></div>
      <span class="fin-profile-badge">${icon('wallet', 58)}</span>
    </div>
    <div class="fin-stats">${stats.map(s => `<div class="fin-stat">
      <div class="fin-stat-icon">${icon(s.icon, 17)}</div>
      <div class="fin-stat-body"><div class="fin-stat-value">${s.value}<span class="unit">${s.unit}</span></div><div class="fin-stat-label">${s.label}</div></div>
    </div>`).join('')}</div>
  </section>`;
}

function cashCard() {
  const d = financeData();
  const rows = [
    { label: '经营活动', icon: 'chart-no-axes-combined', month: d.inMonth(d.receiveList).reduce((s, p) => s + Number(p.amount || 0), 0), year: d.receiveSum },
    { label: '供应商付款', icon: 'truck', month: d.inMonth(d.payList).reduce((s, p) => s + Number(p.amount || 0), 0), year: d.paySum },
    { label: '员工报销', icon: 'receipt', month: d.inMonth(d.paidClaims, 'paidAt').reduce((s, e) => s + Number(e.amount || 0), 0), year: d.paidClaims.reduce((s, e) => s + Number(e.amount || 0), 0) }
  ];
  return `<section class="card">
    <div class="card-head"><div class="card-title">现金流量</div><div class="card-extra">${UI.refreshIcon()}</div></div>
    <div class="fin-cash-list">${rows.map(c => `<div class="fin-cash-row" data-cash="${c.label}">
      <div class="fin-cash-icon">${icon(c.icon, 19)}</div>
      <div class="fin-cash-main">
        <div class="fin-cash-label">${c.label}</div>
        <div class="fin-cash-cols">
          <div class="fin-cash-col"><div class="fin-cash-val">${wan(c.month)} 万元</div><div class="fin-cash-sub">本月现金流量</div></div>
          <div class="fin-cash-col"><div class="fin-cash-val">${wan(c.year)} 万元</div><div class="fin-cash-sub">本年现金流量</div></div>
        </div>
      </div>
    </div>`).join('')}</div>
  </section>`;
}

function riskCard() {
  const d = financeData();
  const groups = [
    { name: '报销待审批', count: d.pendingClaims.length, items: d.pendingClaims.slice(0, 2).map(e => `${e.title}（${money(e.amount)} 元）`) },
    { name: '报销待付款', count: d.approvedClaims.length, items: d.approvedClaims.slice(0, 2).map(e => `${e.title}（${money(e.amount)} 元）`) },
    { name: '预算超限预警', count: d.overBudget.length, items: d.overBudget.slice(0, 2).map(b => `${b.dept} 执行率 ${budgetUsage(b).rate}%`) },
    { name: '发票待验真', count: d.pendingInvoices.length, items: d.pendingInvoices.slice(0, 2).map(i => `${i.code}（${money(i.amount)} 元）`) },
    { name: '采购订单逾期', count: d.overdueOrders.length, items: d.overdueOrders.slice(0, 2).map(o => `${o.title}（交期 ${date(o.deliveryDate)}）`) }
  ].filter(g => g.count > 0);
  const total = groups.reduce((s, g) => s + g.count, 0);
  return `<section class="card">
    <div class="card-head"><div class="card-title">财务提醒</div><div class="card-extra">${UI.refreshIcon()}</div></div>
    <div class="fin-risk-hero">
      <div class="fin-risk-ico">${icon('triangle-alert', 20)}</div>
      <div class="fin-risk-main"><div class="fin-risk-name">财务提醒</div><div class="fin-risk-desc">${total ? '当前存在财务提醒' : '当前无财务风险提醒'}</div></div>
      <div class="fin-risk-total">${total}</div>
    </div>
    <div class="fin-risk-groups">${groups.length ? groups.map(g => `<div class="fin-risk-group">
      <div class="fin-risk-group-head" data-risk-group="${g.name}" data-risk-count="${g.count}"><span class="fin-risk-square"></span>${g.name}<span class="fin-risk-badge">${g.count}</span></div>
      ${g.items.map(it => `<div class="fin-risk-item" data-risk-item="${UI.esc(it)}"><i></i>${UI.esc(it)}</div>`).join('')}
    </div>`).join('') : '<div class="text-3 f12" style="padding:6px 0 12px">暂无待处理财务事项</div>'}</div>
  </section>`;
}

function effCard() {
  const stats = Biz.flowStats();
  const rows = [
    { label: '平均审批时长', value: stats.avgHours.toFixed(1), unit: '小时/单', icon: 'timer' },
    { label: '审批中流程', value: stats.running, unit: '个', icon: 'git-branch' },
    { label: '已办结流程', value: stats.approved, unit: '个', icon: 'check-circle' },
    { label: '待办任务', value: stats.pending, unit: '个', icon: 'clock' }
  ];
  return `<section class="card">
    <div class="card-head"><div class="card-title">处理效率</div><div class="card-extra">${UI.refreshIcon()}</div></div>
    <div class="fin-eff-list">${rows.map(e => `<div class="fin-eff-row"><div class="fin-eff-label">${icon(e.icon, 14)}${e.label}</div><div class="fin-eff-val">${e.value}<span>${e.unit}</span></div></div>`).join('')}</div>
  </section>`;
}

export default {
  render() {
    ensurePurchaseSeed(Biz);
    ensureFinanceSeed(Biz);
    const d = financeData();
    const chips = [`收款 ${wan(d.receiveSum)} 万元`, `付款 ${wan(d.paySum)} 万元`, `预算结余 ${wan(d.budgetAvail)} 万元`];
    const budgets = d.budgets.slice().sort((a, b) => budgetUsage(b).rate - budgetUsage(a).rate);
    return `<div class="page portal-page finance-page">
      <div class="grid-main-side">
        <div class="portal-stack">
          <div class="portal-banner finance">
            <div class="banner-copy">
              <div class="banner-eyebrow">FINANCE OPERATION</div>
              <div class="banner-title">数字化的财务管理</div>
              <div class="banner-desc">资金收付 · 预算管控 · 发票管理 · 费用报销，让每一笔资金流向都清晰可追溯</div>
            </div>
            <div class="banner-art">
              <div class="art-ring"></div>
              ${icon('coins', 92, 'art-icon-big')}
              <div class="art-chips">${chips.map(c => `<span class="art-chip">${c}</span>`).join('')}</div>
            </div>
          </div>

          <section class="card fin-flow-card">
            <div class="widget-head-tabs">
              <div class="card-title">流程中心</div>
              <div class="tabs" id="finFlowTabs">
                <div class="tab active" data-fin-tab="pay">支付类</div>
                <div class="tab" data-fin-tab="expense">报销类</div>
                <div class="tab" data-fin-tab="budget">预算类</div>
              </div>
              <div class="card-extra">${UI.refreshIcon()}<span class="more-link" data-more="flow">MORE ${icon('chevron-right', 12)}</span></div>
            </div>
            <div id="finFlowBody">${flowTableHTML('pay')}</div>
          </section>

          <section class="card">
            <div class="card-head">
              <div class="card-title">各部门预算执行情况</div>
              <div class="card-extra">${UI.refreshIcon()}<span class="more-link" data-more="budget">MORE ${icon('chevron-right', 12)}</span></div>
            </div>
            ${UI.table({
              className: 'fin-budget-table', rowKey: 'id',
              columns: [
                { title: '部门', render: b => `<span class="fin-dept">${UI.esc(b.dept)}</span>` },
                { title: '总预算', cellClass: 'cell-money', render: b => money(b.total) },
                { title: '已用', cellClass: 'cell-money', render: b => money(b.used) },
                { title: '冻结', cellClass: 'cell-money', render: b => money(b.frozen) },
                { title: '可用', cellClass: 'cell-money', render: b => money(budgetUsage(b).available) },
                { title: '比率', width: '180px', render: b => { const u = budgetUsage(b); return `<div class="fin-rate">${UI.progress(u.rate, u.rate >= 90 ? 'red' : u.rate >= 75 ? 'orange' : '')}<span>${u.rate}%</span></div>`; } }
              ],
              rows: budgets
            })}
          </section>

          <section class="card">
            <div class="card-head">
              <div class="card-title">发票管理</div>
              <div class="card-extra"><span class="fin-inv-tip">${d.invoices.length} 张发票 · 待验真 ${d.pendingInvoices.length} 张</span>${UI.refreshIcon()}<span class="more-link" data-more="invoice">MORE ${icon('chevron-right', 12)}</span></div>
            </div>
            ${UI.table({
              className: 'fin-invoice-table', rowKey: 'id',
              columns: [
                { title: '发票号码', render: i => `<span class="fin-inv-no">${i.code}</span>` },
                { title: '发票状态', width: '96px', render: i => UI.tag(i.status, i.status === '已验真' ? 'green' : i.status === '待验真' ? 'orange' : 'blue') },
                { title: '价税合计', width: '132px', cellClass: 'cell-money', render: i => money(i.amount) },
                { title: '销售方 / 客户', render: i => `<span class="td-ellipsis">${UI.esc(i.customerName || i.supplierName || '--')}</span>` },
                { title: '发票真伪', width: '110px', render: i => i.status === '已验真' ? '<span class="fin-verify"><i class="dot"></i>查验成功</span>' : UI.tag('待查验', 'orange') },
                { title: '开票日期', width: '110px', cellClass: 'mono text-2', render: i => date(i.issueDate) },
                { title: '发票类型', width: '140px', render: i => UI.tag(i.type || '--', 'gray') }
              ],
              rows: d.invoices.slice(0, 6)
            })}
          </section>

          <div class="grid-2">
            <section class="card">
              <div class="card-head"><div class="card-title">收支趋势</div><div class="card-extra"><span class="chart-legend"><span class="legend-item"><i style="background:#2f7fe0"></i>收款金额（万元）</span><span class="legend-item"><i style="background:#23b7e5"></i>付款金额（万元）</span></span></div></div>
              <div class="card-body tight"><div class="chart sm" data-echart="finCashTrend"></div></div>
            </section>
            <section class="card">
              <div class="card-head"><div class="card-title">预算执行率</div><div class="card-extra"><span class="tag tag-blue">单位：%</span></div></div>
              <div class="card-body tight"><div class="chart sm" data-echart="finBudgetRate"></div></div>
            </section>
          </div>
        </div>

        <div class="portal-stack">
          ${profileCard()}
          ${cashCard()}
          ${riskCard()}
          ${effCard()}
        </div>
      </div>
    </div>`;
  },

  mount(ctx) {
    const root = document.querySelector('.finance-page');
    if (!root) return;

    const bindRowClick = () => {
      root.querySelectorAll('[data-flow]').forEach(row => row.addEventListener('click', () => {
        const tab = root.querySelector('[data-fin-tab].active')?.dataset.finTab || 'pay';
        const r = flowRows(tab)[Number(row.dataset.flow)];
        if (r) navigate(r.route);
      }));
    };
    bindRowClick();

    root.querySelectorAll('[data-fin-tab]').forEach(tab => tab.addEventListener('click', () => {
      root.querySelectorAll('[data-fin-tab]').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      root.querySelector('#finFlowBody').innerHTML = flowTableHTML(tab.dataset.finTab);
      bindRowClick();
      ctx.toast(`已切换至「${tab.textContent.trim()}」流程`);
    }));

    root.querySelectorAll('.fin-budget-table tbody tr[data-row-key]').forEach(tr => tr.addEventListener('click', () => {
      const b = Biz.get('budgets', tr.dataset.rowKey);
      if (!b) return;
      const u = budgetUsage(b);
      ctx.modal({
        title: `${b.dept} · 预算执行详情`, size: 'sm',
        body: `<div class="detail-list">${[['部门', b.dept], ['预算负责人', b.owner || '--'], ['年度预算', money(b.total) + ' 元'], ['已用', money(b.used) + ' 元'], ['冻结', money(b.frozen) + ' 元'], ['可用', money(u.available) + ' 元'], ['执行率', u.rate + '%']].map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${v}</b></div>`).join('')}</div>
          <div class="mt16">${UI.progressRow(u.rate, u.rate >= 90 ? 'red' : u.rate >= 75 ? 'orange' : '')}</div>`,
        foot: `<button class="btn" data-close>关闭</button><button class="btn btn-primary" data-goto>进入费控中心</button>`,
        onMount(el, close) { el.querySelector('[data-goto]').addEventListener('click', () => { close(); navigate('/finance/center?tab=budget'); }); }
      });
    }));

    root.querySelectorAll('.fin-invoice-table tbody tr[data-row-key]').forEach(tr => tr.addEventListener('click', () => {
      const inv = Biz.get('invoices', tr.dataset.rowKey);
      if (!inv) return;
      ctx.modal({
        title: '发票详情', size: 'sm',
        body: `<div class="detail-list">${[['发票号码', inv.code], ['关联合同', inv.contractName || '--'], ['客户 / 供应商', inv.customerName || inv.supplierName || '--'], ['价税合计', money(inv.amount) + ' 元'], ['发票类型', inv.type], ['开票日期', date(inv.issueDate)], ['状态', inv.status]].map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${v}</b></div>`).join('')}</div>`,
        foot: `<button class="btn" data-close>关闭</button><button class="btn btn-primary" data-goto>发票管理</button>`,
        onMount(el, close) { el.querySelector('[data-goto]').addEventListener('click', () => { close(); navigate('/finance/center?tab=invoice'); }); }
      });
    }));

    root.querySelectorAll('[data-cash]').forEach(el => el.addEventListener('click', () => {
      ctx.toast(`已打开「${el.dataset.cash}」现金流量明细`);
    }));
    root.querySelectorAll('[data-risk-group]').forEach(el => el.addEventListener('click', () => {
      const items = [...el.parentElement.querySelectorAll('.fin-risk-item')].map(it => it.textContent);
      ctx.modal({
        title: `${el.dataset.riskGroup} · 共 ${el.dataset.riskCount} 条`, size: 'sm',
        body: `<div class="timeline">${items.map((it, i) => `<div class="timeline-item ${i === 0 ? 'active' : 'done'}"><span class="timeline-dot"></span><div class="timeline-title">${it}</div><div class="timeline-meta">系统自动提醒 · 建议 3 个工作日内处理</div></div>`).join('') || '<div class="text-3 f12">暂无明细</div>'}</div>`,
        foot: `<button class="btn" data-close>关闭</button><button class="btn btn-primary" data-goto>进入费控中心</button>`,
        onMount(mEl, close) {
          mEl.querySelector('[data-goto]').addEventListener('click', () => {
            close();
            const map = { '报销待审批': 'expense', '报销待付款': 'expense', '预算超限预警': 'budget', '发票待验真': 'invoice', '采购订单逾期': 'payment' };
            navigate('/finance/center?tab=' + (map[el.dataset.riskGroup] || 'expense'));
          });
        }
      });
    }));
    root.querySelectorAll('[data-risk-item]').forEach(el => el.addEventListener('click', (e) => { e.stopPropagation(); ctx.toast(el.dataset.riskItem); }));

    const MORE = { flow: () => navigate('/finance/center?tab=expense'), budget: () => navigate('/finance/center?tab=budget'), invoice: () => navigate('/finance/center?tab=invoice') };
    root.querySelectorAll('[data-more]').forEach(el => el.addEventListener('click', () => { const fn = MORE[el.dataset.more]; if (fn) fn(); }));
    root.querySelectorAll('[data-refresh]').forEach(el => el.addEventListener('click', () => { el.classList.add('spin'); setTimeout(() => el.classList.remove('spin'), 600); ctx.toast('财务数据已刷新'); }));

    // 图表：真实收支与预算执行
    const d = financeData();
    const months = {};
    d.payments.forEach(p => {
      const m = String(p.date || '').slice(0, 7);
      if (!m) return;
      months[m] = months[m] || { in: 0, out: 0 };
      if (p.type === '收款') months[m].in += Number(p.amount || 0); else months[m].out += Number(p.amount || 0);
    });
    const keys = Object.keys(months).sort().slice(-6);
    C.render('finCashTrend', C.line({
      categories: keys.length ? keys : [month()],
      series: [
        { name: '收款金额', data: keys.map(k => Math.round(months[k].in / 10000 * 100) / 100) },
        { name: '付款金额', data: keys.map(k => Math.round(months[k].out / 10000 * 100) / 100), color: '#23b7e5' }
      ], area: true, showLegend: false
    }));
    C.render('finBudgetRate', C.horizontalRank({ data: d.budgets.map(b => ({ name: b.dept, value: budgetUsage(b).rate })) }));
  }
};
