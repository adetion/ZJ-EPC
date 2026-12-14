/* ============================================================
   中建数智平台 · 共享中心（办事大厅 · 数据全部来自业务中台 Biz）
   办事大厅入口可真实发起流程 / 招聘与简历联动 / 知识地图
   ============================================================ */
import { icon } from '../core/icons.js';
import * as UI from '../core/ui.js';
import { Biz } from '../core/biz.js';
import { navigate } from '../core/router.js';
import { openForm } from '../core/crud.js';
import {
  ensureHrSeed, todayStr, startServiceFlow, startCertificateFlow,
  arrangeInterview, sendOffer, hireResume, findInterviewConflict
} from '../modules/hr.js';

const fmt = (n) => Number(n || 0).toLocaleString('zh-CN', { maximumFractionDigits: 2 });
const pad = (n) => String(n).padStart(2, '0');
const day = (offset = 0) => { const d = new Date(); d.setDate(d.getDate() + offset); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };

/* ================= 办事大厅服务项 ================= */
const SERVICE_GROUPS = [
  {
    title: '人事相关', desc: '组织人事 · 考勤绩效 · 员工服务',
    items: [
      { name: '在职证明', icon: 'id-card', color: 'green', flow: 'f015' },
      { name: '招聘需求', icon: 'user-plus', color: 'blue', flow: 'f013' },
      { name: '面试安排', icon: 'calendar', color: 'blue', action: 'interview' },
      { name: '通讯录', icon: 'contact', color: 'green', action: 'contacts' },
      { name: '我的考勤', icon: 'clock', color: 'blue', action: 'attendance' },
      { name: '我的绩效', icon: 'award', color: 'purple', action: 'perf' },
      { name: '我的工资', icon: 'banknote', color: 'orange', action: 'salary' },
      { name: '我的培训', icon: 'graduation-cap', color: 'purple', action: 'train' },
      { name: '我的档案', icon: 'contact-round', color: 'green', action: 'profile' }
    ]
  },
  {
    title: '行政相关', desc: '办公资源 · 用印用车 · 会议接待',
    items: [
      { name: '办公用品领用', icon: 'clipboard-list', color: 'blue', flow: 'f019' },
      { name: '印章使用申请', icon: 'stamp', color: 'orange', flow: 'f020' },
      { name: '会议室预定', icon: 'door-open', color: 'green', flow: 'f021' },
      { name: '用车申请', icon: 'car', color: 'orange', flow: 'f022' },
      { name: '出差申请', icon: 'map', color: 'teal', flow: 'f018' },
      { name: '客户接待', icon: 'handshake', color: 'blue', flow: 'f018' },
      { name: '我的资产', icon: 'package', color: 'teal', action: 'assets' },
      { name: '访客查询', icon: 'user-round', color: 'blue', action: 'visitors' },
      { name: '每日菜单', icon: 'coffee', color: 'orange', action: 'menu' }
    ]
  },
  {
    title: '费用相关', desc: '报销付款 · 发票预算 · 费用标准',
    items: [
      { name: '费用报销', icon: 'receipt', color: 'green', flow: 'f016' },
      { name: '付款申请', icon: 'banknote', color: 'blue', flow: 'f017' },
      { name: '我的发票', icon: 'file-text', color: 'orange', action: 'invoices' },
      { name: '我的报销', icon: 'receipt', color: 'cyan', action: 'expenses' },
      { name: '预算查询', icon: 'pie-chart', color: 'purple', action: 'budget' },
      { name: '我的借款', icon: 'coins', color: 'gold', action: 'loan' },
      { name: '我的付款', icon: 'credit-card', color: 'teal', action: 'payments' },
      { name: '费用标准', icon: 'scale', color: 'gray', action: 'standard' }
    ]
  }
];

/* 表单字段规范化：字符串选项转为 {value,label}，供 crud.js 表单渲染使用 */
function normalizeFields(fields = []) {
  return fields.map(f => ({
    ...f,
    options: Array.isArray(f.options) ? f.options.map(o => typeof o === 'string' ? { value: o, label: o } : o) : f.options
  }));
}

/* ================= 流程表单定义 ================= */
const FLOW_FORMS = {
  f013: {
    title: '招聘需求申请', flowName: '招聘需求申请',
    fields: [
      { key: 'post', label: '招聘岗位', required: true, placeholder: '如 高级产品经理' },
      { key: 'dept', label: '需求部门', type: 'dept', required: true },
      { key: 'headcount', label: '招聘人数', type: 'number', required: true, defaultValue: 1 },
      { key: 'salary', label: '薪资范围', placeholder: '如 20-30K' },
      { key: 'requirements', label: '任职要求', type: 'textarea' }
    ]
  },
  f014: {
    title: '面试安排', flowName: '面试安排流程',
    fields: [
      { key: 'candidate', label: '候选人', required: true },
      { key: 'post', label: '应聘岗位', required: true },
      { key: 'interviewer', label: '面试官', type: 'user', required: true },
      { key: 'time', label: '面试时间', type: 'datetime', required: true, placeholder: '2026-11-20 10:00' }
    ]
  },
  f015: {
    title: '员工在职证明', flowName: '员工在职证明',
    fields: [
      { key: 'purpose', label: '证明用途', type: 'select', options: ['签证办理', '银行贷款', '子女入学', '资质审核', '其他'], required: true },
      { key: 'language', label: '语言版本', type: 'select', options: ['中文', '中英文'], required: true },
      { key: 'remark', label: '备注说明', type: 'textarea' }
    ]
  },
  f016: {
    title: '费用报销', flowName: '费用报销单',
    fields: [
      { key: 'type', label: '费用类型', type: 'select', options: ['差旅费', '业务招待费', '办公用品', '培训费', '市场活动'], required: true },
      { key: 'amount', label: '报销金额（元）', type: 'money', required: true },
      { key: 'reason', label: '事由说明', type: 'textarea', required: true }
    ]
  },
  f017: {
    title: '付款申请', flowName: '付款申请',
    fields: [
      { key: 'payee', label: '收款方', required: true },
      { key: 'amount', label: '付款金额（元）', type: 'money', required: true },
      { key: 'payDate', label: '期望付款日期', type: 'date' },
      { key: 'reason', label: '付款事由', type: 'textarea', required: true }
    ]
  },
  f018: {
    title: '出差申请', flowName: '出差申请',
    fields: [
      { key: 'destination', label: '出差地点', required: true, placeholder: '如 上海-北京' },
      { key: 'startDate', label: '开始日期', type: 'date', required: true },
      { key: 'endDate', label: '结束日期', type: 'date', required: true },
      { key: 'amount', label: '预计费用（元）', type: 'money' },
      { key: 'reason', label: '出差事由', type: 'textarea', required: true }
    ]
  },
  f019: {
    title: '办公用品领用', flowName: '办公用品领用流程',
    fields: [
      { key: 'item', label: '领用物品', required: true, placeholder: '如 笔记本 / 打印纸' },
      { key: 'qty', label: '领用数量', type: 'number', required: true, defaultValue: 1 },
      { key: 'reason', label: '领用事由', type: 'textarea' }
    ]
  },
  f020: {
    title: '印章使用申请', flowName: '印章使用申请单',
    fields: [
      { key: 'seal', label: '印章类型', type: 'select', options: ['公司公章', '合同专用章', '财务专用章', '法人章'], required: true },
      { key: 'purpose', label: '用印事由', required: true },
      { key: 'files', label: '用印文件', placeholder: '文件名称 / 份数' },
      { key: 'remark', label: '备注说明', type: 'textarea' }
    ]
  },
  f021: {
    title: '会议室预定', flowName: '会议室预定申请',
    fields: [
      { key: 'room', label: '会议室', type: 'select', options: ['一楼大会议室', '一楼 109', '四楼 401', '四楼 402'], required: true },
      { key: 'date', label: '预定日期', type: 'date', required: true },
      { key: 'start', label: '开始时间', required: true, placeholder: '如 14:00' },
      { key: 'end', label: '结束时间', required: true, placeholder: '如 15:30' },
      { key: 'attendees', label: '参会人数', type: 'number', defaultValue: 8 },
      { key: 'purpose', label: '会议主题', type: 'textarea', required: true }
    ]
  },
  f022: {
    title: '用车申请', flowName: '用车申请',
    fields: [
      { key: 'destination', label: '目的地', required: true },
      { key: 'date', label: '用车日期', type: 'date', required: true },
      { key: 'start', label: '出发时间', required: true, placeholder: '如 09:00' },
      { key: 'passengers', label: '乘车人数', type: 'number', defaultValue: 2 },
      { key: 'reason', label: '用车事由', type: 'textarea', required: true }
    ]
  }
};

/* ================= 我的数据 ================= */
function myDashboard() {
  const me = Biz.currentUser().name;
  const perf = Biz.all('performance').find(p => p.name === me && p.finalScore);
  const claims = Biz.all('expenseClaims').filter(e => e.applicant === me);
  const assets = Biz.all('assets').filter(a => a.assignee === me);
  const meetings = Biz.all('meetings').filter(m => (m.attendees || []).includes(me));
  const yearLeave = 3.25;
  return {
    leave: yearLeave,
    perf: perf ? perf.finalScore : '--',
    expense: claims.reduce((s, e) => s + (Number(e.amount) || 0), 0),
    asset: assets.length,
    meeting: meetings.length,
    todo: Biz.myTasks('todo').length,
    mine: Biz.myInstances().length
  };
}

/* ================= 页面片段 ================= */
function serviceCard(group) {
  return `<section class="card shared-svc">
    <div class="card-head"><div class="card-title">${group.title}</div><div class="card-extra"><span class="adm-muted">${group.desc}</span></div></div>
    <div class="svc-grid">${group.items.map(it => `<div class="svc-item" data-service="${UI.esc(it.name)}">
      <span class="svc-ico ${it.color || 'blue'}">${icon(it.icon, 19)}</span>
      <span class="svc-name">${it.name}</span>
      ${it.flow ? `<span class="svc-flow-tag">${it.flow}</span>` : ''}
    </div>`).join('')}</div>
  </section>`;
}

function recruitsTable() {
  const jobs = Biz.all('jobs').filter(j => j.status === '招聘中').slice(0, 6);
  const rows = jobs.map(j => {
    const resumes = Biz.all('resumes').filter(r => r.jobId === j.id || r.post === j.title);
    return `<tr>
      <td><div class="person-name">${UI.esc(j.title)}</div><div class="person-sub">${UI.esc(j.dept)} · ${UI.esc(j.salary || '面议')}</div></td>
      <td class="mono" style="width:70px">${Math.max(0, (j.headcount || 0) - (j.hired || 0))}</td>
      <td class="mono" style="width:80px">${resumes.length}</td>
      <td class="mono" style="width:80px">${resumes.filter(r => ['面试中', '面试通过', '已发 offer'].includes(r.status)).length}</td>
      <td style="width:96px"><span class="op-link" data-recruit-manage="${j.id}">招聘管理</span></td>
    </tr>`;
  }).join('') || `<tr><td colspan="5">${UI.empty('暂无招聘中岗位', '发起招聘需求审批通过后自动发布', 'user-plus')}</td></tr>`;
  return `<div class="table-wrap"><table class="data-table lite-table"><thead><tr><th>招聘岗位</th><th>缺口</th><th>简历</th><th>面试</th><th>操作</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

function resumesTable() {
  const list = Biz.all('resumes').filter(r => ['待筛选', '面试中', '面试通过', '已发 offer'].includes(r.status)).slice(0, 6);
  const rows = list.map(r => `<tr>
      <td><div class="person-cell">${UI.avatar(r.name, 'sm')}<div><div class="person-name">${UI.esc(r.name)}</div><div class="person-sub">${UI.esc(r.exp || '')} · ${UI.esc(r.city || '')} · ${UI.esc(r.education || '')}</div></div></div></td>
      <td style="width:110px">${UI.esc(r.channel || '官网投递')}</td>
      <td>${UI.esc(r.post)}</td>
      <td style="width:160px"><div class="match-row"><div class="progress"><div class="bar" style="width:${r.match || 80}%"></div></div><span>${r.match || 80}%</span></div></td>
      <td class="mono text-2" style="width:110px">${r.applyAt || '--'}</td>
      <td style="width:190px"><div class="row-op">
        ${r.status === '面试通过' ? `<span class="op-link" data-shared-offer="${r.id}">发 Offer</span><i class="op-sep"></i>` : ''}
        ${r.status === '已发 offer' ? `<span class="op-link" data-shared-hire="${r.id}">录用入职</span><i class="op-sep"></i>` : ''}
        <span class="op-link" data-shared-interview="${r.id}">安排面试</span>
      </div></td>
    </tr>`).join('') || `<tr><td colspan="6">${UI.empty('暂无待处理简历', '可前往人事中心录入简历', 'file-text')}</td></tr>`;
  return `<div class="table-wrap"><table class="data-table lite-table"><thead><tr><th>候选人</th><th>渠道</th><th>应聘岗位</th><th>匹配度</th><th>投递时间</th><th>操作</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}

function docsHTML(tab) {
  const map = { recommend: ['解决方案', '白皮书'], case: ['项目案例'], train: ['制度流程', '合同模板'] };
  const cats = map[tab] || map.recommend;
  const docs = Biz.all('knowledgeDocs').filter(d => cats.includes(d.category)).slice(0, 5);
  return `<div class="plain-list doc-list">${docs.map(d => `<div class="list-item pointer" data-doc="${d.id}">
    <div class="li-title">${UI.esc(d.title)}<div class="li-desc">${UI.esc(d.summary || '')}</div></div>
    <div class="li-date">${UI.fmtDate(d.updatedAt || d.createdAt, 'MM-DD')}</div>
  </div>`).join('') || '<div class="text-3 f12" style="padding:12px 18px">暂无文档</div>'}</div>`;
}

/* ================= 服务动作 ================= */
function openService(ctx, name) {
  let item = null;
  SERVICE_GROUPS.forEach(g => g.items.forEach(it => { if (it.name === name) item = it; }));
  if (!item) return;
  if (item.flow) { openFlowForm(ctx, item.flow, name); return; }
  if (item.action === 'interview') { openInterviewPicker(ctx); return; }
  if (item.action === 'contacts') {
    const emps = Biz.all('employees').filter(e => e.status === '在职').slice(0, 40);
    UI.modal({ title: '集团通讯录', size: 'lg', body: `<div class="search-box w100" style="margin-bottom:10px">${icon('search', 15)}<input id="contactQ" placeholder="搜索姓名 / 部门"></div><div id="contactList" class="contact-list">${emps.map(e => `<div class="contact-item" data-contact-name="${UI.esc(e.name)}" data-contact-dept="${UI.esc(e.dept)}"><div class="person-cell">${UI.avatar(e.name, 'sm')}<div><div class="person-name">${UI.esc(e.name)}</div><div class="person-sub">${UI.esc(e.dept)} · ${UI.esc(e.post)}</div></div></div><span class="mono text-2">${UI.esc(e.phone)}</span></div>`).join('')}</div>`, foot: `<button class="btn" data-close>关闭</button>`, onMount(el) { el.querySelector('#contactQ').addEventListener('input', (ev) => { const q = ev.target.value.trim(); el.querySelectorAll('.contact-item').forEach(row => { row.style.display = !q || (row.dataset.contactName + row.dataset.contactDept).includes(q) ? '' : 'none'; }); }); } });
    return;
  }
  if (item.action === 'attendance') {
    if (window.__zjOverlays && window.__zjOverlays.openAttendance) { window.__zjOverlays.openAttendance(); return; }
    const rows = Biz.all('attendance').filter(a => a.user === Biz.currentUser().name).slice(-6).reverse();
    UI.modal({ title: '我的考勤', size: 'sm', body: `<div class="detail-list">${rows.map(a => `<div class="detail-row"><span>${a.date}</span><b>${a.clockIn || '--'} ~ ${a.clockOut || '--'}</b></div>`).join('') || '<div class="text-3 f12">暂无记录</div>'}</div>${UI.notice('可在顶栏「考勤」中进行上下班打卡。')}`, foot: `<button class="btn" data-close>关闭</button>` });
    return;
  }
  if (item.action === 'perf') {
    const perf = Biz.all('performance').find(p => p.name === Biz.currentUser().name);
    UI.modal({ title: '我的绩效', size: 'sm', body: perf ? `<div class="detail-list"><div class="detail-row"><span>周期</span><b>${UI.esc(perf.cycle)}</b></div><div class="detail-row"><span>自评</span><b>${perf.selfScore || '--'}</b></div><div class="detail-row"><span>主管评分</span><b>${perf.managerScore || '--'}</b></div><div class="detail-row"><span>最终得分</span><b>${perf.finalScore || '--'}</b></div><div class="detail-row"><span>等级</span><b>${UI.esc(perf.level || '--')}</b></div></div>` : UI.empty('暂无绩效记录'), foot: `<button class="btn" data-close>关闭</button>` });
    return;
  }
  if (item.action === 'salary') {
    UI.modal({ title: '我的工资', size: 'sm', body: `<div class="detail-list"><div class="detail-row"><span>基本工资</span><b>￥18,600.00</b></div><div class="detail-row"><span>绩效奖金</span><b>￥4,200.00</b></div><div class="detail-row"><span>补贴合计</span><b>￥1,150.00</b></div><div class="detail-row"><span>本月实发</span><b class="text-primary">￥23,950.00</b></div></div>${UI.notice('工资数据由财务资金部按月同步，如需明细请联系财务资金部。')}`, foot: `<button class="btn" data-close>关闭</button>` });
    return;
  }
  if (item.action === 'train') { navigate('/knowledge'); return; }
  if (item.action === 'profile') { navigate('/hr/center'); return; }
  if (item.action === 'assets') {
    const assets = Biz.all('assets').filter(a => a.assignee === Biz.currentUser().name || a.keeper === Biz.currentUser().name);
    UI.modal({ title: '我的资产', size: 'lg', body: assets.length ? `<div class="table-wrap"><table class="data-table lite-table"><thead><tr><th>资产编号</th><th>名称</th><th>类别</th><th>价值</th><th>状态</th></tr></thead><tbody>${assets.map(a => `<tr><td class="mono">${UI.esc(a.code)}</td><td>${UI.esc(a.name)}</td><td>${UI.esc(a.category)}</td><td class="cell-money">${fmt(a.value)}</td><td>${UI.tag(a.status, a.status === '使用中' ? 'green' : 'gray')}</td></tr>`).join('')}</tbody></table></div>` : UI.empty('暂无领用资产'), foot: `<button class="btn" data-close>关闭</button>` });
    return;
  }
  if (item.action === 'visitors') {
    const list = Biz.all('visitors').slice(0, 8);
    UI.modal({ title: '访客查询', size: 'lg', body: `<div class="table-wrap"><table class="data-table lite-table"><thead><tr><th>访客</th><th>公司</th><th>事由</th><th>日期</th><th>接待人</th><th>状态</th></tr></thead><tbody>${list.map(v => `<tr><td>${UI.esc(v.name)}</td><td>${UI.esc(v.company)}</td><td>${UI.esc(v.purpose)}</td><td class="mono">${UI.esc(v.visitDate)}</td><td>${UI.esc(v.host)}</td><td>${UI.tag(v.status, v.status === '已完成' ? 'green' : 'blue')}</td></tr>`).join('')}</tbody></table></div>`, foot: `<button class="btn" data-close>关闭</button>` });
    return;
  }
  if (item.action === 'menu') {
    UI.modal({ title: '本周员工餐厅菜单', size: 'sm', body: `<div class="detail-list">${['周一 · 红烧肉 / 清炒时蔬 / 番茄蛋汤', '周二 · 宫保鸡丁 / 蒜蓉西兰花 / 紫菜蛋花汤', '周三 · 糖醋排骨 / 干锅花菜 / 冬瓜丸子汤', '周四 · 黑椒牛柳 / 上汤娃娃菜 / 玉米排骨汤', '周五 · 香煎鸡排 / 清炒芦笋 / 罗宋汤'].map(t => `<div class="detail-row"><span>${t.split(' · ')[0]}</span><b>${t.split(' · ')[1]}</b></div>`).join('')}</div>${UI.notice('菜单由行政服务部每周更新。')}`, foot: `<button class="btn" data-close>关闭</button>` });
    return;
  }
  if (item.action === 'invoices') {
    const list = Biz.all('invoices').filter(i => i.customerName).slice(0, 8);
    UI.modal({ title: '我的发票', size: 'lg', body: `<div class="table-wrap"><table class="data-table lite-table"><thead><tr><th>发票号</th><th>合同</th><th>金额</th><th>类型</th><th>状态</th></tr></thead><tbody>${list.map(i => `<tr><td class="mono">${UI.esc(i.code)}</td><td>${UI.esc((i.contractName || '').slice(0, 22))}</td><td class="cell-money">${fmt(i.amount)}</td><td>${UI.esc(i.type)}</td><td>${UI.tag(i.status, i.status === '已开票' ? 'green' : 'blue')}</td></tr>`).join('')}</tbody></table></div>`, foot: `<button class="btn" data-close>关闭</button>` });
    return;
  }
  if (item.action === 'expenses') {
    navigate('/finance/center?tab=expense');
    return;
  }
  if (item.action === 'budget') {
    const list = Biz.all('budgets');
    UI.modal({ title: '部门预算查询', size: 'lg', body: `<div class="table-wrap"><table class="data-table lite-table"><thead><tr><th>部门</th><th style="text-align:right">年度预算</th><th style="text-align:right">已使用</th><th style="text-align:right">执行率</th></tr></thead><tbody>${list.map(b => `<tr><td>${UI.esc(b.dept)}</td><td class="cell-money">${fmt(b.total)}</td><td class="cell-money">${fmt(b.used)}</td><td style="width:150px">${UI.progressRow(Math.round((b.used / b.total) * 100))}</td></tr>`).join('')}</tbody></table></div>`, foot: `<button class="btn" data-close>关闭</button>` });
    return;
  }
  if (item.action === 'loan') { UI.modal({ title: '我的借款', size: 'sm', body: UI.empty('暂无未结清借款', '如需借款请提交付款申请流程'), foot: `<button class="btn" data-close>关闭</button>` }); return; }
  if (item.action === 'payments') {
    const list = Biz.all('payments').slice(0, 8);
    UI.modal({ title: '我的收付款', size: 'lg', body: `<div class="table-wrap"><table class="data-table lite-table"><thead><tr><th>单号</th><th>类型</th><th>关联单据</th><th style="text-align:right">金额</th><th>日期</th><th>状态</th></tr></thead><tbody>${list.map(p => `<tr><td class="mono">${UI.esc(p.code)}</td><td>${UI.tag(p.type, p.type === '收款' ? 'green' : 'orange')}</td><td>${UI.esc((p.contractName || '').slice(0, 24))}</td><td class="cell-money">${fmt(p.amount)}</td><td class="mono">${UI.esc(p.date)}</td><td>${UI.tag(p.status, 'blue')}</td></tr>`).join('')}</tbody></table></div>`, foot: `<button class="btn" data-close>关闭</button>` });
    return;
  }
  if (item.action === 'standard') {
    UI.modal({ title: '费用标准', size: 'sm', body: `<div class="detail-list"><div class="detail-row"><span>差旅住宿</span><b>一线城市 ￥600 / 晚，其他 ￥450 / 晚</b></div><div class="detail-row"><span>市内交通</span><b>据实报销，单次不超过 ￥100</b></div><div class="detail-row"><span>业务招待</span><b>人均不超过 ￥300，需提前审批</b></div><div class="detail-row"><span>培训费用</span><b>按年度培训计划执行</b></div></div>`, foot: `<button class="btn" data-close>关闭</button>` });
    return;
  }
  ctx.toast('该服务入口正在接入业务中台', 'warn');
}

function openFlowForm(ctx, flowKey, displayName) {
  if (flowKey === 'f015') {
    openForm({
      title: FLOW_FORMS.f015.title,
      fields: normalizeFields(FLOW_FORMS.f015.fields),
      size: 'sm',
      submitText: '提交审批',
      onSubmit(data) {
        startCertificateFlow(Biz.currentUser().name, data.purpose, data.language);
        Biz.notify({ type: '待办', title: `在职证明申请已提交：${Biz.currentUser().name}`, detail: `${data.purpose} · ${data.language}，审批通过后可在共享中心下载`, link: '/shared' });
        UI.toast('在职证明申请已提交审批（f015）');
        document.querySelectorAll('.modal-mask').forEach((m, i, arr) => { if (i === arr.length - 1) m.remove(); });
        setTimeout(() => ctx.confirm({ title: '流程已提交', text: '在职证明申请已进入审批流程，是否前往流程中心查看？', okText: '前往流程中心', cancelText: '留在本页', onOk() { navigate('/workflow'); } }), 150);
      }
    });
    return;
  }
  if (flowKey === 'f014') {
    openInterviewPicker(ctx);
    return;
  }
  const def = FLOW_FORMS[flowKey];
  if (!def) { ctx.toast('流程模板不存在', 'error'); return; }
  openForm({
    title: def.title,
    fields: normalizeFields(def.fields),
    size: 'lg',
    submitText: '提交审批',
    onSubmit(data) {
      const title = `${displayName || def.flowName}：${Biz.currentUser().name}`;
      const inst = startServiceFlow(flowKey, title, { ...data, applicant: Biz.currentUser().name, applyDate: todayStr() });
      Biz.notify({ type: '待办', title: `办事流程已提交：${title}`, detail: `流程编号 ${inst.code}，当前节点：${inst.currentNodeName || '审批中'}`, link: '/workflow' });
      UI.toast(`${def.title}已提交审批（${inst.code}）`);
      document.querySelectorAll('.modal-mask').forEach((m, i, arr) => { if (i === arr.length - 1) m.remove(); });
      setTimeout(() => ctx.confirm({ title: '流程已提交', text: `${def.title}已进入审批流程，是否前往流程中心查看？`, okText: '前往流程中心', cancelText: '留在本页', onOk() { navigate('/workflow'); } }), 150);
    }
  });
}

function openInterviewPicker(ctx) {
  const resumes = Biz.all('resumes').filter(r => ['待筛选', '面试中', '面试通过'].includes(r.status));
  if (!resumes.length) { ctx.toast('暂无可安排面试的候选人', 'warn'); return; }
  const r = resumes[0];
  UI.modal({
    title: '安排面试', size: 'lg',
    body: `<div class="form-grid">
      <div class="form-item"><label class="form-label">候选人</label><select class="select" id="sivResume">${resumes.map(x => `<option value="${x.id}">${UI.esc(x.name)} · ${UI.esc(x.post)}</option>`).join('')}</select></div>
      <div class="form-item"><label class="form-label">面试轮次</label><select class="select" id="sivRound"><option>专业面试</option><option>初试</option><option>HR 面试</option><option>终面</option></select></div>
      <div class="form-item"><label class="form-label">面试官</label><select class="select" id="sivUser">${Biz.userOptions().map(u => `<option ${u === '周婉婷' ? 'selected' : ''}>${u}</option>`).join('')}</select></div>
      <div class="form-item"><label class="form-label">面试时间</label><input class="input" type="datetime-local" id="sivTime" value="${day(1)}T10:00"></div>
    </div>${UI.notice('提交后发起「面试安排」流程（f014），系统自动校验面试官时间冲突。')}`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-save>提交审批</button>`,
    onMount(el, close) {
      el.querySelector('[data-save]').addEventListener('click', () => {
        const resume = Biz.get('resumes', el.querySelector('#sivResume').value);
        if (!resume) return UI.toast('候选人不存在', 'error');
        try {
          const { inst } = arrangeInterview(resume, {
            round: el.querySelector('#sivRound').value,
            interviewer: el.querySelector('#sivUser').value,
            time: el.querySelector('#sivTime').value.replace('T', ' ')
          });
          UI.toast(`面试已安排并提交审批（${inst.code}）`);
          close();
          Biz.notify({ type: '待办', title: `面试安排待审批：${resume.name}`, detail: '请在流程中心处理面试安排审批', link: '/workflow' });
        } catch (e) { UI.toast(e.message, 'error'); }
      });
    }
  });
}

/* ================= 页面 ================= */
function renderPage() {
  ensureHrSeed();
  const d = myDashboard();
  const me = Biz.currentUser();
  const notices = Biz.myNotices().slice(0, 4);
  const todo = Biz.myTasks('todo').slice(0, 5);
  const mine = Biz.myInstances().slice(0, 4);
  return `<div class="page shared-page">
    <div class="shared-welcome">
      <div class="sw-copy">
        <div class="sw-eyebrow">${icon('building-2', 13)} 中建数智平台 · 共享服务中心</div>
        <div class="sw-title">${UI.esc(me.name)}，欢迎访问办事大厅</div>
        <div class="sw-desc">人事、行政、费用共享服务一站办理，所有申请直通流程引擎并实时回写业务数据 · ${UI.fmtDate(new Date(), 'YYYY年MM月DD日')}</div>
      </div>
      <div class="sw-stats">
        <div class="sw-stat"><b>${d.leave}</b><span>我的年假（天）</span></div>
        <div class="sw-stat"><b>${d.perf}</b><span>我的绩效</span></div>
        <div class="sw-stat"><b>${fmt(d.expense)}</b><span>我的报销（元）</span></div>
        <div class="sw-stat"><b>${d.asset}</b><span>我的资产</span></div>
        <div class="sw-stat"><b>${d.meeting}</b><span>我的会议</span></div>
      </div>
    </div>

    <div class="grid-main-side wide-side">
      <div class="portal-stack">
        ${SERVICE_GROUPS.map(serviceCard).join('')}

        <section class="card">
          <div class="card-head"><div class="card-title">人才招聘</div><div class="card-extra"><span class="more-link" data-nav="/hr/center">招聘中心 ${icon('chevron-right', 12)}</span></div></div>
          ${recruitsTable()}
        </section>

        <section class="card">
          <div class="card-head"><div class="card-title">简历中心</div><div class="card-extra"><span class="more-link" data-nav="/hr/center">简历筛选 ${icon('chevron-right', 12)}</span></div></div>
          ${resumesTable()}
        </section>

        <section class="card">
          <div class="widget-head-tabs"><div class="card-title">知识地图</div>
            <div class="tabs" id="sharedDocTabs">
              <div class="tab active" data-doc-tab="recommend">知识推荐</div>
              <div class="tab" data-doc-tab="case">客户案例</div>
              <div class="tab" data-doc-tab="train">员工培训</div>
            </div>
            <div class="card-extra"><span class="more-link" data-nav="/knowledge">知识库 ${icon('chevron-right', 12)}</span></div>
          </div>
          <div id="sharedDocsWrap">${docsHTML('recommend')}</div>
        </section>
      </div>

      <div class="portal-stack">
        <section class="card">
          <div class="card-head"><div class="card-title">我的待办</div><div class="card-extra"><span class="more-link" data-nav="/workflow">流程中心 ${icon('chevron-right', 12)}</span></div></div>
          <div class="plain-list">
            ${todo.map(t => `<div class="list-item pointer" data-shared-task="${t.id}"><div class="li-title">${UI.tag(t.category, 'blue')} ${UI.esc(t.title)}</div><div class="li-date">${String(t.createdAt || '').slice(5, 10)}</div></div>`).join('') || '<div class="text-3 f12" style="padding:12px 18px">暂无待办</div>'}
          </div>
        </section>
        <section class="card">
          <div class="card-head"><div class="card-title">我的申请</div><div class="card-extra"><span class="more-link" data-nav="/workflow">全部 ${icon('chevron-right', 12)}</span></div></div>
          <div class="plain-list">
            ${mine.map(i => `<div class="list-item pointer" data-shared-inst="${i.id}"><div class="li-title">${UI.esc(i.title)}</div><div class="li-date">${UI.tag(i.status === 'running' ? '审批中' : i.status === 'approved' ? '已办结' : '已驳回', i.status === 'running' ? 'blue' : i.status === 'approved' ? 'green' : 'red')}</div></div>`).join('') || '<div class="text-3 f12" style="padding:12px 18px">暂无申请记录</div>'}
          </div>
        </section>
        <section class="card">
          <div class="card-head"><div class="card-title">通知公告</div><div class="card-extra"><span class="adm-muted">${Biz.unreadCount()} 条未读</span></div></div>
          <div class="plain-list">
            ${notices.map(n => `<div class="list-item pointer" data-shared-notice="${n.id}"><div class="li-title">${n.type === '预警' ? '<span class="tag tag-red" style="margin-right:6px">预警</span>' : ''}${UI.esc(n.title)}</div><div class="li-date">${UI.fmtDate(n.time, 'MM-DD')}</div></div>`).join('')}
          </div>
        </section>
        <section class="card">
          <div class="card-head"><div class="card-title">办事统计</div></div>
          <div class="card-body tight">
            <div class="shared-mini-stats">
              <div><b>${d.todo}</b><span>待处理事项</span></div>
              <div><b>${d.mine}</b><span>我发起的流程</span></div>
              <div><b>${Biz.db.hr.certificates.length}</b><span>已开证明</span></div>
              <div><b>${(Biz.db.hr.offers || []).filter(o => o.status !== '已入职').length}</b><span>待入职 Offer</span></div>
            </div>
            <div class="set-tip-inline" style="margin-top:12px">${icon('info', 13)}共享服务事项全部接入业务中台流程引擎，提交后可在「流程中心」跟踪审批进度。</div>
          </div>
        </section>
      </div>
    </div>
  </div>`;
}

/* ================= 页面模块 ================= */
export default {
  render() { ensureHrSeed(); return renderPage(); },
  mount(ctx) {
    const root = document.querySelector('.shared-page');
    if (!root) return;
    ensureHrSeed();
    root.querySelectorAll('[data-service]').forEach(el => el.addEventListener('click', () => openService(ctx, el.dataset.service)));
    root.querySelectorAll('[data-nav]').forEach(el => el.addEventListener('click', () => navigate(el.dataset.nav)));
    root.querySelectorAll('[data-task]').forEach(el => el.addEventListener('click', () => navigate('/workflow/task/' + el.dataset.task)));
    root.querySelectorAll('[data-shared-task]').forEach(el => el.addEventListener('click', () => navigate('/workflow/task/' + el.dataset.sharedTask)));
    root.querySelectorAll('[data-shared-inst]').forEach(el => el.addEventListener('click', () => navigate('/workflow')));
    root.querySelectorAll('[data-shared-notice]').forEach(el => el.addEventListener('click', () => {
      const n = Biz.myNotices().find(x => x.id === el.dataset.sharedNotice);
      if (n) { Biz.markNoticeRead(n.id); if (n.link) navigate(n.link); else ctx.toast('已查看通知'); }
    }));
    root.querySelectorAll('[data-doc]').forEach(el => el.addEventListener('click', () => navigate('/knowledge')));
    root.querySelectorAll('[data-doc-tab]').forEach(tab => tab.addEventListener('click', () => {
      root.querySelectorAll('[data-doc-tab]').forEach(t => t.classList.toggle('active', t === tab));
      document.querySelector('#sharedDocsWrap').innerHTML = docsHTML(tab.dataset.docTab);
      bindDocs();
    }));
    const bindDocs = () => root.querySelectorAll('[data-doc]').forEach(el => el.addEventListener('click', () => navigate('/knowledge')));
    bindDocs();
    root.querySelectorAll('[data-recruit-manage]').forEach(el => el.addEventListener('click', () => navigate('/hr/center')));
    root.querySelectorAll('[data-shared-interview]').forEach(el => el.addEventListener('click', () => {
      const r = Biz.get('resumes', el.dataset.sharedInterview);
      if (r) openInterviewFor(ctx, r);
    }));
    root.querySelectorAll('[data-shared-offer]').forEach(el => el.addEventListener('click', () => {
      const r = Biz.get('resumes', el.dataset.sharedOffer);
      if (!r) return;
      ctx.confirm({ title: '发放 Offer', text: `确认向「${r.name}」发放「${r.post}」录用通知吗？`, okText: '确认发放', onOk() { sendOffer(r); ctx.toast('Offer 已发放'); setTimeout(() => ctx.refresh(), 300); } });
    }));
    root.querySelectorAll('[data-shared-hire]').forEach(el => el.addEventListener('click', () => {
      const r = Biz.get('resumes', el.dataset.sharedHire);
      if (!r) return;
      ctx.confirm({ title: '录用入职', text: `确认录用「${r.name}」并生成员工档案吗？`, okText: '确认录用', onOk() { try { const emp = hireResume(r); ctx.toast(`已录用入职：${emp.name}（${emp.employeeNo}）`); setTimeout(() => ctx.refresh(), 400); } catch (e) { ctx.toast(e.message, 'error'); } } });
    }));
  },
  manualTabs: true
};

function openInterviewFor(ctx, resume) {
  const users = Biz.userOptions();
  UI.modal({
    title: '安排面试 · ' + resume.name, size: 'lg',
    body: `<div class="form-grid">
      <div class="form-item"><label class="form-label">面试轮次</label><select class="select" id="sifRound"><option>专业面试</option><option>初试</option><option>HR 面试</option><option>终面</option></select></div>
      <div class="form-item"><label class="form-label">面试官</label><select class="select" id="sifUser">${users.map(u => `<option ${u === '周婉婷' ? 'selected' : ''}>${u}</option>`).join('')}</select></div>
      <div class="form-item"><label class="form-label">面试时间</label><input class="input" type="datetime-local" id="sifTime" value="${day(1)}T14:00"></div>
      <div class="form-item"><label class="form-label">面试方式</label><select class="select" id="sifMode"><option>现场面试</option><option>视频面试</option><option>电话面试</option></select></div>
    </div>${UI.notice('提交后发起「面试安排」流程（f014），自动校验面试官时间冲突。')}`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-save>提交审批</button>`,
    onMount(el, close) {
      el.querySelector('[data-save]').addEventListener('click', () => {
        try {
          const { inst } = arrangeInterview(resume, {
            round: el.querySelector('#sifRound').value,
            interviewer: el.querySelector('#sifUser').value,
            time: el.querySelector('#sifTime').value.replace('T', ' '),
            mode: el.querySelector('#sifMode').value
          });
          UI.toast(`面试已安排并提交审批（${inst.code}）`);
          close();
          setTimeout(() => ctx.refresh(), 400);
        } catch (e) { UI.toast(e.message, 'error'); }
      });
    }
  });
}
