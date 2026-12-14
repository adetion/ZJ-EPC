/* ============================================================
   中建数智平台 · 项目看板（多视图深度版）
   阶段看板 / 甘特计划 / 里程碑 / 风险台账 / 问题清单 / 项目周报 / 项目文档 / 成员负荷
   数据与流程全部来自业务中台 Biz，操作写入通知与审计
   ============================================================ */
import { icon } from '../core/icons.js';
import * as UI from '../core/ui.js';
import { Biz } from '../core/biz.js';
import { navigate } from '../core/router.js';
import { boardPage, optRank, optDonut } from '../core/board.js';
import { createGantt } from '../core/gantt.js';
import { openForm } from '../core/crud.js';
import {
  register as registerProjectDomain, projectStatusType, projectReceived, projectReceivedRate, projectCost,
  projectBudget, budgetUsage, timesheetCost, overdueTasks, overdueMilestones, projectRisks,
  recalcProjectProgress, projectFlowInstances, projectPendingTasks, money as fmt, today, plusDays,
  PROJECT_STAGES, RISK_LEVELS, ISSUE_LEVELS, riskLevelType, issueStatusType, weeklyStatusType
} from '../modules/project.js';

registerProjectDomain(Biz);

/* ---------------- 常量 ---------------- */
const STAGE_DOT = { '项目立项': 'blue', '需求调研': 'cyan', '需求实现': 'orange', '上线推广': 'purple', '项目验收': 'gold', '项目结项': 'green' };
const STAGE_STATUS = {
  '项目立项': null, '需求调研': '进行中', '需求实现': '进行中', '上线推广': '进行中',
  '项目验收': '验收审批中', '项目结项': '已结项'
};
const DOC_CATEGORIES = ['立项文档', '需求文档', '设计文档', '测试文档', '交付文档', '验收文档', '过程文档', '会议文档'];
const TASK_TAG = { '未开始': 'gray', '进行中': 'blue', '已完成': 'green' };
const PRIORITY_TAG = { '高': 'red', '中': 'orange', '低': 'gray' };

const fmtDT = (v) => {
  if (!v) return '--';
  const s = String(v);
  return /^\d{4}-\d{2}-\d{2}T/.test(s) ? s.slice(0, 16).replace('T', ' ') : s;
};
const daysBetween = (a, b) => Math.round((new Date(b) - new Date(a)) / 86400000);
const daysInMonth = (y, m) => new Date(y, m, 0).getDate();

/* ---------------- 计算 ---------------- */
const ledgerRisks = (p) => Biz.all('projectRisks').filter(r => r.projectId === p.id && !['已关闭', '已驳回'].includes(r.status));
const riskCount = (p) => projectRisks(Biz, p).length + ledgerRisks(p).length;
const isDelayed = (p) => overdueTasks(p).length > 0 || overdueMilestones(p).length > 0
  || (p.end && p.end < today() && !['已结项', '已移交', '已终止'].includes(p.status));

const pendingFor = (instanceId) => instanceId ? (Biz.db.workflow.tasks || []).filter(t => t.instanceId === instanceId && t.status === 'pending') : [];
const flowBtns = (instanceId) => {
  if (!pendingFor(instanceId).length) return '';
  return `<button class="btn btn-xs btn-primary" data-pja="approve" data-inst="${instanceId}">同意</button>
    <button class="btn btn-xs btn-danger" data-pja="reject" data-inst="${instanceId}">驳回</button>`;
};

const userTag = (n) => `<span class="pjb-user">${UI.avatar(n, 'sm')}<span>${UI.esc(n)}</span></span>`;
const riskTag = (p) => {
  const n = riskCount(p);
  return n ? `<span class="tag tag-red">风险 ${n}</span>` : `<span class="tag tag-green">无风险</span>`;
};

function projectList() {
  return Biz.all('projects').slice().sort((a, b) => (Number(b.progress) || 0) - (Number(a.progress) || 0));
}


/* 项目详情统一进入单项目业务卡片工作台 */
function openProjectDetail(id) {
  if (id) navigate('/project/card/' + id);
}
function bindDetailLinks(wrap) {
  wrap.querySelectorAll('[data-pjb-detail]').forEach(el => el.addEventListener('click', (e) => {
    e.stopPropagation();
    openProjectDetail(el.dataset.pjbDetail);
  }));
}


/* ============================================================
   全部项目总览（首屏）：卡片/列表视图 + KPI + 筛选 + 搜索 + 排序 + 分页 + 新建
   点击任一项目进入单项目业务工作台 /project/card/:id
   ============================================================ */
const OV = { view: 'card', q: '', stage: '', status: '', manager: '', customer: '', time: '', sort: 'updated', page: 1, size: 9 };
const TIME_OPTS = [{ v: '', l: '全部时间' }, { v: '30', l: '近 30 天立项' }, { v: '90', l: '近 90 天立项' }, { v: 'year', l: '本年度立项' }];
const SORT_OPTS = [{ v: 'updated', l: '按更新时间' }, { v: 'progress', l: '按项目进度' }, { v: 'amount', l: '按项目金额' }, { v: 'end', l: '按计划结束' }, { v: 'risk', l: '按风险数量' }];

function ovAllRows() {
  const kw = OV.q.trim().toLowerCase();
  const year = today().slice(0, 4);
  let rows = Biz.all('projects').filter(p => {
    if (OV.stage && p.stage !== OV.stage) return false;
    if (OV.status && p.status !== OV.status) return false;
    if (OV.manager && p.manager !== OV.manager) return false;
    if (OV.customer && p.customer !== OV.customer) return false;
    if (OV.time === '30' && (!p.start || p.start < plusDays(-30))) return false;
    if (OV.time === '90' && (!p.start || p.start < plusDays(-90))) return false;
    if (OV.time === 'year' && String(p.start || '').slice(0, 4) !== year) return false;
    if (kw && ![p.name, p.code, p.customer, p.manager, p.type].some(v => String(v || '').toLowerCase().includes(kw))) return false;
    return true;
  });
  const riskScore = (p) => projectRisks(Biz, p).length + (p.status === '已结项' ? 0 : (overdueTasks(p).length ? 1 : 0));
  switch (OV.sort) {
    case 'progress': rows = rows.sort((a, b) => (b.progress || 0) - (a.progress || 0)); break;
    case 'amount': rows = rows.sort((a, b) => (b.amount || 0) - (a.amount || 0)); break;
    case 'end': rows = rows.sort((a, b) => String(a.end || '').localeCompare(String(b.end || ''))); break;
    case 'risk': rows = rows.sort((a, b) => riskScore(b) - riskScore(a)); break;
    default: rows = rows.sort((a, b) => String(b.updatedAt || b.start).localeCompare(String(a.updatedAt || a.start)));
  }
  return rows;
}

function pagerHTML(page, pages, total) {
  const nums = [];
  const start = Math.max(1, Math.min(page - 2, pages - 4));
  for (let i = start; i <= Math.min(pages, start + 4); i++) nums.push(i);
  return `<div class="pboard-pager"><span class="text-3 f12">共 ${total} 个项目</span>
    <button class="btn btn-xs" data-ov-page="${page - 1}" ${page <= 1 ? 'disabled' : ''}>${icon('chevron-left', 12)}</button>
    ${nums.map(n => `<button class="btn btn-xs ${n === page ? 'btn-primary' : ''}" data-ov-page="${n}">${n}</button>`).join('')}
    <button class="btn btn-xs" data-ov-page="${page + 1}" ${page >= pages ? 'disabled' : ''}>${icon('chevron-right', 12)}</button></div>`;
}

function overviewCardHTML(p) {
  const rate = projectReceivedRate(Biz, p);
  const risks = projectRisks(Biz, p).length;
  const late = overdueTasks(p).length + overdueMilestones(p).length;
  return `<div class="pboard-card" data-ov-card="${p.id}">
    <div class="pboard-card-head">
      <div class="pboard-card-name">${UI.esc(p.name)}</div>
      ${UI.tag(p.status, projectStatusType(p.status))}
    </div>
    <div class="pboard-card-meta"><span>${UI.esc(p.customer)}</span><span class="mono">${p.code}</span></div>
    <div class="pboard-card-progress">${UI.progress(p.progress, p.progress >= 80 ? 'green' : '')}<b>${p.progress}%</b></div>
    <div class="pboard-card-meta"><span>阶段：${UI.esc(p.stage)}</span><span>回款率 ${rate}%</span><span>${(Number(p.amount) / 10000).toFixed(1)} 万元</span></div>
    <div class="pboard-card-tags">${UI.tag((p.type || '数字化项目'), 'blue')}${late ? `<span class="tag tag-orange">逾期 ${late}</span>` : ''}${risks ? `<span class="tag tag-red">风险 ${risks}</span>` : '<span class="tag tag-green">无风险</span>'}</div>
    <div class="pboard-card-foot"><span>${UI.avatar(p.manager, 'sm')} ${UI.esc(p.manager)}</span><span>${p.start || '--'} 至 ${p.end || '--'}</span></div>
  </div>`;
}

function overviewTableHTML(rows) {
  return `<div class="table-wrap"><table class="data-table pcard-table">
    <colgroup><col style="width:130px"><col><col style="width:190px"><col style="width:100px"><col style="width:90px"><col style="width:130px"><col style="width:130px"><col style="width:110px"><col style="width:88px"><col style="width:130px"></colgroup>
    <thead><tr><th>项目编号</th><th>项目名称</th><th>客户名称</th><th>项目经理</th><th>阶段</th><th>进度</th><th>回款率</th><th>项目金额（元）</th><th>状态</th><th>操作</th></tr></thead>
    <tbody>${rows.map(p => {
      const rate = projectReceivedRate(Biz, p);
      return `<tr data-ov-card="${p.id}" style="cursor:pointer">
        <td class="mono text-2">${p.code}</td>
        <td><span class="ellipsis" style="display:block;max-width:280px" title="${UI.esc(p.name)}">${UI.esc(p.name)}</span></td>
        <td><span class="ellipsis" style="display:block;max-width:180px">${UI.esc(p.customer)}</span></td>
        <td>${userTag(p.manager)}</td>
        <td>${UI.tag(p.stage, 'blue')}</td>
        <td><div class="pjb-progress">${UI.progress(p.progress)}<span>${p.progress}%</span></div></td>
        <td><div class="pjb-progress">${UI.progress(rate, rate >= 60 ? 'green' : 'orange')}<span>${rate}%</span></div></td>
        <td class="cell-money">${fmt(p.amount)}</td>
        <td>${UI.tag(p.status, projectStatusType(p.status))}</td>
        <td><button class="btn btn-xs btn-primary" data-ov-card="${p.id}">进入卡片</button></td>
      </tr>`;
    }).join('')}</tbody></table></div>`;
}

function overviewHTML() {
  const all = ovAllRows();
  const pages = Math.max(1, Math.ceil(all.length / OV.size));
  if (OV.page > pages) OV.page = pages;
  const rows = all.slice((OV.page - 1) * OV.size, OV.page * OV.size);
  const managers = [...new Set(Biz.all('projects').map(p => p.manager))];
  const customers = [...new Set(Biz.all('projects').map(p => p.customer))];
  const amount = all.reduce((s, p) => s + (Number(p.amount) || 0), 0);
  const avg = all.length ? Math.round(all.reduce((s, p) => s + (Number(p.progress) || 0), 0) / all.length) : 0;
  return `<div class="pcard-tab-pad pboard-overview">
    <div class="pboard-controls">
      <div class="search-box">${icon('search', 14)}<input data-ov-q placeholder="搜索项目名称 / 编码 / 客户 / 经理" value="${UI.esc(OV.q)}"></div>
      <select class="select" data-ov-field="stage"><option value="">全部阶段</option>${PROJECT_STAGES.map(s => `<option value="${s}" ${OV.stage === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
      <select class="select" data-ov-field="status"><option value="">全部状态</option>${['草稿', '立项审批中', '进行中', '验收审批中', '已结项', '已移交', '已终止'].map(s => `<option value="${s}" ${OV.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
      <select class="select" data-ov-field="manager"><option value="">全部经理</option>${managers.map(m => `<option value="${m}" ${OV.manager === m ? 'selected' : ''}>${m}</option>`).join('')}</select>
      <select class="select" data-ov-field="customer"><option value="">全部客户</option>${customers.map(m => `<option value="${UI.esc(m)}" ${OV.customer === m ? 'selected' : ''}>${UI.esc(m)}</option>`).join('')}</select>
      <select class="select" data-ov-field="time">${TIME_OPTS.map(t => `<option value="${t.v}" ${OV.time === t.v ? 'selected' : ''}>${t.l}</option>`).join('')}</select>
      <select class="select" data-ov-field="sort">${SORT_OPTS.map(t => `<option value="${t.v}" ${OV.sort === t.v ? 'selected' : ''}>${t.l}</option>`).join('')}</select>
      <button class="btn btn-sm" data-ov-reset>${icon('refresh-cw', 13)} 重置</button>
      <div class="spacer"></div>
      <div class="segmented sm"><span class="seg-item ${OV.view === 'card' ? 'active' : ''}" data-ov-view="card">卡片</span><span class="seg-item ${OV.view === 'list' ? 'active' : ''}" data-ov-view="list">列表</span></div>
      <button class="btn btn-sm" data-ov-export>${icon('download', 13)} 导出</button>
      <button class="btn btn-sm btn-primary" data-ov-add>${icon('plus', 13)} 新建项目</button>
    </div>
    <div class="pboard-summary">共 <b>${all.length}</b> 个项目 · 合同额 ${(amount / 10000).toFixed(1)} 万元 · 平均进度 ${avg}% · 点击任一项目进入项目卡片工作台</div>
    ${OV.view === 'card' ? `<div class="pboard-cards">${rows.map(overviewCardHTML).join('') || UI.empty('没有符合条件的项目', '可调整筛选条件或新建项目')}</div>` : overviewTableHTML(rows)}
    ${pagerHTML(OV.page, pages, all.length)}
  </div>`;
}

function bindOverview(wrap, ctx) {
  wrap.querySelectorAll('[data-ov-field]').forEach(sel => sel.addEventListener('change', () => {
    OV[sel.dataset.ovField] = sel.value; OV.page = 1; ctx.refresh();
  }));
  const q = wrap.querySelector('[data-ov-q]');
  if (q) q.addEventListener('change', () => { OV.q = q.value; OV.page = 1; ctx.refresh(); });
  wrap.querySelectorAll('[data-ov-view]').forEach(el => el.addEventListener('click', () => { OV.view = el.dataset.ovView; ctx.refresh(); }));
  wrap.querySelectorAll('[data-ov-page]').forEach(el => el.addEventListener('click', () => {
    const p = Number(el.dataset.ovPage);
    if (p >= 1) { OV.page = p; ctx.refresh(); }
  }));
  wrap.querySelector('[data-ov-reset]')?.addEventListener('click', () => {
    Object.assign(OV, { q: '', stage: '', status: '', manager: '', customer: '', time: '', sort: 'updated', page: 1 });
    ctx.refresh();
  });
  wrap.querySelector('[data-ov-add]')?.addEventListener('click', () => openCreateProject());
  wrap.querySelector('[data-ov-export]')?.addEventListener('click', () => {
    const rows = ovAllRows();
    const blob = new Blob([Biz.toCSV('projects', rows)], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = '项目总览_' + today() + '.csv'; a.click();
    Biz.audit('导出', `导出全部项目总览 ${rows.length} 条`);
    UI.toast(`已导出 ${rows.length} 个项目`);
  });
  wrap.querySelectorAll('[data-ov-card]').forEach(el => el.addEventListener('click', (e) => {
    if (e.target.closest('button') && e.target.closest('button') !== el) return;
    navigate('/project/card/' + el.dataset.ovCard);
  }));
}

/* ---------------- 阶段看板 ---------------- */
function stageBoardHTML() {
  const rows = projectList();
  return `<div class="bd-board pjb-board">${PROJECT_STAGES.map(stage => {
    const list = rows.filter(p => p.stage === stage);
    const sum = list.reduce((s, p) => s + (Number(p.amount) || 0), 0);
    return `<div class="bd-col pjb-col">
      <div class="bd-col-head ${STAGE_DOT[stage] || 'blue'}"><span class="bd-col-dot"></span>${stage}<span class="bd-col-count">${list.length}</span></div>
      <div class="bd-col-body pjb-drop" data-pjb-drop="${stage}">
        ${list.map(p => {
          const rate = projectReceivedRate(Biz, p);
          const late = isDelayed(p);
          return `<div class="bd-card pjb-card" draggable="true" data-pjb-card="${p.id}">
            <div class="bd-card-title">${UI.esc(p.name)}</div>
            <div class="bd-card-meta">${UI.esc(p.customer)}</div>
            <div class="pjb-progress">${UI.progress(p.progress, p.progress >= 80 ? 'green' : '')}<span>${p.progress}%</span></div>
            <div class="pjb-meta-row">${userTag(p.manager)}<span class="bd-card-amount">${(Number(p.amount) / 10000).toFixed(1)} 万</span></div>
            <div class="pjb-meta-row"><span class="text-3 f11">回款率 ${rate}%</span><span class="text-3 f11">${p.planStatus === '已确认' ? '计划已确认' : '计划待审批'}</span></div>
            <div class="bd-card-tags">${UI.tag(p.status, projectStatusType(p.status))}${late ? '<span class="tag tag-orange">延期</span>' : ''}${riskTag(p)}</div>
          </div>`;
        }).join('') || '<div class="bd-empty">暂无项目</div>'}
        <div class="bd-col-sum">${(sum / 10000).toFixed(1)} 万元</div>
      </div>
    </div>`;
  }).join('')}</div>
  <div class="pjb-tip">${icon('info', 13)} 拖拽卡片到目标阶段即可更新项目阶段，系统自动回写项目状态并写入审计与通知</div>`;
}

function bindStageBoard(wrap, ctx) {
  let dragId = null;
  wrap.querySelectorAll('[data-pjb-card]').forEach(card => {
    card.addEventListener('dragstart', (e) => {
      dragId = card.dataset.pjbCard;
      card.classList.add('dragging');
      try { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', dragId); } catch (err) { /* ignore */ }
    });
    card.addEventListener('dragend', () => { card.classList.remove('dragging'); dragId = null; });
    card.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      navigate('/project/card/' + card.dataset.pjbCard);
    });
  });
  wrap.querySelectorAll('[data-pjb-drop]').forEach(col => {
    col.addEventListener('dragover', (e) => { e.preventDefault(); col.classList.add('drag-over'); });
    col.addEventListener('dragleave', () => col.classList.remove('drag-over'));
    col.addEventListener('drop', (e) => {
      e.preventDefault(); col.classList.remove('drag-over');
      const id = dragId || (e.dataTransfer && e.dataTransfer.getData('text/plain'));
      const p = id ? Biz.get('projects', id) : null;
      const stage = col.dataset.pjbDrop;
      if (!p || !stage || p.stage === stage) return;
      const oldStage = p.stage;
      const status = STAGE_STATUS[stage] || (p.status === '草稿' ? '进行中' : p.status);
      const patch = { stage, status };
      if (stage === '项目结项') { patch.progress = 100; patch.status = '已结项'; }
      else if (p.status === '已结项') patch.status = '进行中';
      Biz.update('projects', p.id, patch);
      Biz.audit('项目看板', `${p.name} 阶段由「${oldStage}」变更为「${stage}」`);
      Biz.notify({ type: '项目', title: `项目阶段变更：${p.name}`, detail: `${oldStage} → ${stage}`, link: '/boards/project' });
      UI.toast(`已更新阶段：${stage}`);
      ctx.refresh();
    });
  });
  bindDetailLinks(wrap);
}

/* ---------------- 甘特计划（复用 core/gantt.js 交互式甘特图） ---------------- */
function ganttHTML() {
  return `<div class="pcard-tab-pad pboard-gantt-wrap">
    <div class="pboard-gantt-tip">${icon('info', 13)} 全部项目计划时间轴（按阶段分组）：支持日/周/月缩放、今天定位、关键路径、负责人/状态筛选、导出；点击任一项目行进入项目卡片工作台，右键可发起相关流程。</div>
    <div class="pboard-gantt" id="boardGanttHost"></div>
  </div>`;
}

function boardGanttItems() {
  const projects = Biz.all('projects');
  const items = [];
  let order = 0;
  PROJECT_STAGES.forEach(stage => {
    const rows = projects.filter(p => p.stage === stage);
    if (!rows.length) return;
    const starts = rows.map(p => p.start).filter(Boolean).sort();
    const ends = rows.map(p => p.end).filter(Boolean).sort();
    const risks = rows.reduce((s, p) => s + projectRisks(Biz, p).length, 0);
    items.push({
      id: 'bph_' + stage, name: `【阶段】${stage} · ${rows.length} 个项目 · ${(rows.reduce((s, p) => s + (Number(p.amount) || 0), 0) / 10000).toFixed(1)} 万元`,
      type: 'phase', start: starts[0] || today(), end: ends[ends.length - 1] || plusDays(90),
      owner: '', status: '', progress: Math.round(rows.reduce((s, p) => s + (Number(p.progress) || 0), 0) / rows.length),
      order: order++
    });
    rows.sort((a, b) => (Number(b.progress) || 0) - (Number(a.progress) || 0)).forEach(p => {
      const risksCount = projectRisks(Biz, p).length + overdueTasks(p).length;
      items.push({
        id: p.id,
        name: `${p.name} · ${p.customer}${risksCount ? ' · 风险 ' + risksCount : ''}`,
        type: 'task', start: p.start || today(), end: p.end || plusDays(120),
        owner: p.manager, status: p.status, progress: Number(p.progress) || 0,
        priority: risksCount ? '高' : '中', deps: [],
        baselineStart: p.start, baselineEnd: p.end, order: order++
      });
    });
  });
  return items;
}

const BOARD_GANTT = { inst: null, cfg: null };

function bindGantt(wrap, ctx) {
  const host = wrap.querySelector('#boardGanttHost');
  if (!host) return;
  const cfg = {
    projectId: '__all__', view: 'month', readOnly: true, allExpanded: true,
    showCritical: false, showBaseline: false,
    items: boardGanttItems(),
    onOpen: (item) => { if (item && !String(item.id).startsWith('bph_')) navigate('/project/card/' + item.id); },
    onFlow: (item) => { if (item && !String(item.id).startsWith('bph_')) navigate('/project/card/' + item.id); },
    onUpdate: async (item, patch) => {
      if (!item || String(item.id).startsWith('bph_')) throw new Error('阶段行仅用于分组展示');
      const p = Biz.get('projects', item.id);
      if (!p) throw new Error('项目不存在');
      const next = { ...p };
      if (patch.start) next.start = patch.start;
      if (patch.end) next.end = patch.end;
      if (patch.name) next.name = patch.name;
      if (patch.owner) next.manager = patch.owner;
      if (patch.progress != null) next.progress = Math.max(0, Math.min(100, Number(patch.progress) || 0));
      if (patch.status) next.status = patch.status;
      Biz.update('projects', p.id, { start: next.start, end: next.end, progress: next.progress, status: next.status, manager: next.manager });
      Biz.audit('项目看板', `甘特计划更新项目「${next.name}」：${next.start || ''} ~ ${next.end || ''} · 进度 ${next.progress}%`);
      Biz.notify({ type: '项目', title: `项目计划更新：${next.name}`, detail: '项目起止日期/进度已调整', link: '/project/card/' + p.id });
      cfg.items = boardGanttItems();
      ctx.refresh();
    },
    onDelete: () => { throw new Error('项目看板甘特视图不支持删除项目，请进入项目卡片操作'); },
    recompute: () => {}
  };
  BOARD_GANTT.cfg = cfg;
  BOARD_GANTT.inst = createGantt(host, cfg);
}

/* ---------------- 里程碑 ---------------- */
function allMilestones() {
  const out = [];
  Biz.all('projects').forEach(p => (p.milestones || []).forEach(m => out.push({ ...m, projectId: p.id, projectName: p.name, manager: p.manager })));
  const day = today();
  out.forEach(m => { m.overdue = m.status !== '已完成' && m.planDate && m.planDate < day ? daysBetween(m.planDate, day) : 0; });
  return out.sort((a, b) => String(a.planDate).localeCompare(String(b.planDate)));
}

function milestoneHTML() {
  const rows = allMilestones();
  const total = rows.length, done = rows.filter(m => m.status === '已完成').length, late = rows.filter(m => m.overdue > 0).length;
  return `<div class="pjb-tab-pad">
    <div class="pjb-toolbar">
      <div class="pjb-tab-kpis">
        <span class="pjb-chip">里程碑总数 <b>${total}</b></span>
        <span class="pjb-chip green">已完成 <b>${done}</b></span>
        <span class="pjb-chip red">延期 <b>${late}</b></span>
      </div>
      <div class="spacer"></div>
      <button class="btn btn-sm btn-primary" data-pjb-add="milestone">${icon('plus', 13)} 新增里程碑</button>
    </div>
    ${rows.length ? `<div class="table-wrap"><table class="data-table pjb-table">
      <colgroup><col><col style="width:170px"><col style="width:120px"><col style="width:100px"><col style="width:100px"><col style="width:100px"><col style="width:190px"></colgroup>
      <thead><tr><th>项目</th><th>里程碑</th><th>计划日期</th><th>负责人</th><th>状态</th><th>逾期</th><th>操作</th></tr></thead>
      <tbody>${rows.map(m => `<tr class="${m.overdue ? 'pjb-late-row' : ''}">
        <td><span class="link-btn" data-pjb-detail="${m.projectId}">${UI.esc(m.projectName)}</span></td>
        <td>${UI.esc(m.name)}</td>
        <td class="mono ${m.overdue ? 'text-red' : 'text-2'}">${m.planDate || '--'}</td>
        <td>${userTag(m.owner || m.manager)}</td>
        <td>${UI.tag(m.status, m.status === '已完成' ? 'green' : m.status === '进行中' ? 'blue' : 'gray')}</td>
        <td>${m.overdue ? `<span class="tag tag-red">${m.overdue} 天</span>` : '<span class="text-3">--</span>'}</td>
        <td>${m.status !== '已完成' ? `<button class="btn btn-xs btn-primary" data-pjb-ms-done="${m.projectId}:${m.id}">完成</button><button class="btn btn-xs" data-pjb-ms-post="${m.projectId}:${m.id}">延期7天</button>` : '<span class="text-3 f12">已完成</span>'}</td>
      </tr>`).join('')}</tbody></table></div>` : UI.empty('暂无里程碑')}
  </div>`;
}

function bindMilestone(wrap, ctx) {
  wrap.querySelectorAll('[data-pjb-ms-done]').forEach(btn => btn.addEventListener('click', () => {
    const [pid, mid] = btn.dataset.pjbMsDone.split(':');
    const p = Biz.get('projects', pid); if (!p) return;
    const list = (p.milestones || []).map(m => m.id === mid ? { ...m, status: '已完成', doneAt: today() } : m);
    Biz.update('projects', p.id, { milestones: list });
    Biz.audit('项目看板', `完成里程碑 ${(p.milestones || []).find(m => m.id === mid)?.name || ''}（${p.code}）`);
    recalcProjectProgress(Biz, Biz.get('projects', pid));
    UI.toast('里程碑已完成');
    ctx.refresh();
  }));
  wrap.querySelectorAll('[data-pjb-ms-post]').forEach(btn => btn.addEventListener('click', () => {
    const [pid, mid] = btn.dataset.pjbMsPost.split(':');
    const p = Biz.get('projects', pid); if (!p) return;
    const list = (p.milestones || []).map(m => m.id === mid ? { ...m, planDate: plusDays(7, new Date(m.planDate || today()).getTime()) } : m);
    Biz.update('projects', p.id, { milestones: list });
    Biz.audit('项目看板', `里程碑顺延 7 天（${p.code}）`);
    UI.toast('里程碑已顺延 7 天');
    ctx.refresh();
  }));
  wrap.querySelector('[data-pjb-add="milestone"]')?.addEventListener('click', () => {
    openForm({
      title: '新增里程碑', fields: [
        { key: 'projectId', label: '所属项目', type: 'relation', relation: 'projects', required: true },
        { key: 'name', label: '里程碑名称', required: true },
        { key: 'planDate', label: '计划日期', type: 'date', required: true, defaultValue: plusDays(15) },
        { key: 'owner', label: '负责人', type: 'user', required: true, defaultValue: Biz.currentUser().name }
      ], submitText: '创建里程碑',
      onSubmit(data) {
        const p = Biz.get('projects', data.projectId);
        if (!p) throw new Error('请选择项目');
        if (!data.name) throw new Error('请填写里程碑名称');
        Biz.update('projects', p.id, { milestones: [...(p.milestones || []), { id: 'ms_' + Date.now().toString(36), name: data.name, planDate: data.planDate, owner: data.owner, status: '未开始' }] });
        Biz.audit('项目看板', `新增里程碑：${data.name}（${p.code}）`);
        document.querySelectorAll('.modal-mask').forEach(m => m.remove());
        UI.toast('里程碑已创建');
        ctx.refresh();
      }
    });
  });
}


/* 页签内流程审批按钮统一绑定（data-pja approve/reject + data-inst） */
function bindFlowApprovals(wrap, refresh) {
  wrap.querySelectorAll('[data-pja="approve"],[data-pja="reject"]').forEach(btn => {
    btn.addEventListener('click', () => {
      const instId = btn.dataset.inst;
      const task = pendingFor(instId)[0];
      if (!task) return UI.toast('暂无待办节点', 'warn');
      try {
        if (btn.dataset.pja === 'approve') Biz.approveTask(task.id, '同意（项目看板）');
        else Biz.rejectTask(task.id, '驳回（项目看板）');
        UI.toast(btn.dataset.pja === 'approve' ? '审批已通过' : '已驳回');
        refresh();
      } catch (e) { UI.toast(e.message, 'error'); }
    });
  });
  bindDetailLinks(wrap);
}

/* ---------------- 风险台账 ---------------- */
function riskHTML() {
  const rows = Biz.all('projectRisks').sort((a, b) => (a.level === '高' ? -1 : 0) - (b.level === '高' ? -1 : 0));
  const levels = { 高: 0, 中: 0, 低: 0 };
  rows.forEach(r => { levels[r.level] = (levels[r.level] || 0) + 1; });
  const autoRows = [];
  Biz.all('projects').forEach(p => projectRisks(Biz, p).forEach(r => autoRows.push({ ...r, projectId: p.id, projectName: p.name })));
  return `<div class="pjb-tab-pad">
    <div class="pjb-toolbar">
      <div class="pjb-tab-kpis">
        <span class="pjb-chip red">高风险 <b>${levels['高'] || 0}</b></span>
        <span class="pjb-chip orange">中风险 <b>${levels['中'] || 0}</b></span>
        <span class="pjb-chip gold">低风险 <b>${levels['低'] || 0}</b></span>
        <span class="pjb-chip">系统识别 <b>${autoRows.length}</b></span>
      </div>
      <div class="spacer"></div>
      <button class="btn btn-sm btn-primary" data-pjb-add="risk">${icon('plus', 13)} 新增风险</button>
    </div>
    ${autoRows.length ? `<div class="pjb-auto-box">
      <div class="pjb-auto-head">${icon('sparkles', 14)} 系统自动识别风险（按逾期任务/里程碑/回款/预算实时计算）</div>
      ${autoRows.slice(0, 4).map(r => `<div class="pjb-auto-row"><span class="tag ${r.level === '高风险' ? 'tag-red' : 'tag-orange'}">${r.level}</span><span class="ellipsis" style="flex:1">${UI.esc(r.text)}</span><span class="text-3 f12">${UI.esc(r.projectName)}</span><button class="btn btn-xs" data-pjb-risk-ledger="${r.projectId}||${UI.esc(r.type)}">登记台账</button></div>`).join('')}
    </div>` : ''}
    ${rows.length ? `<div class="table-wrap"><table class="data-table pjb-table">
      <colgroup><col><col><col style="width:80px"><col style="width:80px"><col style="width:88px"><col style="width:96px"><col style="width:110px"><col style="width:240px"></colgroup>
      <thead><tr><th>项目</th><th>风险描述</th><th>等级</th><th>概率</th><th>影响</th><th>状态</th><th>负责人</th><th>操作</th></tr></thead>
      <tbody>${rows.map(r => `<tr>
        <td><span class="link-btn" data-pjb-detail="${r.projectId}">${UI.esc(r.projectName || '')}</span></td>
        <td>${UI.esc(r.title)}</td>
        <td>${UI.tag(r.level, riskLevelType(r.level))}</td>
        <td class="mono">${r.probability || 0}%</td>
        <td>${UI.esc(r.impact || '--')}</td>
        <td>${UI.tag(r.status, r.status === '已关闭' ? 'gray' : r.status === '已缓解' ? 'green' : r.status === '已驳回' ? 'red' : 'orange')}</td>
        <td>${userTag(r.owner || '')}</td>
        <td class="pjb-actions">
          ${['待上报', '已驳回'].includes(r.status) ? `<button class="btn btn-xs btn-primary" data-pjb-risk-report="${r.id}">上报(f052)</button>` : ''}
          ${flowBtns(r.instanceId)}
          ${r.status !== '已缓解' && r.status !== '已关闭' ? `<button class="btn btn-xs" data-pjb-risk-mitigate="${r.id}">缓解</button>` : ''}
          ${r.status !== '已关闭' ? `<button class="btn btn-xs" data-pjb-risk-close="${r.id}">关闭</button>` : ''}
          <button class="btn btn-xs btn-danger" data-pjb-risk-del="${r.id}">删除</button>
        </td></tr>`).join('')}</tbody></table></div>` : UI.empty('暂无风险台账', '点击右上角新增风险，或从系统识别风险登记台账')}
  </div>`;
}

function bindRisk(wrap, ctx) {
  const refresh = () => ctx.refresh();
  wrap.querySelectorAll('[data-pjb-risk-report]').forEach(btn => btn.addEventListener('click', () => {
    const r = Biz.get('projectRisks', btn.dataset.pjbRiskReport);
    if (!r) return;
    if (pendingFor(r.instanceId).length) return UI.toast('该风险已有进行中的上报流程', 'warn');
    const inst = Biz.startFlow('f052', {
      title: `项目风险上报：${r.title}`, amount: 0,
      related: { entity: 'projectRisks', id: r.id },
      form: { riskId: r.id, projectId: r.projectId, title: r.title, level: r.level }
    });
    Biz.update('projectRisks', r.id, { status: '上报中', instanceId: inst.id });
    Biz.notify({ type: '项目', title: `项目风险已上报：${r.title}`, detail: '风险上报流程已发起，等待审批', link: '/boards/project' });
    Biz.audit('项目看板', `发起项目风险上报（f052）：${r.title}`);
    UI.toast('风险上报流程已发起');
    refresh();
  }));
  wrap.querySelectorAll('[data-pjb-risk-mitigate]').forEach(btn => btn.addEventListener('click', () => {
    const r = Biz.get('projectRisks', btn.dataset.pjbRiskMitigate); if (!r) return;
    Biz.update('projectRisks', r.id, { status: '已缓解', mitigatedAt: today() });
    Biz.audit('项目看板', `项目风险已缓解：${r.title}`);
    UI.toast('风险已标记为缓解'); refresh();
  }));
  wrap.querySelectorAll('[data-pjb-risk-close]').forEach(btn => btn.addEventListener('click', () => {
    const r = Biz.get('projectRisks', btn.dataset.pjbRiskClose); if (!r) return;
    Biz.update('projectRisks', r.id, { status: '已关闭', closedAt: today() });
    Biz.audit('项目看板', `项目风险已关闭：${r.title}`);
    UI.toast('风险已关闭'); refresh();
  }));
  wrap.querySelectorAll('[data-pjb-risk-del]').forEach(btn => btn.addEventListener('click', () => {
    const r = Biz.get('projectRisks', btn.dataset.pjbRiskDel); if (!r) return;
    UI.confirm({
      title: '删除风险', text: `确认删除风险「${r.title}」？`, danger: true,
      onOk: () => { Biz.remove('projectRisks', r.id); Biz.audit('项目看板', `删除项目风险：${r.title}`); UI.toast('风险已删除'); refresh(); }
    });
  }));
  wrap.querySelectorAll('[data-pjb-risk-ledger]').forEach(btn => btn.addEventListener('click', () => {
    const [pid, type] = btn.dataset.pjbRiskLedger.split('||');
    const p = Biz.get('projects', pid); if (!p) return;
    Biz.create('projectRisks', {
      projectId: pid, projectName: p.name, title: type + '（系统识别）', level: '中', probability: 50,
      impact: '进度', status: '待上报', owner: Biz.currentUser().name, createdAt: today(),
      mitigation: '由看板系统识别风险转入台账，待制定应对措施。'
    });
    Biz.audit('项目看板', `系统识别风险转入台账：${p.name} / ${type}`);
    UI.toast('已登记风险台账'); refresh();
  }));
  wrap.querySelector('[data-pjb-add="risk"]')?.addEventListener('click', () => {
    openForm({
      title: '新增项目风险', fields: [
        { key: 'projectId', label: '所属项目', type: 'relation', relation: 'projects', required: true },
        { key: 'title', label: '风险描述', required: true, span: 2 },
        { key: 'level', label: '风险等级', type: 'select', options: RISK_LEVELS, defaultValue: '中' },
        { key: 'probability', label: '发生概率（%）', type: 'number', defaultValue: 50 },
        { key: 'impact', label: '影响维度', type: 'select', options: ['进度', '成本', '范围', '质量', '回款', '资源'], defaultValue: '进度' },
        { key: 'owner', label: '责任人', type: 'user', required: true, defaultValue: Biz.currentUser().name },
        { key: 'mitigation', label: '应对措施', type: 'textarea', span: 2, defaultValue: '制定风险应对计划并安排责任人跟踪。' }
      ], submitText: '创建风险',
      onSubmit(data) {
        const p = Biz.get('projects', data.projectId);
        if (!p) throw new Error('请选择项目');
        if (!data.title) throw new Error('请填写风险描述');
        Biz.create('projectRisks', { ...data, probability: Number(data.probability) || 50, projectName: p.name, status: '待上报', createdAt: today() });
        Biz.notify({ type: '项目', title: `新增项目风险：${data.title}`, detail: p.name, link: '/boards/project' });
        Biz.audit('项目看板', `新增项目风险：${data.title}（${p.code}）`);
        document.querySelectorAll('.modal-mask').forEach(m => m.remove());
        UI.toast('风险已创建，可发起上报审批');
        refresh();
      }
    });
  });
  bindFlowApprovals(wrap, refresh);
  bindDetailLinks(wrap);
}

/* ---------------- 问题清单 ---------------- */
function issueHTML() {
  const rows = Biz.all('projectIssues').sort((a, b) => (a.status === '待处理' ? -1 : 0) - (b.status === '待处理' ? -1 : 0));
  return `<div class="pjb-tab-pad">
    <div class="pjb-toolbar">
      <div class="pjb-tab-kpis">
        <span class="pjb-chip orange">待处理 <b>${rows.filter(r => r.status === '待处理').length}</b></span>
        <span class="pjb-chip blue">处理中 <b>${rows.filter(r => r.status === '处理中').length}</b></span>
        <span class="pjb-chip green">已解决 <b>${rows.filter(r => r.status === '已解决').length}</b></span>
      </div>
      <div class="spacer"></div>
      <button class="btn btn-sm btn-primary" data-pjb-add="issue">${icon('plus', 13)} 新增问题</button>
    </div>
    ${rows.length ? `<div class="table-wrap"><table class="data-table pjb-table">
      <colgroup><col><col><col style="width:80px"><col style="width:96px"><col style="width:110px"><col style="width:96px"><col style="width:260px"></colgroup>
      <thead><tr><th>项目</th><th>问题描述</th><th>级别</th><th>状态</th><th>负责人</th><th>创建时间</th><th>操作</th></tr></thead>
      <tbody>${rows.map(r => `<tr>
        <td><span class="link-btn" data-pjb-detail="${r.projectId}">${UI.esc(r.projectName || '')}</span></td>
        <td><span class="ellipsis" style="display:block;max-width:260px" title="${UI.esc(r.title)}">${UI.esc(r.title)}</span></td>
        <td>${UI.tag(r.level, riskLevelType(r.level))}</td>
        <td>${UI.tag(r.status, issueStatusType(r.status))}</td>
        <td>${userTag(r.owner || '')}</td>
        <td class="mono text-2">${(r.createdAt || '').slice(0, 10) || '--'}</td>
        <td class="pjb-actions">
          ${!r.escalated && r.status !== '已解决' ? `<button class="btn btn-xs btn-primary" data-pjb-issue-escalate="${r.id}">升级(f053)</button>` : ''}
          ${flowBtns(r.instanceId)}
          ${r.status !== '已解决' ? `<button class="btn btn-xs" data-pjb-issue-solve="${r.id}">标记解决</button>` : ''}
          <button class="btn btn-xs btn-danger" data-pjb-issue-del="${r.id}">删除</button>
        </td></tr>`).join('')}</tbody></table></div>` : UI.empty('暂无问题记录')}
  </div>`;
}

function bindIssue(wrap, ctx) {
  const refresh = () => ctx.refresh();
  wrap.querySelectorAll('[data-pjb-issue-escalate]').forEach(btn => btn.addEventListener('click', () => {
    const i = Biz.get('projectIssues', btn.dataset.pjbIssueEscalate); if (!i) return;
    if (pendingFor(i.instanceId).length) return UI.toast('该问题已有进行中的升级流程', 'warn');
    const inst = Biz.startFlow('f053', {
      title: `项目问题升级：${i.title}`, amount: 0,
      related: { entity: 'projectIssues', id: i.id },
      form: { issueId: i.id, projectId: i.projectId, title: i.title, level: i.level }
    });
    Biz.update('projectIssues', i.id, { status: '处理中', escalated: true, instanceId: inst.id });
    Biz.notify({ type: '项目', title: `项目问题已升级：${i.title}`, detail: '问题升级流程已发起', link: '/boards/project' });
    Biz.audit('项目看板', `发起项目问题升级（f053）：${i.title}`);
    UI.toast('问题升级流程已发起'); refresh();
  }));
  wrap.querySelectorAll('[data-pjb-issue-solve]').forEach(btn => btn.addEventListener('click', () => {
    const i = Biz.get('projectIssues', btn.dataset.pjbIssueSolve); if (!i) return;
    Biz.update('projectIssues', i.id, { status: '已解决', solvedAt: today() });
    Biz.audit('项目看板', `项目问题已解决：${i.title}`);
    UI.toast('问题已标记为已解决'); refresh();
  }));
  wrap.querySelectorAll('[data-pjb-issue-del]').forEach(btn => btn.addEventListener('click', () => {
    const i = Biz.get('projectIssues', btn.dataset.pjbIssueDel); if (!i) return;
    UI.confirm({
      title: '删除问题', text: `确认删除问题「${i.title}」？`, danger: true,
      onOk: () => { Biz.remove('projectIssues', i.id); Biz.audit('项目看板', `删除项目问题：${i.title}`); UI.toast('问题已删除'); refresh(); }
    });
  }));
  wrap.querySelector('[data-pjb-add="issue"]')?.addEventListener('click', () => {
    openForm({
      title: '新增项目问题', fields: [
        { key: 'projectId', label: '所属项目', type: 'relation', relation: 'projects', required: true },
        { key: 'title', label: '问题描述', required: true, span: 2 },
        { key: 'level', label: '问题级别', type: 'select', options: ISSUE_LEVELS, defaultValue: '中' },
        { key: 'owner', label: '负责人', type: 'user', required: true, defaultValue: Biz.currentUser().name },
        { key: 'dueDate', label: '期望解决日期', type: 'date', defaultValue: plusDays(7) },
        { key: 'description', label: '详细说明', type: 'textarea', span: 2, defaultValue: '' }
      ], submitText: '创建问题',
      onSubmit(data) {
        const p = Biz.get('projects', data.projectId);
        if (!p) throw new Error('请选择项目');
        if (!data.title) throw new Error('请填写问题描述');
        Biz.create('projectIssues', { ...data, status: '待处理', projectName: p.name, createdAt: today() });
        Biz.notify({ type: '项目', title: `新增项目问题：${data.title}`, detail: p.name, link: '/boards/project' });
        Biz.audit('项目看板', `新增项目问题：${data.title}（${p.code}）`);
        document.querySelectorAll('.modal-mask').forEach(m => m.remove());
        UI.toast('问题已创建'); refresh();
      }
    });
  });
  bindFlowApprovals(wrap, refresh);
  bindDetailLinks(wrap);
}

/* ---------------- 项目周报 ---------------- */
function weeklyHTML() {
  const rows = Biz.all('projectWeekly').slice().sort((a, b) => String(b.week).localeCompare(String(a.week)));
  return `<div class="pjb-tab-pad">
    <div class="pjb-toolbar">
      <div class="pjb-tab-kpis">
        <span class="pjb-chip">周报总数 <b>${rows.length}</b></span>
        <span class="pjb-chip blue">审批中 <b>${rows.filter(r => r.status === '审批中').length}</b></span>
        <span class="pjb-chip green">已审核 <b>${rows.filter(r => r.status === '已审核').length}</b></span>
      </div>
      <div class="spacer"></div>
      <button class="btn btn-sm btn-primary" data-pjb-add="weekly">${icon('plus', 13)} 新建周报</button>
    </div>
    ${rows.length ? `<div class="table-wrap"><table class="data-table pjb-table">
      <colgroup><col><col style="width:96px"><col style="width:96px"><col style="width:110px"><col><col style="width:96px"><col style="width:260px"></colgroup>
      <thead><tr><th>项目</th><th>周次</th><th>进度</th><th>编写人</th><th>本周工作</th><th>状态</th><th>操作</th></tr></thead>
      <tbody>${rows.map(w => `<tr>
        <td><span class="link-btn" data-pjb-detail="${w.projectId}">${UI.esc(w.projectName || '')}</span></td>
        <td class="mono">${w.week}</td>
        <td class="mono">${w.progress}%</td>
        <td>${userTag(w.author || '')}</td>
        <td><span class="ellipsis" style="display:block;max-width:260px" title="${UI.esc(w.thisWeek || '')}">${UI.esc(w.thisWeek || '')}</span></td>
        <td>${UI.tag(w.status, weeklyStatusType(w.status))}</td>
        <td class="pjb-actions">
          <button class="btn btn-xs" data-pjb-weekly-view="${w.id}">查看</button>
          ${['待提交', '已退回'].includes(w.status) ? `<button class="btn btn-xs btn-primary" data-pjb-weekly-submit="${w.id}">提交审核(f054)</button>` : ''}
          ${flowBtns(w.instanceId)}
          <button class="btn btn-xs btn-danger" data-pjb-weekly-del="${w.id}">删除</button>
        </td></tr>`).join('')}</tbody></table></div>` : UI.empty('暂无项目周报')}
  </div>`;
}

function bindWeekly(wrap, ctx) {
  const refresh = () => ctx.refresh();
  wrap.querySelectorAll('[data-pjb-weekly-submit]').forEach(btn => btn.addEventListener('click', () => {
    const w = Biz.get('projectWeekly', btn.dataset.pjbWeeklySubmit); if (!w) return;
    if (pendingFor(w.instanceId).length) return UI.toast('该周报已有进行中的审核流程', 'warn');
    const inst = Biz.startFlow('f054', {
      title: `项目周报审核：${w.projectName}（${w.week}）`, amount: 0,
      related: { entity: 'projectWeekly', id: w.id },
      form: { weeklyId: w.id, projectId: w.projectId, week: w.week }
    });
    Biz.update('projectWeekly', w.id, { status: '审批中', instanceId: inst.id });
    Biz.notify({ type: '项目', title: `项目周报已提交：${w.projectName} ${w.week}`, detail: '周报审核流程已发起', link: '/boards/project' });
    Biz.audit('项目看板', `提交项目周报审核（f054）：${w.projectName} ${w.week}`);
    UI.toast('周报已提交审核'); refresh();
  }));
  wrap.querySelectorAll('[data-pjb-weekly-view]').forEach(btn => btn.addEventListener('click', () => {
    const w = Biz.get('projectWeekly', btn.dataset.pjbWeeklyView); if (!w) return;
    UI.modal({
      title: `项目周报 · ${w.week}`, size: 'lg',
      body: `<div class="detail-list">
          ${[['项目名称', w.projectName], ['周次', w.week], ['编写人', w.author], ['项目进度', w.progress + '%'], ['状态', w.status]].map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${UI.esc(v)}</b></div>`).join('')}
        </div>
        <div class="divider"></div>
        <div class="pjb-weekly-block"><b>本周工作</b><p>${UI.esc(w.thisWeek || '--')}</p></div>
        <div class="pjb-weekly-block"><b>下周计划</b><p>${UI.esc(w.nextWeek || '--')}</p></div>
        <div class="pjb-weekly-block"><b>问题与风险</b><p>${UI.esc(w.issues || '暂无')}</p></div>`,
      foot: `<button class="btn" data-close>关闭</button>`
    });
  }));
  wrap.querySelectorAll('[data-pjb-weekly-del]').forEach(btn => btn.addEventListener('click', () => {
    const w = Biz.get('projectWeekly', btn.dataset.pjbWeeklyDel); if (!w) return;
    UI.confirm({ title: '删除周报', text: `确认删除 ${w.week} 周报？`, danger: true, onOk: () => { Biz.remove('projectWeekly', w.id); Biz.audit('项目看板', `删除项目周报 ${w.week}`); UI.toast('周报已删除'); refresh(); } });
  }));
  wrap.querySelector('[data-pjb-add="weekly"]')?.addEventListener('click', () => {
    openForm({
      title: '新建项目周报', fields: [
        { key: 'projectId', label: '所属项目', type: 'relation', relation: 'projects', required: true },
        { key: 'week', label: '周次', defaultValue: '2026-W' + (46 + Math.floor(Math.random() * 3)) },
        { key: 'progress', label: '项目进度（%）', type: 'number', defaultValue: 50 },
        { key: 'thisWeek', label: '本周工作', type: 'textarea', span: 2, defaultValue: '' },
        { key: 'nextWeek', label: '下周计划', type: 'textarea', span: 2, defaultValue: '' },
        { key: 'issues', label: '问题与风险', type: 'textarea', span: 2, defaultValue: '' }
      ], submitText: '保存周报',
      onSubmit(data) {
        const p = Biz.get('projects', data.projectId);
        if (!p) throw new Error('请选择项目');
        if (String(data.thisWeek).trim().length < 4) throw new Error('请填写本周工作内容');
        Biz.create('projectWeekly', {
          projectId: p.id, projectName: p.name, week: data.week || '2026-W46', progress: Math.min(100, Math.max(0, Number(data.progress) || p.progress)),
          author: Biz.currentUser().name, thisWeek: data.thisWeek, nextWeek: data.nextWeek, issues: data.issues,
          status: '待提交', createdAt: today()
        });
        Biz.audit('项目看板', `新建项目周报：${p.code} ${data.week}`);
        document.querySelectorAll('.modal-mask').forEach(m => m.remove());
        UI.toast('周报已保存，可提交审核');
        refresh();
      }
    });
  });
  bindFlowApprovals(wrap, refresh);
  bindDetailLinks(wrap);
}

/* ---------------- 项目文档 ---------------- */
function docHTML() {
  const rows = Biz.all('projectDocs').slice().sort((a, b) => String(b.uploadDate).localeCompare(String(a.uploadDate)));
  return `<div class="pjb-tab-pad">
    <div class="pjb-toolbar">
      <div class="pjb-tab-kpis">
        <span class="pjb-chip">文档总数 <b>${rows.length}</b></span>
        <span class="pjb-chip green">已归档 <b>${rows.filter(r => r.status === '已归档').length}</b></span>
        <span class="pjb-chip blue">归档审批中 <b>${rows.filter(r => r.status === '归档审批中').length}</b></span>
      </div>
      <div class="spacer"></div>
      <button class="btn btn-sm btn-primary" data-pjb-add="doc">${icon('upload', 13)} 上传文档</button>
    </div>
    ${rows.length ? `<div class="table-wrap"><table class="data-table pjb-table">
      <colgroup><col><col><col style="width:100px"><col style="width:100px"><col style="width:90px"><col style="width:104px"><col style="width:100px"><col style="width:240px"></colgroup>
      <thead><tr><th>项目</th><th>文档名称</th><th>分类</th><th>上传人</th><th>大小</th><th>上传日期</th><th>状态</th><th>操作</th></tr></thead>
      <tbody>${rows.map(d => `<tr>
        <td><span class="link-btn" data-pjb-detail="${d.projectId}">${UI.esc(d.projectName || '')}</span></td>
        <td><span class="pjb-file"><i>${icon('file-text', 14)}</i>${UI.esc(d.name)}</span></td>
        <td>${UI.tag(d.category, 'blue')}</td>
        <td>${userTag(d.uploader || '')}</td>
        <td class="text-2">${d.size || '--'}</td>
        <td class="mono text-2">${d.uploadDate || '--'}</td>
        <td>${UI.tag(d.status, d.status === '已归档' ? 'green' : d.status === '归档审批中' ? 'blue' : 'gray')}</td>
        <td class="pjb-actions">
          <button class="btn btn-xs" data-pjb-doc-download="${d.id}">下载(${d.downloads || 0})</button>
          ${d.status === '已上传' ? `<button class="btn btn-xs btn-primary" data-pjb-doc-archive="${d.id}">归档(f055)</button>` : ''}
          ${flowBtns(d.instanceId)}
          <button class="btn btn-xs btn-danger" data-pjb-doc-del="${d.id}">删除</button>
        </td></tr>`).join('')}</tbody></table></div>` : UI.empty('暂无项目文档')}
  </div>`;
}

function bindDoc(wrap, ctx) {
  const refresh = () => ctx.refresh();
  wrap.querySelectorAll('[data-pjb-doc-download]').forEach(btn => btn.addEventListener('click', () => {
    const d = Biz.get('projectDocs', btn.dataset.pjbDocDownload); if (!d) return;
    Biz.update('projectDocs', d.id, { downloads: (Number(d.downloads) || 0) + 1 });
    Biz.audit('项目看板', `下载项目文档：${d.name}`);
    UI.toast('开始下载：' + d.name); refresh();
  }));
  wrap.querySelectorAll('[data-pjb-doc-archive]').forEach(btn => btn.addEventListener('click', () => {
    const d = Biz.get('projectDocs', btn.dataset.pjbDocArchive); if (!d) return;
    if (pendingFor(d.instanceId).length) return UI.toast('该文档已在归档审批中', 'warn');
    const inst = Biz.startFlow('f055', {
      title: `项目文档归档：${d.name}`, amount: 0,
      related: { entity: 'projectDocs', id: d.id },
      form: { docId: d.id, projectId: d.projectId, name: d.name, category: d.category }
    });
    Biz.update('projectDocs', d.id, { status: '归档审批中', instanceId: inst.id });
    Biz.notify({ type: '项目', title: `项目文档归档申请：${d.name}`, detail: d.projectName || '', link: '/boards/project' });
    Biz.audit('项目看板', `发起项目文档归档（f055）：${d.name}`);
    UI.toast('归档审批已发起'); refresh();
  }));
  wrap.querySelectorAll('[data-pjb-doc-del]').forEach(btn => btn.addEventListener('click', () => {
    const d = Biz.get('projectDocs', btn.dataset.pjbDocDel); if (!d) return;
    UI.confirm({ title: '删除文档', text: `确认删除「${d.name}」？`, danger: true, onOk: () => { Biz.remove('projectDocs', d.id); Biz.audit('项目看板', `删除项目文档：${d.name}`); UI.toast('文档已删除'); refresh(); } });
  }));
  wrap.querySelector('[data-pjb-add="doc"]')?.addEventListener('click', () => {
    openForm({
      title: '上传项目文档', fields: [
        { key: 'projectId', label: '所属项目', type: 'relation', relation: 'projects', required: true },
        { key: 'name', label: '文档名称', required: true, defaultValue: '项目阶段交付物.pdf' },
        { key: 'category', label: '文档分类', type: 'select', options: DOC_CATEGORIES, defaultValue: '过程文档' },
        { key: 'size', label: '文件大小', defaultValue: '1.6 MB' }
      ], submitText: '上传文档',
      onSubmit(data) {
        const p = Biz.get('projects', data.projectId);
        if (!p) throw new Error('请选择项目');
        if (!data.name) throw new Error('请填写文档名称');
        Biz.create('projectDocs', { projectId: p.id, projectName: p.name, name: data.name, category: data.category, uploader: Biz.currentUser().name, size: data.size || '1.0 MB', uploadDate: today(), downloads: 0, status: '已上传' });
        Biz.audit('项目看板', `上传项目文档：${data.name}（${p.code}）`);
        document.querySelectorAll('.modal-mask').forEach(m => m.remove());
        UI.toast('文档已上传');
        refresh();
      }
    });
  });
  bindFlowApprovals(wrap, refresh);
  bindDetailLinks(wrap);
}

/* ---------------- 成员负荷 ---------------- */
function memberLoadRows() {
  const map = {};
  Biz.all('projects').forEach(p => {
    (p.members || [p.manager]).forEach(m => {
      if (!m) return;
      map[m] = map[m] || { name: m, projects: new Set(), tasks: 0, active: 0, overdue: 0, hours: 0 };
      map[m].projects.add(p.id);
      (p.tasks || []).forEach(t => {
        if (t.owner !== m) return;
        map[m].tasks++;
        if (t.status !== '已完成') map[m].active++;
        if (t.status !== '已完成' && t.due && t.due < today()) map[m].overdue++;
      });
      (p.timesheets || []).forEach(ts => { if (ts.user === m) map[m].hours += Number(ts.hours) || 0; });
    });
  });
  return Object.values(map).map(m => ({ ...m, projectCount: m.projects.size, projects: [...m.projects] }))
    .sort((a, b) => b.active - a.active);
}

function memberHTML() {
  const rows = memberLoadRows();
  const maxActive = Math.max(1, ...rows.map(r => r.active));
  const avg = rows.length ? (rows.reduce((s, r) => s + r.active, 0) / rows.length).toFixed(1) : 0;
  const high = rows.filter(r => r.active >= 4).length;
  return `<div class="pjb-tab-pad">
    <div class="pjb-toolbar">
      <div class="pjb-tab-kpis">
        <span class="pjb-chip">项目成员 <b>${rows.length}</b></span>
        <span class="pjb-chip blue">平均在办任务 <b>${avg}</b></span>
        <span class="pjb-chip orange">高负荷成员 <b>${high}</b></span>
      </div>
    </div>
    <div class="table-wrap"><table class="data-table pjb-table">
      <colgroup><col style="width:170px"><col style="width:110px"><col style="width:100px"><col style="width:100px"><col style="width:100px"><col style="width:120px"><col></colgroup>
      <thead><tr><th>成员</th><th>参与项目</th><th>任务总数</th><th>进行中</th><th>逾期</th><th>累计工时</th><th>负荷</th></tr></thead>
      <tbody>${rows.map(r => {
        const pct = Math.round(r.active / maxActive * 100);
        return `<tr data-pjb-member="${r.name}" style="cursor:pointer">
          <td>${userTag(r.name)}</td>
          <td>${r.projectCount} 个</td>
          <td class="mono">${r.tasks}</td>
          <td class="mono">${r.active}</td>
          <td class="mono ${r.overdue ? 'text-red' : ''}">${r.overdue}</td>
          <td class="mono">${r.hours.toFixed(1)} h</td>
          <td><div class="pjb-load">${UI.progress(pct, pct >= 80 ? 'red' : pct >= 50 ? 'orange' : 'green')}<span>${pct}%</span></div></td>
        </tr>`;
      }).join('')}</tbody></table></div>
  </div>`;
}

function bindMember(wrap) {
  wrap.querySelectorAll('[data-pjb-member]').forEach(tr => tr.addEventListener('click', () => {
    const name = tr.dataset.pjbMember;
    const rows = memberLoadRows().find(r => r.name === name);
    if (!rows) return;
    const projects = rows.projects.map(id => Biz.get('projects', id)).filter(Boolean);
    UI.modal({
      title: `成员负荷 · ${name}`, size: 'lg',
      body: `<div class="cf-stats mb16">
          <div class="cf-stat"><div class="cf-stat-label">参与项目</div><div class="cf-stat-value">${rows.projectCount}<span>个</span></div></div>
          <div class="cf-stat"><div class="cf-stat-label">任务总数</div><div class="cf-stat-value">${rows.tasks}<span>个</span></div></div>
          <div class="cf-stat"><div class="cf-stat-label">进行中任务</div><div class="cf-stat-value">${rows.active}<span>个</span></div></div>
          <div class="cf-stat"><div class="cf-stat-label">累计工时</div><div class="cf-stat-value">${rows.hours.toFixed(1)}<span>小时</span></div></div>
        </div>
        <div class="table-wrap"><table class="data-table pjb-table">
          <thead><tr><th>参与项目</th><th>项目阶段</th><th>负责任务</th><th>逾期任务</th></tr></thead>
          <tbody>${projects.map(p => {
            const tasks = (p.tasks || []).filter(t => t.owner === name);
            const late = tasks.filter(t => t.status !== '已完成' && t.due && t.due < today()).length;
            return `<tr><td>${UI.esc(p.name)}</td><td>${UI.tag(p.stage, 'blue')}</td><td>${tasks.length}</td><td>${late ? `<span class="text-red">${late}</span>` : 0}</td></tr>`;
          }).join('')}</tbody></table></div>`,
      foot: `<button class="btn" data-close>关闭</button>`
    });
  }));
}

/* ---------------- 详情抽屉页签 ---------------- */
function detailBase(r) {
  const rate = projectReceivedRate(Biz, r);
  const usage = budgetUsage(Biz, r);
  return `<div class="detail-list">
      ${[
        ['项目编号', `<span class="mono">${r.code}</span>`],
        ['项目名称', UI.esc(r.name)],
        ['客户名称', UI.esc(r.customer)],
        ['项目经理', userTag(r.manager)],
        ['项目类型', UI.tag(r.type || '数字化项目', 'blue')],
        ['项目阶段', UI.tag(r.stage, 'blue')],
        ['项目状态', UI.tag(r.status, projectStatusType(r.status))],
        ['项目金额', `<b class="mono">${fmt(r.amount)} 元</b>`],
        ['项目预算', `<span class="mono">${fmt(projectBudget(r))} 元（执行 ${usage}%）</span>`],
        ['计划周期', `<span class="mono">${r.start || '--'} 至 ${r.end || '--'}</span>`],
        ['计划状态', UI.tag(r.planStatus || '待审批', r.planStatus === '已确认' ? 'green' : r.planStatus === '已驳回' ? 'red' : 'orange')],
        ['回款率', `<span class="mono">${rate}%（已回款 ${fmt(projectReceived(Biz, r))} 元）</span>`],
        ['累计成本', `<span class="mono">${fmt(projectCost(Biz, r))} 元</span>`],
        ['验收状态', UI.tag((r.acceptance && r.acceptance.status) || '待验收', (r.acceptance && r.acceptance.status) === '已验收' ? 'green' : 'gray')]
      ].map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${v}</b></div>`).join('')}
    </div>
    <div class="pjb-detail-actions">
      ${r.planStatus !== '已确认' ? `<button class="btn btn-sm btn-primary" data-pja="plan-submit" data-id="${r.id}">${icon('calendar', 13)} 提交计划审批(f051)</button>` : ''}
      ${flowBtns(r.planInstanceId)}
      <button class="btn btn-sm" data-pja="goto-center" data-id="${r.id}">${icon('folder-kanban', 13)} 打开项目中心</button>
    </div>`;
}

function detailTasks(r) {
  const tasks = r.tasks || [];
  const day = today();
  return `<div class="pjb-detail-actions"><button class="btn btn-sm btn-primary" data-pja="task-add" data-id="${r.id}">${icon('plus', 13)} 新增任务</button>
      <span class="text-3 f12">任务完成度自动参与项目进度计算</span></div>
    ${tasks.length ? `<div class="table-wrap"><table class="data-table pjb-table">
      <thead><tr><th>任务</th><th style="width:80px">负责人</th><th style="width:96px">截止</th><th style="width:60px">优先级</th><th style="width:80px">状态</th></tr></thead>
      <tbody>${tasks.map(t => {
        const late = t.status !== '已完成' && t.due && t.due < day;
        return `<tr class="${late ? 'pjb-late-row' : ''}"><td>${UI.esc(t.name)}${late ? '<span class="tag tag-red" style="margin-left:4px">逾期</span>' : ''}</td>
          <td>${UI.esc(t.owner)}</td><td class="mono ${late ? 'text-red' : 'text-2'}">${t.due || '--'}</td>
          <td>${UI.tag(t.priority, PRIORITY_TAG[t.priority] || 'gray')}</td>
          <td>${UI.tag(t.status, TASK_TAG[t.status] || 'gray')}</td></tr>`;
      }).join('')}</tbody></table></div>` : UI.empty('暂无任务')}`;
}

function detailMilestones(r) {
  const day = today();
  return `<div class="pjb-detail-actions"><button class="btn btn-sm btn-primary" data-pja="ms-add" data-id="${r.id}">${icon('plus', 13)} 新增里程碑</button></div>
    ${(r.milestones || []).length ? `<div class="table-wrap"><table class="data-table pjb-table">
      <thead><tr><th>里程碑</th><th style="width:110px">计划日期</th><th style="width:70px">负责人</th><th style="width:80px">状态</th><th style="width:80px"></th></tr></thead>
      <tbody>${(r.milestones || []).map(m => `<tr class="${m.status !== '已完成' && m.planDate < day ? 'pjb-late-row' : ''}"><td>${UI.esc(m.name)}</td><td class="mono">${m.planDate}</td><td>${UI.esc(m.owner)}</td>
        <td>${UI.tag(m.status, m.status === '已完成' ? 'green' : 'gray')}</td><td>${m.status !== '已完成' ? `<button class="btn btn-xs" data-pja="ms-done" data-id="${r.id}" data-mid="${m.id}">完成</button>` : ''}</td></tr>`).join('')}</tbody></table></div>` : UI.empty('暂无里程碑')}`;
}

function detailTimesheets(r) {
  const list = (r.timesheets || []).slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const hours = list.reduce((s, t) => s + (Number(t.hours) || 0), 0);
  return `<div class="pjb-detail-actions"><button class="btn btn-sm btn-primary" data-pja="ts-add" data-id="${r.id}">${icon('plus', 13)} 登记工时</button>
      <span class="text-3 f12">累计工时 ${hours.toFixed(1)} 小时 · 工时成本 ${fmt(timesheetCost(r))} 元</span></div>
    ${list.length ? `<div class="table-wrap"><table class="data-table pjb-table">
      <thead><tr><th style="width:100px">日期</th><th style="width:90px">登记人</th><th style="width:70px">工时</th><th>工作内容</th></tr></thead>
      <tbody>${list.map(t => `<tr><td class="mono">${t.date}</td><td>${UI.esc(t.user)}</td><td class="mono">${Number(t.hours).toFixed(1)}</td><td>${UI.esc(t.work || '')}</td></tr>`).join('')}</tbody></table></div>` : UI.empty('暂无工时记录')}`;
}

function detailRisks(r) {
  const rows = Biz.all('projectRisks').filter(x => x.projectId === r.id);
  return `<div class="pjb-detail-actions"><button class="btn btn-sm btn-primary" data-pja="risk-add" data-id="${r.id}">${icon('plus', 13)} 新增风险</button>
      <span class="text-3 f12">系统识别风险 ${projectRisks(Biz, r).length} 项</span></div>
    ${rows.length ? `<div class="table-wrap"><table class="data-table pjb-table">
      <thead><tr><th>风险</th><th style="width:60px">等级</th><th style="width:70px">状态</th><th style="width:170px"></th></tr></thead>
      <tbody>${rows.map(x => `<tr><td>${UI.esc(x.title)}</td><td>${UI.tag(x.level, riskLevelType(x.level))}</td><td>${UI.tag(x.status, x.status === '已关闭' ? 'gray' : 'orange')}</td>
        <td>${['待上报', '已驳回'].includes(x.status) ? `<button class="btn btn-xs btn-primary" data-pja="risk-report" data-rid="${x.id}">上报</button>` : ''}${flowBtns(x.instanceId)}</td></tr>`).join('')}</tbody></table></div>` : UI.empty('暂无风险台账')}`;
}

function detailIssues(r) {
  const rows = Biz.all('projectIssues').filter(x => x.projectId === r.id);
  return `<div class="pjb-detail-actions"><button class="btn btn-sm btn-primary" data-pja="issue-add" data-id="${r.id}">${icon('plus', 13)} 新增问题</button></div>
    ${rows.length ? `<div class="table-wrap"><table class="data-table pjb-table">
      <thead><tr><th>问题</th><th style="width:60px">级别</th><th style="width:80px">状态</th><th style="width:190px"></th></tr></thead>
      <tbody>${rows.map(x => `<tr><td>${UI.esc(x.title)}</td><td>${UI.tag(x.level, riskLevelType(x.level))}</td><td>${UI.tag(x.status, issueStatusType(x.status))}</td>
        <td>${!x.escalated && x.status !== '已解决' ? `<button class="btn btn-xs btn-primary" data-pja="issue-escalate" data-iid="${x.id}">升级</button>` : ''}${flowBtns(x.instanceId)}</td></tr>`).join('')}</tbody></table></div>` : UI.empty('暂无问题')}`;
}

function detailWeekly(r) {
  const rows = Biz.all('projectWeekly').filter(x => x.projectId === r.id).sort((a, b) => String(b.week).localeCompare(String(a.week)));
  return `<div class="pjb-detail-actions"><button class="btn btn-sm btn-primary" data-pja="weekly-add" data-id="${r.id}">${icon('plus', 13)} 新建周报</button></div>
    ${rows.length ? `<div class="table-wrap"><table class="data-table pjb-table">
      <thead><tr><th style="width:90px">周次</th><th>本周工作</th><th style="width:90px">状态</th><th style="width:180px"></th></tr></thead>
      <tbody>${rows.map(w => `<tr><td class="mono">${w.week}</td><td><span class="ellipsis" style="display:block;max-width:220px">${UI.esc(w.thisWeek)}</span></td>
        <td>${UI.tag(w.status, weeklyStatusType(w.status))}</td>
        <td>${['待提交', '已退回'].includes(w.status) ? `<button class="btn btn-xs btn-primary" data-pja="weekly-submit" data-wid="${w.id}">提交审核</button>` : ''}${flowBtns(w.instanceId)}</td></tr>`).join('')}</tbody></table></div>` : UI.empty('暂无周报')}`;
}

function detailDocs(r) {
  const rows = Biz.all('projectDocs').filter(x => x.projectId === r.id);
  return `<div class="pjb-detail-actions"><button class="btn btn-sm btn-primary" data-pja="doc-add" data-id="${r.id}">${icon('upload', 13)} 上传文档</button></div>
    ${rows.length ? `<div class="table-wrap"><table class="data-table pjb-table">
      <thead><tr><th>文档</th><th style="width:90px">分类</th><th style="width:90px">状态</th><th style="width:190px"></th></tr></thead>
      <tbody>${rows.map(d => `<tr><td>${UI.esc(d.name)}</td><td>${UI.tag(d.category, 'blue')}</td><td>${UI.tag(d.status, d.status === '已归档' ? 'green' : 'gray')}</td>
        <td>${d.status === '已上传' ? `<button class="btn btn-xs btn-primary" data-pja="doc-archive" data-did="${d.id}">归档</button>` : ''}${flowBtns(d.instanceId)}</td></tr>`).join('')}</tbody></table></div>` : UI.empty('暂无文档')}`;
}

function detailFlow(r) {
  const instances = projectFlowInstances(r);
  const pending = projectPendingTasks(r);
  return `${pending.length ? `<div class="cf-card pjb-pending"><h4 class="cf-section-title">${icon('timer', 14)} 待办审批（${pending.length}）</h4>
      ${pending.map(t => `<div class="pjb-pending-row"><div class="pjb-pending-main"><b>${UI.esc(t.nodeName)}</b><span class="text-3 f12">${UI.esc(t.assignee)} · ${UI.esc(t.title)}</span></div>
        <div class="row-gap"><button class="btn btn-xs btn-primary" data-pja="flow-approve" data-task="${t.id}">同意</button><button class="btn btn-xs btn-danger" data-pja="flow-reject" data-task="${t.id}">驳回</button></div></div>`).join('')}</div>` : ''}
    ${instances.length ? instances.map(inst => `<div class="pjb-flow-item"><div class="pjb-flow-head"><b>${UI.esc(inst.title || inst.flowName)}</b>
        ${UI.tag(inst.status === 'approved' ? '已办结' : inst.status === 'rejected' ? '已驳回' : inst.status === 'withdrawn' ? '已撤回' : '审批中', inst.status === 'approved' ? 'green' : inst.status === 'rejected' ? 'red' : 'blue')}
        <span class="text-3 f12">${fmtDT(inst.startedAt)} · ${UI.esc(inst.initiator)}</span></div>
      <div class="timeline mt8">${(inst.history || []).map((h, i) => `<div class="timeline-item ${i === (inst.history || []).length - 1 ? (inst.status === 'running' ? 'active' : 'done') : 'done'}"><span class="timeline-dot"></span>
        <div class="timeline-title">${UI.esc(h.node)} · ${UI.esc(h.user)} <span class="text-3 f12">${UI.esc(h.action)}</span></div><div class="timeline-meta">${h.time}</div>${h.opinion ? `<div class="timeline-content">${UI.esc(h.opinion)}</div>` : ''}</div>`).join('')}</div></div>`).join('')
    : UI.empty('暂无审批流程')}`;
}

const DETAIL_TABS = [
  { key: 'base', label: '基本信息', render: (r) => detailBase(r) },
  { key: 'task', label: '任务', render: (r) => detailTasks(r) },
  { key: 'milestone', label: '里程碑', render: (r) => detailMilestones(r) },
  { key: 'timesheet', label: '工时', render: (r) => detailTimesheets(r) },
  { key: 'risk', label: '风险', render: (r) => detailRisks(r) },
  { key: 'issue', label: '问题', render: (r) => detailIssues(r) },
  { key: 'weekly', label: '周报', render: (r) => detailWeekly(r) },
  { key: 'doc', label: '文档', render: (r) => detailDocs(r) },
  { key: 'flow', label: '流程', render: (r) => detailFlow(r) }
];

/* ---------------- 详情内操作 ---------------- */
function bindDetailActions(el, r, dctx) {
  const projectId = r.id;
  const getP = () => Biz.get('projects', projectId) || r;
  const refreshDetail = () => {
    const rec = Biz.get('projects', projectId);
    if (!rec) { dctx.close(); return; }
    const active = el.querySelector('.cf-dtab.active');
    const key = active ? active.dataset.bdDtab : 'base';
    const tab = DETAIL_TABS.find(t => t.key === key) || DETAIL_TABS[0];
    const body = el.querySelector('[data-bd-detail-body]');
    if (body) body.innerHTML = tab.render(rec);
    PAGE.helpers.rerender();
  };
  const startFlow = (flowKey, title, related, form) => {
    const inst = Biz.startFlow(flowKey, { title, amount: 0, related, form });
    Biz.notify({ type: '项目', title: `流程已发起：${title}`, detail: inst.flowName, link: '/workflow' });
    Biz.audit('项目看板', `发起流程（${flowKey}）：${title}`);
    return inst;
  };
  const approveFlow = (instId, approve) => {
    const task = pendingFor(instId)[0];
    if (!task) return UI.toast('暂无待办节点', 'warn');
    try {
      if (approve) Biz.approveTask(task.id, '同意（项目看板）');
      else Biz.rejectTask(task.id, '驳回（项目看板）');
      UI.toast(approve ? '审批已通过' : '已驳回');
      refreshDetail();
    } catch (e) { UI.toast(e.message, 'error'); }
  };

  UI.delegate(el, 'click', '[data-pja]', (e, btn) => {
    const act = btn.dataset.pja;
    if (act === 'goto-center') { dctx.close(); navigate('/project/card/' + projectId); return; }
    if (act === 'approve' || act === 'reject') { approveFlow(btn.dataset.inst, act === 'approve'); return; }
    if (act === 'flow-approve' || act === 'flow-reject') {
      try {
        if (act === 'flow-approve') Biz.approveTask(btn.dataset.task, '同意（项目看板）');
        else Biz.rejectTask(btn.dataset.task, '驳回（项目看板）');
        UI.toast(act === 'flow-approve' ? '审批已通过' : '已驳回');
        refreshDetail();
      } catch (err) { UI.toast(err.message, 'error'); }
      return;
    }
    const p = getP();
    if (act === 'plan-submit') {
      if (pendingFor(p.planInstanceId).length) return UI.toast('计划审批进行中', 'warn');
      const inst = startFlow('f051', `项目计划审批：${p.name}`, { entity: 'projects', id: p.id }, { projectId: p.id, planStatus: p.planStatus });
      Biz.update('projects', p.id, { planStatus: '审批中', planInstanceId: inst.id });
      UI.toast('计划审批已发起'); refreshDetail();
    } else if (act === 'task-add') {
      openForm({
        title: '新增任务', fields: [
          { key: 'name', label: '任务名称', required: true, span: 2 },
          { key: 'owner', label: '负责人', type: 'user', required: true, defaultValue: p.manager },
          { key: 'due', label: '截止日期', type: 'date', required: true, defaultValue: plusDays(14) },
          { key: 'priority', label: '优先级', type: 'select', options: ['高', '中', '低'], defaultValue: '中' }
        ], submitText: '创建任务',
        onSubmit(data) {
          if (!data.name) throw new Error('请填写任务名称');
          Biz.update('projects', p.id, { tasks: [...(p.tasks || []), { id: 'tk_' + Date.now().toString(36), name: data.name, owner: data.owner, due: data.due, priority: data.priority, status: '未开始' }] });
          Biz.audit('项目看板', `新增项目任务：${data.name}（${p.code}）`);
          document.querySelectorAll('.modal-mask').forEach(m => m.remove());
          recalcProjectProgress(Biz, Biz.get('projects', p.id)); UI.toast('任务已创建'); refreshDetail();
        }
      });
    } else if (act === 'ms-add') {
      openForm({
        title: '新增里程碑', fields: [
          { key: 'name', label: '里程碑名称', required: true, span: 2 },
          { key: 'planDate', label: '计划日期', type: 'date', required: true, defaultValue: plusDays(20) },
          { key: 'owner', label: '负责人', type: 'user', required: true, defaultValue: p.manager }
        ], submitText: '创建里程碑',
        onSubmit(data) {
          Biz.update('projects', p.id, { milestones: [...(p.milestones || []), { id: 'ms_' + Date.now().toString(36), name: data.name, planDate: data.planDate, owner: data.owner, status: '未开始' }] });
          Biz.audit('项目看板', `新增里程碑：${data.name}`);
          document.querySelectorAll('.modal-mask').forEach(m => m.remove());
          UI.toast('里程碑已创建'); refreshDetail();
        }
      });
    } else if (act === 'ms-done') {
      const list = (p.milestones || []).map(m => m.id === btn.dataset.mid ? { ...m, status: '已完成', doneAt: today() } : m);
      Biz.update('projects', p.id, { milestones: list });
      Biz.audit('项目看板', `完成里程碑（${p.code}）`);
      recalcProjectProgress(Biz, Biz.get('projects', p.id)); UI.toast('里程碑已完成'); refreshDetail();
    } else if (act === 'ts-add') {
      openForm({
        title: '登记工时', fields: [
          { key: 'date', label: '工作日期', type: 'date', required: true, defaultValue: today() },
          { key: 'user', label: '登记人', type: 'user', required: true, defaultValue: Biz.currentUser().name },
          { key: 'hours', label: '工时（小时）', type: 'number', required: true, defaultValue: 8 },
          { key: 'work', label: '工作内容', type: 'textarea', span: 2, defaultValue: '' }
        ], submitText: '提交工时',
        onSubmit(data) {
          const hours = Number(data.hours);
          if (!(hours > 0) || hours > 24) throw new Error('单日工时需在 0~24 小时之间');
          Biz.update('projects', p.id, { timesheets: [{ id: 'ts_' + Date.now().toString(36), date: data.date, user: data.user, hours, work: data.work, rate: 100 }, ...(p.timesheets || [])] });
          Biz.audit('项目看板', `登记工时 ${hours} 小时（${p.code}）`);
          document.querySelectorAll('.modal-mask').forEach(m => m.remove());
          UI.toast('工时已登记'); refreshDetail();
        }
      });
    } else if (act === 'risk-add') {
      openForm({
        title: '新增项目风险', fields: [
          { key: 'title', label: '风险描述', required: true, span: 2 },
          { key: 'level', label: '风险等级', type: 'select', options: RISK_LEVELS, defaultValue: '中' },
          { key: 'probability', label: '发生概率（%）', type: 'number', defaultValue: 50 },
          { key: 'impact', label: '影响维度', type: 'select', options: ['进度', '成本', '范围', '质量', '回款', '资源'], defaultValue: '进度' },
          { key: 'owner', label: '责任人', type: 'user', required: true, defaultValue: Biz.currentUser().name }
        ], submitText: '创建风险',
        onSubmit(data) {
          Biz.create('projectRisks', { projectId: p.id, projectName: p.name, title: data.title, level: data.level, probability: Number(data.probability) || 50, impact: data.impact, owner: data.owner, status: '待上报', createdAt: today(), mitigation: '待制定应对措施' });
          Biz.audit('项目看板', `新增项目风险：${data.title}（${p.code}）`);
          document.querySelectorAll('.modal-mask').forEach(m => m.remove());
          UI.toast('风险已创建'); refreshDetail();
        }
      });
    } else if (act === 'risk-report') {
      const rk = Biz.get('projectRisks', btn.dataset.rid); if (!rk) return;
      const inst = startFlow('f052', `项目风险上报：${rk.title}`, { entity: 'projectRisks', id: rk.id }, { riskId: rk.id, projectId: p.id });
      Biz.update('projectRisks', rk.id, { status: '上报中', instanceId: inst.id });
      UI.toast('风险上报已发起'); refreshDetail();
    } else if (act === 'issue-add') {
      openForm({
        title: '新增项目问题', fields: [
          { key: 'title', label: '问题描述', required: true, span: 2 },
          { key: 'level', label: '问题级别', type: 'select', options: ISSUE_LEVELS, defaultValue: '中' },
          { key: 'owner', label: '负责人', type: 'user', required: true, defaultValue: Biz.currentUser().name },
          { key: 'dueDate', label: '期望解决日期', type: 'date', defaultValue: plusDays(7) }
        ], submitText: '创建问题',
        onSubmit(data) {
          Biz.create('projectIssues', { projectId: p.id, projectName: p.name, title: data.title, level: data.level, owner: data.owner, dueDate: data.dueDate, status: '待处理', createdAt: today() });
          Biz.audit('项目看板', `新增项目问题：${data.title}`);
          document.querySelectorAll('.modal-mask').forEach(m => m.remove());
          UI.toast('问题已创建'); refreshDetail();
        }
      });
    } else if (act === 'issue-escalate') {
      const is = Biz.get('projectIssues', btn.dataset.iid); if (!is) return;
      if (pendingFor(is.instanceId).length) return UI.toast('该问题已有进行中的升级流程', 'warn');
      const inst = startFlow('f053', `项目问题升级：${is.title}`, { entity: 'projectIssues', id: is.id }, { issueId: is.id, projectId: p.id });
      Biz.update('projectIssues', is.id, { status: '处理中', instanceId: inst.id, escalated: true });
      UI.toast('问题升级已发起'); refreshDetail();
    } else if (act === 'weekly-add') {
      openForm({
        title: '新建项目周报', fields: [
          { key: 'week', label: '周次', defaultValue: '2026-W47' },
          { key: 'progress', label: '项目进度（%）', type: 'number', defaultValue: p.progress },
          { key: 'thisWeek', label: '本周工作', type: 'textarea', span: 2, defaultValue: '' },
          { key: 'nextWeek', label: '下周计划', type: 'textarea', span: 2, defaultValue: '' }
        ], submitText: '保存周报',
        onSubmit(data) {
          Biz.create('projectWeekly', { projectId: p.id, projectName: p.name, week: data.week, progress: Number(data.progress) || p.progress, author: Biz.currentUser().name, thisWeek: data.thisWeek, nextWeek: data.nextWeek, status: '待提交', createdAt: today() });
          Biz.audit('项目看板', `新建项目周报 ${data.week}（${p.code}）`);
          document.querySelectorAll('.modal-mask').forEach(m => m.remove());
          UI.toast('周报已创建'); refreshDetail();
        }
      });
    } else if (act === 'weekly-submit') {
      const w = Biz.get('projectWeekly', btn.dataset.wid); if (!w) return;
      if (pendingFor(w.instanceId).length) return UI.toast('该周报已有进行中的审核流程', 'warn');
      const inst = startFlow('f054', `项目周报审核：${w.projectName}（${w.week}）`, { entity: 'projectWeekly', id: w.id }, { weeklyId: w.id });
      Biz.update('projectWeekly', w.id, { status: '审批中', instanceId: inst.id });
      UI.toast('周报已提交审核'); refreshDetail();
    } else if (act === 'doc-add') {
      openForm({
        title: '上传项目文档', fields: [
          { key: 'name', label: '文档名称', required: true, defaultValue: '项目阶段交付物.pdf' },
          { key: 'category', label: '文档分类', type: 'select', options: DOC_CATEGORIES, defaultValue: '过程文档' }
        ], submitText: '上传文档',
        onSubmit(data) {
          Biz.create('projectDocs', { projectId: p.id, projectName: p.name, name: data.name, category: data.category, uploader: Biz.currentUser().name, size: '1.2 MB', uploadDate: today(), downloads: 0, status: '已上传' });
          Biz.audit('项目看板', `上传项目文档：${data.name}`);
          document.querySelectorAll('.modal-mask').forEach(m => m.remove());
          UI.toast('文档已上传'); refreshDetail();
        }
      });
    } else if (act === 'doc-archive') {
      const d = Biz.get('projectDocs', btn.dataset.did); if (!d) return;
      if (pendingFor(d.instanceId).length) return UI.toast('该文档已在归档审批中', 'warn');
      const inst = startFlow('f055', `项目文档归档：${d.name}`, { entity: 'projectDocs', id: d.id }, { docId: d.id });
      Biz.update('projectDocs', d.id, { status: '归档审批中', instanceId: inst.id });
      UI.toast('归档审批已发起'); refreshDetail();
    }
  });
}

/* ---------------- 新建项目 ---------------- */
function openCreateProject() {
  openForm({
    title: '新建项目', fields: [
      { key: 'name', label: '项目名称', required: true, span: 2 },
      { key: 'customerId', label: '客户名称', type: 'relation', relation: 'customers', required: true },
      { key: 'manager', label: '项目经理', type: 'user', required: true, defaultValue: Biz.currentUser().name },
      { key: 'amount', label: '项目金额（元）', type: 'money', required: true },
      { key: 'type', label: '项目类型', type: 'select', options: ['智慧工地', 'BIM协同', '装配式建筑', '数字供应链', '项目指挥', '智慧运维', '人力资源', '数字化项目'], defaultValue: '数字化项目' },
      { key: 'start', label: '计划开始', type: 'date', required: true, defaultValue: today() },
      { key: 'end', label: '计划结束', type: 'date', required: true, defaultValue: plusDays(180) },
      { key: 'budget', label: '项目预算（元）', type: 'money' },
      { key: 'remark', label: '项目说明', type: 'textarea', span: 2, defaultValue: '项目范围覆盖需求调研、方案设计、开发配置、上线试运行与验收交付。' }
    ], submitText: '创建项目',
    onSubmit(data) {
      const customer = Biz.get('customers', data.customerId);
      if (!customer) throw new Error('请选择客户');
      if (!(Number(data.amount) > 0)) throw new Error('项目金额必须大于 0');
      if (data.start && data.end && data.end < data.start) throw new Error('计划结束日期不能早于开始日期');
      const amount = Number(data.amount);
      const row = Biz.create('projects', {
        code: Biz.nextCode('PRJ', 'project'), name: String(data.name).trim(), customerId: customer.id, customer: customer.name,
        amount, progress: 0, received: 0, receivedRate: 0, stage: '项目立项', status: '草稿', manager: data.manager,
        start: data.start, end: data.end, type: data.type, risk: false, members: [data.manager],
        budget: Number(data.budget) || Math.round(amount * 0.65), baseCost: 0,
        milestones: ['需求调研', '方案设计', '开发配置', '上线试运行', '验收交付'].map((m, i) => ({ id: 'ms_' + Date.now().toString(36) + i, name: m, planDate: plusDays(20 + i * 30), status: '未开始', owner: data.manager })),
        tasks: [
          { id: 'tk_' + Date.now().toString(36) + '1', name: '完成需求调研报告', status: '未开始', owner: data.manager, due: plusDays(14), priority: '高' },
          { id: 'tk_' + Date.now().toString(36) + '2', name: '输出总体方案设计', status: '未开始', owner: data.manager, due: plusDays(35), priority: '高' },
          { id: 'tk_' + Date.now().toString(36) + '3', name: '核心流程配置', status: '未开始', owner: data.manager, due: plusDays(70), priority: '中' }
        ],
        timesheets: [], changes: [], acceptance: { status: '待验收', date: null, files: [] },
        owner: data.manager, planStatus: '待审批', planApproved: false, remark: data.remark
      });
      Biz.notify({ type: '项目', title: `项目已创建：${row.name}`, detail: `项目编号 ${row.code}，可提交计划审批`, link: '/boards/project' });
      Biz.audit('项目看板', `新建项目 ${row.code}，金额 ${fmt(row.amount)} 元`);
      document.querySelectorAll('.modal-mask').forEach(m => m.remove());
      UI.toast('项目已创建');
      PAGE.helpers.rerender();
      navigate('/project/card/' + row.id);
    }
  });
}

/* ---------------- 页面 ---------------- */
const PAGE = boardPage({
  key: 'project', title: '项目看板', subtitle: '阶段看板 · 甘特计划 · 里程碑 · 风险问题 · 周报文档 · 成员负荷，项目经营一屏掌控',
  perm: 'project', entity: 'projects', groupBy: 'stage',
  defaultTab: 'overview', detailWidth: 760,
  filters: [
    { key: 'stage', label: '项目阶段', options: PROJECT_STAGES },
    { key: 'status', label: '项目状态', options: ['草稿', '立项审批中', '进行中', '验收审批中', '已结项', '已移交', '已终止'] },
    { key: 'manager', label: '项目经理', options: () => [...new Set(Biz.all('projects').map(p => p.manager))] }
  ],
  kpis: [
    { label: '项目总数', calc: (b, rows) => rows.length, unit: '个', icon: 'folder-kanban', sub: '全部在管项目' },
    { label: '进行中项目', calc: (b, rows) => rows.filter(p => ['进行中', '立项审批中', '验收审批中'].includes(p.status)).length, unit: '个', icon: 'activity', sub: '含立项与验收审批中' },
    { label: '延期项目', calc: (b, rows) => rows.filter(isDelayed).length, unit: '个', icon: 'alarm-clock', color: 'danger', sub: '任务/里程碑逾期或超期未结' },
    { label: '风险项目', calc: (b, rows) => rows.filter(p => riskCount(p) > 0).length, unit: '个', icon: 'triangle-alert', color: 'danger', sub: '含系统识别与台账风险' },
    { label: '合同总额', calc: (b, rows) => (rows.reduce((s, p) => s + (Number(p.amount) || 0), 0) / 10000).toFixed(1), unit: '万元', icon: 'wallet', sub: '项目合同金额合计' },
    { label: '累计回款', calc: (b, rows) => (rows.reduce((s, p) => s + projectReceived(Biz, p), 0) / 10000).toFixed(1), unit: '万元', icon: 'coins', sub: '按关联合同实时汇总' },
    { label: '累计成本', calc: (b, rows) => (rows.reduce((s, p) => s + projectCost(Biz, p), 0) / 10000).toFixed(1), unit: '万元', icon: 'banknote', sub: '含基线成本与工时成本' },
    { label: '项目毛利', calc: (b, rows) => ((rows.reduce((s, p) => s + projectReceived(Biz, p), 0) - rows.reduce((s, p) => s + projectCost(Biz, p), 0)) / 10000).toFixed(1), unit: '万元', icon: 'trending-up', color: 'green', sub: '回款 − 成本（实时）' }
  ],
  tabs: [
    { key: 'overview', label: '全部项目', render: () => overviewHTML(), bind: (wrap, ctx) => bindOverview(wrap, ctx) },
    { key: 'stage', label: '阶段看板', render: () => stageBoardHTML(), bind: (wrap, ctx) => bindStageBoard(wrap, ctx) },
    { key: 'gantt', label: '甘特计划', render: () => ganttHTML(), bind: (wrap, ctx) => bindGantt(wrap, ctx) },
    { key: 'milestone', label: '里程碑', render: () => milestoneHTML(), bind: (wrap, ctx) => bindMilestone(wrap, ctx) },
    { key: 'risk', label: '风险台账', render: () => riskHTML(), bind: (wrap, ctx) => bindRisk(wrap, ctx) },
    { key: 'issue', label: '问题清单', render: () => issueHTML(), bind: (wrap, ctx) => bindIssue(wrap, ctx) },
    { key: 'weekly', label: '项目周报', render: () => weeklyHTML(), bind: (wrap, ctx) => bindWeekly(wrap, ctx) },
    { key: 'doc', label: '项目文档', render: () => docHTML(), bind: (wrap, ctx) => bindDoc(wrap, ctx) },
    { key: 'member', label: '成员负荷', render: () => memberHTML(), bind: (wrap) => bindMember(wrap) }
  ],
  detailTabs: DETAIL_TABS,
  bindDetail: (el, r, ctx) => bindDetailActions(el, r, ctx),
  actions: [
    { label: '新建项目', icon: 'plus', primary: true, onClick: () => openCreateProject() },
    { label: '项目中心', icon: 'folder-kanban', onClick: () => navigate('/projects') }
  ],
  charts: [
    { title: '项目阶段金额分布（万元）', option: (b, rows) => optRank(PROJECT_STAGES.map(st => ({ name: st, value: +((rows.filter(p => p.stage === st).reduce((s, p) => s + (Number(p.amount) || 0), 0)) / 10000).toFixed(1) })).filter(x => x.value > 0)) },
    { title: '风险等级分布', option: () => optDonut(RISK_LEVELS.map(l => ({ name: l + '风险', value: Biz.all('projectRisks').filter(r => r.level === l).length })).filter(x => x.value > 0)) }
  ]
});

export default PAGE;
