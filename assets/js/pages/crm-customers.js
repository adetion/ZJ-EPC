/* ============================================================
   中建数智平台 · 客户中心（客户主数据 / 客户 360 / 报备审批）
   全部数据读写走业务中台 Biz；报备流程 f001 完成后自动回写客户状态
   ============================================================ */
import { icon } from '../core/icons.js';
import * as UI from '../core/ui.js';
import { navigate } from '../core/router.js';
import { Biz } from '../core/biz.js';
import { openForm, statCards } from '../core/crud.js';
import { flowPanelHTML, bindFlowPanel, startRecordFlow } from '../modules/crm.js';

const LEVELS = ['A', 'B', 'C'];
const STATUSES = ['合作中', '跟进中', '潜在客户', '目标', '需求', '报备待审', '报备驳回'];
const SOURCES = ['主动来电', '外部活动', '客户转介绍', 'RPA抓取', '百度搜索', '客户报备'];

const state = { q: '', level: '', status: '', manager: '', page: 1, pageSize: 10 };
const selOpts = (arr) => arr.map(v => ({ value: v, label: v }));

const num = (n) => Number(n || 0);
const money = (n) => num(n).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const d10 = (v) => (v ? String(v).slice(0, 10) : '--');
const daysSince = (v) => {
  if (!v) return 999;
  const d = new Date(String(v).replace(/-/g, '/'));
  if (isNaN(d.getTime())) return 999;
  return Math.max(0, Math.floor((Date.now() - d.getTime()) / 86400000));
};
const statusTone = (s) => ({ '合作中': 'green', '跟进中': 'blue', '潜在客户': 'cyan', '目标': 'gray', '需求': 'gold', '报备待审': 'orange', '报备驳回': 'red' }[s] || 'gray');
const levelTone = (l) => (l === 'A' ? 'green' : l === 'B' ? 'blue' : 'gray');
const reportTag = (c) => {
  const m = { '审批中': ['报备审批中', 'orange'], '已生效': ['已建档', 'green'], '已驳回': ['报备驳回', 'red'] };
  const v = m[c.reportStatus];
  return c.reportStatus ? UI.tag(v[0], v[1]) : '';
};

/* ---------------- 数据 ---------------- */
function query() {
  const filters = {};
  if (state.level) filters.level = state.level;
  if (state.status) filters.status = state.status;
  if (state.manager) filters.manager = state.manager;
  return Biz.list('customers', { q: state.q, filters, sort: { key: 'lastFollowAt', dir: 'desc' }, page: state.page, pageSize: state.pageSize });
}

function statsHTML() {
  const all = Biz.all('customers');
  const month = new Date().toISOString().slice(0, 7);
  const items = [
    { label: '客户总数', icon: 'users', calc: () => all.length, sub: `近 30 天活跃 ${all.filter(c => daysSince(c.lastFollowAt || c.lastContact) <= 30).length} 家` },
    { label: 'A 类客户', icon: 'award', calc: () => all.filter(c => c.level === 'A').length, sub: '战略级重点客户' },
    { label: '合作中客户', icon: 'handshake', calc: () => all.filter(c => c.status === '合作中').length, sub: '已产生合同/项目' },
    { label: '待跟进客户', icon: 'alarm-clock', calc: () => all.filter(c => daysSince(c.lastFollowAt || c.lastContact) > 7).length, sub: '超过 7 天未联系' },
    { label: '报备待审批', icon: 'file-pen-line', calc: () => all.filter(c => c.reportStatus === '审批中').length, sub: '客户报备流程中' },
    { label: '客户商机总额', icon: 'trending-up', calc: () => money(Biz.sum('opportunities', 'amount') / 10000) + ' 万元', sub: '全部商机预计金额' }
  ];
  return statCards(items);
}

/* ---------------- 表格 ---------------- */
function tableHTML() {
  const { rows, total } = query();
  const cols = [
    {
      title: '客户名称', width: '24%', render: (c) => `<div class="crm-cust-name"><span class="crm-link" data-open="${c.id}">${UI.esc(c.name)}</span>
        <span class="tag tag-${levelTone(c.level)}">${c.level} 类</span>${reportTag(c)}</div>`
    },
    { title: '所属行业', width: '10%', render: (c) => UI.esc(c.industry || '--') },
    { title: '客户经理', width: '9%', render: (c) => `<span class="cf-user">${UI.avatar(c.manager, 'sm')}<span>${UI.esc(c.manager || '--')}</span></span>` },
    { title: '客户状态', width: '9%', render: (c) => UI.tag(c.status || '--', statusTone(c.status)) },
    { title: '最近跟进', width: '10%', render: (c) => `<span class="mono text-2">${d10(c.lastFollowAt || c.lastContact)}</span>` },
    {
      title: '未联系', width: '8%', render: (c) => {
        const d = daysSince(c.lastFollowAt || c.lastContact);
        if (d > 7) return `<span class="text-red">${d > 365 ? '--' : d + ' 天'}</span>`;
        return `<span class="text-2">${d > 300 ? '--' : d + ' 天'}</span>`;
      }
    },
    { title: '商机 / 合同', width: '10%', render: (c) => `${Biz.all('opportunities').filter(o => o.customerId === c.id).length} / ${Biz.all('contracts').filter(x => x.customerId === c.id).length}` },
    {
      title: '操作', width: '14%', render: (c) => `<div class="row-gap" style="gap:4px">
        <button class="btn btn-xs" data-act="follow" data-id="${c.id}">跟进</button>
        <button class="btn btn-xs" data-act="detail" data-id="${c.id}">详情</button>
        <button class="btn btn-xs" data-act="edit" data-id="${c.id}">编辑</button>
      </div>`
    }
  ];
  const rowsHTML = rows.map(c => `<tr data-row-key="${c.id}">${cols.map(col => `<td>${col.render(c)}</td>`).join('')}</tr>`).join('');
  return `<div class="table-wrap"><table class="data-table cf-table crm-cust-table">
      <colgroup>${cols.map(c => `<col style="width:${c.width}">`).join('')}</colgroup>
      <thead><tr>${cols.map(c => `<th>${c.title}</th>`).join('')}</tr></thead>
      <tbody>${rowsHTML || `<tr><td colspan="${cols.length}">${UI.empty('暂无客户数据', '可点击右上角「客户报备」或「新增客户」创建')}</td></tr>`}</tbody>
    </table></div>
    <div class="table-footer">${UI.pager(total, state.page, state.pageSize)}</div>`;
}

/* ---------------- 客户 360 抽屉 ---------------- */
function tabHTML(c, tab) {
  if (tab === 'overview') {
    const opps = Biz.all('opportunities').filter(o => o.customerId === c.id);
    const contracts = Biz.all('contracts').filter(x => x.customerId === c.id);
    const projects = Biz.all('projects').filter(x => x.customerId === c.id);
    const tickets = Biz.all('tickets').filter(x => x.customerId === c.id);
    const health = Math.max(30, Math.min(98, c.health || 60));
    return `<div class="cf-card">
      <div class="cf-section-title">${icon('contact', 14)} 基础档案</div>
      <div class="cf-kv detail-list">
        ${[
          ['客户名称', UI.esc(c.name)], ['客户编号', UI.esc(c.id.toUpperCase())],
          ['所属行业', UI.esc(c.industry || '--')], ['客户等级', UI.tag(c.level + ' 类客户', levelTone(c.level))],
          ['客户状态', UI.tag(c.status || '--', statusTone(c.status))], ['客户经理', UI.esc(c.manager || '--')],
          ['联系电话', UI.esc(c.phone || '--')], ['企业性质', UI.esc(c.nature || '--')],
          ['企业规模', UI.esc(c.scale || '--')], ['客户来源', UI.esc(c.source || '--')],
          ['最近跟进', d10(c.lastFollowAt || c.lastContact)], ['报备状态', reportTag(c) || UI.tag('未报备', 'gray')],
          ['注册地址', UI.esc(c.address || '--')], ['客户标签', (c.tags || []).map(t => UI.tag(t, 'gray')).join(' ') || '--']
        ].map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${v}</b></div>`).join('')}
      </div>
      <div class="crm-health">
        <div class="row-gap"><span class="f12 text-3">客户健康度</span><span class="spacer"></span><b class="mono">${health}</b></div>
        ${UI.progress(health, health >= 80 ? 'green' : health >= 60 ? '' : 'orange')}
      </div>
    </div>
    <div class="cf-card">
      <div class="cf-section-title">${icon('chart-pie', 14)} 客户 360 概览</div>
      <div class="crm-360">
        ${[['商机', opps.length + ' 个', money(opps.reduce((s, o) => s + num(o.amount), 0)) + ' 元'], ['合同', contracts.length + ' 份', money(contracts.reduce((s, x) => s + num(x.amount), 0)) + ' 元'], ['项目', projects.length + ' 个', '进行中 ' + projects.filter(p => p.status === '进行中').length + ' 个'], ['工单', tickets.length + ' 单', '未关闭 ' + tickets.filter(t => t.status !== '已关闭').length + ' 单']]
          .map(([l, v, s]) => `<div class="crm-360-cell"><div class="crm-360-label">${l}</div><div class="crm-360-value">${v}</div><div class="crm-360-sub">${s}</div></div>`).join('')}
      </div>
    </div>
    <div class="cf-actions">
      <button class="btn btn-primary" data-dact="edit">${icon('square-pen', 13)} 编辑资料</button>
      <button class="btn" data-dact="transfer">${icon('user-cog', 13)} 客户转移</button>
      <button class="btn" data-dact="startReport">${icon('file-pen-line', 13)} 客户报备</button>
      <button class="btn btn-danger" data-dact="delete">${icon('trash', 13)} 删除客户</button>
    </div>`;
  }
  if (tab === 'contacts') {
    const contacts = c.contacts || [];
    return `<div class="cf-card">
      <div class="cf-section-title">${icon('users', 14)} 联系人（${contacts.length}）
        <span class="spacer"></span><button class="btn btn-sm btn-primary" data-dact="addContact">${icon('plus', 13)} 新增联系人</button></div>
      ${contacts.length ? `<div class="table-wrap"><table class="data-table lite-table">
        <thead><tr><th>姓名</th><th>职务</th><th>电话</th><th>邮箱</th><th style="width:80px">主联系人</th><th style="width:70px">操作</th></tr></thead>
        <tbody>${contacts.map(ct => `<tr>
          <td class="cell-strong">${UI.esc(ct.name)}</td><td>${UI.esc(ct.title || '--')}</td>
          <td class="mono text-2">${UI.esc(ct.phone || '--')}</td><td class="text-2">${UI.esc(ct.email || '--')}</td>
          <td>${ct.primary ? UI.tag('主联系人', 'green') : '--'}</td>
          <td><button class="btn btn-xs btn-danger" data-dact="delContact" data-cid="${ct.id}">删除</button></td>
        </tr>`).join('')}</tbody></table></div>` : `<div class="empty-state"><div class="empty-title">暂无联系人</div><div class="empty-desc">点击右上角新增联系人</div></div>`}
    </div>`;
  }
  if (tab === 'follow') {
    const fus = (c.followUps || []).slice().sort((a, b) => String(b.time).localeCompare(String(a.time)));
    return `<div class="cf-card">
      <div class="cf-section-title">${icon('message-square', 14)} 跟进记录（${fus.length}）
        <span class="spacer"></span><button class="btn btn-sm btn-primary" data-dact="addFollow">${icon('plus', 13)} 新增跟进</button></div>
      ${fus.length ? `<div class="timeline">${fus.map((f, i) => `<div class="timeline-item ${i === 0 ? 'active' : 'done'}">
        <span class="timeline-dot"></span>
        <div class="timeline-title">${UI.esc(f.type || '跟进')} · ${UI.esc(f.user || '--')}</div>
        <div class="timeline-meta">${UI.esc(f.time || '--')}</div>
        <div class="timeline-content">${UI.esc(f.content || '--')}</div>
      </div>`).join('')}</div>` : `<div class="empty-state"><div class="empty-title">暂无跟进记录</div><div class="empty-desc">记录客户沟通情况，沉淀客户资产</div></div>`}
    </div>`;
  }
  if (tab === 'related') {
    const opps = Biz.all('opportunities').filter(o => o.customerId === c.id);
    const contracts = Biz.all('contracts').filter(x => x.customerId === c.id);
    const projects = Biz.all('projects').filter(x => x.customerId === c.id);
    const tickets = Biz.all('tickets').filter(x => x.customerId === c.id);
    const block = (title, rows, renderRow, empty) => `<div class="cf-card"><div class="cf-section-title">${title}</div>
      ${rows.length ? `<div class="table-wrap"><table class="data-table lite-table"><tbody>${rows.map(renderRow).join('')}</tbody></table></div>` : `<div class="empty-state" style="padding:18px 0"><div class="empty-title">${empty}</div></div>`}</div>`;
    return `<div class="crm-related">
      ${block(`商机（${opps.length}）`, opps, o => `<tr class="crm-related-row" data-nav="/crm/opportunities?focus=${o.id}">
        <td class="cell-title-link">${UI.esc(o.name)}</td><td>${UI.tag(o.stage, o.stage === '赢单' ? 'green' : 'blue')}</td>
        <td class="mono" style="text-align:right">${money(o.amount)} 元</td><td class="text-3 f12">${d10(o.expectedClose)}</td></tr>`, '暂无关联商机')}
      ${block(`合同（${contracts.length}）`, contracts, x => `<tr class="crm-related-row" data-nav="/contracts?focus=${x.id}">
        <td class="cell-title-link">${UI.esc(x.name)}</td><td>${UI.tag(x.status, x.status === '执行中' ? 'green' : 'gray')}</td>
        <td class="mono" style="text-align:right">${money(x.amount)} 元</td><td class="text-3 f12">${d10(x.signDate)}</td></tr>`, '暂无关联合同')}
      ${block(`项目（${projects.length}）`, projects, p => `<tr class="crm-related-row" data-nav="/projects?focus=${p.id}">
        <td class="cell-title-link">${UI.esc(p.name)}</td><td>${UI.tag(p.stage || '--', 'blue')}</td><td style="width:130px">${UI.progressRow(Math.round(p.progress || 0))}</td><td class="text-3 f12">${UI.esc(p.manager || '--')}</td></tr>`, '暂无关联项目')}
      ${block(`服务工单（${tickets.length}）`, tickets, t => `<tr class="crm-related-row" data-nav="/service/tickets?focus=${t.id}">
        <td class="cell-title-link">${UI.esc(t.title)}</td><td>${UI.tag(t.status, t.status === '已关闭' ? 'green' : 'blue')}</td><td>${UI.tag(t.priority, t.priority === '高' ? 'red' : 'gray')}</td><td class="text-3 f12">${d10(t.createdAt)}</td></tr>`, '暂无服务工单')}
    </div>`;
  }
  return flowPanelHTML(c, '该客户尚未发起客户报备流程，可在「客户 360」中发起报备');
}

function openCustomerDrawer(id, ctx, afterChange) {
  let record = Biz.get('customers', id);
  if (!record) return UI.toast('客户不存在', 'error');
  let activeTab = 'overview';
  const tabs = [
    { key: 'overview', label: '客户 360' },
    { key: 'contacts', label: '联系人' },
    { key: 'follow', label: '跟进记录' },
    { key: 'related', label: '关联业务' },
    { key: 'flow', label: '报备审批' }
  ];
  const dr = UI.drawer({
    title: `<div class="row-gap">${UI.esc(record.name)}${UI.tag(record.level + ' 类客户', levelTone(record.level))}${reportTag(record)}</div>`,
    width: 780,
    body: `<div class="cf-detail-tabs">${tabs.map((t, i) => `<span class="cf-dtab ${i === 0 ? 'active' : ''}" data-dtab="${t.key}">${t.label}${t.key === 'contacts' ? `<span class="tab-count">${(record.contacts || []).length}</span>` : t.key === 'follow' ? `<span class="tab-count">${(record.followUps || []).length}</span>` : ''}</span>`).join('')}</div>
      <div id="crmDrawerBody"></div>`,
    onMount(el, close) {
      const body = el.querySelector('#crmDrawerBody');
      const repaint = () => {
        record = Biz.get('customers', id) || record;
        body.innerHTML = tabHTML(record, activeTab);
        bindBody();
        afterChange && afterChange();
      };
      const bindBody = () => {
        bindFlowPanel(body, record, repaint);
        body.querySelectorAll('[data-open]').forEach(x => x.addEventListener('click', () => navigate('/crm/customers?focus=' + x.dataset.open)));
        body.querySelectorAll('[data-nav]').forEach(tr => tr.addEventListener('click', () => navigate(tr.dataset.nav)));
        body.querySelectorAll('[data-dact]').forEach(btn => btn.addEventListener('click', () => {
          const act = btn.dataset.dact;
          if (act === 'edit') return editCustomer(record, ctx, repaint);
          if (act === 'transfer') return transferCustomer(record, ctx, repaint);
          if (act === 'delete') return deleteCustomer(record, ctx, close, afterChange);
          if (act === 'startReport') return reportCustomer(record, ctx, repaint);
          if (act === 'addContact') return addContact(record, repaint);
          if (act === 'delContact') return removeContact(record, btn.dataset.cid, repaint);
          if (act === 'addFollow') return addFollow(record, ctx, repaint);
        }));
      };
      el.querySelectorAll('[data-dtab]').forEach(tab => tab.addEventListener('click', () => {
        el.querySelectorAll('[data-dtab]').forEach(x => x.classList.remove('active'));
        tab.classList.add('active');
        activeTab = tab.dataset.dtab;
        record = Biz.get('customers', id) || record;
        body.innerHTML = tabHTML(record, activeTab);
        bindBody();
      }));
      repaint();
    }
  });
  return dr;
}

/* ---------------- 表单与动作 ---------------- */
const createFields = [
  { key: 'name', label: '客户名称', required: true, placeholder: '请输入客户全称', span: 2 },
  { key: 'short', label: '客户简称', placeholder: '如：中建三局' },
  { key: 'industry', label: '所属行业', type: 'select', options: selOpts(['建筑工程', '钢结构工程', '安装工程', '装饰装修', '建筑材料', '交通工程', '房地产', '投资运营']) },
  { key: 'level', label: '客户等级', type: 'select', options: selOpts(LEVELS), defaultValue: 'B', required: true },
  { key: 'status', label: '客户状态', type: 'select', options: selOpts(['潜在客户', '跟进中', '合作中']), defaultValue: '潜在客户' },
  { key: 'manager', label: '客户经理', type: 'user', required: true },
  { key: 'contact', label: '联系人', required: true },
  { key: 'phone', label: '联系电话' },
  { key: 'source', label: '客户来源', type: 'select', options: selOpts(SOURCES), defaultValue: '主动来电' },
  { key: 'address', label: '注册地址', span: 2, placeholder: '请输入客户注册地址' }
];

function guardName(name, excludeId) {
  const dup = Biz.all('customers').find(c => c.name === name && c.id !== excludeId);
  if (dup) throw new Error('客户「' + name + '」已存在（' + dup.id.toUpperCase() + '），请勿重复创建');
}

function createCustomer(ctx) {
  openForm({
    title: '新增客户', fields: createFields, ctx, submitText: '创建客户',
    onSubmit(data) {
      guardName(data.name);
      const rec = Biz.create('customers', {
        ...data, short: data.short || data.name.slice(0, 8), owner: data.manager,
        contacts: [{ id: 'ct_' + Date.now(), name: data.contact, title: '联系人', phone: data.phone || '--', email: '--', primary: true }],
        followUps: [], tags: [data.industry, '新建客户'], health: 60, lastFollowAt: new Date().toISOString().slice(0, 10),
        reportStatus: '已生效'
      });
      Biz.audit('客户', `新增客户：${rec.name}`);
      Biz.notify({ type: '客户', title: `新增客户：${rec.name}`, detail: `客户经理 ${rec.manager}`, link: '/crm/customers' });
      UI.toast('客户创建成功');
      document.querySelectorAll('.modal-mask').forEach((m, i, arr) => { if (i === arr.length - 1) m.remove(); });
      refreshPage();
      openCustomerDrawer(rec.id, ctx, refreshPage);
    }
  });
}

function editCustomer(record, ctx, onDone) {
  openForm({
    title: '编辑客户资料', fields: createFields, values: record, ctx, submitText: '保存',
    onSubmit(data) {
      guardName(data.name, record.id);
      Biz.update('customers', record.id, { ...data, owner: data.manager });
      Biz.audit('客户', `更新客户资料：${data.name}`);
      UI.toast('客户资料已保存');
      document.querySelectorAll('.modal-mask').forEach((m, i, arr) => { if (i === arr.length - 1) m.remove(); });
      onDone && onDone();
    }
  });
}

function transferCustomer(record, ctx, onDone) {
  openForm({
    title: '客户转移', ctx, submitText: '确认转移',
    fields: [
      { key: 'manager', label: '新客户经理', type: 'user', required: true },
      { key: 'reason', label: '转移原因', type: 'textarea', required: true, span: 2, placeholder: '请说明客户转移原因' }
    ],
    values: { manager: record.manager },
    onSubmit(data) {
      if (data.manager === record.manager) throw new Error('新客户经理与原客户经理相同，无需转移');
      Biz.update('customers', record.id, { manager: data.manager, owner: data.manager });
      Biz.notify({ type: '客户', title: `客户转移：${record.name}`, detail: `${record.manager} → ${data.manager}（${data.reason}）`, link: '/crm/customers', to: data.manager });
      Biz.audit('客户', `客户 ${record.name} 由 ${record.manager} 转移给 ${data.manager}`);
      UI.toast('客户已完成转移');
      document.querySelectorAll('.modal-mask').forEach((m, i, arr) => { if (i === arr.length - 1) m.remove(); });
      onDone && onDone();
    }
  });
}

function deleteCustomer(record, ctx, close, afterChange) {
  if (!Biz.can('*') && record.manager !== Biz.currentUser().name) { UI.toast('无删除权限：仅管理员或客户经理可删除客户', 'error'); return; }
  const opps = Biz.all('opportunities').filter(o => o.customerId === record.id).length;
  const contracts = Biz.all('contracts').filter(x => x.customerId === record.id).length;
  UI.confirm({
    title: '删除客户', danger: true, okText: '确认删除',
    text: `确认删除客户「${record.name}」？该客户当前关联 ${opps} 个商机、${contracts} 份合同，删除后不可恢复。`,
    onOk() {
      Biz.remove('customers', record.id);
      close && close();
      UI.toast('客户已删除');
      refreshPage();
      afterChange && afterChange();
    }
  });
}

function reportCustomer(record, ctx, onDone) {
  if (record.reportStatus === '审批中') { UI.toast('该客户报备正在审批中，请勿重复提交', 'warn'); return; }
  const fields = [
    { key: 'name', label: '客户名称', required: true, defaultValue: record.name, span: 2 },
    { key: 'industry', label: '所属行业', type: 'select', options: selOpts(['建筑工程', '钢结构工程', '安装工程', '装饰装修', '建筑材料', '交通工程', '房地产', '投资运营']), defaultValue: record.industry },
    { key: 'level', label: '客户等级', type: 'select', options: selOpts(LEVELS), defaultValue: record.level || 'B', required: true },
    { key: 'manager', label: '客户经理', type: 'user', required: true, defaultValue: record.manager },
    { key: 'contact', label: '联系人', required: true, defaultValue: record.contact },
    { key: 'phone', label: '联系电话', defaultValue: record.phone },
    { key: 'source', label: '客户来源', type: 'select', options: selOpts(SOURCES), defaultValue: '客户报备' },
    { key: 'estimate', label: '预计商机金额（元）', type: 'money', defaultValue: 1000000 },
    { key: 'remark', label: '报备说明', type: 'textarea', span: 2, defaultValue: '客户有明确数字化平台建设需求，申请纳入客户主数据并分配客户经理跟进。' }
  ];
  openForm({
    title: '客户报备申请', fields, ctx, submitText: '提交报备审批',
    onSubmit(data) {
      const patch = {
        name: data.name, industry: data.industry, level: data.level, manager: data.manager, owner: data.manager,
        contact: data.contact, phone: data.phone, source: data.source,
        status: '报备待审', reportStatus: '审批中', short: data.name.slice(0, 8)
      };
      Biz.update('customers', record.id, patch);
      const fresh = Biz.get('customers', record.id);
      const inst = startRecordFlow('f001', 'customers', fresh, {
        title: `客户报备：${data.name}（客户经理：${data.manager}）`,
        amount: Number(data.estimate) || 0,
        form: { customerName: data.name, industry: data.industry, level: data.level, manager: data.manager, contact: data.contact, phone: data.phone, source: data.source, remark: data.remark }
      });
      UI.toast(`客户报备已提交，流程 ${inst.code} 进入市场审批`);
      document.querySelectorAll('.modal-mask').forEach((m, i, arr) => { if (i === arr.length - 1) m.remove(); });
      onDone && onDone();
    }
  });
}

function addContact(record, onDone) {
  openForm({
    title: '新增联系人', submitText: '保存联系人',
    fields: [
      { key: 'name', label: '姓名', required: true },
      { key: 'title', label: '职务' },
      { key: 'phone', label: '电话' },
      { key: 'email', label: '邮箱' },
      { key: 'primary', label: '设为主联系人', type: 'select', options: [{ value: '是', label: '是' }, { value: '否', label: '否' }], defaultValue: '否' }
    ],
    onSubmit(data) {
      const contacts = (record.contacts || []).slice();
      if (data.primary === '是') contacts.forEach(c => { c.primary = false; });
      contacts.push({ id: 'ct_' + Date.now(), name: data.name, title: data.title || '联系人', phone: data.phone || '--', email: data.email || '--', primary: data.primary === '是' });
      Biz.update('customers', record.id, { contacts });
      Biz.audit('客户', `新增联系人 ${data.name}（${record.name}）`);
      UI.toast('联系人已添加');
      document.querySelectorAll('.modal-mask').forEach((m, i, arr) => { if (i === arr.length - 1) m.remove(); });
      onDone && onDone();
    }
  });
}

function removeContact(record, contactId, onDone) {
  const ct = (record.contacts || []).find(x => x.id === contactId);
  if (!ct) return;
  UI.confirm({
    title: '删除联系人', danger: true, text: `确认删除联系人「${ct.name}」？`,
    onOk() {
      Biz.update('customers', record.id, { contacts: (record.contacts || []).filter(x => x.id !== contactId) });
      Biz.audit('客户', `删除联系人 ${ct.name}（${record.name}）`);
      UI.toast('联系人已删除');
      onDone && onDone();
    }
  });
}

function addFollow(record, ctx, onDone) {
  openForm({
    title: '新增客户跟进', submitText: '保存跟进记录',
    fields: [
      { key: 'type', label: '跟进方式', type: 'select', options: selOpts(['电话联系', '上门拜访', '线上会议', '方案汇报', '商务谈判']), required: true },
      { key: 'content', label: '跟进内容', type: 'textarea', required: true, span: 2, placeholder: '请填写本次沟通结论与下一步计划' }
    ],
    onSubmit(data) {
      Biz.addFollowUp(record.id, { type: data.type, content: data.content });
      Biz.audit('客户', `客户跟进：${record.name} · ${data.type}`);
      UI.toast('跟进记录已保存，客户最近联系时间已更新');
      document.querySelectorAll('.modal-mask').forEach((m, i, arr) => { if (i === arr.length - 1) m.remove(); });
      onDone && onDone();
    }
  });
}

function createCustomerReport(ctx) {
  const fields = [
    { key: 'name', label: '客户名称', required: true, placeholder: '请输入待报备客户全称', span: 2 },
    { key: 'industry', label: '所属行业', type: 'select', options: selOpts(['建筑工程', '钢结构工程', '安装工程', '装饰装修', '建筑材料', '交通工程', '房地产', '投资运营']), defaultValue: '建筑工程' },
    { key: 'level', label: '客户等级', type: 'select', options: selOpts(LEVELS), defaultValue: 'B', required: true },
    { key: 'manager', label: '客户经理', type: 'user', required: true },
    { key: 'contact', label: '联系人', required: true },
    { key: 'phone', label: '联系电话', placeholder: '如 021-88886666' },
    { key: 'source', label: '客户来源', type: 'select', options: selOpts(SOURCES), defaultValue: '客户报备' },
    { key: 'estimate', label: '预计商机金额（元）', type: 'money', defaultValue: 1000000 },
    { key: 'remark', label: '报备说明', type: 'textarea', span: 2, defaultValue: '客户有明确数字化平台建设需求，申请纳入客户主数据并分配客户经理跟进。' }
  ];
  openForm({
    title: '客户报备申请', fields, ctx, submitText: '提交报备审批',
    onSubmit(data) {
      const dup = Biz.all('customers').find(c => c.name === data.name);
      if (dup && dup.reportStatus === '已生效') throw new Error(`客户「${data.name}」已建档（${dup.id.toUpperCase()}），请直接关联，无需重复报备`);
      let record = dup;
      if (dup) {
        Biz.update('customers', dup.id, {
          manager: data.manager, owner: data.manager, contact: data.contact, phone: data.phone,
          status: '报备待审', reportStatus: '审批中'
        });
        record = Biz.get('customers', dup.id);
      } else {
        record = Biz.create('customers', {
          name: data.name, short: data.name.slice(0, 8), industry: data.industry, level: data.level,
          status: '报备待审', reportStatus: '审批中', manager: data.manager, owner: data.manager,
          contact: data.contact, phone: data.phone || '--', email: data.email || '--',
          source: data.source, address: '待补充', health: 60, contacts: [], followUps: [], tags: ['报备客户', data.industry]
        });
      }
      const inst = startRecordFlow('f001', 'customers', record, {
        title: `客户报备：${data.name}（客户经理：${data.manager}）`,
        amount: Number(data.estimate) || 0,
        form: { customerName: data.name, industry: data.industry, level: data.level, manager: data.manager, contact: data.contact, phone: data.phone, source: data.source, remark: data.remark }
      });
      UI.toast(`客户报备已提交，流程 ${inst.code} 进入市场审批`);
      document.querySelectorAll('.modal-mask').forEach((m, i, arr) => { if (i === arr.length - 1) m.remove(); });
      state.q = data.name;
      state.page = 1;
      refreshPage();
    }
  });
}

/* ---------------- 页面刷新 ---------------- */
function refreshPage() {
  const root = document.querySelector('.crm-page');
  if (!root) return;
  const statBox = root.querySelector('[data-cfstats]');
  if (statBox) statBox.innerHTML = statsHTML();
  const tableBox = root.querySelector('#crmTable');
  if (tableBox) { tableBox.innerHTML = tableHTML(); bindTable(); }
}

function bindTable() {
  const box = document.querySelector('#crmTable');
  if (!box) return;
  box.querySelectorAll('tr[data-row-key]').forEach(tr => tr.addEventListener('click', (e) => {
    if (e.target.closest('button')) return;
    openCustomerDrawer(tr.dataset.rowKey, window.__crmCtx || {}, refreshPage);
  }));
  box.querySelectorAll('[data-act]').forEach(btn => btn.addEventListener('click', (e) => {
    e.stopPropagation();
    const id = btn.dataset.id;
    const act = btn.dataset.act;
    const rec = Biz.get('customers', id);
    if (!rec) return;
    const ctx = window.__crmCtx || {};
    if (act === 'detail') return openCustomerDrawer(id, ctx, refreshPage);
    if (act === 'follow') return addFollow(rec, ctx, refreshPage);
    if (act === 'edit') return editCustomer(rec, ctx, refreshPage);
  }));
  box.querySelectorAll('.pager .pg').forEach(pg => pg.addEventListener('click', () => {
    if (pg.classList.contains('disabled') || pg.classList.contains('active')) return;
    const p = Number(pg.dataset.page);
    if (p > 0) { state.page = p; refreshPage(); }
  }));
}

function exportCSV() {
  const { rows } = Biz.list('customers', { q: state.q, filters: buildFilters(), pageSize: 99999 });
  const csv = Biz.toCSV('customers', rows);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = '客户中心_' + new Date().toISOString().slice(0, 10) + '.csv';
  a.click();
  Biz.audit('导出', `导出客户中心 ${rows.length} 条`);
  UI.toast(`已导出 ${rows.length} 条客户数据`);
}

function buildFilters() {
  const f = {};
  if (state.level) f.level = state.level;
  if (state.status) f.status = state.status;
  if (state.manager) f.manager = state.manager;
  return f;
}

/* ---------------- 页面 ---------------- */
export default {
  render(ctx) {
    if (!Biz.can('crm')) {
      return `<div class="page"><div class="empty-state" style="padding:80px 0"><div class="empty-icon">${icon('lock', 30)}</div><div class="empty-title">暂无访问权限</div><div class="empty-desc">当前角色（${UI.esc(Biz.currentUser().role)}）未开通客户中心权限</div></div></div>`;
    }
    window.__crmCtx = ctx;
    return `<div class="page crm-page">
      <div class="page-head">
        <div><div class="page-title">客户中心</div><div class="page-desc">客户主数据 · 联系人 · 跟进记录 · 客户 360 · 客户报备审批</div></div>
        <div class="spacer"></div>
        <button class="btn" data-hact="report">${icon('file-pen-line', 14)} 客户报备</button>
        <button class="btn" data-hact="export">${icon('download', 14)} 导出</button>
        <button class="btn btn-primary" data-hact="create">${icon('plus', 14)} 新增客户</button>
      </div>
      <div data-cfstats>${statsHTML()}</div>
      <section class="card cf-filter-card"><div class="filter-bar">
        <div class="search-box">${icon('search', 14)}<input data-q placeholder="搜索客户名称 / 客户经理" value="${UI.esc(state.q)}"></div>
        <select class="select" data-f="level" style="width:140px"><option value="">客户等级</option>${LEVELS.map(l => `<option value="${l}" ${state.level === l ? 'selected' : ''}>${l} 类客户</option>`).join('')}</select>
        <select class="select" data-f="status" style="width:140px"><option value="">客户状态</option>${STATUSES.map(s => `<option value="${s}" ${state.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
        <select class="select" data-f="manager" style="width:150px"><option value="">客户经理</option>${Biz.userOptions().map(u => `<option value="${u}" ${state.manager === u ? 'selected' : ''}>${u}</option>`).join('')}</select>
        <button class="btn btn-sm" data-hact="reset">${icon('refresh-cw', 13)} 重置</button>
      </div></section>
      <div id="crmTable">${tableHTML()}</div>
    </div>`;
  },

  mount(ctx) {
    if (!Biz.can('crm')) return;
    window.__crmCtx = ctx;
    const root = document.querySelector('.crm-page');
    bindTable();
    root.querySelectorAll('[data-f]').forEach(sel => sel.addEventListener('change', () => {
      state[sel.dataset.f] = sel.value;
      state.page = 1;
      refreshPage();
    }));
    const q = root.querySelector('[data-q]');
    if (q) {
      let timer = null;
      q.addEventListener('input', () => {
        clearTimeout(timer);
        timer = setTimeout(() => { state.q = q.value.trim(); state.page = 1; refreshPage(); }, 220);
      });
    }
    root.querySelectorAll('[data-hact]').forEach(btn => btn.addEventListener('click', () => {
      const act = btn.dataset.hact;
      if (act === 'create') return createCustomer(ctx);
      if (act === 'export') return exportCSV();
      if (act === 'reset') {
        state.q = ''; state.level = ''; state.status = ''; state.manager = ''; state.page = 1;
        root.querySelector('[data-q]').value = '';
        root.querySelectorAll('[data-f]').forEach(s => { s.value = ''; });
        refreshPage();
        return;
      }
      if (act === 'report') return createCustomerReport(ctx);
    }));
    // 深链：?focus=客户ID
    const focus = ctx.query && ctx.query.focus;
    if (focus) setTimeout(() => openCustomerDrawer(focus, ctx, refreshPage), 60);
  },

  manualTabs: true
};
