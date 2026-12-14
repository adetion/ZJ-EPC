/* ============================================================
   中建数智平台 · 人事门户（数据全部来自业务中台 Biz）
   ============================================================ */
import { icon } from '../core/icons.js';
import * as UI from '../core/ui.js';
import * as C from '../core/charts.js';
import { Biz } from '../core/biz.js';
import { navigate } from '../core/router.js';
import { ensureHrSeed, ensureHr2Seed, startRecruitFlow, todayStr, isActiveEmployee, openHrTypePicker } from '../modules/hr.js';

const fmt = (n) => Number(n || 0).toLocaleString('zh-CN');
const pad = (n) => String(n).padStart(2, '0');
const day = (offset = 0) => { const d = new Date(); d.setDate(d.getDate() + offset); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const state = { flowTab: 'todo', jobTab: 'active' };

/* ---------------- 数据 ---------------- */
function hrStats() {
  ensureHrSeed(); ensureHr2Seed();
  const employees = Biz.all('employees').filter(isActiveEmployee);
  const jobs = Biz.all('jobs');
  const resumes = Biz.all('resumes');
  const perf = Biz.all('performance').filter(p => p.cycle === '2026 Q4');
  return {
    employees: employees.length,
    joined: employees.filter(e => (e.joinDate || '').slice(0, 7) === todayStr().slice(0, 7)).length,
    hiring: jobs.filter(j => j.status === '招聘中').length,
    gap: jobs.reduce((s, j) => s + Math.max(0, (j.headcount || 0) - (j.hired || 0)), 0),
    resumes: resumes.filter(r => ['待筛选', '面试中'].includes(r.status)).length,
    interview: (Biz.db.hr.interviewRecords || []).filter(i => i.result === '待面试').length,
    pendingPerf: perf.filter(p => p.status !== '已评分').length,
    contractExpire: employees.filter(e => { const end = (e.contract || {}).end || e.contractEnd; return end && end <= day(60); }).length,
    attendance: Biz.all('attendance').filter(a => a.date === todayStr()).length,
    regularDue: employees.filter(e => e.probation || e.status === '试用期').length,
    pendingHr: Biz.all('hrRequests').filter(r => r.status === '审批中').length,
    transferMonth: Biz.all('hrRequests').filter(r => ['转正申请', '调岗申请', '离职申请', '合同续签'].includes(r.type) && String(r.createdAt || '').slice(0, 7) === todayStr().slice(0, 7)).length,
    leaveMonth: Biz.all('attendance').filter(a => a.date >= todayStr().slice(0, 8) + '01' && a.status === '请假').length,
    overtimeMonth: Biz.all('attendance').filter(a => a.date >= todayStr().slice(0, 8) + '01').reduce((sum, a) => sum + (Number(a.overtimeHours) || 0), 0),
    trainSignup: Biz.all('trainings').filter(t => (t.signups || []).includes(Biz.currentUser().name)).length,
    talentPending: Biz.all('talentPool').filter(t => t.status === '待入职').length,
    headcountGap: (Biz.db.hrHeadcount || []).reduce((sum, h) => sum + Math.max(0, Number(h.gap) || 0), 0)
  };
}

/* 人事流程实时指标卡 */
function hrPortalFlowHTML(s) {
  const me = Biz.currentUser().name;
  const mine = Biz.all('hrRequests').filter(r => r.applicant === me || r.employee === me).slice(0, 5);
  const quick = [['请假申请', 'calendar', 'gold'], ['加班申请', 'timer', 'purple'], ['补卡申请', 'clipboard-list', 'orange'], ['转正申请', 'badge-check', 'green'], ['调岗申请', 'users-round', 'blue']];
  return `<section class="card">
    <div class="card-head"><div class="card-title">人事流程</div><div class="card-extra"><span class="more-link" data-nav="/boards/hr">人事看板 ${icon('chevron-right', 12)}</span></div></div>
    <div class="card-body tight">
      <div class="hr-portal-flow-stats">
        <div><b>${s.pendingHr}</b><span>待审批流程</span></div>
        <div><b>${s.transferMonth}</b><span>本月入离调转</span></div>
        <div><b>${s.leaveMonth}</b><span>本月请假人次</span></div>
        <div><b>${s.overtimeMonth}</b><span>本月加班小时</span></div>
        <div><b>${s.trainSignup}</b><span>我的培训报名</span></div>
        <div><b>${s.talentPending + s.headcountGap}</b><span>人才待入职 / 编制缺口</span></div>
      </div>
      <div class="hr-portal-quick">${quick.map(([n, ic, c]) => `<div class="hr-portal-quick-item" data-portal-hr="${UI.esc(n)}"><span class="hpq-ico ${c}">${icon(ic, 16)}</span>${n.replace('申请', '')}</div>`).join('')}<div class="hr-portal-quick-item" data-portal-hr="more"><span class="hpq-ico">${icon('plus', 16)}</span>更多</div></div>
    </div>
    <div class="plain-list hr-portal-requests">
      ${mine.map(r => `<div class="list-item pointer" data-nav="/boards/hr"><div class="li-title">${UI.tag(r.type, 'blue')} ${UI.esc(r.title || r.type)}</div><div class="li-date">${UI.tag(r.status, r.status === '审批中' ? 'orange' : r.status === '已通过' ? 'green' : 'red')}</div></div>`).join('') || '<div class="text-3 f12" style="padding:12px 18px">暂无我发起的人事流程，可通过上方快捷入口发起</div>'}
    </div>
  </section>`;
}

/* ---------------- 流程中心 ---------------- */
function flowRows(tab) {
  const me = Biz.currentUser().name;
  if (tab === 'todo') return Biz.myTasks('todo').map(t => ({ id: t.id, title: t.title, meta: `${t.category} · ${t.nodeName || ''}`, person: t.initiator, date: (t.createdAt || '').slice(0, 10), status: '待处理', taskId: t.id }));
  if (tab === 'done') return Biz.myTasks('done').map(t => ({ id: t.id, title: t.title, meta: t.category, person: t.initiator, date: (t.doneAt || t.createdAt || '').slice(0, 10), status: t.action === '驳回' ? '已驳回' : '已处理', taskId: t.id }));
  if (tab === 'closed') return Biz.myInstances().filter(i => ['approved', 'rejected', 'withdrawn'].includes(i.status)).slice(0, 8).map(i => ({ id: i.id, title: i.title, meta: i.flowName, person: i.initiator, date: (i.completedAt || i.startedAt || '').slice(0, 10), status: i.status === 'approved' ? '已办结' : i.status === 'rejected' ? '已驳回' : '已撤回' }));
  return Biz.myInstances().slice(0, 8).map(i => ({ id: i.id, title: i.title, meta: i.flowName, person: i.initiator, date: (i.startedAt || '').slice(0, 10), status: i.status === 'running' ? '审批中' : i.status === 'approved' ? '已办结' : '已驳回' }));
}
function flowHTML() {
  const rows = flowRows(state.flowTab);
  const body = rows.length ? rows.slice(0, 6).map(r => `<tr ${r.taskId ? `data-task="${r.taskId}"` : ''} style="cursor:pointer">
      <td><div class="hr-flow-title"><span class="txt" title="${UI.esc(r.title)}">${UI.esc(r.title)}</span>${UI.tag(r.status, r.status === '待处理' ? 'orange' : r.status === '已驳回' ? 'red' : r.status === '审批中' ? 'blue' : 'green')}</div><div class="person-sub">${UI.esc(r.meta)}</div></td>
      <td style="width:100px">${UI.avatar(r.person, 'sm', 'mr6')}${UI.avatarText(r.person)}</td>
      <td class="mono text-2" style="width:100px">${UI.esc(r.date)}</td>
    </tr>`).join('') : `<tr><td colspan="3">${UI.empty('暂无流程记录', '可前往流程中心发起人事相关流程', 'git-branch')}</td></tr>`;
  return `<div class="table-wrap"><table class="data-table lite-table hr-table"><thead><tr><th>标题</th><th>发起人</th><th>日期</th></tr></thead><tbody>${body}</tbody></table></div>`;
}

/* ---------------- 招聘 ---------------- */
function jobsTable() {
  const jobs = Biz.all('jobs').filter(j => state.jobTab === 'active' ? j.status === '招聘中' : true);
  const rows = jobs.slice(0, 6).map(j => {
    const resumes = Biz.all('resumes').filter(r => r.jobId === j.id || r.post === j.title);
    const interviewed = (Biz.db.hr.interviewRecords || []).filter(i => resumes.some(r => r.id === i.resumeId)).length;
    return `<tr>
      <td><div class="person-name">${UI.esc(j.title)}</div><div class="person-sub">${UI.esc(j.dept)} · ${UI.esc(j.salary || '面议')}</div></td>
      <td class="mono" style="width:70px">${j.headcount || 0}</td>
      <td class="mono" style="width:80px">${resumes.length}</td>
      <td class="mono" style="width:80px">${interviewed}</td>
      <td style="width:104px">${j.status === '招聘中' ? UI.tag('招聘中', 'green', true) : UI.tag(j.status, 'gray')}</td>
      <td style="width:96px">${j.status === '招聘中' ? `<span class="op-link" data-job-detail="${j.id}">招聘详情</span>` : `<span class="op-link" data-job-publish="${j.id}">发布岗位</span>`}</td>
    </tr>`;
  }).join('') || `<tr><td colspan="6">${UI.empty('暂无招聘岗位', '发起招聘需求审批通过后自动发布', 'user-plus')}</td></tr>`;
  return `<div class="table-wrap"><table class="data-table lite-table"><thead><tr><th>招聘岗位</th><th>缺口</th><th>简历</th><th>面试</th><th>状态</th><th>操作</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

/* ---------------- 绩效 ---------------- */
function perfTable() {
  const list = Biz.all('performance').filter(p => p.cycle === '2026 Q4').slice(0, 6);
  const rows = list.map(p => `<tr>
    <td><div class="person-name">${UI.esc(p.name)}</div><div class="person-sub">${UI.esc(p.dept)}</div></td>
    <td style="width:80px">${UI.tag(p.cycle, 'blue')}</td>
    <td style="width:80px" class="mono">${p.finalScore || '--'}</td>
    <td style="width:70px">${p.level && p.level !== '--' ? UI.tag(p.level, p.level === 'A' ? 'green' : p.level === 'B+' ? 'blue' : 'gray') : '--'}</td>
    <td style="width:90px">${UI.tag(p.status, p.status === '已评分' ? 'green' : 'orange', true)}</td>
  </tr>`).join('') || `<tr><td colspan="5">${UI.empty('暂无绩效数据', '', 'award')}</td></tr>`;
  return `<div class="table-wrap"><table class="data-table lite-table"><thead><tr><th>姓名</th><th>周期</th><th>得分</th><th>等级</th><th>状态</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

/* ---------------- 页面 ---------------- */
function renderPage() {
  ensureHrSeed();
  const s = hrStats();
  const me = Biz.currentUser();
  const emp = Biz.all('employees').find(e => e.name === me.name) || {};
  const notices = Biz.myNotices().slice(0, 4);
  const docs = Biz.all('knowledgeDocs').filter(d => d.category === '制度流程' || d.category === '解决方案').slice(0, 4);
  const todoCount = Biz.myTasks('todo').length;
  return `<div class="page portal-page hr-page">
    <div class="grid-main-side wide-side">
      <div class="portal-stack">
        <div class="portal-banner hr">
          <div class="banner-copy">
            <div class="banner-eyebrow">HUMAN RESOURCE OPERATION</div>
            <div class="banner-title">数字化的人事管理</div>
            <div class="banner-desc">组织 · 招聘 · 考勤 · 绩效 · 培训，人才全生命周期在线管理，数据实时联动</div>
          </div>
          <div class="banner-art">
            <div class="art-ring"></div>
            ${icon('users', 92, 'art-icon-big')}
            <div class="art-chips"><span class="art-chip">在册员工 ${s.employees} 人</span><span class="art-chip">招聘中岗位 ${s.hiring} 个</span><span class="art-chip">待办 ${todoCount} 条</span></div>
          </div>
        </div>

        <section class="card">
          <div class="widget-head-tabs"><div class="card-title">流程中心</div>
            <div class="tabs" id="hrFlowTabs">
              ${[['todo', '待办事宜'], ['done', '已办事宜'], ['closed', '办结事宜'], ['mine', '我的请求']].map(([k, l], i) => `<div class="tab ${i === 0 ? 'active' : ''}" data-flow-tab="${k}">${l}<span class="tab-count">${flowRows(k).length}</span></div>`).join('')}
            </div>
            <div class="card-extra"><span class="more-link" data-nav="/workflow">流程中心 ${icon('chevron-right', 12)}</span></div>
          </div>
          <div id="hrFlowWrap">${flowHTML()}</div>
        </section>

        <section class="card">
          <div class="card-head"><div class="card-title">人才招聘</div>
            <div class="card-extra">
              <div class="segmented sm"><span class="seg-item active" data-job-tab="active">招聘中</span><span class="seg-item" data-job-tab="all">全部岗位</span></div>
              <span class="more-link" data-nav="/hr/center">招聘管理 ${icon('chevron-right', 12)}</span>
            </div>
          </div>
          <div id="hrJobsWrap">${jobsTable()}</div>
          <div class="card-foot"><button class="btn btn-sm" data-recruit-flow>${icon('git-branch', 13)} 发起招聘需求</button><div class="spacer"></div><span class="adm-muted">岗位发布后自动同步至招聘渠道</span></div>
        </section>

        <section class="card">
          <div class="card-head"><div class="card-title">绩效考核</div><div class="card-extra"><span class="more-link" data-nav="/hr/center">绩效管理 ${icon('chevron-right', 12)}</span></div></div>
          <div id="hrPerfWrap">${perfTable()}</div>
        </section>
      </div>

      <div class="portal-stack">
        <div class="portal-profile-card">
          <div class="portal-profile-hero">
            ${UI.avatar(me.name, 'lg')}
            <div><div class="profile-name-lg">${UI.esc(me.name)}</div><div class="profile-role">${UI.esc(me.dept)} · ${UI.esc(me.role)}</div><div class="profile-dept">${UI.esc(emp.employeeNo || '')} · 入职 ${UI.esc(emp.joinDate || '--')}</div></div>
            ${icon('badge-check', 46, 'profile-badge')}
          </div>
          <div class="profile-stats">
            <div class="profile-stat"><div class="ps-value">${s.employees}</div><div class="ps-label">在册员工</div></div>
            <div class="profile-stat"><div class="ps-value">${s.hiring}</div><div class="ps-label">招聘中岗位</div></div>
            <div class="profile-stat"><div class="ps-value">${s.attendance}</div><div class="ps-label">今日出勤</div></div>
            <div class="profile-stat"><div class="ps-value">${s.pendingPerf}</div><div class="ps-label">待评分绩效</div></div>
          </div>
          <div class="profile-links">
            <div class="profile-link" data-nav="/hr/center">${icon('users-round', 15)} 人事中心</div>
            <div class="profile-link" data-punch-menu>${icon('clock', 15)} 考勤打卡</div>
            <div class="profile-link" data-nav="/shared">${icon('clipboard-list', 15)} 办事大厅</div>
            <div class="profile-link" data-attendance>${icon('calendar-days', 15)} 我的考勤记录</div>
          </div>
        </div>

        ${hrPortalFlowHTML(s)}

        <section class="card">
          <div class="card-head"><div class="card-title">人事指标</div><div class="card-extra"><span class="adm-muted">实时统计</span></div></div>
          <div class="stat-grid">
            <div class="stat-cell"><div class="stat-icon teal">${icon('user-plus', 19)}</div><div class="stat-body"><div class="stat-value">${s.gap}</div><div class="stat-label">人员缺口</div></div></div>
            <div class="stat-cell"><div class="stat-icon orange">${icon('file-text', 19)}</div><div class="stat-body"><div class="stat-value">${s.resumes}</div><div class="stat-label">待跟进简历</div></div></div>
            <div class="stat-cell"><div class="stat-icon blue">${icon('calendar', 19)}</div><div class="stat-body"><div class="stat-value">${s.interview}</div><div class="stat-label">待面试安排</div></div></div>
            <div class="stat-cell"><div class="stat-icon red">${icon('file-check', 19)}</div><div class="stat-body"><div class="stat-value">${s.contractExpire}</div><div class="stat-label">合同即将到期</div></div></div>
          </div>
        </section>

        <section class="card">
          <div class="card-head"><div class="card-title">常用服务</div><div class="card-extra"><span class="adm-muted">快捷入口</span></div></div>
          <div class="quick-grid">
            ${[['我的考勤', 'clock', 'blue', 'punch'], ['在职证明', 'id-card', 'green', 'cert'], ['我的绩效', 'award', 'purple', 'perf'], ['工资查询', 'banknote', 'orange', 'salary'], ['招聘管理', 'user-plus', 'teal', 'recruit'], ['办事大厅', 'clipboard-list', 'blue', 'shared'], ['培训报名', 'graduation-cap', 'purple', 'train'], ['我的档案', 'contact', 'green', 'profile']].map(([n, ic, c, k]) => `<div class="quick-item" data-quick="${k}"><div class="qi-icon ${c}">${icon(ic, 18)}</div><span>${n}</span></div>`).join('')}
          </div>
        </section>

        <section class="card">
          <div class="card-head"><div class="card-title">人事提醒</div><div class="card-extra"><span class="more-link" data-nav="/workflow">全部 ${icon('chevron-right', 12)}</span></div></div>
          <div class="plain-list">
            ${notices.map(n => `<div class="list-item pointer" data-notice="${n.id}"><div class="li-title">${n.type === '预警' ? '<span class="tag tag-red" style="margin-right:6px">预警</span>' : ''}${UI.esc(n.title)}</div><div class="li-date">${UI.fmtDate(n.time, 'MM-DD')}</div></div>`).join('') || '<div class="text-3 f12" style="padding:12px 18px">暂无提醒</div>'}
          </div>
        </section>

        <section class="card">
          <div class="card-head"><div class="card-title">制度与培训</div><div class="card-extra"><span class="more-link" data-nav="/knowledge">知识库 ${icon('chevron-right', 12)}</span></div></div>
          <div class="doc-list plain-list">
            ${docs.map(d => `<div class="list-item pointer" data-doc="${d.id}"><div class="li-title">${UI.esc(d.title)}<div class="li-desc">${UI.esc(d.category)} · ${UI.esc(d.author)}</div></div><div class="li-date">${UI.fmtDate(d.updatedAt || d.createdAt, 'MM-DD')}</div></div>`).join('')}
          </div>
        </section>
      </div>
    </div>
  </div>`;
}

/* ---------------- 图表 ---------------- */
function renderCharts() {
  const jobs = Biz.all('jobs').slice(0, 6);
  if (!document.querySelector('[data-echart="hrRecruitChart"]')) return;
  C.render('hrRecruitChart', C.bar({
    categories: jobs.map(j => j.title.length > 8 ? j.title.slice(0, 8) + '…' : j.title),
    series: [{ name: '招聘人数', data: jobs.map(j => j.headcount || 0), color: '#2f7fe0' }, { name: '收到简历', data: jobs.map(j => Biz.all('resumes').filter(r => r.jobId === j.id).length), color: '#23b7e5' }],
    showLegend: true, barWidth: 12
  }));
  const depts = {};
  Biz.all('employees').filter(isActiveEmployee).forEach(e => { depts[e.dept] = (depts[e.dept] || 0) + 1; });
  const data = Object.entries(depts).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([name, value]) => ({ name, value }));
  C.render('hrStructChart', C.donut({ data, centerText: String(hrStats().employees), centerSub: '在册员工', radius: ['48%', '68%'] }));
}

/* ---------------- 交互 ---------------- */
export default {
  render() {
    ensureHrSeed(); ensureHr2Seed();
    if (!Biz.can('hr')) {
      return `<div class="page"><div class="empty-state" style="padding:80px 0"><div class="empty-icon">${icon('lock', 30)}</div><div class="empty-title">暂无访问权限</div><div class="empty-desc">当前角色（${UI.esc(Biz.currentUser().role)}）未开通「人事管理」权限</div></div></div>`;
    }
    return renderPage();
  },
  mount(ctx) {
    const root = document.querySelector('.hr-page');
    if (!root) return;
    ensureHrSeed(); ensureHr2Seed();
    /* 右侧图表卡：动态插入到人事指标上方 */
    const metricCard = root.querySelectorAll('.portal-stack')[1] && root.querySelectorAll('.portal-stack')[1].querySelector('.card');
    if (root.querySelectorAll('.portal-stack')[1]) {
      const stack = root.querySelectorAll('.portal-stack')[1];
      const chartCard = document.createElement('section');
      chartCard.className = 'card';
      chartCard.innerHTML = `<div class="card-head"><div class="card-title">招聘与人员结构</div><div class="card-extra"><span class="adm-muted">实时</span></div></div><div class="card-body tight"><div class="chart sm" data-echart="hrRecruitChart" style="height:180px"></div><div class="chart xs" data-echart="hrStructChart" style="height:160px"></div></div>`;
      stack.insertBefore(chartCard, metricCard || stack.firstChild);
      setTimeout(renderCharts, 60);
    }

    /* 流程页签 */
    root.querySelectorAll('[data-flow-tab]').forEach(tab => tab.addEventListener('click', () => {
      state.flowTab = tab.dataset.flowTab;
      root.querySelectorAll('[data-flow-tab]').forEach(t => t.classList.toggle('active', t === tab));
      document.querySelector('#hrFlowWrap').innerHTML = flowHTML();
      bindFlowRows();
    }));
    const bindFlowRows = () => {
      document.querySelectorAll('#hrFlowWrap [data-task]').forEach(tr => tr.addEventListener('click', () => navigate('/workflow/task/' + tr.dataset.task)));
    };
    bindFlowRows();

    /* 招聘页签 */
    root.querySelectorAll('[data-job-tab]').forEach(seg => seg.addEventListener('click', () => {
      state.jobTab = seg.dataset.jobTab;
      root.querySelectorAll('[data-job-tab]').forEach(x => x.classList.toggle('active', x === seg));
      document.querySelector('#hrJobsWrap').innerHTML = jobsTable();
      bindJobs();
    }));
    const bindJobs = () => {
      document.querySelectorAll('#hrJobsWrap [data-job-detail]').forEach(el => el.addEventListener('click', () => navigate('/hr/center')));
      document.querySelectorAll('#hrJobsWrap [data-job-publish]').forEach(el => el.addEventListener('click', () => {
        const job = Biz.get('jobs', el.dataset.jobPublish);
        if (!job) return;
        ctx.confirm({
          title: '发布招聘岗位', text: `确认发布「${job.title}」岗位并同步至招聘渠道吗？`, okText: '发布岗位',
          onOk() {
            try {
              const inst = Biz.startFlow('f013', {
                title: '招聘需求申请：' + job.title,
                form: { post: job.title, dept: job.dept, headcount: job.headcount, salary: job.salary, requirements: job.requirements },
                related: { entity: 'jobs', id: job.id }
              });
              Biz.update('jobs', job.id, { status: '审批中', instanceId: inst.id });
              Biz.audit('招聘', `提交招聘需求审批：${job.title}`);
              ctx.toast('招聘需求已提交审批（f013），审批通过后岗位自动发布');
              document.querySelector('#hrJobsWrap').innerHTML = jobsTable();
              bindJobs();
            } catch (e) { ctx.toast(e.message, 'error'); }
          }
        });
      }));
    };
    bindJobs();

    /* 导航 / 快捷入口 */
    root.querySelectorAll('[data-nav]').forEach(el => el.addEventListener('click', () => navigate(el.dataset.nav)));
    root.querySelectorAll('[data-recruit-flow]').forEach(el => el.addEventListener('click', () => navigate('/hr/center')));
    const overlay = (name) => { if (window.__zjOverlays && window.__zjOverlays[name]) window.__zjOverlays[name](); else ctx.toast('功能加载中'); };
    root.querySelector('[data-punch-menu]')?.addEventListener('click', () => overlay('openAttendance'));
    root.querySelector('[data-attendance]')?.addEventListener('click', () => {
      const rows = Biz.all('attendance').filter(a => a.user === Biz.currentUser().name).slice(-8).reverse();
      UI.modal({
        title: '我的考勤记录', size: 'lg',
        body: rows.length ? `<div class="table-wrap"><table class="data-table lite-table"><thead><tr><th>日期</th><th>上班</th><th>下班</th><th>工时</th><th>状态</th></tr></thead><tbody>${rows.map(a => `<tr><td class="mono">${a.date}</td><td class="mono">${a.clockIn || '--'}</td><td class="mono">${a.clockOut || '--'}</td><td class="mono">${a.hours || 0}h</td><td>${UI.tag(a.status, a.status === '正常' ? 'green' : 'orange')}</td></tr>`).join('')}</tbody></table></div>` : UI.empty('暂无考勤记录', '点击考勤打卡开始记录'),
        foot: `<button class="btn" data-close>关闭</button>`
      });
    });
    root.querySelectorAll('[data-quick]').forEach(el => el.addEventListener('click', () => {
      const k = el.dataset.quick;
      if (k === 'punch') overlay('openAttendance');
      else if (k === 'shared') navigate('/shared');
      else if (k === 'recruit') navigate('/hr/center');
      else if (k === 'cert') navigate('/shared');
      else if (k === 'perf') {
        const perf = Biz.all('performance').find(p => p.employeeId === (Biz.all('employees').find(e => e.name === Biz.currentUser().name) || {}).id);
        UI.modal({ title: '我的绩效', size: 'sm', body: perf ? `<div class="detail-list"><div class="detail-row"><span>考核周期</span><b>${UI.esc(perf.cycle)}</b></div><div class="detail-row"><span>自评得分</span><b>${perf.selfScore || '--'}</b></div><div class="detail-row"><span>主管评分</span><b>${perf.managerScore || '--'}</b></div><div class="detail-row"><span>最终得分</span><b>${perf.finalScore || '--'}</b></div><div class="detail-row"><span>绩效等级</span><b>${UI.esc(perf.level || '--')}</b></div></div>` : UI.empty('暂无绩效记录', '绩效周期发起后可查看'), foot: `<button class="btn" data-close>关闭</button>` });
      } else if (k === 'salary') UI.modal({ title: '工资查询', size: 'sm', body: `<div class="detail-list"><div class="detail-row"><span>基本工资</span><b>￥18,600.00</b></div><div class="detail-row"><span>绩效奖金</span><b>￥4,200.00</b></div><div class="detail-row"><span>补贴合计</span><b>￥1,150.00</b></div><div class="detail-row"><span>本月实发</span><b class="text-primary">￥23,950.00</b></div></div>${UI.notice('工资数据由财务系统同步，如需明细请联系财务资金部。')}`, foot: `<button class="btn" data-close>关闭</button>` });
      else if (k === 'train') navigate('/knowledge');
      else if (k === 'profile') navigate('/shared');
    }));
    root.querySelectorAll('[data-portal-hr]').forEach(el => el.addEventListener('click', () => {
      const target = el.dataset.portalHr;
      const withRefresh = { ...ctx, refreshView: () => ctx.refresh() };
      if (target === 'more') openHrTypePicker(withRefresh);
      else openHrTypePicker(withRefresh);
    }));

    root.querySelectorAll('[data-notice]').forEach(el => el.addEventListener('click', () => {
      const n = Biz.myNotices().find(x => x.id === el.dataset.notice);
      if (n) { Biz.markNoticeRead(n.id); if (n.link) navigate(n.link); else ctx.toast('已查看提醒'); }
    }));
    root.querySelectorAll('[data-doc]').forEach(el => el.addEventListener('click', () => navigate('/knowledge')));
  },
  manualTabs: true
};
