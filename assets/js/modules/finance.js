/* ============================================================
   中建数智平台 · 财务 / 费控业务域模块
   种子扩展 / 流程回调（f016 f017 f074~f081）/ 借款请款付款凭证资金计划联动
   ============================================================ */
const today = () => new Date().toISOString().slice(0, 10);
const money = (n) => Number(n || 0).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function ensureFinanceSeed(Biz) {
  Biz.db.meta.seeds = Biz.db.meta.seeds || {};
  if (Biz.db.meta.seeds.finance) return;
  Biz.db.meta.seeds.finance = true;
  // 补充待验真发票与费用类型字典
  const contracts = Biz.all('contracts');
  if (contracts.length) {
    Biz.db.invoices = Biz.db.invoices || [];
    const extra = contracts.slice(0, 3).map((c, i) => ({
      id: 'invx' + i, code: 'FP2026' + String(2000 + i), contractId: c.id, contractName: c.name,
      customerId: c.customerId, customerName: c.customerName, amount: Math.round(c.amount * 0.1),
      type: ['增值税专用发票', '电子发票'][i % 2], status: ['待验真', '已验真', '待开票'][i % 3],
      issueDate: today(), taxRate: 6
    }));
    Biz.db.invoices.push(...extra.filter(e => !Biz.db.invoices.some(x => x.id === e.id)));
  }
  // 预算兜底：确保每个部门有预算记录
  const depts = Biz.all('budgets').map(b => b.dept);
  ['采购管理部', '客户服务部', '合同管理部'].forEach((dept, i) => {
    if (!depts.includes(dept)) {
      Biz.db.budgets.push({ id: 'bd' + (8 + i), dept, year: 2026, total: 120000, used: 48600 + i * 12000, frozen: i % 2 ? 0 : 860, owner: '高远志', updatedAt: today() });
    }
  });
  // 第二轮扩展：资金申请单补全流程字段，凭证补全期间与来源
  (Biz.db.financeRequests || []).forEach((r, i) => {
    r.flowStatus = r.flowStatus || 'idle';
    r.payStatus = r.status === '已付款' ? '已支付' : '未支付';
    r.dueDate = r.dueDate || '2026-12-' + String(10 + i).padStart(2, '0');
    r.createdAt = r.createdAt || '2026-11-' + String(10 + i).padStart(2, '0');
  });
  (Biz.db.vouchers || []).forEach((v, i) => {
    v.source = v.source || '总账';
    v.period = v.period || '2026-11';
    v.createdAt = v.createdAt || '2026-11-' + String(1 + i).padStart(2, '0');
  });
  Biz.db.meta.seeds.financeRound2 = true;
  Biz.db.meta.seeds.financeAt = new Date().toISOString();
  Biz.persist();
}

/* ---------------- 业务动作 ---------------- */
export function createExpense(Biz, data) {
  const me = Biz.currentUser();
  const code = Biz.nextCode('BX', 'expense');
  const row = Biz.create('expenseClaims', {
    code, applicant: me.name, dept: me.dept, status: '草稿', createdAt: new Date().toISOString(),
    paidAt: null, ...data
  });
  Biz.audit('费用', `新建报销单 ${code}（${money(row.amount)} 元）`);
  return row;
}

export function submitExpense(Biz, claimId) {
  const e = Biz.get('expenseClaims', claimId);
  if (!e) throw new Error('报销单不存在');
  if (!(Number(e.amount) > 0)) throw new Error('报销金额必须大于 0');
  if (e.instanceId) {
    const old = Biz.instance(e.instanceId);
    if (old && old.status === 'running') throw new Error('该报销单已在审批中，请勿重复提交');
  }
  const inst = Biz.startFlow('f016', {
    title: `费用报销：${e.title}`, amount: e.amount,
    related: { entity: 'expenseClaims', id: e.id },
    form: { applicant: e.applicant, dept: e.dept, amount: e.amount, type: e.type, budgetId: e.budgetId }
  });
  Biz.update('expenseClaims', claimId, { status: '审批中', instanceId: inst.id, submittedAt: today() });
  Biz.notify({ type: '财务', title: `费用报销已提交审批：${e.title}`, detail: `${money(e.amount)} 元 · ${inst.flowName}`, link: '/finance/center?tab=expense' });
  return inst;
}

export function payExpense(Biz, claimId) {
  const e = Biz.get('expenseClaims', claimId);
  if (!e) throw new Error('报销单不存在');
  if (e.status !== '已通过') throw new Error('仅审批通过的报销单可以付款');
  Biz.payExpense(claimId);
  Biz.notify({ type: '财务', title: `报销已付款：${e.title}`, detail: `${money(e.amount)} 元已支付，部门预算已同步占用`, link: '/finance/center?tab=budget' });
  return Biz.get('expenseClaims', claimId);
}

export function budgetOf(Biz, claim) {
  if (claim.budgetId) return Biz.get('budgets', claim.budgetId);
  return Biz.all('budgets').find(b => b.dept === claim.dept) || null;
}

export function budgetUsage(b) {
  const total = Number(b.total) || 0;
  const used = Number(b.used) || 0;
  const frozen = Number(b.frozen) || 0;
  const available = Math.max(0, total - used - frozen);
  return { total, used, frozen, available, rate: total ? Math.round(used / total * 1000) / 10 : 0 };
}

export function adjustBudget(Biz, budgetId, total, remark = '') {
  const b = Biz.get('budgets', budgetId);
  if (!b) throw new Error('预算记录不存在');
  const next = Number(total);
  if (!(next > 0)) throw new Error('预算总额必须大于 0');
  if (next < (b.used || 0) + (b.frozen || 0)) throw new Error(`预算总额不能小于已用与冻结金额之和（${money((b.used || 0) + (b.frozen || 0))} 元）`);
  Biz.update('budgets', budgetId, { total: next, updatedAt: today(), remark: remark || '预算调整' });
  Biz.audit('预算', `调整「${b.dept}」年度预算：${money(b.total)} → ${money(next)} 元`);
  Biz.notify({ type: '财务', title: `部门预算已调整：${b.dept}`, detail: `年度预算 ${money(next)} 元`, link: '/finance/center?tab=budget' });
  return Biz.get('budgets', budgetId);
}

export function createPaymentRecord(Biz, data) {
  const code = data.type === '收款' ? Biz.nextCode('SK', 'paymentIn') : Biz.nextCode('FK', 'paymentOut');
  return Biz.create('payments', { code, date: today(), status: data.type === '收款' ? '已到账' : '已支付', method: '银行转账', ...data });
}


/* ================= 第二轮：资金申请 / 凭证 / 资金计划业务动作 ================= */
const REQUEST_FLOW = { '借款申请': 'f074', '付款申请': 'f075', '请款申请': 'f075', '预算申请': 'f076', '预算调整': 'f077', '资金计划': 'f081' };

export function createFinanceRequest(Biz, { type = '借款申请', title, amount, purpose = '', budgetId = '', dueDate = '' }) {
  if (!title) throw new Error('请填写申请标题');
  if (!(Number(amount) > 0)) throw new Error('申请金额必须大于 0');
  const prefix = { '借款申请': 'JK', '付款申请': 'FK', '请款申请': 'QK', '预算申请': 'YS', '预算调整': 'YSTZ', '资金计划': 'ZJ' }[type] || 'ZJ';
  const req = Biz.create('financeRequests', {
    code: Biz.nextCode(prefix, 'financeReq'), type, title, amount: Number(amount),
    applicant: Biz.currentUser().name, dept: Biz.currentUser().dept, status: '草稿',
    purpose, budgetId, dueDate: dueDate || (new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10)),
    createdAt: today(), flowStatus: 'idle', payStatus: '未支付'
  });
  Biz.audit('财务', `新建${type}：${title}（${money(amount)} 元）`);
  return req;
}

export function submitFinanceRequest(Biz, requestId) {
  const req = Biz.get('financeRequests', requestId);
  if (!req) throw new Error('资金申请单不存在');
  if (!(Number(req.amount) > 0)) throw new Error('申请金额必须大于 0');
  const flowKey = REQUEST_FLOW[req.type] || 'f075';
  const inst = Biz.startFlow(flowKey, {
    title: `${req.type}：${req.title}`, amount: req.amount,
    related: { entity: 'financeRequests', id: req.id },
    form: { applicant: req.applicant, dept: req.dept, amount: req.amount, purpose: req.purpose, budgetId: req.budgetId }
  });
  Biz.update('financeRequests', requestId, { status: '审批中', instanceId: inst.id, flowStatus: 'running', submittedAt: today() });
  Biz.notify({ type: '财务', title: `${req.type}已提交审批：${req.title}`, detail: `${money(req.amount)} 元 · ${inst.flowName}`, link: '/boards/finance' });
  return inst;
}

export function payFinanceRequest(Biz, requestId) {
  const req = Biz.get('financeRequests', requestId);
  if (!req) throw new Error('资金申请单不存在');
  if (req.status !== '已通过' && req.status !== '已批准') throw new Error('仅审批通过的申请可执行付款');
  if (req.payStatus === '已支付') throw new Error('该申请已完成付款');
  const payment = Biz.create('payments', {
    code: Biz.nextCode('FK', 'paymentOut'), type: '付款', contractName: req.title,
    supplierName: req.applicant, amount: Number(req.amount), date: today(), status: '已支付',
    method: '银行转账', source: req.type, requestId: req.id
  });
  const voucher = Biz.create('vouchers', {
    code: Biz.nextCode('JZ', 'voucher'), period: today().slice(0, 7), title: `${req.type}付款凭证`,
    debit: '其他应付款', credit: '银行存款', amount: Number(req.amount), status: '待审核',
    creator: Biz.currentUser().name, date: today(), source: req.type, requestId: req.id
  });
  Biz.update('financeRequests', requestId, { status: '已付款', payStatus: '已支付', paidAt: today(), paymentId: payment.id, voucherId: voucher.id });
  Biz.audit('财务', `${req.type}付款：${req.title} ${money(req.amount)} 元，凭证 ${voucher.code}`);
  Biz.notify({ type: '财务', title: `付款完成：${req.title}`, detail: `付款流水 ${payment.code} · 记账凭证 ${voucher.code}`, link: '/boards/finance' });
  return { req: Biz.get('financeRequests', requestId), payment, voucher };
}

export function createVoucher(Biz, data) {
  return Biz.create('vouchers', { code: Biz.nextCode('JZ', 'voucher'), period: today().slice(0, 7), status: '待审核', creator: Biz.currentUser().name, date: today(), ...data });
}

export function auditVoucher(Biz, voucherId) {
  const v = Biz.get('vouchers', voucherId);
  if (!v) throw new Error('凭证不存在');
  Biz.update('vouchers', voucherId, { status: '已审核', auditAt: today(), auditor: Biz.currentUser().name });
  Biz.audit('财务', `凭证审核通过：${v.code}`);
  Biz.notify({ type: '财务', title: `凭证审核通过：${v.code}`, detail: `${v.title} · ${money(v.amount)} 元`, link: '/boards/finance' });
  return Biz.get('vouchers', voucherId);
}

export function startVoucherAuditFlow(Biz, voucherId) {
  const v = Biz.get('vouchers', voucherId);
  if (!v) throw new Error('凭证不存在');
  const inst = Biz.startFlow('f080', { title: `凭证审核：${v.code} ${v.title}`, amount: Number(v.amount) || 0, related: { entity: 'vouchers', id: v.id }, form: { code: v.code, debit: v.debit, credit: v.credit, amount: v.amount } });
  Biz.update('vouchers', voucherId, { status: '审核中', instanceId: inst.id });
  return inst;
}

export function capitalPlan(Biz) {
  const payments = Biz.all('payments');
  const month = today().slice(0, 7);
  const plans = {};
  payments.forEach(p => {
    const m = String(p.date || '').slice(0, 7);
    if (!m) return;
    plans[m] = plans[m] || { month: m, inflow: 0, outflow: 0, count: 0 };
    if (p.type === '收款') plans[m].inflow += Number(p.amount || 0); else plans[m].outflow += Number(p.amount || 0);
    plans[m].count += 1;
  });
  const requests = Biz.all('financeRequests').filter(r => ['借款申请', '付款申请', '请款申请', '资金计划'].includes(r.type));
  const pending = requests.filter(r => ['草稿', '审批中', '已通过', '已批准'].includes(r.status));
  return { plans: Object.values(plans).sort((a, b) => a.month.localeCompare(b.month)), currentMonth: month, pending, requests };
}

/* ---------------- 注册：种子 + 流程回调 ---------------- */
export function register(Biz) {
  ensureFinanceSeed(Biz);

  Biz.onFlowComplete('f016', (inst, biz) => {
    const rel = inst.related || {};
    if (rel.entity !== 'expenseClaims') return;
    const e = biz.get('expenseClaims', rel.id);
    if (!e) return;
    const approved = inst.status === 'approved';
    biz.update('expenseClaims', e.id, {
      status: approved ? '已通过' : '已驳回',
      approvedAt: approved ? today() : null,
      approver: inst.history.filter(h => h.action === '同意').slice(-1)[0]?.user || '财务资金部'
    });
    biz.notify({
      type: '财务', title: `${approved ? '报销审批通过' : '报销被驳回'}：${e.title}`,
      detail: `${money(e.amount)} 元 · ${approved ? '可执行付款并占用部门预算' : '请修改后重新提交'}`, link: '/finance/center?tab=expense'
    });
  });

  Biz.onFlowComplete('f017', (inst, biz) => {
    const rel = inst.related || {};
    if (rel.entity === 'payments') {
      const p = biz.get('payments', rel.id);
      if (p) biz.update('payments', p.id, { status: inst.status === 'approved' ? '已支付' : '已驳回', approveAt: today() });
    }
    biz.audit('财务', `付款申请流程${inst.status === 'approved' ? '通过' : '驳回'}：${inst.title}`);
  });

  /* ---------- 第二轮：资金类流程 f074~f081 回调 ---------- */
  const relOf = (inst) => inst.related || {};
  const finishRequest = (biz, reqId, status, extra = {}) => {
    const req = biz.get('financeRequests', reqId);
    if (!req) return null;
    biz.update('financeRequests', reqId, { status, flowStatus: status, ...extra });
    return biz.get('financeRequests', reqId);
  };
  const payApprovedRequest = (biz, inst) => {
    const rel = relOf(inst);
    const req = rel.entity === 'financeRequests' ? biz.get('financeRequests', rel.id) : null;
    if (!req) return;
    const amount = Number(req.amount) || 0;
    const payment = biz.create('payments', { code: biz.nextCode('FK', 'paymentOut'), type: '付款', contractName: req.title, supplierName: req.applicant, amount, date: today(), status: '已支付', method: '银行转账', source: req.type, requestId: req.id });
    const voucher = biz.create('vouchers', { code: biz.nextCode('JZ', 'voucher'), period: today().slice(0, 7), title: `${req.type}付款凭证`, debit: req.type === '借款申请' ? '其他应收款' : '应付账款', credit: '银行存款', amount, status: '待审核', creator: biz.currentUser().name, date: today(), source: req.type, requestId: req.id });
    biz.update('financeRequests', req.id, { status: '已付款', payStatus: '已支付', paidAt: today(), paymentId: payment.id, voucherId: voucher.id });
    biz.audit('财务', `${req.type}审批通过并付款：${req.title} ${money(amount)} 元，凭证 ${voucher.code}`);
    biz.notify({ type: '财务', title: `付款已生成：${req.title}`, detail: `付款流水 ${payment.code} · 凭证 ${voucher.code}`, link: '/boards/finance' });
  };
  Biz.onFlowComplete('f074', (inst, biz) => { // 借款申请
    const rel = relOf(inst);
    if (inst.status === 'approved') payApprovedRequest(biz, inst);
    else if (rel.entity === 'financeRequests') finishRequest(biz, rel.id, '已驳回');
    biz.notify({ type: '财务', title: `借款申请${inst.status === 'approved' ? '审批通过' : '被驳回'}：${inst.title}`, detail: '借款放款流水与凭证已生成', link: '/boards/finance' });
  });
  Biz.onFlowComplete('f075', (inst, biz) => { // 请款 / 付款申请
    const rel = relOf(inst);
    if (inst.status === 'approved') payApprovedRequest(biz, inst);
    else if (rel.entity === 'financeRequests') finishRequest(biz, rel.id, '已驳回');
    biz.notify({ type: '财务', title: `请款/付款申请${inst.status === 'approved' ? '审批通过' : '被驳回'}：${inst.title}`, detail: '付款记录与记账凭证已生成', link: '/boards/finance' });
  });
  Biz.onFlowComplete('f076', (inst, biz) => { // 预算申请
    const rel = relOf(inst);
    const amount = Number(inst.amount) || 0;
    if (inst.status === 'approved') {
      const req = rel.entity === 'financeRequests' ? biz.get('financeRequests', rel.id) : null;
      const budget = req && req.budgetId ? biz.get('budgets', req.budgetId) : null;
      if (budget) biz.update('budgets', budget.id, { total: Number(budget.total || 0) + amount, updatedAt: today() });
      if (rel.entity === 'financeRequests') finishRequest(biz, rel.id, '已通过', { approvedAt: today() });
      biz.audit('预算', `预算申请通过，预算增加 ${money(amount)} 元`);
    } else if (rel.entity === 'financeRequests') finishRequest(biz, rel.id, '已驳回');
    biz.notify({ type: '财务', title: `预算申请${inst.status === 'approved' ? '已批准' : '被驳回'}：${inst.title}`, detail: `金额 ${money(amount)} 元`, link: '/boards/finance?tab=budget' });
  });
  Biz.onFlowComplete('f077', (inst, biz) => { // 预算调整
    const rel = relOf(inst);
    const form = inst.form || {};
    if (inst.status === 'approved' && form.budgetId && form.newTotal) {
      try { adjustBudget(biz, form.budgetId, form.newTotal, '预算调整审批通过'); } catch (e) { biz.audit('预算', '预算调整失败：' + e.message); }
    }
    if (rel.entity === 'financeRequests') finishRequest(biz, rel.id, inst.status === 'approved' ? '已通过' : '已驳回');
    biz.notify({ type: '财务', title: `预算调整${inst.status === 'approved' ? '生效' : '被驳回'}：${inst.title}`, detail: '预算台账已同步更新', link: '/boards/finance?tab=budget' });
  });
  Biz.onFlowComplete('f078', (inst, biz) => { // 开票申请
    const rel = relOf(inst);
    if (inst.status === 'approved' && rel.entity === 'invoices') {
      const inv = biz.get('invoices', rel.id);
      if (inv) biz.update('invoices', inv.id, { status: '已开票', issueDate: today() });
    }
    if (rel.entity === 'financeRequests') finishRequest(biz, rel.id, inst.status === 'approved' ? '已通过' : '已驳回');
    biz.notify({ type: '财务', title: `开票申请${inst.status === 'approved' ? '已通过' : '被驳回'}：${inst.title}`, detail: '发票台账已更新', link: '/finance/center?tab=invoice' });
  });
  Biz.onFlowComplete('f079', (inst, biz) => { // 发票作废
    const rel = relOf(inst);
    if (inst.status === 'approved' && rel.entity === 'invoices') {
      const inv = biz.get('invoices', rel.id);
      if (inv) biz.update('invoices', inv.id, { status: '已作废', voidAt: today() });
    }
    biz.notify({ type: '财务', title: `发票作废${inst.status === 'approved' ? '已批准' : '被驳回'}：${inst.title}`, detail: '发票状态已回写', link: '/finance/center?tab=invoice' });
  });
  Biz.onFlowComplete('f080', (inst, biz) => { // 凭证审核
    const rel = relOf(inst);
    if (rel.entity === 'vouchers') {
      const v = biz.get('vouchers', rel.id);
      if (v) biz.update('vouchers', v.id, { status: inst.status === 'approved' ? '已审核' : '已驳回', auditAt: today(), auditor: inst.history.filter(h => h.action === '同意').slice(-1)[0]?.user || '财务资金部' });
    }
    biz.notify({ type: '财务', title: `凭证审核${inst.status === 'approved' ? '通过' : '驳回'}：${inst.title}`, detail: '凭证状态已更新', link: '/boards/finance?tab=voucher' });
  });
  Biz.onFlowComplete('f081', (inst, biz) => { // 资金计划审批
    const rel = relOf(inst);
    if (rel.entity === 'financeRequests') finishRequest(biz, rel.id, inst.status === 'approved' ? '已批准' : '已驳回', { planStatus: inst.status === 'approved' ? '已批准' : '已驳回' });
    biz.notify({ type: '财务', title: `资金计划${inst.status === 'approved' ? '已批准' : '被驳回'}：${inst.title}`, detail: '资金计划台账已更新', link: '/boards/finance?tab=plan' });
  });
}

export default { register };
