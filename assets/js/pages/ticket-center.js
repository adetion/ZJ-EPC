/* ============================================================
   中建数智平台 · 工单中心（服务工单 / SLA / 全流程闭环）
   受理→处理→待客户确认→关闭 全流程调用 Biz.advanceTicket，
   高优先级可升级 f012 客户投诉处理流程（通过→自动关单）
   ============================================================ */
import { icon } from '../core/icons.js';
import * as UI from '../core/ui.js';
import * as C from '../core/charts.js';
import { navigate } from '../core/router.js';
import { Biz } from '../core/biz.js';
import { flowPanelHTML, bindFlowPanel, startRecordFlow } from '../modules/crm.js';

const STATUSES = ['待受理', '处理中', '待客户确认', '已关闭'];
const TYPES = ['故障报修', '咨询', '需求建议', '投诉'];
const PRIORITIES = ['高', '中', '低'];
const SLA_HOURS = { '高': 4, '中': 8, '低': 24 };
const STATUS_TONE = { '待受理': 'orange', '处理中': 'blue', '待客户确认': 'purple', '已关闭': 'green' };
const PRIORITY_TONE = { '高': 'red', '中': 'orange', '低': 'gray' };

const state = { q: '', status: '', priority: '', sla: '', page: 1, pageSize: 10 };

const num = (n) => Number(n || 0);
const money = (n) => num(n).toLocaleString('zh-CN', { maximumFractionDigits: 0 });
const d10 = (v) => (v ? String(v).slice(0, 10) : '--');
const nowISO = () => new Date().toISOString();
const nowISOString = () => nowISO();

function slaState(t) {
  if (t.status === '已关闭' || !t.slaDueAt) return { label: t.status === '已关闭' ? '已关闭' : '--', tone: 'gray', overdue: false, hours: 0 };
  const diffH = (new Date(t.slaDueAt).getTime() - Date.now()) / 3600000;
  if (diffH < 0) return { label: `超时 ${Math.abs(diffH) < 24 ? Math.abs(diffH).toFixed(1) : Math.round(Math.abs(diffH) / 24)}${Math.abs(diffH) < 24 ? 'h' : 'd'}`, tone: 'red', overdue: true, hours: diffH };
  if (diffH < 2) return { label: `仅剩 ${diffH.toFixed(1)}h`, tone: 'orange', overdue: false, hours: diffH };
  return { label: `剩余 ${Math.round(diffH)}h`, tone: 'green', overdue: false, hours: diffH };
}

/* ---------------- 数据 ---------------- */
function filteredRows() {
  let rows = Biz.all('tickets').slice();
  if (state.q) {
    const kw = state.q.toLowerCase();
    rows = rows.filter(t => [t.title, t.code, t.customerName, t.assignee, t.description].some(v => String(v || '').toLowerCase().includes(kw)));
  }
  if (state.status) rows = rows.filter(t => t.status === state.status);
  if (state.priority) rows = rows.filter(t => t.priority === state.priority);
  if (state.sla === 'overdue') rows = rows.filter(t => slaState(t).overdue);
  if (state.sla === 'normal') rows = rows.filter(t => !slaState(t).overdue);
  const total = rows.length;
  rows = rows.slice((state.page - 1) * state.pageSize, state.page * state.pageSize);
  return { rows, total };
}

function statsHTML() {
  const all = Biz.all('tickets');
  const closed = all.filter(t => t.status === '已关闭');
  const sat = all.filter(t => t.satisfaction && t.satisfaction.score);
  const avg = sat.length ? (sat.reduce((s, t) => s + num(t.satisfaction.score), 0) / sat.length).toFixed(2) : '--';
  const slaOk = all.filter(t => t.status === '已关闭' || !slaState(t).overdue).length;
  const cards = [
    { label: '工单总数', value: all.length, unit: '单', sub: `已关闭 ${closed.length} 单` },
    { label: '待受理', value: all.filter(t => t.status === '待受理').length, unit: '单', sub: '需尽快响应' },
    { label: '处理中', value: all.filter(t => t.status === '处理中').length, unit: '单', sub: '服务处理进行中' },
    { label: 'SLA 超时', value: all.filter(t => slaState(t).overdue).length, unit: '单', sub: '超时工单需优先处理' },
    { label: 'SLA 达标率', value: all.length ? Math.round(slaOk / all.length * 100) : 0, unit: '%', sub: `${slaOk}/${all.length} 单未超时` },
    { label: '客户满意度', value: avg, unit: '分', sub: `已评价 ${sat.length} 单` }
  ];
  return cards.map(c => `<div class="opp-stat"><div class="opp-stat-label">${c.label}</div><div class="opp-stat-value">${c.value}<span class="unit">${c.unit}</span></div><div class="opp-stat-label" style="margin-top:4px">${c.sub}</div></div>`).join('');
}

/* ---------------- 列表 ---------------- */
function tableHTML() {
  const { rows, total } = filteredRows();
  return `<div class="card"><div class="table-wrap"><table class="data-table ticket-list">
    <thead><tr>
      <th style="width:13%">工单编号</th><th style="width:20%">工单标题</th><th style="width:14%">客户名称</th>
      <th style="width:8%">类型</th><th style="width:7%">优先级</th><th style="width:8%">状态</th>
      <th style="width:9%">SLA 时限</th><th style="width:8%">处理人</th><th style="width:8%">创建日期</th><th style="width:13%">操作</th>
    </tr></thead>
    <tbody>${rows.map(t => {
      const sla = slaState(t);
      return `<tr data-ticket-row="${t.id}"${sla.overdue ? ' class="ticket-overdue"' : ''}>
        <td class="mono text-2">${UI.esc(t.code)}</td>
        <td class="cell-title-link">${UI.esc(t.title)}</td>
        <td class="ellipsis" title="${UI.esc(t.customerName || '')}">${UI.esc(t.customerName || '--')}</td>
        <td><span class="tag tag-gray">${UI.esc(t.type || '--')}</span></td>
        <td>${UI.tag(t.priority, PRIORITY_TONE[t.priority])}</td>
        <td>${UI.tag(t.status, STATUS_TONE[t.status])}</td>
        <td><span class="sla-tag ${sla.overdue ? 'overdue' : ''}">${sla.label}</span></td>
        <td>${UI.esc(t.assignee || '--')}</td>
        <td class="mono text-2">${d10(t.createdAt)}</td>
        <td><div class="row-gap" style="gap:4px">
          <button class="btn btn-xs" data-tact="detail" data-id="${t.id}">详情</button>
          ${t.status === '待受理' ? `<button class="btn btn-xs btn-primary" data-tact="accept" data-id="${t.id}">受理</button>` : ''}
          ${t.status === '处理中' ? `<button class="btn btn-xs btn-primary" data-tact="handle" data-id="${t.id}">处理</button>` : ''}
          ${t.status === '待客户确认' ? `<button class="btn btn-xs btn-primary" data-tact="confirm" data-id="${t.id}">确认</button>` : ''}
        </div></td>
      </tr>`;
    }).join('') || `<tr><td colspan="10">${UI.empty('暂无服务工单', '点击右上角「新建工单」创建')}</td></tr>`}</tbody>
  </table></div>
  <div class="table-footer">${UI.pager(total, state.page, state.pageSize)}</div></div>`;
}

/* ---------------- 新建工单 ---------------- */
function createTicket(ctx, after) {
  const customers = Biz.all('customers');
  const contracts = Biz.all('contracts');
  UI.modal({
    title: '新建服务工单', size: 'lg',
    body: `<div class="form-grid">
      ${UI.formItem('客户名称', `<select class="select" name="customerId"><option value="">请选择客户</option>${customers.map(c => `<option value="${c.id}">${UI.esc(c.name)}</option>`).join('')}</select>`, { required: true })}
      ${UI.formItem('工单类型', `<select class="select" name="type">${TYPES.map(t => `<option value="${t}">${t}</option>`).join('')}</select>`, { required: true })}
      ${UI.formItem('优先级', `<select class="select" name="priority">${PRIORITIES.map(p => `<option value="${p}" ${p === '中' ? 'selected' : ''}>${p}</option>`).join('')}</select>`, { required: true })}
      ${UI.formItem('关联合同', `<select class="select" name="contractId"><option value="">不关联合同</option>${contracts.map(x => `<option value="${x.id}">${UI.esc(x.code + ' ' + x.name)}</option>`).join('')}</select>`)}
      ${UI.formItem('工单标题', `<input class="input" name="title" placeholder="简要描述客户问题，如：系统登录异常">`, { required: true, className: 'span-2' })}
      ${UI.formItem('问题描述', `<textarea class="textarea" name="description" placeholder="请详细描述客户反馈的问题现象、影响范围与期望处理时间"></textarea>`, { required: true })}
      ${UI.formItem('附件（模拟上传）', `<input class="input" name="attachment" value="客户反馈截图.png" placeholder="附件名称">`)}
    </div>`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-save>提交工单</button>`,
    onMount(el, close) {
      el.querySelector('[data-save]').addEventListener('click', () => {
        try {
          const customerId = el.querySelector('[name="customerId"]').value;
          const title = el.querySelector('[name="title"]').value.trim();
          const description = el.querySelector('[name="description"]').value.trim();
          const priority = el.querySelector('[name="priority"]').value;
          if (!customerId) throw new Error('请选择客户');
          if (!title) throw new Error('请填写工单标题');
          if (description.length < 5) throw new Error('问题描述至少 5 个字');
          const customer = Biz.get('customers', customerId) || {};
          const contractId = el.querySelector('[name="contractId"]').value || null;
          const contract = contractId ? Biz.get('contracts', contractId) : null;
          const slaHours = SLA_HOURS[priority] || 8;
          const rec = Biz.create('tickets', {
            code: Biz.nextCode('GD', 'ticket'), title, type: el.querySelector('[name="type"]').value,
            priority, customerId, customerName: customer.name || '--',
            contractId: contractId || null, contractName: contract ? contract.name : '',
            status: '待受理', assignee: '', slaHours,
            slaDueAt: new Date(Date.now() + slaHours * 3600000).toISOString(),
            description, createdAt: nowISO(), responseAt: null, satisfaction: null,
            attachments: [{ name: el.querySelector('[name="attachment"]').value || '客户反馈截图.png', size: '320 KB', uploadAt: nowISO() }],
            records: [{ time: nowISOString(), user: Biz.currentUser().name, action: '创建工单', content: `客户提交工单：${description}` }]
          });
          Biz.audit('工单', `新建工单：${rec.code} ${title}`);
          Biz.notify({ type: '工单', title: `新工单待受理：${title}`, detail: `${customer.name || ''} · 优先级 ${priority} · SLA ${slaHours} 小时`, link: '/service/tickets' });
          UI.toast(`工单已创建，SLA 时限 ${slaHours} 小时`);
          close();
          after && after();
        } catch (e) { UI.toast(e.message, 'error'); }
      });
    }
  });
}

/* ---------------- 工单流转 ---------------- */
const ACTION_LABEL = { '受理': '受理工单', '处理': '处理完成', '确认': '客户确认', '关闭': '关闭工单', '重新打开': '重新打开' };
const ACTION_REQUIRE_NOTE = { '处理': true, '关闭': true, '重新打开': true };

function advanceTicket(t, action, ctx, after) {
  const label = ACTION_LABEL[action];
  UI.modal({
    title: label, size: 'sm',
    body: `<div class="detail-list">${[['工单编号', t.code], ['工单标题', t.title], ['当前状态', t.status], ['处理人', t.assignee || '未分配'], ['优先级', t.priority]].map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${UI.esc(v)}</b></div>`).join('')}</div>
      ${UI.formItem('处理说明' + (ACTION_REQUIRE_NOTE[action] ? '（必填）' : ''), `<textarea class="textarea" name="note">${action === '受理' ? '客服已受理工单，正在排查问题原因。' : action === '处理' ? '问题已定位并完成修复，请客户验证。' : action === '确认' ? '客户确认问题已解决。' : action === '关闭' ? '工单处理完成，按流程关闭。' : '客户反馈问题复现，重新打开工单处理。'}</textarea>`, { required: ACTION_REQUIRE_NOTE[action] })}`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-ok>确认${label}</button>`,
    onMount(el, close) {
      el.querySelector('[data-ok]').addEventListener('click', () => {
        const note = (el.querySelector('[name="note"]').value || '').trim();
        if (ACTION_REQUIRE_NOTE[action] && !note) return UI.toast('请填写处理说明', 'error');
        try {
          const patch = {};
          if (action === '受理' && !t.assignee) { patch.assignee = Biz.currentUser().name; patch.responseAt = nowISO(); }
          if (Object.keys(patch).length) Biz.update('tickets', t.id, patch);
          const fresh = Biz.get('tickets', t.id);
          Biz.advanceTicket(t.id, action, note);
          if (action === '受理') {
            Biz.notify({ type: '工单', title: `工单已受理：${t.title}`, detail: `处理人 ${Biz.currentUser().name}`, link: '/service/tickets', to: t.assignee || Biz.currentUser().name });
          }
          UI.toast(`${label}成功`);
          close();
          after && after();
        } catch (e) { UI.toast(e.message, 'error'); }
      });
    }
  });
}

function evaluateTicket(t, after) {
  UI.modal({
    title: '客户满意度评价', size: 'sm',
    body: `<div class="f12 text-3 mb8">工单 ${UI.esc(t.code)} · ${UI.esc(t.title)}</div>
      ${UI.formItem('满意度评分', `<select class="select" name="score"><option value="5">5 分 · 非常满意</option><option value="4">4 分 · 满意</option><option value="3">3 分 · 一般</option><option value="2">2 分 · 不满意</option><option value="1">1 分 · 非常不满意</option></select>`, { required: true })}
      ${UI.formItem('评价内容', `<textarea class="textarea" name="comment">处理及时，服务专业，问题已解决。</textarea>`)}`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-ok>提交评价</button>`,
    onMount(el, close) {
      el.querySelector('[data-ok]').addEventListener('click', () => {
        const score = Number(el.querySelector('[name="score"]').value);
        const comment = el.querySelector('[name="comment"]').value.trim();
        Biz.update('tickets', t.id, { satisfaction: { score, comment, time: nowISO() } });
        Biz.audit('工单', `客户满意度评价：${t.code} ${score} 分`);
        Biz.notify({ type: '工单', title: `客户评价：${t.title}`, detail: `${score} 分 · ${comment}`, link: '/service/tickets' });
        UI.toast('满意度评价已提交');
        close();
        after && after();
      });
    }
  });
}

function deleteTicket(t, after) {
  if (!Biz.can('*') && t.assignee !== Biz.currentUser().name) return UI.toast('无删除权限：仅管理员或处理人可删除工单', 'error');
  if (t.status !== '待受理') return UI.toast('仅待受理状态的工单可删除', 'warn');
  UI.confirm({
    title: '删除工单', danger: true, text: `确认删除工单「${t.title}」（${t.code}）？删除后不可恢复。`,
    onOk() {
      Biz.remove('tickets', t.id);
      Biz.audit('工单', `删除工单：${t.code} ${t.title}`);
      UI.toast('工单已删除');
      if (after) after();
    }
  });
}

function escalate(t, ctx, after) {
  if (t.instanceId) return UI.toast('该工单已存在投诉处理流程，请勿重复升级', 'warn');
  UI.confirm({
    title: '升级客户投诉处理',
    text: `确认将工单「${t.title}」升级为客户投诉处理流程（f012）？流程通过后工单将自动关闭。`,
    okText: '升级审批',
    onOk() {
      try {
        const inst = startRecordFlow('f012', 'tickets', t, {
          title: `客户投诉处理：${t.title}（${t.customerName}）`,
          amount: 0,
          form: { ticketCode: t.code, customerName: t.customerName, description: t.description, priority: t.priority }
        });
        Biz.update('tickets', t.id, { escalated: true, priority: '高' });
        Biz.audit('工单', `${t.code} 升级客户投诉处理流程 ${inst.code}`);
        UI.toast(`已升级投诉处理流程，流程编号 ${inst.code}`);
        after && after();
      } catch (e) { UI.toast(e.message, 'error'); }
    }
  });
}

/* ---------------- 详情抽屉 ---------------- */
function ticketTabHTML(t, tab) {
  const sla = slaState(t);
  if (tab === 'base') {
    return `<div class="cf-card">
      <div class="cf-section-title">${icon('headset', 14)} 工单信息 ${UI.tag(t.status, STATUS_TONE[t.status])} ${sla.overdue ? UI.tag('SLA 超时', 'red') : ''}</div>
      <div class="cf-kv detail-list">
        ${[
          ['工单编号', UI.esc(t.code)], ['工单标题', UI.esc(t.title)],
          ['客户名称', UI.esc(t.customerName || '--')], ['工单类型', UI.esc(t.type || '--')],
          ['优先级', UI.tag(t.priority, PRIORITY_TONE[t.priority])], ['工单状态', UI.tag(t.status, STATUS_TONE[t.status])],
          ['处理人', UI.esc(t.assignee || '未分配')], ['SLA 时限', `${num(t.slaHours)} 小时 · ${sla.label}`],
          ['创建时间', UI.fmtDate(t.createdAt, 'YYYY-MM-DD HH:mm')], ['响应时间', t.responseAt ? UI.fmtDate(t.responseAt, 'YYYY-MM-DD HH:mm') : '--'],
          ['关联合同', UI.esc(t.contractName || '--')], ['客户评价', t.satisfaction ? `${t.satisfaction.score} 分 · ${UI.esc(t.satisfaction.comment || '')}` : '待评价']
        ].map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${v}</b></div>`).join('')}
      </div>
      <div class="cf-section-title mt16">问题描述</div>
      <div class="text-2 f13" style="line-height:1.8">${UI.esc(t.description || '--')}</div>
      ${(t.attachments || []).length ? `<div class="ticket-attachments mt12">${t.attachments.map(a => `<span class="ticket-attach">${icon('paperclip', 13)}${UI.esc(a.name)} <span class="text-3">${a.size}</span></span>`).join('')}</div>` : ''}
      <div class="cf-actions">
        ${t.status === '待受理' ? `<button class="btn btn-primary" data-tdact="accept">${icon('check-circle', 13)} 受理工单</button>` : ''}
        ${t.status === '处理中' ? `<button class="btn btn-primary" data-tdact="handle">${icon('wrench', 13)} 处理完成</button>` : ''}
        ${t.status === '待客户确认' ? `<button class="btn btn-primary" data-tdact="confirm">${icon('badge-check', 13)} 确认完成</button>` : ''}
        ${t.status !== '已关闭' ? `<button class="btn" data-tdact="close">${icon('check-check', 13)} 关闭工单</button>` : ''}
        ${t.status === '已关闭' ? `<button class="btn" data-tdact="reopen">${icon('rotate-ccw', 13)} 重新打开</button>` : ''}
        ${t.status !== '已关闭' && !t.instanceId ? `<button class="btn btn-danger" data-tdact="escalate">${icon('triangle-alert', 13)} 升级投诉</button>` : ''}
        ${!t.satisfaction ? `<button class="btn" data-tdact="evaluate">${icon('star', 13)} 满意度评价</button>` : ''}
        ${t.status === '待受理' ? `<button class="btn btn-danger" data-tdact="delete">${icon('trash', 13)} 删除工单</button>` : ''}
        <button class="btn" data-tdact="goCustomer">查看客户 360</button>
      </div>
      ${t.status === '待受理' && sla.overdue ? `<div class="notice-bar danger mt12">${icon('alarm-clock', 14)}该工单已超过 SLA 响应时限，请立即处理。</div>` : ''}
    </div>`;
  }
  if (tab === 'records') {
    const records = (t.records || []).slice().sort((a, b) => String(a.time).localeCompare(String(b.time)));
    return `<div class="cf-card">
      <div class="cf-section-title">${icon('activity', 14)} 处理记录（${records.length}）</div>
      ${records.length ? `<div class="timeline">${records.map(r => `<div class="timeline-item done">
        <span class="timeline-dot"></span>
        <div class="timeline-title">${UI.esc(r.action || '记录')} · ${UI.esc(r.user || '--')}</div>
        <div class="timeline-meta">${UI.fmtDate(r.time, 'YYYY-MM-DD HH:mm')}</div>
        <div class="timeline-content">${UI.esc(r.content || '')}</div>
      </div>`).join('')}</div>` : '<div class="empty-state"><div class="empty-title">暂无处理记录</div></div>'}
    </div>`;
  }
  if (tab === 'satisfaction') {
    const s = t.satisfaction;
    return `<div class="cf-card">
      <div class="cf-section-title">${icon('star', 14)} 客户满意度</div>
      ${s ? `<div class="ticket-sat">
        <div class="ticket-sat-score">${s.score}<span>.0</span></div>
        <div><div class="ticket-sat-label">${s.score >= 5 ? '非常满意' : s.score >= 4 ? '满意' : s.score >= 3 ? '一般' : '不满意'}</div>
        <div class="text-3 f12 mt8">${UI.esc(s.comment || '')}</div>
        <div class="text-3 f12 mt8">评价时间：${UI.fmtDate(s.time, 'YYYY-MM-DD HH:mm')}</div></div>
      </div>` : `<div class="empty-state"><div class="empty-title">客户尚未评价</div><div class="empty-desc">工单关闭后可提交满意度评价</div><div class="mt12"><button class="btn btn-primary btn-sm" data-tdact="evaluate">去评价</button></div></div>`}
    </div>`;
  }
  return flowPanelHTML(t, '该工单尚未升级投诉处理流程，可在工单信息中发起升级');
}

function openTicketDetail(id, ctx, after) {
  let record = Biz.get('tickets', id);
  if (!record) return;
  let activeTab = 'base';
  const tabs = [
    { key: 'base', label: '工单信息' },
    { key: 'records', label: '处理记录' },
    { key: 'satisfaction', label: '满意度' },
    { key: 'flow', label: '投诉审批' }
  ];
  UI.drawer({
    title: `<div class="row-gap">${UI.esc(record.title)}${UI.tag(record.status, STATUS_TONE[record.status])}</div>`,
    width: 780,
    body: `<div class="cf-detail-tabs">${tabs.map((t, i) => `<span class="cf-dtab ${i === 0 ? 'active' : ''}" data-dtab="${t.key}">${t.label}</span>`).join('')}</div><div id="ticketDrawerBody"></div>`,
    onMount(el, close) {
      const body = el.querySelector('#ticketDrawerBody');
      const repaint = () => {
        record = Biz.get('tickets', id) || record;
        body.innerHTML = ticketTabHTML(record, activeTab);
        bind();
        after && after();
      };
      const bind = () => {
        bindFlowPanel(body, record, repaint);
        body.querySelectorAll('[data-tdact]').forEach(btn => btn.addEventListener('click', () => {
          const act = btn.dataset.tdact;
          if (act === 'accept') return advanceTicket(record, '受理', ctx, repaint);
          if (act === 'handle') return advanceTicket(record, '处理', ctx, repaint);
          if (act === 'confirm') return advanceTicket(record, '确认', ctx, repaint);
          if (act === 'close') return advanceTicket(record, '关闭', ctx, repaint);
          if (act === 'reopen') return advanceTicket(record, '重新打开', ctx, repaint);
          if (act === 'escalate') return escalate(record, ctx, repaint);
          if (act === 'evaluate') return evaluateTicket(record, repaint);
          if (act === 'delete') return deleteTicket(record, () => { close(); after && after(); });
          if (act === 'goCustomer') return navigate('/crm/customers?focus=' + record.customerId);
        }));
      };
      el.querySelectorAll('[data-dtab]').forEach(tab => tab.addEventListener('click', () => {
        el.querySelectorAll('[data-dtab]').forEach(x => x.classList.remove('active'));
        tab.classList.add('active');
        activeTab = tab.dataset.dtab;
        record = Biz.get('tickets', id) || record;
        body.innerHTML = ticketTabHTML(record, activeTab);
        bind();
      }));
      repaint();
    }
  });
}

/* ---------------- 图表 ---------------- */
function renderCharts() {
  const all = Biz.all('tickets');
  C.render('ticketStatus', C.donut({
    data: STATUSES.map(s => ({ name: s, value: all.filter(t => t.status === s).length })).filter(d => d.value > 0),
    centerText: String(all.length), centerSub: '工单总数',
    radius: ['52%', '76%'], showLegend: true, legendRight: false
  }));
  const months = [];
  const now = new Date();
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push(`${d.getMonth() + 1}月`);
  }
  const seriesNew = months.map((_, idx) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (5 - idx), 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    return all.filter(t => String(t.createdAt || '').slice(0, 7) === key).length;
  });
  C.render('ticketTrend', C.line({
    categories: months,
    series: [{ name: '新增工单', data: seriesNew, color: '#2f7fe0' }],
    showLegend: false
  }));
}

/* ---------------- 刷新绑定 ---------------- */
function refreshAll() {
  const root = document.querySelector('.ticket-page');
  if (!root) return;
  const stats = root.querySelector('[data-tstats]');
  if (stats) stats.innerHTML = statsHTML();
  const box = root.querySelector('#ticketTable');
  if (box) { box.innerHTML = tableHTML(); bindTable(); }
  renderCharts();
}
function bindTable() {
  const box = document.querySelector('#ticketTable');
  if (!box) return;
  box.querySelectorAll('[data-ticket-row]').forEach(tr => tr.addEventListener('click', (e) => {
    if (e.target.closest('button')) return;
    openTicketDetail(tr.dataset.ticketRow, window.__ticketCtx, refreshAll);
  }));
  box.querySelectorAll('[data-tact]').forEach(btn => btn.addEventListener('click', (e) => {
    e.stopPropagation();
    const t = Biz.get('tickets', btn.dataset.id);
    if (!t) return;
    if (btn.dataset.tact === 'detail') return openTicketDetail(t.id, window.__ticketCtx, refreshAll);
    if (btn.dataset.tact === 'accept') return advanceTicket(t, '受理', window.__ticketCtx, refreshAll);
    if (btn.dataset.tact === 'handle') return advanceTicket(t, '处理', window.__ticketCtx, refreshAll);
    if (btn.dataset.tact === 'confirm') return advanceTicket(t, '确认', window.__ticketCtx, refreshAll);
  }));
  box.querySelectorAll('.pager .pg').forEach(pg => pg.addEventListener('click', () => {
    if (pg.classList.contains('disabled') || pg.classList.contains('active')) return;
    const p = Number(pg.dataset.page);
    if (p > 0) { state.page = p; refreshAll(); }
  }));
}

function exportAll() {
  const rows = Biz.all('tickets').filter(t => {
    if (state.status && t.status !== state.status) return false;
    if (state.priority && t.priority !== state.priority) return false;
    return true;
  });
  const csv = Biz.toCSV('tickets', rows);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = '服务工单_' + new Date().toISOString().slice(0, 10) + '.csv'; a.click();
  Biz.audit('导出', `导出服务工单 ${rows.length} 条`);
  UI.toast(`已导出 ${rows.length} 条工单数据`);
}

export default {
  render(ctx) {
    if (!Biz.can('service')) {
      return `<div class="page"><div class="empty-state" style="padding:80px 0"><div class="empty-icon">${icon('lock', 30)}</div><div class="empty-title">暂无访问权限</div><div class="empty-desc">当前角色（${UI.esc(Biz.currentUser().role)}）未开通工单中心权限</div></div></div>`;
    }
    window.__ticketCtx = ctx;
    return `<div class="page ticket-page">
      <div class="page-head">
        <div><div class="page-title">工单中心</div><div class="page-desc">服务受理 · SLA 时限 · 处理闭环 · 满意度评价，全部工单流程在线流转</div></div>
        <div class="spacer"></div>
        <button class="btn" data-thact="export">${icon('download', 14)} 导出</button>
        <button class="btn btn-primary" data-thact="create">${icon('plus', 14)} 新建工单</button>
      </div>
      <div class="opp-stats" data-tstats style="grid-template-columns:repeat(6,1fr)">${statsHTML()}</div>
      <div class="card cf-filter-card"><div class="filter-bar">
        <div class="search-box">${icon('search', 14)}<input data-tq placeholder="搜索工单编号 / 标题 / 客户" value="${UI.esc(state.q)}"></div>
        <select class="select" data-tstatus style="width:140px"><option value="">全部状态</option>${STATUSES.map(s => `<option value="${s}" ${state.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
        <select class="select" data-tpriority style="width:120px"><option value="">全部优先级</option>${PRIORITIES.map(p => `<option value="${p}" ${state.priority === p ? 'selected' : ''}>${p}</option>`).join('')}</select>
        <select class="select" data-tsla style="width:140px"><option value="">SLA 状态</option><option value="overdue" ${state.sla === 'overdue' ? 'selected' : ''}>SLA 超时</option><option value="normal" ${state.sla === 'normal' ? 'selected' : ''}>SLA 正常</option></select>
        <button class="btn btn-sm" data-thact="reset">${icon('refresh-cw', 13)} 重置</button>
      </div></div>
      <div id="ticketTable">${tableHTML()}</div>
      <div class="grid-2 mt16">
        <section class="card">
          <div class="card-head"><div class="card-title">工单状态分布</div><div class="card-extra"><span class="tag tag-blue">实时</span></div></div>
          <div class="card-body tight"><div class="chart sm" data-echart="ticketStatus"></div></div>
        </section>
        <section class="card">
          <div class="card-head"><div class="card-title">近 6 个月工单趋势</div><div class="card-extra"><span class="tag tag-blue">按创建时间</span></div></div>
          <div class="card-body tight"><div class="chart sm" data-echart="ticketTrend"></div></div>
        </section>
      </div>
    </div>`;
  },

  mount(ctx) {
    if (!Biz.can('service')) return;
    window.__ticketCtx = ctx;
    bindTable();
    const root = document.querySelector('.ticket-page');
    root.querySelectorAll('[data-thact]').forEach(btn => btn.addEventListener('click', () => {
      const act = btn.dataset.thact;
      if (act === 'create') return createTicket(ctx, refreshAll);
      if (act === 'export') return exportAll();
      if (act === 'reset') {
        state.q = ''; state.status = ''; state.priority = ''; state.sla = ''; state.page = 1;
        root.querySelector('[data-tq]').value = '';
        root.querySelector('[data-tstatus]').value = '';
        root.querySelector('[data-tpriority]').value = '';
        root.querySelector('[data-tsla]').value = '';
        refreshAll();
      }
    }));
    const q = root.querySelector('[data-tq]');
    if (q) { let timer = null; q.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { state.q = q.value.trim(); state.page = 1; refreshAll(); }, 220); }); }
    root.querySelector('[data-tstatus]')?.addEventListener('change', (e) => { state.status = e.target.value; state.page = 1; refreshAll(); });
    root.querySelector('[data-tpriority]')?.addEventListener('change', (e) => { state.priority = e.target.value; state.page = 1; refreshAll(); });
    root.querySelector('[data-tsla]')?.addEventListener('change', (e) => { state.sla = e.target.value; state.page = 1; refreshAll(); });
    renderCharts();
    if (ctx.query && ctx.query.focus) setTimeout(() => openTicketDetail(ctx.query.focus, ctx, refreshAll), 60);
    if (ctx.query && ctx.query.customer) {
      state.q = '';
      const c = Biz.get('customers', ctx.query.customer);
      if (c) { state.q = c.name; root.querySelector('[data-tq]').value = c.name; refreshAll(); }
    }
  },

  manualTabs: true
};
