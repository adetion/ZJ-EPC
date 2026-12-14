/* ============================================================
   中建数智平台 · 行政看板（Biz 实时业务）
   会议室 / 车辆 / 接待 / 用餐 / 办公用品 / 快递 / 班车 / 公告
   ============================================================ */
import { icon } from '../core/icons.js';
import * as UI from '../core/ui.js';
import * as C from '../core/charts.js';
import { Biz } from '../core/biz.js';
import { navigate } from '../core/router.js';
import { optBar, optDonut, optRank } from '../core/board.js';
import {
  ensurePurchaseSeed, approveInstance, flowTrailHTML, bindFlowActions, exportRows
} from '../modules/purchase.js';
import {
  ensureAdminSeed, rooms, roomStatus, freeRooms, bookRoom, cancelMeeting, requestVehicleFlow,
  createReception, createMeal, createSupply, replenishSupply,
  createAnnouncement, submitAdminFlow, supplyAlerts, availableVehicles
} from '../modules/admin.js';

const money = (n) => Number(n || 0).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const wan = (n) => (Number(n || 0) / 10000).toFixed(2);
const date = (v) => v ? String(v).slice(0, 10) : '--';
const today = () => new Date().toISOString().slice(0, 10);
const TABS = [
  { key: 'meeting', label: '会议室', icon: 'door-open' },
  { key: 'vehicle', label: '车辆', icon: 'car' },
  { key: 'reception', label: '接待', icon: 'handshake' },
  { key: 'meal', label: '用餐', icon: 'utensils' },
  { key: 'supply', label: '办公用品', icon: 'package' },
  { key: 'express', label: '快递', icon: 'truck' },
  { key: 'bus', label: '班车', icon: 'bus' },
  { key: 'announcement', label: '公告', icon: 'megaphone' }
];
const TAG = { '待审批': 'orange', '已审批': 'green', '已完成': 'green', '已驳回': 'red', '已发布': 'green', '待审核': 'orange', '正常运行': 'green', '已签收': 'green', '运输中': 'blue', '待取件': 'orange' };
let state = { tab: 'meeting' };
const st = () => state;

/* ================= 数据 / KPI ================= */
function data() {
  const meetings = Biz.all('meetings').filter(m => m.status !== '已取消');
  const todayMeetings = meetings.filter(m => m.date === today());
  const usedRooms = new Set(todayMeetings.map(m => m.room));
  const vehicles = Biz.all('vehicles');
  const receptions = Biz.all('receptions');
  const meals = Biz.all('meals');
  const supplies = Biz.all('officeSupplies');
  const express = Biz.all('express');
  return { meetings, todayMeetings, usedRooms, vehicles, receptions, meals, supplies, express };
}

function kpiHTML() {
  const d = data();
  const roomTotal = rooms(Biz).length || 1;
  const usage = Math.round(d.usedRooms.size / roomTotal * 100);
  const items = [
    { label: '会议室使用率', value: usage, unit: '%', sub: `今日 ${d.todayMeetings.length} 场会议 / ${roomTotal} 间`, icon: 'door-open' },
    { label: '今日用车', value: d.vehicles.filter(v => (v.bookings || []).some(b => b.date === today() && b.status !== '已取消')).length, unit: '辆', sub: `车队共 ${d.vehicles.length} 辆`, icon: 'car', cls: 'cyan' },
    { label: '今日接待', value: d.receptions.filter(r => r.date === today()).length, unit: '批', sub: `接待预算 ${wan(d.receptions.reduce((s, r) => s + Number(r.budget || 0), 0))} 万元`, icon: 'handshake', cls: 'gold' },
    { label: '今日用餐安排', value: d.meals.filter(m => m.date === today()).length, unit: '场', sub: `累计 ${d.meals.length} 场用餐申请`, icon: 'utensils', cls: 'purple' },
    { label: '办公用品预警', value: supplyAlerts(Biz).length, unit: '项', sub: `在库 ${d.supplies.length} 种用品`, icon: 'package', cls: 'teal' },
    { label: '在途快递', value: d.express.filter(e => e.status !== '已签收').length, unit: '件', sub: `累计 ${d.express.length} 件寄送`, icon: 'truck', cls: 'green' }
  ];
  return `<div class="biz-stats">${items.map(it => `<div class="biz-stat ${it.cls || ''}">
    <div class="biz-stat-label">${icon(it.icon, 14)} ${it.label}</div>
    <div class="biz-stat-value">${it.value}<span>${it.unit}</span></div>
    <div class="biz-stat-sub">${it.sub}</div></div>`).join('')}</div>`;
}

/* ================= 各页签 ================= */
function meetingTab() {
  const list = roomStatus(Biz, today());
  const meetings = Biz.all('meetings').filter(m => m.date === today() && m.status !== '已取消').sort((a, b) => String(a.start).localeCompare(String(b.start)));
  return `<div class="bd2-room-grid">${list.map(r => `<div class="bd2-room ${r.busy ? 'busy' : 'free'}">
      <div class="bd2-room-head"><b>${icon('door-open', 14)} ${UI.esc(r.name)}</b>${r.busy ? `<span class="tag tag-orange">占用 ${r.busy}</span>` : '<span class="tag tag-green">空闲</span>'}</div>
      <div class="bd2-room-meta">${r.location} · ${r.capacity} 人 · ${UI.esc(r.equipment)}</div>
      <div class="bd2-room-slots">${r.meetings.map(m => `<div class="bd2-slot"><span>${m.start}-${m.end}</span>${UI.esc(m.title)}</div>`).join('') || '<div class="bd2-slot empty">今日全天可预订</div>'}</div>
      <button class="btn btn-xs btn-primary" data-act="book-room" data-room="${UI.esc(r.name)}">预订</button>
    </div>`).join('')}</div>
    <div class="biz-hint">${icon('calendar', 13)} 今日会议安排 ${meetings.length} 场
      <div class="spacer"></div><button class="btn btn-sm" data-act="meeting-apply">${icon('git-branch', 13)} 发起会议申请（f082）</button>
      <button class="btn btn-sm btn-primary" data-act="book-room">${icon('plus', 13)} 预订会议室</button></div>
    ${UI.table({
      className: 'cf-table biz-table', rowKey: 'id', onRowClick: false,
      columns: [
        { title: '会议主题', render: m => `<span class="biz-title">${UI.esc(m.title)}</span>` },
        { title: '会议室', width: '170px', render: m => UI.esc(m.room) },
        { title: '日期', width: '108px', cellClass: 'mono text-2', render: m => m.date },
        { title: '时段', width: '110px', cellClass: 'mono text-2', render: m => `${m.start}-${m.end}` },
        { title: '召集人', width: '100px', render: m => UI.esc(m.organizer || '--') },
        { title: '状态', width: '96px', render: m => UI.tag(m.status, TAG[m.status] || 'green') },
        { title: '操作', width: '120px', render: m => `<button class="btn btn-xs btn-danger" data-act="cancel-meeting" data-id="${m.id}">取消</button>` }
      ],
      rows: meetings, emptyText: '今日暂无会议'
    })}`;
}

function vehicleTab() {
  const list = Biz.all('vehicles');
  const bookings = list.flatMap(v => (v.bookings || []).map(b => ({ ...b, plate: v.plate, model: v.model, driver: v.driver })));
  return `<div class="biz-hint">${icon('car', 13)} 可用车辆 ${availableVehicles(Biz, today()).length} 辆 · 用车申请经行政服务部审批（f084）
      <div class="spacer"></div><button class="btn btn-sm btn-primary" data-act="book-vehicle">${icon('plus', 13)} 发起用车申请</button></div>
    <div class="bd2-vehicle-grid">${list.map(v => { const cur = (v.bookings || []).filter(b => b.status !== '已取消').find(b => b.date >= today()); return `<div class="bd2-vehicle">
      <div class="bd2-vehicle-head"><b>${UI.esc(v.plate)}</b>${UI.tag(v.status || '可用', v.status === '可用' ? 'green' : 'orange')}</div>
      <div class="bd2-vehicle-meta">${UI.esc(v.model || '--')} · 司机 ${UI.esc(v.driver || '--')}</div>
      <div class="bd2-vehicle-trip">${cur ? `${cur.date} ${UI.esc(cur.destination)}${cur.status ? ` <span class="tag ${TAG[cur.status] || 'gray'}">${cur.status}</span>` : ''}` : '暂无预约行程'}</div>
      <div class="biz-actions" style="margin-top:8px">${cur && cur.status === '待审批' ? `<button class="btn btn-xs btn-primary" data-act="approve-vehicle" data-vehicle="${v.id}" data-booking="${cur.id}">审批</button>` : ''}<button class="btn btn-xs" data-act="book-vehicle" data-id="${v.id}">预约</button></div>
    </div>`; }).join('')}</div>
    ${UI.table({
      className: 'cf-table biz-table', rowKey: 'id', onRowClick: false,
      columns: [
        { title: '车牌号', width: '110px', render: b => `<span class="mono">${UI.esc(b.plate)}</span>` },
        { title: '用车人', width: '100px', render: b => UI.esc(b.applicant) },
        { title: '目的地', render: b => UI.esc(b.destination) },
        { title: '日期', width: '110px', cellClass: 'mono text-2', render: b => b.date },
        { title: '时段', width: '120px', cellClass: 'mono text-2', render: b => b.start && b.end ? `${b.start}-${b.end}` : '全天' },
        { title: '状态', width: '96px', render: b => UI.tag(b.status, TAG[b.status] || 'gray') }
      ],
      rows: bookings.slice(0, 10), emptyText: '暂无用车记录'
    })}`;
}

function receptionTab() {
  const rows = Biz.all('receptions');
  return `<div class="biz-hint">${icon('handshake', 13)} 接待申请经行政服务部审批（f085），审批通过后进入接待执行。
      <div class="spacer"></div><button class="btn btn-sm btn-primary" data-act="new-reception">${icon('plus', 13)} 发起接待申请</button></div>
    ${UI.table({
      className: 'cf-table biz-table', rowKey: 'id', onRowClick: false,
      columns: [
        { title: '接待主题', render: r => `<span class="biz-title">${UI.esc(r.title)}</span>` },
        { title: '来访人', width: '110px', render: r => UI.esc(r.visitorName || '--') },
        { title: '来访单位', width: '150px', render: r => UI.esc(r.company || '--') },
        { title: '级别', width: '80px', render: r => UI.tag(r.level + ' 级', r.level === 'A' ? 'blue' : 'gray') },
        { title: '接待预算（元）', width: '130px', cellClass: 'cell-money', render: r => money(r.budget) },
        { title: '日期', width: '108px', cellClass: 'mono text-2', render: r => r.date },
        { title: '负责人', width: '100px', render: r => UI.esc(r.owner || '--') },
        { title: '状态', width: '96px', render: r => UI.tag(r.status, TAG[r.status] || 'gray') },
        { title: '操作', width: '130px', render: r => `<div class="biz-actions">${r.instanceId && r.status === '待审批' ? `<button class="btn btn-xs btn-primary" data-act="approve-flow" data-inst="${r.instanceId}">审批</button>` : ''}<button class="btn btn-xs" data-act="reception-detail" data-id="${r.id}">详情</button></div>` }
      ],
      rows, emptyText: '暂无接待记录'
    })}`;
}

function mealTab() {
  const rows = Biz.all('meals');
  return `<div class="biz-hint">${icon('utensils', 13)} 用餐申请经行政服务部审批（f086），审批通过后安排餐厅与用餐标准。
      <div class="spacer"></div><button class="btn btn-sm btn-primary" data-act="new-meal">${icon('plus', 13)} 发起用餐申请</button></div>
    ${UI.table({
      className: 'cf-table biz-table', rowKey: 'id', onRowClick: false,
      columns: [
        { title: '用餐事由', render: m => `<span class="biz-title">${UI.esc(m.title)}</span>` },
        { title: '用餐人数', width: '100px', cellClass: 'cell-center', render: m => m.people },
        { title: '预算（元）', width: '120px', cellClass: 'cell-money', render: m => money(m.budget) },
        { title: '用餐日期', width: '110px', cellClass: 'mono text-2', render: m => m.date },
        { title: '申请人', width: '100px', render: m => UI.esc(m.applicant) },
        { title: '状态', width: '96px', render: m => UI.tag(m.status, TAG[m.status] || 'gray') },
        { title: '操作', width: '130px', render: m => `<div class="biz-actions">${m.instanceId && m.status === '待审批' ? `<button class="btn btn-xs btn-primary" data-act="approve-flow" data-inst="${m.instanceId}">审批</button>` : ''}<button class="btn btn-xs" data-act="meal-detail" data-id="${m.id}">详情</button></div>` }
      ],
      rows, emptyText: '暂无用餐记录'
    })}`;
}

function supplyTab() {
  const rows = Biz.all('officeSupplies');
  return `<div class="biz-hint warn">${icon('triangle-alert', 13)} 当前 ${supplyAlerts(Biz).length} 项办公用品低于安全库存，请及时补货；领用需发起审批（f087），审批通过后自动扣减库存。
      <div class="spacer"></div><button class="btn btn-sm" data-act="new-supply">${icon('plus', 13)} 新增用品</button>
      <button class="btn btn-sm btn-primary" data-act="use-supply">${icon('package', 13)} 发起领用</button></div>
    ${UI.table({
      className: 'cf-table biz-table', rowKey: 'id', onRowClick: false,
      columns: [
        { title: '用品名称', render: s => `<span class="biz-title">${UI.esc(s.name)}</span>` },
        { title: '类别', width: '110px', render: s => `<span class="tag tag-gray">${UI.esc(s.category || '办公用品')}</span>` },
        { title: '当前库存', width: '150px', render: s => `<div class="bd2-stock ${Number(s.stock) <= Number(s.warningLine) ? 'warn' : ''}"><b>${s.stock}</b>${UI.esc(s.unit || '')} / 预警 ${s.warningLine}</div>` },
        { title: '单价（元）', width: '110px', cellClass: 'cell-money', render: s => money(s.price) },
        { title: '状态', width: '100px', render: s => UI.tag(s.status, s.status === '库存预警' ? 'red' : 'green') },
        { title: '操作', width: '210px', render: s => `<div class="biz-actions">
          <button class="btn btn-xs btn-primary" data-act="use-supply" data-id="${s.id}">领用</button>
          <button class="btn btn-xs" data-act="replenish" data-id="${s.id}">补货</button>
          <button class="btn btn-xs" data-act="supply-flow" data-id="${s.id}">审批领用</button></div>` }
      ],
      rows, emptyText: '暂无办公用品'
    })}`;
}

function expressTab() {
  const rows = Biz.all('express');
  return `<div class="biz-hint">${icon('truck', 13)} 快递寄送需发起审批（f088），审批通过后自动生成快递单号。
      <div class="spacer"></div><button class="btn btn-sm btn-primary" data-act="new-express">${icon('plus', 13)} 发起寄送申请</button></div>
    ${UI.table({
      className: 'cf-table biz-table', rowKey: 'id', onRowClick: false,
      columns: [
        { title: '快递单号', width: '150px', render: e => `<span class="mono text-2">${e.trackingNo}</span>` },
        { title: '寄件人', width: '100px', render: e => UI.esc(e.sender) },
        { title: '收件单位', width: '170px', render: e => UI.esc(e.receiver) },
        { title: '寄件类型', width: '100px', render: e => UI.esc(e.type || '--') },
        { title: '运费（元）', width: '100px', cellClass: 'cell-money', render: e => money(e.fee) },
        { title: '寄件日期', width: '110px', cellClass: 'mono text-2', render: e => e.sendDate },
        { title: '状态', width: '96px', render: e => UI.tag(e.status, TAG[e.status] || 'gray') },
        { title: '操作', width: '110px', render: e => e.status !== '已签收' ? `<button class="btn btn-xs" data-act="express-sign" data-id="${e.id}">确认签收</button>` : '<span class="text-3 f12">已签收</span>' }
      ],
      rows, emptyText: '暂无快递记录'
    })}`;
}

function busTab() {
  const rows = Biz.all('buses');
  return `<div class="biz-hint">${icon('bus', 13)} 班车预定需发起审批（f089），审批通过后更新余座。
      <div class="spacer"></div><button class="btn btn-sm" data-act="new-bus">${icon('plus', 13)} 新增班车</button>
      <button class="btn btn-sm btn-primary" data-act="book-bus">${icon('bus', 13)} 预定班车</button></div>
    ${UI.table({
      className: 'cf-table biz-table', rowKey: 'id', onRowClick: false,
      columns: [
        { title: '班车线路', render: b => `<span class="biz-title">${UI.esc(b.line)}</span>` },
        { title: '发车时间', width: '110px', cellClass: 'mono text-2', render: b => b.departure },
        { title: '车牌号', width: '110px', render: b => `<span class="mono">${UI.esc(b.plate)}</span>` },
        { title: '司机', width: '100px', render: b => UI.esc(b.driver) },
        { title: '余座', width: '160px', render: b => { const free = Number(b.seats || 0) - Number(b.reserved || 0); return `<div class="bd2-seat"><b>${free}</b> / ${b.seats} 座${free < 5 ? ' <span class="tag tag-orange">紧张</span>' : ''}</div>`; } },
        { title: '状态', width: '100px', render: b => UI.tag(b.status || '正常运行', 'green') },
        { title: '操作', width: '110px', render: b => `<button class="btn btn-xs btn-primary" data-act="book-bus" data-id="${b.id}">预定</button>` }
      ],
      rows, emptyText: '暂无班车'
    })}`;
}

function announcementTab() {
  const rows = Biz.all('announcements');
  return `<div class="biz-hint">${icon('megaphone', 13)} 公告发布需经行政服务部审批（f090），审批通过后对外发布。
      <div class="spacer"></div><button class="btn btn-sm btn-primary" data-act="new-announcement">${icon('plus', 13)} 发起公告发布</button></div>
    <div class="plain-list">${rows.map(a => `<div class="list-item pointer" data-announcement="${a.id}">
      <div class="li-title">${a.top ? '<span class="tag tag-red" style="margin-right:6px">置顶</span>' : ''}${UI.esc(a.title)}</div>
      <div class="li-meta"><span class="tag tag-gray">${UI.esc(a.type)}</span> ${UI.esc(a.publisher)} · ${a.publishDate} · 阅读 ${a.views}</div>
      <div class="li-date">${UI.tag(a.status, TAG[a.status] || 'gray')}</div>
    </div>`).join('') || '<div class="text-3 f12" style="padding:12px">暂无公告</div>'}</div>`;
}

/* ================= 图表 ================= */
function renderCharts() {
  const d = data();
  const roomMap = {};
  d.meetings.forEach(m => { roomMap[m.room] = (roomMap[m.room] || 0) + 1; });
  C.render('bdaRoom', optBar(Object.keys(roomMap).length ? Object.keys(roomMap) : ['暂无数据'], [{ name: '会议场次', data: Object.keys(roomMap).length ? Object.values(roomMap) : [0] }]));
  const supplyData = d.supplies.slice(0, 8).map(s => ({ name: s.name, value: Number(s.stock) || 0 }));
  C.render('bdaSupply', optRank(supplyData));
  const recMap = {};
  Biz.all('receptions').forEach(r => { recMap[r.level || '其他'] = (recMap[r.level || '其他'] || 0) + 1; });
  C.render('bdaReception', optDonut(Object.entries(recMap).map(([name, value]) => ({ name: '级别 ' + name, value }))));
  const mealMap = {};
  Biz.all('meals').forEach(m => { mealMap[m.status] = (mealMap[m.status] || 0) + 1; });
  C.render('bdaMeal', optDonut(Object.entries(mealMap).map(([name, value]) => ({ name, value }))));
}

/* ================= 通用流程弹窗 ================= */
function openFlowModal(instanceId, onDone) {
  if (!instanceId) return UI.toast('该记录尚未发起审批流程', 'warn');
  UI.modal({
    title: '审批流程', size: 'lg', body: flowTrailHTML(Biz, instanceId, { actions: true }),
    foot: `<button class="btn" data-close>关闭</button><button class="btn btn-primary" data-flow-all>同意（全部节点）</button>`,
    onMount(el, close) {
      bindFlowActions(el, Biz, instanceId, () => { close(); onDone && onDone(); });
      el.querySelector('[data-flow-all]').addEventListener('click', () => {
        try { approveInstance(Biz, instanceId, '同意（行政看板审批）'); UI.toast('审批通过，台账已回写'); close(); onDone && onDone(); } catch (e) { UI.toast(e.message, 'error'); }
      });
    }
  });
}

/* ================= 表单 ================= */
function openBookRoomForm(roomName = '') {
  const list = rooms(Biz);
  UI.modal({
    title: '预订会议室', size: 'sm',
    body: `<div class="notice-bar">${icon('info', 14)}系统自动校验会议室时段冲突，冲突时禁止预订。</div>
      <div class="form-item mt12"><label class="form-label"><span class="required">*</span>会议主题</label><input class="input" data-f="title" placeholder="请输入会议主题"></div>
      <div class="form-grid">
        <div class="form-item"><label class="form-label">会议室</label><select class="select" data-f="room">${list.map(r => `<option ${r.name === roomName ? 'selected' : ''}>${UI.esc(r.name)}</option>`).join('')}</select></div>
        <div class="form-item"><label class="form-label">日期</label><input class="input" type="date" data-f="date" value="${today()}"></div>
        <div class="form-item"><label class="form-label">开始时间</label><input class="input" type="time" data-f="start" value="14:00"></div>
        <div class="form-item"><label class="form-label">结束时间</label><input class="input" type="time" data-f="end" value="15:00"></div>
      </div>
      <div class="form-item"><label class="form-label">参会人员</label><input class="input" data-f="attendees" value="${Biz.currentUser().name}" placeholder="多个姓名用逗号分隔"></div>`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-ok>提交预订</button>`,
    onMount(el, close) {
      el.querySelector('[data-ok]').addEventListener('click', () => {
        try {
          const title = el.querySelector('[data-f="title"]').value.trim();
          if (!title) throw new Error('请填写会议主题');
          const m = bookRoom(Biz, {
            title, room: el.querySelector('[data-f="room"]').value, date: el.querySelector('[data-f="date"]').value,
            start: el.querySelector('[data-f="start"]').value, end: el.querySelector('[data-f="end"]').value,
            attendees: el.querySelector('[data-f="attendees"]').value.split(/[,，、\s]+/).filter(Boolean)
          });
          close(); UI.toast(`会议室预订成功：${m.room} ${m.start}-${m.end}`); refresh();
        } catch (e) { UI.toast(e.message, 'error'); }
      });
    }
  });
}

function openMeetingApplyForm() {
  const list = rooms(Biz);
  UI.modal({
    title: '发起会议申请（f082）', size: 'sm',
    body: `<div class="form-item"><label class="form-label"><span class="required">*</span>会议主题</label><input class="input" data-f="title" placeholder="请输入会议主题"></div>
      <div class="form-grid">
        <div class="form-item"><label class="form-label">会议室</label><select class="select" data-f="room">${list.map(r => `<option>${UI.esc(r.name)}</option>`).join('')}</select></div>
        <div class="form-item"><label class="form-label">会议日期</label><input class="input" type="date" data-f="date" value="${today()}"></div>
        <div class="form-item"><label class="form-label">开始时间</label><input class="input" type="time" data-f="start" value="10:00"></div>
        <div class="form-item"><label class="form-label">结束时间</label><input class="input" type="time" data-f="end" value="11:00"></div>
      </div>
      <div class="notice-bar">${icon('git-branch', 14)}提交后发起会议申请审批（f082），通过后自动创建会议预订。</div>`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-ok>提交会议申请</button>`,
    onMount(el, close) {
      el.querySelector('[data-ok]').addEventListener('click', () => {
        try {
          const title = el.querySelector('[data-f="title"]').value.trim();
          if (!title) throw new Error('请填写会议主题');
          const inst = submitAdminFlow(Biz, 'f082', {
            title: `会议申请：${title}`, amount: 0,
            form: { title, room: el.querySelector('[data-f="room"]').value, date: el.querySelector('[data-f="date"]').value, start: el.querySelector('[data-f="start"]').value, end: el.querySelector('[data-f="end"]').value }
          });
          close(); UI.toast('会议申请已提交（f082）'); refresh(); openFlowModal(inst.id, refresh);
        } catch (e) { UI.toast(e.message, 'error'); }
      });
    }
  });
}

function openVehicleForm(vehicleId = '') {
  const list = Biz.all('vehicles');
  UI.modal({
    title: '发起用车申请（f084）', size: 'sm',
    body: `<div class="form-grid">
        <div class="form-item"><label class="form-label">车辆</label><select class="select" data-f="vehicle">${list.map(v => `<option value="${v.id}" ${v.id === vehicleId ? 'selected' : ''}>${UI.esc(v.plate)} · ${UI.esc(v.model || '')}</option>`).join('')}</select></div>
        <div class="form-item"><label class="form-label">用车日期</label><input class="input" type="date" data-f="date" value="${today()}"></div>
        <div class="form-item"><label class="form-label">开始时间</label><input class="input" type="time" data-f="start" value="09:00"></div>
        <div class="form-item"><label class="form-label">结束时间</label><input class="input" type="time" data-f="end" value="18:00"></div>
        <div class="form-item" style="grid-column:1/-1"><label class="form-label"><span class="required">*</span>目的地</label><input class="input" data-f="destination" placeholder="如：中建三局（武汉）"></div>
      </div>
      <div class="form-item"><label class="form-label">用车事由</label><textarea class="textarea" data-f="reason" placeholder="请说明用车事由"></textarea></div>
      <div class="notice-bar">${icon('git-branch', 14)}提交后发起用车审批（f084），通过后车辆预约状态回写。</div>`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-ok>提交用车申请</button>`,
    onMount(el, close) {
      el.querySelector('[data-ok]').addEventListener('click', () => {
        try {
          const res = requestVehicleFlow(Biz, {
            vehicleId: el.querySelector('[data-f="vehicle"]').value, date: el.querySelector('[data-f="date"]').value,
            start: el.querySelector('[data-f="start"]').value, end: el.querySelector('[data-f="end"]').value,
            destination: el.querySelector('[data-f="destination"]').value.trim(), reason: el.querySelector('[data-f="reason"]').value.trim()
          });
          close(); UI.toast('用车申请已提交（f084）'); refresh(); openFlowModal(res.instance.id, refresh);
        } catch (e) { UI.toast(e.message, 'error'); }
      });
    }
  });
}

function openReceptionForm() {
  const customers = Biz.all('customers');
  UI.modal({
    title: '发起接待申请（f085）', size: 'sm',
    body: `<div class="form-item"><label class="form-label"><span class="required">*</span>接待主题</label><input class="input" data-f="title" placeholder="如：中建三局客户来访接待"></div>
      <div class="form-grid">
        <div class="form-item"><label class="form-label">来访人</label><input class="input" data-f="visitor" placeholder="来访人姓名"></div>
        <div class="form-item"><label class="form-label">来访单位</label><select class="select" data-f="company">${customers.map(c => `<option>${UI.esc(c.short || c.name)}</option>`).join('')}</select></div>
        <div class="form-item"><label class="form-label">接待级别</label><select class="select" data-f="level"><option>A</option><option>B</option></select></div>
        <div class="form-item"><label class="form-label">接待预算（元）</label><input class="input" type="number" min="0" data-f="budget" value="6000"></div>
        <div class="form-item"><label class="form-label">接待日期</label><input class="input" type="date" data-f="date" value="${today()}"></div>
        <div class="form-item"><label class="form-label">来访人数</label><input class="input" type="number" min="1" data-f="attendees" value="4"></div>
      </div>`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-ok>提交接待申请</button>`,
    onMount(el, close) {
      el.querySelector('[data-ok]').addEventListener('click', () => {
        try {
          const title = el.querySelector('[data-f="title"]').value.trim();
          if (!title) throw new Error('请填写接待主题');
          const rec = createReception(Biz, {
            title, visitorName: el.querySelector('[data-f="visitor"]').value.trim() || '--', company: el.querySelector('[data-f="company"]').value,
            level: el.querySelector('[data-f="level"]').value, budget: Number(el.querySelector('[data-f="budget"]').value) || 0,
            date: el.querySelector('[data-f="date"]').value, attendees: Number(el.querySelector('[data-f="attendees"]').value) || 1
          });
          const inst = submitAdminFlow(Biz, 'f085', { title: `接待申请：${title}`, amount: rec.budget, related: { entity: 'receptions', id: rec.id }, form: { title, company: rec.company, level: rec.level, budget: rec.budget } });
          Biz.update('receptions', rec.id, { status: '待审批' });
          close(); UI.toast('接待申请已提交（f085）'); refresh(); openFlowModal(inst.id, refresh);
        } catch (e) { UI.toast(e.message, 'error'); }
      });
    }
  });
}

function openMealForm() {
  UI.modal({
    title: '发起用餐申请（f086）', size: 'sm',
    body: `<div class="form-item"><label class="form-label"><span class="required">*</span>用餐事由</label><input class="input" data-f="title" placeholder="如：客户接待用餐"></div>
      <div class="form-grid">
        <div class="form-item"><label class="form-label">用餐人数</label><input class="input" type="number" min="1" data-f="people" value="8"></div>
        <div class="form-item"><label class="form-label">用餐预算（元）</label><input class="input" type="number" min="0" data-f="budget" value="1200"></div>
        <div class="form-item"><label class="form-label">用餐日期</label><input class="input" type="date" data-f="date" value="${today()}"></div>
      </div>`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-ok>提交用餐申请</button>`,
    onMount(el, close) {
      el.querySelector('[data-ok]').addEventListener('click', () => {
        try {
          const title = el.querySelector('[data-f="title"]').value.trim();
          if (!title) throw new Error('请填写用餐事由');
          const meal = createMeal(Biz, { title, people: Number(el.querySelector('[data-f="people"]').value) || 1, budget: Number(el.querySelector('[data-f="budget"]').value) || 0, date: el.querySelector('[data-f="date"]').value });
          const inst = submitAdminFlow(Biz, 'f086', { title: `用餐申请：${title}`, amount: meal.budget, related: { entity: 'meals', id: meal.id }, form: { people: meal.people, budget: meal.budget, date: meal.date } });
          close(); UI.toast('用餐申请已提交（f086）'); refresh(); openFlowModal(inst.id, refresh);
        } catch (e) { UI.toast(e.message, 'error'); }
      });
    }
  });
}

function openSupplyUseForm(supplyId = '') {
  const rows = Biz.all('officeSupplies');
  UI.modal({
    title: '发起办公用品领用（f087）', size: 'sm',
    body: `<div class="form-grid">
        <div class="form-item"><label class="form-label"><span class="required">*</span>办公用品</label><select class="select" data-f="supply">${rows.map(s => `<option value="${s.id}" ${s.id === supplyId ? 'selected' : ''}>${UI.esc(s.name)}（库存 ${s.stock}${s.unit || ''}）</option>`).join('')}</select></div>
        <div class="form-item"><label class="form-label"><span class="required">*</span>领用数量</label><input class="input" type="number" min="1" data-f="qty" value="5"></div>
      </div>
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
          const inst = submitAdminFlow(Biz, 'f087', {
            title: `办公用品领用：${s.name} × ${qty}`, amount: 0,
            related: { entity: 'officeSupplies', id: s.id },
            form: { supplyId: s.id, supplyName: s.name, qty, reason: el.querySelector('[data-f="reason"]').value.trim(), unit: s.unit }
          });
          close(); UI.toast('领用申请已提交（f087），审批通过后扣减库存'); refresh(); openFlowModal(inst.id, refresh);
        } catch (e) { UI.toast(e.message, 'error'); }
      });
    }
  });
}

function openNewSupplyForm() {
  UI.modal({
    title: '新增办公用品', size: 'sm',
    body: `<div class="form-grid">
        <div class="form-item"><label class="form-label"><span class="required">*</span>用品名称</label><input class="input" data-f="name" placeholder="如：A4 复印纸"></div>
        <div class="form-item"><label class="form-label">类别</label><input class="input" data-f="category" value="办公用品"></div>
        <div class="form-item"><label class="form-label">单位</label><input class="input" data-f="unit" value="个"></div>
        <div class="form-item"><label class="form-label">单价（元）</label><input class="input" type="number" min="0" data-f="price" value="20"></div>
        <div class="form-item"><label class="form-label">初始库存</label><input class="input" type="number" min="0" data-f="stock" value="100"></div>
        <div class="form-item"><label class="form-label">安全库存</label><input class="input" type="number" min="0" data-f="warningLine" value="20"></div>
      </div>`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-ok>保存</button>`,
    onMount(el, close) {
      el.querySelector('[data-ok]').addEventListener('click', () => {
        try {
          const name = el.querySelector('[data-f="name"]').value.trim();
          if (!name) throw new Error('请填写用品名称');
          createSupply(Biz, { name, category: el.querySelector('[data-f="category"]').value, unit: el.querySelector('[data-f="unit"]').value, price: Number(el.querySelector('[data-f="price"]').value) || 0, stock: Number(el.querySelector('[data-f="stock"]').value) || 0, warningLine: Number(el.querySelector('[data-f="warningLine"]').value) || 0 });
          close(); UI.toast('办公用品已新增'); refresh();
        } catch (e) { UI.toast(e.message, 'error'); }
      });
    }
  });
}

function openExpressForm() {
  const customers = Biz.all('customers');
  UI.modal({
    title: '发起快递寄送（f088）', size: 'sm',
    body: `<div class="form-grid">
        <div class="form-item"><label class="form-label">收件单位</label><select class="select" data-f="receiver">${customers.map(c => `<option>${UI.esc(c.short || c.name)}</option>`).join('')}</select></div>
        <div class="form-item"><label class="form-label">寄件类型</label><select class="select" data-f="type"><option>文件</option><option>合同</option><option>资料</option><option>礼品</option></select></div>
        <div class="form-item" style="grid-column:1/-1"><label class="form-label">收件地址</label><input class="input" data-f="address" value="北京市朝阳区中建大厦"></div>
        <div class="form-item"><label class="form-label">预计运费（元）</label><input class="input" type="number" min="0" data-f="fee" value="22"></div>
      </div>
      <div class="notice-bar">${icon('info', 14)}提交后发起快递寄送审批（f088），通过后生成快递单号。</div>`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-ok>提交寄送申请</button>`,
    onMount(el, close) {
      el.querySelector('[data-ok]').addEventListener('click', () => {
        try {
          const inst = submitAdminFlow(Biz, 'f088', {
            title: `快递寄送：${el.querySelector('[data-f="receiver"]').value}`, amount: 0,
            form: { receiver: el.querySelector('[data-f="receiver"]').value, type: el.querySelector('[data-f="type"]').value, address: el.querySelector('[data-f="address"]').value, fee: Number(el.querySelector('[data-f="fee"]').value) || 0 }
          });
          close(); UI.toast('快递寄送申请已提交（f088）'); refresh(); openFlowModal(inst.id, refresh);
        } catch (e) { UI.toast(e.message, 'error'); }
      });
    }
  });
}

function openBusForm(busId = '') {
  const list = Biz.all('buses');
  UI.modal({
    title: '班车预定（f089）', size: 'sm',
    body: `<div class="form-grid">
        <div class="form-item"><label class="form-label">班车线路</label><select class="select" data-f="bus">${list.map(b => `<option value="${b.id}" ${b.id === busId ? 'selected' : ''}>${UI.esc(b.line)}（余 ${Number(b.seats || 0) - Number(b.reserved || 0)} 座）</option>`).join('')}</select></div>
        <div class="form-item"><label class="form-label">预定人数</label><input class="input" type="number" min="1" data-f="people" value="2"></div>
      </div>`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-ok>提交预定</button>`,
    onMount(el, close) {
      el.querySelector('[data-ok]').addEventListener('click', () => {
        try {
          const bus = Biz.get('buses', el.querySelector('[data-f="bus"]').value);
          const people = Number(el.querySelector('[data-f="people"]').value) || 0;
          if (!(people > 0)) throw new Error('预定人数必须大于 0');
          if (Number(bus.reserved || 0) + people > Number(bus.seats || 0)) throw new Error('班车余座不足');
          const inst = submitAdminFlow(Biz, 'f089', { title: `班车预定：${bus.line} · ${people} 人`, amount: 0, related: { entity: 'buses', id: bus.id }, form: { busId: bus.id, people, line: bus.line } });
          close(); UI.toast('班车预定已提交（f089）'); refresh(); openFlowModal(inst.id, refresh);
        } catch (e) { UI.toast(e.message, 'error'); }
      });
    }
  });
}

function openAnnouncementForm() {
  UI.modal({
    title: '发起公告发布（f090）', size: 'sm',
    body: `<div class="form-item"><label class="form-label"><span class="required">*</span>公告标题</label><input class="input" data-f="title" placeholder="请输入公告标题"></div>
      <div class="form-grid">
        <div class="form-item"><label class="form-label">公告类型</label><select class="select" data-f="type"><option>通知</option><option>公告</option><option>制度</option><option>活动</option></select></div>
        <div class="form-item"><label class="form-label">发布部门</label><input class="input" data-f="publisher" value="${UI.esc(Biz.currentUser().dept)}"></div>
      </div>
      <div class="form-item"><label class="form-label">公告内容</label><textarea class="textarea" data-f="content" placeholder="请输入公告正文"></textarea></div>`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-ok>提交发布申请</button>`,
    onMount(el, close) {
      el.querySelector('[data-ok]').addEventListener('click', () => {
        try {
          const title = el.querySelector('[data-f="title"]').value.trim();
          if (!title) throw new Error('请填写公告标题');
          const rec = createAnnouncement(Biz, { title, type: el.querySelector('[data-f="type"]').value, publisher: el.querySelector('[data-f="publisher"]').value, content: el.querySelector('[data-f="content"]').value });
          const inst = submitAdminFlow(Biz, 'f090', { title: `公告发布：${title}`, amount: 0, related: { entity: 'announcements', id: rec.id }, form: { title, type: rec.type } });
          close(); UI.toast('公告发布申请已提交（f090）'); refresh(); openFlowModal(inst.id, refresh);
        } catch (e) { UI.toast(e.message, 'error'); }
      });
    }
  });
}

function openSealForm() {
  UI.modal({
    title: '印章使用申请（f091）', size: 'sm',
    body: `<div class="form-item"><label class="form-label"><span class="required">*</span>用印事由</label><input class="input" data-f="title" placeholder="如：销售合同用印"></div>
      <div class="form-grid">
        <div class="form-item"><label class="form-label">印章类型</label><select class="select" data-f="sealType">${['合同专用章', '公章', '法人章', '财务专用章'].map(s => `<option>${s}</option>`).join('')}</select></div>
        <div class="form-item"><label class="form-label">用印份数</label><input class="input" type="number" min="1" data-f="copies" value="1"></div>
      </div>
      <div class="notice-bar">${icon('info', 14)}提交后发起印章使用审批（f091），通过后自动登记用印记录。</div>`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-ok>提交用印申请</button>`,
    onMount(el, close) {
      el.querySelector('[data-ok]').addEventListener('click', () => {
        try {
          const title = el.querySelector('[data-f="title"]').value.trim();
          if (!title) throw new Error('请填写用印事由');
          const inst = submitAdminFlow(Biz, 'f091', { title: `印章使用：${title}`, amount: 0, form: { sealType: el.querySelector('[data-f="sealType"]').value, copies: Number(el.querySelector('[data-f="copies"]').value) || 1 } });
          close(); UI.toast('印章使用申请已提交（f091）'); refresh(); openFlowModal(inst.id, refresh);
        } catch (e) { UI.toast(e.message, 'error'); }
      });
    }
  });
}

/* ================= 主渲染 ================= */
let root = null;
function bodyHTML() {
  const tab = st().tab;
  if (tab === 'meeting') return meetingTab();
  if (tab === 'vehicle') return vehicleTab();
  if (tab === 'reception') return receptionTab();
  if (tab === 'meal') return mealTab();
  if (tab === 'supply') return supplyTab();
  if (tab === 'express') return expressTab();
  if (tab === 'bus') return busTab();
  return announcementTab();
}
function refresh() {
  document.querySelector('#bdaKpis').innerHTML = kpiHTML();
  document.querySelector('#bdaBody').innerHTML = bodyHTML();
  renderCharts();
}

export default {
  render(ctx) {
    if (!Biz.canModule('admin')) return `<div class="page"><div class="empty-state" style="padding:90px 0"><div class="empty-icon">${icon('lock', 30)}</div><div class="empty-title">暂无行政看板访问权限</div><div class="empty-desc">当前角色（${UI.esc(Biz.currentUser().role)}）未开通行政管理权限，可在头像菜单切换演示角色</div></div></div>`;
    ensurePurchaseSeed(Biz);
    ensureAdminSeed(Biz);
    state = { tab: (ctx.query && ctx.query.tab) || 'meeting' };
    return `<div class="page biz-page biza-board">
      <div class="page-head">
        <div><div class="page-title">行政看板</div><div class="page-desc">会议室 · 车辆 · 接待 · 用餐 · 办公用品 · 快递 · 班车 · 公告，行政后勤一体化管控</div></div>
        <div class="spacer"></div>
        <button class="btn" data-act="goto-center">${icon('building-2', 14)} 行政资源</button>
        <button class="btn" data-act="seal">${icon('stamp', 14)} 印章使用</button>
        <button class="btn" data-act="export">${icon('download', 14)} 导出</button>
        <button class="btn btn-primary" data-act="new-action">${icon('plus', 14)} 新建行政申请</button>
      </div>
      <div id="bdaKpis">${kpiHTML()}</div>
      <section class="card biz-center">
        <div class="biz-tabs">${TABS.map(t => `<div class="biz-tab ${st().tab === t.key ? 'active' : ''}" data-biz-tab="${t.key}">${icon(t.icon, 14)}${t.label}</div>`).join('')}</div>
        <div id="bdaBody">${bodyHTML()}</div>
      </section>
      <div class="grid-2 mt16">
        <section class="card"><div class="card-head"><div class="card-title">会议室使用场次</div></div><div class="card-body tight"><div class="chart sm" data-echart="bdaRoom"></div></div></section>
        <section class="card"><div class="card-head"><div class="card-title">办公用品库存排行</div></div><div class="card-body tight"><div class="chart sm" data-echart="bdaSupply"></div></div></section>
      </div>
      <div class="grid-2 mt16">
        <section class="card"><div class="card-head"><div class="card-title">接待级别分布</div></div><div class="card-body tight"><div class="chart xs" data-echart="bdaReception"></div></div></section>
        <section class="card"><div class="card-head"><div class="card-title">用餐申请状态分布</div></div><div class="card-body tight"><div class="chart xs" data-echart="bdaMeal"></div></div></section>
      </div>
    </div>`;
  },

  mount(ctx) {
    root = document.querySelector('.biza-board');
    if (!root) return;
    renderCharts();
    root.querySelectorAll('[data-biz-tab]').forEach(t => t.addEventListener('click', () => {
      root.querySelectorAll('[data-biz-tab]').forEach(x => x.classList.remove('active'));
      t.classList.add('active'); st().tab = t.dataset.bizTab; refresh();
    }));
    root.addEventListener('click', (e) => {
      const ann = e.target.closest('[data-announcement]');
      if (ann) {
        const a = Biz.get('announcements', ann.dataset.announcement);
        if (a) UI.modal({ title: a.title, size: 'sm', body: `<div class="f12 text-3 mb12">${a.publisher} · ${a.publishDate} · 阅读 ${a.views} 次</div><div class="article-body"><p>${UI.esc(a.title)}</p><p>本公告已通过行政服务部审核并发布，请各部门及时查阅并按要求落实。</p></div>`, foot: `<button class="btn" data-close>关闭</button>` });
        return;
      }
      const el = e.target.closest('[data-act]');
      if (!el) return;
      const act = el.dataset.act; const id = el.dataset.id;
      try {
        if (act === 'export') {
          const map = { meeting: ['meetings', '会议室'], vehicle: ['vehicles', '车辆'], reception: ['receptions', '接待'], meal: ['meals', '用餐'], supply: ['officeSupplies', '办公用品'], express: ['express', '快递'], bus: ['buses', '班车'], announcement: ['announcements', '公告'] };
          const [entity, label] = map[st().tab] || ['meetings', '行政数据'];
          exportRows(Biz, '行政看板-' + label, entity, Biz.all(entity));
        }
        else if (act === 'goto-center') navigate('/admin/facility');
        else if (act === 'seal') openSealForm();
        else if (act === 'new-action') {
          const map = { meeting: openMeetingApplyForm, vehicle: openVehicleForm, reception: openReceptionForm, meal: openMealForm, supply: openSupplyUseForm, express: openExpressForm, bus: openBusForm, announcement: openAnnouncementForm };
          (map[st().tab] || openMeetingApplyForm)();
        }
        else if (act === 'book-room') openBookRoomForm(el.dataset.room || '');
        else if (act === 'meeting-apply') openMeetingApplyForm();
        else if (act === 'cancel-meeting') { UI.confirm({ title: '取消会议', text: '确认取消该会议预订？', danger: true, onOk() { cancelMeeting(Biz, id); UI.toast('会议已取消'); refresh(); } }); }
        else if (act === 'book-vehicle') openVehicleForm(id || '');
        else if (act === 'approve-vehicle') { const v = Biz.get('vehicles', el.dataset.vehicle); const b = (v.bookings || []).find(x => x.id === el.dataset.booking); openFlowModal(b && b.instanceId, refresh); }
        else if (act === 'approve-flow') openFlowModal(el.dataset.inst, refresh);
        else if (act === 'new-reception') openReceptionForm();
        else if (act === 'reception-detail') { const r = Biz.get('receptions', id); UI.modal({ title: `接待详情 ${r.title}`, size: 'sm', body: `<div class="detail-list">${[['来访人', r.visitorName], ['来访单位', r.company], ['接待级别', r.level + ' 级'], ['接待预算', money(r.budget) + ' 元'], ['接待日期', r.date], ['来访人数', r.attendees + ' 人'], ['负责人', r.owner], ['状态', r.status]].map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${v}</b></div>`).join('')}</div>`, foot: `<button class="btn" data-close>关闭</button>` }); }
        else if (act === 'new-meal') openMealForm();
        else if (act === 'meal-detail') { const m = Biz.get('meals', id); UI.modal({ title: '用餐详情', size: 'sm', body: `<div class="detail-list">${[['用餐事由', m.title], ['用餐人数', m.people + ' 人'], ['用餐预算', money(m.budget) + ' 元'], ['用餐日期', m.date], ['申请人', m.applicant], ['状态', m.status]].map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${v}</b></div>`).join('')}</div>`, foot: `<button class="btn" data-close>关闭</button>` }); }
        else if (act === 'use-supply') openSupplyUseForm(id || '');
        else if (act === 'new-supply') openNewSupplyForm();
        else if (act === 'replenish') {
          const s = Biz.get('officeSupplies', id);
          UI.modal({
            title: `补货 · ${s.name}`, size: 'sm',
            body: `<div class="detail-list">${[['当前库存', s.stock + (s.unit || '')], ['安全库存', s.warningLine + (s.unit || '')]].map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${v}</b></div>`).join('')}</div>
              <div class="form-item mt12"><label class="form-label">补货数量</label><input class="input" type="number" min="1" data-f="qty" value="50"></div>`,
            foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-ok>确认补货</button>`,
            onMount(mEl, close) {
              mEl.querySelector('[data-ok]').addEventListener('click', () => { try { replenishSupply(Biz, s.id, Number(mEl.querySelector('[data-f="qty"]').value)); close(); UI.toast('补货完成'); refresh(); } catch (err) { UI.toast(err.message, 'error'); } });
            }
          });
        }
        else if (act === 'supply-flow') {
          const s = Biz.get('officeSupplies', id);
          const rows = Biz.db.workflow.instances.filter(i => i.status === 'running' && i.flowKey === 'f087' && i.related && i.related.id === s.id);
          if (!rows.length) return UI.toast('该用品暂无进行中的领用审批流程', 'warn');
          openFlowModal(rows[rows.length - 1].id, refresh);
        }
        else if (act === 'new-express') openExpressForm();
        else if (act === 'express-sign') { Biz.update('express', id, { status: '已签收' }); Biz.audit('行政', '快递已签收'); UI.toast('已确认签收'); refresh(); }
        else if (act === 'new-bus') {
          UI.modal({ title: '新增班车线路', size: 'sm', body: `<div class="form-grid"><div class="form-item"><label class="form-label">线路名称</label><input class="input" data-f="line" placeholder="如：总部—地铁站接驳"></div><div class="form-item"><label class="form-label">发车时间</label><input class="input" type="time" data-f="departure" value="08:00"></div><div class="form-item"><label class="form-label">座位数</label><input class="input" type="number" min="1" data-f="seats" value="30"></div><div class="form-item"><label class="form-label">司机</label><input class="input" data-f="driver" value="王师傅"></div></div>`, foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-ok>保存</button>`, onMount(mEl, close) { mEl.querySelector('[data-ok]').addEventListener('click', () => { try { const line = mEl.querySelector('[data-f="line"]').value.trim(); if (!line) throw new Error('请填写线路名称'); Biz.create('buses', { line, departure: mEl.querySelector('[data-f="departure"]').value, seats: Number(mEl.querySelector('[data-f="seats"]').value) || 30, reserved: 0, driver: mEl.querySelector('[data-f="driver"]').value, plate: '沪A00001', status: '正常运行' }); close(); UI.toast('班车已新增'); refresh(); } catch (err) { UI.toast(err.message, 'error'); } }); } });
        }
        else if (act === 'book-bus') openBusForm(id || '');
        else if (act === 'new-announcement') openAnnouncementForm();
      } catch (err) { UI.toast(err.message, 'error'); }
    });
  },
  manualTabs: true
};
