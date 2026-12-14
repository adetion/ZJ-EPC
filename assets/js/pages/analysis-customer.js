/* ============================================================
   中建数智平台 · 智能客户分析
   选择客户 → 客户 360 全量业务数据（跟进/商机/合同/收款/工单/流程），价值/健康/流失风险实时计算
   ============================================================ */
import { icon } from '../core/icons.js';
import * as UI from '../core/ui.js';
import * as C from '../core/charts.js';
import { Biz } from '../core/biz.js';
import * as A from '../modules/analytics.js';

let selectedId = null;
let tableTab = 'opp';
const behaviorState = { tab: 'follow' };

function pickCustomer() {
  const list = A.customerList();
  if (!list.length) return null;
  let cur = list.find(c => c.id === selectedId);
  if (cur) return cur;
  cur = list.find(c => c.id === 'c001') || list.find(c => A.customerInsight(c.id).cts.length) || list[0];
  selectedId = cur.id;
  return cur;
}

function permissionHTML() {
  return `<div class="page"><div class="empty-state" style="padding:80px 0"><div class="empty-icon">${icon('lock', 30)}</div><div class="empty-title">暂无访问权限</div><div class="empty-desc">当前角色（${UI.esc(Biz.currentUser().role)}）未开通该模块权限<br>可在右上角头像菜单「切换演示角色」体验不同角色</div></div></div>`;
}

function go(ctx, path) { ctx.navigate(path); }
function fmtWan(v) { return A.fmtWan(v); }

/* ==================== banner ==================== */
function bannerHTML(ins) {
  const c = ins.customer;
  return `<div class="analysis-banner ac-banner">
    <div class="ab-copy">
      <div class="ab-eyebrow">SMART CUSTOMER INSIGHT · 360°</div>
      <div class="ab-title">智能客户分析</div>
      <div class="ab-desc">基于客户全量业务数据实时计算价值、健康度与流失风险，辅助销售精准跟进</div>
    </div>
    <div class="ab-picker">
      <div class="ab-picker-label">当前客户</div>
      <select class="ab-select" data-customer-select>${A.customerList().map(x => `<option value="${x.id}" ${x.id === c.id ? 'selected' : ''}>${UI.esc(x.name)}</option>`).join('')}</select>
      <div class="ab-chips">
        <span class="ab-chip">${icon('award', 12)} ${UI.esc(c.level)} 类客户 · ${UI.esc(c.status || '--')}</span>
        <span class="ab-chip">${icon('user', 12)} 负责人 ${UI.esc(A.userName(c.manager))}</span>
      </div>
    </div>
    <div class="ab-actions">
      <button class="btn btn-sm" data-ac="export360">${icon('download', 13)}导出 360 数据</button>
      <button class="btn btn-sm" data-ac="customer-center">${icon('users', 13)}客户中心</button>
    </div>
  </div>`;
}

/* ==================== 左栏 ==================== */
function basicCard(ins) {
  const c = ins.customer;
  return `<section class="card ac-card">
    <div class="card-head"><div class="card-title">客户基础信息</div><div class="card-extra"><span class="more-link" data-ac="archive">客户档案 ${icon('chevron-right', 12)}</span></div></div>
    <div class="card-body ac-basic">
      <div class="ac-basic-top">
        <div class="ac-brand">中建</div>
        <div class="ac-basic-name-wrap">
          <div class="ac-cust-name">${UI.esc(c.name)}<span class="tag tag-orange" style="margin-left:8px">${UI.esc(c.status || '--')}</span></div>
          <div class="ac-cust-sub">${UI.esc(c.short || c.name)} · 客户编号 ${UI.esc(String(c.id).toUpperCase())}</div>
        </div>
      </div>
      <div class="ac-cust-desc">${UI.esc(c.industry || '建筑工程')} · ${UI.esc(c.scale || '--')} · ${UI.esc(c.nature || '国有企业')} · 客户来源 ${UI.esc(c.source || '--')}</div>
      <div class="ac-tags">${[c.industry, c.scale, c.nature, A.userName(c.manager)].filter(Boolean).map(t => `<span class="ac-mini-tag">${UI.esc(t)}</span>`).join('')}</div>
      <div class="ac-info-list">
        <div class="ac-info-row"><span class="ac-info-k">${icon('user', 13)}客户联系人</span><b>${UI.esc((ins.contacts[0] || {}).name || c.contact || '--')}</b></div>
        <div class="ac-info-row"><span class="ac-info-k">${icon('phone', 13)}联系方式</span><b>${UI.esc((ins.contacts[0] || {}).phone || c.phone || '--')}</b></div>
        <div class="ac-info-row"><span class="ac-info-k">${icon('mail', 13)}电子邮箱</span><b class="ac-info-mail">${UI.esc((ins.contacts[0] || {}).email || c.email || '--')}</b></div>
        <div class="ac-info-row"><span class="ac-info-k">${icon('map-pin', 13)}客户地址</span><b class="ellipsis">${UI.esc(c.address || '--')}</b></div>
      </div>
    </div>
  </section>`;
}
function contactCard(ins) {
  const rows = (ins.contacts || []).map(ct => `<div class="ac-contact-item">
    ${UI.avatar(ct.name, 'sm')}
    <div class="ac-ci-main"><div class="ac-ci-name">${UI.esc(ct.name)}${ct.primary ? '<span class="tag tag-blue" style="margin-left:6px">主联系人</span>' : ''}</div>
      <div class="ac-ci-sub">${UI.esc(ct.title || '联系人')} · ${UI.esc(ct.phone || '--')}</div></div>
    <span class="ac-ci-mail ellipsis">${UI.esc(ct.email || '')}</span>
  </div>`).join('');
  return `<section class="card ac-card">
    <div class="card-head"><div class="card-title">联系人</div><div class="card-extra"><span class="tag tag-gray">${(ins.contacts || []).length} 人</span></div></div>
    <div class="ac-contact-list">${rows || `<div class="text-3 f12" style="padding:14px 18px">暂无联系人</div>`}</div>
  </section>`;
}
function stageCard(ins) {
  const steps = ins.stageList.map((label, i) => `<div class="ac-step ${i < ins.stageIdx ? 'done' : i === ins.stageIdx ? 'active' : ''}" data-ac="step" data-step="${i}" data-label="${label}">
    <div class="ac-step-line"></div><div class="ac-step-dot">${i < ins.stageIdx ? icon('check', 12) : i === ins.stageIdx ? (i + 1) : ''}</div>
    <div class="ac-step-label">${label}</div></div>`).join('');
  return `<section class="card ac-card">
    <div class="card-head"><div class="card-title">当前所处阶段</div><div class="card-extra"><span class="tag tag-blue">${ins.stage}</span></div></div>
    <div class="card-body ac-stage-body">
      <div class="ac-steps">${steps}</div>
      <div class="ac-stage-meta">
        <div class="ac-meta-row"><span>阶段负责人</span><b>${UI.esc(ins.stageOwner)}</b></div>
        <div class="ac-meta-row"><span>阶段时间</span><b class="mono">${UI.esc(ins.stageDate)}</b></div>
        <div class="ac-meta-row"><span>相关文件</span>${ins.stageFiles.length ? `<span class="ac-file" data-ac="doc" data-doc="${UI.esc(ins.stageFiles[0])}">${icon('file-text', 13)}${UI.esc(ins.stageFiles[0])}</span>` : '<span class="text-3 f12">暂无归档文件</span>'}</div>
      </div>
    </div>
  </section>`;
}
function followCard(ins) {
  const rows = ins.timeline.slice(0, 6);
  return `<section class="card ac-card">
    <div class="card-head"><div class="card-title">客户跟进情况</div><div class="card-extra"><span class="more-link" data-ac="add-follow">${icon('plus', 12)}记录跟进</span></div></div>
    <div class="card-body ac-follow">
      <div class="ac-follow-meta">
        <div class="ac-meta-row"><span>客户经理</span><b>${UI.esc(A.userName(ins.customer.manager))}</b></div>
        <div class="ac-meta-row"><span>最近联系</span><b class="mono">${UI.esc(A.dateOnly(ins.customer.lastFollowAt || ins.customer.lastContact))}</b></div>
      </div>
      <div class="ac-follow-warn">${icon('triangle-alert', 13)}联系情况：<b>${ins.lastDays == null ? '无联系记录' : ins.lastDays === 0 ? '今日已联系' : ins.lastDays + ' 天未联系'}</b><span class="ac-follow-op" data-ac="add-follow">立即跟进</span></div>
      <div class="table-wrap ac-contact-wrap"><table class="data-table lite-table ac-contact-table">
        <thead><tr><th>联系 / 跟进内容</th><th>时间</th><th>类型</th></tr></thead>
        <tbody>${rows.length ? rows.map(t => `<tr><td class="ac-contact-content" title="${UI.esc(t.title)}">${UI.esc(t.title)}</td><td class="mono text-2" style="width:70px">${UI.esc(A.dateOnly(t.date))}</td><td style="width:70px">${UI.tag(t.type, t.tone || 'blue')}</td></tr>`).join('') : `<tr><td colspan="3" class="text-3">暂无跟进记录，点击「记录跟进」录入</td></tr>`}</tbody>
      </table></div>
    </div>
  </section>`;
}

/* ==================== 中栏 ==================== */
function networkCard(ins) {
  const nodes = ins.network.filter(n => n.count > 0).slice(0, 8);
  const center = { x: 44, y: 55, size: 104, name: ins.customer.short || ins.customer.name };
  const pos = [
    { x: 20, y: 30 }, { x: 34, y: 16 }, { x: 52, y: 12 }, { x: 77, y: 18 },
    { x: 70, y: 38 }, { x: 33, y: 54 }, { x: 66, y: 72 }, { x: 85, y: 58 }
  ];
  const points = nodes.map((n, i) => ({ ...n, ...pos[i] }));
  const lines = points.map(n => {
    const mx = ((center.x + n.x) / 2 + (n.y - center.y) * 0.16).toFixed(1);
    const my = ((center.y + n.y) / 2 - (n.x - center.x) * 0.16).toFixed(1);
    return `<path d="M ${center.x} ${center.y} Q ${mx} ${my} ${n.x} ${n.y}" />`;
  }).join('');
  return `<section class="card ac-card ac-net-card">
    <div class="card-head"><div class="card-title">客户画像 · 关联网络</div><div class="card-extra"><span class="tag tag-blue">关联子公司 ${ins.subsidiaries} 家</span><span class="more-link" data-ac="customer-center">客户中心 ${icon('chevron-right', 12)}</span></div></div>
    <div class="card-body flush"><div class="ac-network">
      <svg class="ac-net-lines" viewBox="0 0 100 100" preserveAspectRatio="none">${lines}</svg>
      <div class="ac-node ac-node-core" style="left:${center.x}%;top:${center.y}%;width:${center.size}px;height:${center.size}px" data-ac="node" data-name="${UI.esc(center.name)}" data-route="/crm/customers">
        <span>${UI.esc(center.name)}</span>
      </div>
      ${points.map(n => `<div class="ac-node ${n.tone}" style="left:${n.x}%;top:${n.y}%;width:58px;height:58px" data-ac="node" data-name="${UI.esc(n.name)}" data-route="${n.route}" data-count="${n.count}">
        <span>${UI.esc(n.name)}<i>${n.count}</i></span>
      </div>`).join('')}
    </div></div>
  </section>`;
}
function statItems(ins) {
  return [
    { value: ins.subsidiaries, label: '关联子公司', icon: 'building-2', tone: 'blue' },
    { value: A.fmt(ins.regCapital), label: '注册资金/万元', icon: 'banknote', tone: 'teal' },
    { value: A.fmt(ins.revenue), label: '客户营收/万元', icon: 'coins', tone: 'orange' },
    { value: ins.risks.length, label: '客户异常预警', icon: 'triangle-alert', tone: 'red', danger: ins.risks.length > 0 }
  ];
}
function statCards(ins) {
  return `<div class="ac-stats">${statItems(ins).map(s => `<div class="ac-stat" data-ac="stat" data-stat="${s.label}">
    <div class="ac-stat-value ${s.danger ? 'text-red' : ''}">${s.value}</div>
    <div class="ac-stat-label">${s.label}</div>
    <div class="ac-stat-ico ${s.tone}">${icon(s.icon, 26)}</div>
  </div>`).join('')}</div>`;
}
function scoreCard() {
  return `<section class="card ac-card">
    <div class="card-head"><div class="card-title">客户价值与风险评估</div><div class="card-extra"><span class="tag tag-gray">实时规则计算</span><span class="more-link" data-ac="score-rule">计算规则 ${icon('chevron-right', 12)}</span></div></div>
    <div class="card-body ac-gauges">
      <div class="ac-gauge-item"><div class="chart xs" data-echart="acValue"></div><div class="ac-gauge-label">客户价值评分</div></div>
      <div class="ac-gauge-item"><div class="chart xs" data-echart="acHealth"></div><div class="ac-gauge-label">客户健康度</div></div>
      <div class="ac-gauge-item"><div class="chart xs" data-echart="acChurn"></div><div class="ac-gauge-label">流失风险</div></div>
    </div>
    <div class="ac-gauge-note">${icon('info', 12)} 规则：跟进时效 · 合同规模 · 回款率 · 工单满意度 · 商机活跃度</div>
  </section>`;
}
function trendCard() {
  return `<section class="card ac-card">
    <div class="card-head"><div class="card-title">合同与回款趋势</div>
      <div class="card-extra"><span class="chart-legend"><span class="legend-item"><i style="background:#2f7fe0"></i>签约金额</span><span class="legend-item"><i style="background:#21b3a3"></i>回款金额</span></span><span class="more-link" data-ac="customer-center">合同中心 ${icon('chevron-right', 12)}</span></div>
    </div>
    <div class="card-body tight"><div class="chart ac-perf-chart" data-echart="acPerf"></div></div>
  </section>`;
}

/* ==================== 右栏 ==================== */
function demandCard(ins) {
  return `<section class="card ac-card">
    <div class="card-head"><div class="card-title">客户需求描述</div><div class="card-extra"><span class="more-link" data-ac="opp-center">商机详情 ${icon('chevron-right', 12)}</span></div></div>
    <div class="card-body ac-demand">
      <div class="ac-demand-title">${UI.esc((ins.opps.find(o => !['赢单', '输单'].includes(o.stage)) || ins.opps[0] || {}).stage || '需求识别')}<span class="tag tag-blue">${UI.esc(ins.industry || '建筑工程')}</span></div>
      <div class="ac-demand-text">${UI.esc(ins.demand.title)}</div>
      <div class="ac-demand-metrics">
        <div class="ac-dm"><div class="ac-dm-val">${ins.demand.budget ? fmtWan(ins.demand.budget) : '--'}</div><div class="ac-dm-label">商机预算/万元</div></div>
        <div class="ac-dm"><div class="ac-dm-val">${ins.demand.period || '--'}</div><div class="ac-dm-label">项目工期/天</div></div>
      </div>
      <div class="divider"></div>
      <div class="ac-doc-title">关联业务文件与纪要</div>
      <div class="ac-doc-list">${ins.timeline.filter(t => ['合同签订', '流程', '商机活动'].includes(t.type)).slice(0, 4).map(t => `<div class="ac-doc" data-ac="doc" data-doc="${UI.esc(t.title)}"><span class="ac-doc-ico">${icon(t.icon || 'file-text', 13)}</span><span class="ac-doc-name">${UI.esc(t.title)}</span><span class="ac-doc-date mono">${A.dateOnly(t.date)}</span></div>`).join('') || `<div class="text-3 f12">暂无关联文件</div>`}</div>
    </div>
  </section>`;
}
function behaviorData(ins) {
  const key = behaviorState.tab;
  if (key === 'pay') {
    const months = A.lastMonths(6);
    const vals = months.map(m => A.sum(ins.pays.filter(p => A.monthKey(p.date) === m.key && p.type === '收款'), p => p.amount) / 10000);
    return {
      stats: [['收款笔数', ins.pays.filter(p => p.type === '收款').length], ['回款金额(万)', fmtWan(A.sum(ins.pays.filter(p => p.type === '收款'), p => p.amount))], ['回款率', ins.collectionRate + '%']],
      chart: C.line({ categories: months.map(m => m.label), showLegend: false, area: true, series: [{ name: '回款金额', data: vals.map(v => A.round(v, 2)), color: '#21b3a3' }] })
    };
  }
  if (key === 'ticket') {
    return {
      stats: [['工单总数', ins.tks.length], ['未关闭', ins.openTickets.length], ['满意度', ins.satisfaction || '--']],
      chart: C.donut({ data: ins.ticketStatus.length ? ins.ticketStatus : [{ name: '暂无工单', value: 1 }], radius: ['52%', '74%'], showLegend: false })
    };
  }
  if (key === 'opp') {
    return {
      stats: [['商机数', ins.opps.length], ['商机池(万)', fmtWan(ins.pipeline)], ['赢单', ins.opps.filter(o => o.stage === '赢单').length]],
      chart: ins.oppStages.length ? C.bar({ categories: ins.oppStages.map(x => x.name), showLegend: false, barWidth: 16, series: [{ name: '商机数', data: ins.oppStages.map(x => x.value), color: '#7a6ff0' }] }) : C.bar({ categories: ['暂无'], showLegend: false, series: [{ data: [0] }] })
    };
  }
  return {
    stats: [['跟进记录', ins.followUps.length + ins.activities.length], ['最近联系', ins.lastDays == null ? '--' : ins.lastDays + ' 天前'], ['活跃商机', ins.opps.length]],
    chart: C.donut({ data: ins.followTypes.length ? ins.followTypes : [{ name: '暂无跟进', value: 1 }], radius: ['52%', '74%'], showLegend: false })
  };
}
function behaviorLegend(ins) {
  let legend = [];
  if (behaviorState.tab === 'follow') legend = ins.followTypes.map((x, i) => [x.name, ['#2f7fe0', '#21b3a3', '#8fc9f2', '#f2a93b', '#7a6ff0'][i % 5]]);
  else if (behaviorState.tab === 'ticket') legend = ins.ticketStatus.map((x, i) => [x.name, ['#2f7fe0', '#21b3a3', '#8fc9f2', '#f2a93b', '#e4555f'][i % 5]]);
  else if (behaviorState.tab === 'opp') legend = ins.oppStages.map((x, i) => [x.name, ['#2f7fe0', '#21b3a3', '#8fc9f2', '#f2a93b', '#7a6ff0', '#e4555f'][i % 6]]);
  else legend = [['回款金额', '#21b3a3']];
  return legend.map(([name, color]) => `<span class="legend-item"><i class="dot" style="background:${color}"></i>${UI.esc(name)}</span>`).join('');
}
function behaviorCard(ins) {
  const tabs = [['follow', '跟进类型'], ['pay', '回款趋势'], ['ticket', '工单分布'], ['opp', '商机阶段']];
  return `<section class="card ac-card">
    <div class="card-head"><div class="card-title">客户行为轨迹分析</div>
      <div class="card-extra"><div class="ac-tabs ac-tabs-sm">${tabs.map(([k, l]) => `<span class="ac-tab ${behaviorState.tab === k ? 'active' : ''}" data-ac-behavior="${k}">${l}</span>`).join('')}</div></div>
    </div>
    <div class="card-body ac-behavior-body">
      <div class="ac-behavior"><div class="ac-behavior-chart"><div class="chart" data-echart="acBehavior"></div></div><div class="ac-behavior-stats" id="acBehaviorStats"></div></div>
      <div class="ac-behavior-legend" id="acBehaviorLegend"></div>
    </div>
  </section>`;
}
function recoCard(ins) {
  return `<section class="card ac-card">
    <div class="card-head"><div class="card-title">智能推荐</div><div class="card-extra"><span class="tag tag-blue">规则引擎</span></div></div>
    <div class="card-body tight"><div class="ac-reco-list">${ins.recommendations.slice(0, 5).map((r, i) => `<div class="ac-reco" data-ac="reco" data-idx="${i}">
      <div class="ac-reco-ico ${r.tone}">${icon(r.icon, 16)}</div>
      <div class="ac-reco-main"><div class="ac-reco-title">${UI.esc(r.title)}</div><div class="ac-reco-meta">${UI.esc(r.type)} <span class="ac-reco-sep">|</span> ${UI.esc(r.desc)}</div></div>
      <span class="ac-reco-arrow">${icon('chevron-right', 13)}</span></div>`).join('')}</div></div>
  </section>`;
}

/* ==================== 底部 360 全景 ==================== */
const TABLE_TABS = [
  { key: 'opp', label: '商机' }, { key: 'ct', label: '合同' }, { key: 'pay', label: '收款' },
  { key: 'ticket', label: '工单' }, { key: 'task', label: '任务' }, { key: 'flow', label: '流程' }, { key: 'quote', label: '报价' }
];
function tableData(ins, key) {
  if (key === 'ct') return { columns: ['合同名称', '合同金额(元)', '已回款(元)', '状态', '签订日期'], rows: ins.cts.map(c => [c.name, A.fmt(c.amount, 2), A.fmt(c.received, 2), c.status, c.signDate]) };
  if (key === 'pay') return { columns: ['合同/事项', '收款金额(元)', '到账日期', '状态'], rows: ins.pays.map(p => [p.contractName || p.type, A.fmt(p.amount, 2), p.date, p.status]) };
  if (key === 'ticket') return { columns: ['工单标题', '优先级', '状态', '创建日期'], rows: ins.tks.map(t => [t.title, t.priority, t.status, A.dateOnly(t.createdAt)]) };
  if (key === 'task') return { columns: ['项目任务', '所属项目', '负责人', '状态', '截止日期'], rows: (ins.prjTasks || []).map(t => [t.name, t.projectName, t.owner, t.status, t.due]) };
  if (key === 'flow') return { columns: ['流程标题', '流程类型', '状态', '发起时间'], rows: ins.flows.map(i => [i.title, i.flowName || i.category, i.status === 'running' ? '审批中' : i.status === 'approved' ? '已办结' : i.status, A.dateOnly(i.startedAt)]) };
  if (key === 'quote') return { columns: ['报价单', '金额(元)', '状态', '创建日期'], rows: ins.qts.map(q => [q.name || q.code, A.fmt(q.amount, 2), q.status, A.dateOnly(q.createdAt)]) };
  return { columns: ['商机名称', '阶段', '金额(元)', '赢率', '负责人'], rows: ins.opps.map(o => [o.name, o.stage, A.fmt(o.amount, 2), (o.probability || 0) + '%', A.userName(o.owner)]) };
}
function tableTabCount(ins, key) {
  return { opp: ins.opps.length, ct: ins.cts.length, pay: ins.pays.length, ticket: ins.tks.length, task: (ins.prjTasks || []).length, flow: ins.flows.length, quote: ins.qts.length }[key] || 0;
}
function tableHTML(ins, key) {
  const data = tableData(ins, key);
  return `<div class="table-wrap"><table class="data-table lite-table"><thead><tr>${data.columns.map(c => `<th>${c}</th>`).join('')}</tr></thead>
    <tbody>${data.rows.length ? data.rows.slice(0, 8).map(r => `<tr>${r.map((v, i) => `<td class="${i > 0 && i < r.length - 2 ? 'cell-money' : ''}">${UI.esc(v)}</td>`).join('')}</tr>`).join('') : `<tr><td colspan="${data.columns.length}">${UI.empty('暂无相关业务数据')}</td></tr>`}</tbody></table></div>`;
}
function bottomHTML(ins) {
  return `<div class="ac-bottom">
    <section class="card ac-card ac-360-card">
      <div class="card-head"><div class="card-title">客户 360 全景</div>
        <div class="card-extra"><div class="ac-tabs ac-tabs-sm">${TABLE_TABS.map(t => `<span class="ac-tab ${tableTab === t.key ? 'active' : ''}" data-ac-table="${t.key}">${t.label}<span class="ac-tab-count">${tableTabCount(ins, t.key)}</span></span>`).join('')}</div></div>
      </div>
      <div id="acTableWrap" class="ac-360-table">${tableHTML(ins, tableTab)}</div>
    </section>
    <section class="card ac-card ac-timeline-card">
      <div class="card-head"><div class="card-title">客户行为时间轴</div><div class="card-extra"><span class="tag tag-gray">${ins.timeline.length} 条</span><span class="more-link" data-ac="export360">导出 ${icon('download', 12)}</span></div></div>
      <div class="ac-timeline">${ins.timeline.slice(0, 9).map(t => `<div class="ac-tl-item">
        <span class="ac-tl-dot ${t.tone || 'blue'}">${icon(t.icon || 'circle-dot', 11)}</span>
        <div class="ac-tl-main"><div class="ac-tl-title">${UI.esc(t.title)}</div><div class="ac-tl-meta">${UI.esc(t.type)} · ${A.dateOnly(t.date)}${t.user ? ' · ' + UI.esc(t.user) : ''}${t.amount ? ' · ' + A.fmtWan(t.amount) + ' 万元' : ''}</div></div>
      </div>`).join('') || `<div class="text-3 f12" style="padding:14px 18px">暂无行为记录</div>`}</div>
    </section>
  </div>`;
}

/* ==================== 弹窗 ==================== */
function openFollowForm(ctx, ins) {
  ctx.modal({
    title: '记录客户跟进 · ' + (ins.customer.short || ins.customer.name), size: '',
    body: `<div class="form-grid">
      ${UI.formItem('联系内容', UI.input({ placeholder: '例如：智慧工地平台二期需求确认', name: 'content' }), { required: true, className: 'rp-span2' })}
      ${UI.formItem('联系类型', `<select class="select" name="type">${['电话联系', '上门拜访', '线上会议', '邮件沟通'].map(t => `<option>${t}</option>`).join('')}</select>`)}
      ${UI.formItem('跟进说明', `<textarea class="textarea" placeholder="补充本次沟通的关键结论与后续动作"></textarea>`, { className: 'rp-span2' })}
    </div>`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-save>保存跟进</button>`,
    onMount(el, close) {
      el.querySelector('[data-save]').addEventListener('click', () => {
        const content = el.querySelector('input[name="content"]').value.trim();
        if (!content) { ctx.toast('请输入联系内容', 'error'); return; }
        Biz.addFollowUp(ins.customer.id, { type: el.querySelector('select').value, content });
        Biz.notify({ type: '客户', title: `客户跟进：${ins.customer.short || ins.customer.name}`, detail: content, link: '/analysis/customer' });
        close();
        ctx.toast('跟进记录已保存，客户数据已刷新');
        ctx.refresh();
      });
    }
  });
}
function openDoc(ctx, title, ins) {
  ctx.modal({
    title, size: 'lg',
    body: `<div class="rp-preview-meta" style="margin-bottom:14px">${[['文档名称', title], ['归属客户', ins.customer.name], ['关联合同', ins.cts[0] ? ins.cts[0].name : '--'], ['生成时间', A.dateOnly(Date.now())]].map(([k, v]) => `<div class="rp-preview-cell"><span>${k}</span><b>${UI.esc(v)}</b></div>`).join('')}</div>
      <div class="article-body"><p>该文档由业务中台关联至客户「${UI.esc(ins.customer.name)}」，内容覆盖客户需求、项目范围与商务条款要点。</p><p>客户当前阶段：${ins.stage}；合同金额 ${A.fmtWan(ins.contractAmount)} 万元，已回款 ${A.fmtWan(ins.received)} 万元（回款率 ${ins.collectionRate}%）。</p><p>建议在下次拜访中结合客户需求与合同履约节点进行方案复盘，并推进后续商机转化。</p></div>
      <div class="rp-preview-tip">${icon('info', 14)}文档内容来自业务中台实时关联数据，可导出后用于客户汇报</div>`,
    foot: `<button class="btn" data-close>关闭</button><button class="btn btn-primary" data-dl>${icon('download', 14)}下载文档</button>`,
    onMount(el, close) { el.querySelector('[data-dl]').addEventListener('click', () => { close(); ctx.toast('文档已加入下载队列'); }); }
  });
}
function openArchive(ctx, ins) {
  const c = ins.customer;
  ctx.modal({
    title: '客户档案 · ' + c.name, size: 'lg', hero: true,
    body: `<div class="detail-list">${[['客户编号', String(c.id).toUpperCase()], ['客户简称', c.short], ['所属行业', c.industry], ['客户规模', c.scale], ['企业性质', c.nature], ['客户来源', c.source], ['注册资金', A.fmt(ins.regCapital) + ' 万元'], ['客户营收', A.fmt(ins.revenue) + ' 万元'], ['关联子公司', ins.subsidiaries + ' 家'], ['客户经理', A.userName(c.manager)], ['客户状态', c.status], ['最近联系', A.dateOnly(c.lastFollowAt || c.lastContact)]].map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${UI.esc(v == null ? '--' : v)}</b></div>`).join('')}</div>
      <div class="divider"></div>
      <div class="rp-preview-tip">${icon('info', 14)}该客户关联商机 ${ins.opps.length} 个、合同 ${ins.cts.length} 份、收款 ${ins.pays.length} 笔、工单 ${ins.tks.length} 个，累计合同额 ${fmtWan(ins.contractAmount)} 万元</div>`,
    foot: `<button class="btn" data-close>关闭</button><button class="btn btn-primary" data-go>${icon('users', 14)}进入客户中心</button>`,
    onMount(el, close) { el.querySelector('[data-go]').addEventListener('click', () => { close(); ctx.navigate('/crm/customers'); }); }
  });
}
function openReco(ctx, ins, idx) {
  const r = ins.recommendations[idx];
  if (!r) return;
  ctx.modal({
    title: r.title, size: 'lg',
    body: `<div class="row-gap" style="align-items:flex-start;gap:14px;margin-bottom:14px"><div class="ac-reco-ico ${r.tone}" style="width:46px;height:46px">${icon(r.icon, 20)}</div>
        <div><div class="f14 fw6">${UI.esc(r.title)}</div><div class="f12 text-3 mt8">${UI.esc(r.type)} · 基于客户 ${UI.esc(ins.name)} 实时数据生成</div></div></div>
      <div class="article-body"><p>${UI.esc(r.desc)}。</p><p>客户当前阶段：${ins.stage}；商机池 ${fmtWan(ins.pipeline)} 万元；合同 ${ins.cts.length} 份；最近 ${ins.lastDays == null ? '无' : ins.lastDays + ' 天前'}联系。建议由客户经理 ${A.userName(ins.customer.manager)} 在本周内安排跟进。</p>${r.doc ? `<p>关联知识文档：${UI.esc(r.doc.title)}（${UI.esc(r.doc.category)}）</p>` : ''}</div>
      <div class="rp-preview-tip">${icon('sparkles', 14)}推荐依据：客户行业、所处阶段、合同回款与工单服务数据的规则匹配结果</div>`,
    foot: `<button class="btn" data-close>关闭</button><button class="btn" data-go-doc>查看文档</button><button class="btn btn-primary" data-send>${icon('send', 14)}推送给客户</button>`,
    onMount(el, close) {
      el.querySelector('[data-send]').addEventListener('click', () => {
        Biz.notify({ type: '客户', title: `客户关怀推送：${r.title}`, detail: `已向 ${ins.customer.name} 推送「${r.title}」，负责人 ${A.userName(ins.customer.manager)}`, link: '/analysis/customer' });
        Biz.audit('客户', `推送推荐「${r.title}」至 ${ins.customer.name}`);
        close(); ctx.toast('已推送并记录到消息中心');
      });
      el.querySelector('[data-go-doc]').addEventListener('click', () => { close(); if (r.doc) openDoc(ctx, r.doc.title, ins); });
    }
  });
}

/* ==================== 图表渲染 ==================== */
function renderTrend(ins) {
  const months = A.lastMonths(8);
  const ctVals = months.map(m => A.sum(ins.cts.filter(c => A.monthKey(c.signDate) === m.key), c => c.amount) / 10000);
  const payVals = months.map(m => A.sum(ins.pays.filter(p => A.monthKey(p.date) === m.key), p => p.amount) / 10000);
  C.render('acPerf', {
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
    legend: { show: false },
    grid: { left: 10, right: 18, top: 26, bottom: 8, containLabel: true },
    xAxis: { type: 'category', data: months.map(m => m.label), axisLine: { lineStyle: { color: '#e8edf3' } }, axisTick: { show: false }, axisLabel: { color: '#8a99ad', fontSize: 11 } },
    yAxis: { type: 'value', name: '万元', nameTextStyle: { color: '#a5b2c4', fontSize: 11 }, splitLine: { lineStyle: { color: '#f0f3f8', type: 'dashed' } }, axisLabel: { color: '#8a99ad', fontSize: 11 } },
    series: [
      { name: '签约金额', type: 'bar', barWidth: 14, itemStyle: { borderRadius: [3, 3, 0, 0], color: '#2f7fe0' }, data: ctVals.map(v => A.round(v, 2)) },
      { name: '回款金额', type: 'bar', barWidth: 14, itemStyle: { borderRadius: [3, 3, 0, 0], color: '#21b3a3' }, data: payVals.map(v => A.round(v, 2)) }
    ]
  });
}
function renderGauges(ins) {
  C.render('acValue', C.gauge({ value: ins.valueScore, name: '客户价值', color: '#2f7fe0', max: 100, unit: '分' }));
  C.render('acHealth', C.gauge({ value: ins.health, name: '健康度', color: '#22b573', max: 100, unit: '分' }));
  C.render('acChurn', C.gauge({ value: ins.churnRisk, name: '流失风险', color: ins.churnRisk >= 60 ? '#e4555f' : ins.churnRisk >= 35 ? '#f2a93b' : '#22b573', max: 100, unit: '%' }));
}
function renderBehavior(ins) {
  const d = behaviorData(ins);
  C.render('acBehavior', d.chart);
  const stats = document.querySelector('#acBehaviorStats');
  if (stats) stats.innerHTML = d.stats.map(([k, v]) => `<div class="ac-bs-row"><span>${k}</span><b>${UI.esc(v)}</b></div>`).join('');
  const legend = document.querySelector('#acBehaviorLegend');
  if (legend) legend.innerHTML = behaviorLegend(ins);
}

/* ==================== 页面 ==================== */
function render() {
  if (!Biz.can('analysis')) return permissionHTML();
  A.ensureSeeds();
  const base = pickCustomer();
  if (!base) return `<div class="page analysis-page"><div class="empty-state">${UI.empty('暂无客户数据', '请先在客户中心创建客户')}</div></div>`;
  const ins = A.customerInsight(base.id);
  return `<div class="page analysis-page ac-page">
    ${bannerHTML(ins)}
    <div class="ac-grid">
      <div class="ac-col">${basicCard(ins)}${contactCard(ins)}${stageCard(ins)}${followCard(ins)}</div>
      <div class="ac-col ac-col-mid">${networkCard(ins)}${statCards(ins)}${scoreCard()}${trendCard()}</div>
      <div class="ac-col">${demandCard(ins)}${behaviorCard(ins)}${recoCard(ins)}</div>
    </div>
    ${bottomHTML(ins)}
  </div>`;
}

function mount(ctx) {
  const root = document.querySelector('.ac-page');
  if (!root) return;
  let ins = A.customerInsight(selectedId);
  if (!ins) return;
  renderTrend(ins); renderGauges(ins); renderBehavior(ins);

  root.querySelector('[data-customer-select]')?.addEventListener('change', (e) => {
    selectedId = e.target.value;
    const next = A.customerInsight(selectedId);
    if (!next) return;
    ctx.toast(`已切换客户：${next.customer.short || next.customer.name}`);
    ctx.refresh();
  });

  root.querySelectorAll('[data-ac-behavior]').forEach(tab => tab.addEventListener('click', () => {
    behaviorState.tab = tab.dataset.acBehavior;
    root.querySelectorAll('[data-ac-behavior]').forEach(t => t.classList.toggle('active', t === tab));
    ins = A.customerInsight(selectedId);
    renderBehavior(ins);
  }));
  root.querySelectorAll('[data-ac-table]').forEach(tab => tab.addEventListener('click', () => {
    root.querySelectorAll('[data-ac-table]').forEach(t => t.classList.toggle('active', t === tab));
    tableTab = tab.dataset.acTable;
    ins = A.customerInsight(selectedId);
    const wrap = document.querySelector('#acTableWrap');
    if (wrap) wrap.innerHTML = tableHTML(ins, tableTab);
  }));

  root.addEventListener('click', (e) => {
    const el = e.target.closest('[data-ac]');
    if (!el) return;
    ins = A.customerInsight(selectedId);
    const act = el.dataset.ac;
    if (act === 'add-follow') openFollowForm(ctx, ins);
    else if (act === 'archive') openArchive(ctx, ins);
    else if (act === 'customer-center') go(ctx, '/crm/customers');
    else if (act === 'opp-center') go(ctx, '/crm/opportunities');
    else if (act === 'doc') openDoc(ctx, el.dataset.doc || '业务文档', ins);
    else if (act === 'reco') openReco(ctx, ins, Number(el.dataset.idx));
    else if (act === 'node') {
      const name = el.dataset.name;
      const route = el.dataset.route || '/crm/customers';
      const count = el.dataset.count;
      ctx.modal({
        title: name, size: 'sm',
        body: `<div class="detail-list">${[['关联对象', name], ['关联数量', count ? count + ' 条' : '--'], ['客户', ins.customer.name], ['所属阶段', ins.stage], ['负责人', A.userName(ins.customer.manager)]].map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${UI.esc(v)}</b></div>`).join('')}</div><div class="rp-preview-tip mt12">${icon('info', 14)}点击下方按钮进入对应业务中心查看明细</div>`,
        foot: `<button class="btn" data-close>关闭</button><button class="btn btn-primary" data-go>查看明细</button>`,
        onMount(el2, close) { el2.querySelector('[data-go]').addEventListener('click', () => { close(); ctx.navigate(route); }); }
      });
    } else if (act === 'stat') {
      const tips = {
        '关联子公司': `关联子公司 ${ins.subsidiaries} 家，来源于客户主数据`,
        '注册资金/万元': `注册资金 ${A.fmt(ins.regCapital)} 万元，来源于客户档案`,
        '客户营收/万元': `客户年营收 ${A.fmt(ins.revenue)} 万元，来源于客户档案`,
        '客户异常预警': ins.risks.length ? ins.risks.map(r => `【${r.type}】${r.text}`).join('；') : '当前无客户异常预警'
      };
      ctx.toast(tips[el.dataset.stat] || '数据已加载');
    } else if (act === 'step') {
      ctx.toast(`当前阶段「${ins.stage}」：${ins.stageList.join(' → ')}，负责人 ${ins.stageOwner}`);
    } else if (act === 'score-rule') {
      ctx.modal({
        title: '客户价值 / 健康度 / 流失风险 · 计算规则', size: 'lg',
        body: `<div class="table-wrap"><table class="data-table lite-table"><thead><tr><th>指标</th><th>当前取值</th><th>计算规则</th></tr></thead><tbody>
          <tr><td>客户价值评分</td><td class="cell-money">${ins.valueScore} 分</td><td class="text-2">35 基础分 + 合同额贡献度（最多 40）+ 客户等级（A 15 / B 8 / C 3）+ 回款贡献（最多 10）</td></tr>
          <tr><td>客户健康度</td><td class="cell-money">${ins.health} 分</td><td class="text-2">100 - 未联系天数×3（最多 40）- 逾期回款×8 - 未关闭工单×4 + 工单满意度×4</td></tr>
          <tr><td>流失风险</td><td class="cell-money">${ins.churnRisk}%</td><td class="text-2">100 - 健康度 + 未关闭工单×3 + 联系间隔超 14 天额外 +10</td></tr>
        </tbody></table></div><div class="rp-preview-tip mt16">${icon('info', 14)}所有指标均由客户关联的合同、收款、商机、工单、跟进记录实时计算</div>`,
        foot: `<button class="btn" data-close>关闭</button>`
      });
    } else if (act === 'export360') {
      const columns = [
        { title: '客户', key: 'customer' }, { title: '类型', key: 'type' }, { title: '标题', key: 'title' },
        { title: '金额(元)', key: 'amount' }, { title: '状态', key: 'status' }, { title: '日期', key: 'date' }
      ];
      const rows = [
        ...ins.opps.map(o => ({ customer: ins.customer.name, type: '商机', title: o.name, amount: o.amount, status: o.stage, date: A.dateOnly(o.createdAt) })),
        ...ins.cts.map(c => ({ customer: ins.customer.name, type: '合同', title: c.name, amount: c.amount, status: c.status, date: c.signDate })),
        ...ins.pays.map(p => ({ customer: ins.customer.name, type: '收款', title: p.contractName || '收款', amount: p.amount, status: p.status, date: p.date })),
        ...ins.tks.map(t => ({ customer: ins.customer.name, type: '工单', title: t.title, amount: 0, status: t.status, date: A.dateOnly(t.createdAt) }))
      ];
      A.exportCSV(`客户360_${ins.customer.short || ins.customer.name}`, columns, rows);
      ctx.toast(`已导出客户 360 数据 ${rows.length} 条`);
    }
  });
}

export default { render, mount, manualTabs: true };
