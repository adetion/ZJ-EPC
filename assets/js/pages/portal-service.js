/* ============================================================
   中建数智平台 · 客服门户（Biz 实时数据版）
   工单 / 服务合同 / 客户联系覆盖率 / 客户提醒 / 服务之星，全部实时计算
   ============================================================ */
import { icon } from '../core/icons.js';
import * as UI from '../core/ui.js';
import * as C from '../core/charts.js';
import { navigate } from '../core/router.js';
import { Biz } from '../core/biz.js';

const num = (n) => Number(n || 0);
const money = (n) => num(n).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const wan = (n) => (num(n) / 10000).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const d10 = (v) => (v ? String(v).slice(0, 10) : '--');
const daysSince = (v) => {
  if (!v) return 999;
  const d = new Date(String(v).replace(/-/g, '/'));
  if (isNaN(d.getTime())) return 999;
  return Math.max(0, Math.floor((Date.now() - d.getTime()) / 86400000));
};
const currentMonth = () => new Date().toISOString().slice(0, 7);
const STATUS_TONE = { '待受理': 'orange', '处理中': 'blue', '待客户确认': 'purple', '已关闭': 'green' };
const PRIORITY_TONE = { '高': 'red', '中': 'orange', '低': 'gray' };

function data() {
  const tickets = Biz.all('tickets');
  const contracts = Biz.all('contracts');
  const customers = Biz.all('customers');
  const opps = Biz.all('opportunities');
  const month = currentMonth();
  const monthTickets = tickets.filter(t => String(t.createdAt || '').slice(0, 7) === month);
  const closed = tickets.filter(t => t.status === '已关闭');
  const satisfied = tickets.filter(t => t.satisfaction && t.satisfaction.score);
  const avgSat = satisfied.length ? (satisfied.reduce((s, t) => s + num(t.satisfaction.score), 0) / satisfied.length).toFixed(2) : '--';
  // 联系覆盖率：按客户经理统计
  const managers = {};
  customers.forEach(c => {
    const m = c.manager || '未分配';
    if (!managers[m]) managers[m] = { manager: m, customers: 0, week: 0, last: '', cover: 0 };
    const rec = managers[m];
    rec.customers += 1;
    const fus = (c.followUps || []).slice().sort((a, b) => String(b.time).localeCompare(String(a.time)));
    if (fus.length) {
      if (!rec.last || String(fus[0].time) > rec.last) rec.last = String(fus[0].time).slice(0, 16);
      if (daysSince(fus[0].time) <= 7) rec.week += 1;
    }
    if (daysSince(c.lastFollowAt || c.lastContact) <= 7) rec.cover += 1;
  });
  const coverage = Object.values(managers).map(r => ({ ...r, rate: r.customers ? Math.round(r.cover / r.customers * 100) : 0 })).sort((a, b) => b.customers - a.customers).slice(0, 5);
  // 服务之星：按工单处理量与满意度
  const staff = {};
  tickets.forEach(t => {
    const a = t.assignee || '未分配';
    if (!staff[a]) staff[a] = { name: a, closed: 0, total: 0, satSum: 0, satCount: 0 };
    staff[a].total += 1;
    if (t.status === '已关闭') staff[a].closed += 1;
    if (t.satisfaction && t.satisfaction.score) { staff[a].satSum += t.satisfaction.score; staff[a].satCount += 1; }
  });
  const star = Object.values(staff).filter(s => s.name !== '未分配').map(s => ({ ...s, value: s.closed * 2 + s.total, score: s.satCount ? +(s.satSum / s.satCount).toFixed(2) : 0 })).sort((a, b) => b.value - a.value);
  // 客户提醒
  const riskContracts = contracts.filter(c => ['执行中', '履约中'].includes(c.status) && c.amount && num(c.received) / num(c.amount) < 0.5);
  const complaintTickets = tickets.filter(t => t.type === '投诉' && t.status !== '已关闭');
  const slaTickets = tickets.filter(t => t.status !== '已关闭' && t.slaDueAt && new Date(t.slaDueAt).getTime() < Date.now());
  return {
    tickets, contracts, customers, opps, monthTickets, closed, satisfied, avgSat,
    coverage, star, riskContracts, complaintTickets, slaTickets,
    secondContracts: contracts.filter(c => c.type === '销售合同').slice(0, 6),
    strategic: customers.filter(c => c.level === 'A').slice(0, 5)
  };
}

/* ---------------- 片段 ---------------- */
function statsHTML() {
  const d = data();
  const renewal = d.customers.length ? Math.round(d.customers.filter(c => c.status === '合作中').length / d.customers.length * 100) : 0;
  const items = [
    { icon: 'file-stack', color: 'blue', value: String(d.monthTickets.length), label: '本月收单' },
    { icon: 'clipboard-list', color: 'teal', value: String(d.closed.length), label: '本月清单' },
    { icon: 'users', color: 'purple', value: String(d.opps.filter(o => !['赢单', '输单'].includes(o.stage)).length), label: '客户二次商机' },
    { icon: 'banknote', color: 'green', value: wan(d.contracts.reduce((s, c) => s + num(c.amount), 0)), unit: '万元', label: '转二次销售金额' },
    { icon: 'pie-chart', color: 'orange', value: renewal + '%', label: '客户续费率' },
    { icon: 'thumbs-up', color: 'cyan', value: d.avgSat, label: '客户满意度' }
  ];
  return `<div class="stat-grid svc-stats">${items.map(s => `<div class="stat-cell">
    <div class="stat-icon ${s.color}">${icon(s.icon, 19)}</div>
    <div class="stat-body"><div class="stat-value">${s.value}${s.unit ? `<span class="unit">${s.unit}</span>` : ''}</div><div class="stat-label">${s.label}</div></div>
  </div>`).join('')}</div>`;
}

function secondContractTable(filter = 'all') {
  const d = data();
  const rows = d.secondContracts.filter(c => filter === 'all' || (filter === '增值' ? num(c.amount) >= 1000000 : num(c.amount) < 1000000));
  return `<div class="table-wrap"><table class="data-table svc-table">
    <colgroup><col style="width:130px"><col style="width:160px"><col><col><col style="width:80px"><col style="width:112px"></colgroup>
    <thead><tr><th>客服人员</th><th>合同编号</th><th>合同名称</th><th>客户名称</th><th>合同类型</th><th style="text-align:right">合同金额</th></tr></thead>
    <tbody>${rows.map(c => `<tr data-contract-go="${c.id}">
      <td><div class="cell-user">${UI.avatar(c.owner || '--', 'sm')}<span>${UI.esc(c.owner || '--')}</span></div></td>
      <td class="mono text-2 f12">${UI.esc(c.code)}</td>
      <td class="cell-title-link"><span class="ellipsis" style="display:block;max-width:200px">${UI.esc(c.name)}</span></td>
      <td class="ellipsis" title="${UI.esc(c.customerName || '')}">${UI.esc(c.customerName || '--')}</td>
      <td>${UI.tag(num(c.amount) >= 1000000 ? '增值' : '常规', num(c.amount) >= 1000000 ? 'orange' : 'blue')}</td>
      <td class="cell-money">${money(c.amount)}</td>
    </tr>`).join('') || `<tr><td colspan="6">${UI.empty('暂无服务合同')}</td></tr>`}</tbody></table></div>`;
}

function coverageTable() {
  const d = data();
  return `<div class="table-wrap"><table class="data-table svc-table">
    <colgroup><col style="width:150px"><col style="width:110px"><col style="width:140px"><col><col style="width:170px"></colgroup>
    <thead><tr><th>客户经理</th><th style="text-align:right">客户数量</th><th style="text-align:right">近七天联系数</th><th>最近一次联系</th><th>客户覆盖率</th></tr></thead>
    <tbody>${d.coverage.map(r => `<tr data-coverage-go="${r.manager}">
      <td><div class="cell-user">${UI.avatar(r.manager, 'sm')}<span>${UI.esc(r.manager)}</span></div></td>
      <td class="cell-money">${r.customers}</td>
      <td class="cell-money">${r.week}</td>
      <td class="mono text-2">${UI.esc(r.last || '--')}</td>
      <td><div class="svc-coverage">${UI.progress(r.rate, r.rate >= 50 ? 'green' : r.rate >= 35 ? '' : 'orange')}<span class="svc-rate ${r.rate < 40 ? 'warn' : ''}">${r.rate}%</span></div></td>
    </tr>`).join('') || `<tr><td colspan="5">${UI.empty('暂无客户联系数据')}</td></tr>`}</tbody></table></div>`;
}

function ticketTable(filter = 'all') {
  const d = data();
  const rows = d.tickets.filter(t => filter === 'all' || (filter === '处理中' ? ['待受理', '处理中'].includes(t.status) : t.status === '已关闭')).slice(0, 6);
  return `<div class="table-wrap"><table class="data-table svc-table">
    <colgroup><col><col style="width:150px"><col style="width:100px"><col style="width:96px"><col style="width:96px"><col style="width:70px"><col style="width:110px"></colgroup>
    <thead><tr><th>工单标题</th><th>工单号</th><th>接收人</th><th>创建时间</th><th>更新时间</th><th>优先级</th><th>工单状态</th></tr></thead>
    <tbody>${rows.map(t => `<tr data-ticket-go="${t.id}">
      <td class="cell-title-link"><span class="ellipsis" style="display:block;max-width:190px">${UI.esc(t.title)}</span></td>
      <td class="mono text-2 f12">${UI.esc(t.code)}</td>
      <td>${UI.esc(t.assignee || '未分配')}</td>
      <td class="mono text-2">${d10(t.createdAt)}</td>
      <td class="mono text-2">${d10(t.updatedAt || t.responseAt || t.createdAt)}</td>
      <td>${UI.tag(t.priority, PRIORITY_TONE[t.priority])}</td>
      <td>${UI.tag(t.status, STATUS_TONE[t.status])}</td>
    </tr>`).join('') || `<tr><td colspan="7">${UI.empty('暂无服务工单')}</td></tr>`}</tbody></table></div>`;
}

function strategicTable() {
  const d = data();
  return `<div class="table-wrap"><table class="data-table svc-table">
    <colgroup><col><col style="width:96px"><col style="width:96px"><col style="width:110px"><col style="width:100px"></colgroup>
    <thead><tr><th>客户名称</th><th>客户经理</th><th>服务工单数</th><th>合同金额（元）</th><th style="text-align:right">客户满意度</th></tr></thead>
    <tbody>${d.strategic.map(c => {
      const tks = d.tickets.filter(t => t.customerId === c.id);
      const sats = tks.filter(t => t.satisfaction);
      const score = sats.length ? (sats.reduce((s, t) => s + num(t.satisfaction.score), 0) / sats.length) : 5;
      const amount = d.contracts.filter(x => x.customerId === c.id).reduce((s, x) => s + num(x.amount), 0);
      return `<tr data-customer-go="${c.id}">
        <td class="cell-title-link"><span class="ellipsis" style="display:block;max-width:240px">${UI.esc(c.name)}</span></td>
        <td>${UI.esc(c.manager || '--')}</td>
        <td class="cell-money">${tks.length}</td>
        <td class="cell-money">${money(amount)}</td>
        <td class="cell-money"><span class="svc-score">${icon('star', 13)}${score.toFixed(2)}</span></td>
      </tr>`;
    }).join('') || `<tr><td colspan="5">${UI.empty('暂无战略客户')}</td></tr>`}</tbody></table></div>`;
}

function remindCard() {
  const d = data();
  const groups = [
    {
      type: '合同履约提醒', count: d.riskContracts.length,
      items: d.riskContracts.slice(0, 3).map(c => `${c.customerName || c.customer} · ${c.name} 回款不足 50%`)
    },
    {
      type: 'SLA 超时工单', count: d.slaTickets.length,
      items: d.slaTickets.slice(0, 3).map(t => `${t.customerName || '--'} · ${t.title}（优先级 ${t.priority}）`)
    },
    {
      type: '客户投诉提醒', count: d.complaintTickets.length,
      items: d.complaintTickets.slice(0, 3).map(t => `${t.customerName || '--'} · ${t.title}`)
    }
  ];
  const total = groups.reduce((s, g) => s + g.count, 0);
  return `<section class="card svc-remind-card">
    <div class="card-head"><div class="card-title">客户提醒</div><div class="card-extra">${UI.refreshIcon()}<span class="more-link" data-go-route="/service/tickets">MORE ${icon('chevron-right', 12)}</span></div></div>
    <div class="svc-remind-top">
      <span class="svc-remind-icon">${icon('triangle-alert', 20)}</span>
      <div class="svc-remind-copy"><div class="svc-remind-title">客户提醒</div><div class="svc-remind-sub">当前存在客户提醒与服务风险</div></div>
      <span class="svc-remind-count">${total}</span>
    </div>
    <div class="svc-remind-groups">${groups.map(g => `<div class="svc-remind-group">
      <div class="svc-remind-group-head"><span>${g.type}</span><span class="tag tag-red">${g.count}</span></div>
      ${g.items.map(t => `<div class="svc-remind-item"><i class="svc-remind-dot"></i><span class="ellipsis" style="flex:1">${UI.esc(t)}</span><span class="svc-remind-link" data-go-tickets>跟进</span></div>`).join('') || '<div class="svc-remind-item"><span class="text-3">暂无</span></div>'}
    </div>`).join('')}</div>
  </section>`;
}

function starCard() {
  const d = data();
  const top = d.star.slice(0, 6);
  const podium = [{ p: top[1], r: 2 }, { p: top[0], r: 1 }, { p: top[2], r: 3 }].filter(x => x.p);
  return `<section class="card">
    <div class="card-head"><div class="card-title">服务之星</div><div class="card-extra">${UI.refreshIcon()}<span class="more-link" data-go-route="/service/tickets">MORE ${icon('chevron-right', 12)}</span></div></div>
    <div class="ranking">
      <div class="podium">${podium.map(x => `<div class="podium-item podium-${x.r}" data-go-tickets>
        <div class="podium-avatar">${UI.avatar(x.p.name, 'lg')}<span class="podium-medal">${x.r}</span></div>
        <div class="podium-base"><div class="podium-name">${UI.esc(x.p.name)}</div><div class="podium-val">${x.p.closed} 单已办结</div></div>
      </div>`).join('')}</div>
      <div class="rank-table">${top.slice(3).map((p, i) => `<div class="rank-row" data-go-tickets><span class="rank-no">${i + 4}</span><span class="rank-name">${UI.esc(p.name)}</span><span class="rank-val">${p.closed} 单</span></div>`).join('')}</div>
    </div>
  </section>`;
}

function templateCard() {
  const docs = Biz.all('knowledgeDocs').filter(d => ['合同模板', '制度流程'].includes(d.category)).slice(0, 5);
  return `<section class="card">
    <div class="card-head"><div class="card-title">二次销售合同模板</div><div class="card-extra">${UI.refreshIcon()}<span class="more-link" data-go-route="/knowledge">MORE ${icon('chevron-right', 12)}</span></div></div>
    <div class="doc-list plain-list">${docs.map(d => `<div class="list-item pointer" data-doc-go>
      <div class="li-title">${UI.esc(d.title)}</div><div class="li-date">${String(d.updatedAt || d.createdAt || '').slice(5, 10)}</div>
    </div>`).join('') || `<div class="empty-state" style="padding:16px 0"><div class="empty-title">暂无合同模板</div></div>`}</div>
  </section>`;
}

/* ---------------- 图表 ---------------- */
function renderCharts() {
  const d = data();
  const months = [];
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const dt = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push({ key: `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`, label: `${dt.getMonth() + 1}月` });
  }
  C.render('svcTrend', C.line({
    categories: months.map(m => m.label),
    series: [
      { name: '收单量', data: months.map(m => d.tickets.filter(t => String(t.createdAt || '').slice(0, 7) === m.key).length), color: '#2f7fe0' },
      { name: '关单量', data: months.map(m => d.tickets.filter(t => t.status === '已关闭' && String(t.closedAt || t.updatedAt || '').slice(0, 7) === m.key).length), color: '#22b573' }
    ], showLegend: false
  }));
  const dist = [1, 2, 3, 4, 5].map(score => ({ name: score + ' 分', value: d.tickets.filter(t => t.satisfaction && num(t.satisfaction.score) === score).length }));
  C.render('svcSat', C.donut({
    data: dist.filter(x => x.value > 0),
    centerText: d.avgSat, centerSub: '平均满意度',
    radius: ['52%', '74%'], showLegend: true, legendRight: false
  }));
}

/* ---------------- 弹窗 ---------------- */
function openCoverage(ctx, manager) {
  const c = data().coverage.find(x => x.manager === manager);
  if (!c) return;
  ctx.modal({
    title: '客户联系覆盖率 · ' + manager, size: 'sm',
    body: `<div class="detail-list">${[['客户经理', c.manager], ['客户数量', c.customers + ' 家'], ['近七天联系数', c.week + ' 家'], ['最近一次联系', c.last || '--'], ['客户覆盖率', c.rate + '%']].map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${UI.esc(v)}</b></div>`).join('')}</div>
      <div class="svc-detail-progress"><div class="row-gap"><span class="text-3 f12">覆盖率</span><span class="spacer"></span><b class="mono">${c.rate}%</b></div>${UI.progress(c.rate, c.rate >= 50 ? 'green' : '')}</div>`,
    foot: `<button class="btn" data-close>关闭</button><button class="btn btn-primary" data-go>查看客户中心</button>`,
    onMount(el, close) { el.querySelector('[data-go]').addEventListener('click', () => { close(); navigate('/crm/customers'); }); }
  });
}

/* ---------------- 页面 ---------------- */
export default {
  render() {
    const me = Biz.currentUser();
    return `<div class="page portal-page service-page">
      <div class="grid-main-side wide-side">
        <div class="portal-stack">
          <div class="portal-banner service">
            <div class="banner-copy">
              <div class="banner-eyebrow">CUSTOMER SERVICE OPERATION</div>
              <div class="banner-title">数字化的客户服务</div>
              <div class="banner-desc">服务受理 · 工单闭环 · 客户关怀 · 满意度经营，构建全生命周期客户服务体系</div>
            </div>
            <div class="banner-art">
              <div class="art-ring"></div>
              ${icon('headset', 92, 'art-icon-big')}
              <div class="art-chips">
                <span class="art-chip">${data().monthTickets.length} 本月收单</span>
                <span class="art-chip">${data().avgSat} 客户满意度</span>
                <span class="art-chip">${data().slaTickets.length} 项 SLA 超时</span>
              </div>
            </div>
          </div>

          <section class="card">
            <div class="widget-head-tabs">
              <div class="card-title">二次销售合同</div>
              <div class="tabs" id="svcContractTabs">
                <div class="tab active" data-svc-contract-tab="all">全部合同<span class="tab-count">${data().secondContracts.length}</span></div>
                <div class="tab" data-svc-contract-tab="常规">常规</div>
                <div class="tab" data-svc-contract-tab="增值">增值</div>
              </div>
              <div class="card-extra">${UI.refreshIcon()}<span class="more-link" data-go-route="/contracts">MORE ${icon('chevron-right', 12)}</span></div>
            </div>
            <div id="svcContractWrap">${secondContractTable('all')}</div>
          </section>

          <section class="card">
            <div class="card-head"><div class="card-title">客户联系覆盖率</div><div class="card-extra">${UI.refreshIcon()}<span class="more-link" data-go-route="/crm/customers">MORE ${icon('chevron-right', 12)}</span></div></div>
            <div id="svcCoverageWrap">${coverageTable()}</div>
          </section>

          <section class="card">
            <div class="widget-head-tabs">
              <div class="card-title">服务工单</div>
              <div class="tabs" id="svcOrderTabs">
                <div class="tab active" data-svc-order-tab="all">全部工单<span class="tab-count">${data().tickets.length}</span></div>
                <div class="tab" data-svc-order-tab="处理中">处理中<span class="tab-count">${data().tickets.filter(t => ['待受理', '处理中'].includes(t.status)).length}</span></div>
                <div class="tab" data-svc-order-tab="已关闭">已关闭<span class="tab-count">${data().closed.length}</span></div>
              </div>
              <div class="card-extra">${UI.refreshIcon()}<span class="more-link" data-go-route="/service/tickets">MORE ${icon('chevron-right', 12)}</span></div>
            </div>
            <div id="svcOrderWrap">${ticketTable('all')}</div>
          </section>

          <section class="card">
            <div class="card-head"><div class="card-title">战略客户服务</div><div class="card-extra">${UI.refreshIcon()}<span class="more-link" data-go-route="/crm/customers">MORE ${icon('chevron-right', 12)}</span></div></div>
            <div id="svcStrategicWrap">${strategicTable()}</div>
          </section>

          <div class="grid-2">
            <section class="card">
              <div class="card-head"><div class="card-title">工单处理趋势</div><div class="card-extra"><span class="chart-legend"><span class="legend-item"><i style="background:#2f7fe0"></i>收单量</span><span class="legend-item"><i style="background:#22b573"></i>关单量</span></span></div></div>
              <div class="card-body tight"><div class="chart sm" data-echart="svcTrend"></div></div>
            </section>
            <section class="card">
              <div class="card-head"><div class="card-title">客户满意度分布</div><div class="card-extra"><span class="tag tag-green">平均 ${data().avgSat} 分</span></div></div>
              <div class="card-body tight"><div class="chart sm" data-echart="svcSat"></div></div>
            </section>
          </div>
        </div>

        <div class="portal-stack">
          <section class="portal-profile-card">
            <div class="portal-profile-hero">
              ${UI.avatar(me.name, 'lg')}
              <div>
                <div class="profile-name-lg">${UI.esc(me.name)}</div>
                <div class="profile-role">${UI.esc(me.dept)} | ${UI.esc(me.role)}</div>
                <div class="profile-dept">客户服务 · 工单与满意度实时同步</div>
              </div>
              <span class="profile-badge">${icon('headset', 54)}</span>
            </div>
          </section>

          <section class="card"><div class="card-body flush">${statsHTML()}</div></section>
          ${remindCard()}
          ${starCard()}
          ${templateCard()}
        </div>
      </div>
    </div>`;
  },

  mount(ctx) {
    const root = document.querySelector('.service-page');
    if (!root) return;
    root.querySelectorAll('[data-svc-contract-tab]').forEach(tab => tab.addEventListener('click', () => {
      root.querySelectorAll('[data-svc-contract-tab]').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      root.querySelector('#svcContractWrap').innerHTML = secondContractTable(tab.dataset.svcContractTab);
    }));
    root.querySelectorAll('[data-svc-order-tab]').forEach(tab => tab.addEventListener('click', () => {
      root.querySelectorAll('[data-svc-order-tab]').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      root.querySelector('#svcOrderWrap').innerHTML = ticketTable(tab.dataset.svcOrderTab);
    }));
    UI.delegate(root, 'click', '[data-contract-go]', (e, el) => navigate('/contracts?focus=' + el.dataset.contractGo));
    UI.delegate(root, 'click', '[data-ticket-go]', (e, el) => navigate('/service/tickets?focus=' + el.dataset.ticketGo));
    UI.delegate(root, 'click', '[data-customer-go]', (e, el) => navigate('/crm/customers?focus=' + el.dataset.customerGo));
    UI.delegate(root, 'click', '[data-coverage-go]', (e, el) => openCoverage(ctx, el.dataset.coverageGo));
    UI.delegate(root, 'click', '[data-go-route]', (e, el) => navigate(el.dataset.goRoute));
    UI.delegate(root, 'click', '[data-go-tickets]', () => navigate('/service/tickets'));
    UI.delegate(root, 'click', '[data-doc-go]', () => navigate('/knowledge'));
    UI.delegate(root, 'click', '[data-refresh]', () => {
      ctx.toast('已刷新客服门户实时数据');
      renderCharts();
    });
    renderCharts();
  },

  manualTabs: true
};
