/* ============================================================
   中建数智平台 · 低代码中心 · 建模引擎（建模设计器）
   真实数据模型设计：Biz.modelApps 持久化，运行时直达 /model/runtime
   ============================================================ */
import { icon } from '../core/icons.js';
import * as UI from '../core/ui.js';
import { Biz } from '../core/biz.js';
import { navigate } from '../core/router.js';
import {
  ensureModelSeed, FIELD_TYPES, TYPE_MAP, PERM_LEVELS, PERM_MAP,
  recordsOf, allAppRecords, applyView, fieldText
} from './model-runtime.js';

const TABS = [
  { key: 'data', label: '数据表', icon: 'table-2' },
  { key: 'views', label: '视图', icon: 'layout-grid' },
  { key: 'relation', label: '关联', icon: 'network' },
  { key: 'perm', label: '权限', icon: 'shield-check' }
];
const APP_PERM_DEFAULT = { '系统管理员': 'manage', '部门主管': 'manage', '业务经理': 'edit', '财务专员': 'read', '人事专员': 'read', '普通用户': 'read' };
const q = (sel, root = document) => root.querySelector(sel);
const fmtDT = (v) => (v ? UI.fmtDate(String(v).replace('T', ' ').slice(0, 19), 'YYYY-MM-DD HH:mm') : '--');
let state = null;
let seq = 0;
const nextId = (prefix) => `${prefix}_${Date.now().toString(36)}${(++seq).toString(36)}`;

function initState(ctx) {
  ensureModelSeed();
  if (!state) state = { appId: null, tableId: null, tab: 'data', treeSearch: '', fieldSearch: '' };
  const apps = Biz.modelApps();
  if (!apps.length) return;
  if (ctx && ctx.query && ctx.query.app) {
    const hit = apps.find(a => a.id === ctx.query.app || a.code === ctx.query.app);
    if (hit) { state.appId = hit.id; state.tableId = null; state.tab = 'data'; }
  }
  if (!state.appId || !apps.some(a => a.id === state.appId)) state.appId = apps[0].id;
  const app = activeApp();
  if (!state.tableId || !(app.tables || []).some(t => t.id === state.tableId)) {
    state.tableId = app.tables && app.tables[0] ? app.tables[0].id : null;
  }
}
const activeApp = () => Biz.modelApps().find(a => a.id === state.appId) || Biz.modelApps()[0];
const activeTable = () => { const app = activeApp(); return (app && app.tables || []).find(t => t.id === state.tableId) || (app && app.tables || [])[0]; };
const allTables = () => Biz.modelApps().flatMap(a => (a.tables || []).map(t => ({ app: a, table: t })));
const findTableRef = (tableId) => allTables().find(x => x.table.id === tableId) || null;
const saveApp = (app = activeApp()) => { Biz.saveModelApp(app); };
function countRelations(app = activeApp()) {
  let n = 0;
  (app.tables || []).forEach(t => (t.fields || []).forEach(f => { if (f.type === 'relation') n++; }));
  Biz.modelApps().forEach(a => {
    if (a.id === app.id) return;
    (a.tables || []).forEach(t => (t.fields || []).forEach(f => { if (f.type === 'relation' && f.relation && f.relation.appId === app.id) n++; }));
  });
  return n;
}
function ensurePerms(app) {
  app.permissions = app.permissions || [];
  Biz.roles().forEach(role => {
    let row = app.permissions.find(p => p.role === role);
    if (!row) { row = { role, tables: {} }; app.permissions.push(row); }
    row.tables = row.tables || {};
    (app.tables || []).forEach(t => { if (!row.tables[t.id]) row.tables[t.id] = APP_PERM_DEFAULT[role] || 'read'; });
  });
}

/* ==================== 页面骨架 ==================== */
function render(ctx) {
  initState(ctx);
  return `<div class="page md-page">
    <header class="md-head">
      <div class="md-head-main">
        <div class="md-crumb">
          <span class="md-crumb-link" data-md-back>${icon('chevron-left', 12)}低代码中心</span>
          <span class="md-crumb-sep">/</span><span>建模引擎</span>
        </div>
        <div class="md-title-row" id="mdTitleRow"></div>
      </div>
      <div class="md-head-actions">
        <button class="btn btn-sm" data-md-act="runtime">${icon('table-2', 13)}查看数据</button>
        <button class="btn btn-sm" data-md-act="import">${icon('upload', 13)}导入</button>
        <button class="btn btn-sm" data-md-act="export">${icon('download', 13)}导出</button>
        <button class="btn btn-sm" data-md-act="backup">${icon('archive', 13)}备份</button>
        <button class="btn btn-sm btn-primary" data-md-act="publish">${icon('rocket', 13)}发布应用</button>
        <button class="icon-btn md-head-more" data-md-act="more" title="更多">${icon('more-horizontal', 16)}</button>
      </div>
    </header>
    <div class="md-overview" id="mdOverview"></div>
    <div class="md-body">
      <aside class="md-tree-panel">
        <div class="md-tree-head">
          <div class="md-tree-title">${icon('list-tree', 14)}应用目录</div>
          <span class="md-tree-hint" id="mdAppCount"></span>
        </div>
        <div class="md-tree-search">${icon('search', 12)}<input id="mdTreeSearch" placeholder="搜索应用 / 数据表" value="${UI.esc(state.treeSearch)}" /></div>
        <div class="md-tree-scroll" id="mdTree"></div>
        <div class="md-tree-foot">
          <button class="md-new-app" data-md-act="newApp">${icon('plus', 13)}新建应用</button>
        </div>
      </aside>
      <section class="md-main-panel">
        <div class="md-tabs-bar">
          <div class="tabs" id="mdTabs"></div>
          <div class="md-tabs-extra">
            <span class="md-verify">${icon('shield-check', 13)}模型已持久化</span>
            <span class="md-env">${icon('database', 11)}生产环境</span>
          </div>
        </div>
        <div class="md-content" id="mdContent"></div>
      </section>
    </div>
  </div>`;
}
function renderHead() {
  const app = activeApp();
  const title = q('#mdTitleRow');
  if (title) {
    const statusLabel = app.status === '已发布' ? '已发布' : app.status === '草稿' ? '草稿' : (app.status || '草稿');
    title.innerHTML = `
      <span class="md-app-ico ${app.color || 'blue'}">${icon(app.icon || 'database', 19)}</span>
      <div class="md-title-main">
        <div class="md-title-line">
          <span class="md-title">${UI.esc(app.name)}</span>
          ${UI.statusTag(statusLabel === '已发布' ? '正常' : '未激活')}
          <span class="md-version">${UI.esc(app.version || 'v1.0.0')}</span>
        </div>
        <div class="md-sub">应用编码：<b class="mono">${UI.esc(app.code)}</b><span class="md-sub-dot"></span>${(app.tables || []).length} 张数据表 · 负责人 ${UI.esc(app.owner)} · ${UI.esc(app.dept)}</div>
      </div>`;
  }
  const count = q('#mdAppCount');
  if (count) count.textContent = Biz.modelApps().length + ' 个应用';
}
function renderOverview() {
  const app = activeApp();
  const box = q('#mdOverview');
  if (!box) return;
  const records = allAppRecords(app.id);
  const views = (app.tables || []).reduce((n, t) => n + (t.views || []).length, 0);
  const tableCount = (app.tables || []).length;
  box.innerHTML = `
    <div class="md-ov-item md-ov-code"><span class="md-ov-label">${icon('hash', 12)}应用编码</span><b class="md-mono">${UI.esc(app.code)}</b></div>
    <div class="md-ov-item"><span class="md-ov-label">${icon('user-round', 12)}应用负责人</span><b class="md-ov-owner">${UI.avatar(app.owner, 'sm')}${UI.esc(app.owner)}<span class="md-ov-dept">${UI.esc(app.dept)}</span></b></div>
    <div class="md-ov-item"><span class="md-ov-label">${icon('database', 12)}数据量</span><b>${records.length} 条<span class="md-ov-trend">${icon('table-2', 11)}${tableCount} 表</span></b></div>
    <div class="md-ov-item"><span class="md-ov-label">${icon('layers', 12)}数据模型</span><b>${tableCount} 张表 / ${views} 视图</b></div>
    <div class="md-ov-item"><span class="md-ov-label">${icon('shield-check', 12)}发布状态</span><b>${app.status === '已发布' ? '已发布' : '草稿'} · ${UI.esc(app.version || 'v1.0.0')}</b></div>
    <div class="md-ov-item"><span class="md-ov-label">${icon('clock', 12)}最近更新</span><b>${fmtDT(app.updatedAt)}</b></div>`;
}
function renderTree() {
  const box = q('#mdTree');
  if (!box) return;
  const kw = state.treeSearch.trim();
  const match = (s) => !kw || String(s || '').includes(kw);
  const appNode = (a) => `<div class="md-tree-node ${a.id === activeApp().id ? 'active' : ''}" data-md-app="${a.id}">
      <span class="md-tree-ico ${a.color || 'blue'}">${icon(a.icon || 'database', 14)}</span>
      <span class="md-tree-name">${UI.esc(a.name)}</span>
      <span class="md-tree-count">${(a.tables || []).length}</span>
    </div>`;
  const app = activeApp();
  const apps = Biz.modelApps();
  box.innerHTML = `
    <div class="md-tree-label">业务应用<span class="md-tree-label-count">${apps.length}</span></div>
    ${apps.filter(a => match(a.name) || (a.tables || []).some(t => match(t.name))).map(appNode).join('') || '<div class="md-tree-empty">无匹配应用</div>'}
    <div class="md-tree-label md-tree-label-line">${icon('table-2', 11)}${UI.esc(app.name)} · 数据表<span class="md-tree-label-count">${(app.tables || []).length}</span></div>
    <div class="md-tree-entities">
      ${(app.tables || []).map(t => `<div class="md-tree-entity ${t.id === state.tableId ? 'active' : ''}" data-md-table-node="${t.id}">
        <span class="md-tree-dot"></span><span class="md-tree-ename">${UI.esc(t.name)}</span><span class="md-tree-ecount">${(t.fields || []).length}</span>
      </div>`).join('')}
    </div>
    <div class="md-tree-hint">${icon('info', 11)}<span>点击数据表切换字段配置；记录数实时统计自运行时。</span></div>`;
}
function renderTabs() {
  const app = activeApp();
  const counts = {
    data: (app.tables || []).length,
    views: (app.tables || []).reduce((n, t) => n + (t.views || []).length, 0),
    relation: countRelations(app),
    perm: Biz.roles().length
  };
  const box = q('#mdTabs');
  if (!box) return;
  box.innerHTML = TABS.map(t => `<div class="tab ${state.tab === t.key ? 'active' : ''}" data-md-tab="${t.key}">
      ${icon(t.icon, 14)}<span>${t.label}</span><span class="tab-count">${counts[t.key]}</span>
    </div>`).join('');
}

/* ==================== 数据表页签 ==================== */
function renderDataTab() {
  const app = activeApp();
  const table = activeTable();
  if (!table) return UI.empty('暂无数据表', '点击「新建数据表」创建第一张数据表');
  const kw = state.fieldSearch.trim().toLowerCase();
  const fields = (table.fields || []).slice().sort((a, b) => a.order - b.order)
    .filter(x => !kw || x.name.toLowerCase().includes(kw) || x.label.includes(kw));
  return `<div class="md-pane">
    <div class="md-pane-head">
      <div class="md-pane-title">${icon('table-2', 15)}数据表<span class="md-pane-sub">${UI.esc(app.name)} · ${UI.esc(app.code)}</span></div>
      <div class="md-pane-actions">
        <div class="md-search">${icon('search', 13)}<input id="mdFieldSearch" data-field-search placeholder="搜索字段名 / 显示名" value="${UI.esc(state.fieldSearch)}" /></div>
        <button class="btn btn-sm" data-table-add>${icon('plus', 13)}新建数据表</button>
        <button class="btn btn-sm btn-primary" data-field-add>${icon('plus', 13)}新增字段</button>
      </div>
    </div>
    <div class="md-entity-tabs">
      ${(app.tables || []).map(t => `<div class="md-entity-tab ${t.id === table.id ? 'active' : ''}" data-md-table-node="${t.id}">
        <span class="md-entity-ico">${icon('table-2', 14)}</span>
        <div class="md-entity-info"><b>${UI.esc(t.name)}</b><span>${UI.esc(t.code)} · ${(t.fields || []).length} 字段 · ${recordsOf(app.id, t.id).length} 记录</span></div>
      </div>`).join('')}
    </div>
    <div class="md-table-card">
      <div class="md-table-head">
        <div class="md-table-title">
          ${icon('database', 14)}${UI.esc(table.name)}
          <span class="tag ${table.main ? 'tag-blue' : 'tag-gray'}">${table.main ? '主表' : '子表'}</span>
          <span class="md-mono md-code-chip">${UI.esc(table.code)}</span>
          <span class="md-table-desc">${UI.esc(table.desc || '')}</span>
        </div>
        <div class="md-table-meta">
          <button class="btn btn-xs" data-table-edit>${icon('square-pen', 11)}编辑表</button>
          <button class="btn btn-xs btn-danger" data-table-del ${(app.tables || []).length <= 1 ? 'disabled' : ''}>${icon('trash-2', 11)}删除表</button>
          <button class="btn btn-xs" data-table-runtime>${icon('table-2', 11)}查看记录</button>
        </div>
      </div>
      <div class="table-wrap md-field-wrap"><table class="data-table md-field-table">
        <thead><tr>
          <th style="width:92px">排序</th><th>字段名</th><th>显示名</th><th style="width:104px">字段类型</th>
          <th style="width:76px">长度</th><th style="width:62px" class="cell-center">必填</th>
          <th style="width:62px" class="cell-center">唯一</th><th style="width:150px">操作</th>
        </tr></thead>
        <tbody>
          ${fields.length ? fields.map(fl => {
            const idx = (table.fields || []).indexOf(fl);
            const tmeta = TYPE_MAP[fl.type] || TYPE_MAP.text;
            return `<tr class="md-field-row">
              <td class="cell-center">
                <div class="md-order">
                  <span class="md-sort-no">${idx + 1}</span>
                  <button class="md-order-btn" data-field-up="${fl.id}" ${idx === 0 ? 'disabled' : ''} title="上移">${icon('chevron-up', 11)}</button>
                  <button class="md-order-btn" data-field-down="${fl.id}" ${idx === (table.fields || []).length - 1 ? 'disabled' : ''} title="下移">${icon('chevron-down', 11)}</button>
                </div>
              </td>
              <td><span class="md-field-name">${UI.esc(fl.name)}</span>${fl.type === 'relation' ? `<span class="tag tag-blue" style="margin-left:6px">关联</span>` : ''}</td>
              <td class="cell-strong">${UI.esc(fl.label)}</td>
              <td><span class="md-type md-type-${tmeta.tag}">${tmeta.label}</span></td>
              <td class="md-mono text-2">${fl.length || '-'}</td>
              <td class="cell-center"><span class="switch sm ${fl.required ? 'on' : ''}" data-field-toggle="required" data-field-id="${fl.id}"></span></td>
              <td class="cell-center"><span class="switch sm ${fl.unique ? 'on' : ''}" data-field-toggle="unique" data-field-id="${fl.id}"></span></td>
              <td>
                <span class="md-op" data-field-edit="${fl.id}">${icon('square-pen', 12)}编辑</span>
                <span class="md-op danger" data-field-del="${fl.id}">${icon('trash-2', 12)}删除</span>
              </td>
            </tr>`;
          }).join('') : `<tr><td colspan="8">${UI.empty('未找到匹配字段', '请调整搜索关键字')}</td></tr>`}
        </tbody>
      </table></div>
      <div class="md-table-foot">
        <span class="md-foot-count">共 <b>${(table.fields || []).length}</b> 个字段 · 记录 <b>${recordsOf(app.id, table.id).length}</b> 条</span>
        <span class="spacer"></span>
        <span class="md-foot-tip">${icon('info', 12)}字段变更实时保存到模型，运行时立即生效</span>
        <button class="btn btn-xs" data-field-add>${icon('plus', 12)}添加字段</button>
      </div>
    </div>
  </div>`;
}

/* ==================== 视图页签 ==================== */
function fieldLabel(table, fieldName) { const f = (table.fields || []).find(x => x.name === fieldName); return f ? f.label : fieldName; }
function opLabel(op) { return ({ eq: '等于', neq: '不等于', contains: '包含', gt: '大于', lt: '小于', empty: '为空' })[op] || '等于'; }
function renderViewsTab() {
  const app = activeApp();
  const table = activeTable();
  if (!table) return UI.empty('暂无数据表', '请先创建数据表');
  const views = table.views || [];
  return `<div class="md-pane">
    <div class="md-pane-head">
      <div class="md-pane-title">${icon('layout-grid', 15)}视图管理<span class="md-pane-sub">${UI.esc(table.name)} · 共 ${views.length} 个视图</span></div>
      <div class="md-pane-actions">
        <select class="select" style="width:190px" data-view-table>${(app.tables || []).map(t => `<option value="${t.id}" ${t.id === table.id ? 'selected' : ''}>${UI.esc(t.name)}</option>`).join('')}</select>
        <button class="btn btn-sm btn-primary" data-view-add>${icon('plus', 13)}新增视图</button>
      </div>
    </div>
    <div class="md-hint-bar">${icon('info', 13)}视图的筛选与排序会实时应用到「应用数据」运行时列表，可设置默认视图。</div>
    <div class="md-table-card">
      <div class="md-table-head">
        <div class="md-table-title">${icon('layout-grid', 14)}全部视图<span class="tag tag-gray">${views.length}</span></div>
        <div class="md-table-meta">默认视图：<b>${(views.find(v => v.isDefault) || {}).name || '--'}</b></div>
      </div>
      <div class="table-wrap"><table class="data-table md-view-table">
        <thead><tr><th>视图名称</th><th style="width:96px">类型</th><th>筛选条件</th><th style="width:150px">排序规则</th><th style="width:150px">数据表</th><th style="width:156px">操作</th></tr></thead>
        <tbody>${views.map(v => `<tr>
          <td><span class="md-view-name">${icon('layout-grid', 13)}${UI.esc(v.name)}${v.isDefault ? '<span class="tag tag-green">默认</span>' : ''}</span></td>
          <td><span class="md-view-type">${icon('layout-grid', 12)}${UI.esc(v.type || '表格')}</span></td>
          <td><span class="md-filter-chip">${v.filter && v.filter.field ? `${UI.esc(fieldLabel(table, v.filter.field))} ${UI.esc(opLabel(v.filter.op))} ${UI.esc(v.filter.value)}` : '无（全部数据）'}</span></td>
          <td class="text-2">${v.sort && v.sort.field ? `${UI.esc(fieldLabel(table, v.sort.field))} ${v.sort.dir === 'desc' ? '↓' : '↑'}` : '默认'}</td>
          <td class="text-2">${UI.esc(table.name)}</td>
          <td><span class="md-op" data-view-preview="${v.id}">${icon('eye', 12)}预览</span><span class="md-op" data-view-edit="${v.id}">${icon('square-pen', 12)}编辑</span><span class="md-op danger" data-view-del="${v.id}">${icon('trash-2', 12)}删除</span></td>
        </tr>`).join('') || `<tr><td colspan="6">${UI.empty('暂无视图', '点击「新增视图」创建筛选/排序视图')}</td></tr>`}</tbody>
      </table></div>
      <div class="md-table-foot"><span class="md-foot-count">共 <b>${views.length}</b> 个视图 · 运行时按视图过滤与排序</span><span class="spacer"></span><span class="md-foot-tip">${icon('info', 12)}筛选字段来自当前数据表</span></div>
    </div>
  </div>`;
}

/* ==================== 关联页签 ==================== */
function relationRows(app) {
  const rows = [];
  (app.tables || []).forEach(t => (t.fields || []).forEach(f => {
    if (f.type === 'relation' && f.relation) {
      const ref = findTableRef(f.relation.tableId);
      if (ref) rows.push({ dir: 'out', from: { app, table: t }, field: f, to: ref });
    }
  }));
  Biz.modelApps().forEach(a => {
    if (a.id === app.id) return;
    (a.tables || []).forEach(t => (t.fields || []).forEach(f => {
      if (f.type === 'relation' && f.relation && f.relation.appId === app.id) {
        const target = (app.tables || []).find(x => x.id === f.relation.tableId);
        if (target) rows.push({ dir: 'in', from: { app: a, table: t }, field: f, to: { app, table: target } });
      }
    }));
  });
  return rows;
}
function relNode(app, table) {
  return `<div class="md-rel-node" data-rel-app="${app.id}" title="查看 ${UI.esc(app.name)}">
    <span class="md-rel-ico ${app.color || 'blue'}">${icon(app.icon || 'database', 16)}</span>
    <div class="md-rel-node-main"><b>${UI.esc(app.name)}</b><span>${UI.esc(table.name)}</span></div>
  </div>`;
}
function relArrow(label, labelField) {
  return `<div class="md-rel-arrow"><span class="md-rel-arrow-label">${UI.esc(label)}</span><span class="md-rel-arrow-line"><i></i>${icon('arrow-right', 12)}</span><span class="md-rel-arrow-fk">${UI.esc(labelField)}</span></div>`;
}
function renderRelationsTab() {
  const app = activeApp();
  const rows = relationRows(app);
  const flows = rows.slice(0, 6);
  return `<div class="md-pane">
    <div class="md-pane-head">
      <div class="md-pane-title">${icon('network', 15)}关联关系<span class="md-pane-sub">${UI.esc(app.name)} · 数据表级关联</span></div>
      <div class="md-pane-actions">
        <button class="btn btn-sm" data-rel-validate>${icon('shield-check', 13)}校验关联</button>
        <button class="btn btn-sm btn-primary" data-rel-add>${icon('plus', 13)}新建关联</button>
      </div>
    </div>
    <div class="md-rel-map">
      <div class="md-rel-map-head">
        <div class="md-rel-map-title">${icon('git-branch', 14)}应用间关联关系图</div>
        <div class="md-rel-legend"><span class="md-rel-legend-item"><i class="strong"></i>本应用关联</span><span class="md-rel-legend-item"><i class="weak"></i>被外部引用</span></div>
      </div>
      ${flows.length ? flows.map(r => `<div class="md-rel-flow">
        <div class="md-rel-flow-label">${r.dir === 'out' ? '本应用' : '外部引用'}</div>
        <div class="md-rel-flow-body">
          ${relNode(r.from.app, r.from.table)}
          ${relArrow(r.field.label, r.field.relation.labelField)}
          ${relNode(r.to.app, r.to.table)}
        </div>
      </div>`).join('') : `<div class="md-rel-empty">${icon('network', 26)}<div>暂无关联关系</div><div class="md-rel-empty-desc">点击「新建关联」创建数据表之间的引用关系（如 客户 → 合同 → 项目）</div></div>`}
      <div class="md-rel-map-foot">${icon('info', 12)}关联关系由「关联」类型字段定义；运行时表单会加载目标数据表的真实记录作为下拉选项。</div>
    </div>
    <div class="md-table-card">
      <div class="md-table-head">
        <div class="md-table-title">${icon('list-tree', 14)}关联关系明细<span class="tag tag-gray">${rows.length}</span></div>
        <div class="md-table-meta">本应用关联 <b>${rows.filter(r => r.dir === 'out').length}</b> 条 · 被引用 <b>${rows.filter(r => r.dir === 'in').length}</b> 条</div>
      </div>
      <div class="table-wrap"><table class="data-table md-rel-table">
        <thead><tr><th>源数据表</th><th>关联字段</th><th>目标数据表</th><th style="width:96px">关联类型</th><th style="width:96px">目标记录</th><th style="width:126px">操作</th></tr></thead>
        <tbody>${rows.map(r => {
          const recCount = recordsOf(r.to.app.id, r.to.table.id).length;
          return `<tr>
            <td><span class="md-rel-cell">${icon('table-2', 12)}${UI.esc(r.from.app.name)} · ${UI.esc(r.from.table.name)}</span></td>
            <td><span class="md-mono md-code-chip">${UI.esc(r.field.name)}</span> <span class="text-3">(${UI.esc(r.field.label)})</span></td>
            <td><span class="md-rel-cell">${icon('table-2', 12)}${UI.esc(r.to.app.name)} · ${UI.esc(r.to.table.name)}</span></td>
            <td><span class="md-tag-plain">${r.dir === 'out' ? '多对一' : '一对多'}</span></td>
            <td class="md-mono">${recCount} 条</td>
            <td><span class="md-op" data-rel-edit="${r.from.table.id}:${r.field.id}">${icon('square-pen', 12)}编辑</span><span class="md-op danger" data-rel-del="${r.from.table.id}:${r.field.id}">${icon('trash-2', 12)}删除</span></td>
          </tr>`;
        }).join('') || `<tr><td colspan="6">${UI.empty('暂无关联关系', '关联字段可让运行时跨表选择数据')}</td></tr>`}</tbody>
      </table></div>
      <div class="md-table-foot"><span class="md-foot-count">共 <b>${rows.length}</b> 条关联关系</span><span class="spacer"></span><span class="md-foot-tip">${icon('info', 12)}删除关联字段不会删除已关联数据，但运行时将不再显示该关联</span></div>
    </div>
  </div>`;
}

/* ==================== 权限页签 ==================== */
function renderPermsTab() {
  const app = activeApp();
  ensurePerms(app);
  const roles = Biz.roles();
  const tables = app.tables || [];
  const me = Biz.currentUser();
  return `<div class="md-pane">
    <div class="md-pane-head">
      <div class="md-pane-title">${icon('shield-check', 15)}权限配置<span class="md-pane-sub">${UI.esc(app.name)} · 角色 × 数据表权限矩阵</span></div>
      <div class="md-pane-actions">
        <button class="btn btn-sm" data-perm-default>${icon('refresh-cw', 12)}填充默认</button>
        <button class="btn btn-sm btn-primary" data-perm-save>${icon('save', 13)}保存权限</button>
      </div>
    </div>
    <div class="md-perm-note">${icon('shield', 13)}<span>权限实时保存到应用模型，并由「应用数据」运行时按当前登录角色生效（管理 / 编辑 / 只读 / 无权限）。当前登录：<b>${UI.esc(me.name)} · ${UI.esc(me.role)}</b></span></div>
    <div class="md-table-card">
      <div class="md-table-head">
        <div class="md-table-title">${icon('user-cog', 14)}角色权限矩阵<span class="tag tag-gray">${roles.length} 个角色</span></div>
        <div class="md-table-meta">权限范围：管理 / 编辑 / 只读 / 无</div>
      </div>
      <div class="table-wrap"><table class="data-table md-perm-table">
        <thead><tr><th style="width:190px">角色</th>${tables.map(t => `<th>${UI.esc(t.name)}<span class="md-th-sub">${UI.esc(t.code)}</span></th>`).join('')}</tr></thead>
        <tbody>${roles.map((role, ri) => {
          const row = app.permissions.find(p => p.role === role) || { tables: {} };
          return `<tr>
            <td><span class="md-role-cell"><span class="md-role-ico ${ri === 0 ? 'admin' : ri === 1 ? 'manager' : 'user'}">${icon(ri === 0 ? 'shield-check' : ri === 1 ? 'briefcase' : 'user', 13)}</span>${UI.esc(role)}${role === me.role ? '<span class="tag tag-green" style="margin-left:6px">当前</span>' : ''}</span></td>
            ${tables.map(t => {
              const level = row.tables[t.id] || 'none';
              return `<td><select class="md-perm-select perm-${PERM_MAP[level] ? PERM_MAP[level].label : '无'}" data-perm-role="${UI.esc(role)}" data-perm-table="${t.id}">
                ${PERM_LEVELS.map(p => `<option value="${p.value}" ${p.value === level ? 'selected' : ''}>${p.label}</option>`).join('')}
              </select></td>`;
            }).join('')}
          </tr>`;
        }).join('')}</tbody>
      </table></div>
      <div class="md-table-foot">
        <span class="md-foot-count">共 <b>${roles.length}</b> 个角色 · ${tables.length} 张数据表</span>
        <span class="spacer"></span>
        <span class="md-perm-legend"><i class="manage"></i>管理 <i class="edit"></i>编辑 <i class="read"></i>只读 <i class="none"></i>无</span>
      </div>
    </div>
    <div class="md-perm-cards">
      <div class="md-perm-card"><div class="md-perm-card-title">${icon('lock', 13)}运行时权限校验</div><p>「应用数据」页面读取当前登录角色对应的数据表权限，无权限时显示兜底提示，只读角色隐藏写操作与导出。</p><span class="md-perm-card-tag">已启用</span></div>
      <div class="md-perm-card"><div class="md-perm-card-title">${icon('key', 13)}字段级敏感数据</div><p>金额、成本等敏感字段建议通过视图筛选控制可见范围，后续可扩展字段级权限。</p><span class="md-perm-card-tag">规划中</span></div>
      <div class="md-perm-card"><div class="md-perm-card-title">${icon('file-lock', 13)}操作审计</div><p>应用数据的新增、编辑、删除与导出均写入业务中台审计日志，可在系统管理查看。</p><span class="md-perm-card-tag">三级等保</span></div>
    </div>
  </div>`;
}

/* ==================== 内容渲染 ==================== */
function renderContent() {
  const box = q('#mdContent');
  if (!box) return;
  if (state.tab === 'views') box.innerHTML = renderViewsTab();
  else if (state.tab === 'relation') box.innerHTML = renderRelationsTab();
  else if (state.tab === 'perm') box.innerHTML = renderPermsTab();
  else box.innerHTML = renderDataTab();
}
function renderAll() {
  renderHead(); renderOverview(); renderTree(); renderTabs(); renderContent();
}

/* ==================== 字段 / 数据表 / 应用 / 视图 / 关联 弹窗 ==================== */
function fieldFormHTML(field) {
  const f = field || { type: 'text', length: 120 };
  const type = f.type || 'text';
  const target = f.relation ? findTableRef(f.relation.tableId) : null;
  return `<div class="mr-form-tip">${icon('info', 13)}字段定义会实时应用到「应用数据」运行时的列表、表单与校验规则。</div>
    <div class="form-grid">
      ${UI.formItem('字段名', `<input class="input" id="mfName" value="${UI.esc(f.name || '')}" placeholder="如 customerLevel" ${field ? 'disabled' : ''} />`, { required: true, tip: field ? '字段名已锁定，避免破坏历史数据' : '字母开头，支持字母 / 数字 / 下划线' })}
      ${UI.formItem('显示名', `<input class="input" id="mfLabel" value="${UI.esc(f.label || '')}" placeholder="如 客户等级" />`, { required: true })}
      ${UI.formItem('字段类型', `<select class="select" id="mfType">${FIELD_TYPES.map(t => `<option value="${t.value}" ${t.value === type ? 'selected' : ''}>${t.label}</option>`).join('')}</select>`)}
      ${UI.formItem('字段长度', `<input class="input" id="mfLen" type="number" min="1" value="${f.length || ''}" placeholder="文本类字段长度" />`)}
    </div>
    <div id="mfOptionsWrap" class="md-modal-extra" style="display:none">
      ${UI.formItem('选项值（每行一个）', `<textarea class="textarea" id="mfOptions" rows="3" placeholder="A&#10;B&#10;C">${(f.options || []).join('\n')}</textarea>`)}
    </div>
    <div id="mfRelationWrap" class="md-modal-extra" style="display:none">
      <div class="form-grid">
        ${UI.formItem('关联应用', `<select class="select" id="mfRelApp">${Biz.modelApps().map(a => `<option value="${a.id}" ${target && target.app.id === a.id ? 'selected' : ''}>${UI.esc(a.name)}</option>`).join('')}</select>`)}
        ${UI.formItem('关联数据表', `<select class="select" id="mfRelTable"></select>`)}
      </div>
      ${UI.formItem('显示字段', `<select class="select" id="mfRelLabel"></select>`, { tip: '运行时下拉选项展示该字段的值' })}
    </div>
    <div class="md-switch-row"><span>必填字段</span><span class="switch ${f.required ? 'on' : ''}" data-mf-switch="required"></span></div>
    <div class="md-switch-row"><span>唯一约束</span><span class="switch ${f.unique ? 'on' : ''}" data-mf-switch="unique"></span></div>`;
}
function bindFieldForm(el) {
  const typeSel = el.querySelector('#mfType');
  const lenInput = el.querySelector('#mfLen');
  const optWrap = el.querySelector('#mfOptionsWrap');
  const relWrap = el.querySelector('#mfRelationWrap');
  const relApp = el.querySelector('#mfRelApp');
  const relTable = el.querySelector('#mfRelTable');
  const relLabel = el.querySelector('#mfRelLabel');
  const fillTables = () => {
    const app = Biz.modelApps().find(a => a.id === relApp.value);
    relTable.innerHTML = (app && app.tables || []).map(t => `<option value="${t.id}">${UI.esc(t.name)}</option>`).join('');
    fillLabels();
  };
  const fillLabels = () => {
    const ref = findTableRef(relTable.value);
    relLabel.innerHTML = ref ? (ref.table.fields || []).filter(f => ['text', 'select', 'number'].includes(f.type)).map(f => `<option value="${f.name}">${UI.esc(f.label)}</option>`).join('') : '';
  };
  const syncType = () => {
    const meta = TYPE_MAP[typeSel.value] || TYPE_MAP.text;
    lenInput.disabled = !meta.len;
    if (!meta.len) lenInput.value = '';
    optWrap.style.display = (typeSel.value === 'select' || typeSel.value === 'multiselect') ? '' : 'none';
    relWrap.style.display = typeSel.value === 'relation' ? '' : 'none';
  };
  typeSel.addEventListener('change', syncType);
  relApp.addEventListener('change', fillTables);
  relTable.addEventListener('change', fillLabels);
  syncType();
  if (relWrap.style.display !== 'none') { fillTables(); }
  el.querySelectorAll('[data-mf-switch]').forEach(sw => sw.addEventListener('click', () => sw.classList.toggle('on')));
}
function collectFieldForm(el) {
  const name = el.querySelector('#mfName').value.trim();
  const label = el.querySelector('#mfLabel').value.trim();
  const type = el.querySelector('#mfType').value;
  const meta = TYPE_MAP[type] || TYPE_MAP.text;
  const len = meta.len ? Number(el.querySelector('#mfLen').value) || 0 : 0;
  const required = el.querySelector('[data-mf-switch="required"]').classList.contains('on');
  const unique = el.querySelector('[data-mf-switch="unique"]').classList.contains('on');
  if (!name) throw new Error('请填写字段名');
  if (!/^[a-zA-Z][a-zA-Z0-9_]*$/.test(name)) throw new Error('字段名需以字母开头，仅含字母、数字与下划线');
  if (!label) throw new Error('请填写显示名');
  const payload = { name, label, type, length: len, required, unique };
  if (type === 'select' || type === 'multiselect') {
    const options = el.querySelector('#mfOptions').value.split('\n').map(s => s.trim()).filter(Boolean);
    if (options.length < 2) throw new Error('单选/多选字段至少需要 2 个选项');
    payload.options = options;
  }
  if (type === 'relation') {
    const appId = el.querySelector('#mfRelApp').value;
    const tableId = el.querySelector('#mfRelTable').value;
    const labelField = el.querySelector('#mfRelLabel').value;
    if (!appId || !tableId || !labelField) throw new Error('请选择关联应用、数据表与显示字段');
    payload.relation = { appId, tableId, labelField };
  }
  return payload;
}
function openFieldModal(field = null, table = activeTable()) {
  const app = activeApp();
  const isEdit = !!field;
  UI.modal({
    title: isEdit ? `编辑字段 · ${table.name}` : `新增字段 · ${table.name}`, size: 'lg',
    body: fieldFormHTML(field),
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-mf-save>${isEdit ? '保存修改' : '保存字段'}</button>`,
    onMount(el, close) {
      bindFieldForm(el);
      el.querySelector('[data-mf-save]').addEventListener('click', () => {
        try {
          const payload = collectFieldForm(el);
          const dup = (table.fields || []).some(f => f.name === payload.name && (!isEdit || f.id !== field.id));
          if (dup) throw new Error(`字段名「${payload.name}」已存在`);
          if (isEdit) Object.assign(field, payload);
          else {
            table.fields = table.fields || [];
            table.fields.push({ id: nextId('fd'), ...payload, order: table.fields.length + 1 });
          }
          app.updatedAt = new Date().toISOString();
          saveApp(app); close(); renderAll();
          UI.toast(isEdit ? `字段「${payload.label}」已更新` : `字段「${payload.label}」已创建`);
        } catch (e) { UI.toast(e.message, 'error'); }
      });
    }
  });
}
function openTableModal(table = null) {
  const app = activeApp();
  const isEdit = !!table;
  UI.modal({
    title: isEdit ? `编辑数据表 · ${table.name}` : '新建数据表', size: '',
    body: `<div class="mr-form-tip">${icon('info', 13)}数据表创建后即可配置字段；运行时按字段定义生成列表与表单。</div>
      <div class="form-grid">
        ${UI.formItem('数据表名称', `<input class="input" id="mtName" value="${isEdit ? UI.esc(table.name) : ''}" placeholder="如 设备台账" />`, { required: true })}
        ${UI.formItem('数据表编码', `<input class="input" id="mtCode" value="${isEdit ? UI.esc(table.code) : ''}" placeholder="如 eam_device" ${isEdit ? 'disabled' : ''} />`, { required: true })}
      </div>
      ${UI.formItem('数据表说明', `<input class="input" id="mtDesc" value="${isEdit ? UI.esc(table.desc || '') : ''}" placeholder="简要描述数据表用途" />`)}
      <div class="md-switch-row"><span>主表（业务主对象）</span><span class="switch ${isEdit && table.main ? 'on' : ''}" data-mt-main></span></div>
      ${isEdit ? '' : `<div class="md-switch-row"><span>自动创建默认字段</span><span class="switch on" data-mt-default></span></div>`}`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-mt-save>${isEdit ? '保存修改' : '创建数据表'}</button>`,
    onMount(el, close) {
      el.querySelectorAll('[data-mt-main],[data-mt-default]').forEach(sw => sw.addEventListener('click', () => sw.classList.toggle('on')));
      el.querySelector('[data-mt-save]').addEventListener('click', () => {
        try {
          const name = el.querySelector('#mtName').value.trim();
          const code = el.querySelector('#mtCode').value.trim();
          if (!name) throw new Error('请填写数据表名称');
          if (!/^[a-z][a-z0-9_]*$/.test(code)) throw new Error('数据表编码需小写字母开头，仅含小写字母、数字与下划线');
          if (!isEdit && (app.tables || []).some(t => t.code === code || t.name === name)) throw new Error('数据表名称或编码已存在');
          const main = el.querySelector('[data-mt-main]').classList.contains('on');
          const desc = el.querySelector('#mtDesc').value.trim();
          if (isEdit) { table.name = name; table.desc = desc; table.main = main; }
          else {
            const useDefault = el.querySelector('[data-mt-default]').classList.contains('on');
            const fields = useDefault ? [
              { id: nextId('fd'), name: 'name', label: '名称', type: 'text', length: 120, required: true, unique: false, order: 1 },
              { id: nextId('fd'), name: 'code', label: '编码', type: 'text', length: 40, required: true, unique: true, order: 2 },
              { id: nextId('fd'), name: 'status', label: '状态', type: 'select', length: 0, required: false, unique: false, options: ['启用', '停用'], order: 3 },
              { id: nextId('fd'), name: 'remark', label: '备注', type: 'textarea', length: 500, required: false, unique: false, order: 4 }
            ] : [];
            const newTable = { id: nextId('tb'), name, code, desc, main, fields, views: [{ id: nextId('vw'), name: '全部数据', type: '表格', filter: null, sort: { field: 'updatedAt', dir: 'desc' }, isDefault: true }] };
            app.tables = app.tables || [];
            app.tables.push(newTable);
            ensurePerms(app);
            state.tableId = newTable.id;
          }
          app.updatedAt = new Date().toISOString();
          saveApp(app); close(); renderAll();
          UI.toast(isEdit ? '数据表信息已保存' : `数据表「${name}」已创建`);
        } catch (e) { UI.toast(e.message, 'error'); }
      });
    }
  });
}
function openAppModal() {
  const me = Biz.currentUser();
  UI.modal({
    title: '新建应用', size: '',
    body: `<div class="mr-form-tip">${icon('info', 13)}新应用会自动创建一张主数据表与默认权限矩阵，可继续添加数据表与字段。</div>
      <div class="form-grid">
        ${UI.formItem('应用名称', `<input class="input" id="maName" placeholder="如 设备管理" />`, { required: true })}
        ${UI.formItem('应用编码', `<input class="input" id="maCode" placeholder="如 EAM_DEVICE" />`, { required: true })}
        ${UI.formItem('应用负责人', `<input class="input" id="maOwner" value="${UI.esc(me.name)}" />`, { required: true })}
        ${UI.formItem('所属部门', `<input class="input" id="maDept" value="${UI.esc(me.dept)}" />`)}
      </div>
      ${UI.formItem('应用说明', `<textarea class="textarea" id="maDesc" rows="2" placeholder="简要描述应用用途"></textarea>`)}`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-ma-save>创建应用</button>`,
    onMount(el, close) {
      el.querySelector('[data-ma-save]').addEventListener('click', () => {
        try {
          const name = el.querySelector('#maName').value.trim();
          const code = el.querySelector('#maCode').value.trim();
          if (!name) throw new Error('请填写应用名称');
          if (!/^[A-Z][A-Z0-9_]*$/.test(code)) throw new Error('应用编码需大写字母开头，仅含大写字母、数字与下划线');
          if (Biz.modelApps().some(a => a.code === code || a.name === name)) throw new Error('应用名称或编码已存在');
          const owner = el.querySelector('#maOwner').value.trim() || me.name;
          const dept = el.querySelector('#maDept').value.trim() || me.dept;
          const desc = el.querySelector('#maDesc').value.trim();
          const lower = code.toLowerCase();
          const tableId = nextId('tb');
          const app = {
            id: nextId('app'), name, code, icon: 'puzzle', color: 'purple', owner, dept,
            desc: desc || `${name}应用`, status: '草稿', version: 'v1.0.0',
            createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), publishedAt: null,
            tables: [{
              id: tableId, name: `${name}主表`, code: lower + '_main', desc: `${name}主数据`, main: true,
              fields: [
                { id: nextId('fd'), name: 'name', label: '名称', type: 'text', length: 120, required: true, unique: false, order: 1 },
                { id: nextId('fd'), name: 'code', label: '编码', type: 'text', length: 40, required: true, unique: true, order: 2 },
                { id: nextId('fd'), name: 'status', label: '状态', type: 'select', length: 0, required: false, unique: false, options: ['启用', '停用'], order: 3 },
                { id: nextId('fd'), name: 'remark', label: '备注', type: 'textarea', length: 500, required: false, unique: false, order: 4 }
              ],
              views: [{ id: nextId('vw'), name: '全部数据', type: '表格', filter: null, sort: { field: 'updatedAt', dir: 'desc' }, isDefault: true }]
            }],
            permissions: Biz.roles().map(role => ({ role, tables: { [tableId]: role === '系统管理员' || role === '部门主管' ? 'manage' : role === '业务经理' ? 'edit' : 'read' } }))
          };
          Biz.saveModelApp(app);
          state.appId = app.id; state.tableId = tableId; state.tab = 'data';
          close(); renderAll();
          UI.toast(`应用「${name}」已创建`);
        } catch (e) { UI.toast(e.message, 'error'); }
      });
    }
  });
}
function openViewModal(view = null) {
  const table = activeTable();
  const fields = (table.fields || []).slice().sort((a, b) => a.order - b.order);
  const v = view || {};
  const ops = [{ value: 'eq', label: '等于' }, { value: 'neq', label: '不等于' }, { value: 'contains', label: '包含' }, { value: 'gt', label: '大于' }, { value: 'lt', label: '小于' }, { value: 'empty', label: '为空' }];
  UI.modal({
    title: view ? `编辑视图 · ${view.name}` : `新增视图 · ${table.name}`, size: '',
    body: `<div class="mr-form-tip">${icon('info', 13)}视图的筛选与排序将实时应用到「应用数据」运行时。</div>
      <div class="form-grid">
        ${UI.formItem('视图名称', `<input class="input" id="mvName" value="${UI.esc(v.name || '')}" placeholder="如 进行中的项目" />`, { required: true })}
        ${UI.formItem('视图类型', `<select class="select" id="mvType">${['表格', '看板', '日历', '甘特', '图表'].map(t => `<option ${v.type === t ? 'selected' : ''}>${t}</option>`).join('')}</select>`)}
      </div>
      <div class="form-grid">
        ${UI.formItem('筛选字段', `<select class="select" id="mvFilterField"><option value="">不筛选（全部数据）</option>${fields.map(f => `<option value="${f.name}" ${v.filter && v.filter.field === f.name ? 'selected' : ''}>${UI.esc(f.label)}</option>`).join('')}</select>`)}
        ${UI.formItem('筛选条件', `<select class="select" id="mvFilterOp">${ops.map(o => `<option value="${o.value}" ${v.filter && v.filter.op === o.value ? 'selected' : ''}>${o.label}</option>`).join('')}</select>`)}
      </div>
      ${UI.formItem('筛选值', `<input class="input" id="mvFilterValue" value="${UI.esc(v.filter && v.filter.value != null ? v.filter.value : '')}" placeholder="如 进行中 或 1000000" />`)}
      <div class="form-grid">
        ${UI.formItem('排序字段', `<select class="select" id="mvSortField"><option value="">不排序</option>${fields.map(f => `<option value="${f.name}" ${v.sort && v.sort.field === f.name ? 'selected' : ''}>${UI.esc(f.label)}</option>`).join('')}</select>`)}
        ${UI.formItem('排序方向', `<select class="select" id="mvSortDir"><option value="desc" ${v.sort && v.sort.dir === 'desc' ? 'selected' : ''}>降序</option><option value="asc" ${v.sort && v.sort.dir === 'asc' ? 'selected' : ''}>升序</option></select>`)}
      </div>
      <div class="md-switch-row"><span>设为默认视图</span><span class="switch ${v.isDefault ? 'on' : ''}" data-mv-default></span></div>`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-mv-save>${view ? '保存修改' : '保存视图'}</button>`,
    onMount(el, close) {
      el.querySelector('[data-mv-default]').addEventListener('click', e => e.currentTarget.classList.toggle('on'));
      el.querySelector('[data-mv-save]').addEventListener('click', () => {
        try {
          const name = el.querySelector('#mvName').value.trim();
          if (!name) throw new Error('请填写视图名称');
          const filterField = el.querySelector('#mvFilterField').value;
          const filter = filterField ? { field: filterField, op: el.querySelector('#mvFilterOp').value, value: el.querySelector('#mvFilterValue').value.trim() } : null;
          const sortField = el.querySelector('#mvSortField').value;
          const sort = sortField ? { field: sortField, dir: el.querySelector('#mvSortDir').value } : null;
          const isDefault = el.querySelector('[data-mv-default]').classList.contains('on');
          if (isDefault) (table.views || []).forEach(x => { x.isDefault = false; });
          if (view) Object.assign(view, { name, type: el.querySelector('#mvType').value, filter, sort, isDefault });
          else (table.views = table.views || []).push({ id: nextId('vw'), name, type: el.querySelector('#mvType').value, filter, sort, isDefault });
          activeApp().updatedAt = new Date().toISOString();
          saveApp(activeApp()); close(); renderAll();
          UI.toast(view ? '视图已更新' : `视图「${name}」已创建`);
        } catch (e) { UI.toast(e.message, 'error'); }
      });
    }
  });
}
function openRelationModal() {
  const app = activeApp();
  const tables = app.tables || [];
  const appOptions = Biz.modelApps().map(a => `<option value="${a.id}">${UI.esc(a.name)}</option>`).join('');
  UI.modal({
    title: '新建关联关系', size: '',
    body: `<div class="mr-form-tip">${icon('info', 13)}关联关系通过「关联」类型字段实现；运行时表单会加载目标数据表的真实记录作为选项。</div>
      <div class="form-grid">
        ${UI.formItem('源数据表', `<select class="select" id="mrTable">${tables.map(t => `<option value="${t.id}">${UI.esc(t.name)}</option>`).join('')}</select>`, { required: true })}
        ${UI.formItem('字段名', `<input class="input" id="mrName" placeholder="如 customerId" />`, { required: true, tip: '运行时以目标记录 ID 保存' })}
        ${UI.formItem('显示名', `<input class="input" id="mrLabel" placeholder="如 关联客户" />`, { required: true })}
        ${UI.formItem('关联类型', `<input class="input" value="多对一" disabled />`)}
      </div>
      <div class="form-grid">
        ${UI.formItem('目标应用', `<select class="select" id="mrApp">${appOptions}</select>`, { required: true })}
        ${UI.formItem('目标数据表', `<select class="select" id="mrTableTarget"></select>`, { required: true })}
      </div>
      ${UI.formItem('显示字段', `<select class="select" id="mrLabelField"></select>`, { tip: '下拉选项使用该字段值展示' })}`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-mr-save>保存关联</button>`,
    onMount(el, close) {
      const appSel = el.querySelector('#mrApp');
      const tableSel = el.querySelector('#mrTableTarget');
      const labelSel = el.querySelector('#mrLabelField');
      const fill = () => {
        const targetApp = Biz.modelApps().find(a => a.id === appSel.value);
        tableSel.innerHTML = (targetApp.tables || []).map(t => `<option value="${t.id}">${UI.esc(t.name)}</option>`).join('');
        fillLabels();
      };
      const fillLabels = () => {
        const ref = findTableRef(tableSel.value);
        labelSel.innerHTML = ref ? (ref.table.fields || []).filter(f => ['text', 'select', 'number'].includes(f.type)).map(f => `<option value="${f.name}">${UI.esc(f.label)}</option>`).join('') : '';
      };
      appSel.addEventListener('change', fill);
      tableSel.addEventListener('change', fillLabels);
      fill();
      el.querySelector('[data-mr-save]').addEventListener('click', () => {
        try {
          const tableId = el.querySelector('#mrTable').value;
          const table = (app.tables || []).find(t => t.id === tableId);
          const name = el.querySelector('#mrName').value.trim();
          const label = el.querySelector('#mrLabel').value.trim();
          if (!table) throw new Error('请选择源数据表');
          if (!/^[a-zA-Z][a-zA-Z0-9_]*$/.test(name)) throw new Error('字段名需以字母开头，仅含字母、数字与下划线');
          if (!label) throw new Error('请填写显示名');
          if ((table.fields || []).some(f => f.name === name)) throw new Error(`字段名「${name}」已存在`);
          table.fields = table.fields || [];
          table.fields.push({
            id: nextId('fd'), name, label, type: 'relation', length: 0, required: false, unique: false,
            relation: { appId: appSel.value, tableId: tableSel.value, labelField: labelSel.value },
            order: table.fields.length + 1
          });
          app.updatedAt = new Date().toISOString();
          saveApp(app); close(); renderAll();
          UI.toast(`关联关系「${label}」已创建`);
        } catch (e) { UI.toast(e.message, 'error'); }
      });
    }
  });
}
function removeRelation(key) {
  const [tableId, fieldId] = key.split(':');
  const ref = findTableRef(tableId);
  if (!ref) return;
  const field = (ref.table.fields || []).find(f => f.id === fieldId);
  if (!field) return;
  UI.confirm({
    title: '删除关联关系', danger: true, okText: '删除',
    text: `确认删除关联字段「<b>${UI.esc(field.label)}</b>」吗？运行时表单将不再显示该关联选择。`,
    onOk() {
      ref.table.fields = (ref.table.fields || []).filter(f => f.id !== field.id);
      ref.app.updatedAt = new Date().toISOString();
      saveApp(ref.app); renderAll();
      UI.toast('关联关系已删除', 'warn');
    }
  });
}

/* ==================== 头部动作 ==================== */
function bumpVersion(version) {
  const parts = String(version || 'v1.0.0').replace(/^v/, '').split('.');
  parts[2] = String(Number(parts[2] || 0) + 1);
  return 'v' + parts.join('.');
}
function publishApp() {
  const app = activeApp();
  UI.confirm({
    title: '发布应用模型', okText: '发布',
    text: `发布后，<b>${UI.esc(app.name)}</b> 的数据表、字段、视图、关联与权限将立即对「应用数据」运行时生效，并生成新版本。确认发布？`,
    onOk() {
      app.status = '已发布';
      app.version = bumpVersion(app.version);
      app.publishedAt = new Date().toISOString();
      app.updatedAt = app.publishedAt;
      saveApp(app); renderAll();
      Biz.notify({ type: '系统', title: `应用模型已发布：${app.name}`, detail: `版本 ${app.version}，运行时已同步`, link: `/model/runtime?app=${app.id}` });
      UI.toast(`应用「${app.name}」已发布 ${app.version}，运行时已生效`);
    }
  });
}
function backupApp() {
  const app = activeApp();
  const json = JSON.stringify(app, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${app.name}_${app.version}_${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  Biz.audit('低代码', `备份应用模型：${app.name} ${app.version}`);
  UI.toast(`应用「${app.name}」模型已备份下载（JSON）`);
}
function exportAppJSON() {
  const app = activeApp();
  const json = JSON.stringify(app, null, 2);
  UI.modal({
    title: `导出应用模型 · ${app.name}`, size: 'lg',
    body: `<div class="pd-export-tip">${icon('info', 13)}真实应用模型 JSON：包含 ${(app.tables || []).length} 张数据表、${(app.tables || []).reduce((n, t) => n + (t.views || []).length, 0)} 个视图与权限矩阵，可直接用于「导入」。</div>
      <pre class="pd-export-pre">${UI.esc(json.slice(0, 3200))}</pre>`,
    foot: `<button class="btn" data-close>关闭</button><button class="btn btn-primary" data-copy-model>${icon('copy', 12)}复制模型</button>`,
    onMount(el) { el.querySelector('[data-copy-model]').addEventListener('click', () => UI.toast('应用模型 JSON 已复制（演示）')); }
  });
}
function openImportModal() {
  UI.modal({
    title: '导入应用模型', size: 'lg',
    body: `<div class="mr-form-tip">${icon('info', 13)}粘贴由「导出」生成的 JSON，导入将创建一个新应用（保留原模型不变）。</div>
      <textarea class="textarea" id="mdImportJson" style="min-height:240px;font-family:monospace;font-size:12px" placeholder='{"name":"设备管理","code":"EAM_DEVICE","tables":[...]}'></textarea>`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-md-import-ok>导入应用</button>`,
    onMount(el, close) {
      el.querySelector('[data-md-import-ok]').addEventListener('click', () => {
        try {
          const raw = el.querySelector('#mdImportJson').value.trim();
          if (!raw) throw new Error('请粘贴应用模型 JSON');
          const data = JSON.parse(raw);
          if (!data.name || !Array.isArray(data.tables) || !data.tables.length) throw new Error('模型缺少 name 或 tables 定义');
          const app = {
            id: nextId('app'), name: data.name + '（导入）', code: data.code || ('IMP_' + Date.now().toString(36).toUpperCase()),
            icon: data.icon || 'puzzle', color: 'purple', owner: data.owner || Biz.currentUser().name, dept: data.dept || Biz.currentUser().dept,
            desc: data.desc || '导入的应用模型', status: '草稿', version: 'v1.0.0',
            createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
            tables: data.tables, permissions: data.permissions || []
          };
          if (Biz.modelApps().some(a => a.code === app.code)) app.code = app.code + '_' + Date.now().toString(36).slice(-4).toUpperCase();
          Biz.saveModelApp(app);
          ensurePerms(app); saveApp(app);
          state.appId = app.id; state.tableId = app.tables[0] && app.tables[0].id; state.tab = 'data';
          close(); renderAll();
          UI.toast(`应用「${app.name}」已导入`);
        } catch (e) { UI.toast('导入失败：' + e.message, 'error'); }
      });
    }
  });
}
function handleAction(act, btn) {
  const app = activeApp();
  if (act === 'runtime') {
    const table = activeTable();
    return navigate('/model/runtime' + `?app=${app.id}` + (table ? `&table=${table.id}` : ''));
  }
  if (act === 'publish') return publishApp();
  if (act === 'backup') return backupApp();
  if (act === 'export') {
    return UI.dropdown(btn, [
      { key: 'json', label: '查看并导出模型 JSON', icon: 'file-text' },
      { key: 'field', label: '导出字段清单（CSV）', icon: 'file-spreadsheet' },
      { key: 'sql', label: '生成建表 SQL', icon: 'database' }
    ], {
      align: 'right', onSelect(it) {
        if (it.key === 'json') exportAppJSON();
        else if (it.key === 'field') {
          const rows = [];
          (app.tables || []).forEach(t => (t.fields || []).forEach(f => rows.push([t.name, t.code, f.name, f.label, (TYPE_MAP[f.type] || {}).label || f.type, f.length || '', f.required ? '是' : '否', f.unique ? '是' : '否'])));
          const csv = '\ufeff' + ['数据表,表编码,字段名,显示名,类型,长度,必填,唯一', ...rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(','))].join('\n');
          const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
          const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${app.name}_字段清单.csv`; a.click();
          Biz.audit('导出', `导出字段清单：${app.name}`);
          UI.toast('字段清单已导出');
        } else {
          const sql = (app.tables || []).map(t => `CREATE TABLE ${t.code} (\n${(t.fields || []).map(f => `  ${f.name} ${f.type === 'money' || f.type === 'number' ? 'DECIMAL(18,2)' : f.type === 'date' ? 'DATE' : f.type === 'datetime' ? 'DATETIME' : f.type === 'boolean' ? 'BOOLEAN' : 'VARCHAR(' + (f.length || 255) + ')'}${f.required ? ' NOT NULL' : ''}${f.unique ? ' UNIQUE' : ''}`).join(',\n')}\n);`).join('\n\n');
          UI.modal({ title: '建表 SQL 预览', size: 'lg', body: `<div class="pd-export-tip">${icon('info', 13)}根据当前应用模型生成（共 ${(app.tables || []).length} 张表）。</div><pre class="pd-export-pre">${UI.esc(sql.slice(0, 3200))}</pre>`, foot: '<button class="btn" data-close>关闭</button>' });
        }
      }
    });
  }
  if (act === 'import') return openImportModal();
  if (act === 'newApp') return openAppModal();
  if (act === 'more') {
    return UI.dropdown(btn, [
      { key: 'runtime', label: '查看应用数据', icon: 'table-2' },
      { key: 'delete', label: '删除当前应用', icon: 'trash-2' }
    ], {
      align: 'right', onSelect(it) {
        if (it.key === 'runtime') handleAction('runtime');
        else if (it.key === 'delete') deleteApp();
      }
    });
  }
}
function deleteApp() {
  const app = activeApp();
  if (Biz.modelApps().length <= 1) return UI.toast('至少保留一个应用', 'warn');
  UI.confirm({
    title: '删除应用', danger: true, okText: '删除应用',
    text: `确认删除应用「<b>${UI.esc(app.name)}</b>」吗？<br/><span class="text-3">将同时删除其数据表定义与 ${allAppRecords(app.id).length} 条运行时记录，操作不可恢复。</span>`,
    onOk() {
      Biz.db.modelApps = Biz.modelApps().filter(a => a.id !== app.id);
      Biz.db.modelRecords = (Biz.db.modelRecords || []).filter(r => r.appId !== app.id);
      Biz.persist();
      Biz.audit('低代码', `删除应用模型：${app.name}`);
      state.appId = Biz.modelApps()[0].id; state.tableId = null;
      renderAll();
      UI.toast(`应用「${app.name}」已删除`, 'warn');
    }
  });
}

/* ==================== 视图预览 ==================== */
function previewView(view) {
  const app = activeApp();
  const table = activeTable();
  const rows = applyView(recordsOf(app.id, table.id), view);
  const fields = (table.fields || []).slice(0, 6);
  UI.modal({
    title: `视图预览 · ${view.name}`, size: 'lg',
    body: `<div class="md-view-preview-meta">
        <div><span>视图类型</span><b>${UI.esc(view.type || '表格')}</b></div>
        <div><span>筛选条件</span><b>${view.filter && view.filter.field ? `${UI.esc(fieldLabel(table, view.filter.field))} ${UI.esc(opLabel(view.filter.op))} ${UI.esc(view.filter.value)}` : '全部数据'}</b></div>
        <div><span>排序规则</span><b>${view.sort && view.sort.field ? `${UI.esc(fieldLabel(table, view.sort.field))} ${view.sort.dir === 'desc' ? '降序' : '升序'}` : '默认'}</b></div>
        <div><span>匹配记录</span><b>${rows.length} 条</b></div>
      </div>
      <div class="md-view-preview-table">${rows.slice(0, 8).map(r => `<div class="md-view-preview-row">${fields.map(f => `<span class="md-vp-cell"><i>${UI.esc(f.label)}</i>${UI.esc(fieldText(f, r[f.name]) || '--')}</span>`).join('')}</div>`).join('') || `<div class="md-view-preview-empty">当前筛选条件下暂无记录</div>`}</div>
      <div class="mr-form-tip">${icon('info', 13)}该视图在「应用数据」运行时选择后即按此结果展示。</div>`,
    foot: `<button class="btn" data-close>关闭</button><button class="btn btn-primary" data-goto-runtime>${icon('table-2', 12)}在运行时查看</button>`,
    onMount(el, close) {
      el.querySelector('[data-goto-runtime]').addEventListener('click', () => { close(); handleAction('runtime'); });
    }
  });
}

/* ==================== 挂载 ==================== */
function moveField(fieldId, dir) {
  const table = activeTable();
  const fields = table.fields || [];
  const idx = fields.findIndex(f => f.id === fieldId);
  const target = idx + dir;
  if (idx < 0 || target < 0 || target >= fields.length) return UI.toast('已到边界', 'warn');
  const [f] = fields.splice(idx, 1);
  fields.splice(target, 0, f);
  fields.forEach((x, i) => { x.order = i + 1; });
  activeApp().updatedAt = new Date().toISOString();
  saveApp(); renderAll();
}
function deleteTable() {
  const app = activeApp();
  const table = activeTable();
  if (!table) return;
  if ((app.tables || []).length <= 1) return UI.toast('至少保留一张数据表', 'warn');
  const recCount = recordsOf(app.id, table.id).length;
  UI.confirm({
    title: '删除数据表', danger: true, okText: '删除数据表',
    text: `确认删除数据表「<b>${UI.esc(table.name)}</b>」吗？<br/><span class="text-3">会同时删除该表 ${recCount} 条运行时记录与 ${(table.views || []).length} 个视图，且不可恢复。</span>`,
    onOk() {
      app.tables = (app.tables || []).filter(t => t.id !== table.id);
      app.permissions = (app.permissions || []).map(p => {
        if (p.tables) delete p.tables[table.id];
        return p;
      });
      Biz.db.modelRecords = (Biz.db.modelRecords || []).filter(r => !(r.appId === app.id && r.tableId === table.id));
      app.updatedAt = new Date().toISOString();
      Biz.persist();
      saveApp(app);
      state.tableId = app.tables[0] ? app.tables[0].id : null;
      renderAll();
      Biz.audit('低代码', `删除数据表：${app.name}/${table.name}`);
      UI.toast(`数据表「${table.name}」已删除`, 'warn');
    }
  });
}

function mount(ctx) {
  initState(ctx);
  const page = q('.md-page');
  if (!page) return;
  renderAll();

  page.addEventListener('click', (e) => {
    if (e.target.closest('[data-md-back]')) return navigate('/engine');
    const tab = e.target.closest('[data-md-tab]');
    if (tab) { state.tab = tab.dataset.mdTab; renderTabs(); renderContent(); return; }
    const appNode = e.target.closest('[data-md-app]');
    if (appNode) {
      const id = appNode.dataset.mdApp;
      if (id && id !== state.appId) { state.appId = id; state.tableId = null; state.tab = 'data'; renderAll(); }
      return;
    }
    const tableNode = e.target.closest('[data-md-table-node]');
    if (tableNode) { state.tableId = tableNode.dataset.mdTableNode; renderAll(); return; }
    const relApp = e.target.closest('[data-rel-app]');
    if (relApp) {
      if (relApp.dataset.relApp !== state.appId) {
        state.appId = relApp.dataset.relApp; state.tableId = null; state.tab = 'relation'; renderAll();
        UI.toast(`已切换到「${activeApp().name}」`);
      }
      return;
    }
    const headAct = e.target.closest('[data-md-act]');
    if (headAct) {
      if (e.target.closest('.dropdown-panel')) return;
      return handleAction(headAct.dataset.mdAct, headAct);
    }

    /* 数据表 */
    if (e.target.closest('[data-table-add]')) return openTableModal(null);
    if (e.target.closest('[data-table-edit]')) return openTableModal(activeTable());
    if (e.target.closest('[data-table-del]')) return deleteTable();
    if (e.target.closest('[data-table-runtime]')) return handleAction('runtime');
    if (e.target.closest('[data-field-add]')) return openFieldModal(null, activeTable());
    const fieldEdit = e.target.closest('[data-field-edit]');
    if (fieldEdit) {
      const table = activeTable();
      const field = (table.fields || []).find(f => f.id === fieldEdit.dataset.fieldEdit);
      if (field) return openFieldModal(field, table);
      return;
    }
    const fieldDel = e.target.closest('[data-field-del]');
    if (fieldDel) {
      const table = activeTable();
      const field = (table.fields || []).find(f => f.id === fieldDel.dataset.fieldDel);
      if (!field) return;
      return UI.confirm({
        title: '删除字段', danger: true, okText: '删除',
        text: `确认删除字段「<b>${UI.esc(field.label)}</b>（${UI.esc(field.name)}）」吗？<br/><span class="text-3">字段删除后运行时列表与表单将不再展示，历史数据保留在记录中。</span>`,
        onOk() {
          table.fields = (table.fields || []).filter(f => f.id !== field.id);
          activeApp().updatedAt = new Date().toISOString();
          saveApp(); renderAll();
          UI.toast(`字段「${field.label}」已删除`, 'warn');
        }
      });
    }
    const fieldUp = e.target.closest('[data-field-up]');
    if (fieldUp) return moveField(fieldUp.dataset.fieldUp, -1);
    const fieldDown = e.target.closest('[data-field-down]');
    if (fieldDown) return moveField(fieldDown.dataset.fieldDown, 1);
    const fieldToggle = e.target.closest('[data-field-toggle]');
    if (fieldToggle) {
      const table = activeTable();
      const field = (table.fields || []).find(f => f.id === fieldToggle.dataset.fieldId);
      if (!field) return;
      const key = fieldToggle.dataset.fieldToggle;
      field[key] = !field[key];
      activeApp().updatedAt = new Date().toISOString();
      saveApp();
      fieldToggle.classList.toggle('on', field[key]);
      UI.toast(`字段「${field.label}」${key === 'required' ? '必填' : '唯一'}已${field[key] ? '开启' : '关闭'}`);
      return;
    }

    /* 视图 */
    if (e.target.closest('[data-view-add]')) return openViewModal(null);
    const viewEdit = e.target.closest('[data-view-edit]');
    if (viewEdit) {
      const table = activeTable();
      const view = (table.views || []).find(v => v.id === viewEdit.dataset.viewEdit);
      if (view) return openViewModal(view);
      return;
    }
    const viewDel = e.target.closest('[data-view-del]');
    if (viewDel) {
      const table = activeTable();
      const view = (table.views || []).find(v => v.id === viewDel.dataset.viewDel);
      if (!view) return;
      return UI.confirm({
        title: '删除视图', danger: true, okText: '删除',
        text: `确认删除视图「<b>${UI.esc(view.name)}</b>」吗？运行时列表将不再使用该筛选/排序。`,
        onOk() {
          table.views = (table.views || []).filter(v => v.id !== view.id);
          activeApp().updatedAt = new Date().toISOString();
          saveApp(); renderAll(); UI.toast('视图已删除', 'warn');
        }
      });
    }
    const viewPreview = e.target.closest('[data-view-preview]');
    if (viewPreview) {
      const table = activeTable();
      const view = (table.views || []).find(v => v.id === viewPreview.dataset.viewPreview);
      if (view) return previewView(view);
      return;
    }

    /* 关联 */
    if (e.target.closest('[data-rel-add]')) return openRelationModal();
    if (e.target.closest('[data-rel-validate]')) {
      const rows = relationRows(activeApp());
      const broken = rows.filter(r => !findTableRef(r.field.relation.tableId));
      return UI.toast(broken.length ? `发现 ${broken.length} 个失效关联，请检查` : `关联校验通过：${rows.length} 个关联字段均指向有效数据表`);
    }
    const relEdit = e.target.closest('[data-rel-edit]');
    if (relEdit) {
      const [tableId, fieldId] = relEdit.dataset.relEdit.split(':');
      const ref = findTableRef(tableId);
      const field = ref && (ref.table.fields || []).find(f => f.id === fieldId);
      if (field) return openFieldModal(field, ref.table);
      return;
    }
    const relDel = e.target.closest('[data-rel-del]');
    if (relDel) return removeRelation(relDel.dataset.relDel);

    /* 权限 */
    if (e.target.closest('[data-perm-save]')) {
      ensurePerms(activeApp());
      saveApp(); renderAll();
      return UI.toast('权限配置已保存，运行时按当前角色立即生效');
    }
    if (e.target.closest('[data-perm-default]')) {
      return UI.confirm({
        title: '填充默认权限', text: '将按平台默认规则重置当前应用的角色权限矩阵，确认继续？',
        onOk() {
          const app = activeApp();
          app.permissions = Biz.roles().map(role => ({ role, tables: Object.fromEntries((app.tables || []).map(t => [t.id, APP_PERM_DEFAULT[role] || 'read'])) }));
          saveApp(); renderAll(); UI.toast('已填充默认权限');
        }
      });
    }
  });

  page.addEventListener('change', (e) => {
    const t = e.target;
    if (t.matches('[data-view-table]')) { state.tableId = t.value; renderAll(); return; }
    const perm = t.closest('[data-perm-role]');
    if (perm) {
      const app = activeApp();
      ensurePerms(app);
      const row = app.permissions.find(p => p.role === perm.dataset.permRole);
      if (row) row.tables[perm.dataset.permTable] = perm.value;
      app.updatedAt = new Date().toISOString();
      saveApp();
      perm.className = 'md-perm-select perm-' + (PERM_MAP[perm.value] ? PERM_MAP[perm.value].label : '无');
      UI.toast('权限已更新并保存');
    }
  });
  page.addEventListener('input', (e) => {
    const t = e.target;
    if (t.id === 'mdTreeSearch') { state.treeSearch = t.value; renderTree(); return; }
    if (t.id === 'mdFieldSearch') {
      state.fieldSearch = t.value;
      const kw = t.value.trim().toLowerCase();
      page.querySelectorAll('.md-field-row').forEach(row => {
        row.classList.toggle('hidden', !!kw && !row.textContent.toLowerCase().includes(kw));
      });
    }
  });
}

export default { render, mount, manualTabs: true };
