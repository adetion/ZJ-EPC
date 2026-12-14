/* 中建数智移动端 · 数据中台（项目中心化，覆盖驾驶舱与项目管理） */
import { reactive } from 'vue';
import seedData from '../data/seed.json';
import { APP_CONFIG, APP_MODE } from '../utils/mode';
import { today, addDays, daysBetween, date } from '../utils/format';

const KEY = 'zj.mobile.db.' + APP_MODE + '.v1';
const clone = (v) => JSON.parse(JSON.stringify(v));

function normalizeLinks(db) {
  // 项目↔合同关联归一化：历史种子中部分合同 projectId 为空，按项目合同字段/名称/客户回填
  const projects = db.projects || [];
  (db.contracts || []).forEach(c => {
    if (c.projectId) return;
    let p = projects.find(x => x.contractId && x.contractId === c.id);
    if (!p && c.contractName) p = projects.find(x => x.name === c.contractName || c.contractName === x.name);
    if (!p && c.projectName) p = projects.find(x => x.name === c.projectName);
    if (!p) p = projects.find(x => (x.contractName && c.name && c.name.indexOf(x.contractName) >= 0) || (x.short && c.name && c.name.indexOf(x.short) >= 0));
    if (!p) p = projects.find(x => (x.customer === c.customerName || x.customer === c.customer) && Math.abs((x.amount || 0) - (c.amount || 0)) < Math.max(200000, (x.amount || 0) * 0.35));
    if (p) { c.projectId = p.id; c.projectName = p.name; }
  });
  // 项目金额兜底：合同合计小于项目金额时仍以项目金额为准
  projects.forEach(p => {
    const cs = (db.contracts || []).filter(c => c.projectId === p.id);
    if (cs.length && !p.amount) p.amount = cs.reduce((s, c) => s + (c.amount || 0), 0);
    const pays = (db.payments || []).filter(pay => (p.type === '收款' || !p.type) && cs.some(c => c.id === pay.contractId));
    const invs = (db.invoices || []).filter(inv => cs.some(c => c.id === inv.contractId));
    if (pays.length) p._paySum = pays.reduce((s, x) => s + (x.amount || 0), 0);
    if (invs.length) p._invSum = invs.reduce((s, x) => s + (x.amount || 0), 0);
  });
}

function loadDB() {
  let db = clone(seedData);
  try {
    const raw = uni.getStorageSync(KEY);
    if (raw && typeof raw === 'object') {
      db = { ...db, ...raw };
      if (db.meta && raw.meta) db.meta = raw.meta;
    }
  } catch (e) {}
  // 保证关键集合存在
  ['projects', 'approvals', 'projectRisks', 'projectIssues', 'projectDocs', 'projectWeekly', 'projectBudgets', 'projectCosts', 'contracts', 'payments', 'invoices', 'notices', 'employees', 'projectTravels', 'projectSettlements', 'projectStages', 'projectComms', 'projectFeeds', 'attendance', 'performance', 'training', 'tickets', 'meetings', 'knowledgeDocs'].forEach(k => {
    if (!Array.isArray(db[k])) db[k] = [];
  });
  normalizeLinks(db);
  return db;
}

export const store = reactive({
  mode: APP_CONFIG.mode,
  config: APP_CONFIG,
  user: { ...APP_CONFIG.user },
  db: loadDB(),
  ui: { tab: '', activeProject: null, loading: false },
  version: '2026.11'
});

export function saveDB() {
  try { uni.setStorageSync(KEY, store.db); } catch (e) { console.warn('persist error', e); }
}
export function resetDB() {
  store.db = clone(seedData);
  saveDB();
}
export const isLead = () => store.mode === 'lead';
export const isPM = () => store.mode === 'pm';
export const me = () => store.user.name;

/* ---------------- 项目 ---------------- */
export function projects() {
  return (store.db.projects || []).slice().sort((a, b) => String(b.start || '').localeCompare(String(a.start || '')));
}
export function projectById(id) { return (store.db.projects || []).find(p => p.id === id); }
export function projectPhases(p) { return (p.phases || []).slice().sort((a, b) => a.order - b.order); }
export function projectTasks(p) {
  if (!p) return [];
  const tasks = (p.tasks || []).map(t => ({ ...t, type: 'task' }));
  const ms = (p.milestones || []).map(m => ({ id: m.id, name: m.name, type: 'milestone', start: m.date, end: m.date, date: m.date, progress: m.status === '已完成' ? 100 : 0, status: m.status || '未开始', owner: m.owner || p.manager, phaseId: (taskPhaseId(p, m) || '') }));
  return tasks.concat(ms);
}
function taskPhaseId(p, item) {
  const phases = projectPhases(p);
  if (!phases.length) return '';
  const d = item.start || item.date;
  const ph = phases.find(x => d >= x.start && d <= x.end) || phases[Math.min(phases.length - 1, Math.floor((phases.length - 1) / 2))];
  return ph ? ph.id : '';
}
export function projectContracts(p) {
  if (!p) return [];
  return (store.db.contracts || []).filter(c => c.projectId === p.id || (c.projectName && c.projectName === p.name) || (!c.projectId && p.name && (c.name || '').indexOf(p.short || '') >= 0));
}
export function projectPayments(p) {
  const contractIds = projectContracts(p).map(c => c.id);
  return (store.db.payments || []).filter(x => contractIds.includes(x.contractId));
}
export function projectInvoices(p) {
  const contractIds = projectContracts(p).map(c => c.id);
  return (store.db.invoices || []).filter(x => contractIds.includes(x.contractId));
}
export function projectTasksFlat(p) { return projectTasks(p); }
export function projectOverdueTasks(p) {
  return projectTasks(p).filter(t => t.type === 'task' && t.status !== '已完成' && t.end && t.end < today());
}
export function projectRisks(p) { return (store.db.projectRisks || []).filter(r => r.projectId === p.id); }
export function projectIssues(p) { return (store.db.projectIssues || []).filter(r => r.projectId === p.id); }
export function projectDocs(p) { return (store.db.projectDocs || []).filter(x => x.projectId === p.id); }
export function projectWeekly(p) { return (store.db.projectWeekly || []).filter(x => x.projectId === p.id); }
export function projectBudgets(p) { return (store.db.projectBudgets || []).filter(x => x.projectId === p.id); }
export function projectCosts(p) { return (store.db.projectCosts || []).filter(x => x.projectId === p.id); }
export function projectStages(p) { return (store.db.projectStages || []).filter(x => x.projectId === p.id).sort((a, b) => a.order - b.order); }
export function projectComms(p) { return (store.db.projectComms || []).filter(x => x.projectId === p.id); }
export function projectFeeds(p) { return (store.db.projectFeeds || []).filter(x => x.projectId === p.id); }
export function projectTravels(p) { return (store.db.projectTravels || []).filter(x => x.projectId === p.id); }
export function projectSettlements(p) { return (store.db.projectSettlements || []).filter(x => x.projectId === p.id); }
export function projectShares(p) { return (store.db.projectShares || []).filter(x => x.projectId === p.id); }
export function projectApprovals(p) { return (store.db.approvals || []).filter(a => a.projectId === p.id); }
export function projectMembers(p) {
  const names = new Set(p.members || []);
  (store.db.employees || []).forEach(e => { if (e.dept === '项目管理部' && names.size < 8) names.add(e.name); });
  return [...names].map(n => { const emp = (store.db.employees || []).find(e => e.name === n); return { name: n, dept: emp ? emp.dept : '项目管理部', role: n === p.manager ? '项目经理' : (emp ? emp.post : '项目成员'), phone: emp ? emp.phone : '' }; });
}

/* ---------------- 经营指标 ---------------- */
export function projectStats(p) {
  const contracts = projectContracts(p);
  const payments = projectPayments(p);
  const invoices = projectInvoices(p);
  const costs = projectCosts(p);
  const receivedPay = payments.filter(x => x.type === '收款' || !x.type).reduce((s, x) => s + (x.amount || 0), 0);
  const received = Math.max(receivedPay, Number(p.received || 0), Number(p._paySum || 0));
  const paid = payments.filter(x => x.type === '付款').reduce((s, x) => s + (x.amount || 0), 0);
  const invoiced = Math.max(invoices.reduce((s, x) => s + (x.amount || 0), 0), Number(p.invoiced || 0), Number(p._invSum || 0));
  const cost = costs.reduce((s, x) => s + (x.amount || 0), 0) || (p.cost || p.baseCost || 0);
  const amount = p.amount || contracts.reduce((s, c) => s + (c.amount || 0), 0);
  const riskList = projectRisks(p); const issueList = projectIssues(p);
  const overdue = projectOverdueTasks(p);
  const approvals = projectApprovals(p).filter(a => a.status === 'pending');
  return {
    amount, received, invoiced, cost, paid, budget: p.budget || 0, profit: amount - cost,
    receivedRate: amount ? Math.min(100, received / amount * 100) : 0,
    invoicedRate: amount ? Math.min(100, invoiced / amount * 100) : 0,
    costRate: amount ? Math.min(100, cost / amount * 100) : 0,
    riskCount: riskList.filter(x => x.status !== '已关闭' && x.status !== '已缓解').length,
    issueCount: issueList.filter(x => x.status !== '已解决').length,
    pendingApprovals: approvals.length,
    overdueTasks: overdue.length,
    contractCount: contracts.length,
    taskTotal: (p.tasks || []).length,
    taskDone: (p.tasks || []).filter(t => t.status === '已完成').length,
    health: (riskList.some(x => x.level === '高') || overdue.length >= 3) ? '风险' : (riskList.length || issueList.length || overdue.length) ? '关注' : '健康',
    contractList: contracts, paymentList: payments, invoiceList: invoices, costList: costs, riskList, issueList, overdue
  };
}

export function leadStats() {
  const list = projects();
  const allStats = list.map(p => ({ p, s: projectStats(p) }));
  const amount = allStats.reduce((s, x) => s + x.s.amount, 0);
  const received = allStats.reduce((s, x) => s + x.s.received, 0);
  const cost = allStats.reduce((s, x) => s + x.s.cost, 0);
  const invoiced = allStats.reduce((s, x) => s + x.s.invoiced, 0);
  const riskProjects = allStats.filter(x => x.s.health === '风险' || x.s.riskCount > 0).length;
  const delayProjects = allStats.filter(x => x.s.overdueTasks > 0 || x.p.status === '延期').length;
  const approvalList = approvals('pending');
  // 月度签约/回款趋势（取合同签订与收款日期）
  const months = [];
  for (let i = 5; i >= 0; i--) { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i); months.push(d.toISOString().slice(0, 7)); }
  const signTrend = months.map(m => (store.db.contracts || []).filter(c => String(c.signDate || '').slice(0, 7) === m).reduce((s, c) => s + (c.amount || 0), 0));
  const payTrend = months.map(m => (store.db.payments || []).filter(x => String(x.date || '').slice(0, 7) === m && (x.type === '收款' || !x.type)).reduce((s, x) => s + (x.amount || 0), 0));
  const healthDist = ['健康', '关注', '风险'].map(h => ({ name: h, value: allStats.filter(x => x.s.health === h).length }));
  const catMap = {};
  list.forEach(p => { const c = p.type || '其他'; catMap[c] = (catMap[c] || 0) + (p.amount || 0); });
  return {
    projects: list, allStats, amount, received, cost, invoiced, profit: amount - cost,
    receivedRate: amount ? received / amount * 100 : 0,
    riskProjects, delayProjects, pendingApprovals: approvalList.length, approvalList,
    months, signTrend, payTrend, healthDist,
    categories: Object.entries(catMap).map(([name, value]) => ({ name, value })),
    topProjects: allStats.slice().sort((a, b) => b.s.amount - a.s.amount).slice(0, 5),
    riskProjectsList: allStats.filter(x => x.s.health !== '健康').slice(0, 6),
    myApprovals: approvalList.filter(a => a.applicant !== me()).slice(0, 3)
  };
}

export function pmHomeStats() {
  const myProjects = projects();
  const myTasks = allMyTasks();
  const pending = approvals('pending');
  const riskList = alerts();
  const taskDone = myTasks.filter(t => t.status === '已完成').length;
  const feeds = [];
  myProjects.forEach(p => projectFeeds(p).slice(0, 2).forEach(f => feeds.push({ ...f, projectName: p.name, projectId: p.id })));
  feeds.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  return {
    myProjects: myProjects.length, activeProjects: myProjects.filter(p => p.status !== '已结项' && p.status !== '已完成').length,
    myTasks: myTasks.length, taskDone, taskRate: myTasks.length ? taskDone / myTasks.length * 100 : 0,
    pendingApprovals: pending.length, alertCount: riskList.length,
    approvals: pending.slice(0, 3), tasks: myTasks.filter(t => t.status !== '已完成').slice(0, 4),
    feeds: feeds.slice(0, 5), alerts: riskList.slice(0, 4)
  };
}

/* ---------------- 任务 ---------------- */
export function allMyTasks() {
  const out = [];
  projects().forEach(p => {
    (p.tasks || []).forEach(t => {
      out.push({ ...t, type: 'task', projectId: p.id, projectName: p.name, projectShort: p.short, customer: p.customer, phaseName: (projectPhases(p).find(ph => ph.id === t.phaseId) || {}).name });
    });
  });
  return out.sort((a, b) => String(a.end).localeCompare(String(b.end)));
}
export function myTasksToday() { const t = today(); return allMyTasks().filter(x => x.end === t && x.status !== '已完成'); }
export function updateTask(projectId, taskId, patch) {
  const p = projectById(projectId); if (!p) return false;
  const t = (p.tasks || []).find(x => x.id === taskId);
  if (t) Object.assign(t, patch);
  recalcProgress(p);
  saveDB();
  return true;
}
export function updateMilestone(projectId, milestoneId, patch) {
  const p = projectById(projectId); if (!p) return false;
  const m = (p.milestones || []).find(x => x.id === milestoneId);
  if (m) Object.assign(m, patch);
  saveDB(); return true;
}
export function addTask(projectId, task) {
  const p = projectById(projectId); if (!p) return null;
  const id = 'tk_' + p.id + '_' + Date.now();
  const item = { id, name: task.name || '新任务', owner: task.owner || me(), start: task.start || today(), end: task.end || addDays(task.start || today(), 3), progress: task.progress || 0, status: task.status || '未开始', priority: task.priority || '中', phaseId: task.phaseId || (projectPhases(p)[0] || {}).id || '', deps: task.deps || [], type: 'task' };
  p.tasks = p.tasks || []; p.tasks.push(item);
  recalcProgress(p); saveDB(); return item;
}
export function removeTask(projectId, taskId) {
  const p = projectById(projectId); if (!p) return;
  p.tasks = (p.tasks || []).filter(t => t.id !== taskId);
  recalcProgress(p); saveDB();
}
export function addMilestone(projectId, { name, date: d }) {
  const p = projectById(projectId); if (!p) return null;
  const m = { id: 'ms_' + p.id + '_' + Date.now(), name: name || '新里程碑', date: d || today(), status: '未开始', owner: me() };
  p.milestones = p.milestones || []; p.milestones.push(m); saveDB(); return m;
}
export function recalcProgress(p) {
  const tasks = (p.tasks || []);
  if (!tasks.length) return;
  let totalW = 0, done = 0;
  tasks.forEach(t => { const w = Math.max(1, daysBetween(t.start, t.end) + 1); totalW += w; done += w * (Number(t.progress) || (t.status === '已完成' ? 100 : 0)); });
  p.progress = Math.round(done / totalW);
}
export function updateProject(projectId, patch) {
  const p = projectById(projectId); if (!p) return false;
  Object.assign(p, patch); saveDB(); return true;
}
export function setProjectProgress(projectId, progress) {
  const p = projectById(projectId); if (!p) return false;
  p.progress = Math.max(0, Math.min(100, progress)); saveDB(); return true;
}

/* ---------------- 审批 ---------------- */
export function approvals(status) { return (store.db.approvals || []).filter(a => !status || a.status === status).slice().sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))); }
export function approvalById(id) { return (store.db.approvals || []).find(a => a.id === id); }
export function approve(id, opinion = '同意', action = 'approve') {
  const a = approvalById(id); if (!a) return false;
  a.status = action === 'reject' ? 'rejected' : 'approved';
  a.opinion = opinion; a.approvedAt = today(); a.approvedBy = me();
  a.history = a.history || []; a.history.push({ node: a.node, user: me(), time: today(), action: action === 'reject' ? '驳回' : '同意', opinion });
  // 业务回写
  const p = projectById(a.projectId);
  if (p) {
    if (action !== 'reject') {
      if (a.flowKey === 'f007' && p.status !== '已结项') { p.status = '进行中'; p.stage = '项目立项'; }
      if (a.flowKey === 'f008' && a.type.includes('验收')) { p.progress = 100; p.status = '已结项'; p.stage = '项目结项'; p.acceptance = { status: '已验收', date: today() }; }
      if (a.flowKey === 'f051') { p.planStatus = '已确认'; }
      if (a.flowKey === 'f052') { store.db.projectRisks.push({ id: 'prk_m_' + Date.now(), projectId: p.id, projectName: p.name, title: '审批确认风险项', level: '中', status: '跟进中', owner: me(), createdAt: today(), mitigation: '已审批，安排跟进。' }); }
    } else if (a.flowKey === 'f007') { p.status = '草稿'; }
    saveDB();
  }
  store.db.notices = store.db.notices || [];
  store.db.notices.unshift({ id: 'N' + Date.now(), type: '审批', title: a.title, detail: `${me()} ${action === 'reject' ? '驳回' : '同意'}：${a.type}`, link: '/pages/lead/approvals/index', to: me(), time: today(), read: false });
  saveDB();
  return true;
}
export function batchApprove(ids) { ids.forEach(id => approve(id, '批量同意')); }

/* ---------------- 预警 / 通知 ---------------- */
export function alerts() {
  const out = [];
  const t = today();
  projects().forEach(p => {
    projectRisks(p).forEach(r => { if (r.status !== '已关闭' && r.status !== '已缓解') out.push({ id: r.id, level: r.level === '高' ? '高' : (r.level === '中' ? '中' : '低'), type: '风险', title: r.title, desc: `${p.short || p.name} · ${r.impact || '项目风险'}`, projectId: p.id, projectName: p.name, date: r.createdAt, status: r.status, owner: r.owner }); });
    projectIssues(p).forEach(r => { if (r.status !== '已解决') out.push({ id: r.id, level: r.level === '高' ? '高' : '中', type: '问题', title: r.title, desc: `${p.short || p.name} · ${r.owner || '待分配'}`, projectId: p.id, projectName: p.name, date: r.createdAt, status: r.status, owner: r.owner }); });
    projectOverdueTasks(p).slice(0, 2).forEach(t => out.push({ id: 'ov_' + t.id, level: '中', type: '任务超期', title: t.name, desc: `${p.short || p.name} · 截止 ${date(t.end)}`, projectId: p.id, projectName: p.name, date: t.end, status: '未完成', owner: t.owner }));
    const stats = projectStats(p);
    if (stats.receivedRate + 25 < p.progress && stats.amount > 1000000) out.push({ id: 'pay_' + p.id, level: '高', type: '回款滞后', title: '回款进度落后于项目进度', desc: `${p.short || p.name} · 回款率 ${Math.round(stats.receivedRate)}%`, projectId: p.id, projectName: p.name, date: t, status: '跟进中', owner: p.manager });
  });
  approvals('pending').forEach(a => { if (a.dueAt && a.dueAt <= addDays(t, 1)) out.push({ id: 'ap_' + a.id, level: '中', type: '审批超时', title: a.title, desc: `${a.type} · ${a.node}`, projectId: a.projectId, projectName: a.projectName, date: a.dueAt, status: '待处理', owner: a.applicant, approvalId: a.id }); });
  const order = { '高': 0, '中': 1, '低': 2 };
  return out.sort((a, b) => (order[a.level] - order[b.level]) || String(b.date).localeCompare(String(a.date)));
}
export function myNotices() {
  return (store.db.notices || []).filter(n => !n.to || n.to === me()).slice().sort((a, b) => String(b.time).localeCompare(String(a.time)));
}
export function unreadCount() { return myNotices().filter(n => !n.read).length; }
export function readNotice(id) { const n = (store.db.notices || []).find(x => x.id === id); if (n) { n.read = true; saveDB(); } }
export function readAllNotices() { myNotices().forEach(n => n.read = true); saveDB(); }

/* ---------------- 人效 / 组织 ---------------- */
export function hrMetrics() {
  const emps = store.db.employees || [];
  const onJob = emps.filter(e => e.status === '在职');
  const deptMap = {};
  onJob.forEach(e => { deptMap[e.dept] = (deptMap[e.dept] || 0) + 1; });
  const perf = (store.db.performance || []).filter(x => x.status === '已评分');
  return {
    total: onJob.length,
    depts: Object.entries(deptMap).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value).slice(0, 8),
    avgPerf: perf.length ? (perf.reduce((s, x) => s + (Number(x.finalScore ?? x.score) || 0), 0) / perf.length).toFixed(1) : '--',
    contractsDue: onJob.filter(e => e.contractEnd && e.contractEnd <= addDays(today(), 90)).length,
    myTeam: onJob.filter(e => e.dept === '项目管理部').slice(0, 10)
  };
}


/* ---------------- 项目业务明细操作（移动端快捷操作） ---------------- */
function uid(prefix) { return prefix + '_m_' + Date.now(); }
export function addRisk(projectId, payload = {}) {
  const p = projectById(projectId);
  const rec = { id: uid('risk'), projectId, projectName: p ? p.name : '', title: payload.title || '新风险项', level: payload.level || '中', probability: payload.probability || 50, impact: payload.impact || '进度', status: '跟进中', owner: payload.owner || me(), createdAt: today(), mitigation: payload.mitigation || '待制定应对措施' };
  store.db.projectRisks.push(rec); saveDB(); return rec;
}
export function updateRisk(id, patch = {}) {
  const r = store.db.projectRisks.find(x => x.id === id); if (!r) return false; Object.assign(r, patch); saveDB(); return true;
}
export function addIssue(projectId, payload = {}) {
  const p = projectById(projectId);
  const rec = { id: uid('issue'), projectId, projectName: p ? p.name : '', title: payload.title || '新问题', level: payload.level || '中', owner: payload.owner || me(), status: '待处理', createdAt: today(), dueDate: payload.dueDate || addDays(today(), 7), description: payload.description || '' };
  store.db.projectIssues.push(rec); saveDB(); return rec;
}
export function updateIssue(id, patch = {}) {
  const r = store.db.projectIssues.find(x => x.id === id); if (!r) return false; Object.assign(r, patch); saveDB(); return true;
}
export function addDoc(projectId, payload = {}) {
  const p = projectById(projectId);
  const rec = { id: uid('doc'), projectId, projectName: p ? p.name : '', name: payload.name || '新文档.pdf', category: payload.category || '过程文档', uploader: me(), size: payload.size || '1.2 MB', uploadDate: today(), downloads: 0, status: '已上传', folder: payload.folder || '项目文档' };
  store.db.projectDocs.push(rec); saveDB(); return rec;
}
export function addWeekly(projectId, payload = {}) {
  const p = projectById(projectId);
  const rec = { id: uid('weekly'), projectId, projectName: p ? p.name : '', week: payload.week || ('周报 ' + today()), author: me(), progress: payload.progress != null ? payload.progress : (p ? p.progress : 0), thisWeek: payload.thisWeek || '本周项目按计划推进。', nextWeek: payload.nextWeek || '按计划推进下一阶段工作。', issues: payload.issues || '', status: '待提交', createdAt: today() };
  store.db.projectWeekly.push(rec); saveDB(); return rec;
}
export function addComm(projectId, payload = {}) {
  const p = projectById(projectId);
  const rec = { id: uid('comm'), projectId, projectName: p ? p.name : '', type: payload.type || '沟通', title: payload.title || '项目沟通记录', content: payload.content || '', customer: p ? p.customer : '', contact: payload.contact || '', date: today(), user: me(), nextAction: payload.nextAction || '' };
  store.db.projectComms.push(rec); saveDB(); return rec;
}
export function addFeed(projectId, content) {
  const rec = { id: uid('feed'), projectId, type: '动态', user: me(), content, createdAt: today(), replies: [] };
  store.db.projectFeeds.push(rec); saveDB(); return rec;
}
export function addBudget(projectId, payload = {}) {
  const p = projectById(projectId);
  const rec = { id: uid('budget'), projectId, projectName: p ? p.name : '', subject: payload.subject || '新增预算科目', types: payload.types || ['其他'], budget: Number(payload.budget) || 0, remark: payload.remark || '', createdAt: today() };
  store.db.projectBudgets.push(rec); saveDB(); return rec;
}
export function addCost(projectId, payload = {}) {
  const p = projectById(projectId);
  const rec = { id: uid('cost'), projectId, projectName: p ? p.name : '', type: payload.type || '其他', title: payload.title || '新增成本', amount: Number(payload.amount) || 0, date: today(), owner: me(), source: '移动端登记', remark: payload.remark || '' };
  store.db.projectCosts.push(rec); saveDB(); return rec;
}
export function updateAcceptance(projectId, patch = {}) {
  const p = projectById(projectId); if (!p) return false;
  p.acceptance = Object.assign({ status: '待验收', date: null, files: [] }, p.acceptance || {}, patch);
  if (patch.status === '已验收') { p.progress = 100; p.status = '已结项'; p.stage = '项目结项'; }
  saveDB(); return true;
}
export function addMember(projectId, name) {
  const p = projectById(projectId); if (!p) return false;
  p.members = Array.from(new Set([...(p.members || []), name])); saveDB(); return true;
}
export function removeMember(projectId, name) {
  const p = projectById(projectId); if (!p) return false;
  p.members = (p.members || []).filter(n => n !== name); saveDB(); return true;
}
export function addProjectShare(projectId, payload = {}) {
  const p = projectById(projectId);
  const rec = { id: uid('share'), projectId, projectName: p ? p.name : '', targetType: payload.targetType || '人员', targetName: payload.targetName || '', permission: payload.permission || '查看', createdAt: today() };
  store.db.projectShares.push(rec); saveDB(); return rec;
}

/* ---------------- 搜索 ---------------- */
export function searchAll(q) {
  if (!q) return [];
  const kw = String(q).toLowerCase();
  const hit = (s) => String(s || '').toLowerCase().indexOf(kw) >= 0;
  const out = [];
  projects().forEach(p => { if (hit(p.name) || hit(p.customer) || hit(p.code)) out.push({ type: '项目', title: p.name, desc: p.customer + ' · ' + (p.status || ''), projectId: p.id }); });
  allMyTasks().forEach(t => { if (hit(t.name) || hit(t.projectName)) out.push({ type: '任务', title: t.name, desc: t.projectName + ' · ' + (t.owner || ''), projectId: t.projectId }); });
  approvals().forEach(a => { if (hit(a.title) || hit(a.type)) out.push({ type: '审批', title: a.title, desc: a.type + ' · ' + (a.applicant || ''), approvalId: a.id }); });
  (store.db.contracts || []).forEach(c => { if (hit(c.name) || hit(c.customerName)) out.push({ type: '合同', title: c.name, desc: c.customerName + ' · ' + (c.status || ''), projectId: (projects().find(p => p.name === c.projectName) || {}).id }); });
  return out.slice(0, 30);
}

export function toast(msg, icon = 'none') { uni.showToast({ title: msg, icon, duration: 1800 }); }
export function navigate(url) { uni.navigateTo({ url, fail: () => uni.reLaunch({ url }) }); }
export function switchTab(url) { uni.reLaunch({ url }); }
