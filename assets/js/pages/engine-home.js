/* ============================================================
   中建数智平台 · 低代码中心（Biz 真实数据版）
   全部统计 / 列表 / 图表来自业务中台：表单定义、流程定义、实例、待办
   ============================================================ */
import { icon } from '../core/icons.js';
import * as UI from '../core/ui.js';
import * as C from '../core/charts.js';
import { Biz } from '../core/biz.js';
import { navigate } from '../core/router.js';
import { ensureDefaultForms, listForms, getForm, renderFormBody } from '../modules/form-runtime.js';

const ENGINE_ROUTE = {
  flow: '/engine/flow-designer', form: '/engine/form-designer', portal: '/engine/portal-designer',
  model: '/engine/model-designer', reports: '/reports', integration: '/platform/integration'
};

let assetTab = 'apps';
let root = null;
let ctxRef = null;

/* ---------------- 真实数据聚合 ---------------- */
function allInstances() { return Biz.instances({ pageSize: 9999 }).rows; }
function statsData() {
  const forms = Biz.formDefs();
  const flows = Biz.flowDefs;
  const modelApps = typeof Biz.modelApps === 'function' ? Biz.modelApps() : [];
  const fs = Biz.flowStats();
  const apps = flows.filter(f => f.formKey).length + modelApps.length;
  const myTodos = Biz.myTasks('todo').length;
  return [
    { key: 'apps', icon: 'puzzle', color: 'blue', value: apps, unit: '个', label: '低代码应用', sub: `${flows.filter(f => f.formKey).length} 个流程应用 · ${modelApps.length} 个数据模型`, route: '/engine/flow-designer' },
    { key: 'flows', icon: 'workflow', color: 'cyan', value: flows.length, unit: '个', label: '流程定义', sub: `${flows.filter(f => f.published !== false).length} 个已发布 · ${new Set(flows.map(f => f.category)).size} 个分类`, route: '/engine/flow-designer' },
    { key: 'forms', icon: 'file-text', color: 'teal', value: forms.length, unit: '个', label: '表单定义', sub: `${forms.filter(f => f.status === 'published').length} 个已发布 · 自动表单 ${forms.filter(f => f.auto).length} 个`, route: '/engine/form-designer' },
    { key: 'instances', icon: 'activity', color: 'purple', value: fs.total, unit: '个', label: '流程实例', sub: `运行中 ${fs.running} · 已办结 ${fs.approved} · 驳回 ${fs.rejected}`, route: '/workflow' },
    { key: 'todos', icon: 'inbox', color: 'orange', value: fs.pending, unit: '条', label: '待办任务', sub: `我的待办 ${myTodos} 条 · 引擎共 ${fs.tasks} 个任务`, route: '/workflow' }
  ];
}

function engineCards() {
  const forms = Biz.formDefs();
  const flows = Biz.flowDefs;
  const fs = Biz.flowStats();
  const modelApps = typeof Biz.modelApps === 'function' ? Biz.modelApps() : [];
  const records = (Biz.db.modelRecords || []).length;
  const portalCfg = typeof Biz.portalConfig === 'function' ? Biz.portalConfig() : null;
  const integrations = (Biz.db.integrations && Biz.db.integrations.apis) || [];
  const connectors = (Biz.db.integrations && Biz.db.integrations.connectors) || [];
  return [
    { key: 'flow', name: '流程引擎', en: 'WORKFLOW ENGINE', icon: 'workflow', color: 'blue', tag: '核心', desc: '可视化编排审批流程，支持条件分支、并行会签、超时提醒与子流程嵌套，全链路可追溯。', stats: [['流程定义', flows.length], ['运行实例', fs.running]], route: ENGINE_ROUTE.flow },
    { key: 'form', name: '表单引擎', en: 'FORM ENGINE', icon: 'file-text', color: 'cyan', tag: '核心', desc: '拖拽式动态表单设计，16 类字段控件、校验规则、字段级权限，运行时按定义动态渲染。', stats: [['表单定义', forms.length], ['字段控件', forms.reduce((s, f) => s + (f.fields || []).length, 0)]], route: ENGINE_ROUTE.form },
    { key: 'portal', name: '门户引擎', en: 'PORTAL ENGINE', icon: 'layout', color: 'teal', tag: '', desc: '组件化搭建业务门户，卡片、看板、图表自由组合，按角色与组织发布专属门户。', stats: [['门户配置', portalCfg ? 1 : 0], ['门户组件', portalCfg && Array.isArray(portalCfg.sections) ? portalCfg.sections.length : 0]], route: ENGINE_ROUTE.portal },
    { key: 'model', name: '建模引擎', en: 'MODEL ENGINE', icon: 'database', color: 'purple', tag: '', desc: '低代码数据建模，实体关系、业务规则与数据服务一体化配置，一键生成数据记录管理。', stats: [['模型应用', modelApps.length], ['数据记录', records]], route: ENGINE_ROUTE.model },
    { key: 'reports', name: '报表引擎', en: 'REPORT ENGINE', icon: 'bar-chart-3', color: 'orange', tag: '', desc: '多源数据聚合与拖拽式分析，快速生成经营报表、订阅报表与移动端数据看板。', stats: [['分析报表', (Biz.db.reports || []).length], ['流程实例', allInstances().length]], route: ENGINE_ROUTE.reports },
    { key: 'integration', name: '集成引擎', en: 'INTEGRATION ENGINE', icon: 'plug', color: 'gold', tag: '', desc: '标准 REST / OpenAPI 与连接器管理，打通 ERP、BIM、财务与统一身份认证。', stats: [['集成接口', integrations.length], ['连接器', connectors.length]], route: ENGINE_ROUTE.integration }
  ];
}

function todoList() { return Biz.myTasks('todo'); }

/* ---------------- 片段渲染 ---------------- */
function heroChips() {
  const fs = Biz.flowStats();
  return `<div class="eh-art-chips">
    <span class="eh-art-chip c1">${icon('file-text', 12)} ${Biz.formDefs().length} 个表单定义</span>
    <span class="eh-art-chip c2">${icon('workflow', 12)} ${Biz.flowDefs.length} 个流程定义</span>
    <span class="eh-art-chip c3">${icon('activity', 12)} ${fs.total} 个流程实例</span>
    <span class="eh-art-chip c4">${icon('inbox', 12)} ${fs.pending} 条待办任务</span>
  </div>`;
}

function statsHTML() {
  return statsData().map(s => `<div class="eh-stat" data-stat="${s.key}" data-stat-val="${s.value}">
    <div class="eh-stat-ico ${s.color}">${icon(s.icon, 20)}</div>
    <div class="eh-stat-main">
      <div class="eh-stat-value">${UI.fmtNum(s.value)}<span class="unit">${s.unit}</span></div>
      <div class="eh-stat-label">${s.label}</div>
    </div>
    <div class="eh-stat-foot"><span class="eh-stat-sub">${s.sub}</span><span class="eh-stat-link">${icon('arrow-right', 12)}</span></div>
  </div>`).join('');
}

function enginesHTML() {
  return engineCards().map(e => `<div class="eh-engine" data-route="${e.route}">
    <div class="eh-engine-head">
      <div class="eh-engine-ico ${e.color}">${icon(e.icon, 22)}</div>
      <div class="eh-engine-name">${e.name}<span class="eh-engine-en">${e.en}</span></div>
      ${e.tag ? `<span class="eh-engine-tag">${e.tag}</span>` : ''}
    </div>
    <div class="eh-engine-desc">${e.desc}</div>
    <div class="eh-engine-stats">${e.stats.map(([label, val]) => `<div class="eh-engine-stat"><div class="eh-engine-stat-val">${typeof val === 'number' ? UI.fmtNum(val) : val}</div><div class="eh-engine-stat-label">${label}</div></div>`).join('')}</div>
    <div class="eh-engine-foot"><span class="eh-engine-updated">${icon('refresh-cw', 12)} Biz 实时统计</span><button class="btn btn-sm eh-engine-btn" data-route="${e.route}">进入引擎 ${icon('arrow-right', 13)}</button></div>
  </div>`).join('');
}

/* ---------------- 数据资产卡片（应用/流程/表单） ---------------- */
function assetTableHTML() {
  if (assetTab === 'apps') {
    const apps = Biz.flowDefs.filter(f => f.formKey);
    if (!apps.length) return emptyAssets('暂无流程应用', '在流程设计器中绑定表单并发布后，将自动生成低代码应用。', '/engine/flow-designer', '去设计流程');
    return `<div class="table-wrap"><table class="data-table lite-table">
      <thead><tr><th style="width:26%">应用名称</th><th>绑定表单</th><th style="width:96px">负责人</th><th style="width:88px">版本</th><th style="width:110px">状态</th><th style="width:130px">更新时间</th><th style="width:120px">操作</th></tr></thead>
      <tbody>${apps.map(f => `<tr>
        <td><div class="eh-app"><span class="eh-app-ico blue">${icon('workflow', 15)}</span><div class="eh-app-text"><span class="eh-app-name">${UI.esc(f.name)}</span><span class="eh-app-sub">${UI.esc(f.key)} · ${(f.nodes || []).length} 个节点</span></div></div></td>
        <td><span class="tag tag-gray">${UI.esc(f.formName || '--')}</span></td>
        <td>${UI.esc(f.owner || '--')}</td>
        <td><span class="mono text-2">V${f.version || 1}</span></td>
        <td>${flowStatus(f)}</td>
        <td class="mono text-2">${String(f.updatedAt || '').replace('T', ' ').slice(5, 16) || '--'}</td>
        <td><span class="link-btn" data-flow-design="${UI.esc(f.key)}">设计流程</span> <span class="link-btn" data-form-design="${UI.esc(f.formKey)}">编辑表单</span></td>
      </tr>`).join('')}</tbody></table></div><div class="eh-asset-foot">${icon('info', 12)} 共 ${apps.length} 个低代码应用（流程 + 表单组合）· 当前展示全部</div>`;
  }
  if (assetTab === 'flows') {
    const flows = Biz.flowDefs.slice().sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
    if (!flows.length) return emptyAssets('暂无流程定义', '前往流程设计器创建并发布第一个流程。', '/engine/flow-designer', '去设计流程');
    return `<div class="table-wrap"><table class="data-table lite-table">
      <thead><tr><th style="width:26%">流程名称</th><th style="width:96px">分类</th><th style="width:80px">节点数</th><th>绑定表单</th><th style="width:80px">版本</th><th style="width:110px">状态</th><th style="width:130px">更新时间</th><th style="width:88px">操作</th></tr></thead>
      <tbody>${flows.slice(0, 10).map(f => `<tr>
        <td><div class="eh-app"><span class="eh-app-ico cyan">${icon(f.icon || 'workflow', 15)}</span><div class="eh-app-text"><span class="eh-app-name">${UI.esc(f.name)}</span><span class="eh-app-sub">${UI.esc(f.key)}</span></div></div></td>
        <td><span class="tag tag-gray">${UI.esc(f.category || '--')}</span></td>
        <td class="text-2">${(f.nodes || []).length}</td>
        <td>${f.formKey ? `<span class="tag tag-blue">${UI.esc(f.formName || f.formKey)}</span>` : '<span class="text-3">未绑定</span>'}</td>
        <td><span class="mono text-2">V${f.version || 1}</span></td>
        <td>${flowStatus(f)}</td>
        <td class="mono text-2">${String(f.updatedAt || '').replace('T', ' ').slice(5, 16) || '--'}</td>
        <td><span class="link-btn" data-flow-design="${UI.esc(f.key)}">设计</span></td>
      </tr>`).join('')}</tbody></table></div><div class="eh-asset-foot">${icon('info', 12)} 共 ${flows.length} 条流程定义 · 当前展示最近 ${Math.min(10, flows.length)} 条 · 覆盖 ${new Set(flows.map(f => f.category)).size} 个分类</div>`;
  }
  const forms = Biz.formDefs().slice().sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
  if (!forms.length) return emptyAssets('暂无表单定义', '前往表单设计器创建并发布第一个动态表单。', '/engine/form-designer', '去设计表单');
  return `<div class="table-wrap"><table class="data-table lite-table">
    <thead><tr><th style="width:26%">表单名称</th><th style="width:96px">分类</th><th style="width:80px">字段数</th><th style="width:80px">必填</th><th style="width:80px">版本</th><th style="width:110px">状态</th><th style="width:130px">更新时间</th><th style="width:110px">操作</th></tr></thead>
    <tbody>${forms.slice(0, 10).map(f => `<tr>
      <td><div class="eh-app"><span class="eh-app-ico teal">${icon(f.icon || 'file-text', 15)}</span><div class="eh-app-text"><span class="eh-app-name">${UI.esc(f.name)}</span><span class="eh-app-sub">${UI.esc(f.key)}</span></div></div></td>
      <td><span class="tag tag-gray">${UI.esc(f.category || '--')}</span></td>
      <td class="text-2">${(f.fields || []).length}</td>
      <td class="text-2">${(f.fields || []).filter(x => x.required).length}</td>
      <td><span class="mono text-2">V${f.version || 1}</span></td>
      <td>${formStatus(f)}</td>
      <td class="mono text-2">${String(f.updatedAt || '').replace('T', ' ').slice(5, 16) || '--'}</td>
      <td><span class="link-btn" data-form-design="${UI.esc(f.key)}">设计</span> <span class="link-btn" data-form-preview="${UI.esc(f.key)}">预览</span></td>
    </tr>`).join('')}</tbody></table></div><div class="eh-asset-foot">${icon('info', 12)} 共 ${forms.length} 个表单定义（含 ${forms.filter(f => f.auto).length} 个自动生成表单）· 当前展示最近 ${Math.min(10, forms.length)} 个</div>`;
}

function emptyAssets(title, desc, route, label) {
  return `<div class="eh-asset-empty">${icon('inbox', 28)}<div class="eh-asset-empty-title">${title}</div><div class="eh-asset-empty-desc">${desc}</div><button class="btn btn-sm btn-primary" data-nav="${route}">${label}</button></div>`;
}
function flowStatus(f) {
  if (f.published === false) return '<span class="eh-status"><i class="status-dot orange"></i>草稿</span>';
  return '<span class="eh-status"><i class="status-dot green"></i>已发布</span>';
}
function formStatus(f) {
  if (f.status === 'published') return '<span class="eh-status"><i class="status-dot green"></i>已发布</span>';
  return '<span class="eh-status"><i class="status-dot orange"></i>草稿</span>';
}

/* ---------------- 待办任务 ---------------- */
function todoHTML() {
  const todos = todoList();
  return todos.length ? todos.slice(0, 6).map(t => `<div class="eh-todo" data-todo-task="${t.id}">
    <span class="eh-todo-ico">${icon('clipboard-list', 15)}</span>
    <div class="eh-todo-main">
      <div class="eh-todo-title" title="${UI.esc(t.title)}">${UI.esc(t.title)}</div>
      <div class="eh-todo-meta">${UI.esc(t.nodeName)} · 发起人 ${UI.esc(t.initiator)} · ${String(t.createdAt || '').replace('T', ' ').slice(5, 16)}</div>
    </div>
    <div class="eh-todo-acts">
      <button class="btn btn-xs btn-primary" data-todo-approve="${t.id}">同意</button>
      <button class="btn btn-xs" data-todo-open="${t.id}">处理</button>
    </div>
  </div>`).join('') : `<div class="eh-asset-empty" style="padding:26px 10px">${icon('circle-check', 26)}<div class="eh-asset-empty-title">暂无待办任务</div><div class="eh-asset-empty-desc">所有审批均已处理完成</div></div>`;
}

/* ---------------- 图表 ---------------- */
function trendOption() {
  const days = Array.from({ length: 14 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - (13 - i)); return d.toISOString().slice(0, 10); });
  const insts = allInstances();
  const started = days.map(day => insts.filter(i => String(i.startedAt || '').slice(0, 10) === day).length);
  const finished = days.map(day => insts.filter(i => String(i.completedAt || '').slice(0, 10) === day).length);
  return C.line({
    categories: days.map(d => d.slice(5)),
    series: [
      { name: '发起实例', data: started, color: '#2f7fe0', area: true },
      { name: '办结实例', data: finished, color: '#21b3a3', area: true }
    ],
    smooth: true
  });
}
function flowCategoryOption() {
  const cats = ['市场审批', '销售审批', '合同审批', '项目审批', '采购审批', '客服审批', '人事审批', '财务审批', '行政审批'];
  const short = ['市场', '销售', '合同', '项目', '采购', '客服', '人事', '财务', '行政'];
  const counts = cats.map(c => Biz.flowDefs.filter(f => f.category === c).length);
  if (!Biz.flowDefs.length) return null;
  return C.bar({
    categories: short,
    series: [{ name: '流程定义', data: counts, color: '#2f7fe0' }],
    yName: '条',
    barWidth: 16
  });
}
function renderCharts() {
  const trendBox = root.querySelector('[data-echart="ehTrend"]');
  const catBox = root.querySelector('[data-echart="ehCategory"]');
  if (trendBox) { trendBox.innerHTML = ''; C.render('ehTrend', trendOption()); }
  if (catBox) {
    const opt = flowCategoryOption();
    catBox.innerHTML = '';
    if (opt) C.render('ehCategory', opt);
    else catBox.innerHTML = `<div class="eh-asset-empty" style="padding:40px 10px">${icon('pie-chart', 26)}<div class="eh-asset-empty-title">暂无实例数据</div><div class="eh-asset-empty-desc">流程发起后将在此展示类型分布</div></div>`;
  }
}

/* ---------------- 页面渲染 ---------------- */
function render() {
  ensureDefaultForms();
  const stats = statsData();
  const fs = Biz.flowStats();
  return `<div class="page engine-home">
    <div class="eh-hero">
      <div class="eh-hero-copy">
        <div class="eh-eyebrow">LOW-CODE PLATFORM · 低代码开发平台</div>
        <div class="eh-hero-title">低代码中心</div>
        <div class="eh-hero-desc">流程 · 表单 · 门户 · 建模 · 报表 · 集成六大引擎协同，设计即发布，发布即运行。当前已沉淀 ${stats[2].value} 个表单定义、${stats[1].value} 个流程定义，累计运行 ${fs.total} 个流程实例。</div>
        <div class="eh-hero-actions">
          <button class="btn btn-primary eh-hero-btn" data-nav="/engine/flow-designer">${icon('workflow', 14)} 流程设计器</button>
          <button class="btn eh-hero-btn2" data-nav="/engine/form-designer">${icon('file-text', 14)} 表单设计器</button>
          <button class="btn eh-hero-btn2" data-nav="/workflow">${icon('send', 14)} 发起流程</button>
        </div>
      </div>
      <div class="eh-hero-art">
        <div class="eh-art-ring"></div>
        ${icon('puzzle', 96, 'eh-art-icon')}
        ${heroChips()}
      </div>
    </div>

    <div class="grid-4 eh-stats cols-5">${statsHTML()}</div>

    <div class="eh-section">
      <div class="eh-section-head">
        <div class="eh-section-title">六大引擎<span class="eh-section-sub">统一低代码底座 · 设计 → 发布 → 运行时全链路已打通</span></div>
        <div class="eh-section-extra">
          <span class="eh-section-tip">${icon('info', 13)} 统计来自 Biz 业务中台实时计算</span>
          <span class="more-link" data-engine-guide>引擎使用指南 ${icon('chevron-right', 12)}</span>
        </div>
      </div>
      <div class="eh-engine-grid">${enginesHTML()}</div>
    </div>

    <div class="grid-main-side eh-main">
      <div class="eh-col">
        <section class="card eh-asset-card">
          <div class="widget-head-tabs">
            <div class="card-title">数据资产</div>
            <div class="tabs" id="ehAssetTabs">
              <div class="tab ${assetTab === 'apps' ? 'active' : ''}" data-asset-tab="apps">低代码应用</div>
              <div class="tab ${assetTab === 'flows' ? 'active' : ''}" data-asset-tab="flows">流程定义</div>
              <div class="tab ${assetTab === 'forms' ? 'active' : ''}" data-asset-tab="forms">表单定义</div>
            </div>
            <div class="card-extra"><span class="eh-head-tip">数据实时来自 Biz</span><button class="icon-btn" data-refresh-assets title="刷新">${icon('refresh-cw', 14)}</button></div>
          </div>
          <div id="ehAssetTable">${assetTableHTML()}</div>
        </section>

        <section class="card eh-monitor-card">
          <div class="card-head">
            <div class="card-title">运行监控</div>
            <div class="card-extra">
              <span class="eh-head-tip">真实流程实例 · 近 14 天</span>
              <button class="icon-btn" data-refresh-monitor title="刷新监控数据">${icon('refresh-cw', 14)}</button>
            </div>
          </div>
          <div class="eh-monitor-body">
            <div class="eh-chart-block">
              <div class="eh-chart-head"><div class="eh-chart-title">流程实例趋势</div><div class="eh-chart-legend"><span class="eh-legend-item"><i class="eh-legend-dot blue"></i>发起实例</span><span class="eh-legend-item"><i class="eh-legend-dot teal"></i>办结实例</span></div></div>
              <div class="chart sm" data-echart="ehTrend"></div>
            </div>
            <div class="eh-chart-block">
              <div class="eh-chart-head"><div class="eh-chart-title">流程定义分类统计</div><div class="eh-chart-sub">按 Biz 流程定义分类</div></div>
              <div class="chart sm" data-echart="ehCategory"></div>
            </div>
          </div>
        </section>
      </div>

      <div class="eh-col">
        <section class="card eh-todo-card">
          <div class="card-head">
            <div class="card-title">我的待办</div>
            <div class="card-extra"><span class="tab-count" id="ehTodoCount">${todoList().length}</span><span class="more-link" data-nav="/workflow">进入流程中心 ${icon('chevron-right', 12)}</span></div>
          </div>
          <div class="eh-todo-list" id="ehTodoList">${todoHTML()}</div>
        </section>

        <section class="card eh-cap-card">
          <div class="card-head">
            <div class="card-title">平台能力说明</div>
            <div class="card-extra"><span class="more-link" data-engine-guide>开发指南 ${icon('chevron-right', 12)}</span></div>
          </div>
          <div class="eh-cap-list">
            ${[
              ['workflow', 'blue', '设计 → 发布 → 运行闭环', '流程与表单设计器保存至 Biz 后，流程中心即可发起；发起时按 formKey 动态渲染表单，产生真实待办。'],
              ['file-text', 'cyan', '动态表单运行时', '16 类字段控件 + 7 种校验规则 + 字段级角色权限，运行时与设计器共用同一份表单定义。'],
              ['activity', 'purple', '真实流程引擎', '条件金额路由、或签 / 会签、超时提醒与审批轨迹；全部实例、待办与统计数据实时写入 Biz。'],
              ['database', 'teal', '统一业务中台', '低代码资产与业务数据统一存储，首页统计、资产列表与运行监控全部来自 Biz 实时计算。']
            ].map(([ic, color, title, desc], i) => `<div class="eh-cap-item" data-cap="${i}">
              <span class="eh-cap-ico ${color}">${icon(ic, 16)}</span>
              <div class="eh-cap-text"><div class="eh-cap-title">${title}</div><div class="eh-cap-desc">${desc}</div></div>
              <span class="eh-cap-arrow">${icon('chevron-right', 13)}</span>
            </div>`).join('')}
          </div>
        </section>
      </div>
    </div>
  </div>`;
}

/* ---------------- 交互 ---------------- */
function bindAssetTable() {
  const box = root.querySelector('#ehAssetTable');
  if (!box) return;
  box.querySelectorAll('tr[data-row-key]').forEach(tr => {
    tr.classList.add('pointer');
    tr.addEventListener('click', () => {
      const flowKey = tr.dataset.flowKey;
      if (flowKey) navigate('/engine/flow-designer?key=' + encodeURIComponent(flowKey));
    });
  });
  box.querySelectorAll('[data-flow-design]').forEach(el => el.addEventListener('click', (e) => {
    e.stopPropagation();
    navigate('/engine/flow-designer?key=' + encodeURIComponent(el.dataset.flowDesign));
  }));
  box.querySelectorAll('[data-form-design]').forEach(el => el.addEventListener('click', (e) => {
    e.stopPropagation();
    navigate('/engine/form-designer?key=' + encodeURIComponent(el.dataset.formDesign));
  }));
  box.querySelectorAll('[data-form-preview]').forEach(el => el.addEventListener('click', (e) => {
    e.stopPropagation();
    openFormPreview(el.dataset.formPreview);
  }));
  box.querySelectorAll('[data-nav]').forEach(el => el.addEventListener('click', (e) => {
    e.stopPropagation();
    navigate(el.dataset.nav);
  }));
}

function openFormPreview(key) {
  const def = getForm(key);
  if (!def) return;
  UI.modal({
    title: '表单预览 · ' + def.name,
    size: 'lg',
    body: `<div class="fe-preview-wrap"><div class="fe-preview-head"><div class="fe-preview-title">${UI.esc(def.name)}</div><div class="fe-preview-desc">${UI.esc(def.desc || '')}</div><div class="fe-preview-meta">V${def.version} · ${def.fields.length} 个字段 · 只读预览</div></div><div class="fe-preview-form">${renderFormBody(def, {}, { readonly: true })}</div></div>`,
    foot: `<button class="btn" data-close>关闭</button><button class="btn btn-primary" data-preview-design="${UI.esc(key)}">去编辑表单</button>`,
    onMount(el, close) {
      el.querySelector('[data-preview-design]')?.addEventListener('click', () => { close(); navigate('/engine/form-designer?key=' + encodeURIComponent(key)); });
    }
  });
}

function bindTodos() {
  const box = root.querySelector('#ehTodoList');
  if (!box) return;
  box.querySelectorAll('[data-todo-approve]').forEach(btn => btn.addEventListener('click', (e) => {
    e.stopPropagation();
    try {
      Biz.approveTask(btn.dataset.todoApprove, '同意（低代码中心快捷审批）');
      (ctxRef && ctxRef.toast ? ctxRef.toast : UI.toast)('审批通过，流程已流转');
      refreshAfterAction();
    } catch (err) { UI.toast(err.message || '审批失败', 'error'); }
  }));
  box.querySelectorAll('[data-todo-open]').forEach(btn => btn.addEventListener('click', (e) => {
    e.stopPropagation();
    const task = Biz.db.workflow.tasks.find(t => t.id === btn.dataset.todoOpen);
    if (task) navigate('/workflow/task/' + task.id);
  }));
}

function refreshAfterAction() {
  const stats = statsData();
  root.querySelectorAll('[data-stat]').forEach(card => {
    const s = stats.find(x => x.key === card.dataset.stat);
    if (!s) return;
    const val = card.querySelector('.eh-stat-value');
    if (val) val.innerHTML = `${UI.fmtNum(s.value)}<span class="unit">${s.unit}</span>`;
    const sub = card.querySelector('.eh-stat-sub');
    if (sub) sub.textContent = s.sub;
  });
  const list = root.querySelector('#ehTodoList');
  if (list) { list.innerHTML = todoHTML(); bindTodos(); }
  const count = root.querySelector('#ehTodoCount');
  if (count) count.textContent = todoList().length;
  renderCharts();
}

function openEngineGuide() {
  const steps = [
    ['file-text', '设计表单', '在表单设计器中拖拽字段、配置校验与权限，保存草稿后发布，表单定义写入 Biz。'],
    ['workflow', '设计流程', '在流程设计器中编排审批节点、配置审批人与条件金额，绑定表单后发布。'],
    ['send', '流程中心发起', '流程中心可发起已发布流程，按 formKey 动态渲染表单，提交后生成真实实例与待办。'],
    ['circle-check', '审批与归档', '待办在流程中心 / 流程监控中审批，审批通过后流程归档并通知发起人。']
  ];
  UI.modal({
    title: '低代码开发指南',
    size: 'lg',
    body: `<div class="eh-guide"><div class="eh-guide-intro">${icon('info', 15)} 本轮已完成「设计 → 发布 → 运行时」真实闭环：设计器数据全部写入 Biz 业务中台，流程中心与首页统计实时联动。</div>
      <div class="eh-guide-steps">${steps.map(([ic, title, desc], i) => `<div class="eh-guide-step"><div class="eh-guide-no">${String(i + 1).padStart(2, '0')}</div><div class="eh-guide-ico">${icon(ic, 17)}</div><div class="eh-guide-text"><div class="eh-guide-title">${title}</div><div class="eh-guide-desc">${desc}</div></div></div>`).join('')}</div></div>`,
    foot: '<button class="btn" data-close>关闭</button><button class="btn btn-primary" data-guide-form>去表单设计器</button>',
    onMount(el, close) {
      el.querySelector('[data-guide-form]')?.addEventListener('click', () => { close(); navigate('/engine/form-designer'); });
    }
  });
}

function openCapDetail(index) {
  const items = [
    { icon: 'workflow', color: 'blue', title: '设计 → 发布 → 运行闭环', desc: '流程定义通过 Biz.saveFlowDef 落库，发布后流程中心按 published !== false 过滤可发起流程；表单定义通过 Biz.saveFormDef 落库，发起时由 form-runtime 动态渲染。', points: ['流程定义发布后立即出现在流程中心', '发起时按 formKey 渲染动态表单', '提交生成真实流程实例与待办', '审批通过后实例状态与实际一致'] },
    { icon: 'file-text', color: 'cyan', title: '动态表单运行时', desc: 'form-runtime 提供 listForms / getForm / renderFormBody / collectFormBody / openDynamicForm，设计器预览、流程中心发起、流程详情只读渲染共用同一实现。', points: ['16 类字段控件与 7 种校验规则', '字段级角色权限（可见 / 可编辑）', '明细表增删行与附件上传', '设计器与运行时同一份定义'] },
    { icon: 'activity', color: 'purple', title: '真实流程引擎', desc: 'Biz 流程引擎支持条件金额路由、或签 / 会签、超时提醒、审批轨迹与通知审计；低代码中心与流程设计器共享同一批实例。', points: ['按 minAmount 条件跳过节点', '或签 / 会签任务生成', '审批轨迹与通知实时写入', '流程设计器可模拟发起验证'] },
    { icon: 'database', color: 'teal', title: '统一业务中台', desc: '低代码资产与业务数据统一存储于 Biz（localStorage 持久化），刷新浏览器后表单、流程、实例与待办均保留。', points: ['统计全部来自 Biz 实时计算', '资产列表实时联动设计器', '流程实例与待办持久化', '审计日志记录设计发布操作'] }
  ];
  const c = items[index];
  if (!c) return;
  UI.modal({
    title: '平台能力 · ' + c.title,
    body: `<div class="eh-cap-detail">
      <div class="eh-cap-detail-head"><span class="eh-cap-ico lg ${c.color}">${icon(c.icon, 22)}</span><div><div class="eh-cap-detail-title">${c.title}</div><div class="eh-cap-detail-en">中建数智低代码中心 · Biz 业务中台</div></div></div>
      <p class="eh-cap-detail-desc">${c.desc}</p>
      <div class="eh-cap-detail-sub">能力要点</div>
      <div class="eh-cap-scenes">${c.points.map(p => `<span class="eh-scene">${icon('check', 12)} ${p}</span>`).join('')}</div>
    </div>`,
    foot: '<button class="btn" data-close>关闭</button>'
  });
}

function mount(context) {
  root = document.querySelector('.engine-home');
  if (!root) return;
  ctxRef = context;
  ensureDefaultForms();

  // 图表
  renderCharts();

  // 顶部快捷入口 / 引擎卡片 / 统计卡
  root.querySelectorAll('[data-nav]').forEach(el => el.addEventListener('click', () => navigate(el.dataset.nav)));
  root.querySelectorAll('.eh-engine').forEach(card => {
    card.addEventListener('click', () => navigate(card.dataset.route));
    card.querySelector('.eh-engine-btn')?.addEventListener('click', (e) => { e.stopPropagation(); navigate(card.dataset.route); });
  });
  root.querySelectorAll('[data-stat]').forEach(card => {
    const s = statsData().find(x => x.key === card.dataset.stat);
    if (s) card.addEventListener('click', () => navigate(s.route));
  });

  // 资产页签
  const tabs = root.querySelector('#ehAssetTabs');
  tabs?.querySelectorAll('[data-asset-tab]').forEach(tab => tab.addEventListener('click', () => {
    if (assetTab === tab.dataset.assetTab) return;
    assetTab = tab.dataset.assetTab;
    tabs.querySelectorAll('[data-asset-tab]').forEach(x => x.classList.remove('active'));
    tab.classList.add('active');
    const box = root.querySelector('#ehAssetTable');
    if (box) { box.innerHTML = assetTableHTML(); bindAssetTable(); }
  }));
  root.querySelector('[data-refresh-assets]')?.addEventListener('click', () => {
    const box = root.querySelector('#ehAssetTable');
    if (box) { box.innerHTML = assetTableHTML(); bindAssetTable(); }
    (context.toast || UI.toast)('数据资产已刷新（来源：Biz 业务中台）');
  });
  bindAssetTable();

  // 待办
  bindTodos();

  // 监控刷新
  root.querySelector('[data-refresh-monitor]')?.addEventListener('click', () => {
    renderCharts();
    (context.toast || UI.toast)('运行监控数据已刷新');
  });

  root.querySelectorAll('[data-engine-guide]').forEach(el => el.addEventListener('click', openEngineGuide));
  root.querySelectorAll('[data-cap]').forEach(el => el.addEventListener('click', () => openCapDetail(Number(el.dataset.cap))));
}

export default { render, mount, manualTabs: true };
