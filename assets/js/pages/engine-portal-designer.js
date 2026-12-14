/* ============================================================
   中建数智平台 · 低代码中心 · 门户引擎（门户设计器）
   真实门户搭建：组件数据来自 Biz，画布/预览/工作桌面三端一致
   ============================================================ */
import { icon } from '../core/icons.js';
import * as UI from '../core/ui.js';
import { Biz } from '../core/biz.js';
import { navigate } from '../core/router.js';
import {
  PORTAL_COMPONENTS, PORTAL_GROUPS, PORTAL_TEMPLATES, COMPONENT_MAP, SIZES, THEME_COLORS, BG_OPTIONS,
  defaultPortalConfig, normalizeConfig, widgetBodyHTML, chartOption,
  portalHTML, bindPortal, renderPortalCharts, disposePortalCharts,
  templateConfig, templateWidgets
} from '../modules/portal-runtime.js';

const LAYOUTS = {
  three: { key: 'three', label: '三栏', width: 4, cols: 3 },
  two: { key: 'two', label: '两栏', width: 6, cols: 2 },
  one: { key: 'one', label: '一栏', width: 12, cols: 1 }
};
const SAVE_KEY = 'zjdigital.portalDesigner.v1'; // 仅保存设计器 UI 偏好
let state = null;
let uidSeq = 0;
const q = (sel, root = document) => root.querySelector(sel);
const fmtDT = (v, p = 'YYYY-MM-DD HH:mm') => (v ? UI.fmtDate(String(v).replace('T', ' ').slice(0, 19), p) : '--');

/* ---------------- 状态 ---------------- */
function loadState() {
  const saved = Biz.db.portalConfig;
  const conf = saved ? normalizeConfig(saved) : defaultPortalConfig();
  let device = 'desktop', selectedId = conf.widgets[0] ? conf.widgets[0].id : null;
  try {
    const ui = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}');
    if (ui.device === 'mobile') device = 'mobile';
    if (ui.selectedId && conf.widgets.some(w => w.id === ui.selectedId)) selectedId = ui.selectedId;
  } catch (e) { /* ignore */ }
  return { ...conf, device, selectedId, dirty: false, showGrid: true, sideTab: 'lib' };
}
function ensureState() {
  if (!state) state = loadState();
  if (!state.widgets.length) state.widgets = defaultPortalConfig().widgets;
  return state;
}
const selectedWidget = () => state.widgets.find(w => w.id === state.selectedId) || null;
const layoutOf = () => LAYOUTS[state.layout] || LAYOUTS.three;
function configSnapshot(cfg = state) {
  return {
    name: cfg.name, version: cfg.version, layout: cfg.layout, theme: cfg.theme, bg: cfg.bg,
    widgets: cfg.widgets.map(w => ({ ...w }))
  };
}
function savedConfig() { return Biz.db.portalConfig || null; }
function statusInfo() {
  const cfg = savedConfig();
  if (!cfg) return { kind: 'none', label: '未应用到工作桌面', desc: '工作桌面当前使用默认布局，发布后生效' };
  if (cfg.published) return { kind: 'published', label: `已应用到工作桌面 · ${cfg.version}`, desc: `发布时间 ${fmtDT(cfg.publishedAt)}` };
  return { kind: 'draft', label: '草稿已保存 · 未发布', desc: '发布后工作桌面将使用当前布局' };
}
function markDirty() { state.dirty = true; syncHeader(); }
function syncHeader() {
  const el = q('#pdSaveState');
  if (el) {
    el.innerHTML = state.dirty
      ? `${icon('circle-dot', 11)}<span>有未保存的修改</span>`
      : `${icon('circle-check', 11)}<span>已保存 · ${fmtDT(savedConfig()?.updatedAt || new Date(), 'HH:mm')}</span>`;
    el.classList.toggle('dirty', state.dirty);
  }
  const tag = q('#pdAppliedTag');
  if (tag) {
    const st = statusInfo();
    tag.className = 'pd-applied ' + st.kind;
    tag.innerHTML = `${icon(st.kind === 'published' ? 'circle-check' : st.kind === 'draft' ? 'circle-dot' : 'info', 12)}<span>${st.label}</span>`;
    tag.title = st.desc;
  }
}
function saveDraft(silent = false) {
  const prev = savedConfig() || {};
  Biz.savePortalConfig({
    ...configSnapshot(),
    published: !!prev.published,
    publishedAt: prev.publishedAt || null,
    publishedSnapshot: prev.publishedSnapshot || null,
    createdAt: prev.createdAt || new Date().toISOString()
  });
  state.dirty = false;
  syncHeader();
  if (!silent) UI.toast('门户草稿已保存（发布后应用到工作桌面）');
}
function publishPortal() {
  UI.confirm({
    title: '发布门户并应用到工作桌面',
    text: `发布后，<b>${UI.esc(state.name)}</b> 的 ${state.widgets.length} 个组件布局将立即应用到「工作桌面」，所有授权用户刷新后可见。确认发布？`,
    okText: '发布并应用',
    onOk() {
      const prev = savedConfig() || {};
      const parts = String(state.version || 'V1.0.0').replace(/^V/, '').split('.');
      parts[2] = String(Number(parts[2] || 0) + 1);
      state.version = 'V' + parts.join('.');
      Biz.savePortalConfig({
        ...configSnapshot(),
        published: true,
        publishedAt: new Date().toISOString(),
        publishedSnapshot: configSnapshot(),
        createdAt: prev.createdAt || new Date().toISOString()
      });
      Biz.notify({ type: '系统', title: '工作桌面门户已更新', detail: `${state.name} ${state.version} 已发布并应用到工作桌面`, link: '/workbench' });
      UI.toast(`门户已发布并应用到工作桌面（${state.version}）`);
      state = loadState();
      rerenderPage(null);
    }
  });
}
function resetPortal() {
  UI.confirm({
    title: '恢复默认门户', danger: true,
    text: '将清除门户配置并恢复「工作桌面」的默认布局，当前草稿与已发布配置都会被移除。确认继续？',
    okText: '恢复默认',
    onOk() {
      Biz.clearPortalConfig();
      Biz.audit('低代码', '恢复默认门户布局');
      state = loadState();
      rerenderPage(null);
      UI.toast('已恢复默认工作桌面布局', 'warn');
    }
  });
}

/* ---------------- 渲染 ---------------- */
function render() {
  ensureState();
  return `<div class="page pd-page">
    <header class="pd-topbar">
      <div class="pd-topbar-left">
        <span class="pd-back" data-pd-back>${icon('chevron-left', 14)}<span>低代码中心</span></span>
        <span class="pd-topbar-div"></span>
        <div class="pd-brand-ico">${icon('layout-template', 16)}</div>
        <div class="pd-name-wrap">
          <input class="pd-name-input" id="pdNameInput" value="${UI.esc(state.name)}" maxlength="24" spellcheck="false" />
          <span class="pd-save-state" id="pdSaveState"></span>
          <span class="pd-applied" id="pdAppliedTag" data-pd-view-workbench></span>
        </div>
      </div>
      <div class="pd-topbar-center">
        <div class="segmented sm pd-device-seg">
          <span class="seg-item ${state.device === 'desktop' ? 'active' : ''}" data-device="desktop">${icon('monitor', 12)}桌面端</span>
          <span class="seg-item ${state.device === 'mobile' ? 'active' : ''}" data-device="mobile">${icon('smartphone', 12)}移动端</span>
        </div>
      </div>
      <div class="pd-topbar-right">
        <button class="btn btn-sm" data-pd="save">${icon('save', 13)}保存草稿</button>
        <button class="btn btn-sm" data-pd="preview">${icon('eye', 13)}预览</button>
        <button class="btn btn-sm btn-primary" data-pd="publish">${icon('rocket', 13)}发布并应用</button>
        <button class="btn btn-sm" data-pd="reset">${icon('refresh-cw', 13)}恢复默认</button>
        <button class="icon-btn pd-more-btn" data-pd="more" title="更多">${icon('more-horizontal', 16)}</button>
      </div>
    </header>

    <div class="pd-workspace">
      <aside class="pd-panel pd-lib">
        <div class="pd-panel-head pd-side-head">
          <div class="pd-side-tabs">
            <span class="pd-side-tab ${state.sideTab === 'tpl' ? '' : 'active'}" data-side="lib">${icon('puzzle', 13)}组件库</span>
            <span class="pd-side-tab ${state.sideTab === 'tpl' ? 'active' : ''}" data-side="tpl">${icon('layout-template', 13)}模板库<span class="pd-side-count">${PORTAL_TEMPLATES.length}</span></span>
          </div>
          <span class="pd-panel-hint" id="pdSideHint">${state.sideTab === 'tpl' ? '一键套用' : '点击添加'}</span>
        </div>
        <div class="pd-lib-search ${state.sideTab === 'tpl' ? 'hidden' : ''}" id="pdLibSearchWrap">${icon('search', 13)}<input id="pdLibSearch" placeholder="搜索组件（指标 / 待办 / 客户）" /></div>
        <div class="pd-tpl-scroll ${state.sideTab === 'tpl' ? '' : 'hidden'}" id="pdTplScroll">
          <div class="pd-tpl-note">${icon('sparkles', 12)}<span>5 套预置业务看板门户模板，一键套用后可在画布微调，预览通过后发布到工作桌面。</span></div>
          ${PORTAL_TEMPLATES.map(tpl => `<div class="pd-tpl-card">
            <div class="pd-tpl-top">
              <span class="pd-tpl-ico ${tpl.color}">${icon(tpl.icon, 18)}</span>
              <div class="pd-tpl-main"><b>${tpl.name}</b><span>${tpl.widgets.length} 个组件 · ${tpl.layout === 'two' ? '两栏' : tpl.layout === 'one' ? '一栏' : '三栏'} · 主题 ${tpl.theme.toUpperCase()}</span></div>
            </div>
            <div class="pd-tpl-desc">${tpl.desc}</div>
            <div class="pd-tpl-tags">${tpl.tags.map(t => `<span>${t}</span>`).join('')}</div>
            <div class="pd-tpl-actions">
              <button class="btn btn-xs" data-tpl-preview="${tpl.id}">${icon('eye', 11)}预览</button>
              <button class="btn btn-xs btn-primary" data-tpl-apply="${tpl.id}">${icon('wand-sparkles', 11)}套用模板</button>
            </div>
          </div>`).join('')}
        </div>
        <div class="pd-lib-scroll ${state.sideTab === 'tpl' ? 'hidden' : ''}" id="pdLibScroll">
          ${PORTAL_GROUPS.map(g => {
            const items = PORTAL_COMPONENTS.filter(c => c.group === g.key);
            return `<div class="pd-group" data-group="${g.key}">
              <div class="pd-group-head"><span class="pd-group-title">${g.label}</span><span class="pd-group-count">${items.length}</span></div>
              <div class="pd-group-desc">${g.desc}</div>
              <div class="pd-lib-grid">
                ${items.map(it => `<div class="pd-lib-item" data-add="${it.key}" title="添加「${it.name}」：${it.desc}">
                  <span class="pd-lib-ico ${it.color}">${icon(it.icon, 17)}</span>
                  <span class="pd-lib-name">${it.name}</span>
                  <span class="pd-lib-plus">${icon('plus', 11)}</span>
                </div>`).join('')}
              </div>
            </div>`;
          }).join('')}
          <div class="pd-lib-note">${icon('info', 12)}<span>所有组件均从业务中台实时取数，发布后工作桌面即按此布局渲染。</span></div>
        </div>
      </aside>

      <section class="pd-stage">
        <div class="pd-stage-bar">
          <div class="pd-stage-left">
            <span class="pd-stage-title">${icon('mouse-pointer-2', 13)}门户画布</span>
            <span class="pd-stage-meta" id="pdStageMeta"></span>
          </div>
          <div class="pd-stage-right">
            <span class="pd-grid-switch ${state.showGrid ? 'on' : ''}" data-pd="grid">${icon('layout-grid', 12)}栅格线</span>
            <span class="pd-stage-link" data-pd="clear">${icon('trash-2', 12)}清空画布</span>
          </div>
        </div>
        <div class="pd-stage-scroll" id="pdStageScroll">
          <div class="pd-device-frame ${state.device === 'mobile' ? 'mobile' : ''}" id="pdFrame">
            <div class="pd-frame-chrome">
              <i class="dot red"></i><i class="dot yellow"></i><i class="dot green"></i>
              <span class="pd-frame-url">${icon('lock', 10)}demo.com.cn/workbench</span>
              <span class="pd-frame-device">${state.device === 'mobile' ? '移动端 375 × 812' : '桌面端 1440 × 900'}</span>
            </div>
            <div class="pd-portal pd-bg-${state.bg}" id="pdPortal" style="--pd-theme:${state.theme}">
              <div class="pd-portal-head">
                <div class="pd-portal-brand">
                  <span class="pd-portal-logo">${icon('building-2', 14)}</span>
                  <div><div class="pd-portal-brandname" id="pdPortalBrand">${UI.esc(state.name)}</div><div class="pd-portal-brandsub">中建数智平台 · 全程数字化运营平台</div></div>
                </div>
                <div class="pd-portal-user">${UI.avatar(Biz.currentUser().name, 'sm')}<span>${UI.esc(Biz.currentUser().name)}/演示账号</span><i>${UI.esc(Biz.currentUser().dept)}</i></div>
              </div>
              <div class="pd-canvas-wrap">
                <div class="pd-grid-guides ${state.showGrid ? '' : 'hidden'}" aria-hidden="true">${'<i></i>'.repeat(12)}</div>
                <div class="pd-canvas" id="pdCanvas"></div>
              </div>
              <div class="pd-canvas-foot">${icon('info', 11)}画布数据来自业务中台；保存草稿后需「发布并应用」才会更新工作桌面</div>
            </div>
          </div>
        </div>
      </section>

      <aside class="pd-panel pd-inspector">
        <div class="pd-panel-head">
          <div class="pd-panel-title">${icon('sliders-horizontal', 14)}属性设置</div>
          <span class="pd-panel-hint" id="pdInspHint"></span>
        </div>
        <div class="pd-insp-scroll" id="pdInspector"></div>
      </aside>
    </div>
  </div>`;
}

/* ---------------- 画布 ---------------- */
function widgetShell(w) {
  const def = COMPONENT_MAP[w.type] || COMPONENT_MAP.todo;
  const selected = w.id === state.selectedId;
  const span = state.device === 'mobile' ? 12 : w.width;
  return `<div class="pd-widget h-${w.size || 'md'} pd-style-${w.style || 'card'} ${selected ? 'selected' : ''}" data-wid="${w.id}" style="grid-column:span ${span}">
    <div class="pd-widget-bar">
      <span class="pd-widget-grip">${icon('move', 11)}</span>
      <span class="pd-widget-name">${UI.esc(w.title)}</span>
      <span class="pd-widget-type-tag">${def.name}</span>
      <span class="pd-widget-actions">
        <button class="pd-wico" data-act="settings" title="组件属性">${icon('settings', 12)}</button>
        <button class="pd-wico" data-act="dup" title="复制组件">${icon('copy', 12)}</button>
        <button class="pd-wico danger" data-act="del" title="删除组件">${icon('trash-2', 12)}</button>
      </span>
    </div>
    <div class="pd-widget-body pd-body-${w.type}">${widgetBodyHTML(w)}</div>
    ${selected ? `<span class="pd-size-badge">${span}/12 栏</span>` : ''}
  </div>`;
}
function renderCanvas() {
  const canvas = q('#pdCanvas');
  if (!canvas) return;
  disposePortalCharts(canvas);
  const cols = state.device === 'mobile' ? 1 : layoutOf().cols;
  const remain = state.widgets.length % cols;
  const addSlot = state.widgets.length && remain !== 0
    ? `<div class="pd-canvas-add" data-canvas-add style="grid-column:span ${state.device === 'mobile' ? 12 : layoutOf().width}">${icon('plus', 16)}<span>添加组件</span></div>` : '';
  canvas.innerHTML = state.widgets.map(widgetShell).join('') + addSlot ||
    `<div class="pd-canvas-empty">${icon('layout-template', 30)}<div>画布为空</div><div class="pd-canvas-empty-desc">从左侧组件库点击组件，即可添加到门户画布</div></div>`;
  renderPortalCharts(canvas, state);
  const meta = q('#pdStageMeta');
  if (meta) meta.innerHTML = `<b>${state.widgets.length}</b> 个组件 · ${layoutOf().label}布局 · ${state.device === 'mobile' ? '移动端整行' : '12 栏栅格'}`;
  const portal = q('#pdPortal');
  if (portal) {
    portal.style.setProperty('--pd-theme', state.theme);
    portal.className = 'pd-portal pd-bg-' + state.bg;
    const brand = q('#pdPortalBrand');
    if (brand) brand.textContent = state.name;
  }
  const guides = q('.pd-grid-guides');
  if (guides) guides.classList.toggle('hidden', !state.showGrid);
  const frame = q('#pdFrame');
  if (frame) {
    frame.classList.toggle('mobile', state.device === 'mobile');
    const dev = q('.pd-frame-device', frame);
    if (dev) dev.textContent = state.device === 'mobile' ? '移动端 375 × 812' : '桌面端 1440 × 900';
  }
  syncHeader();
}

/* ---------------- 属性面板 ---------------- */
function fieldHTML(label, control, tip = '') {
  return `<div class="pd-field"><label>${label}</label>${control}${tip ? `<div class="pd-field-tip">${tip}</div>` : ''}</div>`;
}
function inspectorHTML() {
  const w = selectedWidget();
  const def = w ? COMPONENT_MAP[w.type] : null;
  const st = statusInfo();
  const widgetBlock = w ? `
    <div class="pd-insp-block">
      <div class="pd-insp-sec-head">${icon('settings-2', 12)}组件属性<span class="tag tag-blue" style="margin-left:auto">${def.name}</span></div>
      <div class="pd-insp-hero">
        <span class="pd-insp-hero-ico ${def.color}">${icon(def.icon, 16)}</span>
        <div class="pd-insp-hero-main"><div class="pd-insp-hero-name">${UI.esc(w.title)}</div><div class="pd-insp-hero-meta">${def.desc}</div></div>
      </div>
      ${fieldHTML('组件标题', `<input class="input input-sm" data-prop="title" value="${UI.esc(w.title)}" maxlength="20" />`)}
      ${fieldHTML('数据源', `<select class="select input-sm" data-prop="source">${def.sources.map(s => `<option value="${s.value}" ${s.value === w.source ? 'selected' : ''}>${s.label}</option>`).join('')}</select>`)}
      ${fieldHTML('显示条数', `<select class="select input-sm" data-prop="limit">${[3, 4, 5, 6, 8].map(n => `<option value="${n}" ${Number(w.limit) === n ? 'selected' : ''}>${n} 条</option>`).join('')}</select>`)}
      ${fieldHTML('栅格宽度', `<select class="select input-sm" data-prop="width" ${state.device === 'mobile' ? 'disabled' : ''}>${[[4, '1/3 宽（4 栏）'], [6, '1/2 宽（6 栏）'], [8, '2/3 宽（8 栏）'], [12, '整行（12 栏）']].map(([v, l]) => `<option value="${v}" ${Number(w.width) === v ? 'selected' : ''}>${l}</option>`).join('')}</select>`, state.device === 'mobile' ? '移动端固定整行' : '')}
      ${fieldHTML('卡片样式', `<div class="pd-seg" data-prop-seg="style">
        ${[['card', '标准'], ['soft', '浅色'], ['plain', '无边框']].map(([k, l]) => `<span class="pd-seg-item ${w.style === k ? 'active' : ''}" data-val="${k}">${l}</span>`).join('')}
      </div>`)}
      ${fieldHTML('卡片高度', `<div class="pd-seg" data-prop-seg="size">
        ${Object.entries(SIZES).map(([k, s]) => `<span class="pd-seg-item ${w.size === k ? 'active' : ''}" data-val="${k}">${s.label}</span>`).join('')}
      </div>`)}
      <div class="pd-field-row"><span>显示「更多」链接</span><span class="switch ${w.more ? 'on' : ''}" data-prop-toggle="more"></span></div>
      <div class="pd-insp-actions">
        <button class="btn btn-sm" data-insp-act="up">${icon('chevron-up', 12)}上移</button>
        <button class="btn btn-sm" data-insp-act="down">${icon('chevron-down', 12)}下移</button>
        <button class="btn btn-sm" data-insp-act="dup">${icon('copy', 12)}复制</button>
        <button class="btn btn-sm btn-danger" data-insp-act="del">${icon('trash-2', 12)}删除</button>
      </div>
    </div>` : `
    <div class="pd-insp-empty">
      <span class="pd-insp-empty-ico">${icon('mouse-pointer-2', 22)}</span>
      <div class="pd-insp-empty-title">未选中组件</div>
      <div class="pd-insp-empty-desc">在画布中点击任意组件<br/>即可编辑标题、数据源、宽度与样式</div>
    </div>`;

  const pageBlock = `
    <div class="pd-insp-block">
      <div class="pd-insp-sec-head">${icon('layout-template', 12)}页面设置</div>
      ${fieldHTML('门户名称', `<input class="input input-sm" data-page="name" value="${UI.esc(state.name)}" maxlength="24" />`)}
      ${fieldHTML('页面布局', `<div class="pd-layout-row">${Object.values(LAYOUTS).map(l => `<div class="pd-layout-opt ${state.layout === l.key ? 'active' : ''}" data-page-layout="${l.key}">
        <span class="pd-layout-visual cols-${l.key}">${'<i></i>'.repeat(l.cols)}<em></em></span><span>${l.label}</span></div>`).join('')}</div>`)}
      ${fieldHTML('主题色', `<div class="pd-swatches">${THEME_COLORS.map(c => `<span class="pd-swatch ${state.theme === c ? 'active' : ''}" data-theme="${c}" style="--sw:${c}" title="${c}"></span>`).join('')}</div>`)}
      ${fieldHTML('页面背景', `<select class="select input-sm" data-page="bg">${BG_OPTIONS.map(b => `<option value="${b.value}" ${state.bg === b.value ? 'selected' : ''}>${b.label}</option>`).join('')}</select>`)}
      <div class="pd-applied-card ${st.kind}">
        <div class="pd-applied-card-title">${icon(st.kind === 'published' ? 'circle-check' : st.kind === 'draft' ? 'circle-dot' : 'info', 14)}${st.label}</div>
        <div class="pd-applied-card-desc">${st.desc}</div>
        ${st.kind === 'published' ? `<button class="btn btn-xs" data-pd-view-workbench>${icon('eye', 11)}在工作桌面查看</button>` : `<button class="btn btn-xs btn-primary" data-pd="publish">${icon('rocket', 11)}发布并应用</button>`}
      </div>
      <div class="pd-page-meta">
        <div><span>配置版本</span><b>${state.version}</b></div>
        <div><span>组件数量</span><b>${state.widgets.length} 个</b></div>
        <div><span>最后保存</span><b>${savedConfig() ? fmtDT(savedConfig().updatedAt) : '未保存'}</b></div>
        <div><span>最近发布</span><b>${savedConfig()?.publishedAt ? fmtDT(savedConfig().publishedAt) : '未发布'}</b></div>
      </div>
    </div>`;
  return widgetBlock + pageBlock;
}
function renderInspector() {
  const box = q('#pdInspector');
  if (!box) return;
  box.innerHTML = inspectorHTML();
  const hint = q('#pdInspHint');
  if (hint) hint.textContent = selectedWidget() ? '组件属性' : '页面设置';
}

/* ---------------- 状态更新 ---------------- */
function rerenderPage(ctx) {
  const content = document.querySelector('#pageContent');
  if (!content) return;
  content.innerHTML = render();
  mount(ctx || { navigate, toast: UI.toast, modal: UI.modal, confirm: UI.confirm });
}
function applyLayout(key) {
  if (!LAYOUTS[key] || state.layout === key) return;
  state.layout = key;
  state.widgets.forEach(w => { w.width = LAYOUTS[key].width; });
  markDirty();
  renderCanvas(); renderInspector();
  if (state.device === 'desktop') UI.toast(`已切换为${LAYOUTS[key].label}布局`);
}
function addWidget(key, ctx) {
  const def = COMPONENT_MAP[key];
  if (!def) return;
  const w = {
    id: 'w_' + Date.now().toString(36) + (++uidSeq), type: key, title: def.defaultTitle,
    source: def.defaultSource, width: state.device === 'mobile' ? 12 : def.defaultWidth,
    size: def.defaultSize, style: 'card', limit: key === 'kpi' ? 4 : 5, more: true
  };
  state.widgets.push(w);
  state.selectedId = w.id;
  markDirty(); renderCanvas(); renderInspector();
  const scroll = q('#pdStageScroll');
  if (scroll) scroll.scrollTop = scroll.scrollHeight;
  UI.toast(`已添加组件「${def.name}」，发布后生效`);
}
function deleteWidget(id) {
  const idx = state.widgets.findIndex(w => w.id === id);
  if (idx < 0) return;
  const [w] = state.widgets.splice(idx, 1);
  if (state.selectedId === id) state.selectedId = state.widgets[Math.min(idx, state.widgets.length - 1)]?.id || null;
  markDirty(); renderCanvas(); renderInspector();
  UI.toast(`已删除组件「${w.title}」`, 'warn');
}
function duplicateWidget(id) {
  const w = state.widgets.find(x => x.id === id);
  if (!w) return;
  const copy = { ...w, id: 'w_' + Date.now().toString(36) + (++uidSeq), title: (w.title.length > 14 ? w.title.slice(0, 14) : w.title) + '副本' };
  state.widgets.splice(state.widgets.indexOf(w) + 1, 0, copy);
  state.selectedId = copy.id;
  markDirty(); renderCanvas(); renderInspector();
  UI.toast(`已复制组件「${w.title}」`);
}
function moveWidget(id, dir) {
  const idx = state.widgets.findIndex(w => w.id === id);
  if (idx < 0) return;
  const target = idx + dir;
  if (target < 0 || target >= state.widgets.length) return UI.toast('已到边界', 'warn');
  const [w] = state.widgets.splice(idx, 1);
  state.widgets.splice(target, 0, w);
  markDirty(); renderCanvas(); renderInspector();
}
function selectWidget(id) {
  if (state.selectedId === id) return;
  state.selectedId = id;
  try { localStorage.setItem(SAVE_KEY, JSON.stringify({ device: state.device, selectedId: id })); } catch (e) { /* ignore */ }
  renderCanvas(); renderInspector();
}
function deselect() {
  if (!state.selectedId) return;
  state.selectedId = null;
  renderCanvas(); renderInspector();
}

/* ---------------- 预览 / 导出 / 导入 / 组件选择 ---------------- */
function openPreview(ctx) {
  UI.modal({
    title: `门户预览 · ${UI.esc(state.name)}`, size: 'xl',
    body: `<div class="pd-prev-toolbar">
        <div class="segmented sm" id="pdPrevSeg">
          <span class="seg-item ${state.device === 'desktop' ? 'active' : ''}" data-prev-device="desktop">${icon('monitor', 12)}桌面端</span>
          <span class="seg-item ${state.device === 'mobile' ? 'active' : ''}" data-prev-device="mobile">${icon('smartphone', 12)}移动端</span>
        </div>
        <span class="pd-prev-tip">${icon('info', 12)}预览为真实业务数据渲染结果，共 ${state.widgets.length} 个组件 · ${layoutOf().label}布局 · ${state.version}</span>
        <span class="pd-prev-theme"><i style="background:${state.theme}"></i>${state.theme.toUpperCase()}</span>
      </div>
      <div class="pd-preview-holder desktop" id="pdPreviewBody"></div>`,
    foot: `<button class="btn" data-close>关闭</button><button class="btn" data-prev-save>${icon('save', 12)}保存草稿</button><button class="btn btn-primary" data-prev-publish>${icon('rocket', 12)}发布并应用</button>`,
    onMount(el, close) {
      const holder = q('#pdPreviewBody', el);
      let device = state.device;
      const paint = () => {
        disposePortalCharts(holder);
        holder.innerHTML = '';
        const wrap = document.createElement('div');
        wrap.className = 'pd-preview-inner ' + device;
        wrap.innerHTML = portalHTML(state, ctx);
        holder.appendChild(wrap);
        bindPortal(wrap, state, ctx);
      };
      paint();
      el.querySelectorAll('[data-prev-device]').forEach(seg => seg.addEventListener('click', () => {
        device = seg.dataset.prevDevice;
        el.querySelectorAll('[data-prev-device]').forEach(x => x.classList.toggle('active', x === seg));
        paint();
      }));
      el.querySelector('[data-prev-save]').addEventListener('click', () => saveDraft());
      el.querySelector('[data-prev-publish]').addEventListener('click', () => { close(); publishPortal(); });
    },
    onClose() { disposePortalCharts(document.body); }
  });
}
function openExportModal() {
  const json = JSON.stringify(configSnapshot(), null, 2);
  UI.modal({
    title: '导出门户配置', size: 'lg',
    body: `<div class="pd-export-tip">${icon('info', 13)}以下为当前门户配置 JSON（含组件/布局/主题），可用于迁移或备份。</div>
      <pre class="pd-export-pre">${UI.esc(json.slice(0, 3200))}</pre>`,
    foot: `<button class="btn" data-close>关闭</button><button class="btn btn-primary" data-export-copy>${icon('copy', 12)}复制配置</button>`,
    onMount(el) {
      el.querySelector('[data-export-copy]').addEventListener('click', () => UI.toast('门户配置 JSON 已复制（演示）'));
    }
  });
}
function openImportModal(ctx) {
  UI.modal({
    title: '导入门户配置', size: 'lg',
    body: `<div class="pd-export-tip">${icon('info', 13)}粘贴由「导出门户配置」生成的 JSON，导入后将作为草稿载入画布。</div>
      <textarea class="textarea" id="pdImportJson" style="min-height:220px;font-family:monospace;font-size:12px" placeholder='{"name":"工作桌面门户","widgets":[...]}'></textarea>`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-import-ok>导入草稿</button>`,
    onMount(el, close) {
      el.querySelector('[data-import-ok]').addEventListener('click', () => {
        try {
          const raw = el.querySelector('#pdImportJson').value.trim();
          if (!raw) return UI.toast('请粘贴门户配置 JSON', 'error');
          const conf = normalizeConfig(JSON.parse(raw));
          state = { ...conf, device: 'desktop', selectedId: conf.widgets[0]?.id || null, dirty: true, showGrid: true };
          close();
          rerenderPage(ctx);
          UI.toast('门户配置已导入为草稿，请预览后发布');
        } catch (e) { UI.toast('配置格式不正确：' + e.message, 'error'); }
      });
    }
  });
}
function openPickerModal(ctx) {
  UI.modal({
    title: '添加门户组件', size: 'lg',
    body: `<div class="pd-picker-tip">${icon('info', 13)}选择组件后添加到画布，可在右侧属性面板调整数据源与样式。</div>
      <div class="pd-picker">
        ${PORTAL_GROUPS.map(g => `<div class="pd-picker-group">
          <div class="pd-picker-title">${g.label}<span>${PORTAL_COMPONENTS.filter(c => c.group === g.key).length} 个组件</span></div>
          <div class="pd-picker-grid">
            ${PORTAL_COMPONENTS.filter(c => c.group === g.key).map(it => `<div class="pd-picker-item" data-picker-add="${it.key}">
              <span class="pd-lib-ico ${it.color}">${icon(it.icon, 17)}</span>
              <div class="pd-picker-main"><b>${it.name}</b><span>${it.desc}</span></div>
              <span class="pd-picker-plus">${icon('plus', 12)}</span>
            </div>`).join('')}
          </div>
        </div>`).join('')}
      </div>`,
    foot: `<button class="btn" data-close>取消</button>`,
    onMount(el, close) {
      el.querySelectorAll('[data-picker-add]').forEach(item => item.addEventListener('click', () => {
        close();
        addWidget(item.dataset.pickerAdd, ctx);
      }));
    }
  });
}

/* ---------------- 模板库 ---------------- */
function switchSide(tab) {
  state.sideTab = tab === 'tpl' ? 'tpl' : 'lib';
  const page = q('.pd-page');
  if (!page) return;
  page.querySelectorAll('[data-side]').forEach(el => el.classList.toggle('active', el.dataset.side === state.sideTab));
  q('#pdLibSearchWrap')?.classList.toggle('hidden', state.sideTab !== 'lib');
  q('#pdLibScroll')?.classList.toggle('hidden', state.sideTab !== 'lib');
  q('#pdTplScroll')?.classList.toggle('hidden', state.sideTab !== 'tpl');
  const hint = q('#pdSideHint');
  if (hint) hint.textContent = state.sideTab === 'tpl' ? '一键套用' : '点击添加';
}
function findTemplate(id) { return PORTAL_TEMPLATES.find(t => t.id === id) || null; }
function openTemplatePreview(id, ctx) {
  const tpl = findTemplate(id);
  if (!tpl) return;
  const conf = templateConfig(tpl);
  UI.modal({
    title: `模板预览 · ${tpl.name}`, size: 'xl',
    body: `<div class="pd-prev-toolbar">
        <span class="pd-tpl-preview-badge ${tpl.color}">${icon(tpl.icon, 13)}${tpl.name}</span>
        <span class="pd-prev-tip">${icon('info', 12)}${tpl.desc}</span>
        <span class="pd-prev-theme"><i style="background:${tpl.theme}"></i>${tpl.theme.toUpperCase()}</span>
      </div>
      <div class="pd-preview-holder desktop" id="pdTplPreviewBody"></div>`,
    foot: `<button class="btn" data-close>关闭</button><button class="btn btn-primary" data-tpl-apply-from-preview>${icon('wand-sparkles', 12)}套用此模板</button>`,
    onMount(el, close) {
      const holder = q('#pdTplPreviewBody', el);
      const wrap = document.createElement('div');
      wrap.className = 'pd-preview-inner desktop';
      wrap.innerHTML = portalHTML(conf, ctx);
      holder.appendChild(wrap);
      bindPortal(wrap, conf, ctx);
      el.querySelector('[data-tpl-apply-from-preview]').addEventListener('click', () => {
        close();
        applyTemplate(tpl, ctx, true);
      });
    },
    onClose() { disposePortalCharts(document.body); }
  });
}
function requestApplyTemplate(id, ctx) {
  const tpl = findTemplate(id);
  if (!tpl) return;
  if (!state.widgets.length) return applyTemplate(tpl, ctx);
  UI.confirm({
    title: '套用门户模板',
    text: `将使用「<b>${UI.esc(tpl.name)}</b>」的 ${tpl.widgets.length} 个组件替换当前画布（${state.widgets.length} 个组件），画布内容可通过取消后重新编辑。确认套用？`,
    okText: '套用模板',
    onOk() { applyTemplate(tpl, ctx, true); }
  });
}
function applyTemplate(tpl, ctx, notify = false) {
  state.name = tpl.name;
  state.theme = tpl.theme;
  state.bg = tpl.bg;
  state.layout = tpl.layout || 'three';
  state.widgets = templateWidgets(tpl);
  state.selectedId = state.widgets[0] ? state.widgets[0].id : null;
  state.dirty = true;
  const nameInput = q('#pdNameInput');
  if (nameInput) nameInput.value = state.name;
  renderCanvas();
  renderInspector();
  syncHeader();
  UI.toast(`已套用「${tpl.name}」模板（${tpl.widgets.length} 个组件），请预览后发布并应用`);
}

/* ---------------- 挂载 ---------------- */
function mount(ctx) {
  ensureState();
  state.device = state.device === 'mobile' ? 'mobile' : 'desktop';
  renderCanvas();
  renderInspector();
  const page = q('.pd-page');
  if (!page) return;

  page.addEventListener('click', (e) => {
    if (e.target.closest('[data-pd-back]')) return navigate('/engine');
    const sideTab = e.target.closest('[data-side]');
    if (sideTab) return switchSide(sideTab.dataset.side);
    const tplPreview = e.target.closest('[data-tpl-preview]');
    if (tplPreview) return openTemplatePreview(tplPreview.dataset.tplPreview, ctx);
    const tplApply = e.target.closest('[data-tpl-apply]');
    if (tplApply) return requestApplyTemplate(tplApply.dataset.tplApply, ctx);
    // 组件库 / 模板库 / 属性面板内部操作由各自监听器处理，避免冒泡到画布取消选中
    if (e.target.closest('#pdLibScroll, #pdTplScroll, #pdInspector')) return;
    if (e.target.closest('[data-pd-view-workbench]')) return navigate('/workbench');
    if (e.target.closest('[data-canvas-add]')) return openPickerModal(ctx);
    const action = e.target.closest('[data-act]');
    const wel = e.target.closest('.pd-widget');
    if (wel) {
      const w = state.widgets.find(x => x.id === wel.dataset.wid);
      if (w) {
        if (action) {
          if (action.dataset.act === 'del') return deleteWidget(w.id);
          if (action.dataset.act === 'dup') return duplicateWidget(w.id);
          return selectWidget(w.id);
        }
        return selectWidget(w.id);
      }
    }
    const headAct = e.target.closest('[data-pd]');
    if (headAct) {
      if (e.target.closest('.dropdown-panel')) return;
      const act = headAct.dataset.pd;
      if (act === 'save') return saveDraft();
      if (act === 'publish') return publishPortal();
      if (act === 'preview') return openPreview(ctx);
      if (act === 'reset') return resetPortal();
      if (act === 'grid') { state.showGrid = !state.showGrid; headAct.classList.toggle('on', state.showGrid); renderCanvas(); return; }
      if (act === 'clear') {
        if (!state.widgets.length) return UI.toast('画布已为空', 'warn');
        return UI.confirm({ title: '清空画布', danger: true, text: '确认移除画布中的全部组件吗？保存并发布后工作桌面将为空门户。', onOk() { state.widgets = []; state.selectedId = null; markDirty(); renderCanvas(); renderInspector(); UI.toast('画布已清空', 'warn'); } });
      }
      if (act === 'more') {
        return UI.dropdown(headAct, [
          { key: 'export', label: '导出门户配置', icon: 'download' },
          { key: 'import', label: '导入门户配置', icon: 'upload' },
          { key: 'workbench', label: '在工作桌面查看', icon: 'eye' },
          { sep: true },
          { key: 'reset', label: '恢复默认门户', icon: 'refresh-cw' }
        ], {
          align: 'right', onSelect(it) {
            if (it.key === 'export') openExportModal();
            else if (it.key === 'import') openImportModal(ctx);
            else if (it.key === 'workbench') navigate('/workbench');
            else if (it.key === 'reset') resetPortal();
          }
        });
      }
      return;
    }
    if (!wel) deselect();
  });

  /* 名称 */
  const nameInput = q('#pdNameInput');
  nameInput?.addEventListener('input', () => {
    state.name = nameInput.value.trim() || '工作桌面门户';
    markDirty();
    renderCanvas();
    const pn = q('[data-page="name"]');
    if (pn) pn.value = state.name;
  });

  /* 设备切换 */
  page.querySelectorAll('[data-device]').forEach(seg => seg.addEventListener('click', () => {
    if (state.device === seg.dataset.device) return;
    state.device = seg.dataset.device;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify({ device: state.device, selectedId: state.selectedId })); } catch (e) { /* ignore */ }
    page.querySelectorAll('[data-device]').forEach(x => x.classList.toggle('active', x === seg));
    renderCanvas(); renderInspector();
  }));

  /* 组件库搜索 / 点击添加 */
  q('#pdLibSearch')?.addEventListener('input', (e) => {
    const kw = e.target.value.trim().toLowerCase();
    page.querySelectorAll('.pd-lib-item').forEach(it => {
      const name = q('.pd-lib-name', it).textContent.toLowerCase();
      it.classList.toggle('hidden', !!kw && !name.includes(kw));
    });
    page.querySelectorAll('.pd-group').forEach(g => {
      const visible = [...g.querySelectorAll('.pd-lib-item')].some(it => !it.classList.contains('hidden'));
      g.classList.toggle('hidden', !visible);
    });
  });
  q('#pdLibScroll')?.addEventListener('click', (e) => {
    e.stopPropagation();
    const item = e.target.closest('[data-add]');
    if (item) addWidget(item.dataset.add, ctx);
  });

  /* 画布交互 */
  q('#pdStageScroll')?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (e.target.closest('[data-canvas-add]')) return openPickerModal(ctx);
    const action = e.target.closest('[data-act]');
    const wel = e.target.closest('.pd-widget');
    if (!wel) { deselect(); return; }
    const w = state.widgets.find(x => x.id === wel.dataset.wid);
    if (!w) return;
    if (action) {
      const act = action.dataset.act;
      if (act === 'del') return deleteWidget(w.id);
      if (act === 'dup') return duplicateWidget(w.id);
      return selectWidget(w.id);
    }
    selectWidget(w.id);
  });

  /* 属性面板 */
  const inspector = q('#pdInspector');
  inspector.addEventListener('input', (e) => {
    const t = e.target;
    if (t.dataset.prop === 'title') {
      const w = selectedWidget();
      if (!w) return;
      w.title = t.value || '未命名组件';
      markDirty(); renderCanvas();
    } else if (t.dataset.page === 'name') {
      state.name = t.value.trim() || '工作桌面门户';
      const n = q('#pdNameInput');
      if (n) n.value = state.name;
      markDirty(); renderCanvas();
    }
  });
  inspector.addEventListener('change', (e) => {
    const t = e.target;
    if (t.dataset.page === 'bg') { state.bg = t.value; markDirty(); renderCanvas(); return; }
    const w = selectedWidget();
    if (!w || !t.dataset.prop || t.dataset.prop === 'title') return;
    if (t.dataset.prop === 'source') w.source = t.value;
    if (t.dataset.prop === 'limit') w.limit = Number(t.value) || 4;
    if (t.dataset.prop === 'width') w.width = Number(t.value) || 4;
    markDirty(); renderCanvas(); renderInspector();
  });
  inspector.addEventListener('click', (e) => {
    e.stopPropagation();
    const layoutBtn = e.target.closest('[data-page-layout]');
    if (layoutBtn) return applyLayout(layoutBtn.dataset.pageLayout);
    const themeBtn = e.target.closest('[data-theme]');
    if (themeBtn) {
      state.theme = themeBtn.dataset.theme; markDirty();
      renderCanvas(); renderInspector();
      UI.toast(`主题色已更新为 ${state.theme.toUpperCase()}`);
      return;
    }
    const seg = e.target.closest('[data-prop-seg]');
    if (seg) {
      const val = e.target.closest('.pd-seg-item');
      const w = selectedWidget();
      if (!val || !w) return;
      if (seg.dataset.propSeg === 'style') w.style = val.dataset.val;
      if (seg.dataset.propSeg === 'size') w.size = val.dataset.val;
      markDirty();
      seg.querySelectorAll('.pd-seg-item').forEach(x => x.classList.toggle('active', x === val));
      renderCanvas();
      return;
    }
    const toggle = e.target.closest('[data-prop-toggle]');
    if (toggle && toggle.dataset.propToggle === 'more' && selectedWidget()) {
      const w = selectedWidget();
      w.more = !w.more;
      toggle.classList.toggle('on', w.more);
      markDirty(); renderCanvas();
      return;
    }
    const actBtn = e.target.closest('[data-insp-act]');
    if (actBtn && selectedWidget()) {
      const act = actBtn.dataset.inspAct;
      if (act === 'del') deleteWidget(state.selectedId);
      else if (act === 'dup') duplicateWidget(state.selectedId);
      else if (act === 'up') moveWidget(state.selectedId, -1);
      else if (act === 'down') moveWidget(state.selectedId, 1);
    }
  });

  /* 键盘删除（页面离开后自动解绑） */
  const onKey = (e) => {
    if (!document.querySelector('.pd-page')) { document.removeEventListener('keydown', onKey); return; }
    if (!state.selectedId) return;
    const tag = (document.activeElement?.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); deleteWidget(state.selectedId); }
    else if (e.key === 'Escape') deselect();
  };
  document.addEventListener('keydown', onKey);
  syncHeader();
}

export default { render, mount, manualTabs: true };
