/* ============================================================
   业务域模块 · 公文 / 档案 / 用印 / 公告
   —— 种子增强（幂等）+ 流程完成回调（f082/f087/f090/f091/f092/f093/f094/f095）
   ============================================================ */

const DAY = 86400000;
const today = () => new Date().toISOString().slice(0, 10);
const plusDays = (n) => new Date(Date.now() + n * DAY).toISOString().slice(0, 10);
const fmtTime = (d = new Date()) => {
  const p = (x) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
};
const uid = (p) => p + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

/* 通过 related / form 关联到业务单据 */
function linkedRecord(inst, biz, entity, keys = []) {
  const rel = inst.related || {};
  if (rel.entity === entity && rel.id) {
    const hit = biz.get(entity, rel.id);
    if (hit) return hit;
  }
  const form = inst.form || {};
  for (const k of keys) {
    if (form[k]) {
      const hit = biz.get(entity, form[k]);
      if (hit) return hit;
    }
  }
  return null;
}
function pushLog(record, action, content, user) {
  const logs = Array.isArray(record.logs) ? record.logs.slice() : [];
  logs.push({ time: fmtTime(), user: user || '系统', action, content });
  return logs;
}
function notifyInitiator(biz, inst, type, title, detail, link) {
  /* f090~f095 流程回调唯一归属本模块（admin.js 已移除重复注册），业务通知必须真实推送 */
  biz.notify({ type, title, detail, link, to: inst.initiator });
}
function notifyGlobal(biz, inst, payload) {
  biz.notify(payload);
}

/* ============================================================
   种子增强（幂等）
   ============================================================ */
export function ensureDocsSeed(biz) {
  biz.seedOnce('docs-domain', (b) => {
    b.db.meta.seeds = b.db.meta.seeds || {};
    if (b.db.meta.seeds.docs) return;
    b.db.meta.seeds.docs = true;

    /* 公文：密级 / 主办部门 / 办理人 / 附件 / 流转记录 */
    (b.db.officialDocs || []).forEach((d, i) => {
      d.secret = d.secret || ['公开', '内部', '秘密'][i % 3];
      d.dept = d.dept || ['行政服务部', '数字化管理部', '合同管理部', '财务资金部'][i % 4];
      d.handler = d.handler || ['郑晓峰', '陈一凡', '周婉婷'][i % 3];
      d.attachmentsList = d.attachmentsList || Array.from({ length: Math.max(1, Number(d.attachments) || 1) }).map((_, j) => ({
        name: `${d.title.slice(0, 14)}_附件${j + 1}.pdf`, size: (1 + j * 0.6).toFixed(1) + ' MB'
      }));
      d.logs = d.logs || [
        { time: d.receiveDate || today(), user: d.from || '系统', action: '登记', content: `${d.type || '公文'}登记入库，主办部门：${d.dept}` }
      ];
      if (d.status === '已归档') d.archivedAt = d.archivedAt || d.receiveDate || today();
      d.instanceId = d.instanceId || null;
    });

    /* 档案：借阅记录 / 附件 / 归档时间 */
    (b.db.archives || []).forEach((a, i) => {
      a.borrowRecords = a.borrowRecords || (a.status === '借阅中' ? [{
        id: 'br' + i, borrower: ['陈一凡', '林俊豪', '周婉婷'][i % 3], borrowDate: today(), dueDate: plusDays(15),
        status: '借阅中', instanceId: null, note: '部门业务查阅'
      }] : []);
      a.attachmentsList = a.attachmentsList || [
        { name: `${a.title}_卷内目录.pdf`, size: '2.4 MB' },
        { name: `${a.title}_移交清单.xlsx`, size: '186 KB' }
      ];
      a.archivedAt = a.archivedAt || (a.status === '已归档' ? a.storageDate : null);
      a.instanceId = a.instanceId || null;
    });

    /* 公告：正文 / 附件 */
    (b.db.announcements || []).forEach((n, i) => {
      n.content = n.content || `${n.title}\n\n各部门、各单位：\n\n为落实集团数字化转型年度工作安排，现将有关事项通知如下：\n一、请各部门高度重视，明确责任人并按期推进；\n二、相关材料请于发布后 5 个工作日内报送行政服务部；\n三、如有疑问请联系行政服务部（内线 6688）。\n\n${n.publisher || '行政服务部'}\n${n.publishDate || today()}`;
      n.attachmentsList = n.attachmentsList || [{ name: `${n.title.slice(0, 16)}.pdf`, size: '1.2 MB' }];
      n.author = n.author || n.publisher || '行政服务部';
      n.instanceId = n.instanceId || null;
    });

    /* 印章：用印记录 */
    (b.db.seals || []).forEach((s, i) => {
      s.records = s.records || [{ time: s.date || today(), user: s.applicant || '经办人', action: '用印申请', note: `${s.copies || 1} 份 · ${s.reason || ''}` }];
      s.instanceId = s.instanceId || null;
      s.dept = s.dept || ['行政服务部', '合同管理部', '财务资金部'][i % 3];
    });

    /* 种子在办流程：公文 / 公告 / 印章 / 借阅各一条真实待办 */
    const seedFlow = (flowKey, title, related, form, apply) => {
      const dup = (b.db.workflow.instances || []).some(i =>
        i.flowKey === flowKey && i.status === 'running' && i.related && i.related.entity === related.entity && i.related.id === related.id);
      if (dup) return;
      const inst = b.startFlow(flowKey, { title, related, form: { ...form, docId: related.id, recordId: related.id } });
      apply(inst);
    };
    const od = (b.db.officialDocs || []).find(d => d.id === 'od2');
    if (od) seedFlow('f093', `收文办理：${od.title}`, { entity: 'officialDocs', id: od.id }, { docId: od.id }, (inst) => {
      b.update('officialDocs', od.id, { status: '办理中', instanceId: inst.id, logs: pushLog(od, '发起办理', `收文办理流程 ${inst.code} 已发起`) });
    });
    const an = (b.db.announcements || []).find(n => n.id === 'an1');
    if (an) seedFlow('f090', `公告发布：${an.title}`, { entity: 'announcements', id: an.id }, { docId: an.id }, (inst) => {
      b.update('announcements', an.id, { status: '待审核', instanceId: inst.id });
    });
    const sl = (b.db.seals || []).find(s => s.id === 'sl1');
    if (sl) seedFlow('f091', `印章使用：${sl.title}`, { entity: 'seals', id: sl.id }, { docId: sl.id }, (inst) => {
      b.update('seals', sl.id, { status: '审批中', instanceId: inst.id });
    });
    const ar = (b.db.archives || []).find(a => a.id === 'ar2');
    if (ar) seedFlow('f092', `档案借阅：${ar.title}`, { entity: 'archives', id: ar.id }, { docId: ar.id }, (inst) => {
      /* 结清历史无流程借阅记录，保证同一档案至多一条真实“借阅中”记录 */
      const history = (ar.borrowRecords || []).map(r => r.instanceId ? r : { ...r, status: '已归还', returnDate: r.returnDate || today() });
      const rec = { id: uid('br'), borrower: inst.initiator, borrowDate: today(), dueDate: plusDays(10), status: '审批中', instanceId: inst.id, note: '档案借阅申请' };
      b.update('archives', ar.id, { status: '已归档', instanceId: inst.id, borrowRecords: [...history, rec] });
    });

    b.audit('系统', '公文/档案业务域初始化：公文、印章、公告、档案借阅种子与在办流程就绪');
    b.persist();
  });
}

/* ============================================================
   流程完成回调
   ============================================================ */
/* 公文：收文 f093 / 发文 f094 / 签报 f095 */
export function handleOfficialDoc(inst, biz) {
  const doc = linkedRecord(inst, biz, 'officialDocs', ['docId', 'recordId']);
  if (!doc) return;
  if (inst.status === 'approved') {
    biz.update('officialDocs', doc.id, {
      status: '已办结', completedAt: today(), instanceId: inst.id,
      logs: pushLog(doc, '审批通过', `流程 ${inst.code} 全部节点审批通过，公文办结待归档`)
    });
    notifyInitiator(biz, inst, '公文', `公文办结：${doc.title}`, `审批通过，可在公文管理办理归档（${doc.code}）`, '/docs/official');
    biz.audit('公文', `「${doc.code}」审批通过，状态更新为已办结`);
  } else if (inst.status === 'rejected') {
    biz.update('officialDocs', doc.id, {
      status: '已退回', instanceId: inst.id,
      logs: pushLog(doc, '审批驳回', `流程 ${inst.code} 被驳回，请修改后重新办理`)
    });
    notifyInitiator(biz, inst, '公文', `公文被退回：${doc.title}`, '请修改后重新发起办理', '/docs/official');
    biz.audit('公文', `「${doc.code}」审批被驳回`);
  } else if (inst.status === 'withdrawn') {
    biz.update('officialDocs', doc.id, {
      status: '已撤回', instanceId: inst.id,
      logs: pushLog(doc, '撤回', `发起人撤回流程 ${inst.code}`)
    });
  }
}

/* 公告发布 f090 */
export function handleAnnouncement(inst, biz) {
  const ann = linkedRecord(inst, biz, 'announcements', ['docId', 'recordId']);
  if (!ann) return;
  if (inst.status === 'approved') {
    biz.update('announcements', ann.id, {
      status: '已发布', publishDate: today(), instanceId: inst.id,
      logs: pushLog(ann, '发布', `审核通过，公告已正式发布（${inst.code}）`)
    });
    notifyGlobal(biz, inst, { type: '公告', title: `公告已发布：${ann.title}`, detail: `${ann.publisher || '行政服务部'} · ${today()}`, link: '/docs/official?tab=notice' });
    biz.audit('公告', `「${ann.title}」审核通过并发布`);
  } else if (inst.status === 'rejected') {
    biz.update('announcements', ann.id, {
      status: '已驳回', instanceId: inst.id,
      logs: pushLog(ann, '审核驳回', '公告审核未通过，请修改后重新提交')
    });
    notifyInitiator(biz, inst, '公告', `公告被驳回：${ann.title}`, '请修改内容后重新提交审核', '/docs/official?tab=notice');
  }
}

/* 印章使用 f091 */
export function handleSeal(inst, biz) {
  const seal = linkedRecord(inst, biz, 'seals', ['docId', 'recordId', 'sealId']);
  if (!seal) return;
  if (inst.status === 'approved') {
    biz.update('seals', seal.id, {
      status: '已用印', date: today(), instanceId: inst.id,
      records: [...(seal.records || []), { time: fmtTime(), user: inst.initiator, action: '用印完成', note: `${seal.copies || 1} 份 · ${seal.sealType || '印章'}` }]
    });
    notifyInitiator(biz, inst, '印章', `用印审批通过：${seal.title}`, `请到行政服务部办理${seal.sealType || '用印'}（${seal.copies || 1} 份）`, '/docs/official?tab=seal');
    biz.audit('印章', `「${seal.title}」用印审批通过，登记为已用印`);
  } else if (inst.status === 'rejected') {
    biz.update('seals', seal.id, {
      status: '已驳回', instanceId: inst.id,
      records: [...(seal.records || []), { time: fmtTime(), user: '审批人', action: '审批驳回', note: (inst.history[inst.history.length - 1] || {}).opinion || '材料不完整' }]
    });
    notifyInitiator(biz, inst, '印章', `用印审批被驳回：${seal.title}`, '请补充材料后重新发起', '/docs/official?tab=seal');
  }
}

/* 档案借阅 f092 */
export function handleArchiveBorrow(inst, biz) {
  const ar = linkedRecord(inst, biz, 'archives', ['docId', 'recordId', 'archiveId']);
  if (!ar) return;
  const records = (ar.borrowRecords || []).slice();
  const idx = records.findIndex(r => r.instanceId === inst.id);
  const baseRecord = idx >= 0 ? records[idx] : {
    id: uid('br'), borrower: inst.initiator, borrowDate: today(), dueDate: plusDays(15), status: '审批中', instanceId: inst.id, note: '档案借阅申请'
  };
  if (inst.status === 'approved') {
    const next = {
      ...baseRecord, status: '借阅中', borrowDate: today(),
      dueDate: baseRecord.dueDate || (inst.form && inst.form.dueDate) || plusDays(15),
      approvedAt: today()
    };
    if (idx >= 0) records[idx] = next; else records.push(next);
    biz.update('archives', ar.id, { status: '借阅中', instanceId: inst.id, borrowRecords: records });
    notifyInitiator(biz, inst, '档案', `档案借阅通过：${ar.title}`, `借阅期至 ${next.dueDate}，请按期归还`, '/docs/archive?tab=borrow');
    biz.audit('档案', `「${ar.code}」借阅审批通过，状态更新为借阅中`);
  } else if (inst.status === 'rejected') {
    if (idx >= 0) records[idx] = { ...baseRecord, status: '已驳回' };
    biz.update('archives', ar.id, { status: '已归档', borrowRecords: records });
    notifyInitiator(biz, inst, '档案', `档案借阅被驳回：${ar.title}`, '请补充借阅事由后重新申请', '/docs/archive?tab=borrow');
    biz.audit('档案', `「${ar.code}」借阅审批被驳回`);
  }
}

/* 会议申请 f082 → 生成会议预订 */
export function handleMeeting(inst, biz) {
  if (inst.status !== 'approved') return;
  const f = inst.form || {};
  const title = f.title || inst.title;
  const room = f.room || '四楼 402 会议室';
  const date = f.date || today();
  const existed = biz.all('meetings').some(m => m.title === title && m.date === date && m.room === room);
  if (existed) { biz.audit('会议', `会议申请审批通过，会议预订已由后勤模块完成（${room} ${date}）`); notifyInitiator(biz, inst, '会议', `会议预订成功：${title}`, `${room} · ${date}`, '/admin/facility'); return; }
  try {
    const m = biz.bookMeeting({
      title, room, date, start: f.start || '09:00', end: f.end || '10:00', organizer: inst.initiator,
      attendees: f.attendees || [inst.initiator], type: f.type || '现场会议'
    });
    biz.audit('会议', `会议申请审批通过，已预订 ${m.room} ${m.date} ${m.start}-${m.end}`);
    notifyInitiator(biz, inst, '会议', `会议预订成功：${m.title}`, `${m.room} · ${m.date} ${m.start}-${m.end}`, '/admin/facility');
  } catch (e) {
    biz.audit('会议', `会议申请审批通过但自动预订失败：${e.message}`);
    notifyInitiator(biz, inst, '会议', `会议申请审批通过：${inst.title}`, `请到行政服务部手动预订会议室（${room}）`, '/admin/facility');
  }
}

/* 办公用品领用 f087 → 扣减库存 / 资产登记 */
export function handleOfficeSupply(inst, biz) {
  if (inst.status !== 'approved') return;
  const f = inst.form || {};
  const supply = f.supplyId ? biz.get('officeSupplies', f.supplyId) : null;
  const qty = Number(f.qty) || 1;
  if (supply) {
    /* 兼容 admin.js 已执行 consumeSupply 的情况，避免重复扣减 */
    const already = (biz.db.audit || []).slice(0, 4).some(a => String(a.detail || '').includes('办公用品领用出库') && String(a.detail || '').includes(supply.name));
    if (already) {
      biz.audit('行政', `办公用品领用：${supply.name} × ${qty}，库存已由后勤模块扣减`);
    } else {
      const stock = Math.max(0, (Number(supply.stock) || 0) - qty);
      biz.update('officeSupplies', supply.id, { stock, status: stock <= (Number(supply.warningLine) || 0) ? '库存预警' : '正常' });
      biz.audit('行政', `办公用品领用：${supply.name} × ${qty}，库存扣减为 ${stock}`);
    }
  }
  biz.create('assets', {
    code: biz.nextCode('ZC', 'asset'), name: f.itemName || (supply && supply.name) || '办公用品领用', category: '办公用品',
    dept: inst.initiatorDept, keeper: inst.initiator, value: Number(inst.amount) || 0, status: '使用中',
    buyDate: today(), assignee: inst.initiator, records: [{ time: today(), action: '领用', user: inst.initiator, note: `办公用品领用审批通过（${inst.code}）` }]
  });
  notifyInitiator(biz, inst, '行政', `办公用品领用通过：${(supply && supply.name) || f.itemName || inst.title}`, `数量 ${qty}，已登记资产台账`, '/admin/facility');
}

/* 注册 */
let registered = false;
export function register(biz) {
  ensureDocsSeed(biz);
  if (registered) return;
  registered = true;
  /* Lead 裁决：f082~f089 后勤域归 modules/admin.js；此处只注册公文/印章/档案/公告 f090~f095 */
  const hooks = {
    f090: handleAnnouncement,
    f091: handleSeal,
    f092: handleArchiveBorrow,
    f093: handleOfficialDoc,
    f094: handleOfficialDoc,
    f095: handleOfficialDoc
  };
  Object.entries(hooks).forEach(([key, fn]) => biz.onFlowComplete(key, fn));
  biz.audit('系统', '公文/档案业务域流程回调已注册（f090/f091/f092/f093/f094/f095）');
  biz.persist();
}

export default { register, ensureDocsSeed };
