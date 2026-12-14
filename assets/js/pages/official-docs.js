/* ============================================================
   中建数智平台 · 公文管理（收文 / 发文 / 签报 / 印章 / 证照 / 公告）
   —— 业务中台 Biz 实时数据 + 真实流程办理（f090/f091/f092/f093/f094/f095）
   ============================================================ */
import { icon } from '../core/icons.js';
import * as UI from '../core/ui.js';
import { Biz } from '../core/biz.js';
import { navigate } from '../core/router.js';
import { openForm } from '../core/crud.js';

const PAGE_SIZE = 10;
const TABS = [
  { key: 'receive', label: '收文办理', icon: 'inbox', kind: 'doc' },
  { key: 'send', label: '发文办理', icon: 'send', kind: 'doc' },
  { key: 'sign', label: '签报办理', icon: 'file-pen-line', kind: 'doc' },
  { key: 'seal', label: '印章使用', icon: 'stamp', kind: 'seal' },
  { key: 'cert', label: '证照借用', icon: 'id-card', kind: 'cert' },
  { key: 'notice', label: '公告发布', icon: 'megaphone', kind: 'notice' }
];
const DOC_TYPES = { receive: ['收文', '通知'], send: ['发文'], sign: ['签报'] };
const FLOW_BY_TAB = { receive: 'f093', send: 'f094', sign: 'f095' };
const FLOW_NAME = { f090: '公告发布申请', f091: '印章使用申请', f092: '档案借阅申请', f093: '收文办理', f094: '发文办理', f095: '签报办理' };
const DOC_STATUS = { '待签收': 'orange', '办理中': 'blue', '已办结': 'green', '已归档': 'gray', '已退回': 'red', '已撤回': 'gray' };
const SEAL_STATUS = { '待审批': 'orange', '审批中': 'blue', '待用印': 'orange', '已用印': 'green', '已驳回': 'red', '已归还': 'gray' };
const ANN_STATUS = { '已发布': 'green', '待审核': 'orange', '已驳回': 'red', '草稿': 'gray' };
const ARCH_STATUS = { '已归档': 'green', '待归档': 'orange', '借阅中': 'blue', '审批中': 'blue' };
const URGENCY_TYPE = { '普通': 'gray', '加急': 'orange', '特急': 'red' };
const SECRET_TYPE = { '公开': 'green', '内部': 'blue', '秘密': 'red' };

/* ---------------- 工具 ---------------- */
const esc = UI.esc;
const me = () => Biz.currentUser().name;
const asDate = (v) => (v instanceof Date ? v : new Date(v));
const fmtD = (v) => (v ? UI.fmtDate(asDate(v), 'YYYY-MM-DD') : '--');
const fmtDT = (v) => (v ? UI.fmtDate(asDate(v), 'YYYY-MM-DD HH:mm') : '--');
const today = () => UI.fmtDate(new Date(), 'YYYY-MM-DD');
const docs = () => Biz.all('officialDocs').slice();
const seals = () => Biz.all('seals').slice();
const anns = () => Biz.all('announcements').slice();
const archives = () => Biz.all('archives').slice();
const tag = (text, type) => UI.tag(text, type || 'gray', true);
const statusTag = (status, map) => tag(status, map[status] || 'gray');
const docTab = (key) => TABS.find(t => t.key === key) || TABS[0];
const findInstance = (record) => (record && record.instanceId ? Biz.instance(record.instanceId) : null);
const isRunning = (record) => { const inst = findInstance(record); return !!(inst && inst.status === 'running'); };

/* ---------------- 数据行 ---------------- */
function tabRows(state) {
  const kw = String(state.q || '').trim().toLowerCase();
  const filterKw = (row, fields) => !kw || fields.join(' ').toLowerCase().includes(kw);
  if (['receive', 'send', 'sign'].includes(state.tab)) {
    const types = DOC_TYPES[state.tab];
    let rows = docs().filter(d => types.includes(d.type));
    if (state.status !== '全部') rows = rows.filter(d => d.status === state.status);
    if (state.urgency !== '全部') rows = rows.filter(d => d.urgency === state.urgency);
    if (kw) rows = rows.filter(d => filterKw(d, [d.title, d.code, d.from, d.handler, d.dept, d.remark]));
    return rows;
  }
  if (state.tab === 'seal') {
    let rows = seals();
    if (state.status !== '全部') rows = rows.filter(s => s.status === state.status);
    if (kw) rows = rows.filter(s => filterKw(s, [s.title, s.sealType, s.applicant, s.reason, s.dept]));
    return rows;
  }
  if (state.tab === 'cert') {
    let rows = archives().filter(a => a.category === '证照档案');
    if (state.status !== '全部') rows = rows.filter(a => a.status === state.status);
    if (kw) rows = rows.filter(a => filterKw(a, [a.title, a.code, a.keeper, a.location]));
    return rows;
  }
  let rows = anns();
  if (state.status !== '全部') rows = rows.filter(n => n.status === state.status);
  if (kw) rows = rows.filter(n => filterKw(n, [n.title, n.type, n.publisher, n.content]));
  return rows;
}

function tabCount(key) {
  if (['receive', 'send', 'sign'].includes(key)) return docs().filter(d => DOC_TYPES[key].includes(d.type)).length;
  if (key === 'seal') return seals().length;
  if (key === 'cert') return archives().filter(a => a.category === '证照档案').length;
  return anns().length;
}
function tabCounts() {
  return TABS.map(t => {
    let count = tabCount(t.key);
    if (['receive', 'send', 'sign'].includes(t.key)) count = docs().filter(d => DOC_TYPES[t.key].includes(d.type) && d.status !== '已归档').length;
    if (t.key === 'seal') count = seals().filter(s => ['待审批', '审批中', '待用印'].includes(s.status)).length;
    if (t.key === 'notice') count = anns().filter(n => n.status !== '已发布').length;
    return count;
  });
}

/* ---------------- KPI ---------------- */
function kpisHTML() {
  const pendingDoc = docs().filter(d => ['待签收', '办理中'].includes(d.status)).length;
  const doneDoc = docs().filter(d => d.status === '已办结').length;
  const archived = docs().filter(d => d.status === '已归档').length;
  const sealActive = seals().filter(s => ['待审批', '审批中', '待用印'].includes(s.status)).length;
  const usedSeal = seals().filter(s => s.status === '已用印').length;
  const published = anns().filter(n => n.status === '已发布').length;
  const cards = [
    { label: '待办公文', value: pendingDoc, unit: '件', icon: 'inbox', color: 'blue', sub: `待签收 / 办理中 · 今日到期 ${docs().filter(d => d.dueDate === today() && d.status !== '已归档').length} 件` },
    { label: '已办结', value: doneDoc, unit: '件', icon: 'check-circle', color: 'green', sub: `可归档公文 ${doneDoc} 件` },
    { label: '已归档', value: archived, unit: '件', icon: 'archive', color: 'gray', sub: `公文归档率 ${docs().length ? Math.round(archived / docs().length * 100) : 0}%` },
    { label: '用印办理', value: sealActive, unit: '项', icon: 'stamp', color: 'orange', sub: `累计用印 ${usedSeal} 项 · 用印记录 ${seals().reduce((s, x) => s + (x.copies || 1), 0)} 份` },
    { label: '公告发布', value: published, unit: '条', icon: 'megaphone', color: 'cyan', sub: `待审核 ${anns().filter(n => n.status === '待审核').length} 条 · 置顶 ${anns().filter(n => n.top).length} 条` }
  ];
  return `<div class="cf-stats docs-kpis">${cards.map(c => `<div class="cf-stat docs-kpi ${c.color}">
    <div class="cf-stat-label">${icon(c.icon, 14)} ${c.label}</div>
    <div class="cf-stat-value">${c.value}<span>${c.unit}</span></div>
    <div class="cf-stat-sub">${c.sub}</div>
  </div>`).join('')}</div>`;
}

/* ---------------- 工具栏 / 表格 ---------------- */
function toolbarHTML(state) {
  const statusOptions = state.tab === 'seal' ? Object.keys(SEAL_STATUS)
    : state.tab === 'notice' ? Object.keys(ANN_STATUS)
      : state.tab === 'cert' ? Object.keys(ARCH_STATUS)
        : Object.keys(DOC_STATUS);
  const isDoc = ['receive', 'send', 'sign'].includes(state.tab);
  return `<div class="docs-toolbar">
    <div class="filter-bar">
      <div class="search-box docs-search">${icon('search', 14)}<input data-doc-q placeholder="${state.tab === 'notice' ? '搜索公告标题 / 发布部门' : state.tab === 'seal' ? '搜索用印事项 / 申请人' : '搜索文号 / 标题 / 来文单位'}" value="${esc(state.q)}"></div>
      <select class="select" data-doc-filter="status" style="width:136px">
        <option value="全部">全部状态</option>
        ${statusOptions.map(s => `<option value="${esc(s)}" ${state.status === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}
      </select>
      ${isDoc ? `<select class="select" data-doc-filter="urgency" style="width:130px">
        <option value="全部">全部紧急程度</option>
        ${Object.keys(URGENCY_TYPE).map(s => `<option value="${esc(s)}" ${state.urgency === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}
      </select>` : ''}
      <button class="btn btn-sm" data-doc-act="reset">${icon('refresh-cw', 13)} 重置</button>
    </div>
    <div class="docs-toolbar-actions">
      <button class="btn btn-sm" data-doc-act="export">${icon('download', 14)} 导出</button>
      <button class="btn btn-primary btn-sm" data-doc-act="create">${icon('plus', 14)} ${state.tab === 'receive' ? '登记收文' : state.tab === 'send' ? '拟制发文' : state.tab === 'sign' ? '发起签报' : state.tab === 'seal' ? '用印申请' : state.tab === 'cert' ? '证照登记' : '发布公告'}</button>
    </div>
  </div>`;
}

function docTable(state, pageData, config) {
  const rows = pageData.rows.map(d => {
    const inst = findInstance(d);
    const flowRunning = inst && inst.status === 'running';
    return `<tr data-doc-id="${esc(d.id)}" data-doc-kind="doc">
      <td class="mono text-2" style="width:132px">${esc(d.code)}</td>
      <td><div class="docs-title">${esc(d.title)}${d.urgency !== '普通' ? `<span class="tag tag-${URGENCY_TYPE[d.urgency] || 'gray'}" style="margin-left:6px">${esc(d.urgency)}</span>` : ''}</div>
        <div class="docs-sub">${esc(d.from || '--')} · 主办：${esc(d.dept || '--')} · 办理人：${esc(d.handler || '--')}</div></td>
      <td style="width:88px">${tag(d.secret || '公开', SECRET_TYPE[d.secret] || 'blue')}</td>
      <td style="width:110px" class="mono text-2">${fmtD(d.receiveDate)}</td>
      <td style="width:120px" class="mono ${d.dueDate && d.dueDate < today() && d.status !== '已归档' && d.status !== '已办结' ? 'text-red' : 'text-2'}">${fmtD(d.dueDate)}</td>
      <td style="width:104px">${statusTag(d.status, DOC_STATUS)}</td>
      <td style="width:88px" class="text-2">${d.attachmentsList ? d.attachmentsList.length : 0} 个</td>
      <td style="width:186px" class="docs-ops">
        ${flowRunning ? `<button class="btn btn-ghost btn-xs" data-doc-act="view-flow" data-id="${esc(d.id)}">${icon('activity', 12)} 办理中</button>` : ''}
        ${d.status === '已办结' ? `<button class="btn btn-primary btn-xs" data-doc-act="archive" data-id="${esc(d.id)}">${icon('archive', 12)} 归档</button>` : ''}
        ${['待签收', '办理中', '已退回'].includes(d.status) && !flowRunning ? `<button class="btn btn-primary btn-xs" data-doc-act="start-flow" data-id="${esc(d.id)}">${icon('send', 12)} 发起办理</button>` : ''}
        <button class="btn btn-ghost btn-xs" data-doc-act="detail" data-id="${esc(d.id)}">${icon('eye', 12)} 详情</button>
      </td>
    </tr>`;
  }).join('');
  return `<div class="table-wrap"><table class="data-table docs-table">
    <thead><tr><th>文号</th><th>公文标题 / 来文单位</th><th>密级</th><th>收文日期</th><th>办理期限</th><th>状态</th><th>附件</th><th>操作</th></tr></thead>
    <tbody>${pageData.rows.length ? rows : `<tr><td colspan="8">${UI.empty('暂无公文数据', '可点击右上角登记收文 / 拟制发文，或发起办理流程', 'file-text')}</td></tr>`}</tbody>
  </table></div>`;
}

function sealTable(pageData) {
  const rows = pageData.rows.map(s => {
    const inst = findInstance(s);
    const flowRunning = inst && inst.status === 'running';
    return `<tr data-doc-id="${esc(s.id)}" data-doc-kind="seal">
      <td><div class="docs-title">${esc(s.title)}</div><div class="docs-sub">${esc(s.reason || '--')} · ${esc(s.dept || '行政服务部')}</div></td>
      <td style="width:120px">${tag(s.sealType || '印章', 'purple')}</td>
      <td style="width:96px">${UI.avatar(s.applicant || '--', 'sm')} ${esc(s.applicant || '--')}</td>
      <td style="width:70px" class="cell-center">${s.copies || 1} 份</td>
      <td style="width:110px" class="mono text-2">${fmtD(s.date)}</td>
      <td style="width:104px">${statusTag(s.status, SEAL_STATUS)}</td>
      <td style="width:206px" class="docs-ops">
        ${flowRunning ? `<button class="btn btn-ghost btn-xs" data-doc-act="view-flow" data-id="${esc(s.id)}">${icon('activity', 12)} 审批中</button>` : ''}
        ${s.status === '待用印' && !flowRunning ? `<button class="btn btn-primary btn-xs" data-doc-act="seal-done" data-id="${esc(s.id)}">${icon('stamp', 12)} 登记用印</button>` : ''}
        ${['待审批', '待用印'].includes(s.status) && !flowRunning ? `<button class="btn btn-primary btn-xs" data-doc-act="start-seal" data-id="${esc(s.id)}">${icon('git-branch', 12)} 发起审批</button>` : ''}
        <button class="btn btn-ghost btn-xs" data-doc-act="detail" data-id="${esc(s.id)}">${icon('eye', 12)} 详情</button>
      </td>
    </tr>`;
  }).join('');
  return `<div class="table-wrap"><table class="data-table docs-table">
    <thead><tr><th>用印事项 / 事由</th><th>印章类型</th><th>申请人</th><th class="cell-center">份数</th><th>申请日期</th><th>状态</th><th>操作</th></tr></thead>
    <tbody>${pageData.rows.length ? rows : `<tr><td colspan="7">${UI.empty('暂无印章使用记录', '点击「用印申请」登记新的用印事项', 'stamp')}</td></tr>`}</tbody>
  </table></div>`;
}

function certTable(pageData) {
  const rows = pageData.rows.map(a => {
    const inst = findInstance(a);
    const flowRunning = inst && inst.status === 'running';
    return `<tr data-doc-id="${esc(a.id)}" data-doc-kind="cert">
      <td class="mono text-2" style="width:132px">${esc(a.code)}</td>
      <td><div class="docs-title">${esc(a.title)}</div><div class="docs-sub">保管人：${esc(a.keeper || '--')} · 存放位置：${esc(a.location || '--')}</div></td>
      <td style="width:88px">${tag(a.category || '证照', 'gold')}</td>
      <td style="width:96px">${tag(a.retention || '--', 'gray')}</td>
      <td style="width:96px">${statusTag(a.status, ARCH_STATUS)}</td>
      <td style="width:76px" class="cell-money">${a.downloads || 0}</td>
      <td style="width:196px" class="docs-ops">
        ${flowRunning ? `<button class="btn btn-ghost btn-xs" data-doc-act="view-flow" data-id="${esc(a.id)}">${icon('activity', 12)} 审批中</button>` : ''}
        ${a.status !== '借阅中' && !flowRunning ? `<button class="btn btn-primary btn-xs" data-doc-act="borrow" data-id="${esc(a.id)}">${icon('library', 12)} 借用申请</button>` : ''}
        ${a.status === '借阅中' ? `<button class="btn btn-sm btn-ghost btn-xs" data-doc-act="borrow-records" data-id="${esc(a.id)}">借阅中</button>` : ''}
        <button class="btn btn-ghost btn-xs" data-doc-act="detail" data-id="${esc(a.id)}">${icon('eye', 12)} 详情</button>
      </td>
    </tr>`;
  }).join('');
  return `<div class="table-wrap"><table class="data-table docs-table">
    <thead><tr><th>证照编号</th><th>证照名称 / 保管信息</th><th>分类</th><th>保管期限</th><th>状态</th><th class="cell-money">下载</th><th>操作</th></tr></thead>
    <tbody>${pageData.rows.length ? rows : `<tr><td colspan="7">${UI.empty('暂无证照档案', '可在档案管理中维护证照档案，或点击右上角证照登记', 'id-card')}</td></tr>`}</tbody>
  </table></div>`;
}

function annTable(pageData) {
  const rows = pageData.rows.map(n => {
    const inst = findInstance(n);
    const flowRunning = inst && inst.status === 'running';
    return `<tr data-doc-id="${esc(n.id)}" data-doc-kind="notice">
      <td><div class="docs-title">${n.top ? '<span class="tag tag-red" style="margin-right:6px">置顶</span>' : ''}${esc(n.title)}</div>
        <div class="docs-sub">${esc(n.type || '通知')} · ${esc(n.publisher || '--')} · 浏览 ${UI.fmtNum(n.views || 0)}</div></td>
      <td style="width:88px">${tag(n.type || '通知', 'blue')}</td>
      <td style="width:120px" class="mono text-2">${fmtD(n.publishDate)}</td>
      <td style="width:104px">${statusTag(n.status, ANN_STATUS)}</td>
      <td style="width:150px" class="docs-ops">
        ${flowRunning ? `<button class="btn btn-ghost btn-xs" data-doc-act="view-flow" data-id="${esc(n.id)}">${icon('activity', 12)} 审核中</button>` : ''}
        ${n.status === '待审核' && !flowRunning ? `<button class="btn btn-primary btn-xs" data-doc-act="approve-ann" data-id="${esc(n.id)}">${icon('check', 12)} 审核</button>` : ''}
        ${n.status === '已发布' ? `<button class="btn btn-sm btn-ghost btn-xs" data-doc-act="toggle-top" data-id="${esc(n.id)}">${n.top ? '取消置顶' : '置顶'}</button>` : ''}
        <button class="btn btn-ghost btn-xs" data-doc-act="detail" data-id="${esc(n.id)}">${icon('eye', 12)} 详情</button>
      </td>
    </tr>`;
  }).join('');
  return `<div class="table-wrap"><table class="data-table docs-table">
    <thead><tr><th>公告标题</th><th>类型</th><th>发布日期</th><th>状态</th><th>操作</th></tr></thead>
    <tbody>${pageData.rows.length ? rows : `<tr><td colspan="5">${UI.empty('暂无公告', '点击右上角发布公告，提交后进入审核流程', 'megaphone')}</td></tr>`}</tbody>
  </table></div>`;
}

function footerHTML(state, pageData) {
  return `<div class="table-footer"><span class="table-tip">共 <b>${pageData.total}</b> 条记录${state.tab === 'notice' ? ` · 已发布 ${anns().filter(n => n.status === '已发布').length} 条` : ''}</span><span class="spacer"></span>${UI.pager(pageData.total, pageData.page, PAGE_SIZE)}</div>`;
}

function listHTML(state) {
  const rows = tabRows(state);
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const page = Math.min(state.page, pages);
  const pageData = { rows: rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), total: rows.length, page };
  const table = state.tab === 'seal' ? sealTable(pageData)
    : state.tab === 'cert' ? certTable(pageData)
      : state.tab === 'notice' ? annTable(pageData)
        : docTable(state, pageData, FLOW_BY_TAB[state.tab]);
  return table + footerHTML(state, pageData);
}

/* ---------------- 发起流程 ---------------- */
function updateDocLogs(record, action, content) {
  const logs = Array.isArray(record.logs) ? record.logs.slice() : [];
  logs.push({ time: fmtDT(new Date()), user: me(), action, content });
  return logs;
}

function startOfficialFlow(state, doc) {
  const flowKey = FLOW_BY_TAB[state.tab];
  if (!flowKey) return;
  const def = Biz.flowDef(flowKey);
  const existing = findInstance(doc);
  if (existing && existing.status === 'running') {
    UI.toast('该公文已在办理流程中，正在跳转流程详情', 'warn');
    setTimeout(() => navigate('/workflow/task/' + existing.id), 400);
    return;
  }
  UI.confirm({
    title: `发起${FLOW_NAME[flowKey]}`,
    okText: '发起流程',
    text: `确定对「${esc(doc.title)}」发起${FLOW_NAME[flowKey]}吗？<div class="text-3 f12 mt8">流程将按「${def ? def.name : FLOW_NAME[flowKey]}」定义流转：行政服务部审批 → 分管领导审批，审批通过后公文自动更新为已办结。</div>`,
    onOk() {
      try {
        const inst = Biz.startFlow(flowKey, {
          title: `${FLOW_NAME[flowKey]}：${doc.title}`,
          amount: 0,
          related: { entity: 'officialDocs', id: doc.id },
          form: { docId: doc.id, code: doc.code, type: doc.type, secret: doc.secret, handler: doc.handler, dept: doc.dept, reason: doc.remark || doc.title }
        });
        Biz.update('officialDocs', doc.id, {
          status: '办理中', instanceId: inst.id,
          logs: updateDocLogs(doc, '发起办理', `发起${FLOW_NAME[flowKey]}（${inst.code}），当前节点：${inst.currentNodeName}`)
        });
        Biz.notify({ type: '公文', title: `公文办理流程已发起：${doc.title}`, detail: `${FLOW_NAME[flowKey]} · ${inst.code}`, link: '/workflow/task/' + inst.id, to: me() });
        Biz.audit('公文', `发起「${doc.title}」办理流程 ${inst.code}`);
        UI.toast('流程已发起，可在流程中心查看办理进度');
        state.page = 1;
        drawAll();
        setTimeout(() => navigate('/workflow/task/' + inst.id), 500);
      } catch (e) { UI.toast(e.message || '发起失败', 'error'); }
    }
  });
}

function startSealFlow(seal, refresh) {
  const existing = findInstance(seal);
  if (existing && existing.status === 'running') { UI.toast('该用印申请已在审批中', 'warn'); return; }
  UI.confirm({
    title: '发起印章使用审批',
    okText: '发起审批',
    text: `确定对「${esc(seal.title)}」发起印章使用审批吗？<div class="text-3 f12 mt8">印章类型：${esc(seal.sealType)} · 份数：${seal.copies || 1} 份 · 审批通过后自动登记为已用印。</div>`,
    onOk() {
      try {
        const inst = Biz.startFlow('f091', {
          title: `印章使用：${seal.title}`, amount: 0,
          related: { entity: 'seals', id: seal.id },
          form: { docId: seal.id, sealType: seal.sealType, copies: seal.copies || 1, reason: seal.reason, applicant: seal.applicant }
        });
        Biz.update('seals', seal.id, {
          status: '审批中', instanceId: inst.id,
          records: [...(seal.records || []), { time: fmtDT(new Date()), user: me(), action: '发起审批', note: `流程 ${inst.code}` }]
        });
        Biz.notify({ type: '印章', title: `用印审批已发起：${seal.title}`, detail: `${seal.sealType} · ${seal.copies || 1} 份`, link: '/workflow/task/' + inst.id, to: me() });
        Biz.audit('印章', `发起用印审批「${seal.title}」流程 ${inst.code}`);
        UI.toast('用印审批已发起');
        refresh();
      } catch (e) { UI.toast(e.message || '发起失败', 'error'); }
    }
  });
}

function borrowArchive(ar, refresh) {
  const existing = (ar.borrowRecords || []).some(r => r.status === '借阅中');
  if (existing) { UI.toast('该档案正在借阅中，请先归还', 'warn'); return; }
  openForm({
    title: '档案借阅申请',
    submitText: '发起借阅审批',
    fields: [
      { key: 'borrower', label: '借阅人', type: 'user', required: true, defaultValue: me() },
      { key: 'dueDate', label: '预计归还日期', type: 'date', required: true, defaultValue: (() => { const d = new Date(Date.now() + 15 * 86400000); return d.toISOString().slice(0, 10); })() },
      { key: 'reason', label: '借阅事由', type: 'textarea', span: 2, required: true, placeholder: '请填写借阅用途，如项目审计、合同核对等' }
    ],
    onSubmit(data) {
      try {
        const inst = Biz.startFlow('f092', {
          title: `档案借阅：${ar.title}`, amount: 0,
          related: { entity: 'archives', id: ar.id },
          form: { docId: ar.id, borrower: data.borrower, dueDate: data.dueDate, reason: data.reason }
        });
        const records = (ar.borrowRecords || []).slice();
        records.push({ id: 'br_' + Date.now().toString(36), borrower: data.borrower, borrowDate: today(), dueDate: data.dueDate, status: '审批中', instanceId: inst.id, note: data.reason });
        Biz.update('archives', ar.id, { borrowRecords: records, instanceId: inst.id });
        Biz.notify({ type: '档案', title: `档案借阅申请已提交：${ar.title}`, detail: `借阅人 ${data.borrower} · 流程 ${inst.code}`, link: '/workflow/task/' + inst.id, to: me() });
        Biz.audit('档案', `发起档案借阅「${ar.code}」流程 ${inst.code}`);
        UI.toast('借阅申请已提交，待审批通过后可借阅');
        document.querySelectorAll('.modal-mask').forEach((m, i, arr) => { if (i === arr.length - 1) m.remove(); });
        refresh();
      } catch (e) { UI.toast(e.message || '借阅申请失败', 'error'); }
    }
  });
}

function approveAnnouncement(ann, refresh) {
  UI.confirm({
    title: '公告审核',
    okText: '审核通过并发布',
    text: `确定审核通过并发布公告「${esc(ann.title)}」吗？<div class="text-3 f12 mt8">发布后公告将在公文管理展示，并推送消息通知。</div>`,
    onOk() {
      try {
        const inst = Biz.startFlow('f090', {
          title: `公告发布：${ann.title}`, amount: 0,
          related: { entity: 'announcements', id: ann.id },
          form: { docId: ann.id, type: ann.type, publisher: ann.publisher, content: ann.content }
        });
        Biz.update('announcements', ann.id, { instanceId: inst.id, status: '待审核' });
        Biz.audit('公告', `公告「${ann.title}」提交审核流程 ${inst.code}`);
        UI.toast('已提交公告审核流程，审批通过后自动发布');
        refresh();
      } catch (e) { UI.toast(e.message || '提交失败', 'error'); }
    }
  });
}

/* ---------------- 新建 ---------------- */
function createRecord(state, refresh) {
  if (state.tab === 'seal') {
    openForm({
      title: '用印申请',
      submitText: '保存申请',
      fields: [
        { key: 'title', label: '用印事项', required: true, span: 2, placeholder: '如：中建三局智慧工地合同用印' },
        { key: 'sealType', label: '印章类型', type: 'select', required: true, defaultValue: '合同专用章', options: ['公章', '合同专用章', '法人章', '财务专用章', '证照'].map(x => ({ value: x, label: x })) },
        { key: 'copies', label: '用印份数', type: 'number', required: true, defaultValue: 1 },
        { key: 'applicant', label: '申请人', type: 'user', required: true, defaultValue: me() },
        { key: 'dept', label: '申请部门', type: 'dept', required: true },
        { key: 'reason', label: '用印事由', type: 'textarea', span: 2, required: true, placeholder: '请说明用印用途与文件名称' }
      ],
      onSubmit(data) {
        const rec = Biz.create('seals', {
          ...data, status: '待审批', date: today(),
          records: [{ time: fmtDT(new Date()), user: me(), action: '用印申请', note: `${data.copies} 份` }]
        });
        Biz.notify({ type: '印章', title: `新的用印申请：${rec.title}`, detail: `${rec.sealType} · ${rec.copies} 份`, link: '/docs/official?tab=seal' });
        Biz.audit('印章', `登记用印申请「${rec.title}」`);
        UI.toast('用印申请已登记，可发起审批');
        document.querySelectorAll('.modal-mask').forEach((m, i, arr) => { if (i === arr.length - 1) m.remove(); });
        refresh();
      }
    });
    return;
  }
  if (state.tab === 'cert') {
    openForm({
      title: '证照登记',
      submitText: '保存证照档案',
      fields: [
        { key: 'title', label: '证照名称', required: true, span: 2, placeholder: '如：公司营业执照、资质证书' },
        { key: 'keeper', label: '保管人', type: 'user', required: true, defaultValue: me() },
        { key: 'retention', label: '保管期限', type: 'select', defaultValue: '永久', options: ['永久', '30年', '10年'].map(x => ({ value: x, label: x })) },
        { key: 'location', label: '存放位置', required: true, placeholder: '如：档案室 A 区 6 柜' },
        { key: 'copies', label: '证照份数', type: 'number', defaultValue: 1 }
      ],
      onSubmit(data) {
        const rec = Biz.create('archives', {
          code: Biz.nextCode('ZJZH-DA', 'archive'), ...data, category: '证照档案',
          storageDate: today(), status: '已归档', files: data.copies || 1, downloads: 0,
          attachmentsList: [{ name: `${data.title}_扫描件.pdf`, size: '1.6 MB' }], borrowRecords: []
        });
        Biz.audit('档案', `证照登记入库「${rec.title}」，档号 ${rec.code}`);
        UI.toast('证照已登记入库');
        document.querySelectorAll('.modal-mask').forEach((m, i, arr) => { if (i === arr.length - 1) m.remove(); });
        refresh();
      }
    });
    return;
  }
  if (state.tab === 'notice') {
    openForm({
      title: '发布公告',
      submitText: '提交审核',
      fields: [
        { key: 'title', label: '公告标题', required: true, span: 2, placeholder: '请输入公告标题' },
        { key: 'type', label: '公告类型', type: 'select', required: true, defaultValue: '通知', options: ['通知', '公告', '制度', '活动'].map(x => ({ value: x, label: x })) },
        { key: 'publisher', label: '发布部门', type: 'dept', required: true },
        { key: 'content', label: '公告正文', type: 'textarea', span: 2, required: true, rows: 6, placeholder: '请输入公告正文内容' }
      ],
      onSubmit(data) {
        const rec = Biz.create('announcements', {
          ...data, publishDate: today(), status: '待审核', views: 0, top: false, author: me(),
          attachmentsList: [{ name: `${data.title.slice(0, 16)}.pdf`, size: '1.2 MB' }]
        });
        Biz.audit('公告', `拟制公告「${rec.title}」，提交审核`);
        UI.toast('公告已创建并提交审核');
        document.querySelectorAll('.modal-mask').forEach((m, i, arr) => { if (i === arr.length - 1) m.remove(); });
        try {
          const inst = Biz.startFlow('f090', {
            title: `公告发布：${rec.title}`, amount: 0,
            related: { entity: 'announcements', id: rec.id },
            form: { docId: rec.id, type: rec.type, publisher: rec.publisher, content: rec.content }
          });
          Biz.update('announcements', rec.id, { instanceId: inst.id });
          UI.toast('公告审核流程已发起');
        } catch (e) { /* 创建成功即可 */ }
        refresh();
      }
    });
    return;
  }
  /* 收文 / 发文 / 签报 */
  const type = state.tab === 'receive' ? '收文' : state.tab === 'send' ? '发文' : '签报';
  openForm({
    title: type === '收文' ? '登记收文' : type === '发文' ? '拟制发文' : '发起签报',
    submitText: '登记公文',
    fields: [
      { key: 'title', label: '公文标题', required: true, span: 2, placeholder: '请输入公文标题' },
      { key: 'from', label: type === '收文' ? '来文单位' : '主送单位', required: true, placeholder: type === '收文' ? '如：中建集团办公室' : '如：集团各子企业' },
      { key: 'dept', label: '主办部门', type: 'dept', required: true },
      { key: 'urgency', label: '紧急程度', type: 'select', defaultValue: '普通', options: ['普通', '加急', '特急'].map(x => ({ value: x, label: x })) },
      { key: 'secret', label: '密级', type: 'select', defaultValue: '内部', options: ['公开', '内部', '秘密'].map(x => ({ value: x, label: x })) },
      { key: 'handler', label: '办理人', type: 'user', required: true, defaultValue: me() },
      { key: 'dueDate', label: '办理期限', type: 'date', required: true, defaultValue: (() => { const d = new Date(Date.now() + 7 * 86400000); return d.toISOString().slice(0, 10); })() },
      { key: 'remark', label: '办理要求', type: 'textarea', span: 2, placeholder: '请填写领导批示、办理要求等' }
    ],
    onSubmit(data) {
      const rec = Biz.create('officialDocs', {
        code: Biz.nextCode('ZJZH-GW', 'officialDoc'), type, title: data.title,
        from: data.from, dept: data.dept, urgency: data.urgency, secret: data.secret,
        handler: data.handler, dueDate: data.dueDate, remark: data.remark,
        status: type === '收文' ? '待签收' : '办理中', receiveDate: today(), attachments: 1,
        attachmentsList: [{ name: `${data.title.slice(0, 16)}.pdf`, size: '1.6 MB' }],
        logs: [{ time: fmtDT(new Date()), user: me(), action: '登记', content: `${type}登记入库，主办部门：${data.dept}` }]
      });
      Biz.notify({ type: '公文', title: `新${type}登记：${rec.title}`, detail: `${rec.code} · 办理期限 ${rec.dueDate}`, link: '/docs/official' });
      Biz.audit('公文', `登记${type}「${rec.title}」，文号 ${rec.code}`);
      UI.toast(`${type}已登记，可发起办理流程`);
      document.querySelectorAll('.modal-mask').forEach((m, i, arr) => { if (i === arr.length - 1) m.remove(); });
      refresh();
    }
  });
}

/* ---------------- 详情抽屉 ---------------- */
function flowTimelineHTML(instanceId) {
  const inst = instanceId ? Biz.instance(instanceId) : null;
  if (!inst) return '<div class="empty-state" style="padding:24px 0"><div class="empty-title">暂无关联流程</div><div class="empty-desc">发起办理流程后可在此查看流转记录</div></div>';
  return `<div class="docs-flow-head">
      <div>${icon('git-branch', 14)} ${esc(inst.flowName)} <span class="tag tag-blue">${esc(inst.code)}</span></div>
      ${statusTag(inst.status === 'running' ? '审批中' : inst.status === 'approved' ? '已办结' : inst.status === 'rejected' ? '已驳回' : '已撤回', { '审批中': 'blue', '已办结': 'green', '已驳回': 'red', '已撤回': 'gray' })}
      <button class="btn btn-xs" data-open-flow="${esc(inst.id)}">查看流程详情</button>
    </div>
    <div class="timeline docs-timeline">${(inst.history || []).map((h, i) => `<div class="timeline-item ${i === inst.history.length - 1 && inst.status === 'running' ? 'active' : 'done'}">
      <span class="timeline-dot"></span>
      <div class="timeline-title">${esc(h.node)} · ${esc(h.user)} <span class="text-3 f12">${esc(h.action)}</span></div>
      <div class="timeline-meta">${esc(h.time)}</div>
      ${h.opinion ? `<div class="timeline-content">${esc(h.opinion)}</div>` : ''}
    </div>`).join('')}</div>`;
}

function attachmentsHTML(record) {
  const files = record.attachmentsList || (Array.isArray(record.files) ? record.files : []) || [];
  if (!files.length) return '<div class="text-3 f12">暂无附件</div>';
  return `<div class="docs-files">${files.map(f => `<div class="wf-attach" data-doc-file="${esc(f.name)}">
    <div class="wf-file-ico pdf">${(f.name.split('.').pop() || 'PDF').toUpperCase().slice(0, 3)}</div>
    <div class="wf-attach-main"><div class="wf-attach-name">${esc(f.name)}</div><div class="wf-attach-meta">${esc(f.size || '--')}</div></div>
    <span class="wf-attach-act">下载</span></div>`).join('')}</div>`;
}

function openDocDrawer(kind, id, refresh) {
  let record = kind === 'seal' ? Biz.get('seals', id) : kind === 'notice' ? Biz.get('announcements', id) : Biz.get('officialDocs', id);
  if (!record && kind === 'cert') record = Biz.get('archives', id);
  if (!record) return;
  const inst = findInstance(record);
  const tabs = [
    { key: 'base', label: '基本信息' },
    { key: 'flow', label: '流转记录' },
    { key: 'files', label: `附件 (${(record.attachmentsList || []).length})` }
  ];
  const baseHTML = () => {
    if (kind === 'seal') {
      const rows = [['用印事项', record.title], ['印章类型', record.sealType], ['申请人', record.applicant], ['申请部门', record.dept || '--'], ['用印份数', (record.copies || 1) + ' 份'], ['申请日期', fmtD(record.date)], ['状态', statusTag(record.status, SEAL_STATUS)], ['使用事由', record.reason]];
      return `<div class="detail-list">${rows.map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${typeof v === 'string' ? esc(v) : v}</b></div>`).join('')}</div>
        <div class="docs-sec-title">用印记录</div>
        <div class="timeline docs-timeline">${(record.records || []).slice().reverse().map((r, i) => `<div class="timeline-item ${i === 0 ? 'active' : 'done'}"><span class="timeline-dot"></span><div class="timeline-title">${esc(r.action)} · ${esc(r.user)}</div><div class="timeline-meta">${esc(r.time)}</div><div class="timeline-content">${esc(r.note || '')}</div></div>`).join('')}</div>`;
    }
    if (kind === 'notice') {
      return `<div class="docs-ann-meta"><span>${esc(record.type)}</span><span>${esc(record.publisher)}</span><span>${fmtD(record.publishDate)}</span><span>${statusTag(record.status, ANN_STATUS)}</span><span>浏览 ${UI.fmtNum(record.views || 0)}</span></div>
        <div class="article-body docs-ann-body">${String(record.content || '').split(/\n+/).filter(Boolean).map(p => `<p>${esc(p)}</p>`).join('')}</div>`;
    }
    if (kind === 'cert') {
      const rows = [['档号', record.code], ['证照名称', record.title], ['分类', record.category], ['保管人', record.keeper], ['保管期限', record.retention], ['存放位置', record.location], ['归档日期', fmtD(record.storageDate)], ['状态', statusTag(record.status, ARCH_STATUS)], ['下载次数', record.downloads || 0]];
      const borrows = (record.borrowRecords || []).slice().reverse();
      return `<div class="detail-list">${rows.map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${typeof v === 'string' ? esc(v) : v}</b></div>`).join('')}</div>
        <div class="docs-sec-title">借用记录</div>
        ${borrows.length ? `<div class="timeline docs-timeline">${borrows.map((r, i) => `<div class="timeline-item ${i === 0 && r.status === '借阅中' ? 'active' : 'done'}"><span class="timeline-dot"></span><div class="timeline-title">${esc(r.borrower)} · ${esc(r.status)}</div><div class="timeline-meta">借阅 ${esc(r.borrowDate || '--')} · 应还 ${esc(r.dueDate || '--')}</div><div class="timeline-content">${esc(r.note || '')}</div></div>`).join('')}</div>` : '<div class="text-3 f12">暂无借用记录</div>'}`;
    }
    const rows = [
      ['文号', record.code], ['公文标题', record.title], ['公文类型', record.type],
      ['来文/主送单位', record.from || '--'], ['主办部门', record.dept || '--'], ['办理人', record.handler || '--'],
      ['密级', tag(record.secret || '公开', SECRET_TYPE[record.secret] || 'blue')],
      ['紧急程度', tag(record.urgency || '普通', URGENCY_TYPE[record.urgency] || 'gray')],
      ['收文日期', fmtD(record.receiveDate)], ['办理期限', fmtD(record.dueDate)],
      ['当前状态', statusTag(record.status, DOC_STATUS)]
    ];
    return `<div class="detail-list">${rows.map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${typeof v === 'string' ? esc(v) : v}</b></div>`).join('')}</div>
      <div class="docs-sec-title">办理要求</div><div class="docs-text">${esc(record.remark || '--')}</div>
      <div class="docs-sec-title">登记流转</div>
      <div class="timeline docs-timeline">${(record.logs || []).slice().reverse().map((l, i) => `<div class="timeline-item ${i === 0 ? 'active' : 'done'}"><span class="timeline-dot"></span><div class="timeline-title">${esc(l.action)} · ${esc(l.user)}</div><div class="timeline-meta">${esc(l.time)}</div><div class="timeline-content">${esc(l.content || '')}</div></div>`).join('')}</div>`;
  };
  const d = UI.drawer({
    title: `<div class="row-gap">${icon(kind === 'seal' ? 'stamp' : kind === 'notice' ? 'megaphone' : kind === 'cert' ? 'id-card' : 'file-check', 16)} ${esc(record.title)}<span class="tag tag-blue">${esc(record.code || record.id)}</span></div>`,
    width: 700,
    body: `<div class="docs-detail">
      <div class="cf-detail-tabs">${tabs.map((t, i) => `<span class="cf-dtab ${i === 0 ? 'active' : ''}" data-doc-dtab="${t.key}">${t.label}</span>`).join('')}</div>
      <div class="docs-detail-body" data-doc-detail-body></div>
      <div class="docs-detail-actions">
        ${kind === 'doc' && ['待签收', '办理中', '已退回'].includes(record.status) && !(inst && inst.status === 'running') ? `<button class="btn btn-primary btn-sm" data-dd-action="start-flow">发起办理流程</button>` : ''}
        ${kind === 'doc' && record.status === '已办结' ? `<button class="btn btn-primary btn-sm" data-dd-action="archive">归档公文</button>` : ''}
        ${kind === 'seal' && ['待审批', '待用印'].includes(record.status) ? `<button class="btn btn-primary btn-sm" data-dd-action="start-seal">发起用印审批</button>` : ''}
        ${kind === 'seal' && record.status === '待用印' ? `<button class="btn btn-sm" data-dd-action="seal-done">登记用印</button>` : ''}
        ${kind === 'notice' && record.status === '待审核' ? `<button class="btn btn-primary btn-sm" data-dd-action="approve-ann">审核发布</button>` : ''}
        ${kind === 'cert' && record.status !== '借阅中' ? `<button class="btn btn-primary btn-sm" data-dd-action="borrow">借用申请</button>` : ''}
        ${inst ? `<button class="btn btn-sm" data-open-flow="${esc(inst.id)}">查看流程</button>` : ''}
        <button class="btn btn-sm" data-dd-action="print">打印</button>
        <button class="btn btn-sm" data-dd-action="download">下载附件</button>
      </div>
    </div>`,
    onMount(el, close) {
      const body = el.querySelector('[data-doc-detail-body]');
      const render = (key) => {
        body.innerHTML = key === 'flow' ? flowTimelineHTML(record.instanceId)
          : key === 'files' ? attachmentsHTML(record)
            : baseHTML();
        body.querySelectorAll('[data-open-flow]').forEach(b => b.addEventListener('click', () => { close(); navigate('/workflow/task/' + b.dataset.openFlow); }));
        body.querySelectorAll('[data-doc-file]').forEach(f => f.addEventListener('click', () => {
          Biz.audit('下载', `下载公文附件「${f.dataset.docFile}」`);
          UI.toast(`开始下载：${f.dataset.docFile}`);
        }));
      };
      el.querySelectorAll('[data-doc-dtab]').forEach(tb => tb.addEventListener('click', () => {
        el.querySelectorAll('[data-doc-dtab]').forEach(x => x.classList.remove('active'));
        tb.classList.add('active');
        render(tb.dataset.docDtab);
      }));
      render('base');
      el.querySelectorAll('[data-open-flow]').forEach(b => b.addEventListener('click', () => { close(); navigate('/workflow/task/' + b.dataset.openFlow); }));
      el.querySelectorAll('[data-dd-action]').forEach(btn => btn.addEventListener('click', () => {
        const act = btn.dataset.ddAction;
        if (act === 'start-flow') { close(); startOfficialFlow({ tab: record.type === '收文' ? 'receive' : record.type === '发文' ? 'send' : 'sign' }, record); }
        else if (act === 'start-seal') { close(); startSealFlow(record, refresh); }
        else if (act === 'seal-done') { close(); sealDone(record, refresh); }
        else if (act === 'archive') { close(); archiveDoc(record, refresh); }
        else if (act === 'approve-ann') { close(); approveAnnouncement(record, refresh); }
        else if (act === 'borrow') { close(); borrowArchive(record, refresh); }
        else if (act === 'download') { Biz.audit('下载', `下载公文「${record.title}」`); UI.toast(`开始下载：${record.title}.pdf`); }
        else if (act === 'print') { close(); printDoc(record, kind); }
      }));
    }
  });
  return d;
}

function archiveDoc(record, refresh) {
  UI.confirm({
    title: '公文归档', okText: '确认归档',
    text: `确定将「${esc(record.title)}」归档吗？归档后公文状态变为已归档，可在档案管理中查询。`,
    onOk() {
      try {
        Biz.update('officialDocs', record.id, {
          status: '已归档', archivedAt: today(),
          logs: updateDocLogs(record, '归档', `公文已归档至档案室（${record.code}）`)
        });
        Biz.notify({ type: '公文', title: `公文已归档：${record.title}`, detail: `${record.code} · ${today()}`, link: '/docs/archive' });
        Biz.audit('公文', `归档公文「${record.code}」`);
        UI.toast('公文已归档');
        refresh();
      } catch (e) { UI.toast(e.message || '归档失败', 'error'); }
    }
  });
}

function sealDone(record, refresh) {
  UI.confirm({
    title: '登记用印完成', okText: '确认登记',
    text: `确认「${esc(record.title)}」已完成用印（${record.copies || 1} 份）吗？`,
    onOk() {
      try {
        Biz.update('seals', record.id, {
          status: '已用印', date: today(),
          records: [...(record.records || []), { time: fmtDT(new Date()), user: me(), action: '用印完成', note: `${record.copies || 1} 份` }]
        });
        Biz.audit('印章', `登记用印完成「${record.title}」`);
        Biz.notify({ type: '印章', title: `用印完成：${record.title}`, detail: `${record.sealType} · ${record.copies || 1} 份`, link: '/docs/official?tab=seal' });
        UI.toast('已登记用印完成');
        refresh();
      } catch (e) { UI.toast(e.message || '登记失败', 'error'); }
    }
  });
}

function printDoc(record, kind) {
  UI.modal({
    title: '打印预览',
    size: 'lg',
    body: `<div class="wf-print-doc"><div class="wf-print-head"><div class="t1">中建数智平台 · ${kind === 'seal' ? '用印审批单' : kind === 'notice' ? '公告发布单' : '公文处理单'}</div><div class="t2">CSCEC DIGITAL INTELLIGENCE PLATFORM</div></div>
      <table class="wf-print-table">
        <tr><th>编号</th><td>${esc(record.code || record.id)}</td><th>类型</th><td>${esc(record.type || record.category || record.sealType || '--')}</td></tr>
        <tr><th>标题</th><td colspan="3">${esc(record.title)}</td></tr>
        <tr><th>申请/发文单位</th><td>${esc(record.from || record.applicant || record.publisher || '--')}</td><th>日期</th><td>${fmtD(record.publishDate || record.date || record.receiveDate)}</td></tr>
        <tr><th>办理要求</th><td colspan="3">${esc(record.remark || record.reason || record.content || '--')}</td></tr>
      </table>
      <div class="wf-print-sign"><span>经办人签字：______________</span><span>审批人签字：______________</span><span>打印时间：${UI.fmtDT(new Date(), 'YYYY-MM-DD HH:mm')}</span></div></div>`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-close onclick="void 0" id="docsPrintOk">确认打印</button>`,
    onMount(el) { el.querySelector('#docsPrintOk').addEventListener('click', () => { Biz.audit('打印', `打印「${record.title}」`); UI.toast('打印任务已提交'); }); }
  });
}
/* ---------------- 页面 ---------------- */
function shellHTML(state) {
  return `<div class="page docs-page" data-init-tab="${state.tab}">
    <div class="page-head">
      <div><div class="page-title">公文管理</div>
        <div class="page-desc">收文 / 发文 / 签报 / 印章 / 证照 / 公告全流程线上办理，审批通过自动回写公文状态并归档</div></div>
      <div class="spacer"></div>
      <button class="btn" data-doc-act="archive-list">${icon('archive', 14)} 档案管理</button>
    </div>
    <div id="docsKpis">${kpisHTML()}</div>
    <section class="card docs-main-card">
      <div class="widget-head-tabs">
        <div class="card-title">公文业务</div>
        <div class="tabs" id="docsTabs">${TABS.map(t => `<div class="tab ${state.tab === t.key ? 'active' : ''}" data-doc-tab="${t.key}">${t.label}<span class="tab-count">${tabCount(t.key)}</span></div>`).join('')}</div>
        <div class="card-extra"><span class="icon-refresh" data-docs-refresh title="刷新">${icon('refresh-cw', 13)}</span></div>
      </div>
      <div id="docsBody"></div>
    </section>
  </div>`;
}

/* ---------------- 交互 ---------------- */
let drawAll = () => { };
function mount(ctx) {
  const root = document.querySelector('.docs-page');
  if (!root) return;
  const initTab = TABS.some(t => t.key === ctx.query?.tab) ? ctx.query.tab : (root.dataset.initTab || 'receive');
  const state = { tab: initTab, q: '', status: '全部', urgency: '全部', page: 1 };
  const body = root.querySelector('#docsBody');
  const tabsBox = root.querySelector('#docsTabs');
  const kpis = root.querySelector('#docsKpis');
  const drawTable = () => { const wrap = body.querySelector('#docsTableWrap'); if (wrap) wrap.innerHTML = listHTML(state); };
  const renderPage = () => {
    kpis.innerHTML = kpisHTML();
    body.innerHTML = toolbarHTML(state) + '<div id="docsTableWrap"></div>';
    drawTable();
    tabsBox.querySelectorAll('[data-doc-tab]').forEach(t => {
      const cnt = t.querySelector('.tab-count');
      if (cnt) cnt.textContent = tabCount(t.dataset.docTab);
      t.classList.toggle('active', t.dataset.docTab === state.tab);
    });
  };
  drawAll = () => renderPage();
  const refresh = () => { renderPage(); };

  /* 页签 */
  tabsBox.addEventListener('click', (e) => {
    const tab = e.target.closest('[data-doc-tab]');
    if (!tab || tab.dataset.docTab === state.tab) return;
    state.tab = tab.dataset.docTab;
    state.page = 1;
    state.status = '全部';
    state.urgency = '全部';
    drawAll();
  });

  /* 工具栏事件（委托在持久容器上） */
  body.addEventListener('click', (e) => {
    const act = e.target.closest('[data-doc-act]');
    if (act) {
      const action = act.dataset.docAct;
      const id = act.dataset.id;
      if (action === 'reset') { state.q = ''; state.status = '全部'; state.urgency = '全部'; state.page = 1; drawAll(); return; }
      if (action === 'export') { exportCSV(state); return; }
      if (action === 'create') { createRecord(state, refresh); return; }
      if (action === 'archive-list') { navigate('/docs/archive'); return; }
      const doc = Biz.get('officialDocs', id);
      if (action === 'start-flow' && doc) { startOfficialFlow(state, doc); return; }
      if (action === 'archive' && doc) { archiveDoc(doc, refresh); return; }
      if (action === 'start-seal') { const s = Biz.get('seals', id); if (s) startSealFlow(s, refresh); return; }
      if (action === 'seal-done') { const s = Biz.get('seals', id); if (s) sealDone(s, refresh); return; }
      if (action === 'approve-ann') { const a = Biz.get('announcements', id); if (a) approveAnnouncement(a, refresh); return; }
      if (action === 'toggle-top') {
        const a = Biz.get('announcements', id);
        if (a) { Biz.update('announcements', a.id, { top: !a.top }); Biz.audit('公告', `${a.top ? '取消置顶' : '置顶'}公告「${a.title}」`); UI.toast(a.top ? '已取消置顶' : '已置顶'); drawAll(); }
        return;
      }
      if (action === 'view-flow') { const inst = findInstance(Biz.get('officialDocs', id) || Biz.get('seals', id) || Biz.get('archives', id) || Biz.get('announcements', id)); if (inst) navigate('/workflow/task/' + inst.id); return; }
      if (action === 'detail') {
        const kind = state.tab === 'seal' ? 'seal' : state.tab === 'cert' ? 'cert' : state.tab === 'notice' ? 'notice' : 'doc';
        openDocDrawer(kind, id, refresh);
        return;
      }
      return;
    }
    const row = e.target.closest('tr[data-doc-id]');
    if (row) {
      const kind = state.tab === 'seal' ? 'seal' : state.tab === 'cert' ? 'cert' : state.tab === 'notice' ? 'notice' : 'doc';
      openDocDrawer(kind, row.dataset.docId, refresh);
      return;
    }
    if (e.target.closest('.pager .pg')) {
      const pg = e.target.closest('.pager .pg');
      if (pg.classList.contains('disabled') || pg.classList.contains('active')) return;
      const p = Number(pg.dataset.page);
      if (p > 0) { state.page = p; drawTable(); }
    }
  });
  body.addEventListener('change', (e) => {
    const sel = e.target.closest('[data-doc-filter]');
    if (!sel) return;
    state[sel.dataset.docFilter] = sel.value;
    state.page = 1;
    drawTable();
  });
  let qTimer = null;
  body.addEventListener('input', (e) => {
    if (!e.target.matches('[data-doc-q]')) return;
    const v = e.target.value;
    clearTimeout(qTimer);
    qTimer = setTimeout(() => { state.q = v; state.page = 1; drawTable(); }, 220);
  });
  root.querySelector('[data-docs-refresh]')?.addEventListener('click', () => { renderPage(); UI.toast('公文数据已刷新'); });

  renderPage();
}

function exportCSV(state) {
  const rows = tabRows(state);
  if (!rows.length) { UI.toast('当前列表暂无可导出的数据', 'warn'); return; }
  const head = state.tab === 'seal' ? ['编号', '用印事项', '印章类型', '申请人', '份数', '状态', '日期']
    : state.tab === 'notice' ? ['编号', '公告标题', '类型', '发布部门', '发布日期', '状态']
      : ['文号', '标题', '类型', '来文单位', '主办部门', '办理人', '密级', '紧急程度', '收文日期', '办理期限', '状态'];
  const data = rows.map(r => state.tab === 'seal' ? [r.id, r.title, r.sealType, r.applicant, r.copies, r.status, fmtD(r.date)]
    : state.tab === 'notice' ? [r.id, r.title, r.type, r.publisher, fmtD(r.publishDate), r.status]
      : [r.code, r.title, r.type, r.from, r.dept, r.handler, r.secret, r.urgency, fmtD(r.receiveDate), fmtD(r.dueDate), r.status]);
  const csv = '\ufeff' + [head, ...data].map(cols => cols.map(c => `"${String(c == null ? '' : c).replace(/"/g, '""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `中建数智平台_公文管理_${today()}.csv`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1200);
  Biz.audit('导出', `导出公文管理数据 ${rows.length} 条`);
  UI.toast(`已导出 ${rows.length} 条数据`);
}

export default { render(ctx = {}) { return shellHTML({ tab: TABS.some(t => t.key === ctx.query?.tab) ? ctx.query.tab : 'receive' }); }, mount, manualTabs: true };
