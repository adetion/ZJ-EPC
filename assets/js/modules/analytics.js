/* ============================================================
   中建数智平台 · 报表/分析指标计算模块（insights）
   所有指标均由业务中台 Biz 实时聚合，页面不得硬编码业务数字
   ============================================================ */
import { Biz } from '../core/biz.js';
import { navigate } from '../core/router.js';
import * as UI from '../core/ui.js';

/* ==================== 基础工具 ==================== */
export const DAY = 86400000;
export const num = (v) => { const n = Number(v); return isNaN(n) ? 0 : n; };
const A_num = num;
export const round = (v, d = 1) => Math.round(num(v) * Math.pow(10, d)) / Math.pow(10, d);
export const pct = (a, b, d = 1) => (num(b) ? round(num(a) / num(b) * 100, d) : 0);
export const fmt = (v, d = 0) => num(v).toLocaleString('zh-CN', { minimumFractionDigits: d, maximumFractionDigits: d });
export const fmtWan = (v, d = 2) => fmt(num(v) / 10000, d);
export const fmtMoney = (v) => fmt(v, 2);
export const clamp = (v, min = 0, max = 100) => Math.max(min, Math.min(max, num(v)));
export const sum = (rows, fn = (r) => r) => rows.reduce((s, r) => s + num(fn(r)), 0);
export const groupBy = (rows, fn) => { const m = new Map(); rows.forEach(r => { const k = fn(r); if (!m.has(k)) m.set(k, []); m.get(k).push(r); }); return m; };
export const uniq = (arr) => [...new Set(arr.filter(v => v != null && v !== ''))];
export const avatarText = (n) => Biz.userName(n);

export function toDate(v) {
  if (!v) return null;
  if (v instanceof Date) return isNaN(v.getTime()) ? null : v;
  const s = String(v);
  const d = new Date(s.includes('T') ? s : s.replace(/-/g, '/'));
  return isNaN(d.getTime()) ? null : d;
}
export function startOfDay(d) { const x = toDate(d) || new Date(); return new Date(x.getFullYear(), x.getMonth(), x.getDate()); }
export function addDays(d, n) { const x = startOfDay(d); return new Date(x.getFullYear(), x.getMonth(), x.getDate() + n); }
export function todayStr() { const d = new Date(); const p = (x) => String(x).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; }
export function monthKey(v) { const d = toDate(v); return d ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}` : ''; }
export function mmdd(d) { const x = toDate(d); return x ? `${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}` : ''; }
export function daysAgo(v) { const d = toDate(v); return d ? Math.max(0, Math.round((startOfDay(new Date()) - startOfDay(d)) / DAY)) : null; }
export function daysBetween(a, b) { const x = toDate(a), y = toDate(b); return x && y ? Math.round((y - x) / DAY) : 0; }
export function dateOnly(v) { const d = toDate(v); if (!d) return '--'; const p = (x) => String(x).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; }
export function fmtDateTime(v) { const d = toDate(v); if (!d) return '--'; const p = (x) => String(x).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`; }
export function fmtDateShort(v) { return fmtDateTime(v).slice(5); }
export function shortTime(v) { const d = toDate(v); if (!d) return '--'; const p = (x) => String(x).padStart(2, '0'); return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`; }

/* ==================== 数据集合（每次实时读取 Biz） ==================== */
export const customers = () => (Biz.db.customers || []);
export const opportunities = () => (Biz.db.opportunities || []);
export const quotes = () => (Biz.db.quotes || []);
export const contracts = () => (Biz.db.contracts || []);
export const projects = () => (Biz.db.projects || []);
export const suppliers = () => (Biz.db.suppliers || []);
export const purchaseRequests = () => (Biz.db.purchaseRequests || []);
export const purchaseOrders = () => (Biz.db.purchaseOrders || []);
export const expenseClaims = () => (Biz.db.expenseClaims || []);
export const budgets = () => (Biz.db.budgets || []);
export const invoices = () => (Biz.db.invoices || []);
export const payments = () => (Biz.db.payments || []);
export const tickets = () => (Biz.db.tickets || []);
export const employees = () => (Biz.db.employees || []);
export const attendance = () => (Biz.db.attendance || []);
export const performance = () => (Biz.db.performance || []);
export const jobs = () => (Biz.db.jobs || []);
export const resumes = () => (Biz.db.resumes || []);
export const knowledgeDocs = () => (Biz.db.knowledgeDocs || []);
export const instances = () => ((Biz.db.workflow && Biz.db.workflow.instances) || []);
export const tasks = () => ((Biz.db.workflow && Biz.db.workflow.tasks) || []);
export const flowDefs = () => ((Biz.db.workflow && Biz.db.workflow.defs) || []);
export const reportRows = () => (Biz.db.reports || []);
export const projectTasks = () => projects().flatMap(p => (p.tasks || []).map(t => ({ ...t, projectId: p.id, projectName: p.name })));
export const currentUser = () => Biz.currentUser();

export function userName(v) { return Biz.userName(v); }
export function userDept(name) { const key = userName(name); const e = employees().find(x => x.name === key); const c = customers().find(x => x.manager === key || x.owner === key); return (e && e.dept) || (c && c.dept) || '数字化管理部'; }
export function deptOptions() { return uniq(employees().map(e => e.dept).concat(['数字化管理部'])); }
export function ownerOptions() {
  return uniq([...contracts().map(c => c.owner), ...opportunities().map(o => o.owner), ...customers().map(c => c.manager), ...instances().map(i => i.initiator)]).map(n => userName(n)).filter(Boolean);
}
export function customerOptions() { return customers().map(c => ({ value: c.id, label: c.name })); }
export function contractTypeOptions() { return uniq(contracts().map(c => c.type)); }
export function customerById(id) { return customers().find(c => c.id === id) || customers()[0] || null; }
export function contractOwner(contract) { return contract ? userName(contract.owner) : ''; }

/* ==================== 时间范围 / 分桶 ==================== */
export const RANGES = [
  { key: '7d', label: '近7天' }, { key: '30d', label: '近30天' }, { key: '90d', label: '近90天' },
  { key: 'year', label: '本年度' }, { key: 'all', label: '全部' }
];
export function rangeOf(key = '30d') {
  const end = startOfDay(new Date());
  let start = null;
  if (key === '7d') start = addDays(end, -6);
  else if (key === '30d') start = addDays(end, -29);
  else if (key === '90d') start = addDays(end, -89);
  else if (key === 'year') start = new Date(end.getFullYear(), 0, 1);
  return { key, start, end, label: (RANGES.find(r => r.key === key) || {}).label || '全部' };
}
export function inRange(v, range) {
  const r = typeof range === 'string' ? rangeOf(range) : range;
  if (!r || !r.start) return true;
  const d = toDate(v);
  if (!d) return false;
  const day = startOfDay(d).getTime();
  return day >= r.start.getTime() && day <= r.end.getTime();
}
export function rangeOptions() { return RANGES.map(r => ({ value: r.key, label: r.label })); }

const MONTH_LABEL = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'];
export function lastMonths(count = 8, withCurrent = true) {
  const now = new Date();
  const base = new Date(now.getFullYear(), now.getMonth(), 1);
  if (!withCurrent) base.setMonth(base.getMonth() - 1);
  const out = [];
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(base.getFullYear(), base.getMonth() - i, 1);
    out.push({ key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, label: MONTH_LABEL[d.getMonth()], year: d.getFullYear(), month: d.getMonth() + 1 });
  }
  return out;
}
/* 依据时间范围返回分桶（用于趋势图，确保筛选联动） */
export function bucketsOf(rangeKey) {
  const r = rangeOf(rangeKey);
  const out = [];
  if (rangeKey === '7d') {
    for (let i = 6; i >= 0; i--) { const s = addDays(r.end, -i); out.push({ start: s, end: s, label: mmdd(s) }); }
  } else if (rangeKey === '30d') {
    for (let i = 5; i >= 0; i--) { const end = addDays(r.end, -i * 5); const start = addDays(end, -4); out.push({ start, end, label: mmdd(start) }); }
  } else if (rangeKey === '90d') {
    for (let i = 5; i >= 0; i--) { const end = addDays(r.end, -i * 15); const start = addDays(end, -14); out.push({ start, end, label: mmdd(start) }); }
  } else if (rangeKey === 'year') {
    const y = r.end.getFullYear();
    for (let m = 0; m < 12; m++) out.push({ start: new Date(y, m, 1), end: new Date(y, m + 1, 0), label: MONTH_LABEL[m] });
  } else {
    const months = lastMonths(12);
    out.push(...months.map(m => ({ start: new Date(`${m.key}-01`), end: new Date(m.year, m.month, 0), label: m.label })));
  }
  return out;
}
export function bucketIndex(dateVal, buckets) {
  const d = toDate(dateVal);
  if (!d || !buckets.length) return -1;
  const t = startOfDay(d).getTime();
  for (let i = 0; i < buckets.length; i++) {
    const b = buckets[i];
    if (t >= startOfDay(b.start).getTime() && t <= startOfDay(b.end).getTime()) return i;
  }
  return -1;
}
export function seriesByBuckets(buckets, rows, dateFn, valueFn = () => 1) {
  const arr = buckets.map(() => 0);
  rows.forEach(r => { const i = bucketIndex(dateFn(r), buckets); if (i >= 0) arr[i] += num(valueFn(r)); });
  return arr;
}
export function groupSum(rows, keyFn, valFn = () => 1) {
  const m = new Map();
  rows.forEach(r => { const k = keyFn(r) || '未分类'; m.set(k, (m.get(k) || 0) + num(valFn(r))); });
  return [...m.entries()].map(([name, value]) => ({ name, value: round(value, 2) })).sort((a, b) => b.value - a.value);
}
export function groupCount(rows, keyFn) { return groupSum(rows, keyFn, () => 1); }

/* ==================== 合同 / 回款 ==================== */
export function filterContracts(f = {}) {
  const range = rangeOf(f.range || 'year');
  return contracts().filter(c => {
    if (!inRange(c.signDate || c.createdAt, range)) return false;
    if (f.type && c.type !== f.type) return false;
    if (f.customerId && c.customerId !== f.customerId) return false;
    if (f.dept && userDept(c.owner) !== f.dept) return false;
    if (f.owner && userName(c.owner) !== userName(f.owner)) return false;
    return true;
  });
}
export function paymentsOf(contractIds, f = {}) {
  const range = rangeOf(f.range || 'year');
  const ids = contractIds ? new Set(contractIds) : null;
  return payments().filter(p => {
    if (p.type !== '收款') return false;
    if (ids && p.contractId && !ids.has(p.contractId)) return false;
    if (!inRange(p.date, range)) return false;
    if (f.customerId && p.customerId !== f.customerId) return false;
    return true;
  });
}
export function contractsReport(f = {}) {
  const range = rangeOf(f.range || 'year');
  const list = filterContracts(f).slice().sort((a, b) => String(b.signDate).localeCompare(String(a.signDate)));
  const ids = list.map(c => c.id);
  const pays = paymentsOf(ids, f);
  const amount = sum(list, c => c.amount);
  const received = sum(pays, p => p.amount);
  const invoiced = sum(list, c => c.invoiced);
  const buckets = bucketsOf(f.range || 'year');
  const trendSign = seriesByBuckets(buckets, list, c => c.signDate, c => c.amount);
  const trendPay = seriesByBuckets(buckets, pays, p => p.date, p => p.amount);
  const byType = groupSum(list, c => c.type, c => c.amount);
  const byStatus = groupCount(list, c => c.status);
  const byCustomer = groupSum(list, c => c.customerName, c => c.amount).slice(0, 8);
  const byOwner = groupSum(list, c => userName(c.owner), c => c.amount);
  const overduePlans = list.flatMap(c => (c.paymentPlan || []).filter(p => p.status !== '已收款' && toDate(p.dueDate) && toDate(p.dueDate) < startOfDay(new Date())).map(p => ({ contract: c, plan: p })));
  return {
    range, list, pays, amount, received, invoiced, collectionRate: pct(received, amount),
    avgAmount: list.length ? amount / list.length : 0,
    activeCount: list.filter(c => c.status === '执行中').length,
    draftCount: list.filter(c => c.status === '草稿' || c.status === '未激活').length,
    finishedCount: list.filter(c => c.status === '已完成' || c.status === '已归档').length,
    overduePlans, riskCount: list.filter(c => (c.riskItems || []).length || c.riskLevel === '中风险' || c.riskLevel === '高风险').length,
    buckets, trendSign, trendPay, byType, byStatus, byCustomer, byOwner,
    pendingInvoice: list.reduce((s, c) => s + Math.max(0, num(c.amount) - num(c.invoiced)), 0)
  };
}

/* ==================== 项目 ==================== */
export function filterProjects(f = {}) {
  const range = rangeOf(f.range || 'year');
  return projects().filter(p => {
    if (f.customerId && p.customerId !== f.customerId) return false;
    if (f.dept && userDept(p.manager) !== f.dept) return false;
    if (f.owner && userName(p.manager) !== userName(f.owner)) return false;
    if (f.range !== 'all' && !inRange(p.start || p.createdAt, range) && !['进行中', '已完成'].includes(p.status)) return false;
    return true;
  });
}
export function projectReport(f = {}) {
  const list = filterProjects(f);
  const amount = sum(list, p => p.amount);
  const received = sum(list, p => p.received);
  const budget = sum(list, p => p.budget);
  const cost = sum(list, p => p.cost);
  const avgProgress = list.length ? list.reduce((s, p) => s + num(p.progress), 0) / list.length : 0;
  const overdueMilestones = [];
  list.forEach(p => (p.milestones || []).forEach(m => {
    if (m.status !== '已完成' && toDate(m.planDate) && toDate(m.planDate) < startOfDay(new Date())) overdueMilestones.push({ project: p, milestone: m });
  }));
  return {
    list, amount, received, budget, cost, avgProgress: round(avgProgress, 1),
    collectionRate: pct(received, amount), costRate: pct(cost, amount),
    activeCount: list.filter(p => p.status === '进行中').length,
    doneCount: list.filter(p => p.status === '已完成').length,
    riskCount: list.filter(p => p.risk).length,
    overdueMilestones,
    byType: groupSum(list, p => p.type || '其他', p => p.amount),
    byTypeCount: groupCount(list, p => p.type || '其他'),
    byStatus: groupCount(list, p => p.status || '进行中'),
    byStage: groupCount(list, p => p.stage || '--'),
    byManager: groupSum(list, p => userName(p.manager), p => p.amount),
    taskStats: (() => {
      const ts = list.flatMap(p => p.tasks || []);
      return { total: ts.length, done: ts.filter(t => t.status === '已完成').length, doing: ts.filter(t => t.status === '进行中').length, due: ts.filter(t => t.status !== '已完成' && toDate(t.due) && toDate(t.due) < startOfDay(new Date())).length };
    })()
  };
}

/* ==================== 采购 ==================== */
export function purchaseReport(f = {}) {
  const range = rangeOf(f.range || 'year');
  const reqs = purchaseRequests().filter(r => inRange(r.createdAt, range) && (!f.dept || r.dept === f.dept) && (!f.owner || userName(r.applicant) === userName(f.owner)));
  const orders = purchaseOrders().filter(o => inRange(o.orderDate || o.createdAt, range) && (!f.dept || userDept(o.buyer) === f.dept));
  const buckets = bucketsOf(f.range || 'year');
  return {
    reqs, orders,
    reqCount: reqs.length, reqAmount: sum(reqs, r => r.amount),
    orderCount: orders.length, orderAmount: sum(orders, o => o.amount),
    receivedCount: orders.filter(o => o.received).length,
    paidCount: orders.filter(o => o.paid).length,
    bySupplier: groupSum(orders, o => o.supplierName, o => o.amount).slice(0, 8),
    byStatus: groupCount(orders, o => o.status),
    byReqStatus: groupCount(reqs, r => r.status),
    byProject: groupSum(orders, o => o.projectName, o => o.amount).slice(0, 8),
    trendOrder: seriesByBuckets(buckets, orders, o => o.orderDate || o.createdAt, o => o.amount),
    trendReq: seriesByBuckets(buckets, reqs, r => r.createdAt, r => r.amount),
    buckets,
    supplierCount: suppliers().length,
    qualifiedSupplier: suppliers().filter(s => s.status === '合格').length,
    avgOrderAmount: orders.length ? sum(orders, o => o.amount) / orders.length : 0
  };
}

/* ==================== 费用报销 ==================== */
export function expenseReport(f = {}) {
  const range = rangeOf(f.range || 'year');
  const list = expenseClaims().filter(e => inRange(e.createdAt, range) && (!f.dept || e.dept === f.dept));
  const buckets = bucketsOf(f.range || 'year');
  const byDept = groupSum(list, e => e.dept, e => e.amount);
  const budgetRows = budgets().map(b => ({ ...b, rate: pct(b.used, b.total) })).sort((a, b) => b.rate - a.rate);
  return {
    list, count: list.length, amount: sum(list, e => e.amount),
    paid: sum(list.filter(e => e.status === '已付款'), e => e.amount),
    paying: sum(list.filter(e => e.status === '审批中'), e => e.amount),
    payingCount: list.filter(e => e.status === '审批中').length,
    paidCount: list.filter(e => e.status === '已付款').length,
    rejectedCount: list.filter(e => e.status === '已驳回').length,
    byType: groupSum(list, e => e.type, e => e.amount),
    byDept, byStatus: groupCount(list, e => e.status),
    trendAmount: seriesByBuckets(buckets, list, e => e.createdAt, e => e.amount),
    buckets, budgets: budgetRows,
    budgetTotal: sum(budgets(), b => b.total), budgetUsed: sum(budgets(), b => b.used),
    budgetRate: pct(sum(budgets(), b => b.used), sum(budgets(), b => b.total))
  };
}

/* ==================== 客户贡献 ==================== */
export function customerReport(f = {}) {
  const range = rangeOf(f.range || 'year');
  const cts = filterContracts({ ...f, range: f.range || 'year' });
  const pays = paymentsOf(null, { ...f, range: f.range || 'year' });
  const opps = opportunities().filter(o => inRange(o.createdAt, range) || inRange(o.lastActivity, range));
  const tks = tickets().filter(t => inRange(t.createdAt, range));
  const rows = customers().filter(c => !f.dept || userDept(c.manager) === f.dept).map(c => {
    const myCts = cts.filter(x => x.customerId === c.id || x.customerName === c.name);
    const myPays = pays.filter(p => p.customerId === c.id || p.customerName === c.name);
    const myOpps = opps.filter(o => o.customerId === c.id || o.customerName === c.name);
    const myTks = tks.filter(t => t.customerId === c.id || t.customerName === c.name);
    return {
      customer: c, name: c.short || c.name, fullName: c.name, level: c.level, industry: c.industry, manager: userName(c.manager),
      contractAmount: sum(myCts, x => x.amount), received: sum(myPays, p => p.amount),
      pipeline: sum(myOpps.filter(o => !['赢单', '输单'].includes(o.stage)), o => o.amount),
      oppCount: myOpps.length, contractCount: myCts.length, ticketCount: myTks.length,
      openTickets: myTks.filter(t => t.status !== '已关闭').length,
      collectionRate: pct(sum(myPays, p => p.amount), sum(myCts, x => x.amount))
    };
  });
  const maxAmt = Math.max(1, ...rows.map(r => r.contractAmount));
  rows.forEach(r => { r.score = round(clamp((r.contractAmount / maxAmt) * 70 + (r.pipeline / maxAmt) * 20 + (r.oppCount ? 10 : 0), 0, 100), 1); });
  rows.sort((a, b) => b.contractAmount - a.contractAmount || b.pipeline - a.pipeline);
  return { rows, totalContract: sum(rows, r => r.contractAmount), totalReceived: sum(rows, r => r.received), totalPipeline: sum(rows, r => r.pipeline), range };
}

/* ==================== 流程效率 ==================== */
export function filterInstances(f = {}) {
  const range = rangeOf(f.range || 'year');
  return instances().filter(i => inRange(i.startedAt || i.createdAt, range));
}
export function flowReport(f = {}) {
  const list = filterInstances(f);
  const ids = new Set(list.map(i => i.id));
  const myTasks = tasks().filter(t => ids.has(t.instanceId));
  const doneTasks = myTasks.filter(t => t.status === 'done');
  const overdueTasks = myTasks.filter(t => t.status === 'pending' && t.dueAt && toDate(t.dueAt) < new Date());
  const completed = list.filter(i => i.completedAt);
  const avgHours = completed.length ? round(completed.reduce((s, i) => s + (toDate(i.completedAt) - toDate(i.startedAt)) / 3600000, 0) / completed.length, 1) : 0;
  const onTime = doneTasks.filter(t => t.doneAt && t.dueAt && toDate(t.doneAt) <= toDate(t.dueAt)).length;
  const byCategory = new Map();
  list.forEach(i => {
    const k = i.category || '其他';
    if (!byCategory.has(k)) byCategory.set(k, { name: k, total: 0, running: 0, done: 0, rejected: 0, hours: [], pending: 0, overdue: 0, tasks: 0 });
    const g = byCategory.get(k);
    g.total++;
    if (i.status === 'running') g.running++;
    if (i.status === 'approved') g.done++;
    if (i.status === 'rejected') g.rejected++;
    if (i.completedAt) g.hours.push((toDate(i.completedAt) - toDate(i.startedAt)) / 3600000);
    const its = myTasks.filter(t => t.instanceId === i.id);
    g.tasks += its.length;
    g.pending += its.filter(t => t.status === 'pending').length;
    g.overdue += its.filter(t => t.status === 'pending' && t.dueAt && toDate(t.dueAt) < new Date()).length;
  });
  const byCategoryRows = [...byCategory.values()].map(g => ({
    ...g, avgHours: g.hours.length ? round(g.hours.reduce((a, b) => a + b, 0) / g.hours.length, 1) : 0,
    timelyRate: g.tasks ? round((1 - g.overdue / Math.max(1, g.tasks)) * 100, 1) : 100
  })).sort((a, b) => b.total - a.total);
  const byFlow = new Map();
  list.forEach(i => {
    const k = i.flowName || i.flowKey;
    if (!byFlow.has(k)) byFlow.set(k, { name: k, category: i.category, owner: (flowDefs().find(d => d.key === i.flowKey) || {}).owner || '--', total: 0, running: 0, done: 0, hours: [], pending: 0, overdue: 0 });
    const g = byFlow.get(k);
    g.total++;
    if (i.status === 'running') g.running++;
    if (i.completedAt) { g.done++; g.hours.push((toDate(i.completedAt) - toDate(i.startedAt)) / 3600000); }
    const its = myTasks.filter(t => t.instanceId === i.id);
    g.pending += its.filter(t => t.status === 'pending').length;
    g.overdue += its.filter(t => t.status === 'pending' && t.dueAt && toDate(t.dueAt) < new Date()).length;
  });
  const flowRows = [...byFlow.values()].map(g => ({ ...g, avgHours: g.hours.length ? round(g.hours.reduce((a, b) => a + b, 0) / g.hours.length, 1) : 0 })).sort((a, b) => b.total - a.total);
  const buckets = bucketsOf(f.range || 'year');
  const trendStart = seriesByBuckets(buckets, list, i => i.startedAt, () => 1);
  const trendDone = seriesByBuckets(buckets, list.filter(i => i.completedAt), i => i.completedAt, () => 1);
  return {
    list, tasks: myTasks, doneTasks, overdueTasks, completed,
    total: list.length, running: list.filter(i => i.status === 'running').length,
    approved: list.filter(i => i.status === 'approved').length,
    rejected: list.filter(i => i.status === 'rejected').length,
    avgHours, onTimeRate: doneTasks.length ? pct(onTime, doneTasks.length) : 0,
    pendingTasks: myTasks.filter(t => t.status === 'pending').length,
    byCategory: byCategoryRows, flowRows, buckets,
    trendStart, trendDone,
    health: round(clamp(100 - (overdueTasks.length * 5) - (list.filter(i => i.status === 'running').length * 1.5), 0, 100), 0),
    automationRate: list.length ? pct(list.filter(i => (i.nodes || []).filter(n => n.type === 'approve').length <= 2).length, list.length) : 0,
    avgNodes: list.length ? round(list.reduce((s, i) => s + (i.nodes || []).filter(n => n.type === 'approve').length, 0) / list.length, 1) : 0
  };
}

/* ==================== 报表种子（Biz.db.reports） ==================== */
export const REPORT_CATALOG = [
  { key: 'contracts', name: '合同签约与回款趋势', category: '合同分析', chart: 'line', desc: '按签订日期统计合同签约额与收款流水，支持按部门/客户/合同类型筛选并下钻合同中心' },
  { key: 'projects', name: '项目经营分析', category: '项目分析', chart: 'bar', desc: '项目金额、进度、成本与回款情况，逾期里程碑实时预警' },
  { key: 'purchase', name: '采购支出分析', category: '采购分析', chart: 'bar', desc: '采购申请与订单支出趋势、供应商分布与到货付款情况' },
  { key: 'expense', name: '费用报销分析', category: '财务分析', chart: 'donut', desc: '费用类型结构、部门报销与预算执行率分析' },
  { key: 'customers', name: '客户贡献排行', category: '客户分析', chart: 'rank', desc: '按合同额、回款额与商机池计算客户贡献度排行' },
  { key: 'flows', name: '流程效率分析', category: '流程分析', chart: 'bar', desc: '流程发起量、办结量、平均处理时长与超期任务分析' },
  { key: 'board', name: '集团经营驾驶舱', category: '经营分析', chart: 'board', desc: '合同、项目、采购、费用、客户、流程六大维度经营看板' }
];
export function ensureSeeds() {
  const db = Biz.db;
  if (!db.meta) db.meta = {};
  const seeds = db.meta.seeds || (db.meta.seeds = []);
  if (seeds.includes('analytics-v3')) return;
  const me = currentUser().name;
  const others = ownerOptions().filter(n => n !== me);
  const existing = new Set(reportRows().map(r => r.key));
  const defs = [];
  /* 基础报表（第一批，保持兼容） */
  REPORT_CATALOG.forEach((r, i) => {
    if (existing.has(r.key)) return;
    const owner = i % 3 === 0 ? me : (others[i % Math.max(1, others.length)] || me);
    defs.push(Biz.create('reports', {
      type: 'definition', key: r.key, name: r.name, category: r.category, chart: r.chart, desc: r.desc,
      owner, favorite: i < 3, views: 18 + i * 13, updatedAt: new Date(Date.now() - i * 3600000).toISOString()
    }));
  });
  /* 第二轮：9 大业务域报表（30 张） */
  DOMAIN_REPORTS.forEach((r, i) => {
    if (existing.has(r.key)) return;
    const owner = i % 4 === 0 ? me : (others[i % Math.max(1, others.length)] || me);
    defs.push(Biz.create('reports', {
      type: 'definition', key: r.key, domain: r.domain, name: r.name, category: r.category, chart: r.chart, desc: r.desc,
      owner, favorite: i < 6, views: 12 + ((i * 7) % 40), updatedAt: new Date(Date.now() - i * 1800000).toISOString()
    }));
  });
  /* 订阅种子（仅在无订阅时创建） */
  if (!reportRows().some(r => r.type === 'subscription') && defs.length) {
    const subDefs = defs.slice(0, 3);
    const freqs = ['每周一 09:00', '每日 08:30', '每月 1 日 09:00'];
    subDefs.forEach((d, i) => {
      Biz.create('reports', {
        type: 'subscription', reportId: d.id, reportKey: d.key, reportName: d.name, category: d.category,
        freq: freqs[i], channel: ['邮件 + 站内信', '邮件', '站内信'][i], receiver: i === 1 ? `${me}、${others[0] || me}` : me,
        status: i === 2 ? '暂停' : '启用'
      });
    });
  }
  /* 设计器示例报表（便于我的报表直接运行） */
  if (!reportRows().some(r => r.type === 'designer')) {
    Biz.create('reports', {
      type: 'designer', key: 'designer_demo_contract', name: '部门合同金额分析', category: '自定义报表', chart: 'bar',
      desc: '按部门汇总合同金额（报表设计器示例）', owner: me, favorite: true, views: 0,
      config: { dataset: 'contracts', dimension: 'dept', metric: 'amount', chart: 'bar', range: 'year', topN: 8 }
    });
  }
  seeds.push('analytics-v1'); seeds.push('analytics-v3');
  Biz.persist();
}
export function reportDefinitions() {
  return reportRows().filter(r => r.type !== 'subscription').sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
}
export function subscriptionRows() {
  return reportRows().filter(r => r.type === 'subscription');
}
export function findReport(id) { return reportRows().find(r => r.id === id); }

/* ==================== 经营看板 ==================== */
export function boardData(f = {}) {
  const ct = contractsReport(f);
  const pj = projectReport(f);
  const pu = purchaseReport(f);
  const ex = expenseReport(f);
  const cu = customerReport(f);
  const fl = flowReport(f);
  const domains = domainAggregates(f);
  const dm = domains.market, ds = domains.sales, dc = domains.contract, dp = domains.purchase;
  const dpj = domains.project, dv = domains.service, dh = domains.hr, df = domains.finance, da = domains.admin;
  return {
    ct, pj, pu, ex, cu, fl, domains,
    buckets: ct.buckets,
    signSeries: ct.trendSign, paySeries: ct.trendPay,
    projectType: pj.byType.slice(0, 7),
    purchaseSeries: pu.trendOrder,
    expenseType: ex.byType.slice(0, 7),
    customerRank: cu.rows.slice(0, 8).map(r => ({ name: r.name, value: r.contractAmount })),
    flowCategory: fl.byCategory.slice(0, 9).map(c => ({ name: c.name, value: c.total })),
    domainKpi: domainKpis(f),
    marketCampaign: dm.campaignRank.slice(0, 6).map(x => ({ name: x.name.length > 8 ? x.name.slice(0, 8) + '…' : x.name, value: round(x.leads, 0), budget: round(x.budget / 10000, 2), cost: round(x.cost / 10000, 2) })),
    projectRisk: dpj.riskByLevel.length ? dpj.riskByLevel : [{ name: '暂无风险', value: 1 }],
    hrFunnel: [['在招岗位', dh.jobOpen], ['简历投递', dh.resumeCount], ['人才池', dh.talentCount], ['已入职', dh.resumeByStatus.filter(x => x.name === '已入职').reduce((s, x) => s + x.value, 0)]].map(([name, value]) => ({ name, value })),
    financeTrend: { in: df.trendIn, out: df.trendOut, labels: df.buckets.map(b => b.label) },
    serviceSatisfaction: dv.satisfaction,
    serviceRenew: groupCount(dv.renewals, r => r.status),
    servicePriority: dv.byPriority,
    adminDoc: da.docByStatus.length ? da.docByStatus : [{ name: '暂无公文', value: 1 }],
    purchaseQuality: dp.checkByResult.length ? dp.checkByResult : [{ name: '暂无质检', value: 1 }],
    kpis: {
      contractAmount: ct.amount, received: ct.received, collectionRate: ct.collectionRate,
      projectAmount: pj.amount, projectProgress: pj.avgProgress,
      purchaseAmount: pu.orderAmount, expenseAmount: ex.amount,
      customerCount: customers().length, runningFlows: fl.running, avgFlowHours: fl.avgHours,
      contractRisk: dc.riskRows.length, marketLeads: dm.leadSize, salesRate: ds.achievementRate,
      purchasePass: dp.passRate, serviceSla: dv.slaResponseRate, hrPending: dh.pendingCount,
      financeNet: df.net, adminPending: da.docPending
    }
  };
}

/* ==================== 销售分析 ==================== */
const STAGE_ORDER = ['初步接触', '需求确认', '方案报价', '商务谈判', '赢单', '输单'];
const STAGE_WEIGHT = { '初步接触': 10, '需求确认': 30, '方案报价': 50, '商务谈判': 70, '赢单': 100, '输单': 0 };
export const SALES_STAGES = STAGE_ORDER;

function wonCycleDays(o) {
  const start = toDate(o.createdAt);
  const end = toDate(o.closedAt || o.lastActivity || o.expectedClose);
  if (!start || !end) return null;
  const d = Math.round((end - start) / DAY);
  return d >= 0 ? d : null;
}
function lossReasonOf(o) {
  if (o.lostReason) return o.lostReason;
  const days = daysAgo(o.lastActivity || o.updatedAt || o.createdAt);
  if (o.competitors) return '竞争对手';
  if (days != null && days > 14) return '商机停滞';
  if (toDate(o.expectedClose) && toDate(o.expectedClose) < startOfDay(new Date())) return '预计成交逾期';
  return '其他原因';
}
function personRawMetrics() {
  const owners = uniq([...contracts().map(c => userName(c.owner)), ...opportunities().map(o => userName(o.owner)), ...customers().map(c => userName(c.manager))]);
  return owners.map(owner => {
    const myCts = contracts().filter(c => userName(c.owner) === owner);
    const myOpps = opportunities().filter(o => userName(o.owner) === owner);
    const myCustomers = customers().filter(c => userName(c.manager) === owner);
    const signed = sum(myCts, c => c.amount);
    const received = sum(payments().filter(p => p.type === '收款' && myCts.some(c => c.id === p.contractId)), p => p.amount);
    const won = myOpps.filter(o => o.stage === '赢单').length;
    const lost = myOpps.filter(o => o.stage === '输单').length;
    const active = myOpps.filter(o => !['赢单', '输单'].includes(o.stage));
    const followCount = (customers().filter(c => userName(c.manager) === owner).flatMap(c => c.followUps || []).length) + myOpps.reduce((s, o) => s + (o.activities || []).length, 0);
    const myTasks = tasks().filter(t => userName(t.assignee) === owner);
    const doneTasks = myTasks.filter(t => t.status === 'done').length;
    return {
      owner, signed, received, contractCount: myCts.length, oppCount: myOpps.length, won, lost, activeCount: active.length,
      pipeline: sum(active, o => o.amount * num(o.probability || STAGE_WEIGHT[o.stage] || 0) / 100),
      customerCount: myCustomers.length, followCount, doneTasks, pendingTasks: myTasks.filter(t => t.status === 'pending').length,
      winRate: won + lost ? pct(won, won + lost) : 0, collectionRate: pct(received, signed)
    };
  });
}
export function personScorecards() {
  const raw = personRawMetrics();
  const dims = {
    customer: Math.max(1, ...raw.map(r => r.customerCount)),
    follow: Math.max(1, ...raw.map(r => r.followCount)),
    win: Math.max(1, ...raw.filter(r => r.won + r.lost).map(r => r.winRate)),
    signed: Math.max(1, ...raw.map(r => r.signed)),
    collect: Math.max(1, ...raw.map(r => r.collectionRate)),
    collab: Math.max(1, ...raw.map(r => r.doneTasks))
  };
  return raw.map(r => {
    const score = {
      customer: round(clamp(r.customerCount / dims.customer * 100), 0),
      follow: round(clamp(r.followCount / dims.follow * 100), 0),
      win: round(clamp(r.winRate / dims.win * 100), 0),
      signed: round(clamp(r.signed / dims.signed * 100), 0),
      collect: round(clamp(r.collectionRate / dims.collect * 100), 0),
      collab: round(clamp(r.doneTasks / dims.collab * 100), 0)
    };
    const pro = round((score.win * 0.4 + score.signed * 0.35 + score.customer * 0.25), 1);
    const diligence = round((score.follow * 0.4 + score.collab * 0.3 + score.collect * 0.3), 1);
    const total = round((pro * 0.55 + diligence * 0.45), 1);
    return { ...r, score, pro, diligence, total };
  }).sort((a, b) => b.total - a.total);
}
export function avgScores(rows) {
  const keys = ['customer', 'follow', 'win', 'signed', 'collect', 'collab'];
  const out = { customer: 0, follow: 0, win: 0, signed: 0, collect: 0, collab: 0, pro: 0, diligence: 0, total: 0 };
  if (!rows.length) return out;
  keys.forEach(k => out[k] = round(rows.reduce((s, r) => s + num(r.score[k]), 0) / rows.length, 0));
  out.pro = round(rows.reduce((s, r) => s + r.pro, 0) / rows.length, 1);
  out.diligence = round(rows.reduce((s, r) => s + r.diligence, 0) / rows.length, 1);
  out.total = round(rows.reduce((s, r) => s + r.total, 0) / rows.length, 1);
  return out;
}
export function salesAnalysis(f = {}) {
  const range = rangeOf(f.range || 'year');
  const owner = f.owner ? userName(f.owner) : '';
  const sc = personScorecards();
  const allOpps = opportunities();
  const scopeOpps = owner ? allOpps.filter(o => userName(o.owner) === owner) : allOpps;
  const oppsInRange = scopeOpps.filter(o => inRange(o.createdAt, range) || inRange(o.lastActivity, range) || inRange(o.expectedClose, range));
  const opps = oppsInRange.length ? oppsInRange : scopeOpps;
  const cts = filterContracts({ ...f, range: f.range || 'year' });
  const ids = cts.map(c => c.id);
  const pays = paymentsOf(ids, { ...f, range: f.range || 'year' });
  const signed = sum(cts, c => c.amount);
  const received = sum(pays, p => p.amount);
  const active = scopeOpps.filter(o => !['赢单', '输单'].includes(o.stage));
  const pipeline = sum(active, o => o.amount * num(o.probability || STAGE_WEIGHT[o.stage] || 0) / 100);
  const won = scopeOpps.filter(o => o.stage === '赢单');
  const lost = opps.filter(o => o.stage === '输单');
  const cycles = won.map(wonCycleDays).filter(d => d != null);
  const avgCycle = cycles.length ? round(cycles.reduce((a, b) => a + b, 0) / cycles.length, 1) : 0;
  const cycleBuckets = [
    { name: '1个月内', value: cycles.filter(d => d <= 30).length },
    { name: '1-3个月', value: cycles.filter(d => d > 30 && d <= 90).length },
    { name: '3-6个月', value: cycles.filter(d => d > 90 && d <= 180).length },
    { name: '6个月以上', value: cycles.filter(d => d > 180).length }
  ];
  const funnel = STAGE_ORDER.slice(0, 5).map(stage => {
    const rows = opps.filter(o => o.stage === stage);
    return { stage, count: rows.length, amount: sum(rows, o => o.amount) };
  });
  const lossMap = new Map();
  const bump = (k) => lossMap.set(k, (lossMap.get(k) || 0) + 1);
  if (lost.length >= 2) {
    lost.forEach(o => bump(lossReasonOf(o)));
  } else {
    /* 无足够输单样本时，按商机风险因子归类（同一商机可命中多个因子） */
    active.forEach(o => {
      const stale = (daysAgo(o.lastActivity || o.updatedAt || o.createdAt) || 0) > 14;
      const overdue = toDate(o.expectedClose) && toDate(o.expectedClose) < startOfDay(new Date());
      if (o.competitors) bump('竞争对手');
      if (stale) bump('商机停滞');
      if (overdue) bump('预计成交逾期');
      if (['初步接触', '需求确认'].includes(o.stage)) bump('需求待确认');
      if (o.stage === '方案报价' && num(o.probability) <= 50) bump('方案竞争力');
    });
    if (!lossMap.size) { lost.forEach(o => bump(lossReasonOf(o))); }
  }
  const lossReasons = [...lossMap.entries()].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
  const sources = groupCount(opps, o => o.source || '未知来源');
  const stageRows = STAGE_ORDER.map(s => ({ stage: s, count: scopeOpps.filter(o => o.stage === s).length, amount: sum(scopeOpps.filter(o => o.stage === s), o => o.amount), probability: STAGE_WEIGHT[s] }));
  const months = lastMonths(8);
  const signGrouped = months.map(m => sum(contracts().filter(c => (!owner || userName(c.owner) === owner) && monthKey(c.signDate) === m.key), c => c.amount));
  const payGrouped = months.map(m => sum(payments().filter(p => p.type === '收款' && monthKey(p.date) === m.key && (!owner || contracts().some(c => c.id === p.contractId && userName(c.owner) === owner))), p => p.amount));
  const thisMonth = monthKey(new Date());
  const prev = new Date(); prev.setMonth(prev.getMonth() - 1); const prevMonth = monthKey(prev);
  const lastYear = new Date(); lastYear.setFullYear(lastYear.getFullYear() - 1); const lastYearMonth = monthKey(lastYear);
  const monthStats = {
    current: sum(contracts().filter(c => (!owner || userName(c.owner) === owner) && monthKey(c.signDate) === thisMonth), c => c.amount),
    prev: sum(contracts().filter(c => (!owner || userName(c.owner) === owner) && monthKey(c.signDate) === prevMonth), c => c.amount),
    lastYear: sum(contracts().filter(c => (!owner || userName(c.owner) === owner) && monthKey(c.signDate) === lastYearMonth), c => c.amount)
  };
  const rankingByContract = sc.slice().sort((a, b) => b.signed - a.signed || b.total - a.total);
  const rankingByReceived = sc.slice().sort((a, b) => b.received - a.received);
  const me = owner || (rankingByContract[0] ? rankingByContract[0].owner : currentUser().name);
  const my = sc.find(r => r.owner === me) || sc[0] || { owner: me, score: {}, pro: 0, diligence: 0, total: 0, signed: 0, received: 0, customerCount: 0, oppCount: 0, won: 0, contractCount: 0 };
  const avg = avgScores(sc);
  const tags = [];
  const sortedBy = (k) => sc.slice().sort((a, b) => A_num(b.score[k]) - A_num(a.score[k]));
  const topIs = (k) => { const top = sortedBy(k)[0]; return top && top.owner === me && A_num(top.score[k]) > 0; };
  if (topIs('signed')) tags.push('合同专家');
  if (topIs('win')) tags.push('销售三冠王');
  if (topIs('customer')) tags.push('客户覆盖王');
  if (topIs('collect')) tags.push('回款管控');
  if (topIs('collab')) tags.push('协作之星');
  if (topIs('follow')) tags.push('勤奋之星');
  const joined = employees().find(e => e.name === me);
  if (joined && joined.joinDate && daysAgo(joined.joinDate) > 3650) tags.push('10年员工');
  if (!tags.length) tags.push('业务骨干');
  if (tags.length < 3) tags.push('团队协作');
  const activeOpps = active.filter(o => !owner || userName(o.owner) === owner);
  const insights = [
    `当前筛选范围内商机 ${opps.length} 个、加权商机池 ${fmtWan(pipeline)} 万元，赢单率 ${pct(won.length, won.length + lost.length)}%`,
    `已完成跟单 ${won.length} 单，平均跟单周期 ${avgCycle || '--'} 天，${cycles.length ? '跟单节奏处于健康区间' : '尚未形成赢单周期样本'}`,
    `合同 ${cts.length} 份、签约额 ${fmtWan(signed)} 万元，收款 ${fmtWan(received)} 万元，回款率 ${pct(received, signed)}%`,
    `跟进行为 ${my.followCount || 0} 次，流程待办 ${my.pendingTasks || 0} 条，已处理流程 ${my.doneTasks || 0} 条`,
    `本月签约 ${fmtWan(monthStats.current)} 万元，上月 ${fmtWan(monthStats.prev)} 万元，去年同期 ${fmtWan(monthStats.lastYear)} 万元`
  ];
  const annualTarget = signed + pipeline;
  return {
    range, owner, opps, scopeOpps, activeOpps, cts, pays, signed, received, collectionRate: pct(received, signed),
    pipeline, avgCycle, cycles, cycleBuckets, funnel, lossReasons, sources, stageRows, wonCount: won.length, lostCount: lost.length,
    winRate: pct(won.length, won.length + lost.length),
    contractCount: cts.length, customerCount: customers().filter(c => !owner || userName(c.manager) === owner).length,
    months, signByMonth: signGrouped, payByMonth: payGrouped, monthStats,
    scores: sc, rankingByContract, rankingByReceived, avgScores: avg, person: my, tags, insights,
    annualTarget, targetRate: pct(signed, annualTarget || signed),
    targetSigned: signed, targetPipeline: pipeline,
    activeCount: activeOpps.length
  };
}

/* ==================== 客户 360 分析 ==================== */
export function customerList() {
  return customers().slice().sort((a, b) => String(a.level).localeCompare(String(b.level)) || String(a.short || a.name).localeCompare(String(b.short || b.name), 'zh'));
}
export function customerInsight(customerId) {
  const list = customers();
  const customer = list.find(c => c.id === customerId) || list[0];
  if (!customer) return null;
  const cid = customer.id, name = customer.name, short = customer.short || name;
  const opps = opportunities().filter(o => o.customerId === cid || o.customerName === name);
  const cts = contracts().filter(c => c.customerId === cid || c.customerName === name);
  const pays = payments().filter(p => p.customerId === cid || p.customerName === name);
  const tks = tickets().filter(t => t.customerId === cid || t.customerName === name);
  const qts = quotes().filter(q => q.customerId === cid || q.customerName === name);
  const prjs = projects().filter(p => p.customerId === cid || p.customer === name);
  const prjIds = new Set(prjs.map(p => p.id));
  const prjTasks = projectTasks().filter(t => prjIds.has(t.projectId));
  const flows = instances().filter(i => (i.title || '').includes(short) || (i.title || '').includes(name));
  const followUps = (customer.followUps || []).map(f => ({ ...f, kind: 'follow' }));
  const activities = opps.flatMap(o => (o.activities || []).map(a => ({ ...a, kind: 'activity', opportunity: o.name })));
  const timeline = [
    ...followUps.map(f => ({ date: f.time || f.date, type: f.type || '跟进', title: f.content || '客户跟进', user: f.user || userName(customer.manager), icon: 'message-square', tone: 'blue' })),
    ...activities.map(a => ({ date: a.time || a.date, type: a.type || '商机活动', title: a.content || '', user: a.user || '', icon: 'target', tone: 'cyan' })),
    ...cts.map(c => ({ date: c.signDate, type: '合同签订', title: c.name, user: userName(c.owner), icon: 'file-pen-line', tone: 'green', amount: c.amount })),
    ...pays.map(p => ({ date: p.date, type: p.type, title: p.contractName || '合同收款', user: '', icon: 'banknote', tone: 'teal', amount: p.amount })),
    ...tks.map(t => ({ date: t.createdAt, type: '服务工单', title: t.title, user: t.assignee, icon: 'headset', tone: t.status === '已关闭' ? 'gray' : 'orange' })),
    ...flows.map(i => ({ date: i.startedAt, type: '流程', title: i.title, user: i.initiator, icon: 'git-branch', tone: 'purple' }))
  ].filter(x => x.date).sort((a, b) => String(toDate(b.date) || 0) - String(toDate(a.date) || 0));
  const contractAmount = sum(cts, c => c.amount);
  const received = sum(cts, c => c.received) || sum(pays.filter(p => p.type === '收款'), p => p.amount);
  const pipeline = sum(opps.filter(o => !['赢单', '输单'].includes(o.stage)), o => o.amount * num(o.probability || STAGE_WEIGHT[o.stage] || 0) / 100);
  const lastDate = timeline[0] ? timeline[0].date : (customer.lastFollowAt || customer.lastContact);
  const lastDays = daysAgo(lastDate);
  const openTickets = tks.filter(t => t.status !== '已关闭');
  const rated = tks.filter(t => t.satisfaction && t.satisfaction.score);
  const satisfaction = rated.length ? round(rated.reduce((s, t) => s + num(t.satisfaction.score), 0) / rated.length, 1) : 0;
  const risks = [];
  cts.forEach(c => {
    (c.paymentPlan || []).forEach(p => {
      if (p.status !== '已收款' && toDate(p.dueDate) && toDate(p.dueDate) < startOfDay(new Date())) risks.push({ level: '高', text: `合同「${c.name}」${p.name} 逾期未收款 ${fmtWan(p.amount - num(p.received))} 万元`, link: '/contracts', type: '回款' });
    });
    (c.riskItems || []).forEach(r => risks.push({ level: r.level || '中', text: `合同「${c.name}」风险：${r.title}`, link: '/contracts', type: '合同' }));
    if (['草稿', '未激活'].includes(c.status) && daysAgo(c.signDate) > 60) risks.push({ level: '中', text: `合同「${c.name}」签署后超过 60 天仍未激活`, link: '/contracts', type: '合同' });
  });
  openTickets.filter(t => t.priority === '高').forEach(t => risks.push({ level: '高', text: `高优先级工单未关闭：${t.title}`, link: '/service/tickets', type: '服务' }));
  if (lastDays != null && lastDays > 7) risks.push({ level: '中', text: `客户已 ${lastDays} 天未联系，存在流失风险`, link: '/crm/customers', type: '跟进' });
  opps.filter(o => !['赢单', '输单'].includes(o.stage) && daysAgo(o.lastActivity || o.updatedAt) > 14).forEach(o => risks.push({ level: '中', text: `商机「${o.name}」超过 14 天未更新`, link: '/crm/opportunities', type: '商机' }));
  const overdueCount = risks.filter(r => r.type === '回款').length;
  const health = round(clamp(100 - (lastDays != null ? Math.min(40, lastDays * 3) : 10) - overdueCount * 8 - openTickets.length * 4 + satisfaction * 4, 0, 100), 0);
  const churnRisk = round(clamp(100 - health + openTickets.length * 3 + (lastDays != null && lastDays > 14 ? 10 : 0), 0, 100), 0);
  const maxAmount = Math.max(1, ...customers().map(c => sum(contracts().filter(x => x.customerId === c.id), x => x.amount)));
  const valueScore = round(clamp(35 + (contractAmount / maxAmount) * 40 + (customer.level === 'A' ? 15 : customer.level === 'B' ? 8 : 3) + Math.min(10, received / 500000), 0, 100), 0);
  /* 阶段推导 */
  const stageOrder = ['目标', '需求', '谈判', '实施', '验收'];
  const maxWon = opps.some(o => o.stage === '赢单');
  const maxPrj = prjs.length ? Math.max(...prjs.map(p => num(p.progress))) : 0;
  let stageIdx = 0;
  if (opps.some(o => ['需求确认'].includes(o.stage))) stageIdx = Math.max(stageIdx, 1);
  if (opps.some(o => ['方案报价', '商务谈判'].includes(o.stage))) stageIdx = Math.max(stageIdx, 2);
  if (maxWon || cts.length) stageIdx = Math.max(stageIdx, 3);
  if (maxPrj >= 90 || cts.some(c => c.status === '已完成')) stageIdx = Math.max(stageIdx, 4);
  const stage = stageOrder[stageIdx];
  const stageOwner = userName(customer.manager);
  const stageDate = dateOnly(lastDate);
  const fileContract = cts.find(c => (c.files || []).length) || cts[0];
  const stageFiles = (fileContract && (fileContract.files || []).map(f => f.name)) || (qts[0] ? [`${qts[0].name}.pdf`] : []);
  /* 需求描述 */
  const latestOpp = opps.slice().sort((a, b) => String(toDate(b.updatedAt || b.lastActivity) || 0) - String(toDate(a.updatedAt || a.lastActivity) || 0))[0];
  const latestPrj = prjs[0];
  const demand = {
    title: latestOpp ? (latestOpp.requirement || '客户数字化平台建设需求').slice(0, 120) : (customer.industry || '建筑工程') + '数字化转型需求',
    budget: latestOpp ? latestOpp.amount : (latestPrj ? latestPrj.amount : 0),
    period: latestPrj ? Math.max(1, daysBetween(latestPrj.start, latestPrj.end)) : 0,
    docs: timeline.filter(t => ['合同签订', '流程'].includes(t.type)).slice(0, 3)
  };
  /* 行为轨迹 */
  const followTypes = groupCount([...followUps, ...activities], f => f.type || '其他');
  const payByMonth = lastMonths(6).map(m => sum(pays.filter(p => monthKey(p.date) === m.key), p => p.amount));
  const ticketStatus = groupCount(tks, t => t.status);
  const oppStages = groupCount(opps, o => o.stage);
  /* 智能推荐 */
  const recommendations = [];
  const docs = knowledgeDocs();
  const pickDoc = (kw) => docs.find(d => (d.title + (d.tags || []).join('') + d.category).includes(kw)) || docs[0];
  if (latestOpp) recommendations.push({ title: latestOpp.name.replace('商机', '解决方案') + '方案', type: '方案', icon: 'layers', tone: 'blue', desc: `基于商机「${latestOpp.name}」的阶段（${latestOpp.stage}）与需求，推荐输出针对性解决方案`, doc: pickDoc(latestOpp.stage) });
  const indDoc = docs.find(d => (d.tags || []).some(t => String(customer.industry || '').includes(t)) || d.title.includes(customer.industry || '智慧工地'));
  if (indDoc) recommendations.push({ title: indDoc.title, type: '案例', icon: 'book-open', tone: 'green', desc: `同行业（${customer.industry || '建筑工程'}）标杆案例，可用于客户拜访与方案讲解`, doc: indDoc });
  if (openTickets.length) recommendations.push({ title: '服务工单闭环与满意度提升', type: '功能', icon: 'headset', tone: 'orange', desc: `该客户当前有 ${openTickets.length} 条工单未关闭，建议优先处理并回访满意度`, doc: docs.find(d => d.category === '解决方案') || docs[0] });
  if (pct(received, contractAmount) < 60) recommendations.push({ title: '合同回款计划与催收提醒', type: '功能', icon: 'banknote', tone: 'red', desc: `客户回款率 ${pct(received, contractAmount)}%，建议结合收款计划发起催收与对账`, doc: docs.find(d => d.category === '白皮书') || docs[0] });
  if (lastDays != null && lastDays > 7) recommendations.push({ title: '客户关怀与二次经营', type: '方案', icon: 'message-square', tone: 'purple', desc: `客户已 ${lastDays} 天未联系，建议安排上门拜访并挖掘二次商机`, doc: docs[0] });
  if (!recommendations.length) recommendations.push({ title: '客户 360 经营分析报告', type: '方案', icon: 'bar-chart-3', tone: 'blue', desc: '基于当前客户全量业务数据生成经营分析报告', doc: docs[0] });
  /* 关联网络（真实业务记录） */
  const network = [
    { name: '商机', count: opps.length, amount: sum(opps, o => o.amount), route: '/crm/opportunities', tone: 'n1' },
    { name: '合同', count: cts.length, amount: contractAmount, route: '/contracts', tone: 'n2' },
    { name: '项目', count: prjs.length, amount: sum(prjs, p => p.amount), route: '/projects', tone: 'n3' },
    { name: '收款', count: pays.filter(p => p.type === '收款').length, amount: received, route: '/contracts', tone: 'n4' },
    { name: '工单', count: tks.length, amount: 0, route: '/service/tickets', tone: 'n5' },
    { name: '报价', count: qts.length, amount: sum(qts, q => q.amount), route: '/crm/quotes', tone: 'n6' },
    { name: '流程', count: flows.length, amount: 0, route: '/workflow', tone: 'n7' }
  ];
  return {
    customer, name, short, contacts: customer.contacts || [], followUps, activities, timeline,
    opps, cts, pays, tks, qts, prjs, flows, prjTasks,
    contractAmount, received, collectionRate: pct(received, contractAmount), pipeline,
    openTickets, satisfaction, risks, health, churnRisk, valueScore,
    lastDays, stage, stageOwner, stageDate, stageFiles, stageList: stageOrder, stageIdx,
    demand, followTypes, payByMonth, ticketStatus, oppStages, recommendations, network,
    level: customer.level, industry: customer.industry,
    subsidiaries: num(customer.subsidiaries), regCapital: num(customer.regCapital), revenue: num(customer.revenue)
  };
}

/* ==================== 业务过程（端到端 7 阶段） ==================== */
const STAGE_META = [
  { id: 'market', name: '市场线索', icon: 'store', color: 'blue', route: '/crm/customers', owner: '市场营销部', category: '市场审批' },
  { id: 'sales', name: '销售商机', icon: 'trending-up', color: 'cyan', route: '/crm/opportunities', owner: '销售管理部', category: '销售审批' },
  { id: 'contract', name: '合同签订', icon: 'file-pen-line', color: 'green', route: '/contracts', owner: '合同管理部', category: '合同审批' },
  { id: 'purchase', name: '采购供应', icon: 'shopping-cart', color: 'orange', route: '/purchase/center', owner: '采购管理部', category: '采购审批' },
  { id: 'project', name: '项目交付', icon: 'folder-kanban', color: 'teal', route: '/projects', owner: '项目管理部', category: '项目审批' },
  { id: 'finance', name: '财务回款', icon: 'wallet', color: 'purple', route: '/finance/center', owner: '财务资金部', category: '财务审批' },
  { id: 'service', name: '客户服务', icon: 'headset', color: 'pink', route: '/service/tickets', owner: '客户服务部', category: '客服审批' }
];
export function processOverview(rangeKey = '30d') {
  const range = rangeOf(rangeKey);
  const cu = customers().filter(c => inRange(c.createdAt || c.lastFollowAt, range));
  const op = opportunities().filter(o => inRange(o.createdAt, range) || inRange(o.lastActivity, range));
  const opWon = oppsWonInRange(range);
  const ctr = contractsReport({ range: rangeKey });
  const paysIn = payments().filter(p => p.type === '收款' && inRange(p.date, range));
  const paysOut = payments().filter(p => p.type === '付款' && inRange(p.date, range));
  const reqs = purchaseRequests().filter(r => inRange(r.createdAt, range));
  const orders = purchaseOrders().filter(o => inRange(o.orderDate || o.createdAt, range));
  const prjs = projects();
  const tks = tickets().filter(t => inRange(t.createdAt, range));
  const exps = expenseClaims().filter(e => inRange(e.createdAt, range));
  const fl = flowReport({ range: rangeKey });
  const flowByCategory = new Map(fl.byCategory.map(c => [c.name, c]));
  const defs = flowDefs();
  const stageFlows = (category) => defs.filter(d => d.category === category).slice(0, 3).map(d => d.name);
  const delayedMilestones = prjs.flatMap(p => (p.milestones || []).filter(m => m.status !== '已完成' && toDate(m.planDate) && toDate(m.planDate) < startOfDay(new Date())).map(m => ({ project: p, milestone: m })));
  const overduePlans = contracts().flatMap(c => (c.paymentPlan || []).filter(p => p.status !== '已收款' && toDate(p.dueDate) < startOfDay(new Date()) && toDate(p.dueDate)).map(p => ({ contract: c, plan: p })));
  const stages = STAGE_META.map(s => {
    let metrics = [];
    let warn = 0;
    if (s.id === 'market') {
      metrics = [['新增客户', `${cu.length} 家`], ['线索来源', `${uniq(cu.map(c => c.source)).length} 类`], ['客户报备流程', `${(flowByCategory.get('市场审批') || {}).total || 0} 条`]];
      warn = cu.filter(c => daysAgo(c.lastFollowAt) > 14).length;
    } else if (s.id === 'sales') {
      metrics = [['新增商机', `${op.length} 个`], ['商机金额', `${fmtWan(sum(op, o => o.amount))} 万`], ['赢单商机', `${opWon.length} 个`]];
      warn = op.filter(o => !['赢单', '输单'].includes(o.stage) && daysAgo(o.lastActivity || o.updatedAt) > 14).length;
    } else if (s.id === 'contract') {
      metrics = [['新签合同', `${ctr.list.length} 份`], ['合同金额', `${fmtWan(ctr.amount)} 万`], ['回款率', `${ctr.collectionRate}%`]];
      warn = ctr.riskCount + overduePlans.length;
    } else if (s.id === 'purchase') {
      metrics = [['采购申请', `${reqs.length} 条`], ['采购订单', `${orders.length} 单`], ['采购金额', `${fmtWan(sum(orders, o => o.amount))} 万`]];
      warn = orders.filter(o => !o.received && toDate(o.deliveryDate) < startOfDay(new Date())).length;
    } else if (s.id === 'project') {
      const activePrj = prjs.filter(p => p.status === '进行中');
      metrics = [['在建项目', `${activePrj.length} 个`], ['平均进度', `${prjs.length ? round(prjs.reduce((a, p) => a + num(p.progress), 0) / prjs.length, 1) : 0}%`], ['项目金额', `${fmtWan(sum(prjs, p => p.amount))} 万`]];
      warn = delayedMilestones.length;
    } else if (s.id === 'finance') {
      metrics = [['收款金额', `${fmtWan(sum(paysIn, p => p.amount))} 万`], ['付款金额', `${fmtWan(sum(paysOut, p => p.amount))} 万`], ['费用报销', `${fmtWan(sum(exps, e => e.amount))} 万`]];
      warn = overduePlans.length;
    } else {
      const rated = tks.filter(t => t.satisfaction && t.satisfaction.score);
      metrics = [['服务工单', `${tks.length} 单`], ['待处理', `${tks.filter(t => t.status !== '已关闭').length} 单`], ['满意度', `${rated.length ? round(rated.reduce((a, t) => a + num(t.satisfaction.score), 0) / rated.length, 1) : '--'}`]];
      warn = tks.filter(t => t.status !== '已关闭' && t.priority === '高').length;
    }
    const fc = flowByCategory.get(s.category) || {};
    return { ...s, metrics, warn, flows: stageFlows(s.category), flowTotal: fc.total || 0, flowPending: fc.pending || 0, flowOverdue: fc.overdue || 0 };
  });
  const dataflow = [
    { title: '业务动作', icon: 'mouse-pointer-click', items: [`客户跟进 ${(customers().reduce((s, c) => s + (c.followUps || []).length, 0) + opportunities().reduce((s, o) => s + (o.activities || []).length, 0))} 次`, `合同变更 ${contracts().reduce((s, c) => s + (c.changes || []).length, 0)} 次`, `项目变更 ${prjs.reduce((s, p) => s + (p.changes || []).length, 0)} 次`, `工单处理 ${tickets().reduce((s, t) => s + (t.records || []).length, 0)} 次`, `费用报销 ${expenseClaims().length} 单`, `项目任务 ${prjs.reduce((s, p) => s + (p.tasks || []).length, 0)} 项`] },
    { title: '数据沉淀', icon: 'database', items: [`客户 ${customers().length} 家`, `商机 ${opportunities().length} 个`, `合同 ${contracts().length} 份`, `项目 ${prjs.length} 个`, `采购订单 ${purchaseOrders().length} 单`, `收款流水 ${payments().length} 笔`] },
    { title: '流程流转', icon: 'git-branch', items: [`流程实例 ${fl.total} 个`, `待办任务 ${fl.pendingTasks} 条`, `办结流程 ${fl.approved} 个`, `办结率 ${pct(fl.approved, fl.total)}%`, `平均时长 ${fl.avgHours || '--'}h`, `流程模板 ${flowDefs().length} 个`] },
    { title: '经营分析', icon: 'bar-chart-3', items: [`报表定义 ${reportDefinitions().length} 张`, `知识文档 ${knowledgeDocs().length} 篇`, `流程效率报告 ${fl.flowRows.length} 类`, `客户 360 ${customers().length} 家`, `订阅任务 ${subscriptionRows().length} 个`, `经营看板 ${reportDefinitions().length} 张`] }
  ];
  const risks = [];
  overduePlans.slice(0, 3).forEach(o => risks.push({ type: '回款逾期', level: 'red', text: `「${o.contract.name}」${o.plan.name} 逾期未收款 ${fmtWan(o.plan.amount - num(o.plan.received))} 万元`, link: '/contracts' }));
  delayedMilestones.slice(0, 2).forEach(d => risks.push({ type: '里程碑延期', level: 'orange', text: `「${d.project.name}」里程碑「${d.milestone.name}」计划 ${dateOnly(d.milestone.planDate)} 未完成`, link: '/projects' }));
  tks.filter(t => t.status !== '已关闭' && t.priority === '高').slice(0, 2).forEach(t => risks.push({ type: '服务风险', level: 'orange', text: `高优先级工单「${t.title}」未关闭（${t.customerName}）`, link: '/service/tickets' }));
  op.filter(o => !['赢单', '输单'].includes(o.stage) && daysAgo(o.lastActivity || o.updatedAt) > 14).slice(0, 2).forEach(o => risks.push({ type: '商机停滞', level: 'orange', text: `商机「${o.name}」超过 14 天未更新（负责人 ${o.owner}）`, link: '/crm/opportunities' }));
  fl.overdueTasks.slice(0, 2).forEach(t => risks.push({ type: '流程超期', level: 'red', text: `流程任务「${t.title}」已超期未处理（${t.nodeName}）`, link: '/workflow' }));
  const kpis = [
    { label: '在办流程', value: fl.running, unit: '个' },
    { label: '本期发起流程', value: fl.total, unit: '个' },
    { label: '平均处理时长', value: fl.avgHours || '--', unit: fl.avgHours ? 'h' : '' },
    { label: '超期任务', value: fl.overdueTasks.length, unit: '条' },
    { label: '待办任务', value: fl.pendingTasks, unit: '条' },
    { label: '办结率', value: pct(fl.approved, fl.total), unit: '%' }
  ];
  return {
    range, stages, flow: fl, dataflow, risks, kpis,
    stageAmounts: [
      { name: '市场线索', value: cu.length, unit: '家' },
      { name: '销售商机', value: sum(op, o => o.amount) / 10000, unit: '万元' },
      { name: '合同签订', value: sum(ctr.list, c => c.amount) / 10000, unit: '万元' },
      { name: '采购供应', value: sum(orders, o => o.amount) / 10000, unit: '万元' },
      { name: '项目交付', value: sum(prjs, p => p.amount) / 10000, unit: '万元' },
      { name: '财务回款', value: sum(paysIn, p => p.amount) / 10000, unit: '万元' },
      { name: '客户服务', value: tks.length, unit: '单' }
    ],
    counts: {
      customers: customers().length, opportunities: opportunities().length, contracts: contracts().length, projects: prjs.length,
      orders: purchaseOrders().length, payments: payments().length, tickets: tickets().length, flows: instances().length
    }
  };
}
function oppsWonInRange(range) {
  return opportunities().filter(o => o.stage === '赢单' && inRange(o.lastActivity || o.updatedAt || o.createdAt, range));
}

/* ==================== 全平台概览（报表 KPI） ==================== */
export function overviewStats(f = {}) {
  const ct = contractsReport(f);
  const ex = expenseReport(f);
  const pu = purchaseReport(f);
  return {
    reportCount: reportDefinitions().length,
    subscriptionCount: subscriptionRows().length,
    runningFlows: instances().filter(i => i.status === 'running').length,
    contractAmount: ct.amount, received: ct.received, collectionRate: ct.collectionRate,
    expenseAmount: ex.amount, purchaseAmount: pu.orderAmount,
    customerCount: customers().length, contractCount: contracts().length,
    datasourceCount: Object.keys(Biz.db).filter(k => Array.isArray(Biz.db[k]) && Biz.db[k].length > 0 && !['audit', 'notices'].includes(k)).length
  };
}

/* ==================== CSV 导出 ==================== */
export function toCSV(columns, rows) {
  const head = columns.map(c => `"${String(c.title).replace(/"/g, '""')}"`).join(',');
  const lines = rows.map(r => columns.map(c => {
    let v;
    if (typeof c.value === 'function') v = c.value(r);
    else if (c.key === 'raw') v = '';
    else v = r[c.key];
    return `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;
  }).join(','));
  return '\ufeff' + [head, ...lines].join('\n');
}
export function exportCSV(filename, columns, rows) {
  const csv = toCSV(columns, rows);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${filename}_${todayStr()}.csv`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  Biz.audit('导出', `导出 ${filename}（${rows.length} 条）`);
}

/* ==================== 路由跳转助手 ==================== */
export function go(path) { navigate(path); }
export const ROUTE = {
  customers: '/crm/customers', opportunities: '/crm/opportunities', quotes: '/crm/quotes',
  contracts: '/contracts', projects: '/projects', purchase: '/purchase/center', suppliers: '/suppliers',
  finance: '/finance/center', hr: '/hr/center', tickets: '/service/tickets', admin: '/admin/facility',
  workflow: '/workflow', knowledge: '/knowledge', reports: '/reports', business: '/business-process',
  customerAnalysis: '/analysis/customer', salesAnalysis: '/analysis/sales'
};


/* ============================================================
   第二轮扩展：30+ 业务集合 / 9 大业务域报表 / 报表设计器 / 9 域业务过程
   ============================================================ */

/* ---------------- 扩展业务集合（实时读取） ---------------- */
export const campaigns = () => (Biz.db.campaigns || []);
export const leads = () => (Biz.db.leads || []);
export const surveys = () => (Biz.db.surveys || []);
export const competitors = () => (Biz.db.competitors || []);
export const salesTargets = () => (Biz.db.salesTargets || []);
export const customerVisits = () => (Biz.db.customerVisits || []);
export const contractTemplates = () => (Biz.db.contractTemplates || []);
export const contractClauses = () => (Biz.db.contractClauses || []);
export const contractReviews = () => (Biz.db.contractReviews || []);
export const officialDocs = () => (Biz.db.officialDocs || []);
export const archives = () => (Biz.db.archives || []);
export const seals = () => (Biz.db.seals || []);
export const purchaseInquiries = () => (Biz.db.purchaseInquiries || []);
export const qualityChecks = () => (Biz.db.qualityChecks || []);
export const purchaseReturns = () => (Biz.db.purchaseReturns || []);
export const financeRequests = () => (Biz.db.financeRequests || []);
export const vouchers = () => (Biz.db.vouchers || []);
export const serviceVisits = () => (Biz.db.serviceVisits || []);
export const renewals = () => (Biz.db.renewals || []);
export const serviceReports = () => (Biz.db.serviceReports || []);
export const projectIssues = () => (Biz.db.projectIssues || []);
export const projectRisks = () => (Biz.db.projectRisks || []);
export const projectWeekly = () => (Biz.db.projectWeekly || []);
export const projectDocs = () => (Biz.db.projectDocs || []);
export const hrRequests = () => (Biz.db.hrRequests || []);
export const trainings = () => (Biz.db.trainings || []);
export const talentPool = () => (Biz.db.talentPool || []);
export const officeSupplies = () => (Biz.db.officeSupplies || []);
export const receptions = () => (Biz.db.receptions || []);
export const meals = () => (Biz.db.meals || []);
export const buses = () => (Biz.db.buses || []);
export const express = () => (Biz.db.express || []);
export const announcements = () => (Biz.db.announcements || []);

export const avg = (rows, fn = r => r) => rows.length ? round(sum(rows, fn) / rows.length, 2) : 0;

/* ---------------- 9 大业务域元数据 ---------------- */
export const DOMAIN_META = [
  { id: 'market', name: '市场管理', short: '市场', icon: 'store', color: 'blue', route: '/boards/market', category: '市场审批', owner: '市场营销部' },
  { id: 'sales', name: '销售管理', short: '销售', icon: 'trending-up', color: 'cyan', route: '/boards/sales', category: '销售审批', owner: '销售管理部' },
  { id: 'contract', name: '合同管理', short: '合同', icon: 'file-pen-line', color: 'green', route: '/boards/contract', category: '合同审批', owner: '合同管理部' },
  { id: 'purchase', name: '采购管理', short: '采购', icon: 'shopping-cart', color: 'orange', route: '/boards/purchase', category: '采购审批', owner: '采购管理部' },
  { id: 'project', name: '项目管理', short: '项目', icon: 'folder-kanban', color: 'teal', route: '/boards/project', category: '项目审批', owner: '项目管理部' },
  { id: 'service', name: '客户服务', short: '客服', icon: 'headset', color: 'pink', route: '/boards/flow', category: '客服审批', owner: '客户服务部' },
  { id: 'hr', name: '人事管理', short: '人事', icon: 'users-round', color: 'purple', route: '/boards/hr', category: '人事审批', owner: '人力资源部' },
  { id: 'finance', name: '财务管理', short: '财务', icon: 'wallet', color: 'gold', route: '/boards/finance', category: '财务审批', owner: '财务资金部' },
  { id: 'admin', name: '行政管理', short: '行政', icon: 'building-2', color: 'blue', route: '/boards/admin', category: '行政审批', owner: '行政服务部' }
];
export const DOMAIN_NAMES = { market: '市场分析', sales: '销售分析', contract: '合同分析', purchase: '采购分析', project: '项目分析', service: '客服分析', hr: '人事分析', finance: '财务分析', admin: '行政分析' };
export const domainMeta = (id) => DOMAIN_META.find(d => d.id === id) || DOMAIN_META[0];

/* ---------------- 市场域 ---------------- */
export function marketDomain(f = {}) {
  const range = rangeOf(f.range || 'year');
  const cps = campaigns().filter(c => inRange(c.startDate || c.createdAt, range));
  const lds = leads().filter(l => inRange(l.createdAt, range));
  const svs = surveys().filter(s => inRange(s.date, range));
  const visits = customerVisits().filter(v => inRange(v.visitDate, range));
  const cmp = competitors();
  const budget = sum(cps, c => c.budget), cost = sum(cps, c => c.cost);
  const leadCount = sum(cps, c => c.leads) || lds.length;
  const converted = lds.filter(l => l.status === '已转化').length;
  const campaignRank = cps.map(c => ({
    ...c, roi: c.cost ? round(num(c.leads) / c.cost * 100, 2) : 0,
    costRate: pct(c.cost, c.budget)
  })).sort((a, b) => b.leads - a.leads);
  return {
    range, campaigns: cps, leads: lds, surveys: svs, competitors: cmp, visits,
    count: cps.length, budget, cost, costRate: pct(cost, budget),
    leadCount, leadSize: lds.length, converted, conversionRate: pct(converted, lds.length),
    roi: cost ? round(leadCount / cost * 100, 2) : 0,
    avgSurvey: svs.length ? round(avg(svs, s => s.score), 1) : 0,
    byType: groupSum(cps, c => c.type, c => c.budget), byStatus: groupCount(cps, c => c.status),
    leadBySource: groupCount(lds, l => l.source), leadByStatus: groupCount(lds, l => l.status),
    campaignRank, competitorTop: cmp.slice().sort((a, b) => num(b.winRate) - num(a.winRate))[0] || null,
    visitCount: visits.length,
    trendLeads: seriesByBuckets(bucketsOf(f.range || 'year'), lds, l => l.createdAt, () => 1),
    trendBudget: seriesByBuckets(bucketsOf(f.range || 'year'), cps, c => c.startDate, c => c.cost)
  };
}

/* ---------------- 销售域 ---------------- */
export function salesDomain(f = {}) {
  const range = rangeOf(f.range || 'year');
  const opps = opportunities().filter(o => !f.owner || userName(o.owner) === userName(f.owner));
  const oppsIn = opps.filter(o => inRange(o.createdAt, range) || inRange(o.lastActivity, range));
  const cts = filterContracts({ ...f, range: f.range || 'year' });
  const targets = salesTargets();
  const target = sum(targets, t => t.target), achieved = sum(targets, t => t.achieved), forecast = sum(targets, t => t.forecast);
  const targetRows = targets.map(t => ({
    ...t, rate: pct(t.achieved, t.target), forecastRate: pct(t.forecast, t.target), gap: num(t.target) - num(t.achieved)
  })).sort((a, b) => b.rate - a.rate);
  const won = oppsIn.filter(o => o.stage === '赢单').length, lost = oppsIn.filter(o => o.stage === '输单').length;
  const funnel = STAGE_ORDER.slice(0, 5).map(stage => ({ stage, count: oppsIn.filter(o => o.stage === stage).length, amount: sum(oppsIn.filter(o => o.stage === stage), o => o.amount) }));
  const converted = leads().filter(l => l.status === '已转化').length;
  const trendSign = seriesByBuckets(bucketsOf(f.range || 'year'), cts, c => c.signDate, c => c.amount);
  return {
    range, opps: oppsIn, contracts: cts, targets, targetRows,
    target, achieved, forecast, achievementRate: pct(achieved, target), forecastRate: pct(forecast, target),
    gap: target - achieved, contractAmount: sum(cts, c => c.amount), contractCount: cts.length,
    oppCount: oppsIn.length, oppAmount: sum(oppsIn, o => o.amount),
    won, lost, winRate: pct(won, won + lost),
    funnel, bySource: groupCount(oppsIn, o => o.source || '未知'),
    byOwner: groupSum(cts, c => userName(c.owner), c => c.amount),
    leadConversion: pct(converted, leads().length),
    trendSign, trendOpp: seriesByBuckets(bucketsOf(f.range || 'year'), oppsIn, o => o.createdAt, () => 1)
  };
}

/* ---------------- 合同域 ---------------- */
export function contractDomain(f = {}) {
  const range = rangeOf(f.range || 'year');
  const ct = contractsReport(f);
  const invs = invoices().filter(i => inRange(i.issueDate || i.createdAt, range));
  const reviews = contractReviews().filter(r => inRange(r.reviewDate, range));
  const templates = contractTemplates();
  const clauses = contractClauses();
  const invoiced = sum(invs, i => i.amount);
  const riskRows = [];
  ct.list.forEach(c => (c.riskItems || []).forEach(r => riskRows.push({ contract: c.name, title: r.title, level: r.level || '中风险', status: r.status || '跟进中' })));
  reviews.filter(r => r.result === '有风险').forEach(r => (r.riskItems || []).forEach(k => riskRows.push({ contract: r.contractName, title: k.title, level: k.level || '中风险', status: '评审发现' })));
  const riskLevels = groupCount(riskRows, r => r.level);
  return {
    range, ct, invoices: invs, reviews, templates, clauses,
    invoiced, invoiceRate: pct(invoiced, ct.amount), unreceived: ct.amount - ct.received,
    reviewCount: reviews.length, passReviews: reviews.filter(r => r.result === '通过').length,
    reviewByResult: groupCount(reviews, r => r.result),
    riskRows, riskLevels,
    templateCount: templates.length, clauseCount: clauses.length,
    byType: ct.byType, byStatus: ct.byStatus, byCustomer: ct.byCustomer,
    trendInvoice: seriesByBuckets(ct.buckets, invs, i => i.issueDate, i => i.amount),
    overduePlans: ct.overduePlans
  };
}

/* ---------------- 采购域 ---------------- */
export function purchaseDomain(f = {}) {
  const range = rangeOf(f.range || 'year');
  const pu = purchaseReport(f);
  const qin = purchaseInquiries().filter(q => inRange(q.deadline || q.createdAt, range) || inRange(q.createdAt, range));
  const qc = qualityChecks().filter(q => inRange(q.date, range));
  const ret = purchaseReturns().filter(r => inRange(r.date, range));
  const checked = qc.filter(q => q.result && q.result !== '待检');
  const qualified = checked.filter(q => q.result === '合格').length;
  const inquiryAvgQuote = qin.length ? round(avg(qin, q => avg(q.quotes || [])), 0) : 0;
  return {
    range, pu, inquiries: qin, checks: qc, returns: ret,
    reqCount: pu.reqCount, reqAmount: pu.reqAmount, orderCount: pu.orderCount, orderAmount: pu.orderAmount,
    receivedCount: pu.receivedCount, paidCount: pu.paidCount, bySupplier: pu.bySupplier,
    supplierCount: pu.supplierCount, qualifiedSupplier: pu.qualifiedSupplier,
    inquiryCount: qin.length, inquiryAvgQuote,
    checkCount: checked.length, qualified, passRate: pct(qualified, checked.length),
    checkByResult: groupCount(qc, q => q.result || '待检'),
    unqualified: qc.filter(q => q.result === '不合格'),
    returnCount: ret.length, returnAmount: sum(ret, r => r.amount),
    supplierPerf: suppliers().map(s => ({ name: s.name, total: num((s.ratings || {}).total), quality: num((s.ratings || {}).quality), delivery: num((s.ratings || {}).delivery), level: s.level })).sort((a, b) => b.total - a.total),
    trendOrder: pu.trendOrder, trendReq: pu.trendReq
  };
}

/* ---------------- 项目域 ---------------- */
export function projectDomain(f = {}) {
  const range = rangeOf(f.range || 'year');
  const pj = projectReport(f);
  const issues = projectIssues().filter(i => inRange(i.createdAt, range));
  const risks = projectRisks().filter(r => inRange(r.createdAt, range));
  const weekly = projectWeekly().filter(w => inRange(w.createdAt, range));
  const docs = projectDocs().filter(d => inRange(d.uploadDate, range));
  const openIssues = issues.filter(i => ['处理中', '待处理'].includes(i.status));
  const openRisks = risks.filter(r => r.status === '跟进中');
  const weeklyProjects = uniq(weekly.map(w => w.projectId)).length;
  return {
    range, pj, issues, risks, weekly, docs,
    projectCount: pj.list.length, activeCount: pj.activeCount, avgProgress: pj.avgProgress,
    amount: pj.amount, budget: pj.budget, cost: pj.cost, costRate: pct(pj.cost, pj.budget || pj.amount),
    received: pj.received, collectionRate: pj.collectionRate,
    issueCount: issues.length, openIssueCount: openIssues.length,
    highIssueCount: openIssues.filter(i => i.level === '高').length,
    riskCount: risks.length, openRiskCount: openRisks.length, highRiskCount: risks.filter(r => r.level === '高').length,
    issueByLevel: groupCount(issues, i => i.level), issueByStatus: groupCount(issues, i => i.status),
    riskByLevel: groupCount(risks, r => r.level), riskByImpact: groupCount(risks, r => r.impact),
    weeklySubmitRate: pct(weeklyProjects, pj.list.length), weeklyCount: weekly.length,
    docCount: docs.length, docByCategory: groupCount(docs, d => d.category),
    byType: pj.byType, byStage: pj.byStage,
    overdueMilestones: pj.overdueMilestones, taskStats: pj.taskStats
  };
}

/* ---------------- 客服域 ---------------- */
export function serviceDomain(f = {}) {
  const range = rangeOf(f.range || 'year');
  const tks = tickets().filter(t => inRange(t.createdAt, range));
  const svs = surveys().filter(s => inRange(s.date, range));
  const visits = serviceVisits().filter(v => inRange(v.date, range));
  const rnw = renewals();
  const rpts = serviceReports().filter(r => inRange(r.createdAt, range));
  const openTickets = tks.filter(t => t.status !== '已关闭');
  const responded = tks.filter(t => t.responseAt);
  const rated = tks.filter(t => t.satisfaction && t.satisfaction.score);
  const surveyAvg = svs.length ? round(avg(svs, s => s.score) / 20, 2) : 0;
  const ticketAvg = rated.length ? round(avg(rated, t => t.satisfaction.score), 2) : 0;
  const renewed = rnw.filter(r => r.status === '已续约').length;
  return {
    range, tickets: tks, surveys: svs, visits, renewals: rnw, reports: rpts,
    count: tks.length, openCount: openTickets.length, closedCount: tks.length - openTickets.length,
    highCount: openTickets.filter(t => t.priority === '高').length,
    slaResponseRate: pct(responded.length, tks.length),
    avgResponseDays: responded.length ? round(avg(responded, t => (toDate(t.responseAt) - toDate(t.createdAt)) / DAY), 1) : 0,
    satisfaction: surveyAvg || ticketAvg,
    byPriority: groupCount(tks, t => t.priority), byStatus: groupCount(tks, t => t.status), byType: groupCount(tks, t => t.type),
    renewCount: rnw.length, renewed, renewRate: pct(renewed, rnw.length), renewAmount: sum(rnw, r => r.amount),
    renewRisk: rnw.filter(r => r.status !== '已续约' && toDate(r.expireDate) && toDate(r.expireDate) >= startOfDay(new Date()) && toDate(r.expireDate) < addDays(new Date(), 60)).length,
    visitCount: visits.length, reportCount: rpts.length,
    trendTickets: seriesByBuckets(bucketsOf(f.range || 'year'), tks, t => t.createdAt, () => 1)
  };
}

/* ---------------- 人事域 ---------------- */
export function hrDomain(f = {}) {
  const range = rangeOf(f.range || 'year');
  const reqs = hrRequests().filter(r => inRange(r.createdAt, range));
  const emp = employees();
  const attend = attendance().filter(a => inRange(a.date, range));
  const perf = performance();
  const jobs = jobs_();
  const rsum = resumes();
  const trn = trainings();
  const pendingReqs = reqs.filter(r => r.status === '审批中');
  const normal = attend.filter(a => a.status === '正常').length;
  return {
    range, requests: reqs, employees: emp, attendance: attend, performance: perf, jobs, resumes: rsum, trainings: trn, talentPool: talentPool(),
    employeeCount: emp.length, byDept: groupCount(emp, e => e.dept),
    requestCount: reqs.length, pendingCount: pendingReqs.length,
    byType: groupCount(reqs, r => r.type), byStatus: groupCount(reqs, r => r.status),
    requestDays: sum(reqs, r => r.days),
    attendanceRate: pct(normal, attend.length), lateCount: attend.filter(a => a.status === '迟到').length,
    attendCount: attend.length, avgHours: avg(attend, a => a.hours),
    perfAvg: perf.length ? round(avg(perf, p => p.finalScore), 1) : 0,
    levelDist: groupCount(perf, p => p.level),
    jobOpen: jobs.filter(j => j.status === '招聘中').length, jobCount: jobs.length,
    headcount: sum(jobs, j => j.headcount), hired: sum(jobs, j => j.hired ? j.headcount : 0),
    resumeCount: rsum.length, resumeByStatus: groupCount(rsum, r => r.status),
    trainingCount: trn.length, trainingParticipants: sum(trn, t => t.participants),
    trainingHours: sum(trn, t => t.hours), trainingFee: sum(trn, t => t.fee),
    adjustmentAmount: sum(reqs.filter(r => r.type === '薪酬调整'), r => r.amount),
    talentCount: talentPool().length
  };
}
const jobs_ = () => (Biz.db.jobs || []);

/* ---------------- 财务域 ---------------- */
export function financeDomain(f = {}) {
  const range = rangeOf(f.range || 'year');
  const pays = payments().filter(p => inRange(p.date, range));
  const invs = invoices().filter(i => inRange(i.issueDate || i.createdAt, range));
  const reqs = financeRequests().filter(r => inRange(r.createdAt, range));
  const vcs = vouchers().filter(v => inRange(v.date, range));
  const bds = budgets();
  const ex = expenseReport(f);
  const income = sum(pays.filter(p => p.type === '收款'), p => p.amount);
  const outcome = sum(pays.filter(p => p.type === '付款'), p => p.amount);
  const budgetTotal = sum(bds, b => b.total), budgetUsed = sum(bds, b => b.used);
  const buckets = bucketsOf(f.range || 'year');
  return {
    range, payments: pays, invoices: invs, requests: reqs, vouchers: vcs, budgets: bds, expense: ex,
    income, outcome, net: income - outcome,
    paymentCount: pays.length,
    invoiceAmount: sum(invs, i => i.amount), invoiceCount: invs.length,
    requestCount: reqs.length, requestAmount: sum(reqs, r => r.amount),
    pendingReq: reqs.filter(r => r.status === '审批中').length,
    rejectedReq: reqs.filter(r => r.status === '已驳回').length,
    payableReq: reqs.filter(r => r.status === '已付款' || r.status === '已通过').length,
    byRequestType: groupSum(reqs, r => r.type, r => r.amount),
    byRequestStatus: groupCount(reqs, r => r.status),
    voucherCount: vcs.length, voucherAmount: sum(vcs, v => v.amount),
    voucherPending: vcs.filter(v => v.status === '待审核').length,
    budgetTotal, budgetUsed, budgetRate: pct(budgetUsed, budgetTotal),
    budgetRows: bds.map(b => ({ ...b, rate: pct(b.used, b.total) })).sort((a, b) => b.rate - a.rate),
    expenseAmount: ex.amount, expenseCount: ex.count,
    trendIn: seriesByBuckets(buckets, pays.filter(p => p.type === '收款'), p => p.date, p => p.amount),
    trendOut: seriesByBuckets(buckets, pays.filter(p => p.type === '付款'), p => p.date, p => p.amount),
    buckets
  };
}

/* ---------------- 行政域 ---------------- */
export function adminDomain(f = {}) {
  const range = rangeOf(f.range || 'year');
  const docs = officialDocs().filter(d => inRange(d.receiveDate || d.createdAt, range));
  const arcs = archives().filter(a => inRange(a.storageDate || a.createdAt, range));
  const sls = seals().filter(s => inRange(s.date, range));
  const sups = officeSupplies();
  const meetingsIn = meetings().filter(m => inRange(m.date, range));
  const visits = visitors().filter(v => inRange(v.visitDate, range));
  const assetsAll = assets();
  const rcp = receptions().filter(r => inRange(r.date, range));
  const mls = meals().filter(m => inRange(m.date, range));
  const exp = express().filter(e => inRange(e.sendDate, range));
  const ann = announcements().filter(a => inRange(a.publishDate, range));
  const warns = sups.filter(s => s.status === '库存预警' || num(s.stock) <= num(s.warningLine));
  const docPending = docs.filter(d => !['已办结', '已归档'].includes(d.status));
  const docOverdue = docPending.filter(d => toDate(d.dueDate) && toDate(d.dueDate) < startOfDay(new Date())).length;
  return {
    range, docs, archives: arcs, seals: sls, supplies: sups, meetings: meetingsIn, visitors: visits, assets: assetsAll,
    receptions: rcp, meals: mls, express: exp, announcements: ann,
    docCount: docs.length, docPending: docPending.length, docOverdue,
    docByType: groupCount(docs, d => d.type), docByStatus: groupCount(docs, d => d.status),
    archiveCount: arcs.length, archivePending: arcs.filter(a => a.status === '待归档').length,
    sealCount: sls.length, sealByStatus: groupCount(sls, s => s.status),
    supplyWarnCount: warns.length, supplyWarns: warns,
    meetingCount: meetingsIn.length, meetingByType: groupCount(meetingsIn, m => m.type),
    assetCount: assetsAll.length, assetValue: sum(assetsAll, a => a.value),
    receptionCount: rcp.length, receptionBudget: sum(rcp, r => r.budget),
    mealCount: mls.length, mealBudget: sum(mls, m => m.budget),
    expressCount: exp.length, expressFee: sum(exp, e => e.fee),
    visitorCount: visits.length, announcementViews: sum(ann, a => a.views),
    trendDocs: seriesByBuckets(bucketsOf(f.range || 'year'), docs, d => d.receiveDate, () => 1)
  };
}

/* ---------------- 9 域聚合 ---------------- */
export function domainAggregates(f = {}) {
  return {
    market: marketDomain(f), sales: salesDomain(f), contract: contractDomain(f), purchase: purchaseDomain(f), project: projectDomain(f),
    service: serviceDomain(f), hr: hrDomain(f), finance: financeDomain(f), admin: adminDomain(f)
  };
}
/* 9 域核心指标（看板/业务过程/报表共用） */
export function domainKpis(f = {}) {
  const a = domainAggregates(f);
  return [
    { id: 'market', label: '市场线索', value: a.market.leadSize, unit: '条', sub: `活动 ${a.market.count} 场 · ROI ${a.market.roi}`, route: '/boards/market' },
    { id: 'sales', label: '销售目标达成', value: a.sales.achievementRate, unit: '%', sub: `预测 ${a.sales.forecastRate}% · 商机 ${a.sales.oppCount}`, route: '/boards/sales' },
    { id: 'contract', label: '合同风险项', value: a.contract.riskRows.length, unit: '项', sub: `开票率 ${a.contract.invoiceRate}% · 履约 ${a.contract.ct.list.length}`, route: '/boards/contract' },
    { id: 'purchase', label: '采购质检合格率', value: a.purchase.passRate, unit: '%', sub: `订单 ${a.purchase.orderCount} · 询价 ${a.purchase.inquiryCount}`, route: '/boards/purchase' },
    { id: 'project', label: '项目风险预警', value: a.project.highRiskCount + a.project.highIssueCount, unit: '项', sub: `在建 ${a.project.activeCount} · 进度 ${a.project.avgProgress}%`, route: '/boards/project' },
    { id: 'service', label: '客服 SLA 响应率', value: a.service.slaResponseRate, unit: '%', sub: `满意度 ${a.service.satisfaction} · 在办工单 ${a.service.openCount}`, route: '/boards/flow' },
    { id: 'hr', label: '人事待审申请', value: a.hr.pendingCount, unit: '条', sub: `在招岗位 ${a.hr.jobOpen} · 培训 ${a.hr.trainingCount}`, route: '/boards/hr' },
    { id: 'finance', label: '财务净现金流', value: round((a.finance.income - a.finance.outcome) / 10000, 2), unit: '万元', sub: `预算执行 ${a.finance.budgetRate}% · 凭证 ${a.finance.voucherCount}`, route: '/boards/finance' },
    { id: 'admin', label: '行政待办公文', value: a.admin.docPending, unit: '件', sub: `档案 ${a.admin.archiveCount} · 库存预警 ${a.admin.supplyWarnCount}`, route: '/boards/admin' }
  ];
}
const visitors = () => (Biz.db.visitors || []);
const meetings = () => (Biz.db.meetings || []);
const assets = () => (Biz.db.assets || []);

/* ==================== 9 大域报表定义（28 张） ==================== */
export const DOMAIN_REPORTS = [
  { key: 'mkt_roi', name: '市场活动投入产出分析', domain: 'market', category: '市场分析', chart: 'bar', desc: '市场活动预算、实际成本与线索获取 ROI 对比' },
  { key: 'mkt_lead', name: '线索来源与转化分析', domain: 'market', category: '市场分析', chart: 'donut', desc: '线索来源结构、分配状态与转化率分析' },
  { key: 'sales_target', name: '销售目标达成分析', domain: 'sales', category: '销售分析', chart: 'bar', desc: '销售人员/季度目标、完成额与达成率' },
  { key: 'sales_forecast', name: '销售预测与商机漏斗', domain: 'sales', category: '销售分析', chart: 'funnel', desc: '商机阶段漏斗、赢单率与预测金额' },
  { key: 'ct_perf', name: '合同履约与回款分析', domain: 'contract', category: '合同分析', chart: 'line', desc: '合同签订、回款与履约状态趋势' },
  { key: 'ct_invoice', name: '合同开票与收入确认', domain: 'contract', category: '合同分析', chart: 'bar', desc: '开票金额进度、未开票余额与客户分布' },
  { key: 'ct_risk', name: '合同风险与评审分析', domain: 'contract', category: '合同分析', chart: 'donut', desc: '合同评审结果、风险条款与收款逾期风险' },
  { key: 'pu_spend', name: '采购支出与订单分析', domain: 'purchase', category: '采购分析', chart: 'line', desc: '采购申请/订单支出趋势与供应商金额分布' },
  { key: 'pu_supplier', name: '供应商绩效分析', domain: 'purchase', category: '采购分析', chart: 'rank', desc: '供应商质量、交付评分与采购金额排行' },
  { key: 'pu_quality', name: '采购质检合格率分析', domain: 'purchase', category: '采购分析', chart: 'donut', desc: '到货质检结果、不合格项与退货分析' },
  { key: 'pj_progress', name: '项目进度与里程碑分析', domain: 'project', category: '项目分析', chart: 'bar', desc: '项目进度、类型分布与里程碑达成情况' },
  { key: 'pj_cost', name: '项目成本与预算分析', domain: 'project', category: '项目分析', chart: 'bar', desc: '项目预算、实际成本与成本率对比' },
  { key: 'pj_risk', name: '项目风险与问题分析', domain: 'project', category: '项目分析', chart: 'donut', desc: '项目问题、风险等级与影响维度实时统计' },
  { key: 'pj_collect', name: '项目回款与收款计划分析', domain: 'project', category: '项目分析', chart: 'bar', desc: '项目合同额、已回款、回款率与逾期收款计划分析' },
  { key: 'sv_sla', name: '客服 SLA 与工单效率', domain: 'service', category: '客服分析', chart: 'bar', desc: '工单响应率、平均响应时长与优先级分布' },
  { key: 'sv_satisfy', name: '客户满意度分析', domain: 'service', category: '客服分析', chart: 'bar', desc: '满意度调查得分、服务回访与工单评价' },
  { key: 'sv_renew', name: '客户续约与二次经营', domain: 'service', category: '客服分析', chart: 'donut', desc: '续约状态、续约金额与临期风险' },
  { key: 'hr_recruit', name: '招聘与人才漏斗分析', domain: 'hr', category: '人事分析', chart: 'funnel', desc: '招聘岗位、简历状态与人才池转化分析' },
  { key: 'hr_attend', name: '考勤与假期申请分析', domain: 'hr', category: '人事分析', chart: 'donut', desc: '考勤正常率、迟到与请假加班申请统计' },
  { key: 'hr_perform', name: '绩效与培训分析', domain: 'hr', category: '人事分析', chart: 'bar', desc: '绩效等级分布、绩效均分与培训投入' },
  { key: 'hr_cost', name: '人力成本与结构分析', domain: 'hr', category: '人事分析', chart: 'rank', desc: '部门人员结构、薪酬调整与培训成本' },
  { key: 'fn_cash', name: '财务收支与现金流分析', domain: 'finance', category: '财务分析', chart: 'line', desc: '收付款趋势、净现金流与发票规模' },
  { key: 'fn_budget', name: '预算执行分析', domain: 'finance', category: '财务分析', chart: 'rank', desc: '部门预算总额、已使用与执行率排行' },
  { key: 'fn_voucher', name: '凭证与财务申请分析', domain: 'finance', category: '财务分析', chart: 'donut', desc: '会计凭证审核状态与财务申请类型分布' },
  { key: 'ad_expense', name: '行政费用与接待分析', domain: 'admin', category: '行政分析', chart: 'bar', desc: '接待、用餐预算与快递费用统计' },
  { key: 'ad_asset', name: '资产与办公用品分析', domain: 'admin', category: '行政分析', chart: 'donut', desc: '资产价值、办公用品库存与预警分析' },
  { key: 'ad_meeting', name: '会议与公文办理分析', domain: 'admin', category: '行政分析', chart: 'bar', desc: '会议场次、公文办理状态与档案归档情况' },
  { key: 'ad_doc', name: '公文与档案管理分析', domain: 'admin', category: '行政分析', chart: 'donut', desc: '公文类型、办理状态、档案归档与借阅统计' },
  { key: 'mkt_comp', name: '竞争对手与市场洞察', domain: 'market', category: '市场分析', chart: 'rank', desc: '竞争对手赢单率、项目覆盖与威胁分析' }
];

/* 通用：把明细行转表格 */
function rowsTable(columns, rows) { return { columns, rows }; }

/* ==================== 域报表执行器（返回图表/指标/明细规格） ==================== */
export function runDomainReport(key, f = {}) {
  const a = domainAggregates(f);
  const m = a.market, s = a.sales, c = a.contract, p = a.purchase, pj = a.project, sv = a.service, h = a.hr, fn = a.finance, ad = a.admin;
  const rangeLabel = rangeOf(f.range || 'year').label;
  switch (key) {
    case 'mkt_roi':
      return {
        route: '/boards/market', rangeLabel,
        summary: [['活动数量', `${m.count} 场`], ['市场预算', `${fmtWan(m.budget)} 万元`], ['实际成本', `${fmtWan(m.cost)} 万元`], ['线索 ROI', `${m.roi} 条/万元`]],
        chart: { type: 'bar', categories: m.campaignRank.map(x => x.name.length > 10 ? x.name.slice(0, 10) + '…' : x.name), series: [{ name: '预算(万元)', data: m.campaignRank.map(x => round(x.budget / 10000, 2)) }, { name: '成本(万元)', data: m.campaignRank.map(x => round(x.cost / 10000, 2)) }], legend: true },
        table: rowsTable([{ title: '活动名称', key: 'name' }, { title: '类型', key: 'type' }, { title: '状态', key: 'status' }, { title: '预算(元)', key: 'budget' }, { title: '成本(元)', key: 'cost' }, { title: '线索数', key: 'leads' }], m.campaignRank),
        entity: 'campaigns'
      };
    case 'mkt_lead':
      return {
        route: '/boards/market', rangeLabel,
        summary: [['线索总量', `${m.leadSize} 条`], ['已转化', `${m.converted} 条`], ['转化率', `${m.conversionRate}%`], ['来源渠道', `${m.leadBySource.length} 个`]],
        chart: { type: 'donut', data: m.leadBySource },
        table: rowsTable([{ title: '线索名称', key: 'name' }, { title: '客户', key: 'customerName' }, { title: '来源', key: 'source' }, { title: '状态', key: 'status' }, { title: '负责人', key: 'owner' }, { title: '预算(元)', key: 'budget' }], m.leads),
        entity: 'leads'
      };
    case 'sales_target':
      return {
        route: '/boards/sales', rangeLabel,
        summary: [['目标总额', `${fmtWan(s.target)} 万元`], ['已完成', `${fmtWan(s.achieved)} 万元`], ['达成率', `${s.achievementRate}%`], ['预测达成', `${s.forecastRate}%`]],
        chart: { type: 'bar', categories: s.targetRows.map(x => x.owner), series: [{ name: '目标(万元)', data: s.targetRows.map(x => round(x.target / 10000, 2)) }, { name: '完成(万元)', data: s.targetRows.map(x => round(x.achieved / 10000, 2)) }], legend: true },
        table: rowsTable([{ title: '负责人', key: 'owner' }, { title: '部门', key: 'dept' }, { title: '季度', key: 'quarter' }, { title: '目标(元)', key: 'target' }, { title: '完成(元)', key: 'achieved' }, { title: '达成率', key: 'rate' }, { title: '预测(元)', key: 'forecast' }], s.targetRows),
        entity: 'salesTargets'
      };
    case 'sales_forecast':
      return {
        route: '/boards/sales', rangeLabel,
        summary: [['商机数量', `${s.oppCount} 个`], ['商机金额', `${fmtWan(s.oppAmount)} 万元`], ['赢单率', `${s.winRate}%`], ['合同金额', `${fmtWan(s.contractAmount)} 万元`]],
        chart: { type: 'funnel', data: s.funnel.map(x => ({ name: x.stage, value: x.count })) },
        table: rowsTable([{ title: '阶段', key: 'stage' }, { title: '商机数', key: 'count' }, { title: '金额(元)', key: 'amount' }], s.funnel),
        entity: 'opportunities'
      };
    case 'ct_perf':
      return {
        route: '/boards/contract', rangeLabel,
        summary: [['合同数量', `${c.ct.list.length} 份`], ['合同金额', `${fmtWan(c.ct.amount)} 万元`], ['已回款', `${fmtWan(c.ct.received)} 万元`], ['回款率', `${c.ct.collectionRate}%`]],
        chart: { type: 'line', categories: c.ct.buckets.map(x => x.label), series: [{ name: '签约金额(万元)', data: c.ct.trendSign.map(v => round(v / 10000, 2)) }, { name: '回款金额(万元)', data: c.ct.trendPay.map(v => round(v / 10000, 2)) }], legend: true },
        table: rowsTable([{ title: '合同名称', key: 'name' }, { title: '客户', key: 'customerName' }, { title: '金额(元)', key: 'amount' }, { title: '已回款(元)', key: 'received' }, { title: '状态', key: 'status' }, { title: '签订日期', key: 'signDate' }], c.ct.list),
        entity: 'contracts'
      };
    case 'ct_invoice':
      return {
        route: '/boards/contract', rangeLabel,
        summary: [['合同金额', `${fmtWan(c.ct.amount)} 万元`], ['已开票', `${fmtWan(c.invoiced)} 万元`], ['开票率', `${c.invoiceRate}%`], ['未开票', `${fmtWan(c.unreceived)} 万元`]],
        chart: { type: 'bar', categories: c.ct.byCustomer.slice(0, 8).map(x => x.name.length > 8 ? x.name.slice(0, 8) + '…' : x.name), series: [{ name: '合同金额(万元)', data: c.ct.byCustomer.slice(0, 8).map(x => round(x.value / 10000, 2)) }] },
        table: rowsTable([{ title: '发票编号', key: 'code' }, { title: '合同名称', key: 'contractName' }, { title: '客户', key: 'customerName' }, { title: '金额(元)', key: 'amount' }, { title: '类型', key: 'type' }, { title: '状态', key: 'status' }], c.invoices),
        entity: 'invoices'
      };
    case 'ct_risk':
      return {
        route: '/boards/contract', rangeLabel,
        summary: [['评审次数', `${c.reviewCount} 次`], ['通过评审', `${c.passReviews} 次`], ['风险条款', `${c.riskRows.length} 项`], ['逾期收款', `${c.overduePlans.length} 期`]],
        chart: { type: 'donut', data: c.riskLevels.length ? c.riskLevels : [{ name: '暂无风险', value: 1 }] },
        table: rowsTable([{ title: '合同', key: 'contract' }, { title: '风险事项', key: 'title' }, { title: '等级', key: 'level' }, { title: '状态', key: 'status' }], c.riskRows),
        entity: 'contractReviews'
      };
    case 'pu_spend':
      return {
        route: '/boards/purchase', rangeLabel,
        summary: [['采购申请', `${p.reqCount} 条`], ['采购订单', `${p.orderCount} 单`], ['采购金额', `${fmtWan(p.orderAmount)} 万元`], ['合格供应商', `${p.qualifiedSupplier} 家`]],
        chart: { type: 'line', categories: p.pu.buckets.map(x => x.label), series: [{ name: '采购申请(万元)', data: p.trendReq.map(v => round(v / 10000, 2)) }, { name: '采购订单(万元)', data: p.trendOrder.map(v => round(v / 10000, 2)) }], legend: true },
        table: rowsTable([{ title: '订单', key: 'title' }, { title: '供应商', key: 'supplierName' }, { title: '项目', key: 'projectName' }, { title: '金额(元)', key: 'amount' }, { title: '状态', key: 'status' }, { title: '下单日期', key: 'orderDate' }], p.pu.orders),
        entity: 'purchaseOrders'
      };
    case 'pu_supplier':
      return {
        route: '/boards/purchase', rangeLabel,
        summary: [['供应商总数', `${p.supplierCount} 家`], ['合格供应商', `${p.qualifiedSupplier} 家`], ['最高评分', `${p.supplierPerf[0] ? p.supplierPerf[0].total : 0} 分`], ['采购订单', `${p.orderCount} 单`]],
        chart: { type: 'rank', data: p.supplierPerf.slice(0, 8).map(x => ({ name: x.name.slice(0, 10), value: x.total })) },
        table: rowsTable([{ title: '供应商', key: 'name' }, { title: '等级', key: 'level' }, { title: '质量评分', key: 'quality' }, { title: '交付评分', key: 'delivery' }, { title: '综合评分', key: 'total' }], p.supplierPerf),
        entity: 'suppliers'
      };
    case 'pu_quality':
      return {
        route: '/boards/purchase', rangeLabel,
        summary: [['质检批次', `${p.checkCount} 批`], ['合格批次', `${p.qualified} 批`], ['合格率', `${p.passRate}%`], ['退货金额', `${fmtWan(p.returnAmount)} 万元`]],
        chart: { type: 'donut', data: p.checkByResult },
        table: rowsTable([{ title: '质检单号', key: 'code' }, { title: '质检项目', key: 'title' }, { title: '供应商', key: 'supplierName' }, { title: '结果', key: 'result' }, { title: '得分', key: 'score' }, { title: '日期', key: 'date' }], p.checks),
        entity: 'qualityChecks'
      };
    case 'pj_progress':
      return {
        route: '/boards/project', rangeLabel,
        summary: [['项目数量', `${pj.projectCount} 个`], ['在建项目', `${pj.activeCount} 个`], ['平均进度', `${pj.avgProgress}%`], ['逾期里程碑', `${pj.overdueMilestones.length} 项`]],
        chart: { type: 'bar', categories: pj.pj.byType.map(x => x.name), series: [{ name: '项目金额(万元)', data: pj.pj.byType.map(x => round(x.value / 10000, 2)) }] },
        table: rowsTable([{ title: '项目名称', key: 'name' }, { title: '客户', key: 'customer' }, { title: '进度', key: 'progress' }, { title: '阶段', key: 'stage' }, { title: '项目经理', key: 'manager' }, { title: '金额(元)', key: 'amount' }], pj.pj.list),
        entity: 'projects'
      };
    case 'pj_cost':
      return {
        route: '/boards/project', rangeLabel,
        summary: [['项目预算', `${fmtWan(pj.budget)} 万元`], ['实际成本', `${fmtWan(pj.cost)} 万元`], ['成本率', `${pj.costRate}%`], ['回款金额', `${fmtWan(pj.received)} 万元`]],
        chart: { type: 'bar', categories: pj.pj.list.slice(0, 8).map(x => x.name.length > 8 ? x.name.slice(0, 8) + '…' : x.name), series: [{ name: '预算(万元)', data: pj.pj.list.slice(0, 8).map(x => round(num(x.budget) / 10000, 2)) }, { name: '成本(万元)', data: pj.pj.list.slice(0, 8).map(x => round(num(x.cost) / 10000, 2)) }], legend: true },
        table: rowsTable([{ title: '项目名称', key: 'name' }, { title: '预算(元)', key: 'budget' }, { title: '成本(元)', key: 'cost' }, { title: '进度', key: 'progress' }, { title: '状态', key: 'status' }], pj.pj.list),
        entity: 'projects'
      };
    case 'pj_collect':
      return {
        route: '/boards/project', rangeLabel,
        summary: [['项目回款', `${fmtWan(pj.received)} 万元`], ['项目合同额', `${fmtWan(pj.amount)} 万元`], ['回款率', `${pj.collectionRate}%`], ['逾期回款计划', `${c.overduePlans.length} 期`]],
        chart: { type: 'bar', categories: pj.pj.list.slice(0, 8).map(x => x.name.length > 8 ? x.name.slice(0, 8) + '…' : x.name), series: [{ name: '合同额(万元)', data: pj.pj.list.slice(0, 8).map(x => round(num(x.amount) / 10000, 2)) }, { name: '已回款(万元)', data: pj.pj.list.slice(0, 8).map(x => round(num(x.received) / 10000, 2)) }], legend: true },
        table: rowsTable([{ title: '项目名称', key: 'name' }, { title: '客户', key: 'customer' }, { title: '合同额(元)', key: 'amount' }, { title: '已回款(元)', key: 'received' }, { title: '回款率', key: 'receivedRate' }, { title: '状态', key: 'status' }], pj.pj.list),
        entity: 'projects'
      };
    case 'pj_risk':
      return {
        route: '/boards/project', rangeLabel,
        summary: [['风险总数', `${pj.riskCount} 项`], ['未闭环风险', `${pj.openRiskCount} 项`], ['高风险', `${pj.highRiskCount} 项`], ['问题总数', `${pj.issueCount} 个`]],
        chart: { type: 'donut', data: pj.riskByLevel.length ? pj.riskByLevel : [{ name: '暂无风险', value: 1 }] },
        table: rowsTable([{ title: '项目', key: 'projectName' }, { title: '风险事项', key: 'title' }, { title: '等级', key: 'level' }, { title: '影响', key: 'impact' }, { title: '状态', key: 'status' }], pj.risks),
        entity: 'projectRisks'
      };
    case 'sv_sla':
      return {
        route: '/boards/flow', rangeLabel,
        summary: [['工单总量', `${sv.count} 单`], ['未关闭', `${sv.openCount} 单`], ['SLA 响应率', `${sv.slaResponseRate}%`], ['平均响应', `${sv.avgResponseDays} 天`]],
        chart: { type: 'bar', categories: sv.byPriority.map(x => x.name), series: [{ name: '工单数', data: sv.byPriority.map(x => x.value) }] },
        table: rowsTable([{ title: '工单号', key: 'code' }, { title: '标题', key: 'title' }, { title: '客户', key: 'customerName' }, { title: '优先级', key: 'priority' }, { title: '状态', key: 'status' }, { title: '创建日期', key: 'createdAt' }], sv.tickets),
        entity: 'tickets'
      };
    case 'sv_satisfy':
      return {
        route: '/boards/flow', rangeLabel,
        summary: [['满意度调查', `${sv.surveys.length} 份`], ['平均得分', `${sv.satisfaction} 分`], ['服务回访', `${sv.visitCount} 次`], ['服务报告', `${sv.reportCount} 份`]],
        chart: { type: 'bar', categories: sv.surveys.map(x => x.customerName.length > 6 ? x.customerName.slice(0, 6) + '…' : x.customerName), series: [{ name: '满意度得分', data: sv.surveys.map(x => x.score) }] },
        table: rowsTable([{ title: '调查主题', key: 'title' }, { title: '客户', key: 'customerName' }, { title: '得分', key: 'score' }, { title: '状态', key: 'status' }, { title: '日期', key: 'date' }], sv.surveys),
        entity: 'surveys'
      };
    case 'sv_renew':
      return {
        route: '/boards/flow', rangeLabel,
        summary: [['续约机会', `${sv.renewCount} 个`], ['已续约', `${sv.renewed} 个`], ['续约率', `${sv.renewRate}%`], ['续约金额', `${fmtWan(sv.renewAmount)} 万元`]],
        chart: { type: 'donut', data: groupCount(sv.renewals, r => r.status) },
        table: rowsTable([{ title: '客户', key: 'customerName' }, { title: '合同', key: 'contractName' }, { title: '到期日', key: 'expireDate' }, { title: '续约金额(元)', key: 'amount' }, { title: '状态', key: 'status' }, { title: '跟进人', key: 'owner' }], sv.renewals),
        entity: 'renewals'
      };
    case 'hr_recruit':
      return {
        route: '/boards/hr', rangeLabel,
        summary: [['招聘岗位', `${h.jobCount} 个`], ['在招岗位', `${h.jobOpen} 个`], ['简历总数', `${h.resumeCount} 份`], ['人才池', `${h.talentCount} 人`]],
        chart: { type: 'funnel', data: h.resumeByStatus.map(x => ({ name: x.name, value: x.value })) },
        table: rowsTable([{ title: '岗位', key: 'title' }, { title: '部门', key: 'dept' }, { title: '招聘人数', key: 'headcount' }, { title: '状态', key: 'status' }, { title: '发布时间', key: 'publishAt' }], h.jobs),
        entity: 'jobs'
      };
    case 'hr_attend':
      return {
        route: '/boards/hr', rangeLabel,
        summary: [['考勤记录', `${h.attendCount} 条`], ['正常率', `${h.attendanceRate}%`], ['迟到次数', `${h.lateCount} 次`], ['平均工时', `${h.avgHours}h`]],
        chart: { type: 'donut', data: h.byType.length ? h.byType : [{ name: '暂无申请', value: 1 }] },
        table: rowsTable([{ title: '单号', key: 'code' }, { title: '类型', key: 'type' }, { title: '申请人', key: 'applicant' }, { title: '部门', key: 'dept' }, { title: '天数', key: 'days' }, { title: '状态', key: 'status' }], h.requests),
        entity: 'hrRequests'
      };
    case 'hr_perform':
      return {
        route: '/boards/hr', rangeLabel,
        summary: [['绩效记录', `${h.performance.length} 条`], ['绩效均分', `${h.perfAvg} 分`], ['培训场次', `${h.trainingCount} 场`], ['培训人次', `${h.trainingParticipants} 人次`]],
        chart: { type: 'bar', categories: h.levelDist.map(x => x.name + ' 级'), series: [{ name: '人数', data: h.levelDist.map(x => x.value) }] },
        table: rowsTable([{ title: '姓名', key: 'name' }, { title: '部门', key: 'dept' }, { title: '自评', key: 'selfScore' }, { title: '主管评分', key: 'managerScore' }, { title: '最终得分', key: 'finalScore' }, { title: '等级', key: 'level' }], h.performance),
        entity: 'performance'
      };
    case 'hr_cost':
      return {
        route: '/boards/hr', rangeLabel,
        summary: [['员工总数', `${h.employeeCount} 人`], ['部门数', `${h.byDept.length} 个`], ['培训投入', `${fmtWan(h.trainingFee)} 万元`], ['薪酬调整', `${fmtWan(h.adjustmentAmount)} 万元`]],
        chart: { type: 'rank', data: h.byDept.map(x => ({ name: x.name, value: x.value })) },
        table: rowsTable([{ title: '部门', value: r => r.name }, { title: '人数', value: r => r.value }], h.byDept),
        entity: 'employees'
      };
    case 'fn_cash':
      return {
        route: '/boards/finance', rangeLabel,
        summary: [['收款金额', `${fmtWan(fn.income)} 万元`], ['付款金额', `${fmtWan(fn.outcome)} 万元`], ['净现金流', `${fmtWan(fn.net)} 万元`], ['发票金额', `${fmtWan(fn.invoiceAmount)} 万元`]],
        chart: { type: 'line', categories: fn.buckets.map(x => x.label), series: [{ name: '收款(万元)', data: fn.trendIn.map(v => round(v / 10000, 2)) }, { name: '付款(万元)', data: fn.trendOut.map(v => round(v / 10000, 2)) }], legend: true },
        table: rowsTable([{ title: '流水号', key: 'code' }, { title: '类型', key: 'type' }, { title: '合同/事项', key: 'contractName' }, { title: '金额(元)', key: 'amount' }, { title: '日期', key: 'date' }, { title: '状态', key: 'status' }], fn.payments),
        entity: 'payments'
      };
    case 'fn_budget':
      return {
        route: '/boards/finance', rangeLabel,
        summary: [['预算总额', `${fmtWan(fn.budgetTotal)} 万元`], ['已使用', `${fmtWan(fn.budgetUsed)} 万元`], ['执行率', `${fn.budgetRate}%`], ['超支部门', `${fn.budgetRows.filter(b => b.rate > 100).length} 个`]],
        chart: { type: 'rank', data: fn.budgetRows.map(x => ({ name: x.dept, value: x.rate })) },
        table: rowsTable([{ title: '部门', key: 'dept' }, { title: '预算(元)', key: 'total' }, { title: '已使用(元)', key: 'used' }, { title: '执行率', key: 'rate' }], fn.budgetRows),
        entity: 'budgets'
      };
    case 'fn_voucher':
      return {
        route: '/boards/finance', rangeLabel,
        summary: [['凭证数量', `${fn.voucherCount} 张`], ['凭证金额', `${fmtWan(fn.voucherAmount)} 万元`], ['待审核', `${fn.voucherPending} 张`], ['财务申请', `${fn.requestCount} 条`]],
        chart: { type: 'donut', data: fn.byRequestType.length ? fn.byRequestType.map(x => ({ name: x.name, value: round(x.value / 10000, 2) })) : [{ name: '暂无申请', value: 1 }] },
        table: rowsTable([{ title: '凭证号', key: 'code' }, { title: '摘要', key: 'title' }, { title: '借方科目', key: 'debit' }, { title: '贷方科目', key: 'credit' }, { title: '金额(元)', key: 'amount' }, { title: '状态', key: 'status' }], fn.vouchers),
        entity: 'vouchers'
      };
    case 'ad_expense':
      return {
        route: '/boards/admin', rangeLabel,
        summary: [['接待场次', `${ad.receptionCount} 次`], ['接待预算', `${fmtWan(ad.receptionBudget)} 万元`], ['用餐费用', `${fmtWan(ad.mealBudget)} 万元`], ['快递费用', `${fmtWan(ad.expressFee)} 万元`]],
        chart: { type: 'bar', categories: ad.receptions.map(x => x.company || x.title), series: [{ name: '接待预算(元)', data: ad.receptions.map(x => x.budget) }] },
        table: rowsTable([{ title: '接待事项', key: 'title' }, { title: '来访单位', key: 'company' }, { title: '日期', key: 'date' }, { title: '预算(元)', key: 'budget' }, { title: '状态', key: 'status' }], ad.receptions),
        entity: 'receptions'
      };
    case 'ad_asset':
      return {
        route: '/boards/admin', rangeLabel,
        summary: [['资产数量', `${ad.assetCount} 件`], ['资产价值', `${fmtWan(ad.assetValue)} 万元`], ['办公用品', `${ad.supplies.length} 种`], ['库存预警', `${ad.supplyWarnCount} 项`]],
        chart: { type: 'donut', data: groupCount(ad.assets, a => a.category) },
        table: rowsTable([{ title: '资产编码', key: 'code' }, { title: '资产名称', key: 'name' }, { title: '使用部门', key: 'dept' }, { title: '价值(元)', key: 'value' }, { title: '状态', key: 'status' }], ad.assets),
        entity: 'assets'
      };
    case 'ad_meeting':
      return {
        route: '/boards/admin', rangeLabel,
        summary: [['会议场次', `${ad.meetingCount} 场`], ['来访登记', `${ad.visitorCount} 人`], ['公文数量', `${ad.docCount} 件`], ['档案数量', `${ad.archiveCount} 卷`]],
        chart: { type: 'bar', categories: ad.meetingByType.map(x => x.name), series: [{ name: '会议场次', data: ad.meetingByType.map(x => x.value) }] },
        table: rowsTable([{ title: '会议主题', key: 'title' }, { title: '会议室', key: 'room' }, { title: '日期', key: 'date' }, { title: '时间', value: r => `${r.start}-${r.end}` }, { title: '状态', key: 'status' }], ad.meetings),
        entity: 'meetings'
      };
    case 'ad_doc':
      return {
        route: '/boards/admin', rangeLabel,
        summary: [['公文数量', `${ad.docCount} 件`], ['待办公文', `${ad.docPending} 件`], ['超期公文', `${ad.docOverdue} 件`], ['档案归档', `${ad.archiveCount} 卷`]],
        chart: { type: 'donut', data: ad.docByStatus.length ? ad.docByStatus : [{ name: '暂无公文', value: 1 }] },
        table: rowsTable([{ title: '公文编号', key: 'code' }, { title: '标题', key: 'title' }, { title: '类型', key: 'type' }, { title: '紧急程度', key: 'urgency' }, { title: '状态', key: 'status' }, { title: '收文日期', key: 'receiveDate' }], ad.docs),
        entity: 'officialDocs'
      };
    case 'mkt_comp':
      return {
        route: '/boards/market', rangeLabel,
        summary: [['竞争对手', `${m.competitors.length} 家`], ['最高赢单率', `${m.competitorTop ? m.competitorTop.winRate : 0}%`], ['竞争项目', `${sum(m.competitors, c => c.projects)} 个`], ['客户回访', `${m.visitCount} 次`]],
        chart: { type: 'rank', data: m.competitors.slice().sort((a, b) => num(b.winRate) - num(a.winRate)).map(x => ({ name: x.name, value: x.winRate })) },
        table: rowsTable([{ title: '竞争对手', key: 'name' }, { title: '行业', key: 'industry' }, { title: '赢单率', key: 'winRate' }, { title: '项目数', key: 'projects' }, { title: '主要威胁', key: 'threats' }], m.competitors),
        entity: 'competitors'
      };
    default:
      return runDomainReport('ct_perf', f);
  }
}

/* ==================== 报表设计器：数据集 / 维度 / 指标 ==================== */
export const DESIGNER_DATASETS = [
  { key: 'contracts', label: '合同数据', entity: 'contracts', route: '/contracts', dateField: 'signDate', rows: () => contracts(),
    dims: [{ key: 'dept', label: '部门', get: r => userDept(r.owner) }, { key: 'customer', label: '客户', get: r => r.customerName }, { key: 'month', label: '月份', get: r => monthKey(r.signDate) }, { key: 'status', label: '状态', get: r => r.status }, { key: 'owner', label: '负责人', get: r => userName(r.owner) }, { key: 'type', label: '合同类型', get: r => r.type }],
    metrics: [{ key: 'amount', label: '合同金额(元)', agg: 'sum', field: 'amount' }, { key: 'count', label: '合同数量', agg: 'count' }, { key: 'avgAmount', label: '平均合同额(元)', agg: 'avg', field: 'amount' }, { key: 'received', label: '已回款(元)', agg: 'sum', field: 'received' }] },
  { key: 'projects', label: '项目数据', entity: 'projects', route: '/projects', dateField: 'start', rows: () => projects(),
    dims: [{ key: 'manager', label: '项目经理', get: r => userName(r.manager) }, { key: 'type', label: '项目类型', get: r => r.type }, { key: 'stage', label: '项目阶段', get: r => r.stage }, { key: 'customer', label: '客户', get: r => r.customer }, { key: 'month', label: '月份', get: r => monthKey(r.start) }],
    metrics: [{ key: 'amount', label: '项目金额(元)', agg: 'sum', field: 'amount' }, { key: 'count', label: '项目数量', agg: 'count' }, { key: 'budget', label: '预算金额(元)', agg: 'sum', field: 'budget' }, { key: 'avgProgress', label: '平均进度(%)', agg: 'avg', field: 'progress' }] },
  { key: 'purchaseOrders', label: '采购订单', entity: 'purchaseOrders', route: '/purchase/center', dateField: 'orderDate', rows: () => purchaseOrders(),
    dims: [{ key: 'supplier', label: '供应商', get: r => r.supplierName }, { key: 'project', label: '项目', get: r => r.projectName }, { key: 'status', label: '状态', get: r => r.status }, { key: 'month', label: '月份', get: r => monthKey(r.orderDate) }],
    metrics: [{ key: 'amount', label: '采购金额(元)', agg: 'sum', field: 'amount' }, { key: 'count', label: '订单数量', agg: 'count' }, { key: 'avgAmount', label: '平均订单额(元)', agg: 'avg', field: 'amount' }] },
  { key: 'expenseClaims', label: '费用报销', entity: 'expenseClaims', route: '/finance/center?tab=expense', dateField: 'createdAt', rows: () => expenseClaims(),
    dims: [{ key: 'type', label: '费用类型', get: r => r.type }, { key: 'dept', label: '部门', get: r => r.dept }, { key: 'status', label: '状态', get: r => r.status }, { key: 'applicant', label: '申请人', get: r => r.applicant }, { key: 'month', label: '月份', get: r => monthKey(r.createdAt) }],
    metrics: [{ key: 'amount', label: '报销金额(元)', agg: 'sum', field: 'amount' }, { key: 'count', label: '报销单数', agg: 'count' }, { key: 'avgAmount', label: '平均报销额(元)', agg: 'avg', field: 'amount' }] },
  { key: 'tickets', label: '服务工单', entity: 'tickets', route: '/service/tickets', dateField: 'createdAt', rows: () => tickets(),
    dims: [{ key: 'status', label: '工单状态', get: r => r.status }, { key: 'priority', label: '优先级', get: r => r.priority }, { key: 'type', label: '工单类型', get: r => r.type }, { key: 'assignee', label: '处理人', get: r => r.assignee }, { key: 'customer', label: '客户', get: r => r.customerName }],
    metrics: [{ key: 'count', label: '工单数量', agg: 'count' }, { key: 'slaHours', label: '平均SLA时长(h)', agg: 'avg', field: 'slaHours' }] },
  { key: 'employees', label: '员工数据', entity: 'employees', route: '/hr/center', dateField: 'joinDate', rows: () => employees(),
    dims: [{ key: 'dept', label: '部门', get: r => r.dept }, { key: 'post', label: '岗位', get: r => r.post }, { key: 'role', label: '角色', get: r => r.role }, { key: 'status', label: '在职状态', get: r => r.status }],
    metrics: [{ key: 'count', label: '员工数量', agg: 'count' }] },
  { key: 'payments', label: '收付款流水', entity: 'payments', route: '/finance/center', dateField: 'date', rows: () => payments(),
    dims: [{ key: 'type', label: '收付类型', get: r => r.type }, { key: 'customer', label: '客户/供应商', get: r => r.customerName || r.supplierName }, { key: 'status', label: '状态', get: r => r.status }, { key: 'month', label: '月份', get: r => monthKey(r.date) }],
    metrics: [{ key: 'amount', label: '金额(元)', agg: 'sum', field: 'amount' }, { key: 'count', label: '流水笔数', agg: 'count' }, { key: 'avgAmount', label: '平均金额(元)', agg: 'avg', field: 'amount' }] },
  { key: 'campaigns', label: '市场活动', entity: 'campaigns', route: '/boards/market', dateField: 'startDate', rows: () => campaigns(),
    dims: [{ key: 'type', label: '活动类型', get: r => r.type }, { key: 'status', label: '活动状态', get: r => r.status }, { key: 'owner', label: '负责人', get: r => r.owner }, { key: 'month', label: '月份', get: r => monthKey(r.startDate) }],
    metrics: [{ key: 'budget', label: '活动预算(元)', agg: 'sum', field: 'budget' }, { key: 'cost', label: '实际成本(元)', agg: 'sum', field: 'cost' }, { key: 'leads', label: '获取线索(条)', agg: 'sum', field: 'leads' }, { key: 'count', label: '活动数量', agg: 'count' }] },
  { key: 'leads', label: '市场线索', entity: 'leads', route: '/boards/market', dateField: 'createdAt', rows: () => leads(),
    dims: [{ key: 'source', label: '线索来源', get: r => r.source }, { key: 'status', label: '线索状态', get: r => r.status }, { key: 'owner', label: '负责人', get: r => r.owner }, { key: 'month', label: '月份', get: r => monthKey(r.createdAt) }],
    metrics: [{ key: 'count', label: '线索数量', agg: 'count' }, { key: 'budget', label: '线索预算(元)', agg: 'sum', field: 'budget' }, { key: 'avgBudget', label: '平均预算(元)', agg: 'avg', field: 'budget' }] },
  { key: 'projectIssues', label: '项目问题', entity: 'projectIssues', route: '/boards/project', dateField: 'createdAt', rows: () => projectIssues(),
    dims: [{ key: 'project', label: '项目', get: r => r.projectName }, { key: 'level', label: '问题等级', get: r => r.level }, { key: 'status', label: '状态', get: r => r.status }, { key: 'owner', label: '负责人', get: r => r.owner }],
    metrics: [{ key: 'count', label: '问题数量', agg: 'count' }] },
  { key: 'projectRisks', label: '项目风险', entity: 'projectRisks', route: '/boards/project', dateField: 'createdAt', rows: () => projectRisks(),
    dims: [{ key: 'project', label: '项目', get: r => r.projectName }, { key: 'level', label: '风险等级', get: r => r.level }, { key: 'impact', label: '影响维度', get: r => r.impact }, { key: 'status', label: '状态', get: r => r.status }],
    metrics: [{ key: 'count', label: '风险数量', agg: 'count' }, { key: 'avgProb', label: '平均概率(%)', agg: 'avg', field: 'probability' }] },
  { key: 'hrRequests', label: '人事申请', entity: 'hrRequests', route: '/hr/center', dateField: 'createdAt', rows: () => hrRequests(),
    dims: [{ key: 'type', label: '申请类型', get: r => r.type }, { key: 'dept', label: '部门', get: r => r.dept }, { key: 'status', label: '状态', get: r => r.status }, { key: 'applicant', label: '申请人', get: r => r.applicant }],
    metrics: [{ key: 'count', label: '申请数量', agg: 'count' }, { key: 'days', label: '累计天数', agg: 'sum', field: 'days' }] },
  { key: 'officialDocs', label: '公文数据', entity: 'officialDocs', route: '/docs/official', dateField: 'receiveDate', rows: () => officialDocs(),
    dims: [{ key: 'type', label: '公文类型', get: r => r.type }, { key: 'status', label: '办理状态', get: r => r.status }, { key: 'urgency', label: '紧急程度', get: r => r.urgency }, { key: 'from', label: '来文单位', get: r => r.from }],
    metrics: [{ key: 'count', label: '公文数量', agg: 'count' }, { key: 'attachments', label: '附件数量', agg: 'sum', field: 'attachments' }] },
  { key: 'salesTargets', label: '销售目标', entity: 'salesTargets', route: '/boards/sales', dateField: '', rows: () => salesTargets(),
    dims: [{ key: 'owner', label: '负责人', get: r => r.owner }, { key: 'dept', label: '部门', get: r => r.dept }, { key: 'quarter', label: '季度', get: r => r.quarter }, { key: 'year', label: '年度', get: r => r.year }],
    metrics: [{ key: 'target', label: '目标金额(元)', agg: 'sum', field: 'target' }, { key: 'achieved', label: '完成金额(元)', agg: 'sum', field: 'achieved' }, { key: 'rate', label: '完成率(%)', agg: 'ratio', numField: 'achieved', denField: 'target', scale: 100 }, { key: 'forecastRate', label: '预测达成率(%)', agg: 'ratio', numField: 'forecast', denField: 'target', scale: 100 }] },
  { key: 'qualityChecks', label: '采购质检', entity: 'qualityChecks', route: '/boards/purchase', dateField: 'date', rows: () => qualityChecks(),
    dims: [{ key: 'supplier', label: '供应商', get: r => r.supplierName }, { key: 'result', label: '质检结果', get: r => r.result }, { key: 'checker', label: '质检人', get: r => r.checker }],
    metrics: [{ key: 'count', label: '质检批次', agg: 'count' }, { key: 'avgScore', label: '平均得分', agg: 'avg', field: 'score' }] }
];
export const DESIGNER_CHART_TYPES = [
  { key: 'bar', label: '柱状图', icon: 'chart-column' },
  { key: 'line', label: '折线图', icon: 'chart-line' },
  { key: 'donut', label: '饼图', icon: 'chart-pie' },
  { key: 'funnel', label: '漏斗图', icon: 'chart-no-axes-combined' },
  { key: 'radar', label: '雷达图', icon: 'activity' }
];
export function designerDataset(key) { return DESIGNER_DATASETS.find(d => d.key === key) || DESIGNER_DATASETS[0]; }
export function designerConfigDefault() {
  const ds = DESIGNER_DATASETS[0];
  return { dataset: ds.key, dimension: ds.dims[0].key, metric: ds.metrics[0].key, chart: 'bar', range: 'year', topN: 8, name: '' };
}
export function runDesigner(config = {}) {
  const ds = designerDataset(config.dataset);
  const dim = ds.dims.find(d => d.key === config.dimension) || ds.dims[0];
  const metric = ds.metrics.find(m => m.key === config.metric) || ds.metrics[0];
  const range = rangeOf(config.range || 'year');
  let rows = ds.rows();
  if (ds.dateField) rows = rows.filter(r => inRange(r[ds.dateField] || r.createdAt, range));
  const map = new Map();
  rows.forEach(r => {
    const k = dim.get(r) || '未分类';
    if (!map.has(k)) map.set(k, { name: String(k), count: 0, sum: 0, num: 0, den: 0 });
    const g = map.get(k);
    g.count += 1;
    g.sum += num(r[metric.field]);
    if (metric.agg === 'ratio') { g.num += num(r[metric.numField]); g.den += num(r[metric.denField]); }
  });
  let groups = [...map.values()].map(g => {
    let value = 0;
    if (metric.agg === 'count') value = g.count;
    else if (metric.agg === 'avg') value = g.count ? round(g.sum / g.count, 2) : 0;
    else if (metric.agg === 'ratio') value = g.den ? round(g.num / g.den * num(metric.scale || 100), 2) : 0;
    else value = round(g.sum, 2);
    return { name: g.name, value };
  });
  const isMonth = dim.key === 'month';
  groups.sort((a, b) => isMonth ? String(a.name).localeCompare(String(b.name)) : b.value - a.value);
  const topN = Math.max(2, Math.min(20, num(config.topN) || 8));
  const top = isMonth ? groups : groups.slice(0, topN);
  const total = (metric.agg === 'avg' || metric.agg === 'ratio')
    ? (top.length ? round(avg(top, g => g.value), 2) : 0)
    : round(top.reduce((s, g) => s + num(g.value), 0), 2);
  return {
    dataset: ds, dimension: dim, metric, range, groups: top, allGroups: groups, total, rowCount: rows.length,
    labels: top.map(g => g.name), values: top.map(g => g.value)
  };
}


/* ==================== 9 大域业务过程（第二轮） ==================== */
function domainMetrics(id, agg) {
  const m = agg.market, s = agg.sales, c = agg.contract, p = agg.purchase, pj = agg.project, sv = agg.service, h = agg.hr, fn = agg.finance, ad = agg.admin;
  const map = {
    market: [['新增线索', `${m.leadSize} 条`], ['市场活动', `${m.count} 场`], ['线索转化率', `${m.conversionRate}%`]],
    sales: [['商机数量', `${s.oppCount} 个`], ['目标达成率', `${s.achievementRate}%`], ['赢单率', `${s.winRate}%`]],
    contract: [['合同金额', `${fmtWan(c.ct.amount)} 万`], ['回款率', `${c.ct.collectionRate}%`], ['风险条款', `${c.riskRows.length} 项`]],
    purchase: [['采购金额', `${fmtWan(p.orderAmount)} 万`], ['质检合格率', `${p.passRate}%`], ['询价单', `${p.inquiryCount} 单`]],
    project: [['在建项目', `${pj.activeCount} 个`], ['风险预警', `${pj.highRiskCount + pj.highIssueCount} 项`], ['平均进度', `${pj.avgProgress}%`]],
    service: [['服务工单', `${sv.count} 单`], ['SLA 响应率', `${sv.slaResponseRate}%`], ['满意度', `${sv.satisfaction}`]],
    hr: [['待审申请', `${h.pendingCount} 条`], ['在招岗位', `${h.jobOpen} 个`], ['培训场次', `${h.trainingCount} 场`]],
    finance: [['收款金额', `${fmtWan(fn.income)} 万`], ['付款金额', `${fmtWan(fn.outcome)} 万`], ['预算执行', `${fn.budgetRate}%`]],
    admin: [['公文数量', `${ad.docCount} 件`], ['待办公文', `${ad.docPending} 件`], ['库存预警', `${ad.supplyWarnCount} 项`]]
  };
  return map[id] || [];
}
function domainWarn(id, agg, flow) {
  const m = agg.market, s = agg.sales, c = agg.contract, p = agg.purchase, pj = agg.project, sv = agg.service, h = agg.hr, fn = agg.finance, ad = agg.admin;
  switch (id) {
    case 'market': return m.campaignRank.filter(x => x.cost > x.budget).length + m.leads.filter(l => l.status === '待分配').length;
    case 'sales': return s.opps.filter(o => !['赢单', '输单'].includes(o.stage) && daysAgo(o.lastActivity) > 14).length + s.targetRows.filter(t => t.rate < 100).length;
    case 'contract': return c.overduePlans.length + c.riskRows.length;
    case 'purchase': return p.unqualified.length + p.returns.filter(r => r.status === '处理中').length;
    case 'project': return pj.highIssueCount + pj.highRiskCount + pj.overdueMilestones.length;
    case 'service': return sv.highCount + sv.renewRisk;
    case 'hr': return h.requests.filter(r => r.status === '审批中' && (daysAgo(r.createdAt) || 0) > 2).length;
    case 'finance': return fn.pendingReq + fn.budgetRows.filter(b => b.rate > 95).length;
    case 'admin': return ad.docOverdue + ad.supplyWarnCount + ad.seals.filter(s => s.status === '审批中').length;
    default: return 0;
  }
}
function processRisks9(agg, flow) {
  const risks = [];
  agg.project.risks.filter(r => r.level === '高' && r.status === '跟进中').slice(0, 2).forEach(r => risks.push({ type: '项目风险', level: 'red', text: `「${r.projectName}」高风险：${r.title}（影响${r.impact}）`, link: '/boards/project' }));
  agg.project.issues.filter(i => i.level === '高' && ['处理中', '待处理'].includes(i.status)).slice(0, 2).forEach(i => risks.push({ type: '项目问题', level: 'orange', text: `「${i.projectName}」高优先级问题：${i.title}`, link: '/boards/project' }));
  agg.admin.docs.filter(d => !['已办结', '已归档'].includes(d.status) && toDate(d.dueDate) && toDate(d.dueDate) < startOfDay(new Date())).slice(0, 2).forEach(d => risks.push({ type: '公文超期', level: 'orange', text: `公文「${d.title}」已超期未办结（${d.handler}）`, link: '/docs/official' }));
  agg.purchase.unqualified.slice(0, 2).forEach(q => risks.push({ type: '质检异常', level: 'orange', text: `「${q.title}」质检不合格（${q.supplierName}，${q.score} 分）`, link: '/boards/purchase' }));
  agg.admin.supplyWarns.slice(0, 2).forEach(s => risks.push({ type: '库存预警', level: 'blue', text: `办公用品「${s.name}」库存 ${s.stock}${s.unit}，低于预警线 ${s.warningLine}`, link: '/admin/facility' }));
  agg.finance.requests.filter(r => r.status === '已驳回').slice(0, 2).forEach(r => risks.push({ type: '财务退回', level: 'orange', text: `${r.type}「${r.title}」被驳回，金额 ${fmtWan(r.amount)} 万元`, link: '/boards/finance' }));
  agg.service.tickets.filter(t => t.status !== '已关闭' && t.priority === '高').slice(0, 2).forEach(t => risks.push({ type: '服务风险', level: 'orange', text: `高优先级工单「${t.title}」未关闭（${t.customerName}）`, link: '/service/tickets' }));
  agg.contract.overduePlans.slice(0, 2).forEach(o => risks.push({ type: '回款逾期', level: 'red', text: `「${o.contract.name}」${o.plan.name} 逾期未收款 ${fmtWan(o.plan.amount - num(o.plan.received))} 万元`, link: '/contracts' }));
  agg.sales.opps.filter(o => !['赢单', '输单'].includes(o.stage) && daysAgo(o.lastActivity) > 14).slice(0, 1).forEach(o => risks.push({ type: '商机停滞', level: 'orange', text: `商机「${o.name}」超过 14 天未更新（${o.owner}）`, link: '/crm/opportunities' }));
  flow.overdueTasks.slice(0, 2).forEach(t => risks.push({ type: '流程超期', level: 'red', text: `流程任务「${t.title}」超期未处理（${t.nodeName}）`, link: '/workflow' }));
  return risks.slice(0, 10);
}
export function processOverview9(rangeKey = '30d') {
  const range = rangeOf(rangeKey);
  const flow = flowReport({ range: rangeKey });
  const agg = domainAggregates({ range: rangeKey });
  const defs = flowDefs();
  const catStats = new Map(flow.byCategory.map(c => [c.name, c]));
  const flowRowsByCat = new Map();
  flow.flowRows.forEach(r => { const arr = flowRowsByCat.get(r.category) || []; arr.push(r); flowRowsByCat.set(r.category, arr); });
  const stages = DOMAIN_META.map(meta => {
    const cat = catStats.get(meta.category) || {};
    const catDefs = defs.filter(d => d.category === meta.category);
    const catFlows = flowRowsByCat.get(meta.category) || [];
    const flows = (catFlows.length ? catFlows : catDefs.map(d => ({ name: d.name, total: 0 }))).slice(0, 3).map(f => ({ name: f.name, total: f.total || 0 }));
    return {
      ...meta,
      flows,
      metrics: domainMetrics(meta.id, agg),
      warn: domainWarn(meta.id, agg, flow),
      flowDefs: catDefs.length,
      flowTotal: cat.total || 0,
      flowRunning: cat.running || 0,
      flowDone: cat.done || 0,
      flowPending: cat.pending || 0,
      flowOverdue: cat.overdue || 0,
      flowHours: cat.avgHours || 0,
      flowTimely: cat.timelyRate != null ? cat.timelyRate : 100
    };
  });
  const flowDomainRows = stages.map(s => ({
    name: s.name, short: s.short, category: s.category, defs: s.flowDefs, total: s.flowTotal,
    running: s.flowRunning, done: s.flowDone, pending: s.flowPending, overdue: s.flowOverdue,
    avgHours: s.flowHours, timelyRate: s.flowTimely
  }));
  const flowTotalDefs = defs.length;
  const coveredDomains = stages.filter(s => s.flowDefs > 0).length;
  const risks = processRisks9(agg, flow);
  const kpis = [
    { label: '业务域覆盖', value: `${coveredDomains}/${DOMAIN_META.length}`, unit: '' },
    { label: '流程模板', value: flowTotalDefs, unit: '条' },
    { label: '在办流程', value: flow.running, unit: '个' },
    { label: '本期发起流程', value: flow.total, unit: '个' },
    { label: '平均处理时长', value: flow.avgHours || '--', unit: flow.avgHours ? 'h' : '' },
    { label: '超期任务', value: flow.overdueTasks.length, unit: '条' }
  ];
  const dataflow = [
    { title: '业务动作', icon: 'mouse-pointer-click', items: [
      `客户跟进 ${customers().reduce((s, c) => s + (c.followUps || []).length, 0) + opportunities().reduce((s, o) => s + (o.activities || []).length, 0)} 次`,
      `合同签订 ${contracts().length} 份`, `收款登记 ${payments().filter(p => p.type === '收款').length} 笔`,
      `项目任务 ${projects().reduce((s, p) => s + (p.tasks || []).length, 0)} 项`, `工单处理 ${tickets().reduce((s, t) => s + (t.records || []).length, 0)} 次`,
      `培训场次 ${trainings().length} 场`] },
    { title: '数据沉淀', icon: 'database', items: [
      `客户 ${customers().length} 家`, `商机 ${opportunities().length} 个`, `合同 ${contracts().length} 份`, `项目 ${projects().length} 个`,
      `采购订单 ${purchaseOrders().length} 单`, `收款流水 ${payments().length} 笔`, `业务集合 ${30}+ 个`] },
    { title: '流程流转', icon: 'git-branch', items: [
      `流程模板 ${flowTotalDefs} 条`, `流程实例 ${flow.total} 个`, `待办任务 ${flow.pendingTasks} 条`, `办结流程 ${flow.approved} 个`,
      `办结率 ${pct(flow.approved, flow.total)}%`, `平均时长 ${flow.avgHours || '--'}h`, `业务域 ${coveredDomains} 个`] },
    { title: '经营分析', icon: 'bar-chart-3', items: [
      `报表定义 ${reportDefinitions().length} 张`, `9 域报表 ${DOMAIN_REPORTS.length} 张`, `业务看板 ${DOMAIN_META.length} 个`,
      `订阅任务 ${subscriptionRows().length} 个`, `知识文档 ${knowledgeDocs().length} 篇`, `客户360 ${customers().length} 家`] }
  ];
  const stageOps = stages.map(s => ({
    name: s.short,
    value: ({
      market: agg.market.leadSize, sales: agg.sales.oppCount, contract: agg.contract.ct.list.length,
      purchase: agg.purchase.orderCount, project: agg.project.activeCount, service: agg.service.count,
      hr: agg.hr.requestCount, finance: agg.finance.paymentCount, admin: agg.admin.docCount
    })[s.id] || 0,
    unit: ({ market: '条', sales: '个', contract: '份', purchase: '单', project: '个', service: '单', hr: '条', finance: '笔', admin: '件' })[s.id] || '项'
  }));
  return {
    range, stages, flow, risks, kpis, dataflow, stageOps, flowDomainRows,
    defsCount: flowTotalDefs, coveredDomains,
    domainCharts: {
      defs: stages.map(s => ({ name: s.short, value: s.flowDefs })),
      instances: stages.map(s => ({ name: s.short, value: s.flowTotal })),
      hours: stages.map(s => ({ name: s.short, value: s.flowHours }))
    },
    agg
  };
}

/* ==================== 注册（幂等种子） ==================== */
export function register(BizIns) {
  try { ensureSeeds(); } catch (e) { console.warn('[analytics] seed', e.message); }
}
export default { register };
