/* ============================================================
   中建数智平台 · 业务过程全景（第二轮 · 9 大业务域 / 95 条流程）
   9 域阶段指标、95 条流程模板与流程效率全部来自业务中台实时数据
   ============================================================ */
import { icon } from '../core/icons.js';
import * as UI from '../core/ui.js';
import * as C from '../core/charts.js';
import { Biz } from '../core/biz.js';
import * as A from '../modules/analytics.js';

const state = { range: '30d' };

function proc() { return A.processOverview9(state.range); }

/* ==================== 页头 / KPI ==================== */
function headHTML() {
  return `<div class="page-head">
    <div>
      <div class="breadcrumb"><a data-bp-nav="/workbench">工作桌面</a><span class="sep">/</span><span>业务过程</span></div>
      <div class="page-title mt8">业务过程全景</div>
      <div class="page-desc">覆盖市场 / 销售 / 合同 / 采购 / 项目 / 客服 / 人事 / 财务 / 行政 9 大业务域，${A.flowDefs().length} 条流程模板与端到端业务指标全部来自业务中台实时数据</div>
    </div>
    <div class="spacer"></div>
    <div class="segmented sm bp-range">${A.rangeOptions().filter(r => ['30d', '90d', 'year'].includes(r.value)).map(r => `<span class="seg-item ${state.range === r.value ? 'active' : ''}" data-bp-range="${r.value}">${r.label}</span>`).join('')}</div>
    <button class="btn" data-bp="export">${icon('download', 14)}导出业务过程数据</button>
    <button class="btn btn-primary" data-bp="report">${icon('bar-chart-3', 14)}流程效率报告</button>
  </div>`;
}
function kpiHTML(p) {
  return `<div class="kpi-strip bp-kpi">${p.kpis.map(k => `<div class="kpi-item"><div class="kpi-value">${k.value}${k.unit ? `<span class="unit">${k.unit}</span>` : ''}</div><div class="kpi-label">${k.label}</div></div>`).join('')}</div>`;
}

/* ==================== 9 域阶段卡片 ==================== */
function stageHTML(s, idx, total) {
  return `<div class="bp-stage" data-bp-stage="${s.route}">
    <div class="bp-stage-head ${s.color}">
      <span class="bp-stage-ico">${icon(s.icon, 17)}</span>
      <span class="bp-stage-name">${s.name}</span>
      <span class="bp-stage-no">0${idx + 1}</span>
    </div>
    <div class="bp-stage-body">
      <div class="bp-stage-owner">${icon('user-cog', 11)} ${UI.esc(s.owner)}${s.warn ? `<span class="bp-stage-warn">${icon('triangle-alert', 10)} ${s.warn}</span>` : '<span class="bp-stage-ok">' + icon('check-circle', 10) + ' 正常</span>'}</div>
      <div class="bp-stage-flows">${s.flows.map(f => `<div class="bp-flow-item" data-bp-flow="${UI.esc(f.name)}">${icon('git-branch', 12)}<span>${UI.esc(f.name)}</span><em>${f.total || 0}</em>${icon('chevron-right', 11)}</div>`).join('') || '<div class="text-3 f11" style="padding:6px">暂无流程模板</div>'}</div>
      <div class="bp-stage-metrics">${s.metrics.map(([k, v]) => `<div class="bp-stage-metric"><span>${UI.esc(k)}</span><b>${UI.esc(v)}</b></div>`).join('')}</div>
      <div class="bp-stage-foot">${s.flowDefs} 条流程模板 · 在办 ${s.flowRunning} · 办结 ${s.flowDone}</div>
    </div>
    ${idx < total - 1 ? `<div class="bp-stage-arrow">${icon('chevron-right', 14)}</div>` : ''}
  </div>`;
}
function stagesHTML(p) {
  return `<section class="card bp-main-card">
    <div class="card-head"><div class="card-title">端到端业务过程 · 9 大业务域</div>
      <div class="card-extra"><span class="tag tag-blue">${p.stages.length} 大业务域</span><span class="tag tag-green">${p.defsCount} 条流程模板</span><span class="tag tag-gray">${A.dateOnly(new Date())} 实时数据</span></div>
    </div>
    <div class="card-body"><div class="bp-stages">${p.stages.map((s, i) => stageHTML(s, i, p.stages.length)).join('')}</div></div>
  </section>`;
}

/* ==================== 数据流转 ==================== */
function dataflowHTML(p) {
  return `<section class="card bp-dataflow-card">
    <div class="card-head"><div class="card-title">业务数据流转</div><div class="card-extra"><span class="tag tag-gray">业务动作 → 数据沉淀 → 流程流转 → 经营分析</span></div></div>
    <div class="card-body"><div class="bp-dataflow">
      ${p.dataflow.map((col, i) => `<div class="bp-df-col">
        <div class="bp-df-head"><span class="bp-df-ico">${icon(col.icon, 15)}</span>${col.title}</div>
        <div class="bp-df-items">${col.items.map(it => `<span class="bp-df-chip">${UI.esc(it)}</span>`).join('')}</div>
        ${i < p.dataflow.length - 1 ? `<span class="bp-df-arrow">${icon('arrow-right', 15)}</span>` : ''}
      </div>`).join('')}
    </div></div>
  </section>`;
}

/* ==================== 流程效率 ==================== */
function flowTableHTML(p) {
  const rows = p.flowDomainRows;
  return `<section class="card">
    <div class="card-head"><div class="card-title">流程效率（9 域）</div><div class="card-extra"><span class="rp-sort-tip">来源：流程引擎实例与审批任务 · 模板 ${p.defsCount} 条</span><span class="more-link" data-bp-nav="/workflow">流程中心 ${icon('chevron-right', 12)}</span></div></div>
    <div class="table-wrap"><table class="data-table">
      <thead><tr><th>业务域</th><th style="text-align:right">流程模板</th><th style="text-align:right">实例</th><th style="text-align:right">在办</th><th style="text-align:right">已办结</th><th style="text-align:right">平均耗时</th><th style="text-align:right">超期</th><th style="width:140px">及时率</th></tr></thead>
      <tbody>${rows.map(r => `<tr>
        <td class="cell-title-link" data-bp-nav="${(A.DOMAIN_META.find(d => d.name === r.name) || {}).route || '/workflow'}">${UI.esc(r.name)}</td>
        <td class="cell-money">${r.defs}</td>
        <td class="cell-money">${r.total}</td>
        <td class="cell-money">${r.running}</td>
        <td class="cell-money">${r.done}</td>
        <td class="cell-money">${r.avgHours ? r.avgHours + ' h' : '--'}</td>
        <td class="cell-money ${r.overdue ? 'text-red' : ''}">${r.overdue}</td>
        <td>${UI.progressRow(r.timelyRate)}</td>
      </tr>`).join('')}</tbody>
    </table></div>
  </section>`;
}
function chartCards(p) {
  const needHours = p.flowDomainRows.some(c => c.avgHours);
  return `<div class="grid-2">
    <section class="card"><div class="card-head"><div class="card-title">流程量趋势</div><div class="card-extra"><span class="chart-legend"><span class="legend-item"><i style="background:#2f7fe0"></i>发起量</span><span class="legend-item"><i style="background:#21b3a3"></i>办结量</span></span></div></div>
      <div class="card-body tight"><div class="chart sm" data-echart="bpTrend"></div></div></section>
    <section class="card"><div class="card-head"><div class="card-title">各业务域平均耗时</div><div class="card-extra"><span class="tag tag-blue">单位:h</span></div></div>
      <div class="card-body tight">${needHours ? '<div class="chart sm" data-echart="bpHours"></div>' : '<div class="bp-empty-note">暂无已办结流程实例，平均耗时将在首个流程办结后实时生成</div>'}</div></section>
  </div>
  <div class="grid-2">
    <section class="card"><div class="card-head"><div class="card-title">9 域流程模板覆盖</div><div class="card-extra"><span class="tag tag-gray">共 ${p.defsCount} 条模板</span></div></div>
      <div class="card-body tight"><div class="chart sm" data-echart="bpDomainDefs"></div></div></section>
    <section class="card"><div class="card-head"><div class="card-title">9 域业务单据量</div><div class="card-extra"><span class="tag tag-gray">${A.rangeOf(state.range).label}</span></div></div>
      <div class="card-body tight"><div class="chart sm" data-echart="bpOps"></div></div></section>
  </div>`;
}

/* ==================== 右栏 ==================== */
function metricsHTML(p) {
  const f = p.flow;
  const items = [
    ['业务域覆盖', `${p.coveredDomains}/${A.DOMAIN_META.length}`, 'layers', 'blue'],
    ['流程模板', p.defsCount + ' 条', 'workflow', 'purple'],
    ['一次通过率', f.doneTasks.length ? A.pct(f.doneTasks.filter(t => t.action === '同意').length, f.doneTasks.length) + '%' : '--', 'badge-check', 'green'],
    ['平均审批节点', f.avgNodes + ' 个', 'git-branch', 'teal']
  ];
  return `<section class="card">
    <div class="card-head"><div class="card-title">关键指标</div><div class="card-extra"><span class="tag tag-gray">实时</span></div></div>
    <div class="bp-metrics">${items.map(([l, v, ic, c]) => `<div class="bp-metric-item"><span class="bp-mi-ico ${c}">${icon(ic, 17)}</span><div><div class="bp-mi-value">${v}</div><div class="bp-mi-label">${l}</div></div></div>`).join('')}</div>
  </section>`;
}
function healthHTML(p) {
  return `<section class="card">
    <div class="card-head"><div class="card-title">流程健康度</div><div class="card-extra"><span class="rp-sort-tip">综合在办 / 超期 / 办结</span></div></div>
    <div class="card-body tight"><div class="chart xs" data-echart="bpGauge"></div></div>
    <div class="bp-health-foot">综合健康度 <b>${p.flow.health}</b> 分 · 在办 ${p.flow.running} 个 · 超期 ${p.flow.overdueTasks.length} 条</div>
  </section>`;
}
function pieHTML() {
  return `<section class="card">
    <div class="card-head"><div class="card-title">流程分类占比</div><div class="card-extra"><span class="tag tag-blue">9 域</span></div></div>
    <div class="card-body tight"><div class="chart sm" data-echart="bpPie"></div></div>
  </section>`;
}
function riskHTML(p) {
  return `<section class="card">
    <div class="card-head"><div class="card-title">业务过程预警</div><div class="card-extra"><span class="badge">${p.risks.length}</span><span class="rp-sort-tip">来源：9 域业务数据实时规则</span></div></div>
    <div class="bp-risks">${p.risks.length ? p.risks.map((r, i) => `<div class="bp-risk"><span class="bp-risk-dot ${r.level}"></span><span class="bp-risk-text">${UI.esc(r.text)}</span><span class="bp-risk-link" data-bp-risk="${i}" data-link="${r.link}">处理</span></div>`).join('') : '<div class="text-3 f12" style="padding:14px 0">当前无业务过程异常，运行正常</div>'}</div>
  </section>`;
}

/* ==================== 页面 ==================== */
function render() {
  A.ensureSeeds();
  const p = proc();
  return `<div class="page business-process-page">
    ${headHTML()}
    ${kpiHTML(p)}
    ${stagesHTML(p)}
    ${dataflowHTML(p)}
    <div class="grid-main-side wide-side">
      <div class="portal-stack">
        ${flowTableHTML(p)}
        ${chartCards(p)}
      </div>
      <div class="portal-stack">
        ${metricsHTML(p)}
        ${healthHTML(p)}
        ${pieHTML()}
        ${riskHTML(p)}
      </div>
    </div>
  </div>`;
}

/* ==================== 图表 ==================== */
function renderCharts() {
  const p = proc();
  const f = p.flow;
  C.render('bpTrend', C.bar({
    categories: f.buckets.map(b => b.label), showLegend: false, barWidth: 9,
    series: [{ name: '发起量', data: f.trendStart, color: '#2f7fe0' }, { name: '办结量', data: f.trendDone, color: '#21b3a3' }]
  }));
  if (p.flowDomainRows.some(c => c.avgHours)) {
    C.render('bpHours', C.bar({
      categories: p.flowDomainRows.map(c => c.short), showLegend: false, barWidth: 14,
      series: [{ name: '平均耗时(h)', data: p.flowDomainRows.map(c => c.avgHours || 0), color: '#f2a93b' }]
    }));
  }
  C.render('bpDomainDefs', C.bar({
    categories: p.domainCharts.defs.map(d => d.name), showLegend: false, barWidth: 12, horizontal: true,
    series: [{ name: '流程模板数', data: p.domainCharts.defs.map(d => d.value), color: '#7a6ff0' }]
  }));
  C.render('bpOps', C.bar({
    categories: p.stageOps.map(d => d.name), showLegend: false, barWidth: 12, horizontal: true,
    series: [{ name: '业务单据量', data: p.stageOps.map(d => d.value), color: '#21b3a3' }]
  }));
  C.render('bpPie', f.byCategory.length ? C.donut({
    data: f.byCategory.map(c => ({ name: c.name.replace('审批', ''), value: c.total })), radius: ['46%', '70%'], centerText: String(f.total), centerSub: '流程实例'
  }) : C.donut({ data: [{ name: '暂无流程', value: 1 }], radius: ['46%', '70%'], showLegend: false }));
  C.render('bpGauge', C.gauge({ value: f.health, name: '流程健康度', color: f.health >= 80 ? '#22b573' : f.health >= 60 ? '#f2a93b' : '#e4555f', max: 100, unit: '分' }));
}

/* ==================== 弹窗 / 交互 ==================== */
function openReport(ctx) {
  const p = proc();
  const rows = p.flowDomainRows;
  ctx.modal({
    title: `流程效率报告 · ${A.rangeOf(state.range).label}`, size: 'lg',
    body: `<div class="rp-preview-meta" style="margin-bottom:14px">${[['流程模板', p.defsCount + ' 条'], ['流程实例', p.flow.total + ' 个'], ['在办流程', p.flow.running + ' 个'], ['平均处理时长', (p.flow.avgHours || '--') + ' h']].map(([k, v]) => `<div class="rp-preview-cell"><span>${k}</span><b>${v}</b></div>`).join('')}</div>
      <div class="table-wrap"><table class="data-table lite-table"><thead><tr><th>业务域</th><th style="text-align:right">流程模板</th><th style="text-align:right">实例</th><th style="text-align:right">在办</th><th style="text-align:right">已办结</th><th style="text-align:right">平均耗时(h)</th><th style="text-align:right">超期</th></tr></thead><tbody>${rows.map(r => `<tr><td>${UI.esc(r.name)}</td><td class="cell-money">${r.defs}</td><td class="cell-money">${r.total}</td><td class="cell-money">${r.running}</td><td class="cell-money">${r.done}</td><td class="cell-money">${r.avgHours || '--'}</td><td class="cell-money ${r.overdue ? 'text-red' : ''}">${r.overdue}</td></tr>`).join('')}</tbody></table></div>
      <div class="rp-preview-tip mt16">${icon('info', 14)}报告覆盖 9 大业务域 ${p.defsCount} 条流程模板，数据由流程引擎与业务中台实时聚合</div>`,
    foot: `<button class="btn" data-close>关闭</button><button class="btn btn-primary" data-export>${icon('download', 14)}导出 CSV</button>`,
    onMount(el, close) {
      el.querySelector('[data-export]').addEventListener('click', () => {
        A.exportCSV('流程效率报告', [
          { title: '业务域', key: 'name' }, { title: '流程模板', key: 'defs' }, { title: '实例数', key: 'total' },
          { title: '在办', key: 'running' }, { title: '已办结', key: 'done' }, { title: '平均耗时(h)', key: 'avgHours' },
          { title: '超期任务', key: 'overdue' }, { title: '及时率', key: 'timelyRate' }
        ], rows);
        ctx.toast('流程效率报告已导出');
      });
    }
  });
}
function exportAll(ctx) {
  const p = proc();
  const rows = [];
  p.stages.forEach(s => s.metrics.forEach(([k, v]) => rows.push({ stage: s.name, metric: k, value: v })));
  A.exportCSV('业务过程全景数据', [
    { title: '业务域', key: 'stage' }, { title: '阶段指标', key: 'metric' }, { title: '指标值', key: 'value' }
  ], rows);
  ctx.toast(`已导出 9 域 ${rows.length} 条业务过程指标`);
}

function mount(ctx) {
  const root = document.querySelector('.business-process-page');
  if (!root) return;
  renderCharts();

  root.querySelectorAll('[data-bp-range]').forEach(s => s.addEventListener('click', () => {
    state.range = s.dataset.bpRange;
    ctx.refresh();
  }));
  root.querySelectorAll('[data-bp-nav]').forEach(el => el.addEventListener('click', () => ctx.navigate(el.dataset.bpNav)));
  root.querySelectorAll('[data-bp-stage]').forEach(el => el.addEventListener('click', (e) => {
    if (e.target.closest('[data-bp-flow]')) return;
    ctx.navigate(el.dataset.bpStage);
  }));
  root.querySelectorAll('[data-bp-flow]').forEach(el => el.addEventListener('click', (e) => {
    e.stopPropagation();
    ctx.toast(`已打开流程「${el.dataset.bpFlow}」的流程中心实例监控`);
    setTimeout(() => ctx.navigate('/workflow'), 400);
  }));
  root.querySelector('[data-bp="export"]')?.addEventListener('click', () => exportAll(ctx));
  root.querySelector('[data-bp="report"]')?.addEventListener('click', () => openReport(ctx));
  root.querySelectorAll('[data-bp-risk]').forEach(el => el.addEventListener('click', () => {
    const p = proc();
    const risk = p.risks[Number(el.dataset.bpRisk)];
    if (!risk) return;
    Biz.notify({ type: '预警', title: `业务过程异常处理：${risk.type}`, detail: risk.text, link: risk.link });
    Biz.audit('预警', `处理业务过程异常：${risk.text}`);
    ctx.toast(`已发起异常处理任务：${risk.type}`);
    setTimeout(() => ctx.navigate(risk.link), 500);
  }));
}

export default { render, mount, manualTabs: true };
