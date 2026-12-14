/* ============================================================
   中建数智平台 · 交互式甘特图组件（全动态 / 全交互 / 全流程）
   支持：日/周/月缩放、拖拽移动、左右拉伸、进度拖拽、里程碑、
   依赖关系（FS/SS/FF/SF + 拖拽连线）、关键路径、基线对比、
   分组折叠、筛选、今日线、右键菜单、双击编辑、导出、全屏
   ============================================================ */
import { icon } from './icons.js';
import * as UI from './ui.js';
import { Biz } from './biz.js';

const DAY = 86400000;
let styleInjected = false;
export function injectGanttStyles() {
  if (styleInjected) return;
  styleInjected = true;
  const style = document.createElement('style');
  style.textContent = `
.gt-wrap{border:1px solid #e6edf6;border-radius:6px;background:#fff;overflow:hidden;display:flex;flex-direction:column;font-size:12px;color:#33415c}
.gt-toolbar{display:flex;align-items:center;gap:8px;padding:9px 12px;border-bottom:1px solid #eef3f9;background:#fbfdff;flex-wrap:wrap}
.gt-btn{display:inline-flex;align-items:center;gap:4px;height:26px;padding:0 9px;border:1px solid #dfe8f3;border-radius:4px;background:#fff;color:#33415c;cursor:pointer;font-size:12px;white-space:nowrap}
.gt-btn:hover{border-color:#7fb0ec;color:#1f6fd6}
.gt-btn.primary{background:#2f7fe0;border-color:#2f7fe0;color:#fff}
.gt-btn.primary:hover{background:#256fcc}
.gt-btn.danger:hover{border-color:#e4555f;color:#e4555f}
.gt-seg{display:inline-flex;border:1px solid #dfe8f3;border-radius:4px;overflow:hidden}
.gt-seg span{padding:0 9px;height:26px;line-height:26px;cursor:pointer;background:#fff;color:#5c6b81;border-right:1px solid #eef3f9}
.gt-seg span:last-child{border-right:0}
.gt-seg span.active{background:#eaf3ff;color:#1f6fd6;font-weight:600}
.gt-spacer{flex:1}
.gt-body{display:flex;min-height:200px;max-height:640px;overflow:hidden;position:relative}
.gt-left{width:640px;flex:none;overflow:hidden;border-right:1px solid #e6edf6;display:flex;flex-direction:column}
.gt-left-scroll{overflow:hidden;flex:1}
.gt-lhead{display:flex;height:56px;flex:none;background:#f7fafd;border-bottom:1px solid #e6edf6;align-items:flex-end}
.gt-lhead>div{padding:0 8px 7px;font-weight:600;color:#5c6b81;font-size:11.5px;box-sizing:border-box;white-space:nowrap}
.gt-row{display:flex;align-items:center;height:36px;border-bottom:1px solid #f1f5fa;box-sizing:border-box}
.gt-row:hover{background:#f7fbff}
.gt-row.selected{background:#eaf3ff}
.gt-cell{padding:0 8px;box-sizing:border-box;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;display:flex;align-items:center;gap:5px}
.gt-cell.w-name{flex:1;min-width:0}
.gt-cell.w-owner{width:70px;flex:none}
.gt-cell.w-start{width:82px;flex:none;color:#5c6b81}
.gt-cell.w-end{width:82px;flex:none;color:#5c6b81}
.gt-cell.w-dur{width:46px;flex:none;color:#5c6b81;text-align:right;justify-content:flex-end}
.gt-cell.w-act{width:100px;flex:none;gap:3px}
.gt-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;cursor:pointer}
.gt-name:hover{color:#1f6fd6}
.gt-toggle{width:16px;height:16px;display:inline-flex;align-items:center;justify-content:center;color:#8a99ad;cursor:pointer;flex:none}
.gt-toggle.ph{visibility:hidden}
.gt-ico{width:16px;height:16px;display:inline-flex;align-items:center;justify-content:center;flex:none;color:#5c8fd6}
.gt-ico.milestone{color:#e4555f}
.gt-ico.phase{color:#7a6ff0}
.gt-pri{font-size:10px;padding:1px 4px;border-radius:3px;background:#fff2e8;color:#e08b2a;flex:none}
.gt-act-btn{border:0;background:none;color:#8a99ad;cursor:pointer;padding:2px;border-radius:3px;display:inline-flex}
.gt-act-btn:hover{color:#1f6fd6;background:#eaf3ff}
.gt-right{flex:1;overflow:auto;position:relative;overflow-y:hidden}
.gt-canvas{position:relative;min-width:100%}
.gt-head{position:sticky;top:0;z-index:6;height:56px;background:#f7fafd;border-bottom:1px solid #e6edf6}
.gt-head-row{display:flex;height:28px}
.gt-head-cell{flex:none;border-right:1px solid #eef3f9;font-size:11px;color:#5c6b81;display:flex;align-items:center;justify-content:center;white-space:nowrap;box-sizing:border-box;overflow:hidden}
.gt-body-inner{position:relative}
.gt-grid-row{position:absolute;left:0;right:0;height:36px;border-bottom:1px solid #f1f5fa}
.gt-grid-row.weekend{background:#fafcff}
.gt-grid-row.sel{background:#f2f8ff}
.gt-vline{position:absolute;top:0;bottom:0;width:1px;background:#f1f5fa;z-index:0}
.gt-vline.month{background:#e6edf6}
.gt-today{position:absolute;top:0;bottom:0;width:2px;background:#e4555f;z-index:5;pointer-events:none}
.gt-today-flag{position:absolute;top:0;left:-26px;background:#e4555f;color:#fff;font-size:10px;padding:1px 4px;border-radius:3px;white-space:nowrap}
.gt-bar{position:absolute;height:20px;top:8px;border-radius:4px;background:#cfe2fb;border:1px solid #8fbcf3;box-sizing:border-box;cursor:grab;z-index:3;display:flex;align-items:center;overflow:hidden;user-select:none}
.gt-bar:hover{box-shadow:0 2px 8px rgba(31,111,214,.25)}
.gt-bar.sel{outline:2px solid #1f6fd6;outline-offset:1px}
.gt-bar.critical{background:#ffe1e3;border-color:#f09a9f}
.gt-bar.phase{background:repeating-linear-gradient(45deg,#e7e5ff,#e7e5ff 6px,#dcd8ff 6px,#dcd8ff 12px);border-color:#b3a9f5;height:14px;top:11px;border-radius:3px}
.gt-bar-fill{position:absolute;left:0;top:0;bottom:0;background:#2f7fe0;opacity:.55;pointer-events:none}
.gt-bar.critical .gt-bar-fill{background:#e4555f}
.gt-bar-label{position:relative;z-index:2;padding:0 6px;font-size:10.5px;color:#1d2b45;white-space:nowrap;text-overflow:ellipsis;overflow:hidden;flex:1}
.gt-bar-progress-handle{position:absolute;right:-5px;top:-2px;bottom:-2px;width:9px;cursor:e-resize;z-index:4}
.gt-bar-resize-l,.gt-bar-resize-r{position:absolute;top:0;bottom:0;width:6px;cursor:w-resize;z-index:4}
.gt-bar-resize-l{left:-2px}.gt-bar-resize-r{right:-2px;cursor:e-resize}
.gt-milestone{position:absolute;top:7px;width:16px;height:16px;background:#e4555f;transform:rotate(45deg);border-radius:2px;border:1.5px solid #fff;box-shadow:0 0 0 1px #e4555f;cursor:grab;z-index:4}
.gt-milestone:hover{box-shadow:0 0 0 2px #e4555f}
.gt-milestone.sel{outline:2px solid #1f6fd6;outline-offset:2px}
.gt-baseline{position:absolute;height:3px;background:#b6c4d6;top:26px;border-radius:2px;z-index:1;opacity:.8}
.gt-dep-svg{position:absolute;inset:0;z-index:2;pointer-events:none;overflow:visible}
.gt-dep-path{fill:none;stroke:#8fbcf3;stroke-width:1.2}
.gt-dep-path.critical{stroke:#e4555f;stroke-width:1.6}
.gt-tip{position:fixed;z-index:9999;background:#1d2b45;color:#fff;font-size:11.5px;line-height:1.6;padding:7px 10px;border-radius:4px;pointer-events:none;box-shadow:0 6px 20px rgba(0,0,0,.25);max-width:320px;display:none}
.gt-ctx{position:fixed;z-index:9999;background:#fff;border:1px solid #dfe8f3;border-radius:5px;box-shadow:0 10px 30px rgba(20,60,120,.18);padding:4px;min-width:150px;display:none}
.gt-ctx div{padding:6px 10px;font-size:12px;border-radius:3px;cursor:pointer;color:#33415c;display:flex;align-items:center;gap:6px}
.gt-ctx div:hover{background:#eaf3ff;color:#1f6fd6}
.gt-ctx div.danger:hover{background:#ffeef0;color:#e4555f}
.gt-ctx .ctx-sep{height:1px;background:#eef3f9;margin:3px 0;padding:0}
.gt-empty{padding:40px;text-align:center;color:#b3bfd0;font-size:12px}
.gt-legend{display:flex;gap:14px;align-items:center;padding:6px 12px;border-top:1px solid #eef3f9;background:#fbfdff;font-size:11px;color:#7a8ba3;flex-wrap:wrap}
.gt-legend i{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:4px;vertical-align:-1px}
.gt-help{position:absolute;left:0;right:0;bottom:0;background:#fffbe6;border-top:1px solid #ffe58f;color:#8a6d3b;font-size:11px;padding:4px 12px;z-index:7}
.gt-owner-avatar{width:18px;height:18px;border-radius:50%;background:#eaf3ff;color:#1f6fd6;font-size:10px;display:inline-flex;align-items:center;justify-content:center;flex:none}
.gt-scroll-x{overflow-x:auto}
.gt-hidden{display:none!important}
@media (max-width:1200px){.gt-left{width:520px}.gt-cell.w-start,.gt-cell.w-end{display:none}}
`;
  document.head.appendChild(style);
}

const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const toDate = (v) => { if (!v) return null; const d = new Date(String(v).slice(0, 10) + 'T00:00:00'); return isNaN(d.getTime()) ? null : d; };
const fmtD = (d) => d ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` : '';
const addDays = (d, n) => { const x = new Date(d.getTime()); x.setDate(x.getDate() + n); return x; };
const diffDays = (a, b) => (!a || !b) ? 0 : Math.round((b.getTime() - a.getTime()) / DAY);
const dayKey = (d) => fmtD(d);
const WEEK_CN = ['日', '一', '二', '三', '四', '五', '六'];

/**
 * 创建交互式甘特图
 * @param {HTMLElement} host
 * @param {Object} cfg
 *  items: [{id,name,type:'task'|'phase'|'milestone',parentId,start,end,owner,status,progress,priority,deps, baselineStart, baselineEnd}]
 *  onUpdate(item, patch, oldItem)   onChange 后持久化
 *  onAdd(item, parent) 返回带 id 的 item
 *  onDelete(item)
 *  onOpen(item, tab) 查看详情
 *  onFlow(item, action) 触发流程
 *  readOnly, height, title
 */
export function createGantt(host, cfg = {}) {
  injectGanttStyles();
  const state = {
    view: cfg.view || 'week',          // day | week | month
    selected: null,
    expanded: new Set((cfg.items || []).filter(i => i.type === 'phase').map(i => i.id)),
    filterOwner: '',
    filterStatus: '',
    critical: !!cfg.showCritical,
    showBaseline: cfg.showBaseline !== false,
    drag: null,
    depMode: null,
    scrollLeft: 0,
    ctxItem: null,
    collapsed: false
  };
  if (cfg.expandedIds) state.expanded = new Set(cfg.expandedIds);
  const items = () => (cfg.items || []).map(i => ({ ...i }));
  const pid = cfg.projectId || '';

  /* ---------- 时间轴计算 ---------- */
  function allRange(list) {
    const dates = [];
    list.forEach(it => { [toDate(it.start), toDate(it.end), toDate(it.baselineStart), toDate(it.baselineEnd)].forEach(d => d && dates.push(d)); });
    if (!dates.length) { const t = new Date(); return { min: addDays(t, -7), max: addDays(t, 30) }; }
    const min = new Date(Math.min(...dates.map(d => d.getTime())));
    const max = new Date(Math.max(...dates.map(d => d.getTime())));
    return { min: addDays(min, -3), max: addDays(max, 8) };
  }
  function unit() {
    if (state.view === 'day') return { w: 28, sub: 'day' };
    if (state.view === 'month') return { w: 4.2, sub: 'month' };
    return { w: 8.6, sub: 'week' };
  }
  function totalDays() { const r = allRange(visibleItems()); return Math.max(30, diffDays(r.min, r.max)); }
  function xOf(d) { const r = allRange(visibleItems()); return diffDays(r.min, d) * unit().w; }
  function dateOf(x) { const r = allRange(visibleItems()); return addDays(r.min, Math.round(x / unit().w)); }

  /* ---------- 行结构（分组/折叠） ---------- */
  function visibleItems() {
    const list = items().filter(it => {
      if (state.filterOwner && it.owner !== state.filterOwner) return false;
      if (state.filterStatus && it.status !== state.filterStatus) return false;
      return true;
    });
    return flattenFilter(list);
  }
  function flattenFilter(list) {
    const roots = list.filter(i => !i.parentId).sort(sortFn);
    const out = [];
    const walk = (arr, depth) => {
      arr.forEach(it => {
        out.push({ ...it, _depth: depth });
        const kids = list.filter(i => i.parentId === it.id).sort(sortFn);
        if (kids.length && (state.expanded.has(it.id) || !state.expandedCollapsed)) walk(kids, depth + 1);
      });
    };
    // 处理默认折叠：phase 默认展开
    const expandedAll = cfg.allExpanded !== false;
    const walk2 = (arr, depth) => {
      arr.forEach(it => {
        out.push({ ...it, _depth: depth });
        const kids = list.filter(i => i.parentId === it.id).sort(sortFn);
        const show = kids.length && (state.expanded.has(it.id) || (!state.expanded.has(it.id) && expandedAll && !state.fullyCollapsed));
        if (show) walk2(kids, depth + 1);
      });
    };
    const flat = [];
    const walk3 = (arr, depth) => {
      arr.forEach(it => {
        flat.push({ ...it, _depth: depth });
        const kids = list.filter(i => i.parentId === it.id).sort(sortFn);
        if (!kids.length) return;
        const isOpen = state.expanded.has(it.id) || (!state.fullyCollapsed && (cfg.allExpanded !== false) && !state.collapsedSet.has(it.id));
        if (isOpen) walk3(kids, depth + 1);
      });
    };
    state.collapsedSet = state.collapsedSet || new Set();
    walk3(roots, 0);
    return flat;
  }
  function sortFn(a, b) { return (a.order != null && b.order != null) ? a.order - b.order : String(a.start || '').localeCompare(String(b.start || '')) || String(a.name).localeCompare(String(b.name)); }
  function togglePhase(id) {
    if (state.expanded.has(id)) state.expanded.delete(id);
    else state.expanded.add(id);
    render();
  }

  /* ---------- 依赖关键路径 ---------- */
  function depsOf(it) { return (it.deps || []).map(d => typeof d === 'string' ? { id: d, type: 'FS' } : d).filter(d => d && d.id); }
  function predsOf(it) {
    const list = items();
    return list.filter(x => depsOf(x).some(d => d.id === it.id)).map(x => ({ item: x, type: depsOf(x).find(d => d.id === it.id).type }));
  }
  function criticalSet() {
    const list = items().filter(i => i.type !== 'phase');
    const map = new Map(list.map(i => [i.id, i]));
    const dur = (i) => { const s = toDate(i.start) || new Date(); const e = toDate(i.end) || s; return Math.max(1, diffDays(s, e) + 1); };
    const preds = (i) => depsOf(i).map(d => map.get(d.id)).filter(Boolean);
    // 从开始到当前任务的最长路径
    const memo = new Map();
    const calc = (id, stack = new Set()) => {
      if (memo.has(id)) return memo.get(id);
      if (stack.has(id)) return 0;
      stack.add(id);
      const it = map.get(id); if (!it) return 0;
      let best = 0;
      preds(it).forEach(p => { best = Math.max(best, calc(p.id, stack)); });
      const v = dur(it) + best;
      memo.set(id, v);
      return v;
    };
    list.forEach(i => calc(i.id));
    const max = Math.max(...list.map(i => memo.get(i.id) || 0), 0);
    const out = new Set();
    const markChain = (it) => {
      if (!it) return;
      out.add(it.id);
      const remain = (memo.get(it.id) || dur(it)) - dur(it);
      const pred = preds(it).find(p => (memo.get(p.id) || 0) === remain);
      if (pred) markChain(pred);
    };
    list.filter(i => (memo.get(i.id) || 0) === max).forEach(markChain);
    return out;
  }
  /* ---------- 渲染 ---------- */
  function headCells() {
    const r = allRange(visibleItems());
    const u = unit();
    const days = Math.max(30, diffDays(r.min, r.max));
    const cellsTop = [], cellsBottom = [];
    if (state.view === 'day') {
      for (let i = 0; i < days; i++) {
        const d = addDays(r.min, i);
        cellsBottom.push({ w: u.w, label: `${d.getMonth() + 1}/${d.getDate()} ${WEEK_CN[d.getDay()]}` });
      }
      // 顶部按月份分组
      let i = 0;
      while (i < days) {
        const d = addDays(r.min, i);
        let span = 1;
        while (i + span < days && addDays(r.min, i + span).getMonth() === d.getMonth()) span++;
        cellsTop.push({ w: span * u.w, label: `${d.getFullYear()}年${d.getMonth() + 1}月` });
        i += span;
      }
    } else if (state.view === 'month') {
      const totalW = days * u.w;
      const cols = Math.max(1, Math.round(900 / (u.w * 30)));
      const segW = totalW / cols;
      let i = 0;
      while (i < days) {
        const d = addDays(r.min, i);
        let span = 1;
        while (i + span < days && addDays(r.min, i + span).getMonth() === d.getMonth()) span++;
        cellsTop.push({ w: span * u.w, label: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}` });
        i += span;
      }
      cellsBottom.push({ w: totalW, label: '（月视图，按月规划显示；拖动按周调整）', sub: true });
    } else {
      // week
      let i = 0;
      const weeks = Math.ceil(days / 7);
      for (let w = 0; w < weeks; w++) {
        const d = addDays(r.min, w * 7);
        cellsBottom.push({ w: 7 * u.w, label: `${d.getMonth() + 1}/${d.getDate()} 周` });
      }
      let i2 = 0;
      while (i2 < weeks) {
        const d = addDays(r.min, i2 * 7);
        let span = 1;
        while (i2 + span < weeks && addDays(r.min, (i2 + span) * 7).getMonth() === d.getMonth()) span++;
        cellsTop.push({ w: span * 7 * u.w, label: `${d.getFullYear()}年${d.getMonth() + 1}月` });
        i2 += span;
      }
    }
    return { cellsTop, cellsBottom, r, days, u };
  }

  function render() {
    const list = visibleItems();
    const { cellsTop, cellsBottom, r, days, u } = headCells();
    const chartW = Math.max(860, days * u.w);
    const rowH = 36;
    const headH = 56;
    const owners = [...new Set(items().map(i => i.owner).filter(Boolean))];
    const statuses = [...new Set(items().map(i => i.status).filter(Boolean))];
    const critical = state.critical ? criticalSet() : new Set();
    const bodyH = Math.max(120, list.length * rowH);
    const todayX = xOf(new Date());
    host.innerHTML = `<div class="gt-wrap" data-gt>
      <div class="gt-toolbar">
        ${cfg.title ? `<b style="margin-right:6px">${esc(cfg.title)}</b>` : ''}
        <div class="gt-seg" data-gt-view>
          <span data-view="day" class="${state.view === 'day' ? 'active' : ''}">日</span>
          <span data-view="week" class="${state.view === 'week' ? 'active' : ''}">周</span>
          <span data-view="month" class="${state.view === 'month' ? 'active' : ''}">月</span>
        </div>
        <button class="gt-btn" data-gt-today>${icon('crosshair', 13)} 今天</button>
        <button class="gt-btn" data-gt-expand>${icon('chevrons-up-down', 13)} 展开/收起</button>
        <button class="gt-btn" data-gt-critical>${icon('activity', 13)} 关键路径</button>
        <button class="gt-btn" data-gt-baseline>${icon('rows-3', 13)} 基线</button>
        <div class="gt-spacer"></div>
        <select class="select" data-gt-owner style="width:110px;height:26px"><option value="">全部负责人</option>${owners.map(o => `<option ${state.filterOwner === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>
        <select class="select" data-gt-status style="width:100px;height:26px"><option value="">全部状态</option>${statuses.map(o => `<option ${state.filterStatus === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>
        ${cfg.readOnly ? '' : `<button class="gt-btn" data-gt-add-task>${icon('plus', 13)} 任务</button>
        <button class="gt-btn" data-gt-add-ms>${icon('diamond', 13)} 里程碑</button>`}
        <button class="gt-btn" data-gt-export>${icon('download', 13)} 导出</button>
        <button class="gt-btn" data-gt-full>${icon('maximize-2', 13)} 全屏</button>
      </div>
      ${list.length ? `<div class="gt-body">
        <div class="gt-left">
          <div class="gt-lhead">
            <div class="w-name">任务名称</div><div class="gt-cell w-owner">负责人</div><div class="gt-cell w-start">开始</div><div class="gt-cell w-end">结束</div><div class="gt-cell w-dur">工期</div><div class="gt-cell w-act">操作</div>
          </div>
          <div class="gt-left-scroll" data-gt-left-scroll>
            ${list.map(it => {
              const dur = it.type === 'milestone' ? 0 : Math.max(1, diffDays(toDate(it.start), toDate(it.end)) + 1);
              const kids = items().filter(x => x.parentId === it.id).length;
              const isPhase = it.type === 'phase' || kids;
              const open = state.expanded.has(it.id) || (!state.collapsedSet?.has(it.id) && cfg.allExpanded !== false && !state.collapsed);
              return `<div class="gt-row ${state.selected === it.id ? 'selected' : ''}" data-gt-row="${esc(it.id)}" style="padding-left:${(it._depth || 0) * 14}px">
                <div class="gt-cell w-name"><span class="gt-toggle ${kids ? '' : 'ph'}" data-gt-toggle="${esc(it.id)}">${kids ? icon(open ? 'chevron-down' : 'chevron-right', 12) : ''}</span>
                  <span class="gt-ico ${it.type === 'milestone' ? 'milestone' : isPhase ? 'phase' : ''}">${icon(it.type === 'milestone' ? 'diamond' : isPhase ? 'folder' : 'check-square', 13)}</span>
                  <span class="gt-name" data-gt-name="${esc(it.id)}" title="${esc(it.name)}">${esc(it.name)}</span>
                  ${it.priority === '高' ? '<span class="gt-pri">高</span>' : ''}
                </div>
                <div class="gt-cell w-owner">${it.owner ? `<span class="gt-owner-avatar">${esc(String(it.owner).slice(-1))}</span>${esc(it.owner)}` : '--'}</div>
                <div class="gt-cell w-start">${it.type === 'milestone' ? '--' : esc((it.start || '').slice(0, 10))}</div>
                <div class="gt-cell w-end">${it.type === 'milestone' ? esc((it.start || '').slice(0, 10)) : esc((it.end || '').slice(0, 10))}</div>
                <div class="gt-cell w-dur">${it.type === 'milestone' ? '0' : dur + '天'}</div>
                <div class="gt-cell w-act">
                  ${cfg.readOnly ? '' : `<button class="gt-act-btn" data-gt-act="edit" data-id="${esc(it.id)}" title="编辑">${icon('pencil', 12)}</button>
                  <button class="gt-act-btn" data-gt-act="progress" data-id="${esc(it.id)}" title="更新进度">${icon('percent', 12)}</button>
                  <button class="gt-act-btn" data-gt-act="dep" data-id="${esc(it.id)}" title="添加前置依赖">${icon('git-branch', 12)}</button>
                  <button class="gt-act-btn" data-gt-act="del" data-id="${esc(it.id)}" title="删除">${icon('trash-2', 12)}</button>`}
                  <button class="gt-act-btn" data-gt-act="open" data-id="${esc(it.id)}" title="查看">${icon('panel-right', 12)}</button>
                </div>
              </div>`;
            }).join('')}
          </div>
        </div>
        <div class="gt-right" data-gt-right>
          <div class="gt-canvas" style="width:${chartW}px">
            <div class="gt-head">
              <div class="gt-head-row">${cellsTop.map(c => `<div class="gt-head-cell" style="width:${c.w}px">${c.label}</div>`).join('')}</div>
              <div class="gt-head-row">${cellsBottom.map(c => `<div class="gt-head-cell" style="width:${c.w}px">${c.sub ? '' : c.label}</div>`).join('')}</div>
            </div>
            <div class="gt-body-inner" style="height:${bodyH}px">
              ${list.map((it, idx) => `<div class="gt-grid-row ${[0, 6].includes(addDays(r.min, 0).getDay()) ? '' : ''} ${state.selected === it.id ? 'sel' : ''}" style="top:${idx * rowH}px"></div>`).join('')}
              ${Array.from({ length: Math.ceil(chartW / (u.w * (state.view === 'week' ? 7 : 1))) }).map((_, i) => {
                const step = state.view === 'week' ? 7 : 1;
                const x = i * u.w * step;
                const d = addDays(r.min, i * step);
                return `<div class="gt-vline ${d.getDate() === 1 ? 'month' : ''}" style="left:${x}px"></div>`;
              }).join('')}
              ${todayX >= 0 && todayX <= chartW ? `<div class="gt-today" style="left:${todayX}px"><span class="gt-today-flag">今天</span></div>` : ''}
              <svg class="gt-dep-svg" width="${chartW}" height="${bodyH}">
                ${list.map((it, idx) => depsOf(it).filter(d => list.some(x => x.id === d.id)).map(dep => {
                  const fromIdx = list.findIndex(x => x.id === dep.id);
                  if (fromIdx < 0) return '';
                  const from = list[fromIdx], to = it;
                  const fx = xOf(toDate(from.type === 'milestone' ? from.start : from.end)) + (from.type === 'milestone' ? 8 : 0);
                  const fy = fromIdx * rowH + 18;
                  const tx = xOf(toDate(to.type === 'milestone' ? to.start : to.start));
                  const ty = idx * rowH + 18;
                  const midX = Math.max(fx + 12, tx - 12);
                  return `<path class="gt-dep-path ${critical.has(it.id) && critical.has(from.id) ? 'critical' : ''}" d="M${fx},${fy} H${midX} V${ty} H${tx}" marker-end=""></path>`;
                }).join('')).join('')}
              </svg>
              ${list.map((it, idx) => {
                const d0 = toDate(it.start), d1 = toDate(it.end) || d0;
                if (!d0) return '';
                const isPhase = it.type === 'phase' || items().some(x => x.parentId === it.id);
                const y = idx * rowH;
                if (it.type === 'milestone') {
                  const x = xOf(d0);
                  return `<div class="gt-milestone ${state.selected === it.id ? 'sel' : ''}" style="left:${x - 8}px;top:${y + 7}px" data-gt-bar="${esc(it.id)}" title="${esc(it.name)}"></div>`;
                }
                const x0 = xOf(d0);
                const w = Math.max(6, (diffDays(d0, d1) + 1) * u.w);
                const progress = Math.max(0, Math.min(100, Number(it.progress) || 0));
                const showBaseline = state.showBaseline && it.baselineStart && it.baselineEnd;
                return `${showBaseline ? `<div class="gt-baseline" style="left:${xOf(toDate(it.baselineStart))}px;width:${Math.max(4, (diffDays(toDate(it.baselineStart), toDate(it.baselineEnd)) + 1) * u.w)}px;top:${y + 25}px"></div>` : ''}
                <div class="gt-bar ${isPhase ? 'phase' : ''} ${state.selected === it.id ? 'sel' : ''} ${critical.has(it.id) ? 'critical' : ''}" data-gt-bar="${esc(it.id)}" style="left:${x0}px;width:${w}px;top:${y + (isPhase ? 11 : 8)}px" title="${esc(it.name)}">
                  <span class="gt-bar-fill" style="width:${progress}%"></span>
                  <span class="gt-bar-label">${esc(it.name)}${progress ? ' · ' + progress + '%' : ''}</span>
                  ${cfg.readOnly ? '' : `<span class="gt-bar-resize-l" data-gt-resize="l" data-id="${esc(it.id)}"></span><span class="gt-bar-resize-r" data-gt-resize="r" data-id="${esc(it.id)}"></span>`}
                </div>`;
              }).join('')}
            </div>
          </div>
        </div>
      </div>` : '<div class="gt-empty">暂无任务，点击「+ 任务」开始编制项目计划</div>'}
      <div class="gt-legend">
        <span><i style="background:#2f7fe0"></i>进行中</span><span><i style="background:#cfe2fb"></i>未开始</span><span><i style="background:repeating-linear-gradient(45deg,#e7e5ff,#e7e5ff 4px,#dcd8ff 4px,#dcd8ff 8px)"></i>阶段/汇总</span><span><i style="background:#e4555f;transform:rotate(45deg)"></i>里程碑</span><span><i style="background:#b6c4d6"></i>基线</span><span><i style="background:#ffe1e3;border:1px solid #f09a9f"></i>关键路径</span>
        <span style="margin-left:auto">拖拽任务条移动 · 拖左右边缘调整工期 · 悬停查看详情 · 右键更多操作 · Ctrl+滚轮缩放</span>
      </div>
      <div class="gt-tip" data-gt-tip></div>
      <div class="gt-ctx" data-gt-ctx></div>
    </div>`;
    bind();
  }

  /* ---------- 交互绑定 ---------- */
  let tipEl, ctxEl;
  function showTip(e, it) {
    if (!tipEl) return;
    const dur = it.type === 'milestone' ? 0 : Math.max(1, diffDays(toDate(it.start), toDate(it.end)) + 1);
    const deps = depsOf(it).map(d => items().find(x => x.id === d.id)?.name || d.id).filter(Boolean);
    tipEl.innerHTML = `<b>${esc(it.name)}</b><br>负责人：${esc(it.owner || '--')}<br>工期：${it.start || '--'} ~ ${it.end || '--'}（${dur}天）<br>进度：${it.progress || 0}% · 状态：${esc(it.status || '--')}${it.priority ? ` · 优先级：${esc(it.priority)}` : ''}${deps.length ? `<br>前置：${deps.map(esc).join('、')}` : ''}${it.type === 'milestone' ? '<br><b style="color:#ffd28a">里程碑节点</b>' : ''}`;
    tipEl.style.display = 'block';
    tipEl.style.left = Math.min(window.innerWidth - 340, e.clientX + 14) + 'px';
    tipEl.style.top = Math.min(window.innerHeight - 150, e.clientY + 14) + 'px';
  }
  function hideTip() { if (tipEl) tipEl.style.display = 'none'; }
  function showCtx(e, it) {
    state.ctxItem = it;
    ctxEl.innerHTML = `<div data-ctx="edit">${icon('pencil', 13)} 编辑任务</div>
      <div data-ctx="progress">${icon('percent', 13)} 更新进度</div>
      <div data-ctx="dep">${icon('git-branch', 13)} 添加前置依赖</div>
      <div data-ctx="sub">${icon('plus', 13)} 添加子任务</div>
      <div data-ctx="ms">${icon('diamond', 13)} 添加里程碑</div>
      <div class="ctx-sep"></div>
      <div data-ctx="flow">${icon('workflow', 13)} 发起相关流程</div>
      <div data-ctx="open">${icon('panel-right', 13)} 查看任务详情</div>
      <div class="ctx-sep"></div>
      <div data-ctx="del" class="danger">${icon('trash-2', 13)} 删除</div>`;
    ctxEl.style.display = 'block';
    ctxEl.style.left = Math.min(window.innerWidth - 180, e.clientX) + 'px';
    ctxEl.style.top = Math.min(window.innerHeight - 300, e.clientY) + 'px';
  }
  function hideCtx() { if (ctxEl) ctxEl.style.display = 'none'; }

  function bind() {
    const wrap = host.querySelector('[data-gt]');
    if (!wrap) return;
    tipEl = host.querySelector('[data-gt-tip]');
    ctxEl = host.querySelector('[data-gt-ctx]');
    // 视图
    wrap.querySelectorAll('[data-gt-view] span').forEach(s => s.addEventListener('click', () => { state.view = s.dataset.view; render(); }));
    wrap.querySelector('[data-gt-today]')?.addEventListener('click', scrollToToday);
    wrap.querySelector('[data-gt-expand]')?.addEventListener('click', () => {
      const phases = items().filter(i => i.type === 'phase' || items().some(x => x.parentId === i.id)).map(i => i.id);
      if (state.expanded.size >= phases.length) state.expanded.clear();
      else phases.forEach(p => state.expanded.add(p));
      render();
    });
    wrap.querySelector('[data-gt-critical]')?.addEventListener('click', () => { state.critical = !state.critical; render(); });
    wrap.querySelector('[data-gt-baseline]')?.addEventListener('click', () => { state.showBaseline = !state.showBaseline; render(); });
    wrap.querySelector('[data-gt-owner]')?.addEventListener('change', e => { state.filterOwner = e.target.value; render(); });
    wrap.querySelector('[data-gt-status]')?.addEventListener('change', e => { state.filterStatus = e.target.value; render(); });
    wrap.querySelector('[data-gt-add-task]')?.addEventListener('click', () => addItem('task'));
    wrap.querySelector('[data-gt-add-ms]')?.addEventListener('click', () => addItem('milestone'));
    wrap.querySelector('[data-gt-export]')?.addEventListener('click', exportCSV);
    wrap.querySelector('[data-gt-full]')?.addEventListener('click', () => {
      const el = wrap;
      if (!document.fullscreenElement) el.requestFullscreen?.(); else document.exitFullscreen?.();
    });
    // 折叠
    wrap.querySelectorAll('[data-gt-toggle]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); togglePhase(b.dataset.gtToggle); }));
    // 行操作
    wrap.querySelectorAll('[data-gt-act]').forEach(b => b.addEventListener('click', (e) => {
      e.stopPropagation();
      const it = items().find(x => x.id === b.dataset.id);
      if (!it) return;
      const act = b.dataset.gtAct;
      if (act === 'edit') editItem(it);
      else if (act === 'progress') updateProgress(it);
      else if (act === 'dep') startDepMode(it);
      else if (act === 'del') delItem(it);
      else if (act === 'open') openItem(it);
    }));
    wrap.querySelectorAll('[data-gt-name]').forEach(el => el.addEventListener('click', () => openItem(items().find(x => x.id === el.dataset.gtName))));
    // 行点击选中
    wrap.querySelectorAll('[data-gt-row]').forEach(r => r.addEventListener('click', () => { state.selected = r.dataset.gtRow; render(); }));
    // 进度条/里程碑
    wrap.querySelectorAll('[data-gt-bar]').forEach(bar => {
      const it = items().find(x => x.id === bar.dataset.gtBar);
      if (!it) return;
      bar.addEventListener('mouseenter', e => showTip(e, it));
      bar.addEventListener('mousemove', e => showTip(e, it));
      bar.addEventListener('mouseleave', hideTip);
      bar.addEventListener('contextmenu', e => { e.preventDefault(); showCtx(e, it); });
      bar.addEventListener('click', e => { e.stopPropagation(); state.selected = it.id; if (state.depMode) return; render(); });
      bar.addEventListener('dblclick', e => { e.stopPropagation(); openItem(it); });
      if (cfg.readOnly) return;
      // 拖动移动/拉伸
      bar.addEventListener('pointerdown', e => {
        if (state.depMode) { e.preventDefault(); finishDep(it); return; }
        const mode = e.target.dataset.gtResize || 'move';
        e.preventDefault();
        const startX = e.clientX;
        const start = toDate(it.start);
        const end = toDate(it.end) || start;
        let moved = false;
        const move = (ev) => {
          const dx = ev.clientX - startX;
          if (Math.abs(dx) > 2) moved = true;
          const deltaDays = Math.round(dx / unit().w);
          if (!deltaDays && mode !== 'move') return;
          let ns = start, ne = end;
          if (mode === 'move') { ns = addDays(start, deltaDays); ne = addDays(end, deltaDays); }
          else if (mode === 'l') { ns = addDays(start, deltaDays); if (ns >= ne) ns = addDays(ne, -1); }
          else if (mode === 'r') { ne = addDays(end, deltaDays); if (ne <= ns) ne = addDays(ns, 1); }
          it._dragStart = fmtD(ns); it._dragEnd = fmtD(ne);
          positionBar(bar, it, ns, ne);
          showTip(ev, { ...it, start: fmtD(ns), end: fmtD(ne) });
        };
        const up = async () => {
          window.removeEventListener('pointermove', move);
          window.removeEventListener('pointerup', up);
          hideTip();
          if (!moved) return;
          const patch = { start: it._dragStart, end: it.type === 'milestone' ? it._dragStart : it._dragEnd };
          delete it._dragStart; delete it._dragEnd;
          try {
            await Promise.resolve(cfg.onUpdate && cfg.onUpdate({ ...it }, patch, it));
            it.start = patch.start; it.end = patch.end;
            if (cfg.recompute) await Promise.resolve(cfg.recompute());
            refresh();
          } catch (err) { UI.toast(err.message || '更新失败', 'error'); render(); }
        };
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', up);
      });
    });
    // 画布空白右键
    wrap.querySelector('[data-gt-right]')?.addEventListener('contextmenu', e => {
      if (e.target.closest('[data-gt-bar]')) return;
      e.preventDefault();
      const rect = wrap.querySelector('[data-gt-right]').getBoundingClientRect();
      const x = e.clientX - rect.left + wrap.querySelector('[data-gt-right]').scrollLeft;
      const date = dateOf(x);
      const fake = { id: '__new__', name: '新任务', start: fmtD(date), end: fmtD(addDays(date, 3)), type: 'task', owner: Biz.currentUser().name, progress: 0, status: '未开始', _blank: true };
      showCtx(e, fake);
    });
    // 右键菜单
    ctxEl.onclick = async (e) => {
      const act = e.target.closest('[data-ctx]')?.dataset.ctx;
      if (!act) return;
      hideCtx();
      const it = state.ctxItem;
      if (!it) return;
      if (it._blank) {
        if (act === 'edit' || act === 'sub') addItem(it.type === 'milestone' ? 'milestone' : 'task', it.start, it.end);
        return;
      }
      if (act === 'edit') editItem(it);
      else if (act === 'progress') updateProgress(it);
      else if (act === 'dep') startDepMode(it);
      else if (act === 'sub') addItem('task', it.start, it.end, it.id);
      else if (act === 'ms') addItem('milestone', it.start, it.start);
      else if (act === 'del') delItem(it);
      else if (act === 'open') openItem(it);
      else if (act === 'flow') cfg.onFlow ? cfg.onFlow(it) : UI.toast('可在项目卡片「流程中心」发起流程');
    };
    // 滚轮 Ctrl 缩放 / 平移
    const right = wrap.querySelector('[data-gt-right]');
    if (right) {
      right.addEventListener('wheel', (e) => {
        if (e.ctrlKey) {
          e.preventDefault();
          const order = ['day', 'week', 'month'];
          let idx = order.indexOf(state.view);
          idx = Math.max(0, Math.min(order.length - 1, idx + (e.deltaY > 0 ? -1 : 1)));
          state.view = order[idx];
          render();
        }
      }, { passive: false });
      // 左右同步滚动
      right.addEventListener('scroll', () => { const ls = wrap.querySelector('[data-gt-left-scroll]'); if (ls) ls.scrollTop = right.scrollTop; });
    }
    const ln = wrap.querySelector('[data-gt-left-scroll]');
    if (ln) ln.addEventListener('scroll', () => { const rr = wrap.querySelector('[data-gt-right]'); if (rr) rr.scrollTop = ln.scrollTop; });
    // 点击空白隐藏
    document.addEventListener('click', hideCtx, { once: true });
    setTimeout(() => { scrollTodayIfFirst(); }, 50);
  }

  let scrolled = false;
  function scrollTodayIfFirst() {
    if (scrolled) return; scrolled = true;
    scrollToToday();
  }
  function scrollToToday() {
    const right = host.querySelector('[data-gt-right]');
    if (!right) return;
    const x = xOf(new Date());
    right.scrollLeft = Math.max(0, x - right.clientWidth / 3);
  }
  function positionBar(bar, it, ns, ne) {
    if (it.type === 'milestone') { bar.style.left = (xOf(ns) - 8) + 'px'; return; }
    bar.style.left = xOf(ns) + 'px';
    bar.style.width = Math.max(6, (diffDays(ns, ne) + 1) * unit().w) + 'px';
  }

  /* ---------- 依赖连线模式 ---------- */
  function startDepMode(it) {
    state.depMode = it;
    UI.toast('请点击要作为前置任务的任务条（Esc 取消）');
    const wrap = host.querySelector('[data-gt]');
    const escHandler = (e) => { if (e.key === 'Escape') { state.depMode = null; document.removeEventListener('keydown', escHandler); } };
    document.addEventListener('keydown', escHandler);
    const handler = (e) => {
      const bar = e.target.closest('[data-gt-bar]');
      if (bar) {
        const from = items().find(x => x.id === bar.dataset.gtBar);
        if (from && from.id !== it.id) { finishDep(from); }
      }
    };
    wrap.querySelectorAll('[data-gt-bar]').forEach(b => { b._depHandler && b.removeEventListener('click', b._depHandler); b._depHandler = handler; b.addEventListener('click', handler); });
    setTimeout(() => {
      wrap.querySelectorAll('[data-gt-bar]').forEach(b => { if (b._depHandler) b.removeEventListener('click', b._depHandler); });
    }, 60000);
  }
  async function finishDep(fromIt) {
    const it = state.depMode || state.selectedItem;
    state.depMode = null;
    if (!it || fromIt.id === it.id) { UI.toast('依赖任务无效', 'error'); render(); return; }
    const target = items().find(x => x.id === it.id);
    if (!target) return;
    const deps = [...depsOf(target), { id: fromIt.id, type: 'FS' }];
    try {
      await Promise.resolve(cfg.onUpdate && cfg.onUpdate(target, { deps }, target));
      UI.toast(`已添加前置依赖：${fromIt.name}`);
      Biz.audit('项目计划', `添加依赖：${target.name} ← ${fromIt.name}`);
      if (cfg.recompute) await Promise.resolve(cfg.recompute());
      refresh();
    } catch (e) { UI.toast(e.message || '添加依赖失败', 'error'); }
  }

  /* ---------- 增删改 ---------- */
  function formHTML(it, isNew) {
    return `<div class="form-grid">
      <label class="form-item span2"><span class="form-label">任务名称 <em>*</em></span><input class="input" name="name" value="${esc(it.name || '')}"></label>
      <label class="form-item"><span class="form-label">负责人</span><input class="input" name="owner" value="${esc(it.owner || '')}"></label>
      <label class="form-item"><span class="form-label">优先级</span><select class="select" name="priority">${['高', '中', '低'].map(v => `<option ${it.priority === v ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
      <label class="form-item"><span class="form-label">开始日期</span><input class="input" type="date" name="start" value="${esc((it.start || '').slice(0, 10))}"></label>
      <label class="form-item"><span class="form-label">结束日期</span><input class="input" type="date" name="end" value="${esc((it.end || '').slice(0, 10))}" ${it.type === 'milestone' ? 'disabled' : ''}></label>
      <label class="form-item"><span class="form-label">进度（%）</span><input class="input" type="number" min="0" max="100" name="progress" value="${Number(it.progress) || 0}"></label>
      <label class="form-item"><span class="form-label">状态</span><select class="select" name="status">${['未开始', '进行中', '已完成', '已延期', '已暂停'].map(v => `<option ${it.status === v ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
      <label class="form-item span2"><span class="form-label">任务类型</span><select class="select" name="type"><option value="task" ${it.type === 'task' ? 'selected' : ''}>普通任务</option><option value="phase" ${it.type === 'phase' ? 'selected' : ''}>阶段/汇总</option><option value="milestone" ${it.type === 'milestone' ? 'selected' : ''}>里程碑</option></select></label>
    </div>`;
  }
  function editItem(it) {
    UI.modal({
      title: `编辑任务 · ${it.name}`, size: 'lg', body: formHTML(it),
      foot: `<button class="btn" data-cancel>取消</button><button class="btn btn-primary" data-ok>保存</button>`,
      onMount(el, close) {
        el.querySelector('[data-cancel]').onclick = () => close();
        el.querySelector('[data-ok]').onclick = async () => {
          const f = collectForm(el);
          if (!f.name) { UI.toast('请填写任务名称', 'error'); return; }
          if (f.type !== 'milestone' && f.start && f.end && f.end < f.start) { UI.toast('结束日期不能早于开始日期', 'error'); return; }
          if (f.type === 'milestone') f.end = f.start;
          try {
            await Promise.resolve(cfg.onUpdate && cfg.onUpdate(it, f, it));
            close(); refresh(); UI.toast('任务已更新');
          } catch (e) { UI.toast(e.message || '更新失败', 'error'); }
        };
      }
    });
  }
  function collectForm(el) {
    const o = {};
    el.querySelectorAll('[name]').forEach(i => { o[i.name] = i.value; });
    if (o.start && o.end && o.end < o.start) o.end = o.start;
    o.progress = Math.max(0, Math.min(100, Number(o.progress) || 0));
    return o;
  }
  function updateProgress(it) {
    UI.modal({
      title: `更新进度 · ${it.name}`, size: 'sm',
      body: `<div class="form-item"><span class="form-label">当前进度（0-100）</span><input class="input" id="gtProg" type="number" min="0" max="100" value="${Number(it.progress) || 0}"></div>
        <div class="slider-row" style="margin-top:10px"><input type="range" min="0" max="100" value="${Number(it.progress) || 0}" id="gtProgRange" style="width:100%"></div>
        <div class="text-3 f12 mt8">进度更新后会同步甘特条、任务列表与项目整体进度。</div>`,
      foot: `<button class="btn" data-cancel>取消</button><button class="btn btn-primary" data-ok>保存</button>`,
      onMount(el, close) {
        const num = el.querySelector('#gtProg'), range = el.querySelector('#gtProgRange');
        range.oninput = () => num.value = range.value; num.oninput = () => range.value = num.value;
        el.querySelector('[data-cancel]').onclick = close;
        el.querySelector('[data-ok]').onclick = async () => {
          const v = Math.max(0, Math.min(100, Number(num.value) || 0));
          const status = v >= 100 ? '已完成' : v > 0 ? '进行中' : it.status;
          try { await Promise.resolve(cfg.onUpdate && cfg.onUpdate(it, { progress: v, status }, it)); close(); refresh(); UI.toast('进度已更新'); }
          catch (e) { UI.toast(e.message || '更新失败', 'error'); }
        };
      }
    });
  }
  function addItem(type, start, end, parentId) {
    const s = start || fmtD(new Date()), e = end || fmtD(addDays(toDate(s), type === 'milestone' ? 0 : 3));
    const tmp = { id: '', name: type === 'milestone' ? '新里程碑' : '新任务', start: s, end: type === 'milestone' ? s : e, owner: Biz.currentUser().name, priority: '中', status: '未开始', progress: 0, type, parentId: parentId || null };
    UI.modal({
      title: type === 'milestone' ? '新增里程碑' : '新增任务', size: 'lg', body: formHTML(tmp, true),
      foot: `<button class="btn" data-cancel>取消</button><button class="btn btn-primary" data-ok>创建</button>`,
      onMount(el, close) {
        el.querySelector('[data-cancel]').onclick = close;
        el.querySelector('[data-ok]').onclick = async () => {
          const f = collectForm(el);
          if (!f.name) { UI.toast('请填写任务名称', 'error'); return; }
          if (f.type === 'milestone') f.end = f.start;
          try {
            let created = await Promise.resolve(cfg.onAdd && cfg.onAdd({ ...f, parentId: parentId || f.parentId || null }, parentId));
            close(); refresh(); UI.toast('创建成功');
          } catch (err) { UI.toast(err.message || '创建失败', 'error'); }
        };
      }
    });
  }
  function delItem(it) {
    UI.confirm({
      title: '删除确认',
      text: `确定删除「${it.name}」吗？${items().some(x => x.parentId === it.id) ? '其子任务将一并移出计划。' : ''}`,
      danger: true, okText: '删除',
      onOk: async () => {
        try { await Promise.resolve(cfg.onDelete && cfg.onDelete(it)); UI.toast('已删除'); refresh(); } catch (e) { UI.toast(e.message || '删除失败', 'error'); }
      }
    });
  }
  function openItem(it) {
    if (!it) return;
    if (cfg.onOpen) cfg.onOpen(it);
    else UI.toast(`${it.name}（${it.start} ~ ${it.end}）`);
  }
  function exportCSV() {
    const rows = visibleItems();
    const csv = '\ufeff任务名称,类型,负责人,开始,结束,工期(天),进度(%),状态,前置依赖\n' + rows.map(it => {
      const dur = it.type === 'milestone' ? 0 : Math.max(1, diffDays(toDate(it.start), toDate(it.end)) + 1);
      return [it.name, it.type === 'milestone' ? '里程碑' : it.type === 'phase' ? '阶段' : '任务', it.owner || '', it.start || '', it.end || '', dur, it.progress || 0, it.status || '', depsOf(it).map(d => items().find(x => x.id === d.id)?.name || d.id).join('|')].map(v => `"${String(v).replace(/"/g, '""')}"`).join(',');
    }).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = (cfg.title || '项目计划') + '_甘特图.csv'; a.click();
    UI.toast('已导出');
  }
  function refresh() { const list = visibleItems(); render(); }

  // 初始化
  render();
  if (cfg.readOnly) host.querySelectorAll('.gt-toolbar button').forEach(b => { if (/任务|里程碑/.test(b.innerText)) b.remove(); });
  return {
    refresh,
    get state() { return state; },
    scrollToToday
  };
}
