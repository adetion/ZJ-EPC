/* ============================================================
   中建数智平台 · 采购业务域模块
   种子扩展 / 流程完成回调（f009~f011、f044~f050）/ 采购业务动作与跨页助手
   ============================================================ */
import { icon } from '../core/icons.js';
import * as UI from '../core/ui.js';

const today = () => new Date().toISOString().slice(0, 10);
const dayOffset = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
const money = (n) => Number(n || 0).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/* ---------------- 种子扩展：询价比价数据 ---------------- */
export function ensurePurchaseSeed(Biz) {
  Biz.db.meta.seeds = Biz.db.meta.seeds || {};
  if (Biz.db.meta.seeds.purchase) return;
  Biz.db.meta.seeds.purchase = true;
  const suppliers = Biz.all('suppliers');
  if (!suppliers.length) { Biz.persist(); return; }
  const quotes = [];
  Biz.all('purchaseRequests').slice(0, 6).forEach((r, i) => {
    const candidates = [suppliers[i % suppliers.length], suppliers[(i + 2) % suppliers.length], suppliers[(i + 4) % suppliers.length]];
    candidates.forEach((s, j) => {
      const price = Math.round(r.amount * [1, 0.945, 0.885][j] * 100) / 100;
      quotes.push({
        id: 'pq' + r.id + j,
        requestId: r.id, requestCode: r.code, requestTitle: r.title, quantity: r.items?.[0]?.qty || 1,
        supplierId: s.id, supplierName: s.name,
        price, deliveryDays: [7, 5, 10][j], warranty: ['3 年', '3 年', '1 年'][j],
        rating: s.ratings?.total || 82 + j, validUntil: dayOffset(15 + j),
        selected: false, remark: ['原厂授权代理，含安装调试', '价格最优，含 3 年维保', '交付最快，服务响应 4 小时'][j]
      });
    });
  });
  Biz.db.purchaseQuotes = quotes;
  // 第二轮扩展：质检单关联真实采购订单，询价单补充比价明细
  const orders = Biz.all('purchaseOrders');
  (Biz.db.qualityChecks || []).forEach((q, i) => {
    const o = orders.length ? orders[i % orders.length] : null;
    if (o) { q.orderId = o.id; q.orderCode = o.code; q.orderTitle = o.title; q.supplierName = q.supplierName || o.supplierName; }
    q.status = q.status || (q.result === '待检' ? '待质检' : '已质检');
  });
  (Biz.db.purchaseInquiries || []).forEach((q, i) => {
    // 种子报价统一下调为有差异的多供应商报价，便于比价展示
    const qs = (q.quotes || []).slice();
    if (qs.length >= 2 && new Set(qs).size === 1) {
      const base = qs[0];
      q.quotes = [base, Math.round(base * 1.035), Math.round(base * 0.928)];
    }
    q.quotesDetail = (q.suppliers || []).map((name, j) => ({
      supplierName: name, price: Number((q.quotes || [])[j]) || 0,
      deliveryDays: [7, 5, 10][j % 3], warranty: ['3 年', '3 年', '1 年'][j % 3],
      remark: ['原厂授权代理，含安装调试', '价格最优，含 3 年维保', '交付最快，服务响应 4 小时'][j % 3]
    }));
    q.deadline = q.deadline || dayOffset(5 + i);
    q.selectedSupplier = q.selectedSupplier || null;
    q.orderId = q.orderId || null;
    q.createdAt = q.createdAt || dayOffset(-10 + i);
  });
  (Biz.db.purchaseReturns || []).forEach((r, i) => { r.createdAt = r.createdAt || dayOffset(-6 + i * 2); });
  Biz.db.meta.seeds.purchaseAt = new Date().toISOString();
  Biz.persist();
}

/* ---------------- 通用：流程审批助手 ---------------- */
export function pendingTasksOf(Biz, instanceId) {
  return Biz.db.workflow.tasks.filter(t => t.instanceId === instanceId && t.status === 'pending');
}

/** 依次通过当前流程实例的所有待办节点（真实调用 Biz.approveTask） */
export function approveInstance(Biz, instanceId, opinion = '同意') {
  const inst = Biz.instance(instanceId);
  if (!inst) throw new Error('流程实例不存在');
  if (inst.status !== 'running') throw new Error('流程已结束，无需审批');
  let guard = 0;
  while (pendingTasksOf(Biz, instanceId).length && guard++ < 20) {
    const task = pendingTasksOf(Biz, instanceId)[0];
    Biz.approveTask(task.id, opinion);
  }
  return Biz.instance(instanceId);
}

/** 驳回复议：驳回当前待办节点，流程终止并回写业务 */
export function rejectInstance(Biz, instanceId, opinion = '驳回') {
  const inst = Biz.instance(instanceId);
  if (!inst) throw new Error('流程实例不存在');
  if (inst.status !== 'running') throw new Error('流程已结束，无法驳回');
  const task = pendingTasksOf(Biz, instanceId)[0];
  if (!task) throw new Error('暂无待办任务');
  Biz.rejectTask(task.id, opinion);
  return Biz.instance(instanceId);
}

export function flowTrailHTML(Biz, instanceId, opts = {}) {
  const inst = Biz.instance(instanceId);
  if (!inst) return `<div class="empty-state"><div class="empty-title">暂无关联流程</div><div class="empty-desc">该单据尚未提交审批</div></div>`;
  const statusTag = inst.status === 'approved' ? UI.tag('已办结', 'green') : inst.status === 'rejected' ? UI.tag('已驳回', 'red') : inst.status === 'withdrawn' ? UI.tag('已撤回', 'gray') : UI.tag('审批中', 'blue');
  const pending = pendingTasksOf(Biz, instanceId);
  return `<div class="biz-flow-head"><b>${UI.esc(inst.flowName)}</b><span class="tag">${UI.esc(inst.code)}</span>${statusTag}</div>
    <div class="timeline mt12">${(inst.history || []).map((h, i) => `<div class="timeline-item ${i === inst.history.length - 1 && inst.status === 'running' ? 'active' : 'done'}"><span class="timeline-dot"></span><div class="timeline-title">${UI.esc(h.node)} · ${UI.esc(h.user)} <span class="text-3 f12">${UI.esc(h.action)}</span></div><div class="timeline-meta">${h.time}</div>${h.opinion ? `<div class="timeline-content">${UI.esc(h.opinion)}</div>` : ''}</div>`).join('')}
    ${inst.status === 'running' ? `<div class="timeline-item active"><span class="timeline-dot"></span><div class="timeline-title">${UI.esc(inst.currentNodeName || '待审批')}</div><div class="timeline-meta">待办人：${pending.map(t => UI.esc(t.assignee)).join('、') || '--'}</div></div>` : ''}
    </div>${opts.actions && inst.status === 'running' ? `<div class="biz-flow-actions"><button class="btn btn-sm" data-flow-reject="${inst.id}">驳回</button><button class="btn btn-sm btn-primary" data-flow-approve="${inst.id}">同意（全部节点）</button></div>` : ''}`;
}

/** 绑定流程助手按钮（详情弹窗内使用） */
export function bindFlowActions(root, Biz, instanceId, done) {
  root.querySelectorAll('[data-flow-approve]').forEach(btn => btn.addEventListener('click', () => {
    try { approveInstance(Biz, btn.dataset.flowApprove, '同意（演示审批）'); UI.toast('审批已通过'); done && done(); } catch (e) { UI.toast(e.message, 'error'); }
  }));
  root.querySelectorAll('[data-flow-reject]').forEach(btn => btn.addEventListener('click', () => {
    try { rejectInstance(Biz, btn.dataset.flowReject, '驳回：请补充材料后重新提交'); UI.toast('流程已驳回'); done && done(); } catch (e) { UI.toast(e.message, 'error'); }
  }));
}

/* ---------------- 采购业务动作 ---------------- */
export function createRequest(Biz, data) {
  const me = Biz.currentUser();
  return Biz.create('purchaseRequests', {
    code: Biz.nextCode('CG', 'purchase'), type: '采购申请', applicant: me.name, dept: me.dept,
    createdAt: today(), status: '草稿', ...data
  });
}

export function submitRequest(Biz, requestId, remark = '') {
  const r = Biz.get('purchaseRequests', requestId);
  if (!r) throw new Error('采购申请不存在');
  if (!(Number(r.amount) > 0)) throw new Error('采购金额必须大于 0，无法提交审批');
  const inst = Biz.startFlow('f009', {
    title: `${r.type === '采购需求' ? '采购需求' : '采购申请'}：${r.title}`,
    amount: r.amount,
    related: { entity: 'purchaseRequests', id: r.id },
    form: { applicant: r.applicant, dept: r.dept, projectName: r.projectName, amount: r.amount, remark: remark || r.remark || '' }
  });
  Biz.update('purchaseRequests', requestId, { status: '审批中', instanceId: inst.id, submittedAt: today() });
  Biz.notify({ type: '采购', title: `采购申请已提交审批：${r.title}`, detail: `金额 ${money(r.amount)} 元 · ${inst.flowName}`, link: '/purchase/center' });
  return inst;
}

export function startSourcingFlow(Biz, requestId) {
  const r = Biz.get('purchaseRequests', requestId);
  if (!r) throw new Error('采购申请不存在');
  const inst = Biz.startFlow('f010', {
    title: `采购寻源：${r.title}`, amount: r.amount,
    related: { entity: 'purchaseRequests', id: r.id },
    form: { requestCode: r.code, amount: r.amount, supplierCount: quotesOf(Biz, requestId).length }
  });
  Biz.update('purchaseRequests', requestId, { sourcingStatus: '寻源审批中', sourcingInstanceId: inst.id });
  return inst;
}

export function quotesOf(Biz, requestId) {
  return (Biz.db.purchaseQuotes || []).filter(q => q.requestId === requestId);
}

export function selectQuote(Biz, quoteId) {
  const q = (Biz.db.purchaseQuotes || []).find(x => x.id === quoteId);
  if (!q) throw new Error('报价记录不存在');
  (Biz.db.purchaseQuotes || []).filter(x => x.requestId === q.requestId).forEach(x => { x.selected = false; });
  q.selected = true;
  Biz.update('purchaseRequests', q.requestId, { selectedSupplierId: q.supplierId, selectedSupplierName: q.supplierName, selectedPrice: q.price });
  Biz.audit('采购', `比价选定供应商：${q.supplierName}（报价 ${money(q.price)} 元）`);
  Biz.notify({ type: '采购', title: `比价结果已确认：${q.requestTitle}`, detail: `中选供应商 ${q.supplierName} · 报价 ${money(q.price)} 元`, link: '/purchase/center' });
  return q;
}

export function requestToOrder(Biz, requestId, supplierId, deliveryDate) {
  const order = Biz.requestToOrder(requestId, supplierId);
  if (deliveryDate) Biz.update('purchaseOrders', order.id, { deliveryDate });
  Biz.notify({ type: '采购', title: `采购订单已生成：${order.code}`, detail: `${order.supplierName} · ${money(order.amount)} 元`, link: '/purchase/center' });
  return order;
}

export function orderProgress(order) {
  if (order.paid) return { label: '已完成', pct: 100 };
  if (order.received) return { label: '待付款', pct: 75 };
  if (order.status === '执行中') return { label: '待收货', pct: 50 };
  return { label: '待处理', pct: 25 };
}

export function isOverdue(order) {
  return !order.received && order.deliveryDate && order.deliveryDate < today();
}

/* ---------------- 导出 / 下载 ---------------- */
export function downloadCSV(filename, csv) {
  if (!csv) { UI.toast('暂无可导出的数据', 'warn'); return 0; }
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename.endsWith('.csv') ? filename : filename + '.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  return csv.split('\n').length - 1;
}

export function exportRows(Biz, title, entity, rows) {
  const csv = Biz.toCSV(entity, rows);
  const n = downloadCSV(title + '_' + today() + '.csv', csv);
  if (n) { Biz.audit('导出', `导出${title} ${n} 条记录`); UI.toast(`已导出 ${n} 条记录`); }
}


/* ================= 第二轮：询价 / 质检 / 退货 / 评级业务动作 ================= */
export function createInquiry(Biz, { title, projectName = '', suppliers = [], quotes = [], deadline }) {
  if (!title) throw new Error('请填写询价单标题');
  if (suppliers.length < 2) throw new Error('询价需至少选择 2 家供应商');
  const inq = Biz.create('purchaseInquiries', {
    code: Biz.nextCode('XJ', 'inquiry'), title, projectName,
    suppliers, quotes: quotes.map(n => Number(n) || 0), status: '比价中',
    owner: Biz.currentUser().name, deadline: deadline || dayOffset(7),
    quotesDetail: suppliers.map((name, i) => ({
      supplierName: name, price: Number(quotes[i]) || 0, deliveryDays: [7, 5, 10][i % 3],
      warranty: ['3 年', '3 年', '1 年'][i % 3], remark: ''
    })),
    selectedSupplier: null, createdAt: today()
  });
  Biz.audit('采购', `新建询价单 ${inq.code}（${suppliers.length} 家供应商比价）`);
  Biz.notify({ type: '采购', title: `询价单已创建：${title}`, detail: `邀请 ${suppliers.length} 家供应商报价`, link: '/boards/purchase' });
  return inq;
}

export function inquiryQuoteRows(inq) {
  if (!inq) return [];
  const rows = inq.quotesDetail && inq.quotesDetail.length
    ? inq.quotesDetail
    : (inq.suppliers || []).map((name, i) => ({ supplierName: name, price: Number((inq.quotes || [])[i]) || 0, deliveryDays: [7, 5, 10][i % 3] }));
  const min = Math.min(...rows.map(r => Number(r.price) || Infinity));
  return rows.map(r => ({ ...r, lowest: Number(r.price) === min, selected: inq.selectedSupplier === r.supplierName }));
}

export function selectInquirySupplier(Biz, inquiryId, supplierName) {
  const inq = Biz.get('purchaseInquiries', inquiryId);
  if (!inq) throw new Error('询价单不存在');
  const hit = inquiryQuoteRows(inq).find(r => r.supplierName === supplierName);
  if (!hit) throw new Error('该供应商不在询价范围内');
  Biz.update('purchaseInquiries', inquiryId, { selectedSupplier: supplierName, selectedPrice: hit.price, status: inq.status === '已转订单' ? inq.status : '已选定' });
  Biz.audit('采购', `询价单 ${inq.code} 选定供应商：${supplierName}（${money(hit.price)} 元）`);
  Biz.notify({ type: '采购', title: `询价选定结果：${inq.title}`, detail: `中选供应商 ${supplierName} · 报价 ${money(hit.price)} 元`, link: '/boards/purchase' });
  return Biz.get('purchaseInquiries', inquiryId);
}

export function inquiryToOrder(Biz, inquiryId, supplierName) {
  const inq = Biz.get('purchaseInquiries', inquiryId);
  if (!inq) throw new Error('询价单不存在');
  if (inq.orderId && Biz.get('purchaseOrders', inq.orderId)) throw new Error('该询价单已转订单');
  const chosen = supplierName || inq.selectedSupplier;
  if (!chosen) throw new Error('请先选定中选供应商');
  const price = (inquiryQuoteRows(inq).find(r => r.supplierName === chosen) || {}).price || inq.selectedPrice || 0;
  const supplier = Biz.all('suppliers').find(s => s.name === chosen) || {};
  const order = Biz.create('purchaseOrders', {
    code: Biz.nextCode('CGDD', 'po'), title: inq.title.replace('询价', '采购订单'), inquiryId: inq.id,
    supplierId: supplier.id || '', supplierName: chosen, projectName: inq.projectName || '',
    amount: price, status: '执行中', orderDate: today(), deliveryDate: dayOffset(7),
    received: false, paid: false, buyer: Biz.currentUser().name,
    items: [{ name: inq.title.replace('采购询价', '').replace('询价', ''), spec: '', qty: 1, price, amount: price }]
  });
  Biz.update('purchaseInquiries', inq.id, { status: '已转订单', orderId: order.id, orderCode: order.code });
  Biz.audit('采购', `询价单 ${inq.code} 转采购订单 ${order.code}`);
  Biz.notify({ type: '采购', title: `询价转订单成功：${order.code}`, detail: `${chosen} · ${money(price)} 元`, link: '/purchase/center?tab=order' });
  return order;
}

export function submitPurchaseFlow(Biz, flowKey, { title, amount = 0, related = null, form = {} }) {
  const inst = Biz.startFlow(flowKey, { title, amount, related, form });
  if (related && related.entity && related.id) {
    const rec = Biz.get(related.entity, related.id);
    if (rec) Biz.update(related.entity, rec.id, { instanceId: inst.id });
  }
  return inst;
}

export function startQualityFlow(Biz, checkId) {
  const q = Biz.get('qualityChecks', checkId);
  if (!q) throw new Error('质检单不存在');
  Biz.update('qualityChecks', checkId, { status: '审批中' });
  return submitPurchaseFlow(Biz, 'f048', {
    title: `到货质检：${q.title}`, amount: 0, related: { entity: 'qualityChecks', id: q.id },
    form: { orderCode: q.orderCode || '', supplierName: q.supplierName || '', result: q.result || '待检', score: q.score || 0, issues: q.issues || [] }
  });
}

export function startReturnFlow(Biz, returnId) {
  const r = Biz.get('purchaseReturns', returnId);
  if (!r) throw new Error('退货单不存在');
  Biz.update('purchaseReturns', returnId, { status: '审批中' });
  return submitPurchaseFlow(Biz, 'f049', {
    title: `采购退货：${r.title}`, amount: Number(r.amount) || 0, related: { entity: 'purchaseReturns', id: r.id },
    form: { supplierName: r.supplierName, amount: r.amount, reason: r.reason }
  });
}

export function startSupplierRatingFlow(Biz, supplierId, ratings) {
  const s = Biz.get('suppliers', supplierId);
  if (!s) throw new Error('供应商不存在');
  const score = Math.round(((Number(ratings.quality) || 0) + (Number(ratings.delivery) || 0) + (Number(ratings.service) || 0) + (Number(ratings.price) || 0)) / 4 * 10) / 10;
  return submitPurchaseFlow(Biz, 'f050', {
    title: `供应商评级调整：${s.name}`, amount: 0, related: { entity: 'suppliers', id: s.id },
    form: { supplierName: s.name, ratings, score, level: score >= 88 ? 'A' : score >= 80 ? 'B' : 'C' }
  });
}

/* ---------------- 注册：种子 + 流程回调 ---------------- */
export function register(Biz) {
  ensurePurchaseSeed(Biz);

  Biz.onFlowComplete('f009', (inst, biz) => {
    const rel = inst.related || {};
    if (rel.entity !== 'purchaseRequests') return;
    const r = biz.get('purchaseRequests', rel.id);
    if (!r) return;
    const approved = inst.status === 'approved';
    biz.update('purchaseRequests', r.id, {
      status: approved ? '已通过' : '已驳回',
      approvedAt: approved ? today() : null,
      approveResult: approved ? '审批通过，可转采购订单' : (inst.history.find(h => h.action === '驳回')?.opinion || '审批驳回')
    });
    biz.notify({
      type: '采购', title: `${approved ? '采购申请已通过' : '采购申请被驳回'}：${r.title}`,
      detail: `金额 ${money(r.amount)} 元 · ${approved ? '可安排询价比价并转订单' : '请修改后重新提交'}`, link: '/purchase/center'
    });
  });

  Biz.onFlowComplete('f010', (inst, biz) => {
    const rel = inst.related || {};
    if (rel.entity !== 'purchaseRequests') return;
    const r = biz.get('purchaseRequests', rel.id);
    if (!r) return;
    biz.update('purchaseRequests', r.id, { sourcingStatus: inst.status === 'approved' ? '寻源完成' : '寻源驳回', sourcingAt: today() });
    biz.audit('采购', `寻源流程${inst.status === 'approved' ? '通过' : '驳回'}：${r.code}`);
  });

  Biz.onFlowComplete('f011', (inst, biz) => {
    const rel = inst.related || {};
    if (rel.entity !== 'suppliers') return;
    const s = biz.get('suppliers', rel.id);
    if (!s) return;
    const approved = inst.status === 'approved';
    biz.update('suppliers', s.id, {
      status: approved ? '合格' : '待准入',
      joinDate: approved ? today() : s.joinDate,
      accessResult: approved ? '准入审批通过' : '准入驳回',
      accessInstanceId: inst.id
    });
    biz.notify({ type: '采购', title: `${approved ? '供应商准入通过' : '供应商准入驳回'}：${s.name}`, detail: approved ? '已纳入合格供应商库' : '请补充资质材料后重新提交', link: '/suppliers' });
  });

  /* ---------- 第二轮：采购新增流程 f044~f050 回调 ---------- */
  const relOf = (inst) => inst.related || {};
  const markRec = (biz, entity, id, patch, note) => {
    const rec = biz.get(entity, id);
    if (!rec) return null;
    biz.update(entity, id, patch);
    if (note) biz.audit('采购', note);
    return biz.get(entity, id);
  };
  Biz.onFlowComplete('f044', (inst, biz) => { // 采购需求计划
    const rel = relOf(inst); if (rel.entity !== 'purchaseRequests') return;
    markRec(biz, 'purchaseRequests', rel.id, { status: inst.status === 'approved' ? '已通过' : '已驳回', approvedAt: inst.status === 'approved' ? today() : null });
    biz.notify({ type: '采购', title: `采购需求计划${inst.status === 'approved' ? '通过' : '驳回'}：${inst.title}`, detail: '审批结果已回写采购需求台账', link: '/purchase/center?tab=requirement' });
  });
  Biz.onFlowComplete('f045', (inst, biz) => { // 询价单发起
    const rel = relOf(inst); if (rel.entity !== 'purchaseInquiries') return;
    markRec(biz, 'purchaseInquiries', rel.id, { status: inst.status === 'approved' ? '比价中' : '已驳回', flowApproved: inst.status === 'approved' });
    biz.notify({ type: '采购', title: `询价单${inst.status === 'approved' ? '审批通过' : '被驳回'}：${inst.title}`, detail: '可继续多供应商比价并选定中选供应商', link: '/boards/purchase' });
  });
  Biz.onFlowComplete('f046', (inst, biz) => { // 招标申请
    const rel = relOf(inst); if (rel.entity !== 'purchaseInquiries') return;
    markRec(biz, 'purchaseInquiries', rel.id, { status: inst.status === 'approved' ? '招标中' : '已驳回', bidAt: today() });
  });
  Biz.onFlowComplete('f047', (inst, biz) => { // 采购订单变更
    const rel = relOf(inst); if (rel.entity !== 'purchaseOrders') return;
    const patch = inst.status === 'approved'
      ? { status: '执行中', changeStatus: '已批准', changedAt: today(), changes: [...((biz.get('purchaseOrders', rel.id) || {}).changes || []), { title: (inst.form || {}).reason || '订单变更', date: today(), instanceId: inst.id }] }
      : { changeStatus: '已驳回' };
    markRec(biz, 'purchaseOrders', rel.id, patch);
    biz.notify({ type: '采购', title: `订单变更${inst.status === 'approved' ? '已批准' : '被驳回'}：${inst.title}`, detail: '变更结果已回写采购订单', link: '/purchase/center?tab=order' });
  });
  Biz.onFlowComplete('f048', (inst, biz) => { // 到货质检申请
    const rel = relOf(inst); if (rel.entity !== 'qualityChecks') return;
    const form = inst.form || {};
    const approved = inst.status === 'approved';
    const result = form.result || '待检';
    const status = approved ? (result === '合格' ? '质检合格' : '质检不合格') : '已驳回';
    markRec(biz, 'qualityChecks', rel.id, { result, score: Number(form.score) || 0, status, checkedAt: today(), issues: form.issues || [] });
    const q = biz.get('qualityChecks', rel.id);
    if (q && q.orderId) {
      const o = biz.get('purchaseOrders', q.orderId);
      if (o) biz.update('purchaseOrders', o.id, { qualityStatus: result, qualityCheckedAt: today() });
    }
    biz.notify({ type: '采购', title: `到货质检完成：${(q || {}).title || inst.title}`, detail: `质检结果 ${result}${approved ? '，已回写采购订单' : '（流程驳回）'}`, link: '/boards/purchase' });
  });
  Biz.onFlowComplete('f049', (inst, biz) => { // 采购退货申请
    const rel = relOf(inst); if (rel.entity !== 'purchaseReturns') return;
    const approved = inst.status === 'approved';
    markRec(biz, 'purchaseReturns', rel.id, { status: approved ? '处理中' : '已驳回', approvedAt: approved ? today() : null });
    if (approved) {
      const r = biz.get('purchaseReturns', rel.id);
      biz.create('payments', { code: biz.nextCode('TK', 'refund'), type: '收款', contractName: r.title, supplierName: r.supplierName, amount: Number(r.amount) || 0, date: today(), status: '已到账', method: '银行转账', source: '采购退货退款' });
      biz.audit('财务', `退货退款登记：${r.title} ${money(r.amount)} 元`);
    }
    biz.notify({ type: '采购', title: `采购退货${approved ? '已批准' : '被驳回'}：${inst.title}`, detail: approved ? '退款流水已登记，请跟进供应商退款' : '请补充退货材料后重新提交', link: '/boards/purchase' });
  });
  Biz.onFlowComplete('f050', (inst, biz) => { // 供应商评级调整
    const rel = relOf(inst); if (rel.entity !== 'suppliers') return;
    const s = biz.get('suppliers', rel.id);
    if (!s) return;
    const form = inst.form || {};
    if (inst.status === 'approved' && form.ratings) {
      biz.update('suppliers', s.id, { ratings: form.ratings, ratingAt: today(), level: form.level || s.level, ratingRemark: '评级调整审批通过' });
      biz.audit('供应商', `供应商评级调整审批通过：${s.name} 综合 ${form.score} 分`);
    }
    biz.notify({ type: '采购', title: `供应商评级调整${inst.status === 'approved' ? '已生效' : '被驳回'}：${s.name}`, detail: `综合评级 ${form.score || '--'} 分`, link: '/boards/purchase' });
  });
}

export default { register };
