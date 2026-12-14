/* ============================================================
   中建数智平台 · 项目卡片（单项目全业务工作台，20 页签）
   概况信息 / 基本信息 / 项目进度 / 组织维度 / 任务列表 / 项目预算 / 项目成本 / 项目文件 /
   风险问题 / 共享设置 / 阶段设置 / 过程反馈 / 项目开票 / 项目结算 / 项目验收 /
   采购需求 / 采购招标 / 采购合同 / 交流记录 / 商旅价格趋势
   全部数据/流程走 Biz 业务中台，操作写通知与审计
   ============================================================ */
import { icon } from '../core/icons.js';
import * as UI from '../core/ui.js';
import * as C from '../core/charts.js';
import { Biz } from '../core/biz.js';
import { navigate } from '../core/router.js';
import { openForm } from '../core/crud.js';
import { createGantt } from '../core/gantt.js';
import {
  register as registerProjectDomain, projectStatusType, timesheetCost, overdueTasks, overdueMilestones,
  projectRisks, recalcProjectProgress, projectFlowInstances, projectPendingTasks,
  projectContracts, projectInvoices, projectPayments, projectCardStats, projectBudgetRows,
  projectCashTrend, projectTravelTrend, recalcGanttProgress, money as fmt, today, plusDays, PROJECT_STAGES,
  RISK_LEVELS, ISSUE_LEVELS, riskLevelType, issueStatusType, COST_TYPES, SHARE_PERMISSIONS,
  FEED_TYPES, COMM_TYPES
} from '../modules/project.js';

registerProjectDomain(Biz);

const TABS = [
  { key: 'overview', label: '概况信息' },
  { key: 'info', label: '基本信息' },
  { key: 'progress', label: '项目进度' },
  { key: 'org', label: '组织维度' },
  { key: 'task', label: '任务列表' },
  { key: 'budget', label: '项目预算' },
  { key: 'cost', label: '项目成本' },
  { key: 'doc', label: '项目文件' },
  { key: 'risk', label: '风险问题' },
  { key: 'share', label: '共享设置' },
  { key: 'stage', label: '阶段设置' },
  { key: 'feed', label: '过程反馈' },
  { key: 'invoice', label: '项目开票' },
  { key: 'settle', label: '项目结算' },
  { key: 'acceptance', label: '项目验收' },
  { key: 'purchase', label: '采购需求' },
  { key: 'tender', label: '采购招标' },
  { key: 'contract', label: '采购合同' },
  { key: 'comm', label: '交流记录' },
  { key: 'travel', label: '商旅价格趋势' }
];

const S = { tab: 'overview', taskView: 'list', docFolder: '', aid: null, progressView: 'gantt' };
const GANTT_STATE = { inst: null, cfg: null };

/* ---------------- 通用工具 ---------------- */
const wan = (n) => (Number(n || 0) / 10000).toLocaleString('zh-CN', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const num = (n) => Number(n || 0).toLocaleString('zh-CN', { maximumFractionDigits: 2 });
const dstr = (v) => (v ? String(v).slice(0, 10) : '--');
const arrOf = (entity, pid) => Biz.all(entity).filter(x => x.projectId === pid);
const last = (arr) => (arr.length ? arr[arr.length - 1] : null);
const pendingOf = (instId) => (instId ? (Biz.db.workflow.tasks || []).filter(t => t.instanceId === instId && t.status === 'pending') : []);
const userTag = (n) => `<span class="pcard-user">${UI.avatar(n || '系统', 'sm')}<span>${UI.esc(n || '--')}</span></span>`;
const priTag = (l) => UI.tag(l, l === '高' ? 'red' : l === '中' ? 'orange' : 'gray');
const riskTag = (l) => UI.tag(l + '风险', riskLevelType(l));

function tbl(cols, rows, emptyText = '暂无数据') {
  if (!rows.length) return `<div class="empty-state"><div class="empty-icon">${icon('inbox', 28)}</div><div class="empty-title">${emptyText}</div></div>`;
  return `<div class="table-wrap"><table class="data-table pcard-table">
    <colgroup>${cols.map(c => `<col style="${c.w ? `width:${c.w}` : ''}">`).join('')}</colgroup>
    <thead><tr>${cols.map(c => `<th class="${c.cls || ''}">${c.title}</th>`).join('')}</tr></thead>
    <tbody>${rows.map((r, i) => `<tr class="${r.__cls || ''}">${cols.map(c => `<td class="${c.cls || ''}">${c.render ? c.render(r, i) : UI.esc(r[c.key] ?? '--')}</td>`).join('')}</tr>`).join('')}</tbody>
  </table></div>`;
}
function chips(items) {
  return `<div class="pcard-chips">${items.map(it => `<span class="pcard-chip ${it.cls || ''}">${it.label}${it.value != null ? ` <b>${it.value}</b>` : ''}</span>`).join('')}</div>`;
}
function flowBtns(instId) {
  if (!pendingOf(instId).length) return '';
  return `<button class="btn btn-xs btn-primary" data-a="approve" data-inst="${instId}">同意</button><button class="btn btn-xs btn-danger" data-a="reject" data-inst="${instId}">驳回</button>`;
}
function chartBox(id, cls = 'sm') { return `<div class="chart ${cls}" data-echart="${id}"></div>`; }

function costByType(p) {
  const map = {};
  arrOf('projectCosts', p.id).forEach(c => { map[c.type] = (map[c.type] || 0) + (Number(c.amount) || 0); });
  const ts = timesheetCost(p);
  if (ts) map['人工'] = (map['人工'] || 0) + ts;
  return map;
}

/* ---------------- 头部 ---------------- */
function headHTML(p) {
  const s = projectCardStats(Biz, p);
  const kpis = [
    { label: '项目金额', value: wan(s.amount), unit: '万元', sub: '已收 ' + wan(s.received) + ' 万' },
    { label: '已收款', value: wan(s.received), unit: '万元', sub: `回款率 ${s.receivedRate}%`, cls: 'green' },
    { label: '已开票', value: wan(s.invoiced), unit: '万元', sub: `开票率 ${s.invoiceRate}%` },
    { label: '累计成本', value: wan(s.cost), unit: '万元', sub: `工时成本 ${wan(timesheetCost(p))} 万` },
    { label: '项目毛利', value: wan(s.gross), unit: '万元', sub: `毛利率 ${s.grossRate}%`, cls: s.gross >= 0 ? 'green' : 'red' },
    { label: '预算执行', value: s.budgetRate, unit: '%', sub: `预算 ${wan(s.budget)} 万元`, cls: s.budgetRate > 100 ? 'red' : '' }
  ];
  return `<div class="pcard-head">
    <div class="pcard-head-main">
      <button class="icon-btn" data-a="back" title="返回项目看板">${icon('chevron-left', 18)}</button>
      <div class="pcard-ring" style="--p:${p.progress}"><span>${p.progress}<i>%</i></span><em>进度</em></div>
      <div class="pcard-title-wrap">
        <div class="pcard-title">${UI.esc(p.name)} ${UI.tag(p.status, projectStatusType(p.status))} ${UI.tag(p.stage, 'blue')} ${p.favorite ? '<span class="pcard-fav">' + icon('star', 14) + '</span>' : ''}</div>
        <div class="pcard-sub">${p.code} · ${UI.esc(p.customer)} · 项目经理 ${UI.esc(p.manager)} · 客户经理 ${UI.esc(p.customerManager || '--')}</div>
        <div class="pcard-sub2">立项 ${dstr(p.start)} · 计划验收 ${dstr(p.planAcceptDate)} · 实际验收 ${dstr(p.actualAcceptDate)} · 类型 ${UI.esc(p.type || '--')}</div>
      </div>
      <div class="spacer"></div>
      <div class="pcard-actions">
        <button class="btn btn-sm" data-a="favorite">${icon('star', 13)} ${p.favorite ? '取消收藏' : '收藏'}</button>
        <button class="btn btn-sm" data-a="edit-project">${icon('edit-3', 13)} 编辑</button>
        <button class="btn btn-sm btn-primary" data-a="flow-center">${icon('git-branch', 13)} 发起流程</button>
        <button class="btn btn-sm" data-a="more">${icon('more-horizontal', 13)} 更多</button>
      </div>
    </div>
    <div class="pcard-kpis">${kpis.map(k => `<div class="pcard-kpi ${k.cls || ''}"><div class="pk-label">${k.label}</div><div class="pk-value">${k.value}<span>${k.unit}</span></div><div class="pk-sub">${k.sub}</div></div>`).join('')}</div>
  </div>`;
}

function tabsHTML() {
  return `<div class="pcard-tabs">${TABS.map(t => `<span class="pcard-tab ${S.tab === t.key ? 'active' : ''}" data-a="tab" data-tab="${t.key}">${t.label}</span>`).join('')}</div>`;
}

/* ---------------- 页签：概况信息 ---------------- */
function tabOverview(p) {
  const s = projectCardStats(Biz, p);
  const tasks = p.tasks || [];
  const risks = arrOf('projectRisks', p.id).filter(r => !['已关闭', '已驳回'].includes(r.status));
  const issues = arrOf('projectIssues', p.id).filter(i => i.status !== '已解决');
  const feeds = arrOf('projectFeeds', p.id).slice(0, 5);
  const stages = arrOf('projectStages', p.id).sort((a, b) => a.order - b.order);
  const ms = (p.milestones || []).slice(0, 6);
  const audits = Biz.all('audit').filter(a => [p.code, p.name].some(k => k && (a.detail || '').includes(k))).slice(0, 6);
  return `<div class="pcard-tab-pad">
    <div class="pcard-toolbar">
      <button class="btn btn-sm btn-primary" data-a="progress-open">${icon('gantt', 13)} 打开甘特计划</button>
      <button class="btn btn-sm" data-a="add" data-kind="task">${icon('plus', 13)} 新增任务</button>
      <button class="btn btn-sm" data-a="flow-center">${icon('git-branch', 13)} 发起流程</button>
      <button class="btn btn-sm" data-a="edit-project">${icon('edit-3', 13)} 编辑项目</button>
      <div class="spacer"></div>
      <span class="text-3 f12">项目卡片集中承载本项目全部业务，20 个页签实时联动</span>
    </div>
    <div class="pcard-grid2">
    <div class="pcard-stack">
      <section class="cf-card">
        <h4 class="cf-section-title">${icon('gauge', 14)} 项目进度</h4>
        <div class="pcard-progress-line">${UI.progress(p.progress, p.progress >= 80 ? 'green' : '')}<b>${p.progress}%</b><span class="text-3 f12">计划验收 ${dstr(p.planAcceptDate)}</span></div>
        <div class="pcard-stage-line">${stages.map((st, i) => `<div class="pcard-stage ${st.status === '已完成' ? 'done' : st.status === '进行中' ? 'active' : ''}"><span class="dot"></span><span class="nm">${UI.esc(st.name)}</span></div>`).join('')}</div>
        <div class="pcard-ms-list">${ms.map(m => `<div class="pcard-ms"><span class="tag ${m.status === '已完成' ? 'tag-green' : 'tag-gray'}">${m.status}</span><span class="ellipsis" style="flex:1">${UI.esc(m.name)}</span><span class="mono text-3 f12">${m.planDate || '--'}</span></div>`).join('') || '<div class="text-3 f12">暂无里程碑</div>'}</div>
      </section>
      <section class="cf-card">
        <h4 class="cf-section-title">${icon('clipboard-list', 14)} 任务概览 ${UI.tag(tasks.filter(t => t.status !== '已完成').length + ' 项进行中', 'blue')}</h4>
        ${tbl([
          { title: '任务', render: (t) => `<span class="ellipsis" style="display:block;max-width:230px">${UI.esc(t.name)}</span>` },
          { title: '负责人', w: '100px', render: (t) => UI.esc(t.owner) },
          { title: '截止', w: '96px', render: (t) => `<span class="mono ${t.status !== '已完成' && t.due < today() ? 'text-red' : 'text-2'}">${dstr(t.due)}</span>` },
          { title: '状态', w: '80px', render: (t) => UI.tag(t.status, t.status === '已完成' ? 'green' : t.status === '进行中' ? 'blue' : 'gray') }
        ], tasks.slice(0, 5), '暂无任务')}
      </section>
      <section class="cf-card">
        <h4 class="cf-section-title">${icon('triangle-alert', 14)} 风险与问题</h4>
        ${risks.slice(0, 3).map(r => `<div class="pcard-list-row"><span class="tag ${r.level === '高' ? 'tag-red' : 'tag-orange'}">${r.level}</span><span class="ellipsis" style="flex:1">${UI.esc(r.title)}</span><span class="text-3 f12">${UI.esc(r.status)}</span></div>`).join('')}
        ${issues.slice(0, 3).map(i => `<div class="pcard-list-row"><span class="tag tag-blue">问题</span><span class="ellipsis" style="flex:1">${UI.esc(i.title)}</span><span class="text-3 f12">${UI.esc(i.status)}</span></div>`).join('')}
        ${!risks.length && !issues.length ? '<div class="text-3 f12">当前无未关闭风险与问题</div>' : ''}
      </section>
    </div>
    <div class="pcard-stack">
      <section class="cf-card"><h4 class="cf-section-title">${icon('line-chart', 14)} 收支趋势（万元）</h4>${chartBox('pcCash')}</section>
      <section class="cf-card"><h4 class="cf-section-title">${icon('pie-chart', 14)} 成本构成</h4>${chartBox('pcOverviewCost')}</section>
      <section class="cf-card">
        <h4 class="cf-section-title">${icon('users', 14)} 项目成员</h4>
        <div class="pcard-members">${(p.projectOrg || []).map(o => `<div class="pcard-member">${UI.avatar(o.name, 'sm')}<div><div class="nm">${UI.esc(o.name)}</div><div class="rl">${UI.esc(o.role)} · ${UI.esc(o.dept)}</div></div></div>`).join('') || '<div class="text-3 f12">暂无成员</div>'}</div>
        <div class="pcard-gross">合同 ${s.contractCount} 份 · 发票 ${s.invoices.length} 份 · 待办 ${s.pendingTasks} 条 · 逾期 ${s.overdue} 项</div>
      </section>
      <section class="cf-card"><h4 class="cf-section-title">${icon('activity', 14)} 近期动态</h4>
        <div class="timeline">${feeds.map(f => `<div class="timeline-item done"><span class="timeline-dot"></span><div class="timeline-title">${UI.esc(f.user)} <span class="tag tag-blue">${f.type}</span></div><div class="timeline-meta">${dstr(f.createdAt)}</div><div class="timeline-content">${UI.esc(f.content)}</div></div>`).join('')}
        ${audits.slice(0, 3).map(a => `<div class="timeline-item done"><span class="timeline-dot"></span><div class="timeline-title">${UI.esc(a.action)}</div><div class="timeline-meta">${a.time} · ${UI.esc(a.user)}</div><div class="timeline-content">${UI.esc(a.detail)}</div></div>`).join('')}</div>
      </section>
    </div>
  </div>
  </div>`;
}

/* ---------------- 页签：基本信息 ---------------- */
function tabInfo(p) {
  const docs = arrOf('projectDocs', p.id).slice(0, 5);
  return `<div class="pcard-tab-pad">
    <div class="pcard-toolbar">
      <button class="btn btn-sm btn-primary" data-a="edit-project">${icon('edit-3', 13)} 编辑基本信息</button>
      <button class="btn btn-sm" data-a="add" data-kind="doc">${icon('upload', 13)} 上传项目文件</button>
      <button class="btn btn-sm" data-a="goto-tab" data-tab="contract">${icon('file-pen-line', 13)} 查看关联合同</button>
      <button class="btn btn-sm" data-a="flow-center">${icon('git-branch', 13)} 发起流程</button>
      <div class="spacer"></div><span class="text-3 f12">支持编辑项目名称/类型/金额/日期/经理/参与部门等基础信息</span>
    </div>
    <div class="pcard-grid2">
    <div class="pcard-stack"><section class="cf-card">
      <h4 class="cf-section-title">${icon('file-text', 14)} 基础信息 <span class="spacer"></span><button class="btn btn-xs" data-a="edit-project">${icon('edit-3', 12)} 编辑</button></h4>
      <div class="detail-list">
        ${[
          ['项目编码', `<span class="mono">${p.code}</span>`], ['项目名称', UI.esc(p.name)],
          ['项目类型', UI.tag(p.type || '--', 'blue')], ['项目状态', UI.tag(p.status, projectStatusType(p.status))],
          ['项目阶段', UI.tag(p.stage, 'blue')], ['项目金额', `<b class="mono">${fmt(p.amount)} 元</b>`],
          ['项目预算', `<span class="mono">${fmt(p.budget)} 元</span>`], ['项目进度', `<span class="mono">${p.progress}%</span>`],
          ['立项日期', `<span class="mono">${dstr(p.start)}</span>`], ['计划验收', `<span class="mono">${dstr(p.planAcceptDate)}</span>`],
          ['实际验收', `<span class="mono">${dstr(p.actualAcceptDate)}</span>`], ['项目经理', userTag(p.manager)],
          ['客户经理', userTag(p.customerManager)], ['客户名称', UI.esc(p.customer)],
          ['参与部门', (p.departments || []).map(d => `<span class="tag tag-gray">${UI.esc(d)}</span>`).join(' ')],
          ['项目说明', UI.esc(p.remark || '--')]
        ].map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${v}</b></div>`).join('')}
      </div>
    </section></div>
    <div class="pcard-stack">
      <section class="cf-card"><h4 class="cf-section-title">${icon('folder-open', 14)} 项目文件（${docs.length}）</h4>
        ${docs.length ? docs.map(d => `<div class="pcard-list-row"><span class="pcard-file"><i>${icon('file-text', 13)}</i>${UI.esc(d.name)}</span><span class="text-3 f12">${UI.esc(d.category)} · ${d.size || ''}</span></div>`).join('') : '<div class="text-3 f12">暂无附件，可在「项目文件」上传</div>'}
      </section>
      <section class="cf-card"><h4 class="cf-section-title">${icon('gauge', 14)} 关键指标</h4>
        <div class="bc-mini-grid">
          <div><label>结项回款率</label><b class="mono">${projectCardStats(Biz, p).receivedRate}%</b></div>
          <div><label>开票率</label><b class="mono">${projectCardStats(Biz, p).invoiceRate}%</b></div>
          <div><label>预算执行</label><b class="mono">${projectCardStats(Biz, p).budgetRate}%</b></div>
          <div><label>毛利率</label><b class="mono">${projectCardStats(Biz, p).grossRate}%</b></div>
        </div>
      </section>
    </div>
  </div>
  </div>`;
}

/* ---------------- 页签：项目进度（交互式甘特图为主视图） ---------------- */
function progressSummaryHTML(p) {
  const tasks = p.tasks || [];
  const done = tasks.filter(t => t.status === '已完成').length;
  const stages = arrOf('projectStages', p.id).sort((a, b) => a.order - b.order);
  const viewBtns = [['gantt', '甘特图'], ['milestone', '里程碑时间轴'], ['overview', '进度概览']];
  return `<div class="pcard-toolbar">
      ${chips([{ label: '当前进度', value: p.progress + '%', cls: 'blue' }, { label: '当前阶段', value: p.stage }, { label: '任务完成', value: done + '/' + tasks.length }, { label: '逾期项', value: overdueTasks(p).length + overdueMilestones(p).length, cls: 'red' }, { label: '待办审批', value: projectPendingTasks(p).length, cls: 'orange' }])}
      <div class="spacer"></div>
      <div class="segmented sm">${viewBtns.map(([k, l]) => `<span class="seg-item ${S.progressView === k ? 'active' : ''}" data-a="progress-view" data-view="${k}">${l}</span>`).join('')}</div>
    </div>
    <div class="pcard-stagebar">${stages.map((st, i) => `<div class="pcard-stage-node ${st.status === '已完成' ? 'done' : st.status === '进行中' ? 'active' : ''}"><div class="node-dot">${st.status === '已完成' ? icon('check', 12) : i + 1}</div><div class="node-name">${UI.esc(st.name)}</div><div class="node-date">${dstr(st.planDate)}</div></div>`).join('')}</div>
    <div class="pcard-toolbar">
      <button class="btn btn-sm btn-primary" data-a="progress-update">${icon('edit-3', 13)} 更新进度</button>
      <button class="btn btn-sm" data-a="stage-update">${icon('git-branch', 13)} 更新阶段</button>
      <button class="btn btn-sm" data-a="flow-center">${icon('workflow', 13)} 发起流程</button>
      <span class="text-3 f12">甘特图支持：拖拽改期 / 左右拉伸改工期 / 进度更新 / 依赖连线 / 关键路径 / 基线对比 / 日周月缩放 / 右键菜单 / 双击编辑 / 导出</span>
    </div>`;
}

function tabProgress(p) {
  const ms = p.milestones || [];
  const tasks = p.tasks || [];
  const done = tasks.filter(t => t.status === '已完成').length;
  let body = '';
  if (S.progressView === 'gantt') {
    body = `<div class="pcard-gantt-host" id="pcGanttHost"></div>`;
  } else if (S.progressView === 'milestone') {
    body = `<section class="cf-card"><h4 class="cf-section-title">${icon('flag', 14)} 里程碑时间轴</h4>
      <div class="timeline">${ms.length ? ms.map(m => `<div class="timeline-item ${m.status === '已完成' ? 'done' : (m.status !== '已完成' && m.planDate < today()) ? 'active' : ''}"><span class="timeline-dot"></span><div class="timeline-title">${UI.esc(m.name)} <span class="tag ${m.status === '已完成' ? 'tag-green' : 'tag-gray'}">${m.status}</span></div><div class="timeline-meta">${dstr(m.planDate)} · 负责人 ${UI.esc(m.owner)} · 进度 ${m.progress || 0}%</div></div>`).join('') : '<div class="text-3 f12">暂无里程碑，可在甘特图中新增</div>'}</div>
      </section>`;
  } else {
    body = `<div class="pcard-grid2">
      <section class="cf-card"><h4 class="cf-section-title">${icon('layers', 14)} 阶段进度</h4>
        ${arrOf('projectStages', p.id).sort((a, b) => a.order - b.order).map(st => `<div class="pcard-progress-line" style="margin:8px 0"><span style="width:86px">${UI.esc(st.name)}</span>${UI.progress(st.status === '已完成' ? 100 : st.status === '进行中' ? Math.max(10, p.progress) : 0, st.status === '已完成' ? 'green' : '')}<b>${st.status}</b></div>`).join('')}
        <div class="divider"></div>
        <div class="pcard-progress-line">${UI.progress(tasks.length ? Math.round(done / tasks.length * 100) : 0, 'green')}<b>任务完成 ${tasks.length ? Math.round(done / tasks.length * 100) : 0}%</b></div>
      </section>
      <section class="cf-card"><h4 class="cf-section-title">${icon('clipboard-list', 14)} 近期到期任务</h4>
        ${tasks.slice().sort((a, b) => String(a.due || '').localeCompare(String(b.due || ''))).slice(0, 8).map(t => `<div class="pcard-ms"><span class="tag ${t.status === '已完成' ? 'tag-green' : t.due < today() ? 'tag-red' : 'tag-gray'}">${t.status === '已完成' ? '完成' : t.due < today() ? '逾期' : '待办'}</span><span class="ellipsis" style="flex:1">${UI.esc(t.name)}</span><span class="text-3 f12">${dstr(t.due)}</span></div>`).join('') || '<div class="text-3 f12">暂无任务</div>'}
      </section>
    </div>`;
  }
  return `<div class="pcard-tab-pad">
    <div id="pcProgressSummary">${progressSummaryHTML(p)}</div>
    <div id="pcProgressBody">${body}</div>
  </div>`;
}

/* ---------------- 甘特图集成 ---------------- */
function ganttItems(p) {
  const stages = arrOf('projectStages', p.id).slice().sort((a, b) => a.order - b.order);
  const tasks = (p.tasks || []).slice();
  const milestones = (p.milestones || []).slice();
  const d10 = (v) => (v ? String(v).slice(0, 10) : '');
  const safeEnd = (s, e) => (!s ? e : (!e || e < s ? s : e));
  const stageWin = (i) => {
    const prevEnd = i === 0 ? (p.start || plusDays(-90)) : (stages[i - 1].planDate || p.start || plusDays(-60));
    const st = stages[i];
    const end = st.planDate || p.end || plusDays(30);
    return { start: prevEnd, end: safeEnd(prevEnd, end) };
  };
  const idxOf = (dateStr) => {
    const d = d10(dateStr);
    if (!d || !stages.length) return stages.length - 1;
    for (let i = 0; i < stages.length; i++) { if (d <= stageWin(i).end) return i; }
    return stages.length - 1;
  };
  const items = [];
  if (!stages.length) {
    // 兜底：无阶段配置时按任务平铺
    tasks.forEach((t, i) => items.push({ id: t.id, name: t.name, type: 'task', start: d10(t.start || t.due), end: d10(t.due || t.start), owner: t.owner, status: t.status, progress: Number(t.progress) || 0, priority: t.priority, deps: (t.deps || []).filter(d => d && d.id), baselineStart: t.baselineStart || t.start, baselineEnd: t.baselineEnd || t.due, order: i }));
    milestones.forEach((m, i) => items.push({ id: m.id, name: m.name, type: 'milestone', start: d10(m.planDate), end: d10(m.planDate), owner: m.owner, status: m.status, progress: Number(m.progress) || 0, deps: [], baselineStart: m.baselineStart || m.planDate, baselineEnd: m.baselineEnd || m.planDate, order: 500 + i }));
    return items;
  }
  const tasksSorted = tasks.slice().sort((a, b) => String(a.start || a.due).localeCompare(String(b.start || b.due)));
  const workStart = 1;
  const workCount = Math.max(1, stages.length - 1);
  const stageOfTask = (t) => {
    const idx = tasksSorted.findIndex(x => x.id === t.id);
    return Math.min(stages.length - 1, workStart + Math.min(workCount - 1, Math.floor(idx * workCount / Math.max(1, tasksSorted.length))));
  };
  const stageOfMilestone = (m) => {
    const byName = stages.findIndex(s => s.name === String(m.name || '').replace(/里程碑|节点|验收$/g, '').trim());
    if (byName >= 0) return byName;
    return Math.min(stages.length - 1, workStart + Math.min(workCount - 1, Math.floor(milestones.indexOf(m) * workCount / Math.max(1, milestones.length))));
  };
  stages.forEach((st, i) => {
    const w = stageWin(i);
    const stTasks = tasks.filter(t => stageOfTask(t) === i);
    const stMs = milestones.filter(m => stageOfMilestone(m) === i);
    const dates = stTasks.map(t => d10(t.start || t.due)).concat(stMs.map(m => d10(m.planDate))).filter(Boolean).sort();
    const ends = stTasks.map(t => d10(t.due || t.start)).concat(stMs.map(m => d10(m.planDate))).filter(Boolean).sort();
    const phaseStart = dates[0] || w.start;
    const phaseEnd = safeEnd(phaseStart, ends[ends.length - 1] || w.end);
    const kids = stTasks.length + stMs.length;
    const finished = stTasks.filter(t => t.status === '已完成').length + stMs.filter(m => m.status === '已完成').length;
    items.push({ id: 'ph_' + st.id, name: `阶段 · ${st.name}（${kids} 项）`, type: 'phase', start: d10(phaseStart), end: d10(phaseEnd), owner: '', status: '', progress: kids ? Math.round(finished / kids * 100) : (st.status === '已完成' ? 100 : 0), order: i * 1000 });
    stTasks.sort((a, b) => String(a.start || a.due).localeCompare(String(b.start || b.due)));
    stTasks.forEach((t, j) => {
      items.push({
        id: t.id, name: t.name, type: 'task', start: d10(t.start || t.due), end: d10(t.due || t.start),
        owner: t.owner, status: t.status, progress: Number(t.progress) || 0, priority: t.priority,
        deps: (t.deps || []).filter(d => d && d.id).map(d => ({ ...d })),
        baselineStart: t.baselineStart || t.start, baselineEnd: t.baselineEnd || t.due,
        order: i * 1000 + 10 + j
      });
    });
    stMs.sort((a, b) => String(a.planDate).localeCompare(String(b.planDate)));
    stMs.forEach((m, j) => {
      items.push({
        id: m.id, name: m.name, type: 'milestone', start: d10(m.planDate), end: d10(m.planDate),
        owner: m.owner, status: m.status, progress: Number(m.progress) || 0, deps: (m.deps || []).filter(d => d && d.id),
        baselineStart: m.baselineStart || m.planDate, baselineEnd: m.baselineEnd || m.planDate,
        order: i * 1000 + 500 + j
      });
    });
  });
  return items;
}

function ganttHostReady() { return ROOT && S.tab === 'progress' && S.progressView === 'gantt' && ROOT.querySelector('#pcGanttHost'); }

function refreshHeaderSummary(p) {
  const h = ROOT.querySelector('[data-pc-head]');
  if (h) h.innerHTML = headHTML(p);
  const sum = ROOT.querySelector('#pcProgressSummary');
  if (sum) sum.innerHTML = progressSummaryHTML(p);
}

function syncGantt(p) {
  if (GANTT_STATE.cfg) GANTT_STATE.cfg.items = ganttItems(p);
}

function initGantt(p) {
  const host = ROOT && ROOT.querySelector('#pcGanttHost');
  if (!host) return;
  // 初始化不强制重算进度（保留手工“更新进度”结果），仅在甘特变更回调中按任务加权回写
  const latest = Biz.get('projects', p.id) || p;
  GANTT_STATE.cfg = {
    projectId: p.id, view: 'week', allExpanded: true,
    items: ganttItems(latest),
    showCritical: false, showBaseline: true,
    onUpdate: async (item, patch) => { updateGanttItem(latest.id, item, patch); },
    onAdd: (data) => addGanttItem(latest.id, data),
    onDelete: (item) => deleteGanttItem(latest.id, item),
    onOpen: (item) => openGanttTask(latest.id, item),
    onFlow: (item) => openGanttFlow(latest.id, item),
    recompute: async () => {
      const np = Biz.get('projects', latest.id);
      recalcGanttProgress(Biz, np);
      const after = Biz.get('projects', latest.id);
      syncGantt(after);
      refreshHeaderSummary(after);
    }
  };
  GANTT_STATE.inst = createGantt(host, GANTT_STATE.cfg);
  const after = Biz.get('projects', latest.id);
  refreshHeaderSummary(after);
}

function afterRender(p) {
  if (S.tab === 'progress' && S.progressView === 'gantt' && ROOT.querySelector('#pcGanttHost')) initGantt(p);
  else GANTT_STATE.cfg = null;
}

function persistProjectPlan(biz, p, patch, action, detail) {
  Biz.update('projects', p.id, patch);
  const latest = Biz.get('projects', p.id);
  recalcGanttProgress(Biz, latest);
  syncGantt(Biz.get('projects', p.id));
  Biz.audit('项目计划', detail);
  Biz.notify({ type: '项目', title: `${action}：${p.name}`, detail, link: '/project/card/' + p.id });
  return Biz.get('projects', p.id);
}

function updateGanttItem(pid, item, patch) {
  const p = Biz.get('projects', pid);
  if (!p) return;
  if (item.type === 'phase') throw new Error('阶段行仅用于汇总展示，请拖动具体任务或里程碑');
  const isMs = item.type === 'milestone';
  if (isMs) {
    const list = (p.milestones || []).slice();
    const idx = list.findIndex(m => m.id === item.id);
    if (idx < 0) throw new Error('里程碑不存在');
    if (patch.type === 'task') {
      const ms = list.splice(idx, 1)[0];
      const start = patch.start || item.start || ms.planDate;
      const end = patch.end || item.end || start;
      const task = { id: ms.id, name: patch.name || ms.name, start, due: end, owner: patch.owner || ms.owner, priority: patch.priority || '中', status: patch.status || ms.status || '未开始', progress: Number(patch.progress != null ? patch.progress : ms.progress) || 0, deps: patch.deps || [], baselineStart: ms.baselineStart || start, baselineEnd: ms.baselineEnd || end, doneAt: null };
      Biz.update('projects', p.id, { milestones: list, tasks: [...(p.tasks || []), task] });
      Biz.audit('项目计划', `里程碑「${ms.name}」转为任务`);
      return;
    }
    const next = { ...list[idx] };
    if (patch.name) next.name = patch.name;
    if (patch.owner) next.owner = patch.owner;
    if (patch.start) { next.planDate = patch.start; next.end = patch.start; }
    if (patch.end) next.planDate = patch.end;
    if (patch.progress != null) { next.progress = Number(patch.progress); next.status = next.progress >= 100 ? '已完成' : (next.status || '未开始'); }
    if (patch.status) { next.status = patch.status; if (patch.status === '已完成') next.progress = 100; }
    if (patch.deps) next.deps = patch.deps;
    list[idx] = next;
    persistProjectPlan(Biz, p, { milestones: list }, '项目计划更新', `里程碑「${next.name}」日期 ${next.planDate || ''} · 进度 ${next.progress || 0}%`);
  } else {
    const list = (p.tasks || []).slice();
    const idx = list.findIndex(t => t.id === item.id);
    if (idx < 0) throw new Error('任务不存在');
    if (patch.type === 'milestone') {
      const t = list.splice(idx, 1)[0];
      const ms = { id: t.id, name: patch.name || t.name, planDate: patch.start || t.start || t.due, owner: patch.owner || t.owner, status: patch.status || t.status || '未开始', progress: Number(patch.progress != null ? patch.progress : t.progress) || 0, baselineStart: t.baselineStart || t.start, baselineEnd: t.baselineEnd || t.due, deps: patch.deps || [] };
      Biz.update('projects', p.id, { tasks: list, milestones: [...(p.milestones || []), ms] });
      Biz.audit('项目计划', `任务「${t.name}」转为里程碑`);
      return;
    }
    const next = { ...list[idx] };
    if (patch.name) next.name = patch.name;
    if (patch.owner) next.owner = patch.owner;
    if (patch.start) next.start = patch.start;
    if (patch.end) next.due = patch.end;
    if (patch.priority) next.priority = patch.priority;
    if (patch.deps) next.deps = patch.deps;
    if (patch.progress != null) {
      next.progress = Math.max(0, Math.min(100, Number(patch.progress) || 0));
      next.status = next.progress >= 100 ? '已完成' : next.progress > 0 ? '进行中' : '未开始';
      next.doneAt = next.progress >= 100 ? (next.doneAt || today()) : null;
    }
    if (patch.status) {
      next.status = patch.status;
      if (patch.status === '已完成') { next.progress = 100; next.doneAt = next.doneAt || today(); }
      else if (next.progress >= 100) next.progress = 90;
    }
    next.baselineStart = next.baselineStart || next.start;
    next.baselineEnd = next.baselineEnd || next.due;
    list[idx] = next;
    persistProjectPlan(Biz, p, { tasks: list }, '项目计划更新', `任务「${next.name}」：${next.start || ''} ~ ${next.due || ''} · 进度 ${next.progress || 0}% · ${next.status}`);
  }
}

function addGanttItem(pid, data) {
  const p = Biz.get('projects', pid);
  if (!p) return;
  const id = (data.type === 'milestone' ? 'ms_' : 'tk_') + Date.now().toString(36) + Math.random().toString(36).slice(2, 4);
  if (data.type === 'milestone') {
    const ms = { id, name: data.name, planDate: data.start || today(), owner: data.owner || p.manager, status: data.status || '未开始', progress: Number(data.progress) || 0, baselineStart: data.start || today(), baselineEnd: data.start || today(), deps: [] };
    persistProjectPlan(Biz, p, { milestones: [...(p.milestones || []), ms] }, '新增里程碑', `新增里程碑「${ms.name}」（${ms.planDate}）`);
    return { ...ms, type: 'milestone' };
  }
  const start = data.start || today();
  const end = data.end || plusDays(3, new Date(start).getTime());
  const task = { id, name: data.name, start, due: end, owner: data.owner || p.manager, priority: data.priority || '中', status: data.status || '未开始', progress: Number(data.progress) || 0, deps: [], baselineStart: start, baselineEnd: end, doneAt: null };
  persistProjectPlan(Biz, p, { tasks: [...(p.tasks || []), task] }, '新增任务', `新增任务「${task.name}」（${start} ~ ${end}）`);
  return { ...task, type: 'task' };
}

function deleteGanttItem(pid, item) {
  const p = Biz.get('projects', pid);
  if (!p) return;
  if (item.type === 'milestone') {
    persistProjectPlan(Biz, p, { milestones: (p.milestones || []).filter(m => m.id !== item.id) }, '删除里程碑', `删除里程碑「${item.name}」`);
  } else {
    persistProjectPlan(Biz, p, { tasks: (p.tasks || []).filter(t => t.id !== item.id) }, '删除任务', `删除任务「${item.name}」`);
  }
}

function openGanttTask(pid, item) {
  if (!item || item.type === 'phase') return;
  const p = Biz.get('projects', pid);
  if (!p) return;
  const isMs = item.type === 'milestone';
  const rec = isMs ? (p.milestones || []).find(m => m.id === item.id) : (p.tasks || []).find(t => t.id === item.id);
  if (!rec) return;
  const depNames = (rec.deps || []).map(d => {
    const depId = d && d.id ? d.id : d;
    const hit = (p.tasks || []).find(t => t.id === depId) || (p.milestones || []).find(m => m.id === depId);
    return hit ? hit.name : '';
  }).filter(Boolean).join('、');
  const dateField = isMs
    ? UI.formItem('计划日期', UI.input({ value: dstr(rec.planDate), name: 'planDate', type: 'date' }), { required: true })
    : `${UI.formItem('开始日期', UI.input({ value: dstr(rec.start), name: 'start', type: 'date' }), { required: true })}${UI.formItem('结束日期', UI.input({ value: dstr(rec.due), name: 'due', type: 'date' }), { required: true })}`;
  UI.drawer({
    title: (isMs ? '里程碑详情 · ' : '任务详情 · ') + rec.name,
    width: 560,
    body: `<div class="pcard-task-drawer">
      ${UI.formItem('名称', UI.input({ value: rec.name, name: 'name' }), { required: true })}
      <div class="form-grid">${UI.formItem('负责人', UI.input({ value: rec.owner || '', name: 'owner' }))}${UI.formItem('优先级', UI.select({ options: ['高', '中', '低'], value: rec.priority || '中' }))}</div>
      <div class="form-grid">${dateField}</div>
      <div class="form-grid">${UI.formItem('状态', UI.select({ options: ['未开始', '进行中', '已完成', '已延期', '已暂停'], value: rec.status || '未开始' }))}${UI.formItem('进度（%）', UI.input({ value: String(rec.progress || 0), name: 'progress', type: 'number' }))}</div>
      <div class="detail-list">
        <div class="detail-row"><span>类型</span><b>${isMs ? '里程碑' : '任务'}</b></div>
        <div class="detail-row"><span>基线</span><b class="mono">${isMs ? (rec.baselineStart || rec.planDate) : (rec.baselineStart || rec.start)} ~ ${isMs ? (rec.baselineEnd || rec.planDate) : (rec.baselineEnd || rec.due)}</b></div>
        <div class="detail-row"><span>前置依赖</span><b>${depNames || '--'}</b></div>
        <div class="detail-row"><span>所属项目</span><b>${UI.esc(p.code)} · ${UI.esc(p.name)}</b></div>
      </div>
      <div class="pcard-drawer-actions">
        <button class="btn btn-sm" data-dw="flow">${icon('git-branch', 13)} 发起相关流程</button>
        <button class="btn btn-sm" data-dw="gantt">${icon('gantt', 13)} 定位到甘特图</button>
        <button class="btn btn-sm btn-danger" data-dw="del">${icon('trash-2', 13)} 删除</button>
      </div>
    </div>`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-dw-save>保存修改</button>`,
    onMount(el, close) {
      el.querySelector('[data-dw-save]').addEventListener('click', () => {
        try {
          const get = (name) => { const n = el.querySelector(`[name="${name}"]`); return n ? n.value : ''; };
          const name = get('name');
          if (!name) throw new Error('请填写名称');
          const selects = el.querySelectorAll('select');
          const patch = { name, owner: get('owner'), progress: Number(get('progress')) || 0, priority: selects[0] ? selects[0].value : (rec.priority || '中'), status: selects[1] ? selects[1].value : (rec.status || '未开始') };
          if (isMs) patch.start = get('planDate');
          else { patch.start = get('start'); patch.end = get('due'); if (patch.end < patch.start) throw new Error('结束日期不能早于开始日期'); }
          updateGanttItem(p.id, item, patch);
          const latest = Biz.get('projects', p.id);
          syncGantt(latest);
          if (GANTT_STATE.inst) GANTT_STATE.inst.refresh();
          refreshHeaderSummary(latest);
          close();
          UI.toast('任务已保存');
        } catch (err) { UI.toast(err.message || '保存失败', 'error'); }
      });
      el.querySelector('[data-dw="flow"]')?.addEventListener('click', () => { close(); openGanttFlow(p.id, item); });
      el.querySelector('[data-dw="gantt"]')?.addEventListener('click', () => { close(); S.tab = 'progress'; S.progressView = 'gantt'; switchTab('progress'); });
      el.querySelector('[data-dw="del"]')?.addEventListener('click', () => {
        UI.confirm({ title: '删除确认', text: `确认删除「${rec.name}」？`, danger: true, onOk: () => { deleteGanttItem(p.id, item); const latest = Biz.get('projects', p.id); syncGantt(latest); if (GANTT_STATE.inst) GANTT_STATE.inst.refresh(); refreshHeaderSummary(latest); close(); UI.toast('已删除'); } });
      });
    }
  });
}

function openGanttFlow(pid, item) {
  if (!item || item.type === 'phase') return UI.toast('请选择具体任务或里程碑再发起流程', 'warn');
  const p = Biz.get('projects', pid);
  if (!p) return;
  UI.modal({
    title: '发起相关流程 · ' + item.name, size: 'sm',
    body: `<div class="pcard-flow-center">
      <div class="pcard-flow-row"><div><b>项目风险上报（f052）</b><span>基于该任务计划调整生成风险上报</span></div><button class="btn btn-xs btn-primary" data-gf="risk">发起</button></div>
      <div class="pcard-flow-row"><div><b>项目变更审批（f008）</b><span>因任务计划调整发起项目变更</span></div><button class="btn btn-xs btn-primary" data-gf="change">发起</button></div>
      <div class="pcard-flow-row"><div><b>项目计划审批（f051）</b><span>重新提交项目计划确认</span></div><button class="btn btn-xs btn-primary" data-gf="plan">发起</button></div>
    </div>`,
    foot: `<button class="btn" data-close>关闭</button>`,
    onMount(el, close) {
      el.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-gf]');
        if (!btn) return;
        const kind = btn.dataset.gf;
        if (kind === 'risk') {
          const risk = Biz.create('projectRisks', { projectId: p.id, projectName: p.name, title: `「${item.name}」计划调整风险`, level: '中', probability: 60, impact: '进度', status: '待上报', owner: Biz.currentUser().name, createdAt: today(), mitigation: '调整资源排期，评估对后续里程碑的影响。' });
          const inst = Biz.startFlow('f052', { title: '项目风险上报：' + risk.title, amount: 0, related: { entity: 'projectRisks', id: risk.id }, form: { riskId: risk.id, projectId: p.id } });
          Biz.update('projectRisks', risk.id, { status: '上报中', instanceId: inst.id });
          Biz.notify({ type: '项目', title: '项目风险已上报：' + risk.title, detail: inst.flowName, link: '/project/card/' + p.id });
          Biz.audit('项目卡片', `甘特任务「${item.name}」发起风险上报 f052`);
        } else if (kind === 'change') {
          close();
          openForm({
            title: '发起项目变更（f008）', submitText: '提交变更审批', fields: [
              { key: 'title', label: '变更主题', required: true, span: 2, defaultValue: `因「${item.name}」调整申请项目变更` },
              { key: 'type', label: '变更类型', type: 'select', options: ['工期变更', '范围变更', '金额变更', '技术方案变更'], defaultValue: '工期变更' },
              { key: 'impactDays', label: '影响工期（天）', type: 'number', defaultValue: 3 },
              { key: 'reason', label: '变更原因', type: 'textarea', required: true, span: 2, defaultValue: `任务「${item.name}」计划调整，需同步变更项目工期安排。` }
            ],
            onSubmit(data) {
              if (String(data.reason).trim().length < 5) throw new Error('请填写变更原因');
              const change = { id: 'pch_' + Date.now().toString(36), title: data.title, type: data.type, impactDays: Number(data.impactDays) || 0, amount: 0, reason: data.reason, date: today(), status: '审批中' };
              const inst = Biz.startFlow('f008', { title: '项目变更：' + p.name + '（' + change.title + '）', amount: p.amount, related: { entity: 'projects', id: p.id }, form: { projectId: p.id, kind: 'change', changeId: change.id, amount: 0, impactDays: change.impactDays, reason: change.reason, affectAmount: false } });
              change.flowInstanceId = inst.id;
              Biz.update('projects', p.id, { changes: [change, ...(p.changes || [])] });
              Biz.notify({ type: '项目', title: '项目变更审批已发起：' + p.name, detail: change.title, link: '/project/card/' + p.id });
              Biz.audit('项目卡片', `甘特任务「${item.name}」发起项目变更 f008`);
              document.querySelectorAll('.modal-mask').forEach(m => m.remove());
              UI.toast('项目变更审批已发起');
              const latest = Biz.get('projects', p.id);
              refreshHeaderSummary(latest);
            }
          });
          return;
        } else {
          if (p.planStatus === '已确认') { UI.toast('项目计划已确认，无需再次审批', 'warn'); return; }
          const inst = Biz.startFlow('f051', { title: '项目计划审批：' + p.name, amount: p.amount, related: { entity: 'projects', id: p.id }, form: { projectId: p.id } });
          Biz.update('projects', p.id, { planStatus: '审批中', planInstanceId: inst.id });
          Biz.notify({ type: '项目', title: '项目计划审批已发起：' + p.name, detail: inst.flowName, link: '/project/card/' + p.id });
          Biz.audit('项目卡片', '甘特图发起项目计划审批 f051');
        }
        close(); UI.toast('流程已发起'); refreshHeaderSummary(Biz.get('projects', p.id));
      });
    }
  });
}

/* ---------------- 页签：组织维度 ---------------- */
function tabOrg(p) {
  const org = p.projectOrg || [];
  return `<div class="pcard-tab-pad">
    <div class="pcard-toolbar"><button class="btn btn-sm btn-primary" data-a="add" data-kind="org">${icon('plus', 13)} 添加成员</button>
      ${chips([{ label: '项目组织成员', value: org.length + ' 人' }, { label: '参与部门', value: (p.departments || []).length + ' 个' }])}</div>
    <section class="cf-card">
    ${tbl([
      { title: '成员', w: '150px', render: (o) => userTag(o.name) },
      { title: '所属部门', w: '160px', render: (o) => UI.esc(o.dept) },
      { title: '项目角色', w: '140px', render: (o) => UI.tag(o.role, 'blue') },
      { title: '职责', render: (o) => UI.esc(o.responsibility) },
      { title: '操作', w: '130px', render: (o) => `<button class="btn btn-xs" data-a="edit" data-kind="org" data-id="${o.id}">编辑</button><button class="btn btn-xs btn-danger" data-a="del" data-kind="org" data-id="${o.id}">移除</button>` }
    ], org, '暂无项目组织成员')}
    </section>
  </div>`;
}

/* ---------------- 页签：任务列表 ---------------- */
function taskRows(p) {
  return (p.tasks || []).slice().sort((a, b) => String(a.due || '').localeCompare(String(b.due || '')));
}
function tabTask(p) {
  const rows = taskRows(p);
  const late = overdueTasks(p).length;
  const toolbar = `<div class="pcard-toolbar">${chips([{ label: '任务总数', value: rows.length }, { label: '进行中', value: rows.filter(t => t.status === '进行中').length, cls: 'blue' }, { label: '已完成', value: rows.filter(t => t.status === '已完成').length, cls: 'green' }, { label: '逾期', value: late, cls: 'red' }])}
    <div class="spacer"></div>
    <div class="segmented sm"><span class="seg-item ${S.taskView === 'list' ? 'active' : ''}" data-a="task-view" data-view="list">列表</span><span class="seg-item ${S.taskView === 'board' ? 'active' : ''}" data-a="task-view" data-view="board">看板</span></div>
    <button class="btn btn-sm btn-primary" data-a="add" data-kind="task">${icon('plus', 13)} 新增任务</button></div>`;
  if (S.taskView === 'board') {
    const cols = ['未开始', '进行中', '已完成'];
    return `<div class="pcard-tab-pad">${toolbar}<div class="pcard-task-board">${cols.map(c => {
      const list = rows.filter(t => t.status === c);
      return `<div class="pcard-task-col"><div class="col-head ${c === '已完成' ? 'green' : c === '进行中' ? 'blue' : 'gray'}">${c}<span>${list.length}</span></div><div class="col-body">${list.map(t => {
        const over = t.status !== '已完成' && t.due < today();
        return `<div class="pcard-task-card" data-a="edit" data-kind="task" data-id="${t.id}"><div class="nm">${UI.esc(t.name)}</div><div class="mt"><span>${UI.esc(t.owner)}</span><span>${dstr(t.due)}</span></div><div class="tags">${priTag(t.priority)}${over ? '<span class="tag tag-red">逾期</span>' : ''}</div></div>`;
      }).join('') || '<div class="pcard-col-empty">暂无任务</div>'}</div></div>`;
    }).join('')}</div></div>`;
  }
  return `<div class="pcard-tab-pad">${toolbar}<section class="cf-card">${tbl([
    { title: '任务名称', render: (t) => `<span class="ellipsis" style="display:block;max-width:280px">${UI.esc(t.name)}</span>` },
    { title: '负责人', w: '120px', render: (t) => userTag(t.owner) },
    { title: '开始', w: '100px', render: (t) => `<span class="mono text-2">${dstr(t.start)}</span>` },
    { title: '截止', w: '100px', render: (t) => `<span class="mono ${t.status !== '已完成' && t.due < today() ? 'text-red' : 'text-2'}">${dstr(t.due)}</span>` },
    { title: '优先级', w: '80px', render: (t) => priTag(t.priority) },
    { title: '状态', w: '80px', render: (t) => UI.tag(t.status, t.status === '已完成' ? 'green' : t.status === '进行中' ? 'blue' : 'gray') },
    { title: '操作', w: '260px', render: (t) => `
      ${t.status !== '进行中' && t.status !== '已完成' ? `<button class="btn btn-xs" data-a="task-status" data-id="${t.id}" data-status="进行中">开始</button>` : ''}
      ${t.status !== '已完成' ? `<button class="btn btn-xs" data-a="task-status" data-id="${t.id}" data-status="已完成">完成</button>` : ''}
      <button class="btn btn-xs" data-a="edit" data-kind="task" data-id="${t.id}">编辑</button>
      <button class="btn btn-xs btn-danger" data-a="del" data-kind="task" data-id="${t.id}">删除</button>` }
  ], rows, '暂无任务')}</section></div>`;
}

/* ---------------- 页签：项目预算 ---------------- */
function tabBudget(p) {
  const rows = projectBudgetRows(Biz, p);
  const total = rows.reduce((s, b) => s + (Number(b.budget) || 0), 0);
  const used = rows.reduce((s, b) => s + (Number(b.used) || 0), 0);
  return `<div class="pcard-tab-pad">
    <div class="pcard-toolbar">${chips([{ label: '预算总额', value: wan(total) + ' 万元' }, { label: '已用', value: wan(used) + ' 万元', cls: 'orange' }, { label: '可用', value: wan(total - used) + ' 万元', cls: 'green' }, { label: '执行率', value: (total ? (used / total * 100).toFixed(1) : 0) + '%', cls: used > total ? 'red' : '' }])}
      <div class="spacer"></div>
      <button class="btn btn-sm btn-primary" data-a="add" data-kind="budget">${icon('plus', 13)} 新增预算科目</button></div>
    <section class="cf-card">${tbl([
      { title: '预算科目', w: '160px', render: (b) => UI.esc(b.subject) },
      { title: '关联成本类型', w: '150px', render: (b) => (b.types || []).map(t => `<span class="tag tag-blue">${t}</span>`).join(' ') },
      { title: '预算金额（元）', w: '140px', cls: 'cell-money', render: (b) => fmt(b.budget) },
      { title: '已使用（元）', w: '140px', cls: 'cell-money', render: (b) => fmt(b.used) },
      { title: '可用（元）', w: '130px', cls: 'cell-money', render: (b) => `<span class="${b.available < 0 ? 'text-red' : ''}">${fmt(b.available)}</span>` },
      { title: '执行率', w: '170px', render: (b) => `<div class="pcard-progress-line">${UI.progress(Math.min(100, b.rate), b.rate > 100 ? 'red' : b.rate > 80 ? 'orange' : 'green')}<b>${b.rate}%</b></div>` },
      { title: '预警', w: '90px', render: (b) => b.rate > 100 ? UI.tag('超支', 'red') : b.rate > 90 ? UI.tag('接近超支', 'orange') : UI.tag('正常', 'green') },
      { title: '操作', w: '130px', render: (b) => `<button class="btn btn-xs" data-a="edit" data-kind="budget" data-id="${b.id}">编辑</button><button class="btn btn-xs btn-danger" data-a="del" data-kind="budget" data-id="${b.id}">删除</button>` }
    ], rows, '暂无预算科目')}</section>
  </div>`;
}

/* ---------------- 页签：项目成本 ---------------- */
function tabCost(p) {
  const rows = arrOf('projectCosts', p.id).slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const tsCost = timesheetCost(p);
  const total = rows.reduce((s, c) => s + (Number(c.amount) || 0), 0) + tsCost;
  return `<div class="pcard-tab-pad">
    <div class="pcard-toolbar">${chips([{ label: '成本合计', value: wan(total) + ' 万元' }, { label: '明细成本', value: wan(total - tsCost) + ' 万元' }, { label: '工时成本', value: wan(tsCost) + ' 万元', cls: 'blue' }, { label: '成本/预算', value: projectCardStats(Biz, p).budgetRate + '%', cls: projectCardStats(Biz, p).budgetRate > 100 ? 'red' : 'green' }])}
      <div class="spacer"></div>
      <button class="btn btn-sm btn-primary" data-a="add" data-kind="cost">${icon('plus', 13)} 新增成本</button></div>
    <div class="pcard-grid2">
      <section class="cf-card"><h4 class="cf-section-title">${icon('pie-chart', 14)} 成本构成</h4>${chartBox('pcCostDist', 'sm')}</section>
      <section class="cf-card"><h4 class="cf-section-title">${icon('coins', 14)} 成本汇总</h4>
        <div class="bc-mini-grid"><div><label>人工成本</label><b class="mono">${fmt((costByType(p)['人工'] || 0))}</b></div><div><label>差旅成本</label><b class="mono">${fmt(costByType(p)['差旅'] || 0)}</b></div><div><label>采购成本</label><b class="mono">${fmt(costByType(p)['采购'] || 0)}</b></div><div><label>其他成本</label><b class="mono">${fmt((costByType(p)['报销'] || 0) + (costByType(p)['其他'] || 0))}</b></div></div>
        <div class="text-3 f12 mt8">工时成本按登记工时 × 100 元/小时实时汇总，成本增加同步刷新预算执行率。</div>
      </section>
    </div>
    <section class="cf-card">${tbl([
      { title: '成本类型', w: '90px', render: (c) => UI.tag(c.type, 'blue') },
      { title: '成本说明', render: (c) => UI.esc(c.title) },
      { title: '金额（元）', w: '130px', cls: 'cell-money', render: (c) => fmt(c.amount) },
      { title: '发生日期', w: '110px', render: (c) => `<span class="mono text-2">${dstr(c.date)}</span>` },
      { title: '经办人', w: '100px', render: (c) => UI.esc(c.owner) },
      { title: '来源', w: '110px', render: (c) => UI.esc(c.source || '--') },
      { title: '操作', w: '130px', render: (c) => `<button class="btn btn-xs" data-a="edit" data-kind="cost" data-id="${c.id}">编辑</button><button class="btn btn-xs btn-danger" data-a="del" data-kind="cost" data-id="${c.id}">删除</button>` }
    ], rows, '暂无成本明细')}</section>
  </div>`;
}

/* ---------------- 页签：项目文件 ---------------- */
function tabDoc(p) {
  let rows = arrOf('projectDocs', p.id);
  const folders = [...new Set(rows.map(d => d.folder || '未分类'))];
  if (S.docFolder) rows = rows.filter(d => (d.folder || '未分类') === S.docFolder);
  return `<div class="pcard-tab-pad">
    <div class="pcard-toolbar">${chips([{ label: '文件总数', value: arrOf('projectDocs', p.id).length }, { label: '已归档', value: arrOf('projectDocs', p.id).filter(d => d.status === '已归档').length, cls: 'green' }])}
      <div class="spacer"></div>
      <button class="btn btn-sm btn-primary" data-a="add" data-kind="doc">${icon('upload', 13)} 上传文件</button></div>
    <div class="pcard-folders">${['', ...folders].map(f => `<span class="pcard-folder ${S.docFolder === f ? 'active' : ''}" data-a="doc-folder" data-folder="${UI.esc(f)}">${f || '全部文件'}</span>`).join('')}</div>
    <section class="cf-card">${tbl([
      { title: '文件名称', render: (d) => `<span class="pcard-file"><i>${icon('file-text', 14)}</i>${UI.esc(d.name)}</span>` },
      { title: '文件夹', w: '110px', render: (d) => UI.tag(d.folder || '未分类', 'gray') },
      { title: '分类', w: '100px', render: (d) => UI.tag(d.category, 'blue') },
      { title: '上传人', w: '100px', render: (d) => UI.esc(d.uploader) },
      { title: '大小', w: '90px', render: (d) => UI.esc(d.size || '--') },
      { title: '下载', w: '80px', render: (d) => `<span class="mono">${d.downloads || 0}</span>` },
      { title: '状态', w: '100px', render: (d) => UI.tag(d.status, d.status === '已归档' ? 'green' : 'gray') },
      { title: '操作', w: '260px', render: (d) => `<button class="btn btn-xs" data-a="doc-download" data-id="${d.id}">下载</button>${d.status === '已上传' ? `<button class="btn btn-xs btn-primary" data-a="doc-archive" data-id="${d.id}">归档</button>` : ''}${flowBtns(d.instanceId)}<button class="btn btn-xs btn-danger" data-a="del" data-kind="doc" data-id="${d.id}">删除</button>` }
    ], rows, '暂无项目文件')}</section>
  </div>`;
}

/* ---------------- 页签：风险问题 ---------------- */
function tabRisk(p) {
  const risks = arrOf('projectRisks', p.id);
  const issues = arrOf('projectIssues', p.id);
  const auto = projectRisks(Biz, p);
  return `<div class="pcard-tab-pad">
    <div class="pcard-toolbar">${chips([{ label: '风险台账', value: risks.filter(r => r.status !== '已关闭').length, cls: 'red' }, { label: '系统识别', value: auto.length, cls: 'orange' }, { label: '未解决问题', value: issues.filter(i => i.status !== '已解决').length, cls: 'blue' }])}
      <div class="spacer"></div>
      <button class="btn btn-sm" data-a="add" data-kind="issue">${icon('plus', 13)} 新增问题</button>
      <button class="btn btn-sm btn-primary" data-a="add" data-kind="risk">${icon('plus', 13)} 新增风险</button></div>
    ${auto.length ? `<div class="pjb-auto-box"><div class="pjb-auto-head">${icon('sparkles', 14)} 系统自动识别风险</div>${auto.slice(0, 4).map(r => `<div class="pjb-auto-row"><span class="tag ${r.level === '高风险' ? 'tag-red' : 'tag-orange'}">${r.level}</span><span class="ellipsis" style="flex:1">${UI.esc(r.text)}</span></div>`).join('')}</div>` : ''}
    <section class="cf-card"><h4 class="cf-section-title">${icon('triangle-alert', 14)} 风险台账</h4>${tbl([
      { title: '风险描述', render: (r) => UI.esc(r.title) },
      { title: '等级', w: '80px', render: (r) => riskTag(r.level) },
      { title: '概率', w: '80px', render: (r) => `<span class="mono">${r.probability || 0}%</span>` },
      { title: '影响', w: '80px', render: (r) => UI.esc(r.impact || '--') },
      { title: '状态', w: '90px', render: (r) => UI.tag(r.status, r.status === '已关闭' ? 'gray' : r.status === '已缓解' ? 'green' : 'orange') },
      { title: '责任人', w: '100px', render: (r) => UI.esc(r.owner) },
      { title: '操作', w: '320px', render: (r) => `${['待上报', '已驳回'].includes(r.status) ? `<button class="btn btn-xs btn-primary" data-a="flow-record" data-flow="f052" data-kind="risk" data-id="${r.id}">上报(f052)</button>` : ''}${flowBtns(r.instanceId)}${r.status !== '已缓解' && r.status !== '已关闭' ? `<button class="btn btn-xs" data-a="status" data-kind="risk" data-id="${r.id}" data-status="已缓解">缓解</button>` : ''}${r.status !== '已关闭' ? `<button class="btn btn-xs" data-a="status" data-kind="risk" data-id="${r.id}" data-status="已关闭">关闭</button>` : ''}<button class="btn btn-xs" data-a="edit" data-kind="risk" data-id="${r.id}">编辑</button><button class="btn btn-xs btn-danger" data-a="del" data-kind="risk" data-id="${r.id}">删除</button>` }
    ], risks, '暂无风险台账')}</section>
    <section class="cf-card"><h4 class="cf-section-title">${icon('circle-alert', 14)} 问题清单</h4>${tbl([
      { title: '问题描述', render: (r) => UI.esc(r.title) },
      { title: '级别', w: '80px', render: (r) => riskTag(r.level) },
      { title: '状态', w: '90px', render: (r) => UI.tag(r.status, issueStatusType(r.status)) },
      { title: '负责人', w: '100px', render: (r) => UI.esc(r.owner) },
      { title: '操作', w: '340px', render: (r) => `${r.status !== '已解决' && !r.escalated ? `<button class="btn btn-xs btn-primary" data-a="flow-record" data-flow="f053" data-kind="issue" data-id="${r.id}">升级(f053)</button>` : ''}${flowBtns(r.instanceId)}${r.status !== '已解决' ? `<button class="btn btn-xs" data-a="status" data-kind="issue" data-id="${r.id}" data-status="已解决">解决</button>` : ''}<button class="btn btn-xs" data-a="edit" data-kind="issue" data-id="${r.id}">编辑</button><button class="btn btn-xs btn-danger" data-a="del" data-kind="issue" data-id="${r.id}">删除</button>` }
    ], issues, '暂无问题')}</section>
  </div>`;
}

/* ---------------- 页签：共享设置 ---------------- */
function tabShare(p) {
  const rows = arrOf('projectShares', p.id);
  return `<div class="pcard-tab-pad">
    <div class="pcard-toolbar"><button class="btn btn-sm btn-primary" data-a="add" data-kind="share">${icon('plus', 13)} 添加共享对象</button>
      <span class="text-3 f12">支持人员/部门/客户三类共享对象，权限分查看/编辑/管理</span></div>
    <section class="cf-card">${tbl([
      { title: '共享对象类型', w: '140px', render: (r) => UI.tag(r.targetType, r.targetType === '人员' ? 'blue' : r.targetType === '部门' ? 'cyan' : 'green') },
      { title: '共享对象', render: (r) => UI.esc(r.targetName) },
      { title: '权限', w: '120px', render: (r) => UI.tag(r.permission, r.permission === '管理' ? 'red' : r.permission === '编辑' ? 'orange' : 'gray') },
      { title: '共享时间', w: '130px', render: (r) => `<span class="mono text-2">${dstr(r.createdAt)}</span>` },
      { title: '操作', w: '130px', render: (r) => `<button class="btn btn-xs" data-a="edit" data-kind="share" data-id="${r.id}">编辑</button><button class="btn btn-xs btn-danger" data-a="del" data-kind="share" data-id="${r.id}">移除</button>` }
    ], rows, '暂无共享设置')}</section>
  </div>`;
}

/* ---------------- 页签：阶段设置 ---------------- */
function tabStage(p) {
  const rows = arrOf('projectStages', p.id).sort((a, b) => a.order - b.order);
  return `<div class="pcard-tab-pad">
    <div class="pcard-toolbar">${chips([{ label: '阶段数', value: rows.length }, { label: '当前阶段', value: p.stage, cls: 'blue' }])}
      <div class="spacer"></div><button class="btn btn-sm btn-primary" data-a="add" data-kind="stage">${icon('plus', 13)} 新增阶段</button></div>
    <section class="cf-card">${tbl([
      { title: '顺序', w: '70px', render: (s) => `<span class="mono">${s.order}</span>` },
      { title: '阶段名称', w: '140px', render: (s) => UI.esc(s.name) },
      { title: '阶段描述', render: (s) => UI.esc(s.desc) },
      { title: '计划日期', w: '110px', render: (s) => `<span class="mono text-2">${dstr(s.planDate)}</span>` },
      { title: '状态', w: '90px', render: (s) => UI.tag(s.status, s.status === '已完成' ? 'green' : s.status === '进行中' ? 'blue' : 'gray') },
      { title: '操作', w: '330px', render: (s) => `<button class="btn btn-xs" data-a="stage-up" data-id="${s.id}">上移</button><button class="btn btn-xs" data-a="stage-down" data-id="${s.id}">下移</button><button class="btn btn-xs btn-primary" data-a="stage-apply" data-id="${s.id}">设为当前阶段</button><button class="btn btn-xs" data-a="edit" data-kind="stage" data-id="${s.id}">编辑</button><button class="btn btn-xs btn-danger" data-a="del" data-kind="stage" data-id="${s.id}">删除</button>` }
    ], rows, '暂无阶段设置')}
    <div class="text-3 f12 mt8">「设为当前阶段」将同步更新项目阶段，并写入审计与通知；阶段顺序用于项目进度与阶段看板展示。</div>
    </section>
  </div>`;
}

/* ---------------- 页签：过程反馈 ---------------- */
function tabFeed(p) {
  const rows = arrOf('projectFeeds', p.id).slice().sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  return `<div class="pcard-tab-pad">
    <section class="cf-card pcard-feed-post">
      <h4 class="cf-section-title">${icon('message-square', 14)} 提交过程反馈</h4>
      <textarea class="textarea" id="pcFeedInput" rows="3" placeholder="记录项目动态、评论或客户反馈…"></textarea>
      <div class="pcard-toolbar"><select class="select" id="pcFeedType" style="width:120px">${FEED_TYPES.map(t => `<option>${t}</option>`).join('')}</select><div class="spacer"></div><button class="btn btn-sm btn-primary" data-a="feed-post">${icon('send', 13)} 发布反馈</button></div>
    </section>
    <section class="cf-card"><h4 class="cf-section-title">${icon('activity', 14)} 反馈与动态（${rows.length}）</h4>
      <div class="pcard-feeds">${rows.map(f => `<div class="pcard-feed"><div class="pcard-feed-head">${UI.avatar(f.user, 'sm')}<b>${UI.esc(f.user)}</b>${UI.tag(f.type, f.type === '评论' ? 'blue' : f.type === '反馈' ? 'orange' : 'green')}<span class="text-3 f12">${dstr(f.createdAt)}</span><div class="spacer"></div><button class="btn btn-xs" data-a="feed-reply" data-id="${f.id}">回复</button><button class="btn btn-xs btn-danger" data-a="feed-del" data-id="${f.id}">删除</button></div>
        <div class="pcard-feed-content">${UI.esc(f.content)}</div>
        ${(f.replies || []).map(r => `<div class="pcard-feed-reply"><b>${UI.esc(r.user)}</b><span>${UI.esc(r.content)}</span><i>${r.time || ''}</i></div>`).join('')}
      </div>`).join('') || '<div class="text-3 f12">暂无反馈，发布第一条项目动态</div>'}</div>
    </section>
  </div>`;
}

/* ---------------- 页签：项目开票 ---------------- */
function tabInvoice(p) {
  const contracts = projectContracts(Biz, p);
  const invoices = projectInvoices(Biz, p);
  const totalInv = invoices.reduce((s, i) => s + (Number(i.amount) || 0), 0);
  return `<div class="pcard-tab-pad">
    <div class="pcard-toolbar">${chips([{ label: '关联合同', value: contracts.length + ' 份' }, { label: '已开票', value: wan(totalInv) + ' 万元', cls: 'green' }, { label: '待开票', value: wan(contracts.reduce((s, c) => s + Math.max(0, (Number(c.amount) || 0) - (Number(c.invoiced) || 0)), 0)) + ' 万元', cls: 'orange' }, { label: '发票数', value: invoices.length }])}</div>
    <section class="cf-card"><h4 class="cf-section-title">${icon('file-pen-line', 14)} 项目合同开票情况</h4>${tbl([
      { title: '合同名称', render: (c) => `<span class="link-btn" data-a="goto-contract" data-id="${c.id}">${UI.esc(c.name)}</span>` },
      { title: '合同编号', w: '170px', render: (c) => `<span class="mono text-2">${c.code}</span>` },
      { title: '合同金额', w: '130px', cls: 'cell-money', render: (c) => fmt(c.amount) },
      { title: '已开票', w: '130px', cls: 'cell-money', render: (c) => fmt(c.invoiced) },
      { title: '待开票', w: '130px', cls: 'cell-money', render: (c) => `<span class="text-gold">${fmt(Math.max(0, (Number(c.amount) || 0) - (Number(c.invoiced) || 0)))}</span>` },
      { title: '状态', w: '90px', render: (c) => UI.tag(c.status, c.status === '执行中' ? 'green' : 'blue') },
      { title: '操作', w: '120px', render: (c) => `<button class="btn btn-xs btn-primary" data-a="invoice" data-id="${c.id}">登记开票</button>` }
    ], contracts, '暂无关联合同，请先在采购合同中关联')}</section>
    <section class="cf-card"><h4 class="cf-section-title">${icon('receipt', 14)} 发票记录</h4>${tbl([
      { title: '发票号码', w: '180px', render: (i) => `<span class="mono">${i.code || i.id}</span>` },
      { title: '发票类型', w: '150px', render: (i) => UI.esc(i.type) },
      { title: '开票金额', w: '130px', cls: 'cell-money', render: (i) => fmt(i.amount) },
      { title: '税率', w: '70px', render: (i) => (i.taxRate || 6) + '%' },
      { title: '开票日期', w: '110px', render: (i) => `<span class="mono text-2">${dstr(i.issueDate)}</span>` },
      { title: '状态', w: '90px', render: (i) => UI.tag(i.status || '已开票', 'green') }
    ], invoices, '暂无发票记录')}</section>
  </div>`;
}

/* ---------------- 页签：项目结算 ---------------- */
function tabSettle(p) {
  const contracts = projectContracts(Biz, p);
  const settlements = arrOf('projectSettlements', p.id);
  const payments = projectPayments(Biz, p);
  const amount = contracts.reduce((s, c) => s + (Number(c.amount) || 0), 0);
  const received = contracts.reduce((s, c) => s + (Number(c.received) || 0), 0);
  return `<div class="pcard-tab-pad">
    <div class="pcard-toolbar">${chips([{ label: '合同应收', value: wan(amount) + ' 万元' }, { label: '已收', value: wan(received) + ' 万元', cls: 'green' }, { label: '未收', value: wan(amount - received) + ' 万元', cls: 'orange' }, { label: '结算单', value: settlements.length }])}
      <div class="spacer"></div><button class="btn btn-sm btn-primary" data-a="add" data-kind="settle">${icon('plus', 13)} 新增结算单</button></div>
    <section class="cf-card"><h4 class="cf-section-title">${icon('file-check', 14)} 合同收款与结算</h4>${tbl([
      { title: '合同名称', render: (c) => `<span class="link-btn" data-a="goto-contract" data-id="${c.id}">${UI.esc(c.name)}</span>` },
      { title: '合同金额', w: '130px', cls: 'cell-money', render: (c) => fmt(c.amount) },
      { title: '已收款', w: '130px', cls: 'cell-money', render: (c) => fmt(c.received) },
      { title: '未收金额', w: '130px', cls: 'cell-money', render: (c) => `<span class="text-gold">${fmt(Math.max(0, (Number(c.amount) || 0) - (Number(c.received) || 0)))}</span>` },
      { title: '收款进度', w: '160px', render: (c) => `<div class="pcard-progress-line">${UI.progress(c.amount ? Math.round((c.received || 0) / c.amount * 100) : 0, 'green')}<b>${c.amount ? Math.round((c.received || 0) / c.amount * 100) : 0}%</b></div>` },
      { title: '操作', w: '120px', render: (c) => `<button class="btn btn-xs btn-primary" data-a="receive" data-id="${c.id}">登记收款</button>` }
    ], contracts, '暂无关联合同')}</section>
    <section class="cf-card"><h4 class="cf-section-title">${icon('receipt', 14)} 结算单</h4>${tbl([
      { title: '结算单', render: (s) => `${UI.esc(s.contractName || '')} · ${UI.esc(s.period || '')}` },
      { title: '应收金额', w: '130px', cls: 'cell-money', render: (s) => fmt(s.amount) },
      { title: '已收金额', w: '130px', cls: 'cell-money', render: (s) => fmt(s.received) },
      { title: '结算状态', w: '100px', render: (s) => UI.tag(s.status, s.status === '已结算' ? 'green' : s.status === '结算中' ? 'orange' : 'gray') },
      { title: '日期', w: '110px', render: (s) => `<span class="mono text-2">${dstr(s.date)}</span>` },
      { title: '操作', w: '280px', render: (s) => `${s.status !== '已结算' ? `<button class="btn btn-xs btn-primary" data-a="status" data-kind="settle" data-id="${s.id}" data-status="${s.status === '待结算' ? '结算中' : '已结算'}">${s.status === '待结算' ? '发起结算' : '完成结算'}</button>` : ''}<button class="btn btn-xs" data-a="edit" data-kind="settle" data-id="${s.id}">编辑</button><button class="btn btn-xs btn-danger" data-a="del" data-kind="settle" data-id="${s.id}">删除</button>` }
    ], settlements, '暂无结算单')}</section>
    <section class="cf-card"><h4 class="cf-section-title">${icon('coins', 14)} 收款记录</h4>${tbl([
      { title: '收款单号', w: '170px', render: (x) => `<span class="mono">${x.code || x.id}</span>` },
      { title: '合同名称', render: (x) => UI.esc(x.contractName) },
      { title: '金额', w: '130px', cls: 'cell-money', render: (x) => fmt(x.amount) },
      { title: '收款日期', w: '110px', render: (x) => `<span class="mono text-2">${dstr(x.date)}</span>` },
      { title: '状态', w: '90px', render: (x) => UI.tag(x.status || '已到账', 'green') }
    ], payments, '暂无收款记录')}</section>
  </div>`;
}

/* ---------------- 页签：项目验收 ---------------- */
function tabAcceptance(p) {
  const acc = p.acceptance || { status: '待验收' };
  const flows = projectFlowInstances(p).filter(i => i.form && i.form.kind === 'acceptance');
  const pending = projectPendingTasks(p);
  const canSubmit = ['进行中', '验收审批中'].includes(p.status) && (p.progress || 0) >= 60;
  return `<div class="pcard-tab-pad">
    ${chips([{ label: '验收状态', value: acc.status, cls: acc.status === '已验收' ? 'green' : acc.status === '验收驳回' ? 'red' : 'orange' }, { label: '项目进度', value: p.progress + '%' }, { label: '验收日期', value: dstr(acc.date) }, { label: '验收材料', value: (acc.files || []).length + ' 份' }])}
    <div class="pcard-toolbar">
      <button class="btn btn-sm btn-primary" data-a="acceptance-submit" ${canSubmit ? '' : 'disabled title="项目进度需达到 60% 以上且无未处理待办"'} >${icon('send', 13)} 提交验收申请（f008）</button>
      <button class="btn btn-sm" data-a="add" data-kind="accept-file">${icon('upload', 13)} 添加验收材料</button>
      <button class="btn btn-sm" data-a="progress-update">${icon('edit-3', 13)} 更新项目进度</button>
      <button class="btn btn-sm" data-a="flow-center">${icon('git-branch', 13)} 发起验收流程</button>
      <button class="btn btn-sm" data-a="progress-open">${icon('gantt', 13)} 甘特图调整计划</button>
      <span class="text-3 f12">项目进度需达到 60% 以上方可提交验收，审批通过后进度置 100% 并自动结项。</span></div>
    ${pending.length ? `<section class="cf-card pjb-pending"><h4 class="cf-section-title">${icon('timer', 14)} 待办审批（${pending.length}）</h4>${pending.map(t => `<div class="pjb-pending-row"><div class="pjb-pending-main"><b>${UI.esc(t.nodeName)}</b><span class="text-3 f12">${UI.esc(t.assignee)} · ${UI.esc(t.title)}</span></div><div class="row-gap"><button class="btn btn-xs btn-primary" data-a="approve" data-inst="${t.instanceId}">同意</button><button class="btn btn-xs btn-danger" data-a="reject" data-inst="${t.instanceId}">驳回</button></div></div>`).join('')}</section>` : ''}
    <section class="cf-card"><h4 class="cf-section-title">${icon('check-circle', 14)} 验收信息</h4>
      <div class="pcard-grid2">
        <div class="detail-list">
          ${[['验收状态', UI.tag(acc.status, acc.status === '已验收' ? 'green' : acc.status === '验收驳回' ? 'red' : 'gray')], ['验收结论', UI.esc(acc.conclusion || (acc.status === '已验收' ? '项目交付物验收通过' : '待验收'))], ['验收日期', `<span class="mono">${dstr(acc.date)}</span>`], ['验收材料', (acc.files || []).map(f => `<span class="tag tag-blue">${UI.esc(f)}</span>`).join(' ') || '--']]
            .map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${v}</b></div>`).join('')}
        </div>
        <div>${flows.length ? flows.map(inst => `<div class="pjb-flow-item"><div class="pjb-flow-head"><b>${UI.esc(inst.title || inst.flowName)}</b>${UI.tag(inst.status === 'approved' ? '已办结' : inst.status === 'rejected' ? '已驳回' : '审批中', inst.status === 'approved' ? 'green' : inst.status === 'rejected' ? 'red' : 'blue')}</div>
          <div class="timeline mt8">${(inst.history || []).map(h => `<div class="timeline-item done"><span class="timeline-dot"></span><div class="timeline-title">${UI.esc(h.node)} · ${UI.esc(h.user)}</div><div class="timeline-meta">${h.time} · ${UI.esc(h.action)}</div></div>`).join('')}</div></div>`).join('') : '<div class="text-3 f12">尚未发起验收审批</div>'}</div>
      </div>
    </section>
  </div>`;
}

/* ---------------- 页签：采购需求 ---------------- */
function tabPurchase(p) {
  const rows = Biz.all('purchaseRequests').filter(r => r.projectId === p.id);
  return `<div class="pcard-tab-pad">
    <div class="pcard-toolbar">${chips([{ label: '采购需求', value: rows.length }, { label: '审批中', value: rows.filter(r => r.status === '审批中').length, cls: 'blue' }, { label: '已通过', value: rows.filter(r => ['已通过', '已转订单'].includes(r.status)).length, cls: 'green' }])}
      <div class="spacer"></div><button class="btn btn-sm btn-primary" data-a="add" data-kind="purchaseReq">${icon('plus', 13)} 新增采购需求</button></div>
    <section class="cf-card">${tbl([
      { title: '需求编号', w: '130px', render: (r) => `<span class="mono text-2">${r.code}</span>` },
      { title: '采购内容', render: (r) => UI.esc(r.title) },
      { title: '需求类型', w: '100px', render: (r) => UI.tag(r.type, 'blue') },
      { title: '金额', w: '120px', cls: 'cell-money', render: (r) => fmt(r.amount) },
      { title: '申请人', w: '100px', render: (r) => UI.esc(r.applicant) },
      { title: '状态', w: '90px', render: (r) => UI.tag(r.status, r.status === '已通过' ? 'green' : r.status === '审批中' ? 'blue' : 'gray') },
      { title: '操作', w: '310px', render: (r) => `${r.status === '草稿' ? `<button class="btn btn-xs btn-primary" data-a="flow-record" data-flow="f009" data-kind="purchaseReq" data-id="${r.id}">发起审批(f009)</button>` : ''}${r.status === '审批中' ? flowBtns(r.instanceId) : ''}<button class="btn btn-xs" data-a="edit" data-kind="purchaseReq" data-id="${r.id}">编辑</button><button class="btn btn-xs btn-danger" data-a="del" data-kind="purchaseReq" data-id="${r.id}">删除</button>` }
    ], rows, '暂无采购需求')}</section>
  </div>`;
}

/* ---------------- 页签：采购招标 ---------------- */
function tabTender(p) {
  const rows = Biz.all('purchaseInquiries').filter(r => r.projectId === p.id || r.projectName === p.name);
  return `<div class="pcard-tab-pad">
    <div class="pcard-toolbar">${chips([{ label: '招标/询价', value: rows.length }, { label: '比价中', value: rows.filter(r => r.status === '比价中').length, cls: 'orange' }, { label: '已完成', value: rows.filter(r => r.status === '已完成').length, cls: 'green' }])}
      <div class="spacer"></div><button class="btn btn-sm btn-primary" data-a="add" data-kind="inquiry">${icon('plus', 13)} 新建询价</button></div>
    <section class="cf-card">${tbl([
      { title: '询价单号', w: '130px', render: (r) => `<span class="mono text-2">${r.code || r.id}</span>` },
      { title: '询价主题', render: (r) => UI.esc(r.title) },
      { title: '参与供应商', render: (r) => (r.suppliers || []).map(s => `<span class="tag tag-gray">${UI.esc(s)}</span>`).join(' '), w: '260px' },
      { title: '报价', w: '160px', render: (r) => (r.quotes || []).map(q => `<span class="mono text-2">${fmt(q)}</span>`).join(' / ') || '--' },
      { title: '状态', w: '90px', render: (r) => UI.tag(r.status, r.status === '已完成' ? 'green' : 'orange') },
      { title: '截止日期', w: '110px', render: (r) => `<span class="mono text-2">${dstr(r.deadline)}</span>` },
      { title: '操作', w: '220px', render: (r) => `${r.status !== '已完成' ? `<button class="btn btn-xs btn-primary" data-a="status" data-kind="inquiry" data-id="${r.id}" data-status="已完成">完成比价</button>` : ''}<button class="btn btn-xs" data-a="edit" data-kind="inquiry" data-id="${r.id}">编辑</button><button class="btn btn-xs btn-danger" data-a="del" data-kind="inquiry" data-id="${r.id}">删除</button>` }
    ], rows, '暂无采购招标记录')}</section>
  </div>`;
}

/* ---------------- 页签：采购合同 ---------------- */
function tabContract(p) {
  const rows = Biz.all('contracts').filter(c => c.projectId === p.id || c.id === p.contractId);
  const linkedIds = new Set(rows.map(r => r.id));
  const candidates = Biz.all('contracts').filter(c => !c.projectId && !linkedIds.has(c.id)).slice(0, 30);
  return `<div class="pcard-tab-pad">
    <div class="pcard-toolbar">${chips([{ label: '项目合同', value: rows.length }, { label: '合同金额', value: wan(rows.reduce((s, c) => s + (Number(c.amount) || 0), 0)) + ' 万元' }, { label: '已收款', value: wan(rows.reduce((s, c) => s + (Number(c.received) || 0), 0)) + ' 万元', cls: 'green' }])}
      <div class="spacer"></div><button class="btn btn-sm btn-primary" data-a="link-contract">${icon('link', 13)} 关联合同</button></div>
    <section class="cf-card">${tbl([
      { title: '合同名称', render: (c) => `<span class="link-btn" data-a="goto-contract" data-id="${c.id}">${UI.esc(c.name)}</span>` },
      { title: '合同编号', w: '170px', render: (c) => `<span class="mono text-2">${c.code}</span>` },
      { title: '合同类型', w: '100px', render: (c) => UI.tag(c.type, c.type === '采购合同' ? 'orange' : 'blue') },
      { title: '合同金额', w: '130px', cls: 'cell-money', render: (c) => fmt(c.amount) },
      { title: '已收款', w: '130px', cls: 'cell-money', render: (c) => fmt(c.received) },
      { title: '已开票', w: '130px', cls: 'cell-money', render: (c) => fmt(c.invoiced) },
      { title: '状态', w: '90px', render: (c) => UI.tag(c.status, c.status === '执行中' ? 'green' : 'blue') },
      { title: '操作', w: '130px', render: (c) => `<button class="btn btn-xs" data-a="goto-contract" data-id="${c.id}">查看合同</button>` }
    ], rows, '暂无关联合同')}</section>
    <section class="cf-card"><h4 class="cf-section-title">${icon('link', 14)} 可关联合同（未关联项目）</h4>
      ${tbl([
        { title: '合同名称', render: (c) => UI.esc(c.name) },
        { title: '客户', w: '200px', render: (c) => UI.esc(c.customerName || c.customer) },
        { title: '金额', w: '130px', cls: 'cell-money', render: (c) => fmt(c.amount) },
        { title: '操作', w: '120px', render: (c) => `<button class="btn btn-xs btn-primary" data-a="link-contract-do" data-id="${c.id}">关联</button>` }
      ], candidates.slice(0, 6), '暂无可关联合同')}
    </section>
  </div>`;
}

/* ---------------- 页签：交流记录 ---------------- */
function tabComm(p) {
  const rows = arrOf('projectComms', p.id).slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
  return `<div class="pcard-tab-pad">
    <div class="pcard-toolbar">${chips([{ label: '交流记录', value: rows.length }, { label: '会议', value: rows.filter(r => r.type === '会议').length }, { label: '客户沟通', value: rows.filter(r => r.type === '电话' || r.type === '拜访').length, cls: 'blue' }])}
      <div class="spacer"></div><button class="btn btn-sm btn-primary" data-a="add" data-kind="comm">${icon('plus', 13)} 新增交流记录</button></div>
    <section class="cf-card">${tbl([
      { title: '类型', w: '80px', render: (r) => UI.tag(r.type, r.type === '会议' ? 'purple' : 'blue') },
      { title: '主题', render: (r) => UI.esc(r.title) },
      { title: '客户', w: '180px', render: (r) => UI.esc(r.customer || '--') },
      { title: '联系人', w: '100px', render: (r) => UI.esc(r.contact || '--') },
      { title: '日期', w: '110px', render: (r) => `<span class="mono text-2">${dstr(r.date)}</span>` },
      { title: '沟通内容', render: (r) => `<span class="ellipsis" style="display:block;max-width:240px" title="${UI.esc(r.content || '')}">${UI.esc(r.content || '')}</span>` },
      { title: '操作', w: '130px', render: (r) => `<button class="btn btn-xs" data-a="edit" data-kind="comm" data-id="${r.id}">编辑</button><button class="btn btn-xs btn-danger" data-a="del" data-kind="comm" data-id="${r.id}">删除</button>` }
    ], rows, '暂无交流记录')}</section>
  </div>`;
}

/* ---------------- 页签：商旅价格趋势 ---------------- */
function tabTravel(p) {
  const rows = arrOf('projectTravels', p.id).slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const total = rows.reduce((s, r) => s + (Number(r.amount) || 0), 0);
  return `<div class="pcard-tab-pad">
    <div class="pcard-toolbar">${chips([{ label: '差旅记录', value: rows.length }, { label: '差旅费用', value: fmt(total) + ' 元' }, { label: '人均', value: fmt(rows.length ? total / rows.length : 0) + ' 元', cls: 'blue' }])}
      <div class="spacer"></div><button class="btn btn-sm btn-primary" data-a="add" data-kind="travel">${icon('plus', 13)} 新增差旅</button></div>
    <section class="cf-card"><h4 class="cf-section-title">${icon('line-chart', 14)} 商旅价格趋势（元/月）</h4>${chartBox('pcTravelTrend')}</section>
    <section class="cf-card">${tbl([
      { title: '出差人', w: '110px', render: (r) => userTag(r.traveler) },
      { title: '行程', w: '180px', render: (r) => `${UI.esc(r.from)} → ${UI.esc(r.to)}` },
      { title: '出差事由', render: (r) => UI.esc(r.purpose) },
      { title: '日期', w: '110px', render: (r) => `<span class="mono text-2">${dstr(r.date)}</span>` },
      { title: '金额（元）', w: '120px', cls: 'cell-money', render: (r) => fmt(r.amount) },
      { title: '类型', w: '80px', render: (r) => UI.tag(r.type || '差旅', 'blue') },
      { title: '状态', w: '90px', render: (r) => UI.tag(r.status || '已完成', 'green') },
      { title: '操作', w: '130px', render: (r) => `<button class="btn btn-xs" data-a="edit" data-kind="travel" data-id="${r.id}">编辑</button><button class="btn btn-xs btn-danger" data-a="del" data-kind="travel" data-id="${r.id}">删除</button>` }
    ], rows, '暂无差旅台账')}</section>
  </div>`;
}

const TAB_RENDER = {
  overview: tabOverview, info: tabInfo, progress: tabProgress, org: tabOrg, task: tabTask, budget: tabBudget,
  cost: tabCost, doc: tabDoc, risk: tabRisk, share: tabShare, stage: tabStage, feed: tabFeed,
  invoice: tabInvoice, settle: tabSettle, acceptance: tabAcceptance, purchase: tabPurchase, tender: tabTender,
  contract: tabContract, comm: tabComm, travel: tabTravel
};

/* ---------------- 图表 ---------------- */
function mountCharts(p) {
  try {
    if (document.querySelector('[data-echart="pcCash"]')) {
      const t = projectCashTrend(Biz, p);
      C.render('pcCash', C.line({ categories: t.categories, showLegend: true, series: [
        { name: '回款', data: t.received, color: '#2f7fe0' }, { name: '开票', data: t.invoiced, color: '#23b7e5' }
      ] }));
    }
    const costMap = costByType(p);
    const costData = Object.keys(costMap).filter(k => costMap[k] > 0).map((k, i) => ({ name: k + '成本', value: costMap[k], itemStyle: { color: ['#2f7fe0', '#f2a93b', '#7a6ff0', '#23b7e5', '#21b3a3'][i % 5] } }));
    if (document.querySelector('[data-echart="pcOverviewCost"]')) C.render('pcOverviewCost', C.donut({ data: costData, centerText: wan(costData.reduce((s, d) => s + d.value, 0)), centerSub: '成本（万元）', radius: ['52%', '74%'], showLegend: true }));
    if (document.querySelector('[data-echart="pcCostDist"]')) C.render('pcCostDist', C.donut({ data: costData, centerText: wan(costData.reduce((s, d) => s + d.value, 0)), centerSub: '成本（万元）', radius: ['52%', '74%'], showLegend: true, legendRight: true }));
    if (document.querySelector('[data-echart="pcTravelTrend"]')) {
      const t = projectTravelTrend(Biz, p);
      C.render('pcTravelTrend', C.line({ categories: t.categories, showLegend: true, series: [
        { name: '差旅台账', data: t.travel, color: '#2f7fe0' }, { name: '差旅报销', data: t.claim, color: '#f2a93b' }
      ] }));
    }
  } catch (e) { console.warn('[project-card chart]', e.message); }
}

/* ---------------- 流程与业务操作 ---------------- */
function notifyAudit(title, detail, action) {
  Biz.notify({ type: '项目', title, detail, link: '/boards/project' });
  Biz.audit(action || '项目', detail);
}
function startProjectFlow(p, flowKey, { title, related, form, pointer, statusPatch } = {}) {
  const inst = Biz.startFlow(flowKey, { title, amount: p.amount, related, form });
  if (pointer) Biz.update('projects', p.id, pointer(inst));
  if (statusPatch) Biz.update('projects', p.id, statusPatch(inst));
  notifyAudit(title, inst.flowName + ' · ' + inst.code, '项目');
  return inst;
}

function openFlowCenter(p) {
  const risks = arrOf('projectRisks', p.id).filter(r => ['待上报', '已驳回'].includes(r.status));
  const issues = arrOf('projectIssues', p.id).filter(i => i.status !== '已解决' && !i.escalated);
  const weeklies = arrOf('projectWeekly', p.id).filter(w => ['待提交', '已退回'].includes(w.status));
  const docs = arrOf('projectDocs', p.id).filter(d => d.status === '已上传');
  UI.modal({
    title: '发起项目流程 · ' + p.name, size: 'lg',
    body: `<div class="pcard-flow-center">
      <div class="pcard-flow-group"><div class="pcard-flow-title">快速发起</div>
        <div class="pcard-flow-row"><div><b>项目立项审批（f007）</b><span>草稿项目提交立项，审批通过后激活</span></div><button class="btn btn-xs btn-primary" data-fquick="f007" ${p.status !== '草稿' ? 'disabled' : ''}>发起</button></div>
        <div class="pcard-flow-row"><div><b>项目计划审批（f051）</b><span>提交项目计划，审批通过后计划确认</span></div><button class="btn btn-xs btn-primary" data-fquick="f051" ${p.planStatus === '已确认' ? 'disabled' : ''}>发起</button></div>
        <div class="pcard-flow-row"><div><b>项目验收审批（f008）</b><span>提交验收（kind=acceptance），通过后结项</span></div><button class="btn btn-xs btn-primary" data-fquick="f008" ${!['进行中', '验收审批中'].includes(p.status) || (p.progress || 0) < 60 ? 'disabled' : ''}>发起</button></div>
        <div class="pcard-flow-row"><div><b>项目变更审批（f008）</b><span>发起项目范围/工期/金额变更，审批通过后自动生效</span></div><button class="btn btn-xs btn-primary" data-fchange>发起</button></div>
      </div>
      <div class="pcard-flow-group"><div class="pcard-flow-title">选择业务单据发起</div>
        <div class="pcard-flow-row"><div><b>项目风险上报（f052）</b><span>从风险台账选择后发起上报</span></div><select class="select" id="pcFlowRisk" style="width:220px">${risks.map(r => `<option value="${r.id}">${UI.esc(r.title)}</option>`).join('') || '<option value="">暂无可上报风险</option>'}</select><button class="btn btn-xs btn-primary" data-frecord="f052" data-select="pcFlowRisk">发起</button></div>
        <div class="pcard-flow-row"><div><b>项目问题升级（f053）</b><span>从问题清单选择后发起升级</span></div><select class="select" id="pcFlowIssue" style="width:220px">${issues.map(i => `<option value="${i.id}">${UI.esc(i.title)}</option>`).join('') || '<option value="">暂无可升级问题</option>'}</select><button class="btn btn-xs btn-primary" data-frecord="f053" data-select="pcFlowIssue">发起</button></div>
        <div class="pcard-flow-row"><div><b>项目周报审核（f054）</b><span>选择待提交周报发起审核</span></div><select class="select" id="pcFlowWeekly" style="width:220px">${weeklies.map(w => `<option value="${w.id}">${UI.esc(w.projectName + ' ' + w.week)}</option>`).join('') || '<option value="">暂无待提交周报</option>'}</select><button class="btn btn-xs btn-primary" data-frecord="f054" data-select="pcFlowWeekly">发起</button></div>
        <div class="pcard-flow-row"><div><b>项目文档归档（f055）</b><span>选择已上传文档发起归档</span></div><select class="select" id="pcFlowDoc" style="width:220px">${docs.map(d => `<option value="${d.id}">${UI.esc(d.name)}</option>`).join('') || '<option value="">暂无待归档文档</option>'}</select><button class="btn btn-xs btn-primary" data-frecord="f055" data-select="pcFlowDoc">发起</button></div>
      </div></div>`,
    foot: `<button class="btn" data-close>关闭</button>`,
    onMount(el, close) {
      el.addEventListener('click', (e) => {
        const changeBtn = e.target.closest('[data-fchange]');
        if (changeBtn) {
          close();
          openForm({
            title: '发起项目变更（f008）', submitText: '提交变更审批', fields: [
              { key: 'title', label: '变更主题', required: true, span: 2, defaultValue: '项目范围变更申请' },
              { key: 'type', label: '变更类型', type: 'select', options: ['范围变更', '工期变更', '金额变更', '技术方案变更'], defaultValue: '范围变更' },
              { key: 'impactDays', label: '影响工期（天）', type: 'number', defaultValue: 0 },
              { key: 'amount', label: '变更金额（元）', type: 'money', defaultValue: 0 },
              { key: 'reason', label: '变更原因', type: 'textarea', required: true, span: 2, defaultValue: '' }
            ],
            onSubmit(data) {
              if (String(data.reason).trim().length < 5) throw new Error('请填写至少 5 个字的变更原因');
              const change = { id: 'pch_' + Date.now().toString(36), title: data.title, type: data.type, impactDays: Number(data.impactDays) || 0, amount: Number(data.amount) || 0, reason: data.reason, date: today(), status: '审批中' };
              const inst = Biz.startFlow('f008', { title: '项目变更：' + p.name + '（' + change.title + '）', amount: p.amount, related: { entity: 'projects', id: p.id }, form: { projectId: p.id, kind: 'change', changeId: change.id, amount: change.amount, impactDays: change.impactDays, reason: change.reason, affectAmount: change.type === '金额变更' } });
              change.flowInstanceId = inst.id;
              Biz.update('projects', p.id, { changes: [change, ...(p.changes || [])] });
              notifyAudit('项目变更审批已发起：' + p.name, change.title, '项目');
              document.querySelectorAll('.modal-mask').forEach(m => m.remove());
              UI.toast('项目变更审批已发起'); refresh();
            }
          });
          return;
        }
        const quick = e.target.closest('[data-fquick]');
        if (quick) {
          const key = quick.dataset.fquick;
          if (key === 'f007') {
            startProjectFlow(p, 'f007', { title: '项目立项审批：' + p.name, related: { entity: 'projects', id: p.id }, form: { projectId: p.id }, statusPatch: (inst) => ({ status: '立项审批中', instanceId: inst.id }) });
          } else if (key === 'f051') {
            startProjectFlow(p, 'f051', { title: '项目计划审批：' + p.name, related: { entity: 'projects', id: p.id }, form: { projectId: p.id }, statusPatch: (inst) => ({ planStatus: '审批中', planInstanceId: inst.id }) });
          } else {
            startProjectFlow(p, 'f008', { title: '项目验收：' + p.name, related: { entity: 'projects', id: p.id }, form: { projectId: p.id, kind: 'acceptance', files: [(p.acceptance && p.acceptance.files && p.acceptance.files[0]) || '项目验收报告.pdf'] }, statusPatch: (inst) => ({ status: '验收审批中', acceptance: { ...(p.acceptance || {}), status: '验收审批中', instanceId: inst.id } }) });
          }
          close(); refresh(); return;
        }
        const rec = e.target.closest('[data-frecord]');
        if (rec) {
          const flowKey = rec.dataset.frecord;
          const sel = el.querySelector('#' + rec.dataset.select);
          const id = sel && sel.value;
          if (!id) return UI.toast('暂无可选业务单据', 'warn');
          if (flowKey === 'f052') {
            const r = Biz.get('projectRisks', id);
            const inst = Biz.startFlow('f052', { title: '项目风险上报：' + r.title, amount: 0, related: { entity: 'projectRisks', id }, form: { riskId: id, projectId: p.id } });
            Biz.update('projectRisks', id, { status: '上报中', instanceId: inst.id });
          } else if (flowKey === 'f053') {
            const i = Biz.get('projectIssues', id);
            const inst = Biz.startFlow('f053', { title: '项目问题升级：' + i.title, amount: 0, related: { entity: 'projectIssues', id }, form: { issueId: id, projectId: p.id } });
            Biz.update('projectIssues', id, { status: '处理中', escalated: true, instanceId: inst.id });
          } else if (flowKey === 'f054') {
            const w = Biz.get('projectWeekly', id);
            const inst = Biz.startFlow('f054', { title: '项目周报审核：' + w.projectName + '（' + w.week + '）', amount: 0, related: { entity: 'projectWeekly', id }, form: { weeklyId: id, projectId: p.id } });
            Biz.update('projectWeekly', id, { status: '审批中', instanceId: inst.id });
          } else if (flowKey === 'f055') {
            const d = Biz.get('projectDocs', id);
            const inst = Biz.startFlow('f055', { title: '项目文档归档：' + d.name, amount: 0, related: { entity: 'projectDocs', id }, form: { docId: id, projectId: p.id } });
            Biz.update('projectDocs', id, { status: '归档审批中', instanceId: inst.id });
          }
          notifyAudit('流程已发起：' + flowKey, '项目卡片发起业务流程', '项目');
          close(); refresh();
        }
      });
    }
  });
}

/* ---------------- 通用表单弹窗 ---------------- */
function modalForm(title, fields, values, onSubmit, submitText = '保存') {
  openForm({
    title, fields, values, submitText,
    onSubmit(data) {
      onSubmit(data);
      document.querySelectorAll('.modal-mask').forEach((m, i, arr) => { if (i === arr.length - 1) m.remove(); });
      UI.toast('操作成功');
      refresh();
    }
  });
}
const field = (key, label, extra = {}) => ({ key, label, ...extra });
const fName = (label, required = true) => ({ key: 'title', label, required, span: 2 });
const fLevel = () => ({ key: 'level', label: '级别', type: 'select', options: ['高', '中', '低'], defaultValue: '中' });
const fOwner = () => ({ key: 'owner', label: '负责人', type: 'user', required: true, defaultValue: Biz.currentUser().name });
const fDate = (label = '日期', value) => ({ key: 'date', label, type: 'date', required: true, defaultValue: value || today() });
const fAmount = (label = '金额（元）', required = true) => ({ key: 'amount', label, type: 'money', required, defaultValue: 0 });

/* ---------------- 各业务对象表单 ---------------- */
const FORMS = {
  org: {
    title: '项目组织成员',
    fields: () => [field('name', '成员姓名', { required: true }), field('dept', '所属部门', { type: 'select', options: ['项目管理部', '数据智能中心', '市场营销部', '客户服务部', '采购管理部', '财务资金部'], defaultValue: '项目管理部' }), field('role', '项目角色', { defaultValue: '项目成员' }), field('responsibility', '职责说明', { type: 'textarea', span: 2 })],
    create: (p, d) => Biz.update('projects', p.id, { projectOrg: [...(p.projectOrg || []), { id: 'porg_' + Date.now().toString(36), ...d }] }),
    update: (p, id, d) => Biz.update('projects', p.id, { projectOrg: (p.projectOrg || []).map(o => o.id === id ? { ...o, ...d } : o) }),
    del: (p, id) => Biz.update('projects', p.id, { projectOrg: (p.projectOrg || []).filter(o => o.id !== id) }),
    get: (p, id) => (p.projectOrg || []).find(o => o.id === id), entity: null
  },
  task: {
    title: '项目任务',
    fields: () => [fName('任务名称'), fOwner(), { key: 'start', label: '开始日期', type: 'date', defaultValue: today() }, { key: 'due', label: '截止日期', type: 'date', required: true, defaultValue: plusDays(14) }, { key: 'priority', label: '优先级', type: 'select', options: ['高', '中', '低'], defaultValue: '中' }, { key: 'status', label: '任务状态', type: 'select', options: ['未开始', '进行中', '已完成'], defaultValue: '未开始' }],
    create: (p, d) => Biz.update('projects', p.id, { tasks: [...(p.tasks || []), { id: 'tk_' + Date.now().toString(36), ...d, doneAt: d.status === '已完成' ? today() : null }] }),
    update: (p, id, d) => Biz.update('projects', p.id, { tasks: (p.tasks || []).map(t => t.id === id ? { ...t, ...d, doneAt: d.status === '已完成' ? (t.doneAt || today()) : null } : t) }),
    del: (p, id) => Biz.update('projects', p.id, { tasks: (p.tasks || []).filter(t => t.id !== id) }),
    get: (p, id) => (p.tasks || []).find(t => t.id === id), nestedKey: 'tasks'
  },
  budget: {
    title: '预算科目',
    fields: () => [{ key: 'subject', label: '预算科目', required: true }, { key: 'typesLabel', label: '关联成本类型', type: 'select', options: COST_TYPES }, { key: 'budget', label: '预算金额（元）', type: 'money', required: true }, { key: 'remark', label: '说明', span: 2 }],
    entity: 'projectBudgets',
    create: (p, d) => Biz.create('projectBudgets', { projectId: p.id, projectName: p.name, subject: d.subject, types: [d.typesLabel || d.subject], budget: Number(d.budget) || 0, remark: d.remark, createdAt: today() }),
    update: (p, id, d) => Biz.update('projectBudgets', id, { subject: d.subject, types: [d.typesLabel || d.subject], budget: Number(d.budget) || 0, remark: d.remark }),
    del: (p, id) => Biz.remove('projectBudgets', id),
    get: (p, id) => Biz.get('projectBudgets', id)
  },
  cost: {
    title: '成本明细',
    fields: () => [{ key: 'type', label: '成本类型', type: 'select', options: COST_TYPES, defaultValue: '其他', required: true }, fName('成本说明'), fAmount('金额（元）'), fDate(), fOwner(), { key: 'source', label: '成本来源', defaultValue: '成本登记' }],
    entity: 'projectCosts',
    create: (p, d) => Biz.create('projectCosts', { projectId: p.id, projectName: p.name, type: d.type, title: d.title, amount: Number(d.amount) || 0, date: d.date, owner: d.owner, source: d.source || '成本登记', remark: '' }),
    update: (p, id, d) => Biz.update('projectCosts', id, { type: d.type, title: d.title, amount: Number(d.amount) || 0, date: d.date, owner: d.owner, source: d.source }),
    del: (p, id) => Biz.remove('projectCosts', id),
    get: (p, id) => Biz.get('projectCosts', id)
  },
  share: {
    title: '共享设置',
    fields: () => [{ key: 'targetType', label: '对象类型', type: 'select', options: ['人员', '部门', '客户'], required: true }, { key: 'targetName', label: '共享对象', required: true }, { key: 'permission', label: '权限', type: 'select', options: SHARE_PERMISSIONS, defaultValue: '查看' }],
    entity: 'projectShares',
    create: (p, d) => Biz.create('projectShares', { projectId: p.id, projectName: p.name, ...d, createdAt: today() }),
    update: (p, id, d) => Biz.update('projectShares', id, d),
    del: (p, id) => Biz.remove('projectShares', id),
    get: (p, id) => Biz.get('projectShares', id)
  },
  stage: {
    title: '阶段设置',
    fields: () => [{ key: 'name', label: '阶段名称', required: true }, { key: 'order', label: '排序', type: 'number', defaultValue: 1 }, { key: 'planDate', label: '计划日期', type: 'date' }, { key: 'desc', label: '阶段描述', type: 'textarea', span: 2 }],
    entity: 'projectStages',
    create: (p, d) => Biz.create('projectStages', { projectId: p.id, projectName: p.name, name: d.name, order: Number(d.order) || 1, planDate: d.planDate || today(), desc: d.desc || d.name + '阶段', status: '未开始' }),
    update: (p, id, d) => Biz.update('projectStages', id, { name: d.name, order: Number(d.order) || 1, planDate: d.planDate, desc: d.desc }),
    del: (p, id) => Biz.remove('projectStages', id),
    get: (p, id) => Biz.get('projectStages', id)
  },
  comm: {
    title: '交流记录',
    fields: () => [{ key: 'type', label: '交流类型', type: 'select', options: COMM_TYPES, defaultValue: '会议' }, { key: 'title', label: '交流主题', required: true }, { key: 'customer', label: '关联客户', defaultValue: p => p.customer }, { key: 'contact', label: '联系人' }, fDate('交流日期'), fOwner(), { key: 'content', label: '沟通内容', type: 'textarea', span: 2 }, { key: 'nextAction', label: '下一步', defaultValue: '' }],
    entity: 'projectComms',
    create: (p, d) => Biz.create('projectComms', { projectId: p.id, projectName: p.name, type: d.type, title: d.title, customer: d.customer || p.customer, contact: d.contact || '', date: d.date, user: d.owner || Biz.currentUser().name, content: d.content || '', nextAction: d.nextAction || '' }),
    update: (p, id, d) => Biz.update('projectComms', id, { type: d.type, title: d.title, customer: d.customer, contact: d.contact, date: d.date, user: d.owner, content: d.content, nextAction: d.nextAction }),
    del: (p, id) => Biz.remove('projectComms', id),
    get: (p, id) => Biz.get('projectComms', id)
  },
  travel: {
    title: '差旅台账',
    fields: () => [{ key: 'traveler', label: '出差人', type: 'user', required: true, defaultValue: Biz.currentUser().name }, { key: 'from', label: '出发地', required: true, defaultValue: '上海' }, { key: 'to', label: '目的地', required: true, defaultValue: '北京' }, fDate('出差日期'), { key: 'purpose', label: '出差事由', required: true, span: 2 }, fAmount('费用（元）'), { key: 'type', label: '类型', type: 'select', options: ['差旅', '行程'], defaultValue: '差旅' }],
    entity: 'projectTravels',
    create: (p, d) => Biz.create('projectTravels', { projectId: p.id, projectName: p.name, traveler: d.traveler, from: d.from, to: d.to, date: d.date, purpose: d.purpose, amount: Number(d.amount) || 0, type: d.type, status: '已完成', remark: '项目差旅台账' }),
    update: (p, id, d) => Biz.update('projectTravels', id, { traveler: d.traveler, from: d.from, to: d.to, date: d.date, purpose: d.purpose, amount: Number(d.amount) || 0, type: d.type }),
    del: (p, id) => Biz.remove('projectTravels', id),
    get: (p, id) => Biz.get('projectTravels', id)
  },
  settle: {
    title: '结算单',
    fields: () => [{ key: 'contractName', label: '关联合同', required: true }, { key: 'period', label: '结算期次', defaultValue: '第1期结算' }, fAmount('应收金额（元）'), fAmount2 => fAmount2, { key: 'received', label: '已收金额（元）', type: 'money', defaultValue: 0 }, fDate('结算日期')],
    entity: 'projectSettlements',
    create: (p, d) => Biz.create('projectSettlements', { projectId: p.id, projectName: p.name, contractName: d.contractName, period: d.period, amount: Number(d.amount) || 0, received: Number(d.received) || 0, status: (Number(d.received) || 0) >= (Number(d.amount) || 0) && Number(d.amount) > 0 ? '已结算' : '待结算', date: d.date }),
    update: (p, id, d) => Biz.update('projectSettlements', id, { contractName: d.contractName, period: d.period, amount: Number(d.amount) || 0, received: Number(d.received) || 0, date: d.date }),
    del: (p, id) => Biz.remove('projectSettlements', id),
    get: (p, id) => Biz.get('projectSettlements', id)
  },
  doc: {
    title: '项目文件',
    fields: () => [fName('文件名称'), { key: 'folder', label: '文件夹', type: 'select', options: ['立项资料', '需求资料', '设计资料', '测试资料', '验收资料', '过程资料'], defaultValue: '过程资料' }, { key: 'category', label: '文件分类', type: 'select', options: ['立项文档', '需求文档', '设计文档', '测试文档', '交付文档', '验收文档', '过程文档', '会议文档'], defaultValue: '过程文档' }, { key: 'size', label: '文件大小', defaultValue: '1.2 MB' }],
    entity: 'projectDocs',
    create: (p, d) => Biz.create('projectDocs', { projectId: p.id, projectName: p.name, name: d.title, folder: d.folder, category: d.category, size: d.size, uploader: Biz.currentUser().name, uploadDate: today(), downloads: 0, status: '已上传' }),
    update: (p, id, d) => Biz.update('projectDocs', id, { name: d.title, folder: d.folder, category: d.category, size: d.size }),
    del: (p, id) => Biz.remove('projectDocs', id),
    get: (p, id) => Biz.get('projectDocs', id)
  },
  risk: {
    title: '项目风险',
    fields: () => [fName('风险描述'), fLevel(), { key: 'probability', label: '发生概率（%）', type: 'number', defaultValue: 50 }, { key: 'impact', label: '影响维度', type: 'select', options: ['进度', '成本', '范围', '质量', '回款', '资源'], defaultValue: '进度' }, fOwner(), { key: 'mitigation', label: '应对措施', type: 'textarea', span: 2 }],
    entity: 'projectRisks',
    create: (p, d) => Biz.create('projectRisks', { projectId: p.id, projectName: p.name, title: d.title, level: d.level, probability: Number(d.probability) || 50, impact: d.impact, owner: d.owner, mitigation: d.mitigation || '待制定', status: '待上报', createdAt: today() }),
    update: (p, id, d) => Biz.update('projectRisks', id, { title: d.title, level: d.level, probability: Number(d.probability) || 50, impact: d.impact, owner: d.owner, mitigation: d.mitigation }),
    del: (p, id) => Biz.remove('projectRisks', id),
    get: (p, id) => Biz.get('projectRisks', id)
  },
  issue: {
    title: '项目问题',
    fields: () => [fName('问题描述'), fLevel(), fOwner(), { key: 'dueDate', label: '期望解决日期', type: 'date', defaultValue: plusDays(7) }, { key: 'description', label: '详细说明', type: 'textarea', span: 2 }],
    entity: 'projectIssues',
    create: (p, d) => Biz.create('projectIssues', { projectId: p.id, projectName: p.name, title: d.title, level: d.level, owner: d.owner, dueDate: d.dueDate, description: d.description, status: '待处理', createdAt: today() }),
    update: (p, id, d) => Biz.update('projectIssues', id, { title: d.title, level: d.level, owner: d.owner, dueDate: d.dueDate, description: d.description }),
    del: (p, id) => Biz.remove('projectIssues', id),
    get: (p, id) => Biz.get('projectIssues', id)
  },
  purchaseReq: {
    title: '采购需求',
    fields: () => [fName('采购内容'), { key: 'type', label: '需求类型', type: 'select', options: ['采购需求', '采购申请'], defaultValue: '采购需求' }, fAmount('预算金额（元）'), { key: 'deadline', label: '期望到货日期', type: 'date', defaultValue: plusDays(15) }, { key: 'remark', label: '需求说明', type: 'textarea', span: 2 }],
    entity: 'purchaseRequests',
    create: (p, d) => Biz.create('purchaseRequests', { code: Biz.nextCode('CGXQ', 'purchase'), projectId: p.id, projectName: p.name, title: d.title, type: d.type, amount: Number(d.amount) || 0, applicant: Biz.currentUser().name, dept: Biz.currentUser().dept, status: '草稿', createdAt: today(), deadline: d.deadline, items: [{ name: d.title, qty: 1, price: Number(d.amount) || 0 }], remark: d.remark }),
    update: (p, id, d) => Biz.update('purchaseRequests', id, { title: d.title, type: d.type, amount: Number(d.amount) || 0, deadline: d.deadline, remark: d.remark }),
    del: (p, id) => Biz.remove('purchaseRequests', id),
    get: (p, id) => Biz.get('purchaseRequests', id)
  },
  inquiry: {
    title: '采购招标',
    fields: () => [fName('询价主题'), { key: 'description', label: '询价说明', type: 'textarea', span: 2 }, { key: 'deadline', label: '报价截止日期', type: 'date', defaultValue: plusDays(7) }],
    entity: 'purchaseInquiries',
    create: (p, d) => Biz.create('purchaseInquiries', { code: 'XJ' + Date.now().toString(36).toUpperCase().slice(-6), projectId: p.id, projectName: p.name, title: d.title, suppliers: [], quotes: [], status: '比价中', owner: Biz.currentUser().name, deadline: d.deadline, description: d.description }),
    update: (p, id, d) => Biz.update('purchaseInquiries', id, { title: d.title, deadline: d.deadline, description: d.description }),
    del: (p, id) => Biz.remove('purchaseInquiries', id),
    get: (p, id) => Biz.get('purchaseInquiries', id)
  }
};

/* ---------------- 页面刷新 ---------------- */
let ROOT = null;
let PID = null;
function refresh() {
  const p = Biz.get('projects', PID);
  if (!p || !ROOT) return;
  ROOT.querySelector('[data-pc-head]').innerHTML = headHTML(p);
  ROOT.querySelector('[data-pc-body]').innerHTML = (TAB_RENDER[S.tab] || tabOverview)(p);
  mountCharts(p);
  afterRender(p);
}
function switchTab(tab) {
  S.tab = tab;
  ROOT.querySelectorAll('[data-a="tab"]').forEach(t => t.classList.toggle('active', t.dataset.tab === tab));
  const p = Biz.get('projects', PID);
  ROOT.querySelector('[data-pc-body]').innerHTML = (TAB_RENDER[tab] || tabOverview)(p);
  mountCharts(p);
  afterRender(p);
}

/* ---------------- 事件处理 ---------------- */
function bindEvents(p, ctx) {
  ROOT.addEventListener('click', (e) => {
    const el = e.target.closest('[data-a]');
    if (!el) return;
    const a = el.dataset.a;
    const cur = Biz.get('projects', PID) || p;
    try {
      if (a === 'back') { navigate('/boards/project'); return; }
      if (a === 'tab') { switchTab(el.dataset.tab); return; }
      if (a === 'goto-tab') { switchTab(el.dataset.tab); return; }
      if (a === 'progress-view') { S.progressView = el.dataset.view; switchTab('progress'); return; }
      if (a === 'progress-open') { S.progressView = 'gantt'; switchTab('progress'); return; }
      if (a === 'task-view') { S.taskView = el.dataset.view; switchTab('task'); return; }
      if (a === 'doc-folder') { S.docFolder = el.dataset.folder; switchTab('doc'); return; }
      if (a === 'favorite') {
        Biz.update('projects', cur.id, { favorite: !cur.favorite });
        Biz.audit('项目卡片', `${!cur.favorite ? '收藏' : '取消收藏'}项目 ${cur.code}`);
        UI.toast(!cur.favorite ? '已收藏项目' : '已取消收藏'); refresh(); return;
      }
      if (a === 'edit-project') { openProjectEdit(cur); return; }
      if (a === 'flow-center') { openFlowCenter(cur); return; }
      if (a === 'more') { openMore(cur); return; }
      if (a === 'progress-update') {
        modalForm('更新项目进度', [{ key: 'progress', label: '项目进度（%）', type: 'number', required: true, defaultValue: cur.progress }], {}, (d) => {
          const val = Math.min(100, Math.max(0, Number(d.progress) || 0));
          Biz.update('projects', cur.id, { progress: val, ...(val >= 100 ? {} : {}) });
          Biz.audit('项目卡片', `更新项目进度为 ${val}%（${cur.code}）`);
        }, '保存进度');
        return;
      }
      if (a === 'stage-update') {
        modalForm('更新项目阶段', [{ key: 'stage', label: '项目阶段', type: 'select', options: PROJECT_STAGES, required: true }], {}, (d) => {
          Biz.update('projects', cur.id, { stage: d.stage });
          Biz.audit('项目卡片', `更新项目阶段为 ${d.stage}（${cur.code}）`);
        }, '保存阶段');
        return;
      }
      if (a === 'acceptance-submit') {
        if ((cur.progress || 0) < 60) return UI.toast('项目进度需达到 60% 以上才能提交验收', 'error');
        if (projectPendingTasks(cur).length) return UI.toast('存在未处理待办，请先完成审批', 'warn');
        UI.modal({
          title: '提交项目验收（f008）', size: 'sm',
          body: `${UI.formItem('验收说明', `<textarea class="textarea" rows="3">项目已完成合同约定交付内容，申请组织验收。</textarea>`)}${UI.formItem('验收材料名称', UI.input({ value: '项目验收报告.pdf', name: 'file' }))}`,
          foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-acc-ok>提交验收</button>`,
          onMount(m, close) {
            m.querySelector('[data-acc-ok]').addEventListener('click', () => {
              const file = m.querySelector('[name="file"]').value || '项目验收报告.pdf';
              const inst = Biz.startFlow('f008', { title: '项目验收：' + cur.name, amount: cur.amount, related: { entity: 'projects', id: cur.id }, form: { projectId: cur.id, kind: 'acceptance', files: [file] } });
              Biz.update('projects', cur.id, { status: '验收审批中', acceptance: { ...(cur.acceptance || {}), status: '验收审批中', instanceId: inst.id, files: [file] } });
              notifyAudit('项目验收已提交：' + cur.name, '验收流程 ' + inst.code, '项目');
              close(); UI.toast('验收审批已提交'); refresh();
            });
          }
        });
        return;
      }
      if (a === 'approve' || a === 'reject') {
        const task = pendingOf(el.dataset.inst)[0];
        if (!task) return UI.toast('暂无待办节点', 'warn');
        if (a === 'approve') Biz.approveTask(task.id, '同意（项目卡片）');
        else Biz.rejectTask(task.id, '驳回（项目卡片）');
        Biz.audit('项目卡片', `${a === 'approve' ? '同意' : '驳回'}审批：${task.nodeName}`);
        UI.toast(a === 'approve' ? '审批已通过' : '已驳回'); refresh(); return;
      }
      if (a === 'task-status') {
        const tasks = (cur.tasks || []).map(t => t.id === el.dataset.id ? { ...t, status: el.dataset.status, doneAt: el.dataset.status === '已完成' ? today() : null } : t);
        Biz.update('projects', cur.id, { tasks });
        recalcProjectProgress(Biz, Biz.get('projects', cur.id));
        Biz.audit('项目卡片', `任务状态更新为 ${el.dataset.status}（${cur.code}）`);
        UI.toast('任务状态已更新'); refresh(); return;
      }
      if (a === 'doc-download') {
        const d = Biz.get('projectDocs', el.dataset.id);
        if (d) { Biz.update('projectDocs', d.id, { downloads: (Number(d.downloads) || 0) + 1 }); Biz.audit('项目卡片', `下载项目文件：${d.name}`); UI.toast('开始下载：' + d.name); refresh(); }
        return;
      }
      if (a === 'doc-archive') {
        const d = Biz.get('projectDocs', el.dataset.id);
        if (d) {
          const inst = Biz.startFlow('f055', { title: '项目文档归档：' + d.name, amount: 0, related: { entity: 'projectDocs', id: d.id }, form: { docId: d.id, projectId: cur.id } });
          Biz.update('projectDocs', d.id, { status: '归档审批中', instanceId: inst.id });
          notifyAudit('文档归档已发起：' + d.name, inst.flowName, '项目'); refresh();
        }
        return;
      }
      if (a === 'invoice') {
        const c = Biz.get('contracts', el.dataset.id);
        if (!c) return;
        const balance = Math.max(0, (Number(c.amount) || 0) - (Number(c.invoiced) || 0));
        if (balance <= 0) return UI.toast('该合同已开票完毕', 'warn');
        UI.modal({
          title: '登记开票 · ' + c.code, size: 'sm',
          body: `${UI.formItem('开票金额（元）', UI.input({ value: String(balance), name: 'amount', type: 'number' }), { required: true })}${UI.formItem('发票类型', UI.select({ options: ['增值税专用发票', '增值税普通发票', '电子发票'], value: '增值税专用发票', name: 'type' }))}`,
          foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-inv-ok>确认开票</button>`,
          onMount(m, close) {
            m.querySelector('[data-inv-ok]').addEventListener('click', () => {
              try {
                const amt = Number(m.querySelector('[name="amount"]').value);
                if (!(amt > 0) || amt > balance + 0.001) throw new Error('开票金额不合法');
                Biz.invoiceContract(c.id, amt, m.querySelector('[name="type"]').value);
                Biz.audit('项目卡片', `合同 ${c.code} 登记开票 ${fmt(amt)} 元`);
                close(); UI.toast('开票登记成功'); refresh();
              } catch (err) { UI.toast(err.message, 'error'); }
            });
          }
        });
        return;
      }
      if (a === 'receive') {
        const c = Biz.get('contracts', el.dataset.id);
        if (!c) return;
        const outstanding = Math.max(0, (Number(c.amount) || 0) - (Number(c.received) || 0));
        if (outstanding <= 0) return UI.toast('该合同已收款完毕', 'warn');
        UI.modal({
          title: '登记收款 · ' + c.code, size: 'sm',
          body: `${UI.formItem('收款金额（元）', UI.input({ value: String(outstanding), name: 'amount', type: 'number' }), { required: true })}${UI.formItem('收款方式', UI.select({ options: ['银行转账', '电子汇款', '承兑汇票'], value: '银行转账', name: 'method' }))}`,
          foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-rcv-ok>确认收款</button>`,
          onMount(m, close) {
            m.querySelector('[data-rcv-ok]').addEventListener('click', () => {
              try {
                const amt = Number(m.querySelector('[name="amount"]').value);
                if (!(amt > 0) || amt > outstanding + 0.001) throw new Error('收款金额不合法');
                Biz.receivePayment(c.id, amt, { method: m.querySelector('[name="method"]').value });
                Biz.audit('项目卡片', `合同 ${c.code} 登记收款 ${fmt(amt)} 元`);
                close(); UI.toast('收款登记成功'); refresh();
              } catch (err) { UI.toast(err.message, 'error'); }
            });
          }
        });
        return;
      }
      if (a === 'flow-record') {
        const flowKey = el.dataset.flow;
        const kind = el.dataset.kind;
        const id = el.dataset.id;
        if (kind === 'risk') {
          const r = Biz.get('projectRisks', id);
          const inst = Biz.startFlow('f052', { title: '项目风险上报：' + r.title, amount: 0, related: { entity: 'projectRisks', id }, form: { riskId: id, projectId: cur.id } });
          Biz.update('projectRisks', id, { status: '上报中', instanceId: inst.id });
        } else if (kind === 'issue') {
          const i = Biz.get('projectIssues', id);
          const inst = Biz.startFlow('f053', { title: '项目问题升级：' + i.title, amount: 0, related: { entity: 'projectIssues', id }, form: { issueId: id, projectId: cur.id } });
          Biz.update('projectIssues', id, { status: '处理中', escalated: true, instanceId: inst.id });
        } else if (kind === 'purchaseReq') {
          const r = Biz.get('purchaseRequests', id);
          const inst = Biz.startFlow('f009', { title: '采购申请：' + r.title, amount: r.amount, related: { entity: 'purchaseRequests', id }, form: { requestId: id, projectId: cur.id } });
          Biz.update('purchaseRequests', id, { status: '审批中', instanceId: inst.id });
        }
        notifyAudit('流程已发起（' + flowKey + '）', '项目卡片发起业务审批', '项目');
        UI.toast('流程已发起'); refresh(); return;
      }
      if (a === 'goto-contract') { navigate('/contracts?id=' + el.dataset.id); return; }
      if (a === 'link-contract') {
        const candidates = Biz.all('contracts').filter(c => !c.projectId).slice(0, 40);
        UI.modal({
          title: '关联项目合同', size: 'sm',
          body: UI.formItem('选择合同', UI.select({ options: candidates.map(c => ({ value: c.id, label: c.name })), value: candidates[0] ? candidates[0].id : '' }), { required: true }),
          foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-link-ok>关联</button>`,
          onMount(m, close) {
            m.querySelector('[data-link-ok]').addEventListener('click', () => {
              const cid = m.querySelector('select').value;
              if (!cid) return UI.toast('暂无可关联合同', 'warn');
              const c = Biz.get('contracts', cid);
              Biz.update('contracts', cid, { projectId: cur.id, projectName: cur.name });
              if (!cur.contractId) Biz.update('projects', cur.id, { contractId: cid, contractCode: c.code, contractName: c.name });
              Biz.audit('项目卡片', `关联合同 ${c.code} 到项目 ${cur.code}`);
              close(); UI.toast('合同已关联'); refresh();
            });
          }
        });
        return;
      }
      if (a === 'link-contract-do') {
        const c = Biz.get('contracts', el.dataset.id);
        let cid = null;
        if (!cur.contractId && ['执行中', '已生效'].includes(c.status)) { cid = c.id; Biz.update('projects', cur.id, { contractId: cid, contractCode: c.code, contractName: c.name }); }
        Biz.update('contracts', c.id, { projectId: cur.id, projectName: cur.name });
        Biz.audit('项目卡片', `关联合同 ${c.code} 到项目 ${cur.code}`);
        UI.toast('合同已关联'); refresh(); return;
      }
      if (a === 'feed-post') {
        const content = (ROOT.querySelector('#pcFeedInput') || {}).value || '';
        if (content.trim().length < 2) return UI.toast('请输入反馈内容', 'error');
        const type = (ROOT.querySelector('#pcFeedType') || {}).value || '反馈';
        Biz.create('projectFeeds', { projectId: cur.id, projectName: cur.name, type, user: Biz.currentUser().name, content, createdAt: today(), replies: [] });
        Biz.audit('项目卡片', `提交项目过程反馈（${cur.code}）`);
        UI.toast('反馈已发布'); refresh(); return;
      }
      if (a === 'feed-reply') {
        const f = Biz.get('projectFeeds', el.dataset.id);
        if (!f) return;
        UI.modal({
          title: '回复反馈', size: 'sm', body: UI.formItem('回复内容', `<textarea class="textarea" rows="3" id="pcReplyText"></textarea>`, { required: true }),
          foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-reply-ok>回复</button>`,
          onMount(m, close) {
            m.querySelector('[data-reply-ok]').addEventListener('click', () => {
              const content = m.querySelector('#pcReplyText').value;
              if (!content) return UI.toast('请输入回复内容', 'error');
              Biz.update('projectFeeds', f.id, { replies: [...(f.replies || []), { id: 'r' + Date.now(), user: Biz.currentUser().name, content, time: today() }] });
              Biz.audit('项目卡片', `回复项目反馈（${cur.code}）`);
              close(); UI.toast('已回复'); refresh();
            });
          }
        });
        return;
      }
      if (a === 'feed-del') {
        const f = Biz.get('projectFeeds', el.dataset.id);
        if (f) { Biz.remove('projectFeeds', f.id); Biz.audit('项目卡片', `删除项目反馈（${cur.code}）`); UI.toast('已删除'); refresh(); }
        return;
      }
      if (a === 'stage-up' || a === 'stage-down') {
        const rows = arrOf('projectStages', cur.id).sort((x, y) => x.order - y.order);
        const idx = rows.findIndex(s => s.id === el.dataset.id);
        const swap = a === 'stage-up' ? idx - 1 : idx + 1;
        if (swap < 0 || swap >= rows.length) return;
        const tmp = rows[idx].order; rows[idx].order = rows[swap].order; rows[swap].order = tmp;
        const all = arrOf('projectStages', cur.id).map(s => rows.find(r => r.id === s.id) || s);
        all.forEach(s => Biz.update('projectStages', s.id, { order: s.order }));
        Biz.audit('项目卡片', `调整项目阶段顺序（${cur.code}）`);
        UI.toast('阶段顺序已调整'); refresh(); return;
      }
      if (a === 'stage-apply') {
        const s = Biz.get('projectStages', el.dataset.id);
        if (!s) return;
        Biz.update('projects', cur.id, { stage: s.name });
        arrOf('projectStages', cur.id).forEach(st => Biz.update('projectStages', st.id, { status: st.order < s.order ? '已完成' : st.id === s.id ? '进行中' : '未开始' }));
        Biz.audit('项目卡片', `项目阶段设置为 ${s.name}（${cur.code}）`);
        Biz.notify({ type: '项目', title: `项目阶段更新：${cur.name}`, detail: '当前阶段：' + s.name, link: '/project/card/' + cur.id });
        UI.toast('当前阶段已更新'); refresh(); return;
      }
      if (a === 'add' || a === 'edit' || a === 'del' || a === 'status') {
        const kind = el.dataset.kind;
        const id = el.dataset.id;
        const cfg = FORMS[kind];
        if (kind === 'accept-file') {
          modalForm('添加验收材料', [{ key: 'file', label: '材料名称', required: true, defaultValue: '验收报告.pdf' }], {}, (d) => {
            const acc = cur.acceptance || { status: '待验收' };
            Biz.update('projects', cur.id, { acceptance: { ...acc, files: [...(acc.files || []), d.file] } });
            Biz.audit('项目卡片', `添加验收材料：${d.file}`);
          }, '添加');
          return;
        }
        if (!cfg) return;
        if (a === 'add') {
          const fields = typeof cfg.fields === 'function' ? cfg.fields(cur) : cfg.fields;
          modalForm('新增' + cfg.title, fields, {}, (d) => {
            cfg.create(cur, d);
            Biz.audit('项目卡片', `新增${cfg.title}（${cur.code}）`);
            Biz.notify({ type: '项目', title: `新增${cfg.title}：${cur.name}`, link: '/project/card/' + cur.id });
          }, '创建');
        } else if (a === 'edit') {
          const rec = cfg.get(cur, id);
          if (!rec) return;
          const fields = (typeof cfg.fields === 'function' ? cfg.fields(cur) : cfg.fields).map(f => (f.key === 'title' && rec.name ? { ...f, defaultValue: rec.name } : f));
          const values = { ...rec, title: rec.title || rec.name, owner: rec.owner || rec.traveler };
          modalForm('编辑' + cfg.title, fields, values, (d) => {
            cfg.update(cur, id, d);
            Biz.audit('项目卡片', `编辑${cfg.title}（${cur.code}）`);
          });
        } else if (a === 'del') {
          UI.confirm({
            title: '删除确认', text: `确认删除该${cfg.title}记录？`, danger: true,
            onOk: () => {
              if (cfg.entity === null || cfg.nestedKey) cfg.del ? cfg.del(cur, id) : null;
              else cfg.del(cur, id);
              Biz.audit('项目卡片', `删除${cfg.title}（${cur.code}）`);
              UI.toast('已删除'); refresh();
            }
          });
        } else if (a === 'status') {
          const status = el.dataset.status;
          if (kind === 'risk' || kind === 'issue') {
            const entity = kind === 'risk' ? 'projectRisks' : 'projectIssues';
            Biz.update(entity, id, { status, ...(status === '已解决' ? { solvedAt: today() } : {}), ...(status === '已关闭' ? { closedAt: today() } : {}), ...(status === '已缓解' ? { mitigatedAt: today() } : {}) });
            Biz.audit('项目卡片', `${kind === 'risk' ? '风险' : '问题'}状态更新为 ${status}`);
          } else if (kind === 'settle') {
            const s = Biz.get('projectSettlements', id);
            Biz.update('projectSettlements', id, { status, ...(status === '已结算' ? { received: (s && s.amount) || s.received } : {}) });
            if (status === '已结算') Biz.audit('项目卡片', `结算单完成：${cur.code}`);
          } else if (kind === 'inquiry') {
            Biz.update('purchaseInquiries', id, { status });
            Biz.audit('项目卡片', `采购询价状态更新为 ${status}`);
          }
          UI.toast('状态已更新'); refresh();
        }
        return;
      }
    } catch (err) {
      console.error('[project-card]', err);
      UI.toast(err.message || '操作失败', 'error');
    }
  });
}

function openProjectEdit(p) {
  openForm({
    title: '编辑项目', submitText: '保存修改', fields: [
      { key: 'name', label: '项目名称', required: true, span: 2, defaultValue: p.name },
      { key: 'type', label: '项目类型', type: 'select', options: ['智慧工地', 'BIM协同', '装配式建筑', '数字供应链', '项目指挥', '智慧运维', '人力资源', '数字化项目'], defaultValue: p.type || '数字化项目' },
      { key: 'amount', label: '项目金额（元）', type: 'money', required: true, defaultValue: p.amount },
      { key: 'start', label: '立项日期', type: 'date', defaultValue: p.start || today() },
      { key: 'planAcceptDate', label: '计划验收日期', type: 'date', defaultValue: p.planAcceptDate || plusDays(120) },
      { key: 'manager', label: '项目经理', type: 'user', required: true, defaultValue: p.manager },
      { key: 'customerManager', label: '客户经理', type: 'user', defaultValue: p.customerManager || '林俊豪' },
      { key: 'departmentsLabel', label: '参与部门', defaultValue: (p.departments || []).join('、') },
      { key: 'remark', label: '项目说明', type: 'textarea', span: 2, defaultValue: p.remark || '' }
    ],
    onSubmit(data) {
      Biz.update('projects', p.id, {
        name: data.name, type: data.type, amount: Number(data.amount) || p.amount,
        start: data.start, planAcceptDate: data.planAcceptDate, manager: data.manager, customerManager: data.customerManager,
        departments: String(data.departmentsLabel || '').split(/[、,，\s]+/).filter(Boolean), remark: data.remark
      });
      Biz.audit('项目卡片', `编辑项目基本信息 ${p.code}`);
      document.querySelectorAll('.modal-mask').forEach(m => m.remove());
      UI.toast('项目信息已保存'); refresh();
    }
  });
}

function openMore(p) {
  UI.modal({
    title: '更多操作', size: 'sm',
    body: `<div class="pcard-more-list">
      <div class="pcard-more-item" data-mr="board">${icon('folder-kanban', 16)} 返回项目看板</div>
      <div class="pcard-more-item" data-mr="center">${icon('layers', 16)} 项目中心（明细管理）</div>
      <div class="pcard-more-item" data-mr="contract">${icon('file-pen-line', 16)} 合同中心</div>
      <div class="pcard-more-item" data-mr="export">${icon('download', 16)} 导出项目卡片数据（CSV）</div>
      <div class="pcard-more-item" data-mr="print">${icon('printer', 16)} 打印项目概况</div>
    </div>`,
    foot: `<button class="btn" data-close>关闭</button>`,
    onMount(el, close) {
      el.addEventListener('click', (e) => {
        const item = e.target.closest('[data-mr]');
        if (!item) return;
        const m = item.dataset.mr;
        close();
        if (m === 'board') return navigate('/boards/project');
        if (m === 'center') return navigate('/projects?id=' + p.id);
        if (m === 'contract') return navigate('/contracts');
        if (m === 'print') return UI.toast('项目概况已发送打印任务');
        if (m === 'export') {
          const csv = Biz.toCSV('projects', [p]);
          const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
          const a = document.createElement('a');
          a.href = URL.createObjectURL(blob); a.download = p.code + '_项目卡片.csv'; a.click();
          Biz.audit('导出', `导出项目卡片 ${p.code}`);
          UI.toast('项目卡片数据已导出');
        }
      });
    }
  });
}

/* ---------------- 页面模块 ---------------- */
export default {
  render(ctx) {
    const id = ctx.params && ctx.params.id;
    const p = Biz.get('projects', id);
    if (!p) {
      return `<div class="page"><div class="empty-state"><div class="empty-icon">${icon('folder-kanban', 30)}</div><div class="empty-title">项目不存在</div><div class="empty-desc">该项目可能已被删除或您没有访问权限</div><div class="mt16"><button class="btn btn-primary" data-a="back">返回项目看板</button></div></div></div>`;
    }
    PID = p.id;
    return `<div class="page pc-page pcard-page">
      <div data-pc-head>${headHTML(p)}</div>
      ${tabsHTML()}
      <div data-pc-body class="pcard-body">${(TAB_RENDER[S.tab] || tabOverview)(p)}</div>
    </div>`;
  },
  mount(ctx) {
    const id = ctx.params && ctx.params.id;
    const p = Biz.get('projects', id);
    if (!p) return;
    PID = p.id;
    ROOT = document.querySelector('.pcard-page');
    if (!ROOT) return;
    bindEvents(p, ctx);
    mountCharts(p);
    afterRender(p);
  },
  manualTabs: true
};
