/* ============================================================
   业务域模块 · 合同（种子扩展 / 流程回调 / 跨模块联动）
   —— 由 app.js 启动时 register(Biz) 注册；页面也可调用 ensureContractDomain 保证种子就绪
   ============================================================ */
import { Biz } from '../core/biz.js';

const DAY = 86400000;
export const today = () => new Date().toISOString().slice(0, 10);
export const plusDays = (n, from = Date.now()) => new Date(from + n * DAY).toISOString().slice(0, 10);
export const minusDays = (n) => plusDays(-n);
export const money = (n) => Number(n || 0).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const CONTRACT_STATUSES = ['草稿', '审批中', '已生效', '执行中', '已完成', '已终止', '已归档', '已驳回'];
export const CONTRACT_TYPES = ['销售合同', '采购合同', '框架协议', '补充协议'];
export const CONTRACT_TERMS = ['3-4-3 分期', '5-5 分期', '4-3-3 分期', '按里程碑付款', '按进度付款', '一次性付款'];

const STATUS_TAG = {
  '草稿': 'gray', '审批中': 'blue', '已生效': 'cyan', '执行中': 'green',
  '已完成': 'green', '已终止': 'red', '已归档': 'gray', '已驳回': 'red'
};
export const contractStatusType = (s) => STATUS_TAG[s] || 'gray';

const RISK_TAG = { '高风险': 'red', '中风险': 'orange', '低风险': 'gold' };
export const riskLevelType = (s) => RISK_TAG[s] || 'gold';

/* ---------------- 收付款计划 ---------------- */
export function ratioPreset(terms = '') {
  if (/3-4-3/.test(terms)) return [0.3, 0.4, 0.3];
  if (/5-5/.test(terms)) return [0.5, 0.5];
  if (/4-3-3/.test(terms)) return [0.4, 0.3, 0.3];
  if (/里程碑/.test(terms)) return [0.2, 0.3, 0.3, 0.2];
  if (/进度/.test(terms)) return [0.25, 0.25, 0.5];
  return [0.3, 0.4, 0.3];
}

export function buildPaymentPlan(amount, { terms = '3-4-3 分期', startOffset = 30 } = {}) {
  const total = Number(amount) || 0;
  const ratios = ratioPreset(terms);
  let rest = total;
  return ratios.map((r, i) => {
    const amt = i === ratios.length - 1 ? rest : Math.round(total * r);
    rest -= amt;
    return {
      id: 'pp_' + Date.now().toString(36) + i + Math.random().toString(36).slice(2, 5),
      name: `第${i + 1}期款`, ratio: r, amount: amt, received: 0,
      dueDate: plusDays(startOffset + i * 60), status: '待收款'
    };
  });
}

/** 依据合同已收款金额重新分配收款计划（幂等纯函数） */
export function syncPlan(c) {
  const amount = Number(c.amount) || 0;
  let remain = Number(c.received) || 0;
  const basePlan = (c.paymentPlan && c.paymentPlan.length) ? c.paymentPlan : buildPaymentPlan(amount, { terms: c.paymentTerms });
  const day = today();
  return basePlan.map((p) => {
    const ratio = Number(p.ratio) || 0;
    const amt = p.amount != null ? Number(p.amount) : Math.round(amount * ratio);
    const got = Math.min(amt, Math.max(0, remain));
    remain -= got;
    let status = '待收款';
    if (amt > 0 && got >= amt) status = '已收款';
    else if (got > 0) status = '部分收款';
    else if (p.dueDate && p.dueDate < day) status = '逾期';
    return { ...p, amount: amt, ratio: ratio || (amount ? +(amt / amount).toFixed(2) : 0), received: got, status };
  });
}

export function overduePlans(c) {
  const day = today();
  return (c.paymentPlan || []).filter(p => p.status !== '已收款' && p.dueDate && p.dueDate < day)
    .map(p => ({ ...p, overdueDays: Math.max(0, Math.floor((new Date(day) - new Date(p.dueDate)) / DAY)) }));
}

export function contractOutstanding(c) {
  return Math.max(0, (Number(c.amount) || 0) - (Number(c.received) || 0));
}

/** 合同风险项（逾期应收实时计算 + 手工风险项 + 开票回款差） */
export function contractRiskRows(c) {
  const rows = [];
  overduePlans(c).forEach(p => {
    rows.push({
      id: c.id + ':late:' + p.id, source: 'auto', contractId: c.id, contractName: c.name, code: c.code,
      type: '收款逾期', level: p.overdueDays > 30 ? '高风险' : '中风险', status: '待处置',
      text: `${p.name}应收 ${money(p.amount - (p.received || 0))} 元，应收日期 ${p.dueDate}，已逾期 ${p.overdueDays} 天`,
      planId: p.id, overdueDays: p.overdueDays
    });
  });
  (c.riskItems || []).forEach((r, i) => {
    rows.push({
      id: c.id + ':manual:' + i, source: 'manual', contractId: c.id, contractName: c.name, code: c.code,
      type: r.title || '合同风险', level: r.level || '中风险', status: r.status || '待处置',
      text: r.note || r.title || '—', index: i
    });
  });
  if ((Number(c.invoiced) || 0) > (Number(c.received) || 0) + 1 && ['执行中', '已生效'].includes(c.status)) {
    rows.push({
      id: c.id + ':invoice', source: 'auto', contractId: c.id, contractName: c.name, code: c.code,
      type: '开票未回款', level: '中风险', status: '待处置',
      text: `已开票 ${money(c.invoiced)} 元，已收款 ${money(c.received)} 元，开票金额大于回款金额`
    });
  }
  return rows;
}

/** 合同关联的全部流程实例（f004 审批 / f005 用印 / f006 变更） */
export function contractInstances(c) {
  const ids = new Set([c.instanceId, c.sealInstanceId, ...(c.changes || []).map(x => x.flowInstanceId)].filter(Boolean));
  return (Biz.db.workflow.instances || []).filter(i => ids.has(i.id) || (i.related && i.related.entity === 'contracts' && i.related.id === c.id));
}

export function contractPendingTasks(c) {
  const ids = contractInstances(c).map(i => i.id);
  return (Biz.db.workflow.tasks || []).filter(t => ids.includes(t.instanceId) && t.status === 'pending');
}

/* ---------------- 由合同生成项目草稿 ---------------- */
export function projectNameFromContract(c) {
  const base = String(c.name || '')
    .replace(/（[^）]*）/g, '')
    .replace(/(建设|实施服务|实施|开发|服务|采购|销售)?合同.*$/, '')
    .replace(/(建设|实施|开发|服务|采购)$/, '')
    .trim();
  return (base || c.customerName || '数字化') + '项目';
}

export function createProjectDraft(biz, c) {
  const exists = (biz.db.projects || []).find(p => p.contractId === c.id || (c.projectId && p.id === c.projectId));
  if (exists) return exists;
  const manager = c.owner || c.manager || biz.currentUser().name;
  const amount = Number(c.amount) || 0;
  const msNames = ['需求调研', '方案设计', '开发配置', '上线试运行', '验收交付'];
  const stamp = Date.now().toString(36);
  const p = biz.create('projects', {
    code: biz.nextCode('PRJ', 'project'),
    name: projectNameFromContract(c),
    customerId: c.customerId, customer: c.customerName,
    amount, progress: 0, received: 0, receivedRate: 0,
    stage: '项目立项', status: '草稿', manager,
    start: today(), end: plusDays(180), type: c.type === '采购合同' ? '采购交付' : '数字化项目', risk: false,
    members: [manager], contractId: c.id, contractCode: c.code, contractName: c.name,
    budget: Math.round(amount * 0.65), baseCost: 0,
    milestones: msNames.map((m, i) => ({ id: 'ms_' + stamp + i, name: m, planDate: plusDays(20 + i * 30), status: '未开始', owner: manager })),
    tasks: [
      { id: 'tk_' + stamp + '1', name: '完成需求调研报告', status: '未开始', owner: manager, due: plusDays(14), priority: '高' },
      { id: 'tk_' + stamp + '2', name: '输出总体方案设计', status: '未开始', owner: manager, due: plusDays(30), priority: '高' },
      { id: 'tk_' + stamp + '3', name: '核心流程配置', status: '未开始', owner: manager, due: plusDays(60), priority: '中' },
      { id: 'tk_' + stamp + '4', name: '数据迁移与联调', status: '未开始', owner: manager, due: plusDays(90), priority: '中' },
      { id: 'tk_' + stamp + '5', name: '用户培训与上线', status: '未开始', owner: manager, due: plusDays(120), priority: '低' }
    ],
    timesheets: [], changes: [],
    acceptance: { status: '待验收', date: null, files: [] },
    owner: manager, remark: '由合同「' + c.code + '」审批通过自动生成'
  });
  biz.audit('项目', `合同 ${c.code} 审批通过，自动生成项目草稿 ${p.code}`);
  biz.notify({ type: '项目', title: `项目草稿已生成：${p.name}`, detail: '由合同审批通过自动生成，请提交立项审批', link: '/projects?id=' + p.id });
  return p;
}

/* ---------------- 种子扩展 ---------------- */
const EXTRA_CONTRACTS = () => [
  {
    id: 'ctS001', code: 'ZJZH-XS2026112001', name: '中建三局智慧工地平台二期扩容合同', title: '中建三局智慧工地平台二期扩容合同',
    customer: '中建三局集团有限公司', customerId: 'c001', customerName: '中建三局集团有限公司',
    amount: 1280000, type: '销售合同', manager: '陈一凡', owner: '陈一凡', signer: '陈一凡',
    received: 0, invoiced: 0, signDate: minusDays(2), status: '草稿', projectId: null, projectName: '',
    paymentTerms: '3-4-3 分期', taxRate: '6%', riskLevel: '低风险', sealStatus: '未用印',
    paymentPlan: buildPaymentPlan(1280000, { terms: '3-4-3 分期', startOffset: 20 }),
    changes: [], files: [], riskItems: [], remark: '二期扩容：新增 AI 视频识别与塔吊监测模块。'
  },
  {
    id: 'ctS002', code: 'ZJZH-XS2026111802', name: '中建八局数字供应链平台二期建设合同', title: '中建八局数字供应链平台二期建设合同',
    customer: '中建八局第一建设有限公司', customerId: 'c002', customerName: '中建八局第一建设有限公司',
    amount: 3600000, type: '销售合同', manager: '冯建华', owner: '冯建华', signer: '冯建华',
    received: 0, invoiced: 0, signDate: minusDays(6), status: '审批中', projectId: null, projectName: '',
    paymentTerms: '按里程碑付款', taxRate: '6%', riskLevel: '低风险', sealStatus: '未用印',
    paymentPlan: buildPaymentPlan(3600000, { terms: '按里程碑付款', startOffset: 30 }),
    changes: [], files: [], riskItems: [], remark: '二期建设范围覆盖采购寻源、供应商协同与结算对账。'
  },
  {
    id: 'ctS003', code: 'ZJZH-XS2026081503', name: '中建装饰BIM协同管理平台运维服务合同', title: '中建装饰BIM协同管理平台运维服务合同',
    customer: '中建装饰集团有限公司', customerId: 'c006', customerName: '中建装饰集团有限公司',
    amount: 240000, type: '销售合同', manager: '邓雨欣', owner: '邓雨欣', signer: '邓雨欣',
    received: 240000, invoiced: 240000, signDate: minusDays(120), status: '已归档', projectId: null, projectName: '',
    paymentTerms: '一次性付款', taxRate: '6%', riskLevel: '低风险', sealStatus: '已用印', effectiveDate: minusDays(110),
    paymentPlan: buildPaymentPlan(240000, { terms: '一次性付款', startOffset: 10 }),
    changes: [{ id: 'chS003', title: '运维范围补充协议', type: '范围变更', amount: 20000, reason: '新增 3 个 BIM 模型库维护', date: minusDays(60), status: '已生效', appliedAt: minusDays(55) }],
    files: [{ name: '中建装饰BIM运维服务合同.pdf', size: '1.8 MB', uploadAt: minusDays(118) }],
    riskItems: [], remark: '运维期一年，已履行完毕并归档。'
  },
  {
    id: 'ctS004', code: 'ZJZH-XS2026091004', name: '中建四局六公司数据治理咨询服务合同', title: '中建四局六公司数据治理咨询服务合同',
    customer: '中建四局第六建设有限公司', customerId: 'c012', customerName: '中建四局第六建设有限公司',
    amount: 600000, type: '销售合同', manager: '蒋一鸣', owner: '蒋一鸣', signer: '蒋一鸣',
    received: 180000, invoiced: 180000, signDate: minusDays(95), status: '已终止', projectId: null, projectName: '',
    paymentTerms: '3-4-3 分期', taxRate: '6%', riskLevel: '中风险', sealStatus: '已用印', effectiveDate: minusDays(90),
    paymentPlan: buildPaymentPlan(600000, { terms: '3-4-3 分期', startOffset: 15 }),
    changes: [], files: [], riskItems: [{ title: '客户预算冻结', level: '中风险', status: '已处置', note: '客户年度预算调整，双方协商终止合同', createdAt: minusDays(30) }],
    remark: '因客户预算调整，双方协商终止。'
  }
];

export function ensureContractDomain(biz = Biz) {
  biz.seedOnce('contract-domain', (b) => {
    b.db.meta.seeds = b.db.meta.seeds || {};
    if (b.db.meta.seeds.contract) return;
    b.db.meta.seeds.contract = true;
    const statusMap = { '履约中': '执行中', '未激活': '已生效' };
    (b.db.contracts || []).forEach((c) => {
      c.status = statusMap[c.status] || c.status || '草稿';
      c.received = Number(c.received) || 0;
      c.invoiced = Number(c.invoiced) || 0;
      c.owner = c.owner || c.manager;
      c.signer = c.signer || c.manager;
      c.effectiveDate = c.effectiveDate || c.signDate;
      c.sealStatus = c.sealStatus || (c.status === '草稿' ? '未用印' : '已用印');
      c.paymentTerms = c.paymentTerms || '3-4-3 分期';
      c.changes = c.changes || [];
      c.riskItems = c.riskItems || [];
      c.riskLevel = c.riskLevel || '低风险';
      c.files = (c.files && c.files.length) ? c.files : [{ name: c.name + '.pdf', size: '2.4 MB', uploadAt: c.signDate }];
      if (!c.paymentPlan || !c.paymentPlan.length) c.paymentPlan = buildPaymentPlan(c.amount, { terms: c.paymentTerms });
      c.paymentPlan = syncPlan(c);
      if (c.riskLevel === '低风险' && contractRiskRows(c).length) c.riskLevel = '中风险';
    });
    // 状态分布：覆盖完整生命周期
    const setIf = (code, patch) => { const row = (b.db.contracts || []).find(x => x.code === code); if (row) Object.assign(row, patch); };
    setIf('ZJZH-XS202611180477', { status: '执行中', sealStatus: '已用印', effectiveDate: '2026-08-22' });
    setIf('ZJZH-XS2026120735', { status: '已生效', sealStatus: '已用印', effectiveDate: '2026-08-20' });
    setIf('ZJZH-XS2026030002', { status: '已生效', sealStatus: '已用印', effectiveDate: '2026-03-08' });
    setIf('ZJZH-XS2026050828', { status: '已生效', sealStatus: '已用印', effectiveDate: '2026-05-19' });
    setIf('ZJZH-CG2026110012', { status: '执行中', sealStatus: '已用印', effectiveDate: '2026-06-15' });
    setIf('ZJZH-XS2026110827', { status: '已生效', sealStatus: '已用印', effectiveDate: '2026-05-19' });
    setIf('ZJZH-XS2026040826', { status: '已完成', sealStatus: '已用印', effectiveDate: '2025-07-03', completedAt: '2026-10-30', received: 100000, invoiced: 100000 });
    setIf('ZJZH-XS2026091201', { status: '执行中', sealStatus: '已用印', effectiveDate: '2026-09-15' });

    // 制造真实的逾期应收（应收日期早于今天且未收款），用于风险预警演示
    const setDue = (code, idx, daysAgo) => {
      const c = (b.db.contracts || []).find(x => x.code === code);
      if (c && c.paymentPlan && c.paymentPlan[idx] && c.paymentPlan[idx].status !== '已收款') {
        c.paymentPlan[idx].dueDate = minusDays(daysAgo);
      }
    };
    setDue('ZJZH-XS2026120735', 0, 12);
    setDue('ZJZH-XS2026050828', 0, 20);
    setDue('ZJZH-XS2026110827', 0, 5);
    (b.db.contracts || []).forEach(c => {
      c.paymentPlan = syncPlan(c);
      if (c.riskLevel === '低风险' && contractRiskRows(c).length) c.riskLevel = '中风险';
    });

    // 补充种子合同
    EXTRA_CONTRACTS().forEach(extra => {
      if (b.get('contracts', extra.id)) return;
      extra.createdAt = new Date(Date.now() - 3 * DAY).toISOString();
      extra.updatedAt = extra.createdAt;
      extra.title = extra.title || extra.name;
      extra.paymentPlan = syncPlan(extra);
      b.db.contracts.unshift(extra);
    });
    // 审批中的补充合同：真实发起 f004 流程
    const pending = b.get('contracts', 'ctS002');
    if (pending && !pending.instanceId) {
      const inst = b.startFlow('f004', {
        title: '合同审批：' + pending.name, amount: pending.amount,
        related: { entity: 'contracts', id: pending.id },
        form: { contractId: pending.id, code: pending.code, customerName: pending.customerName, amount: pending.amount, autoProject: true }
      });
      pending.status = '审批中';
      pending.instanceId = inst.id;
    }
    b.audit('种子', '合同业务域初始化：台账、收付款计划、用印/变更/风险数据就绪');
    b.persist();
  });
}

/* ---------------- 流程回调 ---------------- */
function linkedContract(inst, biz) {
  const rel = inst.related || {};
  if (rel.entity && rel.entity !== 'contracts') return null;
  const id = rel.id || (inst.form && inst.form.contractId);
  return id ? biz.get('contracts', id) : null;
}

function handleApproveF004(inst, biz) {
  const c = linkedContract(inst, biz);
  if (!c) return;
  if (inst.status !== 'approved') {
    if (inst.status === 'rejected') {
      biz.update('contracts', c.id, { status: '草稿', rejectedAt: inst.completedAt || new Date().toISOString() });
      biz.notify({ type: '合同', title: `合同审批被驳回：${c.name}`, detail: '请修改合同信息后重新提交审批', link: '/contracts?id=' + c.id });
      biz.audit('合同', `合同 ${c.code} 审批被驳回，状态退回草稿`);
    }
    return;
  }
  const patch = {
    status: '执行中', instanceId: inst.id,
    effectiveDate: (inst.completedAt || new Date().toISOString()).slice(0, 10),
    approvedAt: inst.completedAt || new Date().toISOString()
  };
  let project = c.projectId ? biz.get('projects', c.projectId) : null;
  const autoProject = !inst.form || inst.form.autoProject !== false;
  if (!project && autoProject) {
    project = createProjectDraft(biz, c);
    patch.projectId = project.id;
    patch.projectName = project.name;
  }
  biz.update('contracts', c.id, patch);
  biz.notify({ type: '合同', title: `合同已生效：${c.name}`, detail: `审批全部通过，合同状态更新为执行中${project ? '，已生成项目草稿' : ''}`, link: '/contracts?id=' + c.id });
  biz.audit('合同', `合同 ${c.code} 审批通过，状态更新为执行中${project ? '并生成项目 ' + project.code : ''}`);
}

function handleSealF005(inst, biz) {
  const c = linkedContract(inst, biz);
  if (!c) return;
  if (inst.status === 'approved') {
    biz.update('contracts', c.id, { sealStatus: '已用印', sealDate: (inst.completedAt || new Date().toISOString()).slice(0, 10), sealInstanceId: inst.id });
    biz.notify({ type: '合同', title: `合同用印完成：${c.name}`, detail: '电子签章已完成，可进入履约执行', link: '/contracts?id=' + c.id });
    biz.audit('合同', `合同 ${c.code} 用印审批通过，用印完成`);
  } else if (inst.status === 'rejected') {
    biz.update('contracts', c.id, { sealStatus: '用印驳回', sealInstanceId: inst.id });
    biz.notify({ type: '合同', title: `合同用印被驳回：${c.name}`, detail: '请核对用印材料后重新发起', link: '/contracts?id=' + c.id });
    biz.audit('合同', `合同 ${c.code} 用印审批被驳回`);
  }
}

function handleChangeF006(inst, biz) {
  const c = linkedContract(inst, biz);
  if (!c) return;
  const changeId = inst.form && inst.form.changeId;
  const changes = (c.changes || []).slice();
  const idx = changes.findIndex(x => x.id === changeId);
  if (idx < 0) return;
  if (inst.status === 'approved') {
    const change = changes[idx];
    change.status = '已生效'; change.appliedAt = (inst.completedAt || new Date().toISOString()).slice(0, 10); change.flowInstanceId = inst.id;
    const diff = Number(change.amount) || 0;
    const nextAmount = Math.max(0, (Number(c.amount) || 0) + diff);
    const plan = syncPlan({ ...c, amount: nextAmount, received: Math.min(Number(c.received) || 0, nextAmount) });
    biz.update('contracts', c.id, { changes, amount: nextAmount, paymentPlan: plan });
    biz.notify({ type: '合同', title: `合同变更生效：${c.name}`, detail: `${change.title || '变更'}已生效，合同金额调整为 ${money(nextAmount)} 元`, link: '/contracts?id=' + c.id });
    biz.audit('合同', `合同 ${c.code} 变更 ${change.title || ''} 审批通过，变更金额 ${diff} 元`);
  } else if (inst.status === 'rejected') {
    const change = changes[idx];
    change.status = '已驳回'; change.flowInstanceId = inst.id;
    biz.update('contracts', c.id, { changes });
    biz.notify({ type: '合同', title: `合同变更被驳回：${c.name}`, detail: change.reason || '', link: '/contracts?id=' + c.id });
    biz.audit('合同', `合同 ${c.code} 变更申请被驳回`);
  }
}


/* ============================================================
   第二轮：合同模板 / 条款 / 评审 / 用印 / 看板业务域
   ============================================================ */
export const TEMPLATE_STATUSES = ['草稿', '发布审批中', '已发布', '已停用'];
export const CLAUSE_STATUSES = ['待审核', '新增审批中', '已启用', '已停用'];
export const REVIEW_RESULTS = ['待评审', '通过', '有风险', '不通过'];
export const SEAL_STATUSES = ['待用印', '用印审批中', '已用印', '已借出', '已归还', '已驳回'];

const TEMPLATE_TAG = { '草稿': 'gray', '发布审批中': 'blue', '已发布': 'green', '已停用': 'gray' };
export const templateStatusType = (s) => TEMPLATE_TAG[s] || 'gray';
const CLAUSE_TAG = { '待审核': 'orange', '新增审批中': 'blue', '已启用': 'green', '已停用': 'gray' };
export const clauseStatusType = (s) => CLAUSE_TAG[s] || 'gray';
const REVIEW_TAG = { '待评审': 'orange', '通过': 'green', '有风险': 'red', '不通过': 'red' };
export const reviewResultType = (s) => REVIEW_TAG[s] || 'gray';
const SEAL_TAG = { '待用印': 'orange', '用印审批中': 'blue', '已用印': 'green', '已借出': 'cyan', '已归还': 'green', '已驳回': 'red' };
export const sealStatusType = (s) => SEAL_TAG[s] || 'gray';

export function ensureContractBoardSeed(biz = Biz) {
  biz.seedOnce('contract-board-seed', (b) => {
    b.db.meta.seeds = b.db.meta.seeds || {};
    if (b.db.meta.seeds.contractBoard) return;
    b.db.meta.seeds.contractBoard = true;
    (b.db.contractTemplates || []).forEach((t) => {
      t.status = TEMPLATE_STATUSES.includes(t.status) ? t.status : '已发布';
      t.code = t.code || 'TPL' + String(2026) + String((b.db.contractTemplates || []).indexOf(t) + 1).padStart(3, '0');
      t.downloads = Number(t.downloads) || 0;
      t.clauses = Number(t.clauses) || 12;
      t.updateDate = t.updateDate || today();
    });
    (b.db.contractClauses || []).forEach((cl) => {
      cl.status = CLAUSE_STATUSES.includes(cl.status) ? cl.status : '已启用';
      cl.code = cl.code || 'CLS' + String((b.db.contractClauses || []).indexOf(cl) + 1).padStart(4, '0');
      cl.usage = Number(cl.usage) || 0;
      cl.content = cl.content || '本合同条款为示范条款，实际签约需经法务审核。';
    });
    (b.db.contractReviews || []).forEach((rv) => {
      rv.status = rv.status || '已完成';
      rv.result = REVIEW_RESULTS.includes(rv.result) ? rv.result : '通过';
      rv.riskItems = rv.riskItems || [];
      rv.reviewDate = rv.reviewDate || today();
    });
    (b.db.seals || []).forEach((s) => {
      s.status = SEAL_STATUSES.includes(s.status) ? s.status : '待用印';
      s.code = s.code || 'SEAL' + String((b.db.seals || []).indexOf(s) + 1).padStart(4, '0');
      s.copies = Number(s.copies) || 1;
      s.date = s.date || today();
    });
    b.audit('种子', '合同看板业务域初始化：模板/条款/评审/用印记录就绪');
    b.persist();
  });
}

/* ---------------- 第二轮流程回调（f037~f043） ---------------- */
function relatedContractRecord(inst, biz, entity, idKey) {
  const rel = inst.related || {};
  if (rel.entity && rel.entity !== entity) return null;
  const id = rel.id || (inst.form && inst.form[idKey]);
  return id ? biz.get(entity, id) : null;
}

function handleF037(inst, biz) {
  const c = relatedContractRecord(inst, biz, 'contracts', 'contractId');
  if (!c) return;
  if (inst.status === 'approved') {
    biz.update('contracts', c.id, { draftStatus: '起草审批通过', draftApprovedAt: (inst.completedAt || new Date().toISOString()).slice(0, 10), draftInstanceId: inst.id });
    biz.notify({ type: '合同', title: `合同起草审批通过：${c.name}`, detail: `合同编号 ${c.code}，可提交合同审批`, link: '/contracts?id=' + c.id });
    biz.audit('合同', `合同 ${c.code} 起草申请审批通过`);
  } else if (inst.status === 'rejected') {
    biz.update('contracts', c.id, { draftStatus: '起草驳回', draftInstanceId: inst.id });
    biz.notify({ type: '合同', title: `合同起草审批被驳回：${c.name}`, detail: '请修改合同文本后重新提交', link: '/contracts?id=' + c.id });
    biz.audit('合同', `合同 ${c.code} 起草申请被驳回`);
  }
}

function handleF038(inst, biz) {
  const rv = relatedContractRecord(inst, biz, 'contractReviews', 'reviewId');
  if (!rv) return;
  if (inst.status === 'approved') {
    biz.update('contractReviews', rv.id, { status: '已完成', result: '通过', instanceId: inst.id, reviewedAt: (inst.completedAt || new Date().toISOString()).slice(0, 10) });
    biz.notify({ type: '合同', title: `合同评审通过：${rv.contractName}`, detail: '评审结果已回写合同评审记录', link: '/boards/contract' });
    biz.audit('合同', `合同评审「${rv.contractName}」审批通过`);
  } else if (inst.status === 'rejected') {
    biz.update('contractReviews', rv.id, { status: '已完成', result: '有风险', instanceId: inst.id });
    biz.notify({ type: '合同', title: `合同评审发现风险：${rv.contractName}`, detail: '请按评审意见整改合同条款', link: '/boards/contract' });
    biz.audit('合同', `合同评审「${rv.contractName}」被驳回（存在风险）`);
  }
}

function handleF039(inst, biz) {
  const c = relatedContractRecord(inst, biz, 'contracts', 'contractId');
  if (!c) return;
  if (inst.status === 'approved') {
    biz.update('contracts', c.id, { status: '已终止', terminatedAt: (inst.completedAt || new Date().toISOString()).slice(0, 10), terminateInstanceId: inst.id });
    biz.notify({ type: '合同', title: `合同已解除：${c.name}`, detail: '合同解除审批通过，状态更新为已终止', link: '/contracts?id=' + c.id });
    biz.audit('合同', `合同 ${c.code} 解除审批通过，状态更新为已终止`);
  } else if (inst.status === 'rejected') {
    biz.update('contracts', c.id, { terminateInstanceId: inst.id });
    biz.audit('合同', `合同 ${c.code} 解除申请被驳回`);
  }
}

function handleF040(inst, biz) {
  const c = relatedContractRecord(inst, biz, 'contracts', 'contractId');
  if (!c) return;
  if (inst.status === 'approved') {
    biz.update('contracts', c.id, { status: '已归档', archivedAt: (inst.completedAt || new Date().toISOString()).slice(0, 10), archiveInstanceId: inst.id });
    biz.notify({ type: '合同', title: `合同已归档：${c.name}`, detail: '合同正文与审批资料已归档', link: '/contracts?id=' + c.id });
    biz.audit('合同', `合同 ${c.code} 归档审批通过`);
  } else if (inst.status === 'rejected') {
    biz.update('contracts', c.id, { archiveInstanceId: inst.id });
    biz.audit('合同', `合同 ${c.code} 归档申请被驳回`);
  }
}

function handleF041(inst, biz) {
  const t = relatedContractRecord(inst, biz, 'contractTemplates', 'templateId');
  if (!t) return;
  if (inst.status === 'approved') {
    biz.update('contractTemplates', t.id, { status: '已发布', publishedAt: (inst.completedAt || new Date().toISOString()).slice(0, 10), instanceId: inst.id });
    biz.notify({ type: '合同', title: `合同模板已发布：${t.name}`, detail: `${t.type} · ${t.version}`, link: '/boards/contract' });
    biz.audit('合同', `合同模板「${t.name}」发布审批通过`);
  } else if (inst.status === 'rejected') {
    biz.update('contractTemplates', t.id, { status: '草稿', instanceId: inst.id });
    biz.audit('合同', `合同模板「${t.name}」发布被驳回`);
  }
}

function handleF042(inst, biz) {
  const cl = relatedContractRecord(inst, biz, 'contractClauses', 'clauseId');
  if (!cl) return;
  if (inst.status === 'approved') {
    biz.update('contractClauses', cl.id, { status: '已启用', enabledAt: (inst.completedAt || new Date().toISOString()).slice(0, 10), instanceId: inst.id });
    biz.notify({ type: '合同', title: `合同条款已启用：${cl.name}`, detail: `分类 ${cl.category || ''} · 风险 ${cl.risk || ''}`, link: '/boards/contract' });
    biz.audit('合同', `合同条款「${cl.name}」新增审批通过，状态更新为已启用`);
  } else if (inst.status === 'rejected') {
    biz.update('contractClauses', cl.id, { status: '已停用', instanceId: inst.id });
    biz.audit('合同', `合同条款「${cl.name}」新增被驳回`);
  }
}

function handleF043(inst, biz) {
  const s = relatedContractRecord(inst, biz, 'seals', 'sealId');
  if (!s) return;
  const kind = (inst.form && inst.form.kind) || 'seal';
  if (inst.status === 'approved') {
    biz.update('seals', s.id, { status: kind === 'borrow' ? '已借出' : '已用印', approvedAt: (inst.completedAt || new Date().toISOString()).slice(0, 10), instanceId: inst.id });
    biz.notify({ type: '合同', title: `${kind === 'borrow' ? '证照借用' : '用印'}审批通过：${s.title}`, detail: `${s.sealType} · ${s.copies} 份`, link: '/boards/contract' });
    biz.audit('合同', `${kind === 'borrow' ? '证照借用' : '用印'}「${s.title}」审批通过`);
  } else if (inst.status === 'rejected') {
    biz.update('seals', s.id, { status: '已驳回', instanceId: inst.id });
    biz.notify({ type: '合同', title: `${kind === 'borrow' ? '证照借用' : '用印'}被驳回：${s.title}`, detail: '请核对材料后重新申请', link: '/boards/contract' });
    biz.audit('合同', `${kind === 'borrow' ? '证照借用' : '用印'}「${s.title}」被驳回`);
  }
}

let registered = false;
export function register(biz = Biz) {
  ensureContractDomain(biz);
  ensureContractBoardSeed(biz);
  if (registered) return;
  registered = true;
  biz.onFlowComplete('f004', handleApproveF004);
  biz.onFlowComplete('f005', handleSealF005);
  biz.onFlowComplete('f006', handleChangeF006);
  biz.onFlowComplete('f037', handleF037);
  biz.onFlowComplete('f038', handleF038);
  biz.onFlowComplete('f039', handleF039);
  biz.onFlowComplete('f040', handleF040);
  biz.onFlowComplete('f041', handleF041);
  biz.onFlowComplete('f042', handleF042);
  biz.onFlowComplete('f043', handleF043);
  biz.audit('系统', '合同业务域流程回调已注册（f004/f005/f006/f037~f043）');
}

export default { register, ensureContractDomain, ensureContractBoardSeed };
