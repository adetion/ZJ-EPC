/* ============================================================
   中建数智平台 · 报价管理（明细行 / 审批 / 转合同）
   报价单新建→提交 f003 审批→通过后转合同（生成合同草稿并提交 f004）
   全部读写 Biz，审批通过状态由 modules/crm.js 的流程回调回写
   ============================================================ */
import { icon } from '../core/icons.js';
import * as UI from '../core/ui.js';
import { navigate } from '../core/router.js';
import { Biz } from '../core/biz.js';
import { flowPanelHTML, bindFlowPanel, startRecordFlow } from '../modules/crm.js';

const STATUSES = ['草稿', '审批中', '已通过', '已驳回', '已转合同'];
const STATUS_TONE = { '草稿': 'gray', '审批中': 'blue', '已通过': 'green', '已驳回': 'red', '已转合同': 'purple' };
const state = { q: '', status: '', page: 1, pageSize: 10 };

const num = (n) => Number(n || 0);
const money = (n) => num(n).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const d10 = (v) => (v ? String(v).slice(0, 10) : '--');
const today = () => new Date().toISOString().slice(0, 10);
const addDays = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);

/* ---------------- 数据 ---------------- */
function filteredRows(withPage = true) {
  let rows = Biz.all('quotes');
  if (state.q) {
    const kw = state.q.toLowerCase();
    rows = rows.filter(q => [q.name, q.code, q.customerName, q.owner].some(v => String(v || '').toLowerCase().includes(kw)));
  }
  if (state.status) rows = rows.filter(q => q.status === state.status);
  rows = rows.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  const total = rows.length;
  if (withPage) rows = rows.slice((state.page - 1) * state.pageSize, state.page * state.pageSize);
  return { rows, total, all: rows };
}

function statsHTML() {
  const all = Biz.all('quotes');
  const totalAmt = all.reduce((s, q) => s + num(q.amount), 0);
  const items = [
    { label: '报价单总数', value: all.length, unit: '份', sub: '全部报价单据' },
    { label: '待审批', value: all.filter(q => q.status === '审批中').length, unit: '份', sub: '报价审批流程中' },
    { label: '已通过', value: all.filter(q => q.status === '已通过').length, unit: '份', sub: '可转合同' },
    { label: '已转合同', value: all.filter(q => q.status === '已转合同').length, unit: '份', sub: '已生成合同' },
    { label: '报价总金额', value: (totalAmt / 10000).toFixed(1), unit: '万元', sub: '含税报价合计' },
    { label: '平均折扣', value: all.length ? (all.reduce((s, q) => s + num(q.discount), 0) / all.length).toFixed(1) : '0.0', unit: '%', sub: '报价折扣均值' }
  ];
  return items.map(i => `<div class="opp-stat"><div class="opp-stat-label">${i.label}</div><div class="opp-stat-value">${i.value}<span class="unit">${i.unit}</span></div><div class="opp-stat-label" style="margin-top:4px">${i.sub}</div></div>`).join('');
}

/* ---------------- 列表 ---------------- */
function tableHTML() {
  const { rows, total } = filteredRows();
  return `<div class="card"><div class="table-wrap"><table class="data-table quote-list">
    <thead><tr>
      <th style="width:13%">报价单号</th><th style="width:22%">报价名称</th><th style="width:16%">关联客户</th>
      <th style="width:11%;text-align:right">报价金额（元）</th><th style="width:7%">折扣</th><th style="width:7%">税率</th>
      <th style="width:9%">状态</th><th style="width:9%">创建日期</th><th style="width:14%">操作</th>
    </tr></thead>
    <tbody>${rows.map(q => `<tr data-quote-row="${q.id}">
      <td class="mono text-2">${UI.esc(q.code)}</td>
      <td class="cell-title-link">${UI.esc(q.name)}</td>
      <td class="ellipsis" title="${UI.esc(q.customerName || '')}">${UI.esc(q.customerName || '--')}</td>
      <td class="mono" style="text-align:right">${money(q.amount)}</td>
      <td class="mono text-2">${num(q.discount)}%</td>
      <td class="mono text-2">${num(q.taxRate)}%</td>
      <td>${UI.tag(q.status, STATUS_TONE[q.status])}</td>
      <td class="mono text-2">${d10(q.createdAt)}</td>
      <td><div class="row-gap" style="gap:4px">
        <button class="btn btn-xs" data-qact="detail" data-id="${q.id}">详情</button>
        ${q.status === '草稿' ? `<button class="btn btn-xs btn-primary" data-qact="submit" data-id="${q.id}">提交审批</button>` : ''}
        ${q.status === '已通过' ? `<button class="btn btn-xs btn-primary" data-qact="toContract" data-id="${q.id}">转合同</button>` : ''}
      </div></td>
    </tr>`).join('') || `<tr><td colspan="9">${UI.empty('暂无报价单', '点击右上角「新建报价」创建首份报价')}</td></tr>`}</tbody>
  </table></div>
  <div class="table-footer">${UI.pager(total, state.page, state.pageSize)}</div></div>`;
}

/* ---------------- 报价单编辑（明细行编辑器） ---------------- */
function openQuoteEditor(existing, ctx, prefill, after) {
  const customers = Biz.all('customers');
  const opps = Biz.all('opportunities').filter(o => o.stage !== '输单');
  const isEdit = !!(existing && existing.id);
  const base = existing || {
    name: prefill ? (prefill.name || '').replace('商机', '报价单') : '',
    customerId: prefill ? prefill.customerId : '',
    opportunityId: prefill ? prefill.id : '',
    owner: Biz.currentUser().name,
    validUntil: addDays(30),
    discount: 0,
    taxRate: 6,
    remark: '报价有效期 30 天，含税总价。'
  };
  const items = existing && existing.items && existing.items.length
    ? JSON.parse(JSON.stringify(existing.items))
    : [
      { name: '平台软件许可', spec: '企业版（500 用户）', qty: 1, price: 450000 },
      { name: '实施服务', spec: '需求调研+配置+上线', qty: 1, price: 350000 },
      { name: '运维服务', spec: '一年期', qty: 1, price: 200000 }
    ];
  const field = (label, control, span = 1) => `<div class="form-item" style="grid-column:span ${span}"><label class="form-label">${label}</label>${control}</div>`;
  const m = UI.modal({
    title: isEdit ? '编辑报价单' : '新建报价单',
    size: 'xl',
    body: `<div class="form-grid">
        ${field('<span class="required">*</span>报价名称', `<input class="input" name="name" value="${UI.esc(base.name)}" placeholder="如：中建三局智慧工地平台报价单">`, 2)}
        ${field('<span class="required">*</span>关联客户', `<select class="select" name="customerId"><option value="">请选择客户</option>${customers.map(c => `<option value="${c.id}" ${c.id === base.customerId ? 'selected' : ''}>${UI.esc(c.name)}</option>`).join('')}</select>`)}
        ${field('关联商机', `<select class="select" name="opportunityId"><option value="">不关联商机</option>${opps.map(o => `<option value="${o.id}" ${o.id === base.opportunityId ? 'selected' : ''}>${UI.esc(o.name)}</option>`).join('')}</select>`)}
        ${field('负责人', `<select class="select" name="owner">${Biz.userOptions().map(u => `<option value="${u}" ${u === base.owner ? 'selected' : ''}>${u}</option>`).join('')}</select>`)}
        ${field('有效期至', `<input class="input" type="date" name="validUntil" value="${UI.esc(base.validUntil || addDays(30))}">`)}
      </div>
      <div class="divider"></div>
      <div class="cf-section-title">${icon('file-text', 14)} 报价明细
        <span class="spacer"></span><span class="f11 text-3">自动计算金额，可增删明细行</span></div>
      <div class="qe-wrap">
        <div class="qe-head"><span>产品 / 服务名称</span><span>规格说明</span><span>数量</span><span>单价（元）</span><span style="text-align:right">金额（元）</span><span></span></div>
        <div id="qeRows"></div>
        <button class="btn btn-sm qe-add" data-qe-add>${icon('plus', 13)} 添加明细行</button>
      </div>
      <div class="qe-summary">
        ${field('折扣（%）', `<input class="input" type="number" min="0" max="100" step="0.5" name="discount" data-qe-discount value="${num(base.discount)}">`)}
        ${field('税率（%）', `<input class="input" type="number" min="0" max="20" step="0.5" name="taxRate" data-qe-tax value="${num(base.taxRate)}">`)}
        ${field('备注', `<input class="input" name="remark" value="${UI.esc(base.remark || '')}" placeholder="报价说明">`)}
      </div>
      <div class="quote-total-box">
        <div class="quote-total-item"><div class="qt-label">明细小计</div><div class="qt-value" data-total-sub>--</div></div>
        <div class="quote-total-item"><div class="qt-label">折扣金额</div><div class="qt-value" data-total-discount>--</div></div>
        <div class="quote-total-item"><div class="qt-label">税额</div><div class="qt-value" data-total-tax>--</div></div>
        <div class="quote-total-item grand"><div class="qt-label">价税合计</div><div class="qt-value" data-total-grand>--</div></div>
      </div>
      <div class="ql-editor-hint">${icon('info', 12)} 报价合计必须大于 0；明细数量与单价需为正数，折扣与税率不得超过 100%。</div>`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-save>${isEdit ? '保存报价' : '保存为草稿'}</button>`,
    onMount(el, close) {
      const rowsBox = el.querySelector('#qeRows');
      let itemsState = items.map(it => ({ ...it, amount: num(it.qty) * num(it.price) }));
      const renderRows = () => {
        rowsBox.innerHTML = itemsState.map((it, i) => `<div class="qe-row" data-qi="${i}">
          <input class="input" data-qe-name value="${UI.esc(it.name || '')}" placeholder="名称">
          <input class="input" data-qe-spec value="${UI.esc(it.spec || '')}" placeholder="规格">
          <input class="input" type="number" min="1" step="1" data-qe-qty value="${num(it.qty)}">
          <input class="input" type="number" min="0" step="0.01" data-qe-price value="${num(it.price)}">
          <div class="qe-amount" data-qe-amount>¥ ${money(num(it.qty) * num(it.price))}</div>
          <button class="btn btn-xs btn-danger" data-qe-del title="删除明细">${icon('x', 12)}</button>
        </div>`).join('');
        bindRows();
        recalc();
      };
      const collectRow = (row) => ({
        name: row.querySelector('[data-qe-name]').value.trim(),
        spec: row.querySelector('[data-qe-spec]').value.trim(),
        qty: num(row.querySelector('[data-qe-qty]').value),
        price: num(row.querySelector('[data-qe-price]').value)
      });
      const recalc = () => {
        let sub = 0;
        rowsBox.querySelectorAll('.qe-row').forEach(row => {
          const it = collectRow(row);
          const amount = it.qty * it.price;
          sub += amount;
          row.querySelector('[data-qe-amount]').textContent = '¥ ' + money(amount);
        });
        const discount = Math.min(100, Math.max(0, num(el.querySelector('[data-qe-discount]').value)));
        const tax = Math.min(100, Math.max(0, num(el.querySelector('[data-qe-tax]').value)));
        const discountAmt = sub * discount / 100;
        const afterDiscount = sub - discountAmt;
        const taxAmt = afterDiscount * tax / 100;
        const grand = afterDiscount + taxAmt;
        el.querySelector('[data-total-sub]').textContent = money(sub);
        el.querySelector('[data-total-discount]').textContent = money(discountAmt);
        el.querySelector('[data-total-tax]').textContent = money(taxAmt);
        el.querySelector('[data-total-grand]').textContent = money(grand);
        return { sub, discount, tax, discountAmt, taxAmt, grand };
      };
      const bindRows = () => {
        rowsBox.querySelectorAll('.qe-row input').forEach(inp => inp.addEventListener('input', recalc));
        rowsBox.querySelectorAll('[data-qe-del]').forEach(btn => btn.addEventListener('click', () => {
          const i = Number(btn.closest('[data-qi]').dataset.qi);
          itemsState.splice(i, 1);
          renderRows();
        }));
      };
      el.querySelector('[data-qe-add]').addEventListener('click', () => {
        itemsState = [...rowsBox.querySelectorAll('.qe-row')].map(collectRow).concat([{ name: '', spec: '', qty: 1, price: 0 }]);
        renderRows();
      });
      el.querySelectorAll('[data-qe-discount],[data-qe-tax]').forEach(inp => inp.addEventListener('input', recalc));
      el.querySelector('[data-save]').addEventListener('click', () => {
        try {
          const name = el.querySelector('[name="name"]').value.trim();
          const customerId = el.querySelector('[name="customerId"]').value;
          if (!name) throw new Error('请填写报价名称');
          if (!customerId) throw new Error('请选择关联客户');
          const rows = [...rowsBox.querySelectorAll('.qe-row')].map(collectRow);
          if (!rows.length) throw new Error('请至少添加一条报价明细');
          rows.forEach((it, i) => {
            if (!it.name) throw new Error(`第 ${i + 1} 行明细缺少名称`);
            if (!(it.qty > 0)) throw new Error(`第 ${i + 1} 行明细数量必须大于 0`);
            if (!(it.price >= 0)) throw new Error(`第 ${i + 1} 行明细单价不能为负数`);
          });
          const calc = recalc();
          if (!(calc.grand > 0)) throw new Error('报价合计必须大于 0');
          const customer = Biz.get('customers', customerId) || {};
          const payload = {
            name, customerId, customerName: customer.name || '--',
            opportunityId: el.querySelector('[name="opportunityId"]').value || null,
            owner: el.querySelector('[name="owner"]').value,
            validUntil: el.querySelector('[name="validUntil"]').value,
            discount: calc.discount, taxRate: calc.tax,
            items: rows.map(it => ({ ...it, amount: it.qty * it.price })),
            amount: calc.grand, remark: el.querySelector('[name="remark"]').value,
            subTotal: calc.sub, taxAmount: calc.taxAmt, discountAmount: calc.discountAmt
          };
          let rec;
          if (isEdit) {
            if (existing.status !== '草稿') throw new Error('仅草稿状态的报价单允许编辑');
            rec = Biz.update('quotes', existing.id, payload);
            Biz.audit('报价', `编辑报价单：${rec.code}`);
            UI.toast('报价单已保存');
          } else {
            rec = Biz.create('quotes', {
              ...payload, code: Biz.nextCode('BJ', 'quote'), status: '草稿',
              createdAt: today(), creator: Biz.currentUser().name
            });
            Biz.audit('报价', `新增报价单：${rec.name}（${rec.code}）`);
            UI.toast('报价单已保存为草稿');
          }
          close();
          after && after();
        } catch (e) { UI.toast(e.message, 'error'); }
      });
      renderRows();
    }
  });
  return m;
}

/* ---------------- 提交审批 / 转合同 ---------------- */
function submitQuote(q, ctx, after) {
  if (q.status !== '草稿') return UI.toast('当前状态不允许提交审批', 'warn');
  if (!(num(q.amount) > 0)) return UI.toast('报价金额必须大于 0，无法提交审批', 'error');
  UI.confirm({
    title: '提交报价审批',
    text: `确认提交报价单「${q.name}」（${money(q.amount)} 元）进入报价审批流程（f003）？审批通过后可转合同。`,
    okText: '提交审批',
    onOk() {
      try {
        const inst = startRecordFlow('f003', 'quotes', q, {
          title: `报价审批：${q.name}（${q.customerName}）`,
          amount: num(q.amount),
          form: { quoteCode: q.code, customerName: q.customerName, amount: q.amount, discount: q.discount, taxRate: q.taxRate, owner: q.owner }
        });
        Biz.update('quotes', q.id, { status: '审批中' });
        Biz.audit('报价', `${q.code} 提交报价审批 ${inst.code}`);
        UI.toast(`报价审批已提交，流程编号 ${inst.code}`);
        after && after();
      } catch (e) { UI.toast(e.message, 'error'); }
    }
  });
}

function quoteToContract(q, ctx, after) {
  if (q.status !== '已通过') return UI.toast('仅审批通过的报价单可转合同', 'warn');
  if (q.contractId) {
    const c = Biz.get('contracts', q.contractId);
    return UI.modal({
      title: '报价已转合同', size: 'sm',
      body: `<div class="notice-bar">${icon('info', 14)}该报价单已生成合同 ${UI.esc(c ? c.code : '')}，无需重复转换。</div>`,
      foot: `<button class="btn" data-close>关闭</button><button class="btn btn-primary" data-go>查看合同</button>`,
      onMount(el, close) { el.querySelector('[data-go]').addEventListener('click', () => { close(); navigate('/contracts'); }); }
    });
  }
  UI.confirm({
    title: '报价转合同',
    text: `确认将报价单「${q.name}」（${money(q.amount)} 元）转为合同草稿？系统将自动生成合同并提交合同审批（f004）。`,
    okText: '生成合同',
    onOk() {
      try {
        const contract = Biz.quoteToContract(q.id);
        const inst = Biz.startFlow('f004', {
          title: `合同审批：${contract.name}`, amount: num(contract.amount),
          related: { entity: 'contracts', id: contract.id },
          form: { contractName: contract.name, customerName: contract.customerName, amount: contract.amount, quoteCode: q.code }
        });
        Biz.update('contracts', contract.id, { status: '审批中', instanceId: inst.id });
        Biz.audit('合同', `报价单 ${q.code} 转合同 ${contract.code} 并提交合同审批`);
        Biz.notify({ type: '合同', title: `报价转合同：${contract.name}`, detail: `合同编号 ${contract.code}，已提交合同审批`, link: '/contracts' });
        UI.toast('合同已生成并提交审批');
        after && after();
        UI.modal({
          title: '报价转合同成功', size: 'md',
          body: `<div class="notice-bar">${icon('badge-check', 14)}报价单「${UI.esc(q.name)}」已转为合同草稿，合同审批流程已发起。</div>
            <div class="detail-list mt12">${[['合同编号', contract.code], ['合同名称', contract.name], ['客户名称', contract.customerName], ['合同金额', money(contract.amount) + ' 元'], ['合同审批', inst.code + ' · ' + inst.flowName], ['合同状态', UI.tag('审批中', 'blue')]].map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${v}</b></div>`).join('')}</div>`,
          foot: `<button class="btn" data-close>关闭</button><button class="btn" data-go-flow>查看审批</button><button class="btn btn-primary" data-go-contract>查看合同</button>`,
          onMount(el, close) {
            el.querySelector('[data-go-flow]').addEventListener('click', () => { close(); navigate('/workflow'); });
            el.querySelector('[data-go-contract]').addEventListener('click', () => { close(); navigate('/contracts'); });
          }
        });
      } catch (e) { UI.toast(e.message, 'error'); }
    }
  });
}

function deleteQuote(q, after) {
  if (!Biz.can('*') && q.owner !== Biz.currentUser().name) return UI.toast('无删除权限', 'error');
  if (!['草稿', '已驳回'].includes(q.status)) return UI.toast('仅草稿或已驳回的报价单可删除', 'warn');
  UI.confirm({
    title: '删除报价单', danger: true, text: `确认删除报价单「${q.name}」（${q.code}）？删除后不可恢复。`,
    onOk() { Biz.remove('quotes', q.id); Biz.audit('报价', `删除报价单：${q.code}`); UI.toast('报价单已删除'); after && after(); }
  });
}

/* ---------------- 详情抽屉 ---------------- */
function quoteDetailTab(q, tab) {
  if (tab === 'base') {
    return `<div class="cf-card">
      <div class="quote-detail-head"><b>${UI.esc(q.name)}</b><span class="qdh-code">${UI.esc(q.code)}</span>${UI.tag(q.status, STATUS_TONE[q.status])}</div>
      <div class="cf-kv detail-list mt12">
        ${[
          ['关联客户', UI.esc(q.customerName || '--')], ['负责人', UI.esc(q.owner || '--')],
          ['报价金额', money(q.amount) + ' 元'], ['折扣', num(q.discount) + '%'],
          ['税率', num(q.taxRate) + '%'], ['有效期至', d10(q.validUntil)],
          ['创建日期', d10(q.createdAt)], ['关联商机', (() => { const o = q.opportunityId ? Biz.get('opportunities', q.opportunityId) : null; return o ? UI.esc(o.name) : '未关联'; })()],
          ['关联合同', q.contractId ? (() => { const c = Biz.get('contracts', q.contractId); return c ? UI.esc(c.code + ' · ' + c.status) : '--'; })() : '未生成'],
          ['备注', UI.esc(q.remark || '--')]
        ].map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${v}</b></div>`).join('')}
      </div>
      <div class="cf-actions">
        ${q.status === '草稿' ? `<button class="btn" data-qdact="edit">${icon('square-pen', 13)} 编辑报价</button><button class="btn btn-primary" data-qdact="submit">${icon('send', 13)} 提交审批</button>` : ''}
        ${q.status === '已通过' ? `<button class="btn btn-primary" data-qdact="toContract">${icon('file-pen-line', 13)} 转合同</button>` : ''}
        ${['草稿', '已驳回'].includes(q.status) ? `<button class="btn btn-danger" data-qdact="delete">${icon('trash', 13)} 删除报价</button>` : ''}
        <button class="btn" data-qdact="export">${icon('download', 13)} 导出报价明细</button>
      </div>
      ${q.status === '已通过' ? `<div class="notice-bar mt12">${icon('info', 14)}报价已通过审批，可一键转为合同草稿并提交合同审批。</div>` : ''}
      ${q.status === '已驳回' ? `<div class="notice-bar danger mt12">${icon('circle-alert', 14)}报价审批被驳回，请修改后重新提交。</div>` : ''}
    </div>`;
  }
  if (tab === 'items') {
    const items = q.items || [];
    const sub = items.reduce((s, it) => s + num(it.amount || it.qty * it.price), 0);
    const discountAmt = sub * num(q.discount) / 100;
    const afterDiscount = sub - discountAmt;
    const taxAmt = afterDiscount * num(q.taxRate) / 100;
    const grand = afterDiscount + taxAmt;
    return `<div class="cf-card">
      <div class="cf-section-title">${icon('file-text', 14)} 报价明细（${items.length} 行）</div>
      <div class="table-wrap"><table class="data-table lite-table quote-items-table">
        <thead><tr><th>产品 / 服务</th><th>规格</th><th style="text-align:right">数量</th><th style="text-align:right">单价（元）</th><th style="text-align:right">金额（元）</th></tr></thead>
        <tbody>${items.map(it => `<tr><td>${UI.esc(it.name || '--')}</td><td class="text-3">${UI.esc(it.spec || '--')}</td>
          <td class="mono" style="text-align:right">${num(it.qty)}</td>
          <td class="mono" style="text-align:right">${money(it.price)}</td>
          <td class="mono" style="text-align:right">${money(it.amount != null ? it.amount : it.qty * it.price)}</td></tr>`).join('')}</tbody>
      </table></div>
      <div class="quote-total-box">
        <div class="quote-total-item"><div class="qt-label">明细小计</div><div class="qt-value">${money(sub)}</div></div>
        <div class="quote-total-item"><div class="qt-label">折扣（${num(q.discount)}%）</div><div class="qt-value">${money(discountAmt)}</div></div>
        <div class="quote-total-item"><div class="qt-label">税额（${num(q.taxRate)}%）</div><div class="qt-value">${money(taxAmt)}</div></div>
        <div class="quote-total-item grand"><div class="qt-label">价税合计</div><div class="qt-value">${money(grand)}</div></div>
      </div>
    </div>`;
  }
  if (tab === 'flow') return flowPanelHTML(q, '该报价单尚未提交审批，可在概览中提交报价审批');
  const opp = q.opportunityId ? Biz.get('opportunities', q.opportunityId) : null;
  const contract = q.contractId ? Biz.get('contracts', q.contractId) : null;
  const customer = Biz.get('customers', q.customerId);
  return `<div class="cf-card"><div class="cf-section-title">${icon('link', 14)} 关联信息</div>
    <div class="detail-list">
      ${[['客户', customer ? UI.esc(customer.name) : '--'], ['商机', opp ? UI.esc(opp.name) : '未关联'], ['商机阶段', opp ? UI.tag(opp.stage, 'blue') : '--'], ['合同', contract ? UI.esc(contract.code + ' · ' + contract.status) : '未生成']].map(([k, v]) => `<div class="detail-row"><span>${k}</span><b>${v}</b></div>`).join('')}
    </div>
    <div class="cf-actions">
      ${customer ? `<button class="btn" data-qdact="goCustomer">查看客户 360</button>` : ''}
      ${opp ? `<button class="btn" data-qdact="goOpp">查看商机</button>` : ''}
      ${contract ? `<button class="btn" data-qdact="goContract">查看合同</button>` : ''}
    </div>
  </div>`;
}

function openQuoteDetail(id, ctx, after) {
  let record = Biz.get('quotes', id);
  if (!record) return;
  let activeTab = 'base';
  const tabs = [
    { key: 'base', label: '报价概览' },
    { key: 'items', label: '报价明细' },
    { key: 'flow', label: '审批流程' },
    { key: 'related', label: '关联信息' }
  ];
  UI.drawer({
    title: `<div class="row-gap">${UI.esc(record.name)}${UI.tag(record.status, STATUS_TONE[record.status])}</div>`,
    width: 780,
    body: `<div class="cf-detail-tabs">${tabs.map((t, i) => `<span class="cf-dtab ${i === 0 ? 'active' : ''}" data-dtab="${t.key}">${t.label}</span>`).join('')}</div><div id="quoteDrawerBody"></div>`,
    onMount(el, close) {
      const body = el.querySelector('#quoteDrawerBody');
      const repaint = () => {
        record = Biz.get('quotes', id) || record;
        body.innerHTML = quoteDetailTab(record, activeTab);
        bind();
        after && after();
      };
      const bind = () => {
        bindFlowPanel(body, record, repaint);
        body.querySelectorAll('[data-qdact]').forEach(btn => btn.addEventListener('click', () => {
          const act = btn.dataset.qdact;
          if (act === 'edit') return openQuoteEditor(record, ctx, null, repaint);
          if (act === 'submit') return submitQuote(record, ctx, repaint);
          if (act === 'toContract') return quoteToContract(record, ctx, repaint);
          if (act === 'delete') return deleteQuote(record, () => { close(); after && after(); });
          if (act === 'export') return exportQuote(record);
          if (act === 'goCustomer') return navigate('/crm/customers?focus=' + record.customerId);
          if (act === 'goOpp') return navigate('/crm/opportunities?focus=' + record.opportunityId);
          if (act === 'goContract') return navigate('/contracts');
        }));
      };
      el.querySelectorAll('[data-dtab]').forEach(tab => tab.addEventListener('click', () => {
        el.querySelectorAll('[data-dtab]').forEach(x => x.classList.remove('active'));
        tab.classList.add('active');
        activeTab = tab.dataset.dtab;
        record = Biz.get('quotes', id) || record;
        body.innerHTML = quoteDetailTab(record, activeTab);
        bind();
      }));
      repaint();
    }
  });
}

function exportQuote(q) {
  const rows = (q.items || []).map(it => ({ 产品服务: it.name, 规格: it.spec, 数量: it.qty, 单价: it.price, 金额: it.amount != null ? it.amount : it.qty * it.price }));
  const csv = Biz.toCSV('quotes', rows.length ? rows : [{ 报价单: q.code, 名称: q.name, 金额: q.amount }]);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = q.code + '_报价明细.csv'; a.click();
  Biz.audit('导出', `导出报价单 ${q.code} 明细`);
  UI.toast('报价明细已导出');
}

function exportAll() {
  const { all } = filteredRows(false);
  const csv = Biz.toCSV('quotes', all);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = '报价管理_' + today() + '.csv'; a.click();
  Biz.audit('导出', `导出报价单 ${all.length} 份`);
  UI.toast(`已导出 ${all.length} 条报价数据`);
}

/* ---------------- 刷新与绑定 ---------------- */
function refreshAll() {
  const root = document.querySelector('.quote-page');
  if (!root) return;
  const stats = root.querySelector('[data-qstats]');
  if (stats) stats.innerHTML = statsHTML();
  const box = root.querySelector('#quoteTable');
  if (box) { box.innerHTML = tableHTML(); bindTable(); }
}
function bindTable() {
  const box = document.querySelector('#quoteTable');
  if (!box) return;
  box.querySelectorAll('[data-quote-row]').forEach(tr => tr.addEventListener('click', (e) => {
    if (e.target.closest('button')) return;
    openQuoteDetail(tr.dataset.quoteRow, window.__quoteCtx, refreshAll);
  }));
  box.querySelectorAll('[data-qact]').forEach(btn => btn.addEventListener('click', (e) => {
    e.stopPropagation();
    const q = Biz.get('quotes', btn.dataset.id);
    if (!q) return;
    if (btn.dataset.qact === 'detail') return openQuoteDetail(q.id, window.__quoteCtx, refreshAll);
    if (btn.dataset.qact === 'submit') return submitQuote(q, window.__quoteCtx, refreshAll);
    if (btn.dataset.qact === 'toContract') return quoteToContract(q, window.__quoteCtx, refreshAll);
  }));
  box.querySelectorAll('.pager .pg').forEach(pg => pg.addEventListener('click', () => {
    if (pg.classList.contains('disabled') || pg.classList.contains('active')) return;
    const p = Number(pg.dataset.page);
    if (p > 0) { state.page = p; refreshAll(); }
  }));
}

export default {
  render(ctx) {
    if (!Biz.can('crm')) {
      return `<div class="page"><div class="empty-state" style="padding:80px 0"><div class="empty-icon">${icon('lock', 30)}</div><div class="empty-title">暂无访问权限</div><div class="empty-desc">当前角色（${UI.esc(Biz.currentUser().role)}）未开通报价管理权限</div></div></div>`;
    }
    window.__quoteCtx = ctx;
    return `<div class="page quote-page">
      <div class="page-head">
        <div><div class="page-title">报价管理</div><div class="page-desc">报价明细 · 折扣税率 · 报价审批 · 一键转合同，连接商机与合同全流程</div></div>
        <div class="spacer"></div>
        <button class="btn" data-qhact="export">${icon('download', 14)} 导出</button>
        <button class="btn btn-primary" data-qhact="create">${icon('plus', 14)} 新建报价</button>
      </div>
      <div class="opp-stats" data-qstats style="grid-template-columns:repeat(6,1fr)">${statsHTML()}</div>
      <div class="card cf-filter-card"><div class="filter-bar">
        <div class="search-box">${icon('search', 14)}<input data-qq placeholder="搜索报价名称 / 单号 / 客户" value="${UI.esc(state.q)}"></div>
        <select class="select" data-qstatus style="width:150px"><option value="">全部状态</option>${STATUSES.map(s => `<option value="${s}" ${state.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
        <button class="btn btn-sm" data-qhact="reset">${icon('refresh-cw', 13)} 重置</button>
      </div></div>
      <div id="quoteTable">${tableHTML()}</div>
    </div>`;
  },

  mount(ctx) {
    if (!Biz.can('crm')) return;
    window.__quoteCtx = ctx;
    bindTable();
    const root = document.querySelector('.quote-page');
    root.querySelectorAll('[data-qhact]').forEach(btn => btn.addEventListener('click', () => {
      const act = btn.dataset.qhact;
      if (act === 'create') return openQuoteEditor(null, ctx, null, refreshAll);
      if (act === 'export') return exportAll();
      if (act === 'reset') {
        state.q = ''; state.status = ''; state.page = 1;
        root.querySelector('[data-qq]').value = '';
        root.querySelector('[data-qstatus]').value = '';
        refreshAll();
      }
    }));
    const q = root.querySelector('[data-qq]');
    if (q) {
      let timer = null;
      q.addEventListener('input', () => {
        clearTimeout(timer);
        timer = setTimeout(() => { state.q = q.value.trim(); state.page = 1; refreshAll(); }, 220);
      });
    }
    root.querySelector('[data-qstatus]')?.addEventListener('change', (e) => { state.status = e.target.value; state.page = 1; refreshAll(); });
    // 深链 / 从商机快速创建
    if (ctx.query && ctx.query.focus) setTimeout(() => openQuoteDetail(ctx.query.focus, ctx, refreshAll), 60);
    if (ctx.query && ctx.query.opportunity) {
      const opp = Biz.get('opportunities', ctx.query.opportunity);
      if (opp) setTimeout(() => openQuoteEditor(null, ctx, opp, refreshAll), 60);
    }
  },

  manualTabs: true
};
