/* ============================================================
   中建数智平台 · 行政资源业务域模块
   会议室 / 车辆 / 访客 / 资产 / 接待 / 用餐 / 办公用品 / 快递 / 班车 / 流程回调 f018~f022、f082~f089
   ============================================================ */
const today = () => new Date().toISOString().slice(0, 10);
const money = (n) => Number(n || 0).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const ROOMS = [
  { id: 'room1', name: '一楼大会议室', location: '一楼', capacity: 40, equipment: '投影仪 / 音响 / 视频会议' },
  { id: 'room2', name: '一楼 101', location: '一楼', capacity: 12, equipment: '电视屏 / 白板' },
  { id: 'room3', name: '一楼 109', location: '一楼', capacity: 10, equipment: '白板 / 电话会议' },
  { id: 'room4', name: '四楼 401', location: '四楼', capacity: 16, equipment: '投影仪 / 白板' },
  { id: 'room5', name: '四楼 402 会议室', location: '四楼', capacity: 20, equipment: '投影仪 / 视频会议 / 白板' },
  { id: 'room6', name: '三楼洽谈室', location: '三楼', capacity: 6, equipment: '电视屏' }
];

export function ensureAdminSeed(Biz) {
  Biz.db.meta.seeds = Biz.db.meta.seeds || {};
  if (Biz.db.meta.seeds.admin) return;
  Biz.db.meta.seeds.admin = true;
  Biz.db.rooms = Biz.db.rooms && Biz.db.rooms.length ? Biz.db.rooms : ROOMS.map(r => ({ ...r }));
  Biz.db.sealRecords = Biz.db.sealRecords || [];
  // 资产补充维修/领用记录字段
  Biz.all('assets').forEach((a, i) => {
    if (a.records === undefined) {
      a.records = [
        { time: today(), action: '领用', user: a.assignee || '陈一凡', note: '办公设备领用登记' },
        { time: today(), action: '入库', user: '行政服务部', note: '资产验收入库' }
      ];
    }
  });
  // 来访记录补充被访人信息
  Biz.all('visitors').forEach((v, i) => {
    if (!v.hostDept) v.hostDept = ['数字化管理部', '市场营销部', '项目管理部'][i % 3];
    if (!v.plate) v.plate = '';
  });
  // 第二轮扩展：办公用品库存状态重算 / 后勤集合补全
  (Biz.db.officeSupplies || []).forEach(o => { o.status = Number(o.stock) <= Number(o.warningLine) ? '库存预警' : '正常'; });
  (Biz.db.express || []).forEach((e, i) => { e.createdAt = e.createdAt || '2026-11-' + String(10 + i).padStart(2, '0'); });
  (Biz.db.receptions || []).forEach((r, i) => { r.instanceId = r.instanceId || null; r.createdAt = r.createdAt || '2026-11-' + String(8 + i).padStart(2, '0'); });
  (Biz.db.meals || []).forEach((m, i) => { m.instanceId = m.instanceId || null; });
  (Biz.db.buses || []).forEach(b => { b.reserved = Number(b.reserved) || 0; });
  (Biz.db.announcements || []).forEach((a, i) => { a.createdAt = a.createdAt || '2026-11-' + String(6 + i).padStart(2, '0'); });
  Biz.db.meta.seeds.adminAt = new Date().toISOString();
  Biz.persist();
}

export function rooms(Biz) {
  return Biz.db.rooms && Biz.db.rooms.length ? Biz.db.rooms : ROOMS;
}

export function meetingsOf(Biz, date) {
  return Biz.all('meetings').filter(m => m.date === date && m.status !== '已取消');
}

export function roomStatus(Biz, date = today()) {
  const list = meetingsOf(Biz, date);
  return rooms(Biz).map(room => {
    const conflicts = list.filter(m => m.room === room.name);
    return { ...room, busy: conflicts.length, meetings: conflicts };
  });
}

export function freeRooms(Biz, date = today()) {
  return roomStatus(Biz, date).filter(r => r.busy === 0);
}

export function roomConflict(Biz, room, date, start, end) {
  return meetingsOf(Biz, date).find(m => m.room === room && !(end <= m.start || start >= m.end));
}

export function bookRoom(Biz, payload) {
  const { room, date, start, end, title, organizer, attendees } = payload;
  if (!title) throw new Error('请填写会议主题');
  if (!room || !date || !start || !end) throw new Error('请完整选择会议室、日期与时段');
  if (end <= start) throw new Error('结束时间必须晚于开始时间');
  const conflict = roomConflict(Biz, room, date, start, end);
  if (conflict) throw new Error(`会议室冲突：${conflict.title}（${conflict.start}-${conflict.end}，${conflict.organizer}）`);
  const m = Biz.bookMeeting({ title, room, date, start, end, organizer: organizer || Biz.currentUser().name, attendees: attendees || [Biz.currentUser().name], type: '现场会议' });
  Biz.notify({ type: '行政', title: `会议室预订成功：${room}`, detail: `${date} ${start}-${end} · ${title}`, link: '/admin/facility' });
  return m;
}

export function cancelMeeting(Biz, id) {
  const m = Biz.get('meetings', id);
  if (!m) throw new Error('会议不存在');
  Biz.update('meetings', id, { status: '已取消' });
  Biz.audit('行政', `取消会议「${m.title}」`);
  return m;
}

export function vehicles(Biz) {
  return Biz.all('vehicles');
}

export function availableVehicles(Biz, date = today()) {
  return vehicles(Biz).filter(v => {
    const sameDay = (v.bookings || []).filter(b => b.date === date && b.status !== '已取消');
    return sameDay.length === 0 && (v.status === '可用' || (v.bookings || []).length >= 0);
  });
}

export function bookVehicle(Biz, { vehicleId, date, destination, start, end, applicant, reason }) {
  const v = Biz.get('vehicles', vehicleId);
  if (!v) throw new Error('请选择车辆');
  if (!destination) throw new Error('请填写用车目的地');
  const conflict = (v.bookings || []).find(b => b.date === date && b.status !== '已取消' && !(end <= b.start || start >= b.end));
  if (conflict) throw new Error(`车辆冲突：${v.plate} 在 ${date} 已被 ${conflict.applicant} 预约`);
  const booking = { id: 'vb' + Date.now().toString(36), applicant: applicant || Biz.currentUser().name, date, destination, start, end, reason: reason || '', status: '待审批' };
  Biz.update('vehicles', v.id, { bookings: [...(v.bookings || []), booking], status: '已预约' });
  const inst = Biz.startFlow('f022', {
    title: `用车申请：${destination}`, amount: 0,
    related: { entity: 'vehicles', id: v.id, bookingId: booking.id },
    form: { vehicle: v.plate, date, start, end, destination, applicant: booking.applicant }
  });
  booking.instanceId = inst.id;
  Biz.update('vehicles', v.id, { bookings: [...(v.bookings || []).filter(b => b.id !== booking.id), booking] });
  Biz.audit('行政', `用车预约 ${v.plate} ${date} ${destination}`);
  Biz.notify({ type: '行政', title: `用车申请已提交：${v.plate}`, detail: `${date} ${destination}`, link: '/admin/facility' });
  return { booking, instance: inst };
}


/** 用车申请（发起 f084 审批流程，审批通过后预约状态回写） */
export function requestVehicleFlow(Biz, { vehicleId, date, start, end, destination, reason }) {
  const v = Biz.get('vehicles', vehicleId);
  if (!v) throw new Error('请选择车辆');
  if (!destination) throw new Error('请填写用车目的地');
  const conflict = (v.bookings || []).find(b => b.date === date && b.status !== '已取消' && !(end <= b.start || start >= b.end));
  if (conflict) throw new Error(`车辆冲突：${v.plate} 在该时段已被 ${conflict.applicant} 预约`);
  const booking = { id: 'vb' + Date.now().toString(36), applicant: Biz.currentUser().name, date, destination, start, end, reason: reason || '', status: '待审批' };
  Biz.update('vehicles', v.id, { bookings: [...(v.bookings || []), booking], status: '已预约' });
  const inst = Biz.startFlow('f084', { title: `用车申请：${destination}`, amount: 0, related: { entity: 'vehicles', id: v.id, bookingId: booking.id }, form: { vehicle: v.plate, date, start, end, destination, applicant: booking.applicant } });
  booking.instanceId = inst.id;
  Biz.update('vehicles', v.id, { bookings: [...(v.bookings || []).filter(b => b.id !== booking.id), booking] });
  Biz.audit('行政', `用车申请提交：${v.plate} ${date} ${destination}`);
  return { booking, instance: inst };
}

export function addVisitor(Biz, data) {
  const v = Biz.create('visitors', { status: '已预约', visitDate: data.visitDate || today(), ...data });
  Biz.audit('行政', `访客登记：${v.name}（${v.company}）`);
  Biz.notify({ type: '行政', title: `访客来访登记：${v.name}`, detail: `${v.company} · ${v.visitDate}`, link: '/admin/facility' });
  return v;
}

export function moveVisitor(Biz, id, status) {
  const v = Biz.get('visitors', id);
  if (!v) throw new Error('访客记录不存在');
  Biz.update('visitors', id, { status, updatedAt: today() });
  Biz.audit('行政', `访客「${v.name}」状态更新为 ${status}`);
  return v;
}

export function moveAsset(Biz, id, action, payload = {}) {
  const a = Biz.get('assets', id);
  if (!a) throw new Error('资产不存在');
  const rec = { time: today(), action, user: payload.user || Biz.currentUser().name, note: payload.note || '' };
  const records = [rec, ...(a.records || [])];
  const patch = { records };
  if (action === '领用') { patch.status = '使用中'; patch.assignee = rec.user; patch.keeper = rec.user; }
  if (action === '归还') { patch.status = '闲置'; patch.assignee = null; patch.keeper = null; }
  if (action === '维修') { patch.status = '维修中'; }
  if (action === '维修完成') { patch.status = '使用中'; }
  if (action === '盘点') { patch.lastCheckAt = today(); }
  Biz.update('assets', id, patch);
  Biz.audit('行政', `资产${action}：${a.name}（${a.code}）`);
  return Biz.get('assets', id);
}

export function assetStats(Biz) {
  const list = Biz.all('assets');
  const value = list.reduce((s, a) => s + (Number(a.value) || 0), 0);
  const byDept = {};
  list.forEach(a => { byDept[a.dept] = (byDept[a.dept] || 0) + (Number(a.value) || 0); });
  return { count: list.length, value, byDept, repairing: list.filter(a => a.status === '维修中').length };
}


/* ================= 第二轮：后勤业务动作（接待 / 用餐 / 用品 / 快递 / 班车 / 公告 / 印章） ================= */
export function createReception(Biz, data) {
  const rec = Biz.create('receptions', { status: '待审批', owner: Biz.currentUser().name, createdAt: today(), ...data });
  Biz.audit('行政', `新建接待申请：${rec.title}`);
  return rec;
}

export function createMeal(Biz, data) {
  const rec = Biz.create('meals', { status: '待审批', applicant: Biz.currentUser().name, createdAt: today(), ...data });
  Biz.audit('行政', `新建用餐申请：${rec.title}`);
  return rec;
}

export function createSupply(Biz, data) {
  const stock = Number(data.stock) || 0;
  const warningLine = Number(data.warningLine) || 0;
  const rec = Biz.create('officeSupplies', { ...data, stock, warningLine, status: stock <= warningLine ? '库存预警' : '正常', createdAt: today() });
  Biz.audit('行政', `新增办公用品：${rec.name}（库存 ${stock}${rec.unit || ''}）`);
  return rec;
}

export function replenishSupply(Biz, supplyId, qty) {
  const s = Biz.get('officeSupplies', supplyId);
  if (!s) throw new Error('办公用品不存在');
  const add = Number(qty) || 0;
  if (!(add > 0)) throw new Error('补货数量必须大于 0');
  const stock = Number(s.stock || 0) + add;
  Biz.update('officeSupplies', supplyId, { stock, status: stock <= Number(s.warningLine || 0) ? '库存预警' : '正常' });
  Biz.audit('行政', `办公用品补货：${s.name} +${add}${s.unit || ''}，当前库存 ${stock}`);
  Biz.notify({ type: '行政', title: `办公用品已补货：${s.name}`, detail: `补货 ${add}${s.unit || ''}，当前库存 ${stock}`, link: '/boards/admin?tab=supply' });
  return Biz.get('officeSupplies', supplyId);
}

/** 库存扣减（领用审批通过时由 f087 回调触发） */
export function consumeSupply(Biz, supplyId, qty, user) {
  const s = Biz.get('officeSupplies', supplyId);
  if (!s) return null;
  const use = Math.max(0, Number(qty) || 0);
  if (use > Number(s.stock || 0)) throw new Error(`「${s.name}」库存不足（当前 ${s.stock}${s.unit || ''}）`);
  const stock = Number(s.stock || 0) - use;
  Biz.update('officeSupplies', supplyId, { stock, status: stock <= Number(s.warningLine || 0) ? '库存预警' : '正常' });
  Biz.audit('行政', `办公用品领用出库：${s.name} -${use}${s.unit || ''}，剩余 ${stock}`);
  return Biz.get('officeSupplies', supplyId);
}

export function createExpress(Biz, data) {
  const rec = Biz.create('express', { trackingNo: 'SF' + Date.now().toString().slice(-10), status: '待取件', sendDate: today(), fee: 0, ...data });
  Biz.audit('行政', `快递寄送：${rec.receiver}（${rec.type}）`);
  return rec;
}

export function createBusBooking(Biz, busId, people) {
  const bus = Biz.get('buses', busId);
  if (!bus) throw new Error('班车不存在');
  const n = Number(people) || 1;
  if (Number(bus.reserved || 0) + n > Number(bus.seats || 0)) throw new Error(`班车「${bus.line}」余座不足（余 ${Number(bus.seats || 0) - Number(bus.reserved || 0)} 座）`);
  Biz.update('buses', busId, { reserved: Number(bus.reserved || 0) + n });
  Biz.audit('行政', `班车预定：${bus.line} +${n} 人`);
  return Biz.get('buses', busId);
}

export function createAnnouncement(Biz, data) {
  const rec = Biz.create('announcements', { status: '待审核', publisher: Biz.currentUser().dept, publishDate: today(), views: 0, ...data });
  Biz.audit('行政', `拟发公告：${rec.title}`);
  return rec;
}

export function submitAdminFlow(Biz, flowKey, { title, amount = 0, related = null, form = {} }) {
  const inst = Biz.startFlow(flowKey, { title, amount, related, form });
  if (related && related.entity && related.id) {
    const rec = Biz.get(related.entity, related.id);
    if (rec) Biz.update(related.entity, rec.id, { instanceId: inst.id });
  }
  return inst;
}

export function supplyAlerts(Biz) {
  return Biz.all('officeSupplies').filter(s => Number(s.stock) <= Number(s.warningLine));
}

export function receptionStats(Biz) {
  const list = Biz.all('receptions');
  return {
    total: list.length,
    pending: list.filter(r => r.status === '待审批').length,
    done: list.filter(r => r.status === '已完成').length,
    budget: list.reduce((s, r) => s + Number(r.budget || 0), 0)
  };
}

/* ---------------- 注册：种子 + 流程回调 f018~f022、f082~f089 ---------------- */
export function register(Biz) {
  ensureAdminSeed(Biz);

  const finish = (inst, biz, text) => biz.notify({ type: '行政', title: `${inst.status === 'approved' ? '审批通过' : '审批驳回'}：${inst.title}`, detail: text, link: '/admin/facility' });

  Biz.onFlowComplete('f018', (inst, biz) => { // 出差申请 → 生成考勤出差记录 + 差旅报销草稿
    const rel = inst.related || {};
    if (inst.status === 'approved') {
      const form = inst.form || {};
      biz.create('attendance', { user: inst.initiator, date: form.date || today(), clockIn: '出差', clockOut: '', status: '出差', hours: 8, location: form.destination || '异地出差' });
      if (Number(inst.amount) > 0) {
        biz.create('expenseClaims', {
          code: biz.nextCode('BX', 'expense'), title: `差旅报销-${form.destination || inst.title}`, type: '差旅费',
          applicant: inst.initiator, dept: inst.initiatorDept, amount: Number(inst.amount), status: '草稿',
          budgetId: (biz.all('budgets').find(b => b.dept === inst.initiatorDept) || {}).id || 'bd0',
          items: [{ name: '出差交通与住宿', spec: '', qty: 1, price: Number(inst.amount), amount: Number(inst.amount) }],
          invoices: [], createdAt: new Date().toISOString(), remark: '出差审批通过后自动生成差旅报销草稿'
        });
      }
      biz.audit('行政', `出差审批通过，生成考勤与差旅报销草稿：${inst.title}`);
    }
    finish(inst, biz, '出差记录已写入考勤台账');
  });

  Biz.onFlowComplete('f019', (inst, biz) => { // 办公用品领用 → 资产领用/新增
    const rel = inst.related || {};
    if (inst.status === 'approved') {
      if (rel.entity === 'assets' && rel.id && biz.get('assets', rel.id)) {
        moveAsset(biz, rel.id, '领用', { user: inst.initiator, note: `办公用品领用审批通过（${inst.code}）` });
      } else if (inst.form && inst.form.assetName) {
        biz.create('assets', {
          code: biz.nextCode('ZC', 'asset'), name: inst.form.assetName, category: inst.form.category || '办公设备',
          dept: inst.initiatorDept, keeper: inst.initiator, value: Number(inst.amount) || 0, status: '使用中',
          buyDate: today(), assignee: inst.initiator, records: [{ time: today(), action: '领用', user: inst.initiator, note: '办公用品领用审批通过' }]
        });
      }
      biz.audit('行政', `办公用品领用审批通过：${inst.title}`);
    }
    finish(inst, biz, '资产领用台账已更新');
  });

  Biz.onFlowComplete('f020', (inst, biz) => { // 印章使用 → 用印记录
    if (inst.status === 'approved') {
      biz.db.sealRecords = biz.db.sealRecords || [];
      biz.db.sealRecords.unshift({ id: 'seal' + Date.now().toString(36), date: today(), user: inst.initiator, title: inst.title, sealType: (inst.form || {}).sealType || '资料用印', opinion: '审批通过，予以用印' });
      biz.audit('行政', `印章使用登记：${inst.title}`);
    }
    finish(inst, biz, '用印申请已处理');
  });

  Biz.onFlowComplete('f021', (inst, biz) => { // 会议室预定 → 预订/取消
    const rel = inst.related || {};
    if (rel.entity === 'meetings' && rel.id) {
      const m = biz.get('meetings', rel.id);
      if (m) biz.update('meetings', m.id, { status: inst.status === 'approved' ? '已预订' : '已取消', approved: inst.status === 'approved' });
    } else if (inst.status === 'approved' && (inst.form || {}).room) {
      try {
        const f = inst.form;
        biz.bookMeeting({ title: f.title || inst.title, room: f.room, date: f.date || today(), start: f.start || '09:00', end: f.end || '10:00', organizer: inst.initiator, attendees: [inst.initiator], type: '现场会议' });
      } catch (e) { biz.audit('行政', `会议室自动预订失败：${e.message}`); }
    }
    finish(inst, biz, '会议预订状态已回写');
  });

  Biz.onFlowComplete('f022', (inst, biz) => { // 用车申请 → 车辆预约状态
    const rel = inst.related || {};
    if (rel.entity === 'vehicles' && rel.id) {
      const v = biz.get('vehicles', rel.id);
      if (v) {
        const bookings = (v.bookings || []).map(b => b.id === rel.bookingId ? { ...b, status: inst.status === 'approved' ? '已审批' : '已取消' } : b);
        biz.update('vehicles', v.id, { bookings, status: inst.status === 'approved' ? '已预约' : '可用' });
      }
    }
    finish(inst, biz, '车辆预约状态已回写');
  });

  /* ---------- 第二轮：后勤流程 f082~f089 回调（f090~f095 公文/印章/档案/公告由 modules/docs.js 统一回写） ---------- */
  const relOf = (inst) => inst.related || {};
  const mark = (biz, entity, id, patch, actionText) => {
    const rec = biz.get(entity, id);
    if (!rec) return null;
    biz.update(entity, id, patch);
    if (actionText) biz.audit('行政', actionText);
    return biz.get(entity, id);
  };
  Biz.onFlowComplete('f082', (inst, biz) => { // 会议申请
    const rel = relOf(inst);
    if (inst.status === 'approved') {
      const f = inst.form || {};
      if (rel.entity === 'meetings' && rel.id) mark(biz, 'meetings', rel.id, { status: '已预订', approved: true });
      else if (f.room) { try { biz.bookMeeting({ title: f.title || inst.title, room: f.room, date: f.date || today(), start: f.start || '09:00', end: f.end || '10:00', organizer: inst.initiator, attendees: [inst.initiator], type: '现场会议' }); } catch (e) { biz.audit('行政', '会议自动预订失败：' + e.message); } }
    }
    biz.notify({ type: '行政', title: `会议申请${inst.status === 'approved' ? '已通过' : '被驳回'}：${inst.title}`, detail: '会议预订状态已回写', link: '/boards/admin?tab=meeting' });
  });
  Biz.onFlowComplete('f083', (inst, biz) => { // 会议室预定申请
    const rel = relOf(inst);
    if (rel.entity === 'meetings' && rel.id) mark(biz, 'meetings', rel.id, { status: inst.status === 'approved' ? '已预订' : '已取消', approved: inst.status === 'approved' });
    biz.notify({ type: '行政', title: `会议室预定${inst.status === 'approved' ? '成功' : '被驳回'}：${inst.title}`, detail: '会议室台账已更新', link: '/boards/admin?tab=meeting' });
  });
  Biz.onFlowComplete('f084', (inst, biz) => { // 用车申请
    const rel = relOf(inst);
    if (rel.entity === 'vehicles' && rel.id) {
      const v = biz.get('vehicles', rel.id);
      if (v) {
        const bookings = (v.bookings || []).map(b => b.id === rel.bookingId ? { ...b, status: inst.status === 'approved' ? '已审批' : '已取消' } : b);
        biz.update('vehicles', v.id, { bookings, status: inst.status === 'approved' ? '已预约' : '可用' });
      }
    }
    biz.notify({ type: '行政', title: `用车申请${inst.status === 'approved' ? '已通过' : '被驳回'}：${inst.title}`, detail: '车辆预约状态已回写', link: '/boards/admin?tab=vehicle' });
  });
  Biz.onFlowComplete('f085', (inst, biz) => { // 接待申请
    const rel = relOf(inst);
    if (rel.entity === 'receptions' && rel.id) mark(biz, 'receptions', rel.id, { status: inst.status === 'approved' ? '已审批' : '已驳回', approvedAt: inst.status === 'approved' ? today() : null });
    biz.notify({ type: '行政', title: `接待申请${inst.status === 'approved' ? '已审批' : '被驳回'}：${inst.title}`, detail: '接待台账已更新', link: '/boards/admin?tab=reception' });
  });
  Biz.onFlowComplete('f086', (inst, biz) => { // 用餐申请
    const rel = relOf(inst);
    if (rel.entity === 'meals' && rel.id) mark(biz, 'meals', rel.id, { status: inst.status === 'approved' ? '已审批' : '已驳回' });
    biz.notify({ type: '行政', title: `用餐申请${inst.status === 'approved' ? '已审批' : '被驳回'}：${inst.title}`, detail: '用餐台账已更新', link: '/boards/admin?tab=meal' });
  });
  Biz.onFlowComplete('f087', (inst, biz) => { // 办公用品领用 → 库存减少
    const rel = relOf(inst);
    const form = inst.form || {};
    const demandId = rel.entity === 'officeSupplies' ? rel.id : form.supplyId;
    if (inst.status === 'approved' && demandId) {
      try {
        const row = biz.get('officeSupplies', demandId);
        if (row) consumeSupply(biz, row.id, Number(form.qty || rel.qty || 1), inst.initiator);
        else biz.audit('行政', '办公用品领用：未找到对应用品记录');
      } catch (e) { biz.audit('行政', '办公用品出库失败：' + e.message); }
    }
    biz.notify({ type: '行政', title: `办公用品领用${inst.status === 'approved' ? '已出库' : '被驳回'}：${inst.title}`, detail: inst.status === 'approved' ? `领用 ${form.qty || 1} 件，库存已扣减` : '请调整领用数量后重新提交', link: '/boards/admin?tab=supply' });
  });
  Biz.onFlowComplete('f088', (inst, biz) => { // 快递寄送申请
    if (inst.status === 'approved') {
      const f = inst.form || {};
      biz.create('express', { trackingNo: 'SF' + Date.now().toString().slice(-10), sender: inst.initiator, receiver: f.receiver || '--', address: f.address || '--', type: f.type || '文件', status: '待取件', sendDate: today(), fee: Number(f.fee) || 0 });
      if (relOf(inst).entity === 'express' && relOf(inst).id) mark(biz, 'express', relOf(inst).id, { status: '待取件' });
    }
    biz.notify({ type: '行政', title: `快递寄送${inst.status === 'approved' ? '已受理' : '被驳回'}：${inst.title}`, detail: '快递台账已更新', link: '/boards/admin?tab=express' });
  });
  Biz.onFlowComplete('f089', (inst, biz) => { // 班车预定
    const rel = relOf(inst);
    const form = inst.form || {};
    if (inst.status === 'approved') {
      const busId = rel.entity === 'buses' ? rel.id : form.busId;
      const bus = busId ? biz.get('buses', busId) : null;
      if (bus) biz.update('buses', bus.id, { reserved: Math.min(Number(bus.seats || 0), Number(bus.reserved || 0) + Number(form.people || 1)) });
    }
    biz.notify({ type: '行政', title: `班车预定${inst.status === 'approved' ? '已确认' : '被驳回'}：${inst.title}`, detail: '班车余座已更新', link: '/boards/admin?tab=bus' });
  });
}

export default { register };
