/* ============================================================
   中建数智平台 · 业务中台（BOL）
   统一业务数据、流程引擎、通知/审计、权限、门户/建模/报表运行时
   —— 所有业务页面必须通过 Biz API 读写，禁止页面级硬编码数据 ——
   ============================================================ */
import { store } from './store.js';
import { CUSTOMERS, PROJECTS, CONTRACTS, SUPPLIERS, USERS, DEPARTMENTS, FLOW_TEMPLATES } from './db.js';

const KEY = 'zjdigital.biz.v1';
const VERSION = 3;
const clone = (o) => JSON.parse(JSON.stringify(o));
const uid = (p = 'id') => p + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const nowISO = () => new Date().toISOString();
const today = () => nowISO().slice(0, 10);
const fmtTime = (d = new Date()) => { const p = (x) => String(x).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`; };
const listeners = new Set();

const ROLE_PERMISSIONS = {
  '系统管理员': ['*'],
  '部门主管': ['workbench', 'crm', 'contract', 'project', 'purchase', 'finance', 'hr', 'service', 'admin', 'workflow', 'knowledge', 'reports', 'analysis', 'engine', 'platform', 'bizcenter'],
  '业务经理': ['workbench', 'crm', 'contract', 'project', 'purchase', 'service', 'workflow', 'knowledge', 'reports', 'analysis', 'bizcenter'],
  '财务专员': ['workbench', 'finance', 'contract.view', 'purchase.view', 'workflow', 'knowledge', 'reports', 'bizcenter'],
  '人事专员': ['workbench', 'hr', 'admin', 'workflow', 'knowledge', 'reports', 'bizcenter'],
  '普通用户': ['workbench', 'crm.view', 'contract.view', 'project.view', 'purchase.view', 'finance.view', 'service', 'workflow', 'knowledge', 'reports.view']
};

const PERMISSION_LABELS = {
  workbench: '工作桌面', crm: '客户/商机', contract: '合同管理', project: '项目管理', purchase: '采购管理',
  finance: '财务管理', hr: '人事管理', service: '客户服务', admin: '行政资源', workflow: '流程中心',
  knowledge: '知识文档', reports: '数据报表', analysis: '智能分析', engine: '低代码中心', platform: '系统管理', bizcenter: '业务中台'
};

// 扩展业务流程模板（覆盖 9 大业务域全场景，共 80+ 条）
const EXTRA_FLOWS = [
  // 市场
  { id: 'f023', name: '市场活动申请', category: '市场审批', owner: '市场营销部', icon: 'store' },
  { id: 'f024', name: '市场活动结案', category: '市场审批', owner: '市场营销部', icon: 'check-circle' },
  { id: 'f025', name: '线索分配申请', category: '市场审批', owner: '市场营销部', icon: 'target' },
  { id: 'f026', name: '客户满意度调查发布', category: '市场审批', owner: '市场营销部', icon: 'smile' },
  { id: 'f027', name: '竞品分析报告提交', category: '市场审批', owner: '市场营销部', icon: 'chart-bar' },
  { id: 'f028', name: '营销物料申请', category: '市场审批', owner: '市场营销部', icon: 'package' },
  { id: 'f029', name: '营销文案发布', category: '市场审批', owner: '市场营销部', icon: 'file-text' },
  // 销售
  { id: 'f030', name: '客户拜访申请', category: '销售审批', owner: '销售管理部', icon: 'map-pin' },
  { id: 'f031', name: '销售支持申请', category: '销售审批', owner: '销售管理部', icon: 'users' },
  { id: 'f032', name: '销售目标制定', category: '销售审批', owner: '销售管理部', icon: 'target' },
  { id: 'f033', name: '销售预测提交', category: '销售审批', owner: '销售管理部', icon: 'trending-up' },
  { id: 'f034', name: '商机阶段评审', category: '销售审批', owner: '销售管理部', icon: 'badge-check' },
  { id: 'f035', name: '客户信用申请', category: '销售审批', owner: '销售管理部', icon: 'credit-card' },
  { id: 'f036', name: '销售提成申请', category: '销售审批', owner: '销售管理部', icon: 'banknote' },
  // 合同
  { id: 'f037', name: '合同起草申请', category: '合同审批', owner: '合同管理部', icon: 'file-pen-line' },
  { id: 'f038', name: '合同评审', category: '合同审批', owner: '合同管理部', icon: 'clipboard-check' },
  { id: 'f039', name: '合同解除申请', category: '合同审批', owner: '合同管理部', icon: 'circle-x' },
  { id: 'f040', name: '合同归档申请', category: '合同审批', owner: '合同管理部', icon: 'archive' },
  { id: 'f041', name: '合同模板发布', category: '合同审批', owner: '合同管理部', icon: 'library' },
  { id: 'f042', name: '合同条款新增', category: '合同审批', owner: '合同管理部', icon: 'list-checks' },
  { id: 'f043', name: '证照借用申请', category: '合同审批', owner: '合同管理部', icon: 'id-card' },
  // 采购
  { id: 'f044', name: '采购需求计划', category: '采购审批', owner: '采购管理部', icon: 'clipboard-list' },
  { id: 'f045', name: '询价单发起', category: '采购审批', owner: '采购管理部', icon: 'search' },
  { id: 'f046', name: '招标申请', category: '采购审批', owner: '采购管理部', icon: 'gavel' },
  { id: 'f047', name: '采购订单变更', category: '采购审批', owner: '采购管理部', icon: 'refresh-cw' },
  { id: 'f048', name: '到货质检申请', category: '采购审批', owner: '采购管理部', icon: 'badge-check' },
  { id: 'f049', name: '采购退货申请', category: '采购审批', owner: '采购管理部', icon: 'truck' },
  { id: 'f050', name: '供应商评级调整', category: '采购审批', owner: '采购管理部', icon: 'star' },
  // 项目
  { id: 'f051', name: '项目计划审批', category: '项目审批', owner: '项目管理部', icon: 'calendar' },
  { id: 'f052', name: '项目风险上报', category: '项目审批', owner: '项目管理部', icon: 'triangle-alert' },
  { id: 'f053', name: '项目问题升级', category: '项目审批', owner: '项目管理部', icon: 'circle-alert' },
  { id: 'f054', name: '项目周报审核', category: '项目审批', owner: '项目管理部', icon: 'file-text' },
  { id: 'f055', name: '项目文档归档', category: '项目审批', owner: '项目管理部', icon: 'archive' },
  // 客服
  { id: 'f056', name: '服务工单升级', category: '客服审批', owner: '客户服务部', icon: 'headset' },
  { id: 'f057', name: '客户回访任务', category: '客服审批', owner: '客户服务部', icon: 'phone-call' },
  { id: 'f058', name: '客户续约申请', category: '客服审批', owner: '客户服务部', icon: 'refresh-cw' },
  { id: 'f059', name: '服务报告审核', category: '客服审批', owner: '客户服务部', icon: 'clipboard-check' },
  { id: 'f060', name: '二次销售申请', category: '客服审批', owner: '客户服务部', icon: 'trending-up' },
  // 人事
  { id: 'f061', name: '岗位发布申请', category: '人事审批', owner: '人力资源部', icon: 'briefcase' },
  { id: 'f062', name: '录用审批', category: '人事审批', owner: '人力资源部', icon: 'user-plus' },
  { id: 'f063', name: '员工入职办理', category: '人事审批', owner: '人力资源部', icon: 'id-card' },
  { id: 'f064', name: '转正申请', category: '人事审批', owner: '人力资源部', icon: 'badge-check' },
  { id: 'f065', name: '调岗申请', category: '人事审批', owner: '人力资源部', icon: 'users-round' },
  { id: 'f066', name: '离职申请', category: '人事审批', owner: '人力资源部', icon: 'log-out' },
  { id: 'f067', name: '劳动合同续签', category: '人事审批', owner: '人力资源部', icon: 'file-pen-line' },
  { id: 'f068', name: '请假申请', category: '人事审批', owner: '人力资源部', icon: 'calendar' },
  { id: 'f069', name: '加班申请', category: '人事审批', owner: '人力资源部', icon: 'clock' },
  { id: 'f070', name: '出差申请', category: '人事审批', owner: '人力资源部', icon: 'car' },
  { id: 'f071', name: '补卡申请', category: '人事审批', owner: '人力资源部', icon: 'timer' },
  { id: 'f072', name: '培训申请', category: '人事审批', owner: '人力资源部', icon: 'graduation-cap' },
  { id: 'f073', name: '薪酬调整申请', category: '人事审批', owner: '人力资源部', icon: 'banknote' },
  // 财务
  { id: 'f074', name: '借款申请', category: '财务审批', owner: '财务资金部', icon: 'hand-coins' },
  { id: 'f075', name: '请款申请', category: '财务审批', owner: '财务资金部', icon: 'receipt' },
  { id: 'f076', name: '预算申请', category: '财务审批', owner: '财务资金部', icon: 'scale' },
  { id: 'f077', name: '预算调整申请', category: '财务审批', owner: '财务资金部', icon: 'sliders-horizontal' },
  { id: 'f078', name: '开票申请', category: '财务审批', owner: '财务资金部', icon: 'file-check' },
  { id: 'f079', name: '发票作废申请', category: '财务审批', owner: '财务资金部', icon: 'file-x' },
  { id: 'f080', name: '凭证审核', category: '财务审批', owner: '财务资金部', icon: 'book-open' },
  { id: 'f081', name: '资金计划审批', category: '财务审批', owner: '财务资金部', icon: 'wallet' },
  // 行政
  { id: 'f082', name: '会议申请', category: '行政审批', owner: '行政服务部', icon: 'calendar' },
  { id: 'f083', name: '会议室预定申请', category: '行政审批', owner: '行政服务部', icon: 'door-open' },
  { id: 'f084', name: '用车申请', category: '行政审批', owner: '行政服务部', icon: 'car' },
  { id: 'f085', name: '接待申请', category: '行政审批', owner: '行政服务部', icon: 'handshake' },
  { id: 'f086', name: '用餐申请', category: '行政审批', owner: '行政服务部', icon: 'utensils' },
  { id: 'f087', name: '办公用品领用', category: '行政审批', owner: '行政服务部', icon: 'package' },
  { id: 'f088', name: '快递寄送申请', category: '行政审批', owner: '行政服务部', icon: 'truck' },
  { id: 'f089', name: '班车预定申请', category: '行政审批', owner: '行政服务部', icon: 'bus' },
  { id: 'f090', name: '公告发布申请', category: '行政审批', owner: '行政服务部', icon: 'megaphone' },
  { id: 'f091', name: '印章使用申请', category: '行政审批', owner: '行政服务部', icon: 'stamp' },
  { id: 'f092', name: '档案借阅申请', category: '行政审批', owner: '行政服务部', icon: 'library' },
  { id: 'f093', name: '收文办理', category: '行政审批', owner: '行政服务部', icon: 'inbox' },
  { id: 'f094', name: '发文办理', category: '行政审批', owner: '行政服务部', icon: 'send' },
  { id: 'f095', name: '签报办理', category: '行政审批', owner: '行政服务部', icon: 'file-pen-line' }
];
const DEFAULT_FLOW_FIELDS = [
  { key: 'title', label: '标题', type: 'text', required: true, span: 2 },
  { key: 'amount', label: '金额（元）', type: 'money' },
  { key: 'happenDate', label: '日期', type: 'date' },
  { key: 'type', label: '业务类型', type: 'text' },
  { key: 'reason', label: '申请事由', type: 'textarea', span: 2 }
];

const FLOW_CATEGORY_NODES = {
  '市场审批': [{ name: '市场部负责人审批', mode: 'or', assignee: { dept: '市场营销部', role: '部门主管' } }, { name: '分管领导审批', mode: 'or', assignee: { role: '系统管理员' } }],
  '销售审批': [{ name: '销售管理部审批', mode: 'or', assignee: { dept: '销售管理部', role: '部门主管' } }, { name: '财务审核', mode: 'or', assignee: { dept: '财务资金部', role: '普通用户' } }, { name: '分管领导审批', mode: 'or', assignee: { role: '系统管理员' } }],
  '合同审批': [{ name: '合同管理部审核', mode: 'or', assignee: { dept: '合同管理部', role: '普通用户' } }, { name: '法务合规审核', mode: 'all', assignee: { dept: '合同管理部', role: '部门主管' } }, { name: '财务审核', mode: 'or', assignee: { dept: '财务资金部', role: '普通用户' } }, { name: '总经理审批', mode: 'or', assignee: { role: '系统管理员' }, condition: { minAmount: 1000000 } }],
  '项目审批': [{ name: '项目管理部审批', mode: 'or', assignee: { dept: '项目管理部', role: '部门主管' } }, { name: '财务审核', mode: 'or', assignee: { dept: '财务资金部', role: '普通用户' } }, { name: '总经理审批', mode: 'or', assignee: { role: '系统管理员' }, condition: { minAmount: 500000 } }],
  '采购审批': [{ name: '采购管理部审批', mode: 'or', assignee: { dept: '采购管理部', role: '部门主管' } }, { name: '财务审核', mode: 'or', assignee: { dept: '财务资金部', role: '普通用户' } }, { name: '总经理审批', mode: 'or', assignee: { role: '系统管理员' }, condition: { minAmount: 500000 } }],
  '客服审批': [{ name: '客户服务部审批', mode: 'or', assignee: { dept: '客户服务部', role: '部门主管' } }, { name: '分管领导审批', mode: 'or', assignee: { role: '系统管理员' } }],
  '人事审批': [{ name: '人力资源部审批', mode: 'or', assignee: { dept: '人力资源部', role: '部门主管' } }, { name: '总经理审批', mode: 'or', assignee: { role: '系统管理员' } }],
  '财务审批': [{ name: '财务资金部审批', mode: 'or', assignee: { dept: '财务资金部', role: '部门主管' } }, { name: '财务负责人审批', mode: 'or', assignee: { dept: '财务资金部', role: '部门主管' }, condition: { minAmount: 10000 } }, { name: '总经理审批', mode: 'or', assignee: { role: '系统管理员' }, condition: { minAmount: 100000 } }],
  '行政审批': [{ name: '行政服务部审批', mode: 'or', assignee: { dept: '行政服务部', role: '部门主管' } }, { name: '分管领导审批', mode: 'or', assignee: { role: '系统管理员' } }]
};

function pickUser(desc = {}) {
  const cands = USERS.filter(u => (!desc.dept || u.dept === desc.dept) && (!desc.role || u.role === desc.role));
  return cands[0] || USERS[0];
}

function defaultNotifyLink(flowName) { return '/workflow'; }

class BizCore {
  constructor() {
    this.db = null;
    this.hooks = {};
    this.seeded = new Set();
    this.load();
  }

  /* ==================== 持久化 ==================== */
  load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const d = JSON.parse(raw);
        if (d && d.meta && d.meta.version >= VERSION) {
          this.db = d;
          // 兼容历史版本：补齐新增业务集合 / 流程定义 / 嵌套结构，避免老缓存数据导致页面渲染异常
          try { this.migrate(); } catch (e) { console.warn('[Biz migrate]', e); }
          return;
        }
      }
    } catch (e) { /* ignore */ }
    this.db = this.buildSeed();
    this.persist();
  }

  migrate() {
    let changed = false;
    // 1. 集合补齐（只补缺失的顶层集合，不覆盖用户已有数据）
    const base = this.buildSeed();
    Object.keys(base).forEach(k => {
      if (this.db[k] === undefined) { this.db[k] = base[k]; changed = true; }
    });
    // 2. workflow 结构 + 新增流程定义（按 key 合并，保留用户自定义定义）
    if (!this.db.workflow) { this.db.workflow = base.workflow; changed = true; }
    else {
      const wf = this.db.workflow;
      if (!Array.isArray(wf.defs)) { wf.defs = []; changed = true; }
      const known = new Set(wf.defs.map(d => d.key));
      this.buildFlowDefs().forEach(d => { if (!known.has(d.key)) { wf.defs.push(d); changed = true; } });
      if (!Array.isArray(wf.instances)) { wf.instances = []; changed = true; }
      if (!Array.isArray(wf.tasks)) { wf.tasks = []; changed = true; }
    }
    // 3. 其它常见嵌套结构
    if (!this.db.integrations) { this.db.integrations = { connectors: [], apis: [], logs: [] }; changed = true; }
    else {
      ['connectors', 'apis', 'logs'].forEach(k => { if (!Array.isArray(this.db.integrations[k])) { this.db.integrations[k] = []; changed = true; } });
    }
    if (!Array.isArray(this.db.forms)) { this.db.forms = []; changed = true; }
    if (!Array.isArray(this.db.modelApps)) { this.db.modelApps = []; changed = true; }
    if (!Array.isArray(this.db.modelRecords)) { this.db.modelRecords = []; changed = true; }
    if (!Array.isArray(this.db.reports)) { this.db.reports = []; changed = true; }
    if (!Array.isArray(this.db.audit)) { this.db.audit = []; changed = true; }
    if (!Array.isArray(this.db.notices)) { this.db.notices = []; changed = true; }
    if (!this.db.meta) this.db.meta = { version: VERSION, counters: {}, seeds: [] };
    if (!this.db.meta.counters) this.db.meta.counters = {};
    if (!Array.isArray(this.db.meta.seeds)) this.db.meta.seeds = [];
    if (changed) this.persist();
  }

  persist() {
    try { localStorage.setItem(KEY, JSON.stringify(this.db)); } catch (e) { /* quota */ }
    listeners.forEach(fn => { try { fn(this.db); } catch (e) { console.error(e); } });
  }

  reset() {
    this.db = this.buildSeed();
    this.persist();
    this.audit('系统', '重置业务演示数据');
  }

  exportData() { return JSON.stringify(this.db, null, 2); }
  importData(json) {
    const d = JSON.parse(json);
    if (!d.meta || !d.meta.version) throw new Error('数据文件格式不正确');
    this.db = d; this.persist();
  }

  subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }

  /* ==================== 通用查询 ==================== */
  list(entity, { q = '', filters = {}, sort = null, page = 1, pageSize = 9999 } = {}) {
    let rows = (this.db[entity] || []).slice();
    if (q) {
      const needle = String(q).toLowerCase();
      rows = rows.filter(r => Object.values(r).some(v => v != null && typeof v !== 'object' && String(v).toLowerCase().includes(needle)));
    }
    Object.entries(filters || {}).forEach(([k, v]) => {
      if (v === '' || v === undefined || v === null || v === '全部') return;
      rows = rows.filter(r => String(r[k]) === String(v) || (Array.isArray(r[k]) && r[k].includes(v)));
    });
    if (sort && sort.key) {
      rows.sort((a, b) => {
        const av = a[sort.key], bv = b[sort.key];
        const r = (typeof av === 'number' && typeof bv === 'number') ? av - bv : String(av ?? '').localeCompare(String(bv ?? ''), 'zh');
        return sort.dir === 'desc' ? -r : r;
      });
    }
    const total = rows.length;
    const start = (Math.max(1, page) - 1) * pageSize;
    return { rows: rows.slice(start, start + pageSize), total, page, pageSize };
  }

  all(entity) { return (this.db[entity] || []).slice(); }
  get(entity, id) { return (this.db[entity] || []).find(r => r.id === id) || null; }
  count(entity, filters) { return this.list(entity, { filters, pageSize: 1 }).total; }
  sum(entity, key, filters = {}) { return this.list(entity, { filters, pageSize: 99999 }).rows.reduce((s, r) => s + (Number(r[key]) || 0), 0); }

  create(entity, data) {
    const row = { id: uid(entity.slice(0, 2)), createdAt: nowISO(), updatedAt: nowISO(), ...data };
    this.db[entity].unshift(row);
    this.audit('新增', `${entity}：${row.name || row.title || row.id}`);
    this.persist();
    return row;
  }

  update(entity, id, patch) {
    const i = (this.db[entity] || []).findIndex(r => r.id === id);
    if (i < 0) throw new Error('记录不存在：' + id);
    this.db[entity][i] = { ...this.db[entity][i], ...patch, updatedAt: nowISO() };
    this.persist();
    return this.db[entity][i];
  }

  remove(entity, id) {
    const arr = this.db[entity] || [];
    const i = arr.findIndex(r => r.id === id);
    if (i < 0) return false;
    const [row] = arr.splice(i, 1);
    this.audit('删除', `${entity}：${row.name || row.title || id}`);
    this.persist();
    return true;
  }

  /* ==================== 业务字典 / 关联 ==================== */
  userName(name) { return String(name || '').replace(/\/.*$/, ''); }
  currentUser() {
    const u = store.user || {};
    return { name: this.userName(u.name || '陈一凡'), loginId: u.loginId || 'admin', dept: u.dept || '数字化管理部', role: u.role || '系统管理员' };
  }
  customerName(id) { return (this.get('customers', id) || {}).name || '--'; }
  customer(id) { return this.get('customers', id); }
  userOptions() { return USERS.map(u => u.name); }
  deptUsers(dept) { return USERS.filter(u => u.dept === dept); }
  relatedOptions(entity, labelKey = 'name') { return (this.db[entity] || []).map(r => ({ value: r.id, label: r[labelKey] || r.name || r.title })); }
  nextCode(prefix, seqKey) {
    const seq = (this.db.meta.counters[seqKey] = (this.db.meta.counters[seqKey] || 0) + 1);
    const d = new Date();
    return `${prefix}${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(seq).padStart(4, '0')}`;
  }

  /* ==================== 权限 ==================== */
  can(perm) {
    const role = (store.user && store.user.role) || '系统管理员';
    const perms = ROLE_PERMISSIONS[role] || [];
    if (perms.includes('*')) return true;
    if (perms.includes(perm)) return true;
    const base = perm.split('.')[0];
    return perms.includes(base) || perms.includes(perm + '.view') || perms.includes(base + '.view');
  }
  canModule(perm) {
    const role = (store.user && store.user.role) || '系统管理员';
    const perms = ROLE_PERMISSIONS[role] || [];
    if (perms.includes('*') || perms.includes(perm)) return true;
    const base = String(perm).split('.')[0];
    return perms.includes(base);
  }
  setRole(role) {
    if (!ROLE_PERMISSIONS[role]) throw new Error('未知角色');
    if (store.user) { store.user.role = role; store.save(); }
    this.audit('权限', '切换演示角色为：' + role);
    this.persist();
  }
  roles() { return Object.keys(ROLE_PERMISSIONS); }
  rolePermissions(role) { return clone(ROLE_PERMISSIONS[role] || []); }
  setRolePermissions(role, perms) { ROLE_PERMISSIONS[role] = clone(perms); this.audit('权限', '更新角色权限：' + role); this.persist(); }
  permissionLabels() { return PERMISSION_LABELS; }

  /* ==================== 通知 / 审计 ==================== */
  notify({ type = '系统', title = '', detail = '', link = '', to = null }) {
    const n = { id: uid('N'), type, title, detail, link, to: to || this.currentUser().name, time: fmtTime(), read: false };
    this.db.notices.unshift(n);
    if (this.db.notices.length > 300) this.db.notices.length = 300;
    this.persist();
    return n;
  }
  markNoticeRead(id) { const n = this.db.notices.find(x => x.id === id); if (n) n.read = true; this.persist(); }
  markAllNoticesRead() { this.db.notices.filter(n => n.to === this.currentUser().name).forEach(n => n.read = true); this.persist(); }
  myNotices() { const me = this.currentUser().name; return this.db.notices.filter(n => !n.to || n.to === me); }
  unreadCount() { return this.myNotices().filter(n => !n.read).length; }
  audit(action, detail = '') {
    const u = this.currentUser();
    this.db.audit.unshift({ id: uid('A'), time: fmtTime(), user: u.name, role: u.role, action, detail, ip: '10.18.' + (10 + (u.name.length % 200)) + '.1' });
    if (this.db.audit.length > 500) this.db.audit.length = 500;
  }

  /* ==================== 流程引擎 ==================== */
  get flowDefs() { return this.db.workflow.defs; }
  flowDef(key) { return this.flowDefs.find(f => f.key === key || f.name === key); }

  buildFlowDefs() {
    return [...FLOW_TEMPLATES, ...EXTRA_FLOWS.map(f => ({ ...f, fields: DEFAULT_FLOW_FIELDS }))].map(t => {
      const nodes = [{ id: 'start', name: '发起申请', type: 'start' }];
      (FLOW_CATEGORY_NODES[t.category] || FLOW_CATEGORY_NODES['行政审批']).forEach((n, i) => {
        nodes.push({ id: 'n' + (i + 1), name: n.name, type: 'approve', mode: n.mode || 'or', assignee: n.assignee, condition: n.condition || null });
      });
      nodes.push({ id: 'end', name: '流程归档', type: 'end' });
      return { key: t.id, name: t.name, category: t.category, icon: t.icon, owner: t.owner, nodes, fields: t.fields || DEFAULT_FLOW_FIELDS, version: 1, published: true };
    });
  }

  resolveNodeAssignees(node, initiator) {
    if (!node.assignee) return [pickUser().name];
    const desc = { ...node.assignee };
    if (desc.dept === '发起人部门') desc.dept = initiator.dept;
    if (desc.user) return [desc.user];
    if (desc.role === '系统管理员') return USERS.filter(u => u.role === '系统管理员').map(u => u.name);
    const u = pickUser(desc);
    return [u.name];
  }

  startFlow(flowKey, payload = {}) {
    const def = this.flowDef(flowKey) || this.flowDefs[0];
    const initiator = this.currentUser();
    const amount = Number(payload.amount) || 0;
    const nodes = def.nodes.map(n => ({ ...clone(n) }));
    nodes.forEach(n => { if (n.type === 'approve') n.assignees = this.resolveNodeAssignees(n, initiator); });
    const inst = {
      id: uid('WF'), code: 'WF' + Date.now().toString(36).toUpperCase(), flowKey: def.key, flowName: def.name,
      category: def.category, title: payload.title || def.name, form: payload.form || {}, amount,
      related: payload.related || null, initiator: initiator.name, initiatorDept: initiator.dept,
      status: 'running', currentNode: 0, nodes, history: [{ time: fmtTime(), node: '发起申请', user: initiator.name, action: '提交', opinion: payload.opinion || '发起流程申请' }],
      startedAt: nowISO(), updatedAt: nowISO(), completedAt: null
    };
    this.db.workflow.instances.unshift(inst);
    this.activateNode(inst, 1);
    this.audit('流程', `发起「${inst.title}」`);
    this.persist();
    return inst;
  }

  activateNode(inst, startIdx) {
    for (let i = startIdx; i < inst.nodes.length; i++) {
      const node = inst.nodes[i];
      if (node.type === 'end') { this.completeInstance(inst); return; }
      if (node.type === 'approve') {
        if (node.condition && node.condition.minAmount && inst.amount < node.condition.minAmount) continue;
        inst.currentNode = i;
        inst.currentNodeName = node.name;
        inst.status = 'running';
        const tasks = (node.assignees || ['陈一凡']).map(name => ({
          id: uid('T'), instanceId: inst.id, nodeId: node.id, nodeName: node.name, title: inst.title, category: inst.category,
          initiator: inst.initiator, assignee: name, mode: node.mode || 'or', status: 'pending',
          createdAt: nowISO(), dueAt: new Date(Date.now() + 8 * 3600 * 1000).toISOString()
        }));
        this.db.workflow.tasks.unshift(...tasks);
        tasks.forEach(t => { if (t.assignee !== this.currentUser().name) this.notify({ type: '待办', title: `待审批：${inst.title}`, detail: `${node.name} · 发起人 ${inst.initiator}`, link: '/workflow', to: t.assignee }); });
        return;
      }
    }
    this.completeInstance(inst);
  }

  nodeTasks(instId, nodeId) { return this.db.workflow.tasks.filter(t => t.instanceId === instId && t.nodeId === nodeId); }

  approveTask(taskId, opinion = '同意') {
    const task = this.db.workflow.tasks.find(t => t.id === taskId);
    if (!task || task.status !== 'pending') throw new Error('任务不存在或已处理');
    const inst = this.db.workflow.instances.find(i => i.id === task.instanceId);
    if (!inst) throw new Error('流程实例不存在');
    task.status = 'done'; task.action = '同意'; task.opinion = opinion; task.doneAt = nowISO();
    inst.history.push({ time: fmtTime(), node: task.nodeName, user: this.currentUser().name, action: '同意', opinion });
    const nodeTasks = this.nodeTasks(inst.id, task.nodeId);
    const pending = nodeTasks.filter(t => t.status === 'pending');
    if (task.mode === 'all' && pending.length) { inst.updatedAt = nowISO(); this.persist(); return { inst, nodeDone: false }; }
    nodeTasks.filter(t => t.status === 'pending').forEach(t => { t.status = 'skipped'; });
    const idx = inst.nodes.findIndex(n => n.id === task.nodeId);
    this.activateNode(inst, idx + 1);
    inst.updatedAt = nowISO();
    this.notify({ type: '审批', title: `审批通过：${inst.title}`, detail: `${task.nodeName} · ${this.currentUser().name}`, link: '/workflow' });
    this.audit('审批', `同意「${inst.title}」-${task.nodeName}`);
    this.persist();
    return { inst, nodeDone: true };
  }

  rejectTask(taskId, opinion = '驳回') {
    const task = this.db.workflow.tasks.find(t => t.id === taskId);
    if (!task || task.status !== 'pending') throw new Error('任务不存在或已处理');
    const inst = this.db.workflow.instances.find(i => i.id === task.instanceId);
    task.status = 'done'; task.action = '驳回'; task.opinion = opinion; task.doneAt = nowISO();
    this.db.workflow.tasks.filter(t => t.instanceId === inst.id && t.status === 'pending').forEach(t => { t.status = 'skipped'; });
    inst.status = 'rejected'; inst.completedAt = nowISO(); inst.updatedAt = nowISO();
    inst.history.push({ time: fmtTime(), node: task.nodeName, user: this.currentUser().name, action: '驳回', opinion });
    this.notify({ type: '审批', title: `流程被驳回：${inst.title}`, detail: opinion, link: '/workflow', to: inst.initiator });
    this.audit('审批', `驳回「${inst.title}」-${task.nodeName}`);
    this.runHook(inst);
    this.persist();
    return inst;
  }

  transferTask(taskId, toUser, opinion = '转办') {
    const task = this.db.workflow.tasks.find(t => t.id === taskId);
    if (!task || task.status !== 'pending') throw new Error('任务不存在或已处理');
    const from = task.assignee;
    task.assignee = toUser;
    this.notify({ type: '待办', title: `转办待办：${task.title}`, detail: `${from} 将任务转办给您`, link: '/workflow', to: toUser });
    const inst = this.db.workflow.instances.find(i => i.id === task.instanceId);
    if (inst) inst.history.push({ time: fmtTime(), node: task.nodeName, user: from, action: '转办', opinion: `转办给 ${toUser}` });
    this.audit('流程', `转办「${task.title}」给 ${toUser}`);
    this.persist();
    return task;
  }

  addSignTask(taskId, user, opinion = '加签') {
    const task = this.db.workflow.tasks.find(t => t.id === taskId);
    if (!task) throw new Error('任务不存在');
    const extra = { ...task, id: uid('T'), assignee: user, status: 'pending', createdAt: nowISO(), addSign: true };
    this.db.workflow.tasks.unshift(extra);
    const inst = this.db.workflow.instances.find(i => i.id === task.instanceId);
    if (inst) inst.history.push({ time: fmtTime(), node: task.nodeName, user: this.currentUser().name, action: '加签', opinion: `加签 ${user}` });
    this.notify({ type: '待办', title: `加签待办：${task.title}`, detail: `${this.currentUser().name} 邀请您加签`, link: '/workflow', to: user });
    this.audit('流程', `加签「${task.title}」-${user}`);
    this.persist();
    return extra;
  }

  withdrawInstance(instanceId) {
    const inst = this.db.workflow.instances.find(i => i.id === instanceId);
    if (!inst) throw new Error('流程不存在');
    if (inst.initiator !== this.currentUser().name && !this.can('*')) throw new Error('只有发起人可以撤回');
    if (inst.status !== 'running') throw new Error('当前流程不可撤回');
    inst.status = 'withdrawn'; inst.updatedAt = nowISO(); inst.completedAt = nowISO();
    this.db.workflow.tasks.filter(t => t.instanceId === inst.id && t.status === 'pending').forEach(t => { t.status = 'skipped'; });
    inst.history.push({ time: fmtTime(), node: '撤回', user: this.currentUser().name, action: '撤回', opinion: '发起人撤回流程' });
    this.audit('流程', `撤回「${inst.title}」`);
    this.persist();
    return inst;
  }

  completeInstance(inst) {
    inst.status = 'approved'; inst.currentNodeName = '流程归档'; inst.completedAt = nowISO(); inst.updatedAt = nowISO();
    inst.history.push({ time: fmtTime(), node: '流程归档', user: '系统', action: '完成', opinion: '流程正常结束' });
    this.notify({ type: '审批', title: `流程已办结：${inst.title}`, detail: '全部审批节点已通过', link: '/workflow', to: inst.initiator });
    this.runHook(inst);
  }

  onFlowComplete(flowKey, fn) {
    if (!this.hooks[flowKey]) this.hooks[flowKey] = [];
    this.hooks[flowKey].push(fn);
  }

  runHook(inst) {
    (this.hooks[inst.flowKey] || []).forEach(fn => { try { fn(inst, this); } catch (e) { console.error('[flow hook]', e); } });
    if (this.hooks['*']) this.hooks['*'].forEach(fn => { try { fn(inst, this); } catch (e) { } });
    this.audit('流程', `「${inst.title}」${inst.status === 'approved' ? '办结' : inst.status === 'rejected' ? '驳回' : inst.status}`);
  }

  myTasks(scope = 'todo') {
    const me = this.currentUser().name;
    const tasks = this.db.workflow.tasks;
    if (scope === 'todo') return tasks.filter(t => t.assignee === me && t.status === 'pending');
    if (scope === 'done') return tasks.filter(t => t.assignee === me && t.status === 'done').slice(0, 200);
    if (scope === 'skipped') return tasks.filter(t => t.assignee === me && t.status === 'skipped').slice(0, 100);
    return tasks;
  }

  myInstances() {
    const me = this.currentUser().name;
    return this.db.workflow.instances.filter(i => i.initiator === me);
  }

  instance(id) { return this.db.workflow.instances.find(i => i.id === id); }
  instances({ status = '', category = '', q = '', page = 1, pageSize = 10 } = {}) {
    let rows = this.db.workflow.instances.slice();
    if (status) rows = rows.filter(r => r.status === status);
    if (category) rows = rows.filter(r => r.category === category);
    if (q) rows = rows.filter(r => (r.title + r.code + r.initiator).toLowerCase().includes(q.toLowerCase()));
    const total = rows.length; const start = (page - 1) * pageSize;
    return { rows: rows.slice(start, start + pageSize), total };
  }

  flowStats() {
    const insts = this.db.workflow.instances;
    const done = insts.filter(i => i.completedAt);
    const avgH = done.length ? done.reduce((s, i) => s + (new Date(i.completedAt) - new Date(i.startedAt)) / 3600000, 0) / done.length : 0;
    return { total: insts.length, running: insts.filter(i => i.status === 'running').length, approved: insts.filter(i => i.status === 'approved').length, rejected: insts.filter(i => i.status === 'rejected').length, withdrawn: insts.filter(i => i.status === 'withdrawn').length, avgHours: +avgH.toFixed(1), tasks: this.db.workflow.tasks.length, pending: this.db.workflow.tasks.filter(t => t.status === 'pending').length };
  }

  /* ==================== 统计（工作台/门户/报表共用） ==================== */
  stats() {
    const me = this.currentUser().name;
    const customers = this.db.customers.filter(c => c.manager === me || c.contact === me);
    const opps = this.db.opportunities.filter(o => o.owner === me);
    const contracts = this.db.contracts;
    const projects = this.db.projects;
    const myContracts = contracts.filter(c => c.owner === me);
    const myProjects = projects.filter(p => p.manager === me);
    return {
      myCustomers: customers.length, myOpportunities: opps.length, myContracts: myContracts.length, myProjects: myProjects.length,
      contractAmount: +(this.sum('contracts', 'amount') / 10000).toFixed(2),
      receivedAmount: +(this.db.contracts.reduce((s, c) => s + (c.received || 0), 0) / 10000).toFixed(2),
      purchaseAmount: +(this.db.purchaseOrders.reduce((s, o) => s + (o.amount || 0), 0) / 10000).toFixed(2),
      totalCustomers: this.db.customers.length, totalContracts: contracts.length, totalProjects: projects.length,
      todos: this.myTasks('todo').length, unread: this.unreadCount(),
      runningFlows: this.db.workflow.instances.filter(i => i.status === 'running').length,
      pendingAmount: this.db.workflow.instances.filter(i => i.status === 'running').reduce((s, i) => s + (i.amount || 0), 0)
    };
  }

  searchAll(q) {
    const kw = String(q || '').trim().toLowerCase();
    const hit = (s) => !kw || String(s).toLowerCase().includes(kw);
    const groups = [];
    const map = [
      ['customers', '客户', 'users', (r) => r.name, (r) => `${r.level || ''}类客户 · ${r.status || ''} · 客户经理 ${r.manager || ''}`, '/crm/customers'],
      ['opportunities', '商机', 'target', (r) => r.name, (r) => `${r.stage} · ${r.amount} 元 · 负责人 ${r.owner}`, '/crm/opportunities'],
      ['quotes', '报价单', 'file-text', (r) => r.name || r.code, (r) => `${r.status} · ${r.amount} 元`, '/crm/quotes'],
      ['contracts', '合同', 'file-pen-line', (r) => r.name, (r) => `${r.code} · ${r.status} · ${r.amount} 元`, '/contracts'],
      ['projects', '项目', 'folder-kanban', (r) => r.name, (r) => `${r.stage} · 进度 ${r.progress}%`, '/projects'],
      ['suppliers', '供应商', 'factory', (r) => r.name, (r) => `${r.type} · ${r.status}`, '/suppliers'],
      ['tickets', '服务工单', 'headset', (r) => r.title, (r) => `${r.status} · ${r.customerName || ''}`, '/service/tickets'],
      ['expenseClaims', '费用报销', 'receipt', (r) => r.title, (r) => `${r.status} · ${r.amount} 元`, '/finance/center?tab=expense'],
      ['knowledgeDocs', '知识文档', 'book-open', (r) => r.title, (r) => `${r.category} · ${r.author}`, '/knowledge'],
      ['users', '人员', 'user', (r) => r.name, (r) => `${r.dept} · ${r.post}`, '/platform/org'],
      ['workflow', '流程', 'git-branch', (r) => r.title, (r) => `${r.flowName} · ${r.status}`, '/workflow']
    ];
    map.forEach(([entity, title, icon, label, sub, route]) => {
      let rows = [];
      if (entity === 'workflow') rows = this.db.workflow.instances.filter(r => hit(r.title) || hit(r.code));
      else if (entity === 'users') rows = USERS.filter(r => hit(r.name) || hit(r.dept));
      else rows = (this.db[entity] || []).filter(r => hit(label(r)) || hit(JSON.stringify(r))).slice(0, 8);
      const items = rows.slice(0, 6).map(r => ({ title: label(r), sub: sub(r), route, id: r.id }));
      if (items.length) groups.push({ key: entity, title, icon, items });
    });
    return groups;
  }

  /* ==================== 低代码运行时：表单 / 流程定义 / 门户 / 建模 ==================== */
  formDefs() { return this.db.forms || (this.db.forms = []); }
  formDef(key) { return this.formDefs().find(f => f.key === key || f.id === key); }
  saveFormDef(def) {
    def.id = def.id || uid('form');
    def.updatedAt = nowISO();
    const i = this.formDefs().findIndex(f => f.id === def.id || (def.key && f.key === def.key));
    if (i >= 0) this.formDefs()[i] = { ...this.formDefs()[i], ...def };
    else this.formDefs().unshift(def);
    this.audit('低代码', '保存表单定义：' + (def.name || def.id));
    this.persist();
    return def;
  }
  removeFormDef(id) { const arr = this.formDefs(); const i = arr.findIndex(f => f.id === id); if (i >= 0) arr.splice(i, 1); this.persist(); }
  saveFlowDef(def) {
    def.version = (def.version || 0) + (def.id ? 0 : 1);
    def.updatedAt = nowISO();
    const i = this.flowDefs.findIndex(f => f.key === def.key);
    const row = { ...def, key: def.key || uid('flow'), id: def.key };
    if (i >= 0) this.flowDefs[i] = { ...this.flowDefs[i], ...row };
    else this.flowDefs.unshift(row);
    this.audit('低代码', '发布流程定义：' + (def.name || def.key));
    this.persist();
    return row;
  }
  removeFlowDef(key) { const i = this.flowDefs.findIndex(f => f.key === key); if (i >= 0) this.flowDefs.splice(i, 1); this.persist(); }

  portalConfig() { return this.db.portalConfig; }
  savePortalConfig(cfg) { this.db.portalConfig = { ...cfg, updatedAt: nowISO() }; this.audit('低代码', '保存门户配置：' + (cfg.name || '')); this.persist(); return this.db.portalConfig; }
  clearPortalConfig() { this.db.portalConfig = null; this.persist(); }

  modelApps() { return this.db.modelApps || (this.db.modelApps = []); }
  modelApp(id) { return this.modelApps().find(a => a.id === id || a.code === id); }
  saveModelApp(app) {
    app.id = app.id || uid('app');
    app.updatedAt = nowISO();
    const i = this.modelApps().findIndex(a => a.id === app.id);
    if (i >= 0) this.modelApps()[i] = { ...this.modelApps()[i], ...app };
    else this.modelApps().unshift(app);
    this.audit('低代码', '保存数据模型：' + (app.name || app.id));
    this.persist();
    return app;
  }
  modelRecords(appId, tableId) { return (this.db.modelRecords || []).filter(r => r.appId === appId && r.tableId === tableId); }
  addModelRecord(appId, tableId, data) {
    const rec = { id: uid('rec'), appId, tableId, createdAt: nowISO(), updatedAt: nowISO(), ...data };
    this.db.modelRecords.unshift(rec);
    this.audit('低代码', `新增应用数据：${appId}/${tableId}`);
    this.persist();
    return rec;
  }
  updateModelRecord(id, data) {
    const r = this.db.modelRecords.find(x => x.id === id);
    if (!r) throw new Error('记录不存在');
    Object.assign(r, data, { updatedAt: nowISO() });
    this.persist();
    return r;
  }
  removeModelRecord(id) { const i = this.db.modelRecords.findIndex(x => x.id === id); if (i >= 0) this.db.modelRecords.splice(i, 1); this.persist(); }

  /* ==================== 兼容旧 API（供原有页面平滑过渡） ==================== */
  // 旧页面数据源（只读）：新页面应使用 list/get
  legacy(entity) { return (this.db[entity] || []).slice(); }

  /* ==================== 数据种子 ==================== */
  seedOnce(tag, fn) {
    if (this.seeded.has(tag)) return;
    if (!this.db.meta.seeds) this.db.meta.seeds = [];
    if (this.db.meta.seeds.includes(tag)) { this.seeded.add(tag); return; }
    this.seeded.add(tag);
    this.db.meta.seeds.push(tag);
    fn(this);
    this.persist();
  }

  buildSeed() {
    const counters = { quote: 0, contract: 0, purchase: 0, expense: 0, ticket: 0 };
    const users = USERS.map(u => ({ ...u }));
    const departments = DEPARTMENTS.map(d => ({ ...d }));
    const now = new Date();
    const day = (offset) => { const d = new Date(now.getTime() + offset * 86400000); return d.toISOString().slice(0, 10); };

    // 客户 + 联系人
    const customers = CUSTOMERS.map((c, i) => ({
      ...c,
      id: c.id, owner: c.manager, health: 60 + ((i * 7) % 38), lastFollowAt: c.lastContact || day(-i - 1),
      status: c.success ? '合作中' : (c.status === '紧跟' ? '跟进中' : '潜在客户'),
      contacts: [
        { id: 'ct' + i + 'a', name: c.contact, title: i % 2 ? '信息中心主任' : '商务经理', phone: c.phone, email: c.email, primary: true },
        { id: 'ct' + i + 'b', name: ['赵强', '刘敏', '周涛', '吴倩'][i % 4], title: '项目负责人', phone: '138****' + (1000 + i), email: `contact${i}@demo.com`, primary: false }
      ],
      tags: [c.industry, c.level === 'A' ? '重点客户' : '成长客户']
    }));

    // 商机
    const stages = ['初步接触', '需求确认', '方案报价', '商务谈判', '赢单', '输单'];
    const opportunities = customers.slice(0, 12).map((c, i) => {
      const stage = stages[i % 5];
      const amount = [1280000, 2860000, 468000, 724000, 3520000, 1960000, 580000, 880000, 1450000, 920000, 2400000, 1650000][i];
      return {
        id: 'op' + String(i + 1).padStart(3, '0'), code: 'OPP2026' + String(i + 1).padStart(4, '0'),
        name: c.short + '数字化' + ['协同平台', '智慧工地', '供应链', 'BIM 平台', '合同管理'][i % 5] + '商机',
        customerId: c.id, customerName: c.name, stage, amount, probability: [10, 30, 50, 70, 100, 0][stages.indexOf(stage)],
        expectedClose: day(15 + i * 7), owner: c.manager, source: ['市场活动', '客户转介绍', '主动来电', 'RPA抓取'][i % 4],
        requirement: '客户希望建设覆盖项目全生命周期的数字化管理平台，重点包含合同、成本、进度与移动审批。',
        competitors: i % 2 ? '广联达' : '用友', createdAt: day(-60 + i * 3), lastActivity: day(-i), contacts: [c.contact], activities: [
          { time: day(-10 - i), type: '电话联系', content: '沟通项目背景与预算范围', user: c.manager },
          { time: day(-4 - i), type: '上门拜访', content: '汇报解决方案与案例，确认下一阶段计划', user: c.manager }
        ]
      };
    });

    // 报价单
    const quotes = opportunities.slice(0, 6).map((o, i) => {
      const base = o.amount;
      return {
        id: 'qt' + String(i + 1).padStart(3, '0'), code: 'BJ2026' + String(i + 1).padStart(4, '0'),
        name: o.name.replace('商机', '报价单'), customerId: o.customerId, customerName: o.customerName,
        opportunityId: o.id, amount: base, status: ['审批中', '已通过', '已通过', '草稿', '已转合同', '审批中'][i],
        owner: o.owner, createdAt: day(-30 + i * 2), validUntil: day(20 + i * 3),
        items: [
          { name: '平台软件许可', spec: '企业版（500 用户）', qty: 1, price: Math.round(base * 0.45), amount: Math.round(base * 0.45) },
          { name: '实施服务', spec: '需求调研+配置+上线', qty: 1, price: Math.round(base * 0.35), amount: Math.round(base * 0.35) },
          { name: '运维服务', spec: '一年期', qty: 1, price: Math.round(base * 0.2), amount: Math.round(base * 0.2) }
        ],
        discount: 0, taxRate: 6, remark: '报价有效期 30 天，含税总价。'
      };
    });

    // 合同（保留 db 数据 + 增强）
    const contracts = CONTRACTS.map((c, i) => {
      const customer = customers.find(x => x.name === c.customer) || customers[i % customers.length];
      const project = PROJECTS.slice(0, 8).find(p => p.name.includes(customer.short) || p.customer === c.customer) || PROJECTS[i % PROJECTS.length];
      const total = c.amount;
      const plan = [0.3, 0.4, 0.3].map((r, j) => ({ id: 'pp' + i + j, name: `第${j + 1}期款`, ratio: r, amount: Math.round(total * r), dueDate: day(30 + j * 60), received: j === 0 ? Math.round(total * r) : 0, status: j === 0 ? '已收款' : '待收款' }));
      return {
        ...c, id: c.id, customerId: customer.id, customerName: customer.name, projectId: project.id, projectName: project.name,
        status: c.status === '履约中' ? '执行中' : c.status, title: c.name, signer: c.manager, owner: c.manager,
        paymentPlan: plan, changes: i % 3 === 0 ? [{ id: 'ch' + i, title: '补充协议', amount: 28600, date: day(-20), reason: '范围扩容', status: '审批中' }] : [],
        files: [{ name: c.name + '.pdf', size: '2.4 MB', uploadAt: c.signDate }, { name: '合同审批单.pdf', size: '860 KB', uploadAt: c.signDate }],
        riskLevel: i % 4 === 0 ? '中风险' : '低风险', riskItems: i % 4 === 0 ? [{ title: '收款时间点逾期', level: '中风险', status: '跟进中' }] : [],
        createdAt: c.signDate + 'T09:00:00.000Z', remark: '按里程碑付款，履约保证金 5%。'
      };
    });

    // 项目（保留 db 数据 + 里程碑/任务/成员/工时）
    const projects = PROJECTS.map((p, i) => {
      const start = '2026-01-10';
      const milestones = ['需求调研', '方案设计', '开发配置', '上线试运行', '验收交付'].map((m, j) => ({
        id: 'ms' + i + j, name: m, planDate: day(-90 + j * 40 + i * 5), status: p.progress > (j + 1) * 20 ? '已完成' : (j === 0 ? '进行中' : '未开始'), owner: p.manager
      }));
      const tasks = [
        { name: '完成需求调研报告', status: p.progress > 10 ? '已完成' : '进行中', owner: p.manager, due: day(-30 + i), priority: '高' },
        { name: '输出总体方案设计', status: p.progress > 30 ? '已完成' : '进行中', owner: '韩思远', due: day(-10 + i), priority: '高' },
        { name: '核心流程配置', status: p.progress > 50 ? '已完成' : (p.progress > 20 ? '进行中' : '未开始'), owner: '许博文', due: day(10 + i), priority: '中' },
        { name: '数据迁移与联调', status: p.progress > 70 ? '已完成' : (p.progress > 40 ? '进行中' : '未开始'), owner: '林俊豪', due: day(25 + i), priority: '中' },
        { name: '用户培训与上线', status: p.progress > 90 ? '已完成' : '未开始', owner: p.manager, due: day(45 + i), priority: '低' }
      ];
      return {
        ...p, id: p.id, customerId: (customers.find(x => x.name === p.customer) || customers[i % 12]).id,
        manager: p.manager, members: [p.manager, '韩思远', '许博文', '林俊豪'].slice(0, 3 + (i % 2)),
        milestones, tasks, start, end: day(120 + i * 10), budget: Math.round(p.amount * 0.65), cost: Math.round(p.amount * 0.3 * (p.progress / 100)),
        changes: i % 3 === 0 ? [{ id: 'pc' + i, title: '需求变更单', reason: '新增移动端审批场景', impactDays: 10, status: '审批中', date: day(-8) }] : [],
        acceptance: p.progress >= 90 ? { status: '已验收', date: day(-15), files: ['项目验收报告.pdf'] } : { status: '待验收', date: null, files: [] },
        timesheets: Array.from({ length: 6 }).map((_, j) => ({ id: 'ts' + i + j, user: [p.manager, '韩思远', '许博文'][j % 3], date: day(-j - 1), hours: 6 + (j % 4), work: '项目实施与沟通' }))
      };
    });

    // 采购 / 供应商
    const suppliers = SUPPLIERS.map((s, i) => ({
      ...s, id: s.id, status: '合格', level: s.level || (i < 3 ? 'A' : 'B'),
      contact: s.contact || '李经理', email: `supplier${i + 1}@demo.com`, address: ['深圳市南山区科技园', '济南市高新区', '北京市海淀区', '杭州市余杭区'][i % 4],
      qualifications: [{ name: '营业执照', status: '有效' }, { name: 'ISO9001', status: '有效' }, { name: '信息安全认证', status: i % 2 ? '有效' : '待更新' }],
      ratings: { quality: 85 + i, delivery: 80 + i, service: 82 + i, price: 78 + i, total: 82 + i },
      contactRecords: [{ time: day(-12 + i), user: '苏婉清', content: '确认年度框架协议价格' }]
    }));
    const purchaseRequests = Array.from({ length: 8 }).map((_, i) => {
      const p = projects[i % projects.length];
      const items = [{ name: ['服务器', 'BIM 软件许可', '智慧工地硬件', '云资源', '网络设备'][i % 5], qty: 1 + (i % 3), price: [28600, 58000, 12800, 96000, 4600][i % 5] }];
      const amount = items.reduce((s, x) => s + x.qty * x.price, 0);
      return { id: 'pr' + String(i + 1).padStart(3, '0'), code: 'CG' + (20260001 + i), title: items[0].name + '采购申请', type: ['采购需求', '采购申请'][i % 2], projectId: p.id, projectName: p.name, applicant: ['苏婉清', '冯建华', '陈一凡'][i % 3], dept: '采购管理部', amount, status: ['审批中', '已通过', '已转订单', '草稿'][i % 4], createdAt: day(-40 + i * 3), deadline: day(-10 + i * 5), items, supplierId: suppliers[i % suppliers.length].id, remark: '项目交付急需，请优先安排。' };
    });
    // 口径修正：采购需求不流转为订单；待开票发票不写开票日期；车辆预约补起止时间
    purchaseRequests.forEach((r, i) => { if (r.type === '采购需求') r.status = ['草稿', '审批中'][i % 2]; });
    const purchaseOrders = purchaseRequests.filter(r => r.status === '已通过' || r.status === '已转订单').map((r, i) => ({
      id: 'po' + String(i + 1).padStart(3, '0'), code: 'CGDD' + (20260001 + i), requestId: r.id, title: r.title.replace('采购申请', '采购订单'),
      supplierId: r.supplierId, supplierName: (suppliers.find(s => s.id === r.supplierId) || suppliers[0]).name,
      projectId: r.projectId, projectName: r.projectName, amount: r.amount, status: ['执行中', '已收货', '已付款'][i % 3],
      orderDate: day(-20 + i * 3), deliveryDate: day(-5 + i * 5), received: i % 3 !== 0, paid: i % 3 === 2,
      items: r.items, buyer: '苏婉清', createdAt: day(-20 + i * 3)
    }));

    // 财务：报销 / 发票 / 收付款 / 预算
    const expenseClaims = Array.from({ length: 10 }).map((_, i) => {
      const types = ['差旅费', '业务招待费', '办公用品', '培训费', '市场活动'];
      const type = types[i % 5];
      const amount = [3200, 37800, 4680, 8600, 12800][i % 5];
      return {
        id: 'ex' + String(i + 1).padStart(3, '0'), code: 'BX2026' + String(i + 1).padStart(4, '0'), title: type + '报销-' + ['中建三局客户拜访', '中建八局方案汇报', '办公用品采购', 'AI 培训', '数字建造峰会'][i % 5],
        type, applicant: ['陈一凡', '林俊豪', '曹振宇', '邓雨欣', '冯建华'][i % 5], dept: ['数字化管理部', '市场营销部', '客户服务部', '市场营销部', '采购管理部'][i % 5],
        amount, status: ['审批中', '已通过', '已付款', '草稿', '已驳回'][i % 5], createdAt: day(-35 + i * 2),
        budgetId: 'bd' + (i % 6), items: [{ name: type === '差旅费' ? '交通与住宿' : type, spec: '', qty: 1, price: amount, amount }],
        invoices: [{ code: 'FP' + (20260001 + i), amount, type: '增值税专用发票', status: '已验真' }],
        approver: '高远志', paidAt: i % 5 === 2 ? day(-3) : null, remark: '按公司费用管理办法执行。'
      };
    });
    const budgets = DEPARTMENTS.slice(1, 9).map((d, i) => ({
      id: 'bd' + i, dept: d.name, year: 2026, total: [60000, 180000, 120000, 240000, 360000, 180000, 96000, 120000][i],
      used: [41760, 87480, 54360, 152800, 184600, 92432, 52700, 68420][i], frozen: [200, 0, 241, 0, 1200, 0, 300, 0][i],
      owner: d.leader || '高远志', updatedAt: day(-2)
    }));
    const invoices = contracts.slice(0, 8).map((c, i) => ({
      id: 'inv' + String(i + 1).padStart(3, '0'), code: 'FP2026' + String(i + 1).padStart(4, '0'), contractId: c.id, contractName: c.name,
      customerId: c.customerId, customerName: c.customerName, amount: Math.round(c.amount * [0.3, 0.5, 0.2][i % 3]),
      type: i % 2 ? '增值税专用发票' : '电子发票', status: ['已开票', '已验真', '待开票'][i % 3],
      issueDate: i % 3 === 2 ? null : day(-30 + i * 4), taxRate: 6
    }));
    const payments = [
      ...contracts.slice(0, 5).map((c, i) => ({ id: 'pay' + i, code: 'SK2026' + String(i + 1).padStart(4, '0'), type: '收款', contractId: c.id, contractName: c.name, customerId: c.customerId, customerName: c.customerName, amount: Math.round(c.amount * 0.3), date: day(-20 + i * 3), status: '已到账', method: '银行转账' })),
      ...purchaseOrders.slice(0, 3).map((o, i) => ({ id: 'payf' + i, code: 'FK2026' + String(i + 1).padStart(4, '0'), type: '付款', purchaseOrderId: o.id, contractName: o.title, supplierName: o.supplierName, amount: Math.round(o.amount * 0.5), date: day(-15 + i * 4), status: i === 0 ? '待支付' : '已支付', method: '银行转账' }))
    ];

    // 客服工单
    const tickets = Array.from({ length: 10 }).map((_, i) => {
      const c = customers[i % customers.length];
      return {
        id: 'tk' + String(i + 1).padStart(3, '0'), code: 'GD2026' + String(i + 1).padStart(4, '0'),
        title: ['系统登录异常', '流程审批卡顿', '报表数据不一致', '移动端无法打开', '接口调用失败'][i % 5],
        customerId: c.id, customerName: c.name, priority: ['高', '中', '低'][i % 3], type: ['故障报修', '咨询', '需求建议'][i % 3],
        status: ['待受理', '处理中', '待客户确认', '已关闭'][i % 4], assignee: ['罗子昂', '曹振宇', '彭浩宇'][i % 3],
        createdAt: day(-20 + i * 2), slaHours: 8, responseAt: i % 4 === 0 ? null : day(-19 + i * 2),
        description: '客户反馈：' + ['登录后页面空白', '流程提交响应慢', '报表合计与明细不一致', '钉钉端无法进入待办', 'ERP 接口超时'][i % 5] + '，请尽快处理。',
        records: [
          { time: day(-19 + i * 2), user: '罗子昂', action: '受理', content: '已联系客户，初步定位问题。' }
        ],
        satisfaction: i % 4 === 3 ? { score: 5, comment: '处理及时，服务专业。' } : null
      };
    });

    // 行政：会议、车辆、访客、资产
    const meetings = Array.from({ length: 8 }).map((_, i) => ({
      id: 'mt' + String(i + 1).padStart(3, '0'), title: ['智慧工地平台周例会', '中建八局方案评审会', '合同风险专题会', '月度经营分析会'][i % 4],
      room: ['四楼 402 会议室', '一楼大会议室', '一楼 109', '四楼 401'][i % 4], organizer: ['陈一凡', '林俊豪', '许博文', '高远志'][i % 4],
      date: day(i % 5), start: ['09:00', '10:30', '14:00', '16:00'][i % 4], end: ['10:00', '12:00', '15:30', '17:30'][i % 4],
      type: i % 2 ? '现场会议' : '视频会议', status: '已预订', attendees: ['陈一凡', '林俊豪', '韩思远'].slice(0, 2 + (i % 2)), approved: true
    }));
    const vehicles = Array.from({ length: 5 }).map((_, i) => ({
      id: 'vh' + i, plate: ['沪A92123', '沪A30521', '沪B66889', '沪C12345', '沪A77788'][i], model: ['别克GL8', '大众帕萨特', '丰田考斯特'][i % 3],
      status: i < 2 ? '可用' : '已预约', driver: ['王师傅', '李师傅'][i % 2], bookings: i < 2 ? [] : [{ id: 'vb' + i, applicant: ['林俊豪', '陈一凡', '高远志'][i % 3], date: day(i), destination: ['中建三局（武汉）', '中建八局（济南）', '中建科工（深圳）'][i % 3], status: '已审批' }]
    }));
    vehicles.forEach(v => { v.bookings = (v.bookings || []).map(bk => ({ ...bk, start: '09:00', end: '18:00' })); });
    const visitors = Array.from({ length: 6 }).map((_, i) => ({
      id: 'vs' + i, name: ['蒋一鸣', '林俊豪', '唐若琳', '苏婉清', '彭浩宇', '周婉婷'][i], company: customers[i % customers.length].short,
      phone: '138****' + (2000 + i), visitDate: day(i - 2), purpose: ['方案交流', '合同洽谈', '项目验收', '商务拜访'][i % 4],
      host: ['陈一凡', '林俊豪'][i % 2], status: i < 3 ? '已完成' : '已预约'
    }));
    const assets = Array.from({ length: 12 }).map((_, i) => ({
      id: 'as' + i, code: 'ZC2026' + String(i + 1).padStart(4, '0'), name: ['ThinkPad 笔记本', 'MacBook Pro', '戴尔显示器', '会议室投影仪', '服务器', '打印机'][i % 6],
      category: i % 6 < 2 ? 'IT 设备' : '办公设备', dept: DEPARTMENTS[1 + (i % 8)].name, keeper: ['陈一凡', '林俊豪', '高远志', '周婉婷'][i % 4],
      value: [12800, 16800, 2600, 8600, 46000, 3200][i % 6], status: ['使用中', '闲置', '维修中'][i % 3], buyDate: day(-300 + i * 10),
      assignee: ['陈一凡', '林俊豪', '高远志', '周婉婷'][i % 4]
    }));

    // 人事：员工、招聘、简历、面试、考勤、绩效
    const extraNames = ['秦东阳', '孔立群', '孟松', '陆海涛', '段文博', '袁欣怡', '傅思远', '余杨', '石家明', '洪志远', '于华', '郝华', '汪晓峰', '段默然', '贺洋', '龚雪梅', '姚雅琳', '魏林武'];
    const employees = [
      ...users.map((u, i) => ({ id: 'emp' + String(i + 1).padStart(3, '0'), userId: u.id, name: u.name, loginId: u.loginId, dept: u.dept, post: u.post, role: u.role, phone: u.phone, email: u.email, joinDate: day(-2000 + i * 90), status: '在职', contractEnd: day(200 + i * 20), idCard: '31010119' + (85 + i) + '0' + (10 + i) + '1234', education: ['本科', '硕士', '博士'][i % 3], emergency: { name: '家属' + i, phone: '139****' + (3000 + i) } })),
      ...extraNames.map((n, i) => ({ id: 'emp' + String(100 + i).padStart(3, '0'), userId: 'u7' + i, name: n, loginId: 'staff' + (i + 1), dept: DEPARTMENTS[1 + (i % 8)].name, post: ['实施顾问', '销售经理', '客户经理', '项目经理', '测试工程师'][i % 5], role: '普通用户', phone: '137****' + (4000 + i), email: 'staff' + (i + 1) + '@demo.com', joinDate: day(-600 + i * 60), status: '在职', contractEnd: day(180 + i * 15), idCard: '32010119' + (90 - (i % 10)) + '0' + (10 + i) + '5678', education: '本科', emergency: { name: '家属' + i, phone: '135****' + (5000 + i) } }))
    ];
    const jobs = Array.from({ length: 6 }).map((_, i) => ({
      id: 'job' + i, title: ['高级 Java 开发工程师', '项目经理', 'AI 算法工程师', '实施顾问', '市场专员', 'HRBP'][i], dept: DEPARTMENTS[1 + (i % 8)].name,
      headcount: [3, 2, 2, 4, 1, 1][i], hired: i % 2, requirements: '本科及以上，3 年以上相关经验，具备建筑行业背景优先。',
      status: i < 4 ? '招聘中' : '已关闭', salary: ['20-30K', '18-25K', '25-40K', '12-18K'][i % 4], publishAt: day(-30 + i * 4), resumes: 12 + i * 7
    }));
    const resumes = ['贺洋', '孟松', '于华', '段默然', '郝华', '龚雪梅'].map((n, i) => ({
      id: 'rs' + i, name: n, gender: i % 2 ? '女' : '男', age: 26 + i * 2, education: ['本科', '硕士研究生', '博士研究生'][i % 3],
      exp: (1 + i) + ' 年', city: ['上海', '北京', '杭州', '深圳'][i % 4], channel: ['BOSS直聘', '猎聘网', '内推', '官网投递'][i % 4],
      post: ['高级 Java 开发工程师', '项目经理', 'AI 算法工程师', '实施顾问'][i % 4], match: 82 + i, status: ['待筛选', '面试中', '已发 offer', '已入职'][i % 4],
      jobId: 'job' + (i % 4), phone: '136****' + (6000 + i), email: 'cand' + i + '@demo.com', applyAt: day(-20 + i * 2), expected: '18-25K',
      interviews: i < 4 ? [{ id: 'it' + i, round: '技术面试', interviewer: '韩思远', time: fmtTime(new Date(Date.now() + (i + 1) * 86400000)), result: i === 0 ? '待面试' : '通过' }] : []
    }));
    const attendance = Array.from({ length: 22 }).map((_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth(), i + 1);
      if (d.getDay() === 0 || d.getDay() === 6) return null;
      const late = i % 9 === 4;
      return { id: 'att' + i, user: '陈一凡', date: d.toISOString().slice(0, 10), clockIn: late ? '09:16' : '08:5' + (i % 5), clockOut: '18:' + (10 + i % 40), status: late ? '迟到' : '正常', hours: late ? 7.5 : 8.2, location: '上海市闵行区中建大厦' };
    }).filter(Boolean);
    const performance = employees.slice(0, 8).map((e, i) => ({
      id: 'pf' + i, employeeId: e.id, name: e.name, dept: e.dept, cycle: '2026 Q4', selfScore: 80 + (i % 10), managerScore: 78 + (i % 15), finalScore: +(78 + (i % 16) + 0.5).toFixed(1),
      level: ['A', 'B+', 'B', 'A'][i % 4], status: i < 5 ? '已评分' : '待评分', reviewer: '周婉婷'
    }));

    // 知识文档
    const knowledgeDocs = [
      { title: '智慧工地整体解决方案（2026 版）', category: '解决方案', author: '陈一凡', tags: ['智慧工地', 'AI 识别'], summary: '面向建筑集团的一体化智慧工地解决方案，融合 AI 视频识别、物联感知、BIM 协同与数字孪生。', content: ['一、方案背景', '建筑行业数字化转型进入深水区，智慧工地成为项目精细化管理的重要抓手。', '二、总体架构', '平台采用“端-边-云”架构，覆盖人员、机械、材料、环境、施工工艺五大要素。', '三、核心场景', '劳务实名制、塔吊监测、视频 AI 识别、环境监测、进度形象化。'].join('\n') },
      { title: '中建三局智慧工地平台实施复盘', category: '项目案例', author: '许博文', tags: ['项目复盘', '中建三局'], summary: '从需求调研到上线推广的全过程复盘，沉淀 12 个场景的最佳实践。', content: ['项目周期 6 个月，覆盖 32 个在建项目。', '关键成功因素：一把手工程、业务部门深度参与、分阶段上线。'] },
      { title: '大型集团合同全生命周期管理白皮书', category: '白皮书', author: '邵俊杰', tags: ['合同管理', '风控'], summary: '覆盖合同起草、审批、用印、履约、变更、归档的方法论与风险控制点。', content: ['合同管理三大趋势：线上化、智能化、全生命周期。', '内置 36 项合规检查点，降低履约风险。'] },
      { title: '客户报备与商机管理操作指引', category: '制度流程', author: '林俊豪', tags: ['CRM', '客户管理'], summary: '明确市场、销售、区域公司三方协同边界与考核口径。', content: ['客户报备需在首次接触后 3 日内提交。', '商机阶段推进需上传对应阶段材料。'] },
      { title: '中建八局数字供应链平台建设实践', category: '项目案例', author: '冯建华', tags: ['供应链', '采购'], summary: '从采购寻源到合同履约，打通供应链上下游数据。', content: ['建立统一供应商主数据与准入机制。', '采购周期平均缩短 32%。'] },
      { title: '建筑企业合同评审风险清单（2026）', category: '合同模板', author: '邵俊杰', tags: ['合同评审', '风险清单'], summary: '整理合同评审高频风险点 48 项。', content: ['主体资格、付款条款、违约责任、知识产权与争议解决。'] }
    ].map((d, i) => ({ ...d, id: 'doc' + (i + 1), createdAt: day(-40 + i * 5), updatedAt: day(-2 + i), views: 500 + i * 180, downloads: 80 + i * 30, favorites: 12 + i * 3, files: [{ name: d.title + '.pdf', size: (1 + i * 0.4).toFixed(1) + ' MB' }], status: '已发布' }));

    // 演示账号数据归属：让当前登录人拥有真实业务数据（我的客户/商机/合同/项目）
    customers.slice(0, 5).forEach(c => { c.manager = '陈一凡'; c.owner = '陈一凡'; });
    opportunities.slice(0, 4).forEach(o => { o.owner = '陈一凡'; });
    quotes.slice(0, 3).forEach(q => { q.owner = '陈一凡'; });
    contracts.slice(0, 3).forEach(c => { c.owner = '陈一凡'; c.manager = '陈一凡'; });
    projects.slice(0, 3).forEach(p => { p.manager = '陈一凡'; p.members = Array.from(new Set(['陈一凡', ...(p.members || [])])); });
    tickets.slice(0, 3).forEach(t => { t.assignee = '陈一凡'; });
    expenseClaims.slice(0, 4).forEach(e => { e.applicant = '陈一凡'; });
    opportunities.forEach(o => { if (!o.activities) o.activities = []; });
    quotes.forEach(q => { if (!q.flowInstanceId) q.flowInstanceId = null; });

    // ==================== 扩展业务域数据（看板/流程/台账） ====================
    const campaigns = Array.from({ length: 6 }).map((_, i) => ({
      id: 'cp' + i, name: ['2026 中国数字建筑峰会', '智慧工地解决方案发布会', '中建集团数字化转型培训', '华东区客户沙龙', '装配式建筑专题直播', '年度合作伙伴大会'][i],
      type: ['行业峰会', '产品发布', '培训活动', '客户沙龙', '线上直播', '生态大会'][i], owner: ['邓雨欣', '林俊豪', '邓雨欣', '林俊豪', '邓雨欣', '林俊豪'][i],
      status: ['执行中', '筹备中', '审批中', '已结案', '执行中', '筹备中'][i], budget: [260000, 180000, 96000, 68000, 42000, 320000][i],
      cost: [182000, 0, 0, 61200, 21000, 0][i], leads: [86, 42, 0, 36, 118, 0][i], startDate: day(-20 + i * 6), endDate: day(-12 + i * 6),
      progress: [65, 35, 20, 100, 55, 10][i], description: '线上线下整合营销活动，覆盖建筑行业数字化客户。'
    }));
    const leads = Array.from({ length: 10 }).map((_, i) => ({
      id: 'ld' + i, name: ['中建三局智慧工地需求线索', '中建八局供应链平台线索', '中建科工 BIM 协同线索', '中建安装运维平台线索', '中建交通指挥调度线索'][i % 5] + (i >= 5 ? '（二期）' : ''),
      customerName: customers[i % customers.length].name, source: ['官网表单', '市场活动', '百度搜索', '客户转介绍', 'RPA 抓取'][i % 5],
      status: ['待分配', '跟进中', '已转化', '无效'][i % 4], owner: ['邓雨欣', '林俊豪', '蒋一鸣'][i % 3] || '陈一凡',
      phone: '138****0' + (100 + i), budget: [800000, 1200000, 2600000, 1500000, 600000][i % 5], createdAt: day(-25 + i * 2),
      campaignId: 'cp' + (i % 6), remark: '客户对建筑行业数字化解决方案有明确需求。'
    }));
    const surveys = Array.from({ length: 6 }).map((_, i) => ({
      id: 'sv' + i, title: ['2026 年度客户满意度调查', '项目交付服务满意度', '实施顾问服务评价', '售后服务满意度', '产品功能满意度', '培训服务满意度'][i],
      customerId: customers[i].id, customerName: customers[i].name, score: [98, 92, 88, 95, 90, 86][i],
      status: ['已回收', '已回收', '已回收', '已回收', '已回收', '已回收'][i], feedback: ['交付及时，服务专业。', '建议加强移动端体验。', '实施团队响应迅速。', '售后处理效率高。', '报表功能满足业务需求。', '培训内容实用。'][i],
      date: day(-30 + i * 3)
    }));
    const competitors = Array.from({ length: 6 }).map((_, i) => ({
      id: 'cm' + i, name: ['广联达', '用友', '金蝶', '致远互联', '钉钉宜搭', '华为云'][i], industry: ['建筑信息化', '企业管理软件', '企业管理软件', '协同办公', '低代码平台', '云服务'][i],
      winRate: [42, 55, 48, 62, 30, 35][i], projects: [36, 28, 22, 15, 9, 6][i], strengths: '行业解决方案成熟，客户基础广。',
      threats: ['价格竞争激烈', '大型集团客户覆盖强', '财务云产品成熟', '协同办公生态完善', '低代码门槛低', '云基础设施强'][i], updateDate: day(-8 + i)
    }));
    const salesTargets = Array.from({ length: 8 }).map((_, i) => ({
      id: 'st' + i, year: 2026, quarter: 'Q' + (1 + (i % 4)), owner: USERS[(i % 8) + 1].name, dept: USERS[(i % 8) + 1].dept,
      target: [3000000, 2600000, 1800000, 2200000, 1500000, 2800000, 1200000, 2000000][i],
      achieved: [1860000, 1420000, 980000, 1650000, 760000, 1920000, 540000, 1260000][i],
      forecast: [2650000, 2100000, 1300000, 1980000, 980000, 2350000, 860000, 1680000][i], status: i % 3 ? '进行中' : '已确认'
    }));
    const customerVisits = Array.from({ length: 8 }).map((_, i) => ({
      id: 'cv' + i, customerId: customers[i].id, customerName: customers[i].name, visitor: ['陈一凡', '林俊豪', '冯建华', '邓雨欣'][i % 4],
      visitDate: day(-15 + i * 2), type: ['上门拜访', '电话联系', '视频会议', '现场调研'][i % 4], purpose: '沟通项目进展与下一阶段合作计划。',
      result: ['已确认需求', '待跟进', '已签约意向', '需方案调整'][i % 4], nextAction: day(3 + i), status: i % 3 ? '已完成' : '待执行'
    }));
    const contractTemplates = Array.from({ length: 6 }).map((_, i) => ({
      id: 'ctp' + i, name: ['产品销售合同模板', '实施服务合同模板', '采购合同模板', '技术服务合同模板', '保密协议模板', '框架协议模板'][i],
      type: ['销售', '服务', '采购', '服务', '通用', '框架'][i], version: 'V' + (2 + (i % 3)) + '.0', owner: '邵俊杰',
      status: '已发布', clauses: 12 + i, updateDate: day(-30 + i * 4), downloads: 120 + i * 30
    }));
    const contractClauses = Array.from({ length: 8 }).map((_, i) => ({
      id: 'ccl' + i, name: ['付款条款', '违约责任', '知识产权', '保密条款', '验收条款', '变更条款', '争议解决', '不可抗力'][i],
      category: ['商务', '法务', '法务', '法务', '交付', '商务', '法务', '通用'][i], risk: ['低', '中', '中', '低', '低', '中', '低', '低'][i],
      content: '本合同条款为示范条款，实际签约需经法务审核。', usage: 60 + i * 18, owner: '邵俊杰', updateDate: day(-20 + i)
    }));
    const contractReviews = Array.from({ length: 6 }).map((_, i) => ({
      id: 'crv' + i, contractId: contracts[i].id, contractName: contracts[i].name, reviewer: '邵俊杰', result: ['通过', '有风险', '通过', '有风险', '通过', '通过'][i],
      riskItems: i % 2 ? [{ title: '付款节点较晚', level: '中风险' }] : [], reviewDate: day(-25 + i * 3), opinion: '建议关注收款节点与违约责任条款。'
    }));
    const officialDocs = Array.from({ length: 8 }).map((_, i) => ({
      id: 'od' + i, code: 'ZJZH-GW2026' + String(100 + i), title: ['关于加强项目合同履约管理的通知', '关于 2026 年度预算编制工作的通知', '中建数智平台上线运行通知', '关于开展安全生产月活动的通知', '关于规范印章使用的通知', '关于做好年度考核工作的通知'][i % 6] + (i >= 6 ? '（补充）' : ''),
      type: ['收文', '发文', '签报', '通知', '通知', '签报'][i % 6], from: ['中建集团办公室', '集团财务部', '数字化管理部', '集团安监部'][i % 4],
      urgency: ['普通', '加急', '特急'][i % 3], status: ['已办结', '办理中', '待签收', '已归档'][i % 4], handler: '郑晓峰',
      receiveDate: day(-20 + i * 2), dueDate: day(-5 + i * 3), attachments: 2, remark: '请相关部门按要求办理并及时反馈。'
    }));
    const archives = Array.from({ length: 8 }).map((_, i) => ({
      id: 'ar' + i, code: 'ZJZH-DA2026' + String(200 + i), title: ['中建三局智慧工地项目档案', '2026 年度合同台账', '中建八局供应链项目验收资料', '数字化管理部制度汇编', '中建科工 BIM 项目档案', '公司营业执照及资质证照'][i % 6] + (i >= 6 ? '（卷）' : ''),
      category: ['项目档案', '合同档案', '项目档案', '制度档案', '项目档案', '证照档案'][i % 6], keeper: '郑晓峰',
      storageDate: day(-60 + i * 5), retention: ['30年', '永久', '10年'][i % 3], status: ['已归档', '待归档', '借阅中'][i % 3],
      files: 12 + i, location: '档案室 A 区 ' + (i + 1) + ' 柜', downloads: 20 + i * 5
    }));
    const seals = Array.from({ length: 6 }).map((_, i) => ({
      id: 'sl' + i, title: ['合同专用章使用', '公章使用申请', '法人章使用', '财务专用章使用', '合同专用章使用', '证照借用'][i],
      sealType: ['合同专用章', '公章', '法人章', '财务专用章', '合同专用章', '证照'][i], applicant: ['陈一凡', '林俊豪', '高远志', '邵俊杰', '冯建华', '郑晓峰'][i],
      reason: ['销售合同用印', '投标文件用印', '授权委托书用印', '银行开户资料用印', '采购合同用印', '资质证照借用'][i],
      status: ['已用印', '审批中', '已用印', '已驳回', '待用印', '已归还'][i], date: day(-12 + i * 2), copies: 1 + i
    }));
    const purchaseInquiries = Array.from({ length: 6 }).map((_, i) => ({
      id: 'qin' + i, code: 'XJ2026' + String(100 + i), title: ['服务器框架采购询价', 'BIM 软件许可采购询价', '智慧工地硬件询价', '云资源采购询价', '办公设备询价', '网络设备询价'][i],
      projectName: projects[i % projects.length].name, suppliers: [suppliers[i % suppliers.length].name, suppliers[(i + 1) % suppliers.length].name, suppliers[(i + 2) % suppliers.length].name],
      quotes: [285000, 298000, 276000], status: ['比价中', '已完成', '已完成', '比价中'][i % 4], owner: ['苏婉清', '冯建华'][i % 2], deadline: day(2 + i * 3)
    }));
    const qualityChecks = Array.from({ length: 6 }).map((_, i) => ({
      id: 'qc' + i, code: 'ZJ2026' + String(100 + i), title: ['服务器到货质检', '网络设备到货质检', '智慧工地硬件质检', 'BIM 软件交付验收', '办公设备质检', '云资源交付验收'][i],
      orderId: 'po' + (i % 3), supplierName: suppliers[i % suppliers.length].name, result: ['合格', '不合格', '合格', '合格', '待检', '合格'][i % 6],
      score: [95, 62, 92, 96, 0, 88][i], checker: '苏婉清', date: day(-10 + i * 2), issues: i % 6 === 1 ? ['外观破损', '型号不符'] : []
    }));
    const purchaseReturns = Array.from({ length: 4 }).map((_, i) => ({
      id: 'prt' + i, code: 'TH2026' + String(100 + i), title: ['服务器退货申请', '网络设备退货申请', '办公用品退货申请', '硬件设备换货申请'][i],
      supplierName: suppliers[i].name, amount: [66000, 12800, 4600, 28600][i], reason: ['到货破损', '型号不符', '数量差异', '质量问题'][i],
      status: ['处理中', '已完成', '已驳回', '已完成'][i], date: day(-8 + i * 3), handler: '冯建华'
    }));
    const financeRequests = Array.from({ length: 10 }).map((_, i) => {
      const types = ['借款申请', '付款申请', '请款申请', '预算申请', '预算调整'];
      const type = types[i % 5];
      return { id: 'frq' + i, code: ['JK', 'FK', 'QK', 'YS', 'YSTZ'][i % 5] + '2026' + String(100 + i), title: type + '-' + ['项目备用金', '供应商付款', '项目请款', '部门年度预算', '市场活动预算追加'][i % 5],
        type, applicant: ['陈一凡', '苏婉清', '高远志', '林俊豪', '邓雨欣'][i % 5], dept: ['数字化管理部', '采购管理部', '财务资金部', '市场营销部'][i % 4],
        amount: [20000, 286000, 150000, 500000, 80000][i % 5], status: ['审批中', '已通过', '已付款', '已驳回', '草稿'][i % 5],
        createdAt: day(-25 + i * 2), purpose: '业务开展所需资金申请。', budgetId: 'bd' + (i % 6) };
    });
    const vouchers = Array.from({ length: 8 }).map((_, i) => ({
      id: 'vc' + i, code: 'JZ2026' + String(100 + i), period: '2026-11', title: ['采购付款凭证', '销售收款凭证', '费用报销凭证', '工资计提凭证', '税费计提凭证', '项目成本结转凭证'][i % 6],
      debit: ['应付账款', '银行存款', '管理费用', '应付职工薪酬', '应交税费', '主营业务成本'][i % 6],
      credit: ['银行存款', '应收账款', '银行存款', '银行存款', '银行存款', '库存商品'][i % 6],
      amount: [286000, 840000, 46200, 4217300, 128600, 320000][i % 6], status: ['已审核', '待审核', '已审核'][i % 3], creator: '高远志', date: day(-12 + i * 2)
    }));
    const serviceVisits = Array.from({ length: 6 }).map((_, i) => ({
      id: 'svs' + i, customerId: customers[i].id, customerName: customers[i].name, visitor: ['罗子昂', '曹振宇', '彭浩宇'][i % 3],
      type: ['回访', '巡检', '满意度调研'][i % 3], date: day(-10 + i * 2), status: ['已完成', '待执行', '已完成'][i % 3],
      content: '回访客户系统使用情况，收集改进建议。', satisfaction: [5, 0, 4][i % 3]
    }));
    const renewals = Array.from({ length: 6 }).map((_, i) => ({
      id: 'rn' + i, customerId: customers[i].id, customerName: customers[i].name, contractId: contracts[i].id, contractName: contracts[i].name,
      expireDate: day(20 + i * 15), amount: contracts[i].amount * 0.2, owner: ['罗子昂', '曹振宇', '陈一凡'][i % 3],
      status: ['待跟进', '已续约', '跟进中', '待跟进'][i % 4], probability: [60, 100, 40, 50][i % 4]
    }));
    const serviceReports = Array.from({ length: 4 }).map((_, i) => ({
      id: 'srp' + i, title: ['中建三局 2026 年 10 月服务月报', '中建八局 Q3 服务报告', '中建科工年度服务总结', '中建安装运维服务报告'][i],
      customerId: customers[i].id, customerName: customers[i].name, period: ['2026-10', '2026-Q3', '2026 年度', '2026-10'][i],
      tickets: 6 + i * 2, satisfaction: [4.9, 4.7, 4.8, 4.6][i], status: ['已提交', '待审核', '已归档', '已提交'][i], author: '罗子昂', createdAt: day(-15 + i * 5)
    }));
    const projectIssues = Array.from({ length: 8 }).map((_, i) => ({
      id: 'pis' + i, projectId: projects[i % projects.length].id, projectName: projects[i % projects.length].name,
      title: ['接口联调进度滞后', '客户需求变更频繁', '测试环境资源不足', '数据迁移方案待确认', '关键人员变动', '第三方系统对接延迟', '验收标准未达成一致', '移动端适配问题'][i],
      level: ['高', '中', '中', '低', '高', '中', '低', '中'][i], owner: ['陈一凡', '韩思远', '许博文', '林俊豪'][i % 4],
      status: ['处理中', '已解决', '处理中', '待处理', '已解决', '处理中', '待处理', '已解决'][i % 7],
      createdAt: day(-20 + i * 2), dueDate: day(5 + i * 2), description: '问题描述：影响项目交付进度，需要协调资源解决。'
    }));
    const projectRisks = Array.from({ length: 8 }).map((_, i) => ({
      id: 'prk' + i, projectId: projects[i % projects.length].id, projectName: projects[i % projects.length].name,
      title: ['回款延期风险', '需求变更风险', '交付延期风险', '成本超支风险', '验收不通过风险', '人员不足风险', '供应商交付风险', '客户满意度风险'][i],
      level: ['高', '中', '高', '中', '低', '中', '低', '中'][i], probability: [70, 50, 65, 40, 30, 45, 35, 40][i],
      impact: ['回款', '范围', '进度', '成本', '验收', '资源', '采购', '服务'][i], status: ['跟进中', '已缓解', '跟进中', '已关闭'][i % 4],
      owner: '陈一凡', createdAt: day(-25 + i * 3), mitigation: '已制定风险应对措施并安排责任人跟进。'
    }));
    const projectWeekly = Array.from({ length: 8 }).map((_, i) => {
      const pj = projects[i % projects.length];
      return { id: 'pwk' + i, projectId: pj.id, projectName: pj.name, week: '2026-W' + (44 + (i % 4)), author: pj.manager,
        progress: pj.progress, thisWeek: '完成阶段性需求确认与方案评审，推进核心模块开发。', nextWeek: '进入联调测试阶段，安排客户培训。',
        issues: i % 3 === 0 ? '接口联调依赖第三方，存在延期风险。' : '', status: ['已提交', '已审核', '待提交'][i % 3], createdAt: day(-7 + i)
      };
    });
    const projectDocs = Array.from({ length: 8 }).map((_, i) => ({
      id: 'pdc' + i, projectId: projects[i % projects.length].id, projectName: projects[i % projects.length].name,
      name: ['项目立项报告.pdf', '需求规格说明书.docx', '总体方案设计.pptx', '测试报告.xlsx', '用户手册.pdf', '验收报告.pdf', '项目周报（汇总）.docx', '会议纪要.pdf'][i],
      category: ['立项文档', '需求文档', '设计文档', '测试文档', '交付文档', '验收文档', '过程文档', '会议文档'][i],
      uploader: ['陈一凡', '韩思远', '许博文'][i % 3], size: (1 + i * 0.6).toFixed(1) + ' MB', uploadDate: day(-40 + i * 5), downloads: 20 + i * 8
    }));
    const hrRequests = Array.from({ length: 10 }).map((_, i) => {
      const types = ['请假申请', '加班申请', '出差申请', '补卡申请', '转正申请', '调岗申请', '离职申请', '合同续签', '培训申请', '薪酬调整'];
      const type = types[i % 10];
      return { id: 'hrq' + i, code: 'HR2026' + String(100 + i), title: type + '-' + ['陈一凡', '韩思远', '邓雨欣', '曹振宇'][i % 4], type,
        applicant: ['陈一凡', '韩思远', '邓雨欣', '曹振宇'][i % 4], dept: ['数字化管理部', '数据智能中心', '市场营销部', '客户服务部'][i % 4],
        startDate: day(-10 + i * 2), endDate: day(-8 + i * 2), days: [1, 2, 3][i % 3], amount: type === '薪酬调整' ? 3000 : 0,
        status: ['审批中', '已通过', '已完成', '已驳回'][i % 4], createdAt: day(-15 + i * 2), reason: type + '业务申请，请审批。' };
    });
    const trainings = Array.from({ length: 6 }).map((_, i) => ({
      id: 'trn' + i, title: ['建筑企业数字化转型专题培训', '中建数智低代码平台实战训练营', '项目管理最佳实践分享', 'AI 大模型在建筑行业应用', '合同风险管控培训', '新员工入职培训'][i],
      trainer: ['周婉婷', '韩思远', '许博文'][i % 3], date: day(3 + i * 7), hours: [6, 12, 4, 6, 3, 8][i], type: ['内部培训', '外部培训', '在线课程'][i % 3],
      participants: 20 + i * 6, status: ['报名中', '进行中', '已完成'][i % 3], fee: [0, 3800, 1200, 0, 2600, 0][i]
    }));
    const talentPool = Array.from({ length: 8 }).map((_, i) => ({
      id: 'tp' + i, name: ['葛俊熙', '贺洋', '孟松', '于华', '段默然', '郝华', '龚雪梅', '姚雅琳'][i], post: ['Java 工程师', '项目经理', 'AI 算法工程师', '实施顾问', '销售经理', '客户经理', 'HRBP', '测试工程师'][i],
      exp: (1 + i) + ' 年', city: ['上海', '北京', '杭州', '深圳'][i % 4], source: ['内推', '猎聘', 'BOSS直聘', '官网'][i % 4],
      status: ['人才库', '面试中', '待入职', '已入职'][i % 4], phone: '136****0' + (300 + i), email: 'talent' + i + '@demo.com', addDate: day(-40 + i * 4)
    }));
    const officeSupplies = Array.from({ length: 8 }).map((_, i) => ({
      id: 'osp' + i, name: ['A4 复印纸', '签字笔', '笔记本', '文件夹', '硒鼓', '鼠标', '键盘', '订书机'][i], category: '办公用品',
      stock: [120, 300, 80, 150, 12, 30, 25, 40][i], unit: ['包', '盒', '本', '个', '个', '个', '个', '个'][i],
      price: [28, 15, 12, 8, 380, 69, 129, 25][i], warningLine: [20, 50, 20, 30, 5, 10, 10, 15][i], status: [120, 300, 80, 150, 12, 30, 25, 40][i] <= [20, 50, 20, 30, 5, 10, 10, 15][i] ? '库存预警' : '正常'
    }));
    const receptions = Array.from({ length: 6 }).map((_, i) => ({
      id: 'rcp' + i, title: ['中建三局客户来访接待', '中建八局方案交流会接待', '中建科工项目验收接待', '中国建筑集团调研接待', '行业专家交流接待', '合作伙伴洽谈接待'][i],
      visitorName: ['蒋一鸣', '林俊豪', '唐若琳', '苏婉清', '彭浩宇', '周婉婷'][i], company: customers[i % customers.length].short,
      date: day(-8 + i * 3), level: ['A', 'A', 'B', 'A', 'B', 'B'][i], budget: [8000, 12000, 6000, 15000, 5000, 7000][i],
      status: ['已完成', '已审批', '待审批'][i % 3], owner: ['陈一凡', '林俊豪'][i % 2], attendees: 4 + i
    }));
    const meals = Array.from({ length: 5 }).map((_, i) => ({
      id: 'ml' + i, title: ['客户接待用餐', '部门团建用餐', '加班晚餐', '会议工作餐', '培训午餐'][i], date: day(-5 + i * 2),
      people: [8, 20, 6, 12, 30][i], budget: [1600, 4000, 180, 1200, 3000][i], status: ['已审批', '已完成', '待审批'][i % 3], applicant: ['陈一凡', '周婉婷'][i % 2]
    }));
    const buses = Array.from({ length: 5 }).map((_, i) => ({
      id: 'bs' + i, line: ['总部—地铁站接驳', '总部—中建大厦', '园区—研发中心', '总部—客户现场', '园区—高铁站'][i],
      departure: ['08:00', '08:30', '09:00', '13:30', '17:30'][i], seats: [45, 30, 20, 15, 50][i],
      reserved: [22, 18, 12, 8, 30][i], driver: ['王师傅', '李师傅'][i % 2], plate: ['沪A92123', '沪A30521', '沪B66889', '沪C12345', '沪A77788'][i], status: '正常运行'
    }));
    const express = Array.from({ length: 6 }).map((_, i) => ({
      id: 'exp' + i, trackingNo: 'SF' + (2026000000 + i * 137), sender: ['陈一凡', '林俊豪', '周婉婷'][i % 3],
      receiver: customers[i % customers.length].short, address: '北京市朝阳区中建大厦', type: ['文件', '合同', '礼品', '资料'][i % 4],
      status: ['已签收', '运输中', '待取件', '已签收'][i % 4], sendDate: day(-6 + i * 2), fee: [22, 36, 18, 45][i % 4]
    }));
    const announcements = Array.from({ length: 6 }).map((_, i) => ({
      id: 'an' + i, title: ['关于 2026 年集团数字化转型专项培训报名的通知', '中建数智平台 V9.8 版本升级公告', '关于开展年度合同管理专项检查的通知', '智慧工地建设标准（2026 修订版）发布', '关于国庆节放假安排的通知', '集团数字化创新大赛报名通知'][i],
      type: ['通知', '公告', '通知', '制度', '通知', '活动'][i % 6], publisher: ['数字化管理部', '行政服务部', '合同管理部', '科技与设计管理部'][i % 4],
      publishDate: day(-15 + i * 3), status: ['已发布', '待审核', '已发布'][i % 3], views: 120 + i * 80, top: i < 2
    }));

    // 流程实例/任务种子
    const workflow = { defs: [], instances: [], tasks: [] };
    const base = {
      meta: { version: VERSION, seededAt: nowISO(), counters, seeds: [] },
      customers, opportunities, quotes, contracts, projects, suppliers, purchaseRequests, purchaseOrders,
      expenseClaims, budgets, invoices, payments, tickets, meetings, vehicles, visitors, assets,
      campaigns, leads, surveys, competitors, salesTargets, customerVisits, contractTemplates, contractClauses, contractReviews,
      officialDocs, archives, seals, purchaseInquiries, qualityChecks, purchaseReturns, financeRequests, vouchers,
      serviceVisits, renewals, serviceReports, projectIssues, projectRisks, projectWeekly, projectDocs,
      hrRequests, trainings, talentPool, officeSupplies, receptions, meals, buses, express, announcements,
      employees, jobs, resumes, attendance, performance, knowledgeDocs,
      workflow, notices: [], audit: [], portalConfig: null, modelApps: [], modelRecords: [], reports: [], forms: [], integrations: { connectors: [], apis: [], logs: [] },
      settings: {}
    };
    return this.hydrateBase(base);
  }

  // 生成流程定义与初始流程实例
  hydrateBase(db) {
    const oldDefs = db.workflow.defs;
    db.workflow.defs = this.buildFlowDefs();
    if (!db.workflow.instances.length) {
      const flows = [
        { key: 'f004', title: '中建三局智慧工地平台建设合同审批', amount: 2000000, category: '合同审批', status: 'running' },
        { key: 'f009', title: '中建八局服务器框架采购申请', amount: 286000, category: '采购审批', status: 'running' },
        { key: 'f016', title: '陈一凡差旅费用报销-北京客户拜访', amount: 3200, category: '财务审批', status: 'running' },
        { key: 'f013', title: '数据智能中心 AI 算法工程师招聘需求', amount: 0, category: '人事审批', status: 'running' },
        { key: 'f001', title: '中建三局智慧工地扩容客户报备申请', amount: 0, category: '市场审批', status: 'running' },
        { key: 'f012', title: '中建西部建设客户投诉处理', amount: 0, category: '客服审批', status: 'running' },
        { key: 'f007', title: '中建安装智慧运维平台项目立项', amount: 8240000, category: '项目审批', status: 'running' }
      ];
      flows.forEach((f, i) => {
        const def = db.workflow.defs.find(d => d.key === f.key);
        if (!def) return;
        const nodes = def.nodes.map(n => ({ ...n }));
        const me = '陈一凡';
        nodes.forEach(n => { if (n.type === 'approve') n.assignees = this.resolveNodeAssignees(n, { dept: '数字化管理部' }); });
        const firstApprove = nodes.findIndex(n => n.type === 'approve');
        const inst = {
          id: 'WFSEED' + (i + 1), code: 'WF2026' + String(1000 + i), flowKey: def.key, flowName: def.name, category: def.category,
          title: f.title, form: { amount: f.amount, reason: '业务流程演示数据，来源于演示环境初始化。' }, amount: f.amount,
          related: null, initiator: ['陈一凡', '冯建华', '苏婉清', '周婉婷'][i % 4], initiatorDept: '数字化管理部',
          status: 'running', currentNode: firstApprove, nodes, history: [{ time: fmtTime(new Date(Date.now() - (i + 1) * 3600000 * 6)), node: '发起申请', user: '陈一凡', action: '提交', opinion: '提交审批' }],
          startedAt: new Date(Date.now() - (i + 1) * 3600000 * 6).toISOString(), updatedAt: nowISO(), completedAt: null
        };
        const node = nodes[firstApprove];
        inst.currentNodeName = node.name;
        db.workflow.instances.push(inst);
        (node.assignees || ['陈一凡']).forEach((name, j) => {
          db.workflow.tasks.push({
            id: 'TSEED' + i + j, instanceId: inst.id, nodeId: node.id, nodeName: node.name, title: inst.title, category: inst.category,
            initiator: inst.initiator, assignee: j === 0 ? '陈一凡' : name, mode: node.mode || 'or', status: 'pending',
            createdAt: inst.startedAt, dueAt: new Date(Date.now() + 8 * 3600000).toISOString()
          });
        });
      });
      db.notices = [
        { id: 'NS1', type: '待办', title: '您有 7 条待办流程待处理，其中 2 条为加急', detail: '', link: '/workflow', to: '陈一凡', time: fmtTime(), read: false },
        { id: 'NS2', type: '预警', title: '中建三局总部智慧工地平台项目收款延期 7 天，请关注', detail: '', link: '/projects', to: '陈一凡', time: fmtTime(), read: false },
        { id: 'NS3', type: '公告', title: '关于 2026 年集团数字化转型专项培训报名的通知', detail: '', link: '/knowledge', to: '陈一凡', time: fmtTime(), read: false }
      ];
      db.audit = Array.from({ length: 12 }).map((_, i) => ({ id: 'AS' + i, time: fmtTime(new Date(Date.now() - i * 3600000)), user: ['陈一凡', '林俊豪', '高远志', '周婉婷'][i % 4], role: '系统管理员', action: ['登录', '审批', '新增', '修改', '导出'][i % 5], detail: ['admin 登录平台', '同意合同审批', '新增客户', '更新项目进度', '导出客户清单'][i % 5], ip: '10.18.32.' + (i + 10) }));
    }
    return db;
  }

  /* ==================== 跨模块业务联动 ==================== */
  // 客户新增后创建跟进记录
  addFollowUp(customerId, { type = '电话联系', content = '', user = null } = {}) {
    const c = this.get('customers', customerId);
    if (!c) throw new Error('客户不存在');
    const rec = { id: uid('fu'), time: fmtTime(), type, content, user: user || this.currentUser().name };
    c.contacts = c.contacts || [];
    c.followUps = c.followUps || [];
    c.followUps.unshift(rec);
    c.lastFollowAt = today();
    this.persist();
    return rec;
  }

  // 商机推进
  moveOpportunity(id, stage, extra = {}) {
    const o = this.get('opportunities', id);
    if (!o) throw new Error('商机不存在');
    const stages = ['初步接触', '需求确认', '方案报价', '商务谈判', '赢单', '输单'];
    if (!stages.includes(stage)) throw new Error('非法阶段');
    o.stage = stage;
    o.probability = { '初步接触': 10, '需求确认': 30, '方案报价': 50, '商务谈判': 70, '赢单': 100, '输单': 0 }[stage];
    o.lastActivity = today();
    Object.assign(o, extra);
    this.audit('商机', `${o.name} 推进至 ${stage}`);
    this.notify({ type: '商机', title: `商机阶段变更：${o.name}`, detail: `已推进至 ${stage}`, link: '/crm/opportunities' });
    this.persist();
    return o;
  }

  // 报价转合同草稿
  quoteToContract(quoteId) {
    const q = this.get('quotes', quoteId);
    if (!q) throw new Error('报价单不存在');
    const customer = this.get('customers', q.customerId);
    const contract = this.create('contracts', {
      code: this.nextCode('ZJZH-XS', 'contract'), name: q.name.replace('报价单', '销售合同'), customerId: q.customerId,
      customerName: q.customerName, amount: q.amount, type: '销售合同', owner: q.owner, received: 0, invoiced: 0,
      signDate: today(), status: '草稿', projectId: null, paymentPlan: [{ id: uid('pp'), name: '第1期款', ratio: 0.3, amount: Math.round(q.amount * 0.3), dueDate: today(), received: 0, status: '待收款' }],
      changes: [], files: [], riskLevel: '低风险', riskItems: [], remark: '由报价单 ' + q.code + ' 转入', quoteId: q.id
    });
    this.update('quotes', quoteId, { status: '已转合同', contractId: contract.id });
    this.audit('合同', `报价单 ${q.code} 转为合同 ${contract.code}`);
    return contract;
  }

  // 合同收款登记
  receivePayment(contractId, amount, extra = {}) {
    const c = this.get('contracts', contractId);
    if (!c) throw new Error('合同不存在');
    amount = Number(amount);
    if (!(amount > 0)) throw new Error('收款金额必须大于 0');
    c.received = (c.received || 0) + amount;
    let remain = amount;
    (c.paymentPlan || []).forEach(p => {
      if (remain <= 0) return;
      if (p.status !== '已收款') {
        const need = p.amount - (p.received || 0);
        const got = Math.min(need, remain);
        p.received = (p.received || 0) + got;
        remain -= got;
        if (p.received >= p.amount) p.status = '已收款';
      }
    });
    const pay = this.create('payments', { type: '收款', contractId, contractName: c.name, customerId: c.customerId, customerName: c.customerName, amount, date: today(), status: '已到账', method: extra.method || '银行转账' });
    this.update('contracts', contractId, { received: c.received });
    this.audit('收款', `合同 ${c.code} 收款 ${amount} 元`);
    this.notify({ type: '财务', title: `合同收款到账：${c.name}`, detail: `收款金额 ${amount.toLocaleString()} 元`, link: '/contracts' });
    return pay;
  }

  // 合同开票
  invoiceContract(contractId, amount, type = '增值税专用发票') {
    const c = this.get('contracts', contractId);
    if (!c) throw new Error('合同不存在');
    const inv = this.create('invoices', { code: this.nextCode('FP2026', 'invoice'), contractId, contractName: c.name, customerId: c.customerId, customerName: c.customerName, amount: Number(amount), type, status: '已开票', issueDate: today(), taxRate: 6 });
    c.invoiced = (c.invoiced || 0) + Number(amount);
    this.update('contracts', contractId, { invoiced: c.invoiced });
    this.audit('发票', `合同 ${c.code} 开票 ${amount} 元`);
    return inv;
  }

  // 项目进度更新
  setProjectProgress(projectId, progress) {
    const p = this.get('projects', projectId);
    if (!p) throw new Error('项目不存在');
    p.progress = Math.max(0, Math.min(100, Math.round(progress)));
    if (p.progress >= 100) { p.status = '已完成'; p.stage = '项目结项'; }
    p.updatedAt = nowISO();
    this.audit('项目', `${p.name} 进度更新为 ${p.progress}%`);
    this.persist();
    return p;
  }

  // 工单流转
  advanceTicket(ticketId, action, note = '') {
    const t = this.get('tickets', ticketId);
    if (!t) throw new Error('工单不存在');
    const flow = { '受理': '处理中', '处理': '待客户确认', '确认': '已关闭', '关闭': '已关闭', '重新打开': '处理中' };
    const target = flow[action];
    if (!target) throw new Error('非法操作');
    t.status = target;
    t.updatedAt = nowISO();
    t.records = t.records || [];
    t.records.push({ time: fmtTime(), user: this.currentUser().name, action, content: note || `工单${action}` });
    if (target === '已关闭') { t.closedAt = nowISO(); this.notify({ type: '工单', title: `工单已关闭：${t.title}`, detail: t.customerName, link: '/service/tickets' }); }
    this.audit('工单', `${t.code} ${action}`);
    this.persist();
    return t;
  }

  // 报销提交/付款
  submitExpense(id) {
    const e = this.get('expenseClaims', id);
    if (!e) throw new Error('报销单不存在');
    const inst = this.startFlow('f016', { title: e.title, amount: e.amount, related: { entity: 'expenseClaims', id }, form: { applicant: e.applicant, dept: e.dept, amount: e.amount } });
    this.update('expenseClaims', id, { status: '审批中', instanceId: inst.id });
    return inst;
  }

  payExpense(id) {
    const e = this.get('expenseClaims', id);
    if (!e) throw new Error('报销单不存在');
    if (e.status !== '已通过') throw new Error('报销单未通过审批，不能支付');
    this.update('expenseClaims', id, { status: '已付款', paidAt: today() });
    if (e.budgetId) {
      const b = this.get('budgets', e.budgetId);
      if (b) this.update('budgets', b.id, { used: (b.used || 0) + e.amount });
    }
    this.audit('财务', `支付报销单 ${e.code} ${e.amount} 元`);
    return e;
  }

  // 采购申请转订单
  requestToOrder(requestId, supplierId) {
    const r = this.get('purchaseRequests', requestId);
    if (!r) throw new Error('采购申请不存在');
    const supplier = suppliersById(supplierId || r.supplierId, this);
    const order = this.create('purchaseOrders', {
      code: this.nextCode('CGDD', 'po'), requestId: r.id, title: r.title.replace('采购申请', '采购订单'), supplierId: supplier.id, supplierName: supplier.name,
      projectId: r.projectId, projectName: r.projectName, amount: r.amount, status: '执行中', orderDate: today(), deliveryDate: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
      received: false, paid: false, items: r.items, buyer: this.currentUser().name
    });
    this.update('purchaseRequests', requestId, { status: '已转订单', orderId: order.id });
    this.audit('采购', `采购申请 ${r.code} 转为订单 ${order.code}`);
    return order;
  }

  receiveOrder(orderId) {
    const o = this.get('purchaseOrders', orderId);
    if (!o) throw new Error('订单不存在');
    this.update('purchaseOrders', orderId, { received: true, status: '已收货', receivedAt: today() });
    this.audit('采购', `采购订单 ${o.code} 已收货`);
    return o;
  }

  payOrder(orderId) {
    const o = this.get('purchaseOrders', orderId);
    if (!o) throw new Error('订单不存在');
    if (!o.received) throw new Error('请先确认收货');
    this.update('purchaseOrders', orderId, { paid: true, status: '已付款', paidAt: today() });
    this.create('payments', { type: '付款', purchaseOrderId: orderId, contractName: o.title, supplierName: o.supplierName, amount: o.amount, date: today(), status: '已支付', method: '银行转账' });
    this.audit('财务', `采购订单 ${o.code} 付款 ${o.amount} 元`);
    return o;
  }

  // 会议预订冲突校验
  bookMeeting(payload) {
    const { room, date, start, end } = payload;
    const conflict = this.all('meetings').find(m => m.room === room && m.date === date && m.status !== '已取消' && !(end <= m.start || start >= m.end));
    if (conflict) throw new Error(`会议室冲突：${conflict.title}（${conflict.start}-${conflict.end}）`);
    const m = this.create('meetings', { ...payload, status: '已预订', approved: true });
    this.audit('行政', `预订会议室 ${room} ${date} ${start}-${end}`);
    return m;
  }

  // 考勤打卡
  punch(type = '上班') {
    const me = this.currentUser().name;
    const d = today();
    let rec = this.all('attendance').find(a => a.user === me && a.date === d);
    const time = fmtTime().slice(11);
    if (!rec) rec = this.create('attendance', { user: me, date: d, clockIn: '', clockOut: '', status: '正常', hours: 0, location: '上海市闵行区中建大厦' });
    if (type === '上班') { rec.clockIn = time; rec.status = time > '09:00' ? '迟到' : '正常'; }
    else { rec.clockOut = time; rec.hours = +( (new Date('1970/01/01 ' + time) - new Date('1970/01/01 ' + (rec.clockIn || '09:00'))) / 3600000).toFixed(1); }
    rec.updatedAt = nowISO();
    this.audit('考勤', `${type}打卡 ${time}`);
    this.persist();
    return rec;
  }

  // 人事招聘：简历推进
  moveResume(id, status) {
    const r = this.get('resumes', id);
    if (!r) throw new Error('简历不存在');
    this.update('resumes', id, { status });
    this.audit('人事', `简历 ${r.name} 状态更新为 ${status}`);
    return r;
  }

  // 绩效评分
  scorePerformance(id, managerScore, comment = '') {
    const p = this.get('performance', id);
    if (!p) throw new Error('绩效记录不存在');
    const finalScore = +((p.selfScore * 0.3) + (Number(managerScore) * 0.7)).toFixed(1);
    this.update('performance', id, { managerScore: Number(managerScore), finalScore, status: '已评分', comment, level: finalScore >= 90 ? 'A' : finalScore >= 85 ? 'B+' : finalScore >= 80 ? 'B' : 'C' });
    this.audit('人事', `绩效评分：${p.name} ${finalScore}`);
    return p;
  }

  // 通用导出 CSV
  toCSV(entity, rows = null) {
    const data = rows || this.all(entity);
    if (!data.length) return '';
    const cols = Object.keys(data[0]).filter(k => k !== 'contacts' && typeof data[0][k] !== 'object');
    const head = cols.join(',');
    const lines = data.map(r => cols.map(c => `"${String(r[c] ?? '').replace(/"/g, '""')}"`).join(','));
    return '\ufeff' + [head, ...lines].join('\n');
  }
}

function suppliersById(id, biz) { return (biz.db.suppliers || []).find(s => s.id === id) || biz.db.suppliers[0]; }

export const Biz = new BizCore();
window.__Biz = Biz;
