/* ============================================================
   中建数智平台 · 低代码运行时 · 自定义门户（portal-runtime）
   读取 Biz.db.portalConfig 的真实门户配置，渲染真实业务组件
   对外导出：register(Biz) → window.__portalRuntime = { render, mount }
   —— 同时供门户设计器做「真实预览」复用
   ============================================================ */
import { icon } from '../core/icons.js';
import * as UI from '../core/ui.js';
import * as C from '../core/charts.js';
import { Biz } from '../core/biz.js';
import { navigate } from '../core/router.js';
import { ensureModelSeed } from '../pages/model-runtime.js';

const fmt = (n, d = 0) => Number(n || 0).toLocaleString('zh-CN', { maximumFractionDigits: d });
const wan = (n) => +(Number(n || 0) / 10000).toFixed(2);
const dateTime = (v) => (v ? UI.fmtDate(String(v).replace('T', ' ').slice(0, 19), 'MM-DD HH:mm') : '--');
const fmtDate = (v, pattern = 'MM-DD') => (v ? UI.fmtDate(String(v).replace('T', ' ').slice(0, 19), pattern) : '--');

/* ==================== 组件库（设计器与运行时共用） ==================== */
export const PORTAL_COMPONENTS = [
  {
    key: 'kpi', name: '数据指标', icon: 'gauge', color: 'green', group: 'data',
    desc: '来自业务中台的实时经营/流程指标',
    defaultTitle: '数据概览', defaultSource: 'overview', defaultWidth: 12, defaultSize: 'sm', moreRoute: '/reports',
    sources: [
      { value: 'overview', label: '综合经营指标' },
      { value: 'contract', label: '合同与回款指标' },
      { value: 'flow', label: '流程与待办指标' }
    ]
  },
  {
    key: 'chart', name: '数据图表', icon: 'bar-chart-3', color: 'blue', group: 'data',
    desc: '按真实数据聚合的 ECharts 图表',
    defaultTitle: '合同状态分布', defaultSource: 'contractStatus', defaultWidth: 4, defaultSize: 'md', moreRoute: '/reports',
    sources: [
      { value: 'contractStatus', label: '合同状态金额分布' },
      { value: 'projectStage', label: '项目阶段分布' },
      { value: 'flowCategory', label: '待办流程分类' },
      { value: 'customerLevel', label: '客户等级分布' }
    ]
  },
  {
    key: 'activity', name: '操作动态', icon: 'activity', color: 'purple', group: 'data',
    desc: '来自审计日志的最近操作',
    defaultTitle: '操作动态', defaultSource: 'recent', defaultWidth: 4, defaultSize: 'md', moreRoute: '/platform/audit',
    sources: [{ value: 'recent', label: '最近操作记录' }]
  },
  {
    key: 'todo', name: '待办事项', icon: 'clipboard-list', color: 'blue', group: 'biz',
    desc: '流程引擎实时待办与已办',
    defaultTitle: '我的待办', defaultSource: 'todo', defaultWidth: 4, defaultSize: 'md', moreRoute: '/workflow',
    sources: [
      { value: 'todo', label: '待我审批' },
      { value: 'mine', label: '我发起的流程' },
      { value: 'done', label: '我已处理' }
    ]
  },
  {
    key: 'notice', name: '公告通知', icon: 'bell', color: 'orange', group: 'biz',
    desc: '消息中心的真实通知与预警',
    defaultTitle: '公告通知', defaultSource: 'unread', defaultWidth: 4, defaultSize: 'md', moreRoute: '/workflow',
    sources: [
      { value: 'unread', label: '未读消息' },
      { value: 'all', label: '全部消息' },
      { value: 'warn', label: '预警消息' }
    ]
  },
  {
    key: 'quick', name: '快捷入口', icon: 'layout-grid', color: 'purple', group: 'biz',
    desc: '跳转真实业务模块',
    defaultTitle: '快捷入口', defaultSource: 'common', defaultWidth: 4, defaultSize: 'md', moreRoute: '/shared',
    sources: [
      { value: 'common', label: '常用应用' },
      { value: 'all', label: '全部业务中心' }
    ]
  },
  {
    key: 'calendar', name: '日程日历', icon: 'calendar', color: 'teal', group: 'biz',
    desc: '会议与流程截止日期',
    defaultTitle: '日程安排', defaultSource: 'my', defaultWidth: 4, defaultSize: 'lg', moreRoute: '/admin/facility',
    sources: [
      { value: 'my', label: '我的日程' },
      { value: 'meeting', label: '会议安排' }
    ]
  },
  {
    key: 'customer', name: '我的客户', icon: 'users', color: 'teal', group: 'biz',
    desc: '客户主数据（Biz.customers）',
    defaultTitle: '我的客户', defaultSource: 'mine', defaultWidth: 4, defaultSize: 'md', moreRoute: '/crm/customers',
    sources: [
      { value: 'mine', label: '我负责的客户' },
      { value: 'a', label: 'A 类重点客户' },
      { value: 'all', label: '全部客户' }
    ]
  },
  {
    key: 'project', name: '我的项目', icon: 'folder-kanban', color: 'cyan', group: 'biz',
    desc: '项目库与执行进度',
    defaultTitle: '我的项目', defaultSource: 'mine', defaultWidth: 4, defaultSize: 'md', moreRoute: '/projects',
    sources: [
      { value: 'mine', label: '我负责的项目' },
      { value: 'running', label: '进行中项目' },
      { value: 'risk', label: '风险项目' }
    ]
  },
  {
    key: 'contract', name: '合同动态', icon: 'file-pen-line', color: 'green', group: 'biz',
    desc: '合同中心最近签署与履约',
    defaultTitle: '合同动态', defaultSource: 'recent', defaultWidth: 4, defaultSize: 'md', moreRoute: '/contracts',
    sources: [
      { value: 'recent', label: '最近更新合同' },
      { value: 'running', label: '执行中合同' },
      { value: 'mine', label: '我负责的合同' }
    ]
  },
  {
    key: 'risk', name: '风险提醒', icon: 'triangle-alert', color: 'red', group: 'biz',
    desc: '合同风险 / 项目风险 / 流程超期',
    defaultTitle: '风险提醒', defaultSource: 'all', defaultWidth: 4, defaultSize: 'md', moreRoute: '/contracts',
    sources: [
      { value: 'all', label: '全部风险' },
      { value: 'contract', label: '合同风险' },
      { value: 'project', label: '项目风险' },
      { value: 'task', label: '流程超期' }
    ]
  },
  {
    key: 'news', name: '新闻动态', icon: 'file-text', color: 'cyan', group: 'biz',
    desc: '知识文档中心最新内容',
    defaultTitle: '新闻动态', defaultSource: 'recent', defaultWidth: 4, defaultSize: 'md', moreRoute: '/knowledge',
    sources: [
      { value: 'recent', label: '最新发布文档' },
      { value: 'hot', label: '热门文档' }
    ]
  }
,
  /* ==================== 第二轮：看板级门户组件 ==================== */
  {
    key: 'projectBoard', name: '项目看板卡片', icon: 'folder-kanban', color: 'cyan', group: 'project',
    desc: '项目阶段 / 进度 / 金额，来自项目库实时数据',
    defaultTitle: '项目看板', defaultSource: 'running', defaultWidth: 8, defaultSize: 'lg', moreRoute: '/boards/project',
    sources: [{ value: 'running', label: '进行中项目' }, { value: 'risk', label: '风险项目' }, { value: 'mine', label: '我负责的项目' }]
  },
  {
    key: 'gantt', name: '项目甘特图', icon: 'chart-gantt', color: 'blue', group: 'project',
    desc: '项目起止时间与进度时间轴',
    defaultTitle: '项目甘特图', defaultSource: 'running', defaultWidth: 12, defaultSize: 'lg', moreRoute: '/boards/project',
    sources: [{ value: 'running', label: '进行中项目' }, { value: 'all', label: '全部项目' }]
  },
  {
    key: 'riskList', name: '风险清单', icon: 'triangle-alert', color: 'red', group: 'project',
    desc: '项目风险 / 合同风险实时汇总',
    defaultTitle: '风险清单', defaultSource: 'all', defaultWidth: 4, defaultSize: 'lg', moreRoute: '/boards/project',
    sources: [{ value: 'all', label: '全部风险' }, { value: 'project', label: '项目风险' }, { value: 'contract', label: '合同风险' }]
  },
  {
    key: 'receivableOverview', name: '收付款概览', icon: 'coins', color: 'green', group: 'finance',
    desc: '合同收款 / 采购付款流水与合计',
    defaultTitle: '收付款概览', defaultSource: 'all', defaultWidth: 6, defaultSize: 'md', moreRoute: '/boards/finance',
    sources: [{ value: 'all', label: '全部收付款' }, { value: 'in', label: '合同收款' }, { value: 'out', label: '采购付款' }]
  },
  {
    key: 'targetProgress', name: '目标进度', icon: 'target', color: 'blue', group: 'sales',
    desc: '销售目标与完成率（按负责人）',
    defaultTitle: '销售目标进度', defaultSource: 'owner', defaultWidth: 6, defaultSize: 'md', moreRoute: '/boards/sales',
    sources: [{ value: 'owner', label: '按负责人' }, { value: 'dept', label: '按部门' }]
  },
  {
    key: 'opportunityFunnel', name: '商机漏斗', icon: 'filter', color: 'purple', group: 'sales',
    desc: '商机各阶段数量与金额',
    defaultTitle: '商机漏斗', defaultSource: 'stage', defaultWidth: 6, defaultSize: 'md', moreRoute: '/boards/sales',
    sources: [{ value: 'stage', label: '按阶段' }, { value: 'owner', label: '按负责人' }]
  },
  {
    key: 'ranking', name: '业绩排行榜', icon: 'trophy', color: 'gold', group: 'sales',
    desc: '销售业绩 / 回款 / 项目进度排行',
    defaultTitle: '业绩排行榜', defaultSource: 'sales', defaultWidth: 4, defaultSize: 'md', moreRoute: '/boards/sales',
    sources: [{ value: 'sales', label: '销售目标完成' }, { value: 'received', label: '合同回款排行' }, { value: 'project', label: '项目经理进度' }]
  },
  {
    key: 'visitDynamics', name: '客户拜访动态', icon: 'map-pin', color: 'cyan', group: 'sales',
    desc: '客户拜访记录与结果',
    defaultTitle: '客户拜访动态', defaultSource: 'recent', defaultWidth: 6, defaultSize: 'md', moreRoute: '/boards/sales',
    sources: [{ value: 'recent', label: '最近拜访' }, { value: 'mine', label: '我的拜访' }]
  },
  {
    key: 'recruitFunnel', name: '招聘漏斗', icon: 'user-plus', color: 'purple', group: 'hr',
    desc: '简历筛选 → 面试 → Offer → 入职',
    defaultTitle: '招聘漏斗', defaultSource: 'resume', defaultWidth: 4, defaultSize: 'md', moreRoute: '/boards/hr',
    sources: [{ value: 'resume', label: '简历转化漏斗' }, { value: 'job', label: '岗位招聘进度' }]
  },
  {
    key: 'attendanceOverview', name: '考勤概览', icon: 'calendar-days', color: 'teal', group: 'hr',
    desc: '出勤率 / 迟到 / 异常与最近打卡',
    defaultTitle: '考勤概览', defaultSource: 'month', defaultWidth: 4, defaultSize: 'md', moreRoute: '/boards/hr',
    sources: [{ value: 'month', label: '本月考勤' }, { value: 'week', label: '本周考勤' }]
  },
  {
    key: 'performanceOverview', name: '绩效概览', icon: 'award', color: 'blue', group: 'hr',
    desc: '绩效考核结果与待评分',
    defaultTitle: '绩效概览', defaultSource: 'cycle', defaultWidth: 4, defaultSize: 'md', moreRoute: '/boards/hr',
    sources: [{ value: 'cycle', label: '本周期绩效' }, { value: 'pending', label: '待评分绩效' }]
  },
  {
    key: 'trainingPlan', name: '培训计划', icon: 'graduation-cap', color: 'orange', group: 'hr',
    desc: '近期培训安排与报名状态',
    defaultTitle: '培训计划', defaultSource: 'upcoming', defaultWidth: 6, defaultSize: 'md', moreRoute: '/boards/hr',
    sources: [{ value: 'upcoming', label: '近期培训' }, { value: 'done', label: '已完成培训' }]
  },
  {
    key: 'hrMovement', name: '入离调转', icon: 'users-round', color: 'green', group: 'hr',
    desc: '人事异动申请与审批状态',
    defaultTitle: '入离调转', defaultSource: 'pending', defaultWidth: 6, defaultSize: 'md', moreRoute: '/boards/hr',
    sources: [{ value: 'pending', label: '待办异动' }, { value: 'all', label: '全部异动' }]
  },
  {
    key: 'budgetExecution', name: '预算执行', icon: 'wallet', color: 'gold', group: 'finance',
    desc: '部门年度预算执行率',
    defaultTitle: '预算执行', defaultSource: 'dept', defaultWidth: 6, defaultSize: 'md', moreRoute: '/boards/finance',
    sources: [{ value: 'dept', label: '按部门' }, { value: 'total', label: '总体执行' }]
  },
  {
    key: 'voucherOverview', name: '凭证概览', icon: 'receipt', color: 'blue', group: 'finance',
    desc: '财务凭证与审核状态',
    defaultTitle: '凭证概览', defaultSource: 'recent', defaultWidth: 4, defaultSize: 'md', moreRoute: '/boards/finance',
    sources: [{ value: 'recent', label: '最近凭证' }, { value: 'pending', label: '待审核凭证' }]
  },
  {
    key: 'invoiceReminder', name: '发票提醒', icon: 'file-text', color: 'red', group: 'finance',
    desc: '待开票 / 待验真发票提醒',
    defaultTitle: '发票提醒', defaultSource: 'pending', defaultWidth: 4, defaultSize: 'md', moreRoute: '/boards/finance',
    sources: [{ value: 'pending', label: '待处理发票' }, { value: 'all', label: '全部发票' }]
  },
  {
    key: 'expenseOverview', name: '报销概览', icon: 'credit-card', color: 'orange', group: 'finance',
    desc: '费用报销申请与审批状态',
    defaultTitle: '报销概览', defaultSource: 'pending', defaultWidth: 4, defaultSize: 'md', moreRoute: '/boards/finance',
    sources: [{ value: 'pending', label: '待审批报销' }, { value: 'recent', label: '最近报销' }]
  },
  {
    key: 'purchaseTasks', name: '采购任务', icon: 'shopping-cart', color: 'orange', group: 'purchase',
    desc: '采购申请 / 订单执行跟踪',
    defaultTitle: '采购任务', defaultSource: 'all', defaultWidth: 6, defaultSize: 'md', moreRoute: '/boards/purchase',
    sources: [{ value: 'all', label: '全部采购任务' }, { value: 'request', label: '采购申请' }, { value: 'order', label: '采购订单' }]
  },
  {
    key: 'inquiryProgress', name: '询价进度', icon: 'search', color: 'cyan', group: 'purchase',
    desc: '询比价项目与供应商报价',
    defaultTitle: '询价进度', defaultSource: 'active', defaultWidth: 6, defaultSize: 'md', moreRoute: '/boards/purchase',
    sources: [{ value: 'active', label: '比价中' }, { value: 'all', label: '全部询价' }]
  },
  {
    key: 'qualityCheck', name: '质检概览', icon: 'badge-check', color: 'green', group: 'purchase',
    desc: '到货质检合格率与明细',
    defaultTitle: '质检概览', defaultSource: 'recent', defaultWidth: 4, defaultSize: 'md', moreRoute: '/boards/purchase',
    sources: [{ value: 'recent', label: '最近质检' }, { value: 'fail', label: '不合格质检' }]
  },
  {
    key: 'purchaseReturn', name: '退货处理', icon: 'truck', color: 'red', group: 'purchase',
    desc: '采购退货 / 换货处理进度',
    defaultTitle: '退货处理', defaultSource: 'processing', defaultWidth: 4, defaultSize: 'md', moreRoute: '/boards/purchase',
    sources: [{ value: 'processing', label: '处理中退货' }, { value: 'all', label: '全部退货' }]
  },
  {
    key: 'supplierRating', name: '供应商绩效', icon: 'star', color: 'teal', group: 'purchase',
    desc: '供应商综合评分与等级',
    defaultTitle: '供应商绩效', defaultSource: 'rating', defaultWidth: 4, defaultSize: 'md', moreRoute: '/suppliers',
    sources: [{ value: 'rating', label: '综合评分' }, { value: 'level', label: '供应商等级' }]
  },
  {
    key: 'approvalFlow', name: '审批流', icon: 'git-branch', color: 'blue', group: 'ops',
    desc: '待我审批 / 运行中 / 最近办结流程',
    defaultTitle: '审批流', defaultSource: 'todo', defaultWidth: 4, defaultSize: 'md', moreRoute: '/workflow',
    sources: [{ value: 'todo', label: '待我审批' }, { value: 'running', label: '运行中流程' }, { value: 'recent', label: '最近办结' }]
  },
  {
    key: 'flowEfficiency', name: '流程效率', icon: 'gauge', color: 'cyan', group: 'ops',
    desc: '各流程分类处理量与平均耗时',
    defaultTitle: '流程效率', defaultSource: 'category', defaultWidth: 6, defaultSize: 'md', moreRoute: '/boards/flow',
    sources: [{ value: 'category', label: '按流程分类' }, { value: 'status', label: '按流程状态' }]
  },
  {
    key: 'customer360', name: '客户 360', icon: 'circle-user', color: 'teal', group: 'ops',
    desc: '客户健康度 / 商机 / 合同 / 跟进',
    defaultTitle: '客户 360', defaultSource: 'focus', defaultWidth: 6, defaultSize: 'md', moreRoute: '/crm/customers',
    sources: [{ value: 'focus', label: 'A 类重点客户' }, { value: 'mine', label: '我负责的客户' }, { value: 'all', label: '全部客户' }]
  },
  {
    key: 'contractExpiry', name: '合同到期', icon: 'clock', color: 'gold', group: 'ops',
    desc: '合同续约 / 到期提醒',
    defaultTitle: '合同到期提醒', defaultSource: 'renew', defaultWidth: 4, defaultSize: 'md', moreRoute: '/boards/contract',
    sources: [{ value: 'renew', label: '待续约合同' }, { value: 'all', label: '全部续约任务' }]
  }
];
export const COMPONENT_MAP = Object.fromEntries(PORTAL_COMPONENTS.map(c => [c.key, c]));
export const PORTAL_GROUPS = [
  { key: 'data', label: '数据展示', desc: '业务中台实时聚合' },
  { key: 'biz', label: '业务组件', desc: '绑定业务实体与流程' },
  { key: 'project', label: '项目指挥', desc: '项目进度 / 甘特 / 风险' },
  { key: 'sales', label: '销售作战', desc: '目标 / 漏斗 / 排行' },
  { key: 'hr', label: '人事招聘', desc: '招聘 / 考勤 / 绩效' },
  { key: 'finance', label: '财务驾驶', desc: '收付款 / 预算 / 凭证' },
  { key: 'purchase', label: '采购供应', desc: '采购 / 询价 / 质检' },
  { key: 'ops', label: '流程协同', desc: '审批 / 效率 / 客户 / 合同' }
];
export const SIZES = {
  sm: { label: '紧凑', h: 158 },
  md: { label: '标准', h: 210 },
  lg: { label: '加高', h: 268 }
};
export const THEME_COLORS = ['#1f6fd6', '#0f8b8d', '#7a5af5', '#e08a1e', '#d9534f'];
export const BG_OPTIONS = [
  { value: 'light', label: '浅灰背景' },
  { value: 'white', label: '白色背景' },
  { value: 'gradient', label: '品牌渐变' }
];
const QUICK_APPS = [
  { n: '待办流程', i: 'clipboard-list', c: 'blue', r: '/workflow' },
  { n: '客户中心', i: 'users', c: 'teal', r: '/crm/customers' },
  { n: '合同中心', i: 'file-pen-line', c: 'green', r: '/contracts' },
  { n: '项目中心', i: 'folder-kanban', c: 'cyan', r: '/projects' },
  { n: '采购中心', i: 'shopping-cart', c: 'orange', r: '/purchase/center' },
  { n: '费控中心', i: 'receipt', c: 'purple', r: '/finance/center' },
  { n: '数据报表', i: 'bar-chart-3', c: 'blue', r: '/reports' },
  { n: '知识文档', i: 'book-open', c: 'teal', r: '/knowledge' },
  { n: '低代码中心', i: 'puzzle', c: 'orange', r: '/engine' },
  { n: '应用数据', i: 'database', c: 'purple', r: '/model/runtime' },
  { n: '组织权限', i: 'shield-check', c: 'gray', r: '/platform/org' },
  { n: '系统设置', i: 'settings', c: 'gray', r: '/platform/settings' }
];

/* ==================== 默认配置 ==================== */
function newWidget(type, extra = {}) {
  const def = COMPONENT_MAP[type] || COMPONENT_MAP.todo;
  return {
    id: 'w_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    type, title: def.defaultTitle, source: def.defaultSource,
    width: def.defaultWidth, size: def.defaultSize, style: 'card',
    limit: type === 'kpi' ? 4 : 5, more: true, ...extra
  };
}
export function defaultPortalConfig() {
  const now = new Date().toISOString();
  return {
    name: '工作桌面门户', version: 'V1.0.0',
    layout: 'three', theme: THEME_COLORS[0], bg: 'light',
    widgets: [
      newWidget('kpi', { id: 'w_kpi_1', width: 12 }),
      newWidget('todo', { id: 'w_todo_1' }),
      newWidget('notice', { id: 'w_notice_1' }),
      newWidget('calendar', { id: 'w_cal_1' }),
      newWidget('chart', { id: 'w_chart_1' }),
      newWidget('customer', { id: 'w_customer_1' }),
      newWidget('project', { id: 'w_project_1' }),
      newWidget('risk', { id: 'w_risk_1' }),
      newWidget('quick', { id: 'w_quick_1' })
    ],
    published: false, publishedAt: null, publishedSnapshot: null,
    createdAt: now, updatedAt: now
  };
}
export function normalizeConfig(cfg) {
  const base = defaultPortalConfig();
  if (!cfg || typeof cfg !== 'object') return base;
  const widgets = (Array.isArray(cfg.widgets) ? cfg.widgets : []).filter(w => w && COMPONENT_MAP[w.type]).map((w, i) => ({
    id: w.id || 'w_' + (i + 1),
    type: w.type,
    title: w.title || COMPONENT_MAP[w.type].defaultTitle,
    source: w.source || COMPONENT_MAP[w.type].defaultSource,
    width: [4, 6, 8, 12].includes(Number(w.width)) ? Number(w.width) : COMPONENT_MAP[w.type].defaultWidth,
    size: SIZES[w.size] ? w.size : COMPONENT_MAP[w.type].defaultSize,
    style: ['card', 'soft', 'plain'].includes(w.style) ? w.style : 'card',
    limit: Number(w.limit) || 5,
    more: w.more !== false
  }));
  return {
    ...base, ...cfg,
    name: cfg.name || base.name,
    version: cfg.version || base.version,
    layout: ['three', 'two', 'one'].includes(cfg.layout) ? cfg.layout : 'three',
    theme: cfg.theme || base.theme,
    bg: BG_OPTIONS.some(b => b.value === cfg.bg) ? cfg.bg : 'light',
    widgets: widgets.length ? widgets : base.widgets,
    published: !!cfg.published,
    publishedSnapshot: cfg.publishedSnapshot || null
  };
}

/* ==================== 真实数据聚合 ==================== */
function kpiRows(source) {
  const s = Biz.stats();
  const projects = Biz.all('projects'), contracts = Biz.all('contracts');
  const projectRowsArr = projects.filter(p => p.status !== '已完成');
  const map = {
    overview: [
      { v: s.myCustomers, l: '我的客户', r: '/crm/customers', i: 'users' },
      { v: s.myOpportunities, l: '我的商机', r: '/crm/opportunities', i: 'target' },
      { v: s.myContracts, l: '我的合同', r: '/contracts', i: 'file-pen-line' },
      { v: s.myProjects, l: '我的项目', r: '/projects', i: 'folder-kanban' }
    ],
    contract: [
      { v: fmt(s.contractAmount, 2), l: '合同金额（万元）', r: '/contracts', i: 'banknote' },
      { v: fmt(s.receivedAmount, 2), l: '回款金额（万元）', r: '/contracts', i: 'coins' },
      { v: fmt(s.purchaseAmount, 2), l: '采购金额（万元）', r: '/purchase/center', i: 'shopping-cart' },
      { v: s.totalContracts, l: '合同总数', r: '/contracts', i: 'file-text' }
    ],
    flow: [
      { v: s.todos, l: '待我审批', r: '/workflow', i: 'clipboard-list' },
      { v: s.runningFlows, l: '运行中流程', r: '/workflow', i: 'git-branch' },
      { v: s.unread, l: '未读消息', r: '/workflow', i: 'bell' },
      { v: fmt(wan(s.pendingAmount), 2), l: '在途审批金额（万）', r: '/workflow', i: 'wallet' }
    ],
    project: [
      { v: projectRowsArr.length, l: '在管项目', r: '/boards/project', i: 'folder-kanban' },
      { v: projects.filter(p => p.risk).length, l: '风险项目', r: '/boards/project', i: 'triangle-alert' },
      { v: (projectRowsArr.length ? Math.round(projectRowsArr.reduce((a, p) => a + (Number(p.progress) || 0), 0) / projectRowsArr.length) : 0) + '%', l: '平均进度', r: '/boards/project', i: 'gauge' },
      { v: fmt(wan(contracts.reduce((a, c) => a + (Number(c.received) || 0), 0)), 2), l: '项目回款（万）', r: '/boards/finance', i: 'coins' }
    ],
    sales: [
      { v: fmt(wan(contracts.reduce((a, c) => a + (Number(c.amount) || 0), 0)), 2), l: '签约金额（万）', r: '/boards/sales', i: 'file-pen-line' },
      { v: fmt(wan(Biz.all('opportunities').reduce((a, o) => a + (Number(o.amount) || 0), 0)), 2), l: '商机金额（万）', r: '/boards/sales', i: 'target' },
      { v: (() => { const t = Biz.all('salesTargets'); const tt = t.reduce((a, x) => a + (Number(x.target) || 0), 0); const ac = t.reduce((a, x) => a + (Number(x.achieved) || 0), 0); return tt ? Math.round(ac / tt * 100) : 0; })(), l: '目标完成率（%）', r: '/boards/sales', i: 'trophy' },
      { v: Biz.all('customerVisits').length, l: '客户拜访', r: '/boards/sales', i: 'map-pin' }
    ],
    hr: [
      { v: Biz.all('employees').filter(e => e.status === '在职').length, l: '在职员工', r: '/boards/hr', i: 'users' },
      { v: Biz.all('hrRequests').filter(h => h.type === '转正申请' || h.type === '调岗申请').length, l: '入离调转', r: '/boards/hr', i: 'users-round' },
      { v: Biz.all('resumes').filter(r2 => r2.status === '面试中' || r2.status === '待筛选').length, l: '待面试简历', r: '/boards/hr', i: 'user-plus' },
      { v: (() => { const a = Biz.all('attendance'); return a.length ? Math.round(a.filter(x => x.status === '正常').length / a.length * 100) : 0; })(), l: '出勤率（%）', r: '/boards/hr', i: 'calendar-days' }
    ],
    finance: [
      { v: fmt(wan(Biz.all('payments').filter(p => p.type === '收款').reduce((a, x) => a + (Number(x.amount) || 0), 0)), 2), l: '收款金额（万）', r: '/boards/finance', i: 'coins' },
      { v: fmt(wan(Biz.all('payments').filter(p => p.type === '付款').reduce((a, x) => a + (Number(x.amount) || 0), 0)), 2), l: '付款金额（万）', r: '/boards/finance', i: 'wallet' },
      { v: (() => { const b = Biz.all('budgets'); const tt = b.reduce((a, x) => a + (Number(x.total) || 0), 0); const us = b.reduce((a, x) => a + (Number(x.used) || 0), 0); return tt ? Math.round(us / tt * 100) : 0; })(), l: '预算执行率（%）', r: '/boards/finance', i: 'bar-chart-3' },
      { v: Biz.all('vouchers').filter(v => v.status === '待审核').length, l: '待审核凭证', r: '/boards/finance', i: 'receipt' }
    ],
    purchase: [
      { v: Biz.all('purchaseRequests').length, l: '采购申请', r: '/boards/purchase', i: 'clipboard-list' },
      { v: fmt(wan(Biz.all('purchaseOrders').reduce((a, x) => a + (Number(x.amount) || 0), 0)), 2), l: '订单金额（万）', r: '/boards/purchase', i: 'shopping-cart' },
      { v: Biz.all('qualityChecks').filter(q2 => q2.result === '待检').length, l: '待质检', r: '/boards/purchase', i: 'badge-check' },
      { v: Biz.all('purchaseReturns').filter(r2 => r2.status === '处理中').length, l: '退货处理', r: '/boards/purchase', i: 'truck' }
    ]
  };
  return map[source] || map.overview;
}
function todoRows(source, limit) {
  if (source === 'mine') {
    return Biz.myInstances().slice(0, limit).map(inst => ({
      id: inst.id, title: inst.title, meta: `${inst.flowName} · ${fmtDate(inst.startedAt)}`,
      dot: inst.status === 'running' ? 'blue' : inst.status === 'rejected' ? 'red' : 'green',
      route: '/workflow'
    }));
  }
  if (source === 'done') {
    return Biz.myTasks('done').slice(0, limit).map(t => ({
      id: t.instanceId, title: t.title, meta: `${t.nodeName} · ${fmtDate(t.doneAt || t.createdAt)}`,
      dot: 'green', route: '/workflow'
    }));
  }
  return Biz.myTasks('todo').slice(0, limit).map(t => ({
    id: t.id, title: t.title, task: t.id, meta: `${t.category || '行政审批'} · ${fmtDate(t.createdAt)}`,
    dot: (t.dueAt && new Date(t.dueAt).getTime() - Date.now() < 4 * 3600 * 1000) ? 'red' : 'blue',
    route: '/workflow/task/' + t.id
  }));
}
function noticeRows(source, limit) {
  let rows = Biz.myNotices();
  if (source === 'unread') rows = rows.filter(n => !n.read);
  if (source === 'warn') rows = rows.filter(n => n.type === '预警' || n.type === '待办');
  return rows.slice(0, limit).map(n => ({
    id: n.id, title: n.title, meta: `${n.type} · ${n.time}`, dot: n.type === '预警' ? 'red' : n.type === '待办' ? 'blue' : 'gray',
    route: n.link || '', notice: n.id
  }));
}
function quickRows(source, limit) {
  const list = source === 'all' ? QUICK_APPS : QUICK_APPS.slice(0, 8);
  return list.slice(0, Math.max(limit, 8));
}
function calendarData(source) {
  const now = new Date();
  const y = now.getFullYear(), m = now.getMonth();
  const monthKey = `${y}-${String(m + 1).padStart(2, '0')}`;
  const meetings = Biz.all('meetings').filter(x => x.date && x.date.slice(0, 7) === monthKey);
  const tasks = Biz.myTasks('todo').filter(t => t.dueAt && t.dueAt.slice(0, 7) === monthKey);
  const eventDays = new Map();
  meetings.forEach(x => { const d = Number(x.date.slice(8, 10)); eventDays.set(d, (eventDays.get(d) || 0) + 1); });
  tasks.forEach(t => { const d = Number(t.dueAt.slice(8, 10)); eventDays.set(d, (eventDays.get(d) || 0) + 1); });
  const start = (new Date(y, m, 1).getDay() + 6) % 7;
  const days = new Date(y, m + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < start; i++) cells.push(null);
  for (let d = 1; d <= days; d++) cells.push(d);
  const agenda = [
    ...meetings.map(x => ({ time: `${x.start || '09:00'}`, title: `会议：${x.title}（${x.room}）`, route: '/admin/facility' })),
    ...tasks.map(t => ({ time: fmtDate(t.dueAt, 'MM-DD HH:mm'), title: `流程：${t.title}`, route: '/workflow/task/' + t.id }))
  ].slice(0, 3);
  return { y, m: m + 1, today: now.getDate(), cells, eventDays, agenda, meetingCount: meetings.length, taskCount: tasks.length };
}
export function chartOption(source) {
  const contracts = Biz.all('contracts'), projects = Biz.all('projects'), customers = Biz.all('customers');
  if (source === 'projectStage') {
    const map = {};
    projects.forEach(p => { map[p.stage || '其他'] = (map[p.stage || '其他'] || 0) + 1; });
    return C.donut({ data: Object.entries(map).map(([name, value]) => ({ name, value })), centerText: String(projects.length), centerSub: '项目总数' });
  }
  if (source === 'flowCategory') {
    const map = {};
    Biz.myTasks('todo').forEach(t => { map[t.category || '其他'] = (map[t.category || '其他'] || 0) + 1; });
    const entries = Object.entries(map).sort((a, b) => b[1] - a[1]).slice(0, 5);
    return C.horizontalRank({ data: entries.map(e => ({ name: e[0], value: e[1] })), color: '#2f7fe0' });
  }
  if (source === 'customerLevel') {
    const map = {};
    customers.forEach(c => { const lv = (c.level || 'C') + ' 类'; map[lv] = (map[lv] || 0) + 1; });
    return C.donut({ data: Object.entries(map).map(([name, value]) => ({ name, value })), centerText: String(customers.length), centerSub: '客户总数' });
  }
  const map = {};
  contracts.forEach(c => { const st = c.status || '其他'; map[st] = (map[st] || 0) + wan(c.amount); });
  const entries = Object.entries(map).sort((a, b) => b[1] - a[1]).slice(0, 5);
  return C.horizontalRank({ data: entries.map(e => ({ name: e[0], value: +e[1].toFixed(2) })), color: '#2f7fe0' });
}
function customerRows(source, limit) {
  const me = Biz.currentUser().name;
  let rows = Biz.all('customers');
  if (source === 'mine') rows = rows.filter(c => c.manager === me || c.contact === me || c.owner === me);
  if (source === 'a') rows = rows.filter(c => c.level === 'A');
  return rows.slice(0, limit).map(c => ({
    id: c.id, title: c.short || c.name, sub: `${c.industry || '建筑工程'} · ${c.manager || c.contact || '--'}`,
    level: c.level, meta: c.lastFollowAt || c.lastContact || '--', route: '/crm/customers'
  }));
}
function projectRows(source, limit) {
  const me = Biz.currentUser().name;
  let rows = Biz.all('projects');
  if (source === 'mine') rows = rows.filter(p => p.manager === me);
  if (source === 'running') rows = rows.filter(p => p.status !== '已完成');
  if (source === 'risk') rows = rows.filter(p => p.risk || (p.status !== '已完成' && Number(p.progress) < 30));
  return rows.slice(0, limit).map(p => ({
    id: p.id, title: p.name, sub: `${p.stage || '实施中'} · ${p.manager || '--'}`,
    progress: Number(p.progress) || 0, route: '/projects'
  }));
}
function contractRows(source, limit) {
  const me = Biz.currentUser().name;
  let rows = Biz.all('contracts');
  if (source === 'running') rows = rows.filter(c => c.status === '执行中');
  if (source === 'mine') rows = rows.filter(c => c.owner === me || c.manager === me);
  if (source === 'recent') rows = rows.slice().sort((a, b) => String(b.updatedAt || b.signDate).localeCompare(String(a.updatedAt || a.signDate)));
  return rows.slice(0, limit).map(c => ({
    id: c.id, title: c.name, amount: c.amount, status: c.status, meta: c.signDate || '--', route: '/contracts'
  }));
}
function riskRows(source, limit) {
  const rows = [];
  if (source === 'all' || source === 'contract') {
    Biz.all('contracts').forEach(c => {
      (c.riskItems || []).forEach(r => rows.push({ kind: '合同', title: `${c.name}：${r.title}`, level: r.level || '中风险', meta: c.customerName || '', route: '/contracts' }));
      if (c.riskLevel === '中风险' && !(c.riskItems || []).length) rows.push({ kind: '合同', title: `${c.name}：合同履约风险`, level: '中风险', meta: c.customerName || '', route: '/contracts' });
    });
  }
  if (source === 'all' || source === 'project') {
    Biz.all('projects').filter(p => p.risk).forEach(p => rows.push({ kind: '项目', title: `${p.name}：项目交付风险`, level: '高风险', meta: `${p.manager} · 进度 ${p.progress}%`, route: '/projects' }));
  }
  if (source === 'all' || source === 'task') {
    Biz.myTasks('todo').filter(t => t.dueAt && new Date(t.dueAt).getTime() < Date.now() + 8 * 3600 * 1000)
      .forEach(t => rows.push({ kind: '流程', title: `待办即将超期：${t.title}`, level: '中风险', meta: t.nodeName || '', route: '/workflow/task/' + t.id }));
  }
  return rows.slice(0, limit);
}
function newsRows(source, limit) {
  let rows = Biz.all('knowledgeDocs').slice();
  if (source === 'hot') rows.sort((a, b) => (b.views || 0) - (a.views || 0));
  else rows.sort((a, b) => String(b.updatedAt || b.createdAt).localeCompare(String(a.updatedAt || a.createdAt)));
  return rows.slice(0, limit).map(d => ({ id: d.id, title: d.title, sub: `${d.category} · ${d.author}`, meta: fmtDate(d.updatedAt || d.createdAt), route: '/knowledge' }));
}
function activityRows(limit) {
  return Biz.all('audit').slice(0, limit).map(a => ({ time: a.time, user: a.user, action: a.action, detail: a.detail || '' }));
}

/* ==================== 第二轮：看板组件真实数据 ==================== */
const prProgress = (pct, cls = '') => `<span class="pr-progress ${cls}"><i style="width:${Math.max(0, Math.min(100, Number(pct) || 0))}%"></i></span>`;
const dayMs = 86400000;
const dayDiff = (dateStr) => Math.round((new Date(String(dateStr).replace('T', ' ').slice(0, 10)) - new Date(new Date().toISOString().slice(0, 10))) / dayMs);
const fmtWan = (n) => fmt(wan(n), 1);
const escAttr = (v) => String(v == null ? '' : v).replace(/<[^>]*>/g, '').replace(/"/g, '&quot;');

function listBody(rows, empty = '暂无数据') {
  if (!rows.length) return emptyBox(empty);
  return `<div class="pr-list pr-list-dense">${rows.map(r => `<div class="pr-li ${r.rowClass || ''}" ${r.task ? `data-pr-task="${r.task}"` : `data-pr-nav="${r.route || ''}"`}>
    ${r.rank != null ? `<span class="pr-rank-no ${r.rank <= 3 ? 'top' : ''}">${r.rank}</span>` : ''}
    ${r.avatar ? UI.avatar(r.avatar, 'sm') : ''}
    ${r.dot ? rowDot(r.dot) : ''}
    <div class="pr-li-main"><div class="pr-li-title" title="${escAttr(r.title)}">${r.title}</div>${r.sub ? `<div class="pr-li-sub">${r.sub}</div>` : ''}${r.progress != null ? prProgress(r.progress) : ''}</div>
    ${r.tag ? `<span class="tag tag-${r.tagType || 'blue'}">${r.tag}</span>` : ''}
    ${r.meta ? `<span class="pr-li-meta">${r.meta}</span>` : ''}
  </div>`).join('')}</div>`;
}
function statCells(items) {
  return `<div class="pr-stat-cells">${items.map(x => `<div class="pr-stat-cell"><div class="pr-stat-v">${x.v}${x.unit ? `<em>${x.unit}</em>` : ''}</div><div class="pr-stat-l">${x.l}</div></div>`).join('')}</div>`;
}
function funnelBody(items, unit = '') {
  const max = Math.max(1, ...items.map(i => Number(i.value) || 0));
  return `<div class="pr-funnel">${items.map(it => `<div class="pr-funnel-row" data-pr-nav="${it.route || ''}">
    <span class="pr-funnel-label">${it.name}</span>
    <span class="pr-funnel-bar"><i style="width:${Math.round((Number(it.value) || 0) / max * 100)}%"></i></span>
    <b>${it.value}${unit}</b></div>`).join('')}</div>`;
}
function progressList(rows) {
  return `<div class="pr-progress-list">${rows.map(r => `<div class="pr-progress-row" data-pr-nav="${r.route || ''}">
    <div class="pr-pr-head"><span class="pr-pr-name">${r.name}</span><span class="pr-pr-val">${r.label || (r.pct + '%')}</span></div>
    ${prProgress(r.pct)}
  </div>`).join('')}</div>`;
}

function pProjectBoard(w) {
  let rows = Biz.all('projects');
  if (w.source === 'running') rows = rows.filter(p => p.status !== '已完成');
  else if (w.source === 'risk') rows = rows.filter(p => p.risk);
  else if (w.source === 'mine') rows = rows.filter(p => p.manager === Biz.currentUser().name);
  rows = rows.slice(0, Math.max(3, w.limit || 6));
  if (!rows.length) return emptyBox('暂无项目数据');
  return `<div class="pr-proj-cards">${rows.map(p => `<div class="pr-proj-card" data-pr-nav="/boards/project">
    <div class="pr-pc-top"><span class="pr-pc-name" title="${escAttr(p.name)}">${UI.esc(p.name)}</span>
      ${p.risk ? '<span class="tag tag-red">风险</span>' : `<span class="tag tag-blue">${UI.esc(p.stage || '实施中')}</span>`}</div>
    <div class="pr-pc-meta"><span>${icon('user-round', 11)}${UI.esc(p.manager || '--')}</span><span>${icon('folder-kanban', 11)}${UI.esc(p.stage || '--')}</span><span class="pr-pc-amount">${fmtWan(p.amount)} 万</span></div>
    <div class="pr-pc-progress">${prProgress(p.progress)}<b>${Number(p.progress) || 0}%</b></div>
  </div>`).join('')}</div>`;
}
function pGantt(w) {
  let projects = Biz.all('projects');
  if (w.source !== 'all') projects = projects.filter(p => p.status !== '已完成');
  projects = projects.filter(p => p.start || p.end).slice(0, Math.max(3, w.limit || 6));
  if (!projects.length) return emptyBox('暂无项目计划');
  const starts = projects.map(p => new Date(String(p.start || p.createdAt || '').slice(0, 10)).getTime()).filter(x => !isNaN(x));
  const ends = projects.map(p => new Date(String(p.end || p.start || '').slice(0, 10)).getTime()).filter(x => !isNaN(x));
  const min = Math.min(...starts), max = Math.max(...ends);
  const span = max - min || 1;
  return `<div class="pr-gantt">${projects.map(p => {
    const s = new Date(String(p.start || p.createdAt || '').slice(0, 10)).getTime();
    const e = new Date(String(p.end || p.start || '').slice(0, 10)).getTime();
    const left = isNaN(s) ? 0 : Math.max(0, Math.min(96, (s - min) / span * 100));
    const width = isNaN(s) || isNaN(e) ? 12 : Math.max(4, Math.min(100 - left, (e - s) / span * 100));
    return `<div class="pr-gantt-row" data-pr-nav="/boards/project">
      <span class="pr-gantt-name" title="${escAttr(p.name)}">${UI.esc(p.name)}</span>
      <span class="pr-gantt-track"><i class="pr-gantt-bar" style="left:${left}%;width:${width}%"><em style="width:${Math.max(0, Math.min(100, Number(p.progress) || 0))}%"></em></i></span>
      <span class="pr-gantt-pct">${Number(p.progress) || 0}%</span>
    </div>`;
  }).join('')}<div class="pr-gantt-foot"><span>${UI.fmtDate(new Date(min), 'YYYY-MM-DD')}</span><span>${UI.fmtDate(new Date(max), 'YYYY-MM-DD')}</span></div></div>`;
}
function pRiskList(w) {
  const rows = [];
  if (w.source === 'all' || w.source === 'project') {
    Biz.all('projectRisks').forEach(r => rows.push({ title: r.title, sub: `${r.projectName} · 责任人 ${r.owner}`, level: r.level, meta: r.status, route: '/boards/project' }));
    Biz.all('projects').filter(p => p.risk).forEach(p => rows.push({ title: '项目交付风险', sub: p.name, level: '高', meta: `进度 ${p.progress}%`, route: '/boards/project' }));
  }
  if (w.source === 'all' || w.source === 'contract') {
    Biz.all('contracts').forEach(c => (c.riskItems || []).forEach(r => rows.push({ title: r.title, sub: c.name, level: (r.level || '中风险').replace('风险', ''), meta: r.status || '跟进中', route: '/boards/contract' })));
  }
  const list = rows.slice(0, Math.max(3, w.limit || 6));
  if (!list.length) return emptyBox('暂无风险提醒');
  return listBody(list.map(r => ({
    title: `<span class="pr-risk-level ${r.level === '高' ? 'high' : r.level === '低' ? 'low' : 'mid'}">${UI.esc(r.level)}</span>${UI.esc(r.title)}`,
    sub: UI.esc(r.sub), meta: UI.esc(r.meta), route: r.route
  })));
}
function pReceivable(w) {
  let rows = Biz.all('payments');
  if (w.source === 'in') rows = rows.filter(p => p.type === '收款');
  if (w.source === 'out') rows = rows.filter(p => p.type === '付款');
  const inn = Biz.all('payments').filter(p => p.type === '收款').reduce((a, x) => a + (Number(x.amount) || 0), 0);
  const out = Biz.all('payments').filter(p => p.type === '付款').reduce((a, x) => a + (Number(x.amount) || 0), 0);
  const list = rows.slice(0, Math.max(3, w.limit || 5));
  return `${statCells([{ v: fmtWan(inn), unit: '万', l: '合同收款' }, { v: fmtWan(out), unit: '万', l: '采购付款' }, { v: fmtWan(inn - out), unit: '万', l: '净现金流' }])}
    <div class="pr-list pr-list-dense">${list.map(p => `<div class="pr-li" data-pr-nav="/boards/finance">
      ${rowDot(p.type === '收款' ? 'green' : 'orange')}
      <div class="pr-li-main"><div class="pr-li-title">${UI.esc(p.contractName || p.title || '—')}</div><div class="pr-li-sub">${UI.esc(p.type)} · ${UI.fmtDate(p.date, 'MM-DD')} · ${UI.esc(p.status || '')}</div></div>
      <span class="pr-li-amount">${fmtWan(p.amount)}万</span></div>`).join('') || '<div class="pr-empty">暂无收付款记录</div>'}</div>`;
}
function pTargetProgress(w) {
  const rows = Biz.all('salesTargets');
  if (w.source === 'dept') {
    const map = {};
    rows.forEach(r => { map[r.dept] = map[r.dept] || { target: 0, achieved: 0 }; map[r.dept].target += r.target; map[r.dept].achieved += r.achieved; });
    const depts = Object.entries(map).map(([dept, v]) => ({ dept, target: v.target, achieved: v.achieved, pct: v.target ? v.achieved / v.target * 100 : 0 }));
    return statCells([{ v: fmtWan(depts.reduce((a, r) => a + r.achieved, 0)), unit: '万', l: '已达成' }, { v: fmtWan(depts.reduce((a, r) => a + r.target, 0)), unit: '万', l: '年度目标' }]) +
      progressList(depts.map(r => ({ name: r.dept, pct: Math.round(r.pct), label: `${fmtWan(r.achieved)} / ${fmtWan(r.target)} 万`, route: '/boards/sales' })));
  }
  const list = rows.slice(0, Math.max(3, w.limit || 5));
  return statCells([{ v: fmtWan(rows.reduce((a, r) => a + r.achieved, 0)), unit: '万', l: '已达成' }, { v: fmtWan(rows.reduce((a, r) => a + r.target, 0)), unit: '万', l: '年度目标' }, { v: (() => { const tt = rows.reduce((a, r) => a + r.target, 0); return tt ? Math.round(rows.reduce((a, r) => a + r.achieved, 0) / tt * 100) : 0; })(), unit: '%', l: '完成率' }]) +
    progressList(list.map(r => ({ name: r.owner, pct: r.target ? Math.round(r.achieved / r.target * 100) : 0, label: `${fmtWan(r.achieved)} / ${fmtWan(r.target)} 万`, route: '/boards/sales' })));
}
function pOpportunityFunnel(w) {
  const stages = ['初步接触', '需求确认', '方案报价', '商务谈判', '赢单'];
  const opps = Biz.all('opportunities');
  const items = stages.map(st => ({ name: st, value: opps.filter(o => o.stage === st).length, route: '/boards/sales' }));
  const total = opps.reduce((a, o) => a + (Number(o.amount) || 0), 0);
  return `<div class="pr-pr-sum"><span>商机总数 <b>${opps.length}</b></span><span>商机金额 <b>${fmtWan(total)} 万</b></span></div>${funnelBody(items, ' 个')}`;
}
function pRanking(w) {
  let rows;
  if (w.source === 'received') {
    const map = {};
    Biz.all('contracts').forEach(c => { const k = c.owner || c.manager || '未分配'; map[k] = (map[k] || 0) + (Number(c.received) || 0); });
    rows = Object.entries(map).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
  } else if (w.source === 'project') {
    const map = {};
    Biz.all('projects').forEach(p => { const k = p.manager || '未分配'; const cur = map[k] || { total: 0, n: 0 }; cur.total += Number(p.progress) || 0; cur.n++; map[k] = cur; });
    rows = Object.entries(map).map(([name, v]) => ({ name, value: Math.round(v.total / v.n) })).sort((a, b) => b.value - a.value);
  } else {
    rows = Biz.all('salesTargets').map(r => ({ name: r.owner, value: Number(r.achieved) || 0 })).sort((a, b) => b.value - a.value);
  }
  rows = rows.slice(0, Math.max(3, w.limit || 6));
  if (!rows.length) return emptyBox('暂无排行数据');
  const max = Math.max(1, ...rows.map(r => r.value));
  return `<div class="pr-rank-list">${rows.map((r, i) => `<div class="pr-rank-row" data-pr-nav="${w.source === 'project' ? '/boards/project' : '/boards/sales'}">
    <span class="pr-rank-no ${i < 3 ? 'top' : ''}">${i + 1}</span>
    <div class="pr-li-main"><div class="pr-li-title">${UI.esc(r.name)}</div>
      <span class="pr-rank-bar"><i style="width:${Math.round(r.value / max * 100)}%"></i></span></div>
    <span class="pr-rank-val">${w.source === 'project' ? r.value + '%' : fmtWan(r.value) + '万'}</span>
  </div>`).join('')}</div>`;
}
function pVisitDynamics(w) {
  let rows = Biz.all('customerVisits');
  if (w.source === 'mine') rows = rows.filter(r => r.visitor === Biz.currentUser().name);
  return listBody(rows.slice(0, Math.max(3, w.limit || 5)).map(r => ({
    avatar: r.visitor, title: UI.esc(r.customerName), sub: `${UI.esc(r.visitor)} · ${UI.esc(r.type)} · ${UI.esc(r.result)}`, meta: UI.fmtDate(r.visitDate, 'MM-DD'), route: '/boards/sales'
  })), '暂无拜访记录');
}
function pRecruitFunnel(w) {
  if (w.source === 'job') {
    const jobs = Biz.all('jobs').slice(0, 6);
    return statCells([{ v: jobs.filter(j => j.status === '招聘中').length, l: '招聘中岗位' }, { v: jobs.reduce((a, j) => a + (Number(j.headcount) || 0), 0), l: '总需求人数' }, { v: jobs.reduce((a, j) => a + (Number(j.resumes) || 0), 0), l: '收到简历' }]) +
      progressList(jobs.map(j => ({ name: `${j.title}（${j.dept}）`, pct: Math.min(100, Math.round((j.resumes || 0) / Math.max(1, (j.headcount || 1) * 10) * 100)), label: `${j.resumes || 0} 份 / ${j.headcount} 人`, route: '/boards/hr' })));
  }
  const resumes = Biz.all('resumes');
  const items = [
    { name: '待筛选', value: resumes.filter(r => r.status === '待筛选').length },
    { name: '面试中', value: resumes.filter(r => r.status === '面试中').length },
    { name: '已发 Offer', value: resumes.filter(r => r.status === '已发 offer').length },
    { name: '已入职', value: resumes.filter(r => r.status === '已入职').length }
  ];
  return `<div class="pr-pr-sum"><span>简历总数 <b>${resumes.length}</b></span><span>岗位 ${Biz.all('jobs').filter(j => j.status === '招聘中').length} 个招聘中</span></div>${funnelBody(items, ' 人')}`;
}
function pAttendance(w) {
  let rows = Biz.all('attendance');
  if (w.source === 'week') rows = rows.slice(-5);
  const me = Biz.currentUser().name;
  const mine = rows.filter(r => r.user === me);
  const total = mine.length || 1;
  const normal = mine.filter(r => r.status === '正常').length;
  const late = mine.filter(r => r.status === '迟到').length;
  return `${statCells([{ v: Math.round(normal / total * 100), unit: '%', l: '出勤率' }, { v: normal, l: '正常出勤' }, { v: late, l: '迟到' }])}
    <div class="pr-list pr-list-dense">${mine.slice(-4).reverse().map(r => `<div class="pr-li" data-pr-nav="/boards/hr">
      ${rowDot(r.status === '正常' ? 'green' : 'red')}
      <div class="pr-li-main"><div class="pr-li-title">${UI.fmtDate(r.date, 'MM-DD')} · ${UI.esc(r.status)}</div><div class="pr-li-sub">上班 ${r.clockIn || '--'} · 下班 ${r.clockOut || '--'} · ${r.hours || 0} 小时</div></div>
    </div>`).join('') || '<div class="pr-empty">暂无考勤记录</div>'}</div>`;
}
function pPerformance(w) {
  let rows = Biz.all('performance');
  if (w.source === 'pending') rows = rows.filter(r => r.status === '待评分');
  const list = rows.slice(0, Math.max(3, w.limit || 5));
  const scored = Biz.all('performance').filter(r => r.finalScore);
  return `${statCells([{ v: Biz.all('performance').length, l: '考核人数' }, { v: scored.length ? (scored.reduce((a, r) => a + r.finalScore, 0) / scored.length).toFixed(1) : 0, l: '平均得分' }, { v: rows.filter(r => r.status === '待评分').length, l: '待评分' }])}
    <div class="pr-list pr-list-dense">${list.map(r => `<div class="pr-li" data-pr-nav="/boards/hr">
      ${UI.avatar(r.name, 'sm')}<div class="pr-li-main"><div class="pr-li-title">${UI.esc(r.name)} · ${UI.esc(r.dept)}</div><div class="pr-li-sub">${r.cycle} · 自评 ${r.selfScore} / 主管 ${r.managerScore || '--'}</div></div>
      <span class="tag tag-${r.level === 'A' ? 'green' : r.level === 'B+' ? 'blue' : 'gray'}">${r.finalScore || '--'} ${r.level || ''}</span></div>`).join('')}</div>`;
}
function pTraining(w) {
  let rows = Biz.all('trainings');
  if (w.source === 'done') rows = rows.filter(r => r.status === '已完成');
  return listBody(rows.slice(0, Math.max(3, w.limit || 5)).map(r => ({
    title: UI.esc(r.title), sub: `${UI.esc(r.trainer)} · ${r.hours} 课时 · ${UI.esc(r.type)} · ${r.participants} 人`,
    tag: r.status, tagType: r.status === '进行中' ? 'blue' : r.status === '报名中' ? 'orange' : 'green', meta: UI.fmtDate(r.date, 'MM-DD'), route: '/boards/hr'
  })), '暂无培训安排');
}
function pHrMovement(w) {
  let rows = Biz.all('hrRequests');
  if (w.source === 'pending') rows = rows.filter(r => ['审批中', '已通过'].includes(r.status));
  return listBody(rows.slice(0, Math.max(3, w.limit || 5)).map(r => ({
    dot: r.status === '已驳回' ? 'red' : r.status === '审批中' ? 'blue' : 'green',
    title: `${UI.esc(r.type)} · ${UI.esc(r.applicant)}`, sub: `${UI.esc(r.dept)} · ${UI.fmtDate(r.startDate, 'MM-DD')} 至 ${UI.fmtDate(r.endDate, 'MM-DD')}`,
    tag: r.status, tagType: r.status === '审批中' ? 'orange' : r.status === '已驳回' ? 'red' : 'green', route: '/boards/hr'
  })), '暂无人事异动');
}
function pBudget(w) {
  const budgets = Biz.all('budgets');
  const totalT = budgets.reduce((a, b) => a + (Number(b.total) || 0), 0);
  const totalU = budgets.reduce((a, b) => a + (Number(b.used) || 0), 0);
  const pct = totalT ? Math.round(totalU / totalT * 100) : 0;
  if (w.source === 'total') return `${statCells([{ v: fmtWan(totalT), unit: '元', l: '预算总额' }, { v: fmtWan(totalU), unit: '元', l: '已使用' }, { v: pct, unit: '%', l: '执行率' }])}${progressList([{ name: '总体预算执行', pct, label: pct + '%', route: '/boards/finance' }])}`;
  return `${statCells([{ v: fmtWan(totalT), unit: '元', l: '预算总额' }, { v: fmtWan(totalU), unit: '元', l: '已使用' }, { v: pct, unit: '%', l: '执行率' }])}
    ${progressList(budgets.slice(0, Math.max(3, w.limit || 5)).map(b => ({ name: b.dept, pct: b.total ? Math.round(b.used / b.total * 100) : 0, label: `${fmtWan(b.used)} / ${fmtWan(b.total)}`, route: '/boards/finance' })))}`;
}
function pVoucher(w) {
  let rows = Biz.all('vouchers');
  if (w.source === 'pending') rows = rows.filter(r => r.status === '待审核');
  const pending = Biz.all('vouchers').filter(r => r.status === '待审核');
  return `${statCells([{ v: Biz.all('vouchers').length, l: '凭证数量' }, { v: pending.length, l: '待审核' }, { v: fmtWan(Biz.all('vouchers').reduce((a, r) => a + (Number(r.amount) || 0), 0)), unit: '万', l: '凭证金额' }])}
    <div class="pr-list pr-list-dense">${rows.slice(0, Math.max(3, w.limit || 4)).map(r => `<div class="pr-li" data-pr-nav="/boards/finance">
      <div class="pr-li-main"><div class="pr-li-title">${UI.esc(r.title || r.code)}</div><div class="pr-li-sub">${UI.esc(r.debit)} / ${UI.esc(r.credit)} · ${UI.fmtDate(r.date, 'MM-DD')}</div></div>
      <span class="tag tag-${r.status === '待审核' ? 'orange' : 'green'}">${UI.esc(r.status)}</span><span class="pr-li-amount">${fmtWan(r.amount)}万</span></div>`).join('') || '<div class="pr-empty">暂无凭证</div>'}</div>`;
}
function pInvoice(w) {
  let rows = Biz.all('invoices');
  if (w.source === 'pending') rows = rows.filter(r => r.status !== '已验真');
  const pending = Biz.all('invoices').filter(r => r.status !== '已验真');
  return `${statCells([{ v: pending.length, l: '待处理发票' }, { v: fmtWan(pending.reduce((a, r) => a + (Number(r.amount) || 0), 0)), unit: '万', l: '待开票金额' }, { v: Biz.all('invoices').length, l: '发票总数' }])}
    <div class="pr-list pr-list-dense">${rows.slice(0, Math.max(3, w.limit || 4)).map(r => `<div class="pr-li" data-pr-nav="/boards/finance">
      ${rowDot(r.status === '待开票' ? 'red' : r.status === '已开票' ? 'orange' : 'green')}
      <div class="pr-li-main"><div class="pr-li-title">${UI.esc(r.code)} · ${UI.esc(r.contractName || '')}</div><div class="pr-li-sub">${UI.esc(r.type)} · ${UI.fmtDate(r.issueDate, 'MM-DD')} · ${UI.esc(r.status)}</div></div>
      <span class="pr-li-amount">${fmtWan(r.amount)}万</span></div>`).join('') || '<div class="pr-empty">暂无发票</div>'}</div>`;
}
function pExpense(w) {
  let rows = Biz.all('expenseClaims');
  if (w.source === 'pending') rows = rows.filter(r => r.status === '审批中');
  const all = Biz.all('expenseClaims');
  return `${statCells([{ v: all.filter(r => r.status === '审批中').length, l: '待审批' }, { v: all.filter(r => r.status === '已通过').length, l: '已通过' }, { v: fmtWan(all.filter(r => r.status === '已付款').reduce((a, r) => a + (Number(r.amount) || 0), 0)), unit: '万', l: '已付款' }])}
    <div class="pr-list pr-list-dense">${rows.slice(0, Math.max(3, w.limit || 4)).map(r => `<div class="pr-li" data-pr-nav="/boards/finance">
      ${UI.avatar(r.applicant, 'sm')}<div class="pr-li-main"><div class="pr-li-title">${UI.esc(r.title)}</div><div class="pr-li-sub">${UI.esc(r.dept)} · ${UI.fmtDate(r.createdAt, 'MM-DD')} · ${UI.esc(r.status)}</div></div>
      <span class="pr-li-amount">${fmtWan(r.amount)}万</span></div>`).join('') || '<div class="pr-empty">暂无报销</div>'}</div>`;
}
function pPurchaseTasks(w) {
  const rows = [];
  if (w.source !== 'order') Biz.all('purchaseRequests').forEach(r => rows.push({ title: r.title, sub: `${r.code} · ${r.applicant} · ${r.dept}`, tag: r.status, tagType: r.status === '审批中' ? 'orange' : r.status === '已通过' ? 'green' : 'gray', meta: fmtWan(r.amount) + '万', route: '/boards/purchase' }));
  if (w.source !== 'request') Biz.all('purchaseOrders').forEach(o => rows.push({ title: o.title, sub: `${o.code} · ${o.supplierName}`, tag: o.status, tagType: o.status === '已付款' ? 'green' : o.status === '已收货' ? 'blue' : 'purple', meta: fmtWan(o.amount) + '万', route: '/boards/purchase' }));
  return listBody(rows.slice(0, Math.max(4, w.limit || 6)), '暂无采购任务');
}
function pInquiry(w) {
  let rows = Biz.all('purchaseInquiries');
  if (w.source === 'active') rows = rows.filter(r => r.status === '比价中');
  return listBody(rows.slice(0, Math.max(3, w.limit || 5)).map(r => {
    const min = Math.min(...(r.quotes || []).filter(q => q));
    return { title: UI.esc(r.title), sub: `${UI.esc(r.projectName)} · ${(r.suppliers || []).length} 家报价 · 最低 ${fmtWan(min)} 万`, tag: r.status, tagType: r.status === '比价中' ? 'orange' : 'green', meta: UI.fmtDate(r.deadline, 'MM-DD'), route: '/boards/purchase' };
  }), '暂无询价项目');
}
function pQuality(w) {
  let rows = Biz.all('qualityChecks');
  if (w.source === 'fail') rows = rows.filter(r => r.result === '不合格');
  const all = Biz.all('qualityChecks');
  const pass = all.filter(r => r.result === '合格').length;
  return `${statCells([{ v: all.length, l: '质检批次' }, { v: pass, l: '合格' }, { v: all.length ? Math.round(pass / all.length * 100) : 0, unit: '%', l: '合格率' }])}
    <div class="pr-list pr-list-dense">${rows.slice(0, Math.max(3, w.limit || 4)).map(r => `<div class="pr-li" data-pr-nav="/boards/purchase">
      ${rowDot(r.result === '合格' ? 'green' : r.result === '不合格' ? 'red' : 'blue')}
      <div class="pr-li-main"><div class="pr-li-title">${UI.esc(r.title)}</div><div class="pr-li-sub">${UI.esc(r.supplierName)} · ${UI.esc(r.checker)}</div></div>
      <span class="tag tag-${r.result === '合格' ? 'green' : r.result === '不合格' ? 'red' : 'orange'}">${UI.esc(r.result)}</span><span class="pr-li-meta">${r.score ? r.score + ' 分' : '--'}</span></div>`).join('') || '<div class="pr-empty">暂无质检记录</div>'}</div>`;
}
function pReturn(w) {
  let rows = Biz.all('purchaseReturns');
  if (w.source === 'processing') rows = rows.filter(r => r.status === '处理中');
  return listBody(rows.slice(0, Math.max(3, w.limit || 4)).map(r => ({
    dot: r.status === '处理中' ? 'orange' : r.status === '已驳回' ? 'red' : 'green',
    title: UI.esc(r.title), sub: `${UI.esc(r.supplierName)} · ${UI.esc(r.reason)}`, tag: r.status, tagType: r.status === '处理中' ? 'orange' : r.status === '已驳回' ? 'red' : 'green', meta: fmtWan(r.amount) + '万', route: '/boards/purchase'
  })), '暂无退货处理');
}
function pSupplier(w) {
  const suppliers = Biz.all('suppliers').slice(0, Math.max(3, w.limit || 5));
  return `${statCells([{ v: Biz.all('suppliers').length, l: '供应商总数' }, { v: Biz.all('suppliers').filter(s => s.level === 'A').length, l: 'A 级供应商' }, { v: Biz.all('suppliers').filter(s => s.status === '合格').length, l: '合格' }])}
    <div class="pr-list pr-list-dense">${suppliers.map(s => {
      const score = s.ratings ? s.ratings.total : 80;
      return `<div class="pr-li" data-pr-nav="/suppliers">
        <div class="pr-li-main"><div class="pr-li-title">${UI.esc(s.name)}</div><div class="pr-li-sub">${UI.esc(s.type || '')} · ${UI.esc(s.category || '')}</div>${prProgress(score)}</div>
        <span class="tag tag-${s.level === 'A' ? 'green' : 'blue'}">${s.level || 'B'} 级</span><span class="pr-li-meta">${score} 分</span></div>`;
    }).join('')}</div>`;
}
function pApprovalFlow(w) {
  if (w.source === 'running') {
    const rows = Biz.all('workflow').instances.filter(i => i.status === 'running').slice(0, Math.max(3, w.limit || 5));
    return listBody(rows.map(i => ({ dot: 'blue', title: UI.esc(i.title), sub: `${UI.esc(i.flowName)} · 当前 ${UI.esc(i.currentNodeName || '—')} · ${UI.esc(i.initiator)}`, tag: '进行中', tagType: 'blue', meta: UI.fmtDate(i.startedAt, 'MM-DD'), route: '/workflow' })), '暂无运行中流程');
  }
  if (w.source === 'recent') {
    const rows = Biz.all('workflow').instances.filter(i => i.status === 'approved' || i.status === 'rejected').slice(0, Math.max(3, w.limit || 5));
    return listBody(rows.map(i => ({ dot: i.status === 'approved' ? 'green' : 'red', title: UI.esc(i.title), sub: `${UI.esc(i.flowName)} · ${UI.esc(i.initiator)}`, tag: i.status === 'approved' ? '已办结' : '已驳回', tagType: i.status === 'approved' ? 'green' : 'red', meta: UI.fmtDate(i.completedAt || i.updatedAt, 'MM-DD'), route: '/workflow' })), '暂无已办结流程');
  }
  const rows = Biz.myTasks('todo').slice(0, Math.max(3, w.limit || 5));
  return listBody(rows.map(t => ({ dot: 'blue', title: UI.esc(t.title), sub: `${UI.esc(t.category)} · ${UI.esc(t.nodeName)} · ${UI.esc(t.initiator)}`, tag: '待审批', tagType: 'orange', meta: UI.fmtDate(t.createdAt, 'MM-DD'), task: t.id })), '暂无待办流程');
}
function pFlowEfficiency(w) {
  const wf = Biz.db.workflow || {};
  const insts = Array.isArray(wf.instances) ? wf.instances : [];
  const tasks = Array.isArray(wf.tasks) ? wf.tasks : [];
  if (w.source === 'status') {
    const map = {};
    insts.forEach(i => { map[i.status] = (map[i.status] || 0) + 1; });
    const names = { running: '运行中', approved: '已办结', rejected: '已驳回', withdrawn: '已撤回' };
    return funnelBody(Object.entries(map).map(([k, v]) => ({ name: names[k] || k, value: v, route: '/boards/flow' })), ' 个');
  }
  const map = {};
  insts.forEach(i => { const k = i.category || '其他'; const cur = map[k] || { count: 0, hours: 0, done: 0 }; cur.count++; if (i.completedAt) { cur.done++; cur.hours += Math.max(0, (new Date(i.completedAt) - new Date(i.startedAt)) / 3600000); } map[k] = cur; });
  const rows = Object.entries(map).map(([k, v]) => ({ name: k, count: v.count, avg: v.done ? (v.hours / v.done) : 0 })).sort((a, b) => b.count - a.count);
  const max = Math.max(1, ...rows.map(r => r.count));
  return `${statCells([{ v: insts.length, l: '流程实例' }, { v: tasks.filter(t => t.status === 'pending').length, l: '待办任务' }, { v: insts.filter(i => i.completedAt).length, l: '已办结' }])}
    <div class="pr-funnel">${rows.slice(0, Math.max(4, w.limit || 6)).map(r => `<div class="pr-funnel-row" data-pr-nav="/boards/flow">
      <span class="pr-funnel-label">${UI.esc(r.name)}</span><span class="pr-funnel-bar"><i style="width:${Math.round(r.count / max * 100)}%"></i></span><b>${r.count} 个</b>
    </div>`).join('')}</div>`;
}
function pCustomer360(w) {
  const me = Biz.currentUser().name;
  let rows = Biz.all('customers');
  if (w.source === 'focus') rows = rows.filter(c => c.level === 'A');
  if (w.source === 'mine') rows = rows.filter(c => c.manager === me || c.contact === me || c.owner === me);
  const opps = Biz.all('opportunities'), contracts = Biz.all('contracts'), visits = Biz.all('customerVisits');
  const list = rows.slice(0, Math.max(3, w.limit || 5));
  if (!list.length) return emptyBox('暂无客户数据');
  return `<div class="pr-cust360">${list.map(c => {
    const on = opps.filter(o => o.customerId === c.id).length;
    const ct = contracts.filter(x => x.customerId === c.id).length;
    const lastVisit = visits.filter(v => v.customerId === c.id).sort((a, b) => String(b.visitDate).localeCompare(String(a.visitDate)))[0];
    return `<div class="pr-c360-row" data-pr-nav="/crm/customers">
      ${UI.avatar(c.short || c.name, 'sm')}
      <div class="pr-li-main"><div class="pr-li-title">${UI.esc(c.short || c.name)} <span class="tag tag-${c.level === 'A' ? 'blue' : 'gray'}">${c.level} 类</span></div>
        <div class="pr-li-sub">商机 ${on} · 合同 ${ct} · ${UI.esc(c.industry || '')}</div>
        ${prProgress(c.health || 60)}
      </div>
      <span class="pr-li-meta">${lastVisit ? UI.fmtDate(lastVisit.visitDate, 'MM-DD') : UI.fmtDate(c.lastFollowAt || c.lastContact, 'MM-DD')}</span>
    </div>`;
  }).join('')}</div>`;
}
function pContractExpiry(w) {
  let rows = Biz.all('renewals');
  if (w.source === 'renew') rows = rows.filter(r => r.status !== '已续约');
  rows = rows.slice().sort((a, b) => String(a.expireDate).localeCompare(String(b.expireDate))).slice(0, Math.max(3, w.limit || 5));
  if (!rows.length) return emptyBox('暂无到期合同');
  return listBody(rows.map(r => {
    const left = dayDiff(r.expireDate);
    const tagType = left <= 30 ? 'red' : left <= 60 ? 'orange' : 'green';
    return {
      dot: left <= 30 ? 'red' : left <= 60 ? 'orange' : 'green',
      title: UI.esc(r.contractName || r.customerName), sub: `${UI.esc(r.customerName)} · 负责人 ${UI.esc(r.owner)} · 概率 ${r.probability || 0}%`,
      tag: left < 0 ? '已到期' : `${left} 天后到期`, tagType, meta: fmtWan(r.amount) + '万', route: '/boards/contract'
    };
  }), '暂无合同到期提醒');
}

/* ==================== 组件 HTML ==================== */
const emptyBox = (text = '暂无数据') => `<div class="pr-empty">${icon('inbox', 18)}<span>${text}</span></div>`;
const rowDot = (c) => `<span class="pr-dot ${c || 'blue'}"></span>`;

function bodyKpi(w) {
  const rows = kpiRows(w.source).slice(0, Math.max(2, w.limit || 4));
  return `<div class="pr-kpis cols-${Math.min(rows.length, 4)}">${rows.map(r => `
    <div class="pr-kpi" data-pr-nav="${r.r}">
      <span class="pr-kpi-ico">${icon(r.i, 14)}</span>
      <div class="pr-kpi-val">${r.v}</div>
      <div class="pr-kpi-label">${r.l}</div>
    </div>`).join('')}</div>`;
}
function bodyTodo(w) {
  const rows = todoRows(w.source, Math.max(3, w.limit || 5));
  if (!rows.length) return emptyBox(w.source === 'done' ? '暂无已处理流程' : '暂无待办流程');
  return `<div class="pr-list">${rows.map(r => `<div class="pr-li" data-pr-task="${r.task || ''}" data-pr-nav="${r.task ? '' : (r.route || '')}">
    ${rowDot(r.dot)}<div class="pr-li-main"><div class="pr-li-title" title="${UI.esc(r.title)}">${UI.esc(r.title)}</div><div class="pr-li-sub">${UI.esc(r.meta)}</div></div>
  </div>`).join('')}</div>`;
}
function bodyNotice(w) {
  const rows = noticeRows(w.source, Math.max(3, w.limit || 5));
  if (!rows.length) return emptyBox('暂无消息');
  return `<div class="pr-list">${rows.map(r => `<div class="pr-li" data-pr-notice="${r.notice || ''}" data-pr-more="${r.route || ''}">
    ${rowDot(r.dot)}<div class="pr-li-main"><div class="pr-li-title" title="${UI.esc(r.title)}">${UI.esc(r.title)}</div><div class="pr-li-sub">${UI.esc(r.meta)}</div></div>
  </div>`).join('')}</div>`;
}
function bodyQuick(w) {
  const rows = quickRows(w.source, w.limit || 8);
  return `<div class="pr-quick">${rows.map(a => `<div class="pr-quick-item" data-pr-nav="${a.r}">
    <span class="pr-quick-ico ${a.c}">${icon(a.i, 16)}</span><span>${a.n}</span></div>`).join('')}</div>`;
}
function bodyCalendar(w) {
  const c = calendarData(w.source);
  const week = ['一', '二', '三', '四', '五', '六', '日'];
  return `<div class="pr-cal">
    <div class="pr-cal-head"><span>${c.y}年${c.m}月</span><span class="pr-cal-meta">会议 ${c.meetingCount} · 待办 ${c.taskCount}</span></div>
    <div class="pr-cal-week">${week.map(x => `<span>${x}</span>`).join('')}</div>
    <div class="pr-cal-grid">${c.cells.map(d => d === null ? '<span class="pr-cal-cell out"></span>' : `<span class="pr-cal-cell ${d === c.today ? 'today' : ''} ${c.eventDays.has(d) ? 'has' : ''}">${d}</span>`).join('')}</div>
    <div class="pr-cal-agenda">${c.agenda.map(a => `<div class="pr-agenda-row" data-pr-nav="${a.route}"><b>${a.time}</b><span title="${UI.esc(a.title)}">${UI.esc(a.title)}</span></div>`).join('') || '<div class="pr-agenda-empty">当日暂无日程</div>'}</div>
  </div>`;
}
function bodyChart(w) {
  return `<div class="pr-chart" data-pr-chart="${w.source}"></div>`;
}
function bodyCustomer(w) {
  const rows = customerRows(w.source, Math.max(3, w.limit || 4));
  if (!rows.length) return emptyBox('暂无客户数据');
  return `<div class="pr-list pr-rows-lg">${rows.map(c => `<div class="pr-li pr-cust" data-pr-nav="${c.route}">
    ${UI.avatar(c.title, 'sm')}<div class="pr-li-main"><div class="pr-li-title">${UI.esc(c.title)}</div><div class="pr-li-sub">${UI.esc(c.sub)}</div></div>
    <span class="tag tag-${c.level === 'A' ? 'blue' : c.level === 'B' ? 'cyan' : 'gray'}">${c.level}类</span>
  </div>`).join('')}</div>`;
}
function bodyProject(w) {
  const rows = projectRows(w.source, Math.max(3, w.limit || 4));
  if (!rows.length) return emptyBox('暂无项目数据');
  return `<div class="pr-list">${rows.map(p => `<div class="pr-li pr-proj" data-pr-nav="${p.route}">
    <div class="pr-li-main"><div class="pr-li-title">${UI.esc(p.title)}</div><div class="pr-li-sub">${UI.esc(p.sub)}</div>
      <span class="pr-progress"><i style="width:${Math.max(0, Math.min(100, p.progress))}%"></i></span>
    </div><span class="pr-proj-pct">${p.progress}%</span>
  </div>`).join('')}</div>`;
}
function bodyContract(w) {
  const rows = contractRows(w.source, Math.max(3, w.limit || 4));
  if (!rows.length) return emptyBox('暂无合同数据');
  return `<div class="pr-list">${rows.map(c => `<div class="pr-li pr-contract" data-pr-nav="${c.route}">
    <div class="pr-li-main"><div class="pr-li-title">${UI.esc(c.title)}</div><div class="pr-li-sub">${c.meta} · ${UI.tag(c.status, c.status === '执行中' ? 'green' : c.status === '草稿' ? 'gray' : 'blue')}</div></div>
    <span class="pr-li-amount">${fmt(wan(c.amount), 1)}万</span>
  </div>`).join('')}</div>`;
}
function bodyRisk(w) {
  const rows = riskRows(w.source, Math.max(3, w.limit || 5));
  if (!rows.length) return emptyBox('暂无风险提醒');
  return `<div class="pr-list">${rows.map(r => `<div class="pr-li pr-risk" data-pr-nav="${r.route}">
    <span class="pr-risk-level ${r.level === '高风险' ? 'high' : r.level === '低风险' ? 'low' : 'mid'}">${r.level}</span>
    <div class="pr-li-main"><div class="pr-li-title">${UI.esc(r.title)}</div><div class="pr-li-sub">${UI.esc(r.kind)} · ${UI.esc(r.meta)}</div></div>
  </div>`).join('')}</div>`;
}
function bodyNews(w) {
  const rows = newsRows(w.source, Math.max(3, w.limit || 4));
  if (!rows.length) return emptyBox('暂无文档');
  return `<div class="pr-list">${rows.map(d => `<div class="pr-li" data-pr-nav="${d.route}">
    <span class="pr-news-ico">${icon('file-text', 13)}</span>
    <div class="pr-li-main"><div class="pr-li-title">${UI.esc(d.title)}</div><div class="pr-li-sub">${UI.esc(d.sub)}</div></div>
    <span class="pr-li-meta">${d.meta}</span>
  </div>`).join('')}</div>`;
}
function bodyActivity(w) {
  const rows = activityRows(Math.max(3, w.limit || 5));
  if (!rows.length) return emptyBox('暂无操作记录');
  return `<div class="pr-list pr-activity">${rows.map(a => `<div class="pr-li">
    <span class="pr-act-time">${(a.time || '').slice(5)}</span>
    <div class="pr-li-main"><div class="pr-li-title">${UI.esc(a.action)} · ${UI.esc(a.user)}</div><div class="pr-li-sub">${UI.esc(a.detail)}</div></div>
  </div>`).join('')}</div>`;
}
export function widgetBodyHTML(widget) {
  switch (widget.type) {
    case 'kpi': return bodyKpi(widget);
    case 'todo': return bodyTodo(widget);
    case 'notice': return bodyNotice(widget);
    case 'quick': return bodyQuick(widget);
    case 'calendar': return bodyCalendar(widget);
    case 'chart': return bodyChart(widget);
    case 'customer': return bodyCustomer(widget);
    case 'project': return bodyProject(widget);
    case 'contract': return bodyContract(widget);
    case 'risk': return bodyRisk(widget);
    case 'news': return bodyNews(widget);
    case 'activity': return bodyActivity(widget);
    case 'projectBoard': return pProjectBoard(widget);
    case 'gantt': return pGantt(widget);
    case 'riskList': return pRiskList(widget);
    case 'receivableOverview': return pReceivable(widget);
    case 'targetProgress': return pTargetProgress(widget);
    case 'opportunityFunnel': return pOpportunityFunnel(widget);
    case 'ranking': return pRanking(widget);
    case 'visitDynamics': return pVisitDynamics(widget);
    case 'recruitFunnel': return pRecruitFunnel(widget);
    case 'attendanceOverview': return pAttendance(widget);
    case 'performanceOverview': return pPerformance(widget);
    case 'trainingPlan': return pTraining(widget);
    case 'hrMovement': return pHrMovement(widget);
    case 'budgetExecution': return pBudget(widget);
    case 'voucherOverview': return pVoucher(widget);
    case 'invoiceReminder': return pInvoice(widget);
    case 'expenseOverview': return pExpense(widget);
    case 'purchaseTasks': return pPurchaseTasks(widget);
    case 'inquiryProgress': return pInquiry(widget);
    case 'qualityCheck': return pQuality(widget);
    case 'purchaseReturn': return pReturn(widget);
    case 'supplierRating': return pSupplier(widget);
    case 'approvalFlow': return pApprovalFlow(widget);
    case 'flowEfficiency': return pFlowEfficiency(widget);
    case 'customer360': return pCustomer360(widget);
    case 'contractExpiry': return pContractExpiry(widget);
    default: return emptyBox('未知组件');
  }
}
function widgetHTML(w) {
  const def = COMPONENT_MAP[w.type] || COMPONENT_MAP.todo;
  return `<section class="pr-widget pr-size-${w.size || 'md'} pr-style-${w.style || 'card'} pr-type-${w.type}" data-pr-widget="${w.id}" style="grid-column:span ${w.width || 4}">
    <header class="pr-widget-head">
      <span class="pr-widget-ico">${icon(def.icon, 13)}</span>
      <span class="pr-widget-title">${UI.esc(w.title || def.defaultTitle)}</span>
      ${w.more ? `<span class="pr-widget-more" data-pr-nav="${def.moreRoute || ''}">MORE ${icon('chevron-right', 10)}</span>` : ''}
    </header>
    <div class="pr-widget-body pr-body-${w.type}">${widgetBodyHTML(w)}</div>
  </section>`;
}

/* ==================== 整页门户 ==================== */
export function portalHTML(cfg, ctx = {}) {
  const conf = normalizeConfig(cfg);
  const user = Biz.currentUser();
  const now = new Date();
  return `<div class="pr-portal pr-bg-${conf.bg}" style="--pr-theme:${conf.theme}">
    <div class="pr-banner">
      <div class="pr-banner-copy">
        <div class="pr-eyebrow">CSCEC DIGITAL INTELLIGENCE PLATFORM</div>
        <div class="pr-title">${UI.esc(conf.name)}</div>
        <div class="pr-desc">自定义门户 · 低代码门户引擎实时渲染 · ${conf.widgets.length} 个组件 · ${conf.version}</div>
      </div>
      <div class="pr-banner-side">
        <div class="pr-banner-clock">${UI.fmtDate(now, 'YYYY-MM-DD')} <b>${UI.fmtDate(now, 'HH:mm')}</b></div>
        <div class="pr-banner-user">${UI.avatar(user.name, 'lg')}<div><b>${UI.esc(user.name)}/演示账号</b><span>${UI.esc(user.dept)} · ${UI.esc(user.role)}</span></div></div>
        <div class="pr-banner-links">
          <span data-pr-nav="/engine/portal-designer">${icon('settings-2', 12)}门户设计器</span>
          <span data-pr-refresh>${icon('refresh-cw', 12)}刷新门户</span>
        </div>
      </div>
    </div>
    <div class="pr-grid">${conf.widgets.map(widgetHTML).join('')}</div>
    <div class="pr-foot">
      <span>${icon('sparkles', 12)}中建数智平台 · 低代码门户引擎</span>
      <span>最后发布：${conf.publishedAt ? dateTime(conf.publishedAt) : '--'} · 配置版本 ${conf.version} · 组件 ${conf.widgets.length} 个</span>
    </div>
  </div>`;
}

/* ==================== 事件 / 图表绑定 ==================== */
export function renderPortalCharts(root, cfg) {
  if (!root) return;
  root.querySelectorAll('[data-pr-chart]').forEach(node => {
    try { C.render(node, chartOption(node.dataset.prChart)); } catch (e) { console.warn('[portal chart]', e); }
  });
}
export function disposePortalCharts(root) {
  if (!root) return;
  root.querySelectorAll('[data-pr-chart]').forEach(node => { try { C.dispose(node); } catch (e) { /* ignore */ } });
}
export function bindPortal(root, cfg, ctx = {}) {
  if (!root) return;
  const go = (path) => { if (!path) return; (ctx.navigate || navigate)(path); };
  renderPortalCharts(root, cfg);
  root.addEventListener('click', (e) => {
    if (e.target.closest('[data-pr-refresh]')) {
      if (ctx.refresh) ctx.refresh(); else UI.toast('门户数据已是最新');
      return;
    }
    const notice = e.target.closest('[data-pr-notice]');
    if (notice && notice.dataset.prNotice) {
      const n = Biz.myNotices().find(x => x.id === notice.dataset.prNotice);
      if (n) { Biz.markNoticeRead(n.id); if (n.link) go(n.link); else UI.toast('已标记为已读'); }
      return;
    }
    const task = e.target.closest('[data-pr-task]');
    if (task && task.dataset.prTask) { go('/workflow/task/' + task.dataset.prTask); return; }
    const more = e.target.closest('[data-pr-more]');
    if (more && more.dataset.prMore) { go(more.dataset.prMore); return; }
    const nav = e.target.closest('[data-pr-nav]');
    if (nav && nav.dataset.prNav) { go(nav.dataset.prNav); return; }
  });
}

/* ==================== 工作桌面接入 ==================== */
export function publishedConfig() {
  const cfg = Biz.db.portalConfig;
  if (!cfg) return null;
  if (cfg.published && cfg.publishedSnapshot) {
    return normalizeConfig({ ...cfg, ...cfg.publishedSnapshot, published: true, publishedSnapshot: null });
  }
  if (cfg.published && Array.isArray(cfg.widgets) && cfg.widgets.length) return normalizeConfig(cfg);
  return null;
}
export function render(ctx = {}) {
  const conf = publishedConfig();
  if (!conf) return null;
  try { return portalHTML(conf, ctx); } catch (e) { console.warn('[portal-runtime render]', e); return null; }
}
export function mount(ctx = {}, root = null) {
  const conf = publishedConfig();
  if (!conf) return;
  const el = root || document.querySelector('.custom-portal');
  if (!el) return;
  bindPortal(el, conf, ctx);
}
export function register() {
  // 低代码运行时统一注册：门户配置运行时 + 建模引擎默认应用种子（seedOnce 幂等）
  try { ensureModelSeed(); } catch (e) { console.warn('[model seed]', e); }
  window.__portalRuntime = {
    version: 2,
    render: (ctx) => render(ctx),
    mount: (ctx, root) => mount(ctx, root)
  };
  // 兼容 app.js 的模块加载顺序：直接刷新在工作桌面时，先用默认布局完成首屏，
  // 运行时注册后若存在已发布配置且尚未渲染自定义门户，则触发一次重新渲染。
  setTimeout(() => {
    try {
      const path = (location.hash || '').replace(/^#/, '').split('?')[0];
      if (path !== '/workbench') return;
      const cfg = Biz.db.portalConfig;
      if (!cfg || !cfg.published) return;
      if (document.querySelector('.custom-portal .pr-portal')) return;
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    } catch (e) { /* ignore */ }
  }, 80);
  return window.__portalRuntime;
}
export default { register, render, mount, portalHTML, bindPortal };

/* ==================== 第二轮：门户模板库（5 套业务看板门户） ==================== */
export const PORTAL_TEMPLATES = [
  {
    id: 'tpl-project', name: '项目指挥中心', icon: 'folder-kanban', color: 'teal', theme: '#0f8b8d', bg: 'gradient', layout: 'three',
    desc: '项目进度、甘特计划、风险与回款一屏掌控，适用于项目管理部与区域公司周例会。',
    tags: ['项目看板', '甘特图', '风险清单', '回款', '审批流'],
    widgets: [
      { type: 'kpi', title: '项目经营指标', source: 'project', width: 12, size: 'sm', limit: 4 },
      { type: 'projectBoard', title: '项目看板', source: 'running', width: 8, size: 'lg', limit: 6 },
      { type: 'riskList', title: '风险清单', source: 'all', width: 4, size: 'lg', limit: 5 },
      { type: 'gantt', title: '项目甘特计划', source: 'running', width: 8, size: 'lg', limit: 6 },
      { type: 'receivableOverview', title: '项目回款', source: 'in', width: 4, size: 'lg', limit: 4 },
      { type: 'todo', title: '项目待办', source: 'todo', width: 6, size: 'md', limit: 4 },
      { type: 'approvalFlow', title: '审批流', source: 'todo', width: 6, size: 'md', limit: 4 }
    ]
  },
  {
    id: 'tpl-sales', name: '销售作战室', icon: 'target', color: 'blue', theme: '#1f6fd6', bg: 'light', layout: 'three',
    desc: '销售目标、商机漏斗、业绩排行与客户拜访，支撑销售作战例会与目标复盘。',
    tags: ['目标进度', '商机漏斗', '排行榜', '客户拜访'],
    widgets: [
      { type: 'kpi', title: '销售核心指标', source: 'sales', width: 12, size: 'sm', limit: 4 },
      { type: 'targetProgress', title: '销售目标进度', source: 'owner', width: 6, size: 'md', limit: 5 },
      { type: 'opportunityFunnel', title: '商机漏斗', source: 'stage', width: 6, size: 'md' },
      { type: 'ranking', title: '业绩排行榜', source: 'sales', width: 4, size: 'lg', limit: 6 },
      { type: 'visitDynamics', title: '客户拜访动态', source: 'recent', width: 4, size: 'lg', limit: 5 },
      { type: 'customer360', title: '重点客户 360', source: 'focus', width: 4, size: 'lg', limit: 4 },
      { type: 'todo', title: '销售待办', source: 'todo', width: 6, size: 'md', limit: 4 }
    ]
  },
  {
    id: 'tpl-hr', name: '人事看板', icon: 'users', color: 'purple', theme: '#7a5af5', bg: 'light', layout: 'three',
    desc: '招聘漏斗、考勤、绩效、培训与入离调转，人事日常运营数据一屏掌握。',
    tags: ['招聘漏斗', '考勤概览', '绩效', '培训', '入离调转'],
    widgets: [
      { type: 'kpi', title: '人事核心指标', source: 'hr', width: 12, size: 'sm', limit: 4 },
      { type: 'recruitFunnel', title: '招聘漏斗', source: 'resume', width: 4, size: 'md' },
      { type: 'attendanceOverview', title: '考勤概览', source: 'month', width: 4, size: 'md' },
      { type: 'performanceOverview', title: '绩效概览', source: 'cycle', width: 4, size: 'md' },
      { type: 'trainingPlan', title: '培训计划', source: 'upcoming', width: 6, size: 'md', limit: 5 },
      { type: 'hrMovement', title: '入离调转', source: 'pending', width: 6, size: 'md', limit: 5 },
      { type: 'approvalFlow', title: '人事审批', source: 'todo', width: 4, size: 'md', limit: 4 }
    ]
  },
  {
    id: 'tpl-finance', name: '财务驾驶舱', icon: 'wallet', color: 'green', theme: '#0f8b8d', bg: 'white', layout: 'three',
    desc: '收付款、预算执行、报销、凭证与发票提醒，资金与费控实时可视。',
    tags: ['收付款', '预算执行', '报销概览', '凭证', '发票提醒'],
    widgets: [
      { type: 'kpi', title: '财务核心指标', source: 'finance', width: 12, size: 'sm', limit: 4 },
      { type: 'receivableOverview', title: '收付款概览', source: 'all', width: 6, size: 'lg', limit: 5 },
      { type: 'budgetExecution', title: '预算执行', source: 'dept', width: 6, size: 'lg', limit: 5 },
      { type: 'expenseOverview', title: '报销概览', source: 'pending', width: 4, size: 'md', limit: 4 },
      { type: 'voucherOverview', title: '凭证概览', source: 'recent', width: 4, size: 'md', limit: 4 },
      { type: 'invoiceReminder', title: '发票提醒', source: 'pending', width: 4, size: 'md', limit: 4 }
    ]
  },
  {
    id: 'tpl-purchase', name: '采购看板', icon: 'shopping-cart', color: 'orange', theme: '#e08a1e', bg: 'light', layout: 'three',
    desc: '采购任务、询价比价、到货质检、退货处理与供应商绩效，供应链全流程可视。',
    tags: ['采购任务', '询价进度', '质检概览', '退货处理', '供应商绩效'],
    widgets: [
      { type: 'kpi', title: '采购核心指标', source: 'purchase', width: 12, size: 'sm', limit: 4 },
      { type: 'purchaseTasks', title: '采购任务', source: 'all', width: 6, size: 'lg', limit: 6 },
      { type: 'inquiryProgress', title: '询价进度', source: 'active', width: 6, size: 'lg', limit: 5 },
      { type: 'qualityCheck', title: '质检概览', source: 'recent', width: 4, size: 'md', limit: 4 },
      { type: 'purchaseReturn', title: '退货处理', source: 'processing', width: 4, size: 'md', limit: 4 },
      { type: 'supplierRating', title: '供应商绩效', source: 'rating', width: 4, size: 'md', limit: 5 }
    ]
  }
];
export function templateWidgets(tpl) {
  return tpl.widgets.map((w, i) => newWidget(w.type, { id: 'w_' + tpl.id + '_' + (i + 1), ...w }));
}
export function templateConfig(tpl) {
  return normalizeConfig({
    name: tpl.name, layout: tpl.layout || 'three', theme: tpl.theme || THEME_COLORS[0], bg: tpl.bg || 'light',
    widgets: templateWidgets(tpl)
  });
}
