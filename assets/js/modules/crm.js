/* ============================================================
   中建数智平台 · 客户/商机/报价 业务域模块
   - 幂等种子扩展（客户联系人/跟进记录/报备状态、商机活动）
   - 流程完成回调：f001 客户报备（通过→客户生效）、f003 报价审批
   - 共享流程视图与审批组件（客户中心 / 商机 / 报价 / 工单页面复用）
   ============================================================ */
import { icon } from '../core/icons.js';
import * as UI from '../core/ui.js';
import { navigate } from '../core/router.js';
import { Biz } from '../core/biz.js';

const today = () => new Date().toISOString().slice(0, 10);
const fmt = (n) => Number(n || 0).toLocaleString('zh-CN', { maximumFractionDigits: 2 });
const esc = (s) => UI.esc(s);

/* ==================== 共享流程视图 ==================== */
export function flowPanelHTML(record, emptyHint = '该记录尚未提交审批') {
  const instId = record.instanceId || record.flowInstanceId;
  if (!instId) {
    return `<div class="cf-card cf-flow-empty"><div class="empty-state" style="padding:26px 10px">
      <div class="empty-icon">${icon('git-branch', 28)}</div>
      <div class="empty-title">暂无审批流程</div>
      <div class="empty-desc">${esc(emptyHint)}</div>
    </div></div>`;
  }
  const inst = Biz.instance(instId);
  if (!inst) return '<div class="cf-card"><div class="empty-title">流程实例不存在</div></div>';
  const me = Biz.currentUser().name;
  const admin = Biz.can('*');
  const statusTag = inst.status === 'approved' ? UI.tag('已办结', 'green')
    : inst.status === 'rejected' ? UI.tag('已驳回', 'red')
      : inst.status === 'withdrawn' ? UI.tag('已撤回', 'gray')
        : UI.tag('审批中', 'blue');
  const nodes = (inst.nodes || []).filter(n => n.type === 'approve');
  const nodesHTML = nodes.map(n => {
    const tasks = Biz.nodeTasks(inst.id, n.id);
    const pend = tasks.filter(t => t.status === 'pending');
    const done = tasks.filter(t => t.status === 'done');
    const state = tasks.length === 0 ? 'waiting' : pend.length ? 'pending' : done.length ? 'done' : 'skipped';
    const stateIcon = state === 'done' ? 'check' : state === 'pending' ? 'clock' : state === 'skipped' ? 'minus' : 'circle';
    return `<div class="flow-node ${state}">
      <div class="flow-node-dot">${icon(stateIcon, 11)}</div>
      <div class="flow-node-main">
        <div class="flow-node-title">${esc(n.name)}<span class="flow-node-mode">${n.mode === 'all' ? '会签' : '或签'}</span>${state === 'pending' ? UI.tag('当前节点', 'blue') : state === 'done' ? UI.tag('已完成', 'green') : ''}</div>
        ${tasks.map(t => {
          const canHandle = t.status === 'pending' && (t.assignee === me || admin);
          return `<div class="flow-task">
            <span class="flow-task-user">${UI.avatar(t.assignee, 'sm')}${esc(t.assignee)}</span>
            <span class="tag ${t.status === 'pending' ? 'tag-orange' : t.status === 'done' ? 'tag-green' : 'tag-gray'}">${t.status === 'pending' ? '待处理' : t.status === 'done' ? (t.action === '驳回' ? '已驳回' : '已同意') : '已跳过'}</span>
            ${t.opinion ? `<span class="flow-opinion" title="${esc(t.opinion)}">${esc(t.opinion)}</span>` : ''}
            ${canHandle ? `<span class="flow-task-btns">${admin && t.assignee !== me ? '<span class="tag tag-purple">管理员代批</span>' : ''}<button class="btn btn-xs btn-primary" data-approve="${t.id}">同意</button><button class="btn btn-xs btn-danger" data-reject="${t.id}">驳回</button></span>` : ''}
          </div>`;
        }).join('')}
        ${tasks.length === 0 ? '<div class="flow-task"><span class="text-3 f12">该节点暂未激活</span></div>' : ''}
      </div>
    </div>`;
  }).join('');
  const history = (inst.history || []).map((h, i, arr) => `<div class="timeline-item ${i === arr.length - 1 && inst.status === 'running' ? 'active' : 'done'}">
    <span class="timeline-dot"></span>
    <div class="timeline-title">${esc(h.node)} · ${esc(h.user)} <span class="text-3 f12">${esc(h.action)}</span></div>
    <div class="timeline-meta">${h.time}</div>
    ${h.opinion ? `<div class="timeline-content">${esc(h.opinion)}</div>` : ''}
  </div>`).join('');
  return `<div class="cf-flow-tab">
    <div class="cf-flow-head"><b>${esc(inst.flowName)}</b>${statusTag}<span class="f12 text-3">流程编号 ${esc(inst.code)}</span></div>
    <div class="cf-flow-meta">发起人 ${esc(inst.initiator)} · ${String(inst.startedAt || '').slice(0, 16).replace('T', ' ')} · 流程金额 ${fmt(inst.amount)} 元</div>
    <div class="flow-nodes">${nodesHTML}</div>
    <div class="cf-section-title mt16">流程轨迹</div>
    <div class="timeline">${history || '<div class="text-3 f12" style="padding:8px 0">暂无轨迹</div>'}</div>
    ${inst.status === 'running' && inst.initiator === me ? `<div class="mt12"><button class="btn btn-sm" data-flow-withdraw="${inst.id}">撤回流程</button></div>` : ''}
    <div class="mt12"><button class="btn btn-sm" data-flow-center>${icon('git-branch', 13)} 进入流程中心</button></div>
  </div>`;
}

export function bindFlowPanel(scope, record, onDone) {
  if (!scope) return;
  scope.querySelectorAll('[data-approve]').forEach(b => b.addEventListener('click', () => openTaskOpinion(b.dataset.approve, 'approve', onDone)));
  scope.querySelectorAll('[data-reject]').forEach(b => b.addEventListener('click', () => openTaskOpinion(b.dataset.reject, 'reject', onDone)));
  scope.querySelectorAll('[data-flow-center]').forEach(b => b.addEventListener('click', () => navigate('/workflow')));
  const wb = scope.querySelector('[data-flow-withdraw]');
  if (wb) wb.addEventListener('click', () => {
    UI.confirm({
      title: '撤回流程', text: '确认撤回当前审批流程？撤回后可修改单据重新提交。', danger: true,
      onOk() {
        try { Biz.withdrawInstance(wb.dataset.flowWithdraw); UI.toast('流程已撤回'); onDone && onDone(); }
        catch (e) { UI.toast(e.message, 'error'); }
      }
    });
  });
}

export function openTaskOpinion(taskId, action, onDone) {
  const task = (Biz.db.workflow.tasks || []).find(t => t.id === taskId);
  if (!task) { UI.toast('审批任务不存在', 'error'); return; }
  const isReject = action === 'reject';
  UI.modal({
    title: isReject ? '驳回审批' : '审批通过',
    size: 'sm',
    body: `<div class="detail-list">
        ${[['流程标题', esc(task.title)], ['当前节点', esc(task.nodeName)], ['发起人', esc(task.initiator)], ['审批人', esc(task.assignee) + (Biz.can('*') && task.assignee !== Biz.currentUser().name ? '（管理员代批）' : '')]].map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${v}</b></div>`).join('')}
      </div>
      ${UI.formItem('审批意见', `<textarea class="textarea" name="opinion">${isReject ? '材料不完整，请补充后重新提交。' : '同意'}</textarea>`, { required: true })}`,
    foot: `<button class="btn" data-close>取消</button><button class="btn ${isReject ? 'btn-danger' : 'btn-primary'}" data-ok>${isReject ? '确认驳回' : '确认同意'}</button>`,
    onMount(el, close) {
      el.querySelector('[data-ok]').addEventListener('click', () => {
        const opinion = (el.querySelector('[name="opinion"]').value || '').trim() || (isReject ? '驳回' : '同意');
        try {
          if (isReject) Biz.rejectTask(taskId, opinion); else Biz.approveTask(taskId, opinion);
          UI.toast(isReject ? '已驳回流程' : '审批已通过');
          close();
          onDone && onDone();
        } catch (e) { UI.toast(e.message, 'error'); }
      });
    }
  });
}

/* ==================== 流程发起 ==================== */
export function startRecordFlow(flowKey, entity, record, { title, amount = 0, form = {} } = {}) {
  const inst = Biz.startFlow(flowKey, {
    title: title || `${record.name || record.title || record.code}审批`,
    amount, related: { entity, id: record.id }, form: { ...record, ...form }
  });
  Biz.update(entity, record.id, { instanceId: inst.id });
  Biz.audit('流程', `发起「${inst.title}」`);
  return inst;
}

/* ==================== 业务域种子扩展（幂等） ==================== */
const FOLLOW_TYPES = ['电话联系', '上门拜访', '线上会议', '方案汇报', '商务谈判'];
function seedExtras(biz) {
  (biz.all('customers') || []).forEach((c, i) => {
    const patch = {};
    if (!c.followUps || !c.followUps.length) {
      patch.followUps = [0, 1, 2].map(j => ({
        id: 'fu_seed_' + c.id + '_' + j,
        time: `${c.lastContact || today()} ${['09:30', '14:20', '16:10'][j]}`,
        type: FOLLOW_TYPES[(i + j) % FOLLOW_TYPES.length],
        content: [
          '沟通项目背景与年度数字化规划，客户对智慧工地平台兴趣较高。',
          '汇报解决方案与同行业案例，约定下周进行产品演示。',
          '商务条款初步沟通，客户关注实施周期与交付团队配置。'
        ][j],
        user: c.manager || c.contact
      }));
    }
    if (!c.contacts || !c.contacts.length) {
      patch.contacts = [{ id: 'ct_seed_' + c.id, name: c.contact || '联系人', title: '商务经理', phone: c.phone || '--', email: c.email || '--', primary: true }];
    }
    if (c.owner == null) patch.owner = c.manager;
    if (!c.createdAt) patch.createdAt = String(c.lastContact || today()) + 'T09:00:00.000Z';
    if (!c.reportStatus) patch.reportStatus = '已生效';
    if (Object.keys(patch).length) biz.update('customers', c.id, patch);
  });
  (biz.all('opportunities') || []).forEach(o => {
    const patch = {};
    if (!o.activities) patch.activities = [{ time: o.lastActivity || today(), type: '电话联系', content: '沟通项目需求与预算范围', user: o.owner }];
    if (o.probability == null) patch.probability = { '初步接触': 10, '需求确认': 30, '方案报价': 50, '商务谈判': 70, '赢单': 100, '输单': 0 }[o.stage] || 10;
    if (o.contractId === undefined) patch.contractId = null;
    if (Object.keys(patch).length) biz.update('opportunities', o.id, patch);
  });
  (biz.all('quotes') || []).forEach(q => {
    if (q.contractId === undefined) biz.update('quotes', q.id, { contractId: null });
  });
  seedBoardExtras(biz);
}

/* 看板域（市场活动/线索/满意度/竞品/销售目标/客户拜访）幂等种子扩展 */
function seedBoardExtras(biz) {
  const todayStr = today();
  (biz.all('campaigns') || []).forEach((c, i) => {
    const patch = {};
    if (!c.code) patch.code = 'HD2026' + String(i + 1).padStart(4, '0');
    if (c.status === '审批中') patch.status = '申请中';
    if (c.status === '已结案') patch.progress = 100;
    if (c.leads == null) patch.leads = 0;
    if (c.cost == null) patch.cost = 0;
    if (c.instanceId === undefined) patch.instanceId = null;
    if (!c.createdAt) patch.createdAt = (c.startDate || todayStr) + 'T09:00:00.000Z';
    if (Object.keys(patch).length) biz.update('campaigns', c.id, patch);
  });
  (biz.all('leads') || []).forEach((l, i) => {
    const patch = {};
    if (!l.code) patch.code = 'XS2026' + String(i + 1).padStart(4, '0');
    if (!l.customerId) {
      const c = (biz.all('customers') || []).find(x => x.name === l.customerName);
      if (c) patch.customerId = c.id;
    }
    if (l.opportunityId === undefined) patch.opportunityId = null;
    if (!l.createdAt) patch.createdAt = (l.date || todayStr) + 'T09:00:00.000Z';
    if (l.status === '已转化' && !l.customerId) {
      const c0 = (biz.all('customers') || [])[0];
      if (c0) patch.customerId = c0.id;
    }
    if (Object.keys(patch).length) biz.update('leads', l.id, patch);
  });
  (biz.all('surveys') || []).forEach((v, i) => {
    const patch = {};
    if (!v.code) patch.code = 'MY2026' + String(i + 1).padStart(4, '0');
    if (!v.createdAt) patch.createdAt = (v.date || todayStr) + 'T09:00:00.000Z';
    if (v.status === '已回收' && !v.reportStatus) patch.reportStatus = '已回收';
    if (Object.keys(patch).length) biz.update('surveys', v.id, patch);
  });
  (biz.all('competitors') || []).forEach((c, i) => {
    const patch = {};
    if (!c.code) patch.code = 'JP2026' + String(i + 1).padStart(4, '0');
    if (c.reportStatus === undefined) patch.reportStatus = '已归档';
    if (!c.updateDate) patch.updateDate = todayStr;
    if (Object.keys(patch).length) biz.update('competitors', c.id, patch);
  });
  (biz.all('salesTargets') || []).forEach((t, i) => {
    const patch = {};
    if (!t.code) patch.code = 'MB2026' + String(i + 1).padStart(4, '0');
    if (!t.status) patch.status = '进行中';
    if (t.forecastConfirmed === undefined) patch.forecastConfirmed = false;
    if (t.instanceId === undefined) patch.instanceId = null;
    if (Object.keys(patch).length) biz.update('salesTargets', t.id, patch);
  });
  (biz.all('customerVisits') || []).forEach((v, i) => {
    const patch = {};
    if (!v.code) patch.code = 'BF2026' + String(i + 1).padStart(4, '0');
    if (!v.status) patch.status = '待执行';
    if (v.instanceId === undefined) patch.instanceId = null;
    if (Object.keys(patch).length) biz.update('customerVisits', v.id, patch);
  });
  (biz.all('contracts') || []).forEach(c => {
    if (c.commissionStatus === undefined) biz.update('contracts', c.id, { commissionStatus: '未申请', commissionRate: 1.5 });
  });
}

/* ==================== 流程完成回调 ==================== */
function hookCustomerReport(inst, biz) {
  const approved = inst.status === 'approved';
  let c = inst.related && biz.get('customers', inst.related.id);
  if (!c && inst.form && inst.form.customerName) {
    c = biz.create('customers', {
      name: inst.form.customerName, short: String(inst.form.customerName).slice(0, 8),
      industry: inst.form.industry || '建筑工程', level: inst.form.level || 'B',
      status: approved ? '潜在客户' : '报备驳回', reportStatus: approved ? '已生效' : '已驳回',
      manager: inst.form.manager || inst.initiator, owner: inst.form.manager || inst.initiator,
      contact: inst.form.contact || inst.form.manager || inst.initiator, phone: inst.form.phone || '--',
      source: inst.form.source || '客户报备', address: '待补充', health: 60,
      contacts: [], followUps: [], tags: ['报备客户']
    });
  }
  if (!c) return;
  const patch = {
    reportStatus: approved ? '已生效' : '已驳回',
    reportNo: inst.code,
    instanceId: inst.id,
    reportApprovedAt: approved ? today() : null
  };
  if (approved) {
    if (['报备待审', '报备驳回'].includes(c.status)) patch.status = '潜在客户';
    patch.lastFollowAt = c.lastFollowAt || today();
  } else {
    patch.status = '报备驳回';
  }
  biz.update('customers', c.id, patch);
  biz.audit('客户报备', `${approved ? '通过' : '驳回'}客户报备：${c.name}（${inst.code}）`);
  biz.notify({
    type: '客户', title: `${approved ? '客户报备通过' : '客户报备被驳回'}：${c.name}`,
    detail: `${inst.flowName} · ${inst.code}`, link: '/crm/customers', to: inst.initiator
  });
}

function hookQuoteApprove(inst, biz) {
  const q = inst.related && inst.related.entity === 'quotes' ? biz.get('quotes', inst.related.id) : null;
  if (!q) return;
  const approved = inst.status === 'approved';
  biz.update('quotes', q.id, {
    status: approved ? '已通过' : '已驳回',
    approvedAt: approved ? today() : null, instanceId: inst.id
  });
  biz.audit('报价审批', `${approved ? '通过' : '驳回'}报价单：${q.code}（${inst.code}）`);
  biz.notify({
    type: '报价', title: `${approved ? '报价审批通过' : '报价被驳回'}：${q.name}`,
    detail: `${inst.flowName} · ${inst.code}`, link: '/crm/quotes', to: inst.initiator
  });
}

/* ==================== 市场/销售看板流程回调（f023~f036） ==================== */
function relatedRecord(inst, entity, biz) {
  if (!inst.related || inst.related.entity !== entity || !inst.related.id) return null;
  return biz.get(entity, inst.related.id);
}

function marker(inst, biz, action, detail, link, type = '业务') {
  biz.audit(action, detail);
  biz.notify({ type, title: detail, detail: `${inst.flowName} · ${inst.code}`, link, to: inst.initiator });
}

/* f023 市场活动申请：通过→筹备中；驳回→保持申请中 */
function hookCampaignApply(inst, biz) {
  const c = relatedRecord(inst, 'campaigns', biz);
  if (!c) return;
  const approved = inst.status === 'approved';
  biz.update('campaigns', c.id, {
    status: approved ? '筹备中' : '申请中',
    flowStatus: approved ? '已通过' : '已驳回',
    instanceId: inst.id,
    progress: approved ? Math.max(Number(c.progress) || 0, 20) : (Number(c.progress) || 0),
    approvedAt: approved ? new Date().toISOString() : null
  });
  marker(inst, biz, '市场活动', `${approved ? '活动申请通过' : '活动申请被驳回'}：${c.name}`, '/boards/market');
}

/* f024 市场活动结案：通过→已结案 */
function hookCampaignClose(inst, biz) {
  const c = relatedRecord(inst, 'campaigns', biz);
  if (!c) return;
  const approved = inst.status === 'approved';
  biz.update('campaigns', c.id, {
    status: approved ? '已结案' : '执行中',
    progress: approved ? 100 : (Number(c.progress) || 0),
    flowStatus: approved ? '已结案' : '结案驳回',
    closedAt: approved ? new Date().toISOString() : null,
    instanceId: inst.id
  });
  marker(inst, biz, '市场活动', `${approved ? '活动结案完成' : '活动结案被驳回'}：${c.name}`, '/boards/market');
}

/* f025 线索分配申请：通过→更新线索负责人并进入跟进中 */
function hookLeadAssign(inst, biz) {
  const l = relatedRecord(inst, 'leads', biz);
  if (!l) return;
  const approved = inst.status === 'approved';
  const owner = (inst.form && inst.form.owner) || l.owner;
  biz.update('leads', l.id, {
    owner: approved ? owner : l.owner,
    status: approved ? '跟进中' : l.status,
    assignmentStatus: approved ? '已分配' : '已驳回',
    assignedAt: approved ? new Date().toISOString() : null,
    instanceId: inst.id
  });
  if (approved && owner) biz.notify({ type: '线索', title: `新分配线索：${l.name}`, detail: `负责人 ${owner} · ${l.source || ''}`, link: '/boards/market', to: owner });
  marker(inst, biz, '线索分配', `${approved ? '线索分配通过' : '线索分配被驳回'}：${l.name}`, '/boards/market');
}

/* f026 满意度调查发布 */
function hookSurveyPublish(inst, biz) {
  const v = relatedRecord(inst, 'surveys', biz);
  if (!v) return;
  const approved = inst.status === 'approved';
  biz.update('surveys', v.id, { reportStatus: approved ? '已发布' : '已驳回', instanceId: inst.id });
  marker(inst, biz, '满意度', `${approved ? '满意度调查已发布' : '满意度调查发布被驳回'}：${v.title}`, '/boards/market');
}

/* f027 竞品分析报告提交 */
function hookCompetitorReport(inst, biz) {
  const c = relatedRecord(inst, 'competitors', biz);
  if (!c) return;
  const approved = inst.status === 'approved';
  biz.update('competitors', c.id, { reportStatus: approved ? '已提交' : '已驳回', instanceId: inst.id, updateDate: today() });
  marker(inst, biz, '竞品分析', `${approved ? '竞品分析报告已提交' : '竞品分析报告被驳回'}：${c.name}`, '/boards/market');
}

/* f030 客户拜访申请：通过→拜访完成并生成客户跟进记录 */
function hookVisitApprove(inst, biz) {
  const v = relatedRecord(inst, 'customerVisits', biz);
  if (!v) return;
  const approved = inst.status === 'approved';
  const result = (inst.form && inst.form.result) || v.result || '拜访完成';
  const patch = {
    status: approved ? '已完成' : '待执行',
    result: approved ? result : v.result,
    instanceId: inst.id,
    approvedAt: approved ? new Date().toISOString() : null
  };
  biz.update('customerVisits', v.id, patch);
  if (approved && v.customerId) {
    biz.addFollowUp(v.customerId, { type: v.type || '上门拜访', content: `客户拜访（${v.visitDate || today()}）：${v.purpose || ''}；结果：${result}` });
    biz.update('customers', v.customerId, { lastFollowAt: today() });
  }
  marker(inst, biz, '客户拜访', `${approved ? '客户拜访审批通过' : '客户拜访被驳回'}：${v.customerName}`, '/boards/sales');
}

/* f032 销售目标制定：通过→目标确认 */
function hookTargetApprove(inst, biz) {
  const t = relatedRecord(inst, 'salesTargets', biz);
  if (!t) return;
  const approved = inst.status === 'approved';
  biz.update('salesTargets', t.id, {
    status: approved ? '已确认' : '已驳回',
    targetStatus: approved ? '已确认' : '已驳回',
    instanceId: inst.id,
    confirmedAt: approved ? new Date().toISOString() : null
  });
  marker(inst, biz, '销售目标', `${approved ? '销售目标已确认' : '销售目标被驳回'}：${t.owner} · ${t.quarter}`, '/boards/sales');
}

/* f033 销售预测提交：通过→写回目标预测值 */
function hookForecastSubmit(inst, biz) {
  const t = relatedRecord(inst, 'salesTargets', biz);
  if (!t) return;
  const approved = inst.status === 'approved';
  const forecast = Number((inst.form && inst.form.forecast) || inst.amount || t.forecast || 0);
  biz.update('salesTargets', t.id, {
    forecast: approved ? forecast : t.forecast,
    forecastConfirmed: approved,
    forecastStatus: approved ? '已确认' : '已驳回',
    forecastAt: approved ? new Date().toISOString() : (t.forecastAt || null),
    instanceId: inst.id
  });
  marker(inst, biz, '销售预测', `${approved ? '销售预测已确认' : '销售预测被驳回'}：${t.owner} · ${fmt(forecast)} 元`, '/boards/sales');
}

/* f034 商机阶段评审：通过→推进商机阶段 */
function hookOppReview(inst, biz) {
  const o = relatedRecord(inst, 'opportunities', biz);
  if (!o) return;
  const approved = inst.status === 'approved';
  const targetStage = (inst.form && inst.form.targetStage) || o.stage;
  if (approved) {
    const stages = ['初步接触', '需求确认', '方案报价', '商务谈判', '赢单', '输单'];
    if (stages.includes(targetStage) && targetStage !== o.stage) {
      const activities = (o.activities || []).slice();
      activities.unshift({ time: today(), type: '阶段评审', content: `阶段评审通过：${o.stage} → ${targetStage}`, user: inst.initiator });
      biz.moveOpportunity(o.id, targetStage, { activities, reviewStatus: '已通过', instanceId: inst.id });
    } else {
      biz.update('opportunities', o.id, { reviewStatus: '已通过', instanceId: inst.id });
    }
  } else {
    biz.update('opportunities', o.id, { reviewStatus: '已驳回', instanceId: inst.id });
  }
  marker(inst, biz, '商机评审', `${approved ? '商机阶段评审通过' : '商机阶段评审被驳回'}：${o.name}`, '/boards/sales');
}

/* f035 客户信用申请：通过→授予信用额度 */
function hookCreditApply(inst, biz) {
  const c = relatedRecord(inst, 'customers', biz);
  if (!c) return;
  const approved = inst.status === 'approved';
  const limit = Number((inst.form && inst.form.creditLimit) || inst.amount || 0);
  biz.update('customers', c.id, {
    creditStatus: approved ? '已授予' : '已驳回',
    creditLimit: approved ? limit : (c.creditLimit || 0),
    instanceId: inst.id
  });
  marker(inst, biz, '客户信用', `${approved ? '客户信用额度已授予' : '客户信用申请被驳回'}：${c.name}`, '/crm/customers');
}

/* f036 销售提成申请：通过→合同提成登记 */
function hookCommissionApply(inst, biz) {
  const c = relatedRecord(inst, 'contracts', biz);
  if (!c) return;
  const approved = inst.status === 'approved';
  const amount = Number((inst.form && inst.form.commission) || inst.amount || 0);
  biz.update('contracts', c.id, {
    commissionStatus: approved ? '已审批' : '已驳回',
    commissionAmount: approved ? amount : 0,
    commissionAt: approved ? new Date().toISOString() : null,
    instanceId: inst.id
  });
  marker(inst, biz, '销售提成', `${approved ? '销售提成已审批' : '销售提成被驳回'}：${c.name} · ${fmt(amount)} 元`, '/boards/sales');
}

/* 其余看板流程（f028 物料 / f029 文案 / f031 销售支持）通过后的通用记录 */
function hookGenericBoardFlow(label) {
  return (inst, biz) => {
    marker(inst, biz, label, `${inst.flowName}${inst.status === 'approved' ? '已办结' : '被驳回'}：${inst.title}`, inst.category === '市场审批' ? '/boards/market' : '/boards/sales', '流程');
  };
}

export function register(BizInst) {
  const b = BizInst || Biz;
  b.seedOnce('crm-domain-seed', (biz) => seedExtras(biz));
  // 第一轮：客户报备 / 报价审批
  b.onFlowComplete('f001', hookCustomerReport);
  b.onFlowComplete('f003', hookQuoteApprove);
  // 第二轮：市场看板流程
  b.onFlowComplete('f023', hookCampaignApply);
  b.onFlowComplete('f024', hookCampaignClose);
  b.onFlowComplete('f025', hookLeadAssign);
  b.onFlowComplete('f026', hookSurveyPublish);
  b.onFlowComplete('f027', hookCompetitorReport);
  b.onFlowComplete('f028', hookGenericBoardFlow('营销物料'));
  b.onFlowComplete('f029', hookGenericBoardFlow('营销文案'));
  // 第二轮：销售看板流程
  b.onFlowComplete('f030', hookVisitApprove);
  b.onFlowComplete('f031', hookGenericBoardFlow('销售支持'));
  b.onFlowComplete('f032', hookTargetApprove);
  b.onFlowComplete('f033', hookForecastSubmit);
  b.onFlowComplete('f034', hookOppReview);
  b.onFlowComplete('f035', hookCreditApply);
  b.onFlowComplete('f036', hookCommissionApply);
}

export default { register };
