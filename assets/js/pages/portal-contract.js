/* ============================================================
   中建数智平台 · 合同门户（数据全部来自业务中台 Biz）
   ============================================================ */
import { icon } from '../core/icons.js';
import * as UI from '../core/ui.js';
import * as C from '../core/charts.js';
import { Biz } from '../core/biz.js';
import { navigate } from '../core/router.js';
import {
  register as registerContractDomain, contractRiskRows, contractStatusType, money as fmt
} from '../modules/contract.js';


/* ISO 时间安全格式化（避免 UI.fmtDate 对 ISO 串解析失败） */
const fmtDT = (v) => {
  if (!v) return '--';
  const s = String(v);
  if (/^\d{4}-\d{2}-\d{2}T/.test(s)) return s.slice(0, 16).replace('T', ' ');
  return s;
};

const FLOW_TABS = [
  { key: 'f004', label: '合同审批' },
  { key: 'f005', label: '用印审批' },
  { key: 'f006', label: '补充协议' }
];

const CLAUSES = [
  { title: '一般采购合同-所有权转移及风险承担条款1', body: '标的物所有权自标的物交付时起转移。出卖人就交付的标的物，负有保证第三人不向买受人主张任何权利的义务。' },
  { title: '一般采购合同-所有权转移及风险承担条款2', body: '标的物损毁、灭失的风险，在标的物交付之前由出卖人承担，交付之后由买受人承担。' }
];

const QUICK = [
  { n: '付款申请', i: 'banknote', route: '/finance/center' },
  { n: '合同变更', i: 'git-branch', route: '/contracts' },
  { n: '合同用印', i: 'stamp', route: '/contracts' },
  { n: '合同报表', i: 'bar-chart-3', route: '/reports' }
];

/* ---------------- 计算 ---------------- */
function contractStats() {
  const list = Biz.all('contracts');
  const sales = list.filter(c => c.type === '销售合同');
  const purchase = list.filter(c => c.type === '采购合同');
  const sum = (rows, key) => rows.reduce((s, r) => s + (Number(r[key]) || 0), 0);
  const amount = sum(list, 'amount');
  const received = sum(list, 'received');
  const invoiced = sum(list, 'invoiced');
  const executing = list.filter(c => ['执行中', '已生效'].includes(c.status)).length;
  const risks = list.reduce((s, c) => s + contractRiskRows(c).filter(r => r.status !== '已处置' && r.status !== '已忽略').length, 0);
  return {
    list, sales, purchase,
    salesAmount: sum(sales, 'amount'), salesCount: sales.length,
    purchaseAmount: sum(purchase, 'amount'), purchaseCount: purchase.length,
    amount, received, invoiced, executing, risks,
    rate: amount ? (received / amount * 100).toFixed(1) : '0.0'
  };
}

function flowRows(flowKey) {
  return (Biz.db.workflow.instances || [])
    .filter(i => i.flowKey === flowKey)
    .sort((a, b) => String(b.startedAt).localeCompare(String(a.startedAt)))
    .slice(0, 6)
    .map(inst => ({
      inst,
      pending: (Biz.db.workflow.tasks || []).filter(t => t.instanceId === inst.id && t.status === 'pending')
    }));
}

function allRisks() {
  return Biz.all('contracts').flatMap(c => contractRiskRows(c).filter(r => r.status !== '已处置' && r.status !== '已忽略'))
    .sort((a, b) => (a.level === '高风险' ? -1 : 0) - (b.level === '高风险' ? -1 : 0));
}

/* ---------------- 片段 ---------------- */
const contractTable = (type = '') => {
  const rows = Biz.all('contracts')
    .filter(c => !type || c.type === type)
    .sort((a, b) => String(b.signDate || '').localeCompare(String(a.signDate || '')))
    .slice(0, 8);
  if (!rows.length) return `<div class="card-body">${UI.empty('暂无符合条件合同')}</div>`;
  return `<div class="table-wrap"><table class="data-table ct-table">
    <colgroup><col><col style="width:180px"><col style="width:112px"><col style="width:110px"><col style="width:112px"><col style="width:112px"><col style="width:104px"><col style="width:88px"></colgroup>
    <thead><tr><th>合同名称</th><th>合同编号</th><th style="text-align:right">合同金额</th><th>客户经理</th><th style="text-align:right">已收款</th><th style="text-align:right">已开票</th><th>签订日期</th><th>合同状态</th></tr></thead>
    <tbody>${rows.map((c, i) => `<tr data-ct-row="${c.id}">
      <td class="cell-title-link ct-name" title="${UI.esc(c.name)}">${i === 0 ? '<span class="ct-top">TOP</span>' : ''}${UI.esc(c.name)}</td>
      <td class="mono text-2">${c.code}</td>
      <td class="cell-money">${fmt(c.amount)}</td>
      <td>${UI.esc(c.owner || c.manager)}</td>
      <td class="cell-money">${fmt(c.received)}</td>
      <td class="cell-money">${fmt(c.invoiced)}</td>
      <td class="mono text-2">${c.signDate || '--'}</td>
      <td>${UI.tag(c.status, contractStatusType(c.status))}</td>
    </tr>`).join('')}</tbody></table></div>`;
};

function flowList(flowKey) {
  const rows = flowRows(flowKey);
  if (!rows.length) return `<div class="flow-list ct-flow-list"><div class="text-3 f12" style="padding:14px 0">暂无该类型流程，可在合同中心发起</div></div>`;
  return `<div class="flow-list ct-flow-list">${rows.map(({ inst, pending }) => `<div class="flow-row" data-ct-flow="${inst.id}">
    <span class="flow-dot"></span>
    <span class="flow-title" title="${UI.esc(inst.title)}">${UI.esc(inst.title)}</span>
    ${pending.length ? `<span class="tag tag-orange">待办 ${pending.length}</span>` : UI.tag(inst.status === 'approved' ? '已办结' : inst.status === 'rejected' ? '已驳回' : '审批中', inst.status === 'approved' ? 'green' : inst.status === 'rejected' ? 'red' : 'blue')}
    <span class="flow-meta">${UI.esc(inst.initiator)}</span>
    <span class="flow-date">${fmtDT(inst.startedAt).slice(0, 10)}</span>
  </div>`).join('')}</div>`;
}

function riskTable() {
  const rows = allRisks().slice(0, 6);
  if (!rows.length) return `<div class="card-body">${UI.empty('当前没有合同风险', '系统未检测到逾期应收与手工风险项')}</div>`;
  return `<div class="table-wrap"><table class="data-table ct-table">
    <colgroup><col><col style="width:170px"><col style="width:130px"><col style="width:100px"><col style="width:104px"></colgroup>
    <thead><tr><th>合同名称</th><th>合同编号</th><th>风险项</th><th>风险处理状态</th><th>发生时间</th></tr></thead>
    <tbody>${rows.map(r => `<tr data-ct-risk="${r.contractId}">
      <td class="cell-title-link ct-name" title="${UI.esc(r.contractName)}">${UI.esc(r.contractName)}</td>
      <td class="mono text-2">${r.code}</td>
      <td>${UI.esc(r.type)}</td>
      <td>${UI.tag(r.status, r.status === '已处置' ? 'green' : 'orange')}</td>
      <td class="mono text-2">${(r.contractId && (Biz.get('contracts', r.contractId) || {}).signDate) || '--'}</td>
    </tr>`).join('')}</tbody></table></div>`;
}

const profileCard = (s) => `<section class="portal-profile-card">
  <div class="portal-profile-hero">
    ${UI.avatar('邵俊杰', 'lg')}
    <div>
      <div class="profile-name-lg">邵俊杰</div>
      <div class="profile-role">合同法务部 | 法务专员</div>
      <div class="profile-dept">工号 CSCEC-CT-0203 · 集团总部</div>
    </div>
    <span class="profile-badge">${icon('stamp', 54)}</span>
  </div>
  ${statGrid(s)}
</section>`;

function statGrid(s) {
  const items = [
    { icon: 'file-pen-line', value: fmt(s.salesAmount / 10000), unit: '万元', label: '销售合同额' },
    { icon: 'file-stack', value: s.salesCount, unit: '份', label: '销售合同数量' },
    { icon: 'activity', value: s.executing, unit: '份', label: '执行中合同' },
    { icon: 'file-text', value: fmt(s.purchaseAmount / 10000), unit: '万元', label: '采购合同金额' },
    { icon: 'clock', value: s.purchaseCount, unit: '份', label: '采购合同数量' },
    { icon: 'trending-up', value: s.rate + '%', label: '合同整体回款率' }
  ];
  return `<div class="cst-grid">${items.map(it => `<div class="cst" data-ct-stat="${it.label}">
    <span class="cst-ico">${icon(it.icon, 17)}</span>
    <div class="cst-body"><div class="cst-val">${it.value}${it.unit ? `<span class="unit">${it.unit}</span>` : ''}</div><div class="cst-label">${it.label}</div></div>
  </div>`).join('')}</div>`;
}

function quickGrid() {
  return `<div class="quick-grid">${QUICK.map(q => `<div class="quick-item" data-ct-quick="${q.n}" data-route="${q.route}">
    <div class="qi-icon">${icon(q.i, 18)}</div><span>${q.n}</span></div>`).join('')}</div>`;
}

function clauseList() {
  return `<div class="plain-list">${CLAUSES.map((c, i) => `<div class="list-item clause-item pointer" data-ct-clause="${i}">
    <span class="clause-ico">${icon('file-check', 15)}</span>
    <div style="flex:1;min-width:0"><div class="clause-title">${c.title}</div><div class="clause-body">${c.body}</div></div>
  </div>`).join('')}</div>`;
}

function riskBox() {
  const risks = allRisks();
  const groups = {};
  risks.forEach(r => { groups[r.type] = (groups[r.type] || 0) + 1; });
  const contractCount = Biz.all('contracts').filter(c => contractRiskRows(c).some(r => r.status !== '已处置' && r.status !== '已忽略')).length;
  return `<div class="risk-box ct-risk-box">
    <div class="risk-overview"><span class="risk-overview-label">当前存在合同风险</span><span class="risk-overview-num">${risks.length}</span><span class="risk-overview-extra">项 · 涉及 ${contractCount} 份合同</span></div>
    ${Object.keys(groups).map(type => `<div class="risk-title">${icon('triangle-alert', 13)}${UI.esc(type)}<span class="badge">${groups[type]}</span></div>`).join('')}
    ${risks.slice(0, 4).map(r => `<div class="risk-item" data-ct-risk="${r.contractId}"><span class="risk-dot"></span><span class="risk-text">${UI.esc(r.contractName)} · ${UI.esc(r.type)}</span><span class="risk-link">处理</span></div>`).join('')}
    ${risks.length ? '' : '<div class="text-3 f12" style="padding:8px 0">当前没有待处置合同风险</div>'}
  </div>`;
}

/* ---------------- 图表 ---------------- */
function renderCharts() {
  const contracts = Biz.all('contracts');
  const map = {};
  contracts.forEach(c => { const k = c.owner || c.manager || '未分配'; map[k] = (map[k] || 0) + (Number(c.amount) || 0) / 10000; });
  C.render('ctManagerRank', C.horizontalRank({ data: Object.keys(map).map(name => ({ name, value: +map[name].toFixed(1) })), color: '#2f7fe0' }));

  const now = new Date();
  const months = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push({ label: (d.getMonth() + 1) + '月', key: d.toISOString().slice(0, 7) });
  }
  const byMonth = (rows, dateKey, valKey) => months.map(m => +(rows.filter(r => String(r[dateKey] || '').slice(0, 7) === m.key).reduce((s, r) => s + (Number(r[valKey]) || 0), 0) / 10000).toFixed(1));
  C.render('ctTrend', C.line({
    categories: months.map(m => m.label),
    showLegend: false,
    series: [
      { name: '合同金额', data: byMonth(contracts, 'signDate', 'amount'), color: '#2f7fe0' },
      { name: '已收款', data: byMonth(Biz.all('payments').filter(p => p.type === '收款'), 'date', 'amount'), color: '#22b573' },
      { name: '已开票', data: byMonth(Biz.all('invoices'), 'issueDate', 'amount'), color: '#23b7e5' }
    ]
  }));
}

/* ---------------- 弹窗 ---------------- */
function openFlow(ctx, instId) {
  const inst = Biz.instance(instId);
  if (!inst) return;
  const tasks = (Biz.db.workflow.tasks || []).filter(t => t.instanceId === inst.id && t.status === 'pending');
  ctx.modal({
    title: '合同流程详情', size: 'lg',
    body: `<div class="detail-list">
        ${[['流程名称', inst.flowName], ['流程编号', inst.code], ['发起人', inst.initiator], ['发起时间', UI.fmtDate(inst.startedAt, 'YYYY-MM-DD HH:mm')],
          ['当前节点', inst.currentNodeName || (inst.status === 'approved' ? '流程归档' : '--')], ['关联合同', (inst.form && inst.form.code) || '--']]
          .map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${UI.esc(v)}</b></div>`).join('')}
        <div class="detail-row"><span>流程状态</span><b>${UI.tag(inst.status === 'approved' ? '已办结' : inst.status === 'rejected' ? '已驳回' : '审批中', inst.status === 'approved' ? 'green' : inst.status === 'rejected' ? 'red' : 'blue')}</b></div>
      </div>
      ${tasks.length ? `<div class="divider"></div><div class="f12 text-3 mb8">待办节点</div>${tasks.map(t => `<div class="bc-flow-line"><span>${UI.esc(t.nodeName)}</span>${UI.tag('待处理', 'orange')}<span class="text-3 f12">${UI.esc(t.assignee)}</span></div>`).join('')}` : ''}
      <div class="divider"></div>
      <div class="timeline">${(inst.history || []).map((h, i) => `<div class="timeline-item ${i === (inst.history || []).length - 1 ? 'active' : 'done'}"><span class="timeline-dot"></span><div class="timeline-title">${UI.esc(h.node)} · ${UI.esc(h.user)}</div><div class="timeline-meta">${h.time} · ${UI.esc(h.action)}</div>${h.opinion ? `<div class="timeline-content">${UI.esc(h.opinion)}</div>` : ''}</div>`).join('')}</div>`,
    foot: `${tasks.length ? `<button class="btn btn-primary" data-ct-handle>去办理（${tasks.length}）</button>` : '<button class="btn btn-primary" data-ct-flow-open>查看流程中心</button>'}<button class="btn" data-close>关闭</button>`,
    onMount(el, close) {
      el.querySelector('[data-ct-handle]')?.addEventListener('click', () => { close(); navigate('/workflow/task/' + tasks[0].id); });
      el.querySelector('[data-ct-flow-open]')?.addEventListener('click', () => { close(); navigate('/workflow'); });
    }
  });
}

function openClause(ctx, idx) {
  const c = CLAUSES[idx];
  if (!c) return;
  ctx.modal({
    title: c.title, size: 'lg',
    body: `<div class="article-body"><p>${c.body}</p><p class="text-3 f12">适用说明：本条为一般合同标准条款，可在新建合同或补充协议时直接引用；引用后由法务复核确认。</p></div>
      <div class="divider"></div>
      <div class="detail-list">${[['条款类型', '标准合同条款'], ['适用合同', '一般合同 / 补充协议'], ['版本号', 'V2026.03'], ['维护部门', '合同法务部']].map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${v}</b></div>`).join('')}</div>`,
    foot: `<button class="btn" data-close>关闭</button><button class="btn btn-primary" data-ct-clause-use>新建合同时引用</button>`,
    onMount(el, close) {
      el.querySelector('[data-ct-clause-use]')?.addEventListener('click', () => { close(); navigate('/contracts?create=1'); });
    }
  });
}

function openRisk(ctx, contractId) {
  const c = Biz.get('contracts', contractId);
  if (!c) return navigate('/contracts');
  navigate('/contracts?id=' + c.id + '&tab=risk');
}

/* ---------------- 页面 ---------------- */
export default {
  render() {
    registerContractDomain(Biz);
    const s = contractStats();
    return `<div class="page portal-page contract-page">
      <div class="grid-main-side wide-side">
        <div class="portal-stack">
          <div class="portal-banner contract">
            <div class="banner-copy">
              <div class="banner-eyebrow">CONTRACT OPERATION</div>
              <div class="banner-title">数字化的合同管理</div>
              <div class="banner-desc">起草审批 · 用印履约 · 变更归档 · 风险预警，合同全生命周期在线管控</div>
            </div>
            <div class="banner-art">
              <div class="art-ring"></div>
              ${icon('stamp', 92, 'art-icon-big')}
              <div class="art-chips">
                <span class="art-chip">${fmt(s.salesAmount / 10000)} 万元销售合同额</span>
                <span class="art-chip">${s.executing} 份执行中合同</span>
                <span class="art-chip">${s.risks} 项风险预警</span>
              </div>
            </div>
          </div>

          <section class="card">
            <div class="card-head">
              <div class="card-title">合同履约</div>
              <div class="card-extra">
                <select class="select ct-filter" data-ct-filter>
                  <option value="">全部合同</option>
                  <option value="销售合同">销售合同</option>
                  <option value="采购合同">采购合同</option>
                </select>
                ${UI.refreshIcon()}
                <span class="more-link" data-ct-more="contract">MORE ${icon('chevron-right', 12)}</span>
              </div>
            </div>
            <div id="ctTableBox">${contractTable('')}</div>
          </section>

          <section class="card">
            <div class="widget-head-tabs">
              <div class="card-title">流程中心</div>
              <div class="tabs">
                ${FLOW_TABS.map((t, i) => `<div class="tab ${i === 0 ? 'active' : ''}" data-ct-flow-tab="${t.key}">${t.label}<span class="tab-count">${flowRows(t.key).length}</span></div>`).join('')}
              </div>
              <div class="card-extra">
                <button class="btn btn-sm btn-primary" data-ct-new>${icon('plus', 13)}发起合同审批</button>
                ${UI.refreshIcon()}
                <span class="more-link" data-ct-more="flow">MORE ${icon('chevron-right', 12)}</span>
              </div>
            </div>
            <div id="ctFlowBox">${flowList('f004')}</div>
          </section>

          <section class="card">
            <div class="card-head"><div class="card-title">合同问题处理</div><div class="card-extra">${UI.refreshIcon()}<span class="more-link" data-ct-more="issue">MORE ${icon('chevron-right', 12)}</span></div></div>
            <div id="ctRiskBox">${riskTable()}</div>
          </section>

          <div class="grid-2">
            <section class="card">
              <div class="card-head"><div class="card-title">客户经理合同额排行</div><div class="card-extra"><span class="tag tag-blue">单位：万元</span></div></div>
              <div class="card-body tight"><div class="chart sm" data-echart="ctManagerRank"></div></div>
            </section>
            <section class="card">
              <div class="card-head">
                <div class="card-title">合同履约趋势</div>
                <div class="card-extra"><span class="chart-legend"><span class="legend-item"><i style="background:#2f7fe0"></i>合同金额</span><span class="legend-item"><i style="background:#22b573"></i>已收款</span><span class="legend-item"><i style="background:#23b7e5"></i>已开票</span></span></div>
              </div>
              <div class="card-body tight"><div class="chart sm" data-echart="ctTrend"></div></div>
            </section>
          </div>
        </div>

        <div class="portal-stack">
          ${profileCard(s)}
          <section class="card"><div class="card-head"><div class="card-title">常用功能</div><div class="card-extra">${UI.refreshIcon()}</div></div>${quickGrid()}</section>
          <section class="card"><div class="card-head"><div class="card-title">新增合同条款</div><div class="card-extra">${UI.refreshIcon()}<span class="more-link" data-ct-more="clause">MORE ${icon('chevron-right', 12)}</span></div></div>${clauseList()}</section>
          <section class="card"><div class="card-head"><div class="card-title">合同风险</div><div class="card-extra">${UI.refreshIcon()}<span class="more-link" data-ct-more="risk">MORE ${icon('chevron-right', 12)}</span></div></div>${riskBox()}</section>
        </div>
      </div>
    </div>`;
  },

  mount(ctx) {
    const root = document.querySelector('.contract-page');
    if (!root) return;
    root.querySelectorAll('[data-ct-row]').forEach(tr => tr.addEventListener('click', () => navigate('/contracts?id=' + tr.dataset.ctRow)));
    root.querySelectorAll('[data-ct-risk]').forEach(el => el.addEventListener('click', () => openRisk(ctx, el.dataset.ctRisk)));
    root.querySelectorAll('[data-ct-flow]').forEach(el => el.addEventListener('click', () => openFlow(ctx, el.dataset.ctFlow)));
    root.querySelectorAll('[data-ct-flow-tab]').forEach(tab => tab.addEventListener('click', () => {
      root.querySelectorAll('[data-ct-flow-tab]').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      const box = document.querySelector('#ctFlowBox');
      if (box) box.innerHTML = flowList(tab.dataset.ctFlowTab);
      document.querySelectorAll('#ctFlowBox [data-ct-flow]').forEach(el => el.addEventListener('click', () => openFlow(ctx, el.dataset.ctFlow)));
    }));
    const filter = root.querySelector('[data-ct-filter]');
    if (filter) filter.addEventListener('change', () => {
      const box = document.querySelector('#ctTableBox');
      if (box) box.innerHTML = contractTable(filter.value);
      document.querySelectorAll('#ctTableBox [data-ct-row]').forEach(tr => tr.addEventListener('click', () => navigate('/contracts?id=' + tr.dataset.ctRow)));
      ctx.toast('已筛选「' + filter.options[filter.selectedIndex].text + '」');
    });
    root.querySelectorAll('[data-ct-quick]').forEach(el => el.addEventListener('click', () => navigate(el.dataset.route)));
    root.querySelectorAll('[data-ct-stat]').forEach(el => el.addEventListener('click', () => navigate('/contracts')));
    root.querySelectorAll('[data-ct-clause]').forEach(el => el.addEventListener('click', () => openClause(ctx, Number(el.dataset.ctClause))));
    root.querySelector('[data-ct-new]')?.addEventListener('click', () => navigate('/contracts?create=1'));
    root.querySelectorAll('[data-refresh]').forEach(el => el.addEventListener('click', () => {
      el.classList.add('spin');
      setTimeout(() => el.classList.remove('spin'), 700);
      renderCharts();
      ctx.toast('已刷新合同最新数据');
    }));
    root.querySelectorAll('[data-ct-more]').forEach(el => el.addEventListener('click', () => {
      const m = el.dataset.ctMore;
      if (m === 'contract' || m === 'issue' || m === 'risk') return navigate('/contracts');
      if (m === 'flow') return navigate('/workflow');
      if (m === 'clause') return navigate('/knowledge');
      navigate('/contracts');
    }));
    renderCharts();
  },

  manualTabs: true
};
