/* ============================================================
   中建数智平台 · 表单引擎 · 低代码表单设计器（Biz 真实数据版）
   设计 → 保存草稿 / 发布 → Biz.saveFormDef → 流程中心 / 运行时可用
   ============================================================ */
import { icon } from '../core/icons.js';
import * as UI from '../core/ui.js';
import { Biz } from '../core/biz.js';
import { navigate } from '../core/router.js';
import {
  ensureDefaultForms, listForms, normalizeForm, FIELD_TYPES, RULES, DETAIL_COLUMNS,
  renderFormBody, bindFormBody, collectFormBody, previewFormData,
  FORM_TEMPLATES, listFormTemplates, getFormTemplate, applyFormTemplate, templateFormDef, templateFieldColor
} from '../modules/form-runtime.js';

const PALETTE_GROUPS = ['基础字段', '选择字段', '高级字段'];
const clone = (o) => JSON.parse(JSON.stringify(o));
const nowLabel = () => { const d = new Date(); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };

/* ---------------- 状态 ---------------- */
let root = null;
let state = null;
const ctx = { toast: UI.toast, confirm: UI.confirm };

function newField(type, group = '申请信息') {
  const meta = FIELD_TYPES[type] || FIELD_TYPES.text;
  const def = {
    id: 'f_' + Date.now().toString(36) + Math.floor(Math.random() * 100),
    key: '', type, label: meta.label, group,
    required: false, readonly: false, defaultValue: '', placeholder: '',
    rule: 'none', span: meta.span, options: [], columns: type === 'detail' ? clone(DETAIL_COLUMNS) : [],
    visibleRoles: [], editableRoles: []
  };
  if (['select', 'radio', 'checkbox'].includes(type)) def.options = ['选项一', '选项二', '选项三'];
  if (type === 'text') def.placeholder = '请输入内容';
  if (type === 'textarea') def.placeholder = '请输入内容';
  if (type === 'number') def.placeholder = '请输入数字';
  if (type === 'money') def.placeholder = '请输入金额（元）';
  if (type === 'select') def.placeholder = '请选择';
  return def;
}

function uniqueKey() {
  const used = new Set(state.def.fields.map(f => f.key));
  let i = state.def.fields.length + 1;
  while (used.has('field_' + i)) i++;
  return 'field_' + i;
}

function defaultNewForm() {
  return {
    id: '', key: 'form-' + Date.now().toString(36), name: '未命名表单', category: '行政审批',
    desc: '新建低代码表单，设计完成后可发布并绑定至流程。', icon: 'file-text',
    status: 'draft', version: 1, owner: Biz.currentUser().dept,
    createdAt: new Date().toISOString().slice(0, 10), updatedAt: '',
    fields: [
      { ...newField('text', '基本信息'), label: '申请事由', key: 'title', required: true, placeholder: '请输入申请事由', rule: 'required' },
      { ...newField('money', '基本信息'), key: 'amount', label: '涉及金额', placeholder: '请输入金额（元）', rule: 'money' },
      { ...newField('textarea', '基本信息'), key: 'remark', label: '情况说明', span: 2, placeholder: '请填写详细说明' }
    ]
  };
}

/* ---------------- 初始化 ---------------- */
function initState(query = {}) {
  ensureDefaultForms();
  const defs = listForms();
  let def = null;
  if (query.key) {
    const raw = Biz.formDef(query.key);
    if (raw) def = clone(normalizeForm(raw));
  }
  if (!def) {
    const published = defs.filter(d => d.status === 'published').sort((a, b) => ((b.fields || []).length - (a.fields || []).length));
    def = published.length ? clone(normalizeForm(published[0])) : (defs.length ? clone(normalizeForm(defs[0])) : defaultNewForm());
  }
  return {
    defs, def,
    selId: ((def.fields.find(f => f.type !== 'divider' && f.type !== 'textnote') || def.fields[0] || {}).id) || null,
    tab: 'design', dirty: false,
    savedAt: def.updatedAt ? String(def.updatedAt).replace('T', ' ').slice(5, 16) : nowLabel(),
    dataQuery: { kw: '', status: '' },
    tplFilter: { q: '', category: '' }
  };
}

/* ---------------- 通用 ---------------- */
function activeFields() { return state.def.fields || []; }
function fieldById(id) { return activeFields().find(f => f.id === id) || null; }
function selectedField() { return fieldById(state.selId); }
function groupsOfFields() {
  const groups = [];
  activeFields().forEach(f => {
    let g = groups.find(x => x.title === (f.group || '申请信息'));
    if (!g) { g = { title: f.group || '申请信息', fields: [] }; groups.push(g); }
    g.fields.push(f);
  });
  return groups;
}
function requiredCount() { return activeFields().filter(f => f.required).length; }
function typeCount() { return new Set(activeFields().map(f => f.type)).size; }
function formInstances() {
  const key = state.def.key;
  return Biz.instances({ pageSize: 9999 }).rows.filter(i => {
    if (i.formKey === key) return true;
    if (i.form && i.form.__formKey === key) return true;
    const flow = Biz.flowDef(i.flowKey);
    return !!(flow && flow.formKey === key && i.form && Object.keys(i.form).length);
  });
}
function statusTag(status) {
  const map = { running: ['blue', '审批中'], approved: ['green', '已办结'], rejected: ['red', '已驳回'], withdrawn: ['gray', '已撤回'] };
  const [c, l] = map[status] || ['gray', status || '--'];
  return `<span class="tag tag-${c}">${l}</span>`;
}
const FORM_CATEGORIES = ['市场审批', '销售审批', '合同审批', '项目审批', '采购审批', '客服审批', '人事审批', '财务审批', '行政审批'];
function categoryRank(cat) {
  const i = FORM_CATEGORIES.indexOf(cat);
  return i < 0 ? FORM_CATEGORIES.length : i;
}
function defSelectOptionsHTML(defs, selected) {
  const groups = new Map();
  defs.forEach(d => {
    const cat = d.category || '其他';
    if (!groups.has(cat)) groups.set(cat, []);
    groups.get(cat).push(d);
  });
  const cats = [...groups.keys()].sort((a, b) => categoryRank(a) - categoryRank(b));
  return cats.map(cat => `<optgroup label="${UI.esc(cat)}（${groups.get(cat).length}）">${groups.get(cat).sort((a, b) => String(a.name).localeCompare(String(b.name), 'zh')).map(d => `<option value="${UI.esc(d.id || d.key)}" ${String(d.id || d.key) === String(selected) ? 'selected' : ''}>${UI.esc(d.name)} · ${d.status === 'published' ? '已发布' : '草稿'}${d.auto ? ' · 自动' : d.template ? ' · 模板' : ''}</option>`).join('')}</optgroup>`).join('');
}
function uniqueFormName(base) {
  const used = new Set(Biz.formDefs().map(d => d.name));
  let name = base;
  let i = 1;
  while (used.has(name)) name = base + '（' + (++i) + '）';
  return name;
}
function fieldColor(type) {
  const g = (FIELD_TYPES[type] || {}).group;
  if (g === '选择字段') return 'purple';
  if (g === '高级字段') return 'gold';
  return 'blue';
}

/* ============================================================
   渲染骨架
   ============================================================ */
function render() {
  ensureDefaultForms();
  const defs = listForms();
  const preferred = defs.filter(d => d.status === 'published').sort((a, b) => ((b.fields || []).length - (a.fields || []).length))[0] || defs[0];
  const first = preferred ? normalizeForm(preferred) : defaultNewForm();
  return `<div class="page engine-designer form-designer">
    <div class="ds-shell">
      <header class="ds-topbar">
        <button class="ds-back" data-back title="返回低代码中心">${icon('chevron-left', 16)}</button>
        <div class="ds-brand-ico cyan">${icon('file-text', 19)}</div>
        <div class="ds-title-block">
          <div class="ds-title-row">
            <select class="ds-def-select" id="feDefSelect" title="切换表单定义（按分类分组）">
              ${defSelectOptionsHTML(defs, first.id || first.key) || '<option value="">暂无表单</option>'}
            </select>
            <input class="ds-name-input" id="feName" value="${UI.esc(first.name)}" maxlength="40" spellcheck="false" title="表单名称">
            <span class="tag tag-green" id="feStatusTag"><i class="dot"></i>已发布</span>
            <span class="ds-version" id="feVersionTag">V${first.version}</span>
          </div>
          <div class="ds-sub">表单引擎 · 表单设计器 · 表单库 ${defs.length} 个 · <span id="feSaveState" class="ds-save-state">已保存 · ${nowLabel()}</span></div>
        </div>
        <div class="ds-actions">
          <button class="btn btn-sm" data-tb="preview">${icon('eye', 14)} 预览</button>
          <button class="btn btn-sm" data-tb="validate">${icon('check-circle', 14)} 校验</button>
          <span class="ds-act-divider"></span>
          <button class="btn btn-sm" data-tb="save">${icon('save', 14)} 保存草稿</button>
          <button class="btn btn-sm btn-primary" data-tb="publish">${icon('upload', 14)} 发布表单</button>
          <button class="icon-btn ds-more-btn" id="feMore" title="更多操作">${icon('ellipsis', 16)}</button>
        </div>
      </header>
      <div class="ds-tabbar">
        <div class="ds-tabs" id="feTabs">
          <div class="ds-tab active" data-tab="design">${icon('file-text', 15)}表单设计</div>
          <div class="ds-tab" data-tab="templates">${icon('library', 15)}模板库<span class="ds-tab-count">${FORM_TEMPLATES.length}</span></div>
          <div class="ds-tab" data-tab="data">${icon('database', 15)}数据预览</div>
          <div class="ds-tab" data-tab="perm">${icon('shield-check', 15)}权限设置</div>
        </div>
        <div class="ds-tab-meta" id="feTabMeta">${icon('activity', 13)} Biz 实时数据加载中…</div>
      </div>
      <div class="ds-body" id="feMain"></div>
      <div class="ds-statusbar" id="feStatus"></div>
    </div>
  </div>`;
}

/* ============================================================
   设计页签
   ============================================================ */
function paletteHTML() {
  return `<aside class="ds-palette fe-palette">
    <div class="ds-palette-head"><span class="ds-panel-title">字段组件库</span><span class="ds-palette-hint">点击添加</span></div>
    <div class="ds-palette-scroll">
      ${PALETTE_GROUPS.map(group => `<div class="ds-palette-group">
        <div class="ds-palette-group-title">${group}</div>
        ${Object.keys(FIELD_TYPES).filter(k => FIELD_TYPES[k].group === group).map(k => `<div class="ds-palette-item fe-palette-item" data-add="${k}">
          <span class="ds-palette-ico ed-ico ${fieldColor(k)}">${icon(FIELD_TYPES[k].icon, 16)}</span>
          <div class="ds-palette-text"><div class="ds-palette-name">${FIELD_TYPES[k].label}</div><div class="ds-palette-desc">${FIELD_TYPES[k].desc}</div></div>
          <span class="ds-palette-plus">${icon('plus', 13)}</span>
        </div>`).join('')}
      </div>`).join('')}
    </div>
    <div class="ds-palette-foot">${icon('info', 13)}<span>字段保存至表单定义后，流程引擎发起时将动态渲染此表单</span></div>
  </aside>`;
}

function canvasHTML() {
  return `<section class="ds-canvas fe-canvas">
    <div class="ds-canvas-toolbar">
      <div class="ds-ct-left">${icon('file-text', 14)}<span class="ds-ct-title">表单画布</span><span class="ds-ct-tag">双列布局</span><span class="ds-ct-tag" data-fe-count>共 ${activeFields().length} 个组件</span></div>
      <div class="ds-ct-right">
        <button class="ds-ct-btn" data-fct="preview" title="预览表单">${icon('eye', 14)}</button>
        <span class="ds-ct-divider"></span>
        <span class="ds-canvas-note">${icon('mouse-pointer-2', 12)} 点击字段编辑属性</span>
      </div>
    </div>
    <div class="ds-canvas-scroll fe-canvas-scroll fe-grid-on" id="feCanvasScroll"><div class="fe-form"></div></div>
    <div class="ds-canvas-foot">
      <div class="fd-legend">
        <span class="fd-legend-item"><i class="fd-dot blue"></i>基础字段</span>
        <span class="fd-legend-item"><i class="fd-dot purple"></i>选择字段</span>
        <span class="fd-legend-item"><i class="fd-dot gold"></i>高级字段</span>
      </div>
      <div class="ds-canvas-tip">${icon('info', 13)} 保存后进入 Biz 表单库，发布后可在流程中心发起时动态渲染</div>
    </div>
  </section>`;
}

function designTabHTML() {
  return `<div class="ds-layout fe-layout">${paletteHTML()}${canvasHTML()}<aside class="ds-props fe-props" id="feProps"></aside></div>`;
}

/* ---------------- 画布字段卡片 ---------------- */
function mockControl(fd) {
  const ph = UI.esc(fd.placeholder || '请输入内容');
  const opts = (fd.options && fd.options.length) ? fd.options : ['选项一', '选项二', '选项三'];
  switch (fd.type) {
    case 'text': case 'number': case 'money':
      return `<div class="fe-mock-input ${fd.readonly ? 'is-readonly' : ''}"><span class="fe-mock-ph">${fd.readonly ? '系统自动生成' : ph}</span>${fd.type === 'money' ? '<span class="fe-mock-suffix">元</span>' : ''}</div>`;
    case 'textarea': return `<div class="fe-mock-textarea"><span class="fe-mock-ph">${ph}</span><i class="fe-mock-counter">0 / 500</i></div>`;
    case 'date': return `<div class="fe-mock-input"><span class="fe-mock-ph">${ph || '请选择日期'}</span>${icon('calendar', 13)}</div>`;
    case 'time': return `<div class="fe-mock-input"><span class="fe-mock-ph">${ph || '请选择时间'}</span>${icon('clock', 13)}</div>`;
    case 'select': return `<div class="fe-mock-input"><span class="fe-mock-ph">${ph || '请选择'}</span>${icon('chevron-down', 13)}</div>`;
    case 'user': return `<div class="fe-mock-input"><span class="fe-mock-ph">${ph || '请选择人员'}</span>${icon('user-round', 13)}</div>`;
    case 'dept': return `<div class="fe-mock-input"><span class="fe-mock-ph">${ph || '请选择部门'}</span>${icon('building-2', 13)}</div>`;
    case 'radio': return `<div class="fe-mock-options">${opts.map((o, i) => `<span class="fe-mock-opt ${i === 0 || o === fd.defaultValue ? 'active' : ''}"><i class="radio-dot"></i>${UI.esc(o)}</span>`).join('')}</div>`;
    case 'checkbox': return `<div class="fe-mock-options">${opts.map(o => `<span class="fe-mock-opt"><i class="check-box"></i>${UI.esc(o)}</span>`).join('')}</div>`;
    case 'attachment': return `<div class="fe-mock-upload">${icon('upload', 15)}<span>点击上传附件</span><em>支持 PDF / Word / Excel</em></div>`;
    case 'image': return `<div class="fe-mock-upload image">${icon('image', 16)}<span>上传图片</span><em>支持 JPG / PNG</em></div>`;
    case 'detail': {
      const cols = (fd.columns && fd.columns.length) ? fd.columns : DETAIL_COLUMNS;
      return `<div class="fe-mock-table"><table><thead><tr>${cols.map(c => `<th>${UI.esc(c.label)}</th>`).join('')}</tr></thead><tbody><tr>${cols.map(() => '<td class="fe-mock-td">请填写</td>').join('')}</tr></tbody></table><div class="fe-mock-addrow">${icon('plus', 12)} 添加明细行</div></div>`;
    }
    case 'textnote': return `<div class="fe-mock-note">${icon('info', 14)}<span>${UI.esc(fd.defaultValue || '说明文字内容')}</span></div>`;
    default: return '<div class="fe-mock-divider"></div>';
  }
}

function fieldCardHTML(fd) {
  const meta = FIELD_TYPES[fd.type] || FIELD_TYPES.text;
  const sel = state.selId === fd.id;
  const isNote = fd.type === 'textnote';
  const isDivider = fd.type === 'divider';
  return `<div class="fe-field ${sel ? 'selected' : ''} ${fd.span === 2 ? 'span-2' : ''}" data-fid="${fd.id}">
    <div class="fe-field-bar">
      <span class="fe-field-type">${icon(meta.icon, 11)} ${meta.label}</span>
      <div class="fe-field-actions">
        <button class="fe-fact" data-fact="up" title="上移">${icon('chevron-up', 12)}</button>
        <button class="fe-fact" data-fact="down" title="下移">${icon('chevron-down', 12)}</button>
        <button class="fe-fact" data-fact="copy" title="复制字段">${icon('copy', 12)}</button>
        <button class="fe-fact danger" data-fact="del" title="删除字段">${icon('trash-2', 12)}</button>
      </div>
    </div>
    ${isNote || isDivider ? '' : `<div class="fe-field-label">${fd.required ? '<span class="req">*</span>' : ''}<span class="fe-field-title-text">${UI.esc(fd.label)}</span>${fd.readonly ? '<span class="fe-ro-flag">只读</span>' : ''}</div>`}
    <div class="fe-field-mock">${mockControl(fd)}</div>
    <div class="fe-field-meta">
      <span class="mono">${UI.esc(fd.key)}</span><span>·</span><span>${fd.required ? '必填' : '非必填'}</span><span>·</span><span>${fd.rule === 'none' ? '无校验' : (RULES.find(r => r.value === fd.rule) || {}).label || fd.rule}</span>
      ${sel ? '<span class="fe-meta-sel">已选中</span>' : ''}
    </div>
  </div>`;
}

function refreshFormCanvas() {
  const box = root.querySelector('#feMain .fe-form');
  if (!box) return;
  const groups = groupsOfFields();
  box.innerHTML = `<div class="fe-form-head">
      <span class="fe-form-logo">${icon(state.def.icon || 'file-text', 22)}</span>
      <div class="fe-form-title-wrap">
        <div class="fe-form-title">${UI.esc(state.def.name || '未命名表单')}</div>
        <div class="fe-form-desc">${UI.esc(state.def.desc || '请填写表单说明')}</div>
      </div>
      <div class="fe-form-meta">
        <span class="tag ${state.def.status === 'published' ? 'tag-green' : 'tag-orange'}">${state.def.status === 'published' ? '已发布' : '草稿'}</span>
        <span class="fe-form-ver">V${state.def.version}</span>
        <span class="fe-form-count">${activeFields().length} 个字段</span>
      </div>
    </div>
    <div class="fe-form-body">
      ${groups.length ? groups.map(g => `<div class="fe-group">
        <div class="fe-group-head">
          <span class="fe-group-title">${UI.esc(g.title)}</span>
          <span class="fe-group-count">${g.fields.length} 个字段</span>
          <span class="fe-group-line"></span>
          <button class="fe-group-add" data-group-add="${UI.esc(g.title)}" title="在该分组添加字段">${icon('plus', 13)}</button>
        </div>
        <div class="fe-form-grid">${g.fields.map(fieldCardHTML).join('')}</div>
      </div>`).join('') : `<div class="fe-form-empty">${icon('file-text', 26)}<div>表单暂无字段</div><div>点击左侧字段组件库添加字段</div></div>`}
      <div class="fe-form-actions">
        <span class="fe-form-actions-tip">${icon('info', 13)} 表单运行时预览，以下按钮由流程发起页渲染</span>
        <button class="btn" disabled>保存草稿</button>
        <button class="btn btn-primary" disabled>提交申请</button>
      </div>
    </div>`;
  const countTag = root.querySelector('[data-fe-count]');
  if (countTag) countTag.textContent = `共 ${activeFields().length} 个组件`;
}

/* ---------------- 字段属性 ---------------- */
function fieldPropsInner(fd) {
  const meta = FIELD_TYPES[fd.type] || FIELD_TYPES.text;
  const hasOptions = ['select', 'radio', 'checkbox'].includes(fd.type);
  const groupOptions = [...new Set([...activeFields().map(f => f.group), '申请信息', '采购明细', '其他信息'])];
  return `<div class="ds-props-head"><span class="ds-panel-title">字段属性</span><button class="ds-props-close" data-deselect title="取消选中">${icon('x', 15)}</button></div>
  <div class="ds-props-body">
    <div class="ds-type-banner">
      <span class="ds-type-ico ed-ico ${fieldColor(fd.type)}">${icon(meta.icon, 16)}</span>
      <div class="ds-type-text"><div class="ds-type-name">${meta.label}</div><div class="ds-type-sub">字段 ${UI.esc(fd.key)} · ${UI.esc(fd.group)}</div></div>
      <span class="ds-type-status">运行时支持</span>
    </div>
    <div class="ds-form">
      ${UI.formItem('字段标题', `<input class="input" data-fprop="label" value="${UI.esc(fd.label)}" maxlength="30" placeholder="请输入字段标题">`, { required: true })}
      ${UI.formItem('字段名称', `<input class="input mono" data-fprop="key" value="${UI.esc(fd.key)}" maxlength="30" placeholder="例如：purchaseType">`, { tip: '用于数据存储与流程字段映射，建议使用英文与下划线' })}
      ${UI.formItem('字段类型', `<select class="select" data-fprop="type">${Object.keys(FIELD_TYPES).map(k => `<option value="${k}" ${k === fd.type ? 'selected' : ''}>${FIELD_TYPES[k].label}</option>`).join('')}</select>`)}
      ${UI.formItem('所属分组', `<select class="select" data-fprop="group">${groupOptions.map(g => `<option ${g === fd.group ? 'selected' : ''}>${UI.esc(g)}</option>`).join('')}</select>`)}
      ${UI.formItem('提示文字', `<input class="input" data-fprop="placeholder" value="${UI.esc(fd.placeholder)}" maxlength="60" placeholder="请输入提示文字">`)}
      ${UI.formItem('默认值', `<input class="input" data-fprop="defaultValue" value="${UI.esc(typeof fd.defaultValue === 'string' ? fd.defaultValue : '')}" maxlength="80" placeholder="请输入默认值">`)}
      ${UI.formItem('校验规则', `<select class="select" data-fprop="rule">${RULES.map(r => `<option value="${r.value}" ${r.value === fd.rule ? 'selected' : ''}>${r.label}</option>`).join('')}</select>`)}
      ${hasOptions ? UI.formItem('选项设置', `<textarea class="textarea fe-options-input" data-fprop="options" rows="4" placeholder="每行一个选项">${UI.esc((fd.options.length ? fd.options : ['选项一', '选项二']).join('\n'))}</textarea>`, { tip: '每行一个选项，保存后运行时实时生效' }) : ''}
      ${fd.type === 'detail' ? UI.formItem('明细列设置', `<textarea class="textarea fe-options-input" data-fprop="columns" rows="5" placeholder="每行：列标识|列名称|类型">${UI.esc((fd.columns && fd.columns.length ? fd.columns : DETAIL_COLUMNS).map(c => `${c.key}|${c.label}|${c.type || 'text'}`).join('\n'))}</textarea>`, { tip: '每行一列，格式：key|名称|text|number|money' }) : ''}
      <div class="form-item">
        <label class="form-label">组件宽度</label>
        <div class="segmented sm ds-seg-form" data-fprop="span">
          <span class="seg-item ${fd.span === 1 ? 'active' : ''}" data-span-val="1">半行</span>
          <span class="seg-item ${fd.span === 2 ? 'active' : ''}" data-span-val="2">整行</span>
        </div>
      </div>
      <div class="fe-switch-list">
        <div class="fe-switch-row"><div><div class="fe-switch-title">必填字段</div><div class="fe-switch-desc">运行时提交校验不能为空</div></div><span class="switch ${fd.required ? 'on' : ''}" data-fswitch="required"></span></div>
        <div class="fe-switch-row"><div><div class="fe-switch-title">只读字段</div><div class="fe-switch-desc">运行时仅可查看，不可编辑</div></div><span class="switch ${fd.readonly ? 'on' : ''}" data-fswitch="readonly"></span></div>
      </div>
    </div>
  </div>
  <div class="ds-props-foot">
    <button class="btn btn-sm" data-fact="up">${icon('chevron-up', 13)} 上移</button>
    <button class="btn btn-sm" data-fact="down">${icon('chevron-down', 13)} 下移</button>
    <button class="btn btn-sm btn-danger" data-fact="del">${icon('trash-2', 13)} 删除</button>
  </div>`;
}

function fieldPropsEmpty() {
  return `<div class="ds-props-head"><span class="ds-panel-title">字段属性</span></div>
  <div class="ds-props-empty">
    <div class="ds-empty-ico">${icon('mouse-pointer-2', 26)}</div>
    <div class="ds-empty-title">未选中字段</div>
    <div class="ds-empty-desc">点击画布中的字段卡片，可编辑字段标题、字段名、校验规则与必填 / 只读属性</div>
    <div class="ds-empty-tips"><span>${icon('type', 13)} 16 类控件</span><span>${icon('sliders-horizontal', 13)} 7 种校验</span><span>${icon('columns-2', 13)} 双列布局</span></div>
  </div>
  <div class="ds-props-foot ds-props-foot-empty"><span>${icon('plus', 13)} 从左侧组件库点击添加字段</span></div>`;
}

function refreshFieldProps() {
  const box = root.querySelector('#feProps');
  if (!box) return;
  const fd = selectedField();
  box.innerHTML = fd ? fieldPropsInner(fd) : fieldPropsEmpty();
}

/* ============================================================
   数据预览页签（Biz 真实实例数据）
   ============================================================ */
function dataTabHTML() {
  const rows = formInstances();
  const running = rows.filter(r => r.status === 'running').length;
  const done = rows.filter(r => r.status === 'approved').length;
  return `<div class="fd-pane fe-data-pane">
    <div class="fd-pane-head">
      <div>
        <div class="fd-pane-title">数据预览</div>
        <div class="fd-pane-desc">「${UI.esc(state.def.name)}」在流程运行中产生的真实表单数据（来源：Biz 流程实例）</div>
      </div>
      <div class="fd-pane-acts">
        <button class="btn btn-sm" data-data-export>${icon('download', 13)} 导出数据</button>
        <button class="btn btn-sm" data-data-refresh>${icon('refresh-cw', 13)} 刷新</button>
      </div>
    </div>
    <div class="fe-data-stats">
      <div class="fe-data-stat"><span>${icon('file-stack', 16)}</span><div><b>${rows.length}</b><em>提交数据</em></div></div>
      <div class="fe-data-stat"><span>${icon('loader', 16)}</span><div><b>${running}</b><em>审批中</em></div></div>
      <div class="fe-data-stat"><span>${icon('circle-check', 16)}</span><div><b>${done}</b><em>已办结</em></div></div>
      <div class="fe-data-stat"><span>${icon('list-tree', 16)}</span><div><b>${activeFields().length}</b><em>表单字段</em></div></div>
    </div>
    <section class="card fe-data-card">
      <div class="fe-data-filter">
        <div class="search-box">${icon('search', 14)}<input id="feDataSearch" placeholder="搜索流程编号 / 标题 / 发起人" value="${UI.esc(state.dataQuery.kw)}"></div>
        <select class="select" id="feDataStatus">
          <option value="">全部状态</option>
          <option value="running" ${state.dataQuery.status === 'running' ? 'selected' : ''}>审批中</option>
          <option value="approved" ${state.dataQuery.status === 'approved' ? 'selected' : ''}>已办结</option>
          <option value="rejected" ${state.dataQuery.status === 'rejected' ? 'selected' : ''}>已驳回</option>
        </select>
        <button class="btn btn-sm btn-primary" data-data-query>${icon('search', 13)} 查询</button>
        <button class="btn btn-sm" data-data-reset>重置</button>
        <span class="spacer"></span>
        <span class="table-tip">数据随流程发起实时产生，刷新页面不丢失</span>
      </div>
      <div id="feDataTable"></div>
    </section>
  </div>`;
}

function dataRowsHTML() {
  const { kw, status } = state.dataQuery;
  let rows = formInstances();
  if (status) rows = rows.filter(r => r.status === status);
  if (kw) {
    const k = kw.toLowerCase();
    rows = rows.filter(r => `${r.code || ''}${r.title || ''}${r.initiator || ''}`.toLowerCase().includes(k));
  }
  if (!rows.length) {
    return `<div class="fe-data-empty">
      <div class="fe-data-empty-ico">${icon('inbox', 30)}</div>
      <div class="fe-data-empty-title">暂无表单提交数据</div>
      <div class="fe-data-empty-desc">该表单尚未被流程使用。可在流程设计器中绑定此表单后「模拟发起」，或在流程中心发起绑定了此表单的流程。</div>
      <div class="fe-data-empty-acts"><button class="btn btn-sm btn-primary" data-goto-flow>${icon('git-branch', 13)} 前往流程设计器</button></div>
    </div>`;
  }
  const sampleFields = activeFields().filter(f => ['text', 'select', 'radio', 'money', 'date', 'user', 'dept'].includes(f.type)).slice(0, 3);
  return UI.table({
    columns: [
      { title: '流程编号', width: '150px', render: (r) => `<span class="mono cell-title-link">${UI.esc(r.code || r.id)}</span>` },
      { title: '流程标题', render: (r) => `<span class="td-ellipsis" title="${UI.esc(r.title)}">${UI.esc(r.title)}</span>` },
      ...sampleFields.map(f => ({
        title: f.label, width: '128px',
        render: (r) => { const v = (r.form || {})[f.key]; return v == null || v === '' ? '<span class="text-3">--</span>' : UI.esc(Array.isArray(v) ? v.join('、') : (typeof v === 'object' ? JSON.stringify(v) : v)); }
      })),
      { title: '发起人', width: '92px', render: (r) => UI.esc(r.initiator || '--') },
      { title: '发起时间', width: '140px', render: (r) => `<span class="mono text-2">${String(r.startedAt || '').replace('T', ' ').slice(0, 16)}</span>` },
      { title: '状态', width: '88px', render: (r) => statusTag(r.status) },
      { title: '操作', width: '72px', render: (r) => `<span class="link-btn" data-form-data-view="${r.id}">查看</span>` }
    ],
    rows,
    rowKey: 'id',
    className: 'lite-table'
  });
}

function refreshDataTable() {
  const box = root.querySelector('#feDataTable');
  if (!box) return;
  box.innerHTML = dataRowsHTML();
  box.querySelectorAll('[data-form-data-view]').forEach(el => el.addEventListener('click', (e) => { e.stopPropagation(); openFormData(el.dataset.formDataView); }));
  box.querySelector('[data-goto-flow]')?.addEventListener('click', () => navigate('/engine/flow-designer?bindForm=' + encodeURIComponent(state.def.key)));
  const search = root.querySelector('#feDataSearch');
  if (search) search.addEventListener('keydown', (e) => { if (e.key === 'Enter') doDataQuery(); });
}

function openFormData(instId) {
  const inst = Biz.instance(instId);
  if (!inst) return;
  UI.modal({
    title: `表单数据 · ${inst.code}`,
    size: 'lg',
    body: `<div class="fe-data-detail">
      <div class="fe-dd-head">
        <div><div class="fe-dd-title">${UI.esc(inst.title)}</div><div class="fe-dd-sub">${UI.esc(inst.flowName)} · 发起人 ${UI.esc(inst.initiator)} · ${String(inst.startedAt || '').replace('T', ' ').slice(0, 16)}</div></div>
        ${statusTag(inst.status)}
      </div>
      <div class="fe-dd-section">${icon('file-text', 14)} 表单数据</div>
      <div class="fe-dd-form">${previewFormData(state.def, inst.form || {})}</div>
      <div class="fe-dd-section">${icon('activity', 14)} 审批轨迹</div>
      <div class="timeline">${(inst.history || []).map((h, i, arr) => `<div class="timeline-item ${i === arr.length - 1 ? 'active' : 'done'}"><span class="timeline-dot"></span><div class="timeline-title">${UI.esc(h.node)} · ${UI.esc(h.user)} <span class="text-3 f12">${UI.esc(h.action)}</span></div><div class="timeline-meta">${h.time}</div>${h.opinion ? `<div class="timeline-content">${UI.esc(h.opinion)}</div>` : ''}</div>`).join('')}</div>
    </div>`,
    foot: `<button class="btn" data-close>关闭</button><button class="btn btn-primary" data-dd-go>${icon('git-branch', 13)} 查看流程详情</button>`,
    onMount(el, close) {
      el.querySelector('[data-dd-go]')?.addEventListener('click', () => { close(); navigate('/workflow/task/' + inst.id); });
    }
  });
}

function doDataQuery() {
  state.dataQuery.kw = root.querySelector('#feDataSearch')?.value.trim() || '';
  state.dataQuery.status = root.querySelector('#feDataStatus')?.value || '';
  refreshDataTable();
}

/* ============================================================
   模板库页签（32 个业务表单模板，一键套用）
   ============================================================ */
function tplCardHTML(t) {
  const requiredCount = t.fields.filter(f => f.required).length;
  return `<div class="fe-tpl-card" data-tpl-key="${UI.esc(t.key)}">
    <div class="fe-tpl-top">
      <span class="fe-tpl-ico ed-ico ${templateFieldColor(t.fields[0] ? t.fields[0].type : 'text')}">${icon(t.icon || 'file-text', 18)}</span>
      <div class="fe-tpl-main">
        <div class="fe-tpl-name">${UI.esc(t.name)}<span class="tag tag-gray">${UI.esc(t.category)}</span></div>
        <div class="fe-tpl-desc">${UI.esc(t.desc)}</div>
      </div>
    </div>
    <div class="fe-tpl-meta"><span>${icon('list-tree', 11)} ${t.fields.length} 个字段</span><span>${icon('star', 11)} 必填 ${requiredCount}</span><span>${icon('layers', 11)} 运行时渲染</span></div>
    <div class="fe-tpl-acts">
      <button class="btn btn-xs" data-tpl-preview="${UI.esc(t.key)}">${icon('eye', 12)} 预览</button>
      <button class="btn btn-xs btn-primary" data-tpl-apply="${UI.esc(t.key)}">${icon('wand-sparkles', 12)} 套用模板</button>
    </div>
  </div>`;
}

function templatesTabHTML() {
  const cats = [...new Set(FORM_TEMPLATES.map(t => t.category))].sort((a, b) => categoryRank(a) - categoryRank(b));
  return `<div class="fd-pane fe-tpl-pane">
    <div class="fd-pane-head">
      <div>
        <div class="fd-pane-title">表单模板库</div>
        <div class="fd-pane-desc">内置 ${FORM_TEMPLATES.length} 个业务表单模板（覆盖请假、报销、用印、采购、工单等 9 大类），一键套用生成 Biz 表单定义；预览与运行时共用 form-runtime 渲染</div>
      </div>
      <div class="fd-pane-acts"><span class="fd-count-tip">当前表单库 ${Biz.formDefs().length} 个 · 模板 ${FORM_TEMPLATES.length} 个</span></div>
    </div>
    <div class="fe-tpl-filter">
      <div class="search-box">${icon('search', 14)}<input id="feTplSearch" placeholder="搜索模板名称 / 分类 / 场景" value="${UI.esc(state.tplFilter.q)}"></div>
      <select class="select" id="feTplCategory"><option value="">全部分类</option>${cats.map(c => `<option value="${UI.esc(c)}" ${state.tplFilter.category === c ? 'selected' : ''}>${UI.esc(c)}</option>`).join('')}</select>
      <span class="table-tip">${icon('info', 12)} 点击「套用模板」生成表单草稿并进入编辑，发布后可在流程中心发起动态表单</span>
      <span class="spacer"></span>
      <span class="table-tip" id="feTplCount"></span>
    </div>
    <div class="fe-tpl-grid" id="feTplGrid"></div>
  </div>`;
}

function refreshTplGrid() {
  const box = root.querySelector('#feTplGrid');
  if (!box) return;
  const list = listFormTemplates(state.tplFilter);
  box.innerHTML = list.length ? list.map(tplCardHTML).join('') : `<div class="fe-data-empty" style="grid-column:1/-1"><div class="fe-data-empty-ico">${icon('search', 28)}</div><div class="fe-data-empty-title">未找到匹配的模板</div><div class="fe-data-empty-desc">请调整搜索关键词或分类</div></div>`;
  const count = root.querySelector('#feTplCount');
  if (count) count.textContent = `共 ${list.length} 个模板 · 按分类分组`;
  box.querySelectorAll('[data-tpl-preview]').forEach(el => el.addEventListener('click', () => previewTemplate(el.dataset.tplPreview)));
  box.querySelectorAll('[data-tpl-apply]').forEach(el => el.addEventListener('click', () => applyTemplate(el.dataset.tplApply)));
}

function previewTemplate(tplKey) {
  const tpl = getFormTemplate(tplKey);
  if (!tpl) return;
  const def = templateFormDef(tplKey);
  UI.modal({
    title: `模板预览 · ${tpl.name}`,
    size: 'lg',
    body: `<div class="fe-preview-wrap">
      <div class="fe-preview-head">
        <div class="fe-preview-title">${UI.esc(tpl.name)}<span class="tag tag-blue" style="margin-left:8px">${UI.esc(tpl.category)}</span></div>
        <div class="fe-preview-desc">${UI.esc(tpl.desc)}</div>
        <div class="fe-preview-meta">${icon('file-text', 12)} ${tpl.fields.length} 个字段 · 必填 ${tpl.fields.filter(f => f.required).length} 项 · <span class="text-primary">由 form-runtime 实时渲染</span></div>
      </div>
      <div class="fe-preview-form">${renderFormBody(def, {}, {})}</div>
    </div>`,
    foot: `<button class="btn" data-close>关闭</button><button class="btn btn-primary" data-tpl-apply-modal="${UI.esc(tplKey)}">${icon('wand-sparkles', 14)} 套用此模板</button>`,
    onMount(el, close) {
      bindFormBody(el, def);
      el.querySelector('[data-tpl-apply-modal]')?.addEventListener('click', () => { close(); applyTemplate(tplKey); });
    }
  });
}

function applyTemplate(tplKey) {
  const tpl = getFormTemplate(tplKey);
  if (!tpl) { ctx.toast('模板不存在', 'error'); return; }
  try {
    const saved = applyFormTemplate(tplKey, { name: uniqueFormName(tpl.name) });
    state.defs = listForms();
    state.def = clone(normalizeForm(saved));
    state.selId = ((state.def.fields.find(f => f.type !== 'divider' && f.type !== 'textnote') || state.def.fields[0] || {}).id) || null;
    state.dirty = false;
    state.savedAt = nowLabel();
    state.tab = 'design';
    root.querySelectorAll('#feTabs [data-tab]').forEach(x => x.classList.toggle('active', x.dataset.tab === 'design'));
    refreshDefSelect();
    renderMain();
    ctx.toast(`已按模板「${tpl.name}」生成表单「${state.def.name}」，编辑后点击「发布表单」即可被流程使用`);
  } catch (e) {
    ctx.toast(e.message || '套用模板失败', 'error');
  }
}

function bindTemplatesTab() {
  const main = root.querySelector('#feMain');
  refreshTplGrid();
  const search = main.querySelector('#feTplSearch');
  search?.addEventListener('input', () => { state.tplFilter.q = search.value.trim(); refreshTplGrid(); });
  main.querySelector('#feTplCategory')?.addEventListener('change', (e) => { state.tplFilter.category = e.target.value; refreshTplGrid(); });
}

/* ============================================================
   权限设置页签
   ============================================================ */
function permStateOf(fd, role) {
  const visible = !fd.visibleRoles.length || fd.visibleRoles.includes(role);
  if (!visible) return 'hidden';
  const editable = !fd.editableRoles.length || fd.editableRoles.includes(role);
  return editable ? 'edit' : 'read';
}

function permTabHTML() {
  const roles = Biz.roles();
  const fields = activeFields().filter(f => f.type !== 'divider' && f.type !== 'textnote');
  return `<div class="fd-pane fe-perm-pane">
    <div class="fd-pane-head">
      <div>
        <div class="fd-pane-title">权限设置</div>
        <div class="fd-pane-desc">配置字段对不同角色的可见/可编辑权限，保存后写入表单定义，运行时按当前角色渲染</div>
      </div>
      <div class="fd-pane-acts"><button class="btn btn-sm btn-primary" data-perm-save>${icon('save', 13)} 保存权限</button></div>
    </div>
    ${UI.notice('提示：字段权限与流程节点权限共同生效；当前演示角色为「' + Biz.currentUser().role + '」，可在右上角切换角色验证运行时效果。')}
    <section class="card fd-perm-card">
      <div class="card-head"><div class="card-title">字段角色权限矩阵</div><div class="card-extra"><span class="fd-count-tip">${fields.length} 个字段 · ${roles.length} 个角色</span></div></div>
      <div class="table-wrap"><table class="data-table fd-perm-table fe-perm-table">
        <thead><tr><th style="width:230px">表单字段</th>${roles.map(r => `<th class="cell-center">${UI.esc(r)}</th>`).join('')}</tr></thead>
        <tbody>${fields.map(fd => `<tr>
          <td><span class="fd-pt-node">${icon((FIELD_TYPES[fd.type] || {}).icon || 'type', 14)} ${UI.esc(fd.label)}</span><span class="tag tag-gray">${(FIELD_TYPES[fd.type] || {}).label || fd.type}</span></td>
          ${roles.map(role => `<td class="cell-center"><select class="fx-perm-sel perm-${permStateOf(fd, role)}" data-perm-field="${fd.id}" data-perm-role="${UI.esc(role)}">
            <option value="edit" ${permStateOf(fd, role) === 'edit' ? 'selected' : ''}>可编辑</option>
            <option value="read" ${permStateOf(fd, role) === 'read' ? 'selected' : ''}>只读</option>
            <option value="hidden" ${permStateOf(fd, role) === 'hidden' ? 'selected' : ''}>隐藏</option>
          </select></td>`).join('')}
        </tr>`).join('')}</tbody>
      </table></div>
      <div class="card-foot"><span class="table-tip">${icon('info', 12)} 空配置表示全部角色可见且可编辑；保存后写入 fields[].visibleRoles / editableRoles</span></div>
    </section>
  </div>`;
}

/* ============================================================
   状态栏 / 顶栏
   ============================================================ */
function statusbarHTML() {
  const def = state.def;
  return `<div class="ds-status-left">${icon(state.dirty ? 'pen-line' : 'circle-check', 13)} ${state.dirty ? '有未保存修改' : '已保存 · ' + state.savedAt}</div>
  <div class="ds-status-mid">中建数智 · 表单引擎 V9.6.2 · 定义已接入 Biz 业务中台</div>
  <div class="ds-status-stats">
    <span>字段数 <b>${activeFields().length}</b></span><i class="ds-status-sep"></i>
    <span>必填 <b>${requiredCount()}</b></span><i class="ds-status-sep"></i>
    <span>分组 <b>${groupsOfFields().length}</b></span><i class="ds-status-sep"></i>
    <span>控件类型 <b>${typeCount()} / 16</b></span><i class="ds-status-sep"></i>
    <span>版本 <b>V${def.version}</b></span>
  </div>`;
}

function updateTopbar() {
  const def = state.def;
  const nameInput = root.querySelector('#feName');
  if (nameInput && document.activeElement !== nameInput) nameInput.value = def.name;
  const tag = root.querySelector('#feStatusTag');
  if (tag) {
    tag.className = 'tag ' + (def.status === 'published' ? 'tag-green' : 'tag-orange');
    tag.innerHTML = `<i class="dot"></i>${def.status === 'published' ? '已发布' : '草稿'}`;
  }
  const ver = root.querySelector('#feVersionTag');
  if (ver) ver.textContent = 'V' + def.version;
  const saveState = root.querySelector('#feSaveState');
  if (saveState) saveState.innerHTML = state.dirty ? '<span class="ds-dirty">未保存修改</span>' : `已保存 · ${state.savedAt}`;
  const sel = root.querySelector('#feDefSelect');
  if (sel) {
    const val = def.id || def.key;
    if (![...sel.options].some(o => o.value === val)) {
      const opt = document.createElement('option');
      opt.value = val; opt.textContent = def.name + ' · 草稿';
      sel.appendChild(opt);
    }
    sel.value = val;
  }
}

function updateTabMeta() {
  const el = root.querySelector('#feTabMeta');
  if (!el) return;
  el.innerHTML = `${icon('activity', 13)} 表单库 ${Biz.formDefs().length} 个 · 模板 ${FORM_TEMPLATES.length} 个 · 被流程引用 ${formInstances().length} 次 · Biz 实时数据`;
}

function refreshStatus() {
  const el = root.querySelector('#feStatus');
  if (el) el.innerHTML = statusbarHTML();
  updateTopbar();
  updateTabMeta();
}

function refreshDefSelect() {
  const sel = root.querySelector('#feDefSelect');
  if (!sel) return;
  const defs = listForms();
  const val = state.def.id || state.def.key;
  sel.innerHTML = defSelectOptionsHTML(defs, val);
  if (![...sel.options].some(o => o.value === val)) {
    const opt = document.createElement('option');
    opt.value = val; opt.textContent = state.def.name + ' · 草稿';
    sel.appendChild(opt);
  }
  sel.value = val;
}

/* ============================================================
   渲染主入口
   ============================================================ */
function renderMain() {
  const main = root.querySelector('#feMain');
  if (!main) return;
  if (state.tab === 'design') {
    main.innerHTML = designTabHTML();
    bindDesignTab();
    refreshFormCanvas();
    refreshFieldProps();
  } else if (state.tab === 'templates') {
    main.innerHTML = templatesTabHTML();
    bindTemplatesTab();
  } else if (state.tab === 'data') {
    main.innerHTML = dataTabHTML();
    bindDataTab();
    refreshDataTable();
  } else {
    main.innerHTML = permTabHTML();
    bindPermTab();
  }
  refreshStatus();
}

/* ============================================================
   字段操作
   ============================================================ */
function markDirty() { state.dirty = true; updateTopbar(); }

function selectField(id) {
  state.selId = id;
  refreshFormCanvas();
  refreshFieldProps();
}

function addField(type, group) {
  const meta = FIELD_TYPES[type] || FIELD_TYPES.text;
  const sel = selectedField();
  const targetGroup = group || (sel ? sel.group : (activeFields()[0] ? activeFields()[0].group : '申请信息'));
  const fd = newField(type, targetGroup);
  fd.key = uniqueKey();
  const idx = sel ? activeFields().findIndex(f => f.id === sel.id) : activeFields().length - 1;
  state.def.fields.splice(idx + 1, 0, fd);
  state.selId = fd.id;
  markDirty();
  refreshFormCanvas();
  refreshFieldProps();
  updateTabMeta();
  ctx.toast(`已添加「${meta.label}」字段，保存后写入表单定义`);
  setTimeout(() => { root.querySelector(`.fe-field[data-fid="${fd.id}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, 80);
}

function delField(id) {
  const idx = activeFields().findIndex(f => f.id === id);
  if (idx < 0) return;
  const [removed] = state.def.fields.splice(idx, 1);
  const next = state.def.fields[Math.min(idx, state.def.fields.length - 1)];
  state.selId = next ? next.id : null;
  markDirty();
  refreshFormCanvas();
  refreshFieldProps();
  updateTabMeta();
  ctx.toast(`已删除字段「${removed.label}」`);
}

function copyField(id) {
  const idx = activeFields().findIndex(f => f.id === id);
  if (idx < 0) return;
  const fd = clone(activeFields()[idx]);
  fd.id = 'f_' + Date.now().toString(36) + Math.floor(Math.random() * 100);
  fd.key = uniqueKey() + '_copy';
  fd.label = fd.label + '（副本）';
  state.def.fields.splice(idx + 1, 0, fd);
  state.selId = fd.id;
  markDirty();
  refreshFormCanvas();
  refreshFieldProps();
  ctx.toast('已复制字段');
}

function moveField(id, dir) {
  const idx = activeFields().findIndex(f => f.id === id);
  if (idx < 0) return;
  const target = idx + dir;
  if (target < 0) { ctx.toast('已经是第一个字段', 'warn'); return; }
  if (target >= activeFields().length) { ctx.toast('已经是最后一个字段', 'warn'); return; }
  const [fd] = state.def.fields.splice(idx, 1);
  state.def.fields.splice(target, 0, fd);
  markDirty();
  refreshFormCanvas();
  refreshFieldProps();
}

function handleFact(actName, id) {
  if (actName === 'del') delField(id);
  else if (actName === 'copy') copyField(id);
  else moveField(id, actName === 'up' ? -1 : 1);
}

/* ---------------- 设计页签事件 ---------------- */
function bindDesignTab() {
  const main = root.querySelector('#feMain');
  main.querySelectorAll('[data-add]').forEach(el => el.addEventListener('click', () => addField(el.dataset.add)));
  main.querySelector('[data-fct="preview"]')?.addEventListener('click', openPreview);
  main.querySelectorAll('[data-group-add]').forEach(el => el.addEventListener('click', () => addField('text', el.dataset.groupAdd)));
  const scroll = main.querySelector('#feCanvasScroll');
  scroll?.addEventListener('click', (e) => {
    const act = e.target.closest('[data-fact]');
    if (act) {
      e.stopPropagation();
      const card = act.closest('.fe-field');
      if (card) handleFact(act.dataset.fact, card.dataset.fid);
      return;
    }
    const card = e.target.closest('.fe-field');
    if (card) { if (state.selId !== card.dataset.fid) selectField(card.dataset.fid); }
    else { state.selId = null; refreshFormCanvas(); refreshFieldProps(); }
  });
  const props = main.querySelector('#feProps');
  props?.addEventListener('input', onPropsInput);
  props?.addEventListener('change', onPropsChange);
  props?.addEventListener('click', onPropsClick);
}

function onPropsInput(e) {
  const fd = selectedField();
  if (!fd) return;
  const el = e.target.closest('[data-fprop]');
  if (!el) return;
  const prop = el.dataset.fprop;
  if (prop === 'label') {
    fd.label = el.value;
    const t = root.querySelector(`.fe-field[data-fid="${fd.id}"] .fe-field-title-text`);
    if (t) t.textContent = fd.label || '未命名字段';
    markDirty();
    return;
  }
  if (prop === 'key') {
    fd.key = el.value.replace(/[^\w\u4e00-\u9fa5]/g, '');
    const m = root.querySelector(`.fe-field[data-fid="${fd.id}"] .fe-field-meta .mono`);
    if (m) m.textContent = fd.key;
    markDirty();
    return;
  }
  if (prop === 'placeholder') { fd.placeholder = el.value; markDirty(); return; }
  if (prop === 'defaultValue') { fd.defaultValue = el.value; markDirty(); return; }
  if (prop === 'options') { fd.options = el.value.split('\n').map(s => s.trim()).filter(Boolean); markDirty(); refreshFormCanvas(); return; }
  if (prop === 'columns') {
    fd.columns = el.value.split('\n').map(line => {
      const [key, label, type] = line.split('|').map(s => (s || '').trim());
      return key ? { key, label: label || key, type: type || 'text' } : null;
    }).filter(Boolean);
    markDirty();
    refreshFormCanvas();
  }
}

function onPropsChange(e) {
  const fd = selectedField();
  if (!fd) return;
  const el = e.target.closest('[data-fprop]');
  if (!el) return;
  const prop = el.dataset.fprop;
  if (prop === 'type') {
    fd.type = el.value;
    const meta = FIELD_TYPES[fd.type];
    if (['select', 'radio', 'checkbox'].includes(fd.type) && !fd.options.length) fd.options = ['选项一', '选项二', '选项三'];
    if (fd.type === 'detail' && (!fd.columns || !fd.columns.length)) fd.columns = clone(DETAIL_COLUMNS);
    if (fd.type === 'textnote' && !fd.defaultValue) fd.defaultValue = '请在此填写说明文字';
    fd.span = meta.span;
    markDirty();
    refreshFormCanvas();
    refreshFieldProps();
    return;
  }
  if (prop === 'group') { fd.group = el.value; markDirty(); refreshFormCanvas(); refreshFieldProps(); return; }
  if (prop === 'rule') {
    fd.rule = el.value;
    if (fd.rule === 'required') fd.required = true;
    markDirty();
    refreshFormCanvas();
    refreshFieldProps();
  }
}

function onPropsClick(e) {
  const fd = selectedField();
  if (!fd) return;
  const spanEl = e.target.closest('[data-span-val]');
  if (spanEl) {
    fd.span = Number(spanEl.dataset.spanVal);
    markDirty();
    refreshFormCanvas();
    refreshFieldProps();
    return;
  }
  const sw = e.target.closest('[data-fswitch]');
  if (sw) {
    const key = sw.dataset.fswitch;
    fd[key] = !fd[key];
    if (key === 'required') fd.rule = fd.required ? 'required' : (fd.rule === 'required' ? 'none' : fd.rule);
    markDirty();
    refreshFormCanvas();
    refreshFieldProps();
    return;
  }
  const act = e.target.closest('[data-fact]');
  if (act) { handleFact(act.dataset.fact, fd.id); return; }
  if (e.target.closest('[data-deselect]')) { state.selId = null; refreshFormCanvas(); refreshFieldProps(); }
}

/* ============================================================
   校验 / 预览 / 保存 / 发布
   ============================================================ */
function validateDef(showModal = true) {
  const def = state.def;
  const fields = activeFields();
  const keys = fields.map(f => f.key);
  const rules = [
    { name: '表单名称', ok: !!(def.name || '').trim(), tip: '表单名称不能为空' },
    { name: '字段完整性', ok: fields.length > 0 && fields.every(f => (f.label || '').trim()), tip: '至少 1 个字段，且所有字段必须填写标题' },
    { name: '字段名称唯一', ok: keys.every(k => !!k) && new Set(keys).size === keys.length, tip: '字段名称必填且不能重复，保存后用于接口映射' },
    { name: '必填字段', ok: fields.filter(f => f.required).length >= 1, tip: '建议至少配置 1 个必填字段，保证提交数据有效' },
    { name: '选择类字段选项', ok: fields.filter(f => ['select', 'radio', 'checkbox'].includes(f.type)).every(f => f.options.length >= 2), tip: '下拉 / 单选 / 复选字段至少配置 2 个选项' },
    { name: '明细表列配置', ok: fields.filter(f => f.type === 'detail').every(f => (f.columns || []).length >= 2 && f.columns.every(c => c.key && c.label)), tip: '明细表至少配置 2 个有效列（key|名称|类型）' },
    { name: '校验规则完整性', ok: fields.every(f => RULES.some(r => r.value === f.rule)), tip: '校验规则必须在支持范围内' }
  ];
  const pass = rules.every(r => r.ok);
  if (showModal) {
    UI.modal({
      title: '表单校验结果',
      body: `<div class="fd-check-summary ${pass ? 'pass' : 'fail'}">${pass ? icon('circle-check', 24) : icon('circle-x', 24)}
        <div><div class="fd-check-title">${pass ? '表单校验通过' : '发现待完善项'}</div><div class="fd-check-desc">${pass ? '表单结构完整，已具备发布条件' : '请根据下方提示完善后再发布表单'}</div></div></div>
        <div class="fd-check-list">${rules.map(r => `<div class="fd-check-item ${r.ok ? 'ok' : 'bad'}">
          <span class="fd-check-ico">${r.ok ? icon('circle-check', 15) : icon('circle-x', 15)}</span>
          <div class="fd-check-text"><div class="fd-check-name">${r.name}</div><div class="fd-check-tip">${r.tip}</div></div>
          <span class="fd-check-state">${r.ok ? '通过' : '待完善'}</span>
        </div>`).join('')}</div>`,
      foot: `<button class="btn" data-close>关闭</button>${pass ? '<button class="btn btn-primary" data-close>知道了</button>' : ''}`
    });
  }
  return pass;
}

function openPreview() {
  const def = clone(state.def);
  UI.modal({
    title: `表单预览 · ${def.name}`,
    size: 'lg',
    body: `<div class="fe-preview-wrap">
      <div class="fe-preview-head">
        <div class="fe-preview-title">${UI.esc(def.name)}</div>
        <div class="fe-preview-desc">${UI.esc(def.desc || '')}</div>
        <div class="fe-preview-meta">${icon('file-text', 12)} V${def.version} · ${activeFields().length} 个字段 · 必填 ${requiredCount()} 项 · <span class="text-primary">由 form-runtime 实时渲染</span></div>
      </div>
      <div class="fe-preview-form">${renderFormBody(def, {}, {})}</div>
    </div>`,
    foot: `<button class="btn" data-close>关闭</button><button class="btn btn-primary" data-preview-submit>${icon('check-circle', 14)} 校验并提交预览</button>`,
    onMount(el, close) {
      bindFormBody(el, def);
      el.querySelector('[data-preview-submit]')?.addEventListener('click', () => {
        try {
          const data = collectFormBody(el, def);
          UI.toast(`表单校验通过，共收集 ${Object.keys(data).length} 个字段值`);
          close();
        } catch (err) { UI.toast(err.message, 'error'); }
      });
    }
  });
}

function refreshAfterSave() {
  state.defs = listForms();
  state.dirty = false;
  state.savedAt = nowLabel();
  refreshDefSelect();
  refreshStatus();
}

function saveDef(mode = 'draft') {
  const def = clone(state.def);
  if (mode === 'publish') {
    if (!validateDef(false)) { validateDef(true); ctx.toast('表单校验未通过，请先完善表单配置', 'warn'); return false; }
    def.status = 'published';
    def.version = (Number(state.def.version) || 1) + 1;
  } else {
    def.status = 'draft';
  }
  def.fields = clone(state.def.fields);
  const saved = Biz.saveFormDef(def);
  state.def = clone(normalizeForm(saved));
  refreshAfterSave();
  if (state.tab === 'design') { refreshFormCanvas(); refreshFieldProps(); }
  updateTabMeta();
  if (mode === 'publish') ctx.toast(`表单「${state.def.name}」已发布 V${state.def.version}，流程中心可按表单发起`);
  else ctx.toast(`表单「${state.def.name}」草稿已保存`);
  return true;
}

function persistDef() {
  const def = clone(state.def);
  def.fields = clone(state.def.fields);
  const saved = Biz.saveFormDef(def);
  state.def = clone(normalizeForm(saved));
  state.dirty = false;
  state.savedAt = nowLabel();
  refreshStatus();
  ctx.toast('表单配置已保存到 Biz');
}

/* ============================================================
   表单管理
   ============================================================ */
function createNewForm() {
  if (state.dirty && !window.confirm('当前有未保存修改，确认新建表单？')) return;
  state.def = defaultNewForm();
  state.selId = state.def.fields[0].id;
  state.dirty = true;
  state.tab = 'design';
  state.dataQuery = { kw: '', status: '' };
  state.defs = listForms();
  root.querySelectorAll('#feTabs [data-tab]').forEach(x => x.classList.toggle('active', x.dataset.tab === 'design'));
  refreshDefSelect();
  renderMain();
  ctx.toast('已新建表单草稿，编辑后请点击「保存草稿」');
}

function copyForm() {
  const def = clone(state.def);
  def.id = '';
  def.key = 'form-' + Date.now().toString(36);
  def.name = def.name + '（副本）';
  def.status = 'draft';
  def.version = 1;
  def.fields = def.fields.map(f => ({ ...f, id: 'f_' + Date.now().toString(36) + Math.floor(Math.random() * 100) }));
  const saved = Biz.saveFormDef(def);
  state.def = clone(normalizeForm(saved));
  state.selId = ((state.def.fields.find(f => f.type !== 'divider' && f.type !== 'textnote') || {}).id) || null;
  state.dirty = false;
  refreshAfterSave();
  renderMain();
  ctx.toast(`已复制表单「${state.def.name}」`);
}

function deleteForm() {
  const def = state.def;
  if (!def.id) { ctx.toast('新表单尚未保存，无需删除', 'warn'); return; }
  ctx.confirm({
    title: '删除表单定义', danger: true, okText: '确认删除',
    text: `确认删除表单「${def.name}」？已绑定该表单的流程将无法再以动态表单发起。`,
    onOk() {
      Biz.removeFormDef(def.id);
      ensureDefaultForms();
      state.defs = listForms();
      state.def = state.defs.length ? clone(normalizeForm(state.defs[0])) : defaultNewForm();
      state.selId = ((state.def.fields[0] || {}).id) || null;
      state.dirty = false;
      refreshDefSelect();
      renderMain();
      ctx.toast('表单定义已删除');
    }
  });
}

function openMoreMenu() {
  const trigger = root.querySelector('#feMore');
  UI.dropdown(trigger, [
    { title: '表单管理' },
    { key: 'new', label: '新建表单', icon: 'plus' },
    { key: 'copy', label: '复制当前表单', icon: 'copy' },
    { key: 'runtime', label: '运行时表单弹窗', icon: 'eye' },
    { sep: true },
    { key: 'delete', label: '删除当前表单', icon: 'trash-2' }
  ], {
    align: 'right',
    onSelect(it) {
      if (!it || !it.key) return;
      if (it.key === 'new') createNewForm();
      else if (it.key === 'copy') copyForm();
      else if (it.key === 'delete') deleteForm();
      else if (it.key === 'runtime') {
        import('../modules/form-runtime.js').then(m => {
          if (!state.def.id) { ctx.toast('请先保存表单草稿后再运行时打开', 'warn'); return; }
          m.openDynamicForm(state.def.key, {}, () => UI.toast('运行时表单提交成功（预览模式）'), { title: '运行时预览 · ' + state.def.name });
        });
      }
    }
  });
}

/* ============================================================
   页签事件绑定
   ============================================================ */
function bindDataTab() {
  const main = root.querySelector('#feMain');
  main.querySelector('[data-data-query]')?.addEventListener('click', doDataQuery);
  main.querySelector('[data-data-reset]')?.addEventListener('click', () => {
    state.dataQuery = { kw: '', status: '' };
    const s = main.querySelector('#feDataSearch'); if (s) s.value = '';
    const st = main.querySelector('#feDataStatus'); if (st) st.value = '';
    refreshDataTable();
  });
  main.querySelector('[data-data-refresh]')?.addEventListener('click', () => { refreshDataTable(); updateTabMeta(); ctx.toast('数据已刷新'); });
  main.querySelector('[data-data-export]')?.addEventListener('click', () => {
    const rows = formInstances();
    if (!rows.length) { ctx.toast('暂无数据可导出', 'warn'); return; }
    const lines = [['流程编号', '流程标题', '发起人', '发起时间', '状态'].join(',')].concat(rows.map(r => [r.code, r.title, r.initiator, String(r.startedAt || '').slice(0, 19), r.status].map(v => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`).join(',')));
    const blob = new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = state.def.name + '_表单数据_' + new Date().toISOString().slice(0, 10) + '.csv'; a.click();
    ctx.toast(`已导出 ${rows.length} 条表单数据`);
  });
}

function bindPermTab() {
  const main = root.querySelector('#feMain');
  main.querySelectorAll('.fx-perm-sel').forEach(sel => sel.addEventListener('change', () => {
    const fd = fieldById(sel.dataset.permField);
    if (!fd) return;
    const roles = Biz.roles();
    const states = {};
    roles.forEach(r => {
      const el = [...main.querySelectorAll('.fx-perm-sel')].find(x => x.dataset.permField === fd.id && x.dataset.permRole === r);
      states[r] = el ? el.value : 'edit';
    });
    const visible = roles.filter(r => states[r] !== 'hidden');
    const editable = roles.filter(r => states[r] === 'edit');
    fd.visibleRoles = visible.length === roles.length ? [] : visible;
    fd.editableRoles = editable.length === roles.length ? [] : editable;
    sel.className = 'fx-perm-sel perm-' + sel.value;
    state.dirty = true;
    updateTopbar();
    updateTabMeta();
  }));
  main.querySelector('[data-perm-save]')?.addEventListener('click', persistDef);
}

/* ============================================================
   挂载
   ============================================================ */
function mount(context) {
  root = document.querySelector('.engine-designer.form-designer');
  if (!root) return;
  ctx.toast = context.toast || UI.toast;
  ctx.confirm = context.confirm || UI.confirm;
  state = initState(context.query || {});

  root.querySelector('[data-back]')?.addEventListener('click', () => navigate('/engine'));

  root.querySelectorAll('#feTabs [data-tab]').forEach(el => el.addEventListener('click', () => {
    if (state.tab === el.dataset.tab) return;
    state.tab = el.dataset.tab;
    root.querySelectorAll('#feTabs [data-tab]').forEach(x => x.classList.toggle('active', x === el));
    renderMain();
  }));

  root.querySelector('#feDefSelect')?.addEventListener('change', (e) => {
    if (state.dirty && !window.confirm('当前有未保存修改，切换表单将丢失修改，是否继续？')) {
      e.target.value = state.def.id || state.def.key;
      return;
    }
    const raw = Biz.formDef(e.target.value);
    if (!raw) { ctx.toast('表单定义不存在', 'error'); return; }
    state.def = clone(normalizeForm(raw));
    state.selId = ((state.def.fields.find(f => f.type !== 'divider' && f.type !== 'textnote') || state.def.fields[0] || {}).id) || null;
    state.dirty = false;
    state.tab = 'design';
    state.savedAt = raw.updatedAt ? String(raw.updatedAt).replace('T', ' ').slice(5, 16) : nowLabel();
    root.querySelectorAll('#feTabs [data-tab]').forEach(x => x.classList.toggle('active', x.dataset.tab === 'design'));
    renderMain();
    ctx.toast(`已加载表单「${state.def.name}」`);
  });

  const nameInput = root.querySelector('#feName');
  nameInput?.addEventListener('input', () => {
    state.def.name = nameInput.value;
    state.dirty = true;
    refreshFormCanvas();
    updateTopbar();
  });
  nameInput?.addEventListener('blur', () => {
    if (!state.def.name.trim()) { state.def.name = '未命名表单'; nameInput.value = state.def.name; }
    refreshFormCanvas();
  });

  root.querySelectorAll('[data-tb]').forEach(btn => btn.addEventListener('click', () => {
    const act = btn.dataset.tb;
    if (act === 'preview') openPreview();
    else if (act === 'validate') validateDef(true);
    else if (act === 'save') saveDef('draft');
    else if (act === 'publish') saveDef('publish');
  }));
  root.querySelector('#feMore')?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (e.target.closest('.dropdown-panel')) return;
    openMoreMenu();
  });

  renderMain();
}

export default { render, mount, manualTabs: true };
