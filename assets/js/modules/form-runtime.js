/* ============================================================
   中建数智平台 · 低代码运行时 · 动态表单引擎（form-runtime）
   供「流程中心发起流程 / 表单设计器预览 / 流程设计器模拟发起」共用
   表单定义通过 Biz.saveFormDef 落库；本模块不负责页面路由
   ============================================================ */
import { Biz } from '../core/biz.js';
import * as UI from '../core/ui.js';
import { icon } from '../core/icons.js';

/* ---------------- 字段类型元数据（设计器与运行时共用） ---------------- */
export const FIELD_TYPES = {
  text: { label: '单行文本', icon: 'type', group: '基础字段', span: 1, desc: '单行文字录入，支持长度与格式校验' },
  textarea: { label: '多行文本', icon: 'align-left', group: '基础字段', span: 2, desc: '多行文字录入，适合说明与备注' },
  number: { label: '数字', icon: 'hash', group: '基础字段', span: 1, desc: '仅允许输入数字，可配置精度' },
  money: { label: '金额', icon: 'coins', group: '基础字段', span: 1, desc: '金额格式录入，自动千分位展示' },
  date: { label: '日期', icon: 'calendar', group: '基础字段', span: 1, desc: '日期选择，支持范围限制' },
  time: { label: '时间', icon: 'clock', group: '基础字段', span: 1, desc: '时间选择控件，默认精确到分钟' },
  select: { label: '下拉框', icon: 'chevron-down', group: '选择字段', span: 1, desc: '下拉选择，支持选项配置' },
  radio: { label: '单选框', icon: 'circle-dot', group: '选择字段', span: 1, desc: '单项选择，选项平铺展示' },
  checkbox: { label: '复选框', icon: 'square-check-big', group: '选择字段', span: 1, desc: '多项选择，提交数组数据' },
  user: { label: '人员选择', icon: 'user-round', group: '选择字段', span: 1, desc: '从组织架构中选择人员' },
  dept: { label: '部门选择', icon: 'building-2', group: '选择字段', span: 1, desc: '选择组织部门，支持多层级' },
  attachment: { label: '附件上传', icon: 'paperclip', group: '高级字段', span: 2, desc: '支持 PDF / Word / Excel 等附件' },
  image: { label: '图片', icon: 'image', group: '高级字段', span: 2, desc: '上传图片，支持预览与压缩' },
  detail: { label: '明细表', icon: 'table-2', group: '高级字段', span: 2, desc: '子表数据录入，支持多行明细' },
  textnote: { label: '说明文字', icon: 'info', group: '高级字段', span: 2, desc: '展示说明性文字，不参与提交' },
  divider: { label: '分割线', icon: 'align-center', group: '高级字段', span: 2, desc: '用于表单区域分隔' }
};
export const RULES = [
  { value: 'none', label: '无校验' }, { value: 'required', label: '必填校验' }, { value: 'number', label: '数字校验' },
  { value: 'money', label: '金额格式' }, { value: 'email', label: '邮箱格式' }, { value: 'phone', label: '手机号格式' }, { value: 'length', label: '长度限制' }
];
export const DETAIL_COLUMNS = [
  { key: 'name', label: '物资名称', type: 'text' },
  { key: 'spec', label: '规格型号', type: 'text' },
  { key: 'qty', label: '数量', type: 'number' },
  { key: 'price', label: '单价（元）', type: 'money' },
  { key: 'amount', label: '金额（元）', type: 'money' }
];

const clone = (o) => JSON.parse(JSON.stringify(o));
const today = () => new Date().toISOString().slice(0, 10);
const esc = (s) => UI.esc(s);

/* ---------------- 默认表单定义（幂等种子） ---------------- */
function f(key, type, label, extra = {}) {
  const meta = FIELD_TYPES[type] || FIELD_TYPES.text;
  return {
    id: 'f_' + key, key, type, label,
    group: extra.group || '申请信息',
    required: !!extra.required, readonly: !!extra.readonly,
    defaultValue: extra.defaultValue != null ? extra.defaultValue : '',
    placeholder: extra.placeholder || '',
    rule: extra.rule || (extra.required ? 'required' : 'none'),
    span: extra.span || meta.span,
    options: extra.options || [],
    columns: extra.columns || (type === 'detail' ? clone(DETAIL_COLUMNS) : []),
    visibleRoles: extra.visibleRoles || [],
    editableRoles: extra.editableRoles || []
  };
}

export const DEFAULT_FORM_DEFS = [
  {
    id: 'form_purchase', key: 'form-purchase', name: '采购申请单', category: '采购审批',
    desc: '采购管理部标准采购申请表单，覆盖设备、服务与工程类采购。',
    icon: 'shopping-cart', status: 'published', version: 3, owner: '采购管理部', createdAt: today(),
    fields: [
      f('requestNo', 'text', '采购申请单号', { readonly: true, placeholder: '系统自动生成' }),
      f('applyDept', 'dept', '申请部门', { required: true, placeholder: '请选择申请部门' }),
      f('purchaseOwner', 'user', '采购负责人', { required: true, placeholder: '请选择采购负责人' }),
      f('purchaseType', 'select', '采购类型', { required: true, placeholder: '请选择采购类型', options: ['设备采购', '服务采购', '工程采购', '办公用品'] }),
      f('expectDate', 'date', '期望到货日期', { required: true, placeholder: '请选择期望到货日期' }),
      f('amount', 'money', '采购金额', { required: true, rule: 'money', placeholder: '请输入采购金额（元）' }),
      f('supplier', 'select', '供应商', { required: true, placeholder: '请选择供应商', options: ['华为技术有限公司', '浪潮电子信息产业股份有限公司', '广联达科技股份有限公司', '阿里云计算有限公司'] }),
      f('settleType', 'radio', '结算方式', { required: true, defaultValue: '月结', options: ['月结', '货到付款', '预付'] }),
      f('remark', 'textarea', '采购说明', { span: 2, placeholder: '请填写采购用途、技术参数等说明信息' }),
      f('attachments', 'attachment', '附件上传'),
      f('items', 'detail', '采购明细', { group: '采购明细' }),
      f('note', 'textnote', '说明文字', { group: '采购明细', span: 2, defaultValue: '以上信息经部门负责人审批后，自动同步至采购管理部与财务资金部。' })
    ]
  },
  {
    id: 'form_expense', key: 'form-expense', name: '费用报销单', category: '财务审批',
    desc: '差旅、客户接待、办公等费用报销申请，提交后进入财务审批流程。',
    icon: 'receipt', status: 'published', version: 2, owner: '财务资金部', createdAt: today(),
    fields: [
      f('title', 'text', '报销事由', { required: true, placeholder: '请填写报销事由' }),
      f('expenseType', 'select', '费用类型', { required: true, options: ['差旅费', '客户接待费', '办公用品费', '培训费', '其他'] }),
      f('amount', 'money', '报销金额', { required: true, rule: 'money', placeholder: '请输入报销金额（元）' }),
      f('happenDate', 'date', '发生日期', { required: true }),
      f('dept', 'dept', '费用归属部门', { required: true }),
      f('invoiceCount', 'number', '发票张数', { placeholder: '请输入发票张数' }),
      f('remark', 'textarea', '费用说明', { span: 2, placeholder: '请填写费用明细与说明' }),
      f('attachments', 'attachment', '发票附件')
    ]
  },
  {
    id: 'form_leave', key: 'form-leave', name: '请假申请单', category: '人事审批',
    desc: '员工请假申请，自动关联考勤与部门负责人审批。',
    icon: 'calendar', status: 'draft', version: 1, owner: '人力资源部', createdAt: today(),
    fields: [
      f('leaveType', 'radio', '请假类型', { required: true, options: ['事假', '病假', '年假', '调休'] }),
      f('startDate', 'date', '开始日期', { required: true }),
      f('endDate', 'date', '结束日期', { required: true }),
      f('days', 'number', '请假天数', { required: true, placeholder: '请输入请假天数' }),
      f('reason', 'textarea', '请假事由', { span: 2, required: true, placeholder: '请填写请假原因' }),
      f('handover', 'text', '工作交接人', { placeholder: '请填写工作交接人' })
    ]
  }
];

/* 内置流程默认绑定表单（一次性迁移，已经绑定则跳过） */
const DEFAULT_FLOW_FORMS = { f009: 'form-purchase', f016: 'form-expense', f018: 'form-leave' };

/* ============================================================
   读取 / 规范化
   ============================================================ */
export function ensureDefaultForms() {
  const existing = new Set(Biz.formDefs().map(d => d.key));
  let seeded = 0;
  DEFAULT_FORM_DEFS.forEach(def => {
    if (existing.has(def.key)) return;
    Biz.saveFormDef({ ...clone(def), updatedAt: new Date().toISOString() });
    seeded++;
  });
  let bound = 0;
  Object.entries(DEFAULT_FLOW_FORMS).forEach(([flowKey, formKey]) => {
    const flow = Biz.flowDef(flowKey);
    const form = getForm(formKey);
    if (flow && form && !flow.formKey) {
      Biz.saveFlowDef({ ...flow, formKey: form.key, formName: form.name, published: flow.published !== false });
      bound++;
    }
  });
  /* 迁移：把带表单快照标识的流程实例补齐 formKey（流程详情按 formKey 只读动态渲染） */
  try {
    let changed = false;
    Biz.instances({ pageSize: 9999 }).rows.forEach(inst => {
      if (!inst.formKey && inst.form && inst.form.__formKey) {
        inst.formKey = inst.form.__formKey;
        inst.formName = inst.form.__formName || inst.formKey;
        changed = true;
      }
    });
    if (changed) Biz.persist();
  } catch (e) { /* ignore */ }
  /* 为 95 条流程中未绑定表单的定义自动生成表单并绑定（幂等） */
  const auto = ensureAutoFlowForms();
  return { seeded, bound, autoCreated: auto.created, coverage: auto.coverage };
}

/* ============================================================
   流程自动表单：按 Biz.flowDefs[].fields 元数据生成并绑定（幂等）
   ============================================================ */
const AUTO_FORM_SEED = 'auto-flow-forms-v1';
const FALLBACK_FLOW_FIELDS = [
  { key: 'title', label: '标题', type: 'text', required: true, span: 2 },
  { key: 'amount', label: '金额（元）', type: 'money' },
  { key: 'happenDate', label: '日期', type: 'date' },
  { key: 'type', label: '业务类型', type: 'text' },
  { key: 'reason', label: '申请事由', type: 'textarea', span: 2 }
];

function flowFieldToFormField(flowKey, f0, idx) {
  const key = f0.key || 'field_' + (idx + 1);
  const type = FIELD_TYPES[f0.type] ? f0.type
    : f0.type === 'date' ? 'date' : f0.type === 'money' ? 'money'
      : f0.type === 'textarea' ? 'textarea' : f0.type === 'number' ? 'number'
        : f0.type === 'select' ? 'select' : 'text';
  const label = f0.label || key;
  return {
    id: 'f_' + flowKey + '_' + key,
    key, type, label, group: f0.group || '申请信息',
    required: !!f0.required, readonly: !!f0.readonly,
    defaultValue: f0.defaultValue != null ? f0.defaultValue : '',
    placeholder: f0.placeholder || (['date', 'select', 'user', 'dept'].includes(type) ? '请选择' + label : '请输入' + label),
    rule: f0.required ? 'required' : (type === 'money' ? 'money' : 'none'),
    span: f0.span === 2 ? 2 : (type === 'textarea' ? 2 : 1),
    options: Array.isArray(f0.options) ? f0.options.slice() : [],
    columns: [], visibleRoles: [], editableRoles: [], tip: ''
  };
}

export function buildAutoFormDef(flow) {
  const fields = (Array.isArray(flow.fields) && flow.fields.length ? flow.fields : FALLBACK_FLOW_FIELDS)
    .map((f0, i) => flowFieldToFormField(flow.key, f0, i));
  return {
    id: 'form_auto_' + flow.key, key: 'auto-' + flow.key, name: flow.name,
    category: flow.category || '行政审批',
    desc: (flow.category || '') + ' · ' + flow.name + '（依据流程字段元数据自动生成，可在表单设计器中调整后发布）',
    icon: flow.icon || 'file-text', status: 'published', version: 1,
    owner: flow.owner || Biz.currentUser().dept, createdAt: today(),
    auto: true, sourceFlow: flow.key, fields
  };
}

export function flowFormCoverage() {
  const flows = Biz.flowDefs || [];
  const formKeys = new Set((Biz.formDefs ? Biz.formDefs() : []).map(d => d.key));
  const covered = flows.filter(f => f.formKey && formKeys.has(f.formKey)).length;
  return { total: flows.length, covered, coverage: flows.length ? Math.round(covered / flows.length * 1000) / 10 : 0 };
}

export function ensureAutoFlowForms() {
  const flows = (Biz.flowDefs || []).slice();
  if (!flows.length) return { created: 0, bound: 0, total: 0, coverage: 0 };
  const formMap = new Map((Biz.formDefs ? Biz.formDefs() : []).map(d => [d.key, d]));
  const missing = flows.filter(f => !(f.formKey && formMap.has(f.formKey)));
  if (!missing.length) {
    try { Biz.seedOnce(AUTO_FORM_SEED, () => {}); } catch (e) { /* ignore */ }
    const c = flowFormCoverage();
    return { created: 0, bound: 0, total: c.total, coverage: c.coverage };
  }
  let created = 0;
  let bound = 0;
  /* 批量落库：暂时静默 persist，最后统一持久化一次，避免 90+ 次全量写 localStorage */
  const realPersist = Biz.persist;
  Biz.persist = () => {};
  try {
    missing.forEach(flow => {
      let form = flow.formKey ? formMap.get(flow.formKey) : null;
      if (!form) {
        const draft = buildAutoFormDef(flow);
        if (!formMap.has(draft.key)) {
          form = Biz.saveFormDef(draft);
          formMap.set(form.key, form);
          created++;
        } else form = formMap.get(draft.key);
      }
      if (form) {
        Biz.saveFlowDef({ ...flow, formKey: form.key, formName: form.name, published: flow.published !== false });
        bound++;
      }
    });
  } finally {
    Biz.persist = realPersist;
  }
  try { Biz.audit('低代码', `自动生成并绑定 ${created} 个流程表单（覆盖率 ${flowFormCoverage().coverage}%）`); } catch (e) { /* ignore */ }
  Biz.persist();
  try { Biz.seedOnce(AUTO_FORM_SEED, () => {}); } catch (e) { /* ignore */ }
  const c = flowFormCoverage();
  return { created, bound, total: c.total, coverage: c.coverage };
}


/* ============================================================
   业务表单模板库（32 个内置模板，一键套用生成 Biz 表单定义）
   ============================================================ */
function tpl(id, name, category, icon, desc, fields) {
  return { key: 'tpl-' + id, name, category, icon, desc, fields };
}

export const FORM_TEMPLATES = [
  /* ---- 人事审批 ---- */
  tpl('leave', '请假单', '人事审批', 'calendar', '员工请假申请，自动关联考勤与部门负责人审批', [
    f('leaveType', 'radio', '请假类型', { required: true, options: ['事假', '病假', '年假', '调休'] }),
    f('startDate', 'date', '开始日期', { required: true }),
    f('endDate', 'date', '结束日期', { required: true }),
    f('days', 'number', '请假天数', { required: true, placeholder: '请输入请假天数' }),
    f('reason', 'textarea', '请假事由', { span: 2, required: true, placeholder: '请填写请假原因' }),
    f('handover', 'text', '工作交接人', { placeholder: '请填写工作交接人' })
  ]),
  tpl('overtime', '加班单', '人事审批', 'clock-3', '员工加班申请与调休备案', [
    f('overtimeDate', 'date', '加班日期', { required: true }),
    f('startTime', 'time', '开始时间', { required: true }),
    f('endTime', 'time', '结束时间', { required: true }),
    f('hours', 'number', '加班时长（小时）', { required: true }),
    f('compensateType', 'select', '补偿方式', { required: true, options: ['调休', '加班费'] }),
    f('reason', 'textarea', '加班事由', { span: 2, required: true })
  ]),
  tpl('trip', '出差单', '人事审批', 'map-pin', '员工出差申请与行程备案', [
    f('tripFrom', 'text', '出发地', { required: true }),
    f('tripTo', 'text', '目的地', { required: true }),
    f('startDate', 'date', '开始日期', { required: true }),
    f('endDate', 'date', '结束日期', { required: true }),
    f('days', 'number', '出差天数'),
    f('amount', 'money', '预计费用（元）'),
    f('reason', 'textarea', '出差事由', { span: 2, required: true })
  ]),
  /* ---- 财务审批 ---- */
  tpl('expense', '报销单', '财务审批', 'receipt', '差旅、客户接待、办公等费用报销申请', [
    f('title', 'text', '报销事由', { required: true }),
    f('expenseType', 'select', '费用类型', { required: true, options: ['差旅费', '客户接待费', '办公用品费', '培训费', '其他'] }),
    f('amount', 'money', '报销金额', { required: true, rule: 'money' }),
    f('happenDate', 'date', '发生日期', { required: true }),
    f('dept', 'dept', '费用归属部门', { required: true }),
    f('invoiceCount', 'number', '发票张数'),
    f('remark', 'textarea', '费用说明', { span: 2, placeholder: '请填写费用明细与说明' }),
    f('attachments', 'attachment', '发票附件')
  ]),
  tpl('loan', '借款单', '财务审批', 'hand-coins', '员工因公借款申请', [
    f('borrower', 'user', '借款人', { required: true }),
    f('amount', 'money', '借款金额', { required: true, rule: 'money' }),
    f('loanDate', 'date', '借款日期', { required: true }),
    f('expectRepayDate', 'date', '预计还款日期'),
    f('purpose', 'textarea', '借款用途', { span: 2, required: true })
  ]),
  tpl('payment', '付款单', '财务审批', 'banknote', '合同付款、预付、尾款等对外付款申请', [
    f('payee', 'text', '收款单位', { required: true }),
    f('amount', 'money', '付款金额', { required: true, rule: 'money' }),
    f('payType', 'select', '付款类型', { required: true, options: ['合同付款', '预付款', '尾款', '其他'] }),
    f('contractNo', 'text', '关联合同编号'),
    f('payDate', 'date', '申请付款日期', { required: true }),
    f('remark', 'textarea', '付款说明', { span: 2 })
  ]),
  tpl('request', '请款单', '财务审批', 'wallet', '项目/活动用款请款申请', [
    f('title', 'text', '请款事由', { required: true }),
    f('amount', 'money', '请款金额', { required: true, rule: 'money' }),
    f('useDate', 'date', '用款日期', { required: true }),
    f('reason', 'textarea', '用途说明', { span: 2, required: true }),
    f('attachments', 'attachment', '附件')
  ]),
  tpl('budget', '预算申请', '财务审批', 'chart-pie', '部门年度/项目专项/活动预算申请', [
    f('dept', 'dept', '申请部门', { required: true }),
    f('budgetType', 'select', '预算类型', { required: true, options: ['部门年度预算', '项目专项预算', '活动预算', '其他'] }),
    f('amount', 'money', '预算金额', { required: true, rule: 'money' }),
    f('period', 'text', '预算期间', { placeholder: '如：2027 年度' }),
    f('reason', 'textarea', '预算说明', { span: 2, required: true })
  ]),
  /* ---- 行政审批 ---- */
  tpl('seal', '用印申请', '行政审批', 'stamp', '公章/合同章/财务章等用印申请', [
    f('sealType', 'select', '印章类型', { required: true, options: ['公章', '合同专用章', '财务专用章', '法人章'] }),
    f('fileCount', 'number', '用印文件份数', { required: true }),
    f('useDate', 'date', '用印日期', { required: true }),
    f('applicant', 'user', '经办人', { required: true }),
    f('reason', 'textarea', '用印事由', { span: 2, required: true }),
    f('attachments', 'attachment', '用印文件')
  ]),
  tpl('certificate', '证照借用', '行政审批', 'id-card', '营业执照、资质证书等证照借用', [
    f('certType', 'select', '证照类型', { required: true, options: ['营业执照', '资质证书', '开户许可证', '其他'] }),
    f('borrowDate', 'date', '借用日期', { required: true }),
    f('returnDate', 'date', '归还日期', { required: true }),
    f('reason', 'textarea', '借用事由', { span: 2, required: true })
  ]),
  tpl('archive', '档案借阅', '行政审批', 'archive', '档案资料借阅与归还登记', [
    f('archiveNo', 'text', '档案编号', { required: true }),
    f('archiveTitle', 'text', '档案名称', { required: true }),
    f('borrowDate', 'date', '借阅日期', { required: true }),
    f('returnDate', 'date', '归还日期'),
    f('purpose', 'textarea', '借阅用途', { span: 2 })
  ]),
  tpl('receive', '收文', '行政审批', 'inbox', '外部来文登记与传阅', [
    f('docNo', 'text', '来文编号', { required: true }),
    f('title', 'text', '来文标题', { required: true }),
    f('fromDept', 'text', '来文单位'),
    f('receiveDate', 'date', '收文日期', { required: true }),
    f('summary', 'textarea', '内容摘要', { span: 2 }),
    f('attachments', 'attachment', '来文附件')
  ]),
  tpl('send', '发文', '行政审批', 'send', '公司文件拟稿与发文审批', [
    f('title', 'text', '文件标题', { required: true }),
    f('docType', 'select', '文件类型', { required: true, options: ['通知', '通报', '请示', '报告', '函'] }),
    f('toDept', 'text', '主送单位'),
    f('issueDate', 'date', '拟发日期', { required: true }),
    f('content', 'textarea', '正文摘要', { span: 2, required: true })
  ]),
  tpl('sign', '签报', '行政审批', 'file-pen-line', '内部签报事项请示', [
    f('title', 'text', '签报标题', { required: true }),
    f('urgency', 'radio', '紧急程度', { required: true, options: ['普通', '加急', '特急'] }),
    f('content', 'textarea', '签报内容', { span: 2, required: true }),
    f('attachments', 'attachment', '附件')
  ]),
  tpl('contractSeal', '合同用印', '合同审批', 'stamp', '合同盖章用印审批', [
    f('contractName', 'text', '合同名称', { required: true }),
    f('contractNo', 'text', '合同编号'),
    f('sealCount', 'number', '用印份数', { required: true }),
    f('useDate', 'date', '用印日期', { required: true }),
    f('remark', 'textarea', '备注', { span: 2 })
  ]),
  tpl('vehicle', '用车', '行政审批', 'car', '公务用车申请与调度', [
    f('useDate', 'date', '用车日期', { required: true }),
    f('useTime', 'text', '用车时段', { placeholder: '如：09:00-12:00' }),
    f('destination', 'text', '目的地', { required: true }),
    f('passengers', 'number', '乘车人数', { required: true }),
    f('reason', 'textarea', '用车事由', { span: 2, required: true })
  ]),
  tpl('reception', '接待', '行政审批', 'coffee', '客户/来宾接待申请与预算', [
    f('guestName', 'text', '来访人', { required: true }),
    f('guestUnit', 'text', '来访单位'),
    f('visitDate', 'date', '来访日期', { required: true }),
    f('personCount', 'number', '接待人数', { required: true }),
    f('budget', 'money', '接待预算'),
    f('remark', 'textarea', '接待安排', { span: 2 })
  ]),
  tpl('meal', '用餐', '行政审批', 'utensils', '工作餐/客户接待餐申请', [
    f('mealDate', 'date', '用餐日期', { required: true }),
    f('mealType', 'select', '用餐类型', { required: true, options: ['工作餐', '客户接待餐', '加班餐'] }),
    f('personCount', 'number', '用餐人数', { required: true }),
    f('amount', 'money', '预计费用'),
    f('remark', 'textarea', '备注', { span: 2 })
  ]),
  tpl('supplies', '办公用品', '行政审批', 'package', '办公用品申领', [
    f('itemName', 'text', '物品名称', { required: true }),
    f('quantity', 'number', '申领数量', { required: true }),
    f('amount', 'money', '预计金额'),
    f('useDept', 'dept', '使用部门'),
    f('remark', 'textarea', '用途说明', { span: 2 })
  ]),
  tpl('express', '快递', '行政审批', 'truck', '公司快递寄件申请', [
    f('receiver', 'text', '收件人', { required: true }),
    f('receiveUnit', 'text', '收件单位'),
    f('sendDate', 'date', '寄件日期', { required: true }),
    f('expressType', 'select', '快递类型', { options: ['顺丰', 'EMS', '京东', '其他'] }),
    f('trackingNo', 'text', '快递单号')
  ]),
  tpl('bus', '班车', '行政审批', 'bus', '员工班车乘坐申请', [
    f('rideDate', 'date', '乘车日期', { required: true }),
    f('route', 'select', '班车线路', { required: true, options: ['一号线', '二号线', '三号线', '四号线'] }),
    f('direction', 'radio', '乘车方向', { required: true, options: ['上班', '下班'] }),
    f('name', 'text', '乘车人', { required: true })
  ]),
  tpl('notice', '公告', '行政审批', 'megaphone', '公司公告发布审批', [
    f('title', 'text', '公告标题', { required: true }),
    f('announceType', 'select', '公告类型', { required: true, options: ['通知', '公告', '制度', '人事任免'] }),
    f('publishDate', 'date', '发布日期', { required: true }),
    f('content', 'textarea', '公告内容', { span: 2, required: true }),
    f('attachments', 'attachment', '附件')
  ]),
  /* ---- 采购审批 ---- */
  tpl('purchase', '采购申请', '采购审批', 'shopping-cart', '采购管理部标准采购申请', [
    f('purchaseType', 'select', '采购类型', { required: true, options: ['设备采购', '服务采购', '工程采购', '办公用品'] }),
    f('itemName', 'text', '采购内容', { required: true }),
    f('amount', 'money', '采购金额', { required: true, rule: 'money' }),
    f('expectDate', 'date', '期望到货日期', { required: true }),
    f('supplier', 'select', '建议供应商', { options: ['华为技术有限公司', '浪潮电子信息产业股份有限公司', '广联达科技股份有限公司', '阿里云计算有限公司'] }),
    f('reason', 'textarea', '采购说明', { span: 2, required: true })
  ]),
  tpl('inquiry', '询价单', '采购审批', 'search', '采购询价比价申请', [
    f('inquiryTitle', 'text', '询价主题', { required: true }),
    f('supplierCount', 'number', '拟询价供应商数', { required: true }),
    f('quoteDeadline', 'date', '报价截止日期', { required: true }),
    f('items', 'textarea', '需求清单', { span: 2, required: true }),
    f('remark', 'textarea', '备注', { span: 2 })
  ]),
  tpl('quality', '质检单', '采购审批', 'badge-check', '到货质量检验申请', [
    f('orderNo', 'text', '采购订单号', { required: true }),
    f('checkDate', 'date', '检验日期', { required: true }),
    f('checkResult', 'radio', '检验结果', { required: true, options: ['合格', '不合格', '让步接收'] }),
    f('defectDesc', 'textarea', '缺陷描述', { span: 2 }),
    f('attachments', 'attachment', '检验附件')
  ]),
  tpl('return', '退货单', '采购审批', 'package', '采购退货申请', [
    f('orderNo', 'text', '采购订单号', { required: true }),
    f('returnReason', 'select', '退货原因', { required: true, options: ['质量问题', '数量短缺', '规格不符', '其他'] }),
    f('returnQty', 'number', '退货数量', { required: true }),
    f('amount', 'money', '退货金额'),
    f('remark', 'textarea', '退货说明', { span: 2 })
  ]),
  /* ---- 客服审批 ---- */
  tpl('ticket', '工单', '客服审批', 'headset', '客户服务工单登记与处理', [
    f('title', 'text', '工单标题', { required: true }),
    f('customerName', 'text', '客户名称', { required: true }),
    f('level', 'select', '紧急程度', { required: true, options: ['一般', '紧急', '严重'] }),
    f('content', 'textarea', '问题描述', { span: 2, required: true }),
    f('attachments', 'attachment', '附件')
  ]),
  tpl('visit', '回访', '客服审批', 'phone-call', '客户满意度回访登记', [
    f('customerName', 'text', '客户名称', { required: true }),
    f('visitDate', 'date', '回访日期', { required: true }),
    f('satisfaction', 'radio', '满意度', { required: true, options: ['非常满意', '满意', '一般', '不满意'] }),
    f('feedback', 'textarea', '客户反馈', { span: 2 })
  ]),
  tpl('renew', '续约', '客服审批', 'refresh-cw', '客户合同/服务续约申请', [
    f('contractName', 'text', '续约合同/服务', { required: true }),
    f('renewMonths', 'number', '续约月数', { required: true }),
    f('amount', 'money', '续约金额', { rule: 'money' }),
    f('renewDate', 'date', '续约日期', { required: true }),
    f('reason', 'textarea', '续约说明', { span: 2 })
  ]),
  /* ---- 项目审批 ---- */
  tpl('weekly', '项目周报', '项目审批', 'clipboard-list', '项目每周进展与风险上报', [
    f('projectName', 'text', '项目名称', { required: true }),
    f('weekRange', 'text', '周次范围', { required: true, placeholder: '如：第 46 周（11.09-11.15）' }),
    f('progress', 'textarea', '本周进展', { span: 2, required: true }),
    f('risk', 'textarea', '风险与问题', { span: 2 })
  ]),
  tpl('risk', '项目风险', '项目审批', 'triangle-alert', '项目风险登记与处置措施上报', [
    f('projectName', 'text', '项目名称', { required: true }),
    f('riskLevel', 'radio', '风险等级', { required: true, options: ['高', '中', '低'] }),
    f('riskDesc', 'textarea', '风险描述', { span: 2, required: true }),
    f('measure', 'textarea', '处置措施', { span: 2, required: true })
  ]),
  /* ---- 市场审批 ---- */
  tpl('activity', '市场活动', '市场审批', 'store', '市场活动立项与预算申请', [
    f('activityName', 'text', '活动名称', { required: true }),
    f('activityDate', 'date', '活动日期', { required: true }),
    f('budget', 'money', '活动预算', { required: true, rule: 'money' }),
    f('location', 'text', '活动地点'),
    f('purpose', 'textarea', '活动目的与方案', { span: 2, required: true }),
    f('attachments', 'attachment', '方案附件')
  ])
];

export function templateFieldColor(type) {
  const g = (FIELD_TYPES[type] || {}).group;
  return g === '选择字段' ? 'purple' : g === '高级字段' ? 'gold' : 'blue';
}

export function listFormTemplates(opts = {}) {
  const { q = '', category = '' } = opts || {};
  const kw = String(q || '').toLowerCase();
  return FORM_TEMPLATES.filter(t =>
    (!category || t.category === category) &&
    (!kw || (`${t.name}${t.category}${t.desc}${t.key}`).toLowerCase().includes(kw))
  );
}

export function getFormTemplate(key) {
  return FORM_TEMPLATES.find(t => t.key === key || t.name === key) || null;
}

export function templateFormDef(tplKey, opts = {}) {
  const t = getFormTemplate(tplKey);
  if (!t) throw new Error('表单模板不存在');
  return {
    id: '', key: opts.key || ('tpl-' + t.key.replace(/^tpl-/, '') + '-' + Date.now().toString(36)),
    name: opts.name || t.name, category: opts.category || t.category,
    desc: opts.desc || t.desc, icon: t.icon || 'file-text',
    status: opts.status === 'published' ? 'published' : 'draft', version: 1,
    owner: opts.owner || Biz.currentUser().dept, createdAt: today(),
    template: t.key,
    fields: t.fields.map((fd, i) => ({ ...clone(fd), id: 'f_' + (fd.key || i) + '_' + i, group: fd.group || '申请信息' }))
  };
}

export function applyFormTemplate(tplKey, opts = {}) {
  const t = getFormTemplate(tplKey);
  if (!t) throw new Error('表单模板不存在');
  const def = templateFormDef(tplKey, opts);
  const saved = Biz.saveFormDef(def);
  try { Biz.audit('低代码', `套用表单模板：${t.name} → ${saved.name}`); Biz.persist(); } catch (e) { /* ignore */ }
  return saved;
}

export function listForms(opts = {}) {
  const { publishedOnly = false, q = '' } = opts || {};
  let rows = Biz.formDefs().slice();
  if (publishedOnly) rows = rows.filter(d => d.status === 'published');
  if (q) {
    const kw = String(q).toLowerCase();
    rows = rows.filter(d => (`${d.name || ''}${d.key || ''}${d.desc || ''}${d.category || ''}`).toLowerCase().includes(kw));
  }
  return rows.sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
}

export function getForm(key) {
  if (!key) return null;
  if (typeof key === 'object') return normalizeForm(key);
  if (Biz.formDef) return Biz.formDef(key) || null;
  const defs = Biz.formDefs ? Biz.formDefs() : [];
  return defs.find(d => d.key === key || d.id === key || d.name === key) || null;
}

export function normalizeForm(def) {
  const d = def || {};
  return {
    id: d.id || d.key || 'form_unknown',
    key: d.key || d.id || 'form-unknown',
    name: d.name || '未命名表单',
    category: d.category || '',
    desc: d.desc || '',
    icon: d.icon || 'file-text',
    status: d.status === 'published' ? 'published' : 'draft',
    version: Number(d.version) || 1,
    owner: d.owner || Biz.currentUser().dept,
    createdAt: d.createdAt || today(),
    updatedAt: d.updatedAt || '',
    fields: (Array.isArray(d.fields) ? d.fields : []).map((x, i) => {
      const meta = FIELD_TYPES[x.type] || FIELD_TYPES.text;
      return {
        id: x.id || 'f_' + (x.key || i),
        key: x.key || 'field_' + (i + 1),
        type: FIELD_TYPES[x.type] ? x.type : 'text',
        label: x.label || meta.label,
        group: x.group || '申请信息',
        required: !!x.required,
        readonly: !!x.readonly,
        defaultValue: x.defaultValue != null ? x.defaultValue : '',
        placeholder: x.placeholder || '',
        rule: RULES.some(r => r.value === x.rule) ? x.rule : (x.required ? 'required' : 'none'),
        span: x.span === 2 ? 2 : (x.span === 1 ? 1 : meta.span),
        options: Array.isArray(x.options) ? x.options.filter(o => o !== '' && o != null) : [],
        columns: x.type === 'detail' ? (Array.isArray(x.columns) && x.columns.length ? x.columns : clone(DETAIL_COLUMNS)) : [],
        visibleRoles: Array.isArray(x.visibleRoles) ? x.visibleRoles : [],
        editableRoles: Array.isArray(x.editableRoles) ? x.editableRoles : [],
        tip: x.tip || ''
      };
    })
  };
}

/* 分组（保持字段出现顺序） */
function groupedFields(def) {
  const groups = [];
  def.fields.forEach(fd => {
    let g = groups.find(x => x.title === fd.group);
    if (!g) { g = { title: fd.group || '表单信息', fields: [] }; groups.push(g); }
    g.fields.push(fd);
  });
  return groups;
}

function roleVisible(fd, role) {
  if (fd.visibleRoles && fd.visibleRoles.length) return fd.visibleRoles.includes(role);
  return true;
}
function roleEditable(fd, role) {
  if (fd.editableRoles && fd.editableRoles.length) return fd.editableRoles.includes(role);
  return true;
}
function optionList(fd) {
  if (fd.type === 'user') return Biz.userOptions().map(x => ({ value: x, label: x }));
  if (fd.type === 'dept') {
    const depts = Biz.all('employees').map(e => e.dept);
    if (!depts.length) depts.push('数字化管理部', '采购管理部', '财务资金部', '人力资源部', '项目管理部');
    return [...new Set(depts)].map(x => ({ value: x, label: x }));
  }
  return (fd.options || []).map(o => (typeof o === 'string' ? { value: o, label: o } : o));
}

/* ============================================================
   渲染
   ============================================================ */
function renderDetail(fd, value, ro) {
  const columns = fd.columns && fd.columns.length ? fd.columns : DETAIL_COLUMNS;
  let rows = Array.isArray(value) && value.length ? value : [{}, {}];
  if (rows.length < 1) rows = [{}];
  const rowHTML = (row, idx) => `<tr>
    <td class="fr-detail-no">${idx + 1}</td>
    ${columns.map(c => `<td><input class="input input-sm" data-fr-col="${esc(c.key)}" data-fr-type="${esc(c.type || 'text')}" value="${esc(row[c.key] != null ? row[c.key] : '')}" placeholder="${esc(c.label || '')}" ${ro ? 'disabled' : ''}></td>`).join('')}
    ${ro ? '' : `<td class="fr-detail-op"><button type="button" class="fr-icon-btn danger" data-fr-delrow title="删除行">${icon('x', 13)}</button></td>`}
  </tr>`;
  return `<div class="fr-detail" data-fr-detail="${esc(fd.key)}">
    <table class="data-table lite-table">
      <thead><tr><th style="width:52px">序号</th>${columns.map(c => `<th>${esc(c.label)}</th>`).join('')}${ro ? '' : '<th style="width:44px">操作</th>'}</tr></thead>
      <tbody>${rows.map(rowHTML).join('')}</tbody>
    </table>
    ${ro ? '' : `<button type="button" class="btn btn-xs fr-addrow" data-fr-addrow>${icon('plus', 12)} 添加明细行</button>`}
  </div>`;
}

function renderControl(fd, value, ro) {
  const v = value == null ? (fd.defaultValue || '') : value;
  const name = `fr-${fd.key}`;
  const dis = ro ? 'disabled' : '';
  switch (fd.type) {
    case 'textarea':
      return `<textarea class="textarea" name="${name}" data-fr-field="${esc(fd.key)}" placeholder="${esc(fd.placeholder)}" maxlength="500" ${dis}>${esc(v)}</textarea>`;
    case 'number':
      return `<input class="input" type="number" name="${name}" data-fr-field="${esc(fd.key)}" value="${esc(v)}" placeholder="${esc(fd.placeholder)}" step="1" ${dis}>`;
    case 'money':
      return `<div class="input-affix"><input class="input" type="number" name="${name}" data-fr-field="${esc(fd.key)}" value="${esc(v)}" placeholder="${esc(fd.placeholder)}" step="0.01" min="0" ${dis}><span class="affix">元</span></div>`;
    case 'date':
      return `<input class="input" type="date" name="${name}" data-fr-field="${esc(fd.key)}" value="${esc(v)}" ${dis}>`;
    case 'time':
      return `<input class="input" type="time" name="${name}" data-fr-field="${esc(fd.key)}" value="${esc(v)}" ${dis}>`;
    case 'select': {
      const opts = optionList(fd);
      return `<select class="select" name="${name}" data-fr-field="${esc(fd.key)}" ${dis}><option value="">${esc(fd.placeholder || '请选择')}</option>${opts.map(o => `<option value="${esc(o.value)}" ${String(o.value) === String(v) ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select>`;
    }
    case 'user':
    case 'dept': {
      const opts = optionList(fd);
      return `<select class="select" name="${name}" data-fr-field="${esc(fd.key)}" ${dis}><option value="">${esc(fd.placeholder || (fd.type === 'user' ? '请选择人员' : '请选择部门'))}</option>${opts.map(o => `<option value="${esc(o.value)}" ${String(o.value) === String(v) ? 'selected' : ''}>${esc(o.label)}</option>`).join('')}</select>`;
    }
    case 'radio': {
      const opts = optionList(fd);
      return `<div class="fr-options">${opts.map((o, i) => `<label class="radio"><input type="radio" name="${name}" data-fr-field="${esc(fd.key)}" value="${esc(o.value)}" ${String(o.value) === String(v) || (!v && i === 0) ? 'checked' : ''} ${dis}>${esc(o.label)}</label>`).join('')}</div>`;
    }
    case 'checkbox': {
      const opts = optionList(fd);
      const arr = Array.isArray(v) ? v : (v ? String(v).split(',') : []);
      return `<div class="fr-options">${opts.map(o => `<label class="checkbox"><input type="checkbox" data-fr-opt="${esc(fd.key)}" value="${esc(o.value)}" ${arr.includes(o.value) ? 'checked' : ''} ${dis}>${esc(o.label)}</label>`).join('')}</div>`;
    }
    case 'attachment':
    case 'image': {
      const list = Array.isArray(v) ? v : (v ? [v] : []);
      return `<div class="fr-upload-wrap">${list.length ? `<div class="fr-file-list">${list.map(n => `<span class="fr-file">${icon(fd.type === 'image' ? 'image' : 'paperclip', 12)}${esc(n)}</span>`).join('')}</div>` : ''}
        <label class="fr-upload ${dis ? 'is-disabled' : ''}">${icon('upload', 15)}<span>${fd.type === 'image' ? '上传图片' : '点击上传附件'}</span><em>${fd.type === 'image' ? '支持 JPG / PNG，最多 9 张' : '支持 PDF / Word / Excel，单个不超过 50MB'}</em>
          <input type="file" ${fd.type === 'image' ? 'accept="image/*" multiple' : 'multiple'} data-fr-field="${esc(fd.key)}" data-fr-type="${esc(fd.type)}" ${dis} hidden>
        </label></div>`;
    }
    case 'detail':
      return renderDetail(fd, v, ro);
    case 'textnote':
      return `<div class="fr-note">${icon('info', 14)}<span>${esc(fd.defaultValue || fd.placeholder || '说明文字')}</span></div>`;
    case 'divider':
      return '<div class="fr-divider"></div>';
    default:
      return `<input class="input" type="text" name="${name}" data-fr-field="${esc(fd.key)}" value="${esc(v)}" placeholder="${esc(fd.placeholder)}" maxlength="200" ${dis}>`;
  }
}

export function renderFormBody(def, values = {}, opts = {}) {
  const d = normalizeForm(def);
  const role = opts.role || Biz.currentUser().role;
  const readonlyAll = !!opts.readonly;
  const groups = groupedFields(d);
  if (!groups.length) return `<div class="fr-empty">${icon('file-text', 26)}<div>表单尚未配置字段，请在表单设计器中添加</div></div>`;
  return groups.map(g => {
    const visible = g.fields.filter(fd => roleVisible(fd, role));
    if (!visible.length) return '';
    return `<div class="fr-group">
      <div class="fr-group-head"><span class="fr-group-title">${esc(g.title)}</span><span class="fr-group-count">${visible.length} 个字段</span></div>
      <div class="fr-grid">${visible.map(fd => {
        const ro = readonlyAll || fd.readonly || !roleEditable(fd, role);
        const control = renderControl(fd, values[fd.key], ro);
        if (fd.type === 'divider' || fd.type === 'textnote') return `<div class="fr-field span-2" data-fr-wrap="${esc(fd.key)}">${control}</div>`;
        return `<div class="fr-field ${fd.span === 2 ? 'span-2' : ''}" data-fr-wrap="${esc(fd.key)}">
          <label class="fr-label">${fd.required ? '<span class="required">*</span>' : ''}${esc(fd.label)}${ro && !readonlyAll ? '<span class="fr-ro-tag">只读</span>' : ''}</label>
          ${control}
          ${fd.placeholder && ['text', 'textarea', 'number', 'money', 'select', 'date', 'time', 'user', 'dept'].includes(fd.type) ? `<div class="fr-tip">${esc(fd.placeholder)}</div>` : ''}
        </div>`;
      }).join('')}</div>
    </div>`;
  }).join('');
}

/* ============================================================
   绑定 / 收集 / 校验
   ============================================================ */
function markInvalid(root, key, message) {
  const wrap = root.querySelector(`[data-fr-wrap="${key}"]`);
  if (wrap) {
    wrap.classList.add('fr-invalid');
    if (message) {
      let tip = wrap.querySelector('.fr-tip');
      if (!tip) {
        tip = document.createElement('div');
        tip.className = 'fr-tip';
        wrap.appendChild(tip);
      }
      tip.classList.add('fr-tip-error');
      tip.textContent = message;
    }
  }
}

export function bindFormBody(root, def) {
  if (!root) return;
  const d = normalizeForm(def);
  const clearInvalid = (el) => {
    const wrap = el.closest('[data-fr-wrap]');
    if (wrap) wrap.classList.remove('fr-invalid');
  };
  root.querySelectorAll('input, select, textarea').forEach(el => {
    el.addEventListener('input', () => clearInvalid(el));
    if (el.tagName === 'SELECT') el.addEventListener('change', () => clearInvalid(el));
  });
  root.querySelectorAll('[data-fr-addrow]').forEach(btn => {
    if (btn.__frBound) return;
    btn.__frBound = true;
    btn.addEventListener('click', () => {
      const box = btn.closest('[data-fr-detail]');
      const tbody = box && box.querySelector('tbody');
      if (!tbody) return;
      const fieldKey = box.dataset.frDetail;
      const fd = d.fields.find(x => x.key === fieldKey);
      const columns = (fd && fd.columns && fd.columns.length) ? fd.columns : DETAIL_COLUMNS;
      const tr = document.createElement('tr');
      tr.innerHTML = `<td class="fr-detail-no">${tbody.children.length + 1}</td>${columns.map(c => `<td><input class="input input-sm" data-fr-col="${esc(c.key)}" data-fr-type="${esc(c.type || 'text')}" placeholder="${esc(c.label || '')}"></td>`).join('')}<td class="fr-detail-op"><button type="button" class="fr-icon-btn danger" data-fr-delrow title="删除行">${icon('x', 13)}</button></td>`;
      tbody.appendChild(tr);
    });
  });
  root.addEventListener('click', (e) => {
    const del = e.target.closest('[data-fr-delrow]');
    if (!del) return;
    const tbody = del.closest('tbody');
    if (tbody && tbody.children.length > 1) {
      del.closest('tr').remove();
      [...tbody.children].forEach((tr, i) => { const no = tr.querySelector('.fr-detail-no'); if (no) no.textContent = i + 1; });
    } else UI.toast('明细表至少保留一行', 'warn');
  });
}

function valOf(root, fd) {
  const sel = `[data-fr-field="${fd.key}"]`;
  if (fd.type === 'radio') {
    const el = root.querySelector(`${sel}:checked`) || root.querySelector(sel);
    return el ? el.value : '';
  }
  if (fd.type === 'checkbox') {
    return [...root.querySelectorAll(`[data-fr-opt="${fd.key}"]:checked`)].map(el => el.value);
  }
  if (fd.type === 'attachment' || fd.type === 'image') {
    const el = root.querySelector(sel);
    if (el && el.files && el.files.length) return [...el.files].map(x => x.name);
    return [];
  }
  const el = root.querySelector(sel);
  if (!el) return undefined;
  let v = el.value;
  if (fd.type === 'number' || fd.type === 'money') v = v === '' ? '' : Number(v);
  return v;
}

export function validateFormValues(def, values = {}) {
  const d = normalizeForm(def);
  const errors = [];
  d.fields.forEach(fd => {
    if (fd.type === 'textnote' || fd.type === 'divider') return;
    const v = values[fd.key];
    const empty = v == null || v === '' || (Array.isArray(v) && !v.length);
    if ((fd.required || fd.rule === 'required') && empty) errors.push(`请填写「${fd.label}」`);
    if (empty) return;
    if ((fd.rule === 'number' || fd.type === 'number' || fd.rule === 'money' || fd.type === 'money') && fd.type !== 'detail' && isNaN(Number(v))) errors.push(`「${fd.label}」必须为数字`);
    if ((fd.rule === 'money' || fd.type === 'money') && Number(v) < 0) errors.push(`「${fd.label}」不能为负数`);
    if (fd.rule === 'email' && !/^[\w.+-]+@[\w-]+\.[\w.-]+$/.test(String(v))) errors.push(`「${fd.label}」邮箱格式不正确`);
    if (fd.rule === 'phone' && !/^1[3-9]\d{9}$/.test(String(v))) errors.push(`「${fd.label}」手机号格式不正确`);
    if (fd.rule === 'length' && String(v).length > 200) errors.push(`「${fd.label}」长度不能超过 200 字`);
  });
  return errors;
}

export function collectFormBody(root, def) {
  if (!root) throw new Error('表单容器不存在');
  const d = normalizeForm(def);
  const role = Biz.currentUser().role;
  const values = {};
  const errors = [];
  d.fields.forEach(fd => {
    if (!roleVisible(fd, role)) return;
    if (fd.type === 'textnote' || fd.type === 'divider') return;
    if (fd.type === 'detail') {
      const rows = [...root.querySelectorAll(`[data-fr-detail="${fd.key}"] tbody tr`)].map(tr => {
        const obj = {};
        tr.querySelectorAll('[data-fr-col]').forEach(inp => {
          const col = inp.dataset.frCol;
          const type = inp.dataset.frType;
          let v = inp.value;
          if (type === 'number' || type === 'money') v = v === '' ? '' : Number(v);
          obj[col] = v;
        });
        return obj;
      }).filter(row => Object.values(row).some(v => v !== '' && v != null));
      values[fd.key] = rows;
      if ((fd.required || fd.rule === 'required') && !rows.length) { errors.push(`请填写「${fd.label}」`); markInvalid(root, fd.key, '至少填写一行明细'); }
      return;
    }
    const v = valOf(root, fd);
    if (v === undefined) return;
    values[fd.key] = v;
    const empty = v === '' || v == null || (Array.isArray(v) && !v.length);
    if ((fd.required || fd.rule === 'required') && empty) { errors.push(`请填写「${fd.label}」`); markInvalid(root, fd.key, '必填项不能为空'); return; }
    if (empty) return;
    if ((fd.rule === 'number' || fd.type === 'number') && isNaN(Number(v))) { errors.push(`「${fd.label}」必须为数字`); markInvalid(root, fd.key, '请输入数字'); }
    if ((fd.rule === 'money' || fd.type === 'money') && (isNaN(Number(v)) || Number(v) < 0)) { errors.push(`「${fd.label}」金额格式不正确`); markInvalid(root, fd.key, '请输入有效金额'); }
    if (fd.rule === 'email' && !/^[\w.+-]+@[\w-]+\.[\w.-]+$/.test(String(v))) { errors.push(`「${fd.label}」邮箱格式不正确`); markInvalid(root, fd.key, '邮箱格式不正确'); }
    if (fd.rule === 'phone' && !/^1[3-9]\d{9}$/.test(String(v))) { errors.push(`「${fd.label}」手机号格式不正确`); markInvalid(root, fd.key, '手机号格式不正确'); }
    if (fd.rule === 'length' && String(v).length > 200) { errors.push(`「${fd.label}」长度不能超过 200 字`); markInvalid(root, fd.key); }
  });
  if (errors.length) throw new Error('请检查表单：' + errors.slice(0, 3).join('；') + (errors.length > 3 ? ` 等 ${errors.length} 项` : ''));
  return values;
}

/* ============================================================
   运行时弹窗：动态表单
   ============================================================ */
export function openDynamicForm(key, values = {}, onSubmit = null, opts = {}) {
  const def = getForm(key);
  if (!def) { UI.toast('表单定义不存在或已被删除', 'error'); return null; }
  const d = normalizeForm(def);
  const fieldCount = d.fields.filter(x => x.type !== 'divider' && x.type !== 'textnote').length;
  return UI.modal({
    title: opts.title || `填写表单 · ${d.name}`,
    size: opts.size || 'lg',
    body: `<div class="fr-modal">
      <div class="fr-head">
        <span class="fr-ico">${icon(d.icon || 'file-text', 22)}</span>
        <div class="fr-head-main">
          <div class="fr-title">${esc(d.name)}<span class="tag ${d.status === 'published' ? 'tag-green' : 'tag-orange'}">${d.status === 'published' ? '已发布' : '草稿'}</span></div>
          <div class="fr-sub">${esc(d.desc || '低代码动态表单')}</div>
        </div>
        <div class="fr-head-meta"><span>${icon('list-tree', 12)} ${fieldCount} 个字段</span><span>${icon('layers', 12)} V${d.version}</span></div>
      </div>
      <div class="fr-body" data-fr-body>${renderFormBody(d, values, opts)}</div>
    </div>`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-fr-submit>${icon('send', 14)} ${opts.submitText || '提交'}</button>`,
    onMount(el, close) {
      bindFormBody(el, d);
      el.querySelector('[data-fr-submit]')?.addEventListener('click', () => {
        try {
          const data = collectFormBody(el, d);
          /* 将表单标识写入提交数据快照，便于流程中心 / 运行时按 formKey 追溯 */
          data.__formKey = d.key;
          data.__formName = d.name;
          if (typeof onSubmit === 'function') {
            const beforeIds = new Set(Biz.instances({ pageSize: 9999 }).rows.map(i => i.id));
            const ret = onSubmit(data, { def: d, close, root: el });
            /* 回写：本次提交产生的流程实例补齐 formKey / formName，供流程详情只读动态表单使用 */
            try {
              const created = Biz.instances({ pageSize: 9999 }).rows.filter(i => !beforeIds.has(i.id));
              let changed = false;
              created.forEach(inst => {
                if (!inst.formKey) { inst.formKey = d.key; inst.formName = d.name; changed = true; }
              });
              if (changed) Biz.persist();
            } catch (e2) { /* ignore */ }
            if (ret === false) return;
          }
          close();
        } catch (e) {
          UI.toast(e.message || '表单校验失败', 'error');
        }
      });
    }
  });
}

/* 只读预览（设计器数据详情 / 流程详情复用） */
export function previewFormData(def, values = {}, opts = {}) {
  const d = normalizeForm(def);
  return `<div class="fr-modal fr-readonly">
    <div class="fr-head">
      <span class="fr-ico">${icon(d.icon || 'file-text', 22)}</span>
      <div class="fr-head-main"><div class="fr-title">${esc(d.name)}</div><div class="fr-sub">${esc(d.desc || '')}</div></div>
      <div class="fr-head-meta"><span>${icon('layers', 12)} V${d.version}</span></div>
    </div>
    <div class="fr-body">${renderFormBody(d, values, { readonly: true, ...opts })}</div>
  </div>`;
}

/* ============================================================
   业务域注册（app.js 启动时调用）：种子数据 + 内置流程表单绑定
   ============================================================ */
export function register() {
  try { ensureDefaultForms(); } catch (e) { console.warn('[form-runtime] seed failed', e); }
}

export default {
  register, ensureDefaultForms, listForms, getForm, normalizeForm, renderFormBody, bindFormBody,
  collectFormBody, validateFormValues, openDynamicForm, previewFormData, FIELD_TYPES, RULES, DETAIL_COLUMNS,
  ensureAutoFlowForms, flowFormCoverage, buildAutoFormDef, FORM_TEMPLATES, listFormTemplates,
  getFormTemplate, templateFormDef, applyFormTemplate, templateFieldColor
};
