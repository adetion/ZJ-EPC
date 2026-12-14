/* ============================================================
   中建数智平台 · 流程办理详情（业务中台流程引擎驱动）
   动态表单 / 流程节点图 / 审批轨迹 / 同意·驳回·转办·加签·撤回 / 关联业务
   ============================================================ */
import { icon } from '../core/icons.js';
import * as UI from '../core/ui.js';
import { Biz } from '../core/biz.js';
import { navigate } from '../core/router.js';

const ENTITY_LABEL = {
  contracts: '合同', projects: '项目', customers: '客户', opportunities: '商机', quotes: '报价单',
  purchaseRequests: '采购申请', purchaseOrders: '采购订单', expenseClaims: '费用报销', tickets: '服务工单',
  suppliers: '供应商', knowledgeDocs: '知识文档', employees: '员工', jobs: '招聘岗位'
};
const RELATED_ROUTE = {
  contracts: '/contracts', projects: '/projects', customers: '/crm/customers', opportunities: '/crm/opportunities',
  quotes: '/crm/quotes', purchaseRequests: '/purchase/center', purchaseOrders: '/purchase/center',
  expenseClaims: '/finance/center?tab=expense', tickets: '/service/tickets', suppliers: '/suppliers',
  knowledgeDocs: '/knowledge', employees: '/hr/center', jobs: '/hr/center'
};
const FIELD_LABELS = {
  title: '标题', amount: '金额（元）', reason: '申请事由', applicant: '申请人', dept: '申请部门', type: '申请类型',
  customer: '客户', customerName: '客户名称', customerId: '客户编号', projectName: '项目名称', projectId: '项目编号',
  contractId: '合同编号', contractName: '合同名称', entity: '关联业务', entityId: '关联单据', startDate: '开始日期',
  endDate: '结束日期', days: '天数', autoProject: '自动生成项目', priority: '优先级', phone: '联系电话',
  email: '电子邮箱', remark: '备注', description: '说明', items: '明细', files: '附件', leaveType: '请假类型',
  startTime: '开始时间', endTime: '结束时间', estimate: '预计费用', destination: '目的地', formKey: '表单标识', formName: '表单名称'
};
const STATUS_META = {
  running: { label: '审批中', type: 'blue' },
  approved: { label: '已办结', type: 'green' },
  rejected: { label: '已驳回', type: 'red' },
  withdrawn: { label: '已撤回', type: 'gray' }
};
const NODE_STATE_LABEL = { done: '已完成', active: '处理中', pending: '未开始', reject: '已驳回', withdrawn: '已终止' };
const QUICK_OPINIONS = ['同意，请继续办理', '情况属实，同意', '已核实，同意', '资金预算充足，同意', '同意，按流程约定执行'];
const REJECT_OPINIONS = ['驳回：材料不完整，请补充后重新提交', '驳回：金额超出预算额度，请调整后重新提交'];

/* ---------------- 工具 ---------------- */
const esc = UI.esc;
const me = () => Biz.currentUser().name;
const money = (n) => Number(n || 0).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const asDate = (v) => (v instanceof Date ? v : new Date(v));
const fmtDT = (v) => (v ? UI.fmtDate(asDate(v), 'YYYY-MM-DD HH:mm') : '--');
const fmtMD = (v) => (v ? UI.fmtDate(asDate(v), 'MM-DD HH:mm') : '--');
const statusTag = (s) => { const m = STATUS_META[s] || { label: s || '--', type: 'gray' }; return UI.tag(m.label, m.type, true); };

function durText(from, to) {
  const start = new Date(from || 0).getTime();
  if (!start || isNaN(start)) return '--';
  const end = to ? new Date(to).getTime() : Date.now();
  const ms = Math.max(0, end - start);
  const days = Math.floor(ms / 86400000);
  const hours = Math.floor((ms % 86400000) / 3600000);
  const mins = Math.round((ms % 3600000) / 60000);
  if (days > 30) return '30天+';
  if (days > 0) return `${days}天${hours}小时`;
  if (hours > 0) return `${hours}小时${mins}分`;
  return `${Math.max(1, mins)}分钟`;
}

let RUNTIME = null;
async function loadFormRuntime() {
  if (RUNTIME !== null) return RUNTIME;
  try {
    const m = await import('../modules/form-runtime.js');
    RUNTIME = m && typeof m === 'object' ? m : false;
  } catch (e) { RUNTIME = false; }
  return RUNTIME || null;
}

/* ---------------- 定位流程 ---------------- */
function resolveFlow(rawId) {
  const user = me();
  let task = null;
  let inst = null;
  if (rawId) {
    task = Biz.db.workflow.tasks.find(t => t.id === rawId) || null;
    if (task) inst = Biz.instance(task.instanceId);
    if (!inst) inst = Biz.instance(rawId);
  }
  if (!inst) {
    // 兜底：我的第一条待办 / 最新流程实例
    const todo = Biz.myTasks('todo');
    if (todo.length) { task = todo[0]; inst = Biz.instance(task.instanceId); }
  }
  if (!inst) {
    const latest = Biz.instances({ pageSize: 1 }).rows[0];
    inst = latest || null;
  }
  if (!inst) return null;
  const tasks = Biz.db.workflow.tasks.filter(t => t.instanceId === inst.id)
    .sort((a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0));
  const mine = tasks.filter(t => t.assignee === user);
  if (!task || task.instanceId !== inst.id) {
    task = mine.find(t => t.status === 'pending') || mine[mine.length - 1] || tasks.find(t => t.status === 'pending') || tasks[tasks.length - 1] || null;
  }
  const myPending = tasks.find(t => t.assignee === user && t.status === 'pending') || null;
  const myDone = tasks.filter(t => t.assignee === user && t.status !== 'pending');
  return {
    inst, task, tasks, myPending, myDone,
    canWithdraw: inst.initiator === user && inst.status === 'running'
  };
}

/* ---------------- 流程节点 ---------------- */
const CONTROL_NODE_ICON = { condition: 'git-branch', parallel: 'git-merge', cc: 'users', subflow: 'workflow' };
const isControlNode = (n) => !['start', 'approve', 'end'].includes(n.type);
function nodeStates(flow) {
  const { inst, tasks } = flow;
  const rejectedTask = tasks.find(t => t.action === '驳回');
  const rejectedIdx = rejectedTask ? inst.nodes.findIndex(n => n.id === rejectedTask.nodeId) : -1;
  const finished = ['approved', 'rejected', 'withdrawn'].includes(inst.status);
  return inst.nodes.map((n, i) => {
    /* 条件分支 / 并行 / 抄送 / 子流程等编排节点：core 运行时不产生待办，展示为「流程控制」 */
    if (isControlNode(n)) {
      return {
        node: n, state: 'control', time: '', actors: [], index: i, control: true,
        passed: finished || i < (inst.currentNode || 0)
      };
    }
    let state = 'pending';
    let time = '';
    let actors = [];
    const nodeTasks = tasks.filter(t => t.nodeId === n.id);
    actors = nodeTasks.length ? nodeTasks.map(t => t.assignee)
      : (n.assignees || []).slice();
    const doneTask = nodeTasks.find(t => t.status === 'done');
    if (doneTask) time = fmtMD(doneTask.doneAt || doneTask.createdAt);
    if (inst.status === 'approved') {
      const acted = nodeTasks.some(t => t.status === 'done') || (inst.history || []).some(h => h.node === n.name && ['同意', '完成'].includes(h.action));
      state = n.type === 'approve' && !acted ? 'skipped' : 'done';
    }
    else if (inst.status === 'rejected') {
      if (i < rejectedIdx) state = 'done';
      else if (i === rejectedIdx) state = 'reject';
    } else if (inst.status === 'withdrawn') {
      if (i < inst.currentNode) state = 'done';
      else if (i === inst.currentNode) state = 'withdrawn';
    } else {
      if (i < inst.currentNode) state = 'done';
      else if (i === inst.currentNode) state = 'active';
    }
    if (n.type === 'start') state = 'done';
    return { node: n, state, time, actors, index: i };
  });
}

/* ---------------- 表单渲染 ---------------- */
function leafValue(key, val) {
  if (val === null || val === undefined || val === '') return '<span class="text-3">--</span>';
  if (typeof val === 'boolean') return val ? '是' : '否';
  if (typeof val === 'number') return /amount|price|cost|budget|money|estimate/i.test(key) ? money(val) + ' 元' : String(val);
  const s = String(val);
  if (/^\d{4}-\d{2}-\d{2}T/.test(s)) return UI.fmtDate(asDate(s), 'YYYY-MM-DD HH:mm');
  return esc(s);
}

function formFieldsHTML(inst) {
  const form = inst.form || {};
  const entries = Object.entries(form).filter(([k, v]) => v !== null && v !== undefined && v !== '' && !Array.isArray(v) && (typeof v !== 'object') && k !== 'files' && k !== 'reason');
  if (!entries.length) return '';
  return `<div class="wf-fields">${entries.map(([k, v]) => {
    const long = /reason|remark|description|content/i.test(k) || String(v).length > 46;
    return `<div class="wf-field ${long ? 'span2 textarea' : ''} ${/amount|price|cost|money/i.test(k) ? 'strong money' : ''}">
      <div class="k">${esc(FIELD_LABELS[k] || k)}</div>
      <div class="v">${leafValue(k, v)}</div>
    </div>`;
  }).join('')}</div>`;
}

function itemsHTML(form) {
  const list = Object.values(form || {}).find(v => Array.isArray(v) && v.length && typeof v[0] === 'object');
  if (!list) return '';
  const keys = [...new Set(list.flatMap(row => Object.keys(row)))].filter(k => !['id', 'createdAt'].includes(k)).slice(0, 7);
  return `<div class="wf-sec-title">${icon('table-2', 14)} 申请明细<span class="sec-extra">共 ${list.length} 项</span></div>
    <div class="table-wrap"><table class="data-table lite-table wf-items">
      <thead><tr><th style="width:46px">序号</th>${keys.map(k => `<th>${esc(FIELD_LABELS[k] || k)}</th>`).join('')}</tr></thead>
      <tbody>${list.map((row, i) => `<tr><td class="text-3">${i + 1}</td>${keys.map(k => {
        const num = /amount|price|费用|金额/i.test(k);
        return `<td class="${num ? 'cell-money' : ''}">${row[k] == null || row[k] === '' ? '<span class="text-3">--</span>' : (num && typeof row[k] === 'number' ? money(row[k]) : esc(row[k]))}</td>`;
      }).join('')}</tr>`).join('')}</tbody>
    </table></div>`;
}

function relatedRecord(inst) {
  const rel = inst.related;
  if (!rel || !rel.entity || !rel.id) return null;
  const record = Biz.get(rel.entity, rel.id);
  if (!record) return null;
  return { entity: rel.entity, id: rel.id, record, label: ENTITY_LABEL[rel.entity] || rel.entity };
}

function attachmentsHTML(inst) {
  const rel = relatedRecord(inst);
  const files = (inst.files && inst.files.length ? inst.files : null)
    || (inst.form && Array.isArray(inst.form.files) ? inst.form.files : null)
    || (rel && Array.isArray(rel.record.files) ? rel.record.files : [])
    || [];
  if (!files.length) return '';
  const extOf = (n) => { const m = String(n).match(/\.([a-z0-9]+)$/i); return (m ? m[1] : 'pdf').toLowerCase(); };
  return `<div class="wf-sec-title mt16">${icon('paperclip', 14)} 附件<span class="sec-extra">${files.length} 个附件</span></div>
    <div class="wf-attach-grid">${files.slice(0, 6).map(f => {
      const ext = extOf(f.name);
      const cls = ['pdf', 'doc', 'xls', 'ppt', 'img'].includes(ext) ? ext : 'pdf';
      return `<div class="wf-attach" data-attach="${esc(f.name)}">
        <div class="wf-file-ico ${cls}">${ext.toUpperCase().slice(0, 3)}</div>
        <div class="wf-attach-main"><div class="wf-attach-name" title="${esc(f.name)}">${esc(f.name)}</div>
          <div class="wf-attach-meta">${esc(f.size || '--')} · ${esc(f.uploadAt || f.date || '')}</div></div>
        <span class="wf-attach-act">下载</span></div>`;
    }).join('')}</div>`;
}

function relatedCard(inst) {
  const rel = relatedRecord(inst);
  if (!rel) {
    return `<section class="card"><div class="card-head"><div class="card-title">关联业务</div></div>
      <div class="card-body"><div class="text-3 f12">该流程未关联具体业务单据，审批完成后仅归档流程记录。</div></div></section>`;
  }
  const r = rel.record;
  const rows = [
    ['业务类型', `<span class="tag tag-blue">${esc(rel.label)}</span>`],
    ['单据名称', esc(r.name || r.title || '--')],
    ['单据编号', `<span class="mono">${esc(r.code || r.id)}</span>`],
    ['当前状态', r.status ? UI.tag(r.status, /完成|生效|执行|通过|付款|已收/.test(r.status) ? 'green' : /驳回|终止|驳回/.test(r.status) ? 'red' : 'blue') : '--'],
    ['金额', r.amount ? money(r.amount) + ' 元' : '--']
  ];
  return `<section class="card">
    <div class="card-head"><div class="card-title">关联业务</div>
      <div class="card-extra"><span class="link-btn" data-jump-related="1">查看业务单据 ${icon('chevron-right', 12)}</span></div></div>
    <div class="card-body">
      <div class="wf-info-list" style="padding:0">${rows.map(([k, v]) => `<div class="wf-info-row" style="padding-left:0;padding-right:0"><span class="k">${k}</span><span class="v">${v}</span></div>`).join('')}</div>
      <div class="notice-bar mt12">${icon('git-branch', 14)} 本流程审批结果将通过业务中台回调自动回写「${esc(rel.label)}」状态，无需人工同步。</div>
    </div>
  </section>`;
}

/* ---------------- 页面骨架 ---------------- */
function headerHTML(flow) {
  const { inst } = flow;
  const breadcrumbTail = inst.initiator === me() ? '我发起的' : (flow.myPending ? '待办流程' : '流程跟踪');
  return `<div class="wf-detail-head">
    <div class="wf-crumb">
      <a data-back>流程中心</a><span class="sep">/</span><span>${breadcrumbTail}</span><span class="sep">/</span><span>${esc(inst.code || inst.id)}</span>
    </div>
    <div class="wf-detail-title-row">
      <div class="wf-detail-title">${esc(inst.title)}</div>
      ${UI.tag(inst.category, 'blue')}
      ${UI.tag(inst.flowName, 'gray')}
      ${statusTag(inst.status)}
      <div class="wf-detail-head-actions">
        <button class="btn btn-sm" data-head="print">${icon('printer', 14)} 打印</button>
        <button class="btn btn-sm" data-head="more">${icon('more-horizontal', 14)} 更多</button>
      </div>
    </div>
    <div class="wf-detail-meta">
      <span class="m-item">${icon('user', 13)} 发起人 <b>${esc(inst.initiator)}</b>${inst.initiatorDept ? `（${esc(inst.initiatorDept)}）` : ''}</span>
      <span class="m-item">${icon('hash', 13)} 流程编号 <b class="mono">${esc(inst.code || inst.id)}</b></span>
      <span class="m-item">${icon('clock', 13)} 发起时间 <b>${fmtDT(inst.startedAt)}</b></span>
      <span class="m-item">${icon('activity', 13)} 当前节点 <b>${esc(inst.status === 'running' ? (inst.currentNodeName || '审批中') : (STATUS_META[inst.status]?.label || '--'))}</b></span>
      ${flow.myPending ? `<span class="m-item">${icon('bell', 13)} 我的待办任务 <b class="text-primary">${esc(flow.myPending.nodeName)}</b></span>` : ''}
    </div>
  </div>`;
}

function formCardHTML(inst, dynamicHTML) {
  return `<section class="card wf-form-card">
    <div class="card-head">
      <div class="card-title">流程表单</div>
      <div class="card-extra">
        <span class="tag tag-gray">${esc(inst.flowName)}${inst.formName && inst.formName !== inst.flowName ? ' · ' + esc(inst.formName) : ''}</span>
        <span class="more-link" data-form-print>${icon('printer', 12)} 打印表单</span>
      </div>
    </div>
    <div class="card-body">
      ${dynamicHTML || (formFieldsHTML(inst) || '<div class="text-3 f12">该流程未填写表单字段</div>')}
      ${itemsHTML(inst.form)}
      ${attachmentsHTML(inst)}
      ${(inst.form && inst.form.reason) ? `<div class="wf-sec-title mt16">${icon('align-left', 14)} 申请事由</div><div class="wf-field textarea span3"><div class="v">${esc(inst.form.reason)}</div></div>` : ''}
    </div>
  </section>`;
}

function infoCardHTML(flow) {
  const { inst } = flow;
  const rows = [
    ['流程编号', `<span class="mono">${esc(inst.code || inst.id)}</span>`],
    ['流程类型', `${UI.tag(inst.category, 'blue')} <span class="text-3 f12">${esc(inst.flowName)}</span>`],
    ['当前节点', inst.status === 'running' ? UI.tag(inst.currentNodeName || '审批中', 'blue') : UI.tag(STATUS_META[inst.status].label, 'gray')],
    ['发起人', `${UI.avatar(inst.initiator, 'sm')}<span style="vertical-align:middle;margin-left:5px">${esc(inst.initiator)}</span>`],
    ['发起时间', fmtDT(inst.startedAt)],
    ['办结时间', inst.completedAt ? fmtDT(inst.completedAt) : '--'],
    ['处理耗时', durText(inst.startedAt, inst.completedAt)],
    ['发起金额', inst.amount ? money(inst.amount) + ' 元' : '--'],
    ['抄送人', inst.ccUsers && inst.ccUsers.length ? esc(inst.ccUsers.join('、')) : '--'],
    ['流程状态', statusTag(inst.status)]
  ];
  return `<section class="card">
    <div class="card-head"><div class="card-title">流程信息</div><div class="card-extra">${UI.refreshIcon('data-info-refresh')}</div></div>
    <div class="wf-info-list">${rows.map(([k, v]) => `<div class="wf-info-row"><span class="k">${k}</span><span class="v">${v}</span></div>`).join('')}</div>
  </section>`;
}

function nodeCardHTML(flow) {
  const nodes = nodeStates(flow);
  return `<section class="card">
    <div class="card-head"><div class="card-title">流程节点图</div><div class="card-extra"><span class="text-3 f11">共 ${nodes.length} 个节点</span></div></div>
    <div class="wf-node-graph">
      ${nodes.map(n => `<div class="wf-node ${n.state}">
        <div class="wf-node-dot">${n.state === 'done' ? icon('check', 12) : n.state === 'reject' ? icon('x', 11) : n.state === 'skipped' ? icon('arrow-right', 11) : n.control ? icon(CONTROL_NODE_ICON[n.node.type] || 'settings-2', 11) : (n.node.type === 'start' ? icon('user', 11) : n.node.type === 'end' ? icon('archive', 11) : n.index)}</div>
        <div class="wf-node-body">
          <div class="wf-node-name">${esc(n.node.name)}
            ${n.state === 'active' ? '<span class="tag tag-blue" style="height:18px;font-size:10.5px">当前</span>' : ''}
            ${n.state === 'reject' ? '<span class="tag tag-red" style="height:18px;font-size:10.5px">驳回</span>' : ''}
            ${n.state === 'skipped' ? '<span class="tag tag-gray" style="height:18px;font-size:10.5px">已跳过</span>' : ''}
            ${n.state === 'withdrawn' ? '<span class="tag tag-gray" style="height:18px;font-size:10.5px">已终止</span>' : ''}
            ${n.control ? '<span class="tag tag-gray" style="height:18px;font-size:10.5px">流程控制</span>' : ''}
            ${!n.control && n.node.type === 'approve' && n.node.nodeType === 'human' ? '<span class="tag tag-cyan" style="height:18px;font-size:10.5px">人工办理</span>' : ''}
            ${!n.control && n.node.type === 'approve' && n.node.mode === 'all' ? '<span class="tag tag-purple" style="height:18px;font-size:10.5px">会签</span>' : ''}
          </div>
          <div class="wf-node-meta">${n.control
            ? `${esc(n.node.note || (n.node.type === 'condition' ? '条件分支' : n.node.type === 'parallel' ? '并行分支' : n.node.type === 'cc' ? '抄送节点' : n.node.type === 'subflow' ? '子流程' : '流程编排节点'))}${n.node.minAmount && !n.node.note ? ` · 金额条件 ≥ ${money(n.node.minAmount)}` : ''} · ${n.passed ? '运行时跳过' : '待流程流转'}`
            : `${n.actors.length ? esc(n.actors.join('、')) : (n.node.type === 'start' ? esc(flow.inst.initiator) : n.node.type === 'end' ? '系统自动归档' : '待分配')}${n.state === 'done' && n.time ? ' · ' + n.time : n.state === 'active' ? ' · 处理中' : n.state === 'pending' ? ' · 未开始' : ''}`}</div>
        </div>
      </div>`).join('')}
    </div>
  </section>`;
}

function trackCardHTML(flow) {
  const history = (flow.inst.history || []).slice().sort((a, b) => new Date(a.time || 0) - new Date(b.time || 0));
  return `<section class="card">
    <div class="card-head"><div class="card-title">审批轨迹</div><div class="card-extra"><span class="text-3 f11">共 ${history.length} 条记录</span></div></div>
    <div class="wf-track"><div class="timeline">
      ${history.map((h, i) => `<div class="timeline-item ${i === history.length - 1 && flow.inst.status === 'running' ? 'active' : 'done'}">
        <span class="timeline-dot"></span>
        <div class="timeline-title">${esc(h.node)} · ${esc(h.user)} <span class="text-3 f12">${esc(h.action)}</span></div>
        <div class="timeline-meta">${esc(h.time)}</div>
        ${h.opinion ? `<div class="timeline-content">${esc(h.opinion)}</div>` : ''}
      </div>`).join('') || '<div class="text-3 f12">暂无审批记录</div>'}
    </div></div>
  </section>`;
}

function actionCardHTML(flow) {
  const { inst, myPending, myDone, canWithdraw } = flow;
  const chips = `<div class="wf-opinion-chips">
      ${QUICK_OPINIONS.map(p => `<span class="wf-chip" data-chip="${esc(p)}">${esc(p)}</span>`).join('')}
      ${REJECT_OPINIONS.slice(0, 1).map(p => `<span class="wf-chip reject" data-chip="${esc(p)}">${esc(p)}</span>`).join('')}
    </div>`;
  if (myPending) {
    return `<section class="card wf-opinion">
      <div class="card-head"><div class="card-title">审批意见</div>
        <div class="card-extra"><select class="select wf-filter-select" style="height:26px;font-size:12px" data-quick-select>
          <option value="">常用语</option>${QUICK_OPINIONS.concat(REJECT_OPINIONS).map(p => `<option value="${esc(p)}">${esc(p)}</option>`).join('')}
        </select></div>
      </div>
      <div class="card-body">
        <div class="notice-bar" style="margin-bottom:10px">${icon('info', 14)} 当前节点「${esc(myPending.nodeName)}」待您处理，审批后将实时写入流程轨迹并回写业务单据。</div>
        ${chips}
        <textarea class="textarea" id="wfOpinion" maxlength="300" placeholder="请输入审批意见（同意时可填写后续要求，驳回时请说明原因）..."></textarea>
        <div class="wf-opinion-foot"><span class="tip">${icon('info', 12)} 审批意见将记录至流程轨迹与审计日志</span><span class="spacer"></span><span class="tip"><span id="wfOpinionCount">0</span>/300</span></div>
        <div class="wf-opinion-actions">
          <button class="btn btn-primary" data-act="agree">${icon('check-circle', 15)} 同意</button>
          <button class="btn btn-danger" data-act="reject">${icon('circle-x', 15)} 驳回</button>
          <button class="btn" data-act="transfer">${icon('users-round', 15)} 转办</button>
          <button class="btn" data-act="sign">${icon('user-plus', 15)} 加签</button>
          ${canWithdraw ? `<button class="btn btn-ghost btn-print" data-act="withdraw">${icon('refresh-cw', 15)} 撤回</button>` : ''}
          <button class="btn btn-ghost btn-print" data-act="print">${icon('printer', 15)} 打印</button>
        </div>
      </div>
    </section>`;
  }
  const notice = inst.status === 'running'
    ? `${icon('clock', 14)} 当前节点「${esc(inst.currentNodeName || '审批中')}」由 ${esc((nodeStates(flow).find(n => n.state === 'active')?.actors || ['相关审批人']).join('、'))} 处理中，您暂无待办任务。`
    : `${icon(inst.status === 'rejected' ? 'circle-x' : inst.status === 'withdrawn' ? 'refresh-cw' : 'check-circle', 14)} 该流程${STATUS_META[inst.status]?.label || ''}：${inst.completedAt ? '办结于 ' + fmtDT(inst.completedAt) : ''}`;
  return `<section class="card wf-opinion">
    <div class="card-head"><div class="card-title">审批意见</div></div>
    <div class="card-body">
      <div class="notice-bar ${inst.status === 'rejected' ? 'danger' : ''}">${notice}</div>
      ${myDone.length ? `<div class="wf-sec-title mt12">${icon('check-check', 14)} 我的处理记录</div>
        <div class="plain-list">${myDone.map(t => `<div class="list-item"><div class="li-title">${esc(t.nodeName)} · ${t.action === '驳回' ? UI.tag('驳回', 'red') : UI.tag('同意', 'green')}</div><div class="li-meta">${esc(fmtMD(t.doneAt))}</div></div>`).join('')}</div>` : ''}
      <div class="wf-opinion-actions">
        ${canWithdraw ? `<button class="btn btn-danger" data-act="withdraw">${icon('refresh-cw', 15)} 撤回流程</button>` : ''}
        <button class="btn ${canWithdraw ? '' : 'btn-primary'}" data-act="print">${icon('printer', 15)} 打印审批单</button>
        <button class="btn btn-ghost" data-back>返回流程中心</button>
      </div>
    </div>
  </section>`;
}

/* ---------------- 打印预览 ---------------- */
function openPrint(flow) {
  const { inst } = flow;
  const form = inst.form || {};
  const rel = relatedRecord(inst);
  const history = inst.history || [];
  UI.modal({
    title: '流程审批单 · 打印预览',
    size: 'lg',
    body: `<div class="wf-print-doc">
      <div class="wf-print-head"><div class="t1">中建数智平台 · 流程审批单</div><div class="t2">CSCEC DIGITAL INTELLIGENCE PLATFORM</div></div>
      <table class="wf-print-table">
        <tr><th>流程编号</th><td>${esc(inst.code || inst.id)}</td><th>流程名称</th><td>${esc(inst.flowName)}</td></tr>
        <tr><th>流程标题</th><td colspan="3">${esc(inst.title)}</td></tr>
        <tr><th>发起人</th><td>${esc(inst.initiator)}</td><th>发起时间</th><td>${fmtDT(inst.startedAt)}</td></tr>
        <tr><th>当前节点</th><td>${esc(inst.currentNodeName || STATUS_META[inst.status].label)}</td><th>流程状态</th><td>${STATUS_META[inst.status]?.label || inst.status}</td></tr>
        ${rel ? `<tr><th>关联业务</th><td colspan="3">${esc(rel.label)}：${esc(rel.record.name || rel.record.title || rel.record.code)}</td></tr>` : ''}
        ${form.reason ? `<tr><th>申请事由</th><td colspan="3">${esc(form.reason)}</td></tr>` : ''}
        <tr><th>发起金额</th><td colspan="3">${inst.amount ? '¥ ' + money(inst.amount) : '--'}</td></tr>
      </table>
      <table class="wf-print-table" style="margin-top:14px">
        <thead><tr><th style="width:60px">节点</th><th>处理人</th><th style="width:150px">处理时间</th><th style="width:80px">动作</th><th>意见</th></tr></thead>
        <tbody>${history.map(h => `<tr><td>${esc(h.node)}</td><td>${esc(h.user)}</td><td>${esc(h.time)}</td><td>${esc(h.action)}</td><td>${esc(h.opinion || '')}</td></tr>`).join('')}</tbody>
      </table>
      <div class="wf-print-sign"><span>申请人签字：______________</span><span>审批人签字：______________</span><span>打印时间：${UI.fmtDate(new Date(), 'YYYY-MM-DD HH:mm')}</span></div>
    </div>`,
    foot: `<span class="text-3 f12" style="margin-right:auto">打印内容包含表单快照、审批轨迹与关联业务信息</span>
      <button class="btn" data-close>取消</button><button class="btn btn-primary" id="doPrint">${icon('printer', 14)} 确认打印</button>`,
    onMount(el, close) {
      el.querySelector('#doPrint').addEventListener('click', () => {
        close();
        Biz.audit('打印', `打印流程审批单「${inst.title}」`);
        UI.toast('打印任务已提交至默认打印机');
      });
    }
  });
}

/* ---------------- 渲染 ---------------- */
async function render(ctx = {}) {
  const flow = resolveFlow(ctx.params?.id);
  if (!flow) {
    return `<div class="page wf-detail"><div class="empty-state" style="padding:90px 0">
      <div class="empty-icon">${icon('git-branch', 30)}</div>
      <div class="empty-title">暂无流程数据</div>
      <div class="empty-desc">当前没有可办理的流程实例，可前往流程中心发起流程</div>
      <div class="mt16"><button class="btn btn-primary" onclick="location.hash='#/workflow'">返回流程中心</button></div>
    </div></div>`;
  }
  const { inst } = flow;

  /* 动态表单：优先使用引擎团队 form-runtime，不可用时回退通用字段 */
  let dynamicHTML = '';
  if (inst.formKey) {
    const rt = await loadFormRuntime();
    if (rt && typeof rt.getForm === 'function' && typeof rt.renderFormBody === 'function') {
      try {
        const def = rt.getForm(inst.formKey);
        if (def) {
          const html = rt.renderFormBody(def, inst.form || {}, { readonly: true });
          if (html) dynamicHTML = `<div class="wf-dyn-form">${html}</div>`;
        }
      } catch (e) { dynamicHTML = ''; }
    }
  }

  return `<div class="page wf-detail" data-inst="${esc(inst.id)}">
    ${headerHTML(flow)}
    <div class="grid-main-side wide-side">
      <div class="stack">
        ${formCardHTML(inst, dynamicHTML)}
        ${relatedCard(inst)}
      </div>
      <div class="stack">
        ${infoCardHTML(flow)}
        ${nodeCardHTML(flow)}
        ${trackCardHTML(flow)}
        ${actionCardHTML(flow)}
      </div>
    </div>
  </div>`;
}

/* ---------------- 交互 ---------------- */
function mount(ctx) {
  const root = document.querySelector('.wf-detail');
  if (!root) return;
  const flow = resolveFlow(ctx.params?.id);
  if (!flow) return;
  const { inst } = flow;
  const opinionEl = root.querySelector('#wfOpinion');
  const countEl = root.querySelector('#wfOpinionCount');
  const readOpinion = () => (opinionEl ? opinionEl.value.trim() : '');
  const setCount = () => { if (countEl && opinionEl) countEl.textContent = opinionEl.value.length; };
  if (opinionEl) { setCount(); opinionEl.addEventListener('input', setCount); }

  const refreshThenBack = () => setTimeout(() => navigate('/workflow'), 560);

  /* 返回 / 头部菜单 */
  root.querySelectorAll('[data-back]').forEach(el => el.addEventListener('click', () => navigate('/workflow')));
  root.querySelectorAll('[data-head]').forEach(btn => btn.addEventListener('click', () => {
    if (btn.dataset.head === 'print') return openPrint(flow);
    UI.dropdown(btn, [
      { label: '打印流程审批单', icon: 'printer', key: 'print' },
      { label: '复制流程链接', icon: 'link', key: 'copy' },
      { label: '流程监控', icon: 'activity', key: 'monitor' },
      { label: '查看流程定义', icon: 'git-branch', key: 'def' },
      { sep: true },
      ...(flow.canWithdraw ? [{ label: '撤回流程', icon: 'refresh-cw', key: 'withdraw' }] : [])
    ], {
      align: 'right',
      onSelect(it) {
        if (it.key === 'print') openPrint(flow);
        else if (it.key === 'copy') { try { navigator.clipboard.writeText(location.href); UI.toast('流程链接已复制'); } catch (e) { UI.toast('流程链接：' + location.href); } }
        else if (it.key === 'monitor') navigate('/workflow?tab=monitor');
        else if (it.key === 'def') navigate('/engine/flow-designer');
        else if (it.key === 'withdraw') doWithdraw();
      }
    });
  }));

  /* 表单相关 */
  root.querySelectorAll('[data-form-print]').forEach(el => el.addEventListener('click', () => openPrint(flow)));
  root.querySelectorAll('[data-attach]').forEach(el => el.addEventListener('click', () => {
    Biz.audit('下载', `下载流程附件「${el.dataset.attach}」`);
    UI.toast(`开始下载附件：${el.dataset.attach}`);
  }));
  root.querySelectorAll('[data-jump-related]').forEach(el => el.addEventListener('click', () => {
    const rel = relatedRecord(inst);
    if (!rel) return;
    const route = RELATED_ROUTE[rel.entity] || '/workflow';
    const sep = route.includes('?') ? '&' : '?';
    navigate(String(route).includes('?') ? route : route + sep + 'id=' + encodeURIComponent(rel.id));
  }));
  root.querySelector('[data-info-refresh]')?.addEventListener('click', () => { UI.toast('流程信息已刷新'); ctx.refresh(); });

  /* 快捷短语 / 常用语 */
  root.querySelectorAll('[data-chip]').forEach(chip => chip.addEventListener('click', () => {
    if (!opinionEl) return;
    const text = chip.dataset.chip;
    if (text.startsWith('驳回')) opinionEl.value = text;
    else opinionEl.value = opinionEl.value.trim() ? opinionEl.value.trim() + '；' + text : text;
    setCount();
    opinionEl.focus();
  }));
  const quickSelect = root.querySelector('[data-quick-select]');
  quickSelect?.addEventListener('change', () => {
    if (!quickSelect.value || !opinionEl) return;
    opinionEl.value = quickSelect.value;
    setCount();
    quickSelect.value = '';
    opinionEl.focus();
  });

  /* 同意 */
  root.querySelector('[data-act="agree"]')?.addEventListener('click', () => {
    const task = flow.myPending;
    if (!task) return;
    const opinion = readOpinion() || '同意';
    UI.confirm({
      title: '审批确认 · 同意',
      okText: '同意并提交',
      text: `确定同意当前节点「${esc(task.nodeName)}」吗？<div class="text-3 f12 mt8">审批意见：${esc(opinion)}</div><div class="text-3 f12 mt8">审批通过后将自动流转至下一节点，并在流程结束时回写业务单据状态。</div>`,
      onOk() {
        try {
          const res = Biz.approveTask(task.id, opinion);
          const nodeDone = !res || res.nodeDone !== false;
          UI.toast(nodeDone ? '审批已通过，流程已流转至下一节点' : '已同意，该节点为多人会签，等待其他审批人处理');
          refreshThenBack();
        } catch (err) { UI.toast(err.message || '审批失败', 'error'); }
      }
    });
  });

  /* 驳回 */
  root.querySelector('[data-act="reject"]')?.addEventListener('click', () => {
    const task = flow.myPending;
    if (!task) return;
    let opinion = readOpinion();
    if (!opinion.startsWith('驳回')) opinion = '驳回：' + (opinion || '材料不完整，请补充后重新提交');
    UI.confirm({
      title: '审批确认 · 驳回', danger: true, okText: '确认驳回',
      text: `确定驳回流程「${esc(inst.title)}」吗？<div class="text-3 f12 mt8">驳回意见：${esc(opinion)}</div><div class="text-3 f12 mt8">驳回后流程结束，业务单据状态将回退，发起人将收到驳回通知。</div>`,
      onOk() {
        try {
          Biz.rejectTask(task.id, opinion);
          UI.toast('流程已驳回，发起人已收到通知');
          refreshThenBack();
        } catch (err) { UI.toast(err.message || '驳回失败', 'error'); }
      }
    });
  });

  /* 转办 */
  root.querySelector('[data-act="transfer"]')?.addEventListener('click', () => {
    const task = flow.myPending;
    if (!task) return;
    const users = Biz.userOptions().filter(u => u !== me());
    UI.modal({
      title: '流程转办', size: 'sm',
      body: `${UI.formItem('转办对象', UI.select({ options: users, name: 'toUser' }), { required: true })}
        ${UI.formItem('转办说明', `<textarea class="textarea" placeholder="请输入转办原因...">因工作安排，请协助办理该流程。</textarea>`)}`,
      foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" id="transferOk">确认转办</button>`,
      onMount(el, close) {
        el.querySelector('#transferOk').addEventListener('click', () => {
          const toUser = el.querySelector('[name="toUser"]').value;
          if (!toUser) { UI.toast('请选择转办对象', 'warn'); return; }
          try {
            Biz.transferTask(task.id, toUser, readOpinion() || '转办');
            close();
            UI.toast(`流程已转办给 ${toUser}，对方将收到待办提醒`);
            refreshThenBack();
          } catch (err) { UI.toast(err.message || '转办失败', 'error'); }
        });
      }
    });
  });

  /* 加签 */
  root.querySelector('[data-act="sign"]')?.addEventListener('click', () => {
    const task = flow.myPending;
    if (!task) return;
    const users = Biz.userOptions().filter(u => u !== me());
    UI.modal({
      title: '流程加签', size: 'sm',
      body: `${UI.formItem('加签人员', UI.select({ options: users, name: 'signUser' }), { required: true })}
        ${UI.formItem('加签说明', `<textarea class="textarea" placeholder="请输入加签说明...">请协助审核该流程的专业事项。</textarea>`)}`,
      foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" id="signOk">确认加签</button>`,
      onMount(el, close) {
        el.querySelector('#signOk').addEventListener('click', () => {
          const who = el.querySelector('[name="signUser"]').value;
          if (!who) { UI.toast('请选择加签人员', 'warn'); return; }
          try {
            Biz.addSignTask(task.id, who, readOpinion() || '加签');
            close();
            UI.toast(`已加签 ${who}，对方将收到加签待办`);
            refreshThenBack();
          } catch (err) { UI.toast(err.message || '加签失败', 'error'); }
        });
      }
    });
  });

  /* 撤回 */
  function doWithdraw() {
    if (!flow.canWithdraw) { UI.toast('只有流程发起人可撤回运行中的流程', 'warn'); return; }
    UI.confirm({
      title: '撤回流程', danger: true, okText: '确认撤回',
      text: `确定撤回流程「${esc(inst.title)}」吗？撤回后所有未处理节点将终止，流程状态变为「已撤回」。`,
      onOk() {
        try { Biz.withdrawInstance(inst.id); UI.toast('流程已撤回'); refreshThenBack(); }
        catch (err) { UI.toast(err.message || '撤回失败', 'error'); }
      }
    });
  }
  root.querySelectorAll('[data-act="withdraw"]').forEach(btn => btn.addEventListener('click', doWithdraw));

  /* 打印 */
  root.querySelectorAll('[data-act="print"]').forEach(btn => btn.addEventListener('click', () => openPrint(flow)));
}

export default { render, mount, manualTabs: true };
