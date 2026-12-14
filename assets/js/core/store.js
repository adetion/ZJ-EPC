/* ============================================================
   中建数智平台 · 全局状态（登录态 / 待办 / 通知 / 偏好）
   ============================================================ */
const KEY = 'zjdigital.state.v2';

const DEFAULT_USER = {
  id: 'u001',
  loginId: 'admin',
  name: '陈一凡',
  displayName: '陈一凡/演示账号',
  avatarText: '陈一凡',
  dept: '数字化管理部',
  post: '业务经理',
  role: '系统管理员',
  phone: '138****6688',
  email: 'chenyifan@demo.com',
  company: '中建数智科技有限公司'
};

const DEFAULT_TODOS = [
  { id: 'T20261117001', title: '客户报备申请-蒋一鸣-2026-11-17（客户名称：中建三局集团有限公司）', type: '市场审批', creator: '蒋一鸣', date: '2026-11-17', urgent: true, status: '待审批' },
  { id: 'T20261117002', title: '招聘需求申请-韩思远-2026-11-17（申请部门：数据智能中心-产品技术部，招聘岗位：AI算法工程师）', type: '人事审批', creator: '韩思远', date: '2026-11-17', urgent: false, status: '待审批' },
  { id: 'T20260410003', title: '办公用品领用流程-陈一凡/演示账号-2026-04-10', type: '行政审批', creator: '陈一凡/演示账号', date: '2026-04-10', urgent: false, status: '待审批' },
  { id: 'T20260410004', title: '财务报告生成-自动抽取-陈一凡/演示账号-2026-04-10', type: '财务审批', creator: '陈一凡/演示账号', date: '2026-04-10', urgent: false, status: '待审批' },
  { id: 'T20260410005', title: '中建数智-中建三局智慧工地系统采购合同（合同金额：4,900,000）', type: '合同审批', creator: '陈一凡/演示账号', date: '2026-04-10', urgent: true, status: '待审批' },
  { id: 'T20260310006', title: '报价审批流程-唐若琳/演示账号-2026-03-10（客户名称：中建八局第一建设有限公司，报价总金额：2,860,000.00）', type: '销售审批', creator: '陈一凡/演示账号', date: '2026-03-10', urgent: false, status: '待审批' },
  { id: 'T20260310007', title: '面试安排流程-唐若琳/演示账号-2026-03-10（面试负责人：唐若琳/演示账号，申请人：唐若琳/演示账号）', type: '人事审批', creator: '陈一凡/演示账号', date: '2026-03-10', urgent: false, status: '待审批' },
  { id: 'T20251110008', title: '询价公告-陈一凡/演示账号-2025-11-10（采购项目：中建科工服务器框架采购）', type: '采购审批', creator: '陈一凡/演示账号', date: '2025-11-10', urgent: false, status: '待审批' },
  { id: 'T20251110009', title: '项目立项流程-陈一凡-2025-11-10（客户名称：中建安装集团有限公司，项目金额：8,240,000）', type: '项目审批', creator: '陈一凡/演示账号', date: '2025-11-10', urgent: false, status: '待审批' },
  { id: 'T20251110010', title: '客户投诉处理-罗子昂-2025-11-10（客户名称：中建西部建设股份有限公司）', type: '客服审批', creator: '罗子昂', date: '2025-11-10', urgent: false, status: '待审批' },
  { id: 'T20251110011', title: '出差申请-林俊豪-2025-11-10（出差地点：上海-北京，预计费用：3,600元）', type: '行政审批', creator: '林俊豪', date: '2025-11-10', urgent: false, status: '待审批' },
  { id: 'T20251110012', title: '付款申请-高远志-2025-11-10（供应商：广联达科技股份有限公司，付款金额：286,000元）', type: '财务审批', creator: '高远志', date: '2025-11-10', urgent: false, status: '待审批' }
];

const DEFAULT_DONE = [
  { id: 'D20261116001', title: '合同用印申请-中建八局数字供应链平台实施服务合同', type: '合同审批', creator: '陈一凡', date: '2026-11-16', result: '已通过' },
  { id: 'D20261115002', title: '采购申请-中建科工服务器框架采购（第三批）', type: '采购审批', creator: '苏婉清', date: '2026-11-15', result: '已通过' },
  { id: 'D20261114003', title: '员工转正申请-数据智能中心-邵俊杰', type: '人事审批', creator: '周婉婷', date: '2026-11-14', result: '已通过' },
  { id: 'D20261113004', title: '费用报销单-差旅费-林俊豪-北京客户拜访', type: '财务审批', creator: '林俊豪', date: '2026-11-13', result: '已通过' },
  { id: 'D20261112005', title: '项目验收申请-中建五局人力资源数字化项目', type: '项目审批', creator: '许博文', date: '2026-11-12', result: '已通过' },
  { id: 'D20261111006', title: '市场活动预算申请-2026中建数字建造峰会', type: '市场审批', creator: '邓雨欣', date: '2026-11-11', result: '已通过' }
];

const DEFAULT_NOTICES = [
  { id: 'N1', type: '待办', title: '您有 12 条待办流程待处理，其中 3 条为加急', time: '10分钟前', read: false, icon: 'clipboard-list' },
  { id: 'N2', type: '预警', title: '中建三局总部智慧工地平台项目收款延期 7 天，请关注', time: '1小时前', read: false, icon: 'triangle-alert' },
  { id: 'N3', type: '公告', title: '关于 2026 年集团数字化转型专项培训报名的通知', time: '2小时前', read: false, icon: 'megaphone' },
  { id: 'N4', type: '系统', title: '平台将于本周六 22:00-24:00 进行版本升级', time: '昨天', read: true, icon: 'settings' },
  { id: 'N5', type: '审批', title: '您提交的「中建数智-中建八局合同」已通过法务审核', time: '昨天', read: true, icon: 'circle-check' }
];

const DEFAULT_STATE = {
  user: null,
  todos: DEFAULT_TODOS,
  done: DEFAULT_DONE,
  notices: DEFAULT_NOTICES,
  sidebarCollapsed: false,
  favorites: ['workbench', 'portal/contract', 'reports'],
  theme: 'blue',
  loginAt: null,
  approvals: [],
  audit: [],
  formSubmissions: [],
  settings: {
    platformName: '中建数智平台',
    slogan: '全程数字化运营平台',
    watermark: false,
    watermarkText: '中建数智平台 · 演示环境',
    themeColor: '#1f6fd6',
    fontSize: 'normal',
    pageSize: 10,
    securityLevel: '三级等保',
    sso: true,
    auditRetention: '180天'
  }
};

function clone(o) { return JSON.parse(JSON.stringify(o)); }

class Store {
  constructor() {
    this.state = clone(DEFAULT_STATE);
    this.listeners = [];
    this.load();
  }
  load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        this.state = { ...clone(DEFAULT_STATE), ...saved };
        this.state.settings = { ...DEFAULT_STATE.settings, ...(saved.settings || {}) };
      }
    } catch (e) { /* ignore */ }
  }
  save() {
    try { localStorage.setItem(KEY, JSON.stringify(this.state)); } catch (e) { /* quota */ }
    this.listeners.forEach(fn => fn(this.state));
  }
  subscribe(fn) { this.listeners.push(fn); return () => { this.listeners = this.listeners.filter(f => f !== fn); }; }
  get user() { return this.state.user; }
  get isAuthed() { return !!this.state.user; }
  login(loginId, password) {
    const ok = (loginId && password);
    if (!ok) return { ok: false, message: '请输入登录名和密码' };
    this.state.user = { ...DEFAULT_USER, loginId, loginAt: Date.now() };
    this.state.loginAt = Date.now();
    this.audit('登录', `${loginId} 登录中建数智平台`);
    this.save();
    return { ok: true };
  }
  logout() {
    this.audit('退出', `${this.state.user?.loginId || ''} 退出平台`);
    this.state.user = null;
    this.save();
  }
  get todos() { return this.state.todos; }
  get done() { return this.state.done; }
  get notices() { return this.state.notices; }
  get unreadCount() { return this.state.notices.filter(n => !n.read).length; }
  markNoticeRead(id) { const n = this.state.notices.find(x => x.id === id); if (n) n.read = true; this.save(); }
  markAllNoticesRead() { this.state.notices.forEach(n => n.read = true); this.save(); }
  pushNotice(notice) {
    this.state.notices.unshift({ id: 'N' + Date.now(), time: '刚刚', read: false, ...notice });
    this.save();
  }
  approveTask(id, opinion = '同意') {
    const idx = this.state.todos.findIndex(t => t.id === id);
    if (idx < 0) return false;
    const task = this.state.todos.splice(idx, 1)[0];
    task.result = opinion.startsWith('驳回') ? '已驳回' : '已通过';
    task.opinion = opinion;
    task.approveAt = new Date().toISOString();
    this.state.done.unshift(task);
    this.state.approvals.unshift({ taskId: id, title: task.title, opinion, at: task.approveAt, user: this.state.user?.name || '陈一凡' });
    this.pushNotice({ type: '审批', title: `流程「${task.title.slice(0, 26)}…」已处理：${task.result}`, icon: 'circle-check' });
    this.audit('审批', `${task.result}：${task.title}`);
    this.save();
    return task;
  }
  batchApprove(ids) { return ids.map(id => this.approveTask(id)).filter(Boolean); }
  addTodo(task) {
    this.state.todos.unshift({ id: 'T' + Date.now(), date: new Date().toISOString().slice(0, 10), urgent: false, status: '待审批', ...task });
    this.save();
  }
  addSubmission(sub) {
    this.state.formSubmissions.unshift({ id: 'F' + Date.now(), at: new Date().toISOString(), ...sub });
    this.addTodo({ title: `${sub.flowName || '流程'}-${this.state.user?.displayName || '演示账号'}-${new Date().toISOString().slice(0, 10)}`, type: sub.category || '行政审批', creator: this.state.user?.displayName || '演示账号', date: new Date().toISOString().slice(0, 10) });
    this.save();
  }
  audit(action, detail) {
    this.state.audit.unshift({ id: 'A' + Date.now() + Math.floor(Math.random() * 99), at: new Date().toISOString(), user: this.state.user?.name || '系统', action, detail, ip: '10.18.' + (Math.floor(Math.random() * 200) + 1) + '.' + (Math.floor(Math.random() * 200) + 1) });
    if (this.state.audit.length > 300) this.state.audit.length = 300;
    this.save();
  }
  toggleSidebar() { this.state.sidebarCollapsed = !this.state.sidebarCollapsed; this.save(); }
  updateSettings(patch) { Object.assign(this.state.settings, patch); this.audit('系统设置', '更新平台配置：' + Object.keys(patch).join('、')); this.save(); }
  reset() { localStorage.removeItem(KEY); this.state = clone(DEFAULT_STATE); this.save(); }
}

export const store = new Store();
export { DEFAULT_TODOS, DEFAULT_NOTICES };
export const TODO_TYPES = ['全部', '市场审批', '销售审批', '合同审批', '项目审批', '采购审批', '客服审批', '人事审批', '财务审批', '行政审批'];
export const applyTheme = (settings = store.state.settings) => {
  document.documentElement.style.setProperty('--primary', settings.themeColor || '#1f6fd6');
};
