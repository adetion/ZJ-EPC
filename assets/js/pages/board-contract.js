/* ============================================================
   中建数智平台 · 合同看板（多视图深度版）
   合同台账 / 审批跟踪 / 收款开票 / 合同模板 / 条款库 / 风险检查 / 用印归档
   数据与流程全部来自业务中台 Biz，操作写入通知与审计
   ============================================================ */
import { icon } from '../core/icons.js';
import * as UI from '../core/ui.js';
import { Biz } from '../core/biz.js';
import { navigate } from '../core/router.js';
import { boardPage, optDonut, optRank } from '../core/board.js';
import { openForm } from '../core/crud.js';
import {
  register as registerContractDomain, contractStatusType, contractRiskRows, contractOutstanding,
  contractInstances, contractPendingTasks, syncPlan, buildPaymentPlan, money as fmt, today,
  templateStatusType, clauseStatusType, reviewResultType, sealStatusType,
  TEMPLATE_STATUSES, CLAUSE_STATUSES, REVIEW_RESULTS, SEAL_STATUSES, CONTRACT_TYPES
} from '../modules/contract.js';

registerContractDomain(Biz);

/* ---------------- 常量 ---------------- */
const CONTRACT_STATUSES = ['草稿', '审批中', '已生效', '执行中', '已完成', '已终止', '已归档'];
const STATUS_DOT = { '草稿': 'gray', '审批中': 'blue', '已生效': 'cyan', '执行中': 'green', '已完成': 'teal', '已终止': 'red', '已归档': 'gray' };
const FLOW_KEYS = ['f004', 'f005', 'f006', 'f037', 'f038', 'f039', 'f040', 'f041', 'f042', 'f043'];

const fmtDT = (v) => {
  if (!v) return '--';
  const s = String(v);
  return /^\d{4}-\d{2}-\d{2}T/.test(s) ? s.slice(0, 16).replace('T', ' ') : s;
};
const userTag = (n) => `<span class="pjb-user">${UI.avatar(n, 'sm')}<span>${UI.esc(n)}</span></span>`;
const pendingFor = (instanceId) => instanceId ? (Biz.db.workflow.tasks || []).filter(t => t.instanceId === instanceId && t.status === 'pending') : [];
const flowBtns = (instanceId) => {
  if (!pendingFor(instanceId).length) return '';
  return `<button class="btn btn-xs btn-primary" data-cba="approve" data-inst="${instanceId}">同意</button>
    <button class="btn btn-xs btn-danger" data-cba="reject" data-inst="${instanceId}">驳回</button>`;
};

function contractList() {
  return Biz.all('contracts').slice().sort((a, b) => String(b.signDate || '').localeCompare(String(a.signDate || '')));
}

function relatedFlows() {
  return (Biz.db.workflow.instances || [])
    .filter(i => FLOW_KEYS.includes(i.flowKey) || ['合同审批'].includes(i.category))
    .sort((a, b) => String(b.startedAt).localeCompare(String(a.startedAt)));
}


/* 详情抽屉打开（boardPage.openDetail 需要记录对象，而非 id） */
function openContractDetail(id) {
  const rec = Biz.get('contracts', id);
  if (rec) PAGE.helpers.openDetail(rec);
}
function bindDetailLinks(wrap) {
  wrap.querySelectorAll('[data-cba-detail]').forEach(el => el.addEventListener('click', (e) => {
    e.stopPropagation();
    openContractDetail(el.dataset.cbaDetail);
  }));
}

/* ---------------- 合同台账 ---------------- */
function ledgerHTML() {
  const rows = contractList();
  return `<div class="bd-board pjb-board cba-board">${CONTRACT_STATUSES.map(status => {
    const list = rows.filter(c => c.status === status);
    const sum = list.reduce((s, c) => s + (Number(c.amount) || 0), 0);
    return `<div class="bd-col cba-col">
      <div class="bd-col-head ${STATUS_DOT[status] || 'blue'}"><span class="bd-col-dot"></span>${status}<span class="bd-col-count">${list.length}</span></div>
      <div class="bd-col-body cba-drop" data-cba-drop="${status}">
        ${list.map(c => {
          const rate = c.amount ? Math.round((Number(c.received) || 0) / c.amount * 100) : 0;
          const risks = contractRiskRows(c).filter(r => r.status !== '已处置' && r.status !== '已忽略').length;
          return `<div class="bd-card cba-card" draggable="true" data-cba-card="${c.id}">
            <div class="bd-card-title">${UI.esc(c.name)}</div>
            <div class="bd-card-meta">${UI.esc(c.customerName || c.customer)}</div>
            <div class="pjb-meta-row"><span class="bd-card-amount">${(Number(c.amount) / 10000).toFixed(1)} 万</span>${UI.tag(c.type || '销售合同', 'blue')}</div>
            <div class="pjb-progress">${UI.progress(rate, rate >= 80 ? 'green' : '')}<span>回款 ${rate}%</span></div>
            <div class="pjb-meta-row"><span class="text-3 f11">已开票 ${(Number(c.invoiced) / 10000).toFixed(1)} 万</span><span class="text-3 f11">${UI.esc(c.owner || c.manager || '')}</span></div>
            <div class="bd-card-tags">${UI.tag(c.status, contractStatusType(c.status))}${risks ? `<span class="tag tag-red">风险 ${risks}</span>` : ''}</div>
          </div>`;
        }).join('') || '<div class="bd-empty">暂无合同</div>'}
        <div class="bd-col-sum">${(sum / 10000).toFixed(1)} 万元</div>
      </div>
    </div>`;
  }).join('')}</div>
  <div class="pjb-tip">${icon('info', 13)} 拖拽卡片可调整合同状态，系统自动写入审计与通知；点击卡片查看合同详情与收付款计划</div>`;
}

function bindLedger(wrap, ctx) {
  let dragId = null;
  wrap.querySelectorAll('[data-cba-card]').forEach(card => {
    card.addEventListener('dragstart', (e) => {
      dragId = card.dataset.cbaCard;
      card.classList.add('dragging');
      try { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', dragId); } catch (err) { /* ignore */ }
    });
    card.addEventListener('dragend', () => { card.classList.remove('dragging'); dragId = null; });
    card.addEventListener('click', (e) => { if (!e.target.closest('button')) openContractDetail(card.dataset.cbaCard); });
  });
  wrap.querySelectorAll('[data-cba-drop]').forEach(col => {
    col.addEventListener('dragover', (e) => { e.preventDefault(); col.classList.add('drag-over'); });
    col.addEventListener('dragleave', () => col.classList.remove('drag-over'));
    col.addEventListener('drop', (e) => {
      e.preventDefault(); col.classList.remove('drag-over');
      const id = dragId || (e.dataTransfer && e.dataTransfer.getData('text/plain'));
      const c = id ? Biz.get('contracts', id) : null;
      const status = col.dataset.cbaDrop;
      if (!c || !status || c.status === status) return;
      const old = c.status;
      Biz.update('contracts', c.id, { status });
      Biz.audit('合同看板', `${c.name} 状态由「${old}」变更为「${status}」`);
      Biz.notify({ type: '合同', title: `合同状态变更：${c.name}`, detail: `${old} → ${status}`, link: '/boards/contract' });
      UI.toast(`已更新合同状态：${status}`);
      ctx.refresh();
    });
  });
  bindDetailLinks(wrap);
}

/* ---------------- 审批跟踪 ---------------- */
function flowHTML() {
  const rows = relatedFlows();
  return `<div class="pjb-tab-pad">
    <div class="pjb-toolbar">
      <div class="pjb-tab-kpis">
        <span class="pjb-chip">合同流程 <b>${rows.length}</b></span>
        <span class="pjb-chip blue">审批中 <b>${rows.filter(r => r.status === 'running').length}</b></span>
        <span class="pjb-chip green">已办结 <b>${rows.filter(r => r.status === 'approved').length}</b></span>
        <span class="pjb-chip red">已驳回 <b>${rows.filter(r => r.status === 'rejected').length}</b></span>
      </div>
      <div class="spacer"></div>
      <button class="btn btn-sm btn-primary" data-cba-add="draft">${icon('send', 13)} 发起合同起草(f037)</button>
    </div>
    ${rows.length ? `<div class="table-wrap"><table class="data-table pjb-table">
      <colgroup><col><col style="width:110px"><col style="width:110px"><col style="width:110px"><col><col style="width:100px"><col style="width:210px"></colgroup>
      <thead><tr><th>流程标题</th><th>流程类型</th><th>发起人</th><th>发起时间</th><th>当前节点</th><th>状态</th><th>操作</th></tr></thead>
      <tbody>${rows.map(inst => `<tr>
        <td><span class="ellipsis" style="display:block;max-width:300px" title="${UI.esc(inst.title)}">${UI.esc(inst.title)}</span></td>
        <td>${UI.tag(inst.flowName, 'blue')}</td>
        <td>${userTag(inst.initiator)}</td>
        <td class="mono text-2">${fmtDT(inst.startedAt)}</td>
        <td>${UI.esc(inst.currentNodeName || (inst.status === 'approved' ? '流程归档' : '--'))}</td>
        <td>${UI.tag(inst.status === 'approved' ? '已办结' : inst.status === 'rejected' ? '已驳回' : inst.status === 'withdrawn' ? '已撤回' : '审批中', inst.status === 'approved' ? 'green' : inst.status === 'rejected' ? 'red' : 'blue')}</td>
        <td class="pjb-actions">
          <button class="btn btn-xs" data-cba-flow="${inst.id}">查看</button>
          ${flowBtns(inst.id)}
        </td></tr>`).join('')}</tbody></table></div>` : UI.empty('暂无合同审批流程')}
  </div>`;
}

function bindFlow(wrap, ctx) {
  const refresh = () => ctx.refresh();
  wrap.querySelectorAll('[data-cba-flow]').forEach(btn => btn.addEventListener('click', () => openFlowModal(btn.dataset.cbaFlow)));
  wrap.querySelectorAll('[data-cba-add="draft"]').forEach(btn => btn.addEventListener('click', () => {
    openForm({
      title: '发起合同起草审批（f037）', fields: [
        { key: 'contractId', label: '合同', type: 'relation', relation: 'contracts', required: true, tip: '仅草稿合同可发起起草审批' },
        { key: 'reason', label: '起草说明', type: 'textarea', span: 2, defaultValue: '合同文本已起草完成，申请进入合同评审流程。' }
      ], submitText: '提交起草审批',
      onSubmit(data) {
        const c = Biz.get('contracts', data.contractId);
        if (!c) throw new Error('请选择合同');
        if (c.status !== '草稿') throw new Error('仅草稿状态的合同可发起起草审批');
        const inst = Biz.startFlow('f037', {
          title: `合同起草申请：${c.name}`, amount: c.amount,
          related: { entity: 'contracts', id: c.id },
          form: { contractId: c.id, code: c.code, reason: data.reason }
        });
        Biz.update('contracts', c.id, { draftStatus: '审批中', draftInstanceId: inst.id });
        Biz.notify({ type: '合同', title: `合同起草审批已发起：${c.name}`, detail: inst.flowName, link: '/boards/contract' });
        Biz.audit('合同看板', `发起合同起草审批（f037）：${c.code}`);
        document.querySelectorAll('.modal-mask').forEach(m => m.remove());
        UI.toast('合同起草审批已发起'); refresh();
      }
    });
  }));
  bindFlowApprovals(wrap, refresh);
}

function openFlowModal(instId) {
  const inst = Biz.instance(instId);
  if (!inst) return;
  const tasks = pendingFor(inst.id);
  UI.modal({
    title: '合同流程跟踪', size: 'lg',
    body: `<div class="detail-list">
        ${[['流程名称', inst.flowName], ['流程编号', inst.code], ['发起人', inst.initiator], ['发起时间', fmtDT(inst.startedAt)], ['当前节点', inst.currentNodeName || '--'], ['关联合同', (inst.form && inst.form.code) || '--']]
          .map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${UI.esc(v)}</b></div>`).join('')}
        <div class="detail-row"><span>流程状态</span><b>${UI.tag(inst.status === 'approved' ? '已办结' : inst.status === 'rejected' ? '已驳回' : '审批中', inst.status === 'approved' ? 'green' : inst.status === 'rejected' ? 'red' : 'blue')}</b></div>
      </div>
      ${tasks.length ? `<div class="divider"></div><div class="text-3 f12 mb8">待办节点（当前账号可代办）</div>${tasks.map(t => `<div class="pjb-pending-row"><div class="pjb-pending-main"><b>${UI.esc(t.nodeName)}</b><span class="text-3 f12">${UI.esc(t.assignee)}</span></div>
        <div class="row-gap"><button class="btn btn-xs btn-primary" data-cbm-approve="${t.id}">同意</button><button class="btn btn-xs btn-danger" data-cbm-reject="${t.id}">驳回</button></div></div>`).join('')}` : ''}
      <div class="divider"></div>
      <div class="timeline">${(inst.history || []).map((h, i) => `<div class="timeline-item ${i === (inst.history || []).length - 1 ? (inst.status === 'running' ? 'active' : 'done') : 'done'}"><span class="timeline-dot"></span>
        <div class="timeline-title">${UI.esc(h.node)} · ${UI.esc(h.user)} <span class="text-3 f12">${UI.esc(h.action)}</span></div><div class="timeline-meta">${h.time}</div>${h.opinion ? `<div class="timeline-content">${UI.esc(h.opinion)}</div>` : ''}</div>`).join('')}</div>`,
    foot: `<button class="btn" data-close>关闭</button>`,
    onMount(el, close) {
      el.querySelectorAll('[data-cbm-approve]').forEach(b => b.addEventListener('click', () => { try { Biz.approveTask(b.dataset.cbmApprove, '同意（合同看板）'); close(); UI.toast('审批已通过'); } catch (e) { UI.toast(e.message, 'error'); } }));
      el.querySelectorAll('[data-cbm-reject]').forEach(b => b.addEventListener('click', () => { try { Biz.rejectTask(b.dataset.cbmReject, '驳回（合同看板）'); close(); UI.toast('已驳回'); } catch (e) { UI.toast(e.message, 'error'); } }));
    }
  });
}


/* 页签内流程审批按钮统一绑定（data-cba approve/reject + data-inst） */
function bindFlowApprovals(wrap, refresh) {
  wrap.querySelectorAll('[data-cba="approve"],[data-cba="reject"]').forEach(btn => {
    btn.addEventListener('click', () => {
      const instId = btn.dataset.inst;
      const task = pendingFor(instId)[0];
      if (!task) return UI.toast('暂无待办节点', 'warn');
      try {
        if (btn.dataset.cba === 'approve') Biz.approveTask(task.id, '同意（合同看板）');
        else Biz.rejectTask(task.id, '驳回（合同看板）');
        UI.toast(btn.dataset.cba === 'approve' ? '审批已通过' : '已驳回');
        refresh();
      } catch (e) { UI.toast(e.message, 'error'); }
    });
  });
}

/* ---------------- 收款开票 ---------------- */
function paymentHTML() {
  const contracts = Biz.all('contracts');
  const receiveRows = contracts.filter(c => contractOutstanding(c) > 0 && ['执行中', '已生效', '已完成'].includes(c.status))
    .sort((a, b) => contractOutstanding(b) - contractOutstanding(a)).slice(0, 8);
  const payments = Biz.all('payments').filter(p => p.type === '收款').slice().sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 8);
  const invoices = Biz.all('invoices').slice().sort((a, b) => String(b.issueDate).localeCompare(String(a.issueDate))).slice(0, 8);
  const total = contracts.reduce((s, c) => s + (Number(c.amount) || 0), 0);
  const received = contracts.reduce((s, c) => s + (Number(c.received) || 0), 0);
  const invoiced = contracts.reduce((s, c) => s + (Number(c.invoiced) || 0), 0);
  return `<div class="pjb-tab-pad">
    <div class="pjb-toolbar">
      <div class="pjb-tab-kpis">
        <span class="pjb-chip">合同总额 <b>${(total / 10000).toFixed(1)} 万</b></span>
        <span class="pjb-chip green">已收款 <b>${(received / 10000).toFixed(1)} 万</b></span>
        <span class="pjb-chip orange">待收款 <b>${((total - received) / 10000).toFixed(1)} 万</b></span>
        <span class="pjb-chip blue">已开票 <b>${(invoiced / 10000).toFixed(1)} 万</b></span>
      </div>
    </div>
    <h4 class="cf-section-title">${icon('coins', 14)} 待收款合同</h4>
    <div class="table-wrap"><table class="data-table pjb-table">
      <colgroup><col><col style="width:130px"><col style="width:120px"><col style="width:120px"><col style="width:180px"></colgroup>
      <thead><tr><th>合同名称</th><th>客户</th><th>合同金额</th><th>待收款</th><th>操作</th></tr></thead>
      <tbody>${receiveRows.map(c => `<tr>
        <td><span class="link-btn" data-cba-detail="${c.id}">${UI.esc(c.name)}</span></td>
        <td>${UI.esc(c.customerName || c.customer)}</td>
        <td class="cell-money">${fmt(c.amount)}</td>
        <td class="cell-money text-gold">${fmt(contractOutstanding(c))}</td>
        <td><button class="btn btn-xs btn-primary" data-cba-receive="${c.id}">登记收款</button><button class="btn btn-xs" data-cba-invoice="${c.id}">登记开票</button></td>
      </tr>`).join('') || '<tr><td colspan="5"><div class="table-empty">暂无待收款合同</div></td></tr>'}</tbody></table></div>
    <div class="grid-2 mt16">
      <section class="card"><div class="card-head"><div class="card-title">收款记录</div></div>
        ${payments.length ? `<div class="table-wrap"><table class="data-table pjb-table lite-table">
          <thead><tr><th>合同</th><th style="width:120px">金额</th><th style="width:100px">日期</th></tr></thead>
          <tbody>${payments.map(p => `<tr><td class="ellipsis">${UI.esc(p.contractName || p.id)}</td><td class="cell-money">${fmt(p.amount)}</td><td class="mono text-2">${p.date}</td></tr>`).join('')}</tbody></table></div>` : UI.empty('暂无收款记录')}
      </section>
      <section class="card"><div class="card-head"><div class="card-title">发票台账</div></div>
        ${invoices.length ? `<div class="table-wrap"><table class="data-table pjb-table lite-table">
          <thead><tr><th>发票号</th><th style="width:120px">开票金额</th><th style="width:100px">日期</th></tr></thead>
          <tbody>${invoices.map(i => `<tr><td class="mono ellipsis">${i.code || i.id}</td><td class="cell-money">${fmt(i.amount)}</td><td class="mono text-2">${i.issueDate}</td></tr>`).join('')}</tbody></table></div>` : UI.empty('暂无发票')}
      </section>
    </div>
  </div>`;
}

function bindPayment(wrap, ctx) {
  const refresh = () => ctx.refresh();
  wrap.querySelectorAll('[data-cba-receive]').forEach(btn => btn.addEventListener('click', () => {
    const c = Biz.get('contracts', btn.dataset.cbaReceive); if (!c) return;
    openReceive(c);
  }));
  wrap.querySelectorAll('[data-cba-invoice]').forEach(btn => btn.addEventListener('click', () => {
    const c = Biz.get('contracts', btn.dataset.cbaInvoice); if (!c) return;
    openInvoice(c);
  }));

  function openReceive(c) {
    const outstanding = contractOutstanding(c);
    UI.modal({
      title: '登记收款 · ' + c.code, size: 'sm',
      body: `<div class="bc-modal-summary"><div><label>合同金额</label><b class="mono">${fmt(c.amount)}</b></div><div><label>已收</label><b class="mono text-green">${fmt(c.received)}</b></div><div><label>待收</label><b class="mono text-gold">${fmt(outstanding)}</b></div></div>
        ${UI.formItem('收款金额（元）', UI.input({ value: String(outstanding), name: 'amount', type: 'number' }), { required: true })}
        ${UI.formItem('收款方式', UI.select({ options: ['银行转账', '电子汇款', '承兑汇票'], value: '银行转账', name: 'method' }))}
        ${UI.notice('登记后自动更新收款计划、回款率并生成收款记录')}`,
      foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-cbr-ok>确认收款</button>`,
      onMount(el, close) {
        el.querySelector('[data-cbr-ok]').addEventListener('click', () => {
          try {
            const amt = Number(el.querySelector('[name="amount"]').value);
            if (!(amt > 0)) throw new Error('收款金额必须大于 0');
            if (amt > outstanding + 0.001) throw new Error('收款金额不能超过待收金额');
            Biz.receivePayment(c.id, amt, { method: el.querySelector('[name="method"]').value });
            Biz.audit('合同看板', `合同 ${c.code} 登记收款 ${fmt(amt)} 元`);
            close(); UI.toast('收款登记成功'); refresh();
          } catch (e) { UI.toast(e.message, 'error'); }
        });
      }
    });
  }
  function openInvoice(c) {
    const balance = Math.max(0, (Number(c.amount) || 0) - (Number(c.invoiced) || 0));
    if (balance <= 0) return UI.toast('该合同已开票完毕', 'warn');
    UI.modal({
      title: '登记开票 · ' + c.code, size: 'sm',
      body: `<div class="bc-modal-summary"><div><label>合同金额</label><b class="mono">${fmt(c.amount)}</b></div><div><label>已开票</label><b class="mono">${fmt(c.invoiced)}</b></div><div><label>可开票</label><b class="mono text-gold">${fmt(balance)}</b></div></div>
        ${UI.formItem('开票金额（元）', UI.input({ value: String(balance), name: 'amount', type: 'number' }), { required: true })}
        ${UI.formItem('发票类型', UI.select({ options: ['增值税专用发票', '增值税普通发票', '电子发票'], value: '增值税专用发票', name: 'type' }))}`,
      foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-cbi-ok>确认开票</button>`,
      onMount(el, close) {
        el.querySelector('[data-cbi-ok]').addEventListener('click', () => {
          try {
            const amt = Number(el.querySelector('[name="amount"]').value);
            if (!(amt > 0)) throw new Error('开票金额必须大于 0');
            if (amt > balance + 0.001) throw new Error('开票金额不能超过可开票金额');
            Biz.invoiceContract(c.id, amt, el.querySelector('[name="type"]').value);
            Biz.audit('合同看板', `合同 ${c.code} 登记开票 ${fmt(amt)} 元`);
            close(); UI.toast('开票登记成功'); refresh();
          } catch (e) { UI.toast(e.message, 'error'); }
        });
      }
    });
  }
  bindDetailLinks(wrap);
}

/* ---------------- 合同模板 ---------------- */
function templateHTML() {
  const rows = Biz.all('contractTemplates');
  return `<div class="pjb-tab-pad">
    <div class="pjb-toolbar">
      <div class="pjb-tab-kpis">
        <span class="pjb-chip">模板总数 <b>${rows.length}</b></span>
        <span class="pjb-chip green">已发布 <b>${rows.filter(t => t.status === '已发布').length}</b></span>
        <span class="pjb-chip orange">待发布 <b>${rows.filter(t => t.status !== '已发布').length}</b></span>
      </div>
      <div class="spacer"></div>
      <button class="btn btn-sm btn-primary" data-cba-add="template">${icon('plus', 13)} 新建模板</button>
    </div>
    <div class="cba-tpl-grid">${rows.map(t => `<div class="cba-tpl">
      <div class="cba-tpl-head"><span class="cba-tpl-ico">${icon('library', 18)}</span>
        <div style="flex:1;min-width:0"><div class="cba-tpl-name ellipsis" title="${UI.esc(t.name)}">${UI.esc(t.name)}</div><div class="text-3 f12">${t.code || ''} · ${t.type} · ${t.version}</div></div>
        ${UI.tag(t.status, templateStatusType(t.status))}</div>
      <div class="cba-tpl-meta"><span>条款 ${t.clauses || 0} 条</span><span>下载 ${t.downloads || 0}</span><span>更新 ${t.updateDate || '--'}</span></div>
      <div class="pjb-actions">
        <button class="btn btn-xs" data-cba-tpl-download="${t.id}">下载</button>
        ${t.status !== '已发布' ? `<button class="btn btn-xs btn-primary" data-cba-tpl-publish="${t.id}">发布(f041)</button>` : ''}
        ${flowBtns(t.instanceId)}
        <button class="btn btn-xs btn-danger" data-cba-tpl-del="${t.id}">删除</button>
      </div>
    </div>`).join('')}</div>
  </div>`;
}

function bindTemplate(wrap, ctx) {
  const refresh = () => ctx.refresh();
  wrap.querySelectorAll('[data-cba-tpl-download]').forEach(btn => btn.addEventListener('click', () => {
    const t = Biz.get('contractTemplates', btn.dataset.cbaTplDownload); if (!t) return;
    Biz.update('contractTemplates', t.id, { downloads: (Number(t.downloads) || 0) + 1 });
    Biz.audit('合同看板', `下载合同模板：${t.name}`);
    UI.toast('开始下载模板：' + t.name); refresh();
  }));
  wrap.querySelectorAll('[data-cba-tpl-publish]').forEach(btn => btn.addEventListener('click', () => {
    const t = Biz.get('contractTemplates', btn.dataset.cbaTplPublish); if (!t) return;
    if (pendingFor(t.instanceId).length) return UI.toast('该模板已在发布审批中', 'warn');
    const inst = Biz.startFlow('f041', {
      title: `合同模板发布：${t.name}`, amount: 0,
      related: { entity: 'contractTemplates', id: t.id },
      form: { templateId: t.id, name: t.name, type: t.type }
    });
    Biz.update('contractTemplates', t.id, { status: '发布审批中', instanceId: inst.id });
    Biz.notify({ type: '合同', title: `合同模板发布申请：${t.name}`, detail: inst.flowName, link: '/boards/contract' });
    Biz.audit('合同看板', `发起合同模板发布（f041）：${t.name}`);
    UI.toast('模板发布审批已发起'); refresh();
  }));
  wrap.querySelectorAll('[data-cba-tpl-del]').forEach(btn => btn.addEventListener('click', () => {
    const t = Biz.get('contractTemplates', btn.dataset.cbaTplDel); if (!t) return;
    UI.confirm({ title: '删除模板', text: `确认删除模板「${t.name}」？`, danger: true, onOk: () => { Biz.remove('contractTemplates', t.id); Biz.audit('合同看板', `删除合同模板：${t.name}`); UI.toast('模板已删除'); refresh(); } });
  }));
  wrap.querySelector('[data-cba-add="template"]')?.addEventListener('click', () => {
    openForm({
      title: '新建合同模板', fields: [
        { key: 'name', label: '模板名称', required: true, span: 2 },
        { key: 'type', label: '模板类型', type: 'select', options: ['销售', '服务', '采购', '通用', '框架'], defaultValue: '销售' },
        { key: 'version', label: '版本号', defaultValue: 'V1.0' },
        { key: 'clauses', label: '条款数量', type: 'number', defaultValue: 12 }
      ], submitText: '创建模板',
      onSubmit(data) {
        if (!data.name) throw new Error('请填写模板名称');
        Biz.create('contractTemplates', {
          name: data.name, type: data.type, version: data.version || 'V1.0', clauses: Number(data.clauses) || 12,
          code: 'TPL' + Date.now().toString(36).slice(-6).toUpperCase(), owner: Biz.currentUser().name,
          status: '草稿', downloads: 0, updateDate: today()
        });
        Biz.notify({ type: '合同', title: `新增合同模板：${data.name}`, detail: '可在模板库发起发布审批', link: '/boards/contract' });
        Biz.audit('合同看板', `新建合同模板：${data.name}`);
        document.querySelectorAll('.modal-mask').forEach(m => m.remove());
        UI.toast('模板已创建，可发起发布审批');
        refresh();
      }
    });
  });
  bindFlowApprovals(wrap, refresh);
}

/* ---------------- 条款库 ---------------- */
function clauseHTML() {
  const rows = Biz.all('contractClauses').sort((a, b) => String(a.category).localeCompare(String(b.category)));
  return `<div class="pjb-tab-pad">
    <div class="pjb-toolbar">
      <div class="pjb-tab-kpis">
        <span class="pjb-chip">条款总数 <b>${rows.length}</b></span>
        <span class="pjb-chip green">已启用 <b>${rows.filter(c => c.status === '已启用').length}</b></span>
        <span class="pjb-chip orange">待审核 <b>${rows.filter(c => c.status !== '已启用').length}</b></span>
      </div>
      <div class="spacer"></div>
      <button class="btn btn-sm btn-primary" data-cba-add="clause">${icon('plus', 13)} 新增条款</button>
    </div>
    ${rows.length ? `<div class="table-wrap"><table class="data-table pjb-table">
      <colgroup><col style="width:130px"><col><col style="width:90px"><col style="width:90px"><col style="width:100px"><col style="width:90px"><col style="width:250px"></colgroup>
      <thead><tr><th>条款名称</th><th>条款内容</th><th>分类</th><th>风险等级</th><th>引用次数</th><th>状态</th><th>操作</th></tr></thead>
      <tbody>${rows.map(cl => `<tr>
        <td>${UI.esc(cl.name)}<div class="text-3 f11 mono">${cl.code || ''}</div></td>
        <td><span class="ellipsis" style="display:block;max-width:300px" title="${UI.esc(cl.content)}">${UI.esc(cl.content)}</span></td>
        <td>${UI.tag(cl.category, 'blue')}</td>
        <td>${UI.tag(cl.risk + '风险', cl.risk === '低' ? 'green' : cl.risk === '中' ? 'orange' : 'red')}</td>
        <td class="mono">${cl.usage || 0}</td>
        <td>${UI.tag(cl.status, clauseStatusType(cl.status))}</td>
        <td class="pjb-actions">
          <button class="btn btn-xs" data-cba-clause-use="${cl.id}">引用</button>
          ${cl.status !== '已启用' ? `<button class="btn btn-xs btn-primary" data-cba-clause-enable="${cl.id}">新增审批(f042)</button>` : ''}
          ${flowBtns(cl.instanceId)}
          <button class="btn btn-xs btn-danger" data-cba-clause-del="${cl.id}">删除</button>
        </td></tr>`).join('')}</tbody></table></div>` : UI.empty('暂无合同条款')}
  </div>`;
}

function bindClause(wrap, ctx) {
  const refresh = () => ctx.refresh();
  wrap.querySelectorAll('[data-cba-clause-use]').forEach(btn => btn.addEventListener('click', () => {
    const cl = Biz.get('contractClauses', btn.dataset.cbaClauseUse); if (!cl) return;
    Biz.update('contractClauses', cl.id, { usage: (Number(cl.usage) || 0) + 1 });
    Biz.audit('合同看板', `引用合同条款：${cl.name}`);
    UI.toast(`已引用条款「${cl.name}」`); refresh();
  }));
  wrap.querySelectorAll('[data-cba-clause-enable]').forEach(btn => btn.addEventListener('click', () => {
    const cl = Biz.get('contractClauses', btn.dataset.cbaClauseEnable); if (!cl) return;
    if (pendingFor(cl.instanceId).length) return UI.toast('该条款已在新增审批中', 'warn');
    const inst = Biz.startFlow('f042', {
      title: `合同条款新增：${cl.name}`, amount: 0,
      related: { entity: 'contractClauses', id: cl.id },
      form: { clauseId: cl.id, name: cl.name, category: cl.category }
    });
    Biz.update('contractClauses', cl.id, { status: '新增审批中', instanceId: inst.id });
    Biz.notify({ type: '合同', title: `合同条款新增审批：${cl.name}`, detail: inst.flowName, link: '/boards/contract' });
    Biz.audit('合同看板', `发起合同条款新增（f042）：${cl.name}`);
    UI.toast('条款新增审批已发起'); refresh();
  }));
  wrap.querySelectorAll('[data-cba-clause-del]').forEach(btn => btn.addEventListener('click', () => {
    const cl = Biz.get('contractClauses', btn.dataset.cbaClauseDel); if (!cl) return;
    UI.confirm({ title: '删除条款', text: `确认删除条款「${cl.name}」？`, danger: true, onOk: () => { Biz.remove('contractClauses', cl.id); Biz.audit('合同看板', `删除合同条款：${cl.name}`); UI.toast('条款已删除'); refresh(); } });
  }));
  wrap.querySelector('[data-cba-add="clause"]')?.addEventListener('click', () => {
    openForm({
      title: '新增合同条款', fields: [
        { key: 'name', label: '条款名称', required: true },
        { key: 'category', label: '条款分类', type: 'select', options: ['商务', '法务', '交付', '通用'], defaultValue: '商务' },
        { key: 'risk', label: '风险等级', type: 'select', options: ['低', '中', '高'], defaultValue: '低' },
        { key: 'content', label: '条款内容', type: 'textarea', span: 2, required: true, defaultValue: '' }
      ], submitText: '创建条款',
      onSubmit(data) {
        if (!data.name || !data.content) throw new Error('请填写条款名称与内容');
        Biz.create('contractClauses', {
          name: data.name, category: data.category, risk: data.risk, content: data.content,
          code: 'CLS' + Date.now().toString(36).slice(-5).toUpperCase(), usage: 0,
          owner: Biz.currentUser().name, status: '待审核', updateDate: today()
        });
        Biz.notify({ type: '合同', title: `新增合同条款：${data.name}`, detail: '可发起条款新增审批', link: '/boards/contract' });
        Biz.audit('合同看板', `新增合同条款：${data.name}`);
        document.querySelectorAll('.modal-mask').forEach(m => m.remove());
        UI.toast('条款已创建，可发起新增审批');
        refresh();
      }
    });
  });
  bindFlowApprovals(wrap, refresh);
}

/* ---------------- 风险检查 ---------------- */
function reviewHTML() {
  const reviews = Biz.all('contractReviews').slice().sort((a, b) => String(b.reviewDate).localeCompare(String(a.reviewDate)));
  const autoRisks = [];
  Biz.all('contracts').forEach(c => contractRiskRows(c).filter(r => r.status !== '已处置' && r.status !== '已忽略').forEach(r => autoRisks.push({ ...r, contractId: c.id })));
  return `<div class="pjb-tab-pad">
    <div class="pjb-toolbar">
      <div class="pjb-tab-kpis">
        <span class="pjb-chip">评审记录 <b>${reviews.length}</b></span>
        <span class="pjb-chip red">有风险 <b>${reviews.filter(r => r.result === '有风险').length}</b></span>
        <span class="pjb-chip orange">系统识别风险 <b>${autoRisks.length}</b></span>
      </div>
      <div class="spacer"></div>
      <button class="btn btn-sm" data-cba-add="scan">${icon('scan-line', 13)} 一键风险扫描</button>
      <button class="btn btn-sm btn-primary" data-cba-add="review">${icon('plus', 13)} 新建合同评审</button>
    </div>
    ${autoRisks.length ? `<div class="pjb-auto-box">
      <div class="pjb-auto-head">${icon('triangle-alert', 14)} 系统识别合同风险（逾期应收/开票回款差实时计算）</div>
      ${autoRisks.slice(0, 5).map(r => `<div class="pjb-auto-row"><span class="tag ${r.level === '高风险' ? 'tag-red' : 'tag-orange'}">${r.level}</span><span class="ellipsis" style="flex:1">${UI.esc(r.text)}</span><span class="text-3 f12">${UI.esc(r.contractName)}</span><button class="btn btn-xs" data-cba-detail="${r.contractId}">查看合同</button></div>`).join('')}
    </div>` : ''}
    ${reviews.length ? `<div class="table-wrap"><table class="data-table pjb-table">
      <colgroup><col><col style="width:100px"><col style="width:90px"><col style="width:110px"><col style="width:100px"><col style="width:260px"></colgroup>
      <thead><tr><th>合同名称</th><th>评审人</th><th>评审结果</th><th>评审日期</th><th>状态</th><th>操作</th></tr></thead>
      <tbody>${reviews.map(rv => `<tr>
        <td><span class="link-btn" data-cba-detail="${rv.contractId}">${UI.esc(rv.contractName)}</span></td>
        <td>${userTag(rv.reviewer)}</td>
        <td>${UI.tag(rv.result, reviewResultType(rv.result))}</td>
        <td class="mono text-2">${rv.reviewDate || '--'}</td>
        <td>${UI.tag(rv.status || '已完成', rv.status === '已完成' ? 'green' : 'orange')}</td>
        <td class="pjb-actions">
          <button class="btn btn-xs" data-cba-review-view="${rv.id}">查看意见</button>
          ${rv.status !== '已完成' ? `<button class="btn btn-xs btn-primary" data-cba-review-submit="${rv.id}">发起评审(f038)</button>` : ''}
          ${flowBtns(rv.instanceId)}
        </td></tr>`).join('')}</tbody></table></div>` : UI.empty('暂无合同评审记录')}
  </div>`;
}

function bindReview(wrap, ctx) {
  const refresh = () => ctx.refresh();
  wrap.querySelectorAll('[data-cba-review-view]').forEach(btn => btn.addEventListener('click', () => {
    const rv = Biz.get('contractReviews', btn.dataset.cbaReviewView); if (!rv) return;
    UI.modal({
      title: '合同评审意见', size: 'lg',
      body: `<div class="detail-list">
          ${[['合同名称', rv.contractName], ['评审人', rv.reviewer], ['评审结果', rv.result], ['评审日期', rv.reviewDate], ['评审状态', rv.status || '已完成']].map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${UI.esc(v)}</b></div>`).join('')}
        </div>
        <div class="divider"></div>
        <div class="cf-section-title">风险项</div>
        ${(rv.riskItems || []).length ? (rv.riskItems || []).map(r => `<div class="pjb-auto-row"><span class="tag tag-red">${r.level || '中风险'}</span><span>${UI.esc(r.title || '')}</span></div>`).join('') : '<div class="text-3 f12">本次评审未发现重大风险</div>'}
        <div class="divider"></div>
        <div class="cf-section-title">评审意见</div><div class="article-body"><p>${UI.esc(rv.opinion || '--')}</p></div>`,
      foot: `<button class="btn" data-close>关闭</button>`
    });
  }));
  wrap.querySelectorAll('[data-cba-review-submit]').forEach(btn => btn.addEventListener('click', () => {
    const rv = Biz.get('contractReviews', btn.dataset.cbaReviewSubmit); if (!rv) return;
    if (pendingFor(rv.instanceId).length) return UI.toast('该评审已有进行中的流程', 'warn');
    const inst = Biz.startFlow('f038', {
      title: `合同评审：${rv.contractName}`, amount: 0,
      related: { entity: 'contractReviews', id: rv.id },
      form: { reviewId: rv.id, contractId: rv.contractId, result: rv.result }
    });
    Biz.update('contractReviews', rv.id, { status: '评审中', instanceId: inst.id });
    Biz.notify({ type: '合同', title: `合同评审流程已发起：${rv.contractName}`, detail: inst.flowName, link: '/boards/contract' });
    Biz.audit('合同看板', `发起合同评审（f038）：${rv.contractName}`);
    UI.toast('合同评审流程已发起'); refresh();
  }));
  wrap.querySelector('[data-cba-add="scan"]')?.addEventListener('click', () => {
    let created = 0;
    Biz.all('contracts').forEach(c => {
      const risks = contractRiskRows(c).filter(r => r.status !== '已处置' && r.status !== '已忽略');
      if (!risks.length) return;
      const exists = Biz.all('contractReviews').some(rv => rv.contractId === c.id && String(rv.reviewDate || '').slice(0, 7) === today().slice(0, 7));
      if (exists) return;
      Biz.create('contractReviews', {
        contractId: c.id, contractName: c.name, reviewer: Biz.currentUser().name,
        result: risks.some(r => r.level === '高风险') ? '有风险' : '通过',
        riskItems: risks.map(r => ({ title: r.text, level: r.level })),
        reviewDate: today(), opinion: '系统按合同履约、收款与开票数据自动扫描生成，请法务复核。',
        status: '已完成', source: 'system'
      });
      created++;
    });
    Biz.audit('合同看板', `一键合同风险扫描，新增评审记录 ${created} 条`);
    if (created) Biz.notify({ type: '合同', title: `合同风险扫描完成：新增 ${created} 条评审记录`, link: '/boards/contract' });
    UI.toast(created ? `风险扫描完成，新增 ${created} 条评审记录` : '本次扫描未发现新增风险');
    refresh();
  });
  wrap.querySelector('[data-cba-add="review"]')?.addEventListener('click', () => {
    openForm({
      title: '新建合同评审', fields: [
        { key: 'contractId', label: '合同', type: 'relation', relation: 'contracts', required: true },
        { key: 'result', label: '评审结果', type: 'select', options: ['通过', '有风险', '不通过'], defaultValue: '通过' },
        { key: 'opinion', label: '评审意见', type: 'textarea', span: 2, defaultValue: '合同条款符合公司管理要求，建议关注收款节点。' },
        { key: 'riskTitle', label: '风险项（选填）', defaultValue: '' }
      ], submitText: '创建评审',
      onSubmit(data) {
        const c = Biz.get('contracts', data.contractId);
        if (!c) throw new Error('请选择合同');
        const rv = Biz.create('contractReviews', {
          contractId: c.id, contractName: c.name, reviewer: Biz.currentUser().name, result: data.result,
          riskItems: data.riskTitle ? [{ title: data.riskTitle, level: data.result === '通过' ? '低风险' : '中风险' }] : [],
          reviewDate: today(), opinion: data.opinion, status: '已完成'
        });
        Biz.audit('合同看板', `新建合同评审：${c.code}（${data.result}）`);
        document.querySelectorAll('.modal-mask').forEach(m => m.remove());
        UI.toast('合同评审已创建');
        refresh();
      }
    });
  });
  bindFlowApprovals(wrap, refresh);
  bindDetailLinks(wrap);
}

/* ---------------- 用印归档 ---------------- */
function sealHTML() {
  const seals = Biz.all('seals').slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const archiveRows = Biz.all('contracts').filter(c => ['已完成', '已终止'].includes(c.status));
  const archived = Biz.all('contracts').filter(c => c.status === '已归档');
  return `<div class="pjb-tab-pad">
    <div class="pjb-toolbar">
      <div class="pjb-tab-kpis">
        <span class="pjb-chip">用印记录 <b>${seals.length}</b></span>
        <span class="pjb-chip green">已用印 <b>${seals.filter(s => s.status === '已用印').length}</b></span>
        <span class="pjb-chip orange">待用印 <b>${seals.filter(s => ['待用印', '用印审批中'].includes(s.status)).length}</b></span>
        <span class="pjb-chip blue">已归档合同 <b>${archived.length}</b></span>
      </div>
      <div class="spacer"></div>
      <button class="btn btn-sm" data-cba-add="borrow">${icon('id-card', 13)} 证照借用(f043)</button>
      <button class="btn btn-sm btn-primary" data-cba-add="seal">${icon('stamp', 13)} 新增用印申请</button>
    </div>
    <h4 class="cf-section-title">${icon('stamp', 14)} 用印记录</h4>
    ${seals.length ? `<div class="table-wrap"><table class="data-table pjb-table">
      <colgroup><col><col style="width:110px"><col style="width:100px"><col style="width:200px"><col style="width:100px"><col style="width:100px"><col style="width:190px"></colgroup>
      <thead><tr><th>用印主题</th><th>印章类型</th><th>申请人</th><th>申请事由</th><th>份数</th><th>状态</th><th>操作</th></tr></thead>
      <tbody>${seals.map(s => `<tr>
        <td>${UI.esc(s.title)}<div class="text-3 f11 mono">${s.code || ''}</div></td>
        <td>${UI.tag(s.sealType, 'blue')}</td>
        <td>${userTag(s.applicant)}</td>
        <td><span class="ellipsis" style="display:block;max-width:220px">${UI.esc(s.reason || '')}</span></td>
        <td class="mono">${s.copies || 1}</td>
        <td>${UI.tag(s.status, sealStatusType(s.status))}</td>
        <td class="pjb-actions">
          ${['待用印', '已驳回'].includes(s.status) ? `<button class="btn btn-xs btn-primary" data-cba-seal-submit="${s.id}">提交审批(f043)</button>` : ''}
          ${flowBtns(s.instanceId)}
          ${s.status === '已用印' ? `<button class="btn btn-xs" data-cba-seal-return="${s.id}">归还登记</button>` : ''}
          <button class="btn btn-xs btn-danger" data-cba-seal-del="${s.id}">删除</button>
        </td></tr>`).join('')}</tbody></table></div>` : UI.empty('暂无用印记录')}
    <h4 class="cf-section-title" style="margin-top:18px">${icon('archive', 14)} 合同归档</h4>
    ${archiveRows.length ? `<div class="table-wrap"><table class="data-table pjb-table">
      <colgroup><col><col style="width:150px"><col style="width:120px"><col style="width:120px"><col style="width:160px"></colgroup>
      <thead><tr><th>合同名称</th><th>客户</th><th>合同金额</th><th>状态</th><th>操作</th></tr></thead>
      <tbody>${archiveRows.map(c => `<tr>
        <td><span class="link-btn" data-cba-detail="${c.id}">${UI.esc(c.name)}</span></td>
        <td>${UI.esc(c.customerName || c.customer)}</td>
        <td class="cell-money">${fmt(c.amount)}</td>
        <td>${UI.tag(c.status, contractStatusType(c.status))}</td>
        <td>${c.status !== '已归档' ? `<button class="btn btn-xs btn-primary" data-cba-archive="${c.id}">归档申请(f040)</button>` : UI.tag('已归档', 'gray')}</td>
      </tr>`).join('')}</tbody></table></div>` : UI.empty('暂无待归档合同', '已完成或已终止的合同可发起归档审批')}
  </div>`;
}

function bindSeal(wrap, ctx) {
  const refresh = () => ctx.refresh();
  wrap.querySelectorAll('[data-cba-seal-submit]').forEach(btn => btn.addEventListener('click', () => {
    const s = Biz.get('seals', btn.dataset.cbaSealSubmit); if (!s) return;
    if (pendingFor(s.instanceId).length) return UI.toast('该用印申请已在审批中', 'warn');
    const inst = Biz.startFlow('f043', {
      title: `用印审批：${s.title}`, amount: 0,
      related: { entity: 'seals', id: s.id },
      form: { sealId: s.id, kind: s.sealType === '证照' ? 'borrow' : 'seal', sealType: s.sealType, copies: s.copies }
    });
    Biz.update('seals', s.id, { status: '用印审批中', instanceId: inst.id });
    Biz.notify({ type: '合同', title: `用印审批已发起：${s.title}`, detail: `${s.sealType} · ${s.copies} 份`, link: '/boards/contract' });
    Biz.audit('合同看板', `发起用印审批（f043）：${s.title}`);
    UI.toast('用印审批已发起'); refresh();
  }));
  wrap.querySelectorAll('[data-cba-seal-return]').forEach(btn => btn.addEventListener('click', () => {
    const s = Biz.get('seals', btn.dataset.cbaSealReturn); if (!s) return;
    Biz.update('seals', s.id, { status: '已归还', returnedAt: today() });
    Biz.audit('合同看板', `用印归还登记：${s.title}`);
    UI.toast('已登记归还'); refresh();
  }));
  wrap.querySelectorAll('[data-cba-seal-del]').forEach(btn => btn.addEventListener('click', () => {
    const s = Biz.get('seals', btn.dataset.cbaSealDel); if (!s) return;
    UI.confirm({ title: '删除用印记录', text: `确认删除「${s.title}」？`, danger: true, onOk: () => { Biz.remove('seals', s.id); Biz.audit('合同看板', `删除用印记录：${s.title}`); UI.toast('记录已删除'); refresh(); } });
  }));
  wrap.querySelectorAll('[data-cba-archive]').forEach(btn => btn.addEventListener('click', () => {
    const c = Biz.get('contracts', btn.dataset.cbaArchive); if (!c) return;
    if (pendingFor(c.archiveInstanceId).length) return UI.toast('该合同已在归档审批中', 'warn');
    const inst = Biz.startFlow('f040', {
      title: `合同归档申请：${c.name}`, amount: c.amount,
      related: { entity: 'contracts', id: c.id },
      form: { contractId: c.id, code: c.code }
    });
    Biz.update('contracts', c.id, { archiveInstanceId: inst.id });
    Biz.notify({ type: '合同', title: `合同归档申请：${c.name}`, detail: inst.flowName, link: '/boards/contract' });
    Biz.audit('合同看板', `发起合同归档（f040）：${c.code}`);
    UI.toast('合同归档审批已发起'); refresh();
  }));
  wrap.querySelector('[data-cba-add="seal"]')?.addEventListener('click', () => createSeal('seal'));
  wrap.querySelector('[data-cba-add="borrow"]')?.addEventListener('click', () => createSeal('borrow'));

  function createSeal(kind) {
    openForm({
      title: kind === 'borrow' ? '新增证照借用申请' : '新增用印申请', fields: [
        { key: 'title', label: kind === 'borrow' ? '借用主题' : '用印主题', required: true, span: 2 },
        { key: 'sealType', label: kind === 'borrow' ? '证照类型' : '印章类型', type: 'select', options: kind === 'borrow' ? ['营业执照', '资质证书', '法人证照'] : ['合同专用章', '公章', '法人章', '财务专用章'], defaultValue: kind === 'borrow' ? '营业执照' : '合同专用章' },
        { key: 'copies', label: '份数', type: 'number', defaultValue: 1 },
        { key: 'reason', label: '申请事由', type: 'textarea', span: 2, defaultValue: kind === 'borrow' ? '项目投标需借用资质证照原件。' : '销售合同签署需使用合同专用章。' }
      ], submitText: kind === 'borrow' ? '创建借用申请' : '创建用印申请',
      onSubmit(data) {
        if (!data.title) throw new Error('请填写申请主题');
        const s = Biz.create('seals', {
          title: data.title, sealType: data.sealType, kind, applicant: Biz.currentUser().name, reason: data.reason,
          status: '待用印', date: today(), copies: Number(data.copies) || 1,
          code: 'SEAL' + Date.now().toString(36).slice(-6).toUpperCase()
        });
        Biz.notify({ type: '合同', title: `${kind === 'borrow' ? '证照借用' : '用印'}申请已创建：${s.title}`, detail: '可提交审批', link: '/boards/contract' });
        Biz.audit('合同看板', `新建${kind === 'borrow' ? '证照借用' : '用印'}申请：${s.title}`);
        document.querySelectorAll('.modal-mask').forEach(m => m.remove());
        UI.toast('申请已创建，可提交审批');
        refresh();
      }
    });
  }

  bindFlowApprovals(wrap, refresh);
  bindDetailLinks(wrap);
}

/* ---------------- 详情抽屉页签 ---------------- */
function detailBase(r) {
  const rate = r.amount ? Math.round((Number(r.received) || 0) / r.amount * 100) : 0;
  return `<div class="detail-list">
      ${[
        ['合同编号', `<span class="mono">${r.code}</span>`],
        ['合同名称', UI.esc(r.name)],
        ['客户名称', UI.esc(r.customerName || r.customer)],
        ['合同类型', UI.tag(r.type || '销售合同', 'blue')],
        ['合同金额', `<b class="mono">${fmt(r.amount)} 元</b>`],
        ['负责人', userTag(r.owner || r.manager || '')],
        ['签订日期', `<span class="mono">${r.signDate || '--'}</span>`],
        ['付款方式', UI.esc(r.paymentTerms || '--')],
        ['合同状态', UI.tag(r.status, contractStatusType(r.status))],
        ['用印状态', UI.tag(r.sealStatus || '未用印', r.sealStatus === '已用印' ? 'green' : 'gray')],
        ['回款进度', `<span class="mono">${rate}%（已收 ${fmt(r.received)} 元）</span>`],
        ['关联项目', r.projectId ? UI.esc(r.projectName || '') : '未关联项目'],
        ['合同条款', UI.esc(r.remark || '按公司合同管理办法执行。')]
      ].map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${v}</b></div>`).join('')}
    </div>
    <div class="pjb-detail-actions">
      <button class="btn btn-sm btn-primary" data-cbda="receive" data-id="${r.id}">${icon('coins', 13)} 登记收款</button>
      <button class="btn btn-sm" data-cbda="invoice" data-id="${r.id}">${icon('receipt', 13)} 登记开票</button>
      ${['执行中', '已生效'].includes(r.status) ? `<button class="btn btn-sm btn-danger" data-cbda="terminate" data-id="${r.id}">${icon('circle-x', 13)} 合同解除(f039)</button>` : ''}
      ${['已完成', '已终止'].includes(r.status) ? `<button class="btn btn-sm" data-cbda="archive" data-id="${r.id}">${icon('archive', 13)} 归档(f040)</button>` : ''}
      <button class="btn btn-sm" data-cbda="goto-center" data-id="${r.id}">${icon('file-pen-line', 13)} 打开合同中心</button>
    </div>`;
}

function detailPlan(r) {
  return `<div class="cf-section-title">收付款计划</div>
    ${(r.paymentPlan || []).length ? `<div class="table-wrap"><table class="data-table pjb-table">
      <thead><tr><th>期次</th><th style="width:80px">比例</th><th style="width:120px">计划金额</th><th style="width:120px">已收</th><th style="width:110px">应收日期</th><th style="width:90px">状态</th></tr></thead>
      <tbody>${(r.paymentPlan || []).map(p => `<tr><td>${UI.esc(p.name)}</td><td class="mono">${Math.round((p.ratio || 0) * 100)}%</td><td class="cell-money">${fmt(p.amount)}</td><td class="cell-money">${fmt(p.received)}</td>
        <td class="mono ${p.status !== '已收款' && p.dueDate < today() ? 'text-red' : 'text-2'}">${p.dueDate}</td><td>${UI.tag(p.status, p.status === '已收款' ? 'green' : p.status === '逾期' ? 'red' : 'gray')}</td></tr>`).join('')}</tbody></table></div>` : UI.empty('暂无收款计划')}
    <div class="pjb-detail-actions"><button class="btn btn-sm btn-primary" data-cbda="receive" data-id="${r.id}">登记收款</button></div>`;
}

function detailInvoice(r) {
  const rows = Biz.all('invoices').filter(i => i.contractId === r.id);
  return `<div class="pjb-detail-actions"><button class="btn btn-sm btn-primary" data-cbda="invoice" data-id="${r.id}">${icon('plus', 13)} 登记开票</button>
      <span class="text-3 f12">已开票 ${fmt(r.invoiced)} 元</span></div>
    ${rows.length ? `<div class="table-wrap"><table class="data-table pjb-table">
      <thead><tr><th>发票号</th><th>发票类型</th><th style="width:120px">开票金额</th><th style="width:100px">开票日期</th></tr></thead>
      <tbody>${rows.map(i => `<tr><td class="mono">${i.code || i.id}</td><td>${UI.esc(i.type)}</td><td class="cell-money">${fmt(i.amount)}</td><td class="mono text-2">${i.issueDate}</td></tr>`).join('')}</tbody></table></div>` : UI.empty('暂无发票记录')}`;
}

function detailFlow(r) {
  const instances = contractInstances(r);
  const pending = contractPendingTasks(r);
  return `${pending.length ? `<div class="cf-card pjb-pending"><h4 class="cf-section-title">${icon('timer', 14)} 待办审批（${pending.length}）</h4>
      ${pending.map(t => `<div class="pjb-pending-row"><div class="pjb-pending-main"><b>${UI.esc(t.nodeName)}</b><span class="text-3 f12">${UI.esc(t.assignee)}</span></div>
        <div class="row-gap"><button class="btn btn-xs btn-primary" data-cbda="approve-task" data-task="${t.id}">同意</button><button class="btn btn-xs btn-danger" data-cbda="reject-task" data-task="${t.id}">驳回</button></div></div>`).join('')}</div>` : ''}
    ${instances.length ? instances.map(inst => `<div class="pjb-flow-item"><div class="pjb-flow-head"><b>${UI.esc(inst.title || inst.flowName)}</b>
        ${UI.tag(inst.status === 'approved' ? '已办结' : inst.status === 'rejected' ? '已驳回' : '审批中', inst.status === 'approved' ? 'green' : inst.status === 'rejected' ? 'red' : 'blue')}
        <span class="text-3 f12">${fmtDT(inst.startedAt)}</span></div>
      <div class="timeline mt8">${(inst.history || []).map((h, i) => `<div class="timeline-item ${i === (inst.history || []).length - 1 ? (inst.status === 'running' ? 'active' : 'done') : 'done'}"><span class="timeline-dot"></span>
        <div class="timeline-title">${UI.esc(h.node)} · ${UI.esc(h.user)} <span class="text-3 f12">${UI.esc(h.action)}</span></div><div class="timeline-meta">${h.time}</div></div>`).join('')}</div></div>`).join('')
    : UI.empty('暂无审批流程')}`;
}

function detailRisk(r) {
  const rows = contractRiskRows(r);
  return `${rows.length ? `<div class="table-wrap"><table class="data-table pjb-table">
      <thead><tr><th style="width:110px">风险类型</th><th>描述</th><th style="width:80px">等级</th><th style="width:80px">状态</th></tr></thead>
      <tbody>${rows.map(x => `<tr><td>${UI.esc(x.type)}</td><td>${UI.esc(x.text)}</td><td>${UI.tag(x.level, x.level === '高风险' ? 'red' : 'orange')}</td><td>${UI.tag(x.status, x.status === '已处置' ? 'green' : 'orange')}</td></tr>`).join('')}</tbody></table></div>`
    : UI.empty('未发现合同风险', '系统未检测到逾期应收与开票回款差')}`;
}

const DETAIL_TABS = [
  { key: 'base', label: '基本信息', render: (r) => detailBase(r) },
  { key: 'plan', label: '收付款计划', render: (r) => detailPlan(r) },
  { key: 'invoice', label: '发票', render: (r) => detailInvoice(r) },
  { key: 'risk', label: '风险检查', render: (r) => detailRisk(r) },
  { key: 'flow', label: '审批流程', render: (r) => detailFlow(r) }
];

function bindDetailActions(el, r, dctx) {
  const cid = r.id;
  const getC = () => Biz.get('contracts', cid) || r;
  const refreshDetail = () => {
    const rec = Biz.get('contracts', cid);
    if (!rec) { dctx.close(); return; }
    const active = el.querySelector('.cf-dtab.active');
    const key = active ? active.dataset.bdDtab : 'base';
    const tab = DETAIL_TABS.find(t => t.key === key) || DETAIL_TABS[0];
    const body = el.querySelector('[data-bd-detail-body]');
    if (body) body.innerHTML = tab.render(rec);
    PAGE.helpers.rerender();
  };
  UI.delegate(el, 'click', '[data-cbda]', (e, btn) => {
    const act = btn.dataset.cbda;
    const c = getC();
    if (act === 'goto-center') { dctx.close(); navigate('/contracts?id=' + cid); return; }
    if (act === 'receive') {
      const outstanding = contractOutstanding(c);
      if (outstanding <= 0) return UI.toast('该合同已收款完毕', 'warn');
      UI.modal({
        title: '登记收款 · ' + c.code, size: 'sm',
        body: `<div class="bc-modal-summary"><div><label>合同金额</label><b class="mono">${fmt(c.amount)}</b></div><div><label>已收</label><b class="mono text-green">${fmt(c.received)}</b></div><div><label>待收</label><b class="mono text-gold">${fmt(outstanding)}</b></div></div>
          ${UI.formItem('收款金额（元）', UI.input({ value: String(outstanding), name: 'amount', type: 'number' }), { required: true })}`,
        foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-cbd-ok>确认收款</button>`,
        onMount(m, close) {
          m.querySelector('[data-cbd-ok]').addEventListener('click', () => {
            try {
              const amt = Number(m.querySelector('[name="amount"]').value);
              if (!(amt > 0)) throw new Error('收款金额必须大于 0');
              if (amt > outstanding + 0.001) throw new Error('收款金额不能超过待收金额');
              Biz.receivePayment(c.id, amt);
              Biz.audit('合同看板', `合同 ${c.code} 登记收款 ${fmt(amt)} 元`);
              close(); UI.toast('收款登记成功'); refreshDetail();
            } catch (err) { UI.toast(err.message, 'error'); }
          });
        }
      });
    } else if (act === 'invoice') {
      const balance = Math.max(0, (Number(c.amount) || 0) - (Number(c.invoiced) || 0));
      if (balance <= 0) return UI.toast('该合同已开票完毕', 'warn');
      UI.modal({
        title: '登记开票 · ' + c.code, size: 'sm',
        body: `${UI.formItem('开票金额（元）', UI.input({ value: String(balance), name: 'amount', type: 'number' }), { required: true })}`,
        foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-cbd-inv>确认开票</button>`,
        onMount(m, close) {
          m.querySelector('[data-cbd-inv]').addEventListener('click', () => {
            try {
              const amt = Number(m.querySelector('[name="amount"]').value);
              if (!(amt > 0) || amt > balance + 0.001) throw new Error('开票金额不合法');
              Biz.invoiceContract(c.id, amt);
              Biz.audit('合同看板', `合同 ${c.code} 登记开票 ${fmt(amt)} 元`);
              close(); UI.toast('开票登记成功'); refreshDetail();
            } catch (err) { UI.toast(err.message, 'error'); }
          });
        }
      });
    } else if (act === 'terminate') {
      UI.confirm({
        title: '合同解除（f039）', text: '确认发起合同解除审批？审批通过后合同状态将更新为已终止。', danger: true,
        onOk: () => {
          const inst = Biz.startFlow('f039', { title: `合同解除申请：${c.name}`, amount: c.amount, related: { entity: 'contracts', id: c.id }, form: { contractId: c.id } });
          Biz.update('contracts', c.id, { terminateInstanceId: inst.id });
          Biz.notify({ type: '合同', title: `合同解除申请：${c.name}`, detail: inst.flowName, link: '/boards/contract' });
          Biz.audit('合同看板', `发起合同解除（f039）：${c.code}`);
          UI.toast('合同解除审批已发起'); refreshDetail();
        }
      });
    } else if (act === 'archive') {
      UI.confirm({
        title: '合同归档（f040）', text: '确认发起合同归档审批？',
        onOk: () => {
          const inst = Biz.startFlow('f040', { title: `合同归档申请：${c.name}`, amount: c.amount, related: { entity: 'contracts', id: c.id }, form: { contractId: c.id, code: c.code } });
          Biz.update('contracts', c.id, { archiveInstanceId: inst.id });
          Biz.notify({ type: '合同', title: `合同归档申请：${c.name}`, detail: inst.flowName, link: '/boards/contract' });
          Biz.audit('合同看板', `发起合同归档（f040）：${c.code}`);
          UI.toast('合同归档审批已发起'); refreshDetail();
        }
      });
    } else if (act === 'approve-task' || act === 'reject-task') {
      try {
        if (act === 'approve-task') Biz.approveTask(btn.dataset.task, '同意（合同看板）');
        else Biz.rejectTask(btn.dataset.task, '驳回（合同看板）');
        UI.toast(act === 'approve-task' ? '审批已通过' : '已驳回');
        refreshDetail();
      } catch (err) { UI.toast(err.message, 'error'); }
    }
  });
}

/* ---------------- 页面 ---------------- */
const PAGE = boardPage({
  key: 'contract', title: '合同看板', subtitle: '合同台账 · 审批跟踪 · 收款开票 · 模板条款 · 风险检查 · 用印归档，合同全生命周期一屏掌控',
  perm: 'contract', entity: 'contracts', groupBy: 'status',
  defaultTab: 'ledger', detailWidth: 720,
  filters: [
    { key: 'type', label: '合同类型', options: CONTRACT_TYPES },
    { key: 'status', label: '合同状态', options: CONTRACT_STATUSES },
    { key: 'owner', label: '负责人', options: () => [...new Set(Biz.all('contracts').map(c => c.owner || c.manager).filter(Boolean))] }
  ],
  kpis: [
    { label: '合同总数', calc: (b, rows) => rows.length, unit: '份', icon: 'file-stack', sub: '全部合同台账' },
    { label: '合同总金额', calc: (b, rows) => (rows.reduce((s, c) => s + (Number(c.amount) || 0), 0) / 10000).toFixed(1), unit: '万元', icon: 'wallet', sub: '销售与采购合同合计' },
    { label: '执行中合同', calc: (b, rows) => rows.filter(c => ['执行中', '已生效'].includes(c.status)).length, unit: '份', icon: 'activity', sub: '含已生效待执行' },
    { label: '待收款金额', calc: (b, rows) => (rows.reduce((s, c) => s + contractOutstanding(c), 0) / 10000).toFixed(1), unit: '万元', icon: 'banknote', color: 'danger', sub: '按收款计划实时计算' },
    { label: '已开票金额', calc: (b, rows) => (rows.reduce((s, c) => s + (Number(c.invoiced) || 0), 0) / 10000).toFixed(1), unit: '万元', icon: 'receipt', sub: '发票台账实时汇总' },
    { label: '风险合同', calc: (b, rows) => rows.filter(c => contractRiskRows(c).some(r => r.status !== '已处置' && r.status !== '已忽略')).length, unit: '份', icon: 'triangle-alert', color: 'danger', sub: '逾期应收与开票回款差' }
  ],
  tabs: [
    { key: 'ledger', label: '合同台账', render: () => ledgerHTML(), bind: (wrap, ctx) => bindLedger(wrap, ctx) },
    { key: 'flow', label: '审批跟踪', render: () => flowHTML(), bind: (wrap, ctx) => bindFlow(wrap, ctx) },
    { key: 'payment', label: '收款开票', render: () => paymentHTML(), bind: (wrap, ctx) => bindPayment(wrap, ctx) },
    { key: 'template', label: '合同模板', render: () => templateHTML(), bind: (wrap, ctx) => bindTemplate(wrap, ctx) },
    { key: 'clause', label: '条款库', render: () => clauseHTML(), bind: (wrap, ctx) => bindClause(wrap, ctx) },
    { key: 'review', label: '风险检查', render: () => reviewHTML(), bind: (wrap, ctx) => bindReview(wrap, ctx) },
    { key: 'seal', label: '用印归档', render: () => sealHTML(), bind: (wrap, ctx) => bindSeal(wrap, ctx) }
  ],
  detailTabs: DETAIL_TABS,
  bindDetail: (el, r, ctx) => bindDetailActions(el, r, ctx),
  actions: [
    { label: '新建合同', icon: 'plus', primary: true, onClick: () => openCreateContract() },
    { label: '合同中心', icon: 'file-pen-line', onClick: () => navigate('/contracts') }
  ],
  charts: [
    { title: '合同状态分布', option: () => optDonut(CONTRACT_STATUSES.map(s => ({ name: s, value: Biz.all('contracts').filter(c => c.status === s).length })).filter(x => x.value > 0)) },
    { title: '负责人合同金额排行（万元）', option: () => {
      const map = {};
      Biz.all('contracts').forEach(c => { const k = c.owner || c.manager || '未分配'; map[k] = (map[k] || 0) + (Number(c.amount) || 0) / 10000; });
      return optRank(Object.keys(map).map(name => ({ name, value: +map[name].toFixed(1) })));
    } }
  ]
});

function openCreateContract() {
  openForm({
    title: '新建合同', fields: [
      { key: 'name', label: '合同名称', required: true, span: 2 },
      { key: 'customerId', label: '客户名称', type: 'relation', relation: 'customers', required: true },
      { key: 'type', label: '合同类型', type: 'select', options: CONTRACT_TYPES, defaultValue: '销售合同' },
      { key: 'amount', label: '合同金额（元）', type: 'money', required: true },
      { key: 'paymentTerms', label: '付款方式', type: 'select', options: ['3-4-3 分期', '5-5 分期', '按里程碑付款', '一次性付款'], defaultValue: '3-4-3 分期' },
      { key: 'signDate', label: '签订日期', type: 'date', defaultValue: today() },
      { key: 'remark', label: '合同条款与备注', type: 'textarea', span: 2, defaultValue: '按公司合同管理办法执行，交付范围以双方确认的需求说明书为准。' }
    ], submitText: '创建合同',
    onSubmit(data) {
      const customer = Biz.get('customers', data.customerId);
      if (!customer) throw new Error('请选择客户');
      const amount = Number(data.amount);
      if (!(amount > 0)) throw new Error('合同金额必须大于 0');
      const row = Biz.create('contracts', {
        code: Biz.nextCode('ZJZH-XS', 'contract'), name: String(data.name).trim(), title: String(data.name).trim(),
        customerId: customer.id, customerName: customer.name, customer: customer.name, type: data.type,
        amount, received: 0, invoiced: 0, signDate: data.signDate || today(), status: '草稿',
        paymentPlan: buildPaymentPlan(amount, { terms: data.paymentTerms }), paymentTerms: data.paymentTerms, taxRate: '6%',
        manager: Biz.currentUser().name, owner: Biz.currentUser().name, signer: Biz.currentUser().name,
        projectId: null, projectName: '', changes: [], files: [], riskItems: [], riskLevel: '低风险',
        sealStatus: '未用印', remark: data.remark
      });
      Biz.notify({ type: '合同', title: `合同草稿已创建：${row.name}`, detail: row.code, link: '/boards/contract' });
      Biz.audit('合同看板', `新建合同草稿 ${row.code}`);
      document.querySelectorAll('.modal-mask').forEach(m => m.remove());
      UI.toast('合同草稿已创建');
      PAGE.helpers.rerender();
      PAGE.helpers.openDetail(Biz.get('contracts', row.id));
    }
  });
}

export default PAGE;
