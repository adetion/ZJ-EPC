/* ============================================================
   中建数智平台 · 市场看板（boardPage 脚手架 + Biz 实时数据）
   市场活动看板（拖拽）/ 线索池（分配+转化）/ 满意度调查 / 竞品分析
   流程：f023 活动申请 · f024 活动结案 · f025 线索分配 · f026 满意度发布 · f027 竞品报告
   ============================================================ */
import { boardPage, optBar, optDonut, Biz, UI, icon, navigate } from '../core/board.js';
import { openForm } from '../core/crud.js';
import { flowPanelHTML, startRecordFlow, openTaskOpinion } from '../modules/crm.js';

const num = (n) => Number(n || 0);
const fmt = (n) => num(n).toLocaleString('zh-CN', { maximumFractionDigits: 0 });
const wan = (n) => (num(n) / 10000).toLocaleString('zh-CN', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const d10 = (v) => (v ? String(v).slice(0, 10) : '--');
const esc = (v) => UI.esc(v);
const today = () => new Date().toISOString().slice(0, 10);
const plusDays = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);

const CAMPAIGN_COLS = [
  { key: '申请中', label: '申请中', color: 'blue', sum: 'budget' },
  { key: '筹备中', label: '筹备中', color: 'orange', sum: 'budget' },
  { key: '执行中', label: '执行中', color: 'cyan', sum: 'budget' },
  { key: '已结案', label: '已结案', color: 'green', sum: 'budget' }
];
const CAMPAIGN_TYPES = ['行业峰会', '产品发布', '培训活动', '客户沙龙', '线上直播', '生态大会'];
const LEAD_STATUS = ['待分配', '跟进中', '已转化', '无效'];
const LEAD_SOURCES = ['官网表单', '市场活动', '百度搜索', '客户转介绍', 'RPA 抓取'];

const mkState = { leadQ: '', leadStatus: '', leadSource: '', surveyQ: '', compQ: '' };

/* ---------------- 通用 ---------------- */
function removeModal() {
  document.querySelectorAll('.modal-mask').forEach((m, i, arr) => { if (i === arr.length - 1) m.remove(); });
}

function bindFlowDelegation(el, onDone) {
  el.addEventListener('click', (e) => {
    const ap = e.target.closest('[data-approve]');
    if (ap) return openTaskOpinion(ap.dataset.approve, 'approve', onDone);
    const rj = e.target.closest('[data-reject]');
    if (rj) return openTaskOpinion(rj.dataset.reject, 'reject', onDone);
    const wd = e.target.closest('[data-flow-withdraw]');
    if (wd) {
      try { Biz.withdrawInstance(wd.dataset.flowWithdraw); UI.toast('流程已撤回'); onDone && onDone(); }
      catch (err) { UI.toast(err.message, 'error'); }
    }
  });
}

function flowStatus(record) {
  const inst = record.instanceId ? Biz.instance(record.instanceId) : null;
  if (!inst) return '';
  const tone = inst.status === 'approved' ? 'green' : inst.status === 'rejected' ? 'red' : 'blue';
  const label = inst.status === 'approved' ? '已办结' : inst.status === 'rejected' ? '已驳回' : '审批中';
  return UI.tag(inst.flowName + ' · ' + label, tone);
}

function submitRecordFlow(flowKey, entity, record, { title, amount = 0, form = {} } = {}) {
  const inst = startRecordFlow(flowKey, entity, record, { title, amount, form });
  Biz.audit('看板', `发起流程「${inst.title}」`);
  return inst;
}

/* ==================== 活动看板 ==================== */
function campaignCard(c) {
  const pct = Math.max(0, Math.min(100, num(c.progress)));
  return `<div class="bd-card" draggable="true" data-bd-card="${c.id}">
    <div class="bd-card-title">${esc(c.name)}</div>
    <div class="bd-card-meta"><span class="tag tag-gray">${esc(c.type || '--')}</span><span class="bd-card-amount">预算 ${fmt(c.budget)}</span></div>
    <div class="bd-card-meta"><span>线索 <b>${num(c.leads)}</b></span><span>成本 ${fmt(c.cost)}</span><span style="margin-left:auto">${esc(c.owner || '--')}</span></div>
    <div class="mk-progress"><i style="width:${pct}%"></i></div>
    <div class="bd-card-meta"><span class="f11">${d10(c.startDate)} ~ ${d10(c.endDate)}</span><span class="f11" style="margin-left:auto">${pct}%</span></div>
    <div class="bd-card-tags">
      ${c.status === '申请中' && !c.flowStatus ? `<button class="btn btn-xs btn-primary" data-camp-act="apply" data-id="${c.id}">发起申请</button>` : ''}
      ${c.status === '执行中' ? `<button class="btn btn-xs" data-camp-act="close" data-id="${c.id}">申请结案</button>` : ''}
      ${c.flowStatus ? `<span class="tag ${['已通过', '已结案'].includes(c.flowStatus) ? 'tag-green' : 'tag-orange'}">${esc(c.flowStatus)}</span>` : ''}
    </div>
  </div>`;
}

function activityHTML() {
  const all = Biz.all('campaigns');
  return `<div class="mk-tab-toolbar"><span class="f12 text-3">拖拽卡片推进活动阶段，点击卡片查看详情并发起审批</span><span class="spacer"></span>
    <button class="btn btn-sm" data-mk-export="campaigns">${icon('download', 13)} 导出</button>
    <button class="btn btn-sm btn-primary" data-mk-new="campaign">${icon('plus', 13)} 新建活动</button></div>
  <div class="bd-board">${CAMPAIGN_COLS.map(col => {
    const rows = all.filter(c => c.status === col.key);
    return `<div class="bd-col" data-bd-col="${col.key}">
      <div class="bd-col-head ${col.color}"><span class="bd-col-dot"></span>${col.label}<span class="bd-col-count">${rows.length}</span></div>
      <div class="bd-col-body" data-bd-drop="${col.key}">${rows.map(campaignCard).join('') || '<div class="bd-empty">拖动活动到此阶段</div>'}
        <div class="bd-col-sum">${fmt(rows.reduce((s, c) => s + num(c.budget), 0))} 元预算</div>
      </div>
    </div>`;
  }).join('')}</div>`;
}

/* ==================== 线索池 ==================== */
function leadRows() {
  let rows = Biz.all('leads').slice();
  if (mkState.leadStatus) rows = rows.filter(l => l.status === mkState.leadStatus);
  if (mkState.leadSource) rows = rows.filter(l => l.source === mkState.leadSource);
  if (mkState.leadQ) {
    const q = mkState.leadQ.toLowerCase();
    rows = rows.filter(l => [l.name, l.customerName, l.owner, l.source].some(v => String(v || '').toLowerCase().includes(q)));
  }
  return rows;
}

function leadsHTML() {
  const rows = leadRows();
  const allLeads = Biz.all('leads');
  const converted = allLeads.filter(l => l.status === '已转化').length;
  return `<div class="mk-tab-toolbar">
      <div class="search-box">${icon('search', 13)}<input data-mk-q="lead" placeholder="搜索线索 / 客户 / 负责人" value="${esc(mkState.leadQ)}"></div>
      <select class="select" data-mk-lead-status style="width:130px"><option value="">全部状态</option>${LEAD_STATUS.map(s => `<option value="${s}" ${mkState.leadStatus === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
      <select class="select" data-mk-lead-source style="width:140px"><option value="">全部来源</option>${LEAD_SOURCES.map(s => `<option value="${s}" ${mkState.leadSource === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
      <span class="tag tag-blue">转化率 ${allLeads.length ? Math.round(converted / allLeads.length * 100) : 0}%</span>
      <span class="spacer"></span>
      <button class="btn btn-sm" data-mk-export="leads">${icon('download', 13)} 导出</button>
      <button class="btn btn-sm btn-primary" data-mk-new="lead">${icon('plus', 13)} 新增线索</button>
    </div>
    <div class="table-wrap"><table class="data-table mk-table">
      <thead><tr><th style="width:22%">线索名称</th><th style="width:18%">客户名称</th><th style="width:10%">来源</th><th style="width:9%">状态</th><th style="width:9%">负责人</th><th style="width:11%;text-align:right">预算（元）</th><th style="width:10%">创建日期</th><th style="width:16%">操作</th></tr></thead>
      <tbody>${rows.map(l => `<tr data-lead-row="${l.id}">
        <td class="cell-title-link">${esc(l.name)}${l.assignmentStatus === '审批中' ? ' ' + UI.tag('分配审批中', 'orange') : ''}</td>
        <td class="ellipsis" title="${esc(l.customerName || '')}">${esc(l.customerName || '--')}</td>
        <td><span class="tag tag-gray">${esc(l.source || '--')}</span></td>
        <td>${UI.tag(l.status, l.status === '已转化' ? 'green' : l.status === '跟进中' ? 'blue' : l.status === '无效' ? 'gray' : 'orange')}</td>
        <td>${esc(l.owner || '未分配')}</td>
        <td class="mono" style="text-align:right">${fmt(l.budget)}</td>
        <td class="mono text-2">${d10(l.createdAt)}</td>
        <td><div class="row-gap" style="gap:4px">
          <button class="btn btn-xs" data-lead-act="detail" data-id="${l.id}">详情</button>
          ${l.status !== '已转化' ? `<button class="btn btn-xs" data-lead-act="assign" data-id="${l.id}">分配</button>` : ''}
          ${l.status !== '已转化' ? `<button class="btn btn-xs btn-primary" data-lead-act="convert" data-id="${l.id}">转化</button>` : '<span class="f11 text-3">已转商机</span>'}
        </div></td>
      </tr>`).join('') || `<tr><td colspan="8">${UI.empty('暂无线索数据', '可新建线索或从市场活动中获取')}</td></tr>`}</tbody>
    </table></div>
    <div class="table-footer"><span class="table-tip">共 ${rows.length} 条线索</span></div>`;
}

/* ==================== 满意度调查 ==================== */
function surveyRows() {
  let rows = Biz.all('surveys').slice();
  if (mkState.surveyQ) {
    const q = mkState.surveyQ.toLowerCase();
    rows = rows.filter(s => [s.title, s.customerName, s.feedback].some(v => String(v || '').toLowerCase().includes(q)));
  }
  return rows;
}

function surveysHTML() {
  const rows = surveyRows();
  const all = Biz.all('surveys');
  const avg = all.length ? (all.reduce((s, x) => s + num(x.score), 0) / all.length).toFixed(1) : '--';
  const good = all.filter(s => num(s.score) >= 90).length;
  return `<div class="mk-tab-toolbar">
      <div class="search-box">${icon('search', 13)}<input data-mk-q="survey" placeholder="搜索调查 / 客户" value="${esc(mkState.surveyQ)}"></div>
      <span class="tag tag-green">平均满意度 ${avg} 分</span>
      <span class="tag tag-blue">优秀（≥90）${good} 条</span>
      <span class="spacer"></span>
      <button class="btn btn-sm" data-mk-export="surveys">${icon('download', 13)} 导出</button>
      <button class="btn btn-sm btn-primary" data-mk-new="survey">${icon('plus', 13)} 新增调查</button>
    </div>
    <div class="table-wrap"><table class="data-table mk-table">
      <thead><tr><th style="width:26%">调查主题</th><th style="width:20%">客户名称</th><th style="width:10%">评分</th><th style="width:10%">状态</th><th style="width:10%">调查日期</th><th style="width:20%">客户反馈</th><th style="width:12%">操作</th></tr></thead>
      <tbody>${rows.map(s => `<tr data-survey-row="${s.id}">
        <td class="cell-title-link">${esc(s.title)}</td>
        <td class="ellipsis" title="${esc(s.customerName || '')}">${esc(s.customerName || '--')}</td>
        <td><span class="mk-score ${num(s.score) >= 95 ? 'good' : num(s.score) >= 90 ? '' : 'warn'}">${num(s.score)}</span></td>
        <td>${UI.tag(s.reportStatus || s.status, s.reportStatus === '已发布' ? 'green' : 'blue')}</td>
        <td class="mono text-2">${d10(s.date)}</td>
        <td class="ellipsis" title="${esc(s.feedback || '')}">${esc(s.feedback || '--')}</td>
        <td><div class="row-gap" style="gap:4px">
          <button class="btn btn-xs" data-survey-act="detail" data-id="${s.id}">详情</button>
          <button class="btn btn-xs" data-survey-act="publish" data-id="${s.id}">发布审批</button>
        </div></td>
      </tr>`).join('') || `<tr><td colspan="7">${UI.empty('暂无满意度调查')}</td></tr>`}</tbody>
    </table></div>
    <div class="table-footer"><span class="table-tip">共 ${rows.length} 条调查</span></div>`;
}

/* ==================== 竞品分析 ==================== */
function compRows() {
  let rows = Biz.all('competitors').slice();
  if (mkState.compQ) {
    const q = mkState.compQ.toLowerCase();
    rows = rows.filter(c => [c.name, c.industry, c.strengths, c.threats].some(v => String(v || '').toLowerCase().includes(q)));
  }
  return rows;
}

function competitorsHTML() {
  const rows = compRows();
  const avgWin = rows.length ? Math.round(rows.reduce((s, c) => s + num(c.winRate), 0) / rows.length) : 0;
  return `<div class="mk-tab-toolbar">
      <div class="search-box">${icon('search', 13)}<input data-mk-q="comp" placeholder="搜索竞品 / 行业" value="${esc(mkState.compQ)}"></div>
      <span class="tag tag-orange">竞品平均赢单率 ${avgWin}%</span>
      <span class="spacer"></span>
      <button class="btn btn-sm" data-mk-export="competitors">${icon('download', 13)} 导出</button>
      <button class="btn btn-sm btn-primary" data-mk-new="competitor">${icon('plus', 13)} 新增竞品</button>
    </div>
    <div class="table-wrap"><table class="data-table mk-table">
      <thead><tr><th style="width:12%">竞品名称</th><th style="width:12%">所属行业</th><th style="width:11%">赢单率</th><th style="width:9%;text-align:right">项目数</th><th style="width:21%">优势</th><th style="width:19%">威胁</th><th style="width:16%">操作</th></tr></thead>
      <tbody>${rows.map(c => `<tr data-comp-row="${c.id}">
        <td class="cell-title-link">${esc(c.name)} ${c.reportStatus === '已提交' ? UI.tag('报告已提交', 'green') : ''}</td>
        <td>${esc(c.industry || '--')}</td>
        <td><div class="mk-win-bar"><span class="mono">${num(c.winRate)}%</span><div class="mk-progress"><i style="width:${num(c.winRate)}%"></i></div></div></td>
        <td class="mono" style="text-align:right">${num(c.projects)}</td>
        <td class="ellipsis" title="${esc(c.strengths || '')}">${esc(c.strengths || '--')}</td>
        <td class="ellipsis" title="${esc(c.threats || '')}">${esc(c.threats || '--')}</td>
        <td><div class="row-gap" style="gap:4px">
          <button class="btn btn-xs" data-comp-act="edit" data-id="${c.id}">编辑</button>
          <button class="btn btn-xs" data-comp-act="report" data-id="${c.id}">提交报告</button>
        </div></td>
      </tr>`).join('') || `<tr><td colspan="7">${UI.empty('暂无竞品数据')}</td></tr>`}</tbody>
    </table></div>
    <div class="table-footer"><span class="table-tip">共 ${rows.length} 个竞品</span></div>`;
}

/* ==================== 活动详情抽屉 ==================== */
function openCampaignDetail(id, refresh) {
  let r = Biz.get('campaigns', id);
  if (!r) return;
  const tabs = [{ key: 'base', label: '活动详情' }, { key: 'leads', label: '活动线索' }, { key: 'flow', label: '审批流程' }];
  let active = 'base';
  UI.drawer({
    title: `<div class="row-gap">${esc(r.name)}${UI.tag(r.status, r.status === '已结案' ? 'green' : r.status === '执行中' ? 'cyan' : r.status === '筹备中' ? 'orange' : 'blue')}</div>`,
    width: 680,
    body: `<div class="cf-detail-tabs">${tabs.map((t, i) => `<span class="cf-dtab ${i === 0 ? 'active' : ''}" data-mk-dtab="${t.key}">${t.label}</span>`).join('')}</div><div data-mk-detail-body></div>`,
    onMount(el, close) {
      const body = el.querySelector('[data-mk-detail-body]');
      const paint = () => {
        r = Biz.get('campaigns', id) || r;
        body.innerHTML = active === 'base' ? campaignBaseHTML(r) : active === 'leads' ? campaignLeadsHTML(r) : flowPanelHTML(r, '该活动尚未发起市场活动申请');
        bindBody();
      };
      const bindBody = () => {
        body.querySelectorAll('[data-camp-act]').forEach(btn => btn.addEventListener('click', () => {
          const c = Biz.get('campaigns', btn.dataset.id);
          if (btn.dataset.campAct === 'apply') applyCampaign(c, () => { close(); refresh && refresh(); });
          if (btn.dataset.campAct === 'close') closeCampaign(c, () => { close(); refresh && refresh(); });
          if (btn.dataset.campAct === 'edit') campaignForm(c, () => paint());
          if (btn.dataset.campAct === 'leads') {
            active = 'leads';
            el.querySelectorAll('[data-mk-dtab]').forEach(x => x.classList.toggle('active', x.dataset.mkDtab === 'leads'));
            paint();
          }
        }));
      };
      el.querySelectorAll('[data-mk-dtab]').forEach(t => t.addEventListener('click', () => {
        el.querySelectorAll('[data-mk-dtab]').forEach(x => x.classList.remove('active'));
        t.classList.add('active'); active = t.dataset.mkDtab; paint();
      }));
      bindFlowDelegation(el, () => { close(); refresh && refresh(); });
      paint();
    }
  });
}

function campaignBaseHTML(c) {
  const leads = Biz.all('leads').filter(l => l.campaignId === c.id);
  const inst = c.instanceId ? Biz.instance(c.instanceId) : null;
  return `<div class="cf-card">
    <div class="cf-section-title">${icon('store', 14)} 活动信息 ${flowStatus(c)}</div>
    <div class="cf-kv detail-list">
      ${[['活动名称', esc(c.name)], ['活动编号', esc(c.code || '--')], ['活动类型', esc(c.type || '--')], ['负责人', esc(c.owner || '--')],
        ['活动预算', fmt(c.budget) + ' 元'], ['实际成本', fmt(c.cost) + ' 元'], ['获取线索', num(c.leads) + ' 条'],
        ['开始日期', d10(c.startDate)], ['结束日期', d10(c.endDate)], ['活动进度', num(c.progress) + '%'], ['活动状态', UI.tag(c.status, 'blue')],
        ['关联线索', leads.length + ' 条']].map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${v}</b></div>`).join('')}
    </div>
    <div class="cf-section-title mt16">活动进度</div>
    <div class="mk-progress lg"><i style="width:${Math.min(100, num(c.progress))}%"></i></div>
    <div class="cf-actions">
      <button class="btn btn-primary" data-camp-act="apply" data-id="${c.id}">${icon('send', 13)} 发起活动申请</button>
      <button class="btn" data-camp-act="close" data-id="${c.id}">${icon('check-circle', 13)} 申请结案</button>
      <button class="btn" data-camp-act="edit" data-id="${c.id}">${icon('square-pen', 13)} 编辑活动</button>
      <button class="btn" data-camp-act="leads" data-id="${c.id}">${icon('target', 13)} 查看活动线索</button>
    </div>
    ${inst ? `<div class="notice-bar mt12">${icon('git-branch', 14)}当前关联流程：${esc(inst.flowName)}（${esc(inst.code)}）· ${inst.status === 'approved' ? '已办结' : inst.status === 'rejected' ? '已驳回' : '审批中'}</div>` : ''}
  </div>`;
}

function campaignLeadsHTML(c) {
  const rows = Biz.all('leads').filter(l => l.campaignId === c.id);
  return `<div class="cf-card"><div class="cf-section-title">${icon('target', 14)} 活动线索（${rows.length}）</div>
    ${rows.length ? `<div class="table-wrap"><table class="data-table lite-table"><thead><tr><th>线索名称</th><th>客户</th><th>状态</th><th>负责人</th><th style="text-align:right">预算</th></tr></thead>
      <tbody>${rows.map(l => `<tr><td>${esc(l.name)}</td><td>${esc(l.customerName)}</td><td>${UI.tag(l.status, 'blue')}</td><td>${esc(l.owner)}</td><td class="mono" style="text-align:right">${fmt(l.budget)}</td></tr>`).join('')}</tbody></table></div>`
      : '<div class="empty-state"><div class="empty-title">该活动暂无关联线索</div></div>'}
    </div>`;
}

/* ==================== 活动动作 ==================== */
function applyCampaign(c, done) {
  if (!c) return;
  if (c.instanceId) {
    const inst = Biz.instance(c.instanceId);
    if (inst && inst.status === 'running') return UI.toast('该活动已有审批中的流程，请勿重复发起', 'warn');
  }
  UI.confirm({
    title: '发起市场活动申请',
    text: `确认提交「${c.name}」市场活动申请（f023）？预算 ${fmt(c.budget)} 元，审批通过后活动进入筹备中。`,
    okText: '提交申请',
    onOk() {
      try {
        const inst = submitRecordFlow('f023', 'campaigns', c, {
          title: `市场活动申请：${c.name}`, amount: num(c.budget),
          form: { campaignName: c.name, type: c.type, budget: c.budget, owner: c.owner, startDate: c.startDate, endDate: c.endDate }
        });
        Biz.update('campaigns', c.id, { status: '申请中', flowStatus: '审批中', instanceId: inst.id });
        Biz.notify({ type: '市场', title: `市场活动申请已提交：${c.name}`, detail: `流程 ${inst.code}`, link: '/boards/market' });
        UI.toast('已发起市场活动申请：' + inst.code);
        done && done();
      } catch (e) { UI.toast(e.message, 'error'); }
    }
  });
}

function closeCampaign(c, done) {
  if (!c) return;
  if (c.status !== '执行中') return UI.toast('仅执行中的活动可申请结案', 'warn');
  UI.confirm({
    title: '申请活动结案',
    text: `确认提交「${c.name}」市场活动结案（f024）？当前进度 ${num(c.progress)}%。`,
    okText: '提交结案',
    onOk() {
      try {
        const inst = submitRecordFlow('f024', 'campaigns', c, {
          title: `市场活动结案：${c.name}`, amount: num(c.cost),
          form: { campaignName: c.name, cost: c.cost, leads: c.leads, progress: c.progress }
        });
        Biz.update('campaigns', c.id, { flowStatus: '结案审批中', instanceId: inst.id });
        UI.toast('已提交流程：' + inst.code);
        done && done();
      } catch (e) { UI.toast(e.message, 'error'); }
    }
  });
}

function campaignForm(c, done) {
  openForm({
    title: c ? '编辑市场活动' : '新建市场活动',
    fields: [
      { key: 'name', label: '活动名称', required: true, span: 2 },
      { key: 'type', label: '活动类型', type: 'select', options: CAMPAIGN_TYPES.map(x => ({ value: x, label: x })), required: true },
      { key: 'owner', label: '负责人', type: 'user', required: true },
      { key: 'budget', label: '活动预算（元）', type: 'money', required: true, defaultValue: 100000 },
      { key: 'startDate', label: '开始日期', type: 'date', defaultValue: today() },
      { key: 'endDate', label: '结束日期', type: 'date', defaultValue: plusDays(30) },
      { key: 'description', label: '活动说明', type: 'textarea', span: 2, defaultValue: '线上线下整合营销活动，覆盖建筑行业数字化客户。' }
    ],
    values: c || {},
    submitText: c ? '保存' : '创建活动',
    onSubmit(data) {
      if (Number(data.budget) <= 0) throw new Error('活动预算必须大于 0');
      let rec;
      if (c) {
        rec = Biz.update('campaigns', c.id, data);
        Biz.audit('市场活动', `编辑活动：${rec.name}`);
        UI.toast('活动已保存');
      } else {
        rec = Biz.create('campaigns', {
          ...data, code: 'HD' + new Date().getFullYear() + String(Biz.all('campaigns').length + 1).padStart(4, '0'),
          status: '申请中', cost: 0, leads: 0, progress: 10, createdAt: new Date().toISOString(), instanceId: null
        });
        Biz.audit('市场活动', `新建活动：${rec.name}（${rec.code}）`);
        Biz.notify({ type: '市场', title: `新建市场活动：${rec.name}`, detail: `预算 ${fmt(rec.budget)} 元 · 负责人 ${rec.owner}`, link: '/boards/market' });
        UI.toast('活动创建成功，可发起活动申请');
      }
      removeModal();
      done && done(rec);
    }
  });
}

/* ==================== 线索详情 / 分配 / 转化 ==================== */
function openLeadDetail(id, refresh) {
  let r = Biz.get('leads', id);
  if (!r) return;
  const tabs = [{ key: 'base', label: '线索详情' }, { key: 'flow', label: '分配流程' }];
  let active = 'base';
  UI.drawer({
    title: `<div class="row-gap">${esc(r.name)}${UI.tag(r.status, r.status === '已转化' ? 'green' : 'blue')}</div>`,
    width: 640,
    body: `<div class="cf-detail-tabs">${tabs.map((t, i) => `<span class="cf-dtab ${i === 0 ? 'active' : ''}" data-mk-dtab="${t.key}">${t.label}</span>`).join('')}</div><div data-mk-detail-body></div>`,
    onMount(el, close) {
      const body = el.querySelector('[data-mk-detail-body]');
      const paint = () => {
        r = Biz.get('leads', id) || r;
        if (active === 'base') {
          const opp = r.opportunityId ? Biz.get('opportunities', r.opportunityId) : null;
          const cus = r.customerId ? Biz.get('customers', r.customerId) : null;
          body.innerHTML = `<div class="cf-card"><div class="cf-section-title">${icon('target', 14)} 线索信息 ${flowStatus(r)}</div>
            <div class="cf-kv detail-list">${[['线索名称', esc(r.name)], ['客户名称', esc(r.customerName)], ['线索来源', esc(r.source)], ['线索状态', UI.tag(r.status, 'blue')],
              ['负责人', esc(r.owner || '未分配')], ['联系电话', esc(r.phone || '--')], ['预计预算', fmt(r.budget) + ' 元'], ['创建日期', d10(r.createdAt)],
              ['关联活动', r.campaignId ? esc((Biz.get('campaigns', r.campaignId) || {}).name || r.campaignId) : '--'],
              ['转化客户', cus ? esc(cus.name) : '未转化'], ['转化商机', opp ? esc(opp.name) : '未转化']].map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${v}</b></div>`).join('')}</div>
            <div class="cf-section-title mt16">线索备注</div><div class="text-2 f13" style="line-height:1.8">${esc(r.remark || '--')}</div>
            <div class="cf-actions">
              <button class="btn btn-primary" data-lead-act="assign" data-id="${r.id}">${icon('user-cog', 13)} 分配线索</button>
              <button class="btn btn-primary" data-lead-act="convert" data-id="${r.id}">${icon('trending-up', 13)} 转化为客户+商机</button>
              <button class="btn" data-lead-act="edit" data-id="${r.id}">${icon('square-pen', 13)} 编辑线索</button>
            </div></div>`;
        } else {
          body.innerHTML = flowPanelHTML(r, '该线索尚未发起分配申请，可在详情中发起分配');
        }
        bindBody();
      };
      const bindBody = () => {
        body.querySelectorAll('[data-lead-act]').forEach(btn => btn.addEventListener('click', () => {
          const lead = Biz.get('leads', btn.dataset.id);
          if (btn.dataset.leadAct === 'assign') assignLead(lead, () => { paint(); refresh && refresh(); });
          if (btn.dataset.leadAct === 'convert') convertLead(lead, () => { close(); refresh && refresh(); });
          if (btn.dataset.leadAct === 'edit') editLead(lead, () => paint());
        }));
      };
      el.querySelectorAll('[data-mk-dtab]').forEach(t => t.addEventListener('click', () => {
        el.querySelectorAll('[data-mk-dtab]').forEach(x => x.classList.remove('active'));
        t.classList.add('active'); active = t.dataset.mkDtab; paint();
      }));
      bindFlowDelegation(el, () => { paint(); refresh && refresh(); });
      paint();
    }
  });
}

function editLead(l, done) {
  openForm({
    title: '编辑线索', values: l,
    fields: [
      { key: 'name', label: '线索名称', required: true, span: 2 },
      { key: 'customerName', label: '客户名称', required: true },
      { key: 'source', label: '线索来源', type: 'select', options: LEAD_SOURCES.map(x => ({ value: x, label: x })) },
      { key: 'owner', label: '负责人', type: 'user' },
      { key: 'phone', label: '联系电话' },
      { key: 'budget', label: '预计预算（元）', type: 'money' },
      { key: 'remark', label: '线索备注', type: 'textarea', span: 2 }
    ],
    submitText: '保存',
    onSubmit(data) {
      Biz.update('leads', l.id, data);
      Biz.audit('线索', `编辑线索：${data.name}`);
      UI.toast('线索已保存'); removeModal(); done && done();
    }
  });
}

function leadForm(done) {
  openForm({
    title: '新增市场线索',
    fields: [
      { key: 'name', label: '线索名称', required: true, span: 2 },
      { key: 'customerName', label: '客户名称', required: true, span: 2 },
      { key: 'source', label: '线索来源', type: 'select', options: LEAD_SOURCES.map(x => ({ value: x, label: x })), required: true },
      { key: 'owner', label: '负责人', type: 'user', required: true },
      { key: 'phone', label: '联系电话' },
      { key: 'budget', label: '预计预算（元）', type: 'money', defaultValue: 800000 },
      { key: 'remark', label: '线索备注', type: 'textarea', span: 2 }
    ],
    submitText: '创建线索',
    onSubmit(data) {
      if (Number(data.budget) <= 0) throw new Error('预计预算必须大于 0');
      const rec = Biz.create('leads', {
        ...data, code: 'XS' + new Date().getFullYear() + String(Biz.all('leads').length + 1).padStart(4, '0'),
        status: '待分配', createdAt: new Date().toISOString(), opportunityId: null, campaignId: null
      });
      Biz.audit('线索', `新增市场线索：${rec.name}`);
      Biz.notify({ type: '市场', title: `新增市场线索：${rec.name}`, detail: `${rec.customerName} · 来源 ${rec.source}`, link: '/boards/market' });
      UI.toast('线索创建成功，可分配或直接转化');
      removeModal(); done && done(rec);
    }
  });
}

function assignLead(l, done) {
  if (!l) return;
  if (l.status === '已转化') return UI.toast('已转化线索无需分配', 'warn');
  openForm({
    title: '线索分配申请',
    fields: [
      { key: 'owner', label: '分配给', type: 'user', required: true, defaultValue: l.owner || Biz.currentUser().name },
      { key: 'remark', label: '分配说明', type: 'textarea', span: 2, defaultValue: '根据线索来源与区域，分配给对应客户经理跟进。' }
    ],
    submitText: '提交分配审批',
    onSubmit(data) {
      try {
        const inst = submitRecordFlow('f025', 'leads', l, {
          title: `线索分配申请：${l.name} → ${data.owner}`, amount: 0,
          form: { owner: data.owner, remark: data.remark, customerName: l.customerName }
        });
        Biz.update('leads', l.id, { instanceId: inst.id, assignmentStatus: '审批中' });
        UI.toast('已提交线索分配审批：' + inst.code);
        removeModal(); done && done();
      } catch (e) { UI.toast(e.message, 'error'); }
    }
  });
}

function convertLead(l, done) {
  if (!l) return;
  if (l.status === '已转化' || l.opportunityId) return UI.toast('该线索已转化为客户与商机', 'warn');
  UI.confirm({
    title: '线索转化',
    text: `确认将线索「${l.name}」转化为客户主数据与商机？将自动关联客户 360 并生成跟进记录。`,
    okText: '确认转化',
    onOk() {
      try {
        let customer = Biz.all('customers').find(c => c.name === l.customerName);
        if (!customer) {
          customer = Biz.create('customers', {
            name: l.customerName, short: String(l.customerName).slice(0, 8), industry: '建筑工程', level: 'B',
            status: '潜在客户', reportStatus: '已生效', manager: l.owner || Biz.currentUser().name, owner: l.owner || Biz.currentUser().name,
            contact: l.owner || '待补充', phone: l.phone || '--', email: '--', source: l.source || '市场线索',
            address: '待补充', health: 60, contacts: [], followUps: [], tags: ['线索转化'], createdAt: new Date().toISOString()
          });
        }
        const opp = Biz.create('opportunities', {
          code: Biz.nextCode('OPP', 'quote'), name: l.name.replace(/\s*线索$/, '') + '商机',
          customerId: customer.id, customerName: customer.name, stage: '需求确认', amount: num(l.budget), probability: 30,
          expectedClose: plusDays(45), owner: l.owner || customer.manager, source: l.source || '市场线索', competitors: '待评估',
          requirement: l.remark || '由市场线索转化创建，需求待进一步确认。', createdAt: today(), lastActivity: today(),
          contacts: [customer.contact || '--'],
          activities: [{ time: today(), type: '线索转化', content: `由市场线索「${l.name}」转化创建`, user: Biz.currentUser().name }]
        });
        Biz.update('leads', l.id, { status: '已转化', convertedAt: new Date().toISOString(), customerId: customer.id, opportunityId: opp.id, assignmentStatus: '已分配' });
        Biz.addFollowUp(customer.id, { type: '线索转化', content: `市场线索转化：${l.name}（来源：${l.source}），已创建商机 ${opp.code}` });
        Biz.audit('线索', `线索「${l.name}」转化为客户 ${customer.name} 与商机 ${opp.code}`);
        Biz.notify({ type: '线索', title: `线索转化成功：${l.name}`, detail: `客户 ${customer.name} · 商机 ${opp.code}`, link: '/crm/opportunities' });
        UI.toast('线索已转化为客户与商机');
        done && done();
        UI.modal({
          title: '线索转化成功', size: 'md',
          body: `<div class="notice-bar">${icon('badge-check', 14)}线索「${esc(l.name)}」已转化为客户主数据与商机，客户中心与商机管道已实时更新。</div>
            <div class="detail-list mt12">${[['客户名称', esc(customer.name)], ['客户编号', esc(customer.id.toUpperCase())], ['商机名称', esc(opp.name)], ['商机编号', esc(opp.code)], ['商机阶段', UI.tag('需求确认', 'blue')], ['预计金额', fmt(opp.amount) + ' 元']].map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${v}</b></div>`).join('')}</div>`,
          foot: `<button class="btn" data-close>关闭</button><button class="btn" data-go-customer>查看客户 360</button><button class="btn btn-primary" data-go-opp>查看商机</button>`,
          onMount(el, close) {
            el.querySelector('[data-go-customer]').addEventListener('click', () => { close(); navigate('/crm/customers?focus=' + customer.id); });
            el.querySelector('[data-go-opp]').addEventListener('click', () => { close(); navigate('/crm/opportunities?focus=' + opp.id); });
          }
        });
      } catch (e) { UI.toast(e.message, 'error'); }
    }
  });
}

/* ==================== 满意度 / 竞品 ==================== */
function surveyForm(done) {
  openForm({
    title: '新增满意度调查',
    fields: [
      { key: 'title', label: '调查主题', required: true, span: 2 },
      { key: 'customerId', label: '客户', relation: 'customers', required: true },
      { key: 'score', label: '满意度评分（0-100）', type: 'number', required: true, defaultValue: 92 },
      { key: 'feedback', label: '客户反馈', type: 'textarea', span: 2, defaultValue: '交付及时，服务专业。' }
    ],
    submitText: '创建调查',
    onSubmit(data) {
      const score = Number(data.score);
      if (score < 0 || score > 100) throw new Error('满意度评分需在 0-100 之间');
      const cus = Biz.get('customers', data.customerId) || {};
      const rec = Biz.create('surveys', {
        title: data.title, customerId: data.customerId, customerName: cus.name || '--', score,
        status: '已回收', reportStatus: '已回收', feedback: data.feedback, date: today(),
        code: 'MY' + new Date().getFullYear() + String(Biz.all('surveys').length + 1).padStart(4, '0'),
        createdAt: new Date().toISOString()
      });
      Biz.audit('满意度', `新增满意度调查：${rec.title}（${score} 分）`);
      Biz.notify({ type: '市场', title: `新增满意度调查：${rec.title}`, detail: `${rec.customerName} · ${score} 分`, link: '/boards/market' });
      UI.toast('满意度调查已创建'); removeModal(); done && done();
    }
  });
}

function publishSurvey(s, done) {
  if (!s) return;
  if (s.instanceId) {
    const inst = Biz.instance(s.instanceId);
    if (inst && inst.status === 'running') return UI.toast('该调查已有审批中的发布流程', 'warn');
  }
  UI.confirm({
    title: '满意度调查发布审批',
    text: `确认为「${s.title}」发起满意度调查发布审批（f026）？`,
    okText: '提交发布',
    onOk() {
      try {
        const inst = submitRecordFlow('f026', 'surveys', s, {
          title: `满意度调查发布：${s.title}`, amount: 0,
          form: { surveyTitle: s.title, customerName: s.customerName, score: s.score }
        });
        Biz.update('surveys', s.id, { instanceId: inst.id, reportStatus: '审批中' });
        UI.toast('已提交发布审批：' + inst.code);
        done && done();
      } catch (e) { UI.toast(e.message, 'error'); }
    }
  });
}

function competitorForm(c, done) {
  openForm({
    title: c ? '编辑竞品' : '新增竞品',
    fields: [
      { key: 'name', label: '竞品名称', required: true },
      { key: 'industry', label: '所属行业' },
      { key: 'winRate', label: '赢单率（%）', type: 'number', required: true, defaultValue: 40 },
      { key: 'projects', label: '项目数', type: 'number', defaultValue: 10 },
      { key: 'strengths', label: '竞品优势', type: 'textarea', span: 2 },
      { key: 'threats', label: '主要威胁', type: 'textarea', span: 2 }
    ],
    values: c || {},
    submitText: c ? '保存' : '创建',
    onSubmit(data) {
      const rate = Number(data.winRate);
      if (rate < 0 || rate > 100) throw new Error('赢单率需在 0-100 之间');
      let rec;
      if (c) { rec = Biz.update('competitors', c.id, data); Biz.audit('竞品', `编辑竞品：${rec.name}`); UI.toast('竞品已保存'); }
      else {
        rec = Biz.create('competitors', { ...data, winRate: rate, code: 'JP' + new Date().getFullYear() + String(Biz.all('competitors').length + 1).padStart(4, '0'), updateDate: today(), reportStatus: '已归档' });
        Biz.audit('竞品', `新增竞品：${rec.name}`); UI.toast('竞品已创建');
      }
      removeModal(); done && done();
    }
  });
}

function submitCompetitorReport(c, done) {
  if (!c) return;
  UI.confirm({
    title: '竞品分析报告提交',
    text: `确认提交「${c.name}」竞品分析报告（f027）？当前赢单率 ${num(c.winRate)}%。`,
    okText: '提交报告',
    onOk() {
      try {
        const inst = submitRecordFlow('f027', 'competitors', c, {
          title: `竞品分析报告：${c.name}`, amount: 0,
          form: { competitor: c.name, industry: c.industry, winRate: c.winRate, threats: c.threats }
        });
        Biz.update('competitors', c.id, { instanceId: inst.id, reportStatus: '审批中' });
        UI.toast('已提交竞品分析报告：' + inst.code);
        done && done();
      } catch (e) { UI.toast(e.message, 'error'); }
    }
  });
}

/* ==================== 导出 ==================== */
function exportEntity(entity) {
  const rows = Biz.all(entity);
  const blob = new Blob([Biz.toCSV(entity, rows)], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = entity + '_' + today() + '.csv'; a.click();
  Biz.audit('导出', `导出 ${entity} ${rows.length} 条`);
  UI.toast(`已导出 ${rows.length} 条数据`);
}

/* ==================== 看板配置 ==================== */
let board = null;
const cfg = {
  key: 'market',
  title: '市场看板',
  subtitle: '市场活动 · 线索池 · 满意度调查 · 竞品分析，流程与数据全部来自业务中台',
  perm: 'crm',
  entity: 'campaigns',
  groupBy: 'status',
  columns: CAMPAIGN_COLS,
  detailWidth: 680,
  defaultView: 'kanban',
  defaultTab: 'activity',
  kpis: [
    { label: '市场活动数', icon: 'store', calc: () => Biz.all('campaigns').length, sub: '全部活动台账' },
    { label: '活动预算（万元）', icon: 'wallet', calc: () => wan(Biz.all('campaigns').reduce((s, c) => s + num(c.budget), 0)), sub: '年度活动总预算' },
    { label: '线索总量', icon: 'target', calc: () => Biz.all('leads').length, sub: '市场线索池' },
    { label: '线索转化率', icon: 'trending-up', calc: () => { const l = Biz.all('leads'); return l.length ? Math.round(l.filter(x => x.status === '已转化').length / l.length * 100) + '%' : '0%'; }, sub: '已转化线索 / 线索总量' },
    { label: '平均满意度', icon: 'smile', calc: () => { const s = Biz.all('surveys'); return s.length ? (s.reduce((a, x) => a + num(x.score), 0) / s.length).toFixed(1) + ' 分' : '--'; }, sub: '满意度调查均分' },
    { label: '竞品覆盖', icon: 'shield', calc: () => Biz.all('competitors').length, sub: '在跟踪竞品数量' }
  ],
  tabs: [
    { key: 'activity', label: '活动看板', render: () => activityHTML() },
    { key: 'leads', label: '线索池', render: () => leadsHTML() },
    { key: 'surveys', label: '满意度调查', render: () => surveysHTML() },
    { key: 'competitors', label: '竞品分析', render: () => competitorsHTML() }
  ],
  charts: [
    {
      title: '活动投入产出（元）', option: () => optBar(
        Biz.all('campaigns').map(c => c.name.slice(0, 8)),
        [{ name: '活动预算', data: Biz.all('campaigns').map(c => num(c.budget)) }, { name: '实际成本', data: Biz.all('campaigns').map(c => num(c.cost)) }]
      )
    },
    {
      title: '线索来源分布', option: () => {
        const map = {};
        Biz.all('leads').forEach(l => { map[l.source || '其他'] = (map[l.source || '其他'] || 0) + 1; });
        return optDonut(Object.keys(map).map(k => ({ name: k, value: map[k] })));
      }
    },
    {
      title: '满意度评分分布', option: () => optBar(
        ['≥95 分', '90-94 分', '85-89 分', '<85 分'],
        [{ name: '调查数量', data: [
          Biz.all('surveys').filter(s => num(s.score) >= 95).length,
          Biz.all('surveys').filter(s => num(s.score) >= 90 && num(s.score) < 95).length,
          Biz.all('surveys').filter(s => num(s.score) >= 85 && num(s.score) < 90).length,
          Biz.all('surveys').filter(s => num(s.score) < 85).length
        ] }]
      )
    },
    {
      title: '竞品赢单率对比（%）', option: () => optBar(
        Biz.all('competitors').map(c => c.name),
        [{ name: '赢单率', data: Biz.all('competitors').map(c => num(c.winRate)) }]
      )
    }
  ],
  detailTabs: [
    { key: 'base', label: '活动详情', render: (r) => campaignBaseHTML(r) },
    { key: 'leads', label: '活动线索', render: (r) => campaignLeadsHTML(r) },
    { key: 'flow', label: '审批流程', render: (r) => flowPanelHTML(r, '该活动尚未发起市场活动申请') }
  ],
  bindDetail(el, record, helpers) {
    el.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-camp-act]');
      if (!btn) return;
      const c = Biz.get('campaigns', btn.dataset.id);
      if (!c) return;
      if (btn.dataset.campAct === 'apply') return applyCampaign(c, () => helpers.refresh());
      if (btn.dataset.campAct === 'close') return closeCampaign(c, () => helpers.refresh());
      if (btn.dataset.campAct === 'edit') return campaignForm(c, () => helpers.refresh());
      if (btn.dataset.campAct === 'leads') {
        const tab = el.querySelector('[data-bd-dtab="leads"]');
        if (tab) tab.click();
      }
    });
    bindFlowDelegation(el, () => helpers.refresh());
  },
  actions: [
    { label: '新建活动', icon: 'plus', primary: true, onClick: () => campaignForm(null, () => board && board.helpers.rerender()) },
    { label: '新增线索', icon: 'target', onClick: () => leadForm(() => board && board.helpers.rerender()) },
    { label: '新增调查', icon: 'smile', onClick: () => surveyForm(() => board && board.helpers.rerender()) },
    { label: '新增竞品', icon: 'shield', onClick: () => competitorForm(null, () => board && board.helpers.rerender()) }
  ]
};
board = boardPage(cfg);

/* tab 内动作绑定（boardPage 在每次渲染后回调 tab.bind） */
cfg.tabs.forEach(tab => {
  tab.bind = (wrap) => {
    const ref = () => board && board.helpers.rerender();
    wrap.querySelectorAll('[data-mk-new]').forEach(btn => btn.addEventListener('click', () => {
      if (btn.dataset.mkNew === 'campaign') campaignForm(null, ref);
      if (btn.dataset.mkNew === 'lead') leadForm(ref);
      if (btn.dataset.mkNew === 'survey') surveyForm(ref);
      if (btn.dataset.mkNew === 'competitor') competitorForm(null, ref);
    }));
    wrap.querySelectorAll('[data-mk-export]').forEach(btn => btn.addEventListener('click', () => exportEntity(btn.dataset.mkExport)));
    wrap.querySelectorAll('[data-camp-act]').forEach(btn => btn.addEventListener('click', () => {
      const c = Biz.get('campaigns', btn.dataset.id);
      if (btn.dataset.campAct === 'apply') applyCampaign(c, ref);
      if (btn.dataset.campAct === 'close') closeCampaign(c, ref);
    }));
    // 线索
    const q = wrap.querySelector('[data-mk-q="lead"]');
    if (q) q.addEventListener('input', () => { mkState.leadQ = q.value; ref(); });
    const ls = wrap.querySelector('[data-mk-lead-status]');
    if (ls) ls.addEventListener('change', () => { mkState.leadStatus = ls.value; ref(); });
    const lsrc = wrap.querySelector('[data-mk-lead-source]');
    if (lsrc) lsrc.addEventListener('change', () => { mkState.leadSource = lsrc.value; ref(); });
    wrap.querySelectorAll('[data-lead-row]').forEach(tr => tr.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      openLeadDetail(tr.dataset.leadRow, ref);
    }));
    wrap.querySelectorAll('[data-lead-act]').forEach(btn => btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const l = Biz.get('leads', btn.dataset.id);
      if (btn.dataset.leadAct === 'detail') return openLeadDetail(l.id, ref);
      if (btn.dataset.leadAct === 'assign') return assignLead(l, ref);
      if (btn.dataset.leadAct === 'convert') return convertLead(l, ref);
    }));
    // 满意度
    const sq = wrap.querySelector('[data-mk-q="survey"]');
    if (sq) sq.addEventListener('input', () => { mkState.surveyQ = sq.value; ref(); });
    wrap.querySelectorAll('[data-survey-act]').forEach(btn => btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const s = Biz.get('surveys', btn.dataset.id);
      if (btn.dataset.surveyAct === 'publish') return publishSurvey(s, ref);
      if (btn.dataset.surveyAct === 'detail') {
        UI.modal({
          title: '满意度调查详情', size: 'sm',
          body: `<div class="detail-list">${[['调查主题', esc(s.title)], ['客户名称', esc(s.customerName)], ['满意度评分', num(s.score) + ' 分'], ['调查状态', esc(s.reportStatus || s.status)], ['调查日期', d10(s.date)], ['客户反馈', esc(s.feedback || '--')]].map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${v}</b></div>`).join('')}</div>`,
          foot: `<button class="btn" data-close>关闭</button><button class="btn btn-primary" data-close>关闭详情</button>`
        });
      }
    }));
    // 竞品
    const cq = wrap.querySelector('[data-mk-q="comp"]');
    if (cq) cq.addEventListener('input', () => { mkState.compQ = cq.value; ref(); });
    wrap.querySelectorAll('[data-comp-act]').forEach(btn => btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const c = Biz.get('competitors', btn.dataset.id);
      if (btn.dataset.compAct === 'edit') return competitorForm(c, ref);
      if (btn.dataset.compAct === 'report') return submitCompetitorReport(c, ref);
    }));
    wrap.querySelectorAll('[data-comp-row]').forEach(tr => tr.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      const c = Biz.get('competitors', tr.dataset.compRow);
      UI.modal({
        title: '竞品分析 · ' + esc(c.name), size: 'sm',
        body: `<div class="detail-list">${[['竞品名称', esc(c.name)], ['所属行业', esc(c.industry)], ['赢单率', num(c.winRate) + '%'], ['跟踪项目数', num(c.projects)], ['竞品优势', esc(c.strengths || '--')], ['主要威胁', esc(c.threats || '--')], ['报告状态', esc(c.reportStatus || '--')], ['更新时间', d10(c.updateDate)]].map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${v}</b></div>`).join('')}</div>`,
        foot: `<button class="btn" data-close>关闭</button><button class="btn btn-primary" data-close>关闭详情</button>`
      });
    }));
  };
});

export default board;
