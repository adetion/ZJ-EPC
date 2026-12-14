/* ============================================================
   中建数智平台 · 系统管理 · 组织权限（真实业务中台版）
   组织树 / 员工 CRUD / 角色权限矩阵（即时生效）/ 岗位管理
   ============================================================ */
import { icon } from '../core/icons.js';
import * as UI from '../core/ui.js';
import { Biz } from '../core/biz.js';
import { store } from '../core/store.js';
import { ensureHrSeed, todayStr } from '../modules/hr.js';

const pad = (n) => String(n).padStart(2, '0');
const day = (offset = 0) => { const d = new Date(); d.setDate(d.getDate() + offset); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const num = (n) => Number(n || 0).toLocaleString('zh-CN');

/* ---------------- 页面状态 ---------------- */
const state = {
  tab: 'users',
  selectedId: 'd001',
  keyword: '',
  expanded: new Set(['d001']),
  userQ: '',
  userRole: '',
  userStatus: '',
  userPage: 1,
  pageSize: 10,
  postQ: '',
  permQ: ''
};

/* ---------------- 权限 / 角色 ---------------- */
const ROLE_CODE = { '系统管理员': 'ROLE_ADMIN', '部门主管': 'ROLE_MANAGER', '业务经理': 'ROLE_BIZ', '财务专员': 'ROLE_FINANCE', '人事专员': 'ROLE_HR', '普通用户': 'ROLE_USER' };
const ROLE_SCOPE = { '系统管理员': '全集团数据', '部门主管': '本部门及下级部门', '业务经理': '本人及协同数据', '财务专员': '财务口径数据', '人事专员': '人事口径数据', '普通用户': '本人数据' };
const ROLE_DESC = {
  '系统管理员': '平台最高权限，负责组织、权限、配置与集成运维',
  '部门主管': '审批本部门流程，查看部门级报表与人员数据',
  '业务经理': '客户、合同、项目全流程业务操作与协同',
  '财务专员': '费用、收付款、发票与预算管理',
  '人事专员': '组织人员、招聘、考勤与绩效管理',
  '普通用户': '发起流程、处理个人待办、查看授权数据'
};

function permissionRows() {
  const labels = Biz.permissionLabels();
  return Object.entries(labels).map(([key, label]) => ({ key, label }));
}
function rolePerms(role) { return Biz.rolePermissions(role); }
function roleModuleAccess(role) {
  const perms = rolePerms(role);
  if (perms.includes('*')) return permissionRows().map(r => r.key);
  return permissionRows().filter(r => perms.includes(r.key) || perms.includes(r.key + '.view')).map(r => r.key);
}
const pendingModules = {};
function moduleAccess(role) {
  return pendingModules[role] ? [...pendingModules[role]] : roleModuleAccess(role);
}

/* ---------------- 组织树 ---------------- */
function departments() {
  ensureHrSeed();
  if (!Biz.db.departments || !Biz.db.departments.length) Biz.db.departments = [{ id: 'd001', name: '中国建筑集团有限公司', parent: null, leader: '集团领导', code: 'CSCEC' }];
  return Biz.db.departments;
}
function rootDept() { return departments().find(d => !d.parent) || departments()[0]; }
function childrenOf(id) { return departments().filter(d => d.parent === id); }
function deptById(id) { return departments().find(d => d.id === id); }
function deptPath(name) { return name; }
function employeeCount(deptName) { return Biz.all('employees').filter(e => e.dept === deptName && e.status === '在职').length; }
function scopeDeptName() {
  const d = deptById(state.selectedId);
  return d ? d.name : '全部组织';
}
function isRootSelected() { const d = deptById(state.selectedId); return !d || !d.parent; }
function flattenDepts(nodes, depth = 0, out = []) {
  nodes.forEach(d => {
    out.push({ ...d, depth });
    flattenDepts(childrenOf(d.id), depth + 1, out);
  });
  return out;
}
function allDeptNodes() { return flattenDepts([rootDept()]); }

function treeHTML(keyword = '') {
  const kw = keyword.trim();
  const root = rootDept();
  const walk = (dept, depth) => {
    const kids = childrenOf(dept.id);
    const matchSelf = !kw || dept.name.includes(kw);
    const matchChild = kids.some(k => (k.name + JSON.stringify(childrenOf(k.id))).includes(kw));
    if (!matchSelf && !matchChild) return '';
    const open = !kw ? state.expanded.has(dept.id) : true;
    const active = state.selectedId === dept.id;
    const count = dept.parent ? employeeCount(dept.name) : Biz.all('employees').filter(e => e.status === '在职').length;
    const iconName = dept.parent ? 'building-2' : 'landmark';
    const label = kw && dept.name.includes(kw) ? dept.name.split(kw).map(p => UI.esc(p)).join(`<mark>${UI.esc(kw)}</mark>`) : UI.esc(dept.name);
    const row = `<div class="tree-row ${active ? 'active' : ''}" data-dept-select="${dept.id}" style="padding-left:${8 + depth * 14}px">
      ${kids.length ? `<span class="tree-toggle ${open ? 'open' : ''}" data-dept-toggle="${dept.id}">${icon('chevron-right', 12)}</span>` : '<span class="tree-toggle placeholder"></span>'}
      <span class="tree-ico ${dept.parent ? 'dept' : 'group'}">${icon(iconName, 14)}</span>
      <span class="tree-label" title="${UI.esc(dept.name)}">${label}</span>
      <span class="tree-count">${count}</span>
    </div>`;
    return row + (kids.length && open ? kids.map(k => walk(k, depth + 1)).join('') : '');
  };
  return walk(root, 0);
}

/* ---------------- 员工数据 ---------------- */
function filteredEmployees() {
  const scope = isRootSelected() ? '' : scopeDeptName();
  const q = state.userQ.trim().toLowerCase();
  return Biz.all('employees').filter(e => {
    if (scope && e.dept !== scope) return false;
    if (state.userRole && e.role !== state.userRole) return false;
    if (state.userStatus && e.status !== state.userStatus) return false;
    if (q && ![e.name, e.loginId, e.dept, e.post, e.phone, e.employeeNo].join(' ').toLowerCase().includes(q)) return false;
    return true;
  });
}
function pageSlice(list, page, size) {
  const pages = Math.max(1, Math.ceil(list.length / size));
  const p = Math.max(1, Math.min(page, pages));
  return { rows: list.slice((p - 1) * size, p * size), page: p, total: list.length, pages };
}
function roleTagType(role) {
  return { '系统管理员': 'red', '部门主管': 'blue', '业务经理': 'cyan', '财务专员': 'gold', '人事专员': 'purple', '普通用户': 'gray' }[role] || 'blue';
}
function statusTag(status) {
  const map = { '在职': ['green', '在职'], '停用': ['red', '停用'], '试用期': ['orange', '试用期'], '离职': ['gray', '离职'] };
  const [type, label] = map[status] || ['gray', status || '在职'];
  return UI.tag(label, type, true);
}

/* ---------------- 面板 ---------------- */
function usersPanel() {
  const list = filteredEmployees();
  const paged = pageSlice(list, state.userPage, state.pageSize);
  state.userPage = paged.page;
  const roleOpts = ['', ...Biz.roles()];
  const rows = paged.rows.length ? paged.rows.map(e => `<tr>
      <td><div class="person-cell">${UI.avatar(e.name, 'sm')}<div><div class="person-name">${UI.esc(e.name)}</div><div class="person-sub">${UI.esc(e.employeeNo || '')} · ${UI.esc(e.email || '')}</div></div></div></td>
      <td class="mono text-2">${UI.esc(e.loginId)}</td>
      <td>${UI.esc(e.dept)}</td>
      <td>${UI.esc(e.post)}</td>
      <td>${UI.tag(e.role, roleTagType(e.role))}</td>
      <td class="mono">${UI.esc(e.phone)}</td>
      <td>${statusTag(e.status)}</td>
      <td><div class="row-op">
        <span class="op-link" data-emp-edit="${e.id}">编辑</span><i class="op-sep"></i>
        <span class="op-link ${e.status === '在职' ? 'danger' : ''}" data-emp-toggle="${e.id}">${e.status === '在职' ? '停用' : '启用'}</span><i class="op-sep"></i>
        <span class="op-link" data-emp-reset="${e.id}">重置密码</span>
      </div></td>
    </tr>`).join('') : `<tr><td colspan="8">${UI.empty('当前范围暂无员工', '请调整部门或筛选条件，或新增员工账号', 'users')}</td></tr>`;
  return `<div class="adm-toolbar">
      <div class="search-box">${icon('search', 15)}<input data-emp-search value="${UI.esc(state.userQ)}" placeholder="搜索姓名 / 账号 / 工号 / 手机号"></div>
      <select class="select" data-emp-role><option value="">全部角色</option>${Biz.roles().map(r => `<option value="${UI.esc(r)}" ${state.userRole === r ? 'selected' : ''}>${r}</option>`).join('')}</select>
      <select class="select" data-emp-status>${[['', '全部状态'], ['在职', '在职'], ['停用', '停用']].map(([v, l]) => `<option value="${v}" ${state.userStatus === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
      <span class="adm-scope">${icon('list-tree', 13)}范围：${UI.esc(isRootSelected() ? '全部组织' : scopeDeptName())} · 在册 ${list.filter(e => e.status === '在职').length} 人</span>
      <div class="spacer"></div>
      <button class="btn btn-sm" data-emp-export>${icon('download', 13)} 导出</button>
      <button class="btn btn-sm btn-primary" data-emp-new>${icon('user-plus', 13)} 新增员工</button>
    </div>
    <div class="table-wrap"><table class="data-table">
      <thead><tr><th style="width:230px">姓名 / 工号</th><th style="width:100px">登录账号</th><th style="width:130px">部门</th><th style="width:110px">岗位</th><th style="width:110px">角色</th><th style="width:125px">手机号</th><th style="width:86px">状态</th><th style="width:210px">操作</th></tr></thead>
      <tbody>${rows}</tbody></table></div>
    <div class="adm-table-foot"><span class="table-tip">共 ${paged.total} 名员工 · 数据来源：Biz.employees（业务中台）</span>${UI.pager(paged.total, paged.page, state.pageSize)}</div>`;
}

function rolesPanel() {
  const roles = Biz.roles();
  const rows = roles.map(role => {
    const members = Biz.all('employees').filter(e => e.role === role);
    const permCount = roleModuleAccess(role).length;
    return `<tr>
      <td><div class="role-cell"><span class="role-ico">${icon('shield-check', 15)}</span><div><div class="person-name">${UI.esc(role)}</div><div class="person-sub">${UI.esc(ROLE_DESC[role] || '自定义系统角色')}</div></div></div></td>
      <td><span class="role-code">${ROLE_CODE[role] || 'ROLE_CUSTOM'}</span></td>
      <td><b class="mono">${members.length}</b> <span class="text-3 f12">人</span></td>
      <td><b class="mono">${permCount}</b> <span class="text-3 f12">项菜单权限</span></td>
      <td>${UI.tag(ROLE_SCOPE[role] || '本人数据', 'blue')}</td>
      <td><div class="row-op"><span class="op-link" data-role-perm="${UI.esc(role)}">权限配置</span><i class="op-sep"></i><span class="op-link" data-role-members="${UI.esc(role)}">成员</span></div></td>
    </tr>`;
  }).join('');
  return `<div class="adm-toolbar">
      <span class="adm-scope">${icon('shield-check', 13)}共 ${roles.length} 个系统角色 · 权限配置保存后即时生效</span>
      <div class="spacer"></div>
      <button class="btn btn-sm" data-role-goto-perm>${icon('list-checks', 13)} 权限矩阵</button>
    </div>
    <div class="table-wrap"><table class="data-table">
      <thead><tr><th style="width:340px">角色名称</th><th style="width:160px">角色编码</th><th style="width:110px">成员人数</th><th style="width:140px">菜单权限</th><th style="width:200px">数据权限范围</th><th>操作</th></tr></thead>
      <tbody>${rows}</tbody></table></div>
    <div class="adm-table-foot"><span class="table-tip">角色权限与菜单、页面访问、业务按钮联动；「系统管理员」拥有全部权限且不可修改</span></div>`;
}

function permPanel() {
  const roles = Biz.roles();
  const rows = permissionRows();
  const kw = state.permQ.trim().toLowerCase();
  const visible = kw ? rows.filter(r => (r.label + r.key).toLowerCase().includes(kw)) : rows;
  const head = `<tr><th>权限模块</th>${roles.map(r => `<th class="perm-cb-col">${UI.esc(r)}<div class="perm-col-all">${r === '系统管理员' ? '<span class="text-3 f11">全部</span>' : `<input type="checkbox" class="perm-cb" data-perm-col="${UI.esc(r)}" title="全选该角色">`}</div></th>`).join('')}<th class="perm-cb-col" style="width:70px">本行</th></tr>`;
  const body = visible.map(row => `<tr>
      <td><div class="perm-module"><span class="perm-ico">${icon('layout-template', 13)}</span><span class="perm-name">${UI.esc(row.label)}</span><span class="role-code" style="margin-left:6px">${UI.esc(row.key)}</span></div></td>
      ${roles.map(r => {
        const locked = r === '系统管理员';
        const checked = locked || moduleAccess(r).includes(row.key);
        return `<td class="perm-cb-col"><input type="checkbox" class="perm-cb" data-perm="${UI.esc(r)}|${UI.esc(row.key)}" ${checked ? 'checked' : ''} ${locked ? 'disabled' : ''}></td>`;
      }).join('')}
      <td class="perm-cb-col"><input type="checkbox" class="perm-cb" data-perm-row="${row.key}" title="本行全选"></td>
    </tr>`).join('');
  const total = roles.length * permissionRows().length;
  return `<div class="adm-toolbar">
      <div class="search-box">${icon('search', 15)}<input data-perm-search value="${UI.esc(state.permQ)}" placeholder="搜索权限模块"></div>
      <span class="adm-scope">${icon('list-checks', 13)}已授权 <b id="permCount">${checkedPermCount()}</b> / ${total} 项</span>
      <div class="spacer"></div>
      <button class="btn btn-sm" data-perm-reset>${icon('refresh-cw', 13)} 刷新</button>
      <button class="btn btn-sm btn-primary" data-perm-save>${icon('save', 13)} 保存权限</button>
    </div>
    <div class="notice-bar perm-notice">${icon('badge-info', 14)}权限矩阵直接写入业务中台 ROLE_PERMISSIONS，保存后菜单、路由与页面按钮权限即时生效；「系统管理员」列固定拥有全部权限。</div>
    <div class="perm-wrap"><table class="data-table perm-table"><thead>${head}</thead><tbody>${body || `<tr><td colspan="${roles.length + 2}">${UI.empty('未找到匹配的权限模块', '', 'search')}</td></tr>`}</tbody></table></div>`;
}
function checkedPermCount() {
  return Biz.roles().reduce((n, role) => n + (role === '系统管理员' ? permissionRows().length : moduleAccess(role).length), 0);
}

function postsPanel() {
  const q = state.postQ.trim().toLowerCase();
  const list = Biz.all('posts').filter(p => !q || [p.name, p.code, p.dept, p.level, p.duty].join(' ').toLowerCase().includes(q));
  const rows = list.map(p => {
    const inPost = Biz.all('employees').filter(e => e.post === p.name && e.status === '在职').length;
    return `<tr>
      <td><div class="person-cell"><span class="post-ico">${icon('briefcase', 15)}</span><div><div class="person-name">${UI.esc(p.name)}</div><div class="person-sub">${UI.esc(p.duty || '')}</div></div></div></td>
      <td><span class="role-code">${UI.esc(p.code)}</span></td>
      <td>${UI.esc(p.dept)}</td>
      <td>${UI.tag(p.level || 'P5', p.level === 'P8' ? 'gold' : p.level === 'P7' ? 'blue' : 'gray')}</td>
      <td><b class="mono">${inPost}</b> <span class="text-3 f12">人</span></td>
      <td><div class="row-op"><span class="op-link" data-post-edit="${p.id}">编辑</span><i class="op-sep"></i><span class="op-link danger" data-post-del="${p.id}">删除</span></div></td>
    </tr>`;
  }).join('') || `<tr><td colspan="6">${UI.empty('未找到匹配的岗位', '请调整搜索关键词', 'briefcase')}</td></tr>`;
  return `<div class="adm-toolbar">
      <div class="search-box">${icon('search', 15)}<input data-post-search value="${UI.esc(state.postQ)}" placeholder="搜索岗位名称 / 编码 / 部门"></div>
      <span class="adm-scope">${icon('briefcase', 13)}共 ${Biz.all('posts').length} 个标准岗位</span>
      <div class="spacer"></div>
      <button class="btn btn-sm" data-post-export>${icon('download', 13)} 导出</button>
      <button class="btn btn-sm btn-primary" data-post-new>${icon('plus', 13)} 新增岗位</button>
    </div>
    <div class="table-wrap"><table class="data-table">
      <thead><tr><th style="width:340px">岗位名称</th><th style="width:130px">岗位编码</th><th style="width:150px">所属部门</th><th style="width:90px">岗位级别</th><th style="width:100px">在岗人数</th><th>操作</th></tr></thead>
      <tbody>${rows}</tbody></table></div>
    <div class="adm-table-foot"><span class="table-tip">岗位数据写入业务中台 Biz.posts，与员工档案联动统计在岗人数</span></div>`;
}

function panelHTML() {
  if (state.tab === 'roles') return rolesPanel();
  if (state.tab === 'perm') return permPanel();
  if (state.tab === 'posts') return postsPanel();
  return usersPanel();
}

/* ---------------- 页面 ---------------- */
function statsHTML() {
  ensureHrSeed();
  const employees = Biz.all('employees');
  const enabled = employees.filter(e => e.status === '在职').length;
  const thisMonth = new Date().toISOString().slice(0, 7);
  const joined = employees.filter(e => (e.joinDate || '').slice(0, 7) === thisMonth).length;
  return `<div class="adm-stat-cards">
    <div class="adm-stat-card"><span class="adm-stat-ico blue">${icon('building-2', 21)}</span><div class="adm-stat-body"><div class="adm-stat-value">${Biz.db.departments.length}</div><div class="adm-stat-label">组织部门</div><div class="adm-stat-sub">集团本部 + 区域公司</div></div></div>
    <div class="adm-stat-card"><span class="adm-stat-ico cyan">${icon('users', 21)}</span><div class="adm-stat-body"><div class="adm-stat-value">${num(employees.length)}</div><div class="adm-stat-label">在册员工</div><div class="adm-stat-sub">启用账号 ${enabled} 个 · 停用 ${employees.length - enabled} 个</div></div></div>
    <div class="adm-stat-card"><span class="adm-stat-ico green">${icon('shield-check', 21)}</span><div class="adm-stat-body"><div class="adm-stat-value">${Biz.roles().length}</div><div class="adm-stat-label">系统角色</div><div class="adm-stat-sub">权限项 ${permissionRows().length} 个</div></div></div>
    <div class="adm-stat-card"><span class="adm-stat-ico purple">${icon('user-plus', 21)}</span><div class="adm-stat-body"><div class="adm-stat-value">${joined}</div><div class="adm-stat-label">本月入职</div><div class="adm-stat-sub">招聘录用同步生成员工档案</div></div></div>
  </div>`;
}
function renderPage() {
  ensureHrSeed();
  return `<div class="page org-page">
    <div class="page-head">
      <div><div class="page-title">组织权限</div><div class="page-desc">组织架构、员工账号、角色权限矩阵与岗位管理，全部写入业务中台并即时生效</div></div>
      <div class="spacer"></div>
      <div class="page-head-actions">
        <button class="btn" data-org-refresh>${icon('refresh-cw', 14)} 刷新</button>
        <button class="btn" data-dept-new>${icon('building-2', 14)} 新增部门</button>
        <button class="btn btn-primary" data-emp-new>${icon('user-plus', 14)} 新增员工</button>
      </div>
    </div>
    ${statsHTML()}
    <div class="org-layout">
      <section class="card org-side">
        <div class="card-head"><div class="card-title">组织架构</div><div class="card-extra"><span class="org-total">${departments().length} 个部门</span></div></div>
        <div class="org-search"><div class="search-box">${icon('search', 15)}<input data-dept-search value="${UI.esc(state.keyword)}" placeholder="搜索部门 / 区域公司"></div></div>
        <div class="org-tree" id="orgTree">${treeHTML(state.keyword)}</div>
        <div class="org-side-foot" id="orgStats">${treeStatsHTML()}</div>
        <div class="org-side-tip">${icon('info', 12)}组织数据来源：Biz.departments / Biz.employees，人员变动实时联动</div>
      </section>
      <section class="card org-main">
        <div class="widget-head-tabs">
          <div class="card-title">组织权限配置</div>
          <div class="tabs" id="orgTabs">
            <div class="tab ${state.tab === 'users' ? 'active' : ''}" data-org-tab="users">人员管理<span class="tab-count" data-tab-count="users">${Biz.all('employees').length}</span></div>
            <div class="tab ${state.tab === 'roles' ? 'active' : ''}" data-org-tab="roles">角色管理<span class="tab-count" data-tab-count="roles">${Biz.roles().length}</span></div>
            <div class="tab ${state.tab === 'perm' ? 'active' : ''}" data-org-tab="perm">权限矩阵</div>
            <div class="tab ${state.tab === 'posts' ? 'active' : ''}" data-org-tab="posts">岗位管理<span class="tab-count" data-tab-count="posts">${Biz.all('posts').length}</span></div>
          </div>
        </div>
        <div id="orgPanel" class="org-panel">${panelHTML()}</div>
      </section>
    </div>
  </div>`;
}
function treeStatsHTML() {
  const employees = Biz.all('employees');
  const depts = departments();
  return `<div class="org-mini"><div class="om-value">${depts.filter(d => d.parent).length}</div><div class="om-label">业务部门</div></div>
    <div class="org-mini"><div class="om-value">${employees.filter(e => e.status === '在职').length}</div><div class="om-label">在册员工</div></div>
    <div class="org-mini"><div class="om-value">${Biz.all('posts').length}</div><div class="om-label">标准岗位</div></div>
    <div class="org-mini"><div class="om-value">${Biz.roles().length}</div><div class="om-label">系统角色</div></div>`;
}

/* ---------------- 表单 ---------------- */
function deptOptions(selected) {
  return allDeptNodes().map(d => ({ value: d.name, label: d.name, selected: d.name === selected }));
}
function postOptions(selected) {
  return Biz.all('posts').map(p => ({ value: p.name, label: p.name, selected: p.name === selected }));
}
function roleOptions(selected) {
  return Biz.roles().map(r => ({ value: r, label: r, selected: r === selected }));
}
function selectHTML(id, opts, placeholder = '请选择') {
  return `<select class="select" id="${id}"><option value="">${placeholder}</option>${opts.map(o => `<option value="${UI.esc(o.value)}" ${o.selected ? 'selected' : ''}>${UI.esc(o.label)}</option>`).join('')}</select>`;
}
function fieldItem(label, control, required = false) {
  return `<div class="form-item"><label class="form-label">${required ? '<span class="required">*</span>' : ''}${label}</label>${control}</div>`;
}

function openEmployeeModal(ctx, emp = null) {
  const editing = !!emp;
  const m = UI.modal({
    title: editing ? '编辑员工 · ' + emp.name : '新增员工', size: 'lg',
    body: `<div class="form-grid">
      ${fieldItem('姓名', `<input class="input" id="efName" value="${UI.esc(emp ? emp.name : '')}" maxlength="20" placeholder="请输入员工姓名">`, true)}
      ${fieldItem('登录账号', `<input class="input" id="efLogin" value="${UI.esc(emp ? emp.loginId : '')}" maxlength="24" placeholder="字母或数字，登录使用">`, true)}
      ${fieldItem('所属部门', selectHTML('efDept', deptOptions(emp ? emp.dept : (isRootSelected() ? '' : scopeDeptName()))), true)}
      ${fieldItem('岗位', selectHTML('efPost', postOptions(emp ? emp.post : '')), true)}
      ${fieldItem('角色', selectHTML('efRole', roleOptions(emp ? emp.role : '普通用户')), true)}
      ${fieldItem('手机号', `<input class="input" id="efPhone" value="${UI.esc(emp ? emp.phone : '')}" maxlength="20" placeholder="如 138****6688">`)}
      ${fieldItem('邮箱', `<input class="input" id="efEmail" value="${UI.esc(emp ? emp.email : '')}" maxlength="60" placeholder="name@demo.com">`)}
      ${fieldItem('学历', `<select class="select" id="efEdu">${['本科', '硕士', '硕士研究生', '博士', '大专'].map(x => `<option ${emp && emp.education === x ? 'selected' : ''}>${x}</option>`).join('')}</select>`)}
      ${fieldItem('入职日期', `<input class="input" type="date" id="efJoin" value="${UI.esc(emp ? emp.joinDate : todayStr())}">`)}
      ${fieldItem('账号状态', `<select class="select" id="efStatus">${['在职', '停用'].map(x => `<option ${emp && emp.status === x ? 'selected' : ''}>${x}</option>`).join('')}</select>`)}
    </div>
    ${UI.notice(editing ? '员工信息保存后立即更新组织架构与门户人数统计。' : '新员工将同步写入业务中台员工档案，默认密码 <b>ZJZH@2026</b>，可在人员列表重置。')}`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-save>${editing ? '保存修改' : '确认新增'}</button>`,
    onMount(el, close) {
      el.querySelector('[data-save]').addEventListener('click', () => {
        const name = el.querySelector('#efName').value.trim();
        const loginId = el.querySelector('#efLogin').value.trim();
        const dept = el.querySelector('#efDept').value;
        const post = el.querySelector('#efPost').value;
        const role = el.querySelector('#efRole').value;
        const phone = el.querySelector('#efPhone').value.trim() || '138****0000';
        const email = el.querySelector('#efEmail').value.trim() || loginId + '@demo.com';
        const education = el.querySelector('#efEdu').value;
        const joinDate = el.querySelector('#efJoin').value || todayStr();
        const status = el.querySelector('#efStatus').value;
        if (!name) return UI.toast('请填写员工姓名', 'warn');
        if (!loginId) return UI.toast('请填写登录账号', 'warn');
        if (!dept) return UI.toast('请选择所属部门', 'warn');
        if (!post) return UI.toast('请选择岗位', 'warn');
        if (!role) return UI.toast('请选择角色', 'warn');
        const dup = Biz.all('employees').find(e => e.loginId === loginId && (!editing || e.id !== emp.id));
        if (dup) return UI.toast('登录账号「' + loginId + '」已被 ' + dup.name + ' 占用', 'error');
        const data = { name, loginId, dept, post, role, phone, email, education, joinDate, status };
        if (editing) {
          const roleChanged = emp.role !== role;
          Biz.update('employees', emp.id, data);
          Biz.audit('修改', `更新员工档案：${name}（${loginId}）${roleChanged ? '，角色调整为 ' + role : ''}`);
          if (roleChanged) Biz.notify({ type: '权限', title: `角色调整：${name}`, detail: `角色 ${emp.role} → ${role}，菜单与页面权限即时生效`, link: '/platform/org' });
          UI.toast('员工信息已更新');
        } else {
          const employeeNo = 'YG' + new Date().getFullYear() + String(Biz.all('employees').length + 1).padStart(4, '0');
          Biz.create('employees', { ...data, employeeNo, userId: 'u9' + String(Biz.all('employees').length + 1).padStart(2, '0'), contractEnd: day(365), idCard: '', emergency: { name: '', phone: '' }, changes: [{ id: 'chg' + Date.now(), type: '入职', from: '', to: post, date: joinDate, reason: '平台新增员工', operator: Biz.currentUser().name }], contract: { type: '固定期限劳动合同', start: joinDate, end: day(365), status: '履行中' } });
          Biz.notify({ type: '人事', title: `新增员工：${name}`, detail: `${dept} · ${post}，请人事专员完善档案信息`, link: '/platform/org' });
          UI.toast('员工「' + name + '」已创建');
        }
        close();
        refreshAll();
      });
    }
  });
  return m;
}

function openDeptModal(ctx) {
  UI.modal({
    title: '新增部门', size: 'lg',
    body: `<div class="form-grid">
      ${fieldItem('上级组织', selectHTML('dfParent', allDeptNodes().map(d => ({ value: d.id, label: d.name, selected: d.id === state.selectedId })), '集团本部'), true)}
      ${fieldItem('部门名称', `<input class="input" id="dfName" maxlength="30" placeholder="如 智能建造事业部">`, true)}
      ${fieldItem('部门编码', `<input class="input" id="dfCode" maxlength="24" value="CSCEC-${String(departments().length + 1).padStart(2, '0')}">`)}
      ${fieldItem('部门负责人', `<input class="input" id="dfLeader" maxlength="20" placeholder="请输入负责人姓名">`)}
    </div>
    ${UI.notice('新增部门写入业务中台组织架构，可在员工档案中将员工调整至该部门。')}`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-save>确认新增</button>`,
    onMount(el, close) {
      el.querySelector('[data-save]').addEventListener('click', () => {
        const parentId = el.querySelector('#dfParent').value || rootDept().id;
        const name = el.querySelector('#dfName').value.trim();
        const code = el.querySelector('#dfCode').value.trim();
        const leader = el.querySelector('#dfLeader').value.trim();
        if (!name) return UI.toast('请填写部门名称', 'warn');
        if (departments().some(d => d.name === name)) return UI.toast('部门「' + name + '」已存在', 'error');
        Biz.db.departments.push({ id: 'dept_' + Date.now().toString(36), name, parent: parentId, leader, code });
        bizPersist();
        Biz.audit('组织', `新增组织部门：${name}`);
        state.expanded.add(parentId);
        UI.toast('部门「' + name + '」已创建');
        close();
        document.querySelector('#orgTree').innerHTML = treeHTML(state.keyword);
        document.querySelector('.org-total').textContent = departments().length + ' 个部门';
        refreshStats();
      });
    }
  });
}

function bizPersist() { Biz.persist(); }

function openPostModal(ctx, post = null) {
  const editing = !!post;
  UI.modal({
    title: editing ? '编辑岗位 · ' + post.name : '新增岗位', size: 'lg',
    body: `<div class="form-grid">
      ${fieldItem('岗位名称', `<input class="input" id="qfName" value="${UI.esc(post ? post.name : '')}" maxlength="20">`, true)}
      ${fieldItem('岗位编码', `<input class="input" id="qfCode" value="${UI.esc(post ? post.code : 'POST-' + Date.now().toString(36).toUpperCase().slice(-4))}" maxlength="24">`, true)}
      ${fieldItem('所属部门', selectHTML('qfDept', deptOptions(post ? post.dept : '')), true)}
      ${fieldItem('岗位级别', `<select class="select" id="qfLevel">${['P4', 'P5', 'P6', 'P7', 'P8'].map(l => `<option ${post && post.level === l ? 'selected' : ''}>${l}</option>`).join('')}</select>`)}
      ${fieldItem('岗位职责', `<textarea class="textarea" id="qfDuty" rows="3">${UI.esc(post ? post.duty || '' : '')}</textarea>`)}
    </div>`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-save>${editing ? '保存修改' : '确认新增'}</button>`,
    onMount(el, close) {
      el.querySelector('[data-save]').addEventListener('click', () => {
        const name = el.querySelector('#qfName').value.trim();
        const code = el.querySelector('#qfCode').value.trim();
        const dept = el.querySelector('#qfDept').value;
        const level = el.querySelector('#qfLevel').value;
        const duty = el.querySelector('#qfDuty').value.trim();
        if (!name) return UI.toast('请填写岗位名称', 'warn');
        if (!dept) return UI.toast('请选择所属部门', 'warn');
        if (editing) {
          Biz.update('posts', post.id, { name, code, dept, level, duty });
          Biz.audit('组织', `更新岗位：${name}`);
          UI.toast('岗位已更新');
        } else {
          if (Biz.all('posts').some(p => p.name === name)) return UI.toast('岗位「' + name + '」已存在', 'error');
          Biz.create('posts', { name, code, dept, level, duty, status: '启用' });
          Biz.audit('组织', `新增岗位：${name}`);
          UI.toast('岗位「' + name + '」已创建');
        }
        close();
        refreshAll();
      });
    }
  });
}

function openResetPassword(ctx, emp) {
  const pwd = 'ZJZH@' + String(Math.floor(100000 + Math.random() * 899999));
  ctx.confirm({
    title: '重置登录密码', text: `确认重置员工「${emp.name}（${emp.loginId}）」的登录密码吗？重置后将生成临时密码并强制下次登录修改。`,
    okText: '确认重置',
    onOk() {
      Biz.update('employees', emp.id, { passwordUpdatedAt: new Date().toISOString(), needChangePassword: true });
      Biz.audit('权限', `重置员工登录密码：${emp.name}（${emp.loginId}）`);
      Biz.notify({ type: '安全', title: `密码已重置：${emp.name}`, detail: `临时密码 ${pwd}，首次登录需修改`, link: '/platform/org', to: emp.name });
      UI.modal({ title: '密码重置成功', size: 'sm', body: `<div class="detail-list"><div class="detail-row"><span>员工</span><b>${UI.esc(emp.name)}（${UI.esc(emp.loginId)}）</b></div><div class="detail-row"><span>临时密码</span><b class="mono">${pwd}</b></div><div class="detail-row"><span>有效期</span><b>24 小时</b></div></div>${UI.notice('请通过安全渠道将临时密码告知员工，首次登录将强制修改密码。')}`, foot: `<button class="btn btn-primary" data-close>知道了</button>` });
    }
  });
}

function openRoleMembers(role) {
  const members = Biz.all('employees').filter(e => e.role === role);
  UI.drawer({
    title: '角色成员 · ' + role, width: 480,
    body: `<div class="role-member-head"><span class="role-member-total">共 ${members.length} 名成员</span><span class="text-3 f12">数据权限：${ROLE_SCOPE[role] || '本人数据'}</span></div>
      <div class="plain-list role-member-list">${members.length ? members.map(e => `<div class="list-item">${UI.avatar(e.name, 'sm')}<div class="li-title"><div class="person-name">${UI.esc(e.name)}</div><div class="person-sub">${UI.esc(e.dept)} · ${UI.esc(e.post)}</div></div>${statusTag(e.status)}</div>`).join('') : UI.empty('该角色暂无成员', '可在人员管理中调整员工角色')}</div>`,
    foot: `<button class="btn" data-close>关闭</button>`
  });
}

function openEmployeeDetail(emp) {
  const changes = emp.changes || [];
  UI.drawer({
    title: `员工档案 · ${emp.name}`, width: 560,
    body: `<div class="emp-detail-head">${UI.avatar(emp.name, 'lg')}<div><div class="profile-name">${UI.esc(emp.name)}</div><div class="profile-sub">${UI.esc(emp.employeeNo || '')} · ${UI.esc(emp.dept)} · ${UI.esc(emp.post)}</div><div class="row-gap mt8">${UI.tag(emp.role, roleTagType(emp.role))}${statusTag(emp.status)}${UI.tag('入职 ' + (emp.joinDate || '--'), 'gray')}</div></div></div>
      <div class="detail-block"><div class="detail-block-title">基本信息</div><div class="detail-list">
        <div class="detail-row"><span>登录账号</span><b>${UI.esc(emp.loginId)}</b></div>
        <div class="detail-row"><span>手机号</span><b>${UI.esc(emp.phone)}</b></div>
        <div class="detail-row"><span>邮箱</span><b>${UI.esc(emp.email)}</b></div>
        <div class="detail-row"><span>学历</span><b>${UI.esc(emp.education || '--')}</b></div>
        <div class="detail-row"><span>身份证</span><b class="mono">${UI.esc(emp.idCard || '--')}</b></div>
        <div class="detail-row"><span>紧急联系人</span><b>${UI.esc((emp.emergency || {}).name || '--')} ${UI.esc((emp.emergency || {}).phone || '')}</b></div>
      </div></div>
      <div class="detail-block"><div class="detail-block-title">合同信息</div><div class="detail-list">
        <div class="detail-row"><span>合同类型</span><b>${UI.esc((emp.contract || {}).type || '固定期限劳动合同')}</b></div>
        <div class="detail-row"><span>合同期限</span><b>${UI.esc((emp.contract || {}).start || emp.joinDate || '--')} 至 ${UI.esc((emp.contract || {}).end || emp.contractEnd || '--')}</b></div>
        <div class="detail-row"><span>合同状态</span><b>${UI.esc((emp.contract || {}).status || '履行中')}</b></div>
      </div></div>
      <div class="detail-block"><div class="detail-block-title">异动记录</div>${changes.length ? `<div class="timeline">${changes.map(c => `<div class="timeline-item done"><span class="timeline-dot"></span><div class="timeline-title">${UI.esc(c.type)} · ${UI.esc(c.to || '')}</div><div class="timeline-meta">${UI.esc(c.date || '')} · ${UI.esc(c.operator || '系统')}</div>${c.reason ? `<div class="timeline-content">${UI.esc(c.reason)}</div>` : ''}</div>`).join('')}</div>` : '<div class="text-3 f12">暂无异动记录</div>'}</div>`,
    foot: `<button class="btn" data-close>关闭</button><button class="btn btn-primary" data-edit>编辑档案</button>`,
    onMount(el, close) { el.querySelector('[data-edit]').addEventListener('click', () => { close(); setTimeout(() => openEmployeeModal(null, emp), 120); }); }
  });
}

/* ---------------- 刷新 ---------------- */
function refreshStats() {
  const el = document.querySelector('#orgStats');
  if (el) el.innerHTML = treeStatsHTML();
  const statWrap = document.querySelector('.org-page .adm-stat-cards');
  if (statWrap) statWrap.outerHTML = statsHTML();
  const total = document.querySelector('.org-total');
  if (total) total.textContent = departments().length + ' 个部门';
  const t = document.querySelector('[data-tab-count="users"]');
  if (t) t.textContent = Biz.all('employees').length;
  const p = document.querySelector('[data-tab-count="posts"]');
  if (p) p.textContent = Biz.all('posts').length;
  const r = document.querySelector('[data-tab-count="roles"]');
  if (r) r.textContent = Biz.roles().length;
}
function refreshPanel() {
  const el = document.querySelector('#orgPanel');
  if (el) el.innerHTML = panelHTML();
}
function refreshAll() {
  ensureHrSeed();
  refreshStats();
  refreshPanel();
}
function renderTree() {
  const el = document.querySelector('#orgTree');
  if (el) el.innerHTML = treeHTML(state.keyword) || UI.empty('未找到匹配的组织', '请更换搜索关键词', 'search');
}

/* ---------------- 页面模块 ---------------- */
export default {
  render() {
    ensureHrSeed();
    if (!Biz.can('platform')) {
      return `<div class="page"><div class="empty-state" style="padding:80px 0"><div class="empty-icon">${icon('lock', 30)}</div><div class="empty-title">暂无访问权限</div><div class="empty-desc">当前角色（${UI.esc(Biz.currentUser().role)}）未开通「系统管理」权限<br>可在右上角头像菜单「切换演示角色」体验不同角色</div></div></div>`;
    }
    return renderPage();
  },
  mount(ctx) {
    const root = document.querySelector('.org-page');
    if (!root) return;
    const panel = root.querySelector('#orgPanel');

    /* 页签 */
    root.querySelectorAll('[data-org-tab]').forEach(tab => tab.addEventListener('click', () => {
      state.tab = tab.dataset.orgTab;
      root.querySelectorAll('[data-org-tab]').forEach(t => t.classList.toggle('active', t === tab));
      refreshPanel();
    }));

    /* 组织树 */
    root.querySelector('#orgTree').addEventListener('click', (e) => {
      const toggle = e.target.closest('[data-dept-toggle]');
      if (toggle) {
        const id = toggle.dataset.deptToggle;
        if (state.expanded.has(id)) state.expanded.delete(id); else state.expanded.add(id);
        renderTree();
        return;
      }
      const row = e.target.closest('[data-dept-select]');
      if (!row) return;
      state.selectedId = row.dataset.deptSelect;
      state.userPage = 1;
      renderTree();
      if (state.tab === 'users') refreshPanel();
    });
    root.querySelector('[data-dept-search]').addEventListener('input', (e) => {
      state.keyword = e.target.value;
      renderTree();
    });

    /* 页头按钮 */
    root.querySelector('[data-emp-new]').addEventListener('click', () => openEmployeeModal(ctx));
    root.querySelector('[data-dept-new]').addEventListener('click', () => openDeptModal(ctx));
    root.querySelector('[data-org-refresh]').addEventListener('click', () => { refreshAll(); ctx.toast('组织架构与员工数据已刷新'); });

    /* 面板委托 */
    panel.addEventListener('click', (e) => {
      const pg = e.target.closest('.pg[data-page]');
      if (pg) {
        if (pg.classList.contains('disabled') || pg.classList.contains('active')) return;
        state.userPage = Number(pg.dataset.page) || 1;
        refreshPanel();
        return;
      }
      const empEdit = e.target.closest('[data-emp-edit]');
      if (empEdit) { openEmployeeModal(ctx, Biz.get('employees', empEdit.dataset.empEdit)); return; }
      const empToggle = e.target.closest('[data-emp-toggle]');
      if (empToggle) {
        const emp = Biz.get('employees', empToggle.dataset.empToggle);
        if (!emp) return;
        const next = emp.status === '在职' ? '停用' : '在职';
        if (next === '停用' && emp.loginId === Biz.currentUser().loginId) { UI.toast('不能停用当前登录账号', 'error'); return; }
        ctx.confirm({
          title: next === '停用' ? '停用员工账号' : '启用员工账号',
          text: next === '停用' ? `确认停用「${emp.name}（${emp.loginId}）」的登录账号吗？停用后该账号将无法登录平台。` : `确认启用「${emp.name}」的登录账号吗？`,
          danger: next === '停用',
          onOk() {
            Biz.update('employees', emp.id, { status: next });
            Biz.audit('权限', `${next === '停用' ? '停用' : '启用'}员工账号：${emp.name}（${emp.loginId}）`);
            UI.toast(`已${next === '停用' ? '停用' : '启用'}账号「${emp.name}」`);
            refreshAll();
          }
        });
        return;
      }
      const reset = e.target.closest('[data-emp-reset]');
      if (reset) { openResetPassword(ctx, Biz.get('employees', reset.dataset.empReset)); return; }
      if (e.target.closest('[data-emp-export]')) {
        const rows = filteredEmployees();
        const csv = '\ufeff' + ['姓名,工号,账号,部门,岗位,角色,手机号,状态'].join(',') + '\n' + rows.map(r => [r.name, r.employeeNo, r.loginId, r.dept, r.post, r.role, r.phone, r.status].map(v => `"${v || ''}"`).join(',')).join('\n');
        downloadCSV(csv, '员工清单_' + todayStr() + '.csv');
        Biz.audit('导出', `导出员工清单 ${rows.length} 条`);
        ctx.toast(`已导出 ${rows.length} 名员工`);
        return;
      }
      const rolePerm = e.target.closest('[data-role-perm]');
      if (rolePerm) {
        state.tab = 'perm';
        root.querySelectorAll('[data-org-tab]').forEach(t => t.classList.toggle('active', t.dataset.orgTab === 'perm'));
        refreshPanel();
        return;
      }
      if (e.target.closest('[data-role-goto-perm]')) {
        state.tab = 'perm';
        root.querySelectorAll('[data-org-tab]').forEach(t => t.classList.toggle('active', t.dataset.orgTab === 'perm'));
        refreshPanel();
        return;
      }
      const roleMembers = e.target.closest('[data-role-members]');
      if (roleMembers) { openRoleMembers(roleMembers.dataset.roleMembers); return; }
      if (e.target.closest('[data-perm-save]')) { savePermissions(ctx); return; }
      if (e.target.closest('[data-perm-reset]')) { refreshPanel(); ctx.toast('已刷新权限矩阵'); return; }
      const postEdit = e.target.closest('[data-post-edit]');
      if (postEdit) { openPostModal(ctx, Biz.get('posts', postEdit.dataset.postEdit)); return; }
      const postDel = e.target.closest('[data-post-del]');
      if (postDel) {
        const p = Biz.get('posts', postDel.dataset.postDel);
        if (!p) return;
        const inPost = Biz.all('employees').filter(x => x.post === p.name).length;
        if (inPost) { UI.toast(`岗位「${p.name}」下仍有 ${inPost} 名员工，无法删除`, 'error'); return; }
        ctx.confirm({ title: '删除岗位', text: `确认删除岗位「${p.name}」吗？`, danger: true, onOk() { Biz.remove('posts', p.id); Biz.audit('组织', `删除岗位：${p.name}`); UI.toast('岗位已删除'); refreshAll(); } });
        return;
      }
      if (e.target.closest('[data-post-new]')) { openPostModal(ctx); return; }
      if (e.target.closest('[data-post-export]')) {
        const csv = '\ufeff' + ['岗位名称,编码,部门,级别,职责'].join(',') + '\n' + Biz.all('posts').map(p => [p.name, p.code, p.dept, p.level, p.duty].map(v => `"${v || ''}"`).join(',')).join('\n');
        downloadCSV(csv, '岗位清单_' + todayStr() + '.csv');
        Biz.audit('导出', `导出岗位清单 ${Biz.all('posts').length} 条`);
        ctx.toast('已导出岗位清单');
        return;
      }
    });
    panel.addEventListener('input', (e) => {
      if (e.target.matches('[data-emp-search]')) { state.userQ = e.target.value; state.userPage = 1; refreshPanel(); }
      else if (e.target.matches('[data-post-search]')) { state.postQ = e.target.value; refreshPanel(); }
      else if (e.target.matches('[data-perm-search]')) { state.permQ = e.target.value; refreshPanel(); }
    });
    panel.addEventListener('change', (e) => {
      if (e.target.matches('[data-emp-role]')) { state.userRole = e.target.value; state.userPage = 1; refreshPanel(); return; }
      if (e.target.matches('[data-emp-status]')) { state.userStatus = e.target.value; state.userPage = 1; refreshPanel(); return; }
      const cb = e.target.closest('.perm-cb');
      if (!cb) return;
      if (cb.dataset.permRow) {
        const key = cb.dataset.permRow;
        Biz.roles().forEach(role => {
          if (role === '系统管理员') return;
          const set = new Set(moduleAccess(role));
          if (cb.checked) set.add(key); else set.delete(key);
          pendingModules[role] = set;
        });
        const tr = cb.closest('tr');
        tr.querySelectorAll('input[data-perm]').forEach(x => { if (!x.disabled) x.checked = cb.checked; });
      } else if (cb.dataset.permCol) {
        const role = cb.dataset.permCol;
        if (role === '系统管理员') return;
        const rows = permissionRows();
        pendingModules[role] = new Set(cb.checked ? rows.map(r => r.key) : []);
        document.querySelectorAll('input[data-perm]').forEach(x => {
          const [r, key] = x.dataset.perm.split('|');
          if (r === role) x.checked = cb.checked || (permissionRows().some(row => row.key === key) && false);
        });
      } else if (cb.dataset.perm) {
        const [role, key] = cb.dataset.perm.split('|');
        const set = new Set(moduleAccess(role));
        if (cb.checked) set.add(key); else set.delete(key);
        pendingModules[role] = set;
      }
      updatePermCount();
    });
  },
  manualTabs: true
};

/* ---------------- 权限保存 ---------------- */
function updatePermCount() {
  const el = document.querySelector('#permCount');
  if (!el) return;
  el.textContent = Biz.roles().reduce((n, role) => n + (role === '系统管理员' ? permissionRows().length : moduleAccess(role).length), 0);
}
function savePermissions(ctx) {
  const roles = Biz.roles().filter(r => r !== '系统管理员');
  let changed = 0;
  roles.forEach(role => {
    const set = pendingModules[role];
    if (!set) return;
    const before = rolePerms(role);
    const raw = [];
    permissionRows().forEach(row => {
      if (set.has(row.key)) raw.push(row.key);
      else if (before.includes(row.key + '.view')) raw.push(row.key + '.view');
    });
    before.filter(p => !p.endsWith('.view') && p !== '*' && !permissionRows().some(r => r.key === p)).forEach(p => raw.push(p));
    if (JSON.stringify(before) !== JSON.stringify(raw)) {
      Biz.setRolePermissions(role, raw);
      changed++;
    }
  });
  Object.keys(pendingModules).forEach(k => delete pendingModules[k]);
  const me = Biz.currentUser().role;
  Biz.audit('权限', `更新角色权限矩阵，影响 ${changed} 个角色`);
  ctx.toast(changed ? `权限已保存，${changed} 个角色的菜单与页面权限即时生效` : '权限配置未变更');
  refreshPanel();
  // 权限即时生效：刷新应用外壳（菜单 / 路由权限）
  setTimeout(() => {
    try {
      window.dispatchEvent(new HashChangeEvent('hashchange'));
      UI.toast('应用菜单与页面权限已按新配置刷新');
    } catch (e) { location.reload(); }
  }, 600);
}

/* ---------------- 通用 ---------------- */
function downloadCSV(content, filename) {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
