/* ============================================================
   中建数智平台 · UI 组件库（模板字符串 + 轻量交互）
   ============================================================ */
import { icon } from './icons.js';

/* -------------- 基础工具 -------------- */
export const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export function h(html) { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; }
export function on(el, evt, sel, fn) {
  if (typeof sel === 'function') { el.addEventListener(evt, sel); return; }
  el.addEventListener(evt, (e) => { const t = e.target.closest(sel); if (t && el.contains(t)) fn(e, t); });
}
export function delegate(root, evt, selector, fn) {
  root.addEventListener(evt, (e) => {
    const t = e.target.closest(selector);
    if (t && root.contains(t)) fn(e, t);
  });
}
export const fmtNum = (n, d = 0) => {
  if (n === null || n === undefined || n === '' || isNaN(Number(n))) return '--';
  return Number(n).toLocaleString('zh-CN', { minimumFractionDigits: d, maximumFractionDigits: d });
};
export const fmtMoney = (n, d = 2) => fmtNum(n, d);
export const fmtWan = (n, d = 2) => fmtNum(n, d);
export function fmtDate(v, pattern = 'YYYY-MM-DD') {
  if (!v) return '--';
  const raw = String(v);
  const d = v instanceof Date ? v : (raw.includes('T') || /Z$/.test(raw) ? new Date(raw) : new Date(raw.replace(/-/g, '/')));
  if (isNaN(d.getTime())) return raw;
  const p = (x) => String(x).padStart(2, '0');
  return pattern.replace('YYYY', d.getFullYear()).replace('MM', p(d.getMonth() + 1)).replace('DD', p(d.getDate()))
    .replace('HH', p(d.getHours())).replace('mm', p(d.getMinutes())).replace('ss', p(d.getSeconds()));
}
export function timeAgo(v) {
  if (!v) return '';
  const d = new Date(String(v).replace(/-/g, '/'));
  const diff = (Date.now() - d.getTime()) / 1000;
  if (diff < 60) return '刚刚';
  if (diff < 3600) return Math.floor(diff / 60) + '分钟前';
  if (diff < 86400) return Math.floor(diff / 3600) + '小时前';
  if (diff < 86400 * 30) return Math.floor(diff / 86400) + '天前';
  return fmtDate(v, 'YYYY-MM-DD');
}
export function cls(...arr) { return arr.filter(Boolean).join(' '); }
export function hash(str) { let h = 0; for (let i = 0; i < String(str).length; i++) h = (h * 31 + String(str).charCodeAt(i)) >>> 0; return h; }

/* -------------- 头像 -------------- */
export function avatar(name, size = '', extra = '') {
  const n = String(name || '用户').replace(/\/.*$/, '');
  const short = /[\u4e00-\u9fa5]/.test(n) ? n.slice(-2) : n.slice(0, 2).toUpperCase();
  const g = 'g' + (hash(n) % 6 + 1);
  return `<span class="avatar ${size} ${g} ${extra}" title="${esc(n)}">${esc(short)}</span>`;
}
export function avatarText(name) { return String(name || '').replace(/\/.*$/, ''); }

/* -------------- 图标快捷 -------------- */
export const ic = icon;
export function refreshIcon(extra = '') { return `<span class="icon-refresh ${extra}" data-refresh title="刷新">${icon('refresh-cw', 13)}</span>`; }
export function moreLink(text = 'MORE', extra = '') {
  return `<span class="more-link ${extra}">${text} ${icon('chevron-right', 12)}</span>`;
}

/* -------------- 卡片 -------------- */
export function card({ title = '', tabs = null, activeTab = 0, extra = '', body = '', foot = '', className = '', bodyClass = '', headClass = '', flush = false, titleIcon = '', headTabs = false } = {}) {
  const head = (title || tabs || extra) ? `
    <div class="${headTabs ? 'widget-head-tabs' : 'card-head'} ${headClass}">
      ${title ? `<div class="card-title">${titleIcon ? icon(titleIcon, 15) : ''}${title}</div>` : ''}
      ${tabs ? renderTabs(tabs, activeTab) : ''}
      ${extra ? `<div class="card-extra">${extra}</div>` : ''}
    </div>` : '';
  return `<section class="card ${className}">
    ${head}
    <div class="card-body ${flush ? 'flush' : ''} ${bodyClass}">${body}</div>
    ${foot ? `<div class="card-foot">${foot}</div>` : ''}
  </section>`;
}

/* -------------- 标签页 -------------- */
export function renderTabs(tabs, active = 0) {
  return `<div class="tabs" data-tabs>${tabs.map((t, i) => {
    let label = typeof t === 'string' ? t : t.label;
    const badge = typeof t === 'object' && t.count != null ? `<span class="tab-count">${t.count}</span>` : '';
    const key = typeof t === 'object' && t.key != null ? t.key : i;
    return `<div class="tab ${i === active ? 'active' : ''}" data-tab-key="${esc(key)}">${label}${badge}</div>`;
  }).join('')}</div>`;
}
export function bindTabs(root, cb) {
  $$('[data-tabs]', root).forEach(box => {
    box.addEventListener('click', (e) => {
      const t = e.target.closest('.tab');
      if (!t || !box.contains(t)) return;
      $$('.tab', box).forEach(x => x.classList.remove('active'));
      t.classList.add('active');
      if (cb) cb(t.dataset.tabKey, t, box);
    });
  });
}

/* -------------- KPI 指标条 -------------- */
export function kpiStrip(items) {
  return `<div class="kpi-strip">${items.map(it => `
    <div class="kpi-item">
      <div class="kpi-value">${it.value}${it.unit ? `<span class="unit">${it.unit}</span>` : ''}</div>
      <div class="kpi-label">${it.label}</div>
    </div>`).join('')}</div>`;
}

/* -------------- 2x2 统计 -------------- */
export function statGrid(items) {
  return `<div class="stat-grid">${items.map(it => `
    <div class="stat-cell">
      <div class="stat-icon ${it.color || ''}">${icon(it.icon || 'activity', 19)}</div>
      <div class="stat-body">
        <div class="stat-value">${it.value}${it.unit ? `<span class="unit">${it.unit}</span>` : ''}</div>
        <div class="stat-label">${it.label}</div>
      </div>
    </div>`).join('')}</div>`;
}

/* -------------- 表格 -------------- */
export function table({ columns = [], rows = [], rowKey = null, emptyText = '暂无数据', emptyIcon = 'inbox', className = '', rowClass = null, onRowClick = true, footer = '', theadExtra = '' } = {}) {
  const colgroup = columns.map(c => `<col style="${c.width ? `width:${c.width}` : ''}">`).join('');
  const head = columns.map(c => `<th class="${c.className || ''}" style="${c.style || ''}">${c.title || ''}${c.sortable ? ` <span class="sort-ico">${icon('chevrons-up-down', 11, '', 'opacity:.35')}</span>` : ''}</th>`).join('');
  const body = rows.length ? rows.map((r, i) => {
    const key = rowKey ? r[rowKey] : i;
    const tds = columns.map(c => {
      let val;
      if (typeof c.render === 'function') val = c.render(r, i);
      else val = r[c.key];
      if (val === undefined || val === null || val === '') val = '<span class="text-3">--</span>';
      return `<td class="${c.cellClass || ''}">${val}</td>`;
    }).join('');
    const rc = typeof rowClass === 'function' ? rowClass(r, i) : '';
    return `<tr data-row-key="${esc(key)}" class="${rc}" ${onRowClick ? 'data-clickable="1"' : ''}>${tds}</tr>`;
  }).join('') : `<tr><td colspan="${columns.length}"><div class="table-empty">${icon(emptyIcon, 34)}<div>${emptyText}</div></div></td></tr>`;
  return `<div class="table-wrap"><table class="data-table ${className}">
    <colgroup>${colgroup}</colgroup>
    <thead><tr>${head}${theadExtra}</tr></thead>
    <tbody>${body}</tbody>
  </table></div>${footer ? `<div class="table-footer">${footer}</div>` : ''}`;
}

export function pager(total, page = 1, size = 10) {
  const pages = Math.max(1, Math.ceil(total / size));
  let html = `<div class="pager"><span class="table-tip">共 ${total} 条</span>
    <span class="pg ${page <= 1 ? 'disabled' : ''}" data-page="${page - 1}">${icon('chevron-left', 13)}</span>`;
  for (let i = 1; i <= Math.min(pages, 5); i++) html += `<span class="pg ${i === page ? 'active' : ''}" data-page="${i}">${i}</span>`;
  if (pages > 5) html += `<span class="pg disabled">…</span><span class="pg" data-page="${pages}">${pages}</span>`;
  html += `<span class="pg ${page >= pages ? 'disabled' : ''}" data-page="${page + 1}">${icon('chevron-right', 13)}</span></div>`;
  return html;
}

/* -------------- 标签 / 状态 -------------- */
const TAG_TYPES = {
  blue: 'tag-blue', cyan: 'tag-cyan', green: 'tag-green', orange: 'tag-orange', red: 'tag-red',
  purple: 'tag-purple', gray: 'tag-gray', gold: 'tag-gold'
};
export function tag(text, type = 'gray', dot = false) {
  return `<span class="tag ${TAG_TYPES[type] || type || ''}">${dot ? '<i class="dot"></i>' : ''}${esc(text)}</span>`;
}
export function statusTag(status) {
  const map = {
    '履约中': 'green', '执行中': 'green', '已完成': 'green', '已通过': 'green', '合格': 'green', '已处理': 'green', '已评价': 'green', '正常': 'green', '在线': 'green',
    '未激活': 'gray', '待审核': 'orange', '审批中': 'blue', '进行中': 'blue', '立项阶段': 'orange', '筹备阶段': 'gold', '招标阶段': 'blue', '投标阶段': 'cyan', '比价阶段': 'purple', '评审阶段': 'orange', '中标阶段': 'green',
    '审批阶段': 'blue', '已忽略': 'gray', '未开始': 'gray', '已评分': 'green', '签署中': 'blue', '已归档': 'gray', '停用': 'red',
    '高风险': 'red', '中风险': 'orange', '低风险': 'gold', '异常': 'red', '预警': 'orange'
  };
  return tag(status, map[status] || 'blue');
}

/* -------------- 进度 / 金额 / 趋势 -------------- */
export function progress(pct, color = '') {
  return `<div class="progress ${color}"><div class="bar" style="width:${Math.max(0, Math.min(100, pct))}%"></div></div>`;
}
export function progressRow(pct, color = '') {
  return `<div class="progress-row">${progress(pct, color)}<span class="progress-num">${pct}%</span></div>`;
}
export function amount(n, unit = '元', opts = {}) {
  if (n === null || n === undefined || n === '') return '--';
  return `<span class="amount ${opts.strong ? 'strong' : ''} ${opts.color || ''}">${opts.cur === false ? '' : `<span class="cur">${unit}</span>`}${fmtNum(n, opts.decimals != null ? opts.decimals : 2)}</span>`;
}
export function trend(v, dir = 'up') {
  return `<span class="trend-${dir}">${dir === 'up' ? '↗' : '↘'} ${v}</span>`;
}

/* -------------- 空状态 -------------- */
export function empty(text = '暂无数据', desc = '', iconName = 'inbox') {
  return `<div class="empty-state"><div class="empty-icon">${icon(iconName, 30)}</div><div class="empty-title">${text}</div>${desc ? `<div class="empty-desc">${desc}</div>` : ''}</div>`;
}

/* -------------- Toast -------------- */
export function toast(msg, type = 'success', duration = 2400) {
  let wrap = $('.toast-wrap');
  if (!wrap) { wrap = h('<div class="toast-wrap"></div>'); document.body.appendChild(wrap); }
  const iconName = type === 'error' ? 'circle-x' : type === 'warn' ? 'triangle-alert' : 'circle-check';
  const t = h(`<div class="toast ${type}">${icon(iconName, 15)}<span>${esc(msg)}</span></div>`);
  wrap.appendChild(t);
  setTimeout(() => { t.classList.add('hide'); setTimeout(() => t.remove(), 260); }, duration);
}

/* -------------- Modal -------------- */
let modalSeq = 0;
export function modal({ title = '', body = '', foot = '', size = '', hero = null, onMount = null, onClose = null, closable = true } = {}) {
  const id = 'm' + (++modalSeq);
  const mask = h(`<div class="modal-mask" data-modal-id="${id}">
    <div class="modal ${size}" role="dialog">
      ${hero ? `<div class="modal-hero"><div class="modal-title">${title}</div>${closable ? `<button class="icon-btn" data-close>${icon('x', 17)}</button>` : ''}</div>` :
      `<div class="modal-head"><div class="modal-title">${title}</div>${closable ? `<button class="icon-btn" data-close>${icon('x', 17)}</button>` : ''}</div>`}
      <div class="modal-body">${body}</div>
      ${foot ? `<div class="modal-foot">${foot}</div>` : ''}
    </div>
  </div>`);
  document.body.appendChild(mask);
  const close = () => { mask.remove(); if (onClose) onClose(); };
  mask.addEventListener('click', (e) => {
    if (e.target === mask && closable) close();
    if (e.target.closest('[data-close]')) close();
  });
  if (onMount) onMount(mask, close);
  return { el: mask, close, body: $('.modal-body', mask) };
}
export function confirm({ title = '操作确认', text = '确认执行该操作吗？', okText = '确定', cancelText = '取消', danger = false, onOk = null } = {}) {
  return modal({
    title, size: 'sm',
    body: `<div class="row-gap" style="align-items:flex-start">${icon(danger ? 'triangle-alert' : 'circle-help', 20, danger ? 'text-red' : 'text-primary')}<div style="line-height:1.7">${text}</div></div>`,
    foot: `<button class="btn" data-close>${cancelText}</button><button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-ok>${okText}</button>`,
    onMount(el, close) {
      el.querySelector('[data-ok]').addEventListener('click', () => { close(); if (onOk) onOk(); });
    }
  });
}

/* -------------- 抽屉 -------------- */
export function drawer({ title = '', body = '', foot = '', width = 480, onMount = null } = {}) {
  const mask = h('<div class="drawer-mask"></div>');
  const dr = h(`<aside class="drawer" style="width:${width}px">
    <div class="drawer-head"><div class="drawer-title">${title}</div><button class="icon-btn" data-close>${icon('x', 17)}</button></div>
    <div class="drawer-body">${body}</div>
    ${foot ? `<div class="drawer-foot">${foot}</div>` : ''}
  </aside>`);
  document.body.appendChild(mask); document.body.appendChild(dr);
  const close = () => { mask.remove(); dr.remove(); };
  mask.addEventListener('click', close);
  dr.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', close));
  if (onMount) onMount(dr, close);
  return { el: dr, close };
}

/* -------------- 下拉 -------------- */
export function dropdown(trigger, items, { align = 'left', onSelect = null } = {}) {
  const id = 'dd' + Math.random().toString(36).slice(2, 8);
  const html = `<div class="dropdown-panel ${align === 'right' ? 'right' : ''}" data-dd="${id}">
    ${items.map((it, i) => it.sep ? '<div class="dropdown-sep"></div>' :
      it.title ? `<div class="dropdown-title">${it.title}</div>` :
        `<div class="dropdown-item ${it.active ? 'active' : ''}" data-idx="${i}" data-key="${esc(it.key || '')}">${it.icon ? icon(it.icon, 15) : ''}<span style="flex:1">${it.label}</span>${it.suffix || ''}</div>`).join('')}
  </div>`;
  const panel = h(html);
  trigger.style.position = 'relative';
  trigger.appendChild(panel);
  const close = () => { panel.remove(); document.removeEventListener('click', outside, true); };
  const outside = (e) => { if (!panel.contains(e.target) && !trigger.contains(e.target)) close(); };
  setTimeout(() => document.addEventListener('click', outside, true));
  panel.addEventListener('click', (e) => {
    e.stopPropagation();
    const item = e.target.closest('.dropdown-item');
    if (item) {
      const it = items[Number(item.dataset.idx)];
      if (onSelect) onSelect(it, item);
      close();
    }
  });
  return { el: panel, close };
}

/* -------------- 表单控件 -------------- */
export function formItem(label, control, { required = false, tip = '', className = '' } = {}) {
  return `<div class="form-item ${className}"><label class="form-label">${required ? '<span class="required">*</span>' : ''}${label}</label>${control}${tip ? `<div class="form-tip">${tip}</div>` : ''}</div>`;
}
export function input({ value = '', placeholder = '', name = '', type = 'text', className = '', attrs = '' } = {}) {
  return `<input class="input ${className}" type="${type}" name="${esc(name)}" value="${esc(value)}" placeholder="${esc(placeholder)}" ${attrs}>`;
}
export function select({ options = [], value = '', name = '', className = '' } = {}) {
  return `<select class="select ${className}" name="${esc(name)}">${options.map(o => {
    const v = typeof o === 'string' ? o : o.value; const l = typeof o === 'string' ? o : o.label;
    return `<option value="${esc(v)}" ${String(v) === String(value) ? 'selected' : ''}>${esc(l)}</option>`;
  }).join('')}</select>`;
}
export function switchEl(on = false) { return `<span class="switch ${on ? 'on' : ''}" data-switch></span>`; }

/* -------------- 数据小部件 -------------- */
export function metricLine(label, value, iconName = 'dot') {
  return `<div class="metric-line"><div class="ml-label">${icon(iconName, 14)}${label}</div><div class="ml-value">${value}</div></div>`;
}
export function notice(text, type = 'info') {
  const iconName = type === 'warn' ? 'triangle-alert' : type === 'danger' ? 'circle-alert' : 'info';
  return `<div class="notice-bar ${type === 'info' ? '' : type}">${icon(iconName, 15)}<span>${text}</span></div>`;
}

/* -------------- 通用空链接占位 -------------- */
export function comingSoon(e, name = '该功能') {
  if (e) e.preventDefault();
  toast(`「${name}」演示版本正在建设中`, 'warn');
}

/* -------------- 图表占位容器 -------------- */
export function chartBox(id, cls = '') {
  return `<div class="chart ${cls}" data-echart="${id}"></div>`;
}

/* -------------- 通用表格交互（行点击 / 页签） -------------- */
export function bindTableRows(root, handler) {
  delegate(root, 'click', 'tr[data-clickable]', (e, tr) => {
    if (e.target.closest('a,button,.tag,.switch,[data-noclick]')) return;
    const table = tr.closest('table');
    const idx = [...table.querySelectorAll('tbody tr')].indexOf(tr);
    handler(tr.dataset.rowKey, idx, tr);
  });
  delegate(root, 'click', '.pager .pg', (e, pg) => {
    if (pg.classList.contains('disabled') || pg.classList.contains('active')) return;
    handler && toast('演示数据已分页展示');
  });
}
