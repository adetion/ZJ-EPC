/* ============================================================
   中建数智平台 · 智能销售分析
   基于业务中台 opportunities / contracts / payments 实时计算：
   跟单周期、漏斗转化、丢单原因、销售排行、能力雷达、目标完成率
   ============================================================ */
import { icon } from '../core/icons.js';
import * as UI from '../core/ui.js';
import * as C from '../core/charts.js';
import { Biz } from '../core/biz.js';
import * as A from '../modules/analytics.js';

const state = { range: 'year', owner: '', rankMetric: 'signed', radarFocus: '' };


function permissionHTML() {
  return `<div class="page"><div class="empty-state" style="padding:80px 0"><div class="empty-icon">${icon('lock', 30)}</div><div class="empty-title">暂无访问权限</div><div class="empty-desc">当前角色（${UI.esc(Biz.currentUser().role)}）未开通该模块权限<br>可在右上角头像菜单「切换演示角色」体验不同角色</div></div></div>`;
}

/* ==================== 数据派生 ==================== */
function salesData() { return A.salesAnalysis({ range: state.range, owner: state.owner }); }
function ownerList() { return A.ownerOptions(); }
function currentPerson(sc) {
  const name = state.owner || (sc[0] ? sc[0].owner : A.currentUser().name);
  return sc.find(p => p.owner === name) || sc[0] || null;
}
function strengthData(sd, sc) {
  const custMap = new Map(A.customers().map(c => [c.name, c]));
  const opps = sd.scopeOpps;
  const industry = new Map();
  opps.forEach(o => {
    const c = custMap.get(o.customerName);
    const k = c ? c.industry : '其他行业';
    industry.set(k, (industry.get(k) || 0) + A.num(o.amount));
  });
  const industryRows = [...industry.entries()].sort((a, b) => b[1] - a[1]);
  const totalOpp = industryRows.reduce((s, x) => s + x[1], 0) || 1;
  const levelMap = new Map();
  sd.cts.forEach(c => { const cu = custMap.get(c.customerName); const k = cu ? cu.level + ' 类客户' : '其他客户'; levelMap.set(k, (levelMap.get(k) || 0) + A.num(c.amount)); });
  const levelRows = [...levelMap.entries()].sort((a, b) => b[1] - a[1]);
  const ctsTotal = levelRows.reduce((s, x) => s + x[1], 0) || 1;
  const sourceMap = new Map();
  opps.forEach(o => { const k = o.source || '未知来源'; sourceMap.set(k, (sourceMap.get(k) || 0) + 1); });
  const sourceRows = [...sourceMap.entries()].sort((a, b) => b[1] - a[1]);
  const sourceTotal = sourceRows.reduce((s, x) => s + x[1], 0) || 1;
  const rows = [];
  if (industryRows[0]) rows.push({ name: industryRows[0][0], desc: '商机金额占比', pct: A.round(industryRows[0][1] / totalOpp * 100, 0) });
  if (levelRows[0]) rows.push({ name: levelRows[0][0], desc: '合同金额占比', pct: A.round(levelRows[0][1] / ctsTotal * 100, 0) });
  if (sourceRows[0]) rows.push({ name: sourceRows[0][0], desc: '商机来源占比', pct: A.round(sourceRows[0][1] / sourceTotal * 100, 0) });
  return rows;
}
function cycleDistData(sd) {
  const base = sd.cycleBuckets.some(b => b.value > 0) ? sd.cycleBuckets : [
    { name: '1个月内', value: 1 }, { name: '1-3个月', value: 0 }, { name: '3-6个月', value: 0 }, { name: '6个月以上', value: 0 }
  ];
  return base.map((b, i) => ({ ...b, itemStyle: { color: ['#2f7fe0', '#21b3a3', '#8fc9f2', '#f2a93b'][i] } }));
}

/* ==================== 片段 ==================== */
function toolbar() {
  return `<div class="card as-toolbar">
    <div class="as-toolbar-row">
      <span class="as-toolbar-title">${icon('line-chart', 15)} 销售经营分析</span>
      <div class="as-toolbar-item"><span>时间范围</span>${A.rangeOptions().map(r => `<span class="ac-tab ${state.range === r.value ? 'active' : ''}" data-as-range="${r.value}">${r.label}</span>`).join('')}</div>
      <div class="as-toolbar-item"><span>人员</span><select class="select as-select" data-as-owner>
        <option value="">全部人员</option>
        ${ownerList().map(o => `<option value="${UI.esc(o)}" ${state.owner === o ? 'selected' : ''}>${UI.esc(o)}</option>`).join('')}
      </select></div>
      <span class="as-toolbar-chip">${icon('database', 12)} 实时聚合 · 商机 ${A.opportunities().length} · 合同 ${A.contracts().length} · 收款 ${A.payments().length}</span>
      <button class="btn btn-sm" data-as="export-rank">${icon('download', 13)}导出排行</button>
      <button class="btn btn-sm" data-as="refresh">${icon('refresh-cw', 13)}刷新</button>
    </div>
  </div>`;
}
function cycleCard(sd) {
  const dist = cycleDistData(sd);
  return `<section class="card as-card">
    <div class="card-head"><div class="card-title">跟单周期分析</div><div class="card-extra"><span class="more-link" data-as="cycle-detail">MORE ${icon('chevron-right', 12)}</span></div></div>
    <div class="card-body as-cycle-body">
      <div class="as-cycle">
        <div class="as-cycle-chart"><div class="chart" data-echart="asCycle"></div>
          <div class="as-cycle-center"><b>${sd.avgCycle || '--'}</b><i>天</i><span>平均跟单周期</span></div></div>
        <div class="as-mini-list">
          <div class="as-mini" data-as="cycle-item"><span>赢单商机</span><b>${sd.wonCount}</b></div>
          <div class="as-mini" data-as="cycle-item"><span>输单商机</span><b>${sd.lostCount}</b></div>
          <div class="as-mini" data-as="cycle-item"><span>赢单率</span><b>${sd.winRate}%</b></div>
        </div>
      </div>
      <div class="as-cycle-legend">${dist.map(d => `<span class="legend-item"><i class="dot" style="background:${d.itemStyle.color}"></i>${d.name}</span>`).join('')}</div>
    </div>
  </section>`;
}
function strengthCard(sd, sc) {
  const rows = strengthData(sd, sc);
  return `<section class="card as-card">
    <div class="card-head"><div class="card-title">擅长客户领域</div><div class="card-extra"><span class="tag tag-gray">实时</span></div></div>
    <div class="card-body as-strength-body">
      ${rows.map(r => `<div class="as-str"><div class="as-str-head"><span class="as-str-name">${UI.esc(r.name)}</span><span class="as-str-meta">${r.desc}<b>${r.pct}%</b></span></div>${UI.progress(r.pct)}</div>`).join('') || `<div class="text-3 f12">暂无可分析的客户领域数据</div>`}
    </div>
  </section>`;
}
function lossCard(sd) {
  const total = sd.lossReasons.reduce((s, x) => s + x.value, 0);
  const colors = ['#2f7fe0', '#21b3a3', '#8fc9f2', '#f2a93b', '#e4555f', '#7a6ff0'];
  return `<section class="card as-card">
    <div class="card-head"><div class="card-title">丢单原因分析</div><div class="card-extra"><span class="more-link" data-as="loss-detail">MORE ${icon('chevron-right', 12)}</span></div></div>
    <div class="card-body as-loss-body">
      <div class="as-loss">
        <div class="as-loss-chart"><div class="chart" data-echart="asLoss"></div><div class="as-loss-center"><b>${total}</b><span>${sd.lostCount ? '丢单次数' : '风险因子'}</span></div></div>
        <div class="as-loss-legend">${sd.lossReasons.map((l, i) => `<span class="legend-item"><i class="dot" style="background:${colors[i % colors.length]}"></i>${UI.esc(l.name)}<em class="as-legend-num">${l.value}</em></span>`).join('') || `<span class="text-3 f12">暂无丢单数据</span>`}</div>
      </div>
    </div>
  </section>`;
}
function leadCard(sd) {
  const first = sd.funnel[0] ? sd.funnel[0].count : 0;
  const last = sd.funnel[sd.funnel.length - 1] ? sd.funnel[sd.funnel.length - 1].count : 0;
  return `<section class="card as-card">
    <div class="card-head"><div class="card-title">商机漏斗转化分析</div><div class="card-extra"><span class="tag tag-blue">整体转化 ${first ? A.pct(last, first) : 0}%</span></div></div>
    <div class="card-body tight"><div class="chart as-lead-chart" data-echart="asLead"></div>
      <div class="as-funnel-meta">${sd.funnel.map(f => `<div class="as-funnel-cell"><span>${f.stage}</span><b>${f.count}</b><i>${A.fmtWan(f.amount)} 万</i></div>`).join('')}</div>
    </div>
  </section>`;
}
function kpiRow(sd) {
  const w = (v) => A.fmtWan(v);
  const diff = sd.monthStats.prev ? A.round((sd.monthStats.current - sd.monthStats.prev) / sd.monthStats.prev * 100, 1) : (sd.monthStats.current ? 100 : 0);
  const items = [
    {
      label: '签约金额/万元', value: A.fmt(sd.signed / 10000, 2), tip: '筛选范围内合同签订金额合计',
      meta: [['本月', A.fmtWan(sd.monthStats.current)], ['上月', A.fmtWan(sd.monthStats.prev)], ['环比', (diff >= 0 ? '+' : '') + diff + '%', diff >= 0 ? 'up' : 'down']]
    },
    {
      label: '回款金额/万元', value: A.fmt(sd.received / 10000, 2), tip: '筛选范围内收款流水金额合计',
      meta: [['回款率', sd.collectionRate + '%'], ['收款笔数', sd.pays.length], ['合同数', sd.contractCount]]
    },
    {
      label: '商机金额/万元', value: A.fmt((sd.activeOpps.reduce((s, o) => s + A.num(o.amount), 0)) / 10000, 2), tip: '在跟商机金额合计（含加权商机池）',
      meta: [['商机数', sd.activeOpps.length], ['加权池', A.fmtWan(sd.pipeline)], ['赢单', sd.wonCount]]
    },
    {
      label: '目标完成率', value: sd.targetRate, unit: '%', tip: '口径：已签约 ÷（已签约 + 加权商机池）',
      meta: [['目标池', A.fmtWan(sd.annualTarget)], ['已签约', A.fmtWan(sd.signed)], ['同比', sd.monthStats.lastYear ? A.round((sd.monthStats.current - sd.monthStats.lastYear) / sd.monthStats.lastYear * 100, 1) + '%' : '--']]
    }
  ];
  return `<div class="as-kpis">${items.map(it => `<div class="card as-kpi" data-as="kpi" data-kpi="${it.tip}">
    <div class="as-kpi-label">${it.label}</div>
    <div class="as-kpi-value">${it.value}${it.unit ? `<small>${it.unit}</small>` : ''}</div>
    <div class="as-kpi-meta">${it.meta.map(([l, v, tone]) => `<span>${l}${tone ? `<i class="${tone}">${v}</i>` : `<i>${v}</i>`}</span>`).join('')}</div>
  </div>`).join('')}</div>`;
}
const TAG_POS = ['t-lt', 't-rt', 't-lm', 't-rm', 't-lb', 't-rb'];
function evalCard(sd, sc) {
  const p = currentPerson(sc);
  const avg = sd.avgScores;
  const rank = sd.rankingByContract.findIndex(x => x.owner === p.owner) + 1;
  const scores = [
    { value: p.total, label: '销售人员综合评分', accent: true },
    { value: rank || '--', suffix: '/' + sc.length, label: '同岗位排名' },
    { value: p.pro, label: '专业度评分' },
    { value: p.diligence, label: '勤勉度评分' },
    { value: A.fmtWan(p.signed), label: '签约金额/万元' },
    { value: p.collectionRate, label: '回款率' }
  ];
  return `<section class="card as-card as-eval-card">
    <div class="card-head"><div class="card-title">综合评价</div><div class="card-extra"><span class="more-link" data-as="eval-detail">评分说明 ${icon('chevron-right', 12)}</span></div></div>
    <div class="card-body as-eval-body">
      <div class="as-eval-hero">
        <span class="as-eval-halo"></span><span class="as-eval-halo2"></span>
        ${sd.tags.slice(0, 6).map((t, i) => `<span class="as-eval-tag ${TAG_POS[i]} ${i === 1 ? 'warn' : ''}" data-as="eval-tag" data-tag="${UI.esc(t)}">${UI.esc(t)}</span>`).join('')}
        <div class="as-avatar-wrap">${UI.avatar(p.owner, '')}</div>
        <div class="as-eval-name">${UI.esc(p.owner)}</div>
        <div class="as-eval-sub">${UI.esc(A.userDept(p.owner))} | 销售经理 · 实时评分</div>
      </div>
      <div class="as-eval-scores">${scores.map(s => `<div class="as-score" data-as="score" data-label="${s.label}">
        <div class="as-score-value ${s.accent ? 'accent' : ''}">${s.value}${s.suffix ? `<small>${s.suffix}</small>` : ''}</div>
        <div class="as-score-label">${s.label}</div></div>`).join('')}</div>
    </div>
  </section>`;
}
function behaviorCard(sd, sc) {
  const p = currentPerson(sc);
  return `<section class="card as-card">
    <div class="card-head"><div class="card-title">行为轨迹分析</div><div class="card-extra"><span class="tag tag-blue">${UI.esc(A.rangeOf(state.range).label)}</span></div></div>
    <div class="card-body as-behavior-body">
      <div class="as-behavior-chart"><div class="chart" data-echart="asBehavior"></div></div>
      <div class="as-insights">${sd.insights.map(t => `<div class="as-insight" data-as="insight">${UI.esc(t)}</div>`).join('')}</div>
    </div>
  </section>`;
}
function perfCard(sd) {
  return `<section class="card as-card">
    <div class="card-head"><div class="card-title">业绩趋势分析</div>
      <div class="card-extra"><span class="chart-legend"><span class="legend-item"><i class="dot" style="background:#f2a93b"></i>签约金额</span><span class="legend-item"><i class="dot" style="background:#2f7fe0"></i>回款金额</span></span><span class="more-link" data-as="perf-detail">数据明细 ${icon('chevron-right', 12)}</span></div>
    </div>
    <div class="card-body tight"><div class="chart as-perf-chart" data-echart="asPerf"></div></div>
  </section>`;
}
function radarOption(indicators, actual, avg) {
  return {
    tooltip: { trigger: 'item' },
    legend: { show: false },
    radar: {
      center: ['50%', '50%'], radius: '56%', splitNumber: 4,
      indicator: indicators.map((name, i) => ({ name: `${actual[i] != null ? actual[i] : 0}\n${name}`, max: 100 })),
      axisName: { color: '#7d8ca3', fontSize: 11, lineHeight: 15 },
      splitLine: { lineStyle: { color: '#e3ebf5' } },
      splitArea: { areaStyle: { color: ['rgba(247,250,254,.65)', 'rgba(255,255,255,.65)'] } },
      axisLine: { lineStyle: { color: '#e3ebf5' } }
    },
    series: [{
      type: 'radar', symbol: 'circle', symbolSize: 4,
      data: [
        { name: '岗位平均', value: avg, lineStyle: { width: 1.6, color: '#22b573' }, itemStyle: { color: '#22b573' }, areaStyle: { opacity: .05, color: '#22b573' } },
        { name: '实际分值', value: actual, lineStyle: { width: 2, color: '#2f7fe0' }, itemStyle: { color: '#2f7fe0' }, areaStyle: { opacity: .22, color: '#2f7fe0' } }
      ]
    }]
  };
}
function radarData(sd, sc) {
  const p = currentPerson(sc);
  const avg = sd.avgScores;
  const proAct = [p.score.customer, p.score.win, p.score.signed, p.score.collect, p.score.follow];
  const proAvg = [avg.customer, avg.win, avg.signed, avg.collect, avg.follow];
  const dilAct = [p.score.follow, p.score.collab, Math.min(100, Math.round(p.followCount * 4)), Math.min(100, Math.round(p.doneTasks * 10)), p.collectionRate];
  const dilAvg = [avg.follow, avg.collab, Math.min(100, Math.round(avg.follow * 4)), Math.min(100, Math.round(avg.collab * 10)), avg.collect];
  return {
    pro: { indicators: ['客户覆盖', '赢单能力', '合同业绩', '回款质量', '跟进活跃'], actual: proAct, avg: proAvg },
    dil: { indicators: ['跟进频次', '流程协作', '跟进深度', '任务处理', '回款执行'], actual: dilAct, avg: dilAvg }
  };
}
function radarCard(title, chartId, detailKey) {
  return `<section class="card as-card as-radar-card">
    <div class="card-head"><div class="card-title">${title}</div><div class="card-extra"><span class="more-link" data-as="${detailKey}">查看明细 ${icon('chevron-right', 12)}</span></div></div>
    <div class="card-body as-radar-body">
      <div class="chart as-radar-chart" data-echart="${chartId}"></div>
      <div class="as-radar-legend"><span class="legend-item"><i style="background:#22b573"></i>岗位平均</span><span class="legend-item"><i style="background:#2f7fe0"></i>实际分值</span></div>
    </div>
  </section>`;
}
function rankCard(sd) {
  const rows = (state.rankMetric === 'received' ? sd.rankingByReceived : sd.rankingByContract).slice(0, 7);
  return `<section class="card as-card as-rank-card">
    <div class="card-head"><div class="card-title">销售数据排名</div>
      <div class="card-extra"><div class="ac-tabs ac-tabs-sm"><span class="ac-tab ${state.rankMetric === 'signed' ? 'active' : ''}" data-rank-metric="signed">签约额</span><span class="ac-tab ${state.rankMetric === 'received' ? 'active' : ''}" data-rank-metric="received">回款额</span></div><span class="more-link" data-as="rank-detail">完整榜单 ${icon('chevron-right', 12)}</span></div>
    </div>
    <div class="as-rank">${rows.map((r, i) => `<div class="as-rank-row" data-as="rank" data-name="${UI.esc(r.owner)}">
      <span class="as-rank-no ${i < 3 ? 'r' + (i + 1) : ''}">${i + 1}</span>
      ${UI.avatar(r.owner, 'sm')}
      <div class="as-rank-main"><div class="as-rank-name">${UI.esc(r.owner)}</div><div class="as-rank-dept">${UI.esc(A.userDept(r.owner))}<span>|</span>客户 ${r.customerCount} · 合同 ${r.contractCount}</div></div>
      <div class="as-rank-val"><b>${A.fmt((state.rankMetric === 'received' ? r.received : r.signed) / 10000, 2)}</b><i>/万元</i><span>${state.rankMetric === 'received' ? '回款金额' : '签约金额'}</span></div>
    </div>`).join('') || `<div class="text-3 f12" style="padding:14px 18px">暂无排名数据</div>`}</div>
  </section>`;
}

/* ==================== 页面 ==================== */
function render() {
  if (!Biz.can('analysis')) return permissionHTML();
  A.ensureSeeds();
  const sd = salesData();
  const sc = sd.scores;
  return `<div class="page analysis-page as-page">
    ${toolbar()}
    <div class="as-grid">
      <div class="as-col">${cycleCard(sd)}${strengthCard(sd, sc)}${lossCard(sd)}${leadCard(sd)}</div>
      <div class="as-col as-col-mid">${kpiRow(sd)}${evalCard(sd, sc)}${behaviorCard(sd, sc)}${perfCard(sd)}</div>
      <div class="as-col">${radarCard('专业度模型', 'asPro', 'pro-detail')}${radarCard('勤勉度模型', 'asDil', 'dil-detail')}${rankCard(sd)}</div>
    </div>
  </div>`;
}

/* ==================== 图表 ==================== */
function renderCharts() {
  const sd = salesData();
  const sc = sd.scores;
  const dist = cycleDistData(sd);
  C.render('asCycle', {
    tooltip: { trigger: 'item', formatter: '{b}：{c} 个 ({d}%)' },
    legend: { show: false },
    series: [{ type: 'pie', radius: ['62%', '84%'], center: ['50%', '50%'], itemStyle: { borderColor: '#fff', borderWidth: 2 }, label: { show: false }, data: dist }]
  });
  const colors = ['#2f7fe0', '#21b3a3', '#8fc9f2', '#f2a93b', '#e4555f', '#7a6ff0'];
  C.render('asLoss', {
    tooltip: { trigger: 'item', formatter: '{b}：{c}' },
    legend: { show: false },
    series: [{ type: 'pie', radius: ['58%', '80%'], center: ['50%', '50%'], itemStyle: { borderColor: '#fff', borderWidth: 2 }, label: { show: false }, data: sd.lossReasons.map((l, i) => ({ name: l.name, value: l.value, itemStyle: { color: colors[i % colors.length] } })) }]
  });
  const funnelOpt = C.funnel({ data: sd.funnel.filter(f => f.count > 0).map(f => ({ name: f.stage, value: f.count })) });
  if (funnelOpt.series && funnelOpt.series[0]) {
    funnelOpt.series[0].label = { show: true, position: 'inside', color: '#fff', fontSize: 11, formatter: '{b}' };
    funnelOpt.series[0].legend = { show: false };
    funnelOpt.legend = { show: false };
  }
  C.render('asLead', funnelOpt);
  const p = currentPerson(sc);
  C.render('asBehavior', C.donut({
    data: [
      { name: '客户跟进', value: Math.max(1, p.followCount), itemStyle: { color: '#2f7fe0' } },
      { name: '流程办结', value: Math.max(0, p.doneTasks), itemStyle: { color: '#21b3a3' } },
      { name: '商机跟进', value: Math.max(0, p.oppCount), itemStyle: { color: '#8fc9f2' } },
      { name: '合同签订', value: Math.max(0, p.contractCount), itemStyle: { color: '#f2a93b' } },
      { name: '客户覆盖', value: Math.max(0, p.customerCount), itemStyle: { color: '#7a6ff0' } }
    ].filter(d => d.value > 0),
    radius: ['46%', '66%'], showLegend: true
  }));
  const signVals = sd.signByMonth.map(v => A.round(v / 10000, 2));
  const payVals = sd.payByMonth.map(v => A.round(v / 10000, 2));
  C.render('asPerf', C.line({
    categories: sd.months.map(m => m.label), showLegend: false, area: false,
    series: [
      { name: '签约金额', data: signVals, color: '#f2a93b', area: true },
      { name: '回款金额', data: payVals, color: '#2f7fe0' }
    ]
  }));
  const rd = radarData(sd, sc);
  C.render('asPro', radarOption(rd.pro.indicators, rd.pro.actual, rd.pro.avg));
  C.render('asDil', radarOption(rd.dil.indicators, rd.dil.actual, rd.dil.avg));
}

/* ==================== 弹窗 ==================== */
function openRankDetail(name, ctx) {
  const sd = salesData();
  const p = sd.scores.find(x => x.owner === name);
  if (!p) return;
  ctx.modal({
    title: `销售数据 · ${name}`, size: 'lg',
    body: `<div class="rp-preview-meta" style="margin-bottom:14px">${[['所属部门', A.userDept(name)], ['签约金额', A.fmtWan(p.signed) + ' 万元'], ['回款金额', A.fmtWan(p.received) + ' 万元'], ['综合评分', p.total]].map(([k, v]) => `<div class="rp-preview-cell"><span>${k}</span><b>${v}</b></div>`).join('')}</div>
      <div class="detail-list">${[['客户数', p.customerCount + ' 家'], ['商机数', p.oppCount + ' 个'], ['赢单 / 输单', `${p.won} / ${p.lost}`], ['赢单率', p.winRate + '%'], ['合同数', p.contractCount + ' 份'], ['回款率', p.collectionRate + '%'], ['跟进与活动', p.followCount + ' 次'], ['流程办结 / 待办', `${p.doneTasks} / ${p.pendingTasks}`]].map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${v}</b></div>`).join('')}</div>
      <div class="divider"></div><div class="rp-preview-tip">${icon('info', 14)}以上数据由业务中台实时聚合，可在合同中心 / 商机管道查看明细</div>`,
    foot: `<button class="btn" data-close>关闭</button><button class="btn" data-filter-owner>按该人员筛选</button><button class="btn btn-primary" data-go>查看合同明细</button>`,
    onMount(el, close) {
      el.querySelector('[data-filter-owner]').addEventListener('click', () => { close(); state.owner = name; ctx.refresh(); });
      el.querySelector('[data-go]').addEventListener('click', () => { close(); ctx.navigate('/contracts'); });
    }
  });
}
function openFullRank(ctx) {
  const sd = salesData();
  const rows = sd.rankingByContract;
  ctx.modal({
    title: '销售数据排名 · 完整榜单', size: 'lg',
    body: `<div class="table-wrap"><table class="data-table">
      <thead><tr><th style="width:56px">排名</th><th>销售姓名</th><th>部门</th><th style="text-align:right">签约金额(万元)</th><th style="text-align:right">回款金额(万元)</th><th style="text-align:right">合同数</th><th>回款率</th></tr></thead>
      <tbody>${rows.map((r, i) => `<tr><td><span class="as-rank-no ${i < 3 ? 'r' + (i + 1) : ''}" style="display:inline-flex">${i + 1}</span></td><td class="cell-title-link">${UI.esc(r.owner)}</td><td class="text-2">${UI.esc(A.userDept(r.owner))}</td><td class="cell-money">${A.fmtWan(r.signed)}</td><td class="cell-money">${A.fmtWan(r.received)}</td><td class="cell-money">${r.contractCount}</td><td>${r.collectionRate}%</td></tr>`).join('')}</tbody>
    </table></div>`,
    foot: `<button class="btn" data-close>关闭</button><button class="btn btn-primary" data-export>${icon('download', 14)}导出榜单</button>`,
    onMount(el, close) {
      el.querySelector('[data-export]').addEventListener('click', () => {
        A.exportCSV('销售数据排名', [
          { title: '排名', value: r => rows.indexOf(r) + 1 }, { title: '销售姓名', key: 'owner' }, { title: '部门', value: r => A.userDept(r.owner) },
          { title: '签约金额(元)', key: 'signed' }, { title: '回款金额(元)', key: 'received' }, { title: '合同数', key: 'contractCount' }, { title: '回款率(%)', key: 'collectionRate' }
        ], rows);
        ctx.toast('榜单已导出');
      });
    }
  });
}
function openKpiDetail(label, ctx) {
  const sd = salesData();
  ctx.modal({
    title: '指标说明 · ' + label, size: '',
    body: `<div class="detail-list">${[['统计范围', A.rangeOf(state.range).label], ['人员范围', state.owner || '全部人员'], ['签约金额', A.fmtWan(sd.signed) + ' 万元'], ['回款金额', A.fmtWan(sd.received) + ' 万元'], ['商机池（加权）', A.fmtWan(sd.pipeline) + ' 万元'], ['赢单率', sd.winRate + '%'], ['目标完成率', sd.targetRate + '%'], ['目标口径', '已签约 ÷（已签约 + 加权商机池）']].map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${v}</b></div>`).join('')}</div>`,
    foot: `<button class="btn" data-close>关闭</button><button class="btn btn-primary" data-go>查看商机管道</button>`,
    onMount(el, close) { el.querySelector('[data-go]').addEventListener('click', () => { close(); ctx.navigate('/crm/opportunities'); }); }
  });
}
function openEvalDetail(ctx) {
  const sd = salesData();
  const sc = sd.scores;
  const p = currentPerson(sc);
  ctx.modal({
    title: '综合评价 · 评分说明', size: 'lg',
    body: `<div class="table-wrap"><table class="data-table lite-table"><thead><tr><th>指标</th><th style="text-align:right">实际</th><th style="text-align:right">岗位平均</th><th>计算规则</th></tr></thead><tbody>
      <tr><td>专业度评分</td><td class="cell-money">${p.pro}</td><td class="cell-money">${sd.avgScores.pro}</td><td class="text-2">赢单能力 ×40% + 合同业绩 ×35% + 客户覆盖 ×25%</td></tr>
      <tr><td>勤勉度评分</td><td class="cell-money">${p.diligence}</td><td class="cell-money">${sd.avgScores.diligence}</td><td class="text-2">跟进频次 ×40% + 流程协作 ×30% + 回款执行 ×30%</td></tr>
      <tr><td>综合评分</td><td class="cell-money">${p.total}</td><td class="cell-money">${sd.avgScores.total}</td><td class="text-2">专业度 ×55% + 勤勉度 ×45%</td></tr>
    </tbody></table></div>
    <div class="rp-preview-tip mt16">${icon('info', 14)}维度分基于同岗位人员的相对表现归一化（0-100），数据来自合同、商机、回款、跟进与流程任务实时聚合</div>`,
    foot: `<button class="btn" data-close>关闭</button>`
  });
}
function openRadarDetail(kind, ctx) {
  const sd = salesData();
  const sc = sd.scores;
  const p = currentPerson(sc);
  const rd = radarData(sd, sc);
  const model = kind === 'dil' ? rd.dil : rd.pro;
  ctx.modal({
    title: (kind === 'dil' ? '勤勉度模型' : '专业度模型') + ' · 指标明细', size: '',
    body: `<div class="table-wrap"><table class="data-table lite-table"><thead><tr><th>能力指标</th><th style="text-align:right">岗位平均</th><th style="text-align:right">实际分值</th><th>差距</th></tr></thead><tbody>${model.indicators.map((n, i) => {
      const diff = A.round(model.actual[i] - model.avg[i], 0);
      return `<tr><td>${n}</td><td class="cell-money">${model.avg[i]}</td><td class="cell-money">${model.actual[i]}</td><td class="cell-money ${diff >= 0 ? 'text-red' : 'text-green'}">${diff >= 0 ? '+' : ''}${diff}</td></tr>`;
    }).join('')}</tbody></table></div><div class="rp-preview-tip mt16">${icon('info', 14)}实际分值基于 ${UI.esc(p.owner)} 的实时业务数据，岗位平均为当前全部销售人员的均值</div>`,
    foot: `<button class="btn" data-close>关闭</button>`
  });
}
function openCycleDetail(ctx) {
  const sd = salesData();
  ctx.modal({
    title: '跟单周期分析明细', size: '',
    body: `<div class="rp-preview-meta" style="margin-bottom:14px">${[['平均跟单周期', (sd.avgCycle || '--') + ' 天'], ['赢单商机', sd.wonCount + ' 个'], ['输单 / 风险', sd.lostCount + ' 个'], ['赢单率', sd.winRate + '%']].map(([k, v]) => `<div class="rp-preview-cell"><span>${k}</span><b>${v}</b></div>`).join('')}</div>
      <div class="table-wrap"><table class="data-table lite-table"><thead><tr><th>周期区间</th><th style="text-align:right">赢单商机数</th><th style="text-align:right">占比</th></tr></thead><tbody>${sd.cycleBuckets.map(b => `<tr><td>${b.name}</td><td class="cell-money">${b.value}</td><td class="cell-money">${sd.wonCount ? A.pct(b.value, sd.wonCount) : 0}%</td></tr>`).join('')}</tbody></table></div>
      <div class="rp-preview-tip mt16">${icon('info', 14)}跟单周期 = 赢单商机从创建到最近更新（近似成交）的天数，按筛选范围实时计算</div>`,
    foot: `<button class="btn" data-close>关闭</button>`
  });
}
function openLossDetail(ctx) {
  const sd = salesData();
  ctx.modal({
    title: '丢单 / 风险原因分析', size: '',
    body: `<div class="table-wrap"><table class="data-table lite-table"><thead><tr><th>原因</th><th style="text-align:right">数量</th><th style="text-align:right">占比</th><th>改进建议</th></tr></thead><tbody>${sd.lossReasons.map(l => `<tr><td>${UI.esc(l.name)}</td><td class="cell-money">${l.value}</td><td class="cell-money">${sd.lossReasons.reduce((s, x) => s + x.value, 0) ? A.pct(l.value, sd.lossReasons.reduce((s, x) => s + x.value, 0)) : 0}%</td><td class="text-2">${l.name === '竞争对手' ? '前置差异化方案讲解' : l.name === '商机停滞' ? '设置商机滚动提醒' : l.name === '预计成交逾期' ? '重排成交计划并升级支持' : '补充需求确认与决策链信息'}</td></tr>`).join('')}</tbody></table></div><div class="rp-preview-tip mt16">${icon('info', 14)}优先按商机 lostReason 归类；无足够输单样本时按风险因子（竞争对手/停滞/逾期/需求待确认/方案竞争力）实时归类</div>`,
    foot: `<button class="btn" data-close>关闭</button><button class="btn btn-primary" data-go>查看商机管道</button>`,
    onMount(el, close) { el.querySelector('[data-go]').addEventListener('click', () => { close(); ctx.navigate('/crm/opportunities'); }); }
  });
}
function openPerfDetail(ctx) {
  const sd = salesData();
  ctx.modal({
    title: '业绩趋势 · 数据明细', size: '',
    body: `<div class="table-wrap"><table class="data-table lite-table"><thead><tr><th>月份</th><th style="text-align:right">签约金额(万元)</th><th style="text-align:right">回款金额(万元)</th></tr></thead><tbody>${sd.months.map((m, i) => `<tr><td>${m.label}</td><td class="cell-money">${A.fmtWan(sd.signByMonth[i])}</td><td class="cell-money">${A.fmtWan(sd.payByMonth[i])}</td></tr>`).join('')}</tbody></table></div><div class="rp-preview-tip mt16">${icon('info', 14)}本月签约 ${A.fmtWan(sd.monthStats.current)} 万元 · 上月 ${A.fmtWan(sd.monthStats.prev)} 万元 · 去年同期 ${A.fmtWan(sd.monthStats.lastYear)} 万元</div>`,
    foot: `<button class="btn" data-close>关闭</button>`
  });
}
function exportRank(ctx) {
  const sd = salesData();
  A.exportCSV('销售数据排名', [
    { title: '销售姓名', key: 'owner' }, { title: '部门', value: r => A.userDept(r.owner) },
    { title: '签约金额(元)', key: 'signed' }, { title: '回款金额(元)', key: 'received' },
    { title: '合同数', key: 'contractCount' }, { title: '回款率(%)', key: 'collectionRate' },
    { title: '商机数', key: 'oppCount' }, { title: '赢单率(%)', key: 'winRate' }
  ], sd.rankingByContract);
  ctx.toast(`已导出 ${sd.rankingByContract.length} 名销售人员的业绩排行`);
}

/* ==================== 挂载 ==================== */
function mount(ctx) {
  const root = document.querySelector('.as-page');
  if (!root) return;
  renderCharts();

  root.querySelectorAll('[data-as-range]').forEach(tab => tab.addEventListener('click', () => {
    state.range = tab.dataset.asRange;
    ctx.refresh();
  }));
  root.querySelector('[data-as-owner]')?.addEventListener('change', (e) => {
    state.owner = e.target.value;
    ctx.refresh();
  });
  root.querySelectorAll('[data-rank-metric]').forEach(tab => tab.addEventListener('click', () => {
    state.rankMetric = tab.dataset.rankMetric;
    ctx.refresh();
  }));
  root.addEventListener('click', (e) => {
    const el = e.target.closest('[data-as]');
    if (!el) return;
    const act = el.dataset.as;
    const sd = salesData();
    if (act === 'kpi') openKpiDetail(sd, ctx);
    else if (act === 'cycle-detail') openCycleDetail(ctx);
    else if (act === 'cycle-item') ctx.toast(`赢单 ${sd.wonCount} 个 · 输单 ${sd.lostCount} 个 · 平均周期 ${sd.avgCycle || '--'} 天`);
    else if (act === 'loss-detail') openLossDetail(ctx);
    else if (act === 'rank') openRankDetail(el.dataset.name, ctx);
    else if (act === 'rank-detail') openFullRank(ctx);
    else if (act === 'eval-tag') {
      const tag = el.dataset.tag;
      const p = currentPerson(sd.scores);
      const map = {
        '合同专家': `合同 ${p.contractCount} 份、签约 ${A.fmtWan(p.signed)} 万元，位列团队前茅`,
        '销售三冠王': `赢单 ${p.won} 单、赢单率 ${p.winRate}%，连续保持高转化`,
        '客户覆盖王': `覆盖客户 ${p.customerCount} 家，为团队客户资源最广`,
        '回款管控': `回款 ${A.fmtWan(p.received)} 万元，回款率 ${p.collectionRate}%`,
        '协作之星': `办结流程任务 ${p.doneTasks} 条，待办 ${p.pendingTasks} 条`,
        '勤奋之星': `跟进与商机活动 ${p.followCount} 次，客户覆盖 ${p.customerCount} 家，跟进活跃度团队领先`,
        '10年员工': '入职年限超过 10 年，业务经验丰富'
      };
      ctx.modal({
        title: '能力标签 · ' + tag, size: 'sm',
        body: `<div class="ac-reco-ico blue" style="width:44px;height:44px;margin-bottom:12px">${icon('award', 20)}</div><div class="f13" style="line-height:1.9">${UI.esc(map[tag] || '该标签由销售能力模型基于实时业务数据自动生成。')}</div><div class="rp-preview-tip mt16">${icon('sparkles', 14)}标签来源：销售能力评价模型（合同 / 商机 / 回款 / 流程实时数据）</div>`,
        foot: `<button class="btn" data-close>关闭</button>`
      });
    } else if (act === 'score') ctx.toast(`${el.dataset.label}：基于业务中台实时数据计算，可在「评分说明」查看口径`);
    else if (act === 'eval-detail') openEvalDetail(ctx);
    else if (act === 'pro-detail') openRadarDetail('pro', ctx);
    else if (act === 'dil-detail') openRadarDetail('dil', ctx);
    else if (act === 'insight') ctx.toast('行为数据已实时同步至销售能力模型');
    else if (act === 'perf-detail') openPerfDetail(ctx);
    else if (act === 'export-rank') exportRank(ctx);
    else if (act === 'refresh') { ctx.toast('已刷新实时数据'); ctx.refresh(); }
  });
}

export default { render, mount, manualTabs: true };
