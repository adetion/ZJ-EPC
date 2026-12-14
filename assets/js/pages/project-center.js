/* ============================================================
   中建数智平台 · 项目中心（项目全生命周期管理）
   立项(f007) → 任务/里程碑/工时 → 变更(f008) → 验收(f008) → 结项 → 移交
   数据与流程全部通过业务中台 Biz，操作写入通知与审计
   ============================================================ */
import { icon } from '../core/icons.js';
import * as UI from '../core/ui.js';
import { Biz } from '../core/biz.js';
import { navigate } from '../core/router.js';
import { openForm } from '../core/crud.js';
import {
  register as registerProjectDomain, projectStatusType, PROJECT_STAGES, PROJECT_STATUSES, TASK_STATUSES, PRIORITIES,
  projectReceived, projectReceivedRate, projectCost, projectBudget, budgetUsage, timesheetCost,
  overdueTasks, overdueMilestones, projectRisks, recalcProjectProgress, projectFlowInstances,
  projectPendingTasks, linkedContracts, money as fmt, today, plusDays
} from '../modules/project.js';

const S = { q: '', stage: '', status: '', manager: '', due: '', page: 1, pageSize: 10, view: 'list', tab: 'overview', detailId: null, lastCreated: null };

/* ISO 时间安全格式化（避免 UI.fmtDate 对 ISO 串解析失败） */
const fmtDT = (v) => {
  if (!v) return '--';
  const s = String(v);
  if (/^\d{4}-\d{2}-\d{2}T/.test(s)) return s.slice(0, 16).replace('T', ' ');
  return s;
};


const TABS = [
  { key: 'overview', label: '概览' },
  { key: 'task', label: '任务' },
  { key: 'milestone', label: '里程碑' },
  { key: 'timesheet', label: '工时' },
  { key: 'change', label: '变更' },
  { key: 'acceptance', label: '验收' },
  { key: 'member', label: '成员' },
  { key: 'timeline', label: '项目动态' },
  { key: 'flow', label: '审批轨迹' }
];

/* ---------------- 查询 ---------------- */
function queryProjects() {
  const kw = S.q.trim().toLowerCase();
  let rows = Biz.all('projects').filter(p => {
    if (S.stage && p.stage !== S.stage) return false;
    if (S.status && p.status !== S.status) return false;
    if (S.manager && p.manager !== S.manager) return false;
    if (S.due === 'overdue' && !overdueTasks(p).length && !overdueMilestones(p).length) return false;
    if (S.due === 'risk' && !projectRisks(Biz, p).length) return false;
    if (kw && ![p.name, p.code, p.customer, p.manager, p.type].some(v => String(v || '').toLowerCase().includes(kw))) return false;
    return true;
  });
  rows.sort((a, b) => String(b.updatedAt || b.start).localeCompare(String(a.updatedAt || a.start)));
  const total = rows.length;
  const maxPage = Math.max(1, Math.ceil(total / S.pageSize));
  if (S.page > maxPage) S.page = maxPage;
  const start = (S.page - 1) * S.pageSize;
  return { rows: rows.slice(start, start + S.pageSize), total };
}

function listStats() {
  const rows = Biz.all('projects');
  const amount = rows.reduce((s, p) => s + (Number(p.amount) || 0), 0);
  const received = rows.reduce((s, p) => s + projectReceived(Biz, p), 0);
  const running = rows.filter(p => ['进行中', '立项审批中', '验收审批中'].includes(p.status)).length;
  const done = rows.filter(p => ['已结项', '已移交'].includes(p.status)).length;
  const avg = rows.length ? Math.round(rows.reduce((s, p) => s + (Number(p.progress) || 0), 0) / rows.length) : 0;
  const overdue = rows.reduce((s, p) => s + overdueTasks(p).length, 0);
  const risk = rows.filter(p => projectRisks(Biz, p).length).length;
  return { total: rows.length, amount, received, running, done, avg, overdue, risk, rate: amount ? (received / amount * 100).toFixed(1) : '0.0' };
}

/* ---------------- 列表 / 看板 ---------------- */
function tableRegionHTML() {
  const { rows, total } = queryProjects();
  const body = rows.length ? rows.map(p => {
    const rate = projectReceivedRate(Biz, p);
    const usage = budgetUsage(Biz, p);
    const late = overdueTasks(p).length;
    return `<tr data-pc-row="${p.id}" style="cursor:pointer">
      <td class="mono text-2">${p.code}</td>
      <td><span class="ellipsis" style="display:block;max-width:250px" title="${UI.esc(p.name)}">${UI.esc(p.name)}</span></td>
      <td><span class="ellipsis" style="display:block;max-width:170px">${UI.esc(p.customer)}</span></td>
      <td>${UI.avatar(p.manager, 'sm', 'mr6')}${UI.esc(p.manager)}</td>
      <td>${UI.tag(p.stage, 'blue')}</td>
      <td><div class="pc-progress">${UI.progress(p.progress, p.progress >= 80 ? 'green' : '')}<span>${p.progress}%</span></div></td>
      <td><div class="pc-progress">${UI.progress(rate, rate >= 60 ? 'green' : 'orange')}<span>${rate}%</span></div></td>
      <td><div class="pc-progress">${UI.progress(Math.min(100, usage), usage > 90 ? 'red' : usage > 70 ? 'orange' : '')}<span>${usage}%</span></div></td>
      <td>${UI.tag(p.status, projectStatusType(p.status))}${late ? `<span class="tag tag-red" style="margin-left:4px">逾期${late}</span>` : ''}</td>
      <td class="pc-row-actions">
        <button class="btn btn-xs" data-pc-act="view" data-id="${p.id}">详情</button>
        ${p.status === '草稿' ? `<button class="btn btn-xs btn-primary" data-pc-act="submit" data-id="${p.id}">提交立项</button>` : ''}
        ${['已结项'].includes(p.status) ? `<button class="btn btn-xs" data-pc-act="transfer" data-id="${p.id}">移交</button>` : ''}
      </td>
    </tr>`;
  }).join('') : `<tr><td colspan="10"><div class="table-empty">${icon('inbox', 32)}<div>没有符合条件的项目</div></div></td></tr>`;
  return `<div class="table-wrap"><table class="data-table pc-table">
    <colgroup><col style="width:150px"><col><col style="width:170px"><col style="width:110px"><col style="width:90px"><col style="width:132px"><col style="width:132px"><col style="width:132px"><col style="width:126px"><col style="width:150px"></colgroup>
    <thead><tr><th>项目编号</th><th>项目名称</th><th>客户名称</th><th>项目经理</th><th>阶段</th><th>进度</th><th>回款率</th><th>预算执行</th><th>状态</th><th>操作</th></tr></thead>
    <tbody>${body}</tbody></table></div>
    <div class="table-footer"><span class="table-tip">共 ${total} 个项目 · 本页 ${rows.length} 个</span><div class="spacer"></div>${UI.pager(total, S.page, S.pageSize)}</div>`;
}

function boardRegionHTML() {
  const all = Biz.all('projects').filter(p => {
    if (S.stage && p.stage !== S.stage) return false;
    if (S.status && p.status !== S.status) return false;
    if (S.manager && p.manager !== S.manager) return false;
    const kw = S.q.trim().toLowerCase();
    if (kw && ![p.name, p.code, p.customer, p.manager].some(v => String(v || '').toLowerCase().includes(kw))) return false;
    return true;
  });
  return `<div class="pc-board">${PROJECT_STAGES.map(stage => {
    const rows = all.filter(p => p.stage === stage);
    const sum = rows.reduce((s, p) => s + (Number(p.amount) || 0), 0);
    return `<div class="pc-board-col">
      <div class="pc-board-head"><span>${stage}</span><span class="pc-board-count">${rows.length}</span></div>
      <div class="pc-board-sub">合同额 ${(sum / 10000).toFixed(1)} 万元</div>
      <div class="pc-board-body">
        ${rows.map(p => {
          const late = overdueTasks(p).length;
          const risks = projectRisks(Biz, p).length;
          return `<div class="pc-card" data-pc-row="${p.id}">
            <div class="pc-card-name">${UI.esc(p.name)}</div>
            <div class="pc-card-meta">${UI.esc(p.customer)}</div>
            <div class="pc-card-progress">${UI.progress(p.progress, p.progress >= 80 ? 'green' : '')}<span>${p.progress}%</span></div>
            <div class="pc-card-foot">
              <span class="pc-card-manager">${UI.avatar(p.manager, 'sm')}${UI.esc(p.manager)}</span>
              <span class="mono text-3">${(Number(p.amount) / 10000).toFixed(1)} 万</span>
            </div>
            <div class="pc-card-tags">${UI.tag(p.status, projectStatusType(p.status))}${late ? `<span class="tag tag-red">逾期任务 ${late}</span>` : ''}${risks ? `<span class="tag tag-orange">风险 ${risks}</span>` : ''}</div>
          </div>`;
        }).join('') || `<div class="pc-board-empty">暂无项目</div>`}
      </div>
    </div>`;
  }).join('')}</div>`;
}

function renderList(ctx) {
  registerProjectDomain(Biz);
  const s = listStats();
  const managers = [...new Set(Biz.all('projects').map(p => p.manager))];
  return `<div class="page pc-page">
    <div class="page-head">
      <div>
        <div class="page-title">项目中心</div>
        <div class="page-desc">立项审批 · 计划排期 · 任务里程碑 · 工时成本 · 变更验收 · 结项移交，项目全过程数字化管控</div>
      </div>
      <div class="spacer"></div>
      <div class="segmented sm">
        <span class="seg-item ${S.view === 'list' ? 'active' : ''}" data-pc-view="list">${icon('rows-3', 13)} 列表</span>
        <span class="seg-item ${S.view === 'board' ? 'active' : ''}" data-pc-view="board">${icon('columns-3', 13)} 看板</span>
      </div>
      <button class="btn" data-pc-act="export">${icon('download', 14)} 导出</button>
      <button class="btn" data-pc-act="goto-portal">${icon('folder-kanban', 14)} 项目门户</button>
      <button class="btn btn-primary" data-pc-act="create">${icon('plus', 14)} 新建项目</button>
    </div>

    <div class="cf-stats pc-stats">
      ${[
        { label: '项目总数', value: s.total, unit: '个', icon: 'folder-kanban', sub: `进行中 ${s.running} 个` },
        { label: '项目总金额', value: fmt(s.amount / 10000), unit: '万元', icon: 'wallet', sub: '在管项目合同金额' },
        { label: '已回款', value: fmt(s.received / 10000), unit: '万元', icon: 'coins', sub: `整体回款率 ${s.rate}%` },
        { label: '平均进度', value: s.avg, unit: '%', icon: 'gauge', sub: `已结项 ${s.done} 个` },
        { label: '逾期任务', value: s.overdue, unit: '项', icon: 'alarm-clock', sub: '按任务截止日实时计算' },
        { label: '风险项目', value: s.risk, unit: '个', icon: 'triangle-alert', sub: '逾期/回款/预算综合预警' }
      ].map(it => `<div class="cf-stat ${it.label === '风险项目' ? 'danger' : ''}">
        <div class="cf-stat-label">${icon(it.icon, 14)} ${it.label}</div>
        <div class="cf-stat-value">${it.value}<span>${it.unit}</span></div>
        <div class="cf-stat-sub">${it.sub}</div>
      </div>`).join('')}
    </div>

    <div class="card cf-filter-card"><div class="filter-bar">
      <div class="search-box">${icon('search', 14)}<input data-pc-q placeholder="搜索项目名称 / 编号 / 客户 / 经理" value="${UI.esc(S.q)}"></div>
      <select class="select" data-pc-filter="stage" style="width:140px"><option value="">全部阶段</option>${PROJECT_STAGES.map(t => `<option value="${t}" ${S.stage === t ? 'selected' : ''}>${t}</option>`).join('')}</select>
      <select class="select" data-pc-filter="status" style="width:140px"><option value="">全部状态</option>${PROJECT_STATUSES.map(t => `<option value="${t}" ${S.status === t ? 'selected' : ''}>${t}</option>`).join('')}</select>
      <select class="select" data-pc-filter="manager" style="width:140px"><option value="">全部项目经理</option>${managers.map(m => `<option value="${m}" ${S.manager === m ? 'selected' : ''}>${m}</option>`).join('')}</select>
      <select class="select" data-pc-filter="due" style="width:150px"><option value="">全部项目</option><option value="overdue" ${S.due === 'overdue' ? 'selected' : ''}>存在逾期任务</option><option value="risk" ${S.due === 'risk' ? 'selected' : ''}>存在风险预警</option></select>
      <button class="btn btn-sm" data-pc-act="reset">${icon('refresh-cw', 13)} 重置</button>
    </div></div>

    <div id="pcRegion">${S.view === 'board' ? boardRegionHTML() : `<div class="card">${tableRegionHTML()}</div>`}</div>
  </div>`;
}

/* ---------------- 详情片段 ---------------- */
function kpi(label, value, unit, iconName, extra = '') {
  return `<div class="cf-stat"><div class="cf-stat-label">${icon(iconName, 14)} ${label}</div><div class="cf-stat-value">${value}<span>${unit}</span></div>${extra ? `<div class="cf-stat-sub">${extra}</div>` : ''}</div>`;
}

function overviewTab(p) {
  const rate = projectReceivedRate(Biz, p);
  const usage = budgetUsage(Biz, p);
  const contracts = linkedContracts(Biz, p);
  const risks = projectRisks(Biz, p);
  const tasks = p.tasks || [];
  const tDone = tasks.filter(t => t.status === '已完成').length;
  const ms = p.milestones || [];
  const mDone = ms.filter(m => m.status === '已完成').length;
  return `<div class="pc-grid2">
    <div class="cf-card">
      <h4 class="cf-section-title">${icon('folder-kanban', 14)} 基础信息</h4>
      <div class="detail-list">
        ${[
          ['项目编号', `<span class="mono">${p.code}</span>`],
          ['项目名称', UI.esc(p.name)],
          ['客户名称', `<span class="link-btn" data-pc-act="goto-customer" data-id="${p.customerId}">${UI.esc(p.customer)}</span>`],
          ['项目经理', `${UI.avatar(p.manager, 'sm', 'mr6')}${UI.esc(p.manager)}`],
          ['项目类型', UI.tag(p.type || '数字化项目', 'blue')],
          ['项目阶段', UI.tag(p.stage, 'blue')],
          ['项目状态', UI.tag(p.status, projectStatusType(p.status))],
          ['项目金额', `<b class="mono">${fmt(p.amount)} 元</b>`],
          ['项目预算', `<span class="mono">${fmt(projectBudget(p))} 元</span>`],
          ['计划周期', `<span class="mono">${p.start || '--'} 至 ${p.end || '--'}</span>`],
          ['验收状态', UI.tag((p.acceptance && p.acceptance.status) || '待验收', (p.acceptance && p.acceptance.status) === '已验收' ? 'green' : (p.acceptance && p.acceptance.status) === '验收驳回' ? 'red' : 'gray')],
          ['备注', UI.esc(p.remark || '--')]
        ].map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${v}</b></div>`).join('')}
      </div>
    </div>
    <div class="cf-card">
      <h4 class="cf-section-title">${icon('gauge', 14)} 进度与成本</h4>
      <div class="bc-metric"><span>项目进度</span>${UI.progressRow(p.progress, p.progress >= 80 ? 'green' : '')}</div>
      <div class="bc-metric"><span>任务完成</span>${UI.progressRow(tasks.length ? Math.round(tDone / tasks.length * 100) : 0, 'green')}</div>
      <div class="bc-metric"><span>里程碑完成</span>${UI.progressRow(ms.length ? Math.round(mDone / ms.length * 100) : 0, 'green')}</div>
      <div class="bc-metric"><span>预算执行</span>${UI.progressRow(Math.min(100, usage), usage > 90 ? 'red' : usage > 70 ? 'orange' : '')}</div>
      <div class="bc-mini-grid">
        <div><label>已回款</label><b class="mono text-green">${fmt(projectReceived(Biz, p))}</b></div>
        <div><label>回款率</label><b class="mono">${rate}%</b></div>
        <div><label>累计成本</label><b class="mono text-gold">${fmt(projectCost(Biz, p))}</b></div>
        <div><label>累计工时</label><b class="mono">${((p.timesheets || []).reduce((s, t) => s + (Number(t.hours) || 0), 0)).toFixed(1)} 小时</b></div>
      </div>
      <h4 class="cf-section-title" style="margin-top:16px">${icon('file-pen-line', 14)} 关联合同</h4>
      ${contracts.length ? contracts.map(c => `<div class="bc-flow-line"><span class="link-btn" data-pc-act="goto-contract" data-id="${c.id}">${UI.esc(c.name)}</span>${UI.tag(c.status, c.status === '执行中' ? 'green' : 'blue')}<span class="mono text-3 f12">${fmt(c.received)} / ${fmt(c.amount)}</span></div>`).join('')
      : `<div class="text-3 f12">暂未关联合同${p.status === '草稿' ? '，可在编辑中关联' : ''}</div>`}
      <h4 class="cf-section-title" style="margin-top:16px">${icon('triangle-alert', 14)} 风险预警</h4>
      ${risks.length ? risks.map(r => `<div class="pc-risk-item"><span class="tag ${r.level === '高风险' ? 'tag-red' : 'tag-orange'}">${r.level}</span><span class="ellipsis" style="flex:1">${UI.esc(r.text)}</span></div>`).join('')
      : `<div class="text-3 f12">当前项目执行正常，暂无风险预警</div>`}
    </div>
  </div>`;
}

function taskTab(p) {
  const tasks = p.tasks || [];
  const lateIds = new Set(overdueTasks(p).map(t => t.id));
  return `<div class="row-gap" style="margin-bottom:12px">
      <button class="btn btn-sm btn-primary" data-pc-act="task-add" data-id="${p.id}">${icon('plus', 13)} 新增任务</button>
      <span class="text-3 f12">任务截止日期早于今天且未完成时自动标红并计入逾期预警</span>
    </div>
    ${tasks.length ? `<div class="table-wrap"><table class="data-table pc-table">
      <thead><tr><th>任务名称</th><th style="width:110px">负责人</th><th style="width:120px">截止日期</th><th style="width:80px">优先级</th><th style="width:90px">状态</th><th style="width:230px">操作</th></tr></thead>
      <tbody>${tasks.map(t => `<tr class="${lateIds.has(t.id) ? 'pc-overdue-row' : ''}">
        <td>${UI.esc(t.name)}${lateIds.has(t.id) ? '<span class="tag tag-red" style="margin-left:6px">逾期</span>' : ''}</td>
        <td>${UI.avatar(t.owner, 'sm', 'mr6')}${UI.esc(t.owner)}</td>
        <td class="mono ${lateIds.has(t.id) ? 'text-red' : 'text-2'}">${t.due || '--'}</td>
        <td>${UI.tag(t.priority, t.priority === '高' ? 'red' : t.priority === '中' ? 'orange' : 'gray')}</td>
        <td>${UI.tag(t.status, t.status === '已完成' ? 'green' : t.status === '进行中' ? 'blue' : 'gray')}</td>
        <td>
          ${t.status !== '已完成' ? `<button class="btn btn-xs" data-pc-act="task-status" data-id="${p.id}" data-tid="${t.id}" data-status="${t.status === '未开始' ? '进行中' : '已完成'}">${t.status === '未开始' ? '开始' : '完成'}</button>` : ''}
          <button class="btn btn-xs" data-pc-act="task-edit" data-id="${p.id}" data-tid="${t.id}">编辑</button>
          <button class="btn btn-xs" data-pc-act="task-del" data-id="${p.id}" data-tid="${t.id}">删除</button>
        </td></tr>`).join('')}</tbody></table></div>`
    : `<div class="empty-state"><div class="empty-title">暂无任务</div><div class="empty-desc">新增任务后可推进项目进度</div></div>`}`;
}

function milestoneTab(p) {
  const ms = p.milestones || [];
  const lateIds = new Set(overdueMilestones(p).map(m => m.id));
  return `<div class="row-gap" style="margin-bottom:12px">
      <button class="btn btn-sm btn-primary" data-pc-act="ms-add" data-id="${p.id}">${icon('plus', 13)} 新增里程碑</button>
      <span class="text-3 f12">里程碑完成情况参与项目进度自动计算</span>
    </div>
    ${ms.length ? `<div class="table-wrap"><table class="data-table pc-table">
      <thead><tr><th>里程碑名称</th><th style="width:130px">计划日期</th><th style="width:110px">负责人</th><th style="width:100px">状态</th><th style="width:230px">操作</th></tr></thead>
      <tbody>${ms.map(m => `<tr class="${lateIds.has(m.id) ? 'pc-overdue-row' : ''}">
        <td>${UI.esc(m.name)}${lateIds.has(m.id) ? '<span class="tag tag-red" style="margin-left:6px">延期</span>' : ''}</td>
        <td class="mono ${lateIds.has(m.id) ? 'text-red' : 'text-2'}">${m.planDate || '--'}</td>
        <td>${UI.esc(m.owner)}</td>
        <td>${UI.tag(m.status, m.status === '已完成' ? 'green' : m.status === '进行中' ? 'blue' : 'gray')}</td>
        <td>
          ${m.status !== '已完成' ? `<button class="btn btn-xs" data-pc-act="ms-done" data-id="${p.id}" data-mid="${m.id}">标记完成</button>` : ''}
          <button class="btn btn-xs" data-pc-act="ms-edit" data-id="${p.id}" data-mid="${m.id}">编辑</button>
          <button class="btn btn-xs" data-pc-act="ms-del" data-id="${p.id}" data-mid="${m.id}">删除</button>
        </td></tr>`).join('')}</tbody></table></div>`
    : `<div class="empty-state"><div class="empty-title">暂无里程碑</div><div class="empty-desc">新增里程碑后可跟踪关键交付节点</div></div>`}`;
}

function timesheetTab(p) {
  const list = (p.timesheets || []).slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const hours = list.reduce((s, t) => s + (Number(t.hours) || 0), 0);
  const cost = timesheetCost(p);
  return `<div class="bc-plan-summary">
      <div class="bc-mini-grid">
        <div><label>累计工时</label><b class="mono">${hours.toFixed(1)}</b></div>
        <div><label>工时成本</label><b class="mono text-gold">${fmt(cost)}</b></div>
        <div><label>人均单价</label><b class="mono">100 元/时</b></div>
        <div><label>预算执行</label><b class="mono">${budgetUsage(Biz, p)}%</b></div>
      </div>
      <div class="row-gap" style="margin:12px 0"><button class="btn btn-sm btn-primary" data-pc-act="ts-add" data-id="${p.id}">${icon('plus', 13)} 登记工时</button>
        <span class="text-3 f12">登记工时自动汇总项目成本并计入预算执行率</span></div>
    </div>
    ${list.length ? `<div class="table-wrap"><table class="data-table pc-table">
      <thead><tr><th style="width:120px">日期</th><th style="width:120px">登记人</th><th style="width:90px">工时（小时）</th><th style="width:110px">工时成本（元）</th><th>工作内容</th><th style="width:80px">操作</th></tr></thead>
      <tbody>${list.map(t => `<tr><td class="mono text-2">${t.date}</td><td>${UI.avatar(t.user, 'sm', 'mr6')}${UI.esc(t.user)}</td><td class="cell-money">${Number(t.hours).toFixed(1)}</td><td class="cell-money">${fmt((Number(t.hours) || 0) * (Number(t.rate) || 100))}</td><td>${UI.esc(t.work || '--')}</td><td><button class="btn btn-xs" data-pc-act="ts-del" data-id="${p.id}" data-tsid="${t.id}">删除</button></td></tr>`).join('')}</tbody></table></div>`
    : `<div class="empty-state"><div class="empty-title">暂无工时记录</div><div class="empty-desc">登记工时可核算项目人力成本</div></div>`}`;
}

function changeTab(p) {
  const rows = p.changes || [];
  return `<div class="row-gap" style="margin-bottom:12px">
      <button class="btn btn-sm btn-primary" data-pc-act="change" data-id="${p.id}">${icon('git-branch', 13)} 申请项目变更（f008）</button>
      <span class="text-3 f12">变更审批通过后自动生效并回写项目范围/工期/金额</span>
    </div>
    ${rows.length ? `<div class="table-wrap"><table class="data-table pc-table">
      <thead><tr><th>变更主题</th><th style="width:100px">变更类型</th><th style="width:110px">影响工期</th><th style="width:130px">变更金额（元）</th><th>变更原因</th><th style="width:100px">状态</th></tr></thead>
      <tbody>${rows.map(ch => `<tr><td>${UI.esc(ch.title || '项目变更')}</td><td>${UI.esc(ch.type || '范围变更')}</td><td class="mono">${ch.impactDays ? ch.impactDays + ' 天' : '--'}</td><td class="cell-money">${fmt(ch.amount || 0)}</td><td><span class="ellipsis" style="display:block;max-width:280px" title="${UI.esc(ch.reason || '')}">${UI.esc(ch.reason || '--')}</span></td><td>${UI.tag(ch.status || '审批中', ch.status === '已生效' ? 'green' : ch.status === '已驳回' ? 'red' : 'blue')}</td></tr>`).join('')}</tbody></table></div>`
    : `<div class="empty-state"><div class="empty-title">暂无变更记录</div><div class="empty-desc">项目变更保留审批与生效记录</div></div>`}`;
}

function acceptanceTab(p) {
  const acc = p.acceptance || { status: '待验收' };
  const pending = projectPendingTasks(p);
  const insts = projectFlowInstances(p).filter(i => i.form && i.form.kind === 'acceptance');
  return `<div class="pc-grid2">
    <div class="cf-card">
      <h4 class="cf-section-title">${icon('check-circle', 14)} 验收信息</h4>
      <div class="detail-list">
        <div class="detail-row"><span>验收状态</span><b>${UI.tag(acc.status || '待验收', acc.status === '已验收' ? 'green' : acc.status === '验收驳回' ? 'red' : acc.status === '验收审批中' ? 'orange' : 'gray')}</b></div>
        <div class="detail-row"><span>项目进度</span><b class="mono">${p.progress}%</b></div>
        <div class="detail-row"><span>项目状态</span><b>${UI.tag(p.status, projectStatusType(p.status))}</b></div>
        <div class="detail-row"><span>验收日期</span><b class="mono">${acc.date || '--'}</b></div>
        <div class="detail-row"><span>验收材料</span><b>${(acc.files || []).length ? acc.files.map(f => `<span class="tag tag-blue">${UI.esc(f)}</span>`).join(' ') : '--'}</b></div>
      </div>
      ${['进行中', '验收审批中'].includes(p.status) ? `<div class="mt12"><button class="btn btn-sm btn-primary" data-pc-act="accept-submit" data-id="${p.id}" ${pending.length ? 'disabled' : ''}>${icon('send', 13)} 提交验收（f008）</button>
        <span class="text-3 f12" style="margin-left:8px">提交后进入验收审批，通过自动结项并置进度 100%</span></div>` : ''}
      ${p.status === '已结项' ? `<div class="mt12"><button class="btn btn-sm" data-pc-act="transfer" data-id="${p.id}">${icon('handshake', 13)} 发起项目移交（f008）</button></div>` : ''}
    </div>
    <div class="cf-card">
      <h4 class="cf-section-title">${icon('timer', 14)} 验收审批</h4>
      ${pending.length ? pending.map(t => `<div class="bc-pending-row">
          <div class="bc-pending-main"><b>${UI.esc(t.nodeName)}</b><span class="text-3 f12">审批人：${UI.esc(t.assignee)} · ${UI.esc(t.title)}</span></div>
          <div class="row-gap"><input class="input input-sm" style="width:130px" data-pc-opinion="${t.id}" placeholder="审批意见（选填）">
          <button class="btn btn-xs btn-primary" data-pc-act="task-approve" data-task="${t.id}">同意</button>
          <button class="btn btn-xs btn-danger" data-pc-act="task-reject" data-task="${t.id}">驳回</button></div>
        </div>`).join('') : `<div class="text-3 f12">${insts.length ? '验收流程已办结或暂无待办' : '尚未提交验收审批'}</div>`}
      ${insts.length ? `<div class="divider"></div>${insts.map(i => `<div class="bc-flow-line"><span>${UI.esc(i.title || i.flowName)}</span>${UI.tag(i.status === 'approved' ? '已办结' : i.status === 'rejected' ? '已驳回' : '审批中', i.status === 'approved' ? 'green' : i.status === 'rejected' ? 'red' : 'blue')}<span class="text-3 f12">${fmtDT(i.startedAt)}</span></div>`).join('')}` : ''}
    </div>
  </div>`;
}

function memberTab(p) {
  const members = p.members || [];
  return `<div class="row-gap" style="margin-bottom:12px">
      <button class="btn btn-sm btn-primary" data-pc-act="member-add" data-id="${p.id}">${icon('user-plus', 13)} 添加成员</button>
      <span class="text-3 f12">项目成员可协同处理任务与工时登记</span>
    </div>
    <div class="pc-members">${members.map((m, i) => `<div class="pc-member">
      ${UI.avatar(m, 'lg')}
      <div class="pc-member-name">${UI.esc(m)}</div>
      <div class="pc-member-role">${i === 0 ? '项目经理' : '项目成员'}</div>
      ${i > 0 ? `<button class="btn btn-xs" data-pc-act="member-del" data-id="${p.id}" data-idx="${i}">移除</button>` : ''}
    </div>`).join('')}</div>`;
}

function timelineTab(p) {
  const events = [];
  events.push({ time: p.createdAt || p.start, title: '项目创建', desc: `由 ${UI.esc(p.owner || p.manager)} 创建项目`, color: 'blue' });
  if (p.approvedAt) events.push({ time: p.approvedAt, title: '立项审批通过', desc: '项目正式启动', color: 'green' });
  (p.milestones || []).filter(m => m.status === '已完成').forEach(m => events.push({ time: m.planDate, title: '里程碑完成：' + m.name, desc: `负责人 ${m.owner}`, color: 'green' }));
  (p.tasks || []).filter(t => t.status === '已完成').forEach(t => events.push({ time: t.doneAt || t.due, title: '任务完成：' + t.name, desc: `负责人 ${t.owner}`, color: 'green' }));
  (p.timesheets || []).slice(0, 6).forEach(t => events.push({ time: t.date, title: '登记工时 ' + t.hours + ' 小时', desc: `${t.user} · ${t.work || ''}`, color: 'blue' }));
  (p.changes || []).forEach(ch => events.push({ time: ch.date, title: '项目变更：' + (ch.title || ''), desc: ch.reason || '', color: 'orange' }));
  projectFlowInstances(p).forEach(i => (i.history || []).forEach(h => events.push({ time: h.time, title: `${i.flowName} · ${h.node}`, desc: `${h.user} ${h.action}${h.opinion ? '：' + h.opinion : ''}`, color: 'blue' })));
  Biz.all('audit').filter(a => [p.code, p.name].some(k => k && (a.detail || '').includes(k))).slice(0, 12)
    .forEach(a => events.push({ time: a.time, title: a.action, desc: a.detail, color: 'gray' }));
  events.sort((a, b) => String(b.time || '').localeCompare(String(a.time || '')));
  if (!events.length) return `<div class="empty-state"><div class="empty-title">暂无项目动态</div><div class="empty-desc">任务、里程碑、工时与审批操作将自动记录</div></div>`;
  return `<div class="timeline pc-timeline">${events.slice(0, 30).map((e, i) => `<div class="timeline-item ${i === 0 ? 'active' : 'done'}"><span class="timeline-dot"></span>
    <div class="timeline-title">${UI.esc(e.title)}</div><div class="timeline-meta">${e.time || ''}</div>${e.desc ? `<div class="timeline-content">${UI.esc(e.desc)}</div>` : ''}</div>`).join('')}</div>`;
}

function flowTab(p) {
  const instances = projectFlowInstances(p);
  const pending = projectPendingTasks(p);
  const pendingHTML = pending.length ? `<div class="cf-card bc-pending">
      <h4 class="cf-section-title">${icon('timer', 14)} 待办审批（${pending.length}）</h4>
      ${pending.map(t => `<div class="bc-pending-row">
        <div class="bc-pending-main"><b>${UI.esc(t.nodeName)}</b><span class="text-3 f12">审批人：${UI.esc(t.assignee)} · 流程：${UI.esc(t.title)}</span></div>
        <div class="row-gap"><input class="input input-sm" style="width:150px" data-pc-opinion="${t.id}" placeholder="审批意见（选填）">
        <button class="btn btn-xs btn-primary" data-pc-act="task-approve" data-task="${t.id}">同意</button>
        <button class="btn btn-xs btn-danger" data-pc-act="task-reject" data-task="${t.id}">驳回</button></div>
      </div>`).join('')}
      <div class="text-3 f12" style="margin-top:8px">审批完成后项目状态自动回写（立项激活 / 验收结项 / 变更生效 / 移交）。</div>
    </div>` : '';
  return pendingHTML + (instances.length ? instances.map(inst => `<div class="cf-card">
      <div class="bc-flow-head"><b>${UI.esc(inst.title || inst.flowName)}</b>${UI.tag(inst.status === 'approved' ? '已办结' : inst.status === 'rejected' ? '已驳回' : inst.status === 'withdrawn' ? '已撤回' : '审批中', inst.status === 'approved' ? 'green' : inst.status === 'rejected' ? 'red' : 'blue')}
        <span class="text-3 f12">发起人 ${UI.esc(inst.initiator)} · ${fmtDT(inst.startedAt)}</span><span class="mono text-3 f12">${inst.code}</span></div>
      <div class="timeline mt12">${(inst.history || []).map((h, i) => `<div class="timeline-item ${i === (inst.history || []).length - 1 ? (inst.status === 'running' ? 'active' : 'done') : 'done'}"><span class="timeline-dot"></span>
        <div class="timeline-title">${UI.esc(h.node)} · ${UI.esc(h.user)} <span class="text-3 f12">${UI.esc(h.action)}</span></div><div class="timeline-meta">${h.time}</div>${h.opinion ? `<div class="timeline-content">${UI.esc(h.opinion)}</div>` : ''}</div>`).join('')}</div>
      <div class="mt8"><button class="btn btn-sm" data-pc-act="goto-workflow">查看流程详情</button></div>
    </div>`).join('') : `<div class="empty-state"><div class="empty-title">暂无审批流程</div><div class="empty-desc">提交立项或验收审批后在此查看轨迹</div></div>`);
}

function detailTabBody(p, tab) {
  if (tab === 'task') return taskTab(p);
  if (tab === 'milestone') return milestoneTab(p);
  if (tab === 'timesheet') return timesheetTab(p);
  if (tab === 'change') return changeTab(p);
  if (tab === 'acceptance') return acceptanceTab(p);
  if (tab === 'member') return memberTab(p);
  if (tab === 'timeline') return timelineTab(p);
  if (tab === 'flow') return flowTab(p);
  return overviewTab(p);
}

/* ---------------- 详情页 ---------------- */
function renderDetail(ctx) {
  registerProjectDomain(Biz);
  const p = Biz.get('projects', ctx.query.id);
  if (!p) return `<div class="page pc-page"><div class="empty-state"><div class="empty-title">项目不存在</div><div class="empty-desc">该项目可能已被删除</div><div class="mt16"><button class="btn btn-primary" data-pc-act="back">返回项目列表</button></div></div></div>`;
  if (S.detailId !== p.id) { S.detailId = p.id; S.tab = 'overview'; }
  const rate = projectReceivedRate(Biz, p);
  const usage = budgetUsage(Biz, p);
  const pending = projectPendingTasks(p);
  const tasks = p.tasks || [];
  const tDone = tasks.filter(t => t.status === '已完成').length;
  const actions = [];
  if (p.status === '草稿') {
    actions.push(`<button class="btn btn-primary" data-pc-act="submit" data-id="${p.id}">${icon('send', 14)} 提交立项审批</button>`);
    actions.push(`<button class="btn" data-pc-act="edit" data-id="${p.id}">${icon('edit-3', 14)} 编辑项目</button>`);
  }
  if (['进行中', '验收审批中'].includes(p.status)) {
    actions.push(`<button class="btn btn-primary" data-pc-act="task-add" data-id="${p.id}">${icon('plus', 14)} 新增任务</button>`);
    actions.push(`<button class="btn" data-pc-act="ts-add" data-id="${p.id}">${icon('timer', 14)} 登记工时</button>`);
    actions.push(`<button class="btn" data-pc-act="change" data-id="${p.id}">${icon('git-branch', 14)} 申请变更</button>`);
    actions.push(`<button class="btn" data-pc-act="accept-submit" data-id="${p.id}">${icon('check-circle', 14)} 提交验收</button>`);
  }
  if (['已结项'].includes(p.status)) actions.push(`<button class="btn" data-pc-act="transfer" data-id="${p.id}">${icon('handshake', 14)} 项目移交</button>`);
  if (!['已移交', '已终止'].includes(p.status)) actions.push(`<button class="btn btn-danger" data-pc-act="terminate" data-id="${p.id}">${icon('x', 14)} 终止项目</button>`);
  return `<div class="page pc-page">
    <div class="page-head">
      <button class="icon-btn" data-pc-act="back" title="返回列表">${icon('chevron-left', 18)}</button>
      <div style="min-width:0">
        <div class="page-title ellipsis" style="max-width:620px">${UI.esc(p.name)}</div>
        <div class="page-desc"><span class="mono">${p.code}</span> · ${UI.esc(p.customer)} · 项目经理 ${UI.esc(p.manager)} · ${p.start || '--'} 至 ${p.end || '--'}</div>
      </div>
      <div class="spacer"></div>
      <div class="row-gap" style="flex-wrap:wrap;justify-content:flex-end">
        ${UI.tag(p.stage, 'blue')}${UI.tag(p.status, projectStatusType(p.status))}
        ${pending.length ? `<span class="tag tag-orange">待审批 ${pending.length}</span>` : ''}
      </div>
    </div>
    <div class="cf-stats pc-stats">
      ${kpi('项目金额', fmt(p.amount / 10000), '万元', 'wallet', `预算 ${(projectBudget(p) / 10000).toFixed(1)} 万元`)}
      ${kpi('项目进度', p.progress, '%', 'gauge', `任务完成 ${tasks.length ? Math.round(tDone / tasks.length * 100) : 0}%`)}
      ${kpi('回款率', rate, '%', 'coins', `已回款 ${(projectReceived(Biz, p) / 10000).toFixed(1)} 万元`)}
      ${kpi('累计成本', fmt(projectCost(Biz, p) / 10000), '万元', 'banknote', `预算执行 ${usage}%`)}
      ${kpi('累计工时', ((p.timesheets || []).reduce((s, t) => s + (Number(t.hours) || 0), 0)).toFixed(1), '小时', 'timer', `成员 ${(p.members || []).length} 人`)}
      ${kpi('风险预警', projectRisks(Biz, p).length, '项', 'triangle-alert', '逾期/回款/预算综合')}
    </div>
    <div class="row-gap bc-action-bar" style="flex-wrap:wrap;margin-bottom:14px">${actions.join('')}
      <span class="spacer"></span>
      <button class="btn btn-sm" data-pc-act="goto-customer" data-id="${p.customerId}">${icon('users', 13)} 客户档案</button>
      <button class="btn btn-sm" data-pc-act="goto-portal">${icon('folder-kanban', 13)} 项目门户</button>
    </div>
    <div class="card pc-detail-card">
      <div class="cf-detail-tabs bc-tabs">${TABS.map(t => `<span class="cf-dtab ${S.tab === t.key ? 'active' : ''}" data-pc-tab="${t.key}">${t.label}${t.key === 'task' && overdueTasks(p).length ? `<span class="bc-tab-dot"></span>` : ''}</span>`).join('')}</div>
      <div class="bc-detail-body" id="pcDetailBody">${detailTabBody(p, S.tab)}</div>
    </div>
  </div>`;
}

/* ---------------- 弹窗与业务操作 ---------------- */
function projectFields(values = {}) {
  return [
    { key: 'name', label: '项目名称', required: true, span: 2, defaultValue: values.name || '' },
    { key: 'customerId', label: '客户名称', type: 'relation', relation: 'customers', required: true, defaultValue: values.customerId || '' },
    { key: 'manager', label: '项目经理', type: 'user', required: true, defaultValue: values.manager || Biz.currentUser().name },
    { key: 'amount', label: '项目金额（元）', type: 'money', required: true, defaultValue: values.amount != null ? values.amount : '' },
    { key: 'type', label: '项目类型', type: 'select', options: ['智慧工地', 'BIM协同', '装配式建筑', '数字供应链', '项目指挥', '智慧运维', '人力资源', '数字化项目'], defaultValue: values.type || '数字化项目' },
    { key: 'contractId', label: '关联合同（选填）', type: 'relation', relation: 'contracts', defaultValue: values.contractId || '' },
    { key: 'start', label: '计划开始', type: 'date', defaultValue: values.start || today() },
    { key: 'end', label: '计划结束', type: 'date', defaultValue: values.end || plusDays(180) },
    { key: 'budget', label: '项目预算（元，选填）', type: 'money', defaultValue: values.budget || '' },
    { key: 'remark', label: '项目说明', type: 'textarea', span: 2, defaultValue: values.remark || '项目范围覆盖需求调研、方案设计、开发配置、上线试运行与验收交付。' }
  ];
}

function defaultMilestones(manager) {
  return ['需求调研', '方案设计', '开发配置', '上线试运行', '验收交付'].map((m, i) => ({
    id: 'ms_' + Date.now().toString(36) + i, name: m, planDate: plusDays(20 + i * 30), status: '未开始', owner: manager
  }));
}
function defaultTasks(manager) {
  const stamp = Date.now().toString(36);
  return [
    { id: 'tk_' + stamp + '1', name: '完成需求调研报告', status: '未开始', owner: manager, due: plusDays(14), priority: '高' },
    { id: 'tk_' + stamp + '2', name: '输出总体方案设计', status: '未开始', owner: manager, due: plusDays(35), priority: '高' },
    { id: 'tk_' + stamp + '3', name: '核心流程配置', status: '未开始', owner: manager, due: plusDays(70), priority: '中' },
    { id: 'tk_' + stamp + '4', name: '用户培训与上线', status: '未开始', owner: manager, due: plusDays(120), priority: '低' }
  ];
}

function openCreate(ctx) {
  openForm({
    title: '新建项目（立项申请）', fields: projectFields(), ctx, submitText: '保存草稿',
    onSubmit(data) {
      const customer = Biz.get('customers', data.customerId);
      if (!customer) throw new Error('请选择客户');
      const amount = Number(data.amount);
      if (!(amount > 0)) throw new Error('项目金额必须大于 0');
      if (String(data.name).trim().length < 4) throw new Error('项目名称至少 4 个字');
      if (data.start && data.end && data.end < data.start) throw new Error('计划结束日期不能早于开始日期');
      if (!data.manager) throw new Error('请选择项目经理');
      const contract = data.contractId ? Biz.get('contracts', data.contractId) : null;
      const row = Biz.create('projects', {
        code: Biz.nextCode('PRJ', 'project'), name: String(data.name).trim(),
        customerId: customer.id, customer: customer.name, amount,
        progress: 0, received: 0, receivedRate: 0, stage: '项目立项', status: '草稿',
        manager: data.manager, start: data.start, end: data.end, type: data.type, risk: false,
        members: [data.manager], contractId: contract ? contract.id : null, contractCode: contract ? contract.code : '',
        contractName: contract ? contract.name : '', budget: Number(data.budget) || Math.round(amount * 0.65), baseCost: 0,
        milestones: defaultMilestones(data.manager), tasks: defaultTasks(data.manager), timesheets: [], changes: [],
        acceptance: { status: '待验收', date: null, files: [] }, owner: data.manager, remark: data.remark
      });
      if (contract && !contract.projectId) Biz.update('contracts', contract.id, { projectId: row.id, projectName: row.name });
      Biz.notify({ type: '项目', title: `项目草稿已创建：${row.name}`, detail: `项目编号 ${row.code}，请提交立项审批`, link: '/project/card/' + row.id });
      Biz.audit('项目', `新建项目草稿 ${row.code}，金额 ${fmt(row.amount)} 元`);
      S.lastCreated = row.id; S.detailId = row.id; S.tab = 'overview';
      document.querySelectorAll('.modal-mask').forEach(m => m.remove());
      UI.toast('项目草稿已创建，可提交立项审批');
      navigate('/project/card/' + row.id);
    }
  });
}

function openEdit(ctx, p) {
  if (!['草稿', '进行中'].includes(p.status)) return UI.toast('当前状态不可编辑项目', 'warn');
  openForm({
    title: '编辑项目', fields: projectFields(p), values: p, ctx, submitText: '保存修改',
    onSubmit(data) {
      const customer = Biz.get('customers', data.customerId);
      if (!customer) throw new Error('请选择客户');
      const amount = Number(data.amount);
      if (!(amount > 0)) throw new Error('项目金额必须大于 0');
      if (data.start && data.end && data.end < data.start) throw new Error('计划结束日期不能早于开始日期');
      const contract = data.contractId ? Biz.get('contracts', data.contractId) : null;
      Biz.update('projects', p.id, {
        name: String(data.name).trim(), customerId: customer.id, customer: customer.name,
        manager: data.manager, amount, type: data.type, start: data.start, end: data.end,
        budget: Number(data.budget) || p.budget,
        contractId: contract ? contract.id : p.contractId, contractCode: contract ? contract.code : p.contractCode,
        contractName: contract ? contract.name : p.contractName, remark: data.remark
      });
      if (contract && !contract.projectId) Biz.update('contracts', contract.id, { projectId: p.id, projectName: data.name });
      Biz.audit('项目', `编辑项目 ${p.code}`);
      document.querySelectorAll('.modal-mask').forEach(m => m.remove());
      UI.toast('项目信息已保存');
      ctx.refresh();
    }
  });
}

function submitApproval(ctx, p) {
  if (p.status !== '草稿') return UI.toast('仅草稿状态项目可提交立项审批', 'warn');
  if (!(Number(p.amount) > 0)) return UI.toast('项目金额无效', 'error');
  const inst = Biz.startFlow('f007', {
    title: '项目立项审批：' + p.name, amount: p.amount,
    related: { entity: 'projects', id: p.id },
    form: { projectId: p.id, code: p.code, customerName: p.customer, amount: p.amount, kind: 'initiation' }
  });
  Biz.update('projects', p.id, { status: '立项审批中', instanceId: inst.id });
  Biz.notify({ type: '项目', title: `项目已提交立项审批：${p.name}`, detail: `${inst.flowName} · ${inst.code}`, link: '/project/card/' + p.id });
  Biz.audit('项目', `提交项目立项审批 ${p.code}，流程 ${inst.code}`);
  S.tab = 'flow';
  UI.toast('已提交立项审批，可在「审批轨迹」中处理');
  ctx.refresh();
}

function openTask(ctx, p, task) {
  const editing = !!task;
  openForm({
    title: editing ? '编辑任务' : '新增任务',
    fields: [
      { key: 'name', label: '任务名称', required: true, span: 2, defaultValue: editing ? task.name : '' },
      { key: 'owner', label: '负责人', type: 'user', required: true, defaultValue: editing ? task.owner : p.manager },
      { key: 'due', label: '截止日期', type: 'date', required: true, defaultValue: editing ? task.due : plusDays(14) },
      { key: 'priority', label: '优先级', type: 'select', options: PRIORITIES, defaultValue: editing ? task.priority : '中' },
      { key: 'status', label: '任务状态', type: 'select', options: TASK_STATUSES, defaultValue: editing ? task.status : '未开始' }
    ],
    ctx, submitText: editing ? '保存任务' : '创建任务',
    onSubmit(data) {
      if (String(data.name).trim().length < 2) throw new Error('请填写任务名称');
      if (!data.due) throw new Error('请选择截止日期');
      const tasks = (p.tasks || []).slice();
      if (editing) {
        const idx = tasks.findIndex(t => t.id === task.id);
        if (idx < 0) throw new Error('任务不存在');
        tasks[idx] = { ...tasks[idx], ...data, name: String(data.name).trim(), doneAt: data.status === '已完成' ? (tasks[idx].doneAt || today()) : null };
        Biz.update('projects', p.id, { tasks });
        Biz.audit('项目', `编辑项目任务：${data.name}`);
      } else {
        tasks.push({ id: 'tk_' + Date.now().toString(36), ...data, name: String(data.name).trim(), doneAt: data.status === '已完成' ? today() : null });
        Biz.update('projects', p.id, { tasks });
        Biz.audit('项目', `新增项目任务：${data.name}`);
        Biz.notify({ type: '项目', title: `项目任务已分配：${data.name}`, detail: `${p.name} · 负责人 ${data.owner}`, link: '/project/card/' + p.id, to: data.owner });
      }
      recalcProjectProgress(Biz, Biz.get('projects', p.id));
      document.querySelectorAll('.modal-mask').forEach(m => m.remove());
      UI.toast(editing ? '任务已保存' : '任务已创建');
      S.tab = 'task'; ctx.refresh();
    }
  });
}

function openMilestone(ctx, p, ms) {
  const editing = !!ms;
  openForm({
    title: editing ? '编辑里程碑' : '新增里程碑',
    fields: [
      { key: 'name', label: '里程碑名称', required: true, span: 2, defaultValue: editing ? ms.name : '' },
      { key: 'planDate', label: '计划日期', type: 'date', required: true, defaultValue: editing ? ms.planDate : plusDays(30) },
      { key: 'owner', label: '负责人', type: 'user', required: true, defaultValue: editing ? ms.owner : p.manager },
      { key: 'status', label: '状态', type: 'select', options: TASK_STATUSES, defaultValue: editing ? ms.status : '未开始' }
    ],
    ctx, submitText: editing ? '保存里程碑' : '创建里程碑',
    onSubmit(data) {
      if (!data.name) throw new Error('请填写里程碑名称');
      const list = (p.milestones || []).slice();
      if (editing) {
        const idx = list.findIndex(m => m.id === ms.id);
        if (idx < 0) throw new Error('里程碑不存在');
        list[idx] = { ...list[idx], ...data };
      } else {
        list.push({ id: 'ms_' + Date.now().toString(36), ...data });
      }
      list.sort((a, b) => String(a.planDate).localeCompare(String(b.planDate)));
      Biz.update('projects', p.id, { milestones: list });
      Biz.audit('项目', `${editing ? '编辑' : '新增'}里程碑：${data.name}`);
      recalcProjectProgress(Biz, Biz.get('projects', p.id));
      document.querySelectorAll('.modal-mask').forEach(m => m.remove());
      UI.toast(editing ? '里程碑已保存' : '里程碑已创建');
      S.tab = 'milestone'; ctx.refresh();
    }
  });
}

function openTimesheet(ctx, p) {
  openForm({
    title: '登记工时', fields: [
      { key: 'date', label: '工作日期', type: 'date', required: true, defaultValue: today() },
      { key: 'user', label: '登记人', type: 'user', required: true, defaultValue: Biz.currentUser().name },
      { key: 'hours', label: '工时（小时）', type: 'number', required: true, defaultValue: 8 },
      { key: 'work', label: '工作内容', type: 'textarea', span: 2, defaultValue: '项目实施与需求沟通' }
    ],
    ctx, submitText: '提交工时',
    onSubmit(data) {
      const hours = Number(data.hours);
      if (!(hours > 0)) throw new Error('工时必须大于 0');
      if (hours > 24) throw new Error('单日工时不能超过 24 小时');
      if (!data.date) throw new Error('请选择工作日期');
      if (data.date > today()) throw new Error('不能登记未来日期的工时');
      const list = [{ id: 'ts_' + Date.now().toString(36), date: data.date, user: data.user, hours, work: data.work, rate: 100 }, ...(p.timesheets || [])];
      Biz.update('projects', p.id, { timesheets: list });
      Biz.audit('项目', `登记工时 ${hours} 小时（${p.code}）`);
      Biz.notify({ type: '项目', title: `项目工时已登记：${p.name}`, detail: `${data.user} · ${hours} 小时`, link: '/project/card/' + p.id });
      document.querySelectorAll('.modal-mask').forEach(m => m.remove());
      UI.toast('工时已登记，项目成本已更新');
      S.tab = 'timesheet'; ctx.refresh();
    }
  });
}

function openChange(ctx, p) {
  openForm({
    title: '申请项目变更（f008）', fields: [
      { key: 'title', label: '变更主题', required: true, span: 2, defaultValue: '项目范围变更申请' },
      { key: 'type', label: '变更类型', type: 'select', options: ['范围变更', '工期变更', '金额变更', '技术方案变更'], defaultValue: '范围变更' },
      { key: 'impactDays', label: '影响工期（天）', type: 'number', defaultValue: 0 },
      { key: 'amount', label: '变更金额（元）', type: 'money', defaultValue: 0 },
      { key: 'reason', label: '变更原因', type: 'textarea', required: true, span: 2, defaultValue: '' }
    ],
    ctx, submitText: '提交变更审批',
    onSubmit(data) {
      if (String(data.reason).trim().length < 5) throw new Error('请填写至少 5 个字的变更原因');
      const change = {
        id: 'pc_' + Date.now().toString(36), title: data.title || '项目变更', type: data.type,
        impactDays: Number(data.impactDays) || 0, amount: Number(data.amount) || 0,
        reason: data.reason, date: today(), status: '审批中'
      };
      const inst = Biz.startFlow('f008', {
        title: `项目变更：${p.name}（${change.title}）`, amount: Math.abs(change.amount || p.amount),
        related: { entity: 'projects', id: p.id },
        form: { projectId: p.id, kind: 'change', changeId: change.id, amount: change.amount, impactDays: change.impactDays, reason: change.reason, affectAmount: change.type === '金额变更' }
      });
      change.flowInstanceId = inst.id;
      Biz.update('projects', p.id, { changes: [change, ...(p.changes || [])] });
      Biz.notify({ type: '项目', title: `项目变更已提交：${p.name}`, detail: `${change.title} · ${change.type}`, link: '/project/card/' + p.id });
      Biz.audit('项目', `发起项目变更 ${p.code}：${change.title}`);
      document.querySelectorAll('.modal-mask').forEach(m => m.remove());
      S.tab = 'flow'; UI.toast('项目变更已提交审批'); ctx.refresh();
    }
  });
}

function submitAcceptance(ctx, p) {
  if (!['进行中', '验收审批中'].includes(p.status)) return UI.toast('当前状态不可提交验收', 'warn');
  if (projectPendingTasks(p).length) return UI.toast('存在未完成的审批任务，请先处理', 'warn');
  if ((p.acceptance || {}).status === '已验收') return UI.toast('该项目已完成验收', 'warn');
  if ((p.progress || 0) < 60) return UI.toast('项目进度需达到 60% 以上才能提交验收（当前 ' + p.progress + '%）', 'error');
  UI.modal({
    title: '提交项目验收（f008）', size: 'sm',
    body: `<div class="bc-modal-summary"><div><label>项目名称</label><b>${UI.esc(p.name)}</b></div><div><label>当前进度</label><b>${p.progress}%</b></div></div>
      ${UI.formItem('验收说明', `<textarea class="textarea" rows="3">项目已完成合同约定的全部交付内容，功能测试与用户培训均已完成，申请组织验收。</textarea>`)}
      ${UI.formItem('验收材料名称', UI.input({ value: '项目验收报告.pdf', name: 'file' }))}
      ${UI.notice('提交后进入验收审批，审批通过后项目进度自动置为 100% 并结项')}`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-acc-ok>提交验收</button>`,
    onMount(m, close) {
      m.querySelector('[data-acc-ok]').addEventListener('click', () => {
        const file = m.querySelector('[name="file"]').value || '项目验收报告.pdf';
        const inst = Biz.startFlow('f008', {
          title: `项目验收：${p.name}`, amount: p.amount,
          related: { entity: 'projects', id: p.id },
          form: { projectId: p.id, kind: 'acceptance', files: [file] }
        });
        Biz.update('projects', p.id, {
          status: '验收审批中',
          acceptance: { ...(p.acceptance || {}), status: '验收审批中', instanceId: inst.id, files: [file] }
        });
        Biz.notify({ type: '项目', title: `项目验收已提交：${p.name}`, detail: `验收流程 ${inst.code} 已发起`, link: '/project/card/' + p.id });
        Biz.audit('项目', `提交项目验收 ${p.code}，进度 ${p.progress}%`);
        close(); S.tab = 'acceptance'; UI.toast('验收审批已提交'); ctx.refresh();
      });
    }
  });
}

function submitTransfer(ctx, p) {
  if (p.status !== '已结项') return UI.toast('仅已结项项目可发起移交', 'warn');
  UI.modal({
    title: '项目移交（f008）', size: 'sm',
    body: `<div class="bc-modal-summary"><div><label>项目名称</label><b>${UI.esc(p.name)}</b></div><div><label>项目状态</label><b>${p.status}</b></div></div>
      ${UI.formItem('移交接手团队', UI.select({ options: ['运维服务部', '客户成功部', '区域交付中心'], value: '运维服务部' }))}
      ${UI.formItem('移交说明', `<textarea class="textarea" rows="3">项目已完成验收，移交运维团队开展后续运营与客户服务。</textarea>`)}`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-tr-ok>提交移交审批</button>`,
    onMount(m, close) {
      m.querySelector('[data-tr-ok]').addEventListener('click', () => {
        const team = m.querySelector('select').value;
        const inst = Biz.startFlow('f008', {
          title: `项目移交：${p.name}`, amount: p.amount,
          related: { entity: 'projects', id: p.id },
          form: { projectId: p.id, kind: 'transfer', team }
        });
        Biz.update('projects', p.id, { transferInstanceId: inst.id });
        Biz.notify({ type: '项目', title: `项目移交已发起：${p.name}`, detail: `移交给 ${team}`, link: '/project/card/' + p.id });
        Biz.audit('项目', `发起项目移交 ${p.code} → ${team}`);
        close(); S.tab = 'flow'; UI.toast('项目移交审批已提交'); ctx.refresh();
      });
    }
  });
}

function handleTask(ctx, p, taskId, approve) {
  const task = (Biz.db.workflow.tasks || []).find(t => t.id === taskId);
  if (!task) return UI.toast('任务不存在', 'error');
  const el = document.querySelector(`[data-pc-opinion="${taskId}"]`);
  const opinion = el ? el.value : '';
  try {
    if (approve) Biz.approveTask(taskId, opinion || '同意');
    else Biz.rejectTask(taskId, opinion || '驳回，请整改后重新提交');
    Biz.audit('项目', `项目 ${p.code} 审批${approve ? '同意' : '驳回'}：${task.nodeName}`);
    UI.toast(approve ? '审批已通过' : '已驳回该审批节点');
    ctx.refresh();
  } catch (e) { UI.toast(e.message, 'error'); }
}

function exportCSV(ctx) {
  const rows = queryProjects().rows;
  const csv = Biz.toCSV('projects', rows);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = '项目台账_' + today() + '.csv';
  a.click();
  Biz.audit('导出', `导出项目台账 ${rows.length} 条`);
  UI.toast(`已导出 ${rows.length} 条项目数据`);
}

/* ---------------- 事件 ---------------- */
function bindList(ctx) {
  const root = document.querySelector('.pc-page');
  const rerenderRegion = () => {
    const region = document.querySelector('#pcRegion');
    if (region) region.innerHTML = S.view === 'board' ? boardRegionHTML() : `<div class="card">${tableRegionHTML()}</div>`;
  };
  const q = root.querySelector('[data-pc-q]');
  if (q) q.addEventListener('input', () => { S.q = q.value; S.page = 1; rerenderRegion(); });
  root.querySelectorAll('[data-pc-filter]').forEach(sel => sel.addEventListener('change', () => {
    S[sel.dataset.pcFilter] = sel.value; S.page = 1; rerenderRegion();
  }));
  UI.delegate(root, 'click', '[data-pc-view]', (e, el) => {
    S.view = el.dataset.pcView;
    root.querySelectorAll('[data-pc-view]').forEach(x => x.classList.remove('active'));
    el.classList.add('active');
    rerenderRegion();
  });
  UI.delegate(root, 'click', '[data-pc-act="reset"]', () => { S.q = ''; S.stage = ''; S.status = ''; S.manager = ''; S.due = ''; S.page = 1; ctx.refresh(); });
  UI.delegate(root, 'click', '.pager .pg', (e, el) => {
    if (el.classList.contains('disabled') || el.classList.contains('active')) return;
    const p = Number(el.dataset.page);
    if (p > 0) { S.page = p; rerenderRegion(); }
  });
  UI.delegate(root, 'click', '[data-pc-row]', (e, el) => {
    if (e.target.closest('button')) return;
    navigate('/project/card/' + el.dataset.pcRow);
  });
  UI.delegate(root, 'click', '[data-pc-act="create"]', () => openCreate(ctx));
  UI.delegate(root, 'click', '[data-pc-act="export"]', () => exportCSV(ctx));
  UI.delegate(root, 'click', '[data-pc-act="goto-portal"]', () => navigate('/portal/project'));
  UI.delegate(root, 'click', '[data-pc-act="view"]', (e, el) => navigate('/project/card/' + el.dataset.id));
  UI.delegate(root, 'click', '[data-pc-act="submit"]', (e, el) => { const p = Biz.get('projects', el.dataset.id); if (p) submitApproval(ctx, p); });
  UI.delegate(root, 'click', '[data-pc-act="transfer"]', (e, el) => { const p = Biz.get('projects', el.dataset.id); if (p) submitTransfer(ctx, p); });
}

function bindDetail(ctx, p) {
  const root = document.querySelector('.pc-page');
  const getP = () => Biz.get('projects', p.id) || p;
  UI.delegate(root, 'click', '[data-pc-tab]', (e, tab) => {
    S.tab = tab.dataset.pcTab;
    root.querySelectorAll('[data-pc-tab]').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    const body = document.querySelector('#pcDetailBody');
    if (body) body.innerHTML = detailTabBody(Biz.get('projects', p.id), S.tab);
  });
  UI.delegate(root, 'click', '[data-pc-act="back"]', () => navigate('/projects'));
  UI.delegate(root, 'click', '[data-pc-act="submit"]', (e, el) => { const row = Biz.get('projects', el.dataset.id); if (row) submitApproval(ctx, row); });
  UI.delegate(root, 'click', '[data-pc-act="edit"]', (e, el) => { const row = Biz.get('projects', el.dataset.id); if (row) openEdit(ctx, row); });
  UI.delegate(root, 'click', '[data-pc-act="task-add"]', (e, el) => { const row = Biz.get('projects', el.dataset.id); if (row) openTask(ctx, row); });
  UI.delegate(root, 'click', '[data-pc-act="task-edit"]', (e, el) => {
    const row = Biz.get('projects', el.dataset.id); if (!row) return;
    const task = (row.tasks || []).find(t => t.id === el.dataset.tid);
    if (task) openTask(ctx, row, task);
  });
  UI.delegate(root, 'click', '[data-pc-act="task-status"]', (e, el) => {
    const row = Biz.get('projects', el.dataset.id); if (!row) return;
    const tasks = (row.tasks || []).slice();
    const idx = tasks.findIndex(t => t.id === el.dataset.tid);
    if (idx < 0) return;
    tasks[idx] = { ...tasks[idx], status: el.dataset.status, doneAt: el.dataset.status === '已完成' ? today() : null };
    Biz.update('projects', row.id, { tasks });
    Biz.audit('项目', `任务「${tasks[idx].name}」状态更新为 ${el.dataset.status}`);
    recalcProjectProgress(Biz, Biz.get('projects', row.id));
    UI.toast('任务状态已更新：' + el.dataset.status);
    ctx.refresh();
  });
  UI.delegate(root, 'click', '[data-pc-act="task-del"]', (e, el) => {
    const row = Biz.get('projects', el.dataset.id); if (!row) return;
    const tasks = (row.tasks || []).slice();
    const idx = tasks.findIndex(t => t.id === el.dataset.tid);
    if (idx < 0) return;
    UI.confirm({
      title: '删除任务', text: `确认删除任务「${tasks[idx].name}」？`, danger: true,
      onOk: () => {
        tasks.splice(idx, 1);
        Biz.update('projects', row.id, { tasks });
        Biz.audit('项目', `删除项目任务 ${row.code}`);
        recalcProjectProgress(Biz, Biz.get('projects', row.id));
        UI.toast('任务已删除'); ctx.refresh();
      }
    });
  });
  UI.delegate(root, 'click', '[data-pc-act="ms-add"]', (e, el) => { const row = Biz.get('projects', el.dataset.id); if (row) openMilestone(ctx, row); });
  UI.delegate(root, 'click', '[data-pc-act="ms-edit"]', (e, el) => {
    const row = Biz.get('projects', el.dataset.id); if (!row) return;
    const ms = (row.milestones || []).find(m => m.id === el.dataset.mid);
    if (ms) openMilestone(ctx, row, ms);
  });
  UI.delegate(root, 'click', '[data-pc-act="ms-done"]', (e, el) => {
    const row = Biz.get('projects', el.dataset.id); if (!row) return;
    const list = (row.milestones || []).map(m => m.id === el.dataset.mid ? { ...m, status: '已完成', doneAt: today() } : m);
    Biz.update('projects', row.id, { milestones: list });
    Biz.audit('项目', `里程碑完成：${(row.milestones || []).find(m => m.id === el.dataset.mid)?.name || ''}`);
    recalcProjectProgress(Biz, Biz.get('projects', row.id));
    UI.toast('里程碑已完成，项目进度已更新');
    ctx.refresh();
  });
  UI.delegate(root, 'click', '[data-pc-act="ms-del"]', (e, el) => {
    const row = Biz.get('projects', el.dataset.id); if (!row) return;
    const ms = (row.milestones || []).find(m => m.id === el.dataset.mid);
    if (!ms) return;
    UI.confirm({
      title: '删除里程碑', text: `确认删除里程碑「${ms.name}」？`, danger: true,
      onOk: () => {
        Biz.update('projects', row.id, { milestones: (row.milestones || []).filter(m => m.id !== el.dataset.mid) });
        recalcProjectProgress(Biz, Biz.get('projects', row.id));
        Biz.audit('项目', `删除里程碑 ${ms.name}`);
        UI.toast('里程碑已删除'); ctx.refresh();
      }
    });
  });
  UI.delegate(root, 'click', '[data-pc-act="ts-add"]', (e, el) => { const row = Biz.get('projects', el.dataset.id); if (row) openTimesheet(ctx, row); });
  UI.delegate(root, 'click', '[data-pc-act="ts-del"]', (e, el) => {
    const row = Biz.get('projects', el.dataset.id); if (!row) return;
    UI.confirm({
      title: '删除工时记录', text: '确认删除该条工时记录？', danger: true,
      onOk: () => {
        Biz.update('projects', row.id, { timesheets: (row.timesheets || []).filter(t => t.id !== el.dataset.tsid) });
        Biz.audit('项目', `删除项目工时记录 ${row.code}`);
        UI.toast('工时记录已删除'); ctx.refresh();
      }
    });
  });
  UI.delegate(root, 'click', '[data-pc-act="change"]', (e, el) => { const row = Biz.get('projects', el.dataset.id); if (row) openChange(ctx, row); });
  UI.delegate(root, 'click', '[data-pc-act="accept-submit"]', (e, el) => { const row = Biz.get('projects', el.dataset.id); if (row) submitAcceptance(ctx, row); });
  UI.delegate(root, 'click', '[data-pc-act="transfer"]', (e, el) => { const row = Biz.get('projects', el.dataset.id); if (row) submitTransfer(ctx, row); });
  UI.delegate(root, 'click', '[data-pc-act="task-approve"]', (e, el) => handleTask(ctx, getP(), el.dataset.task, true));
  UI.delegate(root, 'click', '[data-pc-act="task-reject"]', (e, el) => handleTask(ctx, getP(), el.dataset.task, false));
  UI.delegate(root, 'click', '[data-pc-act="member-add"]', (e, el) => {
    const row = Biz.get('projects', el.dataset.id); if (!row) return;
    const candidates = Biz.userOptions().filter(u => !(row.members || []).includes(u));
    if (!candidates.length) return UI.toast('所有人员均已在项目组中', 'warn');
    UI.modal({
      title: '添加项目成员', size: 'sm',
      body: UI.formItem('选择成员', UI.select({ options: candidates, value: candidates[0] }), { required: true }),
      foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-mem-ok>添加</button>`,
      onMount(m, close) {
        m.querySelector('[data-mem-ok]').addEventListener('click', () => {
          const user = m.querySelector('select').value;
          Biz.update('projects', row.id, { members: [...(row.members || []), user] });
          Biz.notify({ type: '项目', title: `您已被加入项目：${row.name}`, detail: `角色：项目成员`, link: '/project/card/' + row.id, to: user });
          Biz.audit('项目', `添加项目成员 ${user}（${row.code}）`);
          close(); UI.toast('成员已添加'); ctx.refresh();
        });
      }
    });
  });
  UI.delegate(root, 'click', '[data-pc-act="member-del"]', (e, el) => {
    const row = Biz.get('projects', el.dataset.id); if (!row) return;
    const idx = Number(el.dataset.idx);
    const members = (row.members || []).slice();
    if (!members[idx]) return;
    UI.confirm({
      title: '移除成员', text: `确认将「${members[idx]}」移出项目组？`, danger: true,
      onOk: () => {
        members.splice(idx, 1);
        Biz.update('projects', row.id, { members });
        Biz.audit('项目', `移除项目成员 ${row.code}`);
        UI.toast('成员已移除'); ctx.refresh();
      }
    });
  });
  UI.delegate(root, 'click', '[data-pc-act="terminate"]', (e, el) => {
    const row = Biz.get('projects', el.dataset.id); if (!row) return;
    UI.confirm({
      title: '终止项目', text: '确认终止该项目？终止后不可继续推进任务与验收。', danger: true,
      onOk: () => {
        Biz.update('projects', row.id, { status: '已终止', terminatedAt: today() });
        Biz.notify({ type: '项目', title: `项目已终止：${row.name}`, detail: '项目终止操作已完成', link: '/project/card/' + row.id });
        Biz.audit('项目', `终止项目 ${row.code}`);
        UI.toast('项目已终止'); ctx.refresh();
      }
    });
  });
  UI.delegate(root, 'click', '[data-pc-act="goto-customer"]', () => navigate('/crm/customers'));
  UI.delegate(root, 'click', '[data-pc-act="goto-contract"]', (e, el) => navigate('/contracts?id=' + el.dataset.id));
  UI.delegate(root, 'click', '[data-pc-act="goto-workflow"]', () => navigate('/workflow'));
  UI.delegate(root, 'click', '[data-pc-act="goto-portal"]', () => navigate('/portal/project'));
}

/* ---------------- 页面导出 ---------------- */
export default {
  render(ctx) {
    if (!Biz.can('project')) {
      return `<div class="page"><div class="empty-state"><div class="empty-title">暂无访问权限</div><div class="empty-desc">当前角色（${Biz.currentUser().role}）未开通项目管理权限</div></div></div>`;
    }
    if (ctx.query && ctx.query.id) {
      setTimeout(() => navigate('/project/card/' + ctx.query.id), 0);
      return `<div class="page"><div class="empty-state"><div class="empty-icon">${icon('folder-kanban', 28)}</div><div class="empty-title">正在打开项目卡片工作台…</div><div class="empty-desc">项目全业务已在「项目卡片」中统一承载</div></div></div>`;
    }
    return renderList(ctx);
  },
  mount(ctx) {
    if (!Biz.can('project')) return;
    if (ctx.query && ctx.query.id) return;
    bindList(ctx);
    if (ctx.query && ctx.query.create === '1') setTimeout(() => openCreate(ctx), 60);
  },
  manualTabs: true
};
