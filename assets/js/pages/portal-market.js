/* ============================================================
   中建数智平台 · 市场门户（Biz 实时数据版）
   市场线索 / 客户注册 / 满意度 / 报备流程 / 商机来源，全部来自业务中台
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
const currentMonth = () => new Date().toISOString().slice(0, 7);
const STAGE_TONE = { '初步接触': 'gray', '需求确认': 'cyan', '方案报价': 'blue', '商务谈判': 'purple', '赢单': 'green', '输单': 'red' };

function data() {
  const opps = Biz.all('opportunities');
  const customers = Biz.all('customers');
  const tickets = Biz.all('tickets');
  const month = currentMonth();
  const sources = {};
  opps.forEach(o => { sources[o.source || '其他'] = (sources[o.source || '其他'] || 0) + 1; });
  const satisfied = tickets.filter(t => t.satisfaction && t.satisfaction.score);
  const marketTasks = Biz.myTasks('todo').filter(t => t.category === '市场审批');
  const marketInstances = Biz.db.workflow.instances.filter(i => i.category === '市场审批').slice(0, 6);
  return {
    opps, customers, tickets, sources, marketTasks, marketInstances,
    newCustomers: customers.filter(c => String(c.createdAt || c.lastFollowAt || '').slice(0, 7) === month).length,
    oppTotal: opps.reduce((s, o) => s + num(o.amount), 0),
    winTotal: opps.filter(o => o.stage === '赢单').reduce((s, o) => s + num(o.amount), 0),
    convRate: customers.length ? Math.round(opps.filter(o => o.stage === '赢单').length / Math.max(1, opps.length) * 100) : 0,
    avgSat: satisfied.length ? (satisfied.reduce((s, t) => s + num(t.satisfaction.score), 0) / satisfied.length).toFixed(2) : '--',
    satisfied,
    recentCustomers: customers.slice().sort((a, b) => String(b.lastFollowAt || '').localeCompare(String(a.lastFollowAt || ''))).slice(0, 5)
  };
}

/* ---------------- 片段 ---------------- */
function leadTable(mode = 'all') {
  const d = data();
  let rows = d.opps;
  if (mode === 'converting') rows = rows.filter(o => ['方案报价', '商务谈判', '赢单'].includes(o.stage));
  rows = rows.slice().sort((a, b) => num(b.amount) - num(a.amount)).slice(0, 6);
  return `<div class="table-wrap"><table class="data-table">
    <thead><tr><th style="width:26%">商机名称</th><th style="width:18%">客户名称</th><th style="width:11%">来源</th><th style="width:10%">阶段</th><th style="width:14%;text-align:right">预计金额（元）</th><th style="width:9%">负责人</th></tr></thead>
    <tbody>${rows.map(o => `<tr data-lead-go="${o.id}">
      <td class="cell-title-link"><span class="ellipsis" style="display:block;max-width:230px">${UI.esc(o.name)}</span></td>
      <td class="ellipsis" title="${UI.esc(o.customerName || '')}">${UI.esc(o.customerName || '--')}</td>
      <td><span class="tag tag-gray">${UI.esc(o.source || '其他')}</span></td>
      <td>${UI.tag(o.stage, STAGE_TONE[o.stage])}</td>
      <td class="cell-money">${money(o.amount)}</td>
      <td>${UI.esc(o.owner || '--')}</td>
    </tr>`).join('') || `<tr><td colspan="6">${UI.empty('暂无商机线索', '前往商机管道创建商机')}</td></tr>`}</tbody></table></div>`;
}

function customerRegisterTable() {
  const d = data();
  return `<div class="table-wrap"><table class="data-table lite-table">
    <thead><tr><th>公司名称</th><th>来源</th><th>客户经理</th><th>最近跟进</th></tr></thead>
    <tbody>${d.recentCustomers.map(c => `<tr data-customer-go="${c.id}">
      <td class="cell-title-link"><span class="ellipsis" style="display:block;max-width:190px">${UI.esc(c.name)}</span></td>
      <td><span class="tag tag-blue">${UI.esc(c.source || '--')}</span></td>
      <td>${UI.esc(c.manager || '--')}</td>
      <td class="mono text-2">${d10(c.lastFollowAt || c.lastContact)}</td>
    </tr>`).join('') || `<tr><td colspan="4">${UI.empty('暂无客户注册')}</td></tr>`}</tbody></table></div>`;
}

function satisfactionTable() {
  const d = data();
  return `<div class="table-wrap"><table class="data-table lite-table">
    <thead><tr><th>客户名称</th><th>工单类型</th><th>满意度</th><th>评价时间</th></tr></thead>
    <tbody>${d.satisfied.slice(0, 5).map(t => `<tr data-ticket-go="${t.id}">
      <td class="cell-title-link"><span class="ellipsis" style="display:block;max-width:170px">${UI.esc(t.customerName || '--')}</span></td>
      <td>${UI.esc(t.type || '--')}</td>
      <td><span class="svc-score">${icon('star', 13)}${t.satisfaction.score}.0</span></td>
      <td class="mono text-2">${d10(t.satisfaction.time || t.updatedAt || t.createdAt)}</td>
    </tr>`).join('') || `<tr><td colspan="4">${UI.empty('暂无满意度评价')}</td></tr>`}</tbody></table></div>`;
}

function marketFlowList() {
  const d = data();
  return `<div class="flow-list">${d.marketInstances.map(i => `<div class="flow-row" data-instance-go>
      <span class="flow-dot"></span>
      <span class="flow-title" title="${UI.esc(i.title)}">${UI.esc(i.title)}</span>
      <span class="flow-meta">${UI.esc(i.initiator)}</span>
      <span class="flow-date">${i.status === 'approved' ? UI.tag('已办结', 'green') : i.status === 'rejected' ? UI.tag('已驳回', 'red') : UI.tag('审批中', 'blue')}</span>
    </div>`).join('') || `<div class="empty-state" style="padding:20px 0"><div class="empty-title">暂无市场审批流程</div></div>`}</div>`;
}

function statRows() {
  const d = data();
  const items = [
    { icon: 'users', title: '客户注册', value: String(d.customers.length), unit: '家', label: '客户主数据总量' },
    { value: String(d.newCustomers), label: '本月新增客户' },
    { icon: 'target', title: '市场线索', value: String(d.opps.length), unit: '条', label: '商机线索总量' },
    { value: wan(d.oppTotal), label: '线索预计金额（万元）' },
    { icon: 'trending-up', title: '线索转化', value: String(d.convRate), unit: '%', label: '线索赢单转化率' },
    { value: String(d.winTotal > 0 ? wan(d.winTotal) : 0), label: '赢单金额（万元）' }
  ];
  return `<div class="portal-stat-rows">${items.map(it => `<div class="psr ${it.title ? 'has-title' : ''}">
    <div class="psr-title">${it.title ? `${icon(it.icon, 13)}<span>${it.title}</span>` : ''}</div>
    <div class="psr-val">${it.value}${it.unit ? `<span class="psr-unit">${it.unit}</span>` : ''}</div>
    <div class="psr-label">${it.label}</div>
  </div>`).join('')}</div>`;
}

function quickGrid() {
  const items = [
    { n: '客户中心', i: 'users', c: '', r: '/crm/customers' },
    { n: '商机管道', i: 'target', c: 'teal', r: '/crm/opportunities' },
    { n: '报价管理', i: 'file-text', c: 'orange', r: '/crm/quotes' },
    { n: '合同中心', i: 'file-pen-line', c: 'purple', r: '/contracts' },
    { n: '工单中心', i: 'headset', c: 'teal', r: '/service/tickets' },
    { n: '流程中心', i: 'git-branch', c: 'orange', r: '/workflow' },
    { n: '知识文档', i: 'book-open', c: 'purple', r: '/knowledge' },
    { n: '数据报表', i: 'bar-chart-3', c: '', r: '/reports' }
  ];
  return `<div class="quick-grid">${items.map(q => `<div class="quick-item" data-go-route="${q.r}"><div class="qi-icon ${q.c}">${icon(q.i, 18)}</div><span>${q.n}</span></div>`).join('')}</div>`;
}

/* ---------------- 图表 ---------------- */
function renderCharts() {
  const d = data();
  const stages = ['初步接触', '需求确认', '方案报价', '商务谈判', '赢单'];
  C.render('marketFunnel', C.funnel({
    data: stages.map(s => ({ name: s, value: d.opps.filter(o => o.stage === s).length })).filter(x => x.value > 0)
  }));
  const sources = Object.keys(d.sources).map(k => ({ name: k, value: d.sources[k] }));
  C.render('marketSource', C.donut({
    data: sources, centerText: String(d.opps.length), centerSub: '线索总量',
    radius: ['52%', '76%'], showLegend: true, legendRight: false
  }));
  const barOpt = C.bar({
    categories: sources.map(s => s.name),
    series: [{ name: '线索数', data: sources.map(s => s.value), color: '#2f7fe0' }],
    showLegend: false
  });
  barOpt.yAxis = { ...barOpt.yAxis, minInterval: 1 };
  C.render('marketSourceBar', barOpt);
}

/* ---------------- 弹窗 ---------------- */
function openLead(ctx, id) {
  const o = Biz.get('opportunities', id);
  if (!o) return;
  ctx.modal({
    title: '市场线索详情', size: 'lg',
    body: `<div class="detail-list">${[
      ['商机名称', UI.esc(o.name)], ['关联客户', UI.esc(o.customerName || '--')], ['线索来源', UI.esc(o.source || '--')],
      ['当前阶段', UI.tag(o.stage, STAGE_TONE[o.stage])], ['预计金额', money(o.amount) + ' 元'], ['负责人', UI.esc(o.owner || '--')],
      ['预计成交', d10(o.expectedClose)], ['竞争对手', UI.esc(o.competitors || '--')]
    ].map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${v}</b></div>`).join('')}</div>
    <div class="notice-bar mt16">${icon('info', 14)}线索由市场活动/客户转介绍等渠道获取，可在商机管道中推进阶段并转化为合同。</div>`,
    foot: `<button class="btn" data-close>关闭</button><button class="btn btn-primary" data-go>进入商机管道</button>`,
    onMount(el, close) { el.querySelector('[data-go]').addEventListener('click', () => { close(); navigate('/crm/opportunities?focus=' + o.id); }); }
  });
}

/* ---------------- 页面 ---------------- */
export default {
  render() {
    const me = Biz.currentUser();
    return `<div class="page portal-page market-page">
      <div class="grid-main-side wide-side">
        <div class="portal-stack">
          <div class="portal-banner market">
            <div class="banner-copy">
              <div class="banner-eyebrow">MARKETING OPERATION</div>
              <div class="banner-title">数字化的市场管理</div>
              <div class="banner-desc">市场线索 · 客户注册 · 报备审批 · 满意度经营，让每一次市场触达都可度量</div>
            </div>
            <div class="banner-art">
              <div class="art-ring"></div>
              ${icon('store', 92, 'art-icon-big')}
              <div class="art-chips">
                <span class="art-chip">${data().opps.length} 条市场线索</span>
                <span class="art-chip">${data().customers.length} 家客户注册</span>
                <span class="art-chip">${data().marketTasks.length} 条市场待办</span>
              </div>
            </div>
          </div>

          <section class="card">
            <div class="widget-head-tabs">
              <div class="card-title">市场线索</div>
              <div class="tabs" id="marketLeadTabs">
                <div class="tab active" data-lead-tab="all">线索获取<span class="tab-count">${data().opps.length}</span></div>
                <div class="tab" data-lead-tab="converting">转化跟进<span class="tab-count">${data().opps.filter(o => ['方案报价', '商务谈判', '赢单'].includes(o.stage)).length}</span></div>
              </div>
              <div class="card-extra">${UI.refreshIcon()}<span class="more-link" data-go-route="/crm/opportunities">MORE ${icon('chevron-right', 12)}</span></div>
            </div>
            <div id="marketLeadBox">${leadTable('all')}</div>
          </section>

          <div class="grid-2">
            <section class="card">
              <div class="card-head"><div class="card-title">客户注册</div><div class="card-extra">${UI.refreshIcon()}<span class="more-link" data-go-route="/crm/customers">MORE ${icon('chevron-right', 12)}</span></div></div>
              ${customerRegisterTable()}
            </section>
            <section class="card">
              <div class="card-head"><div class="card-title">满意度调查</div><div class="card-extra">${UI.refreshIcon()}<span class="tag tag-green">平均 ${data().avgSat} 分</span></div></div>
              ${satisfactionTable()}
            </section>
          </div>

          <div class="grid-2">
            <section class="card">
              <div class="card-head"><div class="card-title">线索转化漏斗</div><div class="card-extra">${UI.refreshIcon()}<span class="tag tag-blue">实时</span></div></div>
              <div class="card-body tight"><div class="chart sm" data-echart="marketFunnel"></div></div>
            </section>
            <section class="card">
              <div class="card-head"><div class="card-title">线索来源分布</div><div class="card-extra"><span class="tag tag-blue">按渠道</span></div></div>
              <div class="card-body tight"><div class="chart sm" data-echart="marketSourceBar"></div></div>
            </section>
          </div>

          <section class="card">
            <div class="widget-head-tabs">
              <div class="card-title">市场报备流程</div>
              <div class="tabs"><div class="tab active">报备审批</div></div>
              <div class="card-extra">${UI.refreshIcon()}<span class="more-link" data-go-route="/workflow">MORE ${icon('chevron-right', 12)}</span></div>
            </div>
            ${marketFlowList()}
          </section>
        </div>

        <div class="portal-stack">
          <section class="portal-profile-card">
            <div class="portal-profile-hero">
              ${UI.avatar(me.name, 'lg')}
              <div>
                <div class="profile-name-lg">${UI.esc(me.name)}</div>
                <div class="profile-role">${UI.esc(me.dept)} | ${UI.esc(me.role)}</div>
                <div class="profile-dept">市场运营 · 线索数据实时来自业务中台</div>
              </div>
              <span class="profile-badge">${icon('store', 54)}</span>
            </div>
            ${statRows()}
          </section>

          <section class="card">
            <div class="card-head"><div class="card-title">营销文案库</div><div class="card-extra">${UI.refreshIcon()}<span class="more-link" data-go-route="/knowledge">MORE ${icon('chevron-right', 12)}</span></div></div>
            <div class="doc-list plain-list">
              ${Biz.all('knowledgeDocs').slice(0, 4).map(d => `<div class="list-item pointer" data-doc-go="${d.id}">
                <div style="flex:1;min-width:0"><div class="li-title">${UI.esc(d.title)}</div><div class="li-desc">${UI.esc(d.summary || '')}</div></div>
                <div class="li-date">${UI.fmtDate(d.updatedAt || d.createdAt, 'MM-DD')}</div>
              </div>`).join('')}
            </div>
          </section>

          <section class="card">
            <div class="card-head"><div class="card-title">常用功能</div><div class="card-extra">${UI.refreshIcon()}</div></div>
            ${quickGrid()}
          </section>

          <section class="card">
            <div class="card-head"><div class="card-title">线索来源结构</div><div class="card-extra">${UI.refreshIcon()}<span class="tag tag-blue">渠道</span></div></div>
            <div class="card-body tight"><div class="chart xs" data-echart="marketSource"></div></div>
          </section>
        </div>
      </div>
    </div>`;
  },

  mount(ctx) {
    const root = document.querySelector('.market-page');
    if (!root) return;
    root.querySelectorAll('[data-lead-tab]').forEach(tab => tab.addEventListener('click', () => {
      root.querySelectorAll('[data-lead-tab]').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      root.querySelector('#marketLeadBox').innerHTML = leadTable(tab.dataset.leadTab);
    }));
    UI.delegate(root, 'click', '[data-lead-go]', (e, el) => openLead(ctx, el.dataset.leadGo));
    UI.delegate(root, 'click', '[data-customer-go]', (e, el) => navigate('/crm/customers?focus=' + el.dataset.customerGo));
    UI.delegate(root, 'click', '[data-ticket-go]', (e, el) => navigate('/service/tickets?focus=' + el.dataset.ticketGo));
    UI.delegate(root, 'click', '[data-go-route]', (e, el) => navigate(el.dataset.goRoute));
    UI.delegate(root, 'click', '[data-instance-go]', () => navigate('/workflow'));
    UI.delegate(root, 'click', '[data-doc-go]', (e, el) => navigate('/knowledge'));
    UI.delegate(root, 'click', '[data-refresh]', () => {
      ctx.toast('已刷新市场门户实时数据');
      renderCharts();
    });
    renderCharts();
  },

  manualTabs: true
};
