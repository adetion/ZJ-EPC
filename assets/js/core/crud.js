/* ============================================================
   中建数智平台 · 业务页面脚手架（CRUD / 表单 / 详情 / 导出）
   业务页面统一使用：全部读写 Biz 业务中台，禁止页面级假数据
   ============================================================ */
import { icon } from './icons.js';
import * as UI from './ui.js';
import { Biz } from './biz.js';
import { navigate } from './router.js';

/* ---------------- 表单渲染 ---------------- */
export function fieldOptions(field, ctx) {
  if (typeof field.options === 'function') return field.options(ctx) || [];
  if (field.type === 'user') return Biz.userOptions().map(x => ({ value: x, label: x }));
  if (field.type === 'dept') return Biz.all('employees').map(e => e.dept).filter((v, i, a) => a.indexOf(v) === i).map(x => ({ value: x, label: x }));
  if (field.relation) return Biz.relatedOptions(field.relation, field.relationLabel || 'name').map(o => ({ value: o.value, label: o.label }));
  return field.options || [];
}

export function renderFields(fields = [], values = {}, ctx = {}) {
  const rows = [];
  let buffer = [];
  let span = 0;
  const flush = () => { if (buffer.length) { rows.push(`<div class="form-grid" style="grid-column:1 / -1">${buffer.join('')}</div>`); buffer = []; span = 0; } };
  fields.forEach(f => {
    const v = values[f.key] != null ? values[f.key] : (f.defaultValue != null ? f.defaultValue : '');
    const label = `<label class="form-label">${f.required ? '<span class="required">*</span>' : ''}${f.label || f.key}</label>`;
    let control = '';
    const cls = 'input';
    if (f.type === 'textarea') control = `<textarea class="textarea" name="${f.key}" placeholder="${UI.esc(f.placeholder || '')}" rows="${f.rows || 3}">${UI.esc(v)}</textarea>`;
    else if (f.type === 'select' || f.type === 'user' || f.type === 'dept' || f.relation) {
      const opts = fieldOptions(f, ctx);
      control = `<select class="select" name="${f.key}"><option value="">请选择</option>${opts.map(o => `<option value="${UI.esc(o.value)}" ${String(o.value) === String(v) ? 'selected' : ''}>${UI.esc(o.label)}</option>`).join('')}</select>`;
    } else if (f.type === 'checkbox') control = `<label class="checkbox" style="height:32px"><input type="checkbox" name="${f.key}" ${v ? 'checked' : ''}><span>${f.label || ''}</span></label>`;
    else control = `<input class="${cls}" type="${f.type === 'number' || f.type === 'money' ? 'number' : f.type === 'date' ? 'date' : 'text'}" name="${f.key}" value="${UI.esc(v)}" placeholder="${UI.esc(f.placeholder || '')}" ${f.type === 'money' ? 'step="0.01"' : ''}>`;
    const item = `<div class="form-item" style="grid-column:span ${f.span || 1}">${label}${control}${f.tip ? `<div class="form-tip">${f.tip}</div>` : ''}</div>`;
    if (f.span === 2) { flush(); rows.push(item); } else buffer.push(item);
  });
  flush();
  return rows.join('');
}

export function collectFields(root, fields = []) {
  const out = {};
  for (const f of fields) {
    const el = root.querySelector(`[name="${f.key}"]`);
    if (!el) continue;
    let v = f.type === 'checkbox' ? el.checked : el.value;
    if (f.type === 'number' || f.type === 'money') v = v === '' ? 0 : Number(v);
    if (f.required && (v === '' || v == null)) throw new Error(`请填写「${f.label || f.key}」`);
    if (f.type === 'money' && Number(v) < 0) throw new Error(`「${f.label || f.key}」不能为负数`);
    out[f.key] = v;
  }
  return out;
}

export function openForm({ title = '编辑', fields = [], values = {}, size = 'lg', onSubmit, submitText = '保存', ctx = {} }) {
  const m = UI.modal({
    title, size,
    body: `<div class="cf-form">${renderFields(fields, values, ctx)}</div>`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-submit>${submitText}</button>`,
    onMount(el, close) {
      el.querySelector('[data-submit]').addEventListener('click', () => {
        try {
          const data = collectFields(el, fields);
          onSubmit(data, close);
        } catch (e) { UI.toast(e.message, 'error'); }
      });
    }
  });
  return m;
}

/* ---------------- 统计卡 ---------------- */
export function statCards(items = []) {
  if (!items.length) return '';
  return `<div class="cf-stats">${items.map(s => {
    const val = typeof s.calc === 'function' ? s.calc(Biz) : s.value;
    return `<div class="cf-stat"><div class="cf-stat-label">${icon(s.icon || 'activity', 14)} ${s.label}</div><div class="cf-stat-value">${val}${s.unit ? `<span>${s.unit}</span>` : ''}</div>${s.sub ? `<div class="cf-stat-sub">${s.sub}</div>` : ''}</div>`;
  }).join('')}</div>`;
}

/* ---------------- 流程关联 Tab ---------------- */
export function flowTab(record) {
  const instanceId = record.instanceId || record.flowInstanceId;
  if (!instanceId) return '<div class="empty-state"><div class="empty-title">暂无关联流程</div><div class="empty-desc">该记录尚未提交审批，或无需审批</div></div>';
  const inst = Biz.instance(instanceId);
  if (!inst) return '<div class="empty-state">流程实例不存在</div>';
  return `<div class="cf-flow-tab">
    <div class="cf-flow-head"><b>${UI.esc(inst.flowName)}</b><span class="tag ${inst.status === 'approved' ? 'tag-green' : inst.status === 'rejected' ? 'tag-red' : 'tag-blue'}">${inst.status === 'approved' ? '已办结' : inst.status === 'rejected' ? '已驳回' : '审批中'}</span></div>
    <div class="timeline mt12">${(inst.history || []).map((h, i) => `<div class="timeline-item ${i === inst.history.length - 1 ? 'active' : 'done'}"><span class="timeline-dot"></span><div class="timeline-title">${UI.esc(h.node)} · ${UI.esc(h.user)} <span class="text-3 f12">${UI.esc(h.action)}</span></div><div class="timeline-meta">${h.time}</div>${h.opinion ? `<div class="timeline-content">${UI.esc(h.opinion)}</div>` : ''}</div>`).join('')}</div>
    <div class="mt12"><button class="btn btn-sm" data-open-flow="${inst.id}">查看流程详情</button></div>
  </div>`;
}

/* ---------------- 业务页面工厂 ---------------- */
export function crudPage(cfg) {
  const {
    key, title, subtitle = '', entity, permission = '',
    stats = [], filters = [], searchKeys = [], columns = [], pageSize = 10,
    createFields = null, editFields = null, createLabel = '新增', detailTabs = [],
    rowActions = [], toolbarActions = [], emptyText = '暂无数据', exportName = '',
    defaultSort = { key: 'updatedAt', dir: 'desc' }, batch = false,
    afterMount = null, onSaved = null, detailWidth = 520, beforeDelete = null
  } = cfg;
  const state = { q: '', filters: {}, page: 1, sort: { ...defaultSort } };
  const clickCtx = (ctx) => ({ ...ctx, refreshView: () => rerender(ctx), openDetail: (r) => openDetail(r, ctx) });
  let tableWrap, countEl, pageWrap;

  function permDenied(ctx) {
    return `<div class="page"><div class="empty-state"><div class="empty-icon">${icon('lock', 30)}</div><div class="empty-title">暂无访问权限</div><div class="empty-desc">当前角色（${Biz.currentUser().role}）未开通「${title}」权限，可在头像菜单切换角色体验</div></div></div>`;
  }

  function data() {
    const res = Biz.list(entity, { q: state.q, filters: state.filters, sort: state.sort, page: state.page, pageSize });
    return res;
  }

  function tableHTML(ctx) {
    const { rows, total } = data();
    const cols = columns.map(c => ({
      title: c.title, className: c.className, width: c.width,
      render: (r, i) => c.render ? c.render(r, clickCtx(ctx)) : (r[c.key] == null || r[c.key] === '' ? '<span class="text-3">--</span>' : UI.esc(r[c.key]))
    }));
    if (rowActions.length) cols.push({
      title: '操作', width: '150px', render: (r) => `<div class="row-gap" style="gap:4px">${rowActions.map((a, i) => `<button class="btn btn-xs ${a.primary ? 'btn-primary' : ''}" data-row-action="${i}" data-id="${r.id}">${a.label}</button>`).join('')}</div>`
    });
    return `<div class="card"><div class="table-wrap">${UI.table({ columns: cols, rows, emptyText, className: 'cf-table', rowKey: 'id' })}</div>
      <div class="table-footer"><span class="table-tip">共 ${total} 条记录</span><div class="spacer"></div>${UI.pager(total, state.page, pageSize)}</div></div>`;
  }

  function openDetail(record, ctx) {
    const tabs = [...(detailTabs.length ? detailTabs : [{ key: 'detail', label: '详细信息', render: (r) => autoDetail(r) }])];
    const d = UI.drawer({
      title: `<div class="row-gap">${UI.esc(record.name || record.title || record.code || '记录详情')}<span class="tag tag-blue">${UI.esc(record.code || record.id)}</span></div>`,
      width: detailWidth,
      body: `<div class="cf-detail-tabs">${tabs.map((t, i) => `<span class="cf-dtab ${i === 0 ? 'active' : ''}" data-dtab="${t.key}">${t.label}</span>`).join('')}</div>
        <div class="cf-detail-body" id="cfDetailBody">${tabs[0].render(record, clickCtx(ctx))}</div>`,
      onMount(el, close) {
        const body = el.querySelector('#cfDetailBody');
        el.querySelectorAll('[data-dtab]').forEach(tab => tab.addEventListener('click', () => {
          el.querySelectorAll('[data-dtab]').forEach(x => x.classList.remove('active'));
          tab.classList.add('active');
          const t = tabs.find(x => x.key === tab.dataset.dtab);
          body.innerHTML = t.render(record, clickCtx(ctx));
          bindDetailActions(body, record, ctx, close);
        }));
        bindDetailActions(body, record, ctx, close);
      }
    });
    return d;
  }

  function bindDetailActions(body, record, ctx, close) {
    body.querySelectorAll('[data-open-flow]').forEach(b => b.addEventListener('click', () => { close && close(); navigate('/workflow'); }));
    if (cfg.bindDetail) cfg.bindDetail(body, record, clickCtx(ctx), close);
  }

  function autoDetail(r) {
    const rows = Object.entries(r).filter(([k, v]) => v != null && typeof v !== 'object' && k !== 'id').map(([k, v]) => `<div class="detail-row"><span>${fieldLabel(k)}</span><b>${UI.esc(v)}</b></div>`).join('');
    return `<div class="detail-list">${rows}</div>`;
  }

  function fieldLabel(k) {
    const all = [...createFields || [], ...editFields || [], ...(cfg.fields || [])];
    const f = all.find(x => x.key === k);
    return f ? (f.label || k) : k;
  }

  function rerender(ctx) {
    const wrap = document.querySelector('[data-cf-table]');
    if (wrap) wrap.innerHTML = tableHTML(ctx);
    const st = document.querySelector('[data-cf-stats]');
    if (st) st.innerHTML = statCards(stats);
    bindTable(ctx);
  }

  function bindTable(ctx) {
    const scope = document.querySelector('[data-cf-table]') || document;
    scope.querySelectorAll('tr[data-row-key]').forEach(tr => {
      tr.addEventListener('click', (e) => {
        if (e.target.closest('button')) return;
        const r = Biz.get(entity, tr.dataset.rowKey);
        if (r) openDetail(r, ctx);
      });
    });
    scope.querySelectorAll('[data-row-action]').forEach(btn => btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const r = Biz.get(entity, btn.dataset.id);
      const action = rowActions[Number(btn.dataset.rowAction)];
      if (r && action) action.onClick(r, clickCtx(ctx));
    }));
    scope.querySelectorAll('.pager .pg').forEach(pg => pg.addEventListener('click', () => {
      if (pg.classList.contains('disabled') || pg.classList.contains('active')) return;
      const p = Number(pg.dataset.page);
      if (p > 0) { state.page = p; rerender(ctx); }
    }));
  }

  function exportCSV(ctx) {
    const { rows } = Biz.list(entity, { q: state.q, filters: state.filters, sort: state.sort, pageSize: 99999 });
    const csv = Biz.toCSV(entity, rows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = (exportName || title) + '_' + new Date().toISOString().slice(0, 10) + '.csv'; a.click();
    Biz.audit('导出', `导出${title} ${rows.length} 条`);
    UI.toast(`已导出 ${rows.length} 条数据`);
  }

  function doCreate(ctx) {
    if (!createFields) return;
    openForm({
      title: `新增${title.replace('中心', '').replace('管理', '')}`, fields: createFields, ctx, submitText: '创建',
      onSubmit(data) {
        const record = Biz.create(entity, { ...(cfg.onCreateDefaults || {}), ...data, creator: Biz.currentUser().name });
        UI.toast('创建成功');
        if (onSaved) onSaved(record, clickCtx(ctx), true);
        rerender(ctx);
        // 关闭弹窗
        document.querySelectorAll('.modal-mask').forEach((m, i, arr) => { if (i === arr.length - 1) m.remove(); });
      }
    });
  }

  function doEdit(record, ctx) {
    const fields = editFields || createFields;
    if (!fields) return;
    openForm({
      title: `编辑${title.replace('中心', '').replace('管理', '')}`, fields, values: record, ctx,
      onSubmit(data) {
        const rec = Biz.update(entity, record.id, data);
        UI.toast('保存成功');
        if (onSaved) onSaved(rec, clickCtx(ctx), false);
        rerender(ctx);
        document.querySelectorAll('.modal-mask').forEach((m, i, arr) => { if (i === arr.length - 1) m.remove(); });
      }
    });
  }

  return {
    render(ctx) {
      if (permission && !Biz.canModule(permission)) return permDenied(ctx);
      return `<div class="page cf-page cf-${key}">
        <div class="page-head">
          <div><div class="page-title">${title}</div>${subtitle ? `<div class="page-desc">${subtitle}</div>` : ''}</div>
          <div class="spacer"></div>
          ${toolbarActions.map((a, i) => `<button class="btn ${a.primary ? 'btn-primary' : ''}" data-toolbar="${i}">${a.icon ? icon(a.icon, 14) : ''} ${a.label}</button>`).join('')}
          <button class="btn" data-cf-export>${icon('download', 14)} 导出</button>
          ${createFields ? `<button class="btn btn-primary" data-cf-create>${icon('plus', 14)} ${createLabel}</button>` : ''}
        </div>
        <div data-cf-stats>${statCards(stats)}</div>
        <div class="card cf-filter-card"><div class="filter-bar">
          <div class="search-box">${icon('search', 14)}<input data-cf-q placeholder="搜索${searchKeys.length ? '（' + searchKeys.join(' / ') + '）' : ''}" value="${UI.esc(state.q)}"></div>
          ${filters.map((f, i) => `<select class="select" data-cf-filter="${i}" style="width:150px"><option value="">${f.label}</option>${(typeof f.options === 'function' ? f.options(Biz) : f.options || []).map(o => { const v = typeof o === 'string' ? o : o.value; const l = typeof o === 'string' ? o : o.label; return `<option value="${UI.esc(v)}">${UI.esc(l)}</option>`; }).join('')}</select>`).join('')}
          <button class="btn btn-sm" data-cf-reset>${icon('refresh-cw', 13)} 重置</button>
          ${batch ? `<div class="spacer"></div><span class="table-tip">勾选后可批量操作</span>` : ''}
        </div></div>
        <div data-cf-table>${tableHTML(ctx)}</div>
      </div>`;
    },
    mount(ctx) {
      if (permission && !Biz.canModule(permission)) return;
      bindTable(ctx);
      const root = document.querySelector('.cf-page');
      const qInput = root.querySelector('[data-cf-q]');
      if (qInput) qInput.addEventListener('input', () => { state.q = qInput.value; state.page = 1; rerender(ctx); });
      root.querySelectorAll('[data-cf-filter]').forEach(sel => sel.addEventListener('change', () => {
        const f = filters[Number(sel.dataset.cfFilter)];
        state.filters[f.key] = sel.value; state.page = 1; rerender(ctx);
      }));
      root.querySelector('[data-cf-reset]')?.addEventListener('click', () => { state.q = ''; state.filters = {}; state.page = 1; root.querySelector('[data-cf-q]').value = ''; root.querySelectorAll('[data-cf-filter]').forEach(s => s.value = ''); rerender(ctx); });
      root.querySelector('[data-cf-export]')?.addEventListener('click', () => exportCSV(ctx));
      root.querySelector('[data-cf-create]')?.addEventListener('click', () => doCreate(ctx));
      root.querySelectorAll('[data-toolbar]').forEach(btn => btn.addEventListener('click', () => {
        const a = toolbarActions[Number(btn.dataset.toolbar)];
        a.onClick(clickCtx(ctx));
      }));
      if (afterMount) afterMount(clickCtx(ctx), { rerender: () => rerender(ctx), state });
      window.addEventListener('biz:change', () => {});
    },
    manualTabs: true,
    // 供自定义页面复用
    helpers: { doCreate, doEdit, openDetail, rerender, exportCSV, state }
  };
}

/* ---------------- 通用关联列表 ---------------- */
export function relatedList(entity, filterKey, id, columns, ctx) {
  const rows = Biz.list(entity, { filters: { [filterKey]: id }, pageSize: 99 }).rows;
  if (!rows.length) return '<div class="empty-state"><div class="empty-title">暂无关联记录</div></div>';
  return UI.table({ columns: columns.map(c => ({ title: c.title, render: (r) => c.render ? c.render(r) : (r[c.key] ?? '--') })), rows });
}

export function bizStat(label, value, unit = '') { return `<span class="cf-inline-stat"><b>${value}</b>${unit} ${label}</span>`; }
export function money(n) { return Number(n || 0).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
export function date(v) { return v ? String(v).slice(0, 10) : '--'; }
export function userTag(name) { return `<span class="cf-user">${UI.avatar(name, 'sm')}<span>${UI.avatarText(name)}</span></span>`; }

/* 页面公共样式（避免每个页面重复写 CSS） */
const style = document.createElement('style');
style.textContent = `
.cf-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px;margin-bottom:16px}
.cf-stat{background:#fff;border-radius:5px;box-shadow:var(--shadow-card);padding:14px 18px;border-left:3px solid var(--primary)}
.cf-stat-label{font-size:12px;color:var(--text-3);display:flex;align-items:center;gap:5px}
.cf-stat-value{font-size:22px;font-weight:700;color:var(--text-1);font-family:var(--font-num);margin-top:6px}
.cf-stat-value span{font-size:11px;color:var(--text-3);margin-left:3px;font-weight:400}
.cf-stat-sub{font-size:11px;color:var(--text-3);margin-top:3px}
.cf-filter-card{margin-bottom:16px}.cf-filter-card .filter-bar{padding:12px 16px}
.cf-filter-card .search-box{width:260px}
.cf-table tbody tr{cursor:pointer}
.cf-detail-tabs{display:flex;gap:20px;border-bottom:1px solid var(--line);padding:0 4px;margin-bottom:14px}
.cf-dtab{font-size:13px;color:var(--text-2);padding:9px 0;cursor:pointer;position:relative}
.cf-dtab.active{color:var(--primary);font-weight:600}
.cf-dtab.active::after{content:"";position:absolute;left:0;right:0;bottom:-1px;height:2px;background:var(--primary)}
.cf-user{display:inline-flex;align-items:center;gap:5px}
.cf-inline-stat b{font-family:var(--font-num);font-size:16px;margin-right:2px}
.cf-flow-tab .cf-flow-head{display:flex;align-items:center;gap:8px}
.cf-card{background:#fff;border-radius:5px;box-shadow:var(--shadow-card);padding:16px 18px;margin-bottom:14px}
.cf-section-title{font-size:13px;font-weight:600;color:var(--text-1);margin:0 0 10px;display:flex;align-items:center;gap:6px}
.cf-kv{display:grid;grid-template-columns:1fr 1fr;gap:0 20px}
.cf-kv .detail-row span{width:90px}
.cf-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}
`;
document.head.appendChild(style);

export { Biz, UI, icon, navigate };
