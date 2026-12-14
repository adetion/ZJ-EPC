/* ============================================================
   中建数智平台 · 数据报表中心（第二轮 · 9 大业务域 + 报表设计器）
   全部指标由业务中台 Biz 实时聚合（modules/analytics.js），支持筛选 / 下钻 / CSV 导出 / 订阅 / 自助设计
   ============================================================ */
import { icon } from '../core/icons.js';
import * as UI from '../core/ui.js';
import * as C from '../core/charts.js';
import { Biz } from '../core/biz.js';
import * as A from '../modules/analytics.js';

const TABS = [
  { key: 'center', label: '报表中心' },
  { key: 'board', label: '经营看板' },
  { key: 'designer', label: '报表设计器' },
  { key: 'mine', label: '我的报表' },
  { key: 'subscribe', label: '报表订阅' }
];
const FREQS = ['每日 08:30', '每周一 09:00', '每月 1 日 09:00', '每季度首日 09:00'];
const CHANNELS = ['邮件', '站内信', '邮件 + 站内信'];
const state = {
  tab: 'center', range: 'year', dept: '', customerId: '', type: '',
  kw: '', cat: '全部分类'
};
const dsState = A.designerConfigDefault();

function permissionHTML() {
  return `<div class="page"><div class="empty-state" style="padding:80px 0"><div class="empty-icon">${icon('lock', 30)}</div><div class="empty-title">暂无访问权限</div><div class="empty-desc">当前角色（${UI.esc(Biz.currentUser().role)}）未开通该模块权限<br>可在右上角头像菜单「切换演示角色」体验不同角色</div></div></div>`;
}

/* ==================== 通用 ==================== */
function filters() { return { range: state.range, dept: state.dept, customerId: state.customerId, type: state.type }; }
function me() { return A.currentUser().name; }
function chartsOfDef(def) {
  return {
    line: ['折线趋势', 'chart-line', 'blue'], bar: ['柱状分析', 'chart-column', 'teal'], donut: ['结构占比', 'chart-pie', 'purple'],
    rank: ['贡献排行', 'chart-bar', 'cyan'], funnel: ['漏斗转化', 'chart-no-axes-combined', 'orange'], radar: ['能力雷达', 'activity', 'purple'],
    board: ['综合看板', 'layout-dashboard', 'orange'], designer: ['自定义报表', 'wand-sparkles', 'purple']
  }[def.type === 'designer' ? 'designer' : (def.chart || def.key)] || ['数据分析', 'bar-chart-3', 'blue'];
}
function myReports() {
  const u = me();
  return A.reportDefinitions().filter(d => A.userName(d.owner) === u || d.favorite);
}
function subRows() { return A.subscriptionRows(); }
function designerReports() { return A.reportDefinitions().filter(d => d.type === 'designer'); }
function reportCategories() { return [...new Set(A.reportDefinitions().map(d => d.category).filter(Boolean))]; }

/* ==================== 页面骨架 ==================== */
function headHTML() {
  const ov = A.overviewStats(filters());
  return `<div class="rp-head">
    <div class="rp-head-copy">
      <div class="rp-head-title">数据报表中心<span class="rp-head-ver">${A.fmtDateTime(new Date()).slice(0, 10)}</span></div>
      <div class="rp-head-desc">覆盖市场 / 销售 / 合同 / 采购 / 项目 / 客服 / 人事 / 财务 / 行政 9 大业务域，全部指标由业务中台实时聚合，支持自助报表设计</div>
    </div>
    <div class="rp-head-actions">
      <span class="rp-head-chip">${icon('database', 13)} 业务集合 ${ov.datasourceCount} 类 · 实时</span>
      <button class="btn" data-rp="export-all">${icon('download', 14)}导出当前数据</button>
      <button class="btn btn-primary" data-rp-tab="designer">${icon('wand-sparkles', 14)}报表设计器</button>
    </div>
  </div>`;
}
function sel(name, options, value, attrs = '') {
  return `<select class="select rp-select" name="${name}" ${attrs}>${options.map(o => {
    const v = typeof o === 'string' ? o : o.value;
    const l = typeof o === 'string' ? o : o.label;
    return `<option value="${UI.esc(v)}" ${String(v) === String(value) ? 'selected' : ''}>${UI.esc(l)}</option>`;
  }).join('')}</select>`;
}
function filterHTML() {
  const cats = ['全部分类', ...reportCategories()];
  return `<div class="card rp-filter">
    <div class="rp-filter-row">
      <div class="rp-filter-item"><span class="rp-filter-label">时间范围</span>${sel('range', A.rangeOptions(), state.range, 'data-f="range"')}</div>
      <div class="rp-filter-item"><span class="rp-filter-label">所属部门</span>${sel('dept', [{ value: '', label: '全部部门' }, ...A.deptOptions().map(d => ({ value: d, label: d }))], state.dept, 'data-f="dept"')}</div>
      <div class="rp-filter-item"><span class="rp-filter-label">客户</span>${sel('customer', [{ value: '', label: '全部客户' }, ...A.customerOptions()], state.customerId, 'data-f="customerId"')}</div>
      <div class="rp-filter-item"><span class="rp-filter-label">合同类型</span>${sel('type', [{ value: '', label: '全部类型' }, ...A.contractTypeOptions().map(t => ({ value: t, label: t }))], state.type, 'data-f="type"')}</div>
      <div class="rp-filter-item"><span class="rp-filter-label">报表分类</span>${sel('cat', cats, state.cat, 'data-f="cat"')}</div>
      <div class="search-box rp-search">${icon('search', 14)}<input id="rpSearchInput" value="${UI.esc(state.kw)}" placeholder="搜索报表名称 / 说明"></div>
      <button class="btn btn-primary" data-rp="query">${icon('search', 14)}查询</button>
      <button class="btn" data-rp="reset">${icon('refresh-cw', 13)}重置</button>
      <span class="rp-filter-count">当前口径：<b>${UI.esc((A.rangeOf(state.range).label) || '全部')}</b> · 数据实时计算</span>
    </div>
  </div>`;
}
function kpiHTML() {
  const ov = A.overviewStats(filters());
  const items = [
    { key: 'report', v: ov.reportCount, u: '张', l: '报表总数', i: 'table-2', tone: 'blue', tip: '平台内置 9 大业务域报表定义数量' },
    { key: 'domain', v: '9', u: '域', l: '覆盖业务域', i: 'layers', tone: 'purple', tip: '市场/销售/合同/采购/项目/客服/人事/财务/行政' },
    { key: 'contract', v: A.fmtWan(ov.contractAmount), u: '万元', l: '本期签约金额', i: 'file-pen-line', tone: 'green', tip: '筛选范围内合同签订金额' },
    { key: 'received', v: A.fmtWan(ov.received), u: '万元', l: '本期回款金额', i: 'banknote', tone: 'teal', tip: '筛选范围内收款流水金额' },
    { key: 'flows', v: ov.runningFlows, u: '个', l: '在办流程', i: 'git-branch', tone: 'orange', tip: '当前在办流程实例数' },
    { key: 'subs', v: ov.subscriptionCount, u: '个', l: '订阅任务', i: 'bookmark', tone: 'cyan', tip: '已创建的报表订阅任务' }
  ];
  return `<div class="kpi-strip rp-kpi">${items.map(it => `<div class="kpi-item pointer" data-kpi="${it.key}" data-rp-kpi="${it.tip}">
    <div class="rp-kpi-ico ${it.tone}">${icon(it.i, 16)}</div>
    <div class="kpi-value">${it.v}${it.u ? `<span class="unit">${it.u}</span>` : ''}</div>
    <div class="kpi-label">${it.l}</div></div>`).join('')}</div>`;
}
function tabsHTML() {
  const tabCount = (k) => k === 'center' ? A.reportDefinitions().length : k === 'mine' ? myReports().length : k === 'subscribe' ? subRows().length : k === 'designer' ? designerReports().length : A.DOMAIN_META.length;
  return `<div class="card rp-tabsbar"><div class="widget-head-tabs">
    <div class="card-title">报表目录</div>
    <div class="tabs rp-tabs">${TABS.map(t => `<div class="tab ${state.tab === t.key ? 'active' : ''}" data-rp-tab="${t.key}">${t.label}<span class="tab-count">${tabCount(t.key)}</span></div>`).join('')}</div>
    <div class="card-extra"><span class="icon-refresh" data-rp="refresh" title="刷新数据">${icon('refresh-cw', 13)}</span><span class="more-link" data-rp-tab="subscribe">订阅管理 ${icon('chevron-right', 12)}</span></div>
  </div></div>`;
}

/* ==================== 报表中心 ==================== */
function defRow(def) {
  const [badge, ic, tone] = chartsOfDef(def);
  return `<tr>
    <td style="width:28%"><div class="rp-row-name"><div class="rp-row-ico ${tone}">${icon(ic, 15)}</div>
      <div class="rp-row-main"><div class="rp-row-title" data-open-report="${def.id}">${UI.esc(def.name)}</div><div class="rp-row-desc">${UI.esc(def.desc || '')}</div></div></div></td>
    <td style="width:10%">${UI.tag(def.category || '经营分析', 'blue')}</td>
    <td style="width:10%"><span class="rp-owner">${UI.avatar(def.owner, 'sm')}<span>${UI.esc(def.owner)}</span></span></td>
    <td style="width:9%"><span class="tag tag-gray">${badge}</span></td>
    <td style="width:13%" class="mono text-2">${A.fmtDateTime(def.updatedAt || def.createdAt)}</td>
    <td style="width:7%;text-align:right" class="mono text-2">${def.views || 0}</td>
    <td style="width:17%"><div class="rp-row-ops">
      <span class="link-btn" data-open-report="${def.id}">查看</span>
      ${def.type === 'designer' ? `<span class="link-btn" data-edit-designer="${def.id}">设计</span>` : ''}
      <span class="link-btn" data-sub-report="${def.id}">订阅</span>
      <span class="link-btn" data-export-report="${def.id}">导出</span>
      <span class="rp-fav ${def.favorite ? 'on' : ''}" data-fav-report="${def.id}" title="${def.favorite ? '取消收藏' : '收藏'}">${icon('star', 13)}</span>
    </div></td></tr>`;
}
function featCard(def) {
  const [badge, ic] = chartsOfDef(def);
  return `<section class="card rp-feat" data-open-report="${def.id}">
    <div class="rp-feat-top"><div class="rp-feat-ico">${icon(ic, 20)}</div><span class="tag tag-blue">${UI.esc(def.category || '经营分析')}</span><span class="rp-feat-hot">${icon('eye', 13)}${def.views || 0}</span></div>
    <div class="rp-feat-name">${UI.esc(def.name)}</div>
    <div class="rp-feat-desc">${UI.esc(def.desc || '')}</div>
    <div class="rp-feat-foot"><span class="rp-feat-owner">${UI.avatar(def.owner, 'sm')}${UI.esc(def.owner)}</span><span class="text-3 f11 mono">${badge} · ${A.fmtDateShort(def.updatedAt || def.createdAt)}</span></div>
  </section>`;
}
function centerPanel() {
  const defs = A.reportDefinitions();
  const kw = state.kw.trim().toLowerCase();
  const filtered = defs.filter(d => {
    if (state.cat !== '全部分类' && d.category !== state.cat) return false;
    if (kw && !(`${d.name}${d.category}${d.owner}${d.desc || ''}`.toLowerCase().includes(kw))) return false;
    return true;
  });
  const hot = [...defs].sort((a, b) => (b.views || 0) - (a.views || 0)).slice(0, 4);
  const ov = A.overviewStats(filters());
  const domainCount = new Set(defs.map(d => d.domain).filter(Boolean)).size;
  return `<div class="rp-panel">
    ${hot.length ? `<div class="rp-featured">${hot.map(featCard).join('')}</div>` : ''}
    <section class="card rp-list-card">
      <div class="card-head"><div class="card-title">报表目录</div>
        <div class="card-extra"><span class="rp-sort-tip">共 ${defs.length} 张报表 · ${A.DOMAIN_META.length} 大业务域 · 当前筛选 ${filtered.length} 张</span><span class="more-link" data-rp-tab="designer">自定义报表 ${icon('chevron-right', 12)}</span></div>
      </div>
      <div class="table-wrap"><table class="data-table">
        <thead><tr><th>报表名称</th><th>分类</th><th>负责人</th><th>分析形态</th><th>更新时间</th><th style="text-align:right">查看</th><th>操作</th></tr></thead>
        <tbody>${filtered.length ? filtered.map(defRow).join('') : `<tr><td colspan="7">${UI.empty('未找到符合条件的报表', '请调整报表分类或搜索关键词', 'search')}</td></tr>`}</tbody>
      </table></div>
      <div class="table-footer"><span class="table-tip">9 域报表：${A.DOMAIN_REPORTS.length} 张 · 覆盖业务域 ${domainCount}/${A.DOMAIN_META.length} · 数据口径 ${A.rangeOf(state.range).label} · 签约 ${A.fmtWan(ov.contractAmount)} 万元 · 回款 ${A.fmtWan(ov.received)} 万元</span></div>
    </section>
  </div>`;
}

/* ==================== 经营看板 ==================== */
function boardMetric(label, value, unit, chip, tone) {
  return `<div class="card rp-bmetric"><div class="rp-bmetric-top"><span class="rp-bmetric-label">${label}</span><span class="rp-bmetric-chip ${tone}">${chip}</span></div>
    <div class="rp-bmetric-value">${value}${unit ? `<span class="unit">${unit}</span>` : ''}</div></div>`;
}
function domainStrip(domainKpi) {
  return `<div class="rp-domains">${domainKpi.map(k => {
    const meta = A.domainMeta(k.id);
    return `<div class="rp-domain-card" data-drill="${k.route}">
      <div class="rp-domain-top"><span class="rp-domain-ico ${meta.color}">${icon(meta.icon, 15)}</span><span class="rp-domain-name">${UI.esc(meta.name)}</span></div>
      <div class="rp-domain-value">${k.value}<span class="unit">${k.unit}</span></div>
      <div class="rp-domain-sub">${UI.esc(k.sub || '')}</div>
    </div>`;
  }).join('')}</div>`;
}
function chartCard(title, id, extra = '', cls = '', bodyCls = 'sm') {
  return `<section class="card ${cls}">
    <div class="card-head"><div class="card-title">${title}</div><div class="card-extra">${extra}</div></div>
    <div class="card-body tight"><div class="chart ${bodyCls}" data-echart="${id}"></div></div>
  </section>`;
}
function boardPanel() {
  const b = A.boardData(filters());
  const ctRows = b.ct.list.slice(0, 6);
  const flowRows = b.fl.flowRows.slice(0, 6);
  return `<div class="rp-panel">
    <div class="rp-bmetrics">
      ${boardMetric('合同签约额', A.fmtWan(b.kpis.contractAmount), '万元', `回款率 ${b.kpis.collectionRate}%`, 'blue')}
      ${boardMetric('已回款金额', A.fmtWan(b.kpis.received), '万元', `收款 ${b.ct.pays.length} 笔`, 'up')}
      ${boardMetric('项目合同额', A.fmtWan(b.kpis.projectAmount), '万元', `平均进度 ${b.kpis.projectProgress}%`, 'warn')}
      ${boardMetric('在办流程', b.kpis.runningFlows, '个', `已办结 ${b.fl.approved} 个`, 'blue')}
    </div>
    ${domainStrip(b.domainKpi)}
    <div class="rp-board">
      <section class="card rp-span2">
        <div class="card-head"><div class="card-title">合同签约与回款趋势</div><div class="card-extra"><span class="chart-legend"><span class="legend-item"><i style="background:#2f7fe0"></i>签约金额</span><span class="legend-item"><i style="background:#21b3a3"></i>回款金额</span></span><span class="more-link" data-drill="/contracts">合同中心 ${icon('chevron-right', 12)}</span></div></div>
        <div class="card-body tight"><div class="chart" data-echart="rpSign"></div></div>
      </section>
      ${chartCard('项目金额分布', 'rpDist', '<span class="tag tag-blue">按业务类型</span>')}
      ${chartCard('采购支出趋势', 'rpPurchase', '<span class="rp-unit-tip">单位：万元</span>')}
      ${chartCard('费用类型结构', 'rpExpense', `<span class="more-link" data-drill="/finance/center?tab=expense">费控中心 ${icon('chevron-right', 12)}</span>`)}
      ${chartCard('客户贡献排行', 'rpCustomer', '<span class="tag tag-gray">签约金额(万元)</span>')}
      <section class="card rp-span2">
        <div class="card-head"><div class="card-title">流程量趋势与环节耗时</div><div class="card-extra"><span class="chart-legend"><span class="legend-item"><i style="background:#2f7fe0"></i>发起量</span><span class="legend-item"><i style="background:#f2a93b"></i>办结量</span></span><span class="more-link" data-drill="/workflow">流程中心 ${icon('chevron-right', 12)}</span></div></div>
        <div class="card-body tight"><div class="chart sm" data-echart="rpFlow"></div></div>
      </section>
      ${chartCard('流程分类占比', 'rpFlowCat', '<span class="tag tag-blue">实时</span>')}
      <section class="card rp-span2">
        <div class="card-head"><div class="card-title">市场活动投入产出</div><div class="card-extra"><span class="chart-legend"><span class="legend-item"><i style="background:#2f7fe0"></i>预算</span><span class="legend-item"><i style="background:#f2a93b"></i>实际成本</span></span><span class="more-link" data-drill="/boards/market">市场看板 ${icon('chevron-right', 12)}</span></div></div>
        <div class="card-body tight"><div class="chart sm" data-echart="rpMarket"></div></div>
      </section>
      ${chartCard('项目风险分布', 'rpProjectRisk', `<span class="more-link" data-drill="/boards/project">项目看板 ${icon('chevron-right', 12)}</span>`)}
      ${chartCard('财务收支趋势', 'rpFinance', '<span class="tag tag-gray">万元</span>')}
      ${chartCard('人事招聘漏斗', 'rpHR', `<span class="more-link" data-drill="/boards/hr">人事看板 ${icon('chevron-right', 12)}</span>`)}
      ${chartCard('采购质检结构', 'rpQuality', `<span class="more-link" data-drill="/boards/purchase">采购看板 ${icon('chevron-right', 12)}</span>`)}
      ${chartCard('客服续约结构', 'rpService', `<span class="more-link" data-drill="/boards/flow">客服看板 ${icon('chevron-right', 12)}</span>`)}
      <section class="card rp-span2">
        <div class="card-head"><div class="card-title">行政公文办理状态</div><div class="card-extra"><span class="more-link" data-drill="/docs/official">公文管理 ${icon('chevron-right', 12)}</span></div></div>
        <div class="card-body tight"><div class="chart sm" data-echart="rpAdmin"></div></div>
      </section>
      <section class="card rp-span3">
        <div class="card-head"><div class="card-title">业务明细下钻</div><div class="card-extra"><span class="rp-sort-tip">合同明细 · 流程效率（实时数据）</span></div></div>
        <div class="rp-two-tables">
          <div class="table-wrap"><table class="data-table lite-table">
            <thead><tr><th>合同名称</th><th>客户</th><th style="text-align:right">合同金额(元)</th><th>状态</th></tr></thead>
            <tbody>${ctRows.length ? ctRows.map(c => `<tr><td class="cell-title-link" data-drill="/contracts">${UI.esc(c.name)}</td><td class="text-2">${UI.esc(c.customerName)}</td><td class="cell-money">${A.fmt(c.amount, 2)}</td><td>${UI.tag(c.status, c.status === '执行中' ? 'green' : 'blue')}</td></tr>`).join('') : `<tr><td colspan="4">${UI.empty('暂无合同数据')}</td></tr>`}</tbody>
          </table></div>
          <div class="table-wrap"><table class="data-table lite-table">
            <thead><tr><th>流程</th><th>业务域</th><th style="text-align:right">实例</th><th style="text-align:right">平均耗时</th></tr></thead>
            <tbody>${flowRows.length ? flowRows.map(f => `<tr><td class="cell-title-link" data-drill="/workflow">${UI.esc(f.name)}</td><td class="text-2">${UI.esc(f.category || '--')}</td><td class="cell-money">${f.total}</td><td class="cell-money">${f.avgHours ? f.avgHours + 'h' : '--'}</td></tr>`).join('') : `<tr><td colspan="4">${UI.empty('暂无流程数据')}</td></tr>`}</tbody>
          </table></div>
        </div>
      </section>
    </div>
  </div>`;
}
function emptyOption(name) { return C.donut({ data: [{ name: name || '暂无数据', value: 1 }], radius: ['44%', '66%'], showLegend: false }); }
function renderBoardCharts() {
  const b = A.boardData(filters());
  C.render('rpSign', C.line({
    categories: b.buckets.map(x => x.label), showLegend: false, area: false,
    series: [
      { name: '签约金额', data: b.signSeries.map(v => A.round(v / 10000, 2)), color: '#2f7fe0' },
      { name: '回款金额', data: b.paySeries.map(v => A.round(v / 10000, 2)), color: '#21b3a3' }
    ]
  }));
  C.render('rpDist', b.projectType.length ? C.donut({ data: b.projectType, radius: ['44%', '66%'], showLegend: true }) : emptyOption());
  C.render('rpPurchase', C.bar({ categories: b.buckets.map(x => x.label), showLegend: false, barWidth: 12, series: [{ name: '采购金额', data: b.purchaseSeries.map(v => A.round(v / 10000, 2)), color: '#f2a93b' }] }));
  C.render('rpExpense', b.expenseType.length ? C.donut({ data: b.expenseType, radius: ['44%', '66%'], showLegend: true }) : emptyOption());
  C.render('rpCustomer', C.horizontalRank({ data: b.customerRank.length ? b.customerRank.map(x => ({ ...x, value: A.round(x.value / 10000, 2) })) : [{ name: '暂无数据', value: 0 }] }));
  C.render('rpFlow', C.bar({
    categories: b.buckets.map(x => x.label), showLegend: false, barWidth: 9,
    series: [{ name: '发起量', data: b.fl.trendStart, color: '#2f7fe0' }, { name: '办结量', data: b.fl.trendDone, color: '#f2a93b' }]
  }));
  C.render('rpFlowCat', b.flowCategory.length ? C.donut({ data: b.flowCategory, radius: ['46%', '68%'], showLegend: true }) : emptyOption());
  C.render('rpMarket', b.marketCampaign.length ? C.bar({
    categories: b.marketCampaign.map(x => x.name), showLegend: false, barWidth: 10,
    series: [{ name: '预算(万元)', data: b.marketCampaign.map(x => x.budget), color: '#2f7fe0' }, { name: '成本(万元)', data: b.marketCampaign.map(x => x.cost), color: '#f2a93b' }]
  }) : emptyOption());
  C.render('rpProjectRisk', b.projectRisk.length ? C.donut({ data: b.projectRisk, radius: ['46%', '68%'], showLegend: true }) : emptyOption());
  C.render('rpFinance', b.financeTrend.labels.length ? C.bar({
    categories: b.financeTrend.labels, showLegend: false, barWidth: 9,
    series: [{ name: '收款(万元)', data: b.financeTrend.in.map(v => A.round(v / 10000, 2)), color: '#21b3a3' }, { name: '付款(万元)', data: b.financeTrend.out.map(v => A.round(v / 10000, 2)), color: '#f2a93b' }]
  }) : emptyOption());
  C.render('rpHR', b.hrFunnel.length ? C.funnel({ data: b.hrFunnel.filter(x => x.value > 0) }) : emptyOption());
  C.render('rpQuality', b.purchaseQuality.length ? C.donut({ data: b.purchaseQuality, radius: ['46%', '68%'], showLegend: true }) : emptyOption());
  C.render('rpService', b.serviceRenew.length ? C.donut({ data: b.serviceRenew, radius: ['46%', '68%'], showLegend: true }) : emptyOption());
  C.render('rpAdmin', b.adminDoc.length ? C.donut({ data: b.adminDoc, radius: ['46%', '68%'], showLegend: true }) : emptyOption());
}

/* ==================== 图表规格 → ECharts ==================== */
function radarOptionFrom(spec) {
  const max = Math.max(1, ...spec.series.map(v => A.num(v))) * 1.15;
  return {
    tooltip: { trigger: 'item' },
    legend: { show: false },
    radar: {
      center: ['50%', '49%'], radius: '60%', splitNumber: 4,
      indicator: spec.indicators.map(name => ({ name, max: A.round(max, 0) })),
      axisName: { color: '#7d8ca3', fontSize: 11 },
      splitLine: { lineStyle: { color: '#e3ebf5' } },
      splitArea: { areaStyle: { color: ['rgba(247,250,254,.65)', 'rgba(255,255,255,.65)'] } },
      axisLine: { lineStyle: { color: '#e3ebf5' } }
    },
    series: [{ type: 'radar', symbol: 'circle', symbolSize: 4, data: [{ name: '实际值', value: spec.series, lineStyle: { width: 2, color: '#2f7fe0' }, itemStyle: { color: '#2f7fe0' }, areaStyle: { opacity: .22, color: '#2f7fe0' } }] }]
  };
}
function specOption(chart) {
  const type = chart.type;
  if (type === 'line') return C.line({ categories: chart.categories, series: chart.series, showLegend: chart.legend !== false && chart.series.length > 1, area: chart.area });
  if (type === 'area') return C.line({ categories: chart.categories, series: chart.series, showLegend: chart.series.length > 1, area: true });
  if (type === 'donut' || type === 'pie') return C.donut({ data: chart.data, radius: ['44%', '68%'], showLegend: true });
  if (type === 'funnel') return C.funnel({ data: chart.data });
  if (type === 'rank') return C.horizontalRank({ data: chart.data && chart.data.length ? chart.data : [{ name: '暂无数据', value: 0 }] });
  if (type === 'radar') return radarOptionFrom(chart);
  return C.bar({ categories: chart.categories, series: chart.series, showLegend: chart.legend !== false && chart.series.length > 1, barWidth: 12 });
}
function chartSpecFromDesigner(agg, type) {
  const data = agg.groups;
  if (type === 'donut' || type === 'pie') return { type: 'donut', data };
  if (type === 'funnel') return { type: 'funnel', data: data.slice().sort((a, b) => b.value - a.value) };
  if (type === 'radar') return { type: 'radar', indicators: data.slice(0, 6).map(d => d.name.length > 6 ? d.name.slice(0, 6) : d.name), series: data.slice(0, 6).map(d => d.value) };
  if (type === 'line') return { type: 'line', categories: agg.labels, series: [{ name: agg.metric.label, data: agg.values }], legend: false };
  return { type: 'bar', categories: agg.labels, series: [{ name: agg.metric.label, data: agg.values }], legend: false };
}

/* ==================== 报表视图（旧报表 + 9 域报表 + 设计器报表） ==================== */
function legacyPreviewData(def) {
  const f = filters();
  const b = A.boardData(f);
  const key = def.key || def.category;
  if (key === 'contracts' || def.category === '合同分析') {
    return {
      route: '/contracts',
      summary: [['合同数量', `${b.ct.list.length} 份`], ['签约金额', `${A.fmtWan(b.ct.amount)} 万元`], ['回款金额', `${A.fmtWan(b.ct.received)} 万元`], ['回款率', `${b.ct.collectionRate}%`]],
      charts: [{ id: 'pvC1', opt: C.line({ categories: b.buckets.map(x => x.label), showLegend: false, series: [{ name: '签约金额(万元)', data: b.signSeries.map(v => A.round(v / 10000, 2)), color: '#2f7fe0' }, { name: '回款金额(万元)', data: b.paySeries.map(v => A.round(v / 10000, 2)), color: '#21b3a3' }] }) }],
      table: { columns: [{ title: '合同名称', key: 'name' }, { title: '客户', key: 'customerName' }, { title: '合同金额', value: r => A.fmt(r.amount, 2) }, { title: '已回款', value: r => A.fmt(r.received, 2) }, { title: '状态', key: 'status' }, { title: '签订日期', key: 'signDate' }], rows: b.ct.list },
      entity: 'contracts'
    };
  }
  if (key === 'projects' || def.category === '项目分析' && def.key === 'projects') {
    return {
      route: '/projects',
      summary: [['项目数量', `${b.pj.list.length} 个`], ['项目金额', `${A.fmtWan(b.pj.amount)} 万元`], ['平均进度', `${b.pj.avgProgress}%`], ['逾期里程碑', `${b.pj.overdueMilestones.length} 项`]],
      charts: [{ id: 'pvC2', opt: C.bar({ categories: b.pj.byType.map(x => x.name), showLegend: false, series: [{ name: '项目金额(万元)', data: b.pj.byType.map(x => A.round(x.value / 10000, 2)), color: '#21b3a3' }] }) }],
      table: { columns: [{ title: '项目名称', key: 'name' }, { title: '客户', key: 'customer' }, { title: '项目金额', value: r => A.fmt(r.amount, 2) }, { title: '进度', value: r => `${r.progress}%` }, { title: '阶段', key: 'stage' }, { title: '项目经理', key: 'manager' }], rows: b.pj.list },
      entity: 'projects'
    };
  }
  if (key === 'purchase') {
    return {
      route: '/purchase/center',
      summary: [['采购申请', `${b.pu.reqCount} 条`], ['采购订单', `${b.pu.orderCount} 单`], ['采购金额', `${A.fmtWan(b.pu.orderAmount)} 万元`], ['合格供应商', `${b.pu.qualifiedSupplier} 家`]],
      charts: [{ id: 'pvC3', opt: C.bar({ categories: b.buckets.map(x => x.label), showLegend: false, series: [{ name: '采购订单金额(万元)', data: b.pu.trendOrder.map(v => A.round(v / 10000, 2)), color: '#f2a93b' }] }) }],
      table: { columns: [{ title: '采购订单', key: 'title' }, { title: '供应商', key: 'supplierName' }, { title: '项目', key: 'projectName' }, { title: '金额', value: r => A.fmt(r.amount, 2) }, { title: '状态', key: 'status' }, { title: '下单日期', key: 'orderDate' }], rows: b.pu.orders },
      entity: 'purchaseOrders'
    };
  }
  if (key === 'expense') {
    return {
      route: '/finance/center?tab=expense',
      summary: [['报销单', `${b.ex.count} 单`], ['报销金额', `${A.fmtWan(b.ex.amount)} 万元`], ['已付款', `${A.fmtWan(b.ex.paid)} 万元`], ['预算执行率', `${b.ex.budgetRate}%`]],
      charts: [{ id: 'pvC4', opt: b.expenseType.length ? C.donut({ data: b.expenseType, radius: ['48%', '72%'], showLegend: true }) : emptyOption() }],
      table: { columns: [{ title: '报销单', key: 'title' }, { title: '类型', key: 'type' }, { title: '申请人', key: 'applicant' }, { title: '部门', key: 'dept' }, { title: '金额', value: r => A.fmt(r.amount, 2) }, { title: '状态', key: 'status' }], rows: b.ex.list },
      entity: 'expenseClaims'
    };
  }
  if (key === 'customers') {
    return {
      route: '/crm/customers',
      summary: [['客户数量', `${b.cu.rows.length} 家`], ['客户合同额', `${A.fmtWan(b.cu.totalContract)} 万元`], ['客户回款', `${A.fmtWan(b.cu.totalReceived)} 万元`], ['商机池', `${A.fmtWan(b.cu.totalPipeline)} 万元`]],
      charts: [{ id: 'pvC5', opt: C.horizontalRank({ data: b.customerRank.length ? b.customerRank.map(x => ({ ...x, value: A.round(x.value / 10000, 2) })) : [{ name: '暂无数据', value: 0 }] }) }],
      table: { columns: [{ title: '客户', value: r => r.fullName }, { title: '等级', value: r => `${r.level} 类` }, { title: '合同额', value: r => A.fmt(r.contractAmount, 2) }, { title: '回款额', value: r => A.fmt(r.received, 2) }, { title: '商机池', value: r => A.fmt(r.pipeline, 2) }, { title: '贡献评分', value: r => r.score }], rows: b.cu.rows },
      entity: 'customers'
    };
  }
  if (key === 'flows') {
    return {
      route: '/workflow',
      summary: [['流程实例', `${b.fl.total} 个`], ['在办流程', `${b.fl.running} 个`], ['平均耗时', `${b.fl.avgHours || '--'}h`], ['超期任务', `${b.fl.overdueTasks.length} 条`]],
      charts: [{ id: 'pvC6', opt: C.bar({ categories: b.fl.byCategory.map(x => x.name), showLegend: false, barWidth: 14, series: [{ name: '流程实例', data: b.fl.byCategory.map(x => x.total), color: '#7a6ff0' }] }) }],
      table: { columns: [{ title: '流程', value: r => r.name }, { title: '业务域', key: 'category' }, { title: '实例数', key: 'total' }, { title: '在办', key: 'running' }, { title: '平均耗时(h)', value: r => r.avgHours || '--' }], rows: b.fl.flowRows },
      entity: 'workflow'
    };
  }
  return {
    route: '/reports?tab=board',
    summary: [['签约金额', `${A.fmtWan(b.kpis.contractAmount)} 万元`], ['回款金额', `${A.fmtWan(b.kpis.received)} 万元`], ['项目合同额', `${A.fmtWan(b.kpis.projectAmount)} 万元`], ['在办流程', `${b.kpis.runningFlows} 个`]],
    charts: [
      { id: 'pvC7', opt: C.line({ categories: b.buckets.map(x => x.label), showLegend: false, series: [{ name: '签约金额(万元)', data: b.signSeries.map(v => A.round(v / 10000, 2)), color: '#2f7fe0' }] }) },
      { id: 'pvC8', opt: C.horizontalRank({ data: b.customerRank.length ? b.customerRank : [{ name: '暂无数据', value: 0 }] }) }
    ],
    table: { columns: [{ title: '合同名称', key: 'name' }, { title: '客户', key: 'customerName' }, { title: '金额', value: r => A.fmt(r.amount, 2) }, { title: '状态', key: 'status' }], rows: b.ct.list },
    entity: 'reports'
  };
}
function reportView(def) {
  if (def.type === 'designer') {
    const cfg = def.config || A.designerConfigDefault();
    const agg = A.runDesigner(cfg);
    return {
      route: agg.dataset.route,
      summary: [[agg.dimension.label, `${agg.groups.length} 组`], [agg.metric.label, A.fmt(agg.total, 2)], ['数据集', agg.dataset.label], ['数据行数', `${agg.rowCount} 行`]],
      charts: [{ id: 'pvDesigner', opt: specOption(chartSpecFromDesigner(agg, cfg.chart)) }],
      table: {
        columns: [{ title: agg.dimension.label, key: 'name' }, { title: agg.metric.label, value: r => A.fmt(r.value, 2) }].concat(
          (agg.metric.agg === 'sum' || agg.metric.agg === 'count')
            ? [{ title: '占比', value: r => A.pct(r.value, agg.total) + '%' }]
            : [{ title: '指标类型', value: () => agg.metric.agg === 'ratio' ? '比率' : '均值' }]
        ),
        rows: agg.groups
      },
      entity: agg.dataset.entity
    };
  }
  if (def.domain && A.DOMAIN_REPORTS.some(r => r.key === def.key)) {
    const spec = A.runDomainReport(def.key, filters());
    return { route: spec.route, summary: spec.summary, charts: [{ id: 'pvDomain', opt: specOption(spec.chart) }], table: spec.table, entity: spec.entity };
  }
  return legacyPreviewData(def);
}
function openPreview(id, ctx) {
  const def = A.findReport(id);
  if (!def) return;
  Biz.update('reports', id, { views: (def.views || 0) + 1 });
  const data = reportView(def);
  const drillLabel = {
    '/contracts': '合同中心', '/projects': '项目中心', '/purchase/center': '采购中心', '/finance/center?tab=expense': '费控中心',
    '/crm/customers': '客户中心', '/workflow': '流程中心', '/boards/market': '市场看板', '/boards/sales': '销售看板',
    '/boards/contract': '合同看板', '/boards/purchase': '采购看板', '/boards/project': '项目看板', '/boards/flow': '客服看板',
    '/boards/hr': '人事看板', '/boards/finance': '财务看板', '/boards/admin': '行政看板', '/docs/official': '公文管理'
  }[data.route] || '业务中台';
  const rows = data.table.rows || [];
  ctx.modal({
    title: `报表预览 · ${def.name}`, size: 'xl', hero: true,
    body: `<div class="rp-preview">
      <div class="rp-preview-meta">${[['报表分类', def.category || '经营分析'], ['负责人', def.owner || me()], ['数据口径', A.rangeOf(state.range).label], ['更新时间', A.fmtDateTime(def.updatedAt || def.createdAt)]].map(([k, v]) => `<div class="rp-preview-cell"><span>${k}</span><b>${UI.esc(v)}</b></div>`).join('')}</div>
      <div class="rp-summary-strip">${data.summary.map(([k, v]) => `<div class="rp-summary-cell"><span>${UI.esc(k)}</span><b>${UI.esc(v)}</b></div>`).join('')}</div>
      <div class="rp-preview-charts">${data.charts.map(c => `<div class="rp-preview-chartbox"><div class="chart" data-echart="${c.id}"></div></div>`).join('')}</div>
      <div class="rp-preview-table"><div class="rp-preview-subtitle">${icon('table-2', 14)} 明细数据（共 ${rows.length} 条${rows.length > 8 ? '，显示前 8 条' : ''}）</div>
        <div class="table-wrap"><table class="data-table lite-table"><thead><tr>${data.table.columns.map(c => `<th>${c.title}</th>`).join('')}</tr></thead>
        <tbody>${rows.length ? rows.slice(0, 8).map(r => `<tr>${data.table.columns.map(c => `<td class="${/金额|额|进度|评分|耗时|数量|占比|得分/.test(c.title || '') ? 'cell-money' : ''}">${UI.esc(typeof c.value === 'function' ? c.value(r) : (r[c.key] == null ? '--' : r[c.key]))}</td>`).join('')}</tr>`).join('') : `<tr><td colspan="${data.table.columns.length}">${UI.empty('当前筛选条件下暂无数据')}</td></tr>`}</tbody></table></div>
      </div>
      <div class="rp-preview-tip">${icon('info', 14)}数据口径：中建数智平台 · 业务中台实时聚合，统计截止 ${A.fmtDateTime(new Date()).slice(0, 10)}，可下钻至业务看板/中心查看明细</div>
    </div>`,
    foot: `<span class="text-3 f12" style="margin-right:auto">数据源：业务中台 · ${UI.esc(A.rangeOf(state.range).label)}</span>
      <button class="btn" data-pv-close>关闭</button>
      <button class="btn" data-pv-export>${icon('download', 14)}导出 CSV</button>
      <button class="btn btn-primary" data-pv-drill>${icon('arrow-right', 14)}下钻${drillLabel}</button>`,
    onMount(el, close) {
      data.charts.forEach(c => { const node = el.querySelector(`[data-echart="${c.id}"]`); if (node) C.render(node, c.opt); });
      el.querySelector('[data-pv-close]').addEventListener('click', close);
      el.querySelector('[data-pv-export]').addEventListener('click', () => {
        A.exportCSV(def.name, data.table.columns, rows);
        ctx.toast(`已导出「${def.name}」${rows.length} 条数据`);
      });
      el.querySelector('[data-pv-drill]').addEventListener('click', () => { close(); ctx.navigate(data.route); });
    }
  });
}

/* ==================== 报表设计器 ==================== */
function dsChartSpec() {
  const agg = A.runDesigner(dsState);
  return chartSpecFromDesigner(agg, dsState.chart);
}
function designerPanel() {
  const ds = A.designerDataset(dsState.dataset);
  const agg = A.runDesigner(dsState);
  const chartSpec = chartSpecFromDesigner(agg, dsState.chart);
  const saved = designerReports();
  return `<div class="rp-panel rp-designer">
    <div class="rp-ds-grid">
      <section class="card rp-ds-config">
        <div class="card-head"><div class="card-title">报表设计器</div><div class="card-extra"><span class="tag tag-blue">数据集 → 维度 → 指标 → 图表</span></div></div>
        <div class="card-body">
          <div class="rp-ds-step">1 · 选择数据集</div>
          ${sel('ds-dataset', A.DESIGNER_DATASETS.map(d => ({ value: d.key, label: d.label })), dsState.dataset, 'data-ds="dataset"')}
          <div class="rp-ds-step">2 · 时间范围</div>
          ${sel('ds-range', A.rangeOptions(), dsState.range, 'data-ds="range"')}
          <div class="rp-ds-step">3 · 分析维度</div>
          ${sel('ds-dim', ds.dims.map(d => ({ value: d.key, label: d.label })), dsState.dimension, 'data-ds="dimension"')}
          <div class="rp-ds-step">4 · 统计指标</div>
          ${sel('ds-metric', ds.metrics.map(m => ({ value: m.key, label: m.label })), dsState.metric, 'data-ds="metric"')}
          <div class="rp-ds-step">5 · 展示数量</div>
          ${sel('ds-top', [{ value: 6, label: 'Top 6' }, { value: 8, label: 'Top 8' }, { value: 10, label: 'Top 10' }, { value: 15, label: 'Top 15' }], dsState.topN, 'data-ds="topN"')}
          <div class="rp-ds-step">6 · 图表类型</div>
          <div class="rp-ds-charttypes">${A.DESIGNER_CHART_TYPES.map(t => `<span class="rp-ds-ct ${dsState.chart === t.key ? 'active' : ''}" data-ds-chart="${t.key}">${icon(t.icon, 14)}${t.label}</span>`).join('')}</div>
          <div class="rp-ds-step">7 · 报表名称</div>
          <input class="input" id="dsName" data-ds-name value="${UI.esc(dsState.name || '')}" placeholder="例如：部门合同金额分析">
          <div class="rp-ds-actions">
            <button class="btn btn-primary" data-ds-save>${icon('save', 14)}保存报表</button>
            <button class="btn" data-ds-export>${icon('download', 14)}导出 CSV</button>
            <button class="btn" data-ds-reset>${icon('refresh-cw', 13)}重置</button>
          </div>
          <div class="rp-ds-tip">${icon('info', 13)}预览与保存均基于业务中台实时数据；保存后可在「我的报表」随时运行、再次编辑</div>
        </div>
      </section>
      <div class="rp-ds-right">
        <section class="card">
          <div class="card-head"><div class="card-title">实时预览</div><div class="card-extra"><span class="tag tag-gray">${UI.esc(agg.dataset.label)} · ${UI.esc(agg.dimension.label)} · ${UI.esc(agg.metric.label)}</span><span class="tag tag-blue">${UI.esc(A.rangeOf(dsState.range).label)}</span></div></div>
          <div class="card-body">
            <div class="rp-ds-summary">${[['数据集', agg.dataset.label], ['数据行数', agg.rowCount + ' 行'], ['分组数', agg.groups.length + ' 组'], [agg.metric.label, A.fmt(agg.total, 2)]].map(([k, v]) => `<div class="rp-ds-sum-cell"><span>${UI.esc(k)}</span><b>${UI.esc(v)}</b></div>`).join('')}</div>
            <div class="chart rp-ds-chart" data-echart="dsPreview"></div>
          </div>
        </section>
        <section class="card">
          <div class="card-head"><div class="card-title">预览数据</div><div class="card-extra"><span class="rp-sort-tip">按 ${UI.esc(agg.dimension.label)} 聚合 · 共 ${agg.groups.length} 组</span></div></div>
          <div class="table-wrap"><table class="data-table lite-table">
            <thead><tr><th>${UI.esc(agg.dimension.label)}</th><th style="text-align:right">${UI.esc(agg.metric.label)}</th><th style="text-align:right">${agg.metric.agg === 'sum' || agg.metric.agg === 'count' ? '占比' : '备注'}</th></tr></thead>
            <tbody>${agg.groups.length ? agg.groups.map(g => `<tr><td>${UI.esc(g.name)}</td><td class="cell-money">${A.fmt(g.value, 2)}</td><td class="cell-money">${agg.metric.agg === 'sum' || agg.metric.agg === 'count' ? A.pct(g.value, agg.total) + '%' : (agg.metric.agg === 'ratio' ? '比率指标' : '均值指标')}</td></tr>`).join('') : `<tr><td colspan="3">${UI.empty('当前数据集与筛选条件下暂无数据')}</td></tr>`}</tbody>
          </table></div>
        </section>
        <section class="card">
          <div class="card-head"><div class="card-title">已保存的自定义报表</div><div class="card-extra"><span class="rp-sort-tip">${saved.length} 张 · 保存于业务中台、可在我的报表运行</span></div></div>
          <div class="table-wrap"><table class="data-table lite-table">
            <thead><tr><th>报表名称</th><th>数据集</th><th>维度 × 指标</th><th>图表</th><th>操作</th></tr></thead>
            <tbody>${saved.length ? saved.map(d => {
              const cfg = d.config || {};
              const dset = A.designerDataset(cfg.dataset);
              const dim = dset.dims.find(x => x.key === cfg.dimension);
              const met = dset.metrics.find(x => x.key === cfg.metric);
              return `<tr><td class="cell-title-link" data-open-report="${d.id}">${UI.esc(d.name)}</td><td class="text-2">${UI.esc(dset.label)}</td><td class="text-2">${UI.esc((dim && dim.label) || '--')} × ${UI.esc((met && met.label) || '--')}</td><td>${UI.tag((A.DESIGNER_CHART_TYPES.find(t => t.key === (cfg.chart || 'bar')) || {}).label || '柱状图', 'blue')}</td>
              <td><div class="rp-row-ops"><span class="link-btn" data-open-report="${d.id}">运行</span><span class="link-btn" data-edit-designer="${d.id}">编辑</span><span class="link-btn" data-del-report="${d.id}">删除</span></div></td></tr>`;
            }).join('') : `<tr><td colspan="5">${UI.empty('还没有自定义报表', '在左侧配置数据集/维度/指标后点击「保存报表」', 'wand-sparkles')}</td></tr>`}</tbody>
          </table></div>
        </section>
      </div>
    </div>
  </div>`;
}
function syncDsFromDom() {
  const root = document.querySelector('.rp-designer');
  if (!root) return;
  root.querySelectorAll('[data-ds]').forEach(el => {
    const key = el.dataset.ds;
    if (key === 'name') return;
    dsState[key] = key === 'topN' ? Number(el.value) : el.value;
  });
  const name = root.querySelector('[data-ds-name]');
  if (name) dsState.name = name.value.trim();
  const ds = A.designerDataset(dsState.dataset);
  if (!ds.dims.some(d => d.key === dsState.dimension)) dsState.dimension = ds.dims[0].key;
  if (!ds.metrics.some(m => m.key === dsState.metric)) dsState.metric = ds.metrics[0].key;
}
function rerenderDesigner() {
  const panel = document.querySelector('#rpPanel');
  if (!panel) return;
  panel.innerHTML = designerPanel();
  renderDesignerCharts();
}
function renderDesignerCharts() {
  const node = document.querySelector('[data-echart="dsPreview"]');
  if (node) C.render(node, specOption(dsChartSpec()));
}
function saveDesignerReport(ctx) {
  syncDsFromDom();
  const name = (dsState.name || '').trim();
  if (!name) { ctx.toast('请先填写报表名称', 'error'); return; }
  const ds = A.designerDataset(dsState.dataset);
  const dim = ds.dims.find(d => d.key === dsState.dimension);
  const met = ds.metrics.find(d => d.key === dsState.metric);
  const rec = Biz.create('reports', {
    type: 'designer', key: 'designer_' + Date.now(), name, category: '自定义报表', chart: dsState.chart,
    desc: `${ds.label} · ${dim.label} × ${met.label}（报表设计器）`, owner: me(), favorite: true, views: 0,
    config: { dataset: dsState.dataset, dimension: dsState.dimension, metric: dsState.metric, chart: dsState.chart, range: dsState.range, topN: dsState.topN }
  });
  Biz.audit('报表', `报表设计器保存报表「${name}」`);
  Biz.notify({ type: '报表', title: `自定义报表已保存：${name}`, detail: `${ds.label} · ${dim.label} × ${met.label}`, link: '/reports?tab=mine' });
  ctx.toast('报表已保存，可在「我的报表」运行');
  rerenderDesigner();
  openPreview(rec.id, ctx);
}
function exportDesigner(ctx) {
  syncDsFromDom();
  const agg = A.runDesigner(dsState);
  A.exportCSV(`自定义报表_${dsState.name || agg.dataset.label}`, [
    { title: agg.dimension.label, key: 'name' },
    { title: agg.metric.label, value: r => r.value },
    { title: '占比(%)', value: r => A.pct(r.value, agg.total) }
  ], agg.groups);
  ctx.toast(`已导出设计器预览数据 ${agg.groups.length} 组`);
}
function loadDesigner(id) {
  const def = A.findReport(id);
  if (!def || def.type !== 'designer') return;
  Object.assign(dsState, A.designerConfigDefault(), def.config || {}, { name: def.name });
}

/* ==================== 我的报表 ==================== */
function minePanel() {
  const rows = myReports();
  const fav = rows.filter(r => r.favorite).length;
  const subs = subRows().filter(s => (s.receiver || '').includes(me())).length;
  const views = rows.reduce((s, r) => s + A.num(r.views), 0);
  return `<div class="rp-panel">
    <div class="rp-minestats">
      ${[['我的报表', rows.length, '张', 'table-2', 'blue'], ['收藏报表', fav, '张', 'star', 'gold'], ['我的订阅', subs, '个', 'bookmark', 'teal'], ['累计查看', views, '次', 'eye', 'orange']].map(([l, v, u, ic, tone]) => `<div class="card rp-minestat"><div class="rp-minestat-ico ${tone}">${icon(ic, 17)}</div><div><div class="rp-minestat-val">${v}<span class="unit">${u}</span></div><div class="rp-minestat-label">${l}</div></div></div>`).join('')}
    </div>
    <section class="card">
      <div class="card-head"><div class="card-title">我的报表与收藏</div><div class="card-extra"><span class="rp-sort-tip">负责人为 ${UI.esc(me())} 或已收藏的报表 · 含设计器自定义报表</span><button class="btn btn-sm" data-rp-tab="designer">${icon('wand-sparkles', 13)}打开设计器</button></div></div>
      <div class="table-wrap"><table class="data-table">
        <thead><tr><th>报表名称</th><th>分类</th><th>负责人</th><th>更新时间</th><th style="text-align:right">查看次数</th><th>收藏</th><th>操作</th></tr></thead>
        <tbody>${rows.length ? rows.map(r => `<tr>
          <td style="width:26%"><div class="rp-row-name"><div class="rp-row-ico ${r.type === 'designer' ? 'purple' : 'blue'}">${icon(chartsOfDef(r)[1], 15)}</div><div class="rp-row-main"><div class="rp-row-title" data-open-report="${r.id}">${UI.esc(r.name)}</div><div class="rp-row-desc">${UI.esc(r.desc || '')}</div></div></div></td>
          <td>${UI.tag(r.category || '经营分析', 'blue')}</td>
          <td>${UI.esc(r.owner || '--')}</td>
          <td class="mono text-2">${A.fmtDateTime(r.updatedAt || r.createdAt)}</td>
          <td style="text-align:right" class="mono text-2">${r.views || 0}</td>
          <td>${r.favorite ? UI.tag('已收藏', 'gold', true) : UI.tag('未收藏', 'gray')}</td>
          <td><div class="rp-row-ops"><span class="link-btn" data-open-report="${r.id}">运行</span>${r.type === 'designer' ? `<span class="link-btn" data-edit-designer="${r.id}">编辑</span>` : ''}<span class="link-btn" data-fav-report="${r.id}">${r.favorite ? '取消收藏' : '收藏'}</span><span class="link-btn" data-sub-report="${r.id}">订阅</span>${A.userName(r.owner) === me() ? `<span class="link-btn" data-del-report="${r.id}">删除</span>` : ''}</div></td>
        </tr>`).join('') : `<tr><td colspan="7">${UI.empty('暂无我的报表', '可在报表中心收藏报表或使用报表设计器创建', 'table-2')}</td></tr>`}</tbody>
      </table></div>
    </section>
  </div>`;
}

/* ==================== 报表订阅 ==================== */
function subscribePanel() {
  const rows = subRows();
  return `<div class="rp-panel">
    <section class="card">
      <div class="card-head"><div class="card-title">报表订阅</div><div class="card-extra"><span class="rp-sort-tip">共 ${rows.length} 个订阅任务 · 已持久化至业务中台</span><button class="btn btn-primary btn-sm" data-rp="new-sub">${icon('plus', 13)}新增订阅</button></div></div>
      <div class="table-wrap"><table class="data-table">
        <thead><tr><th>报表名称</th><th>分类</th><th>推送频率</th><th>接收方式</th><th>接收人</th><th>状态</th><th>操作</th></tr></thead>
        <tbody>${rows.length ? rows.map(s => `<tr>
          <td style="width:24%"><div class="rp-row-name"><div class="rp-row-ico purple">${icon('bookmark', 15)}</div><div class="rp-row-main"><div class="rp-row-title">${UI.esc(s.reportName)}</div><div class="rp-row-desc">订阅编号 ${UI.esc(String(s.id).toUpperCase())} · 创建于 ${A.fmtDateShort(s.createdAt)}</div></div></div></td>
          <td>${UI.tag(s.category || '经营分析', 'blue')}</td>
          <td class="text-2">${UI.esc(s.freq)}</td>
          <td class="text-2">${UI.esc(s.channel)}</td>
          <td><span class="rp-owner">${UI.avatar((s.receiver || '').split('、')[0], 'sm')}<span>${UI.esc(s.receiver)}</span></span></td>
          <td><span class="switch ${s.status === '启用' ? 'on' : ''}" data-toggle-sub="${s.id}" title="${s.status}"></span></td>
          <td><div class="rp-row-ops"><span class="link-btn" data-push-sub="${s.id}">立即推送</span><span class="link-btn" data-edit-sub="${s.id}">编辑</span><span class="link-btn" data-del-sub="${s.id}">删除</span></div></td>
        </tr>`).join('') : `<tr><td colspan="7">${UI.empty('暂无报表订阅', '点击右上角「新增订阅」创建推送任务', 'bookmark')}</td></tr>`}</tbody>
      </table></div>
    </section>
    <section class="card rp-sub-note"><div class="card-body">
      <div class="rp-note-title">${icon('info', 15)} 订阅说明</div>
      <div class="rp-note-list">
        <span>· 订阅任务保存于业务中台（Biz.db.reports），刷新或重新登录后仍然保留</span>
        <span>· 推送时写入消息中心并记录审计日志，支持邮件与站内信双通道</span>
        <span>· 9 大业务域报表与设计器自定义报表均可订阅，数据随业务变化实时更新</span>
      </div>
    </div></section>
  </div>`;
}

/* ==================== 弹窗 ==================== */
function openSubForm(ctx, sub) {
  const defs = A.reportDefinitions();
  if (!defs.length) { ctx.toast('暂无可订阅报表', 'warn'); return; }
  const isEdit = !!sub;
  ctx.modal({
    title: isEdit ? '编辑报表订阅' : '新增报表订阅', size: '',
    body: `<div class="form-grid">
      ${UI.formItem('订阅报表', `<select class="select" name="report">${defs.map(d => `<option value="${d.id}" ${sub && sub.reportId === d.id ? 'selected' : ''}>${UI.esc(d.name)}</option>`).join('')}</select>`, { required: true })}
      ${UI.formItem('推送频率', `<select class="select" name="freq">${FREQS.map(f => `<option ${sub && sub.freq === f ? 'selected' : (!sub && f === FREQS[1] ? 'selected' : '')}>${f}</option>`).join('')}</select>`)}
      ${UI.formItem('接收方式', `<select class="select" name="channel">${CHANNELS.map(c => `<option ${sub && sub.channel === c ? 'selected' : (!sub && c === CHANNELS[2] ? 'selected' : '')}>${c}</option>`).join('')}</select>`)}
      ${UI.formItem('接收人', UI.input({ value: sub ? sub.receiver : me(), name: 'receiver' }), { required: true, tip: '多人用顿号分隔' })}
      ${UI.formItem('备注', `<textarea class="textarea" placeholder="例如：重点关注集团合同签约数据">${isEdit ? UI.esc(sub.remark || '') : ''}</textarea>`, { className: 'rp-span2' })}
    </div>`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-save>${isEdit ? '保存' : '创建订阅'}</button>`,
    onMount(el, close) {
      el.querySelector('[data-save]').addEventListener('click', () => {
        const reportId = el.querySelector('select[name="report"]').value;
        const def = A.findReport(reportId) || defs[0];
        const freq = el.querySelector('select[name="freq"]').value;
        const channel = el.querySelector('select[name="channel"]').value;
        const receiver = el.querySelector('input[name="receiver"]').value.trim();
        if (!receiver) { ctx.toast('请输入接收人', 'error'); return; }
        const remark = el.querySelector('textarea').value.trim();
        if (isEdit) Biz.update('reports', sub.id, { reportId: def.id, reportName: def.name, category: def.category, freq, channel, receiver, remark });
        else Biz.create('reports', { type: 'subscription', reportId: def.id, reportName: def.name, category: def.category, freq, channel, receiver, status: '启用', remark });
        Biz.notify({ type: '报表', title: `${isEdit ? '订阅已更新' : '新增报表订阅'}：${def.name}`, detail: `${freq} · ${channel} · 接收人 ${receiver}`, link: '/reports?tab=subscribe' });
        close();
        ctx.toast(isEdit ? '订阅已保存' : '订阅任务已创建');
        ctx.refresh();
      });
    }
  });
}
function openNewReport(ctx) {
  const defs = A.reportDefinitions();
  ctx.modal({
    title: '新建报表', size: '',
    body: `<div class="form-grid">
      ${UI.formItem('报表名称', UI.input({ placeholder: '例如：华东区域经营分析月报', name: 'name' }), { required: true })}
      ${UI.formItem('报表分类', `<select class="select" name="category">${['经营分析', ...Object.values(A.DOMAIN_NAMES), '自定义报表'].map(c => `<option>${c}</option>`).join('')}</select>`)}
      ${UI.formItem('数据来源', `<select class="select" name="key">${defs.map(d => `<option value="${d.key}">${UI.esc(d.name)}</option>`).join('')}</select>`, { tip: '新报表复用所选数据源的分析口径' })}
      ${UI.formItem('展示形态', `<select class="select" name="chart">${[['line', '折线趋势'], ['bar', '柱状分析'], ['donut', '结构占比'], ['rank', '贡献排行'], ['funnel', '漏斗转化']].map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select>`)}
      ${UI.formItem('报表说明', `<textarea class="textarea" placeholder="描述报表用途与口径"></textarea>`, { className: 'rp-span2' })}
    </div>`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-save>创建报表</button>`,
    onMount(el, close) {
      el.querySelector('[data-save]').addEventListener('click', () => {
        const name = el.querySelector('input[name="name"]').value.trim();
        if (!name) { ctx.toast('请输入报表名称', 'error'); return; }
        const key = el.querySelector('select[name="key"]').value;
        const base = defs.find(d => d.key === key) || defs[0];
        const category = el.querySelector('select[name="category"]').value;
        const chart = el.querySelector('select[name="chart"]').value;
        const rec = Biz.create('reports', {
          type: 'definition', key, domain: base && base.domain, name, category, chart, owner: me(), views: 0, favorite: false,
          desc: el.querySelector('textarea').value.trim() || `${base ? base.name : name} · 自定义报表`, custom: true
        });
        Biz.audit('报表', `新建报表「${name}」`);
        close();
        ctx.toast('报表已创建');
        ctx.refresh();
        setTimeout(() => openPreview(rec.id, ctx), 320);
      });
    }
  });
}
function pushSubscription(id, ctx) {
  const sub = A.findReport(id);
  if (!sub) return;
  Biz.notify({ type: '报表', title: `报表推送：${sub.reportName}`, detail: `${sub.freq} · ${sub.channel} · 已推送至 ${sub.receiver}`, link: '/reports?tab=subscribe' });
  Biz.audit('报表', `立即推送订阅「${sub.reportName}」至 ${sub.receiver}`);
  ctx.toast(`已向 ${sub.receiver} 推送「${sub.reportName}」`);
}
function exportAll(ctx) {
  const b = A.boardData(filters());
  A.exportCSV('经营数据汇总', [
    { title: '合同名称', key: 'name' },
    { title: '客户', key: 'customerName' },
    { title: '合同金额(元)', key: 'amount' },
    { title: '已回款(元)', key: 'received' },
    { title: '状态', key: 'status' },
    { title: '签订日期', key: 'signDate' }
  ], b.ct.list);
  ctx.toast(`已导出当前筛选条件下 ${b.ct.list.length} 条合同数据`);
}
function exportDef(id, ctx) {
  const def = A.findReport(id);
  if (!def) return;
  const data = reportView(def);
  A.exportCSV(def.name, data.table.columns, data.table.rows);
  Biz.update('reports', id, { views: (def.views || 0) + 1 });
  ctx.toast(`已导出「${def.name}」${(data.table.rows || []).length} 条数据`);
}

/* ==================== 渲染 / 挂载 ==================== */
const PANELS = { center: centerPanel, board: boardPanel, designer: designerPanel, mine: minePanel, subscribe: subscribePanel };
function panelHTML(key) { return (PANELS[key] || centerPanel)(); }
function setHashTab(key) {
  if (!/^#\/reports/.test(location.hash)) return;
  const target = `#/reports?tab=${key}`;
  if (location.hash !== target) history.replaceState(null, '', target);
}
function switchTab(key) {
  if (!PANELS[key]) return;
  state.tab = key;
  setHashTab(key);
  document.querySelectorAll('[data-rp-tab]').forEach(t => t.classList.toggle('active', t.dataset.rpTab === key));
  const panel = document.querySelector('#rpPanel');
  if (panel) panel.innerHTML = panelHTML(key);
  if (key === 'board') renderBoardCharts();
  if (key === 'designer') renderDesignerCharts();
}
function normalizeTab(tab) { const k = String(tab || '').trim(); return PANELS[k] ? k : 'center'; }

function render(ctx) {
  if (!Biz.can('reports')) return permissionHTML();
  A.ensureSeeds();
  state.tab = normalizeTab(ctx && ctx.query && ctx.query.tab);
  return `<div class="page reports-page">
    ${headHTML()}
    ${filterHTML()}
    ${kpiHTML()}
    ${tabsHTML()}
    <div id="rpPanel">${panelHTML(state.tab)}</div>
  </div>`;
}

function mount(ctx) {
  const root = document.querySelector('.reports-page');
  if (!root) return;

  /* 顶部筛选 */
  root.querySelectorAll('[data-f]').forEach(s => s.addEventListener('change', () => {
    const key = s.dataset.f;
    state[key] = s.value;
    if (['range', 'dept', 'customerId', 'type'].includes(key)) ctx.refresh();
    else switchTab(state.tab);
  }));
  const searchInput = root.querySelector('#rpSearchInput');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      state.kw = e.target.value;
      if (state.tab === 'center') { const p = document.querySelector('#rpPanel'); if (p) p.innerHTML = centerPanel(); }
    });
    searchInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') ctx.refresh(); });
  }
  root.querySelectorAll('[data-rp-tab]').forEach(tab => tab.addEventListener('click', () => switchTab(tab.dataset.rpTab)));

  /* 设计器：配置项变更 */
  root.addEventListener('change', (e) => {
    const el = e.target.closest('[data-ds]');
    if (!el) return;
    if (el.dataset.ds === 'name') { dsState.name = el.value; return; }
    syncDsFromDom();
    rerenderDesigner();
  });
  root.addEventListener('input', (e) => {
    const el = e.target.closest('[data-ds-name]');
    if (el) dsState.name = el.value;
  });

  root.addEventListener('click', (e) => {
    /* 设计器按钮 */
    const ct = e.target.closest('[data-ds-chart]');
    if (ct) { dsState.chart = ct.dataset.dsChart; rerenderDesigner(); return; }
    const dsBtn = e.target.closest('[data-ds-save], [data-ds-export], [data-ds-reset]');
    if (dsBtn) {
      if (dsBtn.dataset.dsSave !== undefined) return saveDesignerReport(ctx);
      if (dsBtn.dataset.dsExport !== undefined) return exportDesigner(ctx);
      if (dsBtn.dataset.dsReset !== undefined) { Object.assign(dsState, A.designerConfigDefault()); rerenderDesigner(); ctx.toast('设计器配置已重置'); }
      return;
    }
    const editDesigner = e.target.closest('[data-edit-designer]');
    if (editDesigner) {
      loadDesigner(editDesigner.dataset.editDesigner);
      switchTab('designer');
      ctx.toast('已载入自定义报表配置，可继续编辑');
      return;
    }
    const drill = e.target.closest('[data-drill]');
    if (drill) { ctx.navigate(drill.dataset.drill); return; }
    const el = e.target.closest('[data-rp], [data-open-report], [data-sub-report], [data-export-report], [data-fav-report], [data-del-report], [data-toggle-sub], [data-push-sub], [data-edit-sub], [data-del-sub], [data-rp-kpi]');
    if (!el) return;
    if (el.dataset.rpKpi) { ctx.toast(el.dataset.rpKpi); return; }
    if (el.dataset.openReport) return openPreview(el.dataset.openReport, ctx);
    if (el.dataset.exportReport) return exportDef(el.dataset.exportReport, ctx);
    if (el.dataset.favReport) {
      const def = A.findReport(el.dataset.favReport);
      if (def) { Biz.update('reports', def.id, { favorite: !def.favorite }); ctx.toast(def.favorite ? '已收藏报表' : '已取消收藏'); ctx.refresh(); }
      return;
    }
    if (el.dataset.delReport) {
      const def = A.findReport(el.dataset.delReport);
      if (!def) return;
      ctx.confirm({ title: '删除报表', text: `确定删除报表「${UI.esc(def.name)}」吗？`, danger: true, onOk() { Biz.remove('reports', def.id); ctx.toast('报表已删除'); ctx.refresh(); } });
      return;
    }
    if (el.dataset.subReport) {
      const def = A.findReport(el.dataset.subReport);
      if (!def) return;
      if (subRows().some(s => s.reportId === def.id)) { ctx.toast('该报表已在订阅列表中', 'warn'); return; }
      Biz.create('reports', { type: 'subscription', reportId: def.id, reportName: def.name, category: def.category, freq: FREQS[1], channel: '邮件 + 站内信', receiver: me(), status: '启用' });
      Biz.notify({ type: '报表', title: '新增报表订阅：' + def.name, detail: `${FREQS[1]} · 邮件 + 站内信`, link: '/reports?tab=subscribe' });
      ctx.toast('已订阅报表推送');
      ctx.refresh();
      return;
    }
    if (el.dataset.toggleSub) {
      const sub = A.findReport(el.dataset.toggleSub);
      if (!sub) return;
      Biz.update('reports', sub.id, { status: sub.status === '启用' ? '暂停' : '启用' });
      ctx.toast(`推送任务已${sub.status === '启用' ? '暂停' : '启用'}`);
      ctx.refresh();
      return;
    }
    if (el.dataset.pushSub) return pushSubscription(el.dataset.pushSub, ctx);
    if (el.dataset.editSub) return openSubForm(ctx, A.findReport(el.dataset.editSub));
    if (el.dataset.delSub) {
      const sub = A.findReport(el.dataset.delSub);
      if (!sub) return;
      ctx.confirm({ title: '删除订阅', text: `确定删除「${UI.esc(sub.reportName)}」的订阅任务吗？`, danger: true, onOk() { Biz.remove('reports', sub.id); ctx.toast('订阅已删除'); ctx.refresh(); } });
      return;
    }
    const act = el.dataset.rp;
    if (act === 'query') ctx.refresh();
    else if (act === 'reset') { Object.assign(state, { range: 'year', dept: '', customerId: '', type: '', kw: '', cat: '全部分类' }); ctx.refresh(); }
    else if (act === 'refresh') { ctx.toast('数据已刷新'); ctx.refresh(); }
    else if (act === 'new-report') openNewReport(ctx);
    else if (act === 'export-all') exportAll(ctx);
    else if (act === 'new-sub') openSubForm(ctx, null);
    else if (act === 'subscribe-manage') switchTab('subscribe');
  });

  if (state.tab === 'board') renderBoardCharts();
  if (state.tab === 'designer') renderDesignerCharts();
  const deepId = ctx && ctx.query && ctx.query.report;
  if (deepId && A.findReport(deepId)) setTimeout(() => openPreview(deepId, ctx), 260);
}

export default { render, mount, manualTabs: true };
