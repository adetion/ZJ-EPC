/* ============================================================
   中建数智平台 · 流程引擎 · 流程设计器（Biz 真实数据版）
   设计 → 校验 → 保存草稿 / 发布 → Biz.saveFlowDef → 流程中心可发起
   模拟发起走 form-runtime + Biz.startFlow，产生真实实例与待办
   ============================================================ */
import { icon } from '../core/icons.js';
import * as UI from '../core/ui.js';
import { Biz } from '../core/biz.js';
import { navigate } from '../core/router.js';
import {
  ensureDefaultForms, listForms, getForm, openDynamicForm, renderFormBody,
  FORM_TEMPLATES, listFormTemplates, getFormTemplate, applyFormTemplate, templateFieldColor
} from '../modules/form-runtime.js';

/* ---------------- 节点定义 ---------------- */
const NODE_DEFS = {
  start: { label: '开始节点', icon: 'flag', color: 'green', desc: '流程入口，发起人提交表单后进入' },
  human: { label: '人工节点', icon: 'user-round', color: 'blue', desc: '由指定人员填写或确认业务信息' },
  approve: { label: '审批节点', icon: 'shield-check', color: 'cyan', desc: '审批人签署意见，支持或签 / 会签' },
  condition: { label: '条件分支', icon: 'git-branch', color: 'orange', desc: '按金额条件路由不同审批链路' },
  parallel: { label: '并行分支', icon: 'git-merge', color: 'purple', desc: '多路同时办理，全部完成后汇聚' },
  cc: { label: '抄送节点', icon: 'send', color: 'gray', desc: '流程到达时抄送相关人员知会' },
  subflow: { label: '子流程', icon: 'workflow', color: 'teal', desc: '调用其他已发布流程定义' },
  end: { label: '结束节点', icon: 'circle-check', color: 'red', desc: '流程归档，通知发起人并触发回写' }
};
const PALETTE_GROUPS = [
  { title: '基础节点', keys: ['start', 'human', 'approve', 'end'] },
  { title: '逻辑节点', keys: ['condition', 'parallel', 'cc', 'subflow'] }
];
const TIMEOUTS = [{ v: 0, l: '不提醒' }, { v: 2, l: '2 小时' }, { v: 4, l: '4 小时' }, { v: 8, l: '8 小时' }, { v: 24, l: '1 天' }, { v: 48, l: '2 天' }];

const clone = (o) => JSON.parse(JSON.stringify(o));
const nowLabel = () => { const d = new Date(); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const esc = UI.esc;

/* ---------------- 状态 ---------------- */
let root = null;
let state = null;
const ctx = { toast: UI.toast, confirm: UI.confirm };

function deptOptions() {
  const depts = Biz.all('employees').map(e => e.dept);
  const fallback = ['数字化管理部', '采购管理部', '财务资金部', '人力资源部', '项目管理部', '市场营销部', '合同管理部'];
  return ['发起人部门', ...new Set(depts.length ? depts : fallback)];
}

const FLOW_CATEGORIES = ['市场审批', '销售审批', '合同审批', '项目审批', '采购审批', '客服审批', '人事审批', '财务审批', '行政审批'];
function categoryRank(cat) {
  const i = FLOW_CATEGORIES.indexOf(cat);
  return i < 0 ? FLOW_CATEGORIES.length : i;
}
function uniqueFormName(base) {
  const used = new Set(Biz.formDefs().map(d => d.name));
  let name = base;
  let i = 1;
  while (used.has(name)) name = base + '（' + (++i) + '）';
  return name;
}

/* ---------------- 节点映射 ---------------- */
function normNodeType(n) {
  if (n.nodeType && NODE_DEFS[n.nodeType]) return n.nodeType;
  if (NODE_DEFS[n.type]) return n.type;
  return 'approve';
}

function nodeFromBiz(n, i) {
  const type = normNodeType(n);
  return {
    id: n.id || 'n' + (i + 1),
    type,
    name: n.name || NODE_DEFS[type].label,
    assignee: n.assignee && typeof n.assignee === 'object' ? { ...n.assignee } : {},
    mode: n.mode === 'all' ? 'all' : 'or',
    timeoutHours: Number(n.timeoutHours) || (n.timeout ? (parseInt(n.timeout, 10) || 0) : 0),
    condition: n.condition && Number(n.condition.minAmount) ? { minAmount: Number(n.condition.minAmount) } : null,
    fieldPerms: Array.isArray(n.fieldPerms) ? n.fieldPerms.slice() : [],
    roles: Array.isArray(n.roles) ? n.roles.slice() : [],
    note: n.note || ''
  };
}

function nodesToBiz(nodes) {
  const out = nodes.map(n => {
    const runtimeType = n.type === 'human' ? 'approve' : n.type;
    const node = { id: n.id, name: n.name || NODE_DEFS[n.type].label, type: runtimeType };
    if (n.type === 'human') node.nodeType = 'human';
    if (n.type === 'approve' || n.type === 'human') {
      node.assignee = clone(n.assignee || {});
      node.mode = n.mode === 'all' ? 'all' : 'or';
      if (n.timeoutHours) node.timeoutHours = Number(n.timeoutHours);
      if (n.condition && Number(n.condition.minAmount) > 0) node.condition = { minAmount: Number(n.condition.minAmount) };
      if (n.fieldPerms && n.fieldPerms.length) node.fieldPerms = n.fieldPerms.slice();
      if (n.roles && n.roles.length) node.roles = n.roles.slice();
    }
    if (n.type === 'condition') {
      node.minAmount = n.condition && Number(n.condition.minAmount) ? Number(n.condition.minAmount) : null;
      if (n.note) node.note = n.note;
    }
    if (['parallel', 'cc', 'subflow'].includes(n.type) && n.note) node.note = n.note;
    return node;
  });
  // 条件节点：金额阈值并入其后的第一个审批节点（Biz 运行时按 minAmount 跳过不满足条件的节点）
  out.forEach((node, i) => {
    if (node.type !== 'condition' || !node.minAmount) return;
    for (let j = i + 1; j < out.length; j++) {
      if (out[j].type === 'approve') {
        if (!out[j].condition) out[j].condition = { minAmount: node.minAmount };
        break;
      }
    }
  });
  return out;
}

function assigneeText(a) {
  if (!a || (!a.user && !a.role && !a.dept)) return '待配置审批人';
  if (a.user) return a.user;
  return `${a.dept === '发起人部门' ? '发起人部门' : (a.dept || '全部部门')} · ${a.role || '部门主管'}`;
}
function timeoutText(n) {
  const t = TIMEOUTS.find(x => x.v === Number(n.timeoutHours));
  return t && t.v ? `超时 ${t.l} 提醒` : '';
}
function nodeMeta(n) {
  const out = [];
  if (n.type === 'start') {
    out.push(`${icon('user', 12)}发起人：${esc(Biz.currentUser().name)}`);
    out.push(`${icon('file-text', 12)}表单：${esc(state.formName || '未绑定')}`);
  } else if (n.type === 'end') {
    out.push(`${icon('circle-check', 12)}归档并通知发起人`);
  } else if (n.type === 'condition') {
    out.push(`${icon('git-branch', 12)}${n.condition && n.condition.minAmount ? `金额 ≥ ${UI.fmtNum(n.condition.minAmount)} 元走审批链` : '按条件金额路由'}`);
  } else if (n.type === 'parallel') {
    out.push(`${icon('git-merge', 12)}并行 2 路办理`);
  } else if (n.type === 'cc') {
    out.push(`${icon('send', 12)}抄送相关人员：${esc(n.note || '全部审批人')}`);
  } else if (n.type === 'subflow') {
    out.push(`${icon('workflow', 12)}调用子流程定义${n.note ? '：' + esc(n.note) : ''}`);
  } else {
    out.push(`${icon(n.type === 'human' ? 'user-round' : 'shield-check', 12)}${n.type === 'human' ? '处理人' : '审批人'}：${esc(assigneeText(n.assignee))}`);
    out.push(`${icon('layers', 12)}${n.mode === 'all' ? '会签（全部通过）' : '或签（一人通过）'}`);
    if (timeoutText(n)) out.push(`${icon('timer', 12)}${timeoutText(n)}`);
    if (n.condition && n.condition.minAmount) out.push(`${icon('filter', 12)}金额 ≥ ${UI.fmtNum(n.condition.minAmount)} 元`);
    if (n.fieldPerms && n.fieldPerms.length) out.push(`${icon('lock', 12)}${n.fieldPerms.length} 个字段可编辑`);
  }
  if (n.note && n.type === 'condition') out.push(`${icon('file-text', 12)}${esc(n.note)}`);
  return out.map(m => `<span class="fd-meta-item">${m}</span>`).join('');
}

/* ============================================================
   初始化
   ============================================================ */
function initState(query = {}) {
  ensureDefaultForms();
  const defs = Biz.flowDefs.slice();
  let raw = null;
  if (query.key) raw = defs.find(d => d.key === query.key) || null;
  if (!raw && query.bindForm) raw = defs.find(d => d.formKey === query.bindForm) || null;
  if (!raw) raw = defs.find(d => d.formKey) || defs[0];
  let pendingBind = '';
  if (query.bindForm && getForm(query.bindForm) && (!raw || raw.formKey !== query.bindForm)) pendingBind = query.bindForm;
  const st = {
    defs,
    defKey: raw ? raw.key : 'flow-' + Date.now().toString(36),
    name: raw ? raw.name : '新建审批流程',
    category: raw ? (raw.category || '采购审批') : '采购审批',
    owner: raw ? (raw.owner || Biz.currentUser().dept) : Biz.currentUser().dept,
    icon: raw ? (raw.icon || 'workflow') : 'workflow',
    version: raw ? (Number(raw.version) || 1) : 1,
    published: raw ? raw.published !== false : false,
    formKey: raw ? (raw.formKey || '') : '',
    formName: raw ? (raw.formName || '') : '',
    description: raw ? (raw.description || '') : '低代码自定义审批流程',
    nodes: raw ? (raw.nodes || []).map(nodeFromBiz) : [],
    selId: null, tab: 'flow', dirty: !!pendingBind,
    savedAt: raw && raw.updatedAt ? String(raw.updatedAt).replace('T', ' ').slice(5, 16) : nowLabel(),
    pendingBind,
    flowLib: { q: '', category: '' },
    bindTab: 'forms', bindQuery: '', bindCat: ''
  };
  if (!st.nodes.length) st.nodes = defaultNodes();
  const firstApprove = st.nodes.find(n => n.type === 'approve' || n.type === 'human');
  st.selId = firstApprove ? firstApprove.id : st.nodes[0].id;
  if (pendingBind) {
    const form = getForm(pendingBind);
    if (form) { st.formKey = form.key; st.formName = form.name; st.tab = 'bind'; }
  }
  return st;
}

function defaultNodes() {
  return [
    { id: 'ns', type: 'start', name: '发起申请', assignee: {}, mode: 'or', timeoutHours: 0, condition: null, fieldPerms: [], roles: [], note: '' },
    { id: 'nh', type: 'human', name: '业务信息填报', assignee: { role: '系统管理员' }, mode: 'or', timeoutHours: 8, condition: null, fieldPerms: [], roles: [], note: '' },
    { id: 'na', type: 'approve', name: '部门负责人审批', assignee: { role: '系统管理员' }, mode: 'or', timeoutHours: 4, condition: null, fieldPerms: [], roles: [], note: '' },
    { id: 'ne', type: 'end', name: '流程归档', assignee: {}, mode: 'or', timeoutHours: 0, condition: null, fieldPerms: [], roles: [], note: '' }
  ];
}

/* ============================================================
   页面骨架
   ============================================================ */
function render() {
  ensureDefaultForms();
  const defs = Biz.flowDefs.slice();
  const first = defs.find(d => d.formKey) || defs[0];
  return `<div class="page engine-designer flow-designer">
    <div class="ds-shell">
      <header class="ds-topbar">
        <button class="ds-back" data-back title="返回低代码中心">${icon('chevron-left', 16)}</button>
        <div class="ds-brand-ico blue">${icon('workflow', 19)}</div>
        <div class="ds-title-block">
          <div class="ds-title-row">
            <span class="ds-def-count" id="fdDefCount" title="流程定义库">${icon('list-tree', 12)} ${defs.length} 条流程 · ${Biz.formDefs().length} 个表单</span>
            <input class="ds-name-input" id="fdName" value="${esc(first ? first.name : '新建审批流程')}" maxlength="40" spellcheck="false" title="流程名称">
            <span class="tag tag-green" id="fdStatusTag"><i class="dot"></i>已发布</span>
            <span class="ds-version" id="fdVersionTag">V${first ? (first.version || 1) : 1}</span>
          </div>
          <div class="ds-sub">流程引擎 · 流程设计器 · <span id="fdSaveState" class="ds-save-state">已保存 · ${nowLabel()}</span></div>
        </div>
        <div class="ds-actions">
          <button class="btn btn-sm" data-tb="check">${icon('check-circle', 14)} 校验</button>
          <button class="btn btn-sm" data-tb="preview">${icon('eye', 14)} 预览</button>
          <button class="btn btn-sm" data-tb="simulate">${icon('zap', 14)} 模拟发起</button>
          <span class="ds-act-divider"></span>
          <button class="btn btn-sm" data-tb="save">${icon('save', 14)} 保存草稿</button>
          <button class="btn btn-sm btn-primary" data-tb="publish">${icon('upload', 14)} 发布流程</button>
          <button class="icon-btn ds-more-btn" id="fdMore" title="更多操作">${icon('ellipsis', 16)}</button>
        </div>
      </header>
      <div class="ds-tabbar">
        <div class="ds-tabs" id="fdTabs">
          <div class="ds-tab active" data-tab="flow">${icon('workflow', 15)}流程设计</div>
          <div class="ds-tab" data-tab="bind">${icon('file-text', 15)}表单绑定</div>
          <div class="ds-tab" data-tab="perm">${icon('shield-check', 15)}权限设置</div>
          <div class="ds-tab" data-tab="monitor">${icon('activity', 15)}流程监控</div>
        </div>
        <div class="ds-tab-meta" id="fdTabMeta">${icon('clock', 13)} Biz 实时数据加载中…</div>
      </div>
      <div class="ds-body" id="fdMain"></div>
      <div class="ds-statusbar" id="fdStatus"></div>
    </div>
  </div>`;
}

/* ============================================================
   流程设计页签：左侧流程定义库（按分类分组）+ 画布节点条
   ============================================================ */
const FLOW_LIB_GROUP_ORDER = FLOW_CATEGORIES;

function filteredFlowDefs() {
  const lib = state.flowLib || { q: '', category: '' };
  const q = String(lib.q || '').toLowerCase();
  return Biz.flowDefs.filter(f =>
    (!lib.category || f.category === lib.category) &&
    (!q || (`${f.name}${f.category}${f.owner || ''}${f.key}`).toLowerCase().includes(q))
  );
}

function flowLibraryHTML() {
  const lib = state.flowLib || { q: '', category: '' };
  const all = Biz.flowDefs;
  const flows = filteredFlowDefs();
  const groups = [];
  FLOW_LIB_GROUP_ORDER.forEach(cat => {
    const items = flows.filter(f => f.category === cat);
    if (items.length) groups.push({ cat, items });
  });
  const others = flows.filter(f => !FLOW_LIB_GROUP_ORDER.includes(f.category));
  if (others.length) groups.push({ cat: '其他', items: others });
  const categoryCounts = {};
  all.forEach(f => { categoryCounts[f.category] = (categoryCounts[f.category] || 0) + 1; });
  return `<aside class="ds-flowlib">
    <div class="ds-palette-head"><span class="ds-panel-title">流程定义库</span><span class="fd-lib-count">${all.length} 条</span></div>
    <div class="fd-lib-filter">
      <div class="search-box">${icon('search', 13)}<input id="fdLibSearch" placeholder="搜索流程名称 / 归属部门" value="${esc(lib.q || '')}"></div>
      <select class="select" id="fdLibCategory">
        <option value="">全部分类（${all.length}）</option>
        ${FLOW_LIB_GROUP_ORDER.map(c => `<option value="${esc(c)}" ${lib.category === c ? 'selected' : ''}>${esc(c)}（${categoryCounts[c] || 0}）</option>`).join('')}
      </select>
    </div>
    <div class="fd-lib-scroll" id="fdLibList">
      ${groups.length ? groups.map(g => `<div class="fd-lib-group">
        <div class="fd-lib-group-title"><span>${esc(g.cat)}</span><span class="fd-lib-group-count">${g.items.length}</span></div>
        ${g.items.map(f => `<div class="fd-lib-item ${f.key === state.defKey ? 'active' : ''}" data-lib-flow="${esc(f.key)}" title="${esc(f.name)} · ${esc(f.category)}${f.formKey ? ' · 已绑定表单' : ' · 未绑定表单'}">
          <span class="fd-lib-dot ${f.published !== false ? 'green' : 'orange'}"></span>
          <span class="fd-lib-name">${esc(f.name)}</span>
          <span class="fd-lib-form ${f.formKey ? 'has' : ''}" title="${esc(f.formName || '未绑定表单')}">${icon('file-text', 10)}</span>
        </div>`).join('')}
      </div>`).join('') : `<div class="fd-lib-empty">${icon('search', 22)}<div>未找到匹配流程</div><div class="f12 text-3">请调整搜索关键词或分类</div></div>`}
    </div>
    <div class="ds-palette-foot">${icon('info', 13)}<span>共 ${all.length} 条流程 · ${Biz.formDefs().length} 个表单 · 9 个分类分组，点击加载到画布</span></div>
  </aside>`;
}

function nodeStripHTML() {
  return `<div class="fd-node-strip">
    <span class="fd-strip-label">${icon('plus', 12)} 添加节点</span>
    ${PALETTE_GROUPS.map(g => `<span class="fd-strip-group">${g.title}</span>${g.keys.map(k => `<span class="ds-palette-item fd-strip-item" data-add="${k}" title="${esc(NODE_DEFS[k].label)}：${esc(NODE_DEFS[k].desc)}">
      <span class="ds-palette-ico ed-ico ${NODE_DEFS[k].color}">${icon(NODE_DEFS[k].icon, 13)}</span><span class="fd-strip-name">${esc(NODE_DEFS[k].label)}</span>
    </span>`).join('')}`).join('')}
  </div>`;
}

function canvasHTML() {
  return `<section class="ds-canvas fd-canvas">
    <div class="ds-canvas-toolbar">
      <div class="ds-ct-left">${icon('workflow', 14)}<span class="ds-ct-title">流程画布</span><span class="ds-ct-tag">纵向布局</span><span class="ds-ct-tag">自动连线</span><span class="ds-ct-tag fd-form-chip">${icon('file-text', 11)} ${esc(state.formName || '未绑定表单')}</span></div>
      <div class="ds-ct-right">
        <button class="ds-ct-btn active" data-ct="grid" title="切换网格背景">${icon('layout-grid', 14)}</button>
        <span class="ds-ct-divider"></span>
        <button class="ds-ct-btn" data-ct="zoom-out" title="缩小画布">${icon('minimize-2', 14)}</button>
        <span class="ds-zoom-val" data-zoom-val>100%</span>
        <button class="ds-ct-btn" data-ct="zoom-in" title="放大画布">${icon('maximize-2', 14)}</button>
        <button class="ds-ct-btn" data-ct="fit" title="适应画布">${icon('scan-line', 14)}</button>
      </div>
    </div>
    ${nodeStripHTML()}
    <div class="ds-canvas-scroll fd-canvas-scroll grid-on" id="fdCanvasScroll"><div class="fd-flow"></div></div>
    <div class="ds-canvas-foot">
      <div class="fd-legend">
        <span class="fd-legend-item"><i class="fd-dot green"></i>开始 / 结束</span>
        <span class="fd-legend-item"><i class="fd-dot blue"></i>人工处理</span>
        <span class="fd-legend-item"><i class="fd-dot cyan"></i>审批节点</span>
        <span class="fd-legend-item"><i class="fd-dot orange"></i>条件分支</span>
      </div>
      <div class="ds-canvas-tip">${icon('mouse-pointer-2', 13)} 点击节点选中并在右侧编辑属性 · 点击空白处取消选中</div>
    </div>
  </section>`;
}

function flowTabHTML() {
  return `<div class="ds-layout fd-layout">${flowLibraryHTML()}${canvasHTML()}<aside class="ds-props fd-props" id="fdProps"></aside></div>`;
}

/* ---------------- 画布渲染 ---------------- */
function nodeHTML(n) {
  const def = NODE_DEFS[n.type];
  const compact = n.type === 'start' || n.type === 'end';
  return `<div class="fd-node fd-type-${n.type} ${state.selId === n.id ? 'fd-selected' : ''} ${compact ? 'fd-node-compact' : ''}" data-nid="${n.id}">
    <div class="fd-node-icon ed-ico ${def.color}">${icon(def.icon, compact ? 14 : 16)}</div>
    <div class="fd-node-main">
      <div class="fd-node-head">
        <span class="fd-node-title">${esc(n.name)}</span>
        <span class="fd-node-kind">${def.label}</span>
        ${(n.type === 'approve' || n.type === 'human') ? `<span class="fd-node-mode ${n.mode === 'all' ? 'sign' : 'or'}">${n.mode === 'all' ? '会签' : '或签'}</span>` : ''}
        ${n.condition && n.condition.minAmount && (n.type === 'approve' || n.type === 'human') ? `<span class="fd-node-mode cond">≥ ${UI.fmtNum(n.condition.minAmount)} 元</span>` : ''}
      </div>
      <div class="fd-node-meta">${nodeMeta(n)}</div>
    </div>
    <div class="fd-node-actions"><button class="fd-node-btn" data-node-act="del" title="删除节点">${icon('trash-2', 13)}</button></div>
  </div>`;
}

function linkHTML() { return `<div class="fd-link"><i class="fd-link-line"></i><i class="fd-link-arrow"></i></div>`; }

function refreshCanvas() {
  const flow = root.querySelector('#fdMain .fd-flow');
  if (!flow) return;
  flow.innerHTML = state.nodes.length
    ? state.nodes.map((n, i) => nodeHTML(n) + (i < state.nodes.length - 1 ? linkHTML() : '')).join('')
    : `<div class="fd-empty"><div class="fd-empty-ico">${icon('workflow', 28)}</div><div class="fd-empty-title">画布中暂无节点</div><div class="fd-empty-desc">点击左侧组件库中的节点，即可添加到流程画布</div></div>`;
}

/* ---------------- 节点属性 ---------------- */
function selectedNode() { return state.nodes.find(n => n.id === state.selId) || null; }

function nodePropsInner(n) {
  const def = NODE_DEFS[n.type];
  const isApproval = n.type === 'approve' || n.type === 'human';
  const mode = n.assignee && n.assignee.user ? 'user' : 'role';
  const formDef = state.formKey ? getForm(state.formKey) : null;
  const formFields = formDef ? formDef.fields.filter(f => f.type !== 'divider' && f.type !== 'textnote') : [];
  return `<div class="ds-props-head"><span class="ds-panel-title">节点属性</span><button class="ds-props-close" data-deselect title="取消选中">${icon('x', 15)}</button></div>
  <div class="ds-props-body">
    <div class="ds-type-banner">
      <span class="ds-type-ico ed-ico ${def.color}">${icon(def.icon, 16)}</span>
      <div class="ds-type-text"><div class="ds-type-name">${def.label}</div><div class="ds-type-sub">节点 ${esc(n.id)} · Biz 运行时节点</div></div>
      <span class="ds-type-status">${isApproval ? '生成待办' : '流程控制'}</span>
    </div>
    <div class="ds-form">
      ${UI.formItem('节点名称', `<input class="input" data-prop="name" value="${esc(n.name)}" maxlength="30" placeholder="请输入节点名称">`, { required: true })}
      ${UI.formItem('节点类型', `<select class="select" data-prop="type">${Object.keys(NODE_DEFS).map(k => `<option value="${k}" ${k === n.type ? 'selected' : ''}>${NODE_DEFS[k].label}</option>`).join('')}</select>`)}
      ${isApproval ? `
        ${UI.formItem('指派方式', `<div class="segmented sm ds-seg-form"><span class="seg-item ${mode === 'role' ? 'active' : ''}" data-assign-mode="role">按部门 / 角色</span><span class="seg-item ${mode === 'user' ? 'active' : ''}" data-assign-mode="user">指定人员</span></div>`)}
        ${mode === 'role' ? `
          ${UI.formItem('处理部门', `<select class="select" data-prop="assigneeDept">${deptOptions().map(d => `<option ${d === (n.assignee.dept || '发起人部门') ? 'selected' : ''}>${esc(d)}</option>`).join('')}</select>`)}
          ${UI.formItem('处理角色', `<select class="select" data-prop="assigneeRole">${Biz.roles().map(r => `<option ${r === (n.assignee.role || '部门主管') ? 'selected' : ''}>${esc(r)}</option>`).join('')}</select>`, { tip: '运行时由 Biz.resolveNodeAssignees 按「部门 + 角色」解析具体审批人' })}
        ` : UI.formItem('指定人员', `<select class="select" data-prop="assigneeUser">${Biz.userOptions().map(u => `<option ${u === n.assignee.user ? 'selected' : ''}>${esc(u)}</option>`).join('')}</select>`)}
        ${UI.formItem(n.type === 'human' ? '办理方式' : '审批方式', `<div class="segmented sm ds-seg-form"><span class="seg-item ${n.mode !== 'all' ? 'active' : ''}" data-mode-val="or">或签</span><span class="seg-item ${n.mode === 'all' ? 'active' : ''}" data-mode-val="all">会签</span></div>`, { tip: '或签：一人通过即流转；会签：全部审批人通过后流转' })}
        ${UI.formItem('超时提醒', `<select class="select" data-prop="timeoutHours">${TIMEOUTS.map(t => `<option value="${t.v}" ${Number(n.timeoutHours) === t.v ? 'selected' : ''}>${t.l}</option>`).join('')}</select>`, { tip: '超时后自动发送站内信与短信提醒处理人' })}
        ${UI.formItem('条件金额 ≥（元）', `<input class="input" type="number" min="0" step="10000" data-prop="minAmount" value="${n.condition && n.condition.minAmount ? n.condition.minAmount : ''}" placeholder="留空表示不设金额条件">`, { tip: '填写后 Biz 运行时将在发起金额低于该值时跳过本节点' })}
      ` : ''}
      ${n.type === 'condition' ? `
        ${UI.formItem('条件金额 ≥（元）', `<input class="input" type="number" min="0" step="10000" data-prop="minAmount" value="${n.condition && n.condition.minAmount ? n.condition.minAmount : ''}" placeholder="例如：500000">`, { tip: '发布时该阈值自动并入其后的第一个审批节点，Biz 运行时据此路由' })}
        ${UI.formItem('分支说明', `<input class="input" data-prop="note" value="${esc(n.note)}" placeholder="例如：金额 ≥ 50 万需总经理审批">`)}
      ` : ''}
      ${['parallel', 'cc', 'subflow'].includes(n.type) ? UI.formItem('节点说明', `<textarea class="textarea" data-prop="note" rows="3" placeholder="填写该节点说明">${esc(n.note)}</textarea>`) : ''}
      ${(isApproval && formFields.length) ? `<div class="form-item"><label class="form-label">表单字段权限（可编辑）</label>
        <div class="fd-perm-list">${formFields.map(f => `<label class="fd-perm-item"><input type="checkbox" data-field-perm="${esc(f.key)}" ${n.fieldPerms.includes(f.key) ? 'checked' : ''}><span class="fd-perm-name">${esc(f.label)}</span><span class="fd-perm-state">${n.fieldPerms.includes(f.key) ? '可编辑' : '只读'}</span></label>`).join('')}</div>
        <div class="form-tip">保存后写入节点 fieldPerms，供运行时与流程详情使用</div>
      </div>` : (isApproval ? `<div class="form-item"><label class="form-label">表单字段权限</label><div class="ds-form-hint">${icon('info', 13)} 当前流程未绑定表单，前往「表单绑定」页签选择表单后即可配置字段权限</div></div>` : '')}
      ${n.type === 'start' ? `<div class="ds-form-hint">${icon('info', 13)} 发起节点由当前登录用户（${esc(Biz.currentUser().name)}）发起，无需配置审批人</div>` : ''}
      ${n.type === 'end' ? `<div class="ds-form-hint">${icon('info', 13)} 全部审批通过后自动归档，并通知发起人与相关人员</div>` : ''}
    </div>
  </div>
  <div class="ds-props-foot">
    ${['start', 'end'].includes(n.type) ? '' : `<button class="btn btn-sm" data-prop-act="copy">${icon('copy', 13)} 复制节点</button>`}
    <button class="btn btn-sm btn-danger" data-prop-act="del">${icon('trash-2', 13)} 删除节点</button>
  </div>`;
}

function propsEmpty() {
  return `<div class="ds-props-head"><span class="ds-panel-title">节点属性</span></div>
  <div class="ds-props-empty">
    <div class="ds-empty-ico">${icon('mouse-pointer-2', 26)}</div>
    <div class="ds-empty-title">未选中节点</div>
    <div class="ds-empty-desc">点击画布中的节点，可配置审批人、或签会签、超时提醒、条件金额与表单字段权限</div>
    <div class="ds-empty-tips"><span>${icon('git-branch', 13)} 条件金额</span><span>${icon('shield-check', 13)} 会签审批</span><span>${icon('timer', 13)} 超时提醒</span></div>
  </div>
  <div class="ds-props-foot ds-props-foot-empty"><span>${icon('plus', 13)} 从左侧组件库点击添加节点</span></div>`;
}

function refreshProps() {
  const box = root.querySelector('#fdProps');
  if (!box) return;
  const n = selectedNode();
  box.innerHTML = n ? nodePropsInner(n) : propsEmpty();
}

/* ============================================================
   表单绑定页签
   ============================================================ */
const FIELD_LABEL = { text: '单行文本', textarea: '多行文本', number: '数字', money: '金额', date: '日期', time: '时间', select: '下拉框', radio: '单选框', checkbox: '复选框', user: '人员选择', dept: '部门选择', attachment: '附件上传', image: '图片', detail: '明细表', textnote: '说明文字', divider: '分割线' };
const RULES_MAP = { none: '无校验', required: '必填校验', number: '数字校验', money: '金额格式', email: '邮箱格式', phone: '手机号格式', length: '长度限制' };

function bindTabHTML() {
  const forms = listForms();
  const bound = state.formKey ? getForm(state.formKey) : null;
  const mode = state.bindTab || 'forms';
  const catFilter = state.bindCat || '';
  const kw = String(state.bindQuery || '').toLowerCase();
  const filteredForms = forms
    .filter(f => (!catFilter || f.category === catFilter) && (!kw || (`${f.name}${f.category}${f.owner || ''}${f.key}`).toLowerCase().includes(kw)))
    .sort((a, b) => categoryRank(a.category) - categoryRank(b.category) || String(a.name).localeCompare(String(b.name), 'zh'));
  const tpls = listFormTemplates({ q: state.bindQuery, category: catFilter });
  const cats = [...new Set([...forms.map(f => f.category), ...FORM_TEMPLATES.map(t => t.category)])].filter(Boolean).sort((a, b) => categoryRank(a) - categoryRank(b));
  const formGroups = [];
  FLOW_CATEGORIES.forEach(cat => {
    const items = filteredForms.filter(f => (f.category || '其他') === cat);
    if (items.length) formGroups.push({ cat, items });
  });
  const rest = filteredForms.filter(f => !FLOW_CATEGORIES.includes(f.category || '其他'));
  if (rest.length) formGroups.push({ cat: '其他', items: rest });
  const tplGroups = [];
  FLOW_CATEGORIES.forEach(cat => {
    const items = tpls.filter(t => t.category === cat);
    if (items.length) tplGroups.push({ cat, items });
  });
  return `<div class="fd-pane">
    <div class="fd-pane-head">
      <div><div class="fd-pane-title">表单绑定</div><div class="fd-pane-desc">为「${esc(state.name)}」绑定 Biz 表单定义或套用业务模板，发布后流程中心发起时将动态渲染该表单</div></div>
      <div class="fd-pane-acts">
        <button class="btn btn-sm" data-bind-goto-form>${icon('square-pen', 13)} 前往表单设计器</button>
        <button class="btn btn-sm btn-primary" data-bind-save>${icon('save', 13)} 保存绑定</button>
      </div>
    </div>
    <div class="fd-bind-layout">
      <section class="card">
        <div class="card-head">
          <div class="card-title">${mode === 'templates' ? '业务表单模板' : 'Biz 表单库'}</div>
          <div class="card-extra">
            <div class="segmented sm fd-bind-tabs">
              <span class="seg-item ${mode === 'forms' ? 'active' : ''}" data-bind-tab="forms">表单库 ${forms.length}</span>
              <span class="seg-item ${mode === 'templates' ? 'active' : ''}" data-bind-tab="templates">模板库 ${FORM_TEMPLATES.length}</span>
            </div>
          </div>
        </div>
        <div class="fd-bind-filter">
          <div class="search-box">${icon('search', 13)}<input id="fdBindSearch" placeholder="搜索表单 / 模板名称" value="${esc(state.bindQuery || '')}"></div>
          <select class="select" id="fdBindCat">
            <option value="">全部分类</option>
            ${cats.map(c => `<option value="${esc(c)}" ${catFilter === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}
          </select>
        </div>
        <div class="fd-form-list fd-bind-scroll" id="fdBindList">
          ${mode === 'templates'
            ? (tplGroups.length ? tplGroups.map(g => `<div class="fd-form-group-title">${esc(g.cat)}<span>${g.items.length}</span></div>${g.items.map(t => `<div class="fd-form-item fd-tpl-item" data-bind-tpl="${esc(t.key)}">
                <span class="ed-ico ${templateFieldColor(t.fields[0] ? t.fields[0].type : 'text')}">${icon(t.icon || 'file-text', 16)}</span>
                <div class="fd-form-text">
                  <div class="fd-form-name">${esc(t.name)}<span class="fd-form-ver">模板</span></div>
                  <div class="fd-form-meta">${t.fields.length} 个字段 · ${esc(t.desc)}</div>
                </div>
                <span class="fd-form-check">${icon('wand-sparkles', 14)}</span>
              </div>`).join('')}`).join('') : UI.empty('未找到匹配模板', '请调整搜索关键词或分类'))
            : (formGroups.length ? formGroups.map(g => `<div class="fd-form-group-title">${esc(g.cat)}<span>${g.items.length}</span></div>${g.items.map(f => `<div class="fd-form-item ${f.key === state.formKey ? 'active' : ''}" data-bind-form="${esc(f.key)}">
                <span class="ed-ico ${['receipt', 'shopping-cart'].includes(f.icon) ? 'orange' : 'blue'}">${icon(f.icon || 'file-text', 16)}</span>
                <div class="fd-form-text">
                  <div class="fd-form-name">${esc(f.name)}<span class="fd-form-ver">V${f.version}</span>${f.auto ? '<span class="fd-form-tag">自动</span>' : ''}</div>
                  <div class="fd-form-meta">${(f.fields || []).length} 个字段 · ${f.status === 'published' ? '已发布' : '草稿'} · ${esc(f.owner || '')}</div>
                </div>
                <span class="fd-form-check">${f.key === state.formKey ? icon('circle-check', 15) : icon('circle-dot', 15)}</span>
              </div>`).join('')}`).join('') : UI.empty('未找到匹配表单', '请调整搜索关键词或分类'))
          }
        </div>
        <div class="card-foot"><span class="table-tip">${mode === 'templates' ? `共 ${tpls.length} 个模板 · 点击模板将自动生成表单并选中绑定` : `共 ${filteredForms.length} 个表单 · 按分类分组`}</span></div>
      </section>
      <section class="card fd-bind-card">
        <div class="card-head"><div class="card-title">已绑定表单</div><div class="card-extra">${bound ? '<span class="tag tag-green"><i class="dot"></i>已绑定</span>' : '<span class="tag tag-orange">未绑定</span>'}</div></div>
        <div class="card-body">
          ${bound ? `<div class="fd-bound-form">
            <span class="fd-bf-ico ed-ico orange">${icon(bound.icon || 'file-text', 22)}</span>
            <div class="fd-bf-main">
              <div class="fd-bf-name">${esc(bound.name)}<span class="tag tag-blue">V${bound.version}</span><span class="tag ${bound.status === 'published' ? 'tag-green' : 'tag-orange'}">${bound.status === 'published' ? '已发布' : '草稿'}</span>${bound.auto ? '<span class="tag tag-gray">自动生成</span>' : bound.template ? '<span class="tag tag-gray">模板生成</span>' : ''}</div>
              <div class="fd-bf-desc">${esc(bound.desc || '')}</div>
            </div>
            <div class="fd-bf-stats">
              <div><b>${bound.fields.length}</b><span>表单字段</span></div>
              <div><b>${bound.fields.filter(f => f.required).length}</b><span>必填字段</span></div>
              <div><b>${esc(bound.owner || '--')}</b><span>表单负责人</span></div>
            </div>
          </div>
          <div class="fd-map-title"><span>表单字段</span><span class="fd-map-tip">运行时将按此结构动态渲染</span></div>
          <div class="table-wrap fd-map-table"><table class="data-table lite-table">
            <thead><tr><th>字段标题</th><th>字段名称</th><th>控件类型</th><th>必填</th><th>校验规则</th></tr></thead>
            <tbody>${bound.fields.filter(f => f.type !== 'divider' && f.type !== 'textnote').map(f => `<tr><td class="fw6">${esc(f.label)}</td><td class="mono text-2">${esc(f.key)}</td><td><span class="tag tag-gray">${FIELD_LABEL[f.type] || f.type}</span></td><td>${f.required ? '<span class="text-red">是</span>' : '<span class="text-3">否</span>'}</td><td>${esc(RULES_MAP[f.rule] || '无校验')}</td></tr>`).join('')}</tbody>
          </table></div>` : `<div class="fd-bind-empty">${icon('file-text', 28)}<div>尚未绑定表单</div><div class="text-3 f12 mt8">从左侧 Biz 表单库选择表单，或切到「模板库」一键套用业务模板，发布后流程中心发起时将动态渲染该表单</div></div>`}
        </div>
        <div class="card-foot">
          <span class="table-tip">${icon('info', 12)} 绑定关系保存至 Biz 流程定义 formKey / formName</span>
          <span class="spacer"></span>
          ${bound ? '<button class="btn btn-sm" data-bind-unbind>解除绑定</button>' : ''}
          <button class="btn btn-sm" data-bind-goto-form>${icon('square-pen', 13)} 编辑表单</button>
          <button class="btn btn-sm btn-primary" data-bind-save>${icon('check', 13)} 保存绑定</button>
        </div>
      </section>
    </div>
  </div>`;
}

/* ============================================================
   权限设置页签
   ============================================================ */
function permTabHTML() {
  const nodes = state.nodes.filter(n => n.type !== 'start' && n.type !== 'end');
  const roles = Biz.roles();
  return `<div class="fd-pane">
    <div class="fd-pane-head">
      <div><div class="fd-pane-title">权限设置</div><div class="fd-pane-desc">配置各流程节点可处理的角色范围，发布后运行时按角色校验待办可见性</div></div>
      <div class="fd-pane-acts"><button class="btn btn-sm btn-primary" data-perm-save>${icon('save', 13)} 保存权限</button></div>
    </div>
    ${UI.notice('提示：未勾选角色的用户不会看到对应节点的待办；流程管理员始终可管理全部节点。')}
    <section class="card fd-perm-card">
      <div class="card-head"><div class="card-title">节点角色权限矩阵</div><div class="card-extra"><span class="fd-count-tip">${nodes.length} 个节点 · ${roles.length} 个角色</span></div></div>
      <div class="table-wrap"><table class="data-table fd-perm-table">
        <thead><tr><th style="width:260px">流程节点</th>${roles.map(r => `<th class="cell-center">${esc(r)}</th>`).join('')}</tr></thead>
        <tbody>${nodes.map(n => `<tr>
          <td><span class="fd-pt-node">${icon(NODE_DEFS[n.type].icon, 14)} ${esc(n.name)}</span><span class="tag tag-gray">${NODE_DEFS[n.type].label}</span></td>
          ${roles.map(r => `<td class="cell-center"><input type="checkbox" class="fd-perm-check" data-node-perm="${n.id}" data-role="${esc(r)}" ${n.roles.includes(r) ? 'checked' : ''}></td>`).join('')}
        </tr>`).join('')}</tbody>
      </table></div>
      <div class="card-foot"><span class="table-tip">${icon('info', 12)} 空勾选表示不限制角色；保存后写入节点 roles 字段</span></div>
    </section>
  </div>`;
}

/* ============================================================
   流程监控页签（Biz 真实实例与待办）
   ============================================================ */
function monitorData() {
  const insts = Biz.instances({ pageSize: 9999 }).rows.filter(i => i.flowKey === state.defKey);
  const myTasks = Biz.myTasks('todo').filter(t => { const i = Biz.instance(t.instanceId); return i && i.flowKey === state.defKey; });
  return { insts, myTasks };
}

function instanceStatusTag(status) {
  const map = { running: ['blue', '审批中'], approved: ['green', '已办结'], rejected: ['red', '已驳回'], withdrawn: ['gray', '已撤回'] };
  const [c, l] = map[status] || ['gray', status || '--'];
  return `<span class="tag tag-${c}">${l}</span>`;
}

function monitorTabHTML() {
  const { insts, myTasks } = monitorData();
  const running = insts.filter(i => i.status === 'running').length;
  const approved = insts.filter(i => i.status === 'approved').length;
  const rejected = insts.filter(i => i.status === 'rejected').length;
  const recentWeek = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - (6 - i)); return d.toISOString().slice(0, 10); });
  const counts = recentWeek.map(day => insts.filter(i => String(i.startedAt || '').slice(0, 10) === day).length);
  const max = Math.max(1, ...counts);
  return `<div class="fd-pane">
    <div class="fd-pane-head">
      <div><div class="fd-pane-title">流程监控</div><div class="fd-pane-desc">「${esc(state.name)}」真实运行数据：实例、待办与 7 日发起趋势（来源：Biz 流程引擎）</div></div>
      <div class="fd-pane-acts">
        <button class="btn btn-sm" data-mon-simulate>${icon('zap', 13)} 模拟发起</button>
        <button class="btn btn-sm" data-mon-refresh>${icon('refresh-cw', 13)} 刷新</button>
      </div>
    </div>
    <div class="fd-mon-stats">
      <div class="fd-mon-stat"><span class="ed-ico blue">${icon('loader', 17)}</span><div><div class="fd-mon-value">${running}<span>个</span></div><div class="fd-mon-label">运行中实例</div></div><span class="fd-mon-sub">共 ${insts.length} 个实例</span></div>
      <div class="fd-mon-stat"><span class="ed-ico green">${icon('circle-check', 17)}</span><div><div class="fd-mon-value">${approved}<span>个</span></div><div class="fd-mon-label">已办结</div></div><span class="fd-mon-sub">驳回 ${rejected} 个</span></div>
      <div class="fd-mon-stat"><span class="ed-ico orange">${icon('inbox', 17)}</span><div><div class="fd-mon-value">${myTasks.length}<span>条</span></div><div class="fd-mon-label">我的待办</div></div><span class="fd-mon-sub">当前登录人</span></div>
      <div class="fd-mon-stat"><span class="ed-ico purple">${icon('timer', 17)}</span><div><div class="fd-mon-value">${insts.length ? '实时' : '--'}</div><div class="fd-mon-label">监控状态</div></div><span class="fd-mon-sub">Biz 流程引擎</span></div>
    </div>
    <div class="fd-mon-grid">
      <section class="card">
        <div class="card-head"><div class="card-title">近 7 日流程发起量</div><div class="card-extra"><span class="fd-count-tip">当前流程 · 单位：次</span></div></div>
        <div class="card-body">
          ${insts.length ? `<div class="fd-bars">${recentWeek.map((d, i) => `<div class="fd-bar-col"><span class="fd-bar-val">${counts[i]}</span><div class="fd-bar-track"><i style="height:${Math.round(counts[i] / max * 100)}%"></i></div><span class="fd-bar-label">${d.slice(5)}</span></div>`).join('')}</div>
          <div class="fd-bars-foot">${icon('trending-up', 13)} 近 7 日累计发起 ${counts.reduce((a, b) => a + b, 0)} 次（真实实例统计）</div>` : `<div class="fe-data-empty" style="padding:34px 16px"><div class="fe-data-empty-ico">${icon('activity', 28)}</div><div class="fe-data-empty-title">暂无运行数据</div><div class="fe-data-empty-desc">发布流程后点击「模拟发起」，将生成真实实例与待办并在此展示</div><div class="fe-data-empty-acts"><button class="btn btn-sm btn-primary" data-mon-simulate>${icon('zap', 13)} 立即模拟发起</button></div></div>`}
        </div>
      </section>
      <section class="card">
        <div class="card-head"><div class="card-title">我的待办任务</div><div class="card-extra"><span class="fd-count-tip">${myTasks.length} 条</span></div></div>
        <div class="table-wrap fd-mon-table"><table class="data-table lite-table">
          <thead><tr><th>任务标题</th><th>节点</th><th>发起人</th><th>创建时间</th><th>操作</th></tr></thead>
          <tbody>${myTasks.length ? myTasks.slice(0, 6).map(t => `<tr><td class="td-ellipsis">${esc(t.title)}</td><td>${esc(t.nodeName)}</td><td>${esc(t.initiator)}</td><td class="mono text-2">${String(t.createdAt || '').replace('T', ' ').slice(5, 16)}</td><td><span class="link-btn" data-task-approve="${t.id}">同意</span> <span class="link-btn text-2" data-task-view="${t.id}">详情</span></td></tr>`).join('') : `<tr><td colspan="5"><div class="table-empty" style="padding:26px 0">${icon('inbox', 26)}<div>当前流程暂无待办任务</div></div></td></tr>`}</tbody>
        </table></div>
      </section>
    </div>
    <section class="card fd-inst-card">
      <div class="card-head"><div class="card-title">流程实例</div><div class="card-extra"><span class="fd-count-tip">当前流程共 ${insts.length} 个实例</span><span class="more-link" data-mon-all>全部实例 ${icon('chevron-right', 12)}</span></div></div>
      <div class="table-wrap fd-mon-table"><table class="data-table lite-table">
        <thead><tr><th>实例编号</th><th>流程标题</th><th>发起人</th><th>当前节点</th><th>发起时间</th><th>状态</th><th>操作</th></tr></thead>
        <tbody>${insts.length ? insts.slice(0, 8).map(i => `<tr>
          <td class="mono">${esc(i.code)}</td><td class="td-ellipsis">${esc(i.title)}</td><td>${esc(i.initiator)}</td><td>${esc(i.currentNodeName || '--')}</td>
          <td class="mono text-2">${String(i.startedAt || '').replace('T', ' ').slice(0, 16)}</td>
          <td>${instanceStatusTag(i.status)}</td>
          <td><span class="link-btn" data-inst-view="${i.id}">查看</span></td>
        </tr>`).join('') : `<tr><td colspan="7"><div class="table-empty" style="padding:30px 0">${icon('inbox', 26)}<div>暂无流程实例，发布流程后可模拟发起或前往流程中心发起</div></div></td></tr>`}</tbody>
      </table></div>
    </section>
  </div>`;
}

/* ============================================================
   状态栏 / 顶栏
   ============================================================ */
function approveNodes() { return state.nodes.filter(n => n.type === 'approve' || n.type === 'human'); }
function estimateHours() {
  const h = approveNodes().reduce((s, n) => s + (Number(n.timeoutHours) || 0), 0);
  return h || 12;
}

function statusbarHTML() {
  return `<div class="ds-status-left">${icon(state.dirty ? 'pen-line' : 'circle-check', 13)} ${state.dirty ? '有未保存修改' : '已保存 · ' + state.savedAt}</div>
  <div class="ds-status-mid">中建数智 · 流程引擎 V9.6.2 · 流程定义已接入 Biz 业务中台</div>
  <div class="ds-status-stats">
    <span>节点数 <b>${state.nodes.length}</b></span><i class="ds-status-sep"></i>
    <span>连接线 <b>${Math.max(0, state.nodes.length - 1)}</b></span><i class="ds-status-sep"></i>
    <span>审批节点 <b>${approveNodes().length}</b></span><i class="ds-status-sep"></i>
    <span>预计时长 <b>${estimateHours()} 小时</b></span><i class="ds-status-sep"></i>
    <span>版本 <b>V${state.version}</b></span>
  </div>`;
}

function updateTopbar() {
  const nameInput = root.querySelector('#fdName');
  if (nameInput && document.activeElement !== nameInput) nameInput.value = state.name;
  const tag = root.querySelector('#fdStatusTag');
  if (tag) {
    tag.className = 'tag ' + (state.published ? 'tag-green' : 'tag-orange');
    tag.innerHTML = `<i class="dot"></i>${state.published ? '已发布' : '草稿'}`;
  }
  const ver = root.querySelector('#fdVersionTag');
  if (ver) ver.textContent = 'V' + state.version;
  const saveState = root.querySelector('#fdSaveState');
  if (saveState) saveState.innerHTML = state.dirty ? '<span class="ds-dirty">未保存修改</span>' : `已保存 · ${state.savedAt}`;
  const sel = root.querySelector('#fdDefSelect');
  if (sel) {
    if (![...sel.options].some(o => o.value === state.defKey)) {
      const opt = document.createElement('option');
      opt.value = state.defKey; opt.textContent = state.name + ' · 草稿';
      sel.appendChild(opt);
    }
    sel.value = state.defKey;
  }
}

function updateTabMeta() {
  const el = root.querySelector('#fdTabMeta');
  if (!el) return;
  const { insts, myTasks } = monitorData();
  el.innerHTML = `${icon('list-tree', 13)} ${Biz.flowDefs.length} 条流程 · ${Biz.formDefs().length} 个表单 · 本流程实例 ${insts.length} 个 · 我的待办 ${myTasks.length} 条 · ${state.published ? '已发布，流程中心可发起' : '草稿未发布'}`;
}

function refreshStatus() {
  const el = root.querySelector('#fdStatus');
  if (el) el.innerHTML = statusbarHTML();
  updateTopbar();
  updateTabMeta();
}

function refreshDefSelect() {
  const count = root.querySelector('#fdDefCount');
  if (count) count.innerHTML = `${icon('list-tree', 12)} ${Biz.flowDefs.length} 条流程 · ${Biz.formDefs().length} 个表单`;
  const sel = root.querySelector('#fdDefSelect');
  if (sel) {
    sel.innerHTML = Biz.flowDefs.map(d => `<option value="${esc(d.key)}">${esc(d.name)} · ${d.published !== false ? '已发布' : '草稿'}</option>`).join('');
    sel.value = state.defKey;
  }
}

/* ============================================================
   渲染主入口
   ============================================================ */
function renderMain() {
  const main = root.querySelector('#fdMain');
  if (!main) return;
  if (state.tab === 'flow') {
    main.innerHTML = flowTabHTML();
    bindFlowTab();
    refreshCanvas();
    refreshProps();
  } else if (state.tab === 'bind') {
    main.innerHTML = bindTabHTML();
    bindBindTab();
  } else if (state.tab === 'perm') {
    main.innerHTML = permTabHTML();
    bindPermTab();
  } else {
    main.innerHTML = monitorTabHTML();
    bindMonitorTab();
  }
  refreshStatus();
}

/* ============================================================
   节点操作
   ============================================================ */
function markDirty() { state.dirty = true; updateTopbar(); }

function selectNode(id) {
  state.selId = id;
  refreshCanvas();
  refreshProps();
}

function addNode(type) {
  const def = NODE_DEFS[type];
  if (type === 'start' && state.nodes.some(n => n.type === 'start')) { ctx.toast('流程已包含开始节点', 'warn'); return; }
  if (type === 'end' && state.nodes.some(n => n.type === 'end')) { ctx.toast('流程已包含结束节点', 'warn'); return; }
  const node = createNode(type);
  if (type === 'end') state.nodes.push(node);
  else {
    const endIdx = state.nodes.findIndex(n => n.type === 'end');
    if (endIdx >= 0) state.nodes.splice(endIdx, 0, node);
    else state.nodes.push(node);
  }
  state.selId = node.id;
  markDirty();
  refreshCanvas();
  refreshProps();
  ctx.toast(`已添加「${def.label}」`);
}

function createNode(type) {
  const node = { id: 'n' + Date.now().toString(36) + Math.floor(Math.random() * 100), type, name: NODE_DEFS[type].label, assignee: {}, mode: 'or', timeoutHours: 0, condition: null, fieldPerms: [], roles: [], note: '' };
  if (type === 'human' || type === 'approve') {
    node.name = type === 'human' ? '新增人工节点' : '新增审批节点';
    node.assignee = { role: '系统管理员' };
    node.timeoutHours = type === 'approve' ? 4 : 8;
  }
  if (type === 'condition') { node.name = '金额条件判断'; node.condition = { minAmount: 500000 }; node.note = '金额 ≥ 50 万进入审批链'; }
  if (type === 'parallel') node.name = '并行办理';
  if (type === 'cc') node.name = '抄送相关人员';
  if (type === 'subflow') node.name = '调用子流程';
  return node;
}

function delNode(id) {
  const idx = state.nodes.findIndex(n => n.id === id);
  if (idx < 0) return;
  const [removed] = state.nodes.splice(idx, 1);
  if (state.selId === id) {
    const next = state.nodes[Math.min(idx, state.nodes.length - 1)];
    state.selId = next ? next.id : null;
  }
  markDirty();
  refreshCanvas();
  refreshProps();
  ctx.toast(`已删除节点「${removed.name}」`);
}

function copyNode(id) {
  const idx = state.nodes.findIndex(n => n.id === id);
  if (idx < 0) return;
  const src = state.nodes[idx];
  if (src.type === 'start' || src.type === 'end') { ctx.toast('开始 / 结束节点不支持复制', 'warn'); return; }
  const node = clone(src);
  node.id = 'n' + Date.now().toString(36) + Math.floor(Math.random() * 100);
  node.name = src.name + '（副本）';
  state.nodes.splice(idx + 1, 0, node);
  state.selId = node.id;
  markDirty();
  refreshCanvas();
  refreshProps();
  ctx.toast('已复制节点');
}

/* ---------------- 设计页签事件 ---------------- */
function bindFlowTab() {
  const main = root.querySelector('#fdMain');
  main.querySelectorAll('[data-add]').forEach(el => el.addEventListener('click', () => addNode(el.dataset.add)));
  const scroll = main.querySelector('#fdCanvasScroll');
  scroll?.addEventListener('click', (e) => {
    const act = e.target.closest('[data-node-act]');
    if (act) { delNode(act.closest('.fd-node').dataset.nid); return; }
    const node = e.target.closest('.fd-node');
    if (node) { if (state.selId !== node.dataset.nid) selectNode(node.dataset.nid); }
    else if (!e.target.closest('.fd-link')) selectNode(null);
  });
  main.querySelectorAll('[data-ct]').forEach(el => el.addEventListener('click', () => canvasAction(el.dataset.ct)));
  bindFlowLibrary(main);
  const props = main.querySelector('#fdProps');
  props?.addEventListener('click', onPropsClick);
  props?.addEventListener('input', onPropsInput);
  props?.addEventListener('change', onPropsChange);
}

/* ---------------- 流程定义库（左侧 95 条流程，分类分组） ---------------- */
function bindFlowLibrary(main) {
  const search = main.querySelector('#fdLibSearch');
  const cat = main.querySelector('#fdLibCategory');
  let timer = null;
  search?.addEventListener('input', () => {
    state.flowLib.q = search.value;
    clearTimeout(timer);
    timer = setTimeout(() => {
      const cursor = search.value;
      renderMain();
      const el = root.querySelector('#fdLibSearch');
      if (el) { el.value = cursor; el.focus(); if (el.setSelectionRange) el.setSelectionRange(cursor.length, cursor.length); }
    }, 260);
  });
  cat?.addEventListener('change', () => { state.flowLib.category = cat.value; renderMain(); });
  main.querySelectorAll('[data-lib-flow]').forEach(el => el.addEventListener('click', () => {
    const key = el.dataset.libFlow;
    if (key === state.defKey) return;
    if (state.dirty && !window.confirm('当前流程有未保存修改，切换将丢失修改，是否继续？')) return;
    loadFlow(key);
    ctx.toast(`已加载流程「${state.name}」`);
  }));
}

function canvasAction(action) {
  if (action === 'grid') {
    const scroll = root.querySelector('#fdCanvasScroll');
    const on = !scroll.classList.contains('grid-on');
    scroll.classList.toggle('grid-on', on);
    root.querySelector('[data-ct="grid"]')?.classList.toggle('active', on);
    return;
  }
  if (action === 'zoom-in' || action === 'zoom-out') {
    state.zoom = Math.max(0.7, Math.min(1.3, Math.round(((state.zoom || 1) + (action === 'zoom-in' ? 0.1 : -0.1)) * 10) / 10));
    applyZoom();
    return;
  }
  if (action === 'fit') { state.zoom = 1; applyZoom(); }
}
function applyZoom() {
  const flow = root.querySelector('#fdMain .fd-flow');
  if (flow) flow.style.zoom = String(state.zoom || 1);
  const val = root.querySelector('[data-zoom-val]');
  if (val) val.textContent = Math.round((state.zoom || 1) * 100) + '%';
}

function onPropsClick(e) {
  const n = selectedNode();
  if (!n) return;
  const assignMode = e.target.closest('[data-assign-mode]');
  if (assignMode) {
    n.assignee = assignMode.dataset.assignMode === 'user' ? { user: Biz.currentUser().name } : { dept: '发起人部门', role: '系统管理员' };
    markDirty();
    refreshProps();
    refreshCanvas();
    return;
  }
  const modeEl = e.target.closest('[data-mode-val]');
  if (modeEl) { n.mode = modeEl.dataset.modeVal; markDirty(); refreshProps(); refreshCanvas(); return; }
  const act = e.target.closest('[data-prop-act]');
  if (act) {
    if (act.dataset.propAct === 'del') delNode(n.id);
    else copyNode(n.id);
    return;
  }
  if (e.target.closest('[data-deselect]')) selectNode(null);
}

function onPropsInput(e) {
  const n = selectedNode();
  if (!n) return;
  const el = e.target.closest('[data-prop]');
  if (!el) return;
  const prop = el.dataset.prop;
  if (prop === 'name') {
    n.name = el.value;
    const t = root.querySelector(`.fd-node[data-nid="${n.id}"] .fd-node-title`);
    if (t) t.textContent = n.name || '未命名节点';
    markDirty();
    return;
  }
  if (prop === 'note') { n.note = el.value; markDirty(); return; }
  if (prop === 'minAmount') {
    const v = el.value === '' ? 0 : Number(el.value);
    n.condition = v > 0 ? { minAmount: v } : null;
    markDirty();
  }
}

function onPropsChange(e) {
  const n = selectedNode();
  if (!n) return;
  const permEl = e.target.closest('[data-field-perm]');
  if (permEl) {
    const key = permEl.dataset.fieldPerm;
    const idx = n.fieldPerms.indexOf(key);
    if (permEl.checked && idx < 0) n.fieldPerms.push(key);
    else if (!permEl.checked && idx >= 0) n.fieldPerms.splice(idx, 1);
    const stateEl = permEl.closest('.fd-perm-item')?.querySelector('.fd-perm-state');
    if (stateEl) stateEl.textContent = permEl.checked ? '可编辑' : '只读';
    markDirty();
    return;
  }
  const el = e.target.closest('[data-prop]');
  if (!el) return;
  const prop = el.dataset.prop;
  if (prop === 'type') {
    const nextType = el.value;
    const old = n.type;
    n.type = nextType;
    if (['approve', 'human'].includes(nextType) && (!n.assignee || (!n.assignee.user && !n.assignee.role))) n.assignee = { role: '系统管理员' };
    if (nextType === 'condition' && !n.condition) { n.condition = { minAmount: 500000 }; n.note = n.note || '金额 ≥ 50 万进入审批链'; }
    if (!['approve', 'human'].includes(nextType)) n.fieldPerms = [];
    markDirty();
    refreshCanvas();
    refreshProps();
    if (old !== nextType) ctx.toast(`节点类型已切换为「${NODE_DEFS[nextType].label}」`);
    return;
  }
  if (prop === 'assigneeDept') { n.assignee = { ...n.assignee, dept: el.value, user: undefined }; markDirty(); refreshCanvas(); refreshProps(); return; }
  if (prop === 'assigneeRole') { n.assignee = { ...n.assignee, role: el.value, user: undefined }; markDirty(); refreshCanvas(); refreshProps(); return; }
  if (prop === 'assigneeUser') { n.assignee = { user: el.value }; markDirty(); refreshCanvas(); refreshProps(); return; }
  if (prop === 'timeoutHours') { n.timeoutHours = Number(el.value) || 0; markDirty(); refreshCanvas(); refreshStatus(); return; }
}

/* ============================================================
   表单绑定 / 权限事件
   ============================================================ */
function bindBindTab() {
  const main = root.querySelector('#fdMain');
  main.querySelectorAll('[data-bind-tab]').forEach(el => el.addEventListener('click', () => {
    const tab = el.dataset.bindTab;
    if (state.bindTab === tab) return;
    state.bindTab = tab;
    state.bindQuery = '';
    renderMain();
  }));
  const search = main.querySelector('#fdBindSearch');
  let timer = null;
  search?.addEventListener('input', () => {
    state.bindQuery = search.value;
    clearTimeout(timer);
    timer = setTimeout(() => {
      const cursor = search.value;
      renderMain();
      const el = root.querySelector('#fdBindSearch');
      if (el) { el.value = cursor; el.focus(); if (el.setSelectionRange) el.setSelectionRange(cursor.length, cursor.length); }
    }, 260);
  });
  main.querySelector('#fdBindCat')?.addEventListener('change', (e) => { state.bindCat = e.target.value; renderMain(); });
  main.querySelectorAll('[data-bind-form]').forEach(el => el.addEventListener('click', () => {
    const form = getForm(el.dataset.bindForm);
    if (!form) return;
    state.formKey = form.key;
    state.formName = form.name;
    markDirty();
    renderMain();
    ctx.toast(`已选择表单「${form.name}」，点击「保存绑定」写入 Biz 流程定义`);
  }));
  main.querySelectorAll('[data-bind-tpl]').forEach(el => el.addEventListener('click', () => bindTemplateForm(el.dataset.bindTpl)));
  main.querySelectorAll('[data-bind-goto-form]').forEach(el => el.addEventListener('click', () => {
    navigate('/engine/form-designer' + (state.formKey ? '?key=' + encodeURIComponent(state.formKey) : ''));
  }));
  main.querySelector('[data-bind-save]')?.addEventListener('click', () => persistFlow('keep', '表单绑定已保存到 Biz 流程定义'));
  main.querySelector('[data-bind-unbind]')?.addEventListener('click', () => {
    state.formKey = ''; state.formName = ''; markDirty(); renderMain();
    ctx.toast('已解除表单绑定，请点击「保存绑定」生效');
  });
}

/* 从模板库套用表单并选中绑定 */
function bindTemplateForm(tplKey) {
  try {
    const tpl = getFormTemplate(tplKey);
    if (!tpl) { ctx.toast('模板不存在', 'error'); return; }
    const saved = applyFormTemplate(tplKey, { name: uniqueFormName(tpl.name) });
    state.formKey = saved.key;
    state.formName = saved.name;
    markDirty();
    renderMain();
    ctx.toast(`已按模板「${tpl.name}」生成表单「${saved.name}」并选中，点击「保存绑定」写入流程定义`);
  } catch (e) {
    ctx.toast(e.message || '套用模板失败', 'error');
  }
}

function bindPermTab() {
  const main = root.querySelector('#fdMain');
  main.querySelectorAll('[data-node-perm]').forEach(el => el.addEventListener('change', () => {
    const n = state.nodes.find(x => x.id === el.dataset.nodePerm);
    if (!n) return;
    const role = el.dataset.role;
    const idx = n.roles.indexOf(role);
    if (el.checked && idx < 0) n.roles.push(role);
    else if (!el.checked && idx >= 0) n.roles.splice(idx, 1);
    markDirty();
  }));
  main.querySelector('[data-perm-save]')?.addEventListener('click', () => persistFlow('keep', '节点角色权限已保存'));
}

/* ============================================================
   流程监控事件
   ============================================================ */
function bindMonitorTab() {
  const main = root.querySelector('#fdMain');
  main.querySelectorAll('[data-mon-simulate]').forEach(el => el.addEventListener('click', simulateFlow));
  main.querySelector('[data-mon-refresh]')?.addEventListener('click', () => { renderMain(); ctx.toast('流程监控数据已刷新'); });
  main.querySelector('[data-mon-all]')?.addEventListener('click', () => navigate('/workflow'));
  main.querySelectorAll('[data-inst-view]').forEach(el => el.addEventListener('click', () => openInstance(el.dataset.instView)));
  main.querySelectorAll('[data-task-approve]').forEach(el => el.addEventListener('click', () => quickApprove(el.dataset.taskApprove)));
  main.querySelectorAll('[data-task-view]').forEach(el => el.addEventListener('click', () => {
    const task = Biz.db.workflow.tasks.find(t => t.id === el.dataset.taskView);
    if (task) openInstance(task.instanceId);
  }));
}

function quickApprove(taskId) {
  try {
    const res = Biz.approveTask(taskId, '同意（流程监控快捷审批）');
    const st = res && res.inst ? res.inst.status : 'running';
    ctx.toast(st === 'approved' ? '审批通过，流程已办结' : '审批通过，流程进入下一节点');
    renderMain();
  } catch (e) { ctx.toast(e.message || '审批失败', 'error'); }
}

function openInstance(instId) {
  const inst = Biz.instance(instId);
  if (!inst) return;
  const flowDef = Biz.flowDef(inst.flowKey);
  const effFormKey = inst.formKey || (inst.form && inst.form.__formKey) || (flowDef && flowDef.formKey) || '';
  const formDef = effFormKey ? getForm(effFormKey) : null;
  const tasks = Biz.db.workflow.tasks.filter(t => t.instanceId === inst.id);
  UI.modal({
    title: `流程实例 · ${inst.code}`,
    size: 'lg',
    body: `<div class="fd-inst-detail">
      <div class="fe-dd-head"><div><div class="fe-dd-title">${esc(inst.title)}</div><div class="fe-dd-sub">${esc(inst.flowName)} · 发起人 ${esc(inst.initiator)} · ${String(inst.startedAt || '').replace('T', ' ').slice(0, 16)}</div></div>${instanceStatusTag(inst.status)}</div>
      <div class="fe-sub-grid">
        <div><span>流程类型</span><b>${esc(inst.category || '--')}</b></div>
        <div><span>当前节点</span><b>${esc(inst.currentNodeName || '--')}</b></div>
        <div><span>涉及金额</span><b class="mono">${inst.amount ? UI.fmtNum(inst.amount, 2) + ' 元' : '--'}</b></div>
        <div><span>绑定表单</span><b>${esc(inst.formName || (inst.form && inst.form.__formName) || (formDef && formDef.name) || '--')}</b></div>
        <div><span>节点数</span><b>${(inst.nodes || []).length}</b></div>
        <div><span>状态</span><b>${inst.status === 'running' ? '审批中' : inst.status === 'approved' ? '已办结' : inst.status === 'rejected' ? '已驳回' : inst.status}</b></div>
      </div>
      <div class="fe-dd-section">${icon('file-text', 14)} 表单数据（动态表单只读渲染）</div>
      <div class="fe-dd-form">${formDef ? renderFormBody(formDef, inst.form || {}, { readonly: true }) : (inst.form && Object.keys(inst.form).length ? `<div class="detail-list">${Object.entries(inst.form).map(([k, v]) => `<div class="detail-row"><span>${esc(k)}</span><b>${esc(Array.isArray(v) ? v.length + ' 行明细' : (typeof v === 'object' ? JSON.stringify(v) : v))}</b></div>`).join('')}</div>` : '<div class="text-3">该实例无表单快照</div>')}</div>
      <div class="fe-dd-section">${icon('inbox', 14)} 审批任务</div>
      <div class="table-wrap"><table class="data-table lite-table"><thead><tr><th>节点</th><th>处理人</th><th>方式</th><th>状态</th><th>操作</th></tr></thead><tbody>${tasks.map(t => `<tr><td>${esc(t.nodeName)}</td><td>${esc(t.assignee)}</td><td>${t.mode === 'all' ? '会签' : '或签'}</td><td>${t.status === 'pending' ? '<span class="tag tag-orange">待处理</span>' : t.status === 'done' ? '<span class="tag tag-green">已处理</span>' : '<span class="tag tag-gray">已跳过</span>'}</td><td>${t.status === 'pending' ? `<span class="link-btn" data-inst-task-approve="${t.id}">同意</span>` : '--'}</td></tr>`).join('') || '<tr><td colspan="5" class="text-3">暂无任务</td></tr>'}</tbody></table></div>
      <div class="fe-dd-section">${icon('activity', 14)} 流转轨迹</div>
      <div class="timeline">${(inst.history || []).map((h, i, arr) => `<div class="timeline-item ${i === arr.length - 1 ? 'active' : 'done'}"><span class="timeline-dot"></span><div class="timeline-title">${esc(h.node)} · ${esc(h.user)} <span class="text-3 f12">${esc(h.action)}</span></div><div class="timeline-meta">${h.time}</div>${h.opinion ? `<div class="timeline-content">${esc(h.opinion)}</div>` : ''}</div>`).join('')}</div>
    </div>`,
    foot: `<button class="btn" data-close>关闭</button><button class="btn btn-primary" data-inst-center>${icon('git-branch', 13)} 查看流程详情</button>`,
    onMount(el, close) {
      el.querySelector('[data-inst-center]')?.addEventListener('click', () => { close(); navigate('/workflow/task/' + inst.id); });
      el.querySelectorAll('[data-inst-task-approve]').forEach(btn => btn.addEventListener('click', () => {
        try {
          Biz.approveTask(btn.dataset.instTaskApprove, '同意（流程监控）');
          close();
          ctx.toast('审批通过，流程已流转');
          renderMain();
        } catch (e) { ctx.toast(e.message || '审批失败', 'error'); }
      }));
    }
  });
}

/* ============================================================
   校验 / 预览 / 模拟发起 / 保存发布
   ============================================================ */
function validateDef(showModal = true) {
  const nodes = state.nodes;
  const approvals = approveNodes();
  const hasStart = nodes.filter(n => n.type === 'start').length === 1;
  const hasEnd = nodes.filter(n => n.type === 'end').length === 1;
  const rules = [
    { name: '流程名称', ok: !!(state.name || '').trim(), tip: '流程名称不能为空' },
    { name: '开始节点', ok: hasStart, tip: '流程必须且只能有 1 个开始节点' },
    { name: '结束节点', ok: hasEnd, tip: '流程必须且只能有 1 个结束节点' },
    { name: '审批节点', ok: approvals.length >= 1, tip: '流程至少需要 1 个审批 / 人工节点，否则无法产生待办' },
    { name: '审批人配置', ok: approvals.every(n => (n.assignee && (n.assignee.user || n.assignee.role))), tip: '所有审批 / 人工节点必须配置审批人（按部门角色或指定人员）' },
    { name: '节点名称完整', ok: nodes.every(n => (n.name || '').trim()), tip: '所有节点名称不能为空' },
    { name: '条件金额合法', ok: nodes.filter(n => n.condition).every(n => Number(n.condition.minAmount) >= 0), tip: '条件金额必须为非负数字' },
    { name: '表单绑定', ok: true, warn: !state.formKey, tip: state.formKey ? `已绑定表单「${state.formName}」，流程中心发起时将动态渲染` : '建议绑定表单（流程中心发起时可渲染动态表单）' }
  ];
  const pass = rules.every(r => r.ok);
  if (showModal) {
    UI.modal({
      title: '流程校验结果',
      body: `<div class="fd-check-summary ${pass ? 'pass' : 'fail'}">${pass ? icon('circle-check', 24) : icon('circle-x', 24)}
        <div><div class="fd-check-title">${pass ? '流程校验通过' : '流程校验未通过'}</div><div class="fd-check-desc">${pass ? '流程结构完整、审批人配置齐全，可发布上线' : '请根据下方提示修复后再发布流程'}</div></div></div>
        <div class="fd-check-list">${rules.map(r => `<div class="fd-check-item ${r.ok ? (r.warn ? 'warn' : 'ok') : 'bad'}">
          <span class="fd-check-ico">${r.ok ? icon(r.warn ? 'triangle-alert' : 'circle-check', 15) : icon('circle-x', 15)}</span>
          <div class="fd-check-text"><div class="fd-check-name">${r.name}</div><div class="fd-check-tip">${r.tip}</div></div>
          <span class="fd-check-state">${r.ok ? (r.warn ? '建议' : '通过') : '待修复'}</span>
        </div>`).join('')}</div>`,
      foot: `<button class="btn" data-close>关闭</button>${pass ? '<button class="btn btn-primary" data-close>知道了</button>' : ''}`
    });
  }
  return pass;
}

function previewFlow() {
  const rows = state.nodes.map((n, i) => {
    const def = NODE_DEFS[n.type];
    let meta = '';
    if (n.type === 'start') meta = `发起人 ${Biz.currentUser().name} · 表单 ${state.formName || '未绑定'}`;
    else if (n.type === 'end') meta = '流程归档并通知发起人';
    else if (n.type === 'condition') meta = n.condition && n.condition.minAmount ? `金额 ≥ ${UI.fmtNum(n.condition.minAmount)} 元进入审批链` : '按条件金额路由';
    else if (n.type === 'approve' || n.type === 'human') meta = `${n.type === 'human' ? '处理人' : '审批人'} ${assigneeText(n.assignee)} · ${n.mode === 'all' ? '会签' : '或签'}${n.condition && n.condition.minAmount ? ` · 金额 ≥ ${UI.fmtNum(n.condition.minAmount)} 元` : ''}`;
    else meta = n.note || def.desc;
    return `<div class="fd-pv-node"><div class="fd-pv-no">${String(i + 1).padStart(2, '0')}</div><span class="ed-ico ${def.color}" style="width:26px;height:26px;border-radius:7px">${icon(def.icon, 15)}</span><div class="fd-pv-main"><div class="fd-pv-title">${esc(n.name)}<span class="tag tag-gray">${def.label}</span></div><div class="fd-pv-meta">${esc(meta)}</div></div></div>`;
  }).join('');
  UI.modal({
    title: `流程预览 · ${state.name}（V${state.version}）`,
    size: 'lg',
    body: `<div class="fd-preview">
      <div class="fd-preview-head"><div><div class="fd-preview-name">${esc(state.name)}</div><div class="fd-preview-sub">${state.nodes.length} 个节点 · 预计 ${estimateHours()} 小时办结 · 绑定表单 ${esc(state.formName || '未绑定')} · ${state.published ? '已发布' : '草稿'}</div></div><span class="tag ${state.published ? 'tag-green' : 'tag-orange'}">${state.published ? '已发布' : '草稿'}</span></div>
      <div class="fd-preview-body">${rows}</div>
    </div>`,
    foot: `<button class="btn" data-close>关闭</button><button class="btn btn-primary" data-preview-simulate>${icon('zap', 14)} 模拟发起流程</button>`,
    onMount(el, close) {
      el.querySelector('[data-preview-simulate]')?.addEventListener('click', () => { close(); simulateFlow(); });
    }
  });
}

function simulateFlow() {
  if (state.dirty) persistFlow('keep', '', true);
  const flowKey = state.defKey;
  const formKey = state.formKey;
  const title = `${state.name}-${Biz.currentUser().name}-${new Date().toISOString().slice(0, 10)}`;
  const doStart = (values, formDef) => {
    try {
      const inst = Biz.startFlow(flowKey, {
        title, amount: Number(values && values.amount) || 0,
        form: values || {}, formKey: formDef ? formDef.key : '', formName: formDef ? formDef.name : '',
        opinion: '流程设计器模拟发起'
      });
      if (formDef) { inst.formKey = formDef.key; inst.formName = formDef.name; Biz.persist(); }
      const todos = Biz.myTasks('todo').filter(t => t.instanceId === inst.id).length;
      const total = Biz.instances({ pageSize: 9999 }).rows.filter(i => i.flowKey === flowKey).length;
      ctx.toast(`模拟发起成功：${inst.code}，已产生 ${todos} 条我的待办（当前流程共 ${total} 个实例）`);
      state.tab = 'monitor';
      root.querySelectorAll('#fdTabs [data-tab]').forEach(x => x.classList.toggle('active', x.dataset.tab === 'monitor'));
      renderMain();
    } catch (e) { ctx.toast(e.message || '发起失败', 'error'); }
  };
  const formDef = formKey ? getForm(formKey) : null;
  if (formDef) {
    openDynamicForm(formKey, {}, (values, pack) => { doStart(values, pack && pack.def ? pack.def : formDef); return true; }, { title: '模拟发起 · ' + state.name, submitText: '发起测试流程' });
  } else {
    UI.modal({
      title: '模拟发起流程',
      body: `<div class="fd-sim-form">
        ${UI.notice('该流程未绑定表单，将按通用字段发起。绑定表单后可按动态表单发起。')}
        ${UI.formItem('流程标题', `<input class="input" id="simTitle" value="${esc(title)}">`, { required: true })}
        ${UI.formItem('涉及金额（元）', `<input class="input" id="simAmount" type="number" min="0" placeholder="用于条件金额判断，可留空">`)}
        ${UI.formItem('发起说明', `<textarea class="textarea" id="simReason" rows="2">流程设计器模拟发起，用于验证设计→发布→运行时链路。</textarea>`)}
      </div>`,
      foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" id="simSubmit">${icon('zap', 14)} 发起测试流程</button>`,
      onMount(el, close) {
        el.querySelector('#simSubmit')?.addEventListener('click', () => {
          const t = el.querySelector('#simTitle').value.trim();
          if (!t) { UI.toast('请填写流程标题', 'warn'); return; }
          close();
          doStart({ amount: el.querySelector('#simAmount').value ? Number(el.querySelector('#simAmount').value) : '', reason: el.querySelector('#simReason').value }, null);
        });
      }
    });
  }
}

/* ============================================================
   保存 / 发布 / 流程管理
   ============================================================ */
function buildPayload(mode) {
  const payload = {
    key: state.defKey, id: state.defKey,
    name: state.name, category: state.category, owner: state.owner, icon: state.icon,
    description: state.description,
    formKey: state.formKey || '', formName: state.formName || '',
    nodes: nodesToBiz(state.nodes),
    version: Number(state.version) || 1,
    published: !!state.published,
    status: state.published ? 'published' : 'draft',
    layout: 'vertical'
  };
  if (mode === 'draft') { payload.published = false; payload.status = 'draft'; }
  if (mode === 'publish') { payload.published = true; payload.status = 'published'; payload.version = (Number(state.version) || 1) + 1; }
  return payload;
}

function persistFlow(mode = 'draft', successMsg = '', silent = false) {
  if (mode === 'publish' && !validateDef(false)) { validateDef(true); ctx.toast('流程校验未通过，请先修复节点配置', 'warn'); return false; }
  let row = null;
  try { row = Biz.saveFlowDef(buildPayload(mode)); } catch (e) { ctx.toast(e.message || '保存流程定义失败', 'error'); return false; }
  state.defs = Biz.flowDefs.slice();
  state.version = Number(row.version) || state.version;
  if (mode === 'publish') state.published = true;
  else if (mode === 'draft') state.published = false;
  else state.published = row.published !== false;
  state.dirty = false;
  state.savedAt = nowLabel();
  refreshDefSelect();
  refreshStatus();
  if (!silent) {
    const msg = successMsg || (mode === 'publish' ? `流程「${state.name}」已发布 V${state.version}，流程中心可发起` : `流程「${state.name}」草稿已保存`);
    ctx.toast(msg);
  }
  return true;
}

function createNewFlow() {
  if (state.dirty && !window.confirm('当前有未保存修改，确认新建流程？')) return;
  ensureDefaultForms();
  const forms = listForms({ publishedOnly: true }).sort((a, b) => ((b.fields || []).length - (a.fields || []).length));
  state.defKey = 'flow-' + Date.now().toString(36);
  state.name = '新建审批流程';
  state.category = '采购审批';
  state.owner = Biz.currentUser().dept;
  state.icon = 'workflow';
  state.version = 1;
  state.published = false;
  state.formKey = forms[0] ? forms[0].key : '';
  state.formName = forms[0] ? forms[0].name : '';
  state.description = '低代码自定义审批流程';
  state.nodes = defaultNodes();
  state.selId = state.nodes[2].id;
  state.dirty = true;
  state.tab = 'flow';
  root.querySelectorAll('#fdTabs [data-tab]').forEach(x => x.classList.toggle('active', x.dataset.tab === 'flow'));
  refreshDefSelect();
  renderMain();
  ctx.toast('已新建流程草稿，配置节点后点击「发布流程」');
}

function copyFlow() {
  const newKey = 'flow-' + Date.now().toString(36);
  const payload = { ...buildPayload('draft'), key: newKey, id: newKey, name: state.name + '（副本）', version: 1, published: false, status: 'draft' };
  payload.nodes = nodesToBiz(state.nodes);
  Biz.saveFlowDef(payload);
  loadFlow(newKey);
  ctx.toast(`已复制流程「${state.name}」`);
}

function deleteFlow() {
  ctx.confirm({
    title: '删除流程定义', danger: true, okText: '确认删除',
    text: `确认删除流程「${state.name}」？删除后流程中心将不可再发起该流程，已产生的实例保留。`,
    onOk() {
      Biz.removeFlowDef(state.defKey);
      const defs = Biz.flowDefs.slice();
      if (defs.length) loadFlow(defs[0].key);
      else {
        state.defs = defs;
        state.defKey = 'flow-' + Date.now().toString(36);
        state.name = '新建审批流程';
        state.nodes = defaultNodes();
        state.published = false;
        state.dirty = true;
        refreshDefSelect();
        renderMain();
      }
      ctx.toast('流程定义已删除');
    }
  });
}

function loadFlow(key) {
  const raw = Biz.flowDefs.find(d => d.key === key);
  if (!raw) { ctx.toast('流程定义不存在', 'error'); return; }
  state.defs = Biz.flowDefs.slice();
  state.defKey = raw.key;
  state.name = raw.name;
  state.category = raw.category || '采购审批';
  state.owner = raw.owner || Biz.currentUser().dept;
  state.icon = raw.icon || 'workflow';
  state.version = Number(raw.version) || 1;
  state.published = raw.published !== false;
  state.formKey = raw.formKey || '';
  state.formName = raw.formName || '';
  state.description = raw.description || '';
  state.nodes = (raw.nodes || []).map(nodeFromBiz);
  if (!state.nodes.length) state.nodes = defaultNodes();
  state.selId = (state.nodes.find(n => n.type === 'approve' || n.type === 'human') || state.nodes[0]).id;
  state.dirty = false;
  state.savedAt = raw.updatedAt ? String(raw.updatedAt).replace('T', ' ').slice(5, 16) : nowLabel();
  state.tab = 'flow';
  root.querySelectorAll('#fdTabs [data-tab]').forEach(x => x.classList.toggle('active', x.dataset.tab === 'flow'));
  refreshDefSelect();
  renderMain();
}

function openMoreMenu() {
  const trigger = root.querySelector('#fdMore');
  UI.dropdown(trigger, [
    { title: '流程管理' },
    { key: 'new', label: '新建流程', icon: 'plus' },
    { key: 'copy', label: '复制当前流程', icon: 'copy' },
    { key: 'monitor', label: '查看运行监控', icon: 'activity' },
    { sep: true },
    { key: 'delete', label: '删除当前流程', icon: 'trash-2' }
  ], {
    align: 'right',
    onSelect(it) {
      if (!it || !it.key) return;
      if (it.key === 'new') createNewFlow();
      else if (it.key === 'copy') copyFlow();
      else if (it.key === 'delete') deleteFlow();
      else if (it.key === 'monitor') {
        state.tab = 'monitor';
        root.querySelectorAll('#fdTabs [data-tab]').forEach(x => x.classList.toggle('active', x.dataset.tab === 'monitor'));
        renderMain();
      }
    }
  });
}

/* ============================================================
   挂载
   ============================================================ */
function mount(context) {
  root = document.querySelector('.engine-designer.flow-designer');
  if (!root) return;
  ctx.toast = context.toast || UI.toast;
  ctx.confirm = context.confirm || UI.confirm;
  ensureDefaultForms();
  state = initState(context.query || {});
  state.gridOn = true;
  state.zoom = 1;

  root.querySelector('[data-back]')?.addEventListener('click', () => navigate('/engine'));

  root.querySelectorAll('#fdTabs [data-tab]').forEach(el => el.addEventListener('click', () => {
    if (state.tab === el.dataset.tab) return;
    state.tab = el.dataset.tab;
    root.querySelectorAll('#fdTabs [data-tab]').forEach(x => x.classList.toggle('active', x === el));
    renderMain();
  }));

  root.querySelector('#fdDefSelect')?.addEventListener('change', (e) => {
    if (state.dirty && !window.confirm('当前有未保存修改，切换流程将丢失修改，是否继续？')) {
      e.target.value = state.defKey;
      return;
    }
    loadFlow(e.target.value);
    ctx.toast(`已加载流程「${state.name}」`);
  });

  const nameInput = root.querySelector('#fdName');
  nameInput?.addEventListener('input', () => { state.name = nameInput.value; state.dirty = true; updateTopbar(); });
  nameInput?.addEventListener('blur', () => {
    if (!state.name.trim()) { state.name = '未命名流程'; nameInput.value = state.name; }
  });

  root.querySelectorAll('[data-tb]').forEach(btn => btn.addEventListener('click', () => {
    const act = btn.dataset.tb;
    if (act === 'check') validateDef(true);
    else if (act === 'preview') previewFlow();
    else if (act === 'simulate') simulateFlow();
    else if (act === 'save') persistFlow('draft');
    else if (act === 'publish') persistFlow('publish');
  }));
  root.querySelector('#fdMore')?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (e.target.closest('.dropdown-panel')) return;
    openMoreMenu();
  });

  renderMain();
}

export default { render, mount, manualTabs: true };
