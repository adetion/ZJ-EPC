/* ============================================================
   中建数智平台 · 供应商管理（Biz 实时业务）
   准入审批 f011 → 合格供应商 / 四维评级 / 资质 / 合作记录
   ============================================================ */
import { icon } from '../core/icons.js';
import * as UI from '../core/ui.js';
import { Biz } from '../core/biz.js';
import { navigate } from '../core/router.js';
import { crudPage, openForm, money } from '../core/crud.js';
import { flowTrailHTML, bindFlowActions, approveInstance } from '../modules/purchase.js';

const today = () => new Date().toISOString().slice(0, 10);
const RATING_KEYS = [['quality', '产品质量'], ['delivery', '交付能力'], ['service', '服务响应'], ['price', '价格竞争力']];
const avgRating = (r) => {
  const v = r || {};
  return Math.round(((Number(v.quality) || 0) + (Number(v.delivery) || 0) + (Number(v.service) || 0) + (Number(v.price) || 0)) / 4 * 10) / 10;
};
const supplierOrders = (s) => Biz.all('purchaseOrders').filter(o => o.supplierId === s.id);
const tagOf = (status) => status === '合格' ? 'green' : status === '待准入' ? 'orange' : status === '准入审批中' ? 'blue' : 'gray';

function ratingHTML(r) {
  const rt = r.ratings || {};
  const total = avgRating(rt);
  return `<div class="row-gap" style="align-items:flex-end;gap:16px;margin-bottom:14px">
      <div class="biz-rating-total">${total}<span>综合评级</span></div>
      <div class="f12 text-3" style="padding-bottom:4px">${total >= 88 ? 'A 级战略供应商' : total >= 80 ? 'B 级核心供应商' : 'C 级合格供应商'} · 评估周期 2026 年度</div>
    </div>
    <div class="biz-rating-grid">${RATING_KEYS.map(([k, label]) => `<div class="biz-rating-item">
      <div class="biz-rating-label"><span>${label}</span><b>${Number(rt[k]) || 0} 分</b></div>
      <div class="progress"><div class="bar" style="width:${Number(rt[k]) || 0}%"></div></div>
    </div>`).join('')}</div>
    <div class="mt16"><button class="btn btn-primary btn-sm" data-do-rating="${r.id}">${icon('square-pen', 13)} 更新评级</button></div>`;
}

function qualificationHTML(r) {
  const quals = r.qualifications || [];
  return `<div class="biz-qual-list">${quals.length ? quals.map(q => `<div class="biz-qual-row">
      <span class="biz-qual-name">${icon('file-check', 14)} ${UI.esc(q.name)}</span>
      ${UI.tag(q.status, q.status === '有效' ? 'green' : q.status === '待更新' ? 'orange' : 'gray')}
      <span class="f12 text-3">${q.expireAt ? '有效期至 ' + q.expireAt : '长期有效'}</span>
    </div>`).join('') : '<div class="empty-state"><div class="empty-title">暂无资质记录</div></div>'}
    <div class="mt16"><button class="btn btn-sm" data-add-qual="${r.id}">${icon('plus', 13)} 登记资质</button></div></div>`;
}

function coopHTML(r) {
  const orders = supplierOrders(r);
  const contracts = Biz.all('contracts').filter(c => (c.name || '').includes((r.short || r.name || '').slice(0, 4)) || (c.supplierName === r.name));
  return `<div class="cf-section-title">合作订单（${orders.length}）</div>
    ${orders.length ? orders.map(o => `<div class="biz-coop-row"><span class="biz-coop-name">${UI.esc(o.title)}</span><span class="tag ${o.paid ? 'tag-green' : o.received ? 'tag-cyan' : 'tag-blue'}">${o.status}</span><span class="biz-coop-amount">${money(o.amount)} 元</span></div>`).join('') : '<div class="text-3 f12" style="padding:8px 0">暂无合作订单</div>'}
    <div class="cf-section-title mt16">合作合同（${contracts.length}）</div>
    ${contracts.length ? contracts.slice(0, 4).map(c => `<div class="biz-coop-row"><span class="biz-coop-name">${UI.esc(c.name)}</span><span class="tag tag-blue">${c.status}</span><span class="biz-coop-amount">${money(c.amount)} 元</span></div>`).join('') : '<div class="text-3 f12" style="padding:8px 0">暂无合作合同</div>'}`;
}

function accessTab(r) {
  if (!r.accessInstanceId) {
    return `<div class="empty-state"><div class="empty-icon">${icon('shield-check', 28)}</div><div class="empty-title">尚未提交准入审批</div><div class="empty-desc">提交供应商准入申请（f011），审批通过后进入合格供应商库</div>
      <div class="mt16"><button class="btn btn-primary" data-submit-access="${r.id}">提交准入审批</button></div></div>`;
  }
  return flowTrailHTML(Biz, r.accessInstanceId, { actions: true });
}


/* ---------------- 评级表单（详情页与行操作共用） ---------------- */
function openRating(r, c) {
  openForm({
    title: `供应商评级 \u00b7 ${r.name}`,
    fields: RATING_KEYS.map(([key, label]) => ({ key, label, type: 'number', required: true }))
      .concat([{ key: 'remark', label: '评级说明', type: 'textarea', span: 2, placeholder: '请说明评级依据' }]),
    values: { ...(r.ratings || {}), remark: r.ratingRemark || '' },
    ctx: c, submitText: '保存评级',
    onSubmit(data) {
      const ratings = { quality: Number(data.quality), delivery: Number(data.delivery), service: Number(data.service), price: Number(data.price) };
      if (Object.values(ratings).some(v => !(v > 0) || v > 100)) throw new Error('评级分数需在 1-100 之间');
      Biz.update('suppliers', r.id, { ratings, ratingRemark: data.remark || '', ratingAt: today(), level: avgRating(ratings) >= 88 ? 'A' : avgRating(ratings) >= 80 ? 'B' : 'C' });
      Biz.audit('供应商', `更新「${r.name}」四维评级：综合 ${avgRating(ratings)} 分`);
      Biz.notify({ type: '采购', title: `供应商评级已更新：${r.name}`, detail: `综合评级 ${avgRating(ratings)} 分`, link: '/suppliers' });
      UI.toast('供应商评级已保存');
      document.querySelectorAll('.modal-mask').forEach((m, i, arr) => { if (i === arr.length - 1) m.remove(); });
      c.refreshView();
    }
  });
}

export default crudPage({
  key: 'supplier-center',
  title: '供应商管理',
  subtitle: '供应商主数据、准入审批（f011）、四维评级、资质管理与合作记录',
  entity: 'suppliers',
  permission: 'purchase',
  searchKeys: ['供应商名称', '联系人', '主营品类'],
  exportName: '供应商清单',
  pageSize: 10,
  defaultSort: { key: 'updatedAt', dir: 'desc' },
  stats: [
    { label: '供应商总数', calc: (b) => b.all('suppliers').length, icon: 'factory', sub: '在库供应商主数据' },
    { label: '合格供应商', calc: (b) => b.count('suppliers', { status: '合格' }), icon: 'badge-check', sub: '准入审批通过' },
    { label: '待准入', calc: (b) => b.count('suppliers', { status: '待准入' }) + b.count('suppliers', { status: '准入审批中' }), icon: 'clock', sub: '待提交 / 审批中' },
    { label: 'A 级供应商', calc: (b) => b.count('suppliers', { level: 'A' }), icon: 'award', sub: '战略 / 核心供应商' },
    { label: '合作订单金额', calc: (b) => (b.all('purchaseOrders').reduce((s, o) => s + Number(o.amount || 0), 0) / 10000).toFixed(2), unit: '万元', icon: 'receipt', sub: '采购订单累计' },
    { label: '平均综合评级', calc: (b) => { const list = b.all('suppliers'); return list.length ? (list.reduce((s, x) => s + avgRating(x.ratings), 0) / list.length).toFixed(1) : '--'; }, unit: '分', icon: 'star', sub: '四维评级均值' }
  ],
  filters: [
    { key: 'type', label: '供应商类型', options: ['战略供应商', '核心供应商', '合格供应商'] },
    { key: 'status', label: '供应商状态', options: ['合格', '待准入', '准入审批中', '停用'] },
    { key: 'level', label: '供应商等级', options: ['A', 'B', 'C'] }
  ],
  columns: [
    { key: 'name', title: '供应商名称', render: (r) => `<span class="biz-title" title="${UI.esc(r.name)}">${UI.esc(r.name)}</span>${r.top ? ' <span class="sup-top">战略</span>' : ''}` },
    { key: 'type', title: '供应商类型', width: '110px', render: (r) => `<span class="tag tag-gray">${UI.esc(r.type || '--')}</span>` },
    { key: 'level', title: '等级', width: '70px', render: (r) => UI.tag((r.level || '--') + ' 级', r.level === 'A' ? 'blue' : r.level === 'B' ? 'cyan' : 'gray') },
    { key: 'status', title: '状态', width: '104px', render: (r) => UI.tag(r.status || '合格', tagOf(r.status)) },
    { key: 'category', title: '主营品类', width: '180px', render: (r) => `<span class="td-ellipsis" title="${UI.esc(r.category || '')}">${UI.esc(r.category || '--')}</span>` },
    { key: 'contact', title: '联系人', width: '150px', render: (r) => `${UI.esc(r.contact || '--')}<div class="f11 text-3">${UI.esc(r.phone || '')}</div>` },
    { key: 'amount', title: '年度采购额（万元）', width: '140px', cellClass: 'cell-money', render: (r) => money((supplierOrders(r).reduce((s, o) => s + Number(o.amount || 0), 0) || Number(r.amount) || 0) / 10000) },
    { key: 'rating', title: '综合评级', width: '150px', render: (r) => UI.progressRow(Math.round(avgRating(r.ratings))) }
  ],
  createLabel: '新增供应商',
  createFields: [
    { key: 'name', label: '供应商名称', required: true, span: 2, placeholder: '请输入供应商全称' },
    { key: 'type', label: '供应商类型', type: 'select', options: ['战略供应商', '核心供应商', '合格供应商'], defaultValue: '合格供应商' },
    { key: 'level', label: '供应商等级', type: 'select', options: ['A', 'B', 'C'], defaultValue: 'B' },
    { key: 'category', label: '主营品类', required: true, placeholder: '如：IT设备/云服务' },
    { key: 'contact', label: '联系人', required: true },
    { key: 'phone', label: '联系电话', required: true },
    { key: 'email', label: '企业邮箱' },
    { key: 'address', label: '注册地址', span: 2 },
    { key: 'remark', label: '准入说明', type: 'textarea', span: 2, placeholder: '请说明合作背景、资质情况与准入理由' }
  ],
  onCreateDefaults: {
    status: '待准入', joinDate: null, ratings: { quality: 80, delivery: 80, service: 80, price: 80 },
    qualifications: [{ name: '营业执照', status: '待审核' }, { name: 'ISO9001 质量管理体系', status: '待审核' }], contactRecords: []
  },
  rowActions: [
    {
      label: '准入', primary: true,
      onClick(r, c) {
        if (r.status === '合格') return c.toast('该供应商已通过准入审批，处于合格状态');
        if (r.status === '准入审批中' && r.accessInstanceId) {
          const m = c.modal({
            title: '供应商准入审批',
            size: 'lg',
            body: flowTrailHTML(Biz, r.accessInstanceId, { actions: true }),
            foot: `<button class="btn" data-close>关闭</button><button class="btn btn-primary" data-flow-all>同意（全部节点）</button>`,
            onMount(el, close) {
              bindFlowActions(el, Biz, r.accessInstanceId, () => { close(); c.refreshView(); });
              el.querySelector('[data-flow-all]').addEventListener('click', () => {
                try { approveInstance(Biz, r.accessInstanceId, '同意（供应商准入审批）'); UI.toast('准入审批通过，供应商已纳入合格库'); close(); c.refreshView(); } catch (e) { UI.toast(e.message, 'error'); }
              });
            }
          });
          return m;
        }
        c.modal({
          title: '提交供应商准入',
          size: 'sm',
          body: `<div class="detail-list">${[['供应商', UI.esc(r.name)], ['类型', UI.esc(r.type)], ['主营品类', UI.esc(r.category || '--')], ['联系人', `${UI.esc(r.contact || '--')} ${UI.esc(r.phone || '')}`]].map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${v}</b></div>`).join('')}</div>
            <div class="notice-bar mt16">${icon('info', 14)}提交后将发起「供应商准入申请」审批流程（f011），审批通过后自动转为合格供应商。</div>`,
          foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-submit>提交准入审批</button>`,
          onMount(el, close) {
            el.querySelector('[data-submit]').addEventListener('click', () => {
              try {
                const inst = Biz.startFlow('f011', {
                  title: `供应商准入：${r.name}`, amount: 0, related: { entity: 'suppliers', id: r.id },
                  form: { supplier: r.name, type: r.type, category: r.category, contact: r.contact }
                });
                Biz.update('suppliers', r.id, { status: '准入审批中', accessInstanceId: inst.id });
                Biz.notify({ type: '采购', title: `供应商准入已提交审批：${r.name}`, detail: '审批通过后进入合格供应商库', link: '/suppliers' });
                close(); UI.toast('准入审批已提交（f011）'); c.refreshView();
              } catch (e) { UI.toast(e.message, 'error'); }
            });
          }
        });
      }
    },
    {
      label: '评级',
      onClick(r, c) { openRating(r, c); }
    },
    {
      label: '查看',
      onClick(r, c) { c.openDetail(r); }
    }
  ],
  toolbarActions: [
    { label: '采购中心', icon: 'shopping-cart', onClick: () => navigate('/purchase/center') },
    { label: '评级排行', icon: 'trophy', onClick: (c) => {
      const list = Biz.all('suppliers').slice().sort((a, b) => avgRating(b.ratings) - avgRating(a.ratings));
      UI.modal({
        title: '供应商综合评级排行', size: 'lg',
        body: UI.table({
          columns: [
            { title: '排名', width: '60px', render: (r, i) => `<span class="biz-rank-no">${i + 1}</span>` },
            { title: '供应商名称', key: 'name' },
            { title: '类型', width: '110px', render: (r) => `<span class="tag tag-gray">${r.type}</span>` },
            { title: '等级', width: '80px', render: (r) => UI.tag(r.level + ' 级', 'blue') },
            { title: '综合评级', width: '160px', render: (r) => UI.progressRow(Math.round(avgRating(r.ratings))) }
          ], rows: list, onRowClick: false
        }),
        foot: `<button class="btn" data-close>关闭</button>`
      });
    } }
  ],
  detailWidth: 560,
  detailTabs: [
    {
      key: 'base', label: '基本信息',
      render: (r) => `<div class="detail-list">${[['供应商名称', UI.esc(r.name)], ['供应商编号', r.id], ['类型', UI.esc(r.type || '--')], ['等级', (r.level || '--') + ' 级'], ['状态', r.status || '合格'], ['主营品类', UI.esc(r.category || '--')], ['联系人', `${UI.esc(r.contact || '--')} / ${UI.esc(r.phone || '')}`], ['企业邮箱', UI.esc(r.email || '--')], ['注册地址', UI.esc(r.address || '--')], ['准入日期', r.joinDate || '--'], ['合作订单数', supplierOrders(r).length + ' 单']].map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${v}</b></div>`).join('')}</div>
        ${r.remark ? `<div class="biz-detail-remark mt16">准入说明：${UI.esc(r.remark)}</div>` : ''}`
    },
    { key: 'qual', label: '资质信息', render: (r) => qualificationHTML(r) },
    { key: 'rating', label: '评级信息', render: (r) => ratingHTML(r) },
    { key: 'coop', label: '合作记录', render: (r) => coopHTML(r) },
    { key: 'flow', label: '准入流程', render: (r) => accessTab(r) }
  ],
  bindDetail(body, record, c, close) {
    body.querySelectorAll('[data-do-rating]').forEach(btn => btn.addEventListener('click', () => {
      const r = Biz.get('suppliers', btn.dataset.doRating);
      close(); openRating(r, c);
    }));
    body.querySelectorAll('[data-add-qual]').forEach(btn => btn.addEventListener('click', () => {
      const r = Biz.get('suppliers', btn.dataset.addQual);
      openForm({
        title: '登记供应商资质', size: 'sm',
        fields: [
          { key: 'name', label: '资质名称', required: true, placeholder: '如：ISO14001 环境管理体系' },
          { key: 'status', label: '资质状态', type: 'select', options: ['有效', '待更新', '已过期'], defaultValue: '有效' },
          { key: 'expireAt', label: '有效期至', type: 'date' }
        ],
        ctx: c, submitText: '保存',
        onSubmit(data) {
          const quals = [...(r.qualifications || []), data];
          Biz.update('suppliers', r.id, { qualifications: quals });
          Biz.audit('供应商', `登记资质：${r.name} - ${data.name}`);
          UI.toast('资质已登记');
          document.querySelectorAll('.modal-mask').forEach((m, i, arr) => { if (i === arr.length - 1) m.remove(); });
          c.refreshView();
        }
      });
    }));
    body.querySelectorAll('[data-submit-access]').forEach(btn => btn.addEventListener('click', () => {
      const r = Biz.get('suppliers', btn.dataset.submitAccess);
      try {
        const inst = Biz.startFlow('f011', { title: `供应商准入：${r.name}`, amount: 0, related: { entity: 'suppliers', id: r.id }, form: { supplier: r.name, type: r.type } });
        Biz.update('suppliers', r.id, { status: '准入审批中', accessInstanceId: inst.id });
        UI.toast('准入审批已提交（f011）');
        close(); c.refreshView();
      } catch (e) { UI.toast(e.message, 'error'); }
    }));
    // 流程助手
    if (record.accessInstanceId) {
      const tabEl = body.querySelector('.biz-flow-actions') ? body : null;
      bindFlowActions(body, Biz, record.accessInstanceId, () => { close(); c.refreshView(); });
    }
  }
});
