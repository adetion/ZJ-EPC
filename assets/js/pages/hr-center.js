/* ============================================================
   中建数智平台 · 业务中台 · 人事中心（真实业务链路版）
   招聘（岗位/简历/面试/offer/入职）/ 员工档案 / 考勤 / 绩效
   ============================================================ */
import { icon } from '../core/icons.js';
import * as UI from '../core/ui.js';
import * as C from '../core/charts.js';
import { Biz } from '../core/biz.js';
import { navigate } from '../core/router.js';
import {
  ensureHrSeed, ensureHr2Seed, todayStr, fmtNowStr, startRecruitFlow, arrangeInterview,
  recordInterviewResult, sendOffer, hireResume, jobOptions, isActiveEmployee,
  startTalentOffer, startTalentOnboard, signupTraining, cancelTrainingSignup, addTalent,
  updateHeadcount, openHrTypePicker, openHrApproval, openTrainingForm, openTalentForm, openHeadcountForm,
  pendingTasksOf
} from '../modules/hr.js';

const fmt = (n) => Number(n || 0).toLocaleString('zh-CN');
const pad = (n) => String(n).padStart(2, '0');
const day = (offset = 0) => { const d = new Date(); d.setDate(d.getDate() + offset); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const monthStart = () => todayStr().slice(0, 8) + '01';

const state = {
  tab: 'recruit',
  recruitTab: 'jobs',
  jobQ: '',
  jobStatus: '',
  resumeQ: '',
  resumeStatus: '',
  interviewQ: '',
  empQ: '',
  empDept: '',
  empStatus: '',
  empPage: 1,
  attUser: '',
  attRange: 'month',
  attStatus: '',
  perfCycle: '2026 Q4',
  perfQ: '',
  reqType: '全部', reqStatus: '', trainQ: '', talentStatus: '全部'
};
const RESUME_STATUS = ['待筛选', '面试中', '面试通过', '已发 offer', '已入职', '未通过'];
const RESUME_TAG = { '待筛选': 'gray', '面试中': 'blue', '面试通过': 'cyan', '已发 offer': 'orange', '已入职': 'green', '未通过': 'red' };

/* ================= 统计 ================= */
function stats() {
  ensureHrSeed();
  const employees = Biz.all('employees');
  const jobs = Biz.all('jobs');
  const resumes = Biz.all('resumes');
  const att = Biz.all('attendance').filter(a => a.date === todayStr());
  const perf = Biz.all('performance').filter(p => p.cycle === state.perfCycle);
  return {
    employees: employees.filter(e => e.status === '在职').length,
    totalEmployees: employees.length,
    hiring: jobs.filter(j => j.status === '招聘中').length,
    interview: (Biz.db.hr.interviewRecords || []).filter(i => i.result === '待面试').length,
    joined: employees.filter(e => (e.joinDate || '').slice(0, 7) === todayStr().slice(0, 7)).length,
    attendance: att.length,
    pendingPerf: perf.filter(p => p.status !== '已评分').length,
    avgPerf: (() => { const scored = perf.filter(p => p.finalScore); return scored.length ? +(scored.reduce((s, p) => s + p.finalScore, 0) / scored.length).toFixed(1) : '--'; })()
  };
}
function renderStats() {
  const s = stats();
  const html = `<div class="adm-stat-cards">
    <div class="adm-stat-card"><span class="adm-stat-ico blue">${icon('users', 21)}</span><div class="adm-stat-body"><div class="adm-stat-value">${s.employees}</div><div class="adm-stat-label">在册员工</div><div class="adm-stat-sub">档案总数 ${s.totalEmployees} · 本月入职 ${s.joined}</div></div></div>
    <div class="adm-stat-card"><span class="adm-stat-ico cyan">${icon('user-plus', 21)}</span><div class="adm-stat-body"><div class="adm-stat-value">${s.hiring}</div><div class="adm-stat-label">招聘中岗位</div><div class="adm-stat-sub">待面试 ${s.interview} 人 · 简历 ${Biz.all('resumes').length} 份</div></div></div>
    <div class="adm-stat-card"><span class="adm-stat-ico green">${icon('calendar-days', 21)}</span><div class="adm-stat-body"><div class="adm-stat-value">${s.attendance}</div><div class="adm-stat-label">今日出勤</div><div class="adm-stat-sub">打卡记录实时写入 Biz.attendance</div></div></div>
    <div class="adm-stat-card"><span class="adm-stat-ico purple">${icon('award', 21)}</span><div class="adm-stat-body"><div class="adm-stat-value">${s.avgPerf}</div><div class="adm-stat-label">周期平均绩效</div><div class="adm-stat-sub">${state.perfCycle} 待评分 ${s.pendingPerf} 人</div></div></div>
  </div>`;
  const wrap = document.querySelector('.hr-center-page .adm-stat-cards');
  if (wrap) wrap.outerHTML = html;
}

/* ================= 招聘 ================= */
function recruitPanel() {
  const sub = state.recruitTab;
  const tabs = [['jobs', '招聘岗位'], ['resumes', '简历中心'], ['interviews', '面试安排'], ['offers', 'Offer 与入职']];
  const body = sub === 'resumes' ? resumeTable() : sub === 'interviews' ? interviewTable() : sub === 'offers' ? offerTable() : jobTable();
  return `<div class="hr-subtabs">${tabs.map(([k, l]) => `<span class="cf-dtab ${sub === k ? 'active' : ''}" data-recruit-tab="${k}">${l}</span>`).join('')}</div>
    <div class="hr-toolbar">
      <div class="search-box">${icon('search', 15)}<input data-recruit-q value="${UI.esc(sub === 'jobs' ? state.jobQ : sub === 'resumes' ? state.resumeQ : state.interviewQ)}" placeholder="搜索岗位 / 候选人 / 渠道"></div>
      ${sub === 'jobs' ? `<select class="select" data-job-status><option value="">全部状态</option>${['招聘中', '审批中', '已关闭', '已驳回'].map(x => `<option ${state.jobStatus === x ? 'selected' : ''}>${x}</option>`).join('')}</select>` : ''}
      ${sub === 'resumes' ? `<select class="select" data-resume-status><option value="">全部状态</option>${RESUME_STATUS.map(x => `<option ${state.resumeStatus === x ? 'selected' : ''}>${x}</option>`).join('')}</select>` : ''}
      <div class="spacer"></div>
      ${sub === 'jobs' ? `<button class="btn btn-sm" data-hr-recruit-flow>${icon('git-branch', 13)} 发起招聘需求</button><button class="btn btn-sm btn-primary" data-job-new>${icon('plus', 13)} 新增岗位</button>` : ''}
      ${sub === 'resumes' ? `<button class="btn btn-sm btn-primary" data-resume-new>${icon('plus', 13)} 录入简历</button>` : ''}
      ${sub === 'interviews' ? `<button class="btn btn-sm btn-primary" data-interview-new>${icon('plus', 13)} 安排面试</button>` : ''}
    </div>
    <div id="recruitBody">${body}</div>`;
}
function jobTable() {
  const kw = state.jobQ.trim().toLowerCase();
  const list = Biz.all('jobs').filter(j => {
    if (state.jobStatus && j.status !== state.jobStatus) return false;
    if (kw && ![j.title, j.dept, j.code].join(' ').toLowerCase().includes(kw)) return false;
    return true;
  });
  const rows = list.map(j => {
    const resumes = Biz.all('resumes').filter(r => r.jobId === j.id || r.post === j.title);
    const hired = resumes.filter(r => r.status === '已入职').length;
    return `<tr>
      <td><div class="person-name">${UI.esc(j.title)}</div><div class="person-sub">${UI.esc(j.code || '')} · ${UI.esc(j.dept)}</div></td>
      <td>${UI.tag(j.status, j.status === '招聘中' ? 'green' : j.status === '审批中' ? 'orange' : 'gray', true)}</td>
      <td class="mono">${j.headcount || 0} 人</td>
      <td class="mono">${resumes.length} 份</td>
      <td class="mono">${hired + (j.hired || 0)} 人</td>
      <td>${UI.esc(j.publishAt || '--')}</td>
      <td><div class="row-op">
        <span class="op-link" data-job-view="${j.id}">详情</span><i class="op-sep"></i>
        ${j.status === '审批中' ? '' : `<span class="op-link" data-job-toggle="${j.id}">${j.status === '招聘中' ? '关闭' : '发布'}</span><i class="op-sep"></i>`}
        <span class="op-link" data-job-edit="${j.id}">编辑</span>
      </div></td>
    </tr>`;
  }).join('') || `<tr><td colspan="7">${UI.empty('暂无招聘岗位', '点击「发起招聘需求」通过审批后自动发布岗位', 'user-plus')}</td></tr>`;
  return `<div class="table-wrap"><table class="data-table">
    <thead><tr><th style="width:300px">岗位名称</th><th style="width:100px">状态</th><th style="width:90px">招聘人数</th><th style="width:95px">收到简历</th><th style="width:90px">已入职</th><th style="width:110px">发布日期</th><th>操作</th></tr></thead>
    <tbody>${rows}</tbody></table></div>
    <div class="adm-table-foot"><span class="table-tip">共 ${list.length} 个岗位 · 数据来源：Biz.jobs</span></div>`;
}
function resumeTable() {
  const kw = state.resumeQ.trim().toLowerCase();
  let rows = Biz.all('resumes').filter(r => {
    if (state.resumeStatus && r.status !== state.resumeStatus) return false;
    if (kw && ![r.name, r.post, r.channel, r.city, r.email].join(' ').toLowerCase().includes(kw)) return false;
    return true;
  });
  const body = rows.map(r => `<tr>
      <td><div class="person-cell">${UI.avatar(r.name, 'sm')}<div><div class="person-name">${UI.esc(r.name)}</div><div class="person-sub">${UI.esc(r.gender || '')} · ${r.age || '--'} 岁 · ${UI.esc(r.education || '')}</div></div></div></td>
      <td>${UI.esc(r.post)}</td>
      <td style="width:120px">${UI.tag(r.channel || '官网投递', 'blue')}</td>
      <td style="width:90px">${UI.esc(r.exp || '--')} · ${UI.esc(r.city || '')}</td>
      <td style="width:160px"><div class="match-row"><div class="progress"><div class="bar" style="width:${r.match || 80}%"></div></div><span>${r.match || 80}%</span></div></td>
      <td style="width:100px">${UI.tag(r.status, RESUME_TAG[r.status] || 'gray')}</td>
      <td style="width:220px"><div class="row-op">
        ${r.status === '待筛选' || r.status === '面试中' ? `<span class="op-link" data-resume-interview="${r.id}">安排面试</span><i class="op-sep"></i>` : ''}
        ${r.status === '面试通过' ? `<span class="op-link" data-resume-offer="${r.id}">发 Offer</span><i class="op-sep"></i>` : ''}
        ${r.status === '已发 offer' ? `<span class="op-link" data-resume-hire="${r.id}">录用入职</span><i class="op-sep"></i>` : ''}
        <span class="op-link" data-resume-view="${r.id}">详情</span>
      </div></td>
    </tr>`).join('') || `<tr><td colspan="7">${UI.empty('暂无简历', '点击「录入简历」或等待招聘渠道投递', 'file-text')}</td></tr>`;
  return `<div class="table-wrap"><table class="data-table">
    <thead><tr><th style="width:220px">候选人</th><th>应聘岗位</th><th>投递渠道</th><th>经验 / 城市</th><th>人岗匹配</th><th>状态</th><th>操作</th></tr></thead>
    <tbody>${body}</tbody></table></div>
    <div class="adm-table-foot"><span class="table-tip">共 ${Biz.all('resumes').length} 份简历 · 状态流转：待筛选 → 面试中 → 面试通过 → 已发 offer → 已入职</span></div>`;
}
function interviewTable() {
  const kw = state.interviewQ.trim().toLowerCase();
  const list = (Biz.db.hr.interviewRecords || []).filter(i => !kw || [i.candidate, i.post, i.interviewer].join(' ').toLowerCase().includes(kw)).slice().sort((a, b) => String(b.time).localeCompare(String(a.time)));
  const body = list.map(i => `<tr>
      <td style="width:160px"><div class="person-name">${UI.esc(i.candidate)}</div><div class="person-sub">${UI.esc(i.post || '')}</div></td>
      <td style="width:110px">${UI.tag(i.round || '专业面试', 'blue')}</td>
      <td style="width:110px">${UI.esc(i.interviewer)}</td>
      <td class="mono text-2" style="width:150px">${UI.esc(i.time)}</td>
      <td style="width:100px">${UI.tag(i.result || '待面试', i.result === '通过' ? 'green' : i.result === '淘汰' ? 'red' : 'orange', true)}</td>
      <td style="width:200px"><div class="row-op">
        ${i.result === '待面试' ? `<span class="op-link" data-interview-result="${i.id}">登记结果</span><i class="op-sep"></i>` : ''}
        <span class="op-link" data-interview-flow="${i.id}">面试流程</span>
      </div></td>
    </tr>`).join('') || `<tr><td colspan="6">${UI.empty('暂无面试安排', '在简历中心点击「安排面试」，审批通过后进入面试安排', 'calendar')}</td></tr>`;
  return `<div class="table-wrap"><table class="data-table">
    <thead><tr><th>候选人</th><th>面试轮次</th><th>面试官</th><th>面试时间</th><th>结果</th><th>操作</th></tr></thead>
    <tbody>${body}</tbody></table></div>
    <div class="adm-table-foot"><span class="table-tip">共 ${list.length} 场面试 · 面试冲突自动校验（同一面试官 1 小时内不可重复安排）</span></div>`;
}
function offerTable() {
  const offers = Biz.db.hr.offers || [];
  const body = offers.map(o => {
    const resume = Biz.all('resumes').find(r => r.id === o.resumeId || r.name === o.name);
    return `<tr>
      <td style="width:160px"><div class="person-name">${UI.esc(o.name)}</div><div class="person-sub">${UI.esc(o.dept)}</div></td>
      <td>${UI.esc(o.post)}</td>
      <td class="mono">${UI.esc(o.salary)}</td>
      <td style="width:100px">${UI.tag(o.status, o.status === '已入职' ? 'green' : 'orange', true)}</td>
      <td class="mono text-2" style="width:140px">${UI.esc(o.time)}</td>
      <td style="width:200px"><div class="row-op">
        ${o.status !== '已入职' && resume ? `<span class="op-link" data-offer-hire="${escapeAttr(resume.id)}">录用入职</span><i class="op-sep"></i>` : ''}
        <span class="op-link" data-offer-view="${escapeAttr(JSON.stringify({ resumeId: (resume || {}).id || '', name: o.name }))}">详情</span>
      </div></td>
    </tr>`;
  }).join('') || `<tr><td colspan="6">${UI.empty('暂无 Offer 记录', '面试通过后可在简历中心发放 Offer', 'file-check')}</td></tr>`;
  return `<div class="table-wrap"><table class="data-table">
    <thead><tr><th>候选人</th><th>录用岗位</th><th>薪资范围</th><th>状态</th><th>发放时间</th><th>操作</th></tr></thead>
    <tbody>${body}</tbody></table></div>
    <div class="adm-table-foot"><span class="table-tip">共 ${offers.length} 条 Offer · 录用入职后自动在员工档案生成员工编号</span></div>`;
}
function escapeAttr(s) { return UI.esc(String(s).replace(/"/g, '&quot;')); }

/* ================= 员工档案 ================= */
function filteredEmployees() {
  const kw = state.empQ.trim().toLowerCase();
  return Biz.all('employees').filter(e => {
    if (state.empDept && e.dept !== state.empDept) return false;
    if (state.empStatus && e.status !== state.empStatus) return false;
    if (kw && ![e.name, e.employeeNo, e.loginId, e.post, e.dept, e.phone].join(' ').toLowerCase().includes(kw)) return false;
    return true;
  });
}
function employeePanel() {
  const list = filteredEmployees();
  const pages = Math.max(1, Math.ceil(list.length / 10));
  const page = Math.max(1, Math.min(state.empPage, pages));
  state.empPage = page;
  const depts = [...new Set(Biz.all('employees').map(e => e.dept))];
  const rows = list.slice((page - 1) * 10, page * 10).map(e => `<tr>
      <td><div class="person-cell">${UI.avatar(e.name, 'sm')}<div><div class="person-name">${UI.esc(e.name)}</div><div class="person-sub">${UI.esc(e.employeeNo || '')}</div></div></div></td>
      <td>${UI.esc(e.dept)}</td>
      <td>${UI.esc(e.post)}</td>
      <td>${UI.tag(e.role, 'blue')}</td>
      <td class="mono text-2">${UI.esc(e.joinDate || '--')}</td>
      <td class="mono text-2">${UI.esc((e.contract || {}).end || e.contractEnd || '--')}</td>
      <td>${UI.tag(e.status, e.status === '在职' ? 'green' : 'gray', true)}</td>
      <td><div class="row-op"><span class="op-link" data-emp-view="${e.id}">档案</span><i class="op-sep"></i><span class="op-link" data-emp-change="${e.id}">异动</span><i class="op-sep"></i><span class="op-link" data-emp-contract="${e.id}">续签</span></div></td>
    </tr>`).join('') || `<tr><td colspan="8">${UI.empty('暂无员工档案', '可从招聘录用或直接新增员工', 'users')}</td></tr>`;
  return `<div class="hr-toolbar">
      <div class="search-box">${icon('search', 15)}<input data-emp-q value="${UI.esc(state.empQ)}" placeholder="搜索姓名 / 工号 / 岗位 / 手机号"></div>
      <select class="select" data-emp-dept><option value="">全部部门</option>${depts.map(d => `<option ${state.empDept === d ? 'selected' : ''}>${UI.esc(d)}</option>`).join('')}</select>
      <select class="select" data-emp-state><option value="">全部状态</option>${['在职', '停用', '离职'].map(x => `<option ${state.empStatus === x ? 'selected' : ''}>${x}</option>`).join('')}</select>
      <div class="spacer"></div>
      <button class="btn btn-sm" data-emp-export>${icon('download', 13)} 导出</button>
      <button class="btn btn-sm btn-primary" data-emp-new>${icon('user-plus', 13)} 新增员工</button>
    </div>
    <div class="table-wrap"><table class="data-table">
      <thead><tr><th style="width:200px">姓名 / 工号</th><th>部门</th><th>岗位</th><th>角色</th><th>入职日期</th><th>合同到期</th><th>状态</th><th>操作</th></tr></thead>
      <tbody>${rows}</tbody></table></div>
    <div class="adm-table-foot"><span class="table-tip">共 ${list.length} 名员工 · 数据来源：Biz.employees</span>${UI.pager(list.length, page, 10)}</div>`;
}

/* ================= 考勤 ================= */
function attendanceRows() {
  const list = Biz.all('attendance').filter(a => {
    if (state.attUser && a.user !== state.attUser) return false;
    if (state.attRange === 'month' && a.date < monthStart()) return false;
    if (state.attRange === 'week' && a.date < day(-6)) return false;
    if (state.attStatus && a.status !== state.attStatus) return false;
    return true;
  });
  return list.slice().sort((a, b) => (b.date + (b.clockIn || '')).localeCompare(a.date + (a.clockIn || '')));
}
function attendancePanel() {
  const me = Biz.currentUser().name;
  const todayRec = Biz.all('attendance').find(a => a.user === me && a.date === todayStr());
  const monthRows = Biz.all('attendance').filter(a => a.user === me && a.date >= monthStart());
  const late = monthRows.filter(a => a.status === '迟到').length;
  const normal = monthRows.filter(a => a.status === '正常').length;
  const users = [...new Set(Biz.all('attendance').map(a => a.user))];
  const rows = attendanceRows();
  const tableRows = rows.slice(0, 20).map(a => `<tr>
      <td class="mono text-2" style="width:120px">${UI.esc(a.date)}</td>
      <td style="width:120px">${UI.esc(a.user)}</td>
      <td class="mono" style="width:90px">${UI.esc(a.clockIn || '--')}</td>
      <td class="mono" style="width:90px">${UI.esc(a.clockOut || '--')}</td>
      <td class="mono" style="width:90px">${a.hours || 0} h</td>
      <td style="width:90px">${UI.tag(a.status, a.status === '正常' ? 'green' : a.status === '迟到' ? 'orange' : 'red')}</td>
      <td class="text-3">${UI.esc(a.location || '--')}</td>
    </tr>`).join('') || `<tr><td colspan="7">${UI.empty('暂无考勤记录', '点击右侧打卡按钮记录今日考勤', 'clock')}</td></tr>`;
  /* 月度统计 */
  const statMap = {};
  Biz.all('attendance').filter(a => a.date >= monthStart()).forEach(a => {
    if (!statMap[a.user]) statMap[a.user] = { user: a.user, days: 0, late: 0, hours: 0 };
    statMap[a.user].days++;
    if (a.status === '迟到') statMap[a.user].late++;
    statMap[a.user].hours += Number(a.hours || 0);
  });
  const statRows = Object.values(statMap).sort((a, b) => b.days - a.days).slice(0, 12).map(s => `<tr>
      <td>${UI.esc(s.user)}</td><td class="mono">${s.days}</td><td class="mono">${s.late}</td><td class="mono">${(s.hours / s.days).toFixed(1)} h</td>
      <td style="width:150px">${UI.progressRow(Math.min(100, Math.round(s.days / 22 * 100)))}</td>
    </tr>`).join('');
  return `<div class="hr-att-top">
      <div class="card hr-punch-card">
        <div class="card-head"><div class="card-title">我的考勤</div><div class="card-extra"><span class="adm-muted">${todayStr()}</span></div></div>
        <div class="card-body">
          <div class="punch-hero"><div class="punch-clock" id="punchClock">${new Date().toTimeString().slice(0, 8)}</div><div class="punch-date">${UI.fmtDate(new Date(), 'YYYY年MM月DD日')} · ${UI.esc(Biz.currentUser().dept)}</div></div>
          <div class="punch-btns">
            <button class="btn btn-primary btn-lg" data-punch="上班" ${todayRec && todayRec.clockIn ? 'disabled' : ''}>${icon('clock', 15)} 上班打卡</button>
            <button class="btn btn-lg" data-punch="下班" ${!todayRec || !todayRec.clockIn || todayRec.clockOut ? 'disabled' : ''}>${icon('log-out', 15)} 下班打卡</button>
          </div>
          <div class="punch-today">
            <div><span>上班</span><b class="mono">${todayRec && todayRec.clockIn ? todayRec.clockIn : '--'}</b></div>
            <div><span>下班</span><b class="mono">${todayRec && todayRec.clockOut ? todayRec.clockOut : '--'}</b></div>
            <div><span>状态</span><b>${todayRec ? UI.tag(todayRec.status, todayRec.status === '正常' ? 'green' : 'orange') : '--'}</b></div>
          </div>
          <div class="punch-stats">
            <div><b>${normal}</b><span>本月正常</span></div>
            <div><b>${late}</b><span>本月迟到</span></div>
            <div><b>${monthRows.length}</b><span>本月出勤</span></div>
          </div>
        </div>
      </div>
      <div class="card hr-att-chart">
        <div class="card-head"><div class="card-title">近 7 日出勤人数</div><div class="card-extra"><span class="adm-muted">人 / 天</span></div></div>
        <div class="card-body tight"><div class="chart sm" data-echart="hrAttChart" style="height:196px"></div></div>
      </div>
    </div>
    <div class="hr-toolbar">
      <select class="select" data-att-user><option value="">全部员工</option>${users.map(u => `<option ${state.attUser === u ? 'selected' : ''}>${UI.esc(u)}</option>`).join('')}</select>
      <select class="select" data-att-range>${[['month', '本月'], ['week', '近 7 日']].map(([v, l]) => `<option value="${v}" ${state.attRange === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
      <select class="select" data-att-status><option value="">全部状态</option>${['正常', '迟到', '缺卡'].map(s => `<option ${state.attStatus === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
      <span class="adm-scope">${icon('calendar-days', 13)}共 ${rows.length} 条记录 · 打卡实时写入业务中台</span>
    </div>
    <div class="table-wrap"><table class="data-table"><thead><tr><th>日期</th><th>员工</th><th>上班打卡</th><th>下班打卡</th><th>工时</th><th>状态</th><th>打卡地点</th></tr></thead><tbody>${tableRows}</tbody></table></div>
    <div class="hr-sub-title">${icon('bar-chart-3', 14)} 本月考勤统计（截至 ${todayStr()}）</div>
    <div class="table-wrap"><table class="data-table lite-table"><thead><tr><th>员工</th><th>出勤天数</th><th>迟到次数</th><th>日均工时</th><th>出勤率</th></tr></thead><tbody>${statRows || '<tr><td colspan="5" class="text-3" style="padding:16px">暂无统计</td></tr>'}</tbody></table></div>`;
}

/* ================= 绩效 ================= */
function performancePanel() {
  const cycles = [...new Set(Biz.all('performance').map(p => p.cycle))].sort().reverse();
  if (!cycles.includes(state.perfCycle)) state.perfCycle = cycles[0] || '2026 Q4';
  const list = Biz.all('performance').filter(p => (state.perfCycle === '全部' || p.cycle === state.perfCycle) && (!state.perfQ || [p.name, p.dept].join(' ').toLowerCase().includes(state.perfQ.toLowerCase())));
  const scored = list.filter(p => p.status === '已评分');
  const rows = list.slice(0, 24).map(p => `<tr>
      <td style="width:150px"><div class="person-name">${UI.esc(p.name)}</div><div class="person-sub">${UI.esc(p.dept)}</div></td>
      <td style="width:110px">${UI.tag(p.cycle, 'blue')}</td>
      <td class="mono" style="width:80px">${p.selfScore || '--'}</td>
      <td class="mono" style="width:100px">${p.managerScore || '--'}</td>
      <td class="mono" style="width:100px"><b>${p.finalScore || '--'}</b></td>
      <td style="width:80px">${p.level && p.level !== '--' ? UI.tag(p.level, p.level === 'A' ? 'green' : p.level === 'B+' ? 'blue' : 'gray') : '--'}</td>
      <td style="width:100px">${UI.tag(p.status, p.status === '已评分' ? 'green' : 'orange', true)}</td>
      <td style="width:130px"><div class="row-op">${p.status !== '已评分' ? `<span class="op-link" data-perf-score="${p.id}">评分</span><i class="op-sep"></i>` : ''}<span class="op-link" data-perf-view="${p.id}">详情</span></div></td>
    </tr>`).join('') || `<tr><td colspan="8">${UI.empty('暂无绩效数据', '点击「发起绩效周期」生成本周期考核任务', 'award')}</td></tr>`;
  return `<div class="hr-toolbar">
      <select class="select" data-perf-cycle>${[...cycles, '全部'].map(c => `<option ${state.perfCycle === c ? 'selected' : ''}>${UI.esc(c)}</option>`).join('')}</select>
      <div class="search-box">${icon('search', 15)}<input data-perf-q value="${UI.esc(state.perfQ)}" placeholder="搜索姓名 / 部门"></div>
      <span class="adm-scope">${icon('award', 13)}已评分 ${scored.length} 人 · 待评分 ${list.length - scored.length} 人 · 平均 ${scored.length ? (scored.reduce((s, p) => s + p.finalScore, 0) / scored.length).toFixed(1) : '--'}</span>
      <div class="spacer"></div>
      <button class="btn btn-sm" data-perf-export>${icon('download', 13)} 导出</button>
      <button class="btn btn-sm btn-primary" data-perf-cycle-new>${icon('plus', 13)} 发起绩效周期</button>
    </div>
    <div class="hr-perf-grid">
      <div class="table-wrap"><table class="data-table"><thead><tr><th>员工</th><th>周期</th><th>自评</th><th>主管评分</th><th>最终得分</th><th>等级</th><th>状态</th><th>操作</th></tr></thead><tbody>${rows}</tbody></table></div>
      <div class="card hr-perf-chart"><div class="card-head"><div class="card-title">绩效等级分布</div></div><div class="card-body tight"><div class="chart" data-echart="hrPerfChart" style="height:220px"></div></div></div>
    </div>
    <div class="adm-table-foot"><span class="table-tip">评分规则：最终得分 = 自评 × 30% + 主管评分 × 70%，≥90 为 A、≥85 为 B+、≥80 为 B，其余为 C</span></div>`;
}

/* ================= 人事流程（第二轮） ================= */
function requestsPanel() {
  const types = ['转正申请', '调岗申请', '离职申请', '合同续签', '请假申请', '加班申请', '出差申请', '补卡申请', '培训申请', '薪酬调整申请'];
  const list = Biz.all('hrRequests').filter(r => (!state.reqType || state.reqType === '全部' || r.type === state.reqType) && (!state.reqStatus || r.status === state.reqStatus))
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  const rows = list.map(r => {
    const inst = r.instanceId ? Biz.instance(r.instanceId) : null;
    const canApprove = inst && inst.status === 'running' && pendingTasksOf(inst.id).length > 0;
    return `<tr>
      <td class="mono text-2" style="width:120px">${UI.esc(r.code || '--')}</td>
      <td style="width:110px">${UI.tag(r.type, 'blue')}</td>
      <td><div class="person-name">${UI.esc(r.title || r.type)}</div><div class="person-sub">${UI.esc(r.reason || '')}</div></td>
      <td style="width:100px">${UI.esc(r.applicant || r.employee || '--')}</td>
      <td style="width:120px">${UI.esc(r.dept || '--')}</td>
      <td class="mono text-2" style="width:100px">${UI.esc(r.createdAt || '--')}</td>
      <td style="width:90px">${UI.tag(r.status, r.status === '审批中' ? 'blue' : r.status === '已通过' ? 'green' : r.status === '已驳回' ? 'red' : 'gray', true)}</td>
      <td style="width:140px"><div class="row-op">${canApprove ? `<span class="op-link" data-request-approve="${r.id}">审批</span><i class="op-sep"></i>` : ''}<span class="op-link" data-request-view="${r.id}">详情</span></div></td>
    </tr>`;
  }).join('') || `<tr><td colspan="8">${UI.empty('暂无人事流程', '点击「发起人事流程」提交转正 / 调岗 / 请假等申请', 'git-branch')}</td></tr>`;
  return `<div class="hr-toolbar">
      <select class="select" data-request-type><option value="全部">全部类型</option>${types.map(t => `<option ${state.reqType === t ? 'selected' : ''}>${t}</option>`).join('')}</select>
      <select class="select" data-request-status><option value="">全部状态</option>${['审批中', '已通过', '已驳回', '已完成'].map(t => `<option ${state.reqStatus === t ? 'selected' : ''}>${t}</option>`).join('')}</select>
      <span class="adm-scope">${icon('git-branch', 13)}审批中 ${Biz.all('hrRequests').filter(r => r.status === '审批中').length} 条 · 审批通过后自动回写员工 / 考勤 / 薪酬</span>
      <div class="spacer"></div>
      <button class="btn btn-sm btn-primary" data-request-new>${icon('plus', 13)} 发起人事流程</button>
    </div>
    <div class="table-wrap"><table class="data-table"><thead><tr><th>流程单号</th><th>类型</th><th>申请标题 / 事由</th><th>申请人</th><th>部门</th><th>申请日期</th><th>状态</th><th>操作</th></tr></thead><tbody>${rows}</tbody></table></div>
    <div class="adm-table-foot"><span class="table-tip">共 ${list.length} 条 · 数据来源：Biz.hrRequests + 流程引擎</span></div>`;
}

/* ================= 培训 ================= */
function trainingsPanel() {
  const kw = state.trainQ.trim().toLowerCase();
  const list = Biz.all('trainings').filter(t => !kw || [t.title, t.trainer, t.type].join(' ').toLowerCase().includes(kw));
  const rows = list.map(t => {
    const signups = t.signups || [];
    const mine = signups.includes(Biz.currentUser().name);
    return `<tr>
      <td><div class="person-name">${UI.esc(t.title)}</div><div class="person-sub">${UI.esc(t.type || '内部培训')} · 讲师 ${UI.esc(t.trainer)}</div></td>
      <td class="mono text-2" style="width:110px">${UI.esc(t.date)}</td>
      <td class="mono" style="width:80px">${t.hours || 0}h</td>
      <td class="mono" style="width:90px">${Number(t.fee) ? '￥' + fmt(t.fee) : '免费'}</td>
      <td style="width:150px"><div class="match-row"><div class="progress"><div class="bar" style="width:${Math.min(100, Math.round(signups.length / Math.max(1, t.participants || 30) * 100))}%"></div></div><span>${signups.length}/${t.participants || 30}</span></div></td>
      <td style="width:90px">${UI.tag(t.status || '报名中', t.status === '已完成' ? 'gray' : 'green', true)}</td>
      <td style="width:150px"><div class="row-op">${t.status !== '已完成' ? (mine ? `<span class="op-link danger" data-training-cancel="${t.id}">取消报名</span>` : `<span class="op-link" data-training-signup="${t.id}">报名</span>`) : ''}</div></td>
    </tr>`;
  }).join('') || `<tr><td colspan="7">${UI.empty('暂无培训课程', '点击「新建培训」发布课程', 'graduation-cap')}</td></tr>`;
  return `<div class="hr-toolbar">
      <div class="search-box">${icon('search', 15)}<input data-training-q value="${UI.esc(state.trainQ)}" placeholder="搜索培训名称 / 讲师"></div>
      <span class="adm-scope">${icon('graduation-cap', 13)}场次 ${Biz.all('trainings').length} · 累计报名 ${Biz.all('trainings').reduce((s, t) => s + ((t.signups || []).length), 0)} 人次</span>
      <div class="spacer"></div>
      <button class="btn btn-sm btn-primary" data-training-new>${icon('plus', 13)} 新建培训</button>
    </div>
    <div class="table-wrap"><table class="data-table"><thead><tr><th>培训名称</th><th>时间</th><th>课时</th><th>费用</th><th>报名进度</th><th>状态</th><th>操作</th></tr></thead><tbody>${rows}</tbody></table></div>
    <div class="adm-table-foot"><span class="table-tip">报名数据写入 Biz.trainings.signups，培训申请流程（f072）审批通过后自动报名</span></div>`;
}

/* ================= 人才库 ================= */
function talentsPanel() {
  const list = Biz.all('talentPool').filter(t => state.talentStatus === '全部' || !state.talentStatus || t.status === state.talentStatus);
  const rows = list.map(t => `<tr>
      <td><div class="person-cell">${UI.avatar(t.name, 'sm')}<div><div class="person-name">${UI.esc(t.name)}</div><div class="person-sub">${UI.esc(t.exp || '')} · ${UI.esc(t.city || '')}</div></div></div></td>
      <td>${UI.esc(t.post)}</td>
      <td style="width:100px">${UI.tag(t.source || '内推', 'blue')}</td>
      <td style="width:90px" class="mono">${t.match || 80}%</td>
      <td style="width:110px">${UI.tag(t.status, t.status === '已入职' ? 'green' : t.status === '待入职' ? 'gold' : 'gray', true)}</td>
      <td style="width:190px"><div class="row-op">
        ${['人才库', '面试中', '面试通过'].includes(t.status) ? `<span class="op-link" data-talent-offer="${t.id}">发起录用</span><i class="op-sep"></i>` : ''}
        ${t.status === '待入职' ? `<span class="op-link" data-talent-onboard="${t.id}">办理入职</span><i class="op-sep"></i>` : ''}
        <span class="op-link" data-talent-view="${t.id}">详情</span>
      </div></td>
    </tr>`).join('') || `<tr><td colspan="6">${UI.empty('人才库暂无人才', '点击「新增人才」加入人才库', 'users')}</td></tr>`;
  return `<div class="hr-toolbar">
      <select class="select" data-talent-status><option value="">全部状态</option>${['人才库', '面试中', '待入职', '录用审批中', '入职办理中', '已入职'].map(t => `<option ${state.talentStatus === t ? 'selected' : ''}>${t}</option>`).join('')}</select>
      <span class="adm-scope">${icon('users', 13)}人才库 ${Biz.all('talentPool').length} 人 · 待入职 ${Biz.all('talentPool').filter(t => t.status === '待入职').length} 人</span>
      <div class="spacer"></div>
      <button class="btn btn-sm btn-primary" data-talent-new>${icon('plus', 13)} 新增人才</button>
    </div>
    <div class="table-wrap"><table class="data-table"><thead><tr><th style="width:200px">姓名</th><th>意向岗位</th><th>来源</th><th>匹配度</th><th>状态</th><th>操作</th></tr></thead><tbody>${rows}</tbody></table></div>
    <div class="adm-table-foot"><span class="table-tip">录用审批（f062）通过后进入待入职，入职办理（f063）通过后自动生成员工档案</span></div>`;
}

/* ================= 编制 ================= */
function headcountPanel() {
  const rows = (Biz.db.hrHeadcount || []).slice().sort((a, b) => (b.approved || 0) - (a.approved || 0));
  const totalApproved = rows.reduce((s, h) => s + (Number(h.approved) || 0), 0);
  const totalOnDuty = rows.reduce((s, h) => s + (Number(h.onDuty) || 0), 0);
  return `<div class="hr-toolbar">
      <span class="adm-scope">${icon('building-2', 13)}总编制 ${totalApproved} 人 · 在岗 ${totalOnDuty} 人 · 缺口 ${Math.max(0, totalApproved - totalOnDuty)} 人</span>
      <div class="spacer"></div>
      <button class="btn btn-sm" data-hc-sync>${icon('refresh-cw', 13)} 同步在岗人数</button>
    </div>
    <div class="table-wrap"><table class="data-table"><thead><tr><th style="width:220px">部门</th><th style="width:100px">编制人数</th><th style="width:100px">在岗人数</th><th style="width:110px">缺口</th><th>编制使用率</th><th style="width:120px">更新时间</th><th style="width:100px">操作</th></tr></thead>
      <tbody>${rows.map(h => {
    const pct = h.approved ? Math.min(100, Math.round(h.onDuty / h.approved * 100)) : 0;
    const gapN = (Number(h.approved) || 0) - (Number(h.onDuty) || 0);
    return `<tr><td><div class="person-name">${UI.esc(h.dept)}</div></td><td class="mono">${fmt(h.approved)}</td><td class="mono">${fmt(h.onDuty)}</td>
        <td class="mono">${gapN > 0 ? `<span class="text-gold">+${gapN} 缺口</span>` : gapN < 0 ? `<span class="text-red">超编 ${-gapN}</span>` : '<span class="text-green">满编</span>'}</td>
        <td><div class="match-row">${UI.progress(pct, pct >= 95 ? 'green' : 'orange')}<span>${pct}%</span></div></td>
        <td class="mono text-2">${UI.esc(h.updatedAt || '--')}</td>
        <td><span class="op-link" data-hc-edit="${UI.esc(h.dept)}">调整编制</span></td></tr>`;
  }).join('')}</tbody></table></div>
    <div class="adm-table-foot"><span class="table-tip">编制数据写入 Biz.db.hrHeadcount，在岗人数随员工异动实时同步</span></div>`;
}


function panelHTML() {
  if (state.tab === 'archive') return employeePanel();
  if (state.tab === 'attendance') return attendancePanel();
  if (state.tab === 'performance') return performancePanel();
  if (state.tab === 'requests') return requestsPanel();
  if (state.tab === 'trainings') return trainingsPanel();
  if (state.tab === 'talents') return talentsPanel();
  if (state.tab === 'headcount') return headcountPanel();
  return recruitPanel();
}

/* ================= 页面 ================= */
function renderPage() {
  ensureHrSeed();
  return `<div class="page hr-center-page">
    <div class="page-head">
      <div><div class="page-title">人事中心</div><div class="page-desc">招聘、员工档案、考勤与绩效全流程在线，所有数据来自业务中台并实时联动人事门户</div></div>
      <div class="spacer"></div>
      <div class="page-head-actions">
        <button class="btn" data-hr-refresh>${icon('refresh-cw', 14)} 刷新</button>
        <button class="btn" data-hr-recruit-flow>${icon('git-branch', 14)} 发起招聘需求</button>
        <button class="btn btn-primary" data-emp-new>${icon('user-plus', 14)} 新增员工</button>
      </div>
    </div>
    <div class="adm-stat-cards"></div>
    <div class="widget-head-tabs hr-main-tabs"><div class="card-title">人事业务</div>
      <div class="tabs" id="hrTabs">
        <div class="tab ${state.tab === 'recruit' ? 'active' : ''}" data-hr-tab="recruit">招聘管理<span class="tab-count">${Biz.all('jobs').length}</span></div>
        <div class="tab ${state.tab === 'archive' ? 'active' : ''}" data-hr-tab="archive">员工档案<span class="tab-count">${Biz.all('employees').length}</span></div>
        <div class="tab ${state.tab === 'attendance' ? 'active' : ''}" data-hr-tab="attendance">考勤管理</div>
        <div class="tab ${state.tab === 'performance' ? 'active' : ''}" data-hr-tab="performance">绩效管理</div>
        <div class="tab ${state.tab === 'requests' ? 'active' : ''}" data-hr-tab="requests">人事流程<span class="tab-count" data-tab-count="requests">${Biz.all('hrRequests').length}</span></div>
        <div class="tab ${state.tab === 'trainings' ? 'active' : ''}" data-hr-tab="trainings">培训<span class="tab-count" data-tab-count="trainings">${Biz.all('trainings').length}</span></div>
        <div class="tab ${state.tab === 'talents' ? 'active' : ''}" data-hr-tab="talents">人才库<span class="tab-count" data-tab-count="talents">${Biz.all('talentPool').length}</span></div>
        <div class="tab ${state.tab === 'headcount' ? 'active' : ''}" data-hr-tab="headcount">编制</div>
      </div></div>
    <section class="card hr-panel-card"><div id="hrPanel">${panelHTML()}</div></section>
  </div>`;
}
function refreshPanel() {
  const el = document.querySelector('#hrPanel');
  if (el) el.innerHTML = panelHTML();
  mountCharts();
  renderStats();
}
function mountCharts() {
  if (state.tab === 'attendance') {
    const cats = [], values = [];
    for (let d = 6; d >= 0; d--) {
      const date = day(-d);
      cats.push(date.slice(5));
      values.push(new Set(Biz.all('attendance').filter(a => a.date === date && a.clockIn).map(a => a.user)).size);
    }
    C.render('hrAttChart', C.bar({ categories: cats, series: [{ name: '出勤人数', data: values }], barWidth: 18 }));
  }
  if (state.tab === 'performance') {
    const list = Biz.all('performance').filter(p => state.perfCycle === '全部' || p.cycle === state.perfCycle);
    const counts = {};
    list.filter(p => p.status === '已评分').forEach(p => { counts[p.level] = (counts[p.level] || 0) + 1; });
    const data = Object.entries(counts).map(([name, value]) => ({ name, value }));
    C.render('hrPerfChart', data.length ? C.donut({ data, centerText: String(list.filter(p => p.status === '已评分').length), centerSub: '已评分', radius: ['48%', '68%'] }) : C.donut({ data: [{ name: '待评分', value: 1 }], centerText: '0', centerSub: '已评分', radius: ['48%', '68%'] }));
  }
}

/* ================= 弹窗 ================= */
function fieldItem(label, control, required = false, className = '') {
  return `<div class="form-item ${className}"><label class="form-label">${required ? '<span class="required">*</span>' : ''}${label}</label>${control}</div>`;
}
function opts(list, selected) { return list.map(o => { const v = typeof o === 'string' ? o : o.value; const l = typeof o === 'string' ? o : o.label; return `<option value="${UI.esc(v)}" ${String(v) === String(selected) ? 'selected' : ''}>${UI.esc(l)}</option>`; }).join(''); }
function deptSelect(id, selected) { return `<select class="select" id="${id}">${opts([...new Set(Biz.all('employees').map(e => e.dept))], selected)}</select>`; }
function userSelect(id, selected) { return `<select class="select" id="${id}">${opts(Biz.userOptions().concat(Biz.all('employees').map(e => e.name)).filter((v, i, a) => a.indexOf(v) === i), selected)}</select>`; }

function openRecruitFlow(ctx) {
  UI.modal({
    title: '发起招聘需求', size: 'lg',
    body: `<div class="form-grid">
      ${fieldItem('招聘岗位', `<input class="input" id="rfTitle" maxlength="40" placeholder="如 智能建造产品经理">`, true)}
      ${fieldItem('需求部门', deptSelect('rfDept', Biz.currentUser().dept), true)}
      ${fieldItem('招聘人数', `<input class="input" type="number" id="rfCount" min="1" value="1">`, true)}
      ${fieldItem('薪资范围', `<input class="input" id="rfSalary" placeholder="如 20-30K">`)}
      ${fieldItem('任职要求', `<textarea class="textarea" id="rfReq" rows="3" placeholder="学历、经验与能力要求"></textarea>`, false, 'form-col-2')}
    </div>${UI.notice('提交后将发起「招聘需求申请」流程（f013），审批通过后岗位自动发布到招聘渠道。')}`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-save>提交审批</button>`,
    onMount(el, close) {
      el.querySelector('[data-save]').addEventListener('click', () => {
        const title = el.querySelector('#rfTitle').value.trim();
        if (!title) return UI.toast('请填写招聘岗位', 'warn');
        try {
          const { job, inst } = startRecruitFlow({
            title, dept: el.querySelector('#rfDept').value, headcount: Number(el.querySelector('#rfCount').value) || 1,
            salary: el.querySelector('#rfSalary').value.trim(), requirements: el.querySelector('#rfReq').value.trim()
          });
          UI.toast(`招聘需求「${job.title}」已提交审批（${inst.code}）`);
          close();
          refreshAll();
        } catch (e) { UI.toast(e.message, 'error'); }
      });
    }
  });
}
function openJobModal(ctx, job = null) {
  UI.modal({
    title: job ? '编辑岗位 · ' + job.title : '新增岗位', size: 'lg',
    body: `<div class="form-grid">
      ${fieldItem('岗位名称', `<input class="input" id="jfTitle" value="${UI.esc(job ? job.title : '')}" maxlength="40">`, true)}
      ${fieldItem('所属部门', deptSelect('jfDept', job ? job.dept : Biz.currentUser().dept), true)}
      ${fieldItem('招聘人数', `<input class="input" type="number" id="jfCount" min="1" value="${job ? job.headcount : 1}">`)}
      ${fieldItem('薪资范围', `<input class="input" id="jfSalary" value="${UI.esc(job ? job.salary || '' : '')}">`)}
      ${fieldItem('岗位状态', `<select class="select" id="jfStatus">${opts(['招聘中', '已关闭'], job ? job.status : '招聘中')}</select>`)}
      ${fieldItem('任职要求', `<textarea class="textarea" id="jfReq" rows="3">${UI.esc(job ? job.requirements || '' : '')}</textarea>`, false, 'form-col-2')}
    </div>`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-save>${job ? '保存' : '创建'}</button>`,
    onMount(el, close) {
      el.querySelector('[data-save]').addEventListener('click', () => {
        const title = el.querySelector('#jfTitle').value.trim();
        if (!title) return UI.toast('请填写岗位名称', 'warn');
        const data = { title, dept: el.querySelector('#jfDept').value, headcount: Number(el.querySelector('#jfCount').value) || 1, salary: el.querySelector('#jfSalary').value.trim(), requirements: el.querySelector('#jfReq').value.trim(), status: el.querySelector('#jfStatus').value };
        if (job) { Biz.update('jobs', job.id, data); Biz.audit('招聘', `更新招聘岗位：${title}`); }
        else { Biz.create('jobs', { ...data, hired: 0, code: 'ZP' + new Date().getFullYear() + String(Biz.all('jobs').length + 1).padStart(3, '0'), publishAt: todayStr(), resumes: 0 }); Biz.audit('招聘', `新增招聘岗位：${title}`); }
        UI.toast('岗位已保存');
        close(); refreshAll();
      });
    }
  });
}
function openResumeModal(ctx) {
  UI.modal({
    title: '录入候选人简历', size: 'lg',
    body: `<div class="form-grid">
      ${fieldItem('姓名', `<input class="input" id="rvName" maxlength="20" placeholder="候选人姓名">`, true)}
      ${fieldItem('应聘岗位', `<select class="select" id="rvJob">${opts(jobOptions().map(o => o.label), jobOptions()[0] && jobOptions()[0].label)}</select>`, true)}
      ${fieldItem('联系电话', `<input class="input" id="rvPhone" placeholder="如 136****8888">`)}
      ${fieldItem('邮箱', `<input class="input" id="rvEmail" placeholder="candidate@demo.com">`)}
      ${fieldItem('城市', `<input class="input" id="rvCity" placeholder="如 上海">`)}
      ${fieldItem('工作经验', `<input class="input" id="rvExp" placeholder="如 3-4 年">`)}
      ${fieldItem('学历', `<select class="select" id="rvEdu">${opts(['本科', '硕士研究生', '博士研究生', '大专'])}</select>`)}
      ${fieldItem('投递渠道', `<select class="select" id="rvChannel">${opts(['BOSS直聘', '猎聘网', '内推', '官网投递', '招聘会'])}</select>`)}
    </div>`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-save>录入简历</button>`,
    onMount(el, close) {
      el.querySelector('[data-save]').addEventListener('click', () => {
        const name = el.querySelector('#rvName').value.trim();
        if (!name) return UI.toast('请填写候选人姓名', 'warn');
        const jobLabel = el.querySelector('#rvJob').value;
        const job = Biz.all('jobs').find(j => jobLabel.includes(j.title)) || Biz.all('jobs')[0] || {};
        Biz.create('resumes', {
          name, gender: '待补充', age: 26, education: el.querySelector('#rvEdu').value, exp: el.querySelector('#rvExp').value.trim() || '3 年',
          city: el.querySelector('#rvCity').value.trim() || '上海', channel: el.querySelector('#rvChannel').value,
          post: job.title || jobLabel, match: 78 + Math.floor(Math.random() * 18), status: '待筛选', jobId: job.id,
          phone: el.querySelector('#rvPhone').value.trim() || '136****0000', email: el.querySelector('#rvEmail').value.trim() || 'candidate@demo.com',
          expected: '面议', applyAt: todayStr(), interviews: []
        });
        Biz.audit('招聘', `录入候选人简历：${name}（${job.title || jobLabel}）`);
        Biz.notify({ type: '人事', title: `新简历待筛选：${name}`, detail: `应聘 ${job.title || jobLabel}，请 HR 及时筛选`, link: '/hr/center' });
        UI.toast('简历已录入');
        close(); refreshAll();
      });
    }
  });
}
function openInterviewModal(ctx, resume = null) {
  const resumes = Biz.all('resumes').filter(r => ['待筛选', '面试中', '面试通过'].includes(r.status));
  if (!resumes.length) { UI.toast('暂无待安排面试的候选人', 'warn'); return; }
  const target = resume || resumes[0];
  UI.modal({
    title: '安排面试', size: 'lg',
    body: `<div class="form-grid">
      ${fieldItem('候选人', `<select class="select" id="ivResume">${opts(resumes.map(r => ({ value: r.id, label: `${r.name} · ${r.post}` })), target.id)}</select>`, true)}
      ${fieldItem('面试轮次', `<select class="select" id="ivRound">${opts(['初试', '专业面试', '技术面试', 'HR 面试', '终面'])}</select>`, true)}
      ${fieldItem('面试官', userSelect('ivUser', '周婉婷'), true)}
      ${fieldItem('面试时间', `<input class="input" type="datetime-local" id="ivTime" value="${day(1)}T10:00">`, true)}
      ${fieldItem('面试方式', `<select class="select" id="ivMode">${opts(['现场面试', '视频面试', '电话面试'])}</select>`)}
      ${fieldItem('面试备注', `<input class="input" id="ivNote" placeholder="面试地点 / 会议链接">`)}
    </div>${UI.notice('提交后将发起「面试安排」流程（f014），审批通过后通知面试官；系统自动校验面试官时间冲突。')}`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-save>提交审批</button>`,
    onMount(el, close) {
      el.querySelector('[data-save]').addEventListener('click', () => {
        const resumeId = el.querySelector('#ivResume').value;
        const r = Biz.get('resumes', resumeId);
        if (!r) return UI.toast('候选人不存在', 'error');
        try {
          const { interview, inst } = arrangeInterview(r, {
            round: el.querySelector('#ivRound').value,
            interviewer: el.querySelector('#ivUser').value,
            time: el.querySelector('#ivTime').value.replace('T', ' '),
            mode: el.querySelector('#ivMode').value,
            note: el.querySelector('#ivNote').value.trim()
          });
          UI.toast(`面试已安排并提交审批（${inst.code}）：${interview.time}`);
          close(); refreshAll();
        } catch (e) { UI.toast(e.message, 'error'); }
      });
    }
  });
}
function openInterviewResult(ctx, interviewId) {
  UI.modal({
    title: '面试结果登记', size: 'sm',
    body: `<div class="form-grid">
      ${fieldItem('面试结果', `<select class="select" id="irResult">${opts(['通过', '待定', '淘汰'])}</select>`, true)}
      ${fieldItem('面试评分', `<input class="input" type="number" id="irScore" min="0" max="100" value="85">`)}
      ${fieldItem('面试评价', `<textarea class="textarea" id="irComment" rows="3" placeholder="专业能力、沟通表达、岗位匹配度"></textarea>`, false, 'form-col-2')}
    </div>`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-save>保存结果</button>`,
    onMount(el, close) {
      el.querySelector('[data-save]').addEventListener('click', () => {
        const result = el.querySelector('#irResult').value;
        recordInterviewResult(interviewId, result, Number(el.querySelector('#irScore').value) || 0, el.querySelector('#irComment').value.trim());
        UI.toast('面试结果已登记：' + result);
        close();
        if (result === '通过') Biz.notify({ type: '人事', title: '候选人面试通过', detail: '可在简历中心发放 Offer', link: '/hr/center' });
        refreshAll();
      });
    }
  });
}
function openEmployeeChange(ctx, emp) {
  UI.modal({
    title: '员工异动办理 · ' + emp.name, size: 'lg',
    body: `<div class="form-grid">
      ${fieldItem('异动类型', `<select class="select" id="ecType">${opts(['调岗', '晋升', '调薪', '转正', '借调', '离职'])}</select>`, true)}
      ${fieldItem('生效日期', `<input class="input" type="date" id="ecDate" value="${todayStr()}">`, true)}
      ${fieldItem('调整后部门', deptSelect('ecDept', emp.dept))}
      ${fieldItem('调整后岗位', `<select class="select" id="ecPost">${opts([...new Set(Biz.all('posts').map(p => p.name).concat([emp.post]))], emp.post)}</select>`)}
      ${fieldItem('调整后角色', `<select class="select" id="ecRole">${opts(Biz.roles(), emp.role)}</select>`)}
      ${fieldItem('异动原因', `<textarea class="textarea" id="ecReason" rows="2" placeholder="请说明异动原因"></textarea>`, false, 'form-col-2')}
    </div>`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-save>提交异动</button>`,
    onMount(el, close) {
      el.querySelector('[data-save]').addEventListener('click', () => {
        const type = el.querySelector('#ecType').value;
        const toDept = el.querySelector('#ecDept').value;
        const toPost = el.querySelector('#ecPost').value;
        const toRole = el.querySelector('#ecRole').value;
        const date = el.querySelector('#ecDate').value;
        const reason = el.querySelector('#ecReason').value.trim();
        const patch = { dept: toDept, post: toPost, role: toRole };
        if (type === '离职') patch.status = '离职';
        if (type === '转正') patch.status = '在职';
        patch.changes = [...(emp.changes || []), { id: 'chg' + Date.now(), type, from: emp.dept + ' / ' + emp.post, to: toDept + ' / ' + toPost, date, reason, operator: Biz.currentUser().name }];
        if (type === '离职') patch.contract = { ...(emp.contract || {}), status: '已终止' };
        Biz.update('employees', emp.id, patch);
        Biz.audit('人事', `员工异动：${emp.name} · ${type} → ${toDept} / ${toPost}`);
        Biz.notify({ type: '人事', title: `员工异动：${emp.name}`, detail: `${type} 生效日期 ${date}，调整至 ${toDept} · ${toPost}`, link: '/hr/center' });
        UI.toast(`异动已办理：${type}`);
        close(); refreshAll();
      });
    }
  });
}
function openContractRenew(ctx, emp) {
  UI.modal({
    title: '合同续签 · ' + emp.name, size: 'sm',
    body: `<div class="form-grid">
      ${fieldItem('合同类型', `<select class="select" id="crType">${opts(['固定期限劳动合同', '无固定期限劳动合同'])}</select>`)}
      ${fieldItem('新合同到期日', `<input class="input" type="date" id="crEnd" value="${day(730)}">`, true)}
    </div>${UI.notice('续签后将更新员工合同信息并写入异动记录。')}`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-save>确认续签</button>`,
    onMount(el, close) {
      el.querySelector('[data-save]').addEventListener('click', () => {
        const end = el.querySelector('#crEnd').value;
        if (!end) return UI.toast('请选择合同到期日', 'warn');
        const contract = { type: el.querySelector('#crType').value, start: todayStr(), end, status: '履行中' };
        const changes = [...(emp.changes || []), { id: 'chg' + Date.now(), type: '合同续签', from: (emp.contract || {}).end || emp.contractEnd, to: end, date: todayStr(), reason: '劳动合同续签', operator: Biz.currentUser().name }];
        Biz.update('employees', emp.id, { contract, contractEnd: end, changes });
        Biz.audit('人事', `合同续签：${emp.name}，新到期日 ${end}`);
        UI.toast('合同续签成功');
        close(); refreshAll();
      });
    }
  });
}
function openEmployeeForm(ctx, emp = null) {
  const editing = !!emp;
  UI.modal({
    title: editing ? '编辑员工档案 · ' + emp.name : '新增员工档案', size: 'lg',
    body: `<div class="form-grid">
      ${fieldItem('姓名', `<input class="input" id="hreName" value="${UI.esc(emp ? emp.name : '')}" maxlength="20">`, true)}
      ${fieldItem('登录账号', `<input class="input" id="hreLogin" value="${UI.esc(emp ? emp.loginId : '')}" maxlength="24">`, true)}
      ${fieldItem('所属部门', deptSelect('hreDept', emp ? emp.dept : Biz.currentUser().dept), true)}
      ${fieldItem('岗位', `<select class="select" id="hrePost">${opts([...new Set(Biz.all('posts').map(p => p.name))], emp ? emp.post : '')}</select>`, true)}
      ${fieldItem('角色', `<select class="select" id="hreRole">${opts(Biz.roles(), emp ? emp.role : '普通用户')}</select>`, true)}
      ${fieldItem('手机号', `<input class="input" id="hrePhone" value="${UI.esc(emp ? emp.phone : '')}">`)}
      ${fieldItem('邮箱', `<input class="input" id="hreEmail" value="${UI.esc(emp ? emp.email : '')}">`)}
      ${fieldItem('入职日期', `<input class="input" type="date" id="hreJoin" value="${emp ? emp.joinDate : todayStr()}">`)}
    </div>`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-save>${editing ? '保存修改' : '创建档案'}</button>`,
    onMount(el, close) {
      el.querySelector('[data-save]').addEventListener('click', () => {
        const name = el.querySelector('#hreName').value.trim();
        const loginId = el.querySelector('#hreLogin').value.trim();
        if (!name) return UI.toast('请填写姓名', 'warn');
        if (!loginId) return UI.toast('请填写登录账号', 'warn');
        const dup = Biz.all('employees').find(e => e.loginId === loginId && (!editing || e.id !== emp.id));
        if (dup) return UI.toast('登录账号已被占用', 'error');
        const data = { name, loginId, dept: el.querySelector('#hreDept').value, post: el.querySelector('#hrePost').value, role: el.querySelector('#hreRole').value, phone: el.querySelector('#hrePhone').value.trim(), email: el.querySelector('#hreEmail').value.trim(), joinDate: el.querySelector('#hreJoin').value };
        if (editing) { Biz.update('employees', emp.id, data); Biz.audit('人事', `更新员工档案：${name}`); }
        else {
          Biz.create('employees', { ...data, status: '在职', employeeNo: 'YG' + new Date().getFullYear() + String(Biz.all('employees').length + 1).padStart(4, '0'), contractEnd: day(365), changes: [{ id: 'chg' + Date.now(), type: '入职', from: '', to: data.post, date: data.joinDate, reason: '人事中心新增档案', operator: Biz.currentUser().name }] });
          Biz.audit('人事', `新增员工档案：${name}`);
        }
        UI.toast('员工档案已保存');
        close(); refreshAll();
      });
    }
  });
}
function openEmployeeDetail(emp) {
  UI.drawer({
    title: '员工档案 · ' + emp.name, width: 560,
    body: `<div class="emp-detail-head">${UI.avatar(emp.name, 'lg')}<div><div class="profile-name">${UI.esc(emp.name)}</div><div class="profile-sub">${UI.esc(emp.employeeNo || '')} · ${UI.esc(emp.dept)} · ${UI.esc(emp.post)}</div><div class="row-gap mt8">${UI.tag(emp.role, 'blue')}${UI.tag(emp.status, emp.status === '在职' ? 'green' : 'gray')}</div></div></div>
      <div class="detail-block"><div class="detail-block-title">基本信息</div><div class="detail-list">
        <div class="detail-row"><span>登录账号</span><b>${UI.esc(emp.loginId)}</b></div>
        <div class="detail-row"><span>手机号</span><b>${UI.esc(emp.phone)}</b></div>
        <div class="detail-row"><span>邮箱</span><b>${UI.esc(emp.email)}</b></div>
        <div class="detail-row"><span>学历</span><b>${UI.esc(emp.education || '--')}</b></div>
        <div class="detail-row"><span>入职日期</span><b>${UI.esc(emp.joinDate || '--')}</b></div>
        <div class="detail-row"><span>合同到期</span><b>${UI.esc((emp.contract || {}).end || emp.contractEnd || '--')}</b></div>
      </div></div>
      <div class="detail-block"><div class="detail-block-title">异动记录</div>${(emp.changes || []).length ? `<div class="timeline">${emp.changes.map(c => `<div class="timeline-item done"><span class="timeline-dot"></span><div class="timeline-title">${UI.esc(c.type)} · ${UI.esc(c.to || '')}</div><div class="timeline-meta">${UI.esc(c.date || '')} · 操作人 ${UI.esc(c.operator || '系统')}</div>${c.reason ? `<div class="timeline-content">${UI.esc(c.reason)}</div>` : ''}</div>`).join('')}</div>` : '<div class="text-3 f12">暂无异动记录</div>'}</div>`,
    foot: `<button class="btn" data-close>关闭</button><button class="btn" data-change>办理异动</button><button class="btn btn-primary" data-edit>编辑档案</button>`,
    onMount(el, close) {
      el.querySelector('[data-change]').addEventListener('click', () => { close(); setTimeout(() => openEmployeeChange(null, emp), 120); });
      el.querySelector('[data-edit]').addEventListener('click', () => { close(); setTimeout(() => openEmployeeForm(null, emp), 120); });
    }
  });
}
function openPerfScore(ctx, perf) {
  UI.modal({
    title: '绩效评分 · ' + perf.name, size: 'sm',
    body: `<div class="detail-list" style="margin-bottom:14px"><div class="detail-row"><span>考核周期</span><b>${UI.esc(perf.cycle)}</b></div><div class="detail-row"><span>自评得分</span><b>${perf.selfScore}</b></div></div>
      <div class="form-grid">
        ${fieldItem('主管评分', `<input class="input" type="number" id="psScore" min="0" max="100" value="${perf.selfScore || 80}">`, true)}
        ${fieldItem('评分说明', `<textarea class="textarea" id="psComment" rows="2" placeholder="目标达成情况与改进建议"></textarea>`, false, 'form-col-2')}
      </div>
      ${UI.notice('最终得分 = 自评 × 30% + 主管评分 × 70%，保存后自动计算等级并写入审计。')}`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-save>提交评分</button>`,
    onMount(el, close) {
      el.querySelector('[data-save]').addEventListener('click', () => {
        const score = Number(el.querySelector('#psScore').value);
        if (!(score >= 0 && score <= 100)) return UI.toast('评分需在 0-100 之间', 'warn');
        Biz.scorePerformance(perf.id, score, el.querySelector('#psComment').value.trim());
        UI.toast(`绩效评分已提交：${perf.name}`);
        close(); refreshAll();
      });
    }
  });
}

/* ================= 刷新 / 事件 ================= */
function refreshAll() {
  renderStats();
  refreshPanel();
  const statsWrap = document.querySelector('.hr-center-page .adm-stat-cards');
  if (statsWrap) { /* replaced by renderStats */ }
  const setCount = (key, val) => { const el = document.querySelector(`[data-tab-count="${key}"]`); if (el) el.textContent = val; };
  const tabCounts = document.querySelectorAll('#hrTabs .tab-count');
  if (tabCounts.length >= 2) {
    tabCounts[0].textContent = Biz.all('jobs').length;
    tabCounts[1].textContent = Biz.all('employees').length;
  }
  setCount('requests', Biz.all('hrRequests').length);
  setCount('trainings', Biz.all('trainings').length);
  setCount('talents', Biz.all('talentPool').length);
}

export default {
  render() {
    ensureHrSeed(); ensureHr2Seed();
    if (!Biz.can('hr')) {
      return `<div class="page"><div class="empty-state" style="padding:80px 0"><div class="empty-icon">${icon('lock', 30)}</div><div class="empty-title">暂无访问权限</div><div class="empty-desc">当前角色（${UI.esc(Biz.currentUser().role)}）未开通「人事管理」权限</div></div></div>`;
    }
    return renderPage();
  },
  mount(ctx) {
    const root = document.querySelector('.hr-center-page');
    if (!root) return;
    ensureHrSeed(); ensureHr2Seed();
    renderStats();
    mountCharts();
    const panel = root.querySelector('#hrPanel');

    root.querySelectorAll('[data-hr-tab]').forEach(tab => tab.addEventListener('click', () => {
      state.tab = tab.dataset.hrTab;
      root.querySelectorAll('[data-hr-tab]').forEach(t => t.classList.toggle('active', t === tab));
      refreshPanel();
    }));
    root.querySelector('[data-hr-refresh]').addEventListener('click', () => { refreshAll(); ctx.toast('人事数据已刷新'); });
    root.querySelectorAll('[data-hr-recruit-flow]').forEach(b => b.addEventListener('click', () => openRecruitFlow(ctx)));
    root.querySelectorAll('[data-emp-new]').forEach(b => b.addEventListener('click', () => openEmployeeForm(ctx)));

    panel.addEventListener('click', (e) => {
      /* 招聘子页签 */
      const sub = e.target.closest('[data-recruit-tab]');
      if (sub) { state.recruitTab = sub.dataset.recruitTab; state.tab = 'recruit'; refreshPanel(); return; }
      const pg = e.target.closest('.pg[data-page]');
      if (pg) { if (pg.classList.contains('disabled') || pg.classList.contains('active')) return; state.empPage = Number(pg.dataset.page) || 1; refreshPanel(); return; }
      if (e.target.closest('[data-hr-recruit-flow]')) { openRecruitFlow(ctx); return; }
      if (e.target.closest('[data-job-new]')) { openJobModal(ctx); return; }
      const jobView = e.target.closest('[data-job-view]');
      if (jobView) { const j = Biz.get('jobs', jobView.dataset.jobView); if (j) UI.modal({ title: '招聘岗位详情', size: 'lg', body: `<div class="detail-grid"><div class="detail-cell"><span>岗位名称</span><b>${UI.esc(j.title)}</b></div><div class="detail-cell"><span>岗位编码</span><b>${UI.esc(j.code || '--')}</b></div><div class="detail-cell"><span>所属部门</span><b>${UI.esc(j.dept)}</b></div><div class="detail-cell"><span>招聘人数</span><b>${j.headcount} 人</b></div><div class="detail-cell"><span>薪资范围</span><b>${UI.esc(j.salary || '--')}</b></div><div class="detail-cell"><span>发布日期</span><b>${UI.esc(j.publishAt || '--')}</b></div></div><div class="detail-block"><div class="detail-block-title">任职要求</div><div class="article-body">${UI.esc(j.requirements || '--')}</div></div>`, foot: `<button class="btn" data-close>关闭</button>` }); return; }
      const jobToggle = e.target.closest('[data-job-toggle]');
      if (jobToggle) {
        const j = Biz.get('jobs', jobToggle.dataset.jobToggle);
        if (!j) return;
        const next = j.status === '招聘中' ? '已关闭' : '招聘中';
        if (next === '招聘中' && j.status === '审批中') { UI.toast('招聘需求审批中，暂不可发布', 'warn'); return; }
        Biz.update('jobs', j.id, { status: next, publishAt: next === '招聘中' ? todayStr() : j.publishAt });
        Biz.audit('招聘', `${next === '招聘中' ? '发布' : '关闭'}招聘岗位：${j.title}`);
        UI.toast(`岗位已${next === '招聘中' ? '发布' : '关闭'}`);
        refreshAll(); return;
      }
      const jobEdit = e.target.closest('[data-job-edit]');
      if (jobEdit) { openJobModal(ctx, Biz.get('jobs', jobEdit.dataset.jobEdit)); return; }
      if (e.target.closest('[data-resume-new]')) { openResumeModal(ctx); return; }
      if (e.target.closest('[data-interview-new]')) { openInterviewModal(ctx); return; }
      const resumeInterview = e.target.closest('[data-resume-interview]');
      if (resumeInterview) { openInterviewModal(ctx, Biz.get('resumes', resumeInterview.dataset.resumeInterview)); return; }
      const resumeOffer = e.target.closest('[data-resume-offer]');
      if (resumeOffer) {
        const r = Biz.get('resumes', resumeOffer.dataset.resumeOffer);
        if (!r) return;
        ctx.confirm({ title: '发放 Offer', text: `确认向「${r.name}」发放「${r.post}」录用通知吗？`, okText: '确认发放', onOk() { sendOffer(r); UI.toast(`Offer 已发放给 ${r.name}`); refreshAll(); } });
        return;
      }
      const resumeHire = e.target.closest('[data-resume-hire]');
      if (resumeHire) { hireCandidate(ctx, resumeHire.dataset.resumeHire); return; }
      const offerHire = e.target.closest('[data-offer-hire]');
      if (offerHire) { hireCandidate(ctx, offerHire.dataset.offerHire); return; }
      const resumeView = e.target.closest('[data-resume-view]');
      if (resumeView) {
        const r = Biz.get('resumes', resumeView.dataset.resumeView);
        if (!r) return;
        UI.drawer({
          title: '候选人详情 · ' + r.name, width: 520,
          body: `<div class="emp-detail-head">${UI.avatar(r.name, 'lg')}<div><div class="profile-name">${UI.esc(r.name)}</div><div class="profile-sub">${UI.esc(r.post)} · ${UI.esc(r.city || '')} · ${UI.esc(r.exp || '')}</div><div class="row-gap mt8">${UI.tag(r.status, RESUME_TAG[r.status] || 'gray')}${UI.tag('匹配度 ' + (r.match || 80) + '%', 'green')}</div></div></div>
            <div class="detail-block"><div class="detail-block-title">简历信息</div><div class="detail-list">
              <div class="detail-row"><span>学历</span><b>${UI.esc(r.education || '--')}</b></div>
              <div class="detail-row"><span>联系电话</span><b>${UI.esc(r.phone || '--')}</b></div>
              <div class="detail-row"><span>邮箱</span><b>${UI.esc(r.email || '--')}</b></div>
              <div class="detail-row"><span>投递渠道</span><b>${UI.esc(r.channel || '--')}</b></div>
              <div class="detail-row"><span>期望薪资</span><b>${UI.esc(r.expected || '--')}</b></div>
            </div></div>
            <div class="detail-block"><div class="detail-block-title">面试记录</div>${(r.interviews || []).length ? `<div class="timeline">${r.interviews.map(i => `<div class="timeline-item done"><span class="timeline-dot"></span><div class="timeline-title">${UI.esc(i.round)} · ${UI.esc(i.interviewer)}</div><div class="timeline-meta">${UI.esc(i.time)} · ${UI.esc(i.result || '待面试')}</div>${i.comment ? `<div class="timeline-content">${UI.esc(i.comment)}</div>` : ''}</div>`).join('')}</div>` : '<div class="text-3 f12">暂无面试记录</div>'}</div>`,
          foot: `<button class="btn" data-close>关闭</button>`
        });
        return;
      }
      const interResult = e.target.closest('[data-interview-result]');
      if (interResult) { openInterviewResult(ctx, interResult.dataset.interviewResult); return; }
      const interFlow = e.target.closest('[data-interview-flow]');
      if (interFlow) {
        const rec = (Biz.db.hr.interviewRecords || []).find(i => i.id === interFlow.dataset.interviewFlow);
        const resume = rec ? Biz.all('resumes').find(r => r.id === rec.resumeId) : null;
        const inst = resume && resume.instanceId ? Biz.instance(resume.instanceId) : null;
        UI.modal({ title: '面试流程状态', size: 'sm', body: inst ? `<div class="field-static" style="margin-bottom:8px">流程：${UI.esc(inst.title)}</div><div class="timeline">${(inst.history || []).map(h => `<div class="timeline-item done"><span class="timeline-dot"></span><div class="timeline-title">${UI.esc(h.node)} · ${UI.esc(h.user)} ${UI.esc(h.action)}</div><div class="timeline-meta">${UI.esc(h.time)}</div></div>`).join('')}</div>` : `<div class="text-3 f12">该面试尚未关联审批流程</div>`, foot: `<button class="btn" data-close>关闭</button><button class="btn btn-primary" data-go-workflow>流程中心</button>`, onMount(el, close) { el.querySelector('[data-go-workflow]').addEventListener('click', () => { close(); navigate('/workflow'); }); } });
        return;
      }
      const empView = e.target.closest('[data-emp-view]');
      if (empView) { openEmployeeDetail(Biz.get('employees', empView.dataset.empView)); return; }
      const empChangeBtn = e.target.closest('[data-emp-change]');
      if (empChangeBtn) { openEmployeeChange(ctx, Biz.get('employees', empChangeBtn.dataset.empChange)); return; }
      const empContract = e.target.closest('[data-emp-contract]');
      if (empContract) { openContractRenew(ctx, Biz.get('employees', empContract.dataset.empContract)); return; }
      if (e.target.closest('[data-emp-new]')) { openEmployeeForm(ctx); return; }
      if (e.target.closest('[data-emp-export]')) {
        const rows = filteredEmployees();
        const csv = '\ufeff' + '姓名,工号,部门,岗位,角色,入职日期,合同到期,状态\n' + rows.map(r => [r.name, r.employeeNo, r.dept, r.post, r.role, r.joinDate, (r.contract || {}).end || r.contractEnd, r.status].map(v => `"${v == null ? '' : v}"`).join(',')).join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = '员工花名册_' + todayStr() + '.csv'; a.click();
        Biz.audit('导出', `导出员工花名册 ${rows.length} 条`); ctx.toast(`已导出 ${rows.length} 名员工`); return;
      }
      const punch = e.target.closest('[data-punch]');
      if (punch) {
        try { const rec = Biz.punch(punch.dataset.punch); UI.toast(`${punch.dataset.punch}打卡成功 · ${rec.clockIn || rec.clockOut}`); refreshAll(); }
        catch (err) { UI.toast(err.message, 'error'); }
        return;
      }
      const perfScore = e.target.closest('[data-perf-score]');
      if (perfScore) { openPerfScore(ctx, Biz.get('performance', perfScore.dataset.perfScore)); return; }
      const perfView = e.target.closest('[data-perf-view]');
      if (perfView) {
        const p = Biz.get('performance', perfView.dataset.perfView);
        if (!p) return;
        UI.modal({ title: '绩效详情 · ' + p.name, size: 'sm', body: `<div class="detail-list"><div class="detail-row"><span>考核周期</span><b>${UI.esc(p.cycle)}</b></div><div class="detail-row"><span>自评得分</span><b>${p.selfScore || '--'}</b></div><div class="detail-row"><span>主管评分</span><b>${p.managerScore || '--'}</b></div><div class="detail-row"><span>最终得分</span><b>${p.finalScore || '--'}</b></div><div class="detail-row"><span>绩效等级</span><b>${UI.esc(p.level || '--')}</b></div><div class="detail-row"><span>评分人</span><b>${UI.esc(p.reviewer || '--')}</b></div><div class="detail-row"><span>评语</span><b>${UI.esc(p.comment || '--')}</b></div></div>`, foot: `<button class="btn" data-close>关闭</button>` });
        return;
      }
      if (e.target.closest('[data-perf-cycle-new]')) {
        const cycle = (Biz.all('performance')[0] || {}).cycle || '2026 Q4';
        const existing = new Set(Biz.all('performance').filter(p => p.cycle === cycle).map(p => p.employeeId));
        let created = 0;
        Biz.all('employees').filter(e => e.status === '在职').forEach((e, i) => {
          if (existing.has(e.id)) return;
          Biz.create('performance', { employeeId: e.id, name: e.name, dept: e.dept, cycle, selfScore: 78 + (i % 15), managerScore: null, finalScore: null, level: '--', status: '待评分', reviewer: '周婉婷', createdAt: todayStr() });
          created++;
        });
        Biz.audit('人事', `发起绩效周期 ${cycle}，生成 ${created} 条考核任务`);
        UI.toast(created ? `已发起绩效周期，生成 ${created} 条待评分任务` : '该周期考核任务已全部生成');
        refreshAll(); return;
      }
      if (e.target.closest('[data-perf-export]')) {
        const list = Biz.all('performance').filter(p => state.perfCycle === '全部' || p.cycle === state.perfCycle);
        const csv = '\ufeff' + '姓名,部门,周期,自评,主管评分,最终得分,等级,状态\n' + list.map(p => [p.name, p.dept, p.cycle, p.selfScore, p.managerScore, p.finalScore, p.level, p.status].map(v => `"${v == null ? '' : v}"`).join(',')).join('\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = '绩效评分表_' + state.perfCycle + '.csv'; a.click();
        Biz.audit('导出', `导出绩效评分表 ${list.length} 条`); ctx.toast('绩效评分表已导出');
        return;
      }
      const offerView = e.target.closest('[data-offer-view]');
      if (offerView) { UI.toast('Offer 详情已归档至员工档案，可在「员工档案」中查看'); return; }
    });
    panel.addEventListener('input', (e) => {
      if (e.target.matches('[data-recruit-q]')) {
        if (state.recruitTab === 'jobs') state.jobQ = e.target.value;
        else if (state.recruitTab === 'resumes') state.resumeQ = e.target.value;
        else state.interviewQ = e.target.value;
        refreshPanel();
      } else if (e.target.matches('[data-emp-q]')) { state.empQ = e.target.value; state.empPage = 1; refreshPanel(); }
      else if (e.target.matches('[data-perf-q]')) { state.perfQ = e.target.value; refreshPanel(); }
    });
    panel.addEventListener('change', (e) => {
      if (e.target.matches('[data-job-status]')) { state.jobStatus = e.target.value; refreshPanel(); }
      else if (e.target.matches('[data-resume-status]')) { state.resumeStatus = e.target.value; refreshPanel(); }
      else if (e.target.matches('[data-emp-dept]')) { state.empDept = e.target.value; state.empPage = 1; refreshPanel(); }
      else if (e.target.matches('[data-emp-state]')) { state.empStatus = e.target.value; state.empPage = 1; refreshPanel(); }
      else if (e.target.matches('[data-att-user]')) { state.attUser = e.target.value; refreshPanel(); }
      else if (e.target.matches('[data-att-range]')) { state.attRange = e.target.value; refreshPanel(); }
      else if (e.target.matches('[data-att-status]')) { state.attStatus = e.target.value; refreshPanel(); }
      else if (e.target.matches('[data-perf-cycle]')) { state.perfCycle = e.target.value; refreshPanel(); }
    });
    /* 第二轮：人事流程 / 培训 / 人才库 / 编制 */
    const withRefresh = { ...ctx, refreshView: () => refreshAll() };
    const openRequestDetail = (r) => {
      const inst = r.instanceId ? Biz.instance(r.instanceId) : null;
      UI.drawer({
        title: '人事流程详情 · ' + (r.title || r.type), width: 540,
        body: `<div class="detail-grid">
            <div class="detail-cell"><span>流程单号</span><b>${UI.esc(r.code || '--')}</b></div>
            <div class="detail-cell"><span>申请类型</span><b>${UI.esc(r.type)}</b></div>
            <div class="detail-cell"><span>申请人</span><b>${UI.esc(r.applicant || r.employee || '--')}</b></div>
            <div class="detail-cell"><span>状态</span><b>${UI.esc(r.status)}</b></div>
          </div>
          <div class="detail-block"><div class="detail-block-title">申请内容</div><div class="detail-list">
            ${Object.entries(r.detail || {}).filter(([k, v]) => v != null && v !== '' && typeof v !== 'object').map(([k, v]) => `<div class="detail-row"><span>${UI.esc(k)}</span><b>${UI.esc(v)}</b></div>`).join('') || `<div class="detail-row"><span>事由</span><b>${UI.esc(r.reason || '--')}</b></div>`}
          </div></div>
          ${inst ? `<div class="detail-block"><div class="detail-block-title">审批轨迹</div><div class="timeline">${(inst.history || []).map(h => `<div class="timeline-item done"><span class="timeline-dot"></span><div class="timeline-title">${UI.esc(h.node)} · ${UI.esc(h.user)} ${UI.esc(h.action)}</div><div class="timeline-meta">${UI.esc(h.time)}</div></div>`).join('')}</div></div>` : ''}`,
        foot: `<button class="btn" data-close>关闭</button>`
      });
    };
    panel.addEventListener('click', (e) => {
      if (e.target.closest('[data-request-new]')) { openHrTypePicker(withRefresh); return; }
      const reqView = e.target.closest('[data-request-view]');
      if (reqView) { const r = Biz.get('hrRequests', reqView.dataset.requestView); if (r) openRequestDetail(r); return; }
      const reqApprove = e.target.closest('[data-request-approve]');
      if (reqApprove) { const r = Biz.get('hrRequests', reqApprove.dataset.requestApprove); if (r) openHrApproval(withRefresh, r); return; }
      if (e.target.closest('[data-training-new]')) { openTrainingForm(withRefresh); return; }
      const signup = e.target.closest('[data-training-signup]');
      if (signup) { try { const { already } = signupTraining(signup.dataset.trainingSignup); UI.toast(already ? '您已报名该培训' : '培训报名成功'); refreshAll(); } catch (err) { UI.toast(err.message, 'error'); } return; }
      const cancel = e.target.closest('[data-training-cancel]');
      if (cancel) { cancelTrainingSignup(cancel.dataset.trainingCancel); UI.toast('已取消报名'); refreshAll(); return; }
      if (e.target.closest('[data-talent-new]')) { openTalentForm(withRefresh); return; }
      const talentView = e.target.closest('[data-talent-view]');
      if (talentView) {
        const t = Biz.get('talentPool', talentView.dataset.talentView);
        if (t) UI.modal({ title: '人才档案 · ' + t.name, size: 'sm', body: `<div class="detail-list"><div class="detail-row"><span>意向岗位</span><b>${UI.esc(t.post)}</b></div><div class="detail-row"><span>经验 / 城市</span><b>${UI.esc(t.exp || '')} · ${UI.esc(t.city || '')}</b></div><div class="detail-row"><span>来源渠道</span><b>${UI.esc(t.source || '--')}</b></div><div class="detail-row"><span>联系电话</span><b>${UI.esc(t.phone || '--')}</b></div><div class="detail-row"><span>邮箱</span><b>${UI.esc(t.email || '--')}</b></div><div class="detail-row"><span>匹配度</span><b>${t.match || 80}%</b></div><div class="detail-row"><span>状态</span><b>${UI.esc(t.status)}</b></div></div>`, foot: `<button class="btn" data-close>关闭</button>` });
        return;
      }
      const offer = e.target.closest('[data-talent-offer]');
      if (offer) {
        const t = Biz.get('talentPool', offer.dataset.talentOffer);
        if (!t) return;
        ctx.confirm({ title: '发起录用审批', text: `确认为「${t.name}（${t.post}）」发起录用审批（f062）吗？`, okText: '提交审批', onOk() { try { const { inst } = startTalentOffer(t.id); UI.toast(`录用审批已提交（${inst.code}）`); refreshAll(); } catch (err) { UI.toast(err.message, 'error'); } } });
        return;
      }
      const onboard = e.target.closest('[data-talent-onboard]');
      if (onboard) {
        const t = Biz.get('talentPool', onboard.dataset.talentOnboard);
        if (!t) return;
        ctx.confirm({ title: '办理入职', text: `确认为「${t.name}」发起入职办理（f063）吗？审批通过后自动生成员工档案。`, okText: '提交审批', onOk() { try { const { inst } = startTalentOnboard(t.id); UI.toast(`入职办理已提交（${inst.code}）`); refreshAll(); } catch (err) { UI.toast(err.message, 'error'); } } });
        return;
      }
      const hcEdit = e.target.closest('[data-hc-edit]');
      if (hcEdit) { const row = (Biz.db.hrHeadcount || []).find(h => h.dept === hcEdit.dataset.hcEdit); if (row) openHeadcountForm(withRefresh, row); return; }
      if (e.target.closest('[data-hc-sync]')) {
        (Biz.db.hrHeadcount || []).forEach(h => {
          h.onDuty = Biz.all('employees').filter(x => x.dept === h.dept && isActiveEmployee(x)).length;
          h.gap = (Number(h.approved) || 0) - h.onDuty; h.updatedAt = todayStr();
        });
        Biz.persist(); Biz.audit('人事', '人事中心同步各部门编制在岗人数');
        UI.toast('已同步在岗人数'); refreshAll();
      }
    });
    panel.addEventListener('change', (e) => {
      if (e.target.matches('[data-request-type]')) { state.reqType = e.target.value; refreshPanel(); }
      else if (e.target.matches('[data-request-status]')) { state.reqStatus = e.target.value; refreshPanel(); }
      else if (e.target.matches('[data-talent-status]')) { state.talentStatus = e.target.value; refreshPanel(); }
    });
    panel.addEventListener('input', (e) => {
      if (e.target.matches('[data-training-q]')) { state.trainQ = e.target.value; refreshPanel(); }
    });

    /* 打卡时钟 */
    if (root.querySelector('#punchClock')) {
      const clock = root.querySelector('#punchClock');
      const timer = setInterval(() => {
        if (!clock.isConnected) { clearInterval(timer); return; }
        clock.textContent = new Date().toTimeString().slice(0, 8);
      }, 1000);
    }
  },
  manualTabs: true
};

function hireCandidate(ctx, resumeId) {
  const r = Biz.get('resumes', resumeId);
  if (!r) return;
  const job = Biz.get('jobs', r.jobId) || {};
  ctx.confirm({
    title: '录用入职确认', text: `确认录用「${r.name}」并生成员工档案吗？<br>录用部门：${UI.esc(job.dept || '人力资源部')} · 岗位：${UI.esc(r.post)}<br>入职后将同步写入员工档案与组织架构。`,
    okText: '确认录用',
    onOk() {
      try {
        const emp = hireResume(r, { dept: job.dept, post: r.post });
        UI.toast(`已录用入职：${emp.name}（${emp.employeeNo}）`);
        refreshAll();
        setTimeout(() => { refreshAll(); }, 100);
      } catch (e) { UI.toast(e.message, 'error'); }
    }
  });
}
