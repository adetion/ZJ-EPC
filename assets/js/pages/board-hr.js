/* ============================================================
   中建数智平台 · 业务看板 · 人事看板（/boards/hr）
   招聘漏斗 / 入离调转 / 考勤 / 绩效 / 培训 / 人才库 / 编制
   全部数据来自业务中台 Biz，可新建 / 审批 / 发起流程
   ============================================================ */
import { icon } from '../core/icons.js';
import * as UI from '../core/ui.js';
import * as C from '../core/charts.js';
import { Biz } from '../core/biz.js';
import { navigate } from '../core/router.js';
import { optBar } from '../core/board.js';
import {
  ensureHrSeed, ensureHr2Seed, todayStr, isActiveEmployee,
  signupTraining, cancelTrainingSignup, addTalent,
  startTalentOffer, startTalentOnboard, updateHeadcount, pendingTasksOf,
  openHrRequestForm, openHrTypePicker, openHrApproval, openTrainingForm, openTalentForm, openHeadcountForm,
  HR_TYPE_ORDER
} from '../modules/hr.js';

const fmt = (n) => Number(n || 0).toLocaleString('zh-CN', { maximumFractionDigits: 1 });
const pad = (n) => String(n).padStart(2, '0');
const day = (offset = 0) => { const d = new Date(); d.setDate(d.getDate() + offset); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const monthStart = () => todayStr().slice(0, 8) + '01';
const activeEmployees = () => Biz.all('employees').filter(isActiveEmployee);

const TABS = [
  { key: 'funnel', label: '招聘漏斗' },
  { key: 'requests', label: '入离调转' },
  { key: 'attendance', label: '考勤' },
  { key: 'perf', label: '绩效' },
  { key: 'training', label: '培训' },
  { key: 'talent', label: '人才库' },
  { key: 'headcount', label: '编制' }
];
const REQ_STATUS = { '审批中': 'blue', '已通过': 'green', '已驳回': 'red', '已完成': 'teal' };
const REQ_TYPE_TAG = { '转正申请': 'green', '调岗申请': 'blue', '离职申请': 'red', '合同续签': 'cyan', '请假申请': 'gold', '加班申请': 'purple', '出差申请': 'teal', '补卡申请': 'orange', '培训申请': 'blue', '薪酬调整申请': 'gold', '岗位发布申请': 'green', '录用审批': 'green', '员工入职办理': 'cyan' };
const TALENT_STATUS = { '人才库': 'gray', '面试中': 'blue', '面试通过': 'cyan', '录用审批中': 'orange', '待入职': 'gold', '入职办理中': 'blue', '已入职': 'green' };

const state = {
  tab: 'funnel',
  reqType: '全部',
  reqStatus: '',
  reqPage: 1,
  attUser: '',
  attStatus: '',
  perfCycle: '2026 Q4',
  talentStatus: '全部',
  trainQ: ''
};

/* ================= 数据 ================= */
function ensureAll() { ensureHrSeed(); ensureHr2Seed(); }
function hrRequests() { ensureAll(); return Biz.all('hrRequests'); }
function reqList() {
  return hrRequests().filter(r => {
    if (state.reqType !== '全部' && r.type !== state.reqType) return false;
    if (state.reqStatus && r.status !== state.reqStatus) return false;
    return true;
  }).sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
}
function kpiItems() {
  const emps = activeEmployees();
  const jobs = Biz.all('jobs');
  const resumes = Biz.all('resumes');
  const rehearsals = (Biz.db.hr.interviewRecords || []).filter(i => i.result === '待面试');
  const requests = hrRequests();
  const trainings = Biz.all('trainings');
  const perf = Biz.all('performance').filter(p => p.cycle === state.perfCycle);
  const scored = perf.filter(p => p.status === '已评分').length;
  return [
    { label: '在册人数', value: emps.length, unit: '人', icon: 'users', sub: `试用期 ${emps.filter(e => e.probation || e.status === '试用期').length} 人` },
    { label: '招聘中岗位', value: jobs.filter(j => j.status === '招聘中').length, unit: '个', icon: 'user-plus', sub: `简历 ${resumes.length} 份` },
    { label: '待面试', value: rehearsals.length, unit: '人', icon: 'calendar', sub: `Offer ${resumes.filter(r => r.status === '已发 offer').length} 人` },
    { label: '待转正', value: emps.filter(e => e.probation || e.status === '试用期').length, unit: '人', icon: 'badge-check', sub: `申请中 ${requests.filter(r => r.type === '转正申请' && r.status === '审批中').length} 条` },
    { label: '待离职', value: requests.filter(r => r.type === '离职申请' && r.status === '审批中').length, unit: '人', icon: 'log-out', sub: '离职申请审批中' },
    { label: '培训场次', value: trainings.filter(t => t.status !== '已完成').length, unit: '场', icon: 'graduation-cap', sub: `报名 ${trainings.reduce((s, t) => s + ((t.signups || []).length), 0)} 人次` },
    { label: '绩效完成率', value: perf.length ? ((scored / perf.length) * 100).toFixed(1) : '0', unit: '%', icon: 'award', sub: `${scored}/${perf.length} 已评分` },
    { label: '编制缺口', value: (Biz.db.hrHeadcount || []).reduce((s, h) => s + Math.max(0, Number(h.gap) || 0), 0), unit: '人', icon: 'building-2', sub: '按部门编制核算' }
  ];
}
function kpiHTML() {
  return `<div class="cf-stats">${kpiItems().map(k => `<div class="cf-stat"><div class="cf-stat-label">${icon(k.icon, 14)} ${k.label}</div><div class="cf-stat-value">${k.value}${k.unit ? `<span>${k.unit}</span>` : ''}</div>${k.sub ? `<div class="cf-stat-sub">${k.sub}</div>` : ''}</div>`).join('')}</div>`;
}

/* ================= 1. 招聘漏斗 ================= */
function funnelStats() {
  const jobs = Biz.all('jobs');
  const resumes = Biz.all('resumes');
  const interviews = Biz.db.hr.interviewRecords || [];
  const offers = Biz.db.hr.offers || [];
  const hired = resumes.filter(r => r.status === '已入职').length;
  const plan = jobs.reduce((s, j) => s + (Number(j.headcount) || 0), 0);
  const interviewed = resumes.filter(r => ['面试中', '面试通过', '已发 offer', '已入职'].includes(r.status)).length || new Set(interviews.map(i => i.candidate)).size;
  const offerStage = resumes.filter(r => ['已发 offer', '已入职'].includes(r.status)).length;
  return [
    { name: '招聘岗位', value: jobs.length },
    { name: '计划招聘', value: plan },
    { name: '收到简历', value: resumes.length },
    { name: '进入面试', value: interviewed },
    { name: '发放 Offer', value: offerStage },
    { name: '成功入职', value: hired }
  ];
}
function funnelPanel() {
  const stages = funnelStats();
  const resumes = Biz.all('resumes');
  const cols = [
    { key: '待筛选', label: '待筛选', color: 'gray' },
    { key: '面试中', label: '面试中', color: 'blue' },
    { key: '面试通过', label: '面试通过', color: 'cyan' },
    { key: '已发 offer', label: '已发 Offer', color: 'orange' },
    { key: '已入职', label: '已入职', color: 'green' }
  ];
  const conv = [
    ['简历 → 面试', stages[3].value, stages[2].value],
    ['面试 → Offer', stages[4].value, stages[3].value],
    ['Offer → 入职', stages[5].value, stages[4].value]
  ];
  return `<div class="hrb-stage-strip">${stages.map((s, i) => `<div class="hrb-stage-item"><span class="hrb-stage-no">${i + 1}</span><div><b>${fmt(s.value)}</b><span>${s.name}</span></div></div>`).join('<span class="hrb-stage-arrow">→</span>')}</div>
    <div class="grid-2 hrb-charts-row">
      <section class="card"><div class="card-head"><div class="card-title">招聘转化漏斗</div><div class="card-extra"><span class="adm-muted">简历 → 面试 → Offer → 入职</span></div></div><div class="card-body tight"><div class="chart" data-echart="hrbFunnel" style="height:250px"></div></div></section>
      <section class="card"><div class="card-head"><div class="card-title">招聘转化率</div></div><div class="card-body">
        <div class="hrb-conv-list">${conv.map(([label, a, b]) => {
    const pct = b ? Math.min(100, Math.round(a / b * 100)) : 0;
    return `<div class="hrb-conv-item"><div class="hrb-conv-head"><span>${label}</span><b>${pct}%</b></div>${UI.progress(pct, pct >= 60 ? 'green' : pct >= 30 ? 'orange' : 'red')}<div class="hrb-conv-sub">${fmt(a)} / ${fmt(b)} 人</div></div>`;
  }).join('')}</div>
      </div></section>
    </div>
    <div class="card"><div class="card-head"><div class="card-title">候选人漏斗看板</div><div class="card-extra"><span class="more-link" data-nav="/hr/center">招聘管理 ${icon('chevron-right', 12)}</span></div></div>
      <div class="bd-board">${cols.map(col => {
    const rows = resumes.filter(r => r.status === col.key);
    return `<div class="bd-col"><div class="bd-col-head ${col.color}"><span class="bd-col-dot"></span>${col.label}<span class="bd-col-count">${rows.length}</span></div>
          <div class="bd-col-body">${rows.map(r => `<div class="bd-card"><div class="bd-card-title">${UI.esc(r.name)} · ${UI.esc(r.post)}</div><div class="bd-card-meta"><span>${UI.esc(r.channel || '官网')}</span><span>${UI.esc(r.exp || '')}</span><span class="bd-card-amount">${r.match || 80}%</span></div></div>`).join('') || '<div class="bd-empty">暂无候选人</div>'}</div></div>`;
  }).join('')}</div>
    </div>`;
}

/* ================= 2. 入离调转 ================= */
function requestsPanel() {
  const all = hrRequests();
  const list = reqList();
  const pages = Math.max(1, Math.ceil(list.length / 10));
  const page = Math.max(1, Math.min(state.reqPage, pages));
  state.reqPage = page;
  const rows = list.slice((page - 1) * 10, page * 10).map(r => {
    const inst = r.instanceId ? Biz.instance(r.instanceId) : null;
    const canApprove = inst && inst.status === 'running' && pendingTasksOf(inst.id).length > 0;
    return `<tr>
      <td class="mono text-2" style="width:120px">${UI.esc(r.code || '--')}</td>
      <td style="width:120px">${UI.tag(r.type, REQ_TYPE_TAG[r.type] || 'blue')}</td>
      <td><div class="person-name">${UI.esc(r.title || r.type)}</div><div class="person-sub">${UI.esc(r.reason || '')}</div></td>
      <td style="width:100px">${UI.esc(r.applicant || r.employee || '--')}</td>
      <td style="width:120px">${UI.esc(r.dept || '--')}</td>
      <td class="mono text-2" style="width:100px">${UI.esc(r.createdAt || '--')}</td>
      <td style="width:90px">${UI.tag(r.status, REQ_STATUS[r.status] || 'gray', true)}</td>
      <td style="width:190px"><div class="row-op">
        <span class="op-link" data-req-view="${r.id}">详情</span>
        ${canApprove ? `<i class="op-sep"></i><span class="op-link" data-req-approve="${r.id}">审批</span>` : ''}
        ${r.instanceId ? `<i class="op-sep"></i><span class="op-link" data-req-flow="${UI.esc(r.instanceId)}">流程</span>` : ''}
      </div></td>
    </tr>`;
  }).join('') || `<tr><td colspan="8">${UI.empty('暂无人事流程申请', '点击「发起人事申请」提交转正 / 调岗 / 请假等流程', 'git-branch')}</td></tr>`;
  return `<div class="adm-toolbar">
      <div class="segmented sm hrb-type-tabs"><span class="seg-item ${state.reqType === '全部' ? 'active' : ''}" data-req-type="全部">全部</span>${HR_TYPE_ORDER.map(t => `<span class="seg-item ${state.reqType === t ? 'active' : ''}" data-req-type="${UI.esc(t)}">${t.replace('申请', '')}</span>`).join('')}</div>
      <select class="select" data-req-status><option value="">全部状态</option>${Object.keys(REQ_STATUS).map(s => `<option ${state.reqStatus === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
      <span class="adm-scope">${icon('git-branch', 13)}审批中 ${all.filter(r => r.status === '审批中').length} 条 · 本月已通过 ${all.filter(r => r.status === '已通过' && String(r.completedAt || '').slice(0, 7) === todayStr().slice(0, 7)).length} 条</span>
      <div class="spacer"></div>
      <button class="btn btn-sm" data-req-export>${icon('download', 13)} 导出</button>
      <button class="btn btn-sm btn-primary" data-req-new>${icon('plus', 13)} 发起人事申请</button>
    </div>
    <div class="table-wrap"><table class="data-table">
      <thead><tr><th>流程单号</th><th>申请类型</th><th>申请标题 / 事由</th><th>申请人</th><th>部门</th><th>申请日期</th><th>状态</th><th>操作</th></tr></thead>
      <tbody>${rows}</tbody></table></div>
    <div class="adm-table-foot"><span class="table-tip">共 ${list.length} 条人事流程 · 类型：${state.reqType} · 审批通过后自动回写员工 / 考勤 / 薪酬数据</span>${UI.pager(list.length, page, 10)}</div>`;
}

/* ================= 3. 考勤 ================= */
function attendancePanel() {
  const month = Biz.all('attendance').filter(a => a.date >= monthStart());
  const late = month.filter(a => a.status === '迟到').length;
  const leave = month.filter(a => a.status === '请假').length;
  const overtime = month.reduce((s, a) => s + (Number(a.overtimeHours) || 0), 0);
  const atWork = new Set(month.filter(a => a.clockIn).map(a => a.user)).size;
  const users = [...new Set(Biz.all('attendance').map(a => a.user))];
  const list = Biz.all('attendance').filter(a => {
    if (state.attUser && a.user !== state.attUser) return false;
    if (state.attStatus && a.status !== state.attStatus) return false;
    return true;
  }).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 15);
  const adjustments = (Biz.db.hr.attendanceAdjustments || []).slice(0, 10);
  return `<div class="hrb-stat-row">
      <div class="hrb-stat"><span class="hrb-stat-ico blue">${icon('users', 18)}</span><div><b>${atWork}</b><span>本月出勤人数</span></div></div>
      <div class="hrb-stat"><span class="hrb-stat-ico orange">${icon('clock', 18)}</span><div><b>${late}</b><span>本月迟到人次</span></div></div>
      <div class="hrb-stat"><span class="hrb-stat-ico purple">${icon('calendar', 18)}</span><div><b>${leave}</b><span>本月请假人次</span></div></div>
      <div class="hrb-stat"><span class="hrb-stat-ico green">${icon('timer', 18)}</span><div><b>${overtime}</b><span>本月加班小时</span></div></div>
    </div>
    <div class="adm-toolbar">
      <select class="select" data-att-user><option value="">全部员工</option>${users.map(u => `<option ${state.attUser === u ? 'selected' : ''}>${UI.esc(u)}</option>`).join('')}</select>
      <select class="select" data-att-status><option value="">全部状态</option>${['正常', '迟到', '请假', '出差', '补卡'].map(s => `<option ${state.attStatus === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
      <div class="spacer"></div>
      <button class="btn btn-sm" data-att-punch="上班">${icon('clock', 13)} 上班打卡</button>
      <button class="btn btn-sm" data-att-punch="下班">${icon('log-out', 13)} 下班打卡</button>
      <button class="btn btn-sm" data-hr-quick="请假申请">${icon('calendar', 13)} 请假</button>
      <button class="btn btn-sm" data-hr-quick="加班申请">${icon('timer', 13)} 加班</button>
      <button class="btn btn-sm" data-hr-quick="补卡申请">${icon('clipboard-list', 13)} 补卡</button>
    </div>
    <div class="grid-2 hrb-charts-row">
      <section class="card"><div class="card-head"><div class="card-title">近 7 日出勤人数</div></div><div class="card-body tight"><div class="chart sm" data-echart="hrbAttBar" style="height:200px"></div></div></section>
      <section class="card"><div class="card-head"><div class="card-title">本月考勤状态分布</div></div><div class="card-body tight"><div class="chart sm" data-echart="hrbAttDonut" style="height:200px"></div></div></section>
    </div>
    <div class="hrb-sub-title">${icon('calendar-days', 14)} 考勤明细</div>
    <div class="table-wrap"><table class="data-table"><thead><tr><th>日期</th><th>员工</th><th>上班</th><th>下班</th><th>工时</th><th>状态</th><th>来源</th></tr></thead>
      <tbody>${list.map(a => `<tr><td class="mono text-2">${UI.esc(a.date)}</td><td>${UI.esc(a.user)}</td><td class="mono">${UI.esc(a.clockIn || '--')}</td><td class="mono">${UI.esc(a.clockOut || '--')}</td><td class="mono">${a.hours || 0}h</td><td>${UI.tag(a.status, a.status === '正常' ? 'green' : a.status === '迟到' ? 'orange' : a.status === '请假' ? 'purple' : 'blue')}</td><td class="text-3">${UI.esc(a.source || '打卡')}</td></tr>`).join('') || '<tr><td colspan="7">暂无考勤记录</td></tr>'}</tbody></table></div>
    <div class="hrb-sub-title">${icon('git-branch', 14)} 请假 / 加班 / 出差 / 补卡记录（流程回写）</div>
    <div class="table-wrap"><table class="data-table lite-table"><thead><tr><th>类型</th><th>员工</th><th>日期</th><th>天数 / 工时</th><th>状态</th><th>说明</th></tr></thead>
      <tbody>${adjustments.map(a => `<tr><td>${UI.tag(a.type, REQ_TYPE_TAG[a.type] || 'blue')}</td><td>${UI.esc(a.employee)}</td><td class="mono">${UI.esc(a.startDate || '--')}${a.endDate && a.endDate !== a.startDate ? ' ~ ' + UI.esc(a.endDate) : ''}</td><td class="mono">${a.hours ? a.hours + ' 小时' : (a.days || 0) + ' 天'}</td><td>${UI.tag(a.status || '已通过', 'green', true)}</td><td class="text-2">${UI.esc(a.note || '')}</td></tr>`).join('') || '<tr><td colspan="6" class="text-3" style="padding:14px">暂无流程回写记录，发起请假 / 加班 / 补卡流程审批通过后自动写入</td></tr>'}</tbody></table></div>`;
}

/* ================= 4. 绩效 ================= */
function perfPanel() {
  const cycles = [...new Set(Biz.all('performance').map(p => p.cycle))].sort().reverse();
  if (!cycles.includes(state.perfCycle)) state.perfCycle = cycles[0] || '2026 Q4';
  const list = Biz.all('performance').filter(p => state.perfCycle === '全部' || p.cycle === state.perfCycle);
  const scored = list.filter(p => p.status === '已评分');
  const avg = scored.length ? (scored.reduce((s, p) => s + (Number(p.finalScore) || 0), 0) / scored.length).toFixed(1) : '--';
  const levels = {};
  scored.forEach(p => { levels[p.level] = (levels[p.level] || 0) + 1; });
  const rows = list.slice(0, 20).map(p => `<tr>
      <td style="width:150px"><div class="person-name">${UI.esc(p.name)}</div><div class="person-sub">${UI.esc(p.dept)}</div></td>
      <td style="width:100px">${UI.tag(p.cycle, 'blue')}</td>
      <td class="mono" style="width:80px">${p.selfScore || '--'}</td>
      <td class="mono" style="width:90px">${p.managerScore || '--'}</td>
      <td class="mono" style="width:90px"><b>${p.finalScore || '--'}</b></td>
      <td style="width:70px">${p.level && p.level !== '--' ? UI.tag(p.level, p.level === 'A' ? 'green' : p.level === 'B+' ? 'blue' : 'gray') : '--'}</td>
      <td style="width:90px">${UI.tag(p.status, p.status === '已评分' ? 'green' : 'orange', true)}</td>
      <td style="width:100px">${p.status !== '已评分' ? `<span class="op-link" data-perf-score="${p.id}">评分</span>` : `<span class="op-link" data-perf-view="${p.id}">详情</span>`}</td>
    </tr>`).join('');
  return `<div class="adm-toolbar">
      <select class="select" data-perf-cycle>${[...cycles, '全部'].map(c => `<option ${state.perfCycle === c ? 'selected' : ''}>${UI.esc(c)}</option>`).join('')}</select>
      <span class="adm-scope">${icon('award', 13)}已评分 ${scored.length} / ${list.length} · 平均 ${avg} 分 · A 级 ${levels['A'] || 0} 人</span>
      <div class="spacer"></div>
      <button class="btn btn-sm" data-perf-init>${icon('plus', 13)} 发起绩效周期</button>
    </div>
    <div class="grid-2 hrb-charts-row">
      <section class="card"><div class="card-head"><div class="card-title">绩效等级分布</div></div><div class="card-body tight"><div class="chart sm" data-echart="hrbPerfDonut" style="height:200px"></div></div></section>
      <section class="card"><div class="card-head"><div class="card-title">部门平均绩效</div></div><div class="card-body tight"><div class="chart sm" data-echart="hrbPerfBar" style="height:200px"></div></div></section>
    </div>
    <div class="table-wrap"><table class="data-table"><thead><tr><th>员工</th><th>周期</th><th>自评</th><th>主管评分</th><th>最终得分</th><th>等级</th><th>状态</th><th>操作</th></tr></thead><tbody>${rows || '<tr><td colspan="8">暂无绩效数据</td></tr>'}</tbody></table></div>`;
}

/* ================= 5. 培训 ================= */
function trainingPanel() {
  const kw = state.trainQ.trim().toLowerCase();
  const list = Biz.all('trainings').filter(t => !kw || [t.title, t.trainer, t.type].join(' ').toLowerCase().includes(kw));
  return `<div class="adm-toolbar">
      <div class="search-box">${icon('search', 15)}<input data-train-q value="${UI.esc(state.trainQ)}" placeholder="搜索培训名称 / 讲师 / 类型"></div>
      <span class="adm-scope">${icon('graduation-cap', 13)}场次 ${Biz.all('trainings').length} · 报名 ${Biz.all('trainings').reduce((s, t) => s + ((t.signups || []).length), 0)} 人次</span>
      <div class="spacer"></div>
      <button class="btn btn-sm btn-primary" data-train-new>${icon('plus', 13)} 新建培训</button>
    </div>
    <div class="hrb-train-grid">${list.map(t => {
    const signups = t.signups || [];
    const mine = signups.includes(Biz.currentUser().name);
    const pct = Math.min(100, Math.round(signups.length / Math.max(1, Number(t.participants) || 30) * 100));
    return `<div class="card hrb-train-card">
        <div class="hrb-train-head"><span class="hrb-train-ico">${icon('graduation-cap', 18)}</span><div><div class="hrb-train-title">${UI.esc(t.title)}</div><div class="hrb-train-sub">${UI.esc(t.type || '内部培训')} · ${UI.esc(t.trainer)}</div></div>${UI.tag(t.status || '报名中', t.status === '已完成' ? 'gray' : t.status === '进行中' ? 'orange' : 'green', true)}</div>
        <div class="hrb-train-meta"><span>${icon('calendar', 12)} ${UI.esc(t.date)}</span><span>${icon('clock', 12)} ${t.hours || 0} 课时</span><span>${icon('banknote', 12)} ${Number(t.fee) ? '￥' + fmt(t.fee) : '免费'}</span></div>
        <div class="hrb-train-enroll"><div class="hrb-enroll-head"><span>报名 ${signups.length} / ${t.participants || 30} 人</span><b>${pct}%</b></div>${UI.progress(pct, pct >= 80 ? 'green' : 'blue')}</div>
        <div class="hrb-train-foot"><span class="hrb-train-signups" title="${UI.esc(signups.join('、'))}">${icon('users', 12)} ${UI.esc(signups.slice(0, 3).join('、') || '暂无报名')}${signups.length > 3 ? ' 等' : ''}</span>
          <div class="row-op">${t.status !== '已完成' ? (mine ? `<span class="op-link danger" data-train-cancel="${t.id}">取消报名</span>` : `<span class="op-link" data-train-signup="${t.id}">立即报名</span>`) : ''}<i class="op-sep"></i><span class="op-link" data-train-view="${t.id}">报名名单</span></div></div>
      </div>`;
  }).join('') || UI.empty('暂无培训课程', '点击「新建培训」发布课程并开放报名', 'graduation-cap')}</div>`;
}

/* ================= 6. 人才库 ================= */
function talentPanel() {
  const list = Biz.all('talentPool').filter(t => state.talentStatus === '全部' || t.status === state.talentStatus);
  const statuses = ['全部', '人才库', '面试中', '面试通过', '录用审批中', '待入职', '入职办理中', '已入职'];
  const rows = list.map(t => {
    const action = t.status === '待入职'
      ? `<span class="op-link" data-talent-onboard="${t.id}">办理入职</span>`
      : ['人才库', '面试中', '面试通过'].includes(t.status)
        ? `<span class="op-link" data-talent-offer="${t.id}">发起录用</span>`
        : t.status === '录用审批中' || t.status === '入职办理中' ? `<span class="op-link" data-talent-flow="${t.id}">查看流程</span>`
          : `<span class="text-3 f12">已入职</span>`;
    return `<tr>
      <td><div class="person-cell">${UI.avatar(t.name, 'sm')}<div><div class="person-name">${UI.esc(t.name)}</div><div class="person-sub">${UI.esc(t.exp || '')} · ${UI.esc(t.city || '')}</div></div></div></td>
      <td>${UI.esc(t.post)}</td>
      <td style="width:100px">${UI.tag(t.source || '内推', 'blue')}</td>
      <td style="width:140px"><div class="match-row"><div class="progress"><div class="bar" style="width:${t.match || 80}%"></div></div><span>${t.match || 80}%</span></div></td>
      <td style="width:110px">${UI.tag(t.status, TALENT_STATUS[t.status] || 'gray', true)}</td>
      <td style="width:190px"><div class="row-op"><span class="op-link" data-talent-view="${t.id}">详情</span><i class="op-sep"></i>${action}</div></td>
    </tr>`;
  }).join('') || `<tr><td colspan="6">${UI.empty('人才库暂无匹配人才', '点击「新增人才」或调整筛选条件', 'users')}</td></tr>`;
  return `<div class="adm-toolbar">
      <div class="segmented sm hrb-type-tabs">${statuses.map(s => `<span class="seg-item ${state.talentStatus === s ? 'active' : ''}" data-talent-status="${UI.esc(s)}">${s}</span>`).join('')}</div>
      <span class="adm-scope">${icon('users', 13)}人才库 ${Biz.all('talentPool').length} 人 · 待入职 ${Biz.all('talentPool').filter(t => t.status === '待入职').length} 人</span>
      <div class="spacer"></div>
      <button class="btn btn-sm btn-primary" data-talent-new>${icon('plus', 13)} 新增人才</button>
    </div>
    <div class="table-wrap"><table class="data-table"><thead><tr><th style="width:200px">姓名</th><th>意向岗位</th><th>来源</th><th>匹配度</th><th>状态</th><th>操作</th></tr></thead><tbody>${rows}</tbody></table></div>
    <div class="adm-table-foot"><span class="table-tip">人才库 → 发起录用（f062）→ 待入职 → 办理入职（f063）→ 自动生成员工档案</span></div>`;
}

/* ================= 7. 编制 ================= */
function headcountPanel() {
  const rows = (Biz.db.hrHeadcount || []).slice().sort((a, b) => (b.approved || 0) - (a.approved || 0));
  const totalApproved = rows.reduce((s, h) => s + (Number(h.approved) || 0), 0);
  const totalOnDuty = rows.reduce((s, h) => s + (Number(h.onDuty) || 0), 0);
  const gap = Math.max(0, totalApproved - totalOnDuty);
  const over = rows.filter(h => (Number(h.gap) || 0) < 0).length;
  return `<div class="hrb-stat-row">
      <div class="hrb-stat"><span class="hrb-stat-ico blue">${icon('building-2', 18)}</span><div><b>${totalApproved}</b><span>总编制人数</span></div></div>
      <div class="hrb-stat"><span class="hrb-stat-ico green">${icon('users', 18)}</span><div><b>${totalOnDuty}</b><span>当前在岗</span></div></div>
      <div class="hrb-stat"><span class="hrb-stat-ico orange">${icon('user-plus', 18)}</span><div><b>${gap}</b><span>编制缺口</span></div></div>
      <div class="hrb-stat"><span class="hrb-stat-ico red">${icon('alert-triangle', 18)}</span><div><b>${over}</b><span>超编部门</span></div></div>
    </div>
    <div class="grid-2 hrb-charts-row">
      <section class="card"><div class="card-head"><div class="card-title">部门编制 vs 在岗</div><div class="card-extra"><span class="adm-muted">人</span></div></div><div class="card-body tight"><div class="chart sm" data-echart="hrbHcBar" style="height:230px"></div></div></section>
      <section class="card"><div class="card-head"><div class="card-title">各部门编制缺口</div></div><div class="card-body tight"><div class="chart sm" data-echart="hrbHcRank" style="height:230px"></div></div></section>
    </div>
    <div class="table-wrap"><table class="data-table">
      <thead><tr><th style="width:220px">部门</th><th style="width:100px">编制人数</th><th style="width:100px">在岗人数</th><th style="width:110px">缺口</th><th>编制使用率</th><th style="width:120px">更新时间</th><th style="width:100px">操作</th></tr></thead>
      <tbody>${rows.map(h => {
    const pct = h.approved ? Math.min(100, Math.round(h.onDuty / h.approved * 100)) : 0;
    const gapN = (Number(h.approved) || 0) - (Number(h.onDuty) || 0);
    return `<tr><td><div class="person-name">${UI.esc(h.dept)}</div></td><td class="mono">${fmt(h.approved)}</td><td class="mono">${fmt(h.onDuty)}</td>
          <td class="mono">${gapN > 0 ? `<span class="text-gold">+${gapN} 缺口</span>` : gapN < 0 ? `<span class="text-red">超编 ${-gapN}</span>` : '<span class="text-green">满编</span>'}</td>
          <td><div style="display:flex;align-items:center;gap:8px">${UI.progress(pct, pct >= 95 ? 'green' : pct >= 70 ? 'orange' : 'red')}<span class="f12 text-2">${pct}%</span></div></td>
          <td class="mono text-2">${UI.esc(h.updatedAt || '--')}</td>
          <td><span class="op-link" data-hc-edit="${UI.esc(h.dept)}">调整编制</span></td></tr>`;
  }).join('')}</tbody></table></div>
    <div class="adm-table-foot"><span class="table-tip">编制数据写入 Biz.db.hrHeadcount，在岗人数随员工异动实时同步</span><div class="spacer"></div><button class="btn btn-sm" data-hc-sync>${icon('refresh-cw', 13)} 同步在岗人数</button></div>`;
}

function panelHTML() {
  if (state.tab === 'requests') return requestsPanel();
  if (state.tab === 'attendance') return attendancePanel();
  if (state.tab === 'perf') return perfPanel();
  if (state.tab === 'training') return trainingPanel();
  if (state.tab === 'talent') return talentPanel();
  if (state.tab === 'headcount') return headcountPanel();
  return funnelPanel();
}

/* ================= 页面 ================= */
function renderPage() {
  ensureAll();
  return `<div class="page board-page board-hr-page">
    <div class="page-head">
      <div><div class="page-title">人事看板</div><div class="page-desc">招聘漏斗、入离调转、考勤、绩效、培训、人才库与部门编制全维度实时监控，可直接发起与审批人事流程</div></div>
      <div class="spacer"></div>
      <div class="page-head-actions">
        <button class="btn" data-nav="/hr/center">${icon('users-round', 14)} 人事中心</button>
        <button class="btn" data-board-refresh>${icon('refresh-cw', 14)} 刷新</button>
        <button class="btn btn-primary" data-req-new>${icon('plus', 14)} 发起人事申请</button>
      </div>
    </div>
    <div data-board-kpis>${kpiHTML()}</div>
    <div class="card bd-tabs-card" style="padding-bottom:14px">
      <div class="tabs tabs-line" style="margin:0 16px 12px">${TABS.map(t => `<div class="tab ${state.tab === t.key ? 'active' : ''}" data-board-tab="${t.key}">${t.label}</div>`).join('')}</div>
      <div data-board-body style="padding:0 16px">${panelHTML()}</div>
    </div>
  </div>`;
}
function refreshAll() {
  const kp = document.querySelector('[data-board-kpis]');
  if (kp) kp.innerHTML = kpiHTML();
  const panel = document.querySelector('[data-board-body]');
  if (panel) panel.innerHTML = panelHTML();
  renderCharts();
  bindPanel();
}
function refreshKPIs() {
  const kp = document.querySelector('[data-board-kpis]');
  if (kp) kp.innerHTML = kpiHTML();
}

/* ================= 图表 ================= */
function renderCharts() {
  if (state.tab === 'funnel' && document.querySelector('[data-echart="hrbFunnel"]')) {
    const stages = funnelStats();
    C.render('hrbFunnel', C.funnel({ data: stages.slice(2).map(s => ({ name: s.name, value: s.value || 0 })), labelPos: 'inside' }));
  }
  if (state.tab === 'attendance') {
    const cats = [], values = [];
    for (let d = 6; d >= 0; d--) {
      const date = day(-d);
      cats.push(date.slice(5));
      values.push(new Set(Biz.all('attendance').filter(a => a.date === date && a.clockIn).map(a => a.user)).size);
    }
    if (document.querySelector('[data-echart="hrbAttBar"]')) C.render('hrbAttBar', C.bar({ categories: cats, series: [{ name: '出勤人数', data: values }], barWidth: 18 }));
    const month = Biz.all('attendance').filter(a => a.date >= monthStart());
    const statusCount = {};
    month.forEach(a => { statusCount[a.status] = (statusCount[a.status] || 0) + 1; });
    if (document.querySelector('[data-echart="hrbAttDonut"]')) C.render('hrbAttDonut', C.donut({ data: Object.entries(statusCount).map(([name, value]) => ({ name, value })), centerText: String(month.length), centerSub: '本月记录', radius: ['50%', '72%'] }));
  }
  if (state.tab === 'perf') {
    const list = Biz.all('performance').filter(p => state.perfCycle === '全部' || p.cycle === state.perfCycle);
    const levels = {};
    list.filter(p => p.status === '已评分').forEach(p => { levels[p.level] = (levels[p.level] || 0) + 1; });
    if (document.querySelector('[data-echart="hrbPerfDonut"]')) C.render('hrbPerfDonut', C.donut({ data: Object.entries(levels).map(([name, value]) => ({ name, value })), centerText: String(list.filter(p => p.status === '已评分').length), centerSub: '已评分', radius: ['50%', '72%'] }));
    const deptMap = {};
    list.filter(p => p.finalScore).forEach(p => { (deptMap[p.dept] = deptMap[p.dept] || []).push(p.finalScore); });
    const cats = [], vals = [];
    Object.entries(deptMap).slice(0, 8).forEach(([dept, arr]) => { cats.push(dept.length > 6 ? dept.slice(0, 6) + '…' : dept); vals.push(+(arr.reduce((s, x) => s + x, 0) / arr.length).toFixed(1)); });
    if (document.querySelector('[data-echart="hrbPerfBar"]')) C.render('hrbPerfBar', C.bar({ categories: cats, series: [{ name: '平均分', data: vals }], barWidth: 16 }));
  }
  if (state.tab === 'headcount') {
    const rows = (Biz.db.hrHeadcount || []).slice(0, 10);
    if (document.querySelector('[data-echart="hrbHcBar"]')) C.render('hrbHcBar', C.bar({
      categories: rows.map(h => h.dept.length > 5 ? h.dept.slice(0, 5) + '…' : h.dept),
      series: [{ name: '编制', data: rows.map(h => Number(h.approved) || 0), color: '#2f7fe0' }, { name: '在岗', data: rows.map(h => Number(h.onDuty) || 0), color: '#23b7e5' }],
      showLegend: true, barWidth: 12
    }));
    if (document.querySelector('[data-echart="hrbHcRank"]')) C.render('hrbHcRank', C.horizontalRank({ data: rows.map(h => ({ name: h.dept, value: Math.max(0, (Number(h.approved) || 0) - (Number(h.onDuty) || 0)) })).sort((a, b) => b.value - a.value).slice(0, 8) }));
  }
}

/* ================= 弹窗 ================= */
function openRequestDetail(req) {
  const inst = req.instanceId ? Biz.instance(req.instanceId) : null;
  UI.drawer({
    title: '人事流程详情 · ' + (req.title || req.type), width: 560,
    body: `<div class="detail-grid">
        <div class="detail-cell"><span>流程单号</span><b>${UI.esc(req.code || '--')}</b></div>
        <div class="detail-cell"><span>申请类型</span><b>${UI.esc(req.type)}</b></div>
        <div class="detail-cell"><span>申请人</span><b>${UI.esc(req.applicant || req.employee || '--')}</b></div>
        <div class="detail-cell"><span>部门</span><b>${UI.esc(req.dept || '--')}</b></div>
        <div class="detail-cell"><span>申请日期</span><b>${UI.esc(req.createdAt || '--')}</b></div>
        <div class="detail-cell"><span>当前状态</span><b>${UI.esc(req.status || '--')}</b></div>
      </div>
      <div class="detail-block"><div class="detail-block-title">申请内容</div><div class="detail-list">
        ${Object.entries(req.detail || {}).filter(([k, v]) => v != null && v !== '' && typeof v !== 'object').map(([k, v]) => `<div class="detail-row"><span>${UI.esc(k)}</span><b>${UI.esc(v)}</b></div>`).join('') || `<div class="detail-row"><span>事由</span><b>${UI.esc(req.reason || '--')}</b></div>`}
      </div></div>
      ${inst ? `<div class="detail-block"><div class="detail-block-title">审批流程（${UI.esc(inst.flowName)}）</div><div class="timeline">${(inst.history || []).map(h => `<div class="timeline-item done"><span class="timeline-dot"></span><div class="timeline-title">${UI.esc(h.node)} · ${UI.esc(h.user)} ${UI.esc(h.action)}</div><div class="timeline-meta">${UI.esc(h.time)}</div>${h.opinion ? `<div class="timeline-content">${UI.esc(h.opinion)}</div>` : ''}</div>`).join('')}</div></div>` : ''}`,
    foot: `<button class="btn" data-close>关闭</button>`
  });
}
function openScore(ctx, perf) {
  UI.modal({
    title: '绩效评分 · ' + perf.name, size: 'sm',
    body: `<div class="detail-list" style="margin-bottom:12px"><div class="detail-row"><span>周期</span><b>${UI.esc(perf.cycle)}</b></div><div class="detail-row"><span>自评</span><b>${perf.selfScore}</b></div></div>
      <div class="form-grid">${UI.formItem('主管评分（0-100）', `<input class="input" type="number" id="hbScore" min="0" max="100" value="${perf.selfScore || 80}">`, { required: true })}
      ${UI.formItem('评语', `<textarea class="textarea" id="hbComment" rows="2" placeholder="目标达成情况与改进建议"></textarea>`)}</div>`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-save>提交评分</button>`,
    onMount(el, close) {
      el.querySelector('[data-save]').addEventListener('click', () => {
        const score = Number(el.querySelector('#hbScore').value);
        if (!(score >= 0 && score <= 100)) return UI.toast('评分需在 0-100 之间', 'warn');
        Biz.scorePerformance(perf.id, score, el.querySelector('#hbComment').value.trim());
        UI.toast('绩效评分已提交');
        close(); refreshKPIs(); refreshAll();
      });
    }
  });
}
function openTrainingDetail(t) {
  const signups = t.signups || [];
  UI.modal({
    title: '培训详情 · ' + t.title, size: 'lg',
    body: `<div class="detail-grid">
        <div class="detail-cell"><span>讲师</span><b>${UI.esc(t.trainer)}</b></div>
        <div class="detail-cell"><span>时间</span><b>${UI.esc(t.date)}</b></div>
        <div class="detail-cell"><span>课时</span><b>${t.hours || 0} 小时</b></div>
        <div class="detail-cell"><span>费用</span><b>${Number(t.fee) ? '￥' + fmt(t.fee) : '免费'}</b></div>
      </div>
      <div class="detail-block"><div class="detail-block-title">报名名单（${signups.length} 人）</div>
        <div style="display:flex;flex-wrap:wrap;gap:8px">${signups.map(n => `<span class="tag tag-blue">${UI.esc(n)}</span>`).join('') || '<span class="text-3 f12">暂无报名</span>'}</div>
      </div>`,
    foot: `<button class="btn" data-close>关闭</button>`
  });
}
function openTalentDetail(t) {
  UI.drawer({
    title: '人才档案 · ' + t.name, width: 480,
    body: `<div class="emp-detail-head">${UI.avatar(t.name, 'lg')}<div><div class="profile-name">${UI.esc(t.name)}</div><div class="profile-sub">${UI.esc(t.post)} · ${UI.esc(t.city || '')} · ${UI.esc(t.exp || '')}</div><div class="row-gap mt8">${UI.tag(t.status, TALENT_STATUS[t.status] || 'gray')}${UI.tag('匹配度 ' + (t.match || 80) + '%', 'green')}</div></div></div>
      <div class="detail-block"><div class="detail-block-title">基本信息</div><div class="detail-list">
        <div class="detail-row"><span>来源渠道</span><b>${UI.esc(t.source || '--')}</b></div>
        <div class="detail-row"><span>联系电话</span><b>${UI.esc(t.phone || '--')}</b></div>
        <div class="detail-row"><span>邮箱</span><b>${UI.esc(t.email || '--')}</b></div>
        <div class="detail-row"><span>加入人才库</span><b>${UI.esc(t.addDate || '--')}</b></div>
        <div class="detail-row"><span>备注</span><b>${UI.esc(t.note || '--')}</b></div>
      </div></div>`,
    foot: `<button class="btn" data-close>关闭</button>`
  });
}
function doPunch(type) {
  try { const rec = Biz.punch(type); UI.toast(`${type}打卡成功 · ${rec.clockIn || rec.clockOut}`); refreshKPIs(); refreshAll(); } catch (e) { UI.toast(e.message, 'error'); }
}
function initPerfCycle() {
  const cycle = (Biz.all('performance')[0] || {}).cycle || '2026 Q4';
  const existing = new Set(Biz.all('performance').filter(p => p.cycle === cycle).map(p => p.employeeId));
  let created = 0;
  activeEmployees().forEach((e, i) => {
    if (existing.has(e.id)) return;
    Biz.create('performance', { employeeId: e.id, name: e.name, dept: e.dept, cycle, selfScore: 78 + (i % 16), managerScore: null, finalScore: null, level: '--', status: '待评分', reviewer: '周婉婷', createdAt: todayStr() });
    created++;
  });
  Biz.audit('人事', `人事看板发起绩效周期 ${cycle}，新增 ${created} 条考核任务`);
  UI.toast(created ? `已生成 ${created} 条待评分任务` : '该周期考核任务已全部生成');
  refreshKPIs(); refreshAll();
}

let ctxRef = null;
function withRefresh(ctx) { return { ...ctx, refreshView: () => { refreshKPIs(); refreshAll(); } }; }
function bindPanel() {
  const panel = document.querySelector('[data-board-body]');
  if (!panel || panel.dataset.bound === '1') return;
  panel.dataset.bound = '1';
  panel.addEventListener('click', (e) => {
    const segType = e.target.closest('[data-req-type]');
    if (segType) { state.reqType = segType.dataset.reqType; state.reqPage = 1; refreshAll(); return; }
    const talentStatus = e.target.closest('[data-talent-status]');
    if (talentStatus) { state.talentStatus = talentStatus.dataset.talentStatus; refreshAll(); return; }
    const nav = e.target.closest('[data-nav]');
    if (nav) { navigate(nav.dataset.nav); return; }
    if (e.target.closest('[data-req-new]')) { openHrTypePicker(withRefresh(ctxRef)); return; }
    const reqView = e.target.closest('[data-req-view]');
    if (reqView) { const r = Biz.get('hrRequests', reqView.dataset.reqView); if (r) openRequestDetail(r); return; }
    const reqApprove = e.target.closest('[data-req-approve]');
    if (reqApprove) { const r = Biz.get('hrRequests', reqApprove.dataset.reqApprove); if (r) openHrApproval(withRefresh(ctxRef), r); return; }
    if (e.target.closest('[data-req-flow]')) { navigate('/workflow'); return; }
    if (e.target.closest('[data-req-export]')) {
      const rows = reqList();
      const csv = '\ufeff' + '流程单号,类型,标题,申请人,部门,申请日期,状态\n' + rows.map(r => [r.code, r.type, r.title, r.applicant, r.dept, r.createdAt, r.status].map(v => `"${v == null ? '' : v}"`).join(',')).join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = '人事流程_' + todayStr() + '.csv'; a.click();
      Biz.audit('导出', `导出人事流程 ${rows.length} 条`); UI.toast(`已导出 ${rows.length} 条人事流程`);
      return;
    }
    const punch = e.target.closest('[data-att-punch]');
    if (punch) { doPunch(punch.dataset.attPunch); return; }
    const quick = e.target.closest('[data-hr-quick]');
    if (quick) { openHrRequestForm(withRefresh(ctxRef), quick.dataset.hrQuick); return; }
    const perfScore = e.target.closest('[data-perf-score]');
    if (perfScore) { openScore(ctxRef, Biz.get('performance', perfScore.dataset.perfScore)); return; }
    const perfView = e.target.closest('[data-perf-view]');
    if (perfView) {
      const p = Biz.get('performance', perfView.dataset.perfView);
      if (p) UI.modal({ title: '绩效详情 · ' + p.name, size: 'sm', body: `<div class="detail-list"><div class="detail-row"><span>周期</span><b>${UI.esc(p.cycle)}</b></div><div class="detail-row"><span>自评</span><b>${p.selfScore || '--'}</b></div><div class="detail-row"><span>主管评分</span><b>${p.managerScore || '--'}</b></div><div class="detail-row"><span>最终得分</span><b>${p.finalScore || '--'}</b></div><div class="detail-row"><span>等级</span><b>${UI.esc(p.level || '--')}</b></div><div class="detail-row"><span>评语</span><b>${UI.esc(p.comment || '--')}</b></div></div>`, foot: `<button class="btn" data-close>关闭</button>` });
      return;
    }
    if (e.target.closest('[data-perf-init]')) { initPerfCycle(); return; }
    if (e.target.closest('[data-train-new]')) { openTrainingForm(withRefresh(ctxRef)); return; }
    const signup = e.target.closest('[data-train-signup]');
    if (signup) {
      try { const { already } = signupTraining(signup.dataset.trainSignup); UI.toast(already ? '您已报名该培训' : '培训报名成功'); refreshKPIs(); refreshAll(); } catch (err) { UI.toast(err.message, 'error'); }
      return;
    }
    const cancel = e.target.closest('[data-train-cancel]');
    if (cancel) { cancelTrainingSignup(cancel.dataset.trainCancel); UI.toast('已取消报名'); refreshKPIs(); refreshAll(); return; }
    const trainView = e.target.closest('[data-train-view]');
    if (trainView) { openTrainingDetail(Biz.get('trainings', trainView.dataset.trainView)); return; }
    if (e.target.closest('[data-talent-new]')) { openTalentForm(withRefresh(ctxRef)); return; }
    const tview = e.target.closest('[data-talent-view]');
    if (tview) { const t = Biz.get('talentPool', tview.dataset.talentView); if (t) openTalentDetail(t); return; }
    const offer = e.target.closest('[data-talent-offer]');
    if (offer) {
      const t = Biz.get('talentPool', offer.dataset.talentOffer);
      if (!t) return;
      ctxRef.confirm({
        title: '发起录用审批', text: `确认为「${t.name}（${t.post}）」发起录用审批流程（f062）吗？审批通过后进入待入职状态。`, okText: '提交审批',
        onOk() {
          try { const { inst } = startTalentOffer(t.id); UI.toast(`录用审批已提交（${inst.code}）`); refreshKPIs(); refreshAll(); }
          catch (err) { UI.toast(err.message, 'error'); }
        }
      });
      return;
    }
    const onboard = e.target.closest('[data-talent-onboard]');
    if (onboard) {
      const t = Biz.get('talentPool', onboard.dataset.talentOnboard);
      if (!t) return;
      ctxRef.confirm({
        title: '办理入职', text: `确认为「${t.name}」发起入职办理流程（f063）吗？审批通过后自动生成员工档案。`, okText: '提交审批',
        onOk() {
          try { const { inst } = startTalentOnboard(t.id); UI.toast(`入职办理已提交（${inst.code}）`); refreshKPIs(); refreshAll(); }
          catch (err) { UI.toast(err.message, 'error'); }
        }
      });
      return;
    }
    if (e.target.closest('[data-talent-flow]')) { navigate('/workflow'); return; }
    const hcEdit = e.target.closest('[data-hc-edit]');
    if (hcEdit) {
      const row = (Biz.db.hrHeadcount || []).find(h => h.dept === hcEdit.dataset.hcEdit);
      if (row) openHeadcountForm(withRefresh(ctxRef), row);
      return;
    }
    if (e.target.closest('[data-hc-sync]')) {
      (Biz.db.hrHeadcount || []).forEach(h => {
        h.onDuty = Biz.all('employees').filter(e => e.dept === h.dept && isActiveEmployee(e)).length;
        h.gap = (Number(h.approved) || 0) - h.onDuty;
        h.updatedAt = todayStr();
      });
      Biz.persist(); Biz.audit('人事', '同步各部门编制在岗人数');
      UI.toast('已同步各部门在岗人数'); refreshKPIs(); refreshAll();
      return;
    }
    const pg = e.target.closest('.pager .pg');
    if (pg) {
      if (pg.classList.contains('disabled') || pg.classList.contains('active')) return;
      state.reqPage = Number(pg.dataset.page) || 1; refreshAll();
    }
  });
  panel.addEventListener('change', (e) => {
    if (e.target.matches('[data-req-status]')) { state.reqStatus = e.target.value; state.reqPage = 1; refreshAll(); }
    else if (e.target.matches('[data-att-user]')) { state.attUser = e.target.value; refreshAll(); }
    else if (e.target.matches('[data-att-status]')) { state.attStatus = e.target.value; refreshAll(); }
    else if (e.target.matches('[data-perf-cycle]')) { state.perfCycle = e.target.value; refreshKPIs(); refreshAll(); }
  });
  panel.addEventListener('input', (e) => {
    if (e.target.matches('[data-train-q]')) { state.trainQ = e.target.value; refreshKPIs(); refreshAll(); }
  });
}

/* ================= 页面模块 ================= */
export default {
  render() {
    ensureAll();
    if (!Biz.can('hr')) {
      return `<div class="page"><div class="empty-state" style="padding:80px 0"><div class="empty-icon">${icon('lock', 30)}</div><div class="empty-title">暂无访问权限</div><div class="empty-desc">当前角色（${UI.esc(Biz.currentUser().role)}）未开通「人事管理」权限</div></div></div>`;
    }
    return renderPage();
  },
  mount(ctx) {
    const root = document.querySelector('.board-hr-page');
    if (!root) return;
    ensureAll();
    ctxRef = ctx;
    renderCharts();
    bindPanel();
    root.querySelectorAll('[data-board-tab]').forEach(tab => tab.addEventListener('click', () => {
      state.tab = tab.dataset.boardTab;
      root.querySelectorAll('[data-board-tab]').forEach(t => t.classList.toggle('active', t === tab));
      refreshAll();
    }));
    root.querySelector('[data-board-refresh]').addEventListener('click', () => { refreshKPIs(); refreshAll(); ctx.toast('人事看板数据已刷新'); });
    root.querySelector('[data-req-new]').addEventListener('click', () => openHrTypePicker(withRefresh(ctx)));
    root.querySelectorAll('[data-nav]').forEach(el => el.addEventListener('click', () => navigate(el.dataset.nav)));
  },
  manualTabs: true
};
