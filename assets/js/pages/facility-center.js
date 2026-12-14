/* ============================================================
   中建数智平台 · 行政资源中心（Biz 实时业务）
   会议室预订（冲突校验）/ 车辆预约（f022）/ 访客登记 / 资产台账
   ============================================================ */
import { icon } from '../core/icons.js';
import * as UI from '../core/ui.js';
import * as C from '../core/charts.js';
import { Biz } from '../core/biz.js';
import { navigate } from '../core/router.js';
import { approveInstance, flowTrailHTML, bindFlowActions, exportRows } from '../modules/purchase.js';
import {
  ensureAdminSeed, rooms, roomStatus, freeRooms, roomConflict, bookRoom, cancelMeeting,
  availableVehicles, bookVehicle, requestVehicleFlow, addVisitor, moveVisitor, moveAsset, assetStats,
  createReception, createMeal, createSupply, replenishSupply,
  createAnnouncement, submitAdminFlow, supplyAlerts
} from '../modules/admin.js';

const money = (n) => Number(n || 0).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const today = () => new Date().toISOString().slice(0, 10);
const date = (v) => v ? String(v).slice(0, 10) : '--';
const TABS = [
  { key: 'room', label: '会议室', icon: 'door-open' },
  { key: 'vehicle', label: '车辆管理', icon: 'car' },
  { key: 'visitor', label: '访客管理', icon: 'contact-round' },
  { key: 'asset', label: '资产台账', icon: 'package' },
  { key: 'supply', label: '办公用品', icon: 'box' },
  { key: 'logistics', label: '后勤事务', icon: 'briefcase' }
];
const HEAD_LABEL = { room: '预订会议室', vehicle: '预约用车', visitor: '访客登记', asset: '新增资产', supply: '发起领用', logistics: '新建后勤申请' };
let state = null;
const st = () => state;

/* ================= 统计 ================= */
function statHTML() {
  const meetings = Biz.all('meetings').filter(m => m.date === st().roomDate && m.status !== '已取消');
  const free = freeRooms(Biz, st().roomDate);
  const availVehicles = availableVehicles(Biz, today());
  const visitors = Biz.all('visitors');
  const assets = Biz.all('assets');
  const stat = assetStats(Biz);
  const items = [
    { label: '当日会议', value: meetings.length, unit: '场', sub: `${st().roomDate} 已预订会议`, icon: 'door-open', cls: '' },
    { label: '空闲会议室', value: free.length, unit: '间', sub: `共 ${rooms(Biz).length} 间会议室`, icon: 'building-2', cls: 'cyan' },
    { label: '可用车辆', value: availVehicles.length, unit: '辆', sub: `车队共 ${Biz.all('vehicles').length} 辆`, icon: 'car', cls: 'gold' },
    { label: '在访访客', value: visitors.filter(v => v.visitDate === today() && v.status !== '已离开' && v.status !== '已取消').length, unit: '人', sub: `累计登记 ${visitors.length} 条`, icon: 'contact', cls: 'purple' },
    { label: '资产总数', value: stat.count, unit: '件', sub: `维修中 ${stat.repairing} 件`, icon: 'package', cls: 'green' },
    { label: '资产总额', value: (stat.value / 10000).toFixed(2), unit: '万元', sub: '部门固定资产台账', icon: 'coins', cls: 'teal' }
  ];
  return `<div class="biz-stats">${items.map(it => `<div class="biz-stat ${it.cls}">
    <div class="biz-stat-label">${icon(it.icon, 14)} ${it.label}</div>
    <div class="biz-stat-value">${it.value}<span>${it.unit}</span></div>
    <div class="biz-stat-sub">${it.sub}</div>
  </div>`).join('')}</div>`;
}

/* ================= 会议室 ================= */
function roomTab() {
  const statusList = roomStatus(Biz, st().roomDate);
  const me = Biz.currentUser().name;
  const meetings = Biz.all('meetings')
    .filter(m => m.date === st().roomDate && m.status !== '已取消' && (!st().mine || m.organizer === me))
    .sort((a, b) => String(a.start).localeCompare(String(b.start)));
  return `<div class="biza-room-grid">${statusList.map(r => `<div class="biza-room ${r.busy ? 'busy' : 'free'}">
      <div class="biza-room-head"><div class="biza-room-name">${icon('door-open', 15)} ${UI.esc(r.name)}</div>${r.busy ? `<span class="tag tag-orange">占用 ${r.busy} 场</span>` : '<span class="tag tag-green">空闲</span>'}</div>
      <div class="biza-room-meta">${r.location} · 可容纳 ${r.capacity} 人 · ${UI.esc(r.equipment)}</div>
      <div class="biza-room-slots">${r.meetings.length ? r.meetings.map(m => `<div class="biza-slot"><span class="biza-slot-time">${m.start}-${m.end}</span><span class="biza-slot-title" title="${UI.esc(m.title)}">${UI.esc(m.title)}</span></div>`).join('') : `<div class="biza-slot empty">${st().roomDate} 全天可预订</div>`}</div>
      <div class="biza-room-actions"><button class="btn btn-xs btn-primary" data-act="book-room" data-room="${UI.esc(r.name)}">预订该会议室</button></div>
    </div>`).join('')}</div>
    <div class="biza-meeting-head"><div class="cf-section-title">${st().roomDate} 会议安排（${meetings.length}）</div><div class="spacer"></div><button class="btn btn-sm" data-act="new-meeting">${icon('plus', 13)} 预订会议室</button></div>
    ${UI.table({
      className: 'cf-table biz-table', rowKey: 'id', onRowClick: false,
      columns: [
        { title: '会议主题', render: m => `<span class="biz-title">${UI.esc(m.title)}</span>` },
        { title: '会议室', width: '170px', render: m => UI.esc(m.room) },
        { title: '日期', width: '110px', cellClass: 'mono text-2', render: m => m.date },
        { title: '时段', width: '110px', cellClass: 'mono text-2', render: m => `${m.start}-${m.end}` },
        { title: '召集人', width: '100px', render: m => UI.esc(m.organizer || '--') },
        { title: '状态', width: '96px', render: m => UI.tag(m.status || '已预订', m.status === '已取消' ? 'gray' : 'green') },
        { title: '操作', width: '120px', render: m => `<div class="biz-actions">${m.status !== '已取消' ? `<button class="btn btn-xs btn-danger" data-act="cancel-meeting" data-id="${m.id}">取消</button>` : ''}<button class="btn btn-xs" data-act="meeting-detail" data-id="${m.id}">查看</button></div>` }
      ],
      rows: meetings, emptyText: '当日暂无会议安排，可预订会议室'
    })}`;
}

function openBookForm(roomName = '') {
  const roomList = rooms(Biz);
  const dateVal = st().roomDate || today();
  UI.modal({
    title: '预订会议室',
    size: 'sm',
    body: `<div class="notice-bar">${icon('info', 14)}系统将自动校验所选会议室在目标时段的冲突情况，冲突时禁止预订。</div>
      <div class="form-item mt16"><label class="form-label"><span class="required">*</span>会议主题</label><input class="input" data-f="title" placeholder="请输入会议主题"></div>
      <div class="form-grid">
        <div class="form-item"><label class="form-label"><span class="required">*</span>会议室</label><select class="select" data-f="room">${roomList.map(r => `<option value="${UI.esc(r.name)}" ${r.name === roomName ? 'selected' : ''}>${UI.esc(r.name)}（${r.capacity} 人）</option>`).join('')}</select></div>
        <div class="form-item"><label class="form-label"><span class="required">*</span>会议日期</label><input class="input" type="date" data-f="date" value="${dateVal}"></div>
        <div class="form-item"><label class="form-label"><span class="required">*</span>开始时间</label><input class="input" type="time" data-f="start" value="14:00"></div>
        <div class="form-item"><label class="form-label"><span class="required">*</span>结束时间</label><input class="input" type="time" data-f="end" value="15:00"></div>
      </div>
      <div class="form-item"><label class="form-label">参会人员</label><input class="input" data-f="attendees" placeholder="多个姓名用逗号分隔" value="${Biz.currentUser().name}"></div>
      <div class="form-item"><label class="form-label">备注</label><textarea class="textarea" data-f="remark" placeholder="会议说明（选填）"></textarea></div>`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-ok>提交预订</button>`,
    onMount(el, close) {
      el.querySelector('[data-ok]').addEventListener('click', () => {
        try {
          const title = el.querySelector('[data-f="title"]').value.trim();
          if (!title) throw new Error('请填写会议主题');
          const payload = {
            title, room: el.querySelector('[data-f="room"]').value, date: el.querySelector('[data-f="date"]').value,
            start: el.querySelector('[data-f="start"]').value, end: el.querySelector('[data-f="end"]').value,
            attendees: el.querySelector('[data-f="attendees"]').value.split(/[,，、\s]+/).filter(Boolean)
          };
          const m = bookRoom(Biz, payload);
          close(); UI.toast(`会议室预订成功：${m.room} ${m.date} ${m.start}-${m.end}`);
          if (st().tab !== 'room') { st().tab = 'room'; root.querySelectorAll('.biz-tab').forEach(t => t.classList.toggle('active', t.dataset.tab === 'room')); }
          refresh();
        } catch (e) { UI.toast(e.message, 'error'); }
      });
    }
  });
}

/* ================= 车辆 ================= */
function vehicleTab() {
  const list = Biz.all('vehicles');
  return `<div class="biza-vehicle-grid">${list.map(v => {
    const bookings = (v.bookings || []).filter(b => b.status !== '已取消');
    const current = bookings.find(b => b.date >= today());
    return `<div class="biza-vehicle">
      <div class="biza-vehicle-head"><div class="biza-vehicle-plate">${icon('car', 15)} ${UI.esc(v.plate)}</div>${UI.tag(v.status || '可用', v.status === '可用' ? 'green' : 'orange')}</div>
      <div class="biza-vehicle-meta">${UI.esc(v.model || '--')} · 司机 ${UI.esc(v.driver || '--')}</div>
      <div class="biza-vehicle-trip">${current ? `<div class="biza-trip"><span>${current.date}</span><b>${UI.esc(current.destination)}</b><span class="tag ${current.status === '已审批' ? 'tag-green' : 'tag-orange'}">${current.status}</span></div>` : '<div class="biza-trip empty">暂无预约行程</div>'}</div>
      <div class="biza-vehicle-actions">
        <button class="btn btn-xs btn-primary" data-act="book-vehicle" data-id="${v.id}">预约</button>
        ${current && current.status === '待审批' ? `<button class="btn btn-xs" data-act="approve-booking" data-vehicle="${v.id}" data-booking="${current.id}">审批</button>` : ''}
        ${bookings.length ? `<button class="btn btn-xs" data-act="vehicle-detail" data-id="${v.id}">行程</button>` : ''}
      </div>
    </div>`;
  }).join('')}</div>
  <div class="cf-section-title mt16">车辆预约记录</div>
  ${UI.table({
    className: 'cf-table biz-table', rowKey: 'id', onRowClick: false,
    columns: [
      { title: '车牌号', width: '120px', render: v => `<span class="mono">${UI.esc(v.plate)}</span>` },
      { title: '用车人', width: '110px', render: v => UI.esc((v.bookings || [])[0]?.applicant || '--') },
      { title: '目的地', render: v => UI.esc((v.bookings || [])[0]?.destination || '--') },
      { title: '用车日期', width: '120px', cellClass: 'mono text-2', render: v => (v.bookings || [])[0]?.date || '--' },
      { title: '时段', width: '130px', cellClass: 'mono text-2', render: v => { const b = (v.bookings || [])[0]; return b && b.start && b.end ? `${b.start}-${b.end}` : '全天'; } },
      { title: '状态', width: '96px', render: v => { const b = (v.bookings || [])[0]; return UI.tag(b ? b.status : '可用', b && b.status === '待审批' ? 'orange' : 'green'); } }
    ],
    rows: list.filter(v => (v.bookings || []).length), emptyText: '暂无预约记录'
  })}`;
}

function openVehicleForm(vehicleId = '') {
  const list = Biz.all('vehicles');
  UI.modal({
    title: '预约用车',
    size: 'sm',
    body: `<div class="form-grid">
        <div class="form-item"><label class="form-label"><span class="required">*</span>选择车辆</label><select class="select" data-f="vehicle">${list.map(v => `<option value="${v.id}" ${v.id === vehicleId ? 'selected' : ''}>${UI.esc(v.plate)} · ${UI.esc(v.model || '')} · ${v.status}</option>`).join('')}</select></div>
        <div class="form-item"><label class="form-label"><span class="required">*</span>用车日期</label><input class="input" type="date" data-f="date" value="${today()}"></div>
        <div class="form-item"><label class="form-label">开始时间</label><input class="input" type="time" data-f="start" value="09:00"></div>
        <div class="form-item"><label class="form-label">结束时间</label><input class="input" type="time" data-f="end" value="18:00"></div>
        <div class="form-item" style="grid-column:1/-1"><label class="form-label"><span class="required">*</span>目的地</label><input class="input" data-f="destination" placeholder="如：中建三局（武汉）"></div>
      </div>
      <div class="form-item"><label class="form-label">用车事由</label><textarea class="textarea" data-f="reason" placeholder="请说明用车事由"></textarea></div>
      <div class="notice-bar">${icon('git-branch', 14)}提交后自动发起「用车申请」审批流程（f022），审批通过后车辆状态更新为已预约。</div>`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-ok>提交预约</button>`,
    onMount(el, close) {
      el.querySelector('[data-ok]').addEventListener('click', () => {
        try {
          const res = bookVehicle(Biz, {
            vehicleId: el.querySelector('[data-f="vehicle"]').value, date: el.querySelector('[data-f="date"]').value,
            start: el.querySelector('[data-f="start"]').value, end: el.querySelector('[data-f="end"]').value,
            destination: el.querySelector('[data-f="destination"]').value.trim(), reason: el.querySelector('[data-f="reason"]').value.trim()
          });
          close(); UI.toast(`用车申请已提交（${res.instance.code}），待审批`);
          refresh();
        } catch (e) { UI.toast(e.message, 'error'); }
      });
    }
  });
}

/* ================= 访客 ================= */
function visitorTab() {
  let rows = Biz.all('visitors').slice().sort((a, b) => String(b.visitDate || '').localeCompare(String(a.visitDate || '')));
  const { q, status } = st();
  if (q) rows = rows.filter(v => `${v.name}${v.company}${v.host}${v.purpose}`.toLowerCase().includes(q.toLowerCase()));
  if (status) rows = rows.filter(v => v.status === status);
  return UI.table({
    className: 'cf-table biz-table', rowKey: 'id', onRowClick: false,
    columns: [
      { title: '来访人', width: '100px', render: v => `<b>${UI.esc(v.name)}</b>` },
      { title: '来访公司', render: v => UI.esc(v.company || '--') },
      { title: '联系电话', width: '130px', cellClass: 'mono text-2', render: v => UI.esc(v.phone || '--') },
      { title: '来访日期', width: '110px', cellClass: 'mono text-2', render: v => v.visitDate },
      { title: '来访事由', width: '130px', render: v => UI.esc(v.purpose || '--') },
      { title: '被访人', width: '110px', render: v => UI.esc(v.host || '--') },
      { title: '状态', width: '96px', render: v => UI.tag(v.status, v.status === '已完成' ? 'green' : v.status === '已预约' ? 'blue' : v.status === '已取消' ? 'gray' : 'orange') },
      { title: '操作', width: '200px', render: v => `<div class="biz-actions">
        ${v.status === '已预约' ? `<button class="btn btn-xs btn-primary" data-act="visitor-in" data-id="${v.id}">确认到访</button><button class="btn btn-xs" data-act="visitor-cancel" data-id="${v.id}">取消</button>` : ''}
        ${v.status === '已到访' ? `<button class="btn btn-xs" data-act="visitor-out" data-id="${v.id}">确认离开</button>` : ''}
        <button class="btn btn-xs" data-act="visitor-detail" data-id="${v.id}">查看</button></div>` }
    ],
    rows, emptyText: '暂无访客登记记录'
  });
}

/* ================= 资产 ================= */
function assetTab() {
  let rows = Biz.all('assets').slice();
  const { q, status, dept } = st();
  if (q) rows = rows.filter(a => `${a.code}${a.name}${a.keeper}${a.dept}`.toLowerCase().includes(q.toLowerCase()));
  if (status) rows = rows.filter(a => a.status === status);
  if (dept) rows = rows.filter(a => a.dept === dept);
  const depts = [...new Set(Biz.all('assets').map(a => a.dept))];
  return `<div class="biz-toolbar" style="border-top:none">
      <div class="search-box">${icon('search', 14)}<input data-q placeholder="搜索资产编号 / 名称 / 使用人" value="${UI.esc(st().q)}"></div>
      <select class="select" data-filter-status style="width:130px"><option value="">全部状态</option>${['使用中', '闲置', '维修中'].map(s => `<option ${st().status === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
      <select class="select" data-filter-dept style="width:150px"><option value="">全部部门</option>${depts.map(d => `<option ${st().dept === d ? 'selected' : ''}>${d}</option>`).join('')}</select>
      <button class="btn btn-sm" data-act="reset-filter">${icon('refresh-cw', 13)} 重置</button>
      <div class="spacer"></div>
      <button class="btn btn-sm" data-act="asset-check">${icon('clipboard-check', 13)} 发起盘点</button>
    </div>
    ${UI.table({
      className: 'cf-table biz-table', rowKey: 'id', onRowClick: false,
      columns: [
        { title: '资产编号', width: '130px', render: a => `<span class="mono text-2">${a.code}</span>` },
        { title: '资产名称', render: a => `<span class="biz-title">${UI.esc(a.name)}</span>` },
        { title: '类别', width: '100px', render: a => `<span class="tag tag-gray">${UI.esc(a.category || '--')}</span>` },
        { title: '所属部门', width: '140px', render: a => UI.esc(a.dept) },
        { title: '使用人', width: '100px', render: a => UI.esc(a.assignee || a.keeper || '--') },
        { title: '价值（元）', width: '120px', cellClass: 'cell-money', render: a => money(a.value) },
        { title: '状态', width: '96px', render: a => UI.tag(a.status, a.status === '使用中' ? 'green' : a.status === '维修中' ? 'orange' : 'gray') },
        { title: '最近盘点', width: '110px', cellClass: 'mono text-2', render: a => a.lastCheckAt || '--' },
        { title: '操作', width: '250px', render: a => `<div class="biz-actions">
          ${a.status === '闲置' ? `<button class="btn btn-xs btn-primary" data-act="asset-use" data-id="${a.id}">领用</button>` : ''}
          ${a.status === '使用中' ? `<button class="btn btn-xs" data-act="asset-return" data-id="${a.id}">归还</button>` : ''}
          ${a.status !== '维修中' ? `<button class="btn btn-xs" data-act="asset-repair" data-id="${a.id}">报修</button>` : `<button class="btn btn-xs btn-primary" data-act="asset-repaired" data-id="${a.id}">维修完成</button>`}
          <button class="btn btn-xs" data-act="asset-check-one" data-id="${a.id}">盘点</button>
          <button class="btn btn-xs" data-act="asset-detail" data-id="${a.id}">查看</button></div>` }
      ],
      rows, emptyText: '暂无资产台账数据'
    })}`;
}


/* ================= 第二轮：办公用品 / 后勤事务 ================= */
function supplyTab() {
  let rows = Biz.all('officeSupplies').slice();
  if (st().q) rows = rows.filter(s => `${s.name}${s.category}`.toLowerCase().includes(st().q.toLowerCase()));
  const alerts = supplyAlerts(Biz);
  return `<div class="biz-hint ${alerts.length ? 'warn' : ''}">${icon(alerts.length ? 'triangle-alert' : 'info', 13)}
      ${alerts.length ? `当前 ${alerts.length} 项用品低于安全库存：${alerts.map(a => a.name).join('、')}` : '办公用品库存充足'}
      <div class="spacer"></div><button class="btn btn-sm" data-act="new-supply">${icon('plus', 13)} 新增用品</button>
      <button class="btn btn-sm btn-primary" data-act="use-supply">${icon('package', 13)} 发起领用</button></div>
    ${UI.table({
      className: 'cf-table biz-table', rowKey: 'id', onRowClick: false,
      columns: [
        { title: '用品名称', render: s => `<span class="biz-title">${UI.esc(s.name)}</span>` },
        { title: '类别', width: '110px', render: s => `<span class="tag tag-gray">${UI.esc(s.category || '办公用品')}</span>` },
        { title: '库存 / 预警线', width: '170px', render: s => `<div class="biza-stock ${Number(s.stock) <= Number(s.warningLine) ? 'warn' : ''}"><b>${s.stock}</b>${UI.esc(s.unit || '')} / ${s.warningLine}</div>` },
        { title: '单价（元）', width: '110px', cellClass: 'cell-money', render: s => money(s.price) },
        { title: '库存金额（元）', width: '130px', cellClass: 'cell-money', render: s => money(Number(s.stock || 0) * Number(s.price || 0)) },
        { title: '状态', width: '100px', render: s => UI.tag(s.status, s.status === '库存预警' ? 'red' : 'green') },
        { title: '操作', width: '220px', render: s => `<div class="biz-actions">
          <button class="btn btn-xs btn-primary" data-act="use-supply" data-id="${s.id}">领用</button>
          <button class="btn btn-xs" data-act="replenish" data-id="${s.id}">补货</button>
          <button class="btn btn-xs" data-act="supply-flow" data-id="${s.id}">领用审批</button></div>` }
      ],
      rows, emptyText: '暂无办公用品'
    })}`;
}

function logisticsTab() {
  const sub = st().logi || 'reception';
  const subTabs = [['reception', '接待'], ['meal', '用餐'], ['express', '快递'], ['bus', '班车'], ['announcement', '公告']];
  const nav = `<div class="segmented sm" style="margin:0 0 12px">${subTabs.map(([k, label]) => `<span class="seg-item ${sub === k ? 'active' : ''}" data-logi="${k}">${label}</span>`).join('')}</div>`;
  if (sub === 'reception') return nav + receptionTab();
  if (sub === 'meal') return nav + mealTab();
  if (sub === 'express') return nav + expressTab();
  if (sub === 'bus') return nav + busTab();
  return nav + announcementTab();
}

function receptionTab() {
  const rows = Biz.all('receptions');
  return `<div class="biz-toolbar" style="border-top:none"><div class="spacer"></div><button class="btn btn-sm btn-primary" data-act="new-reception">${icon('plus', 13)} 发起接待申请</button></div>
    ${UI.table({
      className: 'cf-table biz-table', rowKey: 'id', onRowClick: false,
      columns: [
        { title: '接待主题', render: r => `<span class="biz-title">${UI.esc(r.title)}</span>` },
        { title: '来访人', width: '110px', render: r => UI.esc(r.visitorName || '--') },
        { title: '来访单位', width: '150px', render: r => UI.esc(r.company || '--') },
        { title: '接待预算（元）', width: '130px', cellClass: 'cell-money', render: r => money(r.budget) },
        { title: '日期', width: '110px', cellClass: 'mono text-2', render: r => r.date },
        { title: '状态', width: '96px', render: r => UI.tag(r.status, r.status === '已审批' ? 'green' : r.status === '待审批' ? 'orange' : 'gray') },
        { title: '操作', width: '160px', render: r => `<div class="biz-actions">${r.status === '待审批' ? `<button class="btn btn-xs btn-primary" data-act="approve-admin-flow" data-inst="${r.instanceId || ''}">审批</button>` : ''}<button class="btn btn-xs" data-act="admin-reception-detail" data-id="${r.id}">详情</button></div>` }
      ],
      rows, emptyText: '暂无接待记录'
    })}`;
}

function mealTab() {
  const rows = Biz.all('meals');
  return `<div class="biz-toolbar" style="border-top:none"><div class="spacer"></div><button class="btn btn-sm btn-primary" data-act="new-meal">${icon('plus', 13)} 发起用餐申请</button></div>
    ${UI.table({
      className: 'cf-table biz-table', rowKey: 'id', onRowClick: false,
      columns: [
        { title: '用餐事由', render: m => `<span class="biz-title">${UI.esc(m.title)}</span>` },
        { title: '用餐人数', width: '100px', cellClass: 'cell-center', render: m => m.people },
        { title: '预算（元）', width: '120px', cellClass: 'cell-money', render: m => money(m.budget) },
        { title: '日期', width: '110px', class: 'mono text-2', render: m => m.date },
        { title: '申请人', width: '100px', render: m => UI.esc(m.applicant) },
        { title: '状态', width: '96px', render: m => UI.tag(m.status, m.status === '已审批' ? 'green' : m.status === '待审批' ? 'orange' : 'gray') },
        { title: '操作', width: '150px', render: m => `<div class="biz-actions">${m.status === '待审批' ? `<button class="btn btn-xs btn-primary" data-act="approve-admin-flow" data-inst="${m.instanceId || ''}">审批</button>` : ''}<button class="btn btn-xs" data-act="admin-meal-detail" data-id="${m.id}">详情</button></div>` }
      ],
      rows, emptyText: '暂无用餐记录'
    })}`;
}

function expressTab() {
  const rows = Biz.all('express');
  return `<div class="biz-toolbar" style="border-top:none"><div class="spacer"></div><button class="btn btn-sm btn-primary" data-act="new-express">${icon('plus', 13)} 发起寄送申请</button></div>
    ${UI.table({
      className: 'cf-table biz-table', rowKey: 'id', onRowClick: false,
      columns: [
        { title: '快递单号', width: '150px', render: e => `<span class="mono text-2">${e.trackingNo}</span>` },
        { title: '寄件人', width: '100px', render: e => UI.esc(e.sender) },
        { title: '收件单位', width: '180px', render: e => UI.esc(e.receiver) },
        { title: '类型', width: '90px', render: e => UI.esc(e.type || '--') },
        { title: '运费（元）', width: '100px', cellClass: 'cell-money', render: e => money(e.fee) },
        { title: '状态', width: '96px', render: e => UI.tag(e.status, e.status === '已签收' ? 'green' : e.status === '运输中' ? 'blue' : 'orange') },
        { title: '操作', width: '120px', render: e => e.status !== '已签收' ? `<button class="btn btn-xs btn-primary" data-act="express-sign" data-id="${e.id}">确认签收</button>` : '<span class="text-3 f12">已签收</span>' }
      ],
      rows, emptyText: '暂无快递记录'
    })}`;
}

function busTab() {
  const rows = Biz.all('buses');
  return `<div class="biz-toolbar" style="border-top:none"><div class="spacer"></div><button class="btn btn-sm btn-primary" data-act="book-bus">${icon('bus', 13)} 预定班车</button></div>
    ${UI.table({
      className: 'cf-table biz-table', rowKey: 'id', onRowClick: false,
      columns: [
        { title: '班车线路', render: b => `<span class="biz-title">${UI.esc(b.line)}</span>` },
        { title: '发车时间', width: '110px', class: 'mono text-2', render: b => b.departure },
        { title: '车牌号', width: '110px', render: b => `<span class="mono">${UI.esc(b.plate)}</span>` },
        { title: '司机', width: '100px', render: b => UI.esc(b.driver) },
        { title: '余座', width: '140px', render: b => `${Number(b.seats || 0) - Number(b.reserved || 0)} / ${b.seats} 座` },
        { title: '状态', width: '100px', render: b => UI.tag(b.status || '正常运行', 'green') }
      ],
      rows, emptyText: '暂无班车'
    })}`;
}

function announcementTab() {
  const rows = Biz.all('announcements');
  return `<div class="biz-toolbar" style="border-top:none"><div class="spacer"></div><button class="btn btn-sm btn-primary" data-act="new-announcement">${icon('plus', 13)} 发起公告发布</button></div>
    ${UI.table({
      className: 'cf-table biz-table', rowKey: 'id', onRowClick: false,
      columns: [
        { title: '公告标题', render: a => `<span class="biz-title">${a.top ? '<span class="tag tag-red" style="margin-right:5px">置顶</span>' : ''}${UI.esc(a.title)}</span>` },
        { title: '类型', width: '90px', render: a => UI.esc(a.type) },
        { title: '发布部门', width: '140px', render: a => UI.esc(a.publisher) },
        { title: '发布日期', width: '110px', cellClass: 'mono text-2', render: a => a.publishDate },
        { title: '阅读量', width: '90px', cellClass: 'cell-center', render: a => a.views },
        { title: '状态', width: '96px', render: a => UI.tag(a.status, a.status === '已发布' ? 'green' : 'orange') }
      ],
      rows, emptyText: '暂无公告'
    })}`;
}

function openSupplyForm(supplyId = '') {
  const rows = Biz.all('officeSupplies');
  UI.modal({
    title: '发起办公用品领用（f087）', size: 'sm',
    body: `<div class="form-grid"><div class="form-item"><label class="form-label"><span class="required">*</span>办公用品</label><select class="select" data-f="supply">${rows.map(s => `<option value="${s.id}" ${s.id === supplyId ? 'selected' : ''}>${UI.esc(s.name)}（库存 ${s.stock}${s.unit || ''}）</option>`).join('')}</select></div>
      <div class="form-item"><label class="form-label"><span class="required">*</span>领用数量</label><input class="input" type="number" min="1" data-f="qty" value="5"></div></div>
      <div class="form-item"><label class="form-label">领用事由</label><input class="input" data-f="reason" placeholder="如：部门日常办公使用"></div>
      <div class="notice-bar">${icon('info', 14)}提交后发起办公用品领用审批（f087），审批通过后自动扣减库存。</div>`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-ok>提交领用申请</button>`,
    onMount(el, close) {
      el.querySelector('[data-ok]').addEventListener('click', () => {
        try {
          const s = Biz.get('officeSupplies', el.querySelector('[data-f="supply"]').value);
          const qty = Number(el.querySelector('[data-f="qty"]').value) || 0;
          if (!(qty > 0)) throw new Error('领用数量必须大于 0');
          if (qty > Number(s.stock || 0)) throw new Error(`「${s.name}」库存不足（当前 ${s.stock}${s.unit || ''}）`);
          submitAdminFlow(Biz, 'f087', { title: `办公用品领用：${s.name} × ${qty}`, amount: 0, related: { entity: 'officeSupplies', id: s.id }, form: { supplyId: s.id, supplyName: s.name, qty, reason: el.querySelector('[data-f="reason"]').value.trim(), unit: s.unit } });
          close(); UI.toast('领用申请已提交（f087）'); refresh();
        } catch (e) { UI.toast(e.message, 'error'); }
      });
    }
  });
}

function openReceptionForm() {
  UI.modal({
    title: '发起接待申请（f085）', size: 'sm',
    body: `<div class="form-item"><label class="form-label"><span class="required">*</span>接待主题</label><input class="input" data-f="title" placeholder="如：中建三局客户来访接待"></div>
      <div class="form-grid"><div class="form-item"><label class="form-label">来访人</label><input class="input" data-f="visitor"></div>
      <div class="form-item"><label class="form-label">来访单位</label><input class="input" data-f="company" value="中建三局"></div>
      <div class="form-item"><label class="form-label">接待预算（元）</label><input class="input" type="number" min="0" data-f="budget" value="6000"></div>
      <div class="form-item"><label class="form-label">接待日期</label><input class="input" type="date" data-f="date" value="${today()}"></div></div>`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-ok>提交接待申请</button>`,
    onMount(el, close) {
      el.querySelector('[data-ok]').addEventListener('click', () => {
        try {
          const title = el.querySelector('[data-f="title"]').value.trim();
          if (!title) throw new Error('请填写接待主题');
          const rec = createReception(Biz, { title, visitorName: el.querySelector('[data-f="visitor"]').value.trim() || '--', company: el.querySelector('[data-f="company"]').value, budget: Number(el.querySelector('[data-f="budget"]').value) || 0, date: el.querySelector('[data-f="date"]').value, attendees: 4, level: 'A' });
          submitAdminFlow(Biz, 'f085', { title: `接待申请：${title}`, amount: rec.budget, related: { entity: 'receptions', id: rec.id }, form: { title, company: rec.company, budget: rec.budget } });
          close(); UI.toast('接待申请已提交（f085）'); refresh();
        } catch (e) { UI.toast(e.message, 'error'); }
      });
    }
  });
}

function openMealForm() {
  UI.modal({
    title: '发起用餐申请（f086）', size: 'sm',
    body: `<div class="form-item"><label class="form-label"><span class="required">*</span>用餐事由</label><input class="input" data-f="title" placeholder="如：客户接待用餐"></div>
      <div class="form-grid"><div class="form-item"><label class="form-label">用餐人数</label><input class="input" type="number" min="1" data-f="people" value="8"></div>
      <div class="form-item"><label class="form-label">用餐预算（元）</label><input class="input" type="number" min="0" data-f="budget" value="1200"></div>
      <div class="form-item"><label class="form-label">用餐日期</label><input class="input" type="date" data-f="date" value="${today()}"></div></div>`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-ok>提交用餐申请</button>`,
    onMount(el, close) {
      el.querySelector('[data-ok]').addEventListener('click', () => {
        try {
          const title = el.querySelector('[data-f="title"]').value.trim();
          if (!title) throw new Error('请填写用餐事由');
          const meal = createMeal(Biz, { title, people: Number(el.querySelector('[data-f="people"]').value) || 1, budget: Number(el.querySelector('[data-f="budget"]').value) || 0, date: el.querySelector('[data-f="date"]').value });
          submitAdminFlow(Biz, 'f086', { title: `用餐申请：${title}`, amount: meal.budget, related: { entity: 'meals', id: meal.id }, form: { people: meal.people, budget: meal.budget } });
          close(); UI.toast('用餐申请已提交（f086）'); refresh();
        } catch (e) { UI.toast(e.message, 'error'); }
      });
    }
  });
}

function openExpressForm() {
  UI.modal({
    title: '发起快递寄送（f088）', size: 'sm',
    body: `<div class="form-grid"><div class="form-item"><label class="form-label">收件单位</label><input class="input" data-f="receiver" value="中建三局"></div>
      <div class="form-item"><label class="form-label">寄件类型</label><select class="select" data-f="type"><option>文件</option><option>合同</option><option>资料</option></select></div>
      <div class="form-item" style="grid-column:1/-1"><label class="form-label">收件地址</label><input class="input" data-f="address" value="北京市朝阳区中建大厦"></div>
      <div class="form-item"><label class="form-label">预计运费（元）</label><input class="input" type="number" min="0" data-f="fee" value="22"></div></div>`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-ok>提交寄送申请</button>`,
    onMount(el, close) {
      el.querySelector('[data-ok]').addEventListener('click', () => {
        try {
          submitAdminFlow(Biz, 'f088', { title: `快递寄送：${el.querySelector('[data-f="receiver"]').value}`, amount: 0, form: { receiver: el.querySelector('[data-f="receiver"]').value, type: el.querySelector('[data-f="type"]').value, address: el.querySelector('[data-f="address"]').value, fee: Number(el.querySelector('[data-f="fee"]').value) || 0 } });
          close(); UI.toast('快递寄送申请已提交（f088）'); refresh();
        } catch (e) { UI.toast(e.message, 'error'); }
      });
    }
  });
}

function openBusBookForm() {
  const list = Biz.all('buses');
  UI.modal({
    title: '班车预定（f089）', size: 'sm',
    body: `<div class="form-grid"><div class="form-item"><label class="form-label">班车线路</label><select class="select" data-f="bus">${list.map(b => `<option value="${b.id}">${UI.esc(b.line)}（余 ${Number(b.seats || 0) - Number(b.reserved || 0)} 座）</option>`).join('')}</select></div>
      <div class="form-item"><label class="form-label">预定人数</label><input class="input" type="number" min="1" data-f="people" value="2"></div></div>`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-ok>提交预定</button>`,
    onMount(el, close) {
      el.querySelector('[data-ok]').addEventListener('click', () => {
        try {
          const bus = Biz.get('buses', el.querySelector('[data-f="bus"]').value);
          const people = Number(el.querySelector('[data-f="people"]').value) || 0;
          if (!(people > 0)) throw new Error('预定人数必须大于 0');
          if (Number(bus.reserved || 0) + people > Number(bus.seats || 0)) throw new Error('班车余座不足');
          submitAdminFlow(Biz, 'f089', { title: `班车预定：${bus.line} · ${people} 人`, amount: 0, related: { entity: 'buses', id: bus.id }, form: { busId: bus.id, people } });
          close(); UI.toast('班车预定已提交（f089）'); refresh();
        } catch (e) { UI.toast(e.message, 'error'); }
      });
    }
  });
}

function openAnnouncementForm() {
  UI.modal({
    title: '发起公告发布（f090）', size: 'sm',
    body: `<div class="form-item"><label class="form-label"><span class="required">*</span>公告标题</label><input class="input" data-f="title"></div>
      <div class="form-grid"><div class="form-item"><label class="form-label">公告类型</label><select class="select" data-f="type"><option>通知</option><option>公告</option><option>制度</option></select></div>
      <div class="form-item"><label class="form-label">发布部门</label><input class="input" data-f="publisher" value="${UI.esc(Biz.currentUser().dept)}"></div></div>`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-ok>提交发布申请</button>`,
    onMount(el, close) {
      el.querySelector('[data-ok]').addEventListener('click', () => {
        try {
          const title = el.querySelector('[data-f="title"]').value.trim();
          if (!title) throw new Error('请填写公告标题');
          const rec = createAnnouncement(Biz, { title, type: el.querySelector('[data-f="type"]').value, publisher: el.querySelector('[data-f="publisher"]').value });
          submitAdminFlow(Biz, 'f090', { title: `公告发布：${title}`, amount: 0, related: { entity: 'announcements', id: rec.id }, form: { title, type: rec.type } });
          close(); UI.toast('公告发布申请已提交（f090）'); refresh();
        } catch (e) { UI.toast(e.message, 'error'); }
      });
    }
  });
}

function openAdminFlow(instanceId) {
  if (!instanceId) return UI.toast('未找到关联审批流程，请至流程中心处理', 'warn');
  UI.modal({
    title: '审批流程', size: 'lg', body: flowTrailHTML(Biz, instanceId, { actions: true }),
    foot: `<button class="btn" data-close>关闭</button><button class="btn btn-primary" data-flow-all>同意（全部节点）</button>`,
    onMount(el, close) {
      bindFlowActions(el, Biz, instanceId, () => { close(); refresh(); });
      el.querySelector('[data-flow-all]').addEventListener('click', () => { try { approveInstance(Biz, instanceId, '同意（行政资源审批）'); UI.toast('审批通过，台账已回写'); close(); refresh(); } catch (e) { UI.toast(e.message, 'error'); } });
    }
  });
}

/* ================= 主渲染 ================= */
function bodyHTML() {
  const tab = st().tab;
  if (tab === 'room') return roomTab();
  if (tab === 'vehicle') return vehicleTab();
  if (tab === 'visitor') return visitorTab();
  if (tab === 'supply') return supplyTab();
  if (tab === 'logistics') return logisticsTab();
  return assetTab();
}

function toolbarHTML() {
  const tab = st().tab;
  if (tab === 'room') {
    return `<div class="biz-toolbar"><span class="f12 text-3">查看日期</span><input class="input" type="date" data-room-date value="${st().roomDate}" style="width:160px">
      <button class="btn btn-sm ${st().mine ? 'btn-primary' : ''}" data-act="toggle-mine">${icon('user', 13)} 我的会议</button>
      <button class="btn btn-sm" data-act="reset-filter">${icon('refresh-cw', 13)} 刷新</button><div class="spacer"></div><span class="table-tip">共 ${rooms(Biz).length} 间会议室 · 预订自动校验时段冲突</span></div>`;
  }
  if (tab === 'vehicle') {
    return `<div class="biz-toolbar"><div class="search-box">${icon('search', 14)}<input data-q placeholder="搜索车牌 / 目的地" value="${UI.esc(st().q)}"></div><button class="btn btn-sm" data-act="reset-filter">${icon('refresh-cw', 13)} 刷新</button><div class="spacer"></div><span class="table-tip">用车申请需经行政服务部审批（f022）</span></div>`;
  }
  if (tab === 'visitor') {
    return `<div class="biz-toolbar"><div class="search-box">${icon('search', 14)}<input data-q placeholder="搜索来访人 / 公司 / 被访人" value="${UI.esc(st().q)}"></div>
      <select class="select" data-filter-status style="width:140px"><option value="">全部状态</option>${['已预约', '已到访', '已完成', '已取消'].map(s => `<option ${st().status === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
      <button class="btn btn-sm" data-act="reset-filter">${icon('refresh-cw', 13)} 重置</button><div class="spacer"></div><span class="table-tip">访客登记后自动通知被访人</span></div>`;
  }
  if (tab === 'supply') {
    return `<div class="biz-toolbar"><div class="search-box">${icon('search', 14)}<input data-q placeholder="搜索办公用品名称 / 类别" value="${UI.esc(st().q)}"></div>
      <button class="btn btn-sm" data-act="reset-filter">${icon('refresh-cw', 13)} 刷新</button><div class="spacer"></div>
      <span class="table-tip">库存低于安全库存自动预警 · 领用审批通过后自动扣减库存</span></div>`;
  }
  if (tab === 'logistics') {
    const subs = [['reception', '接待'], ['meal', '用餐'], ['express', '快递'], ['bus', '班车'], ['announcement', '公告']];
    return `<div class="biz-toolbar" style="gap:6px">${subs.map(([k, label]) => `<button class="btn btn-sm ${st().logi === k ? 'btn-primary' : ''}" data-logi="${k}">${label}</button>`).join('')}
      <div class="spacer"></div><span class="table-tip">后勤事务申请均可发起行政服务部审批流程</span></div>`;
  }
  return '';
}

let root = null;
function refresh() {
  document.querySelector('#bizaStats').innerHTML = statHTML();
  document.querySelector('#bizaToolbar').innerHTML = toolbarHTML();
  document.querySelector('#bizaBody').innerHTML = bodyHTML();
  bindInputs();
}
function bindInputs() {
  const q = document.querySelector('#bizaToolbar [data-q]');
  if (q) {
    q.addEventListener('input', () => { st().q = q.value.trim(); document.querySelector('#bizaBody').innerHTML = bodyHTML(); });
  }
  const sel = document.querySelector('#bizaToolbar [data-filter-status]');
  if (sel) sel.addEventListener('change', () => { st().status = sel.value; document.querySelector('#bizaBody').innerHTML = bodyHTML(); });
  const dept = document.querySelector('#bizaBody [data-filter-dept]');
  if (dept) dept.addEventListener('change', () => { st().dept = dept.value; document.querySelector('#bizaBody').innerHTML = bodyHTML(); bindInputs(); });
  const q2 = document.querySelector('#bizaBody [data-q]');
  if (q2) q2.addEventListener('input', () => { st().q = q2.value.trim(); document.querySelector('#bizaBody').innerHTML = bodyHTML(); bindInputs(); });
  const s2 = document.querySelector('#bizaBody [data-filter-status]');
  if (s2) s2.addEventListener('change', () => { st().status = s2.value; document.querySelector('#bizaBody').innerHTML = bodyHTML(); bindInputs(); });
  const rd = document.querySelector('#bizaToolbar [data-room-date]');
  if (rd) rd.addEventListener('change', () => { st().roomDate = rd.value; refresh(); });
}

function openVisitorForm() {
  UI.modal({
    title: '访客登记', size: 'sm',
    body: `<div class="form-grid">
        <div class="form-item"><label class="form-label"><span class="required">*</span>来访人姓名</label><input class="input" data-f="name" placeholder="请输入来访人姓名"></div>
        <div class="form-item"><label class="form-label"><span class="required">*</span>联系电话</label><input class="input" data-f="phone" placeholder="请输入联系电话"></div>
        <div class="form-item"><label class="form-label"><span class="required">*</span>来访公司</label><input class="input" data-f="company" placeholder="如：中建三局集团有限公司"></div>
        <div class="form-item"><label class="form-label"><span class="required">*</span>来访日期</label><input class="input" type="date" data-f="visitDate" value="${today()}"></div>
        <div class="form-item"><label class="form-label">来访事由</label><select class="select" data-f="purpose">${['方案交流', '合同洽谈', '项目验收', '商务拜访', '其他'].map(p => `<option>${p}</option>`).join('')}</select></div>
        <div class="form-item"><label class="form-label">被访人</label><select class="select" data-f="host">${Biz.userOptions().map(u => `<option ${u === Biz.currentUser().name ? 'selected' : ''}>${u}</option>`).join('')}</select></div>
      </div>
      <div class="form-item"><label class="form-label">备注</label><textarea class="textarea" data-f="remark" placeholder="选填"></textarea></div>`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-ok>提交登记</button>`,
    onMount(el, close) {
      el.querySelector('[data-ok]').addEventListener('click', () => {
        try {
          const name = el.querySelector('[data-f="name"]').value.trim();
          if (!name) throw new Error('请填写来访人姓名');
          const company = el.querySelector('[data-f="company"]').value.trim();
          if (!company) throw new Error('请填写来访公司');
          addVisitor(Biz, {
            name, phone: el.querySelector('[data-f="phone"]').value.trim() || '--', company,
            visitDate: el.querySelector('[data-f="visitDate"]').value, purpose: el.querySelector('[data-f="purpose"]').value,
            host: el.querySelector('[data-f="host"]').value, remark: el.querySelector('[data-f="remark"]').value.trim()
          });
          close(); UI.toast('访客登记成功，已通知被访人'); refresh();
        } catch (e) { UI.toast(e.message, 'error'); }
      });
    }
  });
}

function openAssetForm() {
  UI.modal({
    title: '新增资产', size: 'sm',
    body: `<div class="form-grid">
        <div class="form-item"><label class="form-label"><span class="required">*</span>资产名称</label><input class="input" data-f="name" placeholder="如：ThinkPad 笔记本"></div>
        <div class="form-item"><label class="form-label">资产类别</label><select class="select" data-f="category">${['IT 设备', '办公设备', '会议设备', '办公家具'].map(c => `<option>${c}</option>`).join('')}</select></div>
        <div class="form-item"><label class="form-label">所属部门</label><select class="select" data-f="dept">${Biz.all('budgets').map(b => `<option ${b.dept === Biz.currentUser().dept ? 'selected' : ''}>${b.dept}</option>`).join('')}</select></div>
        <div class="form-item"><label class="form-label"><span class="required">*</span>资产价值（元）</label><input class="input" type="number" min="1" step="0.01" data-f="value" value="5000"></div>
        <div class="form-item"><label class="form-label">使用人</label><select class="select" data-f="assignee">${Biz.userOptions().map(u => `<option ${u === Biz.currentUser().name ? 'selected' : ''}>${u}</option>`).join('')}</select></div>
        <div class="form-item"><label class="form-label">状态</label><select class="select" data-f="status"><option>闲置</option><option>使用中</option></select></div>
      </div>`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-ok>保存</button>`,
    onMount(el, close) {
      el.querySelector('[data-ok]').addEventListener('click', () => {
        try {
          const name = el.querySelector('[data-f="name"]').value.trim();
          const value = Number(el.querySelector('[data-f="value"]').value);
          if (!name) throw new Error('请填写资产名称');
          if (!(value > 0)) throw new Error('资产价值必须大于 0');
          Biz.create('assets', {
            code: Biz.nextCode('ZC', 'asset'), name, category: el.querySelector('[data-f="category"]').value,
            dept: el.querySelector('[data-f="dept"]').value, keeper: el.querySelector('[data-f="assignee"]').value,
            value, status: el.querySelector('[data-f="status"]').value, buyDate: today(),
            assignee: el.querySelector('[data-f="assignee"]').value,
            records: [{ time: today(), action: '入库', user: Biz.currentUser().name, note: '新增资产入库登记' }]
          });
          Biz.audit('行政', `新增资产：${name}`);
          close(); UI.toast('资产已登记'); refresh();
        } catch (e) { UI.toast(e.message, 'error'); }
      });
    }
  });
}

export default {
  render(ctx) {
    if (!Biz.can('admin')) return `<div class="page"><div class="empty-state" style="padding:90px 0"><div class="empty-icon">${icon('lock', 30)}</div><div class="empty-title">暂无行政资源访问权限</div><div class="empty-desc">当前角色（${UI.esc(Biz.currentUser().role)}）未开通行政管理权限，可在头像菜单切换演示角色</div></div></div>`;
    ensureAdminSeed(Biz);
    state = { tab: (ctx.query && ctx.query.tab) || 'room', q: '', status: '', dept: '', roomDate: today(), mine: false, logi: 'reception' };
    root = null;
    return `<div class="page biz-page biza-page">
      <div class="page-head">
        <div><div class="page-title">行政资源</div><div class="page-desc">会议室冲突预订、车辆预约审批（f022）、访客登记、资产台账与盘点，行政资源一站式管理</div></div>
        <div class="spacer"></div>
        <button class="btn" data-act="goto-portal">${icon('building-2', 14)} 行政门户</button>
        <button class="btn" data-act="export">${icon('download', 14)} 导出</button>
        <button class="btn btn-primary" data-head-act="new">${icon('plus', 14)} ${HEAD_LABEL[st().tab]}</button>
      </div>
      <div id="bizaStats">${statHTML()}</div>
      <section class="card biz-center">
        <div class="biz-tabs">${TABS.map(t => `<div class="biz-tab ${st().tab === t.key ? 'active' : ''}" data-tab="${t.key}">${icon(t.icon, 14)}${t.label}</div>`).join('')}</div>
        <div id="bizaToolbar">${toolbarHTML()}</div>
        <div id="bizaBody">${bodyHTML()}</div>
      </section>
    </div>`;
  },

  mount(ctx) {
    root = document.querySelector('.biza-page');
    if (!root) return;
    bindInputs();

    const setHead = () => {
      const btn = root.querySelector('[data-head-act="new"]');
      if (btn) btn.innerHTML = `${icon('plus', 14)} ${HEAD_LABEL[st().tab]}`;
    };

    root.querySelector('.page-head').addEventListener('click', (e) => {
      const head = e.target.closest('[data-head-act]');
      if (head && head.dataset.headAct === 'new') {
        if (st().tab === 'room') openBookForm();
        else if (st().tab === 'vehicle') openVehicleForm();
        else if (st().tab === 'visitor') openVisitorForm();
        else if (st().tab === 'supply') openSupplyForm();
        else if (st().tab === 'logistics') {
          const m = { reception: openReceptionForm, meal: openMealForm, express: openExpressForm, bus: openBusBookForm, announcement: openAnnouncementForm }[st().logi] || openReceptionForm;
          m();
        }
        else openAssetForm();
      }
    });

    root.addEventListener('click', (e) => {
      const tab = e.target.closest('.biz-tab');
      if (tab) {
        st().tab = tab.dataset.tab; st().q = ''; st().status = ''; st().dept = '';
        root.querySelectorAll('.biz-tab').forEach(t => t.classList.toggle('active', t === tab));
        setHead();
        document.querySelector('#bizaToolbar').innerHTML = toolbarHTML();
        document.querySelector('#bizaBody').innerHTML = bodyHTML();
        bindInputs();
        return;
      }
      const logi = e.target.closest('[data-logi]');
      if (logi) { st().logi = logi.dataset.logi; document.querySelector('#bizaBody').innerHTML = bodyHTML(); return; }
      const el = e.target.closest('[data-act]');
      if (!el) return;
      const act = el.dataset.act; const id = el.dataset.id;
      try {
        if (act === 'reset-filter') { st().q = ''; st().status = ''; st().dept = ''; refresh(); }
        else if (act === 'toggle-mine') { st().mine = !st().mine; refresh(); }
        else if (act === 'goto-portal') navigate('/portal/admin');
        else if (act === 'export') {
          const map = { room: ['meetings', '会议预订'], vehicle: ['vehicles', '车辆台账'], visitor: ['visitors', '访客登记'], asset: ['assets', '资产台账'], supply: ['officeSupplies', '办公用品'], logistics: ['receptions', '后勤事务'] };
          const [entity, label] = map[st().tab] || ['meetings', '行政数据'];
          exportRows(Biz, '行政资源-' + label, entity, Biz.all(entity));
        }
        else if (act === 'new-meeting' || act === 'book-room') openBookForm(el.dataset.room || '');
        else if (act === 'cancel-meeting') {
          UI.confirm({ title: '取消会议', text: '确认取消该会议预订？取消后该时段将释放。', danger: true, onOk() { cancelMeeting(Biz, id); UI.toast('会议已取消'); refresh(); } });
        }
        else if (act === 'meeting-detail') {
          const m = Biz.get('meetings', id);
          UI.modal({
            title: '会议详情', size: 'sm',
            body: `<div class="detail-list">${[['会议主题', m.title], ['会议室', m.room], ['日期', m.date], ['时段', `${m.start}-${m.end}`], ['召集人', m.organizer], ['参会人', (m.attendees || []).join('、') || '--'], ['会议类型', m.type || '现场会议'], ['状态', m.status]].map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${v}</b></div>`).join('')}</div>`,
            foot: `<button class="btn" data-close>关闭</button>`
          });
        }
        else if (act === 'book-vehicle') openVehicleForm(el.dataset.id);
        else if (act === 'vehicle-detail') {
          const v = Biz.get('vehicles', el.dataset.id);
          UI.modal({
            title: `车辆行程 · ${v.plate}`, size: 'sm',
            body: (v.bookings || []).length ? UI.table({ columns: [{ title: '用车人', key: 'applicant' }, { title: '目的地', key: 'destination' }, { title: '日期', width: '110px', key: 'date' }, { title: '状态', width: '90px', render: b => UI.tag(b.status, b.status === '已审批' ? 'green' : b.status === '待审批' ? 'orange' : 'gray') }], rows: v.bookings, onRowClick: false }) : UI.empty('暂无行程记录'),
            foot: `<button class="btn" data-close>关闭</button>`
          });
        }
        else if (act === 'approve-booking') {
          const v = Biz.get('vehicles', el.dataset.vehicle);
          const booking = (v.bookings || []).find(b => b.id === el.dataset.booking);
          if (!booking || !booking.instanceId) { UI.toast('未找到关联用车审批流程，请至流程中心处理', 'warn'); return; }
          UI.modal({
            title: '用车审批', size: 'lg', body: flowTrailHTML(Biz, booking.instanceId, { actions: true }),
            foot: `<button class="btn" data-close>关闭</button><button class="btn btn-primary" data-flow-all>同意（全部节点）</button>`,
            onMount(mEl, close) {
              bindFlowActions(mEl, Biz, booking.instanceId, () => { close(); refresh(); });
              mEl.querySelector('[data-flow-all]').addEventListener('click', () => { try { approveInstance(Biz, booking.instanceId, '同意（行政资源审批）'); UI.toast('用车审批通过'); close(); refresh(); } catch (err) { UI.toast(err.message, 'error'); } });
            }
          });
        }
        else if (act === 'visitor-in') { moveVisitor(Biz, id, '已到访'); UI.toast('已确认到访'); refresh(); }
        else if (act === 'visitor-out') { moveVisitor(Biz, id, '已完成'); UI.toast('访客已离开，接待完成'); refresh(); }
        else if (act === 'visitor-cancel') { UI.confirm({ title: '取消访客登记', text: '确认取消该访客登记？', danger: true, onOk() { moveVisitor(Biz, id, '已取消'); UI.toast('已取消访客登记'); refresh(); } }); }
        else if (act === 'visitor-detail') {
          const v = Biz.get('visitors', id);
          UI.modal({
            title: '访客详情', size: 'sm',
            body: `<div class="detail-list">${[['来访人', v.name], ['来访公司', v.company], ['联系电话', v.phone], ['来访日期', v.visitDate], ['来访事由', v.purpose], ['被访人', v.host], ['状态', v.status]].map(([k, val]) => `<div class="detail-row"><span>${k}</span><b>${val}</b></div>`).join('')}</div>`,
            foot: `<button class="btn" data-close>关闭</button>`
          });
        }
        else if (act === 'asset-use') { moveAsset(Biz, id, '领用', { user: Biz.currentUser().name, note: '资产领用登记' }); UI.toast('资产领用成功'); refresh(); }
        else if (act === 'asset-return') { moveAsset(Biz, id, '归还', { note: '资产归还入库' }); UI.toast('资产已归还入库'); refresh(); }
        else if (act === 'asset-repair') { moveAsset(Biz, id, '维修', { note: '资产报修' }); UI.toast('已提交报修，资产状态更新为维修中'); refresh(); }
        else if (act === 'asset-repaired') { moveAsset(Biz, id, '维修完成', { note: '维修完成' }); UI.toast('维修完成，资产恢复使用'); refresh(); }
        else if (act === 'asset-check-one') { moveAsset(Biz, id, '盘点', { note: '单件资产盘点确认' }); UI.toast('资产盘点完成'); refresh(); }
        else if (act === 'asset-check') {
          UI.modal({
            title: '发起资产盘点', size: 'sm',
            body: `<div class="notice-bar">${icon('info', 14)}盘点将覆盖所选部门全部在册资产，盘点完成后写入资产台账并生成审计记录。</div>
              <div class="form-item mt16"><label class="form-label"><span class="required">*</span>盘点部门</label><select class="select" data-f="dept">${[...new Set(Biz.all('assets').map(a => a.dept))].map(d => `<option>${d}</option>`).join('')}</select></div>`,
            foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-ok>开始盘点</button>`,
            onMount(mEl, close) {
              mEl.querySelector('[data-ok]').addEventListener('click', () => {
                const dept = mEl.querySelector('[data-f="dept"]').value;
                const list = Biz.all('assets').filter(a => a.dept === dept);
                list.forEach(a => Biz.update('assets', a.id, { lastCheckAt: today() }));
                Biz.audit('行政', `发起资产盘点：${dept}，共 ${list.length} 件资产`);
                Biz.notify({ type: '行政', title: `资产盘点完成：${dept}`, detail: `共盘点 ${list.length} 件资产`, link: '/admin/facility' });
                close(); UI.toast(`已完成「${dept}」${list.length} 件资产盘点`); refresh();
              });
            }
          });
        }
        else if (act === 'asset-detail') {
          const a = Biz.get('assets', id);
          UI.modal({
            title: `资产详情 · ${a.name}`, size: 'sm',
            body: `<div class="detail-list">${[['资产编号', a.code], ['资产名称', a.name], ['类别', a.category], ['所属部门', a.dept], ['使用人', a.assignee || '--'], ['资产价值', money(a.value) + ' 元'], ['购入日期', date(a.buyDate)], ['当前状态', a.status], ['最近盘点', a.lastCheckAt || '--']].map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${v}</b></div>`).join('')}</div>
              <div class="cf-section-title mt16">流转记录</div>
              <div class="timeline">${(a.records || []).map((r, i) => `<div class="timeline-item ${i === 0 ? 'active' : 'done'}"><span class="timeline-dot"></span><div class="timeline-title">${r.action} · ${r.user}</div><div class="timeline-meta">${r.time}</div>${r.note ? `<div class="timeline-content">${r.note}</div>` : ''}</div>`).join('')}</div>`,
            foot: `<button class="btn" data-close>关闭</button>`
          });
        }
        else if (act === 'new-asset') openAssetForm();
        else if (act === 'new-visitor') openVisitorForm();
        else if (act === 'new-vehicle') openVehicleForm();
        else if (act === 'use-supply') openSupplyForm(id || '');
        else if (act === 'new-supply') openSupplyForm();
        else if (act === 'replenish') {
          const s2 = Biz.get('officeSupplies', id);
          UI.modal({ title: `补货 · ${s2.name}`, size: 'sm', body: `<div class="form-item"><label class="form-label">补货数量</label><input class="input" type="number" min="1" data-f="qty" value="50"></div>`, foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-ok>确认补货</button>`, onMount(mEl, close) { mEl.querySelector('[data-ok]').addEventListener('click', () => { try { replenishSupply(Biz, s2.id, Number(mEl.querySelector('[data-f="qty"]').value)); close(); UI.toast('补货完成'); refresh(); } catch (err) { UI.toast(err.message, 'error'); } }); } });
        }
        else if (act === 'supply-flow') {
          const s3 = Biz.get('officeSupplies', id);
          const insts = Biz.db.workflow.instances.filter(i => i.status === 'running' && i.flowKey === 'f087' && i.related && i.related.id === s3.id);
          if (!insts.length) throw new Error('该用品暂无进行中的领用审批流程');
          openAdminFlow(insts[insts.length - 1].id);
        }
        else if (act === 'new-reception') openReceptionForm();
        else if (act === 'new-meal') openMealForm();
        else if (act === 'new-express') openExpressForm();
        else if (act === 'book-bus') openBusBookForm();
        else if (act === 'new-announcement') openAnnouncementForm();
        else if (act === 'approve-admin-flow') openAdminFlow(el.dataset.inst);
        else if (act === 'express-sign') { Biz.update('express', id, { status: '已签收' }); Biz.audit('行政', '快递已签收'); UI.toast('已确认签收'); refresh(); }
        else if (act === 'admin-reception-detail') { const r = Biz.get('receptions', id); UI.modal({ title: '接待详情', size: 'sm', body: `<div class="detail-list">${[['接待主题', r.title], ['来访人', r.visitorName], ['来访单位', r.company], ['接待预算', money(r.budget) + ' 元'], ['接待日期', r.date], ['状态', r.status]].map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${v}</b></div>`).join('')}</div>`, foot: `<button class="btn" data-close>关闭</button>` }); }
        else if (act === 'admin-meal-detail') { const m2 = Biz.get('meals', id); UI.modal({ title: '用餐详情', size: 'sm', body: `<div class="detail-list">${[['用餐事由', m2.title], ['用餐人数', m2.people + ' 人'], ['预算', money(m2.budget) + ' 元'], ['用餐日期', m2.date], ['状态', m2.status]].map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${v}</b></div>`).join('')}</div>`, foot: `<button class="btn" data-close>关闭</button>` }); }
      } catch (err) { UI.toast(err.message, 'error'); }
    });

    if (ctx.query && ['new', 'book'].includes(ctx.query.action)) setTimeout(() => { if (st().tab === 'room') openBookForm(); else if (st().tab === 'vehicle') openVehicleForm(); else if (st().tab === 'visitor') openVisitorForm(); else openAssetForm(); }, 200);
  },
  manualTabs: true
};
