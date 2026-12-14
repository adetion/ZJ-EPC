/* ============================================================
   业务域模块 · 项目（种子扩展 / 流程回调 / 预算成本进度计算）
   ============================================================ */
import { Biz } from '../core/biz.js';

const DAY = 86400000;
export const today = () => new Date().toISOString().slice(0, 10);
export const plusDays = (n, from = Date.now()) => new Date(from + n * DAY).toISOString().slice(0, 10);
export const minusDays = (n) => plusDays(-n);
export const money = (n) => Number(n || 0).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const PROJECT_STAGES = ['项目立项', '需求调研', '需求实现', '上线推广', '项目验收', '项目结项'];
export const PROJECT_STATUSES = ['草稿', '立项审批中', '进行中', '验收审批中', '已结项', '已移交', '已终止'];
export const TASK_STATUSES = ['未开始', '进行中', '已完成'];
export const PRIORITIES = ['高', '中', '低'];

const STATUS_TAG = {
  '草稿': 'gray', '立项审批中': 'blue', '进行中': 'green', '验收审批中': 'orange',
  '已结项': 'green', '已移交': 'cyan', '已终止': 'red'
};
export const projectStatusType = (s) => STATUS_TAG[s] || 'gray';

export const TASK_TAG = { '未开始': 'gray', '进行中': 'blue', '已完成': 'green' };
export const PRIORITY_TAG = { '高': 'red', '中': 'orange', '低': 'gray' };

/* ---------------- 实时计算 ---------------- */
export function linkedContracts(biz, p) {
  return (biz.db.contracts || []).filter(c => c.projectId === p.id || c.id === p.contractId);
}

/** 项目回款：优先汇总关联合同已收款，否则使用项目自身已收款 */
export function projectReceived(biz, p) {
  const contracts = linkedContracts(biz, p);
  if (contracts.length) return contracts.reduce((s, c) => s + (Number(c.received) || 0), 0);
  return Number(p.received) || 0;
}
export function projectReceivedRate(biz, p) {
  const amount = Number(p.amount) || 0;
  if (!amount) return 0;
  return Math.min(100, +(projectReceived(biz, p) / amount * 100).toFixed(1));
}
export function timesheetCost(p) {
  return (p.timesheets || []).reduce((s, t) => s + (Number(t.hours) || 0) * (Number(t.rate) || 100), 0);
}
export function projectCost(biz, p) {
  const base = Number(p.baseCost) || 0;
  return base + timesheetCost(p);
}
export function projectBudget(p) {
  return Number(p.budget) || Math.round((Number(p.amount) || 0) * 0.65);
}
export function budgetUsage(biz, p) {
  const budget = projectBudget(p);
  return budget ? Math.min(200, +(projectCost(biz, p) / budget * 100).toFixed(1)) : 0;
}
export function overdueTasks(p) {
  const day = today();
  return (p.tasks || []).filter(t => t.status !== '已完成' && t.due && t.due < day)
    .map(t => ({ ...t, overdueDays: Math.max(1, Math.floor((new Date(day) - new Date(t.due)) / DAY)) }));
}
export function overdueMilestones(p) {
  const day = today();
  return (p.milestones || []).filter(m => m.status !== '已完成' && m.planDate && m.planDate < day)
    .map(m => ({ ...m, overdueDays: Math.max(1, Math.floor((new Date(day) - new Date(m.planDate)) / DAY)) }));
}

/** 项目风险预警（实时计算） */
export function projectRisks(biz, p) {
  const risks = [];
  overdueTasks(p).forEach(t => risks.push({ type: '任务逾期', level: t.overdueDays > 14 ? '高风险' : '中风险', text: `任务「${t.name}」已逾期 ${t.overdueDays} 天，负责人 ${t.owner}` }));
  overdueMilestones(p).forEach(m => risks.push({ type: '里程碑延期', level: m.overdueDays > 20 ? '高风险' : '中风险', text: `里程碑「${m.name}」计划 ${m.planDate}，已延期 ${m.overdueDays} 天` }));
  const rate = projectReceivedRate(biz, p);
  if (p.status === '进行中' && rate < 50 && (Number(p.amount) || 0) > 0) risks.push({ type: '回款偏低', level: rate < 30 ? '高风险' : '中风险', text: `项目回款率 ${rate}%，低于 50% 预警线，请关注合同收款节点` });
  const usage = budgetUsage(biz, p);
  if (usage >= 90) risks.push({ type: '预算预警', level: usage > 100 ? '高风险' : '中风险', text: `项目成本已占预算 ${usage}%，请复核工时与采购支出` });
  if (p.acceptance && p.acceptance.status === '验收驳回') risks.push({ type: '验收驳回', level: '高风险', text: '验收审批被驳回，需整改后重新提交验收' });
  return risks;
}

/** 依据任务/里程碑完成度重算项目进度（验收通过前封顶 95%） */
export function recalcProjectProgress(biz, p) {
  const tasks = p.tasks || [];
  const ms = p.milestones || [];
  const tDone = tasks.filter(t => t.status === '已完成').length;
  const mDone = ms.filter(m => m.status === '已完成').length;
  let progress;
  if (tasks.length + ms.length === 0) progress = Number(p.progress) || 0;
  else {
    const tRatio = tasks.length ? tDone / tasks.length : 0;
    const mRatio = ms.length ? mDone / ms.length : 0;
    progress = Math.round(tRatio * 55 + mRatio * 45);
  }
  const accepted = p.acceptance && p.acceptance.status === '已验收';
  progress = accepted ? 100 : Math.min(95, progress);
  if (progress !== p.progress) biz.update('projects', p.id, { progress });
  return progress;
}

/** 项目流转状态 */
export function projectFlowInstances(p) {
  const ids = new Set([p.instanceId, p.acceptance && p.acceptance.instanceId, ...(p.changes || []).map(x => x.flowInstanceId)].filter(Boolean));
  return (Biz.db.workflow.instances || []).filter(i => ids.has(i.id) || (i.related && i.related.entity === 'projects' && i.related.id === p.id));
}
export function projectPendingTasks(p) {
  const ids = projectFlowInstances(p).map(i => i.id);
  return (Biz.db.workflow.tasks || []).filter(t => ids.includes(t.instanceId) && t.status === 'pending');
}

/* ---------------- 种子扩展 ---------------- */
const EXTRA_PROJECTS = () => [
  {
    id: 'pS001', code: 'PRJ2026112001', name: '中建国际数字建造指挥中心建设项目',
    customer: '中建国际投资（中国）有限公司', customerId: 'c010', amount: 880000,
    progress: 0, received: 0, receivedRate: 0, stage: '项目立项', status: '草稿',
    manager: '林俊豪', start: today(), end: plusDays(150), type: '项目指挥', risk: false,
    members: ['林俊豪'], contractId: null, contractCode: '', contractName: '',
    budget: Math.round(880000 * 0.65), baseCost: 0,
    milestones: [
      { id: 'msS001a', name: '需求调研', planDate: plusDays(20), status: '未开始', owner: '林俊豪' },
      { id: 'msS001b', name: '方案设计', planDate: plusDays(50), status: '未开始', owner: '林俊豪' },
      { id: 'msS001c', name: '开发配置', planDate: plusDays(90), status: '未开始', owner: '林俊豪' },
      { id: 'msS001d', name: '上线试运行', planDate: plusDays(120), status: '未开始', owner: '林俊豪' },
      { id: 'msS001e', name: '验收交付', planDate: plusDays(150), status: '未开始', owner: '林俊豪' }
    ],
    tasks: [
      { id: 'tkS0011', name: '完成需求调研报告', status: '未开始', owner: '林俊豪', due: plusDays(14), priority: '高' },
      { id: 'tkS0012', name: '输出总体方案设计', status: '未开始', owner: '许博文', due: plusDays(35), priority: '高' },
      { id: 'tkS0013', name: '数据接入与联调', status: '未开始', owner: '林俊豪', due: plusDays(70), priority: '中' }
    ],
    timesheets: [], changes: [],
    acceptance: { status: '待验收', date: null, files: [] },
    owner: '林俊豪', remark: '项目立项申请待提交审批'
  },
  {
    id: 'pS002', code: 'PRJ2026031002', name: '中建科工建筑工业化协同平台运维项目',
    customer: '中建科工集团有限公司', customerId: 'c003', amount: 360000,
    progress: 100, received: 360000, receivedRate: 100, stage: '项目结项', status: '已结项',
    manager: '林俊豪', start: minusDays(240), end: minusDays(20), type: '智慧运维', risk: false,
    members: ['林俊豪', '韩思远'], contractId: null, contractCode: '', contractName: '',
    budget: 240000, baseCost: 186000,
    milestones: ['需求调研', '方案设计', '开发配置', '上线试运行', '验收交付'].map((m, i) => ({ id: 'msS002' + i, name: m, planDate: minusDays(200 - i * 40), status: '已完成', owner: '林俊豪' })),
    tasks: ['运维方案编制', '平台巡检与优化', '用户培训', '验收报告提交'].map((n, i) => ({ id: 'tkS002' + i, name: n, status: '已完成', owner: i % 2 ? '韩思远' : '林俊豪', due: minusDays(60 - i * 10), priority: '中' })),
    timesheets: [{ id: 'tsS0021', user: '林俊豪', date: minusDays(40), hours: 12, work: '验收材料整理', rate: 100 }],
    changes: [],
    acceptance: { status: '已验收', date: minusDays(25), files: ['项目验收报告.pdf'] },
    owner: '林俊豪', remark: '运维项目已完成验收并结项'
  }
];

export function ensureProjectDomain(biz = Biz) {
  biz.seedOnce('project-domain', (b) => {
    b.db.meta.seeds = b.db.meta.seeds || {};
    if (b.db.meta.seeds.project) return;
    b.db.meta.seeds.project = true;
    (b.db.projects || []).forEach((p) => {
      p.status = p.status === '已完成' ? '已结项' : (p.status || '进行中');
      p.stage = PROJECT_STAGES.includes(p.stage) ? p.stage : '项目立项';
      p.tasks = (p.tasks || []).map((t, i) => ({ id: t.id || 'tk_' + p.id + '_' + i, name: t.name, status: t.status || '未开始', owner: t.owner || p.manager, due: t.due || plusDays(30), priority: t.priority || '中', doneAt: t.status === '已完成' ? (t.doneAt || minusDays(5)) : null }));
      p.milestones = (p.milestones || []).map((m, i) => ({ id: m.id || 'ms_' + p.id + '_' + i, name: m.name, planDate: m.planDate || plusDays(20 + i * 30), status: m.status || '未开始', owner: m.owner || p.manager }));
      p.members = (p.members && p.members.length) ? p.members : [p.manager];
      p.timesheets = (p.timesheets || []).map((t, i) => ({ ...t, id: t.id || 'ts_' + p.id + '_' + i, rate: Number(t.rate) || 100 }));
      p.changes = p.changes || [];
      p.acceptance = p.acceptance || { status: p.progress >= 90 ? '已验收' : '待验收', date: p.progress >= 90 ? minusDays(15) : null, files: [] };
      p.budget = Number(p.budget) || Math.round((Number(p.amount) || 0) * 0.65);
      p.baseCost = Number(p.baseCost) || Number(p.cost) || 0;
      p.cost = p.baseCost;
      const contract = (b.db.contracts || []).find(c => c.projectId === p.id);
      if (contract) { p.contractId = p.contractId || contract.id; p.contractCode = contract.code; p.contractName = contract.name; }
      if (!p.owner) p.owner = p.manager;
      if (!p.type) p.type = '数字化项目';
    });
    EXTRA_PROJECTS().forEach(extra => {
      if (b.get('projects', extra.id)) return;
      extra.createdAt = new Date(Date.now() - 4 * DAY).toISOString();
      extra.updatedAt = extra.createdAt;
      b.db.projects.unshift(extra);
    });
    b.audit('种子', '项目业务域初始化：里程碑/任务/工时/验收数据就绪');
    b.persist();
  });
}

/* ---------------- 流程回调 ---------------- */
function linkedProject(inst, biz) {
  const rel = inst.related || {};
  if (rel.entity && rel.entity !== 'projects') return null;
  const id = rel.id || (inst.form && inst.form.projectId);
  return id ? biz.get('projects', id) : null;
}

function handleF007(inst, biz) {
  const p = linkedProject(inst, biz);
  if (!p) return;
  if (inst.status === 'approved') {
    biz.update('projects', p.id, {
      status: '进行中', instanceId: inst.id,
      stage: p.stage === '项目立项' ? '需求调研' : p.stage,
      start: p.start || today(), approvedAt: inst.completedAt || new Date().toISOString()
    });
    biz.notify({ type: '项目', title: `项目已立项：${p.name}`, detail: '立项审批通过，项目正式启动执行', link: '/projects?id=' + p.id });
    biz.audit('项目', `项目 ${p.code} 立项审批通过，状态更新为进行中`);
  } else if (inst.status === 'rejected') {
    biz.update('projects', p.id, { status: '草稿', instanceId: inst.id });
    biz.notify({ type: '项目', title: `项目立项被驳回：${p.name}`, detail: '请完善立项材料后重新提交', link: '/projects?id=' + p.id });
    biz.audit('项目', `项目 ${p.code} 立项审批被驳回`);
  }
}

function handleF008(inst, biz) {
  const p = linkedProject(inst, biz);
  if (!p) return;
  const form = inst.form || {};
  const kind = form.kind || 'transfer';
  const patches = {};
  if (inst.status === 'approved') {
    if (kind === 'acceptance') {
      patches.progress = 100;
      patches.status = '已结项';
      patches.stage = '项目结项';
      patches.end = (inst.completedAt || new Date().toISOString()).slice(0, 10);
      patches.actualAcceptDate = patches.end;
      patches.acceptance = { ...(p.acceptance || {}), status: '已验收', date: patches.end, conclusion: form.conclusion || '项目交付物验收通过', files: form.files || (p.acceptance && p.acceptance.files) || ['项目验收报告.pdf'], instanceId: inst.id };
      biz.update('projects', p.id, patches);
      biz.notify({ type: '项目', title: `项目验收通过：${p.name}`, detail: '项目进度更新为 100%，已完成结项', link: '/projects?id=' + p.id });
      biz.audit('项目', `项目 ${p.code} 验收审批通过，进度 100%，状态更新为已结项`);
    } else if (kind === 'change') {
      const changes = (p.changes || []).slice();
      const idx = changes.findIndex(x => x.id === form.changeId);
      if (idx >= 0) {
        changes[idx] = { ...changes[idx], status: '已生效', appliedAt: (inst.completedAt || new Date().toISOString()).slice(0, 10), flowInstanceId: inst.id };
        const amount = Number(form.amount) || 0;
        const patch = { changes };
        if (amount && form.affectAmount) patch.amount = Math.max(0, (Number(p.amount) || 0) + amount);
        biz.update('projects', p.id, patch);
        biz.notify({ type: '项目', title: `项目变更生效：${p.name}`, detail: `${changes[idx].title || '变更'}已生效`, link: '/projects?id=' + p.id });
        biz.audit('项目', `项目 ${p.code} 变更 ${changes[idx].title || ''} 审批通过`);
      }
    } else {
      biz.update('projects', p.id, { status: '已移交', transferredAt: (inst.completedAt || new Date().toISOString()).slice(0, 10) });
      biz.notify({ type: '项目', title: `项目已移交：${p.name}`, detail: '项目移交流程审批通过，资料已归档至运维团队', link: '/projects?id=' + p.id });
      biz.audit('项目', `项目 ${p.code} 移交审批通过，状态更新为已移交`);
    }
  } else if (inst.status === 'rejected') {
    if (kind === 'acceptance') {
      biz.update('projects', p.id, { status: '进行中', acceptance: { ...(p.acceptance || {}), status: '验收驳回', instanceId: inst.id } });
      biz.notify({ type: '项目', title: `项目验收被驳回：${p.name}`, detail: '请整改后重新提交验收', link: '/projects?id=' + p.id });
      biz.audit('项目', `项目 ${p.code} 验收审批被驳回`);
    } else if (kind === 'change') {
      const changes = (p.changes || []).slice();
      const idx = changes.findIndex(x => x.id === form.changeId);
      if (idx >= 0) { changes[idx] = { ...changes[idx], status: '已驳回', flowInstanceId: inst.id }; biz.update('projects', p.id, { changes }); }
      biz.audit('项目', `项目 ${p.code} 变更申请被驳回`);
    } else {
      biz.audit('项目', `项目 ${p.code} 移交申请被驳回`);
    }
  }
}


/* ============================================================
   第二轮：项目风险 / 问题 / 周报 / 文档（看板业务域）
   ============================================================ */
export const RISK_LEVELS = ['高', '中', '低'];
export const RISK_STATUSES = ['待上报', '上报中', '跟进中', '已缓解', '已关闭', '已驳回'];
export const ISSUE_LEVELS = ['高', '中', '低'];
export const ISSUE_STATUSES = ['待处理', '处理中', '已解决'];
export const WEEKLY_STATUSES = ['待提交', '审批中', '已审核', '已退回'];
export const DOC_STATUSES = ['已上传', '归档审批中', '已归档'];

const RISK_TAG2 = { '高': 'red', '中': 'orange', '低': 'gold' };
export const riskLevelType = (l) => RISK_TAG2[l] || 'gold';
const ISSUE_TAG = { '待处理': 'orange', '处理中': 'blue', '已解决': 'green' };
export const issueStatusType = (s) => ISSUE_TAG[s] || 'gray';
const WEEKLY_TAG = { '待提交': 'gray', '审批中': 'blue', '已审核': 'green', '已退回': 'red' };
export const weeklyStatusType = (s) => WEEKLY_TAG[s] || 'gray';

export function ensureProjectBoardSeed(biz = Biz) {
  biz.seedOnce('project-board-seed', (b) => {
    b.db.meta.seeds = b.db.meta.seeds || {};
    if (b.db.meta.seeds.projectBoard) return;
    b.db.meta.seeds.projectBoard = true;
    (b.db.projectRisks || []).forEach((r) => {
      r.probability = Number(r.probability) || 40;
      r.impact = r.impact || '进度';
      r.status = RISK_STATUSES.includes(r.status) ? r.status : '跟进中';
      r.owner = r.owner || b.currentUser().name;
      r.createdAt = r.createdAt || new Date().toISOString();
      r.mitigation = r.mitigation || '已制定风险应对措施并安排责任人跟进。';
    });
    (b.db.projectIssues || []).forEach((i) => {
      i.level = i.level || '中';
      i.status = ISSUE_STATUSES.includes(i.status) ? i.status : '待处理';
      i.owner = i.owner || b.currentUser().name;
      i.createdAt = i.createdAt || new Date().toISOString();
      i.description = i.description || '问题描述：影响项目交付进度，需要协调资源解决。';
    });
    (b.db.projectWeekly || []).forEach((w) => {
      w.status = w.status === '已提交' ? '审批中' : (WEEKLY_STATUSES.includes(w.status) ? w.status : '待提交');
      w.week = w.week || '2026-W46';
      w.createdAt = w.createdAt || new Date().toISOString();
      w.issues = w.issues || '';
    });
    (b.db.projectDocs || []).forEach((d) => {
      d.status = DOC_STATUSES.includes(d.status) ? d.status : '已上传';
      d.downloads = Number(d.downloads) || 0;
    });
    (b.db.projects || []).forEach((p) => {
      if (p.planStatus == null) p.planStatus = '待审批';
      if (p.planApproved == null) p.planApproved = false;
    });
    b.audit('种子', '项目看板业务域初始化：风险/问题/周报/文档/计划状态就绪');
    b.persist();
  });
}

/* ---------------- 第二轮流程回调 ---------------- */
function relatedProjectRecord(inst, biz, entity, idKey) {
  const rel = inst.related || {};
  if (rel.entity && rel.entity !== entity) return null;
  const id = rel.id || (inst.form && inst.form[idKey]);
  return id ? biz.get(entity, id) : null;
}

function handleF051(inst, biz) {
  const p = relatedProjectRecord(inst, biz, 'projects', 'projectId');
  if (!p) return;
  if (inst.status === 'approved') {
    biz.update('projects', p.id, { planStatus: '已确认', planApproved: true, planApprovedAt: (inst.completedAt || new Date().toISOString()).slice(0, 10), planInstanceId: inst.id });
    biz.notify({ type: '项目', title: `项目计划已确认：${p.name}`, detail: '项目计划审批通过，可按计划推进执行', link: '/boards/project' });
    biz.audit('项目', `项目 ${p.code} 计划审批通过，计划状态更新为已确认`);
  } else if (inst.status === 'rejected') {
    biz.update('projects', p.id, { planStatus: '已驳回', planInstanceId: inst.id });
    biz.notify({ type: '项目', title: `项目计划被驳回：${p.name}`, detail: '请调整计划后重新提交审批', link: '/boards/project' });
    biz.audit('项目', `项目 ${p.code} 计划审批被驳回`);
  }
}

function handleF052(inst, biz) {
  const r = relatedProjectRecord(inst, biz, 'projectRisks', 'riskId');
  if (!r) return;
  if (inst.status === 'approved') {
    biz.update('projectRisks', r.id, { status: '跟进中', reported: true, reportedAt: (inst.completedAt || new Date().toISOString()).slice(0, 10), instanceId: inst.id });
    biz.notify({ type: '项目', title: `项目风险已上报：${r.title}`, detail: `${r.projectName || ''} · 风险等级 ${r.level}`, link: '/boards/project' });
    biz.audit('项目', `项目风险「${r.title}」上报审批通过，状态更新为跟进中`);
  } else if (inst.status === 'rejected') {
    biz.update('projectRisks', r.id, { status: '已驳回', instanceId: inst.id });
    biz.notify({ type: '项目', title: `项目风险上报被驳回：${r.title}`, detail: '请补充风险分析后重新上报', link: '/boards/project' });
    biz.audit('项目', `项目风险「${r.title}」上报被驳回`);
  }
}

function handleF053(inst, biz) {
  const i = relatedProjectRecord(inst, biz, 'projectIssues', 'issueId');
  if (!i) return;
  if (inst.status === 'approved') {
    biz.update('projectIssues', i.id, { status: '处理中', escalated: true, escalatedAt: (inst.completedAt || new Date().toISOString()).slice(0, 10), instanceId: inst.id, level: i.level === '低' ? '中' : '高' });
    biz.notify({ type: '项目', title: `项目问题已升级：${i.title}`, detail: `${i.projectName || ''} · 已升级为重点问题跟踪`, link: '/boards/project' });
    biz.audit('项目', `项目问题「${i.title}」升级审批通过，状态更新为处理中`);
  } else if (inst.status === 'rejected') {
    biz.update('projectIssues', i.id, { status: '待处理', instanceId: inst.id });
    biz.audit('项目', `项目问题「${i.title}」升级被驳回`);
  }
}

function handleF054(inst, biz) {
  const w = relatedProjectRecord(inst, biz, 'projectWeekly', 'weeklyId');
  if (!w) return;
  if (inst.status === 'approved') {
    biz.update('projectWeekly', w.id, { status: '已审核', reviewedAt: (inst.completedAt || new Date().toISOString()).slice(0, 10), instanceId: inst.id });
    biz.notify({ type: '项目', title: `项目周报已审核：${w.week}`, detail: `${w.projectName || ''} 周报审核通过`, link: '/boards/project' });
    biz.audit('项目', `项目周报 ${w.week}（${w.projectName || ''}）审核通过`);
  } else if (inst.status === 'rejected') {
    biz.update('projectWeekly', w.id, { status: '已退回', instanceId: inst.id });
    biz.notify({ type: '项目', title: `项目周报被退回：${w.week}`, detail: `${w.projectName || ''} 请修改后重新提交`, link: '/boards/project' });
    biz.audit('项目', `项目周报 ${w.week} 审核被退回`);
  }
}

function handleF055(inst, biz) {
  const d = relatedProjectRecord(inst, biz, 'projectDocs', 'docId');
  if (!d) return;
  if (inst.status === 'approved') {
    biz.update('projectDocs', d.id, { status: '已归档', archivedAt: (inst.completedAt || new Date().toISOString()).slice(0, 10), instanceId: inst.id });
    biz.notify({ type: '项目', title: `项目文档已归档：${d.name}`, detail: `${d.projectName || ''} · ${d.category || ''}`, link: '/boards/project' });
    biz.audit('项目', `项目文档「${d.name}」归档审批通过`);
  } else if (inst.status === 'rejected') {
    biz.update('projectDocs', d.id, { status: '已上传', instanceId: inst.id });
    biz.audit('项目', `项目文档「${d.name}」归档被驳回`);
  }
}


/* ============================================================
   第三轮：项目卡片（20 页签）业务数据种子 + 统计
   ============================================================ */
export const COST_TYPES = ['人工', '差旅', '采购', '报销', '其他'];
export const SHARE_PERMISSIONS = ['查看', '编辑', '管理'];
export const FEED_TYPES = ['评论', '动态', '反馈'];
export const COMM_TYPES = ['会议', '电话', '拜访', '邮件'];

const CARD_ARRAYS = ['projectBudgets', 'projectCosts', 'projectShares', 'projectStages', 'projectFeeds', 'projectComms', 'projectTravels', 'projectSettlements'];

export function projectContracts(biz, p) {
  return biz.all('contracts').filter(c => c.projectId === p.id || c.id === p.contractId);
}
export function projectInvoices(biz, p) {
  const ids = projectContracts(biz, p).map(c => c.id);
  return biz.all('invoices').filter(i => ids.includes(i.contractId));
}
export function projectPayments(biz, p) {
  const ids = projectContracts(biz, p).map(c => c.id);
  return biz.all('payments').filter(x => x.type === '收款' && ids.includes(x.contractId));
}

/** 项目卡片聚合指标（金额/收款/开票/成本/毛利/预算/合同/待办） */
export function projectCardStats(biz, p) {
  const contracts = projectContracts(biz, p);
  const received = contracts.length ? contracts.reduce((s, c) => s + (Number(c.received) || 0), 0) : (Number(p.received) || 0);
  const invoiced = contracts.reduce((s, c) => s + (Number(c.invoiced) || 0), 0);
  const costRows = biz.all('projectCosts').filter(c => c.projectId === p.id);
  const costSum = costRows.reduce((s, c) => s + (Number(c.amount) || 0), 0) + timesheetCost(p);
  const budget = projectBudget(p);
  const budgetRows = biz.all('projectBudgets').filter(b => b.projectId === p.id);
  const budgetTotal = budgetRows.length ? budgetRows.reduce((s, b) => s + (Number(b.budget) || 0), 0) : budget;
  const amount = Number(p.amount) || 0;
  const gross = received - costSum;
  return {
    contracts, invoices: projectInvoices(biz, p), received, invoiced, cost: costSum, amount,
    gross, grossRate: received ? +(gross / received * 100).toFixed(1) : 0,
    receivedRate: amount ? +(received / amount * 100).toFixed(1) : 0,
    invoiceRate: amount ? +(invoiced / amount * 100).toFixed(1) : 0,
    outstanding: Math.max(0, amount - received),
    budget: budgetTotal, budgetUsed: costSum, budgetRate: budgetTotal ? +(costSum / budgetTotal * 100).toFixed(1) : 0,
    contractCount: contracts.length,
    pendingTasks: projectPendingTasks(p).length,
    overdue: overdueTasks(p).length + overdueMilestones(p).length
  };
}

/** 项目预算科目（含实时已用） */
export function projectBudgetRows(biz, p) {
  const rows = biz.all('projectBudgets').filter(b => b.projectId === p.id);
  const costs = biz.all('projectCosts').filter(c => c.projectId === p.id);
  const tsCost = timesheetCost(p);
  const map = { '人工': 0, '差旅': 0, '采购': 0, '报销': 0, '其他': 0 };
  costs.forEach(c => { map[c.type] = (map[c.type] || 0) + (Number(c.amount) || 0); });
  map['人工'] += tsCost;
  return rows.map(b => {
    const types = b.types || [b.subject];
    const used = types.reduce((s, t) => s + (map[t] || 0), 0);
    const budget = Number(b.budget) || 0;
    return { ...b, used, available: budget - used, rate: budget ? +(used / budget * 100).toFixed(1) : 0 };
  });
}

/** 按月收支趋势（项目回款/开票） */
export function projectCashTrend(biz, p, months = 6) {
  const now = new Date();
  const list = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    list.push({ label: (d.getMonth() + 1) + '月', key: d.toISOString().slice(0, 7) });
  }
  const pays = projectPayments(biz, p);
  const invs = projectInvoices(biz, p);
  const byMonth = (rows, key) => list.map(m => +(rows.filter(r => String(r[key] || '').slice(0, 7) === m.key).reduce((s, r) => s + (Number(r.amount) || 0), 0) / 10000).toFixed(1));
  return { categories: list.map(m => m.label), received: byMonth(pays, 'date'), invoiced: byMonth(invs, 'issueDate') };
}

/** 商旅价格趋势（差旅台账按月汇总） */
export function projectTravelTrend(biz, p, months = 6) {
  const now = new Date();
  const list = [];
  for (let i = months - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    list.push({ label: (d.getMonth() + 1) + '月', key: d.toISOString().slice(0, 7) });
  }
  const travels = biz.all('projectTravels').filter(t => t.projectId === p.id);
  const claims = biz.all('expenseClaims').filter(e => e.type === '差旅费' && e.projectId === p.id);
  const amountBy = (rows, key, valKey = 'amount') => list.map(m => +(rows.filter(r => String(r[key] || '').slice(0, 7) === m.key).reduce((s, r) => s + (Number(r[valKey]) || 0), 0)).toFixed(0));
  return {
    categories: list.map(m => m.label),
    travel: amountBy(travels, 'date'),
    claim: amountBy(claims, 'createdAt')
  };
}

export function ensureProjectCardSeed(biz = Biz) {
  biz.seedOnce('project-card-seed', (b) => {
    CARD_ARRAYS.forEach(k => { if (!Array.isArray(b.db[k])) b.db[k] = []; });
    b.db.meta.cardSeeds = b.db.meta.cardSeeds || {};
    if (b.db.meta.cardSeeds.projectCard) return;
    b.db.meta.cardSeeds.projectCard = true;
    const day = (n) => plusDays(n);
    const users = b.db.employees || [];
    (b.db.projects || []).forEach((p, pi) => {
      const contracts = (b.db.contracts || []).filter(c => c.projectId === p.id || c.id === p.contractId);
      const inv = contracts.reduce((s, c) => s + (Number(c.invoiced) || 0), 0);
      const baseCost = Number(p.baseCost) || Number(p.cost) || Math.round((Number(p.amount) || 0) * 0.2);
      const budget = Number(p.budget) || Math.round((Number(p.amount) || 0) * 0.65);
      p.planAcceptDate = p.planAcceptDate || p.end || day(120);
      p.actualAcceptDate = p.actualAcceptDate || ((p.acceptance && p.acceptance.date) || null);
      p.customerManager = p.customerManager || ((b.db.customers || []).find(c => c.id === p.customerId) || {}).manager || p.manager;
      p.departments = p.departments || [(b.db.employees || []).find(e => e.name === p.manager)?.dept || '项目管理部', '项目管理部'];
      p.favorite = !!p.favorite;
      p.fileFolders = p.fileFolders || ['立项资料', '需求资料', '设计资料', '测试资料', '验收资料'];
      p.projectOrg = p.projectOrg && p.projectOrg.length ? p.projectOrg : (p.members || [p.manager]).map((m, i) => ({
        id: 'porg_' + p.id + '_' + i, name: m,
        dept: (b.db.employees || []).find(e => e.name === m)?.dept || (i === 0 ? '项目管理部' : '数据智能中心'),
        role: i === 0 ? '项目经理' : (i === 1 ? '技术负责人' : '实施顾问'),
        responsibility: i === 0 ? '项目整体计划、进度与交付负责' : (i === 1 ? '总体方案与技术架构负责' : '需求落地与客户培训')
      }));
      // 任务补充起止日期
      p.tasks = (p.tasks || []).map((t, i) => ({ start: t.start || day(-14 + i * 4), ...t, due: t.due || day(14 + i * 7) }));
      // 预算科目
      const subjects = [
        { subject: '人力成本', types: ['人工'], ratio: 0.5 },
        { subject: '差旅费用', types: ['差旅'], ratio: 0.12 },
        { subject: '采购外包', types: ['采购'], ratio: 0.2 },
        { subject: '设备材料', types: ['其他'], ratio: 0.1 },
        { subject: '其他费用', types: ['报销', '其他'], ratio: 0.08 }
      ];
      subjects.forEach((s, i) => {
        const id = 'pb_' + p.id + '_' + i;
        if (!b.db.projectBudgets.some(x => x.id === id)) {
          b.db.projectBudgets.push({ id, projectId: p.id, projectName: p.name, subject: s.subject, types: s.types, budget: Math.round(budget * s.ratio), remark: s.subject + '预算科目', createdAt: day(-90 + i) });
        }
      });
      // 成本明细：人工/差旅/采购/报销/其他（基线成本拆分）
      const costDefs = [
        { type: '人工', title: '项目人力成本（基线）', ratio: 0.75, owner: p.manager, source: '工时汇总' },
        { type: '差旅', title: '项目差旅费用', ratio: 0.08, owner: p.manager, source: '差旅台账' },
        { type: '采购', title: '项目采购与外包', ratio: 0.1, owner: '冯建华', source: '采购订单' },
        { type: '报销', title: '项目费用报销', ratio: 0.04, owner: '陈一凡', source: '费用报销单' },
        { type: '其他', title: '项目其他支出', ratio: 0.03, owner: p.manager, source: '其他' }
      ];
      costDefs.forEach((c, i) => {
        const id = 'pcost_' + p.id + '_' + i;
        if (!b.db.projectCosts.some(x => x.id === id)) {
          b.db.projectCosts.push({ id, projectId: p.id, projectName: p.name, type: c.type, title: c.title, amount: Math.round(baseCost * c.ratio), date: day(-60 + i * 10), owner: c.owner, source: c.source, remark: '项目成本明细' });
        }
      });
      // 共享设置
      const shares = [
        { targetType: '人员', targetName: b.db.customers?.[0]?.manager || '林俊豪', permission: '查看' },
        { targetType: '部门', targetName: '项目管理部', permission: '编辑' },
        { targetType: '客户', targetName: p.customer, permission: '查看' }
      ];
      shares.forEach((s, i) => {
        const id = 'pshare_' + p.id + '_' + i;
        if (!b.db.projectShares.some(x => x.id === id)) b.db.projectShares.push({ id, projectId: p.id, projectName: p.name, ...s, createdAt: day(-30 + i) });
      });
      // 阶段设置
      const stageIdx = PROJECT_STAGES.indexOf(p.stage);
      PROJECT_STAGES.forEach((s, i) => {
        const id = 'pstage_' + p.id + '_' + i;
        if (!b.db.projectStages.some(x => x.id === id)) {
          b.db.projectStages.push({
            id, projectId: p.id, projectName: p.name, name: s, order: i + 1,
            desc: s + '阶段：完成' + s + '相关交付物并达成阶段目标',
            status: i < stageIdx ? '已完成' : (i === stageIdx ? '进行中' : '未开始'),
            planDate: day(-60 + i * 30)
          });
        }
      });
      // 过程反馈
      const feeds = [
        { type: '动态', user: p.manager, content: '项目周例会完成，当前进度 ' + (p.progress || 0) + '%，风险可控。', day: -3 },
        { type: '评论', user: '陈一凡', content: '请重点关注接口联调与客户培训排期。', day: -2 },
        { type: '反馈', user: '林俊豪', content: '客户对现阶段交付成果表示认可，希望提前安排验收准备。', day: -1 }
      ];
      feeds.forEach((f, i) => {
        const id = 'pfeed_' + p.id + '_' + i;
        if (!b.db.projectFeeds.some(x => x.id === id)) {
          b.db.projectFeeds.push({ id, projectId: p.id, projectName: p.name, type: f.type, user: f.user, content: f.content, createdAt: day(f.day), replies: i === 1 ? [{ id: id + '_r1', user: p.manager, content: '已安排联调环境，本周内完成。', time: day(-1) }] : [] });
        }
      });
      // 交流记录
      const comms = [
        { type: '会议', title: '项目阶段评审会', content: '评审阶段交付物与下一阶段计划，确认无重大偏差。', customer: p.customer, contact: (b.db.customers || []).find(c => c.id === p.customerId)?.contact || '', day: -6, user: p.manager, nextAction: '输出评审纪要与整改清单' },
        { type: '电话', title: '客户需求对齐沟通', content: '与客户信息中心确认接口清单与上线窗口。', customer: p.customer, contact: (b.db.customers || []).find(c => c.id === p.customerId)?.contact || '', day: -2, user: '林俊豪', nextAction: '同步技术方案给客户' }
      ];
      comms.forEach((cm, i) => {
        const id = 'pcomm_' + p.id + '_' + i;
        if (!b.db.projectComms.some(x => x.id === id)) b.db.projectComms.push({ id, projectId: p.id, projectName: p.name, ...cm, date: day(cm.day) });
      });
      // 商旅台账
      const travels = [
        { traveler: p.manager, from: '上海', to: '武汉', purpose: '客户现场需求调研', amount: 1860, day: -40, type: '差旅' },
        { traveler: '林俊豪', from: '上海', to: '济南', purpose: '客户方案汇报', amount: 2410, day: -18, type: '差旅' },
        { traveler: '陈一凡', from: '上海', to: '深圳', purpose: '项目联调支持', amount: 3120, day: -6, type: '行程' }
      ];
      travels.forEach((t, i) => {
        const id = 'ptravel_' + p.id + '_' + i;
        if (!b.db.projectTravels.some(x => x.id === id)) b.db.projectTravels.push({ id, projectId: p.id, projectName: p.name, ...t, date: day(t.day), status: '已完成', remark: '项目差旅台账' });
      });
      // 结算单
      if (contracts.length) {
        contracts.forEach((c, i) => {
          const id = 'psettle_' + p.id + '_' + i;
          if (!b.db.projectSettlements.some(x => x.id === id)) {
            const amt = Number(c.amount) || 0;
            const got = Number(c.received) || 0;
            b.db.projectSettlements.push({
              id, projectId: p.id, projectName: p.name, contractId: c.id, contractName: c.name,
              period: '第' + (i + 1) + '期结算', amount: amt, received: got,
              status: got >= amt && amt > 0 ? '已结算' : (got > 0 ? '结算中' : '待结算'), date: c.signDate || day(-30)
            });
          }
        });
      }
      // 开票/收款补种子（保证卡片开票、结算页签有数据）
      contracts.forEach((c, i) => {
        const invId = 'cardinv_' + p.id + '_' + i;
        if ((Number(c.received) || 0) > 0 && !b.db.invoices.some(x => x.contractId === c.id) && !b.db.invoices.some(x => x.id === invId)) {
          b.db.invoices.push({ id: invId, code: 'FP2026C' + String(pi + 1).padStart(2, '0') + i, contractId: c.id, contractName: c.name, customerId: c.customerId, customerName: c.customerName, amount: Math.round(c.received * 0.8), type: '电子发票', status: '已开票', issueDate: day(-10 + i), taxRate: 6 });
          c.invoiced = Math.max(Number(c.invoiced) || 0, Math.round(c.received * 0.8));
        }
        const payId = 'cardpay_' + p.id + '_' + i;
        if ((Number(c.received) || 0) > 0 && !b.db.payments.some(x => x.contractId === c.id && x.type === '收款') && !b.db.payments.some(x => x.id === payId)) {
          b.db.payments.push({ id: payId, code: 'SK2026C' + String(pi + 1).padStart(2, '0') + i, type: '收款', contractId: c.id, contractName: c.name, customerId: c.customerId, customerName: c.customerName, amount: Math.round(c.received * 0.5), date: day(-20 + i * 5), status: '已到账', method: '银行转账' });
        }
      });
      // 开票金额与发票台账保持一致（取较大值）
      contracts.forEach((c) => {
        const invSum = (b.db.invoices || []).filter(i => i.contractId === c.id).reduce((s, i) => s + (Number(i.amount) || 0), 0);
        if (invSum > (Number(c.invoiced) || 0)) c.invoiced = invSum;
      });
      // 文档补充文件夹
      (b.db.projectDocs || []).forEach(d => { if (d.projectId === p.id && !d.folder) d.folder = d.category ? d.category.replace('文档', '资料') : '过程资料'; });
    });
    b.audit('种子', '项目卡片业务域初始化：预算/成本/共享/阶段/反馈/开票/结算/交流/商旅数据就绪');
    b.persist();
  });
}


/* ============================================================
   第四轮：交互式甘特图种子（任务进度/基线/依赖） + 甘特进度加权回写
   ============================================================ */
export function ensureProjectGanttSeed(biz = Biz) {
  biz.seedOnce('project-gantt-seed', (b) => {
    b.db.meta.cardSeeds = b.db.meta.cardSeeds || {};
    if (b.db.meta.cardSeeds.gantt) return;
    b.db.meta.cardSeeds.gantt = true;
    (b.db.projects || []).forEach(p => {
      const tasks = (p.tasks || []).slice().sort((a, b2) => String(a.start || a.due || '').localeCompare(String(b2.start || b2.due || '')));
      tasks.forEach((t, i) => {
        if (t.progress == null) t.progress = t.status === '已完成' ? 100 : t.status === '进行中' ? Math.min(90, 25 + i * 12) : 0;
        if (!t.due) t.due = plusDays(10 + i * 7, new Date(t.start || today()).getTime());
        if (!t.start || String(t.start) >= String(t.due)) {
          t.start = plusDays(-(5 + i * 3), new Date(t.due).getTime());
        }
        if (!t.baselineStart) t.baselineStart = t.start;
        if (!t.baselineEnd) t.baselineEnd = t.due;
        if (!Array.isArray(t.deps)) t.deps = i > 0 ? [{ id: tasks[i - 1].id, type: 'FS' }] : [];
      });
      (p.milestones || []).forEach((m, i) => {
        if (!m.progress) m.progress = m.status === '已完成' ? 100 : 0;
        if (!m.baselineStart) m.baselineStart = m.planDate;
        if (!m.baselineEnd) m.baselineEnd = m.planDate;
        if (!Array.isArray(m.deps)) m.deps = [];
      });
      // 阶段计划日期补齐（甘特 phase 分组使用）
      const stageRows = (b.db.projectStages || []).filter(s => s.projectId === p.id).sort((x, y) => x.order - y.order);
      if (!stageRows.length) {
        PROJECT_STAGES.forEach((name, i) => {
          b.db.projectStages.push({ id: 'pstage_' + p.id + '_' + i, projectId: p.id, projectName: p.name, name, order: i + 1, desc: name + '阶段', status: i === 0 ? '进行中' : '未开始', planDate: plusDays(-40 + i * 30) });
        });
      }
    });
    b.audit('种子', '项目甘特图计划数据初始化：任务进度/基线/依赖/阶段分组就绪');
    b.persist();
  });
}

/** 甘特图变更后按任务进度加权 + 里程碑完成度重算项目进度（封顶 95%，已验收 100%） */
export function recalcGanttProgress(biz, p) {
  const tasks = p.tasks || [];
  const ms = p.milestones || [];
  const duration = (t) => {
    if (!t.start || !t.due) return 1;
    return Math.max(1, Math.round((new Date(t.due) - new Date(t.start)) / 86400000) + 1);
  };
  const totalW = tasks.reduce((s, t) => s + duration(t), 0);
  const taskAvg = totalW ? tasks.reduce((s, t) => s + (Number(t.progress) || 0) * duration(t), 0) / totalW : 0;
  const msRatio = ms.length ? ms.filter(m => m.status === '已完成' || (Number(m.progress) || 0) >= 100).length / ms.length * 100 : 0;
  let progress = Math.round(taskAvg * 0.7 + msRatio * 0.3);
  const accepted = p.acceptance && p.acceptance.status === '已验收';
  progress = accepted ? 100 : Math.min(95, Math.max(0, progress));
  if (progress !== p.progress) biz.update('projects', p.id, { progress });
  return progress;
}

let registered = false;
export function register(biz = Biz) {
  ensureProjectDomain(biz);
  ensureProjectBoardSeed(biz);
  ensureProjectCardSeed(biz);
  ensureProjectGanttSeed(biz);
  if (registered) return;
  registered = true;
  biz.onFlowComplete('f007', handleF007);
  biz.onFlowComplete('f008', handleF008);
  biz.onFlowComplete('f051', handleF051);
  biz.onFlowComplete('f052', handleF052);
  biz.onFlowComplete('f053', handleF053);
  biz.onFlowComplete('f054', handleF054);
  biz.onFlowComplete('f055', handleF055);
  biz.audit('系统', '项目业务域流程回调已注册（f007/f008/f051/f052/f053/f054/f055）');
}

export default { register, ensureProjectDomain, ensureProjectBoardSeed, ensureProjectCardSeed, ensureProjectGanttSeed };
