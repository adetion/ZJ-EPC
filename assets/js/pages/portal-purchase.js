/* ============================================================
   中建数智平台 · 采购门户（数据全部来自业务中台 Biz）
   ============================================================ */
import { icon } from '../core/icons.js';
import * as UI from '../core/ui.js';
import { Biz } from '../core/biz.js';
import { navigate } from '../core/router.js';
import { ensurePurchaseSeed, isOverdue, orderProgress } from '../modules/purchase.js';

const money = (n) => Number(n || 0).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const wan = (n) => (Number(n || 0) / 10000).toFixed(2);
const date = (v) => v ? String(v).slice(0, 10) : '--';
const today = () => new Date().toISOString().slice(0, 10);

/* ---------------- 采购跟进看板（按真实状态分组） ---------------- */
const STAGES = [
  { key: 'draft', name: '需求提报', icon: 'clipboard-list' },
  { key: 'approving', name: '申请审批', icon: 'git-branch' },
  { key: 'approved', name: '审批通过', icon: 'badge-check' },
  { key: 'ordering', name: '订单执行', icon: 'receipt' },
  { key: 'receiving', name: '待收货', icon: 'package' },
  { key: 'paying', name: '收货付款', icon: 'banknote' }
];

function pipelineData() {
  const requests = Biz.all('purchaseRequests');
  const orders = Biz.all('purchaseOrders');
  return {
    draft: requests.filter(r => r.status === '草稿').map(r => ({ title: r.title, code: r.code, owner: r.applicant, route: '/purchase/center?tab=request' })),
    approving: requests.filter(r => r.status === '审批中').map(r => ({ title: r.title, code: r.code, owner: r.applicant, route: '/purchase/center?tab=request' })),
    approved: requests.filter(r => r.status === '已通过' || r.status === '寻源完成').map(r => ({ title: r.title, code: r.code, owner: r.applicant, route: '/purchase/center?tab=compare' })),
    ordering: orders.filter(o => !o.paid).map(o => ({ title: o.title, code: o.code, owner: o.buyer, route: '/purchase/center?tab=order' })),
    receiving: orders.filter(o => !o.received).map(o => ({ title: o.title, code: o.code, owner: o.supplierName, route: '/purchase/center?tab=receive', warn: isOverdue(o) })),
    paying: orders.filter(o => o.received).map(o => ({ title: o.title, code: o.code, owner: o.supplierName, route: '/purchase/center?tab=pay', paid: o.paid }))
  };
}

function profileUser() {
  const emp = Biz.all('employees').find(e => e.post === '采购专员') || Biz.all('employees')[0];
  return emp ? { name: emp.name, dept: emp.dept, post: emp.post } : { name: '苏婉清', dept: '采购管理部', post: '采购专员' };
}

function statsList() {
  const orders = Biz.all('purchaseOrders');
  const suppliers = Biz.all('suppliers');
  const requests = Biz.all('purchaseRequests');
  const cats = (kw) => orders.filter(o => (o.items || []).some(it => String(it.name).includes(kw))).reduce((s, o) => s + Number(o.amount || 0), 0);
  return [
    { icon: 'shopping-cart', value: wan(orders.reduce((s, o) => s + Number(o.amount || 0), 0)), unit: '万元', label: '采购订单总额' },
    { icon: 'banknote', value: wan(cats('服务器') + cats('设备')), unit: '万元', label: '设备类采购金额' },
    { icon: 'coins', value: wan(cats('固定资产') + cats('BIM')), unit: '万元', label: '固定资产采购金额' },
    { icon: 'badge-check', value: requests.filter(r => r.status === '已通过').length, label: '待转订单申请' },
    { icon: 'package', value: orders.filter(o => !o.received).length, label: '在途订单数量' },
    { icon: 'triangle-alert', value: orders.filter(o => isOverdue(o)).length, label: '到货逾期预警' }
  ];
}

function approvalRows() {
  return {
    order: Biz.all('purchaseOrders').slice(0, 5),
    risk: [
      ...Biz.all('purchaseOrders').filter(o => isOverdue(o)).map(o => ({ risk: '订单到货逾期', project: o.title, level: '高风险', date: date(o.deliveryDate), status: '处理中' })),
      ...Biz.all('suppliers').filter(s => (s.qualifications || []).some(q => q.status === '待更新')).map(s => ({ risk: `${s.name} 资质待更新`, project: '供应商资质', level: '中风险', date: today(), status: '待处理' })),
      ...Biz.myTasks('todo').filter(t => t.category === '采购审批').slice(0, 2).map(t => ({ risk: '采购流程待审批', project: t.title, level: '低风险', date: date(t.createdAt), status: '待处理' }))
    ]
  };
}

function approvalTable(tab) {
  if (tab === 'risk') {
    const rows = approvalRows().risk;
    if (!rows.length) return `<div class="empty-state"><div class="empty-title">当前无采购风险预警</div><div class="empty-desc">系统按订单交期、供应商资质、待办时效自动计算</div></div>`;
    return `<div class="table-wrap"><table class="data-table lite-table">
      <thead><tr><th style="width:26%">风险项</th><th>相关项目</th><th style="width:11%">风险等级</th><th style="width:13%">发生时间</th><th style="width:11%">处理状态</th></tr></thead>
      <tbody>${rows.slice(0, 5).map(r => `<tr data-risk="${UI.esc(r.risk)}"><td>${UI.esc(r.risk)}</td><td class="td-ellipsis">${UI.esc(r.project)}</td><td>${UI.statusTag(r.level)}</td><td class="mono text-2">${r.date}</td><td>${UI.tag(r.status, r.status === '待处理' ? 'orange' : 'blue')}</td></tr>`).join('')}</tbody></table></div>`;
  }
  const rows = approvalRows().order;
  return `<div class="table-wrap"><table class="data-table lite-table">
    <thead><tr><th style="width:18%">订单编号</th><th style="width:26%">供应商</th><th>采购内容</th><th style="width:13%;text-align:right">订单金额（元）</th><th style="width:11%">下单日期</th><th style="width:9%">状态</th></tr></thead>
    <tbody>${rows.map(o => `<tr data-order="${o.id}"><td class="mono text-2">${o.code}</td><td class="td-ellipsis">${UI.esc(o.supplierName)}</td><td class="td-ellipsis">${UI.esc((o.items || []).map(it => it.name).join('、'))}</td><td class="cell-money">${money(o.amount)}</td><td class="mono text-2">${date(o.orderDate)}</td><td>${UI.tag(o.status, o.paid ? 'green' : o.received ? 'cyan' : 'blue')}</td></tr>`).join('')}</tbody></table></div>`;
}

function supplierCard() {
  const list = Biz.all('suppliers').slice(0, 5);
  return `<div class="table-wrap"><table class="data-table lite-table pp-sup-table">
    <thead><tr><th>供应商名称</th><th style="width:24%">供应商类型</th><th style="width:18%">状态</th><th style="width:22%">准入日期</th></tr></thead>
    <tbody>${list.map(s => `<tr data-supplier="${s.id}"><td class="cell-title-link td-ellipsis">${UI.esc(s.name)}${s.top ? ' <span class="sup-top">战略</span>' : ''}</td><td class="td-ellipsis">${UI.esc(s.type || '--')}</td><td>${UI.tag(s.status || '合格', s.status === '合格' ? 'green' : 'orange')}</td><td class="mono text-2">${s.joinDate || '--'}</td></tr>`).join('')}</tbody></table></div>`;
}

export default {
  render() {
    ensurePurchaseSeed(Biz);
    const u = profileUser();
    const pipeline = pipelineData();
    const chips = (() => {
      const orders = Biz.all('purchaseOrders');
      return [
        `订单金额 ${wan(orders.reduce((s, o) => s + Number(o.amount || 0), 0))} 万元`,
        `在途订单 ${orders.filter(o => !o.received).length} 张`,
        `合格供应商 ${Biz.all('suppliers').filter(s => s.status === '合格').length} 家`
      ];
    })();
    return `<div class="page portal-page purchase-page pp-page">
      <div class="grid-main-side wide-side">
        <div class="portal-stack">
          <div class="portal-banner purchase">
            <div class="banner-copy">
              <div class="banner-eyebrow">PURCHASING OPERATION</div>
              <div class="banner-title">数字化的采购管理</div>
              <div class="banner-desc">需求提报 · 采购审批 · 询价比价 · 订单履约 · 收货付款，采购全流程线上闭环</div>
            </div>
            <div class="banner-art">
              <div class="art-ring"></div>
              ${icon('shopping-cart', 92, 'art-icon-big')}
              <div class="art-chips">${chips.map(c => `<span class="art-chip">${c}</span>`).join('')}</div>
            </div>
          </div>

          <section class="card pp-pipeline-card">
            <div class="widget-head-tabs">
              <div class="card-title">重点采购跟进</div>
              <div class="card-extra"><span class="pp-pipeline-tip">共 ${Biz.all('purchaseRequests').length + Biz.all('purchaseOrders').length} 条在途业务</span>${UI.refreshIcon()}<span class="more-link" data-more="pipeline">MORE ${icon('chevron-right', 12)}</span></div>
            </div>
            <div class="card-body flush">
              <div class="kanban pp-kanban">${STAGES.map(s => {
                const items = pipeline[s.key] || [];
                return `<div class="kb-col">
                  <div class="kb-head pointer" data-stage="${s.key}"><div class="kb-title">${icon(s.icon, 13)}${s.name}</div><div class="kb-count">共计 ${items.length} 条</div></div>
                  <div class="kb-body">${items.slice(0, 3).map(it => `<div class="kb-card" data-route="${it.route}">
                    <div class="kb-name" title="${UI.esc(it.title)}">${UI.esc(it.title)}</div>
                    <div class="kb-meta">编号：${UI.esc(it.code)}<br>负责人：${UI.esc(it.owner || '--')}</div>
                    ${it.warn ? '<span class="tag tag-red" style="margin-top:4px">交期逾期</span>' : ''}
                  </div>`).join('')}${items.length > 3 ? `<div class="kb-more" data-route="${items[3].route}">查看全部 ${items.length} 条</div>` : ''}${items.length === 0 ? '<div class="pp-kb-empty">暂无业务</div>' : ''}</div>
                </div>`;
              }).join('')}</div>
            </div>
          </section>

          <section class="card">
            <div class="widget-head-tabs">
              <div class="card-title">采购执行</div>
              <div class="tabs" id="ppApprovalTabs">
                <div class="tab active" data-pp-tab="order">采购订单</div>
                <div class="tab" data-pp-tab="risk">采购风险</div>
              </div>
              <div class="card-extra">${UI.refreshIcon()}<span class="more-link" data-more="order">MORE ${icon('chevron-right', 12)}</span></div>
            </div>
            <div id="ppApprovalBody">${approvalTable('order')}</div>
          </section>
        </div>

        <div class="portal-stack">
          <section class="pp-profile">
            <div class="pp-profile-hero">
              ${UI.avatar(u.name, 'lg')}
              <div class="pp-profile-main"><div class="pp-profile-name">${UI.esc(u.name)}</div><div class="pp-profile-role">${UI.esc(u.dept)} | ${UI.esc(u.post)}</div></div>
              <span class="pp-profile-badge">${icon('shopping-cart', 58)}</span>
            </div>
            <div class="pp-stats">${statsList().map(s => `<div class="pp-stat">
              <div class="pp-stat-icon">${icon(s.icon, 17)}</div>
              <div><div class="pp-stat-value">${s.value}<span>${s.unit || ''}</span></div><div class="pp-stat-label">${s.label}</div></div>
            </div>`).join('')}</div>
          </section>

          <section class="card">
            <div class="card-head"><div class="card-title">常用功能</div><div class="card-extra">${UI.refreshIcon()}</div></div>
            <div class="quick-grid cols-5 pp-quick">
              ${[['采购需求', 'clipboard-list', '', 'requirement'], ['采购申请', 'shopping-cart', 'teal', 'request'], ['询价比价', 'scale', 'orange', 'compare'], ['采购订单', 'receipt', 'purple', 'order'], ['付款管理', 'banknote', 'teal', 'pay']].map(([n, i, c, tab]) => `<div class="quick-item" data-center-tab="${tab}"><div class="qi-icon ${c}">${icon(i, 18)}</div><span>${n}</span></div>`).join('')}
            </div>
          </section>

          <section class="card">
            <div class="widget-head-tabs">
              <div class="card-title">供应商管理</div>
              <div class="tabs" id="ppSupTabs">
                <div class="tab active" data-pp-sup="access">供应商准入</div>
                <div class="tab" data-pp-sup="rating">供应商评级</div>
              </div>
              <div class="card-extra"><span class="more-link" data-more="supplier">MORE ${icon('chevron-right', 12)}</span></div>
            </div>
            <div id="ppSupBody">${supplierCard()}</div>
          </section>
        </div>
      </div>
    </div>`;
  },

  mount(ctx) {
    const root = document.querySelector('.pp-page');
    if (!root) return;

    root.querySelectorAll('[data-pp-tab]').forEach(tab => tab.addEventListener('click', () => {
      root.querySelectorAll('[data-pp-tab]').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      root.querySelector('#ppApprovalBody').innerHTML = approvalTable(tab.dataset.ppTab);
      bindApproval();
      ctx.toast(`已切换至「${tab.textContent.trim()}」`);
    }));
    const bindApproval = () => {
      root.querySelectorAll('#ppApprovalBody [data-order]').forEach(tr => tr.addEventListener('click', () => {
        const o = Biz.get('purchaseOrders', tr.dataset.order);
        if (!o) return;
        ctx.modal({
          title: `采购订单 ${o.code}`, size: 'sm',
          body: `<div class="detail-list">${[['供应商', o.supplierName], ['采购内容', (o.items || []).map(i => i.name).join('、')], ['订单金额', money(o.amount) + ' 元'], ['下单日期', date(o.orderDate)], ['交付日期', date(o.deliveryDate)], ['到货状态', o.received ? '已收货' : isOverdue(o) ? '已逾期' : '待收货'], ['付款状态', o.paid ? '已付款' : '待付款']].map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${v}</b></div>`).join('')}</div>`,
          foot: `<button class="btn" data-close>关闭</button><button class="btn btn-primary" data-goto>进入采购中心</button>`,
          onMount(el, close) { el.querySelector('[data-goto]').addEventListener('click', () => { close(); navigate('/purchase/center?tab=order'); }); }
        });
      }));
      root.querySelectorAll('#ppApprovalBody [data-risk]').forEach(tr => tr.addEventListener('click', () => ctx.toast(`风险事项：${tr.dataset.risk}`)));
    };
    bindApproval();

    root.querySelectorAll('[data-pp-sup]').forEach(tab => tab.addEventListener('click', () => {
      root.querySelectorAll('[data-pp-sup]').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      const body = root.querySelector('#ppSupBody');
      if (tab.dataset.ppSup === 'rating') {
        const list = Biz.all('suppliers').slice().sort((a, b) => ((b.ratings?.total) || 0) - ((a.ratings?.total) || 0)).slice(0, 5);
        body.innerHTML = `<div class="table-wrap"><table class="data-table lite-table pp-sup-table">
          <thead><tr><th>供应商名称</th><th style="width:22%">供应商等级</th><th style="width:30%">综合评级</th></tr></thead>
          <tbody>${list.map(s => { const score = Math.round(((s.ratings?.quality || 0) + (s.ratings?.delivery || 0) + (s.ratings?.service || 0) + (s.ratings?.price || 0)) / 4); return `<tr data-supplier="${s.id}"><td class="td-ellipsis">${UI.esc(s.name)}</td><td>${UI.tag((s.level || '--') + ' 级', s.level === 'A' ? 'blue' : 'cyan')}</td><td>${UI.progressRow(score)}</td></tr>`; }).join('')}</tbody></table></div>`;
      } else body.innerHTML = supplierCard();
      bindSupplier();
      ctx.toast(`已切换至「${tab.textContent.trim()}」`);
    }));
    const bindSupplier = () => {
      root.querySelectorAll('#ppSupBody [data-supplier]').forEach(tr => tr.addEventListener('click', () => navigate('/suppliers')));
    };
    bindSupplier();

    root.querySelectorAll('[data-stage]').forEach(el => el.addEventListener('click', () => {
      const map = { draft: 'requirement', approving: 'request', approved: 'compare', ordering: 'order', receiving: 'receive', paying: 'pay' };
      navigate('/purchase/center?tab=' + (map[el.dataset.stage] || 'request'));
    }));
    root.querySelectorAll('[data-route]').forEach(el => el.addEventListener('click', (e) => {
      e.stopPropagation();
      if (el.dataset.route) navigate(el.dataset.route);
    }));
    root.querySelectorAll('[data-center-tab]').forEach(el => el.addEventListener('click', () => navigate('/purchase/center?tab=' + el.dataset.centerTab)));

    const MORE = { pipeline: () => navigate('/purchase/center?tab=request'), order: () => navigate('/purchase/center?tab=order'), supplier: () => navigate('/suppliers') };
    root.querySelectorAll('[data-more]').forEach(el => el.addEventListener('click', () => { const fn = MORE[el.dataset.more]; if (fn) fn(); }));
    root.querySelectorAll('[data-refresh]').forEach(el => el.addEventListener('click', () => { el.classList.add('spin'); setTimeout(() => el.classList.remove('spin'), 600); ctx.toast('采购数据已刷新'); }));
  }
};
