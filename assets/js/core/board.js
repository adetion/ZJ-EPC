/* ============================================================
   中建数智平台 · 业务看板脚手架（Kanban / 列表 / 日历 / 甘特 + KPI + 图表）
   业务看板页面统一使用：数据全部来自 Biz 业务中台
   ============================================================ */
import { icon } from './icons.js';
import * as UI from './ui.js';
import { Biz } from './biz.js';
import { navigate } from './router.js';
import { openForm } from './crud.js';
import * as C from './charts.js';

const fmt = (n) => Number(n || 0).toLocaleString('zh-CN', { maximumFractionDigits: 2 });

export function boardPage(cfg) {
  const {
    key, title, subtitle = '', perm = '', entity,
    kpis = [], filters = [], groupBy = 'status', columns = [], cardRender, createFields = null,
    createLabel = '新建', tabs = [], charts = [], detailTabs = null, actions = [], defaultView = 'kanban',
    pageSize = 30, rowFields = [], exportable = true
  } = cfg;
  const state = { view: defaultView, q: '', filters: {}, tab: cfg.defaultTab || 'board', page: 1, dragId: null };

  const can = () => !perm || Biz.canModule(perm);

  function rows() {
    let list = Biz.all(entity).slice();
    Object.entries(state.filters).forEach(([k, v]) => {
      if (!v) return;
      if (k === 'dateFrom') list = list.filter(r => (r.createdAt || r.date || '').slice(0, 10) >= v);
      else if (k === 'dateTo') list = list.filter(r => (r.createdAt || r.date || '').slice(0, 10) <= v);
      else list = list.filter(r => String(r[k]) === String(v) || (Array.isArray(r[k]) && r[k].includes(v)));
    });
    if (state.q) {
      const q = state.q.toLowerCase();
      list = list.filter(r => JSON.stringify(r).toLowerCase().includes(q));
    }
    return list;
  }

  function kpiHTML() {
    if (!kpis.length) return '';
    return `<div class="cf-stats">${kpis.map(k => {
      let v = '';
      try { v = typeof k.calc === 'function' ? k.calc(Biz, rows()) : k.value; } catch (e) { v = '--'; }
      return `<div class="cf-stat ${k.color || ''}"><div class="cf-stat-label">${icon(k.icon || 'activity', 14)} ${k.label}</div><div class="cf-stat-value">${v}${k.unit ? `<span>${k.unit}</span>` : ''}</div>${k.sub ? `<div class="cf-stat-sub">${k.sub}</div>` : ''}</div>`;
    }).join('')}</div>`;
  }

  function filterHTML() {
    return `<div class="card bd-filter-card"><div class="filter-bar">
      <div class="search-box">${icon('search', 14)}<input data-bd-q placeholder="搜索…" value="${UI.esc(state.q)}"></div>
      ${filters.map((f, i) => `<select class="select" data-bd-filter="${i}" style="width:150px"><option value="">${f.label}</option>${(typeof f.options === 'function' ? f.options(Biz) : f.options || []).map(o => { const v = typeof o === 'string' ? o : o.value; const l = typeof o === 'string' ? o : o.label; return `<option value="${UI.esc(v)}">${UI.esc(l)}</option>`; }).join('')}</select>`).join('')}
      <button class="btn btn-sm" data-bd-reset>${icon('refresh-cw', 13)} 重置</button>
      <div class="spacer"></div>
      <div class="segmented sm" data-bd-views>
        <span class="seg-item ${state.view === 'kanban' ? 'active' : ''}" data-view="kanban">看板</span>
        <span class="seg-item ${state.view === 'list' ? 'active' : ''}" data-view="list">列表</span>
        <span class="seg-item ${state.view === 'calendar' ? 'active' : ''}" data-view="calendar">日历</span>
      </div>
      ${exportable ? `<button class="btn btn-sm" data-bd-export>${icon('download', 13)} 导出</button>` : ''}
      ${createFields ? `<button class="btn btn-primary btn-sm" data-bd-create>${icon('plus', 13)} ${createLabel}</button>` : ''}
    </div></div>`;
  }

  function cardHTML(r) {
    const body = cardRender ? cardRender(r) : `<div class="bd-card-title">${UI.esc(r.name || r.title || r.code || r.id)}</div>`;
    return `<div class="bd-card" draggable="true" data-bd-card="${r.id}">${body}</div>`;
  }

  function kanbanHTML() {
    const list = rows();
    return `<div class="bd-board">${columns.map(col => {
      const colRows = list.filter(r => {
        const val = col.matchKey ? col.matchKey(r) : (r[groupBy] ?? '未分组');
        return col.match ? col.match(r) : String(val) === String(col.key);
      });
      return `<div class="bd-col" data-bd-col="${UI.esc(col.key)}">
        <div class="bd-col-head ${col.color || ''}"><span class="bd-col-dot"></span>${UI.esc(col.label)}<span class="bd-col-count">${colRows.length}</span></div>
        <div class="bd-col-body" data-bd-drop="${UI.esc(col.key)}">${colRows.map(cardHTML).join('') || '<div class="bd-empty">暂无</div>'}<div class="bd-col-sum">${col.sum ? colRows.reduce((s, r) => s + (Number(r[col.sum]) || 0), 0).toLocaleString('zh-CN') + ' 元' : ''}</div></div>
      </div>`;
    }).join('')}</div>`;
  }

  function listHTML() {
    const cols = (rowFields.length ? rowFields : [{ key: 'name', title: '名称' }, { key: groupBy, title: '状态' }, { key: 'owner', title: '负责人' }]);
    return `<div class="card"><div class="table-wrap">${UI.table({
      rowKey: 'id', rows: rows(),
      columns: [...cols.map(c => ({ title: c.title, render: (r) => c.render ? c.render(r) : UI.esc(r[c.key] ?? '--') })), {
        title: '操作', width: '120px', render: (r) => `<button class="btn btn-xs" data-bd-detail="${r.id}">详情</button>`
      }]
    })}</div><div class="table-footer"><span class="table-tip">共 ${rows().length} 条</span></div></div>`;
  }

  function calendarHTML() {
    const now = new Date();
    const y = now.getFullYear(), m = now.getMonth() + 1;
    const first = new Date(y, m - 1, 1);
    const start = (first.getDay() + 6) % 7;
    const days = new Date(y, m, 0).getDate();
    const cells = [];
    for (let i = 0; i < start; i++) cells.push(null);
    for (let d = 1; d <= days; d++) cells.push(d);
    const list = rows();
    const events = (day) => list.filter(r => { const s = (r.date || r.startDate || r.visitDate || r.createdAt || '').slice(0, 10); return s === `${y}-${String(m).padStart(2, '0')}-${String(day).padStart(2, '0')}`; });
    return `<div class="card"><div class="card-head"><div class="card-title">${y}年${m}月 · 日历视图</div></div><div class="bd-cal">${['一', '二', '三', '四', '五', '六', '日'].map(d => `<div class="bd-cal-w">${d}</div>`).join('')}${cells.map(d => d ? `<div class="bd-cal-cell">${d}${events(d).slice(0, 2).map(e => `<span class="bd-cal-ev" title="${UI.esc(e.name || e.title)}">${UI.esc((e.name || e.title || '').slice(0, 8))}</span>`).join('')}</div>` : '<div class="bd-cal-cell out"></div>').join('')}</div></div>`;
  }

  function tabContent() {
    const tab = tabs.find(t => t.key === state.tab);
    if (tab) return tab.render(Biz, { openDetail: (id) => openDetail(Biz.get(tab.entity || entity, id)), navigate, refresh: () => rerender() });
    if (state.view === 'list') return listHTML();
    if (state.view === 'calendar') return calendarHTML();
    return kanbanHTML();
  }

  function rerender() {
    const wrap = document.querySelector('[data-bd-body]');
    if (wrap) { wrap.innerHTML = tabContent(); bindBody(); }
    const kw = document.querySelector('[data-bd-kpis]');
    if (kw) kw.innerHTML = kpiHTML();
    const cw = document.querySelector('[data-bd-charts]');
    if (cw) { cw.innerHTML = chartsHTML(); initCharts(); }
  }

  function chartsHTML() {
    if (!charts.length) return '';
    return `<div class="grid-2">${charts.map((ch, i) => `<section class="card"><div class="card-head"><div class="card-title">${ch.title}</div></div><div class="card-body tight"><div class="chart sm" data-bd-chart="${i}"></div></div></section>`).join('')}</div>`;
  }

  function initCharts() {
    charts.forEach((ch, i) => {
      try { C.render('bdChart' + i, null); } catch (e) { }
      const list = rows();
      let opt = typeof ch.option === 'function' ? ch.option(Biz, list) : ch.option;
      const el = document.querySelector(`[data-bd-chart="${i}"]`);
      if (el && opt) { el.setAttribute('data-bd-chart-id', 'bdChart' + i); C.render(el, opt); }
    });
  }

  function openDetail(r, extraTabs = null) {
    if (!r) return;
    const tabs2 = extraTabs || detailTabs || [{ key: 'info', label: '详情', render: (rec) => autoDetail(rec) }];
    const d = UI.drawer({
      title: `<div class="row-gap">${UI.esc(r.name || r.title || r.code || '详情')}<span class="tag tag-blue">${UI.esc(r.code || r.id)}</span></div>`,
      width: cfg.detailWidth || 560,
      body: `<div class="cf-detail-tabs">${tabs2.map((t, i) => `<span class="cf-dtab ${i === 0 ? 'active' : ''}" data-bd-dtab="${t.key}">${t.label}</span>`).join('')}</div><div class="cf-detail-body" data-bd-detail-body>${tabs2[0].render(r, { Biz, navigate, openForm, refresh: () => { rerender(); } })}</div>`,
      onMount(el, close) {
        el.querySelectorAll('[data-bd-dtab]').forEach(tb => tb.addEventListener('click', () => {
          el.querySelectorAll('[data-bd-dtab]').forEach(x => x.classList.remove('active'));
          tb.classList.add('active');
          const t = tabs2.find(x => x.key === tb.dataset.bdDtab);
          el.querySelector('[data-bd-detail-body]').innerHTML = t.render(r, { Biz, navigate, openForm, close, refresh: () => { rerender(); close(); } });
        }));
        if (cfg.bindDetail) cfg.bindDetail(el, r, { close, refresh: () => { rerender(); close(); } });
      }
    });
    return d;
  }

  function autoDetail(r) {
    const rows2 = Object.entries(r).filter(([k, v]) => v != null && typeof v !== 'object').map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${UI.esc(v)}</b></div>`).join('');
    return `<div class="detail-list">${rows2}</div>`;
  }

  function doCreate(ctx) {
    if (!createFields) return;
    openForm({
      title: `新建${title.replace('看板', '').replace('中心', '')}`, fields: createFields, ctx, submitText: '创建',
      onSubmit(data) {
        const rec = Biz.create(entity, { ...(cfg.onCreateDefaults || {}), ...data, creator: Biz.currentUser().name });
        Biz.notify({ type: '业务', title: `${title}新增记录：${rec.name || rec.title || rec.code || ''}`, link: '/workflow' });
        UI.toast('创建成功');
        document.querySelectorAll('.modal-mask').forEach((m, idx, arr) => { if (idx === arr.length - 1) m.remove(); });
        rerender();
      }
    });
  }

  function exportCSV() {
    const data = rows();
    const csv = Biz.toCSV(entity, data);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = title + '_' + new Date().toISOString().slice(0, 10) + '.csv'; a.click();
    Biz.audit('导出', `导出${title} ${data.length} 条`);
    UI.toast(`已导出 ${data.length} 条`);
  }

  function bindBody() {
    const wrap = document.querySelector('[data-bd-body]');
    if (!wrap) return;
    // 拖拽
    wrap.querySelectorAll('[data-bd-card]').forEach(card => {
      card.addEventListener('dragstart', () => { state.dragId = card.dataset.bdCard; card.classList.add('dragging'); });
      card.addEventListener('dragend', () => card.classList.remove('dragging'));
      card.addEventListener('click', (e) => {
        if (e.target.closest('button,a')) return;
        const r = Biz.get(entity, card.dataset.bdCard);
        if (r) openDetail(r);
      });
    });
    wrap.querySelectorAll('[data-bd-drop]').forEach(col => {
      col.addEventListener('dragover', e => { e.preventDefault(); col.classList.add('drag-over'); });
      col.addEventListener('dragleave', () => col.classList.remove('drag-over'));
      col.addEventListener('drop', (e) => {
        e.preventDefault(); col.classList.remove('drag-over');
        if (!state.dragId) return;
        const newVal = col.dataset.bdDrop;
        const record = Biz.get(entity, state.dragId);
        const colCfg = columns.find(c => String(c.key) === String(newVal));
        if (record && (!colCfg || !colCfg.fixed)) {
          try {
            Biz.update(entity, state.dragId, { [groupBy]: newVal });
            Biz.audit('看板', `${record.name || record.title || ''} 状态变更为 ${newVal}`);
            Biz.notify({ type: '业务', title: `${record.name || record.title || '记录'} 已进入「${newVal}」`, link: '/workflow' });
            state.dragId = null; rerender();
          } catch (err) { UI.toast(err.message, 'error'); }
        }
      });
    });
    wrap.querySelectorAll('[data-bd-detail]').forEach(b => b.addEventListener('click', () => openDetail(Biz.get(entity, b.dataset.bdDetail))));
    // 自定义 tab 内绑定
    const tab = tabs.find(t => t.key === state.tab);
    if (tab && tab.bind) tab.bind(wrap, { Biz, navigate, openDetail, refresh: rerender });
  }

  return {
    render(ctx) {
      if (!can()) return `<div class="page"><div class="empty-state" style="padding:80px 0"><div class="empty-icon">${icon('lock', 30)}</div><div class="empty-title">暂无访问权限</div><div class="empty-desc">当前角色（${Biz.currentUser().role}）未开通该看板权限</div></div></div>`;
      return `<div class="page board-page board-${key}">
        <div class="page-head"><div><div class="page-title">${title}</div>${subtitle ? `<div class="page-desc">${subtitle}</div>` : ''}</div><div class="spacer"></div>
          ${actions.map((a, i) => `<button class="btn ${a.primary ? 'btn-primary' : ''}" data-bd-action="${i}">${a.icon ? icon(a.icon, 14) : ''} ${a.label}</button>`).join('')}
        </div>
        <div data-bd-kpis>${kpiHTML()}</div>
        ${tabs.length ? `<div class="card bd-tabs-card"><div class="tabs tabs-line">${tabs.map(t => `<div class="tab ${state.tab === t.key ? 'active' : ''}" data-bd-tab="${t.key}">${t.label}</div>`).join('')}</div>${filterHTML()}<div data-bd-body>${tabContent()}</div></div>` : `<div class="bd-toolbar-slot">${filterHTML()}</div><div data-bd-body>${tabContent()}</div>`}
        <div class="mt16" data-bd-charts>${chartsHTML()}</div>
      </div>`;
    },
    mount(ctx) {
      if (!can()) return;
      initCharts();
      bindBody();
      const root = document.querySelector('.board-page');
      root.querySelectorAll('[data-bd-tab]').forEach(t => t.addEventListener('click', () => {
        root.querySelectorAll('[data-bd-tab]').forEach(x => x.classList.remove('active'));
        t.classList.add('active'); state.tab = t.dataset.bdTab; rerender();
      }));
      root.querySelectorAll('[data-bd-views] .seg-item').forEach(s => s.addEventListener('click', () => {
        root.querySelectorAll('[data-bd-views] .seg-item').forEach(x => x.classList.remove('active'));
        s.classList.add('active'); state.view = s.dataset.view; rerender();
      }));
      const q = root.querySelector('[data-bd-q]');
      if (q) q.addEventListener('input', () => { state.q = q.value; rerender(); });
      root.querySelectorAll('[data-bd-filter]').forEach(sel => sel.addEventListener('change', () => {
        const f = filters[Number(sel.dataset.bdFilter)]; state.filters[f.key] = sel.value; rerender();
      }));
      root.querySelector('[data-bd-reset]')?.addEventListener('click', () => { state.q = ''; state.filters = {}; root.querySelector('[data-bd-q]').value = ''; root.querySelectorAll('[data-bd-filter]').forEach(s => s.value = ''); rerender(); });
      root.querySelector('[data-bd-export]')?.addEventListener('click', exportCSV);
      root.querySelector('[data-bd-create]')?.addEventListener('click', () => doCreate(ctx));
      root.querySelectorAll('[data-bd-action]').forEach(b => b.addEventListener('click', () => actions[Number(b.dataset.bdAction)].onClick(ctx)));
    },
    manualTabs: true,
    helpers: { openDetail, rerender }
  };
}

/* 通用图表 option 构造（看板复用） */
export function optBar(categories, series, name = '数量') {
  return C.bar({ categories, series: series.map((s, i) => ({ name: s.name || name, data: s.data || s })) });
}
export function optLine(categories, series, name = '趋势') {
  return C.line({ categories, series: series.map(s => ({ name: s.name || name, data: s.data || s })), area: true });
}
export function optDonut(data) { return C.donut({ data, legendRight: true }); }
export function optRank(data) { return C.horizontalRank({ data }); }
export { Biz, UI, icon, navigate, C };

/* 看板样式 */
const style = document.createElement('style');
style.textContent = `
.board-page .bd-filter-card{margin-bottom:14px}.board-page .bd-filter-card .filter-bar{padding:12px 16px}
.board-page .bd-filter-card .search-box{width:240px}
.board-page .bd-toolbar-slot{margin-bottom:14px}
.bd-board{display:flex;gap:12px;overflow-x:auto;padding:4px 2px 10px;align-items:flex-start}
.bd-col{width:262px;flex:none;background:#f4f7fb;border-radius:6px;border:1px solid #e6edf6}
.bd-col-head{height:40px;display:flex;align-items:center;gap:7px;padding:0 12px;font-size:12.5px;font-weight:600;color:#33415c;border-bottom:1px solid #e6edf6}
.bd-col-dot{width:7px;height:7px;border-radius:50%;background:#2f7fe0}
.bd-col-head.blue .bd-col-dot{background:#2f7fe0}.bd-col-head.green .bd-col-dot{background:#22b573}
.bd-col-head.orange .bd-col-dot{background:#f2a93b}.bd-col-head.red .bd-col-dot{background:#e4555f}
.bd-col-head.purple .bd-col-dot{background:#7a6ff0}.bd-col-head.cyan .bd-col-dot{background:#23b7e5}
.bd-col-head.gray .bd-col-dot{background:#9aa9bd}.bd-col-head.teal .bd-col-dot{background:#21b3a3}
.bd-col-count{margin-left:auto;font-size:11px;color:#8a99ad;font-family:var(--font-num)}
.bd-col-body{min-height:180px;padding:8px;display:flex;flex-direction:column;gap:8px}
.bd-col-body.drag-over{background:#eaf3ff;outline:1px dashed #7fb0ec;border-radius:4px}
.bd-card{background:#fff;border:1px solid #e8eef7;border-radius:5px;padding:10px 12px;cursor:grab;box-shadow:0 1px 2px rgba(20,60,120,.04);transition:box-shadow .15s,transform .15s}
.bd-card:hover{box-shadow:0 6px 18px rgba(20,60,120,.12);transform:translateY(-1px)}
.bd-card.dragging{opacity:.5}
.bd-card-title{font-size:12.5px;color:#1d2b45;font-weight:500;line-height:1.5}
.bd-card-meta{font-size:11px;color:#8a99ad;margin-top:5px;display:flex;gap:8px;flex-wrap:wrap;align-items:center}
.bd-card-amount{font-family:var(--font-num);color:#1f6fd6;font-weight:600;font-size:12px}
.bd-card-tags{display:flex;gap:4px;margin-top:6px;flex-wrap:wrap}
.bd-empty{text-align:center;color:#b3bfd0;font-size:11px;padding:16px 0}
.bd-col-sum{font-size:11px;color:#8a99ad;text-align:right;padding:6px 4px 0;border-top:1px dashed #e6edf6;margin-top:2px}
.bd-cal{display:grid;grid-template-columns:repeat(7,1fr);gap:4px;padding:12px 16px}
.bd-cal-w{text-align:center;font-size:11px;color:#8a99ad;padding:4px 0}
.bd-cal-cell{min-height:76px;border:1px solid #eef3f9;border-radius:4px;padding:5px;font-size:11px;color:#8a99ad;background:#fff}
.bd-cal-cell.out{background:#fafbfd}
.bd-cal-ev{display:block;background:#eaf3ff;color:#1f6fd6;font-size:10px;padding:2px 4px;border-radius:3px;margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bd-tabs-card{padding-bottom:14px}.bd-tabs-card>.tabs-line{margin:0 16px 12px}.bd-tabs-card>[data-bd-body]{padding:0 16px}
.bd-tabs-card>.bd-filter-card{box-shadow:none;margin:0 16px 12px;border:1px solid #eef3f9}
`;
document.head.appendChild(style);
