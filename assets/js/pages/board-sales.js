/* ============================================================
   中建数智平台 · 销售看板（boardPage 脚手架 + Biz 实时数据）
   目标达成 / 销售预测 / 客户拜访 / 商机评审 / 提成核算
   流程：f030 客户拜访 · f032 销售目标 · f033 销售预测 · f034 商机评审 · f036 销售提成
   ============================================================ */
import { boardPage, optBar, optLine, optRank, C, Biz, UI, icon, navigate } from '../core/board.js';
import { openForm } from '../core/crud.js';
import { flowPanelHTML, startRecordFlow, openTaskOpinion } from '../modules/crm.js';

const num = (n) => Number(n || 0);
const fmt = (n) => num(n).toLocaleString('zh-CN', { maximumFractionDigits: 0 });
const money2 = (n) => num(n).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const wan = (n) => (num(n) / 10000).toLocaleString('zh-CN', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const d10 = (v) => (v ? String(v).slice(0, 10) : '--');
const esc = (v) => UI.esc(v);
const today = () => new Date().toISOString().slice(0, 10);
const plusDays = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);

const QUARTERS = ['Q1', 'Q2', 'Q3', 'Q4'];
const VISIT_TYPES = ['上门拜访', '电话联系', '视频会议', '现场调研'];
const VISIT_RESULTS = ['已确认需求', '待跟进', '已签约意向', '需方案调整'];
const ACTIVE_STAGES = ['初步接触', '需求确认', '方案报价', '商务谈判'];
const slState = { targetOwner: '', targetQuarter: '', visitStatus: '', visitType: '', reviewOwner: '' };

/* ---------------- 通用 ---------------- */
function removeModal() {
  document.querySelectorAll('.modal-mask').forEach((m, i, arr) => { if (i === arr.length - 1) m.remove(); });
}

function bindFlowDelegation(el, onDone) {
  el.addEventListener('click', (e) => {
    const ap = e.target.closest('[data-approve]');
    if (ap) return openTaskOpinion(ap.dataset.approve, 'approve', onDone);
    const rj = e.target.closest('[data-reject]');
    if (rj) return openTaskOpinion(rj.dataset.reject, 'reject', onDone);
    const wd = e.target.closest('[data-flow-withdraw]');
    if (wd) {
      try { Biz.withdrawInstance(wd.dataset.flowWithdraw); UI.toast('流程已撤回'); onDone && onDone(); }
      catch (err) { UI.toast(err.message, 'error'); }
    }
  });
}

function flowBadge(record) {
  const inst = record.instanceId ? Biz.instance(record.instanceId) : null;
  if (!inst) return '';
  const tone = inst.status === 'approved' ? 'green' : inst.status === 'rejected' ? 'red' : 'blue';
  const label = inst.status === 'approved' ? '已办结' : inst.status === 'rejected' ? '已驳回' : '审批中';
  return UI.tag(inst.flowName + ' · ' + label, tone);
}

function submitRecordFlow(flowKey, entity, record, { title, amount = 0, form = {} } = {}) {
  const inst = startRecordFlow(flowKey, entity, record, { title, amount, form });
  Biz.audit('看板', `发起流程「${inst.title}」`);
  return inst;
}

/* ---------------- 数据计算 ---------------- */
function commissionRows() {
  return Biz.all('contracts').filter(c => num(c.received) > 0).map(c => {
    const rate = num(c.commissionRate) || 1.5;
    return { ...c, rate, commission: +(num(c.received) * rate / 100).toFixed(2) };
  }).sort((a, b) => b.commission - a.commission);
}

function pipelineByOwner() {
  const map = {};
  Biz.all('opportunities').filter(o => !['赢单', '输单'].includes(o.stage)).forEach(o => {
    const k = o.owner || '未分配';
    if (!map[k]) map[k] = { owner: k, count: 0, weighted: 0, amount: 0 };
    map[k].count += 1;
    map[k].amount += num(o.amount);
    map[k].weighted += num(o.amount) * num(o.probability) / 100;
  });
  return Object.values(map).map(r => {
    const target = Biz.all('salesTargets').find(t => t.owner === r.owner) || null;
    return { ...r, weighted: Math.round(r.weighted), target: target || null };
  }).sort((a, b) => b.weighted - a.weighted);
}

/* ==================== 目标达成 ==================== */
function targetRows() {
  let rows = Biz.all('salesTargets').slice();
  if (slState.targetOwner) rows = rows.filter(t => t.owner === slState.targetOwner);
  if (slState.targetQuarter) rows = rows.filter(t => t.quarter === slState.targetQuarter);
  return rows;
}

function targetsHTML() {
  const rows = targetRows();
  const all = Biz.all('salesTargets');
  const totalTarget = all.reduce((s, t) => s + num(t.target), 0);
  const totalAchieved = all.reduce((s, t) => s + num(t.achieved), 0);
  return `<div class="mk-tab-toolbar">
      <select class="select" data-sl-target-owner style="width:140px"><option value="">全部负责人</option>${Biz.userOptions().map(u => `<option value="${u}" ${slState.targetOwner === u ? 'selected' : ''}>${u}</option>`).join('')}</select>
      <select class="select" data-sl-target-quarter style="width:120px"><option value="">全部季度</option>${QUARTERS.map(q => `<option value="${q}" ${slState.targetQuarter === q ? 'selected' : ''}>${q}</option>`).join('')}</select>
      <span class="tag tag-blue">目标总额 ${wan(totalTarget)} 万元</span>
      <span class="tag tag-green">完成率 ${totalTarget ? Math.round(totalAchieved / totalTarget * 100) : 0}%</span>
      <span class="spacer"></span>
      <button class="btn btn-sm" data-sl-export="salesTargets">${icon('download', 13)} 导出</button>
      <button class="btn btn-sm btn-primary" data-sl-new="target">${icon('plus', 13)} 新增目标</button>
    </div>
    <div class="table-wrap"><table class="data-table mk-table">
      <thead><tr><th style="width:10%">目标编号</th><th style="width:9%">年度/季度</th><th style="width:9%">负责人</th><th style="width:11%">部门</th>
        <th style="width:12%;text-align:right">目标额（元）</th><th style="width:12%;text-align:right">已完成（元）</th><th style="width:15%">完成率</th>
        <th style="width:11%;text-align:right">预测额（元）</th><th style="width:8%">状态</th><th style="width:12%">操作</th></tr></thead>
      <tbody>${rows.map(t => {
        const pct = num(t.target) ? Math.round(num(t.achieved) / num(t.target) * 100) : 0;
        return `<tr data-target-row="${t.id}">
          <td class="mono text-2">${esc(t.code || t.id)}</td>
          <td>${t.year} ${esc(t.quarter)}</td>
          <td>${esc(t.owner)}</td>
          <td class="ellipsis" title="${esc(t.dept || '')}">${esc(t.dept || '--')}</td>
          <td class="mono" style="text-align:right">${fmt(t.target)}</td>
          <td class="mono" style="text-align:right">${fmt(t.achieved)}</td>
          <td><div class="mk-win-bar"><span class="mono ${pct >= 100 ? 'text-green' : pct >= 60 ? '' : 'text-red'}">${pct}%</span><div class="mk-progress"><i style="width:${Math.min(100, pct)}%"></i></div></div></td>
          <td class="mono" style="text-align:right">${fmt(t.forecast)}${t.forecastConfirmed ? ' ' + UI.tag('已确认', 'green') : ''}</td>
          <td>${UI.tag(t.status, t.status === '已确认' ? 'green' : 'blue')}</td>
          <td><div class="row-gap" style="gap:4px">
            <button class="btn btn-xs" data-target-act="detail" data-id="${t.id}">详情</button>
            <button class="btn btn-xs btn-primary" data-target-act="flow" data-id="${t.id}">目标审批</button>
          </div></td>
        </tr>`;
      }).join('') || `<tr><td colspan="10">${UI.empty('暂无销售目标', '点击右上角新增目标')}</td></tr>`}</tbody>
    </table></div><div class="table-footer"><span class="table-tip">共 ${rows.length} 条目标</span></div>`;
}

/* ==================== 销售预测 ==================== */
function forecastHTML() {
  const rows = pipelineByOwner();
  const totalWeighted = rows.reduce((s, r) => s + r.weighted, 0);
  const totalForecast = Biz.all('salesTargets').reduce((s, t) => s + num(t.forecast), 0);
  return `<div class="mk-tab-toolbar">
      <span class="tag tag-blue">加权预测合计 ${wan(totalWeighted)} 万元</span>
      <span class="tag tag-green">已确认预测 ${wan(totalForecast)} 万元</span>
      <span class="f12 text-3">预测口径：商机金额 × 阶段赢率加权汇总</span>
      <span class="spacer"></span>
      <button class="btn btn-sm btn-primary" data-sl-new="forecast">${icon('send', 13)} 提交销售预测</button>
    </div>
    <div class="table-wrap"><table class="data-table mk-table">
      <thead><tr><th style="width:12%">负责人</th><th style="width:14%;text-align:right">在管商机金额（元）</th><th style="width:10%;text-align:right">商机数</th>
        <th style="width:14%;text-align:right">加权预测（元）</th><th style="width:14%;text-align:right">已确认目标（元）</th><th style="width:14%">预测达成率</th><th style="width:14%">状态 / 操作</th></tr></thead>
      <tbody>${rows.map(r => {
        const targetAmount = r.target ? num(r.target.target) : 0;
        const pct = targetAmount ? Math.round(r.weighted / targetAmount * 100) : 0;
        return `<tr data-forecast-row="${r.owner}">
          <td>${UI.avatar(r.owner, 'sm')} ${esc(r.owner)}</td>
          <td class="mono" style="text-align:right">${fmt(r.amount)}</td>
          <td class="mono" style="text-align:right">${r.count}</td>
          <td class="mono" style="text-align:right"><b>${fmt(r.weighted)}</b></td>
          <td class="mono" style="text-align:right">${targetAmount ? fmt(targetAmount) : '--'}</td>
          <td><div class="mk-win-bar"><span class="mono ${pct >= 100 ? 'text-green' : pct >= 60 ? '' : 'text-red'}">${pct}%</span><div class="mk-progress"><i style="width:${Math.min(100, pct)}%"></i></div></div></td>
          <td><span class="tag ${r.target && r.target.forecastConfirmed ? 'tag-green' : 'tag-orange'}">${r.target && r.target.forecastConfirmed ? '预测已确认' : '待提交预测'}</span>
            <button class="btn btn-xs btn-primary" data-forecast-act="submit" data-owner="${esc(r.owner)}">提交预测</button></td>
        </tr>`;
      }).join('') || `<tr><td colspan="7">${UI.empty('暂无在管商机')}</td></tr>`}</tbody>
    </table></div>
    <div class="table-footer"><span class="table-tip">共 ${rows.length} 位负责人</span></div>`;
}

/* ==================== 客户拜访 ==================== */
function visitRows() {
  let rows = Biz.all('customerVisits').slice();
  if (slState.visitStatus) rows = rows.filter(v => v.status === slState.visitStatus);
  if (slState.visitType) rows = rows.filter(v => v.type === slState.visitType);
  return rows.sort((a, b) => String(b.visitDate || '').localeCompare(String(a.visitDate || '')));
}

function visitsHTML() {
  const rows = visitRows();
  const all = Biz.all('customerVisits');
  return `<div class="mk-tab-toolbar">
      <select class="select" data-sl-visit-status style="width:130px"><option value="">全部状态</option>${['待执行', '已完成'].map(s => `<option value="${s}" ${slState.visitStatus === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
      <select class="select" data-sl-visit-type style="width:140px"><option value="">全部类型</option>${VISIT_TYPES.map(t => `<option value="${t}" ${slState.visitType === t ? 'selected' : ''}>${t}</option>`).join('')}</select>
      <span class="tag tag-blue">拜访总数 ${all.length}</span>
      <span class="tag tag-green">已完成 ${all.filter(v => v.status === '已完成').length}</span>
      <span class="spacer"></span>
      <button class="btn btn-sm" data-sl-export="customerVisits">${icon('download', 13)} 导出</button>
      <button class="btn btn-sm btn-primary" data-sl-new="visit">${icon('plus', 13)} 新增拜访</button>
    </div>
    <div class="table-wrap"><table class="data-table mk-table">
      <thead><tr><th style="width:10%">拜访编号</th><th style="width:10%">拜访日期</th><th style="width:18%">客户名称</th><th style="width:9%">拜访人</th><th style="width:9%">拜访类型</th>
        <th style="width:9%">状态</th><th style="width:16%">拜访结果</th><th style="width:10%">下次跟进</th><th style="width:15%">操作</th></tr></thead>
      <tbody>${rows.map(v => `<tr data-visit-row="${v.id}">
        <td class="mono text-2">${esc(v.code || v.id)}</td>
        <td class="mono text-2">${d10(v.visitDate)}</td>
        <td class="ellipsis" title="${esc(v.customerName || '')}">${esc(v.customerName || '--')}</td>
        <td>${esc(v.visitor || '--')}</td>
        <td><span class="tag tag-gray">${esc(v.type || '--')}</span></td>
        <td>${UI.tag(v.status, v.status === '已完成' ? 'green' : 'orange')}</td>
        <td class="ellipsis" title="${esc(v.result || '')}">${esc(v.result || '--')}</td>
        <td class="mono text-2">${d10(v.nextAction)}</td>
        <td><div class="row-gap" style="gap:4px">
          <button class="btn btn-xs" data-visit-act="flow" data-id="${v.id}">发起审批</button>
          <button class="btn btn-xs" data-visit-act="result" data-id="${v.id}">填写结果</button>
        </div></td>
      </tr>`).join('') || `<tr><td colspan="9">${UI.empty('暂无客户拜访记录')}</td></tr>`}</tbody>
    </table></div><div class="table-footer"><span class="table-tip">共 ${rows.length} 条拜访</span></div>`;
}

/* ==================== 商机评审 ==================== */
function reviewRows() {
  let rows = Biz.all('opportunities').filter(o => ACTIVE_STAGES.includes(o.stage));
  if (slState.reviewOwner) rows = rows.filter(o => o.owner === slState.reviewOwner);
  return rows.sort((a, b) => num(b.amount) - num(a.amount));
}

function reviewsHTML() {
  const rows = reviewRows();
  return `<div class="mk-tab-toolbar">
      <select class="select" data-sl-review-owner style="width:140px"><option value="">全部负责人</option>${Biz.userOptions().map(u => `<option value="${u}" ${slState.reviewOwner === u ? 'selected' : ''}>${u}</option>`).join('')}</select>
      <span class="tag tag-blue">待评审商机 ${rows.length} 个</span>
      <span class="f12 text-3">阶段评审通过后将自动推进商机阶段并写入客户跟进</span>
      <span class="spacer"></span>
      <button class="btn btn-sm" data-sl-export="opportunities">${icon('download', 13)} 导出</button>
    </div>
    <div class="table-wrap"><table class="data-table mk-table">
      <thead><tr><th style="width:22%">商机名称</th><th style="width:16%">客户名称</th><th style="width:9%">阶段</th><th style="width:12%;text-align:right">金额（元）</th>
        <th style="width:10%">赢率</th><th style="width:9%">负责人</th><th style="width:9%">评审状态</th><th style="width:13%">操作</th></tr></thead>
      <tbody>${rows.map(o => `<tr data-review-row="${o.id}">
        <td class="cell-title-link">${esc(o.name)}</td>
        <td class="ellipsis" title="${esc(o.customerName || '')}">${esc(o.customerName || '--')}</td>
        <td>${UI.tag(o.stage, 'blue')}</td>
        <td class="mono" style="text-align:right">${fmt(o.amount)}</td>
        <td class="mono">${num(o.probability)}%</td>
        <td>${esc(o.owner || '--')}</td>
        <td>${UI.tag(o.reviewStatus || '待评审', o.reviewStatus === '已通过' ? 'green' : o.reviewStatus === '已驳回' ? 'red' : 'gray')}</td>
        <td><button class="btn btn-xs btn-primary" data-review-act="submit" data-id="${o.id}">发起阶段评审</button></td>
      </tr>`).join('') || `<tr><td colspan="8">${UI.empty('暂无待评审商机')}</td></tr>`}</tbody>
    </table></div><div class="table-footer"><span class="table-tip">共 ${rows.length} 个商机</span></div>`;
}

/* ==================== 提成核算 ==================== */
function commissionsHTML() {
  const rows = commissionRows();
  const total = rows.reduce((s, c) => s + num(c.commission), 0);
  return `<div class="mk-tab-toolbar">
      <span class="tag tag-blue">提成规则：已回款金额 × 提成比例（默认 1.5%）</span>
      <span class="tag tag-green">应计提成合计 ${wan(total)} 万元</span>
      <span class="spacer"></span>
      <button class="btn btn-sm btn-primary" data-sl-new="commission">${icon('send', 13)} 批量申请提成</button>
    </div>
    <div class="table-wrap"><table class="data-table mk-table">
      <thead><tr><th style="width:20%">合同名称</th><th style="width:15%">客户名称</th><th style="width:9%">负责人</th><th style="width:12%;text-align:right">合同金额（元）</th>
        <th style="width:12%;text-align:right">已回款（元）</th><th style="width:8%">提成比例</th><th style="width:12%;text-align:right">应计提成（元）</th><th style="width:9%">状态</th><th style="width:11%">操作</th></tr></thead>
      <tbody>${rows.map(c => `<tr data-commission-row="${c.id}">
        <td class="ellipsis" title="${esc(c.name)}">${esc(c.name)}</td>
        <td class="ellipsis" title="${esc(c.customerName || '')}">${esc(c.customerName || '--')}</td>
        <td>${esc(c.owner || c.manager || '--')}</td>
        <td class="mono" style="text-align:right">${fmt(c.amount)}</td>
        <td class="mono" style="text-align:right">${fmt(c.received)}</td>
        <td class="mono">${c.rate}%</td>
        <td class="mono" style="text-align:right"><b>${money2(c.commission)}</b></td>
        <td>${UI.tag(c.commissionStatus || '未申请', c.commissionStatus === '已审批' ? 'green' : c.commissionStatus === '已驳回' ? 'red' : c.commissionStatus === '审批中' ? 'blue' : 'gray')}</td>
        <td><div class="row-gap" style="gap:4px">
          <button class="btn btn-xs" data-commission-act="detail" data-id="${c.id}">详情</button>
          <button class="btn btn-xs btn-primary" data-commission-act="apply" data-id="${c.id}">申请提成</button>
        </div></td>
      </tr>`).join('') || `<tr><td colspan="9">${UI.empty('暂无已回款合同')}</td></tr>`}</tbody>
    </table></div><div class="table-footer"><span class="table-tip">共 ${rows.length} 份合同</span></div>`;
}

/* ==================== 通用抽屉 ==================== */
function openFlowDrawer({ title, entity, id, baseHTML, bindBase, refresh, width = 680 }) {
  let active = 'base';
  UI.drawer({
    title,
    width,
    body: `<div class="cf-detail-tabs"><span class="cf-dtab active" data-sl-dtab="base">详情</span><span class="cf-dtab" data-sl-dtab="flow">审批流程</span></div><div data-sl-detail-body></div>`,
    onMount(el, close) {
      const body = el.querySelector('[data-sl-detail-body]');
      const paint = () => {
        const r = Biz.get(entity, id);
        if (!r) { body.innerHTML = '<div class="empty-state">记录不存在</div>'; return; }
        body.innerHTML = active === 'base' ? baseHTML(r) : flowPanelHTML(r, '该记录尚未发起审批流程');
        if (active === 'base' && bindBase) bindBase(body, r, paint);
      };
      el.querySelectorAll('[data-sl-dtab]').forEach(t => t.addEventListener('click', () => {
        el.querySelectorAll('[data-sl-dtab]').forEach(x => x.classList.remove('active'));
        t.classList.add('active'); active = t.dataset.slDtab; paint();
      }));
      bindFlowDelegation(el, () => { paint(); refresh && refresh(); });
      paint();
    }
  });
}

function targetBaseHTML(t) {
  const pct = num(t.target) ? Math.round(num(t.achieved) / num(t.target) * 100) : 0;
  const gap = num(t.target) - num(t.achieved);
  return `<div class="cf-card">
    <div class="cf-section-title">${icon('target', 14)} 销售目标 ${flowBadge(t)}</div>
    <div class="cf-kv detail-list">${[
      ['目标编号', esc(t.code || t.id)], ['考核周期', `${t.year} 年度 ${esc(t.quarter)}`],
      ['负责人', esc(t.owner)], ['所属部门', esc(t.dept || '--')],
      ['目标金额', fmt(t.target) + ' 元'], ['已完成', fmt(t.achieved) + ' 元'],
      ['预测金额', fmt(t.forecast) + ' 元'], ['预测状态', t.forecastConfirmed ? UI.tag('已确认', 'green') : UI.tag('待确认', 'gray')],
      ['目标状态', UI.tag(t.status, t.status === '已确认' ? 'green' : 'blue')], ['缺口金额', fmt(gap) + ' 元']
    ].map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${v}</b></div>`).join('')}</div>
    <div class="cf-section-title mt16">目标完成进度</div>
    <div class="mk-progress lg"><i style="width:${Math.min(100, pct)}%"></i></div>
    <div class="cf-actions">
      <button class="btn btn-primary" data-test-act="flow">${icon('send', 13)} 发起目标审批</button>
      <button class="btn" data-test-act="edit">${icon('square-pen', 13)} 编辑目标</button>
      <button class="btn" data-test-act="forecast">${icon('trending-up', 13)} 提交销售预测</button>
    </div>
    <div class="notice-bar mt12">${icon('info', 14)}目标审批（f032）通过后状态变为「已确认」，销售预测（f033）通过后写入预测金额并标记已确认。</div>
  </div>`;
}

function visitBaseHTML(v) {
  return `<div class="cf-card">
    <div class="cf-section-title">${icon('map-pin', 14)} 客户拜访 ${flowBadge(v)}</div>
    <div class="cf-kv detail-list">${[
      ['拜访编号', esc(v.code || v.id)], ['拜访日期', d10(v.visitDate)], ['客户名称', esc(v.customerName)],
      ['拜访人', esc(v.visitor)], ['拜访类型', esc(v.type), ], ['状态', UI.tag(v.status, v.status === '已完成' ? 'green' : 'orange')],
      ['拜访目的', esc(v.purpose || '--')], ['拜访结果', esc(v.result || '--')], ['下次跟进', d10(v.nextAction)]
    ].map(([k, val]) => `<div class="detail-row"><span>${k}</span><b>${val}</b></div>`).join('')}</div>
    <div class="cf-actions">
      <button class="btn btn-primary" data-test-act="flow">${icon('send', 13)} 发起拜访审批</button>
      <button class="btn" data-test-act="result">${icon('message-square', 13)} 填写拜访结果</button>
      <button class="btn" data-test-act="edit">${icon('square-pen', 13)} 编辑拜访</button>
    </div>
    <div class="notice-bar mt12">${icon('info', 14)}拜访审批（f030）通过后自动生成客户跟进记录并同步客户最近联系时间。</div>
  </div>`;
}

function contractCommissionHTML(c) {
  const rate = num(c.commissionRate) || 1.5;
  const commission = +(num(c.received) * rate / 100).toFixed(2);
  return `<div class="cf-card">
    <div class="cf-section-title">${icon('banknote', 14)} 销售提成 ${flowBadge(c)}</div>
    <div class="cf-kv detail-list">${[
      ['合同名称', esc(c.name)], ['合同编号', esc(c.code)], ['客户名称', esc(c.customerName || c.customer || '--')],
      ['负责人', esc(c.owner || c.manager || '--')], ['合同金额', fmt(c.amount) + ' 元'], ['已回款', fmt(c.received) + ' 元'],
      ['提成比例', rate + '%'], ['应计提成', money2(commission) + ' 元'], ['提成状态', UI.tag(c.commissionStatus || '未申请', c.commissionStatus === '已审批' ? 'green' : 'gray')]
    ].map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${v}</b></div>`).join('')}</div>
    <div class="cf-actions">
      <button class="btn btn-primary" data-test-act="flow">${icon('send', 13)} 申请销售提成</button>
      <button class="btn" data-test-act="contract">${icon('file-pen-line', 13)} 查看合同中心</button>
    </div>
  </div>`;
}

/* ==================== 表单与动作 ==================== */
function targetForm(t, done) {
  openForm({
    title: t ? '编辑销售目标' : '新增销售目标',
    fields: [
      { key: 'year', label: '年度', type: 'select', options: [2026, 2027].map(y => ({ value: String(y), label: String(y) + ' 年' })), defaultValue: '2026' },
      { key: 'quarter', label: '考核季度', type: 'select', options: QUARTERS.map(q => ({ value: q, label: q })), required: true },
      { key: 'owner', label: '负责人', type: 'user', required: true },
      { key: 'dept', label: '所属部门' },
      { key: 'target', label: '目标金额（元）', type: 'money', required: true, defaultValue: 2000000 },
      { key: 'achieved', label: '已完成金额（元）', type: 'money', defaultValue: 0 },
      { key: 'forecast', label: '预测金额（元）', type: 'money', defaultValue: 0 }
    ],
    values: t || {},
    submitText: t ? '保存' : '创建目标',
    onSubmit(data) {
      if (Number(data.target) <= 0) throw new Error('目标金额必须大于 0');
      if (Number(data.achieved) > Number(data.target)) throw new Error('已完成金额不能大于目标金额');
      let rec;
      if (t) { rec = Biz.update('salesTargets', t.id, { ...data, target: Number(data.target), achieved: Number(data.achieved), forecast: Number(data.forecast) }); Biz.audit('销售目标', `编辑目标：${rec.owner} ${rec.quarter}`); UI.toast('目标已保存'); }
      else {
        rec = Biz.create('salesTargets', {
          ...data, target: Number(data.target), achieved: Number(data.achieved), forecast: Number(data.forecast),
          code: 'MB' + data.year + String(Biz.all('salesTargets').length + 1).padStart(4, '0'),
          status: '进行中', forecastConfirmed: false, instanceId: null
        });
        Biz.audit('销售目标', `新增目标：${rec.owner} ${rec.year} ${rec.quarter}`);
        Biz.notify({ type: '销售', title: `新增销售目标：${rec.owner} ${rec.quarter}`, detail: `目标 ${fmt(rec.target)} 元`, link: '/boards/sales' });
        UI.toast('目标创建成功，可发起目标审批');
      }
      removeModal(); done && done(rec);
    }
  });
}

function submitTargetFlow(t, done) {
  if (!t) return;
  if (t.instanceId) { const inst = Biz.instance(t.instanceId); if (inst && inst.status === 'running') return UI.toast('该目标已有审批中的流程', 'warn'); }
  UI.confirm({
    title: '销售目标制定审批',
    text: `确认提交「${t.owner} · ${t.year} ${t.quarter}」销售目标（f032）？目标金额 ${fmt(t.target)} 元。`,
    okText: '提交审批',
    onOk() {
      try {
        const inst = submitRecordFlow('f032', 'salesTargets', t, { title: `销售目标制定：${t.owner} ${t.year} ${t.quarter}`, amount: num(t.target), form: { owner: t.owner, quarter: t.quarter, target: t.target } });
        Biz.update('salesTargets', t.id, { targetStatus: '审批中', instanceId: inst.id });
        UI.toast('已发起目标审批：' + inst.code);
        done && done();
      } catch (e) { UI.toast(e.message, 'error'); }
    }
  });
}

function forecastForm(owner, done) {
  const rows = pipelineByOwner();
  const def = rows.find(r => r.owner === owner) || rows[0] || null;
  const targets = Biz.all('salesTargets');
  if (!targets.length) return UI.toast('请先创建销售目标', 'warn');
  openForm({
    title: '提交销售预测',
    fields: [
      { key: 'targetId', label: '预测关联目标', type: 'select', options: targets.map(t => ({ value: t.id, label: `${t.owner} · ${t.year} ${t.quarter} · 目标 ${fmt(t.target)} 元` })), required: true, defaultValue: def && def.target ? def.target.id : targets[0].id },
      { key: 'forecast', label: '预测金额（元）', type: 'money', required: true, defaultValue: def ? def.weighted : 0 },
      { key: 'weighted', label: '商机加权金额（元）', type: 'number', defaultValue: def ? def.weighted : 0 },
      { key: 'remark', label: '预测说明', type: 'textarea', span: 2, defaultValue: '按当前在管商机阶段赢率加权汇总，结合客户预算与项目节奏综合预测。' }
    ],
    submitText: '提交预测审批',
    onSubmit(data) {
      if (Number(data.forecast) <= 0) throw new Error('预测金额必须大于 0');
      const t = Biz.get('salesTargets', data.targetId);
      if (!t) throw new Error('目标不存在');
      try {
        const inst = submitRecordFlow('f033', 'salesTargets', t, {
          title: `销售预测提交：${t.owner} ${t.year} ${t.quarter}`, amount: Number(data.forecast),
          form: { owner: t.owner, quarter: t.quarter, forecast: Number(data.forecast), weighted: Number(data.weighted), remark: data.remark }
        });
        Biz.update('salesTargets', t.id, { forecastStatus: '审批中', instanceId: inst.id });
        UI.toast('已提交销售预测：' + inst.code);
        removeModal(); done && done();
      } catch (e) { UI.toast(e.message, 'error'); }
    }
  });
}

function visitForm(v, done) {
  openForm({
    title: v ? '编辑客户拜访' : '新增客户拜访',
    fields: [
      { key: 'customerId', label: '拜访客户', relation: 'customers', required: true },
      { key: 'visitor', label: '拜访人', type: 'user', required: true },
      { key: 'visitDate', label: '拜访日期', type: 'date', required: true, defaultValue: today() },
      { key: 'type', label: '拜访类型', type: 'select', options: VISIT_TYPES.map(x => ({ value: x, label: x })), required: true },
      { key: 'purpose', label: '拜访目的', type: 'textarea', span: 2, defaultValue: '沟通项目进展与下一阶段合作计划。' },
      { key: 'result', label: '预期结果', type: 'select', options: VISIT_RESULTS.map(x => ({ value: x, label: x })), defaultValue: '待跟进' },
      { key: 'nextAction', label: '下次跟进日期', type: 'date', defaultValue: plusDays(7) }
    ],
    values: v || {},
    submitText: v ? '保存' : '创建拜访',
    onSubmit(data) {
      const cus = Biz.get('customers', data.customerId) || {};
      let rec;
      if (v) { rec = Biz.update('customerVisits', v.id, data); Biz.audit('客户拜访', `编辑拜访：${rec.customerName}`); UI.toast('拜访已保存'); }
      else {
        rec = Biz.create('customerVisits', {
          ...data, customerName: cus.name || '--', status: '待执行',
          code: 'BF' + new Date().getFullYear() + String(Biz.all('customerVisits').length + 1).padStart(4, '0'),
          instanceId: null, createdAt: new Date().toISOString()
        });
        Biz.audit('客户拜访', `新增客户拜访：${rec.customerName} · ${rec.type}`);
        Biz.notify({ type: '销售', title: `新增客户拜访计划：${rec.customerName}`, detail: `${rec.type} · 拜访人 ${rec.visitor}`, link: '/boards/sales' });
        UI.toast('拜访计划已创建，可发起拜访审批');
      }
      removeModal(); done && done(rec);
    }
  });
}

function submitVisitFlow(v, done) {
  if (!v) return;
  UI.confirm({
    title: '客户拜访审批',
    text: `确认提交「${v.customerName}」客户拜访（f030）审批？审批通过后自动生成客户跟进记录。`,
    okText: '提交审批',
    onOk() {
      try {
        const inst = submitRecordFlow('f030', 'customerVisits', v, { title: `客户拜访申请：${v.customerName}（${v.type}）`, amount: 0, form: { customerName: v.customerName, type: v.type, purpose: v.purpose, result: v.result } });
        Biz.update('customerVisits', v.id, { instanceId: inst.id });
        UI.toast('已发起拜访审批：' + inst.code);
        done && done();
      } catch (e) { UI.toast(e.message, 'error'); }
    }
  });
}

function visitResult(v, done) {
  if (!v) return;
  openForm({
    title: '填写拜访结果',
    fields: [
      { key: 'result', label: '拜访结果', type: 'select', options: VISIT_RESULTS.map(x => ({ value: x, label: x })), required: true, defaultValue: v.result || '已确认需求' },
      { key: 'nextAction', label: '下次跟进日期', type: 'date', defaultValue: v.nextAction || plusDays(7) },
      { key: 'note', label: '拜访纪要', type: 'textarea', span: 2, defaultValue: '已与客户沟通项目进展，明确下一阶段合作计划与责任人。' }
    ],
    submitText: '保存拜访结果',
    onSubmit(data) {
      Biz.update('customerVisits', v.id, { status: '已完成', result: data.result, nextAction: data.nextAction });
      if (v.customerId) {
        Biz.addFollowUp(v.customerId, { type: v.type || '上门拜访', content: `客户拜访（${v.visitDate || today()}）：${data.note || v.purpose || ''}；结果：${data.result}` });
        Biz.update('customers', v.customerId, { lastFollowAt: today() });
      }
      Biz.audit('客户拜访', `拜访结果反馈：${v.customerName} · ${data.result}`);
      UI.toast('拜访结果已保存，客户跟进记录已生成');
      removeModal(); done && done();
    }
  });
}

function reviewForm(o, done) {
  if (!o) return;
  if (o.instanceId) { const inst = Biz.instance(o.instanceId); if (inst && inst.status === 'running') return UI.toast('该商机已有评审中的流程', 'warn'); }
  const stages = ['需求确认', '方案报价', '商务谈判', '赢单', '输单'];
  openForm({
    title: '商机阶段评审',
    fields: [
      { key: 'targetStage', label: '目标阶段', type: 'select', options: stages.map(s => ({ value: s, label: s })), required: true, defaultValue: (() => { const i = stages.indexOf(o.stage); return i >= 0 && i < stages.length - 1 ? stages[i + 1] : o.stage; })() },
      { key: 'reason', label: '评审说明', type: 'textarea', span: 2, defaultValue: '已完成本阶段客户沟通与方案确认，申请推进至下一阶段。' }
    ],
    submitText: '提交评审',
    onSubmit(data) {
      try {
        const inst = submitRecordFlow('f034', 'opportunities', o, {
          title: `商机阶段评审：${o.name}（${o.stage} → ${data.targetStage}）`, amount: num(o.amount),
          form: { targetStage: data.targetStage, reason: data.reason, sourceStage: o.stage }
        });
        Biz.update('opportunities', o.id, { reviewStatus: '审批中', instanceId: inst.id });
        UI.toast('已发起商机阶段评审：' + inst.code);
        removeModal(); done && done();
      } catch (e) { UI.toast(e.message, 'error'); }
    }
  });
}

function applyCommission(c, done) {
  if (!c) return;
  const rate = num(c.commissionRate) || 1.5;
  const amount = +(num(c.received) * rate / 100).toFixed(2);
  if (amount <= 0) return UI.toast('该合同暂无回款，无法申请提成', 'warn');
  UI.confirm({
    title: '销售提成申请',
    text: `确认提交「${c.name}」销售提成申请（f036）？已回款 ${fmt(c.received)} 元 × ${rate}% = ${money2(amount)} 元。`,
    okText: '提交申请',
    onOk() {
      try {
        const inst = submitRecordFlow('f036', 'contracts', c, {
          title: `销售提成申请：${c.name}`, amount,
          form: { contractCode: c.code, received: c.received, rate, commission: amount, owner: c.owner || c.manager }
        });
        Biz.update('contracts', c.id, { commissionStatus: '审批中', instanceId: inst.id });
        UI.toast('已提交销售提成申请：' + inst.code);
        done && done();
      } catch (e) { UI.toast(e.message, 'error'); }
    }
  });
}

function exportEntity(entity) {
  const rows = Biz.all(entity);
  const blob = new Blob([Biz.toCSV(entity, rows)], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = entity + '_' + today() + '.csv'; a.click();
  Biz.audit('导出', `导出 ${entity} ${rows.length} 条`);
  UI.toast(`已导出 ${rows.length} 条数据`);
}

/* ==================== 看板配置 ==================== */
let board = null;
const cfg = {
  key: 'sales',
  title: '销售看板',
  subtitle: '目标达成 · 销售预测 · 客户拜访 · 商机评审 · 提成核算，流程与数据全部来自业务中台',
  perm: 'crm',
  entity: 'salesTargets',
  groupBy: 'status',
  columns: [{ key: '进行中', label: '进行中', color: 'blue' }, { key: '已确认', label: '已确认', color: 'green' }, { key: '已驳回', label: '已驳回', color: 'red' }],
  defaultView: 'list',
  defaultTab: 'targets',
  kpis: [
    { label: '目标总额（万元）', icon: 'target', calc: () => wan(Biz.all('salesTargets').reduce((s, t) => s + num(t.target), 0)), sub: '全部销售目标' },
    { label: '目标完成率', icon: 'percent', calc: () => { const all = Biz.all('salesTargets'); const total = all.reduce((s, t) => s + num(t.target), 0); return total ? Math.round(all.reduce((s, t) => s + num(t.achieved), 0) / total * 100) + '%' : '0%'; }, sub: '已完成 / 目标总额' },
    { label: '预测总额（万元）', icon: 'trending-up', calc: () => wan(Biz.all('salesTargets').reduce((s, t) => s + num(t.forecast), 0)), sub: '已确认预测金额' },
    { label: '商机赢单率', icon: 'badge-check', calc: () => { const oss = Biz.all('opportunities'); const won = oss.filter(o => o.stage === '赢单').length; const lost = oss.filter(o => o.stage === '输单').length; return won + lost ? Math.round(won / (won + lost) * 100) + '%' : '--'; }, sub: '赢单 /（赢单+输单）' },
    { label: '客户拜访数', icon: 'map-pin', calc: () => Biz.all('customerVisits').length, sub: '已完成 ' + Biz.all('customerVisits').filter(v => v.status === '已完成').length + ' 次' },
    { label: '应计提成（万元）', icon: 'banknote', calc: () => wan(commissionRows().reduce((s, c) => s + num(c.commission), 0)), sub: '已回款 × 提成比例' }
  ],
  tabs: [
    { key: 'targets', label: '目标达成', render: () => targetsHTML() },
    { key: 'forecast', label: '销售预测', render: () => forecastHTML() },
    { key: 'visits', label: '客户拜访', render: () => visitsHTML() },
    { key: 'reviews', label: '商机评审', render: () => reviewsHTML() },
    { key: 'commission', label: '提成核算', render: () => commissionsHTML() }
  ],
  charts: [
    {
      title: '销售排行（已完成金额）', option: () => optRank(
        Biz.all('salesTargets').map(t => ({ name: t.owner, value: Math.round(num(t.achieved) / 10000) }))
      )
    },
    {
      title: '目标完成率（%）', option: () => optBar(
        Biz.all('salesTargets').map(t => `${t.owner} ${t.quarter}`),
        [{ name: '完成率', data: Biz.all('salesTargets').map(t => num(t.target) ? Math.round(num(t.achieved) / num(t.target) * 100) : 0) }]
      )
    },
    {
      title: '商机阶段漏斗', option: () => C.funnel({
        data: ['初步接触', '需求确认', '方案报价', '商务谈判', '赢单'].map(s => ({ name: s, value: Biz.all('opportunities').filter(o => o.stage === s).length })).filter(x => x.value > 0)
      })
    },
    {
      title: '客户拜访趋势（近 6 个月）', option: () => {
        const months = [];
        const now = new Date();
        for (let i = 5; i >= 0; i--) {
          const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
          months.push({ key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, label: `${d.getMonth() + 1}月` });
        }
        return optLine(months.map(m => m.label), [{ name: '拜访次数', data: months.map(m => Biz.all('customerVisits').filter(v => String(v.visitDate || '').slice(0, 7) === m.key).length) }]);
      }
    }
  ],
  actions: [
    { label: '新增目标', icon: 'plus', primary: true, onClick: () => targetForm(null, () => board && board.helpers.rerender()) },
    { label: '新增拜访', icon: 'map-pin', onClick: () => visitForm(null, () => board && board.helpers.rerender()) },
    { label: '提交预测', icon: 'send', onClick: () => forecastForm(null, () => board && board.helpers.rerender()) }
  ]
};
board = boardPage(cfg);

cfg.tabs.forEach(tab => {
  tab.bind = (wrap) => {
    const ref = () => board && board.helpers.rerender();
    wrap.querySelectorAll('[data-sl-new]').forEach(btn => btn.addEventListener('click', () => {
      if (btn.dataset.slNew === 'target') targetForm(null, ref);
      if (btn.dataset.slNew === 'forecast') forecastForm(null, ref);
      if (btn.dataset.slNew === 'visit') visitForm(null, ref);
      if (btn.dataset.slNew === 'commission') applyCommission(commissionRows()[0], ref);
    }));
    wrap.querySelectorAll('[data-sl-export]').forEach(btn => btn.addEventListener('click', () => exportEntity(btn.dataset.slExport)));
    // 目标
    const to = wrap.querySelector('[data-sl-target-owner]');
    if (to) to.addEventListener('change', () => { slState.targetOwner = to.value; ref(); });
    const tq = wrap.querySelector('[data-sl-target-quarter]');
    if (tq) tq.addEventListener('change', () => { slState.targetQuarter = tq.value; ref(); });
    wrap.querySelectorAll('[data-target-row]').forEach(tr => tr.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      openTargetDetail(tr.dataset.targetRow, ref);
    }));
    wrap.querySelectorAll('[data-target-act]').forEach(btn => btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (btn.dataset.targetAct === 'flow') submitTargetFlow(Biz.get('salesTargets', btn.dataset.id), ref);
      if (btn.dataset.targetAct === 'detail') openTargetDetail(btn.dataset.id, ref);
    }));
    // 预测
    wrap.querySelectorAll('[data-forecast-act="submit"]').forEach(btn => btn.addEventListener('click', () => forecastForm(btn.dataset.owner, ref)));
    wrap.querySelectorAll('[data-forecast-row]').forEach(tr => tr.addEventListener('click', () => {
      const owner = tr.dataset.forecastRow;
      const t = Biz.all('salesTargets').find(x => x.owner === owner);
      if (t) openTargetDetail(t.id, ref);
    }));
    // 拜访
    const vs = wrap.querySelector('[data-sl-visit-status]');
    if (vs) vs.addEventListener('change', () => { slState.visitStatus = vs.value; ref(); });
    const vt = wrap.querySelector('[data-sl-visit-type]');
    if (vt) vt.addEventListener('change', () => { slState.visitType = vt.value; ref(); });
    wrap.querySelectorAll('[data-visit-row]').forEach(tr => tr.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      openVisitDetail(tr.dataset.visitRow, ref);
    }));
    wrap.querySelectorAll('[data-visit-act]').forEach(btn => btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const v = Biz.get('customerVisits', btn.dataset.id);
      if (btn.dataset.visitAct === 'flow') submitVisitFlow(v, ref);
      if (btn.dataset.visitAct === 'result') visitResult(v, ref);
    }));
    // 评审
    const ro = wrap.querySelector('[data-sl-review-owner]');
    if (ro) ro.addEventListener('change', () => { slState.reviewOwner = ro.value; ref(); });
    wrap.querySelectorAll('[data-review-row]').forEach(tr => tr.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      openReviewDetail(tr.dataset.reviewRow, ref);
    }));
    wrap.querySelectorAll('[data-review-act="submit"]').forEach(btn => btn.addEventListener('click', (e) => {
      e.stopPropagation();
      reviewForm(Biz.get('opportunities', btn.dataset.id), ref);
    }));
    // 提成
    wrap.querySelectorAll('[data-commission-row]').forEach(tr => tr.addEventListener('click', (e) => {
      if (e.target.closest('button')) return;
      openCommissionDetail(tr.dataset.commissionRow, ref);
    }));
    wrap.querySelectorAll('[data-commission-act]').forEach(btn => btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const c = Biz.get('contracts', btn.dataset.id);
      if (btn.dataset.commissionAct === 'apply') applyCommission(c, ref);
      if (btn.dataset.commissionAct === 'detail') openCommissionDetail(btn.dataset.id, ref);
    }));
  };
});

/* ==================== 详情抽屉 ==================== */
function openTargetDetail(id, refresh) {
  openFlowDrawer({
    title: '销售目标详情', entity: 'salesTargets', id, refresh,
    baseHTML: (t) => targetBaseHTML(t),
    bindBase(body, t, paint) {
      body.querySelectorAll('[data-test-act]').forEach(btn => btn.addEventListener('click', () => {
        const act = btn.dataset.testAct;
        if (act === 'flow') submitTargetFlow(Biz.get('salesTargets', t.id), () => { paint(); refresh && refresh(); });
        if (act === 'edit') targetForm(Biz.get('salesTargets', t.id), () => paint());
        if (act === 'forecast') forecastForm(t.owner, () => { paint(); refresh && refresh(); });
      }));
    }
  });
}

function openVisitDetail(id, refresh) {
  openFlowDrawer({
    title: '客户拜访详情', entity: 'customerVisits', id, refresh,
    baseHTML: (v) => visitBaseHTML(v),
    bindBase(body, v, paint) {
      body.querySelectorAll('[data-test-act]').forEach(btn => btn.addEventListener('click', () => {
        const act = btn.dataset.testAct;
        if (act === 'flow') submitVisitFlow(Biz.get('customerVisits', v.id), () => { paint(); refresh && refresh(); });
        if (act === 'result') visitResult(Biz.get('customerVisits', v.id), () => { paint(); refresh && refresh(); });
        if (act === 'edit') visitForm(Biz.get('customerVisits', v.id), () => paint());
      }));
    }
  });
}

function openCommissionDetail(id, refresh) {
  openFlowDrawer({
    title: '销售提成详情', entity: 'contracts', id, refresh,
    baseHTML: (c) => contractCommissionHTML(c),
    bindBase(body, c, paint) {
      body.querySelectorAll('[data-test-act]').forEach(btn => btn.addEventListener('click', () => {
        if (btn.dataset.testAct === 'flow') applyCommission(Biz.get('contracts', c.id), () => { paint(); refresh && refresh(); });
        if (btn.dataset.testAct === 'contract') navigate('/contracts?focus=' + c.id);
      }));
    }
  });
}

function openReviewDetail(id, refresh) {
  const o = Biz.get('opportunities', id);
  if (!o) return;
  openFlowDrawer({
    title: '商机阶段评审', entity: 'opportunities', id, refresh,
    baseHTML: (r) => `<div class="cf-card">
      <div class="cf-section-title">${icon('badge-check', 14)} 商机评审 ${flowBadge(r)}</div>
      <div class="cf-kv detail-list">${[['商机名称', esc(r.name)], ['客户名称', esc(r.customerName)], ['当前阶段', UI.tag(r.stage, 'blue')],
        ['商机金额', fmt(r.amount) + ' 元'], ['赢率', num(r.probability) + '%'], ['负责人', esc(r.owner)],
        ['评审状态', UI.tag(r.reviewStatus || '待评审', r.reviewStatus === '已通过' ? 'green' : 'gray')], ['预计成交', d10(r.expectedClose)]].map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${v}</b></div>`).join('')}</div>
      <div class="cf-section-title mt16">需求描述</div><div class="text-2 f13" style="line-height:1.8">${esc(r.requirement || '--')}</div>
      <div class="cf-actions"><button class="btn btn-primary" data-test-act="flow">${icon('send', 13)} 发起阶段评审</button><button class="btn" data-test-act="opp">${icon('target', 13)} 查看商机管道</button></div>
      <div class="notice-bar mt12">${icon('info', 14)}阶段评审（f034）通过后自动推进商机阶段，并记录客户跟进时间轴。</div>
    </div>`,
    bindBase(body, r, paint) {
      body.querySelectorAll('[data-test-act]').forEach(btn => btn.addEventListener('click', () => {
        if (btn.dataset.testAct === 'flow') reviewForm(Biz.get('opportunities', r.id), () => { paint(); refresh && refresh(); });
        if (btn.dataset.testAct === 'opp') navigate('/crm/opportunities?focus=' + r.id);
      }));
    }
  });
}

export default board;
