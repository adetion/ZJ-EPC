/* ============================================================
   中建数智平台 · 客户服务业务域模块
   - 幂等种子扩展（工单 SLA 时限 / 处理记录 / 满意度数据补齐）
   - 流程完成回调：f012 客户投诉处理（通过→工单关闭、驳回→退回处理）
   ============================================================ */
import { Biz } from '../core/biz.js';

const fmtTime = (d = new Date()) => {
  const p = (x) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
};
const today = () => new Date().toISOString().slice(0, 10);

const SLA_HOURS = { '高': 4, '中': 8, '低': 24 };
const AUTO_SLA = {
  '待受理': 0, '处理中': 4, '待客户确认': 12, '待客户确认中': 12, '已关闭': null
};

function ensureRecord(t) {
  const priority = t.priority || '中';
  const slaHours = t.slaHours || SLA_HOURS[priority] || 8;
  const patch = {};
  if (!t.slaHours) patch.slaHours = slaHours;
  if (!t.slaDueAt) {
    const base = new Date(String(t.createdAt || today()).replace(/-/g, '/'));
    if (!isNaN(base.getTime())) patch.slaDueAt = new Date(base.getTime() + slaHours * 3600000).toISOString();
  }
  if (t.responseAt === undefined) patch.responseAt = ['已关闭', '待客户确认'].includes(t.status) ? t.createdAt : null;
  if (!Array.isArray(t.records) || !t.records.length) {
    patch.records = [{
      time: t.createdAt || today(), user: t.assignee || '罗子昂', action: '受理',
      content: '客服已接收客户反馈，正在排查问题原因。'
    }];
  }
  if (t.satisfaction === undefined) {
    patch.satisfaction = t.status === '已关闭' ? { score: 5, comment: '处理及时，服务专业。', time: today() } : null;
  }
  if (!t.contractId) {
    const c = (Biz.all('contracts') || []).find(x => x.customerId === t.customerId);
    if (c) patch.contractId = c.id;
  }
  if (Object.keys(patch).length) Biz.update('tickets', t.id, patch);
}

function seedExtras(biz) {
  (biz.all('tickets') || []).forEach((t, idx) => {
    const priority = t.priority || '中';
    const slaHours = t.slaHours || SLA_HOURS[priority] || 8;
    const patch = {};
    if (!t.slaHours) patch.slaHours = slaHours;
    if (!t.slaDueAt) {
      const base = new Date(String(t.createdAt || today()).replace(/-/g, '/'));
      if (!isNaN(base.getTime())) patch.slaDueAt = new Date(base.getTime() + slaHours * 3600000).toISOString();
    }
    if (t.responseAt === undefined) patch.responseAt = ['已关闭', '待客户确认'].includes(t.status) ? t.createdAt : null;
    if (!Array.isArray(t.records) || !t.records.length) {
      patch.records = [{ time: t.createdAt || today(), user: t.assignee || '罗子昂', action: '受理', content: '客服已接收客户反馈，正在排查问题原因。' }];
    }
    if (t.satisfaction === undefined) patch.satisfaction = t.status === '已关闭' ? { score: 5, comment: '处理及时，服务专业。', time: today() } : null;
    if (t.satisfaction && !t.satisfaction.time) { patch.satisfaction = { ...t.satisfaction, time: t.updatedAt || t.createdAt || today() }; }
    // 未关闭工单若创建时间过旧，回拨到近 5 天内，保证 SLA 演示口径真实（幂等）
    if (t.status !== '已关闭') {
      const created = new Date(String(t.createdAt || '').replace(/-/g, '/'));
      if (!isNaN(created.getTime()) && (Date.now() - created.getTime()) / 86400000 > 5) {
        const offset = 1 + (idx % 4);
        const d = new Date(Date.now() - offset * 86400000 + ((idx % 5) * 3600000));
        patch.createdAt = d.toISOString();
        patch.slaDueAt = new Date(d.getTime() + slaHours * 3600000).toISOString();
        patch.responseAt = offset > 1 ? new Date(d.getTime() + 1800000).toISOString() : null;
      }
    }
    if (!t.contractId) {
      const c = (biz.all('contracts') || []).find(x => x.customerId === t.customerId);
      if (c) patch.contractId = c.id;
    }
    if (Object.keys(patch).length) biz.update('tickets', t.id, patch);
  });
}

/* f012 客户投诉处理：通过→工单关闭；驳回→退回处理中 */
function hookComplaint(inst, biz) {
  const tk = inst.related && inst.related.entity === 'tickets' ? biz.get('tickets', inst.related.id) : null;
  if (!tk) return;
  const approved = inst.status === 'approved';
  const records = (tk.records || []).slice();
  records.push({
    time: fmtTime(), user: inst.initiator || '系统', action: approved ? '投诉处理办结' : '投诉处理退回',
    content: approved ? `投诉处理流程 ${inst.code} 审批通过，工单自动关闭。` : `投诉处理流程 ${inst.code} 被驳回，工单退回处理中。`
  });
  biz.update('tickets', tk.id, {
    status: approved ? '已关闭' : '处理中',
    instanceId: inst.id,
    closedAt: approved ? new Date().toISOString() : null,
    records
  });
  if (approved && !tk.satisfaction) {
    biz.update('tickets', tk.id, { satisfaction: { score: 5, comment: '投诉处理及时，客户表示认可。', time: today() } });
  }
  biz.audit('客服', `${approved ? '办结' : '退回'}投诉工单：${tk.code}（${inst.code}）`);
  biz.notify({
    type: '工单', title: `${approved ? '投诉处理通过，工单已关闭' : '投诉处理被驳回，工单退回'}：${tk.title}`,
    detail: `${inst.flowName} · ${inst.code}`, link: '/service/tickets', to: inst.initiator
  });
}

export function register(BizInst) {
  const b = BizInst || Biz;
  b.seedOnce('service-domain-seed', (biz) => seedExtras(biz));
  b.onFlowComplete('f012', hookComplaint);
}

export default { register };
