/* ============================================================
   中建数智平台 · 商机管道（阶段推进 / 赢单转合同）
   全部数据来自 Biz；阶段推进调用 Biz.moveOpportunity，赢单自动生成合同并
   发起 f004 合同审批，联动商机、报价、合同、客户跟进记录
   ============================================================ */
import { icon } from '../core/icons.js';
import * as UI from '../core/ui.js';
import { navigate } from '../core/router.js';
import { Biz } from '../core/biz.js';
import { openForm } from '../core/crud.js';
import { flowPanelHTML, bindFlowPanel } from '../modules/crm.js';

const STAGES = ['初步接触', '需求确认', '方案报价', '商务谈判', '赢单', '输单'];
const STAGE_PROB = { '初步接触': 10, '需求确认': 30, '方案报价': 50, '商务谈判': 70, '赢单': 100, '输单': 0 };
const STAGE_TONE = { '初步接触': 'gray', '需求确认': 'cyan', '方案报价': 'blue', '商务谈判': 'purple', '赢单': 'green', '输单': 'red' };
const SOURCES = ['市场活动', '客户转介绍', '主动来电', 'RPA抓取', '百度搜索', '客户报备'];

const state = { q: '', owner: '', stage: '', view: 'board', page: 1, pageSize: 10 };
const selOpts = (arr) => arr.map(v => ({ value: v, label: v }));

const num = (n) => Number(n || 0);
const money = (n) => num(n).toLocaleString('zh-CN', { maximumFractionDigits: 0 });
const d10 = (v) => (v ? String(v).slice(0, 10) : '--');
const today = () => new Date().toISOString().slice(0, 10);

function todayISO() { return new Date().toISOString(); }
function addActivity(o, activity) {
  const activities = (o.activities || []).slice();
  activities.unshift({ time: today(), ...activity });
  Biz.update('opportunities', o.id, { activities, lastActivity: today() });
}

/* ---------------- 数据 ---------------- */
function allRows() {
  let rows = Biz.all('opportunities');
  if (state.q) {
    const kw = state.q.toLowerCase();
    rows = rows.filter(o => [o.name, o.customerName, o.owner, o.code].some(v => String(v || '').toLowerCase().includes(kw)));
  }
  if (state.owner) rows = rows.filter(o => o.owner === state.owner);
  return rows;
}
function pageRows() {
  let rows = allRows();
  if (state.stage) rows = rows.filter(o => o.stage === state.stage);
  const total = rows.length;
  rows = rows.slice((state.page - 1) * state.pageSize, state.page * state.pageSize);
  return { rows, total };
}

function statsHTML() {
  const rows = Biz.all('opportunities');
  const active = rows.filter(o => !['赢单', '输单'].includes(o.stage));
  const won = rows.filter(o => o.stage === '赢单');
  const lost = rows.filter(o => o.stage === '输单');
  const winRate = won.length + lost.length ? Math.round(won.length / (won.length + lost.length) * 100) : 0;
  const cards = [
    { label: '商机总数', value: rows.length, unit: '个' },
    { label: '商机总金额', value: (rows.reduce((s, o) => s + num(o.amount), 0) / 10000).toFixed(1), unit: '万元' },
    { label: '进行中金额', value: (active.reduce((s, o) => s + num(o.amount), 0) / 10000).toFixed(1), unit: '万元' },
    { label: '赢单金额', value: (won.reduce((s, o) => s + num(o.amount), 0) / 10000).toFixed(1), unit: '万元' },
    { label: '赢单率', value: winRate, unit: '%' },
    { label: '加权商机金额', value: (active.reduce((s, o) => s + num(o.amount) * num(o.probability) / 100, 0) / 10000).toFixed(1), unit: '万元' }
  ];
  return cards.map(c => `<div class="opp-stat"><div class="opp-stat-label">${c.label}</div><div class="opp-stat-value">${c.value}<span class="unit">${c.unit}</span></div></div>`).join('');
}

/* ---------------- 看板 ---------------- */
function boardHTML() {
  const rows = allRows();
  return `<div class="opp-board">${STAGES.map(stage => {
    const items = rows.filter(o => o.stage === stage);
    const sum = items.reduce((s, o) => s + num(o.amount), 0);
    return `<div class="opp-col" data-stage-col="${stage}">
      <div class="opp-col-head">${UI.tag(stage, STAGE_TONE[stage])}<span class="badge-num">${items.length}</span>
        <div class="col-amount" style="width:100%">¥ ${money(sum)}</div>
      </div>
      <div class="opp-col-body" data-drop="${stage}">
        ${items.map(o => `<div class="opp-card" draggable="true" data-opp="${o.id}">
          <div class="opp-card-name">${UI.esc(o.name)}</div>
          <div class="opp-card-cust">${UI.esc(o.customerName || '--')}</div>
          <div class="opp-card-amount">¥ ${money(o.amount)}</div>
          <div class="opp-card-meta"><span>${UI.avatar(o.owner, 'sm')}${UI.esc(o.owner)}</span><span style="margin-left:auto">成交 ${d10(o.expectedClose)}</span></div>
          <div class="opp-card-bar"><i style="width:${num(o.probability)}%"></i></div>
          <div class="opp-card-foot">
            ${!['赢单', '输单'].includes(o.stage) ? `<button class="btn btn-xs" data-opp-next="${o.id}">推进阶段</button>` : ''}
            ${o.stage === '商务谈判' ? `<button class="btn btn-xs btn-primary" data-opp-win="${o.id}">赢单</button>` : ''}
          </div>
        </div>`).join('') || '<div class="opp-empty">拖动商机到此阶段</div>'}
      </div>
    </div>`;
  }).join('')}</div>`;
}

/* ---------------- 列表 ---------------- */
function listHTML() {
  const { rows, total } = pageRows();
  const statusTag = (o) => UI.tag(o.stage, STAGE_TONE[o.stage]);
  return `<div class="card"><div class="table-wrap"><table class="data-table opp-list">
    <thead><tr>
      <th style="width:24%">商机名称</th><th style="width:16%">客户名称</th><th style="width:10%">阶段</th>
      <th style="width:11%;text-align:right">商机金额（元）</th><th style="width:9%">赢率</th><th style="width:10%">预计成交</th>
      <th style="width:9%">负责人</th><th style="width:11%">操作</th>
    </tr></thead>
    <tbody>${rows.map(o => `<tr data-opp-row="${o.id}">
      <td class="cell-title-link">${UI.esc(o.name)}<div class="f11 text-3">${UI.esc(o.code || '')}</div></td>
      <td>${UI.esc(o.customerName || '--')}</td>
      <td>${statusTag(o)}</td>
      <td class="mono" style="text-align:right">${money(o.amount)}</td>
      <td style="width:100px">${UI.progressRow(num(o.probability), num(o.probability) >= 70 ? 'green' : '')}</td>
      <td class="mono text-2">${d10(o.expectedClose)}</td>
      <td>${UI.esc(o.owner)}</td>
      <td><div class="row-gap" style="gap:4px">
        ${!['赢单', '输单'].includes(o.stage) ? `<button class="btn btn-xs" data-opp-next="${o.id}">推进</button>` : ''}
        ${o.stage === '商务谈判' ? `<button class="btn btn-xs btn-primary" data-opp-win="${o.id}">赢单</button>` : ''}
        <button class="btn btn-xs" data-opp-detail="${o.id}">详情</button>
      </div></td>
    </tr>`).join('') || `<tr><td colspan="8">${UI.empty('暂无商机数据', '点击右上角「新增商机」创建')}</td></tr>`}</tbody>
  </table></div><div class="table-footer">${UI.pager(total, state.page, state.pageSize)}</div></div>`;
}

/* ---------------- 新建 / 编辑 ---------------- */
const baseFields = [
  { key: 'name', label: '商机名称', required: true, span: 2, placeholder: '如：中建三局智慧工地平台二期商机' },
  { key: 'customerId', label: '关联客户', relation: 'customers', required: true },
  { key: 'amount', label: '商机金额（元）', type: 'money', required: true, defaultValue: 1000000 },
  { key: 'stage', label: '当前阶段', type: 'select', options: selOpts(STAGES.filter(s => s !== '输单')), defaultValue: '初步接触' },
  { key: 'expectedClose', label: '预计成交日期', type: 'date', defaultValue: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10) },
  { key: 'owner', label: '负责人', type: 'user', required: true },
  { key: 'source', label: '商机来源', type: 'select', options: selOpts(SOURCES), defaultValue: '市场活动' },
  { key: 'competitors', label: '竞争对手' },
  { key: 'requirement', label: '需求描述', type: 'textarea', span: 2, defaultValue: '客户希望建设覆盖项目全生命周期的数字化管理平台。' }
];

function createOpportunity(ctx, after) {
  openForm({
    title: '新增商机', fields: baseFields, ctx, submitText: '创建商机',
    onSubmit(data) {
      if (Number(data.amount) <= 0) throw new Error('商机金额必须大于 0');
      const customer = Biz.get('customers', data.customerId) || {};
      const rec = Biz.create('opportunities', {
        code: Biz.nextCode('OPP', 'quote'), name: data.name, customerId: data.customerId,
        customerName: customer.name || '--', stage: data.stage, amount: Number(data.amount),
        probability: STAGE_PROB[data.stage] || 10, expectedClose: data.expectedClose,
        owner: data.owner, source: data.source, competitors: data.competitors || '待补充',
        requirement: data.requirement, createdAt: today(), lastActivity: today(),
        contacts: [(customer.contacts || [])[0]?.name || customer.contact || '--'],
        activities: [{ time: today(), type: '商机创建', content: '新建商机并纳入销售管道', user: Biz.currentUser().name }]
      });
      Biz.audit('商机', `新增商机：${rec.name}（${rec.code}）`);
      Biz.notify({ type: '商机', title: `新增商机：${rec.name}`, detail: `${rec.customerName} · ${money(rec.amount)} 元`, link: '/crm/opportunities' });
      UI.toast('商机创建成功');
      document.querySelectorAll('.modal-mask').forEach((m, i, arr) => { if (i === arr.length - 1) m.remove(); });
      after && after();
    }
  });
}

function editOpportunity(o, ctx, after) {
  const fields = [
    { key: 'name', label: '商机名称', required: true, span: 2 },
    { key: 'amount', label: '商机金额（元）', type: 'money', required: true },
    { key: 'expectedClose', label: '预计成交日期', type: 'date' },
    { key: 'owner', label: '负责人', type: 'user', required: true },
    { key: 'competitors', label: '竞争对手' },
    { key: 'requirement', label: '需求描述', type: 'textarea', span: 2 }
  ];
  openForm({
    title: '编辑商机', fields, values: o, ctx, submitText: '保存',
    onSubmit(data) {
      if (Number(data.amount) <= 0) throw new Error('商机金额必须大于 0');
      Biz.update('opportunities', o.id, { ...data, amount: Number(data.amount) });
      Biz.audit('商机', `编辑商机：${data.name}`);
      UI.toast('商机已更新');
      document.querySelectorAll('.modal-mask').forEach((m, i, arr) => { if (i === arr.length - 1) m.remove(); });
      after && after();
    }
  });
}

/* ---------------- 阶段推进 / 赢单 ---------------- */
function nextStage(stage) {
  const i = STAGES.indexOf(stage);
  return i >= 0 && i < 4 ? STAGES[i + 1] : null;
}

function advanceOpportunity(o, ctx, after, target) {
  const to = target || nextStage(o.stage);
  if (!to) return UI.toast('当前阶段无法继续推进', 'warn');
  const isWin = to === '赢单';
  const isLost = to === '输单';
  UI.modal({
    title: `推进商机至「${to}」`, size: 'sm',
    body: `<div class="detail-list">${[['商机名称', o.name], ['当前阶段', o.stage], ['目标阶段', to], ['商机金额', money(o.amount) + ' 元']].map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${UI.esc(v)}</b></div>`).join('')}</div>
      ${UI.formItem('推进说明', `<textarea class="textarea" name="note">${isWin ? '客户已完成商务谈判，确认签约。' : isLost ? '客户预算冻结，本阶段放弃跟进。' : '已完成本阶段客户沟通与材料准备，推进至下一阶段。'}</textarea>`, { required: true })}`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-ok>确认推进</button>`,
    onMount(el, close) {
      el.querySelector('[data-ok]').addEventListener('click', () => {
        const note = (el.querySelector('[name="note"]').value || '').trim();
        if (!note) return UI.toast('请填写推进说明', 'error');
        try {
          const activities = (o.activities || []).slice();
          activities.unshift({ time: today(), type: '阶段推进', content: `${o.stage} → ${to}：${note}`, user: Biz.currentUser().name });
          Biz.moveOpportunity(o.id, to, { activities, lastActivity: today() });
          Biz.audit('商机', `${o.name} 推进至 ${to}`);
          close();
          UI.toast(`商机已推进至「${to}」`);
          after && after();
          if (isWin) winFlow(Biz.get('opportunities', o.id), ctx, after);
        } catch (e) { UI.toast(e.message, 'error'); }
      });
    }
  });
}

/* 赢单：生成合同草稿 + 发起 f004 合同审批 */
function winFlow(o, ctx, after) {
  if (!o || o.contractId) {
    if (o && o.contractId) {
      const c = Biz.get('contracts', o.contractId);
      return UI.modal({
        title: '赢单商机 · 已生成合同', size: 'sm',
        body: `<div class="notice-bar">${icon('info', 14)}该商机已生成合同草稿，合同编号 ${UI.esc(c ? c.code : '--')}</div>`,
        foot: `<button class="btn" data-close>关闭</button><button class="btn btn-primary" data-go-contract>查看合同</button>`,
        onMount(el, close) { el.querySelector('[data-go-contract]').addEventListener('click', () => { close(); navigate('/contracts'); }); }
      });
    }
    return;
  }
  const customer = Biz.get('customers', o.customerId) || {};
  const contract = Biz.create('contracts', {
    code: Biz.nextCode('ZJZH-XS', 'contract'),
    name: o.name.replace(/商机$/, '').replace(/商机/, '') + '销售合同',
    customerId: o.customerId, customerName: o.customerName || customer.name || '--',
    amount: num(o.amount), type: '销售合同', owner: o.owner, received: 0, invoiced: 0,
    signDate: today(), status: '草稿', projectId: null,
    paymentPlan: [0.3, 0.4, 0.3].map((r, j) => ({ id: 'pp_' + Date.now() + j, name: `第${j + 1}期款`, ratio: r, amount: Math.round(num(o.amount) * r), dueDate: today(), received: 0, status: '待收款' })),
    changes: [], files: [], riskLevel: '低风险', riskItems: [],
    remark: `由商机 ${o.code || ''} 赢单自动生成，客户经理 ${o.owner}。`
  });
  Biz.update('opportunities', o.id, { contractId: contract.id });
  const inst = Biz.startFlow('f004', {
    title: `合同审批：${contract.name}`, amount: num(contract.amount),
    related: { entity: 'contracts', id: contract.id },
    form: { contractName: contract.name, customerName: contract.customerName, amount: contract.amount, owner: contract.owner }
  });
  Biz.update('contracts', contract.id, { status: '审批中', instanceId: inst.id });
  Biz.audit('商机', `商机 ${o.name} 赢单，生成合同 ${contract.code} 并发起合同审批`);
  Biz.notify({ type: '合同', title: `赢单转合同：${contract.name}`, detail: `合同编号 ${contract.code}，已提交合同审批`, link: '/contracts' });
  UI.modal({
    title: '赢单成功 · 合同已生成', size: 'md',
    body: `<div class="notice-bar">${icon('badge-check', 14)}商机「${UI.esc(o.name)}」已标记为赢单，系统自动生成合同草稿并提交合同审批。</div>
      <div class="detail-list mt12">
        ${[['合同编号', contract.code], ['合同名称', contract.name], ['客户名称', contract.customerName], ['合同金额', money(contract.amount) + ' 元'], ['审批流程', inst.code + ' · ' + inst.flowName], ['合同状态', UI.tag('审批中', 'blue')]].map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${v}</b></div>`).join('')}
      </div>`,
    foot: `<button class="btn" data-close>关闭</button><button class="btn" data-go-workflow>查看审批</button><button class="btn btn-primary" data-go-contract>查看合同</button>`,
    onMount(el, close) {
      el.querySelector('[data-go-workflow]').addEventListener('click', () => { close(); navigate('/workflow'); });
      el.querySelector('[data-go-contract]').addEventListener('click', () => { close(); navigate('/contracts'); });
    }
  });
  after && after();
}

/* ---------------- 商机详情抽屉 ---------------- */
function detailTabHTML(o, tab) {
  if (tab === 'base') {
    const contract = o.contractId ? Biz.get('contracts', o.contractId) : null;
    return `<div class="cf-card">
      <div class="cf-section-title">${icon('target', 14)} 商机信息</div>
      <div class="cf-kv detail-list">
        ${[
          ['商机名称', UI.esc(o.name)], ['商机编号', UI.esc(o.code || '--')],
          ['关联客户', UI.esc(o.customerName || '--')], ['当前阶段', UI.tag(o.stage, STAGE_TONE[o.stage])],
          ['商机金额', money(o.amount) + ' 元'], ['赢率', num(o.probability) + '%'],
          ['预计成交', d10(o.expectedClose)], ['负责人', UI.esc(o.owner)],
          ['商机来源', UI.esc(o.source || '--')], ['竞争对手', UI.esc(o.competitors || '--')],
          ['最近活动', d10(o.lastActivity)], ['关联合同', contract ? UI.esc(contract.code + ' · ' + contract.status) : '未生成']
        ].map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${v}</b></div>`).join('')}
      </div>
      <div class="cf-section-title mt16">需求描述</div>
      <div class="text-2 f13" style="line-height:1.8">${UI.esc(o.requirement || '--')}</div>
      <div class="cf-actions">
        <button class="btn btn-primary" data-oact="edit">${icon('square-pen', 13)} 编辑商机</button>
        ${!['赢单', '输单'].includes(o.stage) ? `<button class="btn" data-oact="advance">${icon('trending-up', 13)} 推进阶段</button>` : ''}
        ${o.stage === '商务谈判' ? `<button class="btn btn-primary" data-oact="win">${icon('badge-check', 13)} 赢单并生成合同</button>` : ''}
        <button class="btn" data-oact="follow">${icon('message-square', 13)} 记录跟进</button>
        ${!['赢单', '输单'].includes(o.stage) ? `<button class="btn btn-danger" data-oact="lose">标记输单</button>` : ''}
        ${!o.contractId ? `<button class="btn btn-danger" data-oact="delete">删除商机</button>` : ''}
      </div>
    </div>`;
  }
  if (tab === 'timeline') {
    const acts = (o.activities || []).slice().sort((a, b) => String(b.time).localeCompare(String(a.time)));
    return `<div class="cf-card"><div class="cf-section-title">${icon('activity', 14)} 跟进时间轴
      <span class="spacer"></span><button class="btn btn-sm btn-primary" data-oact="follow">${icon('plus', 13)} 记录跟进</button></div>
      ${acts.length ? `<div class="timeline">${acts.map((a, i) => `<div class="timeline-item ${i === 0 ? 'active' : 'done'}">
        <span class="timeline-dot"></span>
        <div class="timeline-title">${UI.esc(a.type || '跟进')} · ${UI.esc(a.user || '--')}</div>
        <div class="timeline-meta">${UI.esc(a.time || '--')}</div>
        <div class="timeline-content">${UI.esc(a.content || '--')}</div>
      </div>`).join('')}</div>` : '<div class="empty-state"><div class="empty-title">暂无跟进记录</div></div>'}</div>`;
  }
  if (tab === 'quotes') {
    const quotes = Biz.all('quotes').filter(q => q.opportunityId === o.id);
    return `<div class="cf-card"><div class="cf-section-title">${icon('file-text', 14)} 报价记录
      <span class="spacer"></span><button class="btn btn-sm btn-primary" data-oact="newQuote">${icon('plus', 13)} 新建报价</button></div>
      ${quotes.length ? `<div class="table-wrap"><table class="data-table lite-table">
        <thead><tr><th>报价单号</th><th>报价名称</th><th style="text-align:right">报价金额（元）</th><th>状态</th><th>创建日期</th></tr></thead>
        <tbody>${quotes.map(q => `<tr class="crm-related-row" data-quote-go="${q.id}">
          <td class="mono text-2">${UI.esc(q.code)}</td><td>${UI.esc(q.name)}</td>
          <td class="mono" style="text-align:right">${money(q.amount)}</td>
          <td>${UI.tag(q.status, q.status === '已通过' ? 'green' : q.status === '已驳回' ? 'red' : q.status === '已转合同' ? 'purple' : 'blue')}</td>
          <td class="mono text-2">${d10(q.createdAt)}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty-state"><div class="empty-title">暂无报价记录</div><div class="empty-desc">可基于商机信息快速创建报价单</div></div>'}</div>`;
  }
  const contract = o.contractId ? Biz.get('contracts', o.contractId) : null;
  if (!contract) return `<div class="cf-card cf-flow-empty"><div class="empty-state"><div class="empty-icon">${icon('file-pen-line', 28)}</div><div class="empty-title">暂未生成合同</div><div class="empty-desc">商机赢单后将自动生成合同草稿并提交合同审批</div></div></div>`;
  return `<div class="cf-card"><div class="cf-section-title">${icon('file-pen-line', 14)} 关联合同：${UI.esc(contract.name)}</div>
    <div class="detail-list">${[['合同编号', contract.code], ['合同金额', money(contract.amount) + ' 元'], ['合同状态', UI.tag(contract.status, contract.status === '执行中' ? 'green' : 'blue')], ['签订日期', d10(contract.signDate)]].map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${v}</b></div>`).join('')}</div>
    <div class="cf-actions"><button class="btn" data-oact="goContract">查看合同中心</button></div>
    ${flowPanelHTML(contract, '合同尚未提交审批')}</div>`;
}

function openDetail(id, ctx, after) {
  let record = Biz.get('opportunities', id);
  if (!record) return;
  let activeTab = 'base';
  const tabs = [
    { key: 'base', label: '商机概览' },
    { key: 'timeline', label: '跟进时间轴' },
    { key: 'quotes', label: '报价记录' },
    { key: 'contract', label: '合同与流程' }
  ];
  UI.drawer({
    title: `<div class="row-gap">${UI.esc(record.name)}${UI.tag(record.stage, STAGE_TONE[record.stage])}</div>`,
    width: 760,
    body: `<div class="cf-detail-tabs">${tabs.map((t, i) => `<span class="cf-dtab ${i === 0 ? 'active' : ''}" data-dtab="${t.key}">${t.label}</span>`).join('')}</div><div id="oppDrawerBody"></div>`,
    onMount(el, close) {
      const body = el.querySelector('#oppDrawerBody');
      const repaint = () => {
        record = Biz.get('opportunities', id) || record;
        body.innerHTML = detailTabHTML(record, activeTab);
        bind();
        after && after();
      };
      const bind = () => {
        bindFlowPanel(body, record, repaint);
        body.querySelectorAll('[data-quote-go]').forEach(tr => tr.addEventListener('click', () => navigate('/crm/quotes?focus=' + tr.dataset.quoteGo)));
        body.querySelectorAll('[data-oact]').forEach(btn => btn.addEventListener('click', () => {
          const act = btn.dataset.oact;
          if (act === 'edit') return editOpportunity(record, ctx, repaint);
          if (act === 'advance') return advanceOpportunity(record, ctx, repaint);
          if (act === 'win') return advanceOpportunity(record, ctx, repaint, '赢单');
          if (act === 'lose') return loseOpportunity(record, ctx, repaint);
          if (act === 'delete') return deleteOpportunity(record, () => { close(); after && after(); });
          if (act === 'follow') return addFollowActivity(record, ctx, repaint);
          if (act === 'newQuote') return navigate('/crm/quotes?opportunity=' + record.id);
          if (act === 'goContract') return navigate('/contracts');
        }));
      };
      el.querySelectorAll('[data-dtab]').forEach(tab => tab.addEventListener('click', () => {
        el.querySelectorAll('[data-dtab]').forEach(x => x.classList.remove('active'));
        tab.classList.add('active');
        activeTab = tab.dataset.dtab;
        record = Biz.get('opportunities', id) || record;
        body.innerHTML = detailTabHTML(record, activeTab);
        bind();
      }));
      repaint();
    }
  });
}

function deleteOpportunity(o, after) {
  if (!Biz.can('*') && o.owner !== Biz.currentUser().name) return UI.toast('无删除权限：仅管理员或商机负责人可删除', 'error');
  if (o.contractId) return UI.toast('该商机已生成合同，不能删除', 'warn');
  UI.confirm({
    title: '删除商机', danger: true, text: `确认删除商机「${o.name}」（${o.code}）？删除后不可恢复。`,
    onOk() {
      Biz.remove('opportunities', o.id);
      Biz.audit('商机', `删除商机：${o.name}（${o.code}）`);
      UI.toast('商机已删除');
      if (after) after();
    }
  });
}

function loseOpportunity(o, ctx, after) {
  UI.modal({
    title: '标记输单', size: 'sm',
    body: `${UI.formItem('输单原因', `<textarea class="textarea" name="reason" required>客户预算冻结，本阶段放弃跟进。</textarea>`, { required: true })}`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-danger" data-ok>确认输单</button>`,
    onMount(el, close) {
      el.querySelector('[data-ok]').addEventListener('click', () => {
        const reason = (el.querySelector('[name="reason"]').value || '').trim();
        if (!reason) return UI.toast('请填写输单原因', 'error');
        const activities = (o.activities || []).slice();
        activities.unshift({ time: today(), type: '输单', content: reason, user: Biz.currentUser().name });
        Biz.moveOpportunity(o.id, '输单', { activities, lostReason: reason });
        Biz.audit('商机', `${o.name} 标记输单：${reason}`);
        close();
        UI.toast('商机已标记为输单');
        after && after();
      });
    }
  });
}

function addFollowActivity(o, ctx, after) {
  UI.modal({
    title: '记录商机跟进', size: 'sm',
    body: `${UI.formItem('跟进方式', UI.select({ options: ['电话联系', '上门拜访', '线上会议', '方案汇报', '商务谈判'] }), { required: true, key: 'type' })}
      ${UI.formItem('跟进内容', `<textarea class="textarea" name="content" required>已向客户汇报最新方案与报价，客户确认进入商务谈判阶段。</textarea>`, { required: true })}`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-ok>保存跟进</button>`,
    onMount(el, close) {
      el.querySelector('[data-ok]').addEventListener('click', () => {
        const type = el.querySelector('select') ? el.querySelector('select').value : '电话联系';
        const content = (el.querySelector('[name="content"]').value || '').trim();
        if (!content) return UI.toast('请填写跟进内容', 'error');
        const activities = (o.activities || []).slice();
        activities.unshift({ time: today(), type, content, user: Biz.currentUser().name });
        Biz.update('opportunities', o.id, { activities, lastActivity: today() });
        if (o.customerId) Biz.addFollowUp(o.customerId, { type, content: `[商机 ${o.name}] ${content}` });
        Biz.audit('商机', `商机跟进：${o.name} · ${type}`);
        close();
        UI.toast('跟进记录已保存，客户跟进时间已同步');
        after && after();
      });
    }
  });
}

function exportCSV() {
  const rows = allRows();
  const csv = Biz.toCSV('opportunities', rows);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = '商机管道_' + new Date().toISOString().slice(0, 10) + '.csv';
  a.click();
  Biz.audit('导出', `导出商机管道 ${rows.length} 条`);
  UI.toast(`已导出 ${rows.length} 条商机数据`);
}

/* ---------------- 页面 ---------------- */
function refreshAll() {
  const root = document.querySelector('.opp-page');
  if (!root) return;
  const stats = root.querySelector('[data-oppstats]');
  if (stats) stats.innerHTML = statsHTML();
  const main = root.querySelector('#oppMain');
  if (main) { main.innerHTML = state.view === 'board' ? boardHTML() : listHTML(); bindMain(); }
}
function bindMain() {
  const main = document.querySelector('#oppMain');
  if (!main) return;
  main.querySelectorAll('[data-opp]').forEach(card => {
    card.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      openDetail(card.dataset.opp, window.__oppCtx, refreshAll);
    });
    card.addEventListener('dragstart', (e) => { e.dataTransfer.setData('text/plain', card.dataset.opp); card.classList.add('dragging'); });
    card.addEventListener('dragend', () => card.classList.remove('dragging'));
  });
  main.querySelectorAll('[data-drop]').forEach(col => {
    col.addEventListener('dragover', (e) => { e.preventDefault(); col.closest('.opp-col').classList.add('drag-over'); });
    col.addEventListener('dragleave', () => col.closest('.opp-col').classList.remove('drag-over'));
    col.addEventListener('drop', (e) => {
      e.preventDefault();
      col.closest('.opp-col').classList.remove('drag-over');
      const id = e.dataTransfer.getData('text/plain');
      const o = Biz.get('opportunities', id);
      if (!o) return;
      const target = col.dataset.drop;
      if (o.stage === target) return;
      if (target === '赢单') return advanceOpportunity(o, window.__oppCtx, refreshAll, '赢单');
      if (target === '输单') return loseOpportunity(o, window.__oppCtx, refreshAll);
      const activities = (o.activities || []).slice();
      activities.unshift({ time: today(), type: '阶段推进', content: `拖拽推进：${o.stage} → ${target}`, user: Biz.currentUser().name });
      Biz.moveOpportunity(o.id, target, { activities, lastActivity: today() });
      UI.toast(`商机已推进至「${target}」`);
      refreshAll();
    });
  });
  main.querySelectorAll('[data-opp-next]').forEach(btn => btn.addEventListener('click', (e) => { e.stopPropagation(); advanceOpportunity(Biz.get('opportunities', btn.dataset.oppNext), window.__oppCtx, refreshAll); }));
  main.querySelectorAll('[data-opp-win]').forEach(btn => btn.addEventListener('click', (e) => { e.stopPropagation(); advanceOpportunity(Biz.get('opportunities', btn.dataset.oppWin), window.__oppCtx, refreshAll, '赢单'); }));
  main.querySelectorAll('[data-opp-detail]').forEach(btn => btn.addEventListener('click', (e) => { e.stopPropagation(); openDetail(btn.dataset.oppDetail, window.__oppCtx, refreshAll); }));
  main.querySelectorAll('[data-opp-row]').forEach(tr => tr.addEventListener('click', (e) => {
    if (e.target.closest('button')) return;
    openDetail(tr.dataset.oppRow, window.__oppCtx, refreshAll);
  }));
  main.querySelectorAll('.pager .pg').forEach(pg => pg.addEventListener('click', () => {
    if (pg.classList.contains('disabled') || pg.classList.contains('active')) return;
    const p = Number(pg.dataset.page);
    if (p > 0) { state.page = p; refreshAll(); }
  }));
}

export default {
  render(ctx) {
    if (!Biz.can('crm')) {
      return `<div class="page"><div class="empty-state" style="padding:80px 0"><div class="empty-icon">${icon('lock', 30)}</div><div class="empty-title">暂无访问权限</div><div class="empty-desc">当前角色（${UI.esc(Biz.currentUser().role)}）未开通商机管道权限</div></div></div>`;
    }
    window.__oppCtx = ctx;
    return `<div class="page opp-page">
      <div class="page-head">
        <div><div class="page-title">商机管道</div><div class="page-desc">商机阶段推进 · 金额与赢率管理 · 赢单自动生成合同并提交审批</div></div>
        <div class="spacer"></div>
        <div class="segmented opp-view-seg">
          <span class="seg-item ${state.view === 'board' ? 'active' : ''}" data-view="board">管道视图</span>
          <span class="seg-item ${state.view === 'list' ? 'active' : ''}" data-view="list">列表视图</span>
        </div>
        <button class="btn" data-oact="export">${icon('download', 14)} 导出</button>
        <button class="btn btn-primary" data-oact="create">${icon('plus', 14)} 新增商机</button>
      </div>
      <div class="opp-stats" data-oppstats>${statsHTML()}</div>
      <div class="card cf-filter-card"><div class="filter-bar">
        <div class="search-box">${icon('search', 14)}<input data-oq placeholder="搜索商机名称 / 客户 / 负责人" value="${UI.esc(state.q)}"></div>
        <select class="select" data-own style="width:150px"><option value="">负责人</option>${Biz.userOptions().map(u => `<option value="${u}" ${state.owner === u ? 'selected' : ''}>${u}</option>`).join('')}</select>
        <select class="select" data-stage style="width:140px;${state.view === 'board' ? 'display:none' : ''}">
          <option value="">全部阶段</option>${STAGES.map(s => `<option value="${s}" ${state.stage === s ? 'selected' : ''}>${s}</option>`).join('')}
        </select>
        <button class="btn btn-sm" data-oact="reset">${icon('refresh-cw', 13)} 重置</button>
      </div></div>
      <div id="oppMain">${state.view === 'board' ? boardHTML() : listHTML()}</div>
    </div>`;
  },

  mount(ctx) {
    if (!Biz.can('crm')) return;
    window.__oppCtx = ctx;
    bindMain();
    const root = document.querySelector('.opp-page');
    root.querySelectorAll('[data-view]').forEach(seg => seg.addEventListener('click', () => {
      state.view = seg.dataset.view;
      root.querySelectorAll('[data-view]').forEach(x => x.classList.toggle('active', x === seg));
      const stageSel = root.querySelector('[data-stage]');
      if (stageSel) stageSel.style.display = state.view === 'list' ? '' : 'none';
      state.page = 1;
      refreshAll();
    }));
    root.querySelectorAll('[data-oact]').forEach(btn => btn.addEventListener('click', () => {
      const act = btn.dataset.oact;
      if (act === 'create') return createOpportunity(ctx, refreshAll);
      if (act === 'export') return exportCSV();
      if (act === 'reset') { state.q = ''; state.owner = ''; state.stage = ''; state.page = 1; root.querySelector('[data-oq]').value = ''; root.querySelector('[data-own]').value = ''; if (root.querySelector('[data-stage]')) root.querySelector('[data-stage]').value = ''; refreshAll(); }
    }));
    const q = root.querySelector('[data-oq]');
    if (q) { let timer = null; q.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { state.q = q.value.trim(); state.page = 1; refreshAll(); }, 220); }); }
    root.querySelector('[data-own]')?.addEventListener('change', (e) => { state.owner = e.target.value; state.page = 1; refreshAll(); });
    root.querySelector('[data-stage]')?.addEventListener('change', (e) => { state.stage = e.target.value; state.page = 1; refreshAll(); });
    // 深链
    if (ctx.query && ctx.query.focus) setTimeout(() => openDetail(ctx.query.focus, ctx, refreshAll), 60);
    if (ctx.query && ctx.query.opportunity) setTimeout(() => openDetail(ctx.query.opportunity, ctx, refreshAll), 60);
  },

  manualTabs: true
};
