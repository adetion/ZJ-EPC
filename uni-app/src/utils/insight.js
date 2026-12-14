/* ============================================================
   中建数智移动端 · 领导决策分析聚合（纯计算，只读 store）
   ============================================================ */
import {
  store, projects, leadStats, projectStats, projectRisks, projectIssues,
  projectOverdueTasks, projectMembers, approvals, hrMetrics, alerts
} from '../store/index.js';
import { money, num, date, today, addDays, daysBetween } from './format.js';

const CONTRACT_ALL = () => store.db.contracts || [];
const PAYMENT_ALL = () => store.db.payments || [];
const COST_ALL = () => store.db.projectCosts || [];
const EMP_ALL = () => (store.db.employees || []).filter(e => e.status === '在职');
const PERF_ALL = () => store.db.performance || [];
const ATTEND_ALL = () => store.db.attendance || [];

/* 最近 N 个月（含当月） */
export function monthsBack(n = 6) {
  const out = [];
  const d = new Date();
  d.setDate(1);
  for (let i = n - 1; i >= 0; i--) {
    const x = new Date(d.getFullYear(), d.getMonth() - i, 1);
    const key = x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0');
    out.push({ key, label: (x.getMonth() + 1) + '月' });
  }
  return out;
}
const wan = (v) => Math.round(Number(v || 0) / 1000) / 10; // 元 → 万元（1 位小数）
export { wan as toWan };
const sum = (arr, fn) => arr.reduce((s, x) => s + Number(fn(x) || 0), 0);
const uniq = (arr) => [...new Set(arr.filter(Boolean))];
const activeRisk = (r) => r.status !== '已关闭' && r.status !== '已缓解';
const activeIssue = (r) => r.status !== '已解决';

/* ==================== 经营 ==================== */
export function businessInsight() {
  const stats = leadStats();
  const months = monthsBack(6);
  const signTrend = months.map(m => wan(sum(CONTRACT_ALL().filter(c => String(c.signDate || '').slice(0, 7) === m.key), c => c.amount)));
  const payTrend = months.map(m => wan(sum(PAYMENT_ALL().filter(x => String(x.date || '').slice(0, 7) === m.key && (x.type === '收款' || !x.type)), x => x.amount)));
  const categories = stats.categories.slice().sort((a, b) => b.value - a.value).slice(0, 7).map(c => ({ name: c.name, value: wan(c.value) }));
  const contracts = CONTRACT_ALL();
  const payments = PAYMENT_ALL();
  const customerMap = {};
  contracts.forEach(c => {
    const key = c.customerName || c.customer || '未分类客户';
    if (!customerMap[key]) customerMap[key] = { name: key, amount: 0, received: 0, count: 0 };
    customerMap[key].amount += Number(c.amount || 0);
    customerMap[key].count += 1;
  });
  const contractById = {};
  contracts.forEach(c => { contractById[c.id] = c; });
  payments.filter(p => p.type === '收款' || !p.type).forEach(p => {
    const c = contractById[p.contractId];
    const key = (c && (c.customerName || c.customer)) || p.customerName;
    if (key && customerMap[key]) customerMap[key].received += Number(p.amount || 0);
  });
  const stageOrder = ['未开始', '进行中', '验收交付', '已结项'];
  const stageMap = {};
  projects().forEach(p => { const k = p.status || '其他'; stageMap[k] = (stageMap[k] || 0) + 1; });
  const stageFunnel = stageOrder.filter(k => stageMap[k]).map(k => ({ name: k, value: stageMap[k] }))
    .concat(Object.keys(stageMap).filter(k => stageOrder.indexOf(k) < 0).map(k => ({ name: k, value: stageMap[k] })));
  const customers = Object.values(customerMap)
    .map(c => ({ ...c, rate: c.amount ? Math.round(c.received / c.amount * 1000) / 10 : 0, amountText: money(c.amount), receivedText: money(c.received) }))
    .sort((a, b) => b.amount - a.amount).slice(0, 5);
  const typeMap = {};
  projects().forEach(p => {
    const s = projectStats(p);
    if (!s.amount) return;
    const key = p.type || '其他';
    if (!typeMap[key]) typeMap[key] = { name: key, amount: 0, cost: 0 };
    typeMap[key].amount += s.amount; typeMap[key].cost += s.cost;
  });
  const margins = Object.values(typeMap)
    .map(x => ({ name: x.name, amount: x.amount, cost: x.cost, profit: x.amount - x.cost, margin: Math.round((x.amount - x.cost) / x.amount * 1000) / 10 }))
    .sort((a, b) => b.margin - a.margin).slice(0, 7);
  const totalAmount = projects().reduce((s, p) => s + projectStats(p).amount, 0);
  const totalCost = projects().reduce((s, p) => s + projectStats(p).cost, 0);
  const avgMargin = totalAmount ? Math.round((totalAmount - totalCost) / totalAmount * 1000) / 10 : 0;
  return {
    months: months.map(m => m.label), signTrend, payTrend, categories,
    healthDist: stats.healthDist,
    projectCount: stats.projects.length,
    topProjects: stats.topProjects.map(({ p, s }) => ({
      id: p.id, name: p.short || p.name, fullName: p.name, customer: p.customer,
      amount: s.amount, amountText: money(s.amount), progress: Math.round(p.progress || 0),
      status: p.status || '--', health: s.health, manager: p.manager
    })),
    customers, margins, avgMargin, stageFunnel,
    kpis: [
      { label: '合同总额', value: money(stats.amount), unit: '', sub: '全部在管项目', accent: 'gold' },
      { label: '已回款', value: money(stats.received), unit: '', sub: `回款率 ${Math.round(stats.receivedRate)}%` },
      { label: '项目毛利', value: money(stats.profit), unit: '', sub: `平均毛利率 ${avgMargin}%`, accent: 'blue' },
      { label: '在管项目', value: stats.projects.length, unit: '个', sub: `风险项目 ${stats.riskProjects} 个` }
    ]
  };
}

/* ==================== 资金 ==================== */
export function financeInsight() {
  const stats = leadStats();
  const months = monthsBack(6);
  const contracts = CONTRACT_ALL();
  const receivable = Math.max(0, stats.amount - stats.received);
  const receiveMonthly = months.map(m => wan(sum(PAYMENT_ALL().filter(x => String(x.date || '').slice(0, 7) === m.key && (x.type === '收款' || !x.type)), x => x.amount)));
  const paymentMonthly = months.map(m => wan(sum(PAYMENT_ALL().filter(x => String(x.date || '').slice(0, 7) === m.key && x.type === '付款'), x => x.amount)));
  const costMonthly = months.map(m => wan(sum(COST_ALL().filter(x => String(x.date || '').slice(0, 7) === m.key), x => x.amount)));
  const cumReceive = []; const cumCost = [];
  receiveMonthly.reduce((acc, v, i) => { acc += v; cumReceive[i] = Math.round(acc * 10) / 10; return acc; }, 0);
  costMonthly.reduce((acc, v, i) => { acc += v; cumCost[i] = Math.round(acc * 10) / 10; return acc; }, 0);
  // 逾期回款（合同收款计划中已过应收日且未收）
  const overdue = [];
  contracts.forEach(c => {
    (c.paymentPlan || []).forEach(pp => {
      if (pp.status === '已收款' || Number(pp.received || 0) >= Number(pp.amount || 0)) return;
      const due = pp.dueDate;
      if (!due || due >= today()) return;
      const p = projects().find(x => x.id === c.projectId || (x.name && x.name === c.projectName));
      overdue.push({
        id: pp.id || (c.id + '_' + pp.name), contractName: c.name, customerName: c.customerName || c.customer,
        phase: pp.name, amount: Number(pp.amount || 0), received: Number(pp.received || 0),
        remain: Math.max(0, Number(pp.amount || 0) - Number(pp.received || 0)),
        dueDate: due, overdueDays: Math.max(0, daysBetween(due, today())),
        projectId: p ? p.id : '', owner: c.manager || c.owner || '--'
      });
    });
  });
  overdue.sort((a, b) => b.overdueDays - a.overdueDays);
  const overdueTotal = overdue.reduce((s, x) => s + x.remain, 0);
  return {
    months: months.map(m => m.label),
    receivable, receivableText: money(receivable),
    receivedText: money(stats.received), invoicedText: money(stats.invoiced), costText: money(stats.cost), profitText: money(stats.profit),
    collectionRate: Math.round(stats.receivedRate * 10) / 10,
    receiveMonthly, paymentMonthly, cashflow: { labels: months.map(m => m.label), series: [{ name: '累计回款', data: cumReceive, color: '#4FA3FF' }, { name: '累计成本', data: cumCost, color: '#F5C86B' }] },
    overdue, overdueTotal, overdueTotalText: money(overdueTotal), overdueCount: overdue.length,
    mix: [
      { name: '已回款', value: wan(stats.received) },
      { name: '应收未收', value: wan(receivable) },
      { name: '已开票未收', value: wan(Math.max(0, stats.invoiced - stats.received)) }
    ],
    kpis: [
      { label: '应收未收', value: money(receivable), unit: '', sub: `逾期 ${overdue.length} 笔`, accent: 'gold' },
      { label: '已回款', value: money(stats.received), unit: '', sub: `回款率 ${Math.round(stats.receivedRate)}%`, accent: 'blue' },
      { label: '已开票', value: money(stats.invoiced), unit: '', sub: '累计开票金额' },
      { label: '项目成本', value: money(stats.cost), unit: '', sub: '累计确认成本' },
      { label: '项目毛利', value: money(stats.profit), unit: '', sub: '合同额减成本', accent: 'gold' }
    ]
  };
}

/* ==================== 风险 ==================== */
export function riskInsight() {
  const list = projects();
  const risks = (store.db.projectRisks || []).filter(activeRisk);
  const issues = (store.db.projectIssues || []).filter(activeIssue);
  const overdueTasks = list.flatMap(p => projectOverdueTasks(p).map(t => ({ ...t, projectId: p.id, projectName: p.name })));
  const pending = approvals('pending');
  const approvalOverdue = pending.filter(a => a.dueAt && a.dueAt <= addDays(today(), 1));
  const projectIds = uniq([...risks.map(r => r.projectId), ...issues.map(i => i.projectId)]);
  const highRisks = risks.filter(r => r.level === '高');
  const allRiskItems = [...risks.map(r => ({ level: r.level || '中' })), ...issues.map(i => ({ level: i.level || '中' }))];
  const levelDist = ['高', '中', '低'].map(l => ({ name: l + '风险', value: allRiskItems.filter(r => r.level === l).length }));
  const impactMap = {};
  risks.forEach(r => { const k = r.impact || '其他'; impactMap[k] = (impactMap[k] || 0) + 1; });
  issues.forEach(() => { impactMap['项目问题'] = (impactMap['项目问题'] || 0) + 1; });
  const typeDist = Object.entries(impactMap).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value).slice(0, 7);
  const months = monthsBack(6);
  const trend = months.map(m => risks.filter(r => String(r.createdAt || '').slice(0, 7) === m.key).length + issues.filter(i => String(i.createdAt || '').slice(0, 7) === m.key).length);
  const byProject = {};
  projectIds.forEach(id => { const p = list.find(x => x.id === id); if (!p) return; byProject[id] = { id, name: p.short || p.name, fullName: p.name, manager: p.manager, status: p.status, health: (projectStats(p) || {}).health, riskCount: 0, highCount: 0 }; });
  risks.forEach(r => { if (byProject[r.projectId]) { byProject[r.projectId].riskCount += 1; if (r.level === '高') byProject[r.projectId].highCount += 1; } });
  issues.forEach(i => { if (byProject[i.projectId]) byProject[i.projectId].riskCount += 1; });
  const topRiskProjects = Object.values(byProject).sort((a, b) => (b.highCount - a.highCount) || (b.riskCount - a.riskCount)).slice(0, 6);
  return {
    levels: levelDist, types: typeDist, trend: { labels: months.map(m => m.label), data: trend },
    riskProjects: projectIds.length, highCount: highRisks.length,
    overdueTaskCount: overdueTasks.length, approvalOverdueCount: approvalOverdue.length,
    topRiskProjects, overdueTasks: overdueTasks.slice(0, 6),
    totalRisks: risks.length, totalIssues: issues.length,
    kpis: [
      { label: '风险项目', value: projectIds.length, unit: '个', sub: `覆盖 ${list.length} 个在管项目`, accent: 'gold' },
      { label: '高风险项', value: highRisks.length, unit: '项', sub: `风险项共 ${risks.length} 条` },
      { label: '逾期任务', value: overdueTasks.length, unit: '项', sub: '未完成且已超期', accent: 'blue' },
      { label: '审批超时', value: approvalOverdue.length, unit: '条', sub: `待审批 ${pending.length} 条` }
    ]
  };
}

/* ==================== 组织 ==================== */
export function orgInsight() {
  const hr = hrMetrics();
  const emps = EMP_ALL();
  const perf = PERF_ALL().filter(x => x.status === '已评分');
  const perfAvg = perf.length ? Math.round(perf.reduce((s, x) => s + Number(x.finalScore ?? x.score ?? 0), 0) / perf.length * 10) / 10 : 0;
  const levelMap = {};
  perf.forEach(p => { const k = p.level || '未评级'; levelMap[k] = (levelMap[k] || 0) + 1; });
  const perfLevels = Object.entries(levelMap).map(([name, value]) => ({ name: name + ' 级', value })).sort((a, b) => b.value - a.value);
  // 项目成员负荷：项目数 + 未完成任务数
  const loadMap = {};
  projects().forEach(p => {
    const names = uniq([...(p.members || []), p.manager].filter(Boolean));
    names.forEach(n => {
      if (!loadMap[n]) loadMap[n] = { name: n, projects: 0, tasks: 0, done: 0, dept: (emps.find(e => e.name === n) || {}).dept || '项目管理部', post: (emps.find(e => e.name === n) || {}).post || '项目成员' };
      loadMap[n].projects += 1;
      (p.tasks || []).forEach(t => { if (t.owner === n) { loadMap[n].tasks += 1; if (t.status === '已完成') loadMap[n].done += 1; } });
    });
  });
  const memberLoad = Object.values(loadMap).sort((a, b) => (b.projects - a.projects) || (b.tasks - a.tasks)).slice(0, 8)
    .map(m => ({ ...m, load: m.projects * 20 + m.tasks, rate: m.tasks ? Math.round(m.done / m.tasks * 100) : 0 }));
  // 合同到期提醒（员工劳动合同）
  const expiring = emps.filter(e => e.contractEnd)
    .sort((a, b) => String(a.contractEnd).localeCompare(String(b.contractEnd)))
    .slice(0, 6).map(e => ({ name: e.name, dept: e.dept, post: e.post, contractEnd: e.contractEnd, daysLeft: Math.max(0, daysBetween(today(), e.contractEnd)) }));
  const attend = ATTEND_ALL();
  const attendanceRate = attend.length ? Math.round(attend.filter(a => a.status !== '迟到' && a.status !== '缺勤').length / attend.length * 1000) / 10 : 0;
  return {
    headcount: hr.total, perfAvg, attendanceRate,
    depts: hr.depts, perfLevels, memberLoad, expiring,
    contractsDue: hr.contractsDue, perfCount: perf.length,
    projectCount: projects().length,
    kpis: [
      { label: '在册人数', value: hr.total, unit: '人', sub: `覆盖 ${hr.depts.length} 个部门`, accent: 'gold' },
      { label: '绩效均分', value: perfAvg, unit: '分', sub: `已评分 ${perf.length} 人`, accent: 'blue' },
      { label: '出勤率', value: attendanceRate, unit: '%', sub: '考勤记录 ' + attend.length + ' 条' },
      { label: '合同到期提醒', value: hr.contractsDue, unit: '人', sub: '未来 90 天内到期', accent: 'gold' }
    ]
  };
}

/* ==================== 风险预警中心 ==================== */
export const ALERT_TYPES = ['全部', '风险', '问题', '任务超期', '回款滞后', '审批超时'];
export function alertCenter() {
  const list = alerts();
  const order = { '高': 0, '中': 1, '低': 2 };
  const sorted = list.slice().sort((a, b) => (order[a.level] - order[b.level]) || String(b.date).localeCompare(String(a.date)));
  const counts = {
    high: sorted.filter(a => a.level === '高').length,
    mid: sorted.filter(a => a.level === '中').length,
    low: sorted.filter(a => a.level === '低').length,
    total: sorted.length
  };
  const chips = ALERT_TYPES.map(t => ({ key: t, label: t, count: t === '全部' ? sorted.length : sorted.filter(a => a.type === t).length }));
  return { list: sorted, counts, chips };
}
export function filterAlerts(list, type = '全部', level = '') {
  return list.filter(a => (type === '全部' || a.type === type) && (!level || a.level === level));
}
export const levelColor = (level) => level === '高' ? '#E4555F' : level === '中' ? '#F2A93B' : '#4FA3FF';
export { money, num, date, today };
