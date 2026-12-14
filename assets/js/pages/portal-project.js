/* ============================================================
   中建数智平台 · 项目门户（数据全部来自业务中台 Biz）
   ============================================================ */
import { icon } from '../core/icons.js';
import * as UI from '../core/ui.js';
import * as C from '../core/charts.js';
import { Biz } from '../core/biz.js';
import { navigate } from '../core/router.js';
import {
  register as registerProjectDomain, projectReceived, projectReceivedRate, timesheetCost, projectRisks,
  money as fmt
} from '../modules/project.js';


/* ISO 时间安全格式化（避免 UI.fmtDate 对 ISO 串解析失败） */
const fmtDT = (v) => {
  if (!v) return '--';
  const s = String(v);
  if (/^\d{4}-\d{2}-\d{2}T/.test(s)) return s.slice(0, 16).replace('T', ' ');
  return s;
};

const STAGE_TAGS = { '项目立项': 'blue', '需求调研': 'cyan', '需求实现': 'orange', '上线推广': 'red', '项目验收': 'green', '项目结项': 'green' };

/* ---------------- 计算 ---------------- */
function projectStats() {
  const list = Biz.all('projects');
  const running = list.filter(p => ['进行中', '立项审批中', '验收审批中'].includes(p.status)).length;
  const amount = list.reduce((s, p) => s + (Number(p.amount) || 0), 0);
  const received = list.reduce((s, p) => s + projectReceived(Biz, p), 0);
  const abnormal = list.filter(p => projectRisks(Biz, p).length).length;
  const hourCost = list.reduce((s, p) => s + timesheetCost(p), 0);
  const travelCost = Biz.all('expenseClaims').filter(e => e.type === '差旅费').reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const risks = list.reduce((s, p) => s + projectRisks(Biz, p).length, 0);
  return { list, running, amount, received, abnormal, hourCost, travelCost, risks, rate: amount ? (received / amount * 100).toFixed(1) : '0.0' };
}

function statusData(list) {
  const map = {};
  list.forEach(p => { map[p.status] = (map[p.status] || 0) + 1; });
  const colors = { '进行中': '#2f7fe0', '已结项': '#21b3a3', '草稿': '#a9b7c9', '立项审批中': '#23b7e5', '验收审批中': '#f2a93b', '已移交': '#7a6ff0', '已终止': '#e4555f' };
  return Object.keys(map).map(k => ({ name: k, value: map[k], itemStyle: { color: colors[k] || '#5b8ff9' } }));
}

function projectRows(key = 'all') {
  const list = Biz.all('projects').slice()
    .sort((a, b) => String(b.updatedAt || b.start).localeCompare(String(a.updatedAt || a.start)));
  if (key === 'doing') return list.filter(p => ['进行中', '立项审批中', '验收审批中'].includes(p.status));
  if (key === 'risk') return list.filter(p => projectRisks(Biz, p).length);
  if (key === 'done') return list.filter(p => ['已结项', '已移交'].includes(p.status));
  return list;
}

/* ---------------- 片段 ---------------- */
function projectTable(key = 'all') {
  const rows = projectRows(key).slice(0, 8);
  if (!rows.length) return `<div class="card-body">${UI.empty('暂无符合条件的项目')}</div>`;
  return `<div class="table-wrap"><table class="data-table pj-table">
    <colgroup><col style="width:182px"><col><col style="width:124px"><col style="width:138px"><col style="width:148px"><col style="width:96px"></colgroup>
    <thead><tr><th>项目编号</th><th>项目名称</th><th>项目金额</th><th>项目进度</th><th>项目收款</th><th>项目阶段</th></tr></thead>
    <tbody>${rows.map(p => {
      const got = projectReceived(Biz, p);
      const rate = projectReceivedRate(Biz, p);
      const risks = projectRisks(Biz, p).length;
      return `<tr data-pj-row="${p.id}">
        <td class="mono text-2 f12">${p.code}</td>
        <td class="cell-title-link"><span class="ellipsis" style="display:block;max-width:300px" title="${UI.esc(p.name)}">${UI.esc(p.name)}${risks >= 3 ? `<span class="tag tag-red" style="margin-left:6px">风险 ${risks}</span>` : ''}</span></td>
        <td class="cell-money">${fmt(p.amount)}</td>
        <td><div class="pj-progress">${UI.progress(p.progress, p.progress >= 75 ? 'green' : p.progress >= 35 ? '' : 'orange')}<span>${p.progress}%</span></div></td>
        <td><div class="pj-recv"><b>${fmt(got)}</b><span>${rate}%</span></div></td>
        <td>${UI.tag(p.stage, STAGE_TAGS[p.stage] || 'blue')}</td>
      </tr>`;
    }).join('')}</tbody></table></div>`;
}

function flowRows() {
  return (Biz.db.workflow.instances || [])
    .filter(i => i.flowKey === 'f007' || i.flowKey === 'f008')
    .sort((a, b) => String(b.startedAt).localeCompare(String(a.startedAt)))
    .slice(0, 6)
    .map(inst => ({ inst, pending: (Biz.db.workflow.tasks || []).filter(t => t.instanceId === inst.id && t.status === 'pending') }));
}

function approvalTable() {
  const rows = flowRows();
  if (!rows.length) return `<div class="card-body">${UI.empty('暂无项目审批流程', '可在项目中心提交立项或验收审批')}</div>`;
  return `<div class="table-wrap"><table class="data-table pj-table">
    <colgroup><col><col style="width:180px"><col style="width:110px"><col style="width:96px"></colgroup>
    <thead><tr><th>标题</th><th>发起人</th><th>发起日期</th><th>状态</th></tr></thead>
    <tbody>${rows.map(({ inst, pending }) => `<tr data-pj-flow="${inst.id}">
      <td><span class="ellipsis" style="display:block;max-width:580px" title="${UI.esc(inst.title)}">${UI.esc(inst.title)}</span></td>
      <td>${UI.avatar(inst.initiator, 'sm', 'mr6')}${UI.esc(inst.initiator)}</td>
      <td class="mono text-2">${fmtDT(inst.startedAt).slice(0, 10)}</td>
      <td>${pending.length ? UI.tag('待办理', 'orange') : UI.tag(inst.status === 'approved' ? '已办结' : inst.status === 'rejected' ? '已驳回' : '审批中', inst.status === 'approved' ? 'green' : inst.status === 'rejected' ? 'red' : 'blue')}</td>
    </tr>`).join('')}</tbody></table></div>`;
}

function serviceTable() {
  const contracts = Biz.all('contracts').filter(c => c.projectId).sort((a, b) => String(b.signDate || '').localeCompare(String(a.signDate || ''))).slice(0, 5);
  const rows = contracts.length ? contracts : Biz.all('contracts').slice(0, 5);
  return `<div class="table-wrap"><table class="data-table pj-table">
    <colgroup><col style="width:172px"><col><col style="width:146px"><col><col style="width:96px"></colgroup>
    <thead><tr><th>服务单号</th><th>客户名称</th><th>客户联系方式</th><th>项目名称</th><th>签署状态</th></tr></thead>
    <tbody>${rows.map(c => {
      const customer = Biz.get('customers', c.customerId) || {};
      return `<tr data-pj-order="${c.id}">
        <td class="mono text-2">${c.code}</td>
        <td class="cell-title-link"><span class="ellipsis" style="display:block;max-width:230px">${UI.esc(c.customerName || c.customer)}</span></td>
        <td class="mono text-2">${customer.phone || '--'}</td>
        <td><span class="ellipsis" style="display:block;max-width:240px">${UI.esc(c.projectName || '--')}</span></td>
        <td>${UI.tag(c.status === '已归档' ? '已签署' : '签署中', c.status === '已归档' ? 'green' : 'blue')}</td>
      </tr>`;
    }).join('')}</tbody></table></div>`;
}

function profileCard() {
  const s = projectStats();
  const stats = [
    { icon: 'folder-kanban', color: 'blue', value: s.running, label: '进行中项目' },
    { icon: 'wallet', color: 'teal', value: fmt(s.amount / 10000), unit: '万元', label: '项目总金额' },
    { icon: 'triangle-alert', color: 'red', value: s.abnormal, label: '非正常项目数' },
    { icon: 'coins', color: 'green', value: fmt(s.received / 10000), unit: '万元', label: '项目收款总额' },
    { icon: 'timer', color: 'orange', value: fmt(s.hourCost), unit: '元', label: '项目人天成本' },
    { icon: 'car', color: 'purple', value: fmt(s.travelCost), unit: '元', label: '项目差旅成本' }
  ];
  return `<section class="portal-profile-card">
    <div class="portal-profile-hero">
      ${UI.avatar('许博文', 'lg')}
      <div>
        <div class="profile-name-lg">许博文</div>
        <div class="profile-role">项目管理部 | 项目经理</div>
        <div class="profile-dept">工号 CSCEC-PM-0072 · 华东区域</div>
      </div>
      <span class="profile-badge">${icon('hard-hat', 54)}</span>
    </div>
  </section>
  <section class="card"><div class="card-body flush"><div class="stat-grid pj-stats">${stats.map(st => `
    <div class="stat-cell" data-pj-stat="${st.label}" style="cursor:pointer"><div class="stat-icon ${st.color}">${icon(st.icon, 19)}</div>
      <div class="stat-body"><div class="stat-value">${st.value}${st.unit ? `<span class="unit">${st.unit}</span>` : ''}</div><div class="stat-label">${st.label}</div></div>
    </div>`).join('')}</div></div></section>`;
}

function warnCard() {
  const groups = {};
  const items = [];
  Biz.all('projects').forEach(p => {
    projectRisks(Biz, p).forEach(r => {
      groups[r.type] = (groups[r.type] || 0) + 1;
      items.push({ projectId: p.id, ...r });
    });
  });
  items.sort((a, b) => (a.level === '高风险' ? -1 : 0) - (b.level === '高风险' ? -1 : 0));
  const total = items.length;
  return `<section class="card pj-warn-card">
    <div class="card-head"><div class="card-title">项目预警</div><div class="card-extra">${UI.refreshIcon()}</div></div>
    <div class="pj-warn-top">
      <span class="pj-warn-icon">${icon('triangle-alert', 20)}</span>
      <div class="pj-warn-copy"><div class="pj-warn-title">项目预警</div><div class="pj-warn-sub">当前存在项目风险</div></div>
      <span class="pj-warn-count">${total}</span>
    </div>
    <div class="pj-warn-groups">
      ${Object.keys(groups).map(type => `<div class="pj-warn-group">
        <div class="pj-warn-group-head"><span>${UI.esc(type)}</span><span class="tag tag-red">${groups[type]}</span></div>
        ${items.filter(i => i.type === type).slice(0, 2).map(i => `<div class="pj-warn-item"><i class="pj-warn-dot"></i><span class="ellipsis" style="flex:1">${UI.esc(i.text)}</span><span class="pj-warn-link" data-pj-warn="${i.projectId}">查看</span></div>`).join('')}
      </div>`).join('')}
      ${total ? '' : '<div class="text-3 f12" style="padding:6px 0 8px">当前项目执行正常，暂无风险预警</div>'}
    </div>
  </section>`;
}

/* ---------------- 图表 ---------------- */
function renderCharts() {
  const now = new Date();
  const months = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push({ label: (d.getMonth() + 1) + '月', key: d.toISOString().slice(0, 7) });
  }
  const projects = Biz.all('projects');
  const linkedIds = projects.map(p => p.id);
  const linkedContracts = Biz.all('contracts').filter(c => linkedIds.includes(c.projectId));
  const contractIds = linkedContracts.map(c => c.id);
  const payments = Biz.all('payments').filter(p => p.type === '收款' && contractIds.includes(p.contractId));
  const invoices = Biz.all('invoices').filter(i => contractIds.includes(i.contractId));
  const byMonth = (rows, key) => months.map(m => +(rows.filter(r => String(r[key] || '').slice(0, 7) === m.key).reduce((s, r) => s + (Number(r.amount) || 0), 0) / 10000).toFixed(1));
  C.render('pjCash', C.line({
    categories: months.map(m => m.label),
    showLegend: true,
    series: [
      { name: '项目回款', data: byMonth(payments, 'date'), color: '#2f7fe0' },
      { name: '项目开票', data: byMonth(invoices, 'issueDate'), color: '#23b7e5' }
    ]
  }));
  const types = {};
  projects.forEach(p => { types[p.type || '数字化项目'] = (types[p.type || '数字化项目'] || 0) + (Number(p.amount) || 0) / 10000; });
  C.render('pjType', C.horizontalRank({ data: Object.keys(types).map(name => ({ name, value: +types[name].toFixed(1) })) }));
  C.render('pjStatus', C.donut({
    data: statusData(projects),
    centerText: String(projects.length), centerSub: '项目总数',
    radius: ['52%', '74%'], showLegend: true, legendRight: false
  }));
}

/* ---------------- 弹窗 ---------------- */
function openFlow(ctx, instId) {
  const inst = Biz.instance(instId);
  if (!inst) return;
  const tasks = (Biz.db.workflow.tasks || []).filter(t => t.instanceId === inst.id && t.status === 'pending');
  ctx.modal({
    title: '项目流程详情', size: 'lg',
    body: `<div class="detail-list">
        ${[['流程名称', inst.flowName], ['流程编号', inst.code], ['发起人', inst.initiator], ['发起时间', UI.fmtDate(inst.startedAt, 'YYYY-MM-DD HH:mm')], ['当前节点', inst.currentNodeName || (inst.status === 'approved' ? '流程归档' : '--')], ['关联项目', (inst.form && inst.form.code) || '--']].map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${UI.esc(v)}</b></div>`).join('')}
        <div class="detail-row"><span>流程状态</span><b>${UI.tag(inst.status === 'approved' ? '已办结' : inst.status === 'rejected' ? '已驳回' : '审批中', inst.status === 'approved' ? 'green' : inst.status === 'rejected' ? 'red' : 'blue')}</b></div>
      </div>
      <div class="divider"></div>
      <div class="timeline">${(inst.history || []).map((h, i) => `<div class="timeline-item ${i === (inst.history || []).length - 1 ? 'active' : 'done'}"><span class="timeline-dot"></span><div class="timeline-title">${UI.esc(h.node)} · ${UI.esc(h.user)}</div><div class="timeline-meta">${h.time} · ${UI.esc(h.action)}</div>${h.opinion ? `<div class="timeline-content">${UI.esc(h.opinion)}</div>` : ''}</div>`).join('')}</div>`,
    foot: `${tasks.length ? `<button class="btn btn-primary" data-pj-handle>去办理（${tasks.length}）</button>` : '<button class="btn btn-primary" data-pj-flowopen>查看流程中心</button>'}<button class="btn" data-close>关闭</button>`,
    onMount(el, close) {
      el.querySelector('[data-pj-handle]')?.addEventListener('click', () => { close(); navigate('/workflow/task/' + tasks[0].id); });
      el.querySelector('[data-pj-flowopen]')?.addEventListener('click', () => { close(); navigate('/workflow'); });
    }
  });
}

function openOrder(ctx, contractId) {
  const c = Biz.get('contracts', contractId);
  if (!c) return navigate('/contracts');
  navigate('/contracts?id=' + c.id);
}

/* ---------------- 页面 ---------------- */
export default {
  render() {
    registerProjectDomain(Biz);
    const projects = Biz.all('projects');
    const s = projectStats();
    return `<div class="page portal-page project-page">
      <div class="grid-main-side wide-side">
        <div class="portal-stack">
          <div class="portal-banner project">
            <div class="banner-copy">
              <div class="banner-eyebrow">PROJECT OPERATION</div>
              <div class="banner-title">数字化的项目管理</div>
              <div class="banner-desc">项目立项 · 计划执行 · 收款履约 · 风险预警，全过程可视化管控项目经营</div>
            </div>
            <div class="banner-art">
              <div class="art-ring"></div>
              ${icon('hard-hat', 92, 'art-icon-big')}
              <div class="art-chips"><span class="art-chip">${s.running} 个进行中项目</span><span class="art-chip">${s.abnormal} 个风险项目</span><span class="art-chip">${fmt(s.received / 10000)} 万元已回款</span></div>
            </div>
          </div>

          <section class="card">
            <div class="widget-head-tabs">
              <div class="card-title">项目看板</div>
              <div class="tabs">
                <div class="tab active" data-pj-filter="all">全部项目<span class="tab-count">${projects.length}</span></div>
                <div class="tab" data-pj-filter="doing">进行中<span class="tab-count">${projectRows('doing').length}</span></div>
                <div class="tab" data-pj-filter="risk">风险项目<span class="tab-count">${projectRows('risk').length}</span></div>
                <div class="tab" data-pj-filter="done">已结项<span class="tab-count">${projectRows('done').length}</span></div>
              </div>
              <div class="card-extra">${UI.refreshIcon()}<span class="more-link" data-pj-more="项目看板">MORE ${icon('chevron-right', 12)}</span></div>
            </div>
            <div id="pjTableWrap">${projectTable('all')}</div>
          </section>

          <section class="card">
            <div class="card-head"><div class="card-title">项目审批</div><div class="card-extra">${UI.refreshIcon()}<span class="more-link" data-pj-more="项目审批">MORE ${icon('chevron-right', 12)}</span></div></div>
            <div id="pjApprovalWrap">${approvalTable()}</div>
          </section>

          <section class="card">
            <div class="card-head"><div class="card-title">项目服务单签署</div><div class="card-extra">${UI.refreshIcon()}<span class="more-link" data-pj-more="项目服务单">MORE ${icon('chevron-right', 12)}</span></div></div>
            <div id="pjOrderWrap">${serviceTable()}</div>
          </section>

          <div class="grid-2">
            <section class="card">
              <div class="card-head"><div class="card-title">项目收款趋势</div><div class="card-extra"><span class="tag tag-blue">近 6 个月</span></div></div>
              <div class="card-body tight"><div class="chart sm" data-echart="pjCash"></div></div>
            </section>
            <section class="card">
              <div class="card-head"><div class="card-title">项目类型投入分析</div><div class="card-extra"><span class="tag tag-blue">单位：万元</span></div></div>
              <div class="card-body tight"><div class="chart sm" data-echart="pjType"></div></div>
            </section>
          </div>
        </div>

        <div class="portal-stack">
          ${profileCard()}
          <section class="card">
            <div class="card-head"><div class="card-title">项目状态分析</div><div class="card-extra">${UI.refreshIcon()}</div></div>
            <div class="card-body tight"><div class="chart sm" data-echart="pjStatus"></div></div>
          </section>
          ${warnCard()}
        </div>
      </div>
    </div>`;
  },

  mount(ctx) {
    const root = document.querySelector('.project-page');
    if (!root) return;
    const bindRows = () => {
      root.querySelectorAll('#pjTableWrap tr[data-pj-row]').forEach(tr => tr.addEventListener('click', () => navigate('/project/card/' + tr.dataset.pjRow)));
    };
    bindRows();
    root.querySelectorAll('[data-pj-filter]').forEach(tab => tab.addEventListener('click', () => {
      root.querySelectorAll('[data-pj-filter]').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      const wrap = document.querySelector('#pjTableWrap');
      if (wrap) wrap.innerHTML = projectTable(tab.dataset.pjFilter);
      bindRows();
    }));
    root.querySelectorAll('[data-pj-flow]').forEach(el => el.addEventListener('click', () => openFlow(ctx, el.dataset.pjFlow)));
    root.querySelectorAll('[data-pj-order]').forEach(el => el.addEventListener('click', () => openOrder(ctx, el.dataset.pjOrder)));
    root.querySelectorAll('[data-pj-stat]').forEach(el => el.addEventListener('click', () => navigate('/projects')));
    root.querySelectorAll('[data-pj-warn]').forEach(el => el.addEventListener('click', () => navigate('/project/card/' + el.dataset.pjWarn)));
    root.querySelectorAll('[data-refresh]').forEach(el => el.addEventListener('click', () => {
      el.classList.add('spin');
      setTimeout(() => el.classList.remove('spin'), 700);
      renderCharts();
      ctx.toast('已刷新项目最新数据');
    }));
    root.querySelectorAll('[data-pj-more]').forEach(el => el.addEventListener('click', () => {
      const m = el.dataset.pjMore;
      if (m === '项目审批') return navigate('/workflow');
      if (m === '项目服务单') return navigate('/contracts');
      navigate('/projects');
    }));
    renderCharts();
  },

  manualTabs: true
};
