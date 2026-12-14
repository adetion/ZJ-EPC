/* ============================================================
   中建数智平台 · 建模引擎 · 应用数据运行时（/model/runtime）
   数据模型来自 Biz.modelApps；记录真实存储在 Biz.modelRecords
   同时向建模设计器导出：种子初始化 / 字段类型 / 权限 / 动态表单校验
   ============================================================ */
import { icon } from '../core/icons.js';
import * as UI from '../core/ui.js';
import { Biz } from '../core/biz.js';
import { navigate } from '../core/router.js';

const fmt = (n, d = 2) => Number(n || 0).toLocaleString('zh-CN', { minimumFractionDigits: d, maximumFractionDigits: d });
const esc = UI.esc;
const fmtDT = (v) => (v ? UI.fmtDate(String(v).replace('T', ' ').slice(0, 19), 'YYYY-MM-DD HH:mm') : '--');
const PAGE_SIZE = 10;

/* ==================== 字段类型 ==================== */
export const FIELD_TYPES = [
  { value: 'text', label: '文本', icon: 'type', tag: 'blue', len: true },
  { value: 'textarea', label: '长文本', icon: 'align-left', tag: 'gray', len: true },
  { value: 'number', label: '数字', icon: 'hash', tag: 'cyan', len: true },
  { value: 'money', label: '金额', icon: 'banknote', tag: 'gold', len: false },
  { value: 'date', label: '日期', icon: 'calendar', tag: 'green', len: false },
  { value: 'datetime', label: '日期时间', icon: 'clock', tag: 'green', len: false },
  { value: 'select', label: '单选', icon: 'circle-dot', tag: 'purple', len: false },
  { value: 'multiselect', label: '多选', icon: 'list-checks', tag: 'purple', len: false },
  { value: 'user', label: '人员', icon: 'user-round', tag: 'orange', len: false },
  { value: 'relation', label: '关联', icon: 'link-2', tag: 'blue', len: false },
  { value: 'boolean', label: '布尔', icon: 'circle-check', tag: 'gray', len: false },
  { value: 'file', label: '附件', icon: 'paperclip', tag: 'gray', len: false }
];
export const TYPE_MAP = Object.fromEntries(FIELD_TYPES.map(t => [t.value, t]));
export const PERM_LEVELS = [
  { value: 'manage', label: '管理' },
  { value: 'edit', label: '编辑' },
  { value: 'read', label: '只读' },
  { value: 'none', label: '无权限' }
];
export const PERM_MAP = Object.fromEntries(PERM_LEVELS.map(p => [p.value, p]));
export const canWrite = (level) => level === 'manage' || level === 'edit';
export const isManager = (level) => level === 'manage';

/* ==================== 种子：默认应用 / 数据表 / 字段 / 视图 / 权限 ==================== */
let seedSeq = 0;
function fd(name, label, type, extra = {}) {
  return {
    id: 'fd_' + name,
    name, label, type,
    length: extra.length != null ? extra.length : (type === 'text' ? 120 : type === 'textarea' ? 500 : 0),
    required: !!extra.required, unique: !!extra.unique,
    options: extra.options || null,
    relation: extra.relation || null,
    placeholder: extra.placeholder || '',
    order: extra.order || 0
  };
}
function mkTable(id, name, code, desc, main, fields, views) {
  return { id, name, code, desc, main: !!main, fields: fields.map((x, i) => ({ ...x, order: i + 1 })), views: views || [] };
}
function mkView(id, name, type, filter, sort, isDefault) {
  return { id, name, type: type || '表格', filter: filter || null, sort: sort || null, isDefault: !!isDefault };
}
function defaultPerms(tables) {
  const level = { '系统管理员': 'manage', '部门主管': 'manage', '业务经理': 'edit', '财务专员': 'read', '人事专员': 'read', '普通用户': 'read' };
  return Biz.roles().map(role => ({ role, tables: Object.fromEntries(tables.map(t => [t.id, level[role] || 'read'])) }));
}
function buildModelSeed() {
  const me = Biz.currentUser().name;
  const day = (offset) => { const d = new Date(Date.now() + offset * 86400000); return d.toISOString().slice(0, 10); };
  const iso = () => new Date().toISOString();

  const tCustomer = mkTable('tb_crm_customer', '客户主表', 'crm_customer', '客户主数据（与业务中台客户中心同源）', true, [
    fd('name', '客户名称', 'text', { required: true, unique: true, length: 120 }),
    fd('shortName', '客户简称', 'text', { length: 60 }),
    fd('level', '客户等级', 'select', { required: true, options: ['A', 'B', 'C'] }),
    fd('industry', '所属行业', 'select', { options: ['建筑工程', '钢结构工程', '安装工程', '装饰装修', '建筑材料', '交通工程', '房地产', '投资运营'] }),
    fd('manager', '客户经理', 'user', { required: true }),
    fd('phone', '联系电话', 'text', { length: 20 }),
    fd('amount', '年度合同额（万元）', 'money'),
    fd('signedAt', '签约日期', 'date'),
    fd('remark', '备注', 'textarea', { length: 500 })
  ], [
    mkView('vw_cus_all', '全部客户', '表格', null, { field: 'updatedAt', dir: 'desc' }, true),
    mkView('vw_cus_mine', '我负责的客户', '表格', { field: 'manager', op: 'eq', value: me }, { field: 'name', dir: 'asc' }),
    mkView('vw_cus_a', 'A 类重点客户', '表格', { field: 'level', op: 'eq', value: 'A' }, { field: 'amount', dir: 'desc' })
  ]);
  const tContact = mkTable('tb_crm_contact', '联系人', 'crm_contact', '客户联系人档案', false, [
    fd('customer', '关联客户', 'relation', { required: true, relation: { appId: 'app_crm', tableId: 'tb_crm_customer', labelField: 'name' } }),
    fd('name', '姓名', 'text', { required: true, length: 60 }),
    fd('title', '职务', 'text', { length: 60 }),
    fd('phone', '手机号', 'text', { length: 20 }),
    fd('email', '邮箱', 'text', { length: 80 })
  ], [mkView('vw_ct_all', '全部联系人', '表格', null, { field: 'updatedAt', dir: 'desc' }, true)]);

  const tProject = mkTable('tb_pm_project', '项目主表', 'pm_project', '项目全生命周期主数据', true, [
    fd('code', '项目编号', 'text', { required: true, unique: true, length: 40 }),
    fd('name', '项目名称', 'text', { required: true, length: 120 }),
    fd('customer', '关联客户', 'relation', { relation: { appId: 'app_crm', tableId: 'tb_crm_customer', labelField: 'name' } }),
    fd('amount', '合同金额（元）', 'money'),
    fd('progress', '项目进度（%）', 'number'),
    fd('stage', '项目阶段', 'select', { options: ['项目立项', '需求调研', '需求实现', '上线推广', '项目验收', '项目结项'] }),
    fd('manager', '项目经理', 'user', { required: true }),
    fd('startDate', '开始日期', 'date'),
    fd('endDate', '结束日期', 'date')
  ], [
    mkView('vw_prj_all', '全部项目', '表格', null, { field: 'updatedAt', dir: 'desc' }, true),
    mkView('vw_prj_running', '进行中项目', '表格', { field: 'stage', op: 'neq', value: '项目结项' }, { field: 'progress', dir: 'desc' }),
    mkView('vw_prj_mine', '我负责的项目', '表格', { field: 'manager', op: 'eq', value: me }, { field: 'name', dir: 'asc' })
  ]);
  const tTask = mkTable('tb_pm_task', '项目任务', 'pm_task', '项目任务分解与执行跟踪', false, [
    fd('project', '所属项目', 'relation', { required: true, relation: { appId: 'app_pm', tableId: 'tb_pm_project', labelField: 'name' } }),
    fd('name', '任务名称', 'text', { required: true, length: 100 }),
    fd('owner', '负责人', 'user'),
    fd('dueDate', '截止日期', 'date'),
    fd('status', '任务状态', 'select', { options: ['未开始', '进行中', '已完成', '已延期'] }),
    fd('priority', '优先级', 'select', { options: ['高', '中', '低'] })
  ], [mkView('vw_task_all', '全部任务', '表格', null, { field: 'dueDate', dir: 'asc' }, true)]);

  const tContract = mkTable('tb_ct_contract', '合同主表', 'ct_contract', '合同全生命周期主数据', true, [
    fd('code', '合同编号', 'text', { required: true, unique: true, length: 40 }),
    fd('name', '合同名称', 'text', { required: true, length: 120 }),
    fd('customer', '关联客户', 'relation', { required: true, relation: { appId: 'app_crm', tableId: 'tb_crm_customer', labelField: 'name' } }),
    fd('supplier', '关联供应商', 'relation', { relation: { appId: 'app_srm', tableId: 'tb_srm_supplier', labelField: 'name' } }),
    fd('amount', '合同金额（元）', 'money', { required: true }),
    fd('signDate', '签署日期', 'date'),
    fd('status', '合同状态', 'select', { options: ['草稿', '审批中', '执行中', '已完成', '已终止'] }),
    fd('owner', '合同负责人', 'user'),
    fd('remark', '备注', 'textarea', { length: 500 })
  ], [
    mkView('vw_ct_all', '全部合同', '表格', null, { field: 'updatedAt', dir: 'desc' }, true),
    mkView('vw_ct_running', '执行中合同', '表格', { field: 'status', op: 'eq', value: '执行中' }, { field: 'amount', dir: 'desc' }),
    mkView('vw_ct_big', '大额合同（≥100 万）', '表格', { field: 'amount', op: 'gt', value: 1000000 }, { field: 'amount', dir: 'desc' })
  ]);
  const tTerm = mkTable('tb_ct_term', '合同条款', 'ct_term', '合同关键条款与约定', false, [
    fd('contract', '所属合同', 'relation', { required: true, relation: { appId: 'app_ct', tableId: 'tb_ct_contract', labelField: 'name' } }),
    fd('title', '条款名称', 'text', { required: true, length: 100 }),
    fd('content', '条款内容', 'textarea', { length: 1000 }),
    fd('isKey', '关键条款', 'boolean')
  ], [mkView('vw_term_all', '全部条款', '表格', null, { field: 'updatedAt', dir: 'desc' }, true)]);

  const tSupplier = mkTable('tb_srm_supplier', '供应商主表', 'srm_supplier', '供应商准入与主数据', true, [
    fd('name', '供应商名称', 'text', { required: true, unique: true, length: 120 }),
    fd('type', '供应商类型', 'select', { options: ['战略供应商', '核心供应商', '合格供应商'] }),
    fd('level', '供应商等级', 'select', { options: ['A', 'B', 'C'] }),
    fd('contact', '联系人', 'text', { length: 60 }),
    fd('phone', '联系电话', 'text', { length: 20 }),
    fd('status', '准入状态', 'select', { options: ['合格', '待审核', '停用'] }),
    fd('joinDate', '准入日期', 'date')
  ], [
    mkView('vw_sup_all', '全部供应商', '表格', null, { field: 'updatedAt', dir: 'desc' }, true),
    mkView('vw_sup_ok', '合格供应商', '表格', { field: 'status', op: 'eq', value: '合格' }, { field: 'name', dir: 'asc' })
  ]);
  const tEval = mkTable('tb_srm_eval', '供应商评估', 'srm_eval', '供应商季度绩效评估', false, [
    fd('supplier', '供应商', 'relation', { required: true, relation: { appId: 'app_srm', tableId: 'tb_srm_supplier', labelField: 'name' } }),
    fd('period', '评估周期', 'text', { required: true, length: 20 }),
    fd('score', '评估得分', 'number'),
    fd('evaluator', '评估人', 'user'),
    fd('comment', '评估建议', 'textarea', { length: 300 })
  ], [mkView('vw_eval_all', '全部评估', '表格', null, { field: 'score', dir: 'desc' }, true)]);

  const tAsset = mkTable('tb_am_asset', '资产台账', 'am_asset', '固定资产台账（与行政资源同源）', true, [
    fd('code', '资产编号', 'text', { required: true, unique: true, length: 40 }),
    fd('name', '资产名称', 'text', { required: true, length: 100 }),
    fd('type', '资产类型', 'select', { options: ['IT 设备', '办公设备', '工程设备'] }),
    fd('keeper', '使用人', 'user'),
    fd('amount', '资产价值（元）', 'money'),
    fd('buyDate', '购置日期', 'date'),
    fd('status', '资产状态', 'select', { options: ['使用中', '闲置', '维修中', '已报废'] })
  ], [
    mkView('vw_asset_all', '全部资产', '表格', null, { field: 'updatedAt', dir: 'desc' }, true),
    mkView('vw_asset_use', '使用中资产', '表格', { field: 'status', op: 'eq', value: '使用中' }, { field: 'amount', dir: 'desc' })
  ]);
  const tBorrow = mkTable('tb_am_borrow', '资产领用', 'am_borrow', '资产领用与归还记录', false, [
    fd('asset', '关联资产', 'relation', { required: true, relation: { appId: 'app_am', tableId: 'tb_am_asset', labelField: 'name' } }),
    fd('borrower', '领用人', 'user', { required: true }),
    fd('applyDate', '领用日期', 'date'),
    fd('returnDate', '归还日期', 'date'),
    fd('status', '领用状态', 'select', { options: ['领用中', '已归还'] })
  ], [mkView('vw_borrow_all', '全部领用', '表格', null, { field: 'applyDate', dir: 'desc' }, true)]);

  const apps = [
    {
      id: 'app_crm', name: '客户管理', code: 'CRM_CUSTOMER', icon: 'users', color: 'blue',
      owner: '林俊豪', dept: '市场营销部', desc: '客户主数据、联系人与客户 360 视图，与业务中台客户中心同源。',
      status: '已发布', version: 'v1.2.0', createdAt: iso(), updatedAt: iso(), publishedAt: iso(),
      tables: [tCustomer, tContact], permissions: defaultPerms([tCustomer, tContact])
    },
    {
      id: 'app_pm', name: '项目管理', code: 'PM_PROJECT', icon: 'folder-kanban', color: 'cyan',
      owner: '许博文', dept: '项目管理部', desc: '项目立项、计划、任务分解与交付过程跟踪。',
      status: '已发布', version: 'v2.0.1', createdAt: iso(), updatedAt: iso(), publishedAt: iso(),
      tables: [tProject, tTask], permissions: defaultPerms([tProject, tTask])
    },
    {
      id: 'app_ct', name: '合同管理', code: 'CT_CONTRACT', icon: 'file-pen-line', color: 'green',
      owner: '邵俊杰', dept: '合同管理部', desc: '合同主数据、条款与履约状态管理，关联客户与供应商。',
      status: '已发布', version: 'v1.5.3', createdAt: iso(), updatedAt: iso(), publishedAt: iso(),
      tables: [tContract, tTerm], permissions: defaultPerms([tContract, tTerm])
    },
    {
      id: 'app_srm', name: '供应商管理', code: 'SRM_SUPPLIER', icon: 'building-2', color: 'orange',
      owner: '苏婉清', dept: '采购管理部', desc: '供应商准入、分级分类与季度绩效评估。',
      status: '已发布', version: 'v1.1.2', createdAt: iso(), updatedAt: iso(), publishedAt: iso(),
      tables: [tSupplier, tEval], permissions: defaultPerms([tSupplier, tEval])
    },
    {
      id: 'app_am', name: '资产管理', code: 'AM_ASSET', icon: 'boxes', color: 'teal',
      owner: '郑晓峰', dept: '行政服务部', desc: '固定资产台账、领用归还与资产状态管理。',
      status: '已发布', version: 'v1.0.5', createdAt: iso(), updatedAt: iso(), publishedAt: iso(),
      tables: [tAsset, tBorrow], permissions: defaultPerms([tAsset, tBorrow])
    }
  ];

  /* ---------- 记录种子（引用业务中台真实数据） ---------- */
  const records = [];
  const rec = (appId, tableId, id, data, offset = 0) => {
    const at = new Date(Date.now() - offset * 86400000).toISOString();
    records.push({ id, appId, tableId, createdAt: at, updatedAt: at, ...data });
  };
  const customers = Biz.all('customers').slice(0, 12);
  customers.forEach((c, i) => {
    rec('app_crm', 'tb_crm_customer', 'rec_cus_' + (i + 1), {
      name: c.name, shortName: c.short || c.name, level: c.level || 'B',
      industry: c.industry || '建筑工程', manager: c.manager || c.contact || me,
      phone: c.phone, amount: Math.round((Number(c.revenue) || 500000) / 10000), signedAt: c.lastContact,
      remark: `客户来源：${c.source || '业务中台'}；状态：${c.status || '跟进中'}。`
    }, i);
  });
  customers.slice(0, 5).forEach((c, i) => {
    rec('app_crm', 'tb_crm_contact', 'rec_contact_' + (i + 1), {
      customer: 'rec_cus_' + (i + 1), name: c.contact || ['赵强', '刘敏', '周涛'][i % 3],
      title: i % 2 ? '信息中心主任' : '商务经理', phone: c.phone,
      email: `contact${i + 1}@demo.com`
    }, i);
  });
  const projects = Biz.all('projects').slice(0, 6);
  projects.forEach((p, i) => {
    const cusIdx = customers.findIndex(c => c.name === p.customer);
    rec('app_pm', 'tb_pm_project', 'rec_proj_' + (i + 1), {
      code: p.code || 'proj' + (1000 + i), name: p.name,
      customer: cusIdx >= 0 ? 'rec_cus_' + (cusIdx + 1) : '',
      amount: p.amount, progress: p.progress, stage: p.stage || '需求实现',
      manager: p.manager, startDate: p.start, endDate: p.end
    }, i);
    for (let j = 0; j < 2; j++) {
      rec('app_pm', 'tb_pm_task', `rec_task_${i + 1}_${j + 1}`, {
        project: 'rec_proj_' + (i + 1),
        name: ['需求调研报告', '总体方案设计', '核心流程配置', '数据迁移联调', '用户培训上线'][(i + j) % 5],
        owner: p.manager, dueDate: day(5 + i * 3 + j * 7),
        status: p.progress > (j + 1) * 30 ? '已完成' : '进行中',
        priority: j === 0 ? '高' : '中'
      }, i + j);
    }
  });
  const contracts = Biz.all('contracts').slice(0, 6);
  contracts.forEach((c, i) => {
    const cusIdx = customers.findIndex(x => x.name === c.customer);
    rec('app_ct', 'tb_ct_contract', 'rec_ctr_' + (i + 1), {
      code: c.code || 'ZJZH-' + (20260000 + i), name: c.name,
      customer: cusIdx >= 0 ? 'rec_cus_' + (cusIdx + 1) : '',
      supplier: '', amount: c.amount, signDate: c.signDate,
      status: c.status === '履约中' ? '执行中' : c.status === '未激活' ? '草稿' : '已完成',
      owner: c.manager || c.owner || me, remark: c.paymentTerms ? `付款条件：${c.paymentTerms}` : ''
    }, i);
    if (i < 3) {
      rec('app_ct', 'tb_ct_term', 'rec_term_' + (i + 1), {
        contract: 'rec_ctr_' + (i + 1), title: '付款条款',
        content: `按 ${c.paymentTerms || '3-4-3'} 分期付款，验收后支付尾款，逾期按日万分之五计息。`,
        isKey: true
      }, i);
    }
  });
  const suppliers = Biz.all('suppliers').slice(0, 6);
  suppliers.forEach((s, i) => {
    rec('app_srm', 'tb_srm_supplier', 'rec_sup_' + (i + 1), {
      name: s.name, type: s.type || '合格供应商', level: s.level || 'B',
      contact: s.contact, phone: s.phone, status: '合格', joinDate: s.joinDate
    }, i);
    if (i < 3) {
      rec('app_srm', 'tb_srm_eval', 'rec_eval_' + (i + 1), {
        supplier: 'rec_sup_' + (i + 1), period: '2026 Q4', score: 86 + i * 3,
        evaluator: '苏婉清', comment: '交付质量稳定，响应及时，建议保持核心供应商等级。'
      }, i);
    }
  });
  const assets = Biz.all('assets').slice(0, 6);
  assets.forEach((a, i) => {
    rec('app_am', 'tb_am_asset', 'rec_asset_' + (i + 1), {
      code: a.code || 'ZC2026' + (1000 + i), name: a.name,
      type: a.category === 'IT 设备' ? 'IT 设备' : '办公设备',
      keeper: a.keeper || me, amount: a.value, buyDate: a.buyDate, status: a.status || '使用中'
    }, i);
    if (i < 3) {
      rec('app_am', 'tb_am_borrow', 'rec_borrow_' + (i + 1), {
        asset: 'rec_asset_' + (i + 1), borrower: a.keeper || me,
        applyDate: day(-10 + i), returnDate: day(20 + i), status: i === 0 ? '已归还' : '领用中'
      }, i);
    }
  });
  return { apps, records };
}

const SEED_APP_ORDER = ['app_crm', 'app_pm', 'app_ct', 'app_srm', 'app_am'];
function normalizeAppOrder() {
  const apps = Biz.modelApps();
  if (!apps.length) return;
  const sorted = apps.slice().sort((a, b) => {
    const ia = SEED_APP_ORDER.indexOf(a.id), ib = SEED_APP_ORDER.indexOf(b.id);
    if (ia >= 0 || ib >= 0) return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
    return String(a.createdAt || '').localeCompare(String(b.createdAt || '')) || String(a.name || '').localeCompare(String(b.name || ''), 'zh');
  });
  if (sorted.some((a, i) => a.id !== apps[i].id)) { Biz.db.modelApps = sorted; Biz.persist(); }
}
export function ensureModelSeed() {
  if (!Biz.modelApps().length) {
    Biz.seedOnce('model-apps-v1', () => {
      const { apps, records } = buildModelSeed();
      apps.forEach(app => Biz.saveModelApp(app));
      if (!Array.isArray(Biz.db.modelRecords)) Biz.db.modelRecords = [];
      Biz.db.modelRecords = Biz.db.modelRecords.concat(records);
      Biz.persist();
    });
  }
  normalizeAppOrder();
  return Biz.modelApps();
}

/* ==================== 权限 / 视图 / 记录工具 ==================== */
export function permLevel(app, tableId) {
  if (!app) return 'none';
  const role = Biz.currentUser().role;
  const row = (app.permissions || []).find(p => p.role === role);
  return (row && row.tables && row.tables[tableId]) || 'none';
}
export function recordsOf(appId, tableId) {
  return Biz.modelRecords(appId, tableId);
}
export function allAppRecords(appId) {
  return (Biz.db.modelRecords || []).filter(r => r.appId === appId);
}
export function findRecord(appId, tableId, id) {
  return recordsOf(appId, tableId).find(r => r.id === id) || null;
}
export function relationTarget(field) {
  const rel = field && field.relation;
  if (!rel) return null;
  const app = Biz.modelApps().find(a => a.id === rel.appId);
  const table = app && (app.tables || []).find(t => t.id === rel.tableId);
  return app && table ? { app, table } : null;
}
export function resolveRelation(field, value) {
  if (!value) return null;
  const target = relationTarget(field);
  if (!target) return null;
  const row = recordsOf(target.app.id, target.table.id).find(r => r.id === value);
  if (!row) return null;
  return { app: target.app, table: target.table, row, label: row[field.relation.labelField] || row.name || row.id };
}
export function relationOptions(field) {
  const target = relationTarget(field);
  if (!target) return [];
  return recordsOf(target.app.id, target.table.id).map(r => ({ value: r.id, label: r[field.relation.labelField] || r.name || r.id }));
}
export function applyView(rows, view) {
  let out = rows.slice();
  const filter = view && view.filter;
  if (filter && filter.field && filter.value !== '' && filter.value != null) {
    out = out.filter(r => {
      const v = r[filter.field];
      switch (filter.op) {
        case 'eq': return String(v ?? '') === String(filter.value);
        case 'neq': return String(v ?? '') !== String(filter.value);
        case 'contains': return String(v ?? '').includes(String(filter.value));
        case 'gt': return Number(v) > Number(filter.value);
        case 'lt': return Number(v) < Number(filter.value);
        case 'empty': return v === undefined || v === null || v === '';
        default: return true;
      }
    });
  }
  const sort = view && view.sort;
  if (sort && sort.field) {
    out.sort((a, b) => {
      const av = a[sort.field], bv = b[sort.field];
      const r = (typeof av === 'number' && typeof bv === 'number') ? av - bv : String(av ?? '').localeCompare(String(bv ?? ''), 'zh');
      return sort.dir === 'desc' ? -r : r;
    });
  }
  return out;
}

/* ==================== 字段展示 ==================== */
export function fieldText(field, value) {
  if (value === undefined || value === null || value === '') return '';
  if (field.type === 'money') return fmt(value);
  if (field.type === 'multiselect') return Array.isArray(value) ? value.join('、') : String(value);
  if (field.type === 'boolean') return value ? '是' : '否';
  if (field.type === 'relation') { const rel = resolveRelation(field, value); return rel ? rel.label : '（已删除记录）'; }
  return String(value);
}
export function cellHTML(field, value) {
  if (value === undefined || value === null || value === '') return '<span class="text-3">--</span>';
  switch (field.type) {
    case 'money': return `<span class="mr-money">${fmt(value)}</span>`;
    case 'number': return `<span class="mr-num">${esc(value)}</span>`;
    case 'select': return `<span class="tag tag-blue">${esc(value)}</span>`;
    case 'multiselect': return (Array.isArray(value) ? value : [value]).map(v => `<span class="tag tag-gray">${esc(v)}</span>`).join(' ');
    case 'boolean': return value ? '<span class="mr-bool yes">是</span>' : '<span class="mr-bool">否</span>';
    case 'relation': {
      const rel = resolveRelation(field, value);
      return rel ? `<span class="mr-relation">${icon('link-2', 11)}${esc(rel.label)}</span>` : '<span class="text-3">（已删除记录）</span>';
    }
    case 'user': return `<span class="mr-user">${UI.avatar(value, 'sm')}${esc(value)}</span>`;
    case 'date': return `<span class="mr-num">${esc(value)}</span>`;
    case 'datetime': return `<span class="mr-num">${esc(String(value).replace('T', ' ').slice(0, 16))}</span>`;
    case 'textarea': {
      const text = String(value);
      return `<span class="mr-text-clip" title="${esc(text)}">${esc(text.slice(0, 32))}${text.length > 32 ? '…' : ''}</span>`;
    }
    case 'file': return `<span class="mr-file">${icon('paperclip', 11)}${esc(value)}</span>`;
    default: return `<span title="${esc(value)}" class="mr-text-clip">${esc(value)}</span>`;
  }
}

/* ==================== 动态表单 ==================== */
export function recordFormHTML(fields, values = {}) {
  return `<div class="form-grid mr-form-grid">${fields.map(f => {
    const v = values[f.name] != null ? values[f.name] : '';
    const label = `<label class="form-label">${f.required ? '<span class="required">*</span>' : ''}${esc(f.label)}<span class="mr-field-type">${esc((TYPE_MAP[f.type] || {}).label || f.type)}</span></label>`;
    let control = '';
    const name = `data-mf-field="${esc(f.name)}"`;
    if (f.type === 'textarea') control = `<textarea class="textarea" ${name} rows="3" placeholder="${esc(f.placeholder || '请输入')}">${esc(v)}</textarea>`;
    else if (f.type === 'select') control = `<select class="select" ${name}><option value="">请选择</option>${(f.options || []).map(o => `<option ${String(o) === String(v) ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
    else if (f.type === 'multiselect') {
      const arr = Array.isArray(v) ? v : (v ? String(v).split(',') : []);
      control = `<div class="mr-checks">${(f.options || []).map(o => `<label class="checkbox"><input type="checkbox" ${name} value="${esc(o)}" ${arr.includes(o) ? 'checked' : ''}><span>${esc(o)}</span></label>`).join('')}</div>`;
    } else if (f.type === 'user') control = `<select class="select" ${name}><option value="">请选择人员</option>${Biz.userOptions().map(u => `<option ${u === v ? 'selected' : ''}>${esc(u)}</option>`).join('')}</select>`;
    else if (f.type === 'relation') {
      const opts = relationOptions(f);
      const target = relationTarget(f);
      control = `<select class="select" ${name}><option value="">请选择${target ? target.table.name : '关联'}记录</option>${opts.map(o => `<option value="${esc(o.value)}" ${o.value === v ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select>${target ? `<div class="form-tip">关联至「${esc(target.app.name)} / ${esc(target.table.name)}」，共 ${opts.length} 条可选记录</div>` : ''}`;
    } else if (f.type === 'boolean') control = `<label class="checkbox" style="height:32px"><input type="checkbox" ${name} ${v ? 'checked' : ''}><span>是</span></label>`;
    else if (f.type === 'file') control = `<input class="input" ${name} value="${esc(v)}" placeholder="附件名称，如 合同扫描件.pdf" />`;
    else if (f.type === 'money' || f.type === 'number') control = `<input class="input" type="number" ${name} value="${esc(v)}" placeholder="请输入${f.type === 'money' ? '金额' : '数字'}" ${f.type === 'money' ? 'step="0.01"' : ''} />`;
    else if (f.type === 'date') control = `<input class="input" type="date" ${name} value="${esc(String(v).slice(0, 10))}" />`;
    else if (f.type === 'datetime') control = `<input class="input" type="datetime-local" ${name} value="${esc(String(v).replace(' ', 'T').slice(0, 16))}" />`;
    else control = `<input class="input" ${name} value="${esc(v)}" maxlength="${f.length || 255}" placeholder="${esc(f.placeholder || '请输入')}" />`;
    return `<div class="form-item mr-form-item">${label}${control}</div>`;
  }).join('')}</div>`;
}
export function collectRecordForm(root, fields, { records = [], excludeId = null } = {}) {
  const data = {};
  for (const f of fields) {
    const el = root.querySelector(`[data-mf-field="${f.name}"]`);
    let v;
    if (f.type === 'multiselect') v = [...root.querySelectorAll(`[data-mf-field="${f.name}"]:checked`)].map(x => x.value);
    else if (f.type === 'boolean') v = !!(el && el.checked);
    else v = el ? String(el.value || '').trim() : '';
    if (f.type === 'number' || f.type === 'money') {
      if (v === '') v = '';
      else { const n = Number(v); if (isNaN(n)) throw new Error(`「${f.label}」必须是数字`); v = n; }
    }
    if (f.type === 'datetime' && v) v = v.replace('T', ' ');
    if (f.required && (v === '' || v === null || v === undefined || (Array.isArray(v) && !v.length))) throw new Error(`请填写「${f.label}」`);
    if (f.length && typeof v === 'string' && v.length > f.length) throw new Error(`「${f.label}」不能超过 ${f.length} 个字符`);
    if (f.type === 'date' && v && isNaN(Date.parse(v))) throw new Error(`「${f.label}」日期格式不正确`);
    if (f.unique && String(v) !== '') {
      const hit = records.some(r => r.id !== excludeId && String(r[f.name] ?? '').trim().toLowerCase() === String(v).trim().toLowerCase());
      if (hit) throw new Error(`「${f.label}」已存在，不能重复`);
    }
    data[f.name] = v;
  }
  return data;
}

/* ==================== 运行时页面 ==================== */
const state = { appId: null, tableId: null, viewId: '', q: '', page: 1 };
const q = (sel, root = document) => root.querySelector(sel);
function initState(ctx) {
  ensureModelSeed();
  const apps = Biz.modelApps();
  if (!apps.length) return;
  let app = null;
  if (ctx && ctx.query && ctx.query.app) app = apps.find(a => a.id === ctx.query.app || a.code === ctx.query.app);
  if (!app) app = apps.find(a => a.id === state.appId) || apps[0];
  let table = null;
  if (ctx && ctx.query && ctx.query.table) table = (app.tables || []).find(t => t.id === ctx.query.table || t.code === ctx.query.table);
  if (!table) table = (app.tables || []).find(t => t.id === state.tableId) || (app.tables || [])[0];
  state.appId = app.id;
  state.tableId = table ? table.id : '';
  const views = (table && table.views) || [];
  state.viewId = views.some(v => v.id === state.viewId) ? state.viewId : ((views.find(v => v.isDefault) || views[0] || {}).id || '');
}
const activeApp = () => Biz.modelApps().find(a => a.id === state.appId) || Biz.modelApps()[0];
const activeTable = () => { const app = activeApp(); return (app && app.tables || []).find(t => t.id === state.tableId) || (app && app.tables || [])[0]; };
const activeView = () => { const t = activeTable(); return ((t && t.views) || []).find(v => v.id === state.viewId) || null; };
function filteredRows(app, table) {
  let rows = recordsOf(app.id, table.id);
  const view = activeView();
  rows = view ? applyView(rows, view) : applyView(rows, { sort: { field: 'updatedAt', dir: 'desc' } });
  if (state.q) {
    const kw = state.q.toLowerCase();
    rows = rows.filter(r => table.fields.some(f => fieldText(f, r[f.name]).toLowerCase().includes(kw)));
  }
  return rows;
}

function statsHTML(app, table) {
  const rows = recordsOf(app.id, table.id);
  const level = permLevel(app, table.id);
  return `<div class="mr-stats">
    <div class="mr-stat"><span class="mr-stat-ico blue">${icon('table-2', 16)}</span><div><b>${rows.length}</b><span>数据记录</span></div></div>
    <div class="mr-stat"><span class="mr-stat-ico cyan">${icon('columns-3', 16)}</span><div><b>${table.fields.length}</b><span>字段数量</span></div></div>
    <div class="mr-stat"><span class="mr-stat-ico green">${icon('layout-grid', 16)}</span><div><b>${(table.views || []).length}</b><span>可用视图</span></div></div>
    <div class="mr-stat"><span class="mr-stat-ico ${level === 'none' ? 'red' : 'purple'}">${icon('shield-check', 16)}</span><div><b>${PERM_MAP[level] ? PERM_MAP[level].label : '无权限'}</b><span>当前角色权限</span></div></div>
  </div>`;
}
function tableHTML(app, table) {
  if (!table) return UI.empty('暂无数据表', '请在建模设计器中创建数据表');
  const level = permLevel(app, table.id);
  if (level === 'none') {
    return `<div class="mr-perm-denied">${icon('lock', 30)}<div class="mr-perm-title">暂无该数据表权限</div>
      <div class="mr-perm-desc">当前角色「${esc(Biz.currentUser().role)}」未被授予「${esc(table.name)}」的访问权限。<br/>请联系应用负责人「${esc(app.owner)}」在建模设计器中调整权限矩阵。</div></div>`;
  }
  const writable = canWrite(level);
  const rows = filteredRows(app, table);
  const total = rows.length;
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  if (state.page > pages) state.page = pages;
  const pageRows = rows.slice((state.page - 1) * PAGE_SIZE, state.page * PAGE_SIZE);
  const columns = table.fields.filter(f => f.type !== 'textarea' && f.type !== 'file').slice(0, 7);
  return `<div class="table-wrap mr-table-wrap"><table class="data-table mr-table">
      <colgroup>${columns.map(() => '<col>').join('')}<col style="width:130px"></colgroup>
      <thead><tr>${columns.map(f => `<th>${esc(f.label)}${f.required ? '<span class="mr-req">*</span>' : ''}</th>`).join('')}<th>操作</th></tr></thead>
      <tbody>${pageRows.length ? pageRows.map(r => `<tr data-mr-row="${r.id}">
        ${columns.map(f => `<td>${cellHTML(f, r[f.name])}</td>`).join('')}
        <td><div class="mr-ops">
          ${writable ? `<span class="md-op" data-mr-edit="${r.id}">${icon('square-pen', 12)}编辑</span>` : ''}
          <span class="md-op" data-mr-detail="${r.id}">${icon('eye', 12)}详情</span>
          ${writable ? `<span class="md-op danger" data-mr-del="${r.id}">${icon('trash-2', 12)}删除</span>` : ''}
        </div></td>
      </tr>`).join('') : `<tr><td colspan="${columns.length + 1}"><div class="mr-empty">${icon('inbox', 30)}<div class="mr-empty-title">暂无数据记录</div><div class="mr-empty-desc">${writable ? '点击「新增记录」录入第一条数据' : '当前角色仅可查看，暂无数据'}</div></div></td></tr>`}
      </tbody>
    </table></div>
    <div class="mr-table-foot">
      <span class="table-tip">共 <b>${total}</b> 条记录${state.q ? `（关键字“${esc(state.q)}”）` : ''}${activeView() ? ` · 视图：${esc(activeView().name)}` : ''}</span>
      <div class="spacer"></div>
      ${writable ? `<button class="btn btn-sm btn-primary" data-mr-add>${icon('plus', 13)}新增记录</button>` : `<span class="mr-readonly">${icon('lock', 12)}只读权限</span>`}
      <button class="btn btn-sm" data-mr-export>${icon('download', 13)}导出 CSV</button>
      <div class="mr-pager">${UI.pager(total, state.page, PAGE_SIZE)}</div>
    </div>`;
}
function pageHTML() {
  const app = activeApp();
  const table = activeTable();
  return `<div class="page mr-page">
    <div class="page-head">
      <div>
        <div class="page-title">应用数据</div>
        <div class="page-desc">低代码建模数据运行时 · 数据来自数据模型定义，记录持久化于业务中台</div>
      </div>
      <div class="spacer"></div>
      <select class="select mr-app-select" data-mr-app>${Biz.modelApps().map(a => `<option value="${a.id}" ${a.id === app.id ? 'selected' : ''}>${esc(a.name)}（${esc(a.code)}）</option>`).join('')}</select>
      <button class="btn btn-sm" data-mr-designer>${icon('sliders-horizontal', 13)}建模设计器</button>
      <button class="btn btn-sm" data-mr-refresh>${icon('refresh-cw', 13)}刷新</button>
    </div>
    <div id="mrStats">${statsHTML(app, table)}</div>
    <div class="card mr-card">
      <div class="mr-card-head">
        <div class="mr-table-tabs">${(app.tables || []).map(t => `<span class="mr-table-tab ${t.id === (table || {}).id ? 'active' : ''}" data-mr-table="${t.id}">
          ${icon('table-2', 13)}${esc(t.name)}<em>${recordsOf(app.id, t.id).length}</em></span>`).join('')}</div>
        <div class="mr-card-actions">
          ${(table && (table.views || []).length) ? `<select class="select mr-view-select" data-mr-view>${table.views.map(v => `<option value="${v.id}" ${v.id === state.viewId ? 'selected' : ''}>${esc(v.name)}</option>`).join('')}</select>` : ''}
          <div class="mr-search">${icon('search', 13)}<input data-mr-q placeholder="搜索当前表记录" value="${esc(state.q)}" /></div>
        </div>
      </div>
      <div id="mrTableWrap">${tableHTML(app, table)}</div>
    </div>
    <div class="mr-tips">${icon('info', 13)}数据表、字段、视图与权限均在「建模设计器」中维护；运行时表单校验按字段定义（必填 / 唯一 / 长度 / 数字类型）实时生效。</div>
  </div>`;
}
function rerenderPage(ctx) {
  const content = document.querySelector('#pageContent');
  if (!content) return;
  content.innerHTML = pageHTML();
  mount(ctx);
}
function renderTableRegion() {
  const app = activeApp();
  const table = activeTable();
  const wrap = q('#mrTableWrap');
  if (wrap) wrap.innerHTML = tableHTML(app, table);
  const stats = q('#mrStats');
  if (stats) stats.innerHTML = statsHTML(app, table);
}
function selectedRecords(app, table) { return recordsOf(app.id, table.id); }

function openRecordForm(ctx, record = null) {
  const app = activeApp();
  const table = activeTable();
  const level = permLevel(app, table.id);
  if (!canWrite(level)) return UI.toast('当前角色无写入权限', 'error');
  const fields = table.fields.slice().sort((a, b) => a.order - b.order);
  const records = selectedRecords(app, table);
  UI.modal({
    title: `${record ? '编辑' : '新增'}记录 · ${table.name}`, size: 'lg',
    body: `<div class="mr-form-tip">${icon('info', 13)}数据模型：<b>${esc(app.name)} / ${esc(table.name)}</b> · 字段 ${fields.length} 个 · 记录写入业务中台 modelRecords</div>${recordFormHTML(fields, record || {})}`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-mr-save>${record ? '保存修改' : '新增记录'}</button>`,
    onMount(el, close) {
      el.querySelector('[data-mr-save]').addEventListener('click', () => {
        try {
          const data = collectRecordForm(el, fields, { records, excludeId: record ? record.id : null });
          if (record) {
            Biz.updateModelRecord(record.id, data);
            Biz.audit('低代码', `编辑应用数据：${app.name}/${table.name} ${record.id}`);
            UI.toast(`记录已更新（${table.name}）`);
          } else {
            Biz.addModelRecord(app.id, table.id, data);
            UI.toast(`记录已新增（${table.name}）`);
            state.page = 1;
          }
          close();
          rerenderPage(ctx);
        } catch (e) { UI.toast(e.message, 'error'); }
      });
    }
  });
}

function openRecordDetail(ctx, record) {
  const app = activeApp();
  const table = activeTable();
  const level = permLevel(app, table.id);
  const writable = canWrite(level);
  const fields = table.fields.slice().sort((a, b) => a.order - b.order);
  const relations = fields.filter(f => f.type === 'relation');
  const reverse = [];
  Biz.modelApps().forEach(a => (a.tables || []).forEach(t => (t.fields || []).forEach(f => {
    if (f.type === 'relation' && f.relation && f.relation.appId === app.id && f.relation.tableId === table.id) {
      const rels = recordsOf(a.id, t.id).filter(r => r[f.name] === record.id);
      rels.forEach(r => reverse.push({ app: a, table: t, field: f, record: r, label: r[f.relation.labelField] || r.name || r.id }));
    }
  })));
  const nameField = fields.find(f => f.name === 'name') || fields.find(f => f.name === 'code') || fields[0];
  UI.drawer({
    title: `<div class="mr-detail-title">${esc(fieldText(nameField || {}, record[nameField ? nameField.name : 'id']) || record.id)}<span class="tag tag-blue">${esc(table.name)}</span></div>`,
    width: 560,
    body: `<div class="mr-detail">
      <div class="mr-detail-meta">${icon('clock', 12)}创建于 ${fmtDT(record.createdAt)} · 更新于 ${fmtDT(record.updatedAt)}</div>
      <div class="mr-detail-grid">${fields.map(f => `<div class="mr-detail-row"><span>${esc(f.label)}${f.required ? '<i class="required">*</i>' : ''}</span><b>${f.type === 'relation' ? cellHTML(f, record[f.name]) : (f.type === 'textarea' ? `<div class="mr-detail-text">${esc(record[f.name] || '--')}</div>` : cellHTML(f, record[f.name]))}</b></div>`).join('')}</div>
      ${relations.length ? `<div class="mr-detail-section"><div class="mr-detail-sec-title">${icon('link-2', 13)}关联数据</div>${relations.map(f => { const rel = resolveRelation(f, record[f.name]); const target = relationTarget(f); return `<div class="mr-detail-rel"><span>${esc(f.label)}</span>${rel ? `<b>${esc(rel.label)}</b><em>${esc(target.app.name)} / ${esc(target.table.name)}</em>` : '<span class="text-3">未关联</span>'}</div>`; }).join('')}</div>` : ''}
      ${reverse.length ? `<div class="mr-detail-section"><div class="mr-detail-sec-title">${icon('git-branch', 13)}反向关联（${reverse.length} 条）</div>${reverse.map(x => `<div class="mr-detail-rel"><span>${esc(x.app.name)} / ${esc(x.table.name)}</span><b>${esc(x.label)}</b><em>${esc(x.field.label)}</em></div>`).join('')}</div>` : ''}
    </div>`,
    foot: `${writable ? `<button class="btn btn-danger" data-mr-detail-del>${icon('trash-2', 13)}删除</button><button class="btn btn-primary" data-mr-detail-edit>${icon('square-pen', 13)}编辑记录</button>` : '<button class="btn" data-close>关闭</button>'}`,
    onMount(el, close) {
      el.querySelector('[data-mr-detail-edit]')?.addEventListener('click', () => { close(); openRecordForm(ctx, record); });
      el.querySelector('[data-mr-detail-del]')?.addEventListener('click', () => { close(); deleteRecord(ctx, record); });
    }
  });
}

function deleteRecord(ctx, record) {
  const app = activeApp();
  const table = activeTable();
  UI.confirm({
    title: '删除记录', danger: true, okText: '删除',
    text: `确认删除「<b>${esc(record.name || record.code || record.id)}</b>」吗？<br/><span class="text-3">删除后不可恢复，操作将写入平台审计日志。</span>`,
    onOk() {
      Biz.removeModelRecord(record.id);
      Biz.audit('低代码', `删除应用数据：${app.name}/${table.name} ${record.id}`);
      UI.toast('记录已删除', 'warn');
      rerenderPage(ctx);
    }
  });
}

function exportCSV(ctx) {
  const app = activeApp();
  const table = activeTable();
  const rows = filteredRows(app, table);
  if (!rows.length) return UI.toast('当前没有可导出的数据', 'warn');
  const fields = table.fields.slice().sort((a, b) => a.order - b.order);
  const head = fields.map(f => f.label).join(',');
  const lines = rows.map(r => fields.map(f => `"${String(fieldText(f, r[f.name])).replace(/"/g, '""')}"`).join(','));
  const csv = '\ufeff' + [head, ...lines].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${app.name}_${table.name}_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  Biz.audit('导出', `导出应用数据：${app.name}/${table.name} ${rows.length} 条`);
  UI.toast(`已导出 ${rows.length} 条记录（CSV）`);
}

function mount(ctx) {
  const page = q('.mr-page');
  if (!page) return;
  page.addEventListener('click', (e) => {
    if (e.target.closest('[data-mr-designer]')) return navigate('/engine/model-designer' + (activeApp() ? `?app=${activeApp().id}` : ''));
    if (e.target.closest('[data-mr-refresh]')) { UI.toast('已刷新数据'); return rerenderPage(ctx); }
    const tableTab = e.target.closest('[data-mr-table]');
    if (tableTab) {
      state.tableId = tableTab.dataset.mrTable; state.page = 1;
      const t = activeTable(); const views = (t.views || []); state.viewId = ((views.find(v => v.isDefault) || views[0] || {}).id || '');
      return rerenderPage(ctx);
    }
    if (e.target.closest('[data-mr-add]')) return openRecordForm(ctx, null);
    if (e.target.closest('[data-mr-export]')) return exportCSV(ctx);
    const edit = e.target.closest('[data-mr-edit]');
    if (edit) { const r = recordsOf(activeApp().id, activeTable().id).find(x => x.id === edit.dataset.mrEdit); if (r) return openRecordForm(ctx, r); return; }
    const del = e.target.closest('[data-mr-del]');
    if (del) { const r = recordsOf(activeApp().id, activeTable().id).find(x => x.id === del.dataset.mrDel); if (r) return deleteRecord(ctx, r); return; }
    const detail = e.target.closest('[data-mr-detail]');
    if (detail) { const r = recordsOf(activeApp().id, activeTable().id).find(x => x.id === detail.dataset.mrDetail); if (r) return openRecordDetail(ctx, r); return; }
    const row = e.target.closest('tr[data-mr-row]');
    if (row && !e.target.closest('.mr-ops')) {
      const r = recordsOf(activeApp().id, activeTable().id).find(x => x.id === row.dataset.mrRow);
      if (r) return openRecordDetail(ctx, r);
    }
    const pg = e.target.closest('.pager .pg');
    if (pg && !pg.classList.contains('disabled') && !pg.classList.contains('active')) {
      const p = Number(pg.dataset.page);
      if (p > 0) { state.page = p; renderTableRegion(); }
    }
  });
  page.addEventListener('change', (e) => {
    const t = e.target;
    if (t.matches('[data-mr-app]')) { state.appId = t.value; state.tableId = ''; state.page = 1; state.q = ''; return rerenderPage(ctx); }
    if (t.matches('[data-mr-view]')) { state.viewId = t.value; state.page = 1; return renderTableRegion(); }
  });
  page.addEventListener('input', (e) => {
    const t = e.target;
    if (t.matches('[data-mr-q]')) {
      state.q = t.value; state.page = 1;
      renderTableRegion();
      const input = q('[data-mr-q]');
      if (input) { input.focus(); const len = input.value.length; try { input.setSelectionRange(len, len); } catch (err) { /* ignore */ } }
    }
  });
}

export default { render: (ctx) => { initState(ctx); return pageHTML(); }, mount, manualTabs: true };
