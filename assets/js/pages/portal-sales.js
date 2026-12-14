/* ============================================================
   中建数智平台 · 销售门户（Biz 实时数据版）
   所有 KPI / 表格 / 图表 / 待办 / 排行榜均由业务中台实时计算
   ============================================================ */
import { icon } from '../core/icons.js';
import * as UI from '../core/ui.js';
import * as C from '../core/charts.js';
import { navigate } from '../core/router.js';
import { Biz } from '../core/biz.js';

const num = (n) => Number(n || 0);
const money = (n) => num(n).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const wan = (n) => (num(n) / 10000).toLocaleString('zh-CN', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const d10 = (v) => (v ? String(v).slice(0, 10) : '--');
const fmtMD = (v) => { const s = String(v || ''); return s.length >= 16 ? s.slice(5, 16).replace('T', ' ') : (s ? s.slice(5, 10) : '--'); };
const todayISO = () => new Date().toISOString();
const currentMonth = () => new Date().toISOString().slice(0, 7);
const daysSince = (v) => {
  if (!v) return 999;
  const d = new Date(String(v).replace(/-/g, '/'));
  if (isNaN(d.getTime())) return 999;
  return Math.max(0, Math.floor((Date.now() - d.getTime()) / 86400000));
};
const STATUS_TONE = { '执行中': 'green', '履约中': 'green', '草稿': 'gray', '未激活': 'gray', '审批中': 'blue', '已归档': 'gray' };
const levelTone = (l) => (l === 'A' ? 'green' : l === 'B' ? 'blue' : 'gray');

/* ---------------- 数据聚合 ---------------- */
function data() {
  const contracts = Biz.all('contracts');
  const opps = Biz.all('opportunities');
  const customers = Biz.all('customers');
  const tickets = Biz.all('tickets');
  const month = currentMonth();
  const monthContracts = contracts.filter(c => String(c.signDate || c.createdAt || '').slice(0, 7) === month);
  const salesContracts = contracts.filter(c => c.type === '销售合同' || !c.type);
  const myTasks = Biz.myTasks('todo');
  return {
    contracts, salesContracts, opps, customers, tickets, myTasks,
    contractTotal: contracts.reduce((s, c) => s + num(c.amount), 0),
    receivedTotal: contracts.reduce((s, c) => s + num(c.received), 0),
    invoicedTotal: contracts.reduce((s, c) => s + num(c.invoiced), 0),
    monthContractAmount: monthContracts.reduce((s, c) => s + num(c.amount), 0),
    monthContractCount: monthContracts.length,
    oppTotal: opps.reduce((s, o) => s + num(o.amount), 0),
    winCount: opps.filter(o => o.stage === '赢单').length,
    activeOpps: opps.filter(o => !['赢单', '输单'].includes(o.stage)),
    complaintCount: tickets.filter(t => t.type === '投诉' && t.status !== '已关闭').length,
    followCustomers: customers.slice().sort((a, b) => daysSince(b.lastFollowAt || b.lastContact) - daysSince(a.lastFollowAt || a.lastContact)).slice(0, 4),
    rank: (() => {
      const map = {};
      contracts.forEach(c => { map[c.owner] = (map[c.owner] || 0) + num(c.amount); });
      return Object.keys(map).map(name => ({ name, value: +(map[name] / 10000).toFixed(1) })).sort((a, b) => b.value - a.value);
    })()
  };
}

/* ---------------- 片段 ---------------- */
function statRows() {
  const d = data();
  const items = [
    { icon: 'file-pen-line', title: '合同签约', value: wan(d.contractTotal), unit: '万元', label: '合同签约总额' },
    { value: String(d.monthContractCount), label: '本月新增合同' },
    { icon: 'trending-up', title: '客户商机', value: String(d.opps.length), label: '商机总量' },
    { value: wan(d.oppTotal), unit: '万元', label: '商机预计金额' },
    { icon: 'users', title: '客户情况', value: String(d.customers.length), label: '客户主数据' },
    { value: String(d.customers.filter(c => daysSince(c.lastFollowAt || c.lastContact) > 7).length), label: '待跟进客户' }
  ];
  return `<div class="portal-stat-rows">${items.map(it => `<div class="psr ${it.title ? 'has-title' : ''}" ${it.key ? `data-stat="${it.key}"` : ''}>
    <div class="psr-title">${it.title ? `${icon(it.icon, 13)}<span>${it.title}</span>` : ''}</div>
    <div class="psr-val">${it.value}${it.unit ? `<span class="psr-unit">${it.unit}</span>` : ''}</div>
    <div class="psr-label">${it.label}</div>
  </div>`).join('')}</div>`;
}

function followCards() {
  const d = data();
  return d.followCustomers.map(c => {
    const days = daysSince(c.lastFollowAt || c.lastContact);
    const oppCount = d.opps.filter(o => o.customerId === c.id).length;
    return `<div class="follow-card ${c.level === 'A' ? 'a-level' : 'b-level'} pointer" data-follow-customer="${c.id}">
      <div class="fc-head"><span class="fc-name">${UI.esc(c.name)}</span><span class="fc-flag">${UI.tag(c.level + ' 类客户', levelTone(c.level))}</span></div>
      <div class="fc-body">
        <span class="fc-status">客户状态：<b>${UI.esc(c.status || '--')}（${c.level}类）</b></span>
        <span class="fc-addr" title="${UI.esc(c.address || '')}">地址：${UI.esc(c.address || '--')}</span>
        <span class="fc-chip">联系记录 <b>${(c.followUps || []).length}</b></span>
        <span class="fc-chip">销售商机 <b>${oppCount}</b></span>
        <span class="fc-warn">${days > 300 ? '长期未联系' : `${days} 天未联系`}</span>
      </div>
    </div>`;
  }).join('') || UI.empty('暂无客户数据', '可前往客户中心创建客户');
}

function flowList(category) {
  const tasks = Biz.myTasks('todo').filter(t => t.category === category);
  return `<div class="flow-list">${tasks.map(t => `<div class="flow-row" data-task-go="${t.id}">
      <span class="flow-dot"></span>
      <span class="flow-title" title="${UI.esc(t.title)}">${UI.esc(t.title)}</span>
      <span class="flow-meta">${UI.esc(t.initiator || '--')}</span>
      <span class="flow-date">${fmtMD(t.createdAt)}</span>
    </div>`).join('') || `<div class="empty-state" style="padding:22px 0"><div class="empty-title">暂无「${category}」待办</div><div class="empty-desc">可在流程中心查看全部流程</div></div>`}</div>`;
}

function contractTable(filterVal = 'all') {
  const d = data();
  const rows = d.salesContracts.filter(c => filterVal === 'all' || c.status === filterVal);
  return `<div class="table-wrap"><table class="data-table">
    <thead><tr>
      <th style="width:17%">合同编号</th><th>合同名称</th><th style="width:16%">客户名称</th>
      <th style="width:11%;text-align:right">合同金额</th><th style="width:10%">签订日期</th><th style="width:9%">客户经理</th><th style="width:9%">合同状态</th>
    </tr></thead>
    <tbody>${rows.map(c => `<tr data-contract-go="${c.id}">
      <td class="mono text-2" style="font-size:12px;white-space:nowrap">${UI.esc(c.code)}</td>
      <td class="cell-title-link" title="${UI.esc(c.name)}"><span class="ellipsis" style="display:block;max-width:290px">${UI.esc(c.name)}</span></td>
      <td class="ellipsis" title="${UI.esc(c.customerName || '')}">${UI.esc(c.customerName || c.customer || '--')}</td>
      <td class="mono" style="text-align:right">${money(c.amount)}</td>
      <td class="mono text-2">${d10(c.signDate)}</td>
      <td>${UI.esc(c.owner || c.manager || '--')}</td>
      <td>${UI.tag(c.status, STATUS_TONE[c.status] || 'gray')}</td>
    </tr>`).join('') || `<tr><td colspan="7">${UI.empty('暂无销售合同', '可在合同中心创建或由报价单转入')}</td></tr>`}</tbody></table></div>`;
}

const DOC_TABS = [
  { key: '解决方案', label: '解决方案' },
  { key: '白皮书', label: '白皮书' },
  { key: '项目案例', label: '项目案例' },
  { key: '合同模板', label: '合同模板' }
];
function docList(key = '解决方案') {
  const docs = Biz.all('knowledgeDocs').filter(d => d.category === key);
  return `<div class="doc-list plain-list">${docs.map(d => `<div class="list-item pointer" data-doc-go="${d.id}">
    <div class="doc-ico">${icon('file-text', 15)}</div>
    <div style="flex:1;min-width:0"><div class="li-title">${UI.esc(d.title)}</div></div>
    <div class="li-date">${UI.fmtDate(d.updatedAt || d.createdAt, 'MM-DD')}</div>
  </div>`).join('') || `<div class="empty-state" style="padding:18px 0"><div class="empty-title">暂无「${key}」文档</div></div>`}</div>`;
}

function quickGrid() {
  const items = [
    { n: '我的客户', i: 'users', c: '' , r: '/crm/customers' },
    { n: '客户中心', i: 'search', c: 'teal', r: '/crm/customers' },
    { n: '商机管道', i: 'target', c: 'orange', r: '/crm/opportunities' },
    { n: '报价管理', i: 'file-text', c: 'purple', r: '/crm/quotes' },
    { n: '合同中心', i: 'file-pen-line', c: 'teal', r: '/contracts' },
    { n: '服务工单', i: 'headset', c: 'orange', r: '/service/tickets' },
    { n: '流程中心', i: 'git-branch', c: 'purple', r: '/workflow' },
    { n: '统计报表', i: 'bar-chart-3', c: '', r: '/reports' }
  ];
  return `<div class="quick-grid">${items.map(q => `<div class="quick-item" data-go-route="${q.r}"><div class="qi-icon ${q.c}">${icon(q.i, 18)}</div><span>${q.n}</span></div>`).join('')}</div>`;
}

function rankingBox() {
  const d = data();
  const top = d.rank.slice(0, 6);
  const podium = [top[1], top[0], top[2]].filter(Boolean);
  const rankClass = (i) => (podium[i] === top[0] ? 1 : i === 0 ? 2 : 3);
  return `<div class="podium">${podium.map((p, i) => `<div class="podium-item podium-${rankClass(i)}" data-rank-go>
      <div class="podium-avatar">${UI.avatar(p.name, 'lg')}<span class="podium-medal">${rankClass(i)}</span></div>
      <div class="podium-base"><div class="podium-name">${UI.esc(p.name)}</div><div class="podium-val">${p.value}万</div></div>
    </div>`).join('')}</div>
    <div class="rank-head"><span class="rh-no">排名</span><span class="rh-name">排行对象</span><span class="rh-val">签约金额</span></div>
    ${top.slice(3).map((p, i) => `<div class="rank-row" data-rank-go><span class="rank-no">${i + 4}</span><span class="rank-name">${UI.esc(p.name)}</span><span class="rank-val">${p.value}万</span></div>`).join('')}`;
}

/* ---------------- 图表 ---------------- */
function renderCharts() {
  const d = data();
  const stageOrder = ['初步接触', '需求确认', '方案报价', '商务谈判', '赢单'];
  C.render('salesFunnel', C.funnel({
    data: stageOrder.map(s => ({ name: s, value: d.opps.filter(o => o.stage === s).length })).filter(x => x.value > 0)
  }));
  const months = [];
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const dt = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push({ key: `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`, label: `${dt.getMonth() + 1}月` });
  }
  const contractSeries = months.map(m => +(d.contracts.filter(c => String(c.signDate || '').slice(0, 7) === m.key).reduce((s, c) => s + num(c.amount), 0) / 10000).toFixed(1));
  const receivedSeries = months.map(m => +(d.contracts.filter(c => String(c.signDate || '').slice(0, 7) === m.key).reduce((s, c) => s + num(c.received), 0) / 10000).toFixed(1));
  C.render('salesTrend', C.line({
    categories: months.map(m => m.label),
    series: [
      { name: '签约金额', data: contractSeries },
      { name: '回款金额', data: receivedSeries, color: '#23b7e5' }
    ], showLegend: false
  }));
}

/* ---------------- 弹窗：流程 / 合同 / 文档 ---------------- */
function openTask(ctx, taskId) { navigate('/workflow/task/' + taskId); }

function openContract(ctx, id) {
  const c = Biz.get('contracts', id);
  if (!c) return;
  const paidRate = c.amount ? Math.round(num(c.received) / num(c.amount) * 100) : 0;
  ctx.modal({
    title: '销售合同详情', size: 'lg',
    body: `<div class="detail-list">
      ${[['合同名称', UI.esc(c.name)], ['合同编号', c.code], ['客户名称', UI.esc(c.customerName || c.customer || '--')], ['合同金额', money(c.amount) + ' 元'], ['签订日期', d10(c.signDate)], ['客户经理', UI.esc(c.owner || '--')], ['已收款', money(c.received) + ' 元'], ['已开票', money(c.invoiced) + ' 元'], ['合同状态', UI.tag(c.status, STATUS_TONE[c.status] || 'gray')], ['关联项目', UI.esc(c.projectName || '--')]].map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${v}</b></div>`).join('')}
    </div><div class="divider"></div><div class="f12 text-3 mb8">回款进度</div>${UI.progressRow(paidRate, paidRate >= 80 ? 'green' : paidRate >= 40 ? 'orange' : '')}`,
    foot: `<button class="btn" data-close>关闭</button><button class="btn btn-primary" data-go-contract>进入合同中心</button>`,
    onMount(el, close) { el.querySelector('[data-go-contract]').addEventListener('click', () => { close(); navigate('/contracts?focus=' + c.id); }); }
  });
}

function openDoc(ctx, id) {
  const doc = Biz.get('knowledgeDocs', id);
  if (!doc) return;
  ctx.modal({
    title: doc.title, size: 'lg',
    body: `<div class="article-body"><p>${UI.esc(doc.summary || '')}</p><p>${UI.esc(String(doc.content || '').replace(/\n/g, '</p><p>'))}</p>
      <div class="notice-bar mt8">${icon('info', 14)}分类：${UI.esc(doc.category)} · 作者：${UI.esc(doc.author)} · 浏览 ${num(doc.views)} 次 · 版本 ${UI.esc(doc.version || 'V1.0')}</div></div>`,
    foot: `<button class="btn" data-close>关闭</button><button class="btn btn-primary" data-go-knowledge>进入知识文档</button>`,
    onMount(el, close) { el.querySelector('[data-go-knowledge]').addEventListener('click', () => { close(); navigate('/knowledge'); }); }
  });
}

/* ---------------- 页面 ---------------- */
export default {
  render(ctx) {
    const d = data();
    const me = Biz.currentUser();
    const flowCats = [
      { key: '合同审批', label: '合同审批' },
      { key: '销售审批', label: '报价审批' },
      { key: '市场审批', label: '市场报备' }
    ];
    return `<div class="page portal-page sales-page">
      <div class="grid-main-side wide-side">
        <div class="portal-stack">
          <div class="portal-banner sales">
            <div class="banner-copy">
              <div class="banner-eyebrow">SALES OPERATION</div>
              <div class="banner-title">数字化的销售管理</div>
              <div class="banner-desc">客户经营 · 商机推进 · 报价审批 · 合同签约，数据实时驱动销售全流程</div>
            </div>
            <div class="banner-art">
              <div class="art-ring"></div>
              ${icon('trending-up', 92, 'art-icon-big')}
              <div class="art-chips">
                <span class="art-chip">${wan(d.contractTotal)} 万元合同签约</span>
                <span class="art-chip">${d.opps.length} 个在管商机</span>
                <span class="art-chip">${d.myTasks.length} 条我的待办</span>
              </div>
            </div>
          </div>

          <section class="card">
            <div class="card-head">
              <div class="card-title">重点客户跟进</div>
              <div class="card-extra">${UI.refreshIcon()}<span class="more-link" data-go-route="/crm/customers">MORE ${icon('chevron-right', 12)}</span></div>
            </div>
            <div class="card-body follow-body">${followCards()}</div>
          </section>

          <section class="card">
            <div class="widget-head-tabs">
              <div class="card-title">流程待办</div>
              <div class="tabs" id="salesFlowTabs">
                ${flowCats.map((t, i) => `<div class="tab ${i === 0 ? 'active' : ''}" data-flow-tab="${t.key}">${t.label}<span class="tab-count">${d.myTasks.filter(x => x.category === t.key).length}</span></div>`).join('')}
              </div>
              <div class="card-extra">${UI.refreshIcon()}<span class="more-link" data-go-route="/workflow">MORE ${icon('chevron-right', 12)}</span></div>
            </div>
            <div id="salesFlowBox">${flowList('合同审批')}</div>
          </section>

          <section class="card">
            <div class="card-head">
              <div class="card-title">销售合同列表</div>
              <div class="card-extra">
                <select class="select sr-filter" data-contract-filter>
                  <option value="all">全部状态</option>
                  <option value="执行中">执行中</option>
                  <option value="草稿">草稿</option>
                  <option value="审批中">审批中</option>
                </select>
                ${UI.refreshIcon()}
                <span class="more-link" data-go-route="/contracts">MORE ${icon('chevron-right', 12)}</span>
              </div>
            </div>
            <div id="salesContractBox">${contractTable('all')}</div>
          </section>

          <section class="card">
            <div class="widget-head-tabs">
              <div class="card-title">文档中心</div>
              <div class="tabs" id="salesDocTabs">
                ${DOC_TABS.map((t, i) => `<div class="tab ${i === 0 ? 'active' : ''}" data-doc-tab="${t.key}">${t.label}</div>`).join('')}
              </div>
              <div class="card-extra">${UI.refreshIcon()}<span class="more-link" data-go-route="/knowledge">MORE ${icon('chevron-right', 12)}</span></div>
            </div>
            <div id="salesDocBox">${docList('解决方案')}</div>
          </section>

          <div class="grid-2">
            <section class="card">
              <div class="card-head"><div class="card-title">商机转化漏斗</div><div class="card-extra">${UI.refreshIcon()}<span class="tag tag-blue">实时</span></div></div>
              <div class="card-body tight"><div class="chart sm" data-echart="salesFunnel"></div></div>
            </section>
            <section class="card">
              <div class="card-head"><div class="card-title">签约回款趋势</div><div class="card-extra"><span class="chart-legend"><span class="legend-item"><i style="background:#2f7fe0"></i>签约金额(万元)</span><span class="legend-item"><i style="background:#23b7e5"></i>回款金额(万元)</span></span></div></div>
              <div class="card-body tight"><div class="chart sm" data-echart="salesTrend"></div></div>
            </section>
          </div>
        </div>

        <div class="portal-stack">
          <section class="portal-profile-card">
            <div class="portal-profile-hero">
              ${UI.avatar(me.name, 'lg')}
              <div>
                <div class="profile-name-lg">${UI.esc(me.name)}</div>
                <div class="profile-role">${UI.esc(me.dept)} | ${UI.esc(Biz.roles().includes(me.role) ? me.role : '业务经理')}</div>
                <div class="profile-dept">销售团队 · 数据实时同步业务中台</div>
              </div>
              <span class="profile-badge">${icon('bar-chart-3', 54)}</span>
            </div>
            ${statRows()}
          </section>

          <section class="card">
            <div class="card-head"><div class="card-title">常用功能</div><div class="card-extra">${UI.refreshIcon()}</div></div>
            ${quickGrid()}
          </section>

          <section class="card">
            <div class="card-head"><div class="card-title">签约排行榜</div><div class="card-extra">${UI.refreshIcon()}<span class="more-link" data-go-route="/contracts">MORE ${icon('chevron-right', 12)}</span></div></div>
            <div class="ranking">${rankingBox()}</div>
          </section>
        </div>
      </div>
    </div>`;
  },

  mount(ctx) {
    const root = document.querySelector('.sales-page');
    if (!root) return;
    root.querySelectorAll('[data-flow-tab]').forEach(tab => tab.addEventListener('click', () => {
      root.querySelectorAll('[data-flow-tab]').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      root.querySelector('#salesFlowBox').innerHTML = flowList(tab.dataset.flowTab);
    }));
    root.querySelectorAll('[data-doc-tab]').forEach(tab => tab.addEventListener('click', () => {
      root.querySelectorAll('[data-doc-tab]').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      root.querySelector('#salesDocBox').innerHTML = docList(tab.dataset.docTab);
    }));
    const filter = root.querySelector('[data-contract-filter]');
    if (filter) filter.addEventListener('change', () => {
      root.querySelector('#salesContractBox').innerHTML = contractTable(filter.value);
      ctx.toast('已按「' + filter.options[filter.selectedIndex].text + '」筛选合同');
    });
    UI.delegate(root, 'click', '[data-task-go]', (e, el) => openTask(ctx, el.dataset.taskGo));
    UI.delegate(root, 'click', '[data-contract-go]', (e, el) => openContract(ctx, el.dataset.contractGo));
    UI.delegate(root, 'click', '[data-doc-go]', (e, el) => openDoc(ctx, el.dataset.docGo));
    UI.delegate(root, 'click', '[data-follow-customer]', (e, el) => navigate('/crm/customers?focus=' + el.dataset.followCustomer));
    UI.delegate(root, 'click', '[data-go-route]', (e, el) => navigate(el.dataset.goRoute));
    UI.delegate(root, 'click', '[data-rank-go]', () => navigate('/contracts'));
    UI.delegate(root, 'click', '[data-stat]', () => navigate('/reports'));
    UI.delegate(root, 'click', '[data-refresh]', () => {
      ctx.toast('已刷新销售门户实时数据');
      renderCharts();
    });
    renderCharts();
  },

  manualTabs: true
};
