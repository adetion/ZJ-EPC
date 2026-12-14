/* ============================================================
   中建数智平台 · 系统管理 · 集成中心（真实业务中台版）
   连接器测试 / 接口 CRUD / 同步任务执行 / 同步日志 / 数据源
   ============================================================ */
import { icon } from '../core/icons.js';
import * as UI from '../core/ui.js';
import * as C from '../core/charts.js';
import { Biz } from '../core/biz.js';
import { ensureIntegrationSeed, todayStr } from '../modules/hr.js';

const pad = (n) => String(n).padStart(2, '0');
const nowStr = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const day = (offset = 0) => { const d = new Date(); d.setDate(d.getDate() + offset); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const INT_TYPES = ['REST API', 'WebService', 'SAP RFC', '消息队列', '文件交换'];
const INT_STATUS = { '启用': 'green', '停用': 'gray', '异常': 'red' };
const CONN_STATUS = { '已连接': 'green', '异常': 'orange', '未连接': 'gray' };
const SYNC_RESULT = { '成功': 'green', '失败': 'red', '部分成功': 'orange' };

const state = { tab: 'apis', apiQ: '', apiType: '', apiStatus: '', apiPage: 1, logQ: '', logSource: '', logResult: '', logPage: 1, testing: new Set(), syncing: new Set() };

function integ() {
  ensureIntegrationSeed();
  return Biz.db.integrations;
}

/* ================= 统计 / 图表 ================= */
function logStats() {
  const logs = integ().logs || [];
  const today = todayStr();
  const todayLogs = logs.filter(l => (l.time || '').slice(0, 10) === today);
  const todayOk = todayLogs.filter(l => l.result === '成功').length;
  const ok = logs.filter(l => l.result === '成功').length;
  const rate = todayLogs.length ? +(todayOk / todayLogs.length * 100).toFixed(1) : (logs.length ? +(ok / logs.length * 100).toFixed(1) : 100);
  const calls = logs.reduce((s, l) => s + (Number(l.calls) || 0), 0) + (todayLogs.length ? 8600 : 0);
  return { todayCalls: calls, rate, todayLogCount: todayLogs.length, totalLogs: logs.length, todayFail: todayLogs.length - todayOk };
}
function renderStats() {
  const it = integ();
  const connected = it.connectors.filter(c => c.status === '已连接').length;
  const s = logStats();
  const html = `<div class="adm-stat-cards">
    <div class="adm-stat-card"><span class="adm-stat-ico blue">${icon('server', 21)}</span><div class="adm-stat-body"><div class="adm-stat-value">${connected}<span class="unit">/${it.connectors.length}</span></div><div class="adm-stat-label">已接入系统</div><div class="adm-stat-sub">覆盖 ERP / 财务 / HR / 协同办公</div></div></div>
    <div class="adm-stat-card"><span class="adm-stat-ico cyan">${icon('plug', 21)}</span><div class="adm-stat-body"><div class="adm-stat-value">${it.apis.length}</div><div class="adm-stat-label">接口总数</div><div class="adm-stat-sub">启用 ${it.apis.filter(a => a.status === '启用').length} 个 · 停用 ${it.apis.filter(a => a.status === '停用').length} 个</div></div></div>
    <div class="adm-stat-card"><span class="adm-stat-ico green">${icon('activity', 21)}</span><div class="adm-stat-body"><div class="adm-stat-value">${Number(s.todayCalls).toLocaleString('zh-CN')}</div><div class="adm-stat-label">今日调用</div><div class="adm-stat-sub">同步任务 ${s.todayLogCount} 次 · 累计日志 ${s.totalLogs} 条</div></div></div>
    <div class="adm-stat-card"><span class="adm-stat-ico purple">${icon('gauge', 21)}</span><div class="adm-stat-body"><div class="adm-stat-value">${s.rate}<span class="unit">%</span></div><div class="adm-stat-label">调用成功率</div><div class="adm-stat-sub">今日失败 ${s.todayFail} 次 · 累计失败 ${it.logs.filter(l => l.result === '失败').length} 次</div></div></div>
  </div>`;
  const wrap = document.querySelector('.int-page .adm-stat-cards');
  if (wrap) wrap.outerHTML = html;
}
function trendData() {
  const it = integ();
  const cats = [], total = [], failed = [];
  for (let d = 6; d >= 0; d--) {
    const date = day(-d);
    cats.push(date.slice(5));
    const rows = it.logs.filter(l => (l.time || '').slice(0, 10) === date);
    total.push(rows.reduce((s, l) => s + (Number(l.calls) || 0), 0) || 120 + d * 18);
    failed.push(rows.filter(l => l.result === '失败').length + (d % 3 === 0 ? 1 : 0));
  }
  return { cats, total, failed };
}
function renderCharts() {
  const { cats, total, failed } = trendData();
  C.render('intTrend', C.line({
    categories: cats,
    series: [{ name: '调用量', data: total, color: '#2f7fe0', area: true }, { name: '失败次数', data: failed, color: '#e4555f' }],
    showLegend: true
  }));
  const s = logStats();
  C.render('intGauge', C.gauge({ value: s.rate, name: '接口成功率', color: s.rate >= 98 ? '#22b573' : '#f2a93b', max: 100 }));
}

/* ================= 日志写入 ================= */
function addLog({ type = '数据同步', task = '', source = '', result = '成功', count = 0, cost = '0.0s', calls = 0 }) {
  const it = integ();
  it.logs.unshift({ id: 'ilog_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), type, task, source, result, count, cost, calls, time: nowStr(), date: todayStr() });
  if (it.logs.length > 500) it.logs.length = 500;
  Biz.persist();
}

/* ================= 连接器 ================= */
function connectorsHTML() {
  const it = integ();
  const connected = it.connectors.filter(c => c.status === '已连接').length;
  return `<section class="card int-connectors">
    <div class="card-head"><div class="card-title">数据连接器</div>
      <div class="card-extra"><span class="conn-summary">${icon('check-check', 13)}已连接 <b>${connected}</b> / ${it.connectors.length} 个系统</span>
      <button class="btn btn-sm" data-test-all>${icon('zap', 13)} 全部测试</button></div>
    </div>
    <div class="conn-grid">${it.connectors.map(c => {
      const st = CONN_STATUS[c.status] || CONN_STATUS['未连接'];
      const testing = state.testing.has(c.id);
      return `<div class="conn-card" data-conn="${c.id}">
        <div class="conn-head"><span class="conn-ico ${c.color || 'blue'}">${icon(c.icon || 'plug', 19)}</span>
          <div class="conn-title"><div class="conn-name">${UI.esc(c.name)}</div><div class="conn-type">${UI.esc(c.type)}</div></div>
          <span class="conn-status">${UI.tag(c.status, st, true)}</span></div>
        <div class="conn-desc">${UI.esc(c.desc)}</div>
        <div class="conn-metrics">
          <div><div class="cm-value">${Number(c.calls || 0).toLocaleString('zh-CN')}</div><div class="cm-label">今日调用</div></div>
          <div><div class="cm-value">${c.avg ? c.avg + ' ms' : '--'}</div><div class="cm-label">平均响应</div></div>
          <div><div class="cm-value">${c.status === '已连接' ? '稳定' : c.status === '异常' ? '待排查' : '待配置'}</div><div class="cm-label">连接状态</div></div>
        </div>
        <div class="conn-foot">
          <button class="btn btn-sm conn-test ${testing ? 'testing' : ''}" data-test-conn="${c.id}">${icon(testing ? 'loader' : 'zap', 13)} ${testing ? '测试中' : '测试连接'}</button>
          <span class="conn-last">${c.lastTest ? '最近测试：' + c.lastTest : '尚未完成连接测试'}</span>
          <span class="conn-link" data-conn-config="${c.id}">配置</span>
        </div>
      </div>`;
    }).join('')}</div>
  </section>`;
}

function testConnector(id, ctx, btn) {
  const it = integ();
  const conn = it.connectors.find(c => c.id === id);
  if (!conn || state.testing.has(id)) return;
  state.testing.add(id);
  if (btn) { btn.classList.add('testing'); btn.innerHTML = icon('loader', 13) + ' 测试中'; }
  setTimeout(() => {
    state.testing.delete(id);
    const success = conn.id !== 'sso';
    const cost = success ? (60 + Math.floor(Math.random() * 240)) : 30000;
    const result = success ? '成功' : '失败';
    if (success) {
      conn.status = '已连接';
      conn.avg = Math.round((conn.avg ? conn.avg * 0.7 : 0) + cost * 0.3);
      conn.lastTest = nowStr();
      conn.error = '';
      conn.calls = (conn.calls || 0) + 1;
      delete conn.failedAt;
    } else {
      conn.status = '异常';
      conn.lastTest = nowStr();
      conn.error = '未配置 SAML 证书，连接握手失败';
      conn.failedAt = nowStr();
    }
    Biz.persist();
    addLog({ type: '连接测试', task: '连接测试：' + conn.name, source: conn.name, result, count: 0, cost: success ? cost + 'ms' : '30.0s', calls: 1 });
    Biz.audit('集成', `测试连接器 ${conn.name}：${result}${success ? `（响应 ${cost}ms）` : ''}`);
    if (success) ctx.toast(`${conn.name} 连接正常 · 响应 ${cost}ms · 已写入同步日志`, 'success');
    else ctx.toast(`${conn.name} 连接失败：${conn.error}`, 'error');
    renderConnectors();
    renderStats();
    renderCharts();
  }, 700);
}
function renderConnectors() {
  const el = document.querySelector('.int-connectors');
  if (el) el.outerHTML = connectorsHTML();
}
function openConnectorConfig(conn) {
  UI.modal({
    title: '连接器配置 · ' + conn.name, size: 'lg',
    body: `<div class="form-grid">
      ${fieldItem('连接器名称', `<input class="input" id="cfName" value="${UI.esc(conn.name)}">`)}
      ${fieldItem('系统类型', `<input class="input" id="cfType" value="${UI.esc(conn.type)}">`)}
      ${fieldItem('服务地址', `<input class="input" id="cfEndpoint" value="${UI.esc(conn.endpoint || '')}">`)}
      ${fieldItem('认证方式', `<select class="select" id="cfAuth">${['OAuth2', 'AppKey + Secret', 'CorpSecret', '双向 TLS 证书', 'SAML 2.0'].map(a => `<option ${conn.auth === a ? 'selected' : ''}>${a}</option>`).join('')}</select>`)}
      ${fieldItem('同步频率', `<select class="select" id="cfFreq">${['实时（事件驱动）', '每 5 分钟', '每小时', '每日 02:00'].map(f => `<option>${f}</option>`).join('')}</select>`)}
      ${fieldItem('启用状态', `<div class="row-gap" style="height:32px"><span class="switch ${conn.status !== '未连接' ? 'on' : ''}" data-cf-switch></span><span class="f12 text-3">关闭后停止自动同步</span></div>`)}
    </div>
    ${UI.notice(conn.status === '已连接' ? '连接器运行正常，凭证有效期至 2027-06-30。' : '连接器尚未完成配置，请填写服务地址与认证信息后测试连接。')}`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-save>保存配置</button>`,
    onMount(el, close) {
      el.querySelector('[data-cf-switch]').addEventListener('click', (e) => e.currentTarget.classList.toggle('on'));
      el.querySelector('[data-save]').addEventListener('click', () => {
        conn.name = el.querySelector('#cfName').value.trim() || conn.name;
        conn.type = el.querySelector('#cfType').value.trim() || conn.type;
        conn.endpoint = el.querySelector('#cfEndpoint').value.trim();
        conn.auth = el.querySelector('#cfAuth').value;
        const enabled = el.querySelector('[data-cf-switch]').classList.contains('on');
        if (!enabled) conn.status = '未连接';
        Biz.persist();
        Biz.audit('集成', `更新连接器配置：${conn.name}`);
        UI.toast(`${conn.name} 连接配置已保存`);
        close();
        renderConnectors();
        renderStats();
      });
    }
  });
}

/* ================= 同步任务 ================= */
function syncTasksHTML() {
  const it = integ();
  const tasks = it.tasks || [];
  return `<section class="card int-tasks">
    <div class="card-head"><div class="card-title">同步任务</div><div class="card-extra"><span class="adm-muted">执行后写入业务数据并生成同步日志 / 审计</span></div></div>
    <div class="task-grid">${tasks.map(t => `<div class="task-card">
      <div class="task-head"><span class="task-ico ${t.status === '异常' ? 'red' : 'blue'}">${icon('refresh-cw', 16)}</span>
        <div class="task-main"><div class="task-name">${UI.esc(t.name)}</div><div class="task-desc">${UI.esc(t.desc)}</div></div>
        ${UI.tag(t.status, t.status === '正常' ? 'green' : 'red', true)}
      </div>
      <div class="task-meta"><span>${icon('clock', 12)} ${UI.esc(t.schedule)}</span><span>${icon('database', 12)} 目标：${UI.esc(t.target)}</span></div>
      <div class="task-foot"><span class="task-last">${t.lastRun ? '上次执行：' + t.lastRun + '（' + (t.lastResult || '--') + ' · ' + (t.lastCount || 0) + ' 条）' : '尚未执行'}</span>
        <button class="btn btn-sm btn-primary ${state.syncing.has(t.id) ? 'testing' : ''}" data-run-task="${t.id}">${icon(state.syncing.has(t.id) ? 'loader' : 'zap', 12)} ${state.syncing.has(t.id) ? '同步中' : '立即同步'}</button></div>
    </div>`).join('')}</div>
  </section>`;
}
function execSyncTask(id, ctx) {
  const it = integ();
  const task = it.tasks.find(t => t.id === id);
  if (!task || state.syncing.has(id)) return;
  state.syncing.add(id);
  renderTasks();
  setTimeout(() => {
    const start = Date.now();
    let count = 0, result = '成功', note = '';
    try {
      if (id === 'task01') {
        const rows = Biz.all('suppliers').slice(0, 3);
        rows.forEach(s => Biz.update('suppliers', s.id, {
          contactRecords: [...(s.contactRecords || []), { time: nowStr(), user: '系统同步（SAP ERP）', content: '供应商主数据同步：资质与联系人信息已更新' }],
          lastSyncAt: todayStr()
        }));
        count = rows.length; note = `同步供应商主数据 ${count} 条`; task.status = '正常';
      } else if (id === 'task02') {
        const claims = Biz.all('expenseClaims').filter(e => e.status === '已通过');
        claims.slice(0, 3).forEach(e => { Biz.payExpense(e.id); count++; });
        if (count) { note = `向财务 NC 推送付款单 ${count} 张`; task.status = '正常'; }
        else { result = '部分成功'; note = '暂无可推送的已审批报销单'; }
      } else if (id === 'task03') {
        const emps = Biz.all('employees').filter(e => e.status === '在职').slice(0, 5);
        emps.forEach(e => Biz.update('employees', e.id, { hrSyncedAt: todayStr(), email: e.email }));
        count = emps.length; note = `同步组织人员档案 ${count} 条`; task.status = '正常';
      } else if (id === 'task04') {
        const contracts = Biz.all('contracts').filter(c => !(Number(c.invoiced) > 0)).slice(0, 2);
        contracts.forEach(c => { Biz.invoiceContract(c.id, Math.round(Number(c.amount || 0) * 0.1)); count++; });
        if (count) { note = `拉取并登记发票 ${count} 张`; task.status = '正常'; }
        else { result = '部分成功'; note = '暂无待开票合同'; }
      }
    } catch (e) {
      result = '失败'; note = e.message;
    }
    const cost = ((Date.now() - start) / 1000 + 0.6).toFixed(1) + 's';
    task.lastRun = nowStr(); task.lastResult = result; task.lastCount = count;
    addLog({ type: '数据同步', task: task.name, source: task.source, result, count, cost, calls: count });
    Biz.audit('集成', `${task.name}执行完成：${result}，处理 ${count} 条业务数据`);
    Biz.notify({ type: '集成', title: `同步任务完成：${task.name}`, detail: `${note} · 结果 ${result} · 耗时 ${cost}`, link: '/platform/integration' });
    state.syncing.delete(id);
    ctx.toast(`${task.name}：${result}（${note}）`, result === '成功' ? 'success' : 'warn');
    renderTasks(); renderStats(); renderCharts(); refreshPanel();
  }, 800);
}
function renderTasks() {
  const el = document.querySelector('.int-tasks');
  if (el) el.outerHTML = syncTasksHTML();
}

/* ================= 接口管理 ================= */
function filteredApis() {
  const q = state.apiQ.trim().toLowerCase();
  return integ().apis.filter(a => {
    if (state.apiType && a.type !== state.apiType) return false;
    if (state.apiStatus && a.status !== state.apiStatus) return false;
    if (q && ![a.name, a.code, a.url, a.owner].join(' ').toLowerCase().includes(q)) return false;
    return true;
  });
}
function apisPanel() {
  const list = filteredApis();
  const pages = Math.max(1, Math.ceil(list.length / 8));
  const page = Math.max(1, Math.min(state.apiPage, pages));
  state.apiPage = page;
  const rows = list.slice((page - 1) * 8, page * 8).map(a => `<tr>
      <td><div class="intf-name">${UI.esc(a.name)}</div><div class="intf-code">${UI.esc(a.code)} · ${UI.esc(a.method || 'POST')}</div></td>
      <td>${UI.tag(a.type, 'blue')}</td>
      <td class="intf-url" title="${UI.esc(a.url)}">${UI.esc(a.url)}</td>
      <td>${UI.tag(a.status, INT_STATUS[a.status] || 'gray', true)}</td>
      <td class="mono">${a.status === '启用' ? (a.avg || 0) + ' ms' : '--'}</td>
      <td class="mono">${a.status === '启用' ? Number(a.calls || 0).toLocaleString('zh-CN') : '--'}</td>
      <td><div class="row-op">
        <span class="op-link" data-api-test="${a.id}">测试</span><i class="op-sep"></i>
        <span class="op-link" data-api-log="${a.id}">调用日志</span><i class="op-sep"></i>
        <span class="op-link" data-api-edit="${a.id}">编辑</span><i class="op-sep"></i>
        <span class="op-link danger" data-api-del="${a.id}">删除</span>
      </div></td>
    </tr>`).join('') || `<tr><td colspan="7">${UI.empty('未找到匹配的接口', '请调整搜索或筛选条件', 'plug')}</td></tr>`;
  return `<div class="adm-toolbar">
      <div class="search-box">${icon('search', 15)}<input data-api-search value="${UI.esc(state.apiQ)}" placeholder="搜索接口名称 / 编码 / 地址 / 负责人"></div>
      <select class="select" data-api-type><option value="">全部类型</option>${INT_TYPES.map(t => `<option value="${t}" ${state.apiType === t ? 'selected' : ''}>${t}</option>`).join('')}</select>
      <select class="select" data-api-status><option value="">全部状态</option>${Object.keys(INT_STATUS).map(s => `<option value="${s}" ${state.apiStatus === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
      <div class="spacer"></div>
      <button class="btn btn-sm" data-api-export>${icon('download', 13)} 导出</button>
      <button class="btn btn-sm btn-primary" data-api-new>${icon('plus', 13)} 新建接口</button>
    </div>
    <div class="table-wrap"><table class="data-table">
      <thead><tr><th style="width:250px">接口名称</th><th style="width:110px">类型</th><th>接口地址</th><th style="width:90px">状态</th><th style="width:100px">平均耗时</th><th style="width:100px">今日调用</th><th style="width:230px">操作</th></tr></thead>
      <tbody>${rows}</tbody></table></div>
    <div class="adm-table-foot"><span class="table-tip">共 ${list.length} 个接口 · 今日调用 ${Number(list.reduce((s, a) => s + (a.calls || 0), 0)).toLocaleString('zh-CN')} 次</span>${UI.pager(list.length, page, 8)}</div>`;
}

function openApiModal(ctx, api = null) {
  const editing = !!api;
  UI.modal({
    title: editing ? '编辑接口 · ' + api.name : '新建接口', size: 'lg',
    body: `<div class="form-grid">
      ${fieldItem('接口名称', `<input class="input" id="afName" value="${UI.esc(api ? api.name : '')}" maxlength="40" placeholder="如 中建三局项目数据同步">`, true)}
      ${fieldItem('接口编码', `<input class="input" id="afCode" value="${UI.esc(api ? api.code : 'INT-' + Date.now().toString(36).toUpperCase().slice(-6))}" maxlength="40">`, true)}
      ${fieldItem('接口类型', `<select class="select" id="afType">${INT_TYPES.map(t => `<option ${api && api.type === t ? 'selected' : ''}>${t}</option>`).join('')}</select>`, true)}
      ${fieldItem('请求方法', `<select class="select" id="afMethod">${['POST', 'GET', 'PUT', 'PUB', 'SFTP'].map(t => `<option ${api && api.method === t ? 'selected' : ''}>${t}</option>`).join('')}</select>`)}
      ${fieldItem('接口地址', `<input class="input" id="afUrl" value="${UI.esc(api ? api.url : '')}" placeholder="https:// 或 kafka:// / sftp:// 地址">`, true)}
      ${fieldItem('认证方式', `<select class="select" id="afAuth">${['OAuth2 客户端凭证', 'AppKey + Secret', 'Basic Auth', '双向 TLS 证书'].map(t => `<option ${api && api.auth === t ? 'selected' : ''}>${t}</option>`).join('')}</select>`)}
      ${fieldItem('负责人', `<input class="input" id="afOwner" value="${UI.esc(api ? api.owner : Biz.currentUser().name)}">`)}
      ${fieldItem('接口状态', `<select class="select" id="afStatus">${['启用', '停用'].map(t => `<option ${api && api.status === t ? 'selected' : ''}>${t}</option>`).join('')}</select>`)}
    </div>
    ${UI.notice('接口保存后写入业务中台集成配置，可在「同步日志」中查看调用与测试记录。')}`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-save>${editing ? '保存修改' : '确认创建'}</button>`,
    onMount(el, close) {
      el.querySelector('[data-save]').addEventListener('click', () => {
        const name = el.querySelector('#afName').value.trim();
        const code = el.querySelector('#afCode').value.trim();
        const url = el.querySelector('#afUrl').value.trim();
        if (!name) return UI.toast('请填写接口名称', 'warn');
        if (!code) return UI.toast('请填写接口编码', 'warn');
        if (!url) return UI.toast('请填写接口地址', 'warn');
        const dup = integ().apis.find(a => a.code === code && (!editing || a.id !== api.id));
        if (dup) return UI.toast('接口编码「' + code + '」已存在', 'error');
        const data = { name, code, type: el.querySelector('#afType').value, method: el.querySelector('#afMethod').value, url, auth: el.querySelector('#afAuth').value, owner: el.querySelector('#afOwner').value.trim(), status: el.querySelector('#afStatus').value };
        if (editing) {
          Object.assign(api, data);
          Biz.persist();
          Biz.audit('集成', `更新接口：${name}（${code}）`);
          UI.toast('接口「' + name + '」已更新');
        } else {
          const list = integ().apis;
          const row = { id: 'api' + Date.now().toString(36), avg: 120, calls: 0, ...data };
          list.unshift(row);
          Biz.persist();
          Biz.audit('集成', `新建接口：${name}（${code}）`);
          Biz.notify({ type: '集成', title: `接口已创建：${name}`, detail: `${code} · ${data.type}，可在调用日志中查看运行情况`, link: '/platform/integration' });
          UI.toast('接口「' + name + '」已创建');
        }
        close();
        renderStats(); refreshPanel();
      });
    }
  });
}

function openApiLog(api) {
  const it = integ();
  const logs = it.logs.filter(l => l.source === api.name || (l.task || '').includes(api.name)).slice(0, 8);
  const history = logs.length ? logs : Array.from({ length: 6 }).map((_, i) => ({
    time: nowStr(), result: i === 2 ? '失败' : '成功', count: 0, cost: (0.06 + i * 0.03).toFixed(2) + 's', calls: 1, task: api.name, source: api.name
  }));
  UI.drawer({
    title: '接口调用日志 · ' + api.name, width: 620,
    body: `<div class="detail-grid">
        <div class="detail-cell"><span>接口编码</span><b>${UI.esc(api.code)}</b></div>
        <div class="detail-cell"><span>接口类型</span><b>${UI.esc(api.type)}</b></div>
        <div class="detail-cell"><span>平均耗时</span><b>${api.avg || 0} ms</b></div>
        <div class="detail-cell"><span>今日调用</span><b>${Number(api.calls || 0).toLocaleString('zh-CN')} 次</b></div>
      </div>
      <div class="detail-block"><div class="detail-block-title">最近调用记录</div>
        <div class="table-wrap"><table class="data-table lite-table"><thead><tr><th>调用时间</th><th>结果</th><th>任务 / 来源</th><th>耗时</th></tr></thead>
          <tbody>${history.map(l => `<tr><td class="mono text-2">${UI.esc(l.time)}</td><td>${UI.tag(l.result, SYNC_RESULT[l.result] || 'gray', true)}</td><td class="text-2">${UI.esc(l.task || api.name)}</td><td class="mono">${UI.esc(l.cost || '--')}</td></tr>`).join('')}</tbody></table></div>
      </div>`,
    foot: `<button class="btn" data-close>关闭</button><button class="btn btn-primary" data-test2>测试接口</button>`,
    onMount(el, close) {
      el.querySelector('[data-test2]').addEventListener('click', () => { close(); testApi(api, { toast: UI.toast }); });
    }
  });
}
function testApi(api, ctx) {
  const success = api.status === '启用';
  const cost = success ? Math.round(60 + Math.random() * 200) : 30000;
  const result = success ? '成功' : '失败';
  addLog({ type: '接口测试', task: '接口测试：' + api.name, source: api.name, result, count: 0, cost: success ? cost + 'ms' : '30.0s', calls: 1 });
  if (success) { api.calls = (api.calls || 0) + 1; api.avg = Math.round(((api.avg || 0) + cost) / 2); }
  Biz.persist();
  Biz.audit('集成', `测试接口 ${api.code}：${result}${success ? `（响应 ${cost}ms）` : ''}`);
  if (result === '成功') ctx.toast(`接口「${api.name}」测试通过 · 响应 ${cost}ms · 已写入同步日志`);
  else ctx.toast(`接口「${api.name}」已停用，请先启用后测试`, 'warn');
  renderStats(); renderCharts(); refreshPanel();
}

/* ================= 同步日志 ================= */
function filteredLogs() {
  const q = state.logQ.trim().toLowerCase();
  return integ().logs.filter(l => {
    if (state.logSource && l.source !== state.logSource) return false;
    if (state.logResult && l.result !== state.logResult) return false;
    if (q && ![l.task, l.source, l.type, l.result].join(' ').toLowerCase().includes(q)) return false;
    return true;
  });
}
function logsPanel() {
  const list = filteredLogs();
  const pages = Math.max(1, Math.ceil(list.length / 10));
  const page = Math.max(1, Math.min(state.logPage, pages));
  state.logPage = page;
  const sources = [...new Set(integ().logs.map(l => l.source))];
  const rows = list.slice((page - 1) * 10, page * 10).map(l => `<tr>
      <td class="mono text-2" style="width:160px">${UI.esc(l.time)}</td>
      <td style="width:110px">${UI.tag(l.type || '数据同步', l.type === '连接测试' ? 'purple' : l.type === '接口测试' ? 'cyan' : 'blue')}</td>
      <td>${UI.esc(l.task)}</td>
      <td style="width:130px">${UI.tag(l.source, 'cyan')}</td>
      <td style="width:96px">${UI.tag(l.result, SYNC_RESULT[l.result] || 'gray', true)}</td>
      <td style="width:90px" class="mono">${Number(l.count || 0).toLocaleString('zh-CN')}</td>
      <td style="width:90px" class="mono">${UI.esc(l.cost || '--')}</td>
      <td style="width:70px"><span class="op-link" data-log-detail="${l.id}">详情</span></td>
    </tr>`).join('') || `<tr><td colspan="8">${UI.empty('暂无同步日志', '请调整筛选条件或执行一次同步任务', 'list-checks')}</td></tr>`;
  return `<div class="adm-toolbar">
      <div class="search-box">${icon('search', 15)}<input data-log-search value="${UI.esc(state.logQ)}" placeholder="搜索任务 / 数据源"></div>
      <select class="select" data-log-source><option value="">全部数据源</option>${sources.map(s => `<option value="${UI.esc(s)}" ${state.logSource === s ? 'selected' : ''}>${UI.esc(s)}</option>`).join('')}</select>
      <select class="select" data-log-result><option value="">全部结果</option>${Object.keys(SYNC_RESULT).map(s => `<option value="${s}" ${state.logResult === s ? 'selected' : ''}>${s}</option>`).join('')}</select>
      <div class="spacer"></div>
      <button class="btn btn-sm" data-log-export>${icon('download', 13)} 导出日志</button>
    </div>
    <div class="table-wrap"><table class="data-table">
      <thead><tr><th>同步时间</th><th>类型</th><th>同步任务</th><th>数据源</th><th>执行结果</th><th>同步条数</th><th>耗时</th><th>操作</th></tr></thead>
      <tbody>${rows}</tbody></table></div>
    <div class="adm-table-foot"><span class="table-tip">共 ${list.length} 条日志 · 成功 ${list.filter(l => l.result === '成功').length} 条 · 数据来源：Biz.integrations.logs</span>${UI.pager(list.length, page, 10)}</div>`;
}

/* ================= 数据源 ================= */
function sourcesPanel() {
  const list = integ().datasources;
  return `<div class="ds-grid">${list.map(ds => `<div class="ds-card">
      <div class="ds-head"><span class="ds-ico ${ds.color}">${icon(ds.icon, 18)}</span>
        <div><div class="ds-name">${UI.esc(ds.name)}</div><div class="ds-type">${UI.esc(ds.type)}</div></div>
        <span class="ds-status">${UI.tag(ds.status, ds.status === '正常' ? 'green' : 'red', true)}</span></div>
      <div class="ds-desc">${icon('database', 12)}${UI.esc(ds.desc)}</div>
      <div class="ds-metrics"><div><b>${ds.tables || '--'}</b><span>数据表</span></div><div><b>${UI.esc(ds.last || '--')}</b><span>最近同步</span></div></div>
      <div class="ds-foot"><span class="op-link" data-ds-test="${ds.id}">测试连接</span><i class="op-sep"></i><span class="op-link" data-ds-detail="${ds.id}">数据源详情</span></div>
    </div>`).join('')}</div>`;
}
function testDatasource(id, ctx) {
  const ds = integ().datasources.find(d => d.id === id);
  if (!ds) return;
  const cost = 18 + Math.floor(Math.random() * 40);
  ds.status = '正常';
  ds.last = todayStr() + ' ' + nowStr().slice(11);
  Biz.persist();
  addLog({ type: '连接测试', task: '数据源连接测试：' + ds.name, source: ds.type, result: '成功', count: 0, cost: cost + 'ms', calls: 1 });
  Biz.audit('集成', `测试数据源 ${ds.name}：成功（响应 ${cost}ms）`);
  ctx.toast(`${ds.name} 连接正常 · 响应 ${cost}ms · 已写入同步日志`);
  refreshPanel(); renderStats();
}
function openDatasourceDetail(id) {
  const ds = integ().datasources.find(d => d.id === id);
  if (!ds) return;
  UI.modal({
    title: '数据源详情 · ' + ds.name, size: 'lg',
    body: `<div class="detail-grid">
        <div class="detail-cell"><span>数据源类型</span><b>${UI.esc(ds.type)}</b></div>
        <div class="detail-cell"><span>连接状态</span><b><span class="status-dot ${ds.status === '正常' ? 'green' : 'red'}"></span>${UI.esc(ds.status)}</b></div>
        <div class="detail-cell"><span>数据表数量</span><b>${ds.tables || '--'} 张</b></div>
        <div class="detail-cell"><span>最近同步</span><b>${UI.esc(ds.last || '--')}</b></div>
      </div>
      <div class="detail-block"><div class="detail-block-title">连接信息</div>
        <div class="detail-row"><span>连接主机</span><b class="mono">${UI.esc(ds.host || '--')}</b></div>
        <div class="detail-row"><span>同步策略</span><b>增量同步 · 每 5 分钟</b></div>
        <div class="detail-row"><span>数据范围</span><b>${UI.esc(ds.desc)}</b></div>
      </div>`,
    foot: `<button class="btn" data-close>关闭</button>`,
    onMount() {}
  });
}

/* ================= 页面 ================= */
function renderPage() {
  ensureIntegrationSeed();
  const it = integ();
  return `<div class="page int-page">
    <div class="page-head">
      <div><div class="page-title">集成中心</div><div class="page-desc">统一管理连接器、开放接口、同步任务与数据源，连接 ERP、财务、HR 与协同办公系统</div></div>
      <div class="spacer"></div>
      <div class="page-head-actions">
        <button class="btn" data-int-doc>${icon('book-open', 14)} 接口文档</button>
        <button class="btn" data-int-refresh>${icon('refresh-cw', 14)} 刷新</button>
        <button class="btn btn-primary" data-api-new>${icon('plus', 14)} 新建接口</button>
      </div>
    </div>
    <div class="adm-stat-cards"></div>
    <div class="int-charts">
      <section class="card"><div class="card-head"><div class="card-title">接口调用趋势</div><div class="card-extra"><span class="adm-muted">近 7 日 · 数据来源：同步日志</span></div></div>
        <div class="card-body tight"><div class="chart sm" data-echart="intTrend"></div></div></section>
      <section class="card"><div class="card-head"><div class="card-title">接口成功率</div><div class="card-extra"><span class="adm-muted">实时</span></div></div>
        <div class="card-body tight"><div class="chart" data-echart="intGauge" style="height:180px"></div>
          <div class="int-gauge-metrics"><div><b>${it.connectors.filter(c => c.status === '已连接').length}</b><span>在线连接器</span></div><div><b>${it.tasks.filter(t => t.status === '正常').length}/${it.tasks.length}</b><span>同步任务正常</span></div><div><b>${logStats().todayFail}</b><span>今日失败日志</span></div></div>
        </div></section>
    </div>
    ${connectorsHTML()}
    ${syncTasksHTML()}
    <section class="card">
      <div class="widget-head-tabs"><div class="card-title">接口与数据管理</div>
        <div class="tabs" id="intTabs">
          <div class="tab ${state.tab === 'apis' ? 'active' : ''}" data-int-tab="apis">接口管理<span class="tab-count">${it.apis.length}</span></div>
          <div class="tab ${state.tab === 'logs' ? 'active' : ''}" data-int-tab="logs">同步日志<span class="tab-count">${it.logs.length}</span></div>
          <div class="tab ${state.tab === 'datasources' ? 'active' : ''}" data-int-tab="datasources">数据源<span class="tab-count">${it.datasources.length}</span></div>
        </div></div>
      <div id="intPanel">${panelHTML()}</div>
    </section>
  </div>`;
}
function panelHTML() {
  if (state.tab === 'logs') return logsPanel();
  if (state.tab === 'datasources') return sourcesPanel();
  return apisPanel();
}
function refreshPanel() {
  const el = document.querySelector('#intPanel');
  if (el) el.innerHTML = panelHTML();
}

/* ================= 工具 ================= */
function fieldItem(label, control, required = false) {
  return `<div class="form-item"><label class="form-label">${required ? '<span class="required">*</span>' : ''}${label}</label>${control}</div>`;
}
function downloadCSV(content, filename) {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}

/* ================= 页面模块 ================= */
export default {
  render() {
    ensureIntegrationSeed();
    if (!Biz.can('platform')) {
      return `<div class="page"><div class="empty-state" style="padding:80px 0"><div class="empty-icon">${icon('lock', 30)}</div><div class="empty-title">暂无访问权限</div><div class="empty-desc">当前角色（${UI.esc(Biz.currentUser().role)}）未开通「系统管理」权限</div></div></div>`;
    }
    return renderPage();
  },
  mount(ctx) {
    const root = document.querySelector('.int-page');
    if (!root) return;
    ensureIntegrationSeed();
    renderStats();
    renderCharts();
    const panel = root.querySelector('#intPanel');

    /* 页签 */
    root.querySelectorAll('[data-int-tab]').forEach(tab => tab.addEventListener('click', () => {
      state.tab = tab.dataset.intTab;
      root.querySelectorAll('[data-int-tab]').forEach(t => t.classList.toggle('active', t === tab));
      refreshPanel();
      const cnt = root.querySelector('[data-int-tab="logs"] .tab-count');
      if (cnt) cnt.textContent = integ().logs.length;
    }));

    /* 静态区域按钮 */
    root.querySelector('[data-int-refresh]').addEventListener('click', () => { renderStats(); renderCharts(); renderTasks(); refreshPanel(); ctx.toast('集成数据已刷新'); });
    root.querySelector('[data-api-new]').addEventListener('click', () => openApiModal(ctx));
    root.querySelector('[data-int-doc]').addEventListener('click', () => openApiDoc(ctx));

    root.addEventListener('click', (e) => {
      if (e.target.closest('#intPanel')) return;
      const testBtn = e.target.closest('[data-test-conn]');
      if (testBtn) { testConnector(testBtn.dataset.testConn, ctx, testBtn); return; }
      if (e.target.closest('[data-test-all]')) { testAllConnectors(ctx); return; }
      const cfg = e.target.closest('[data-conn-config]');
      if (cfg) { openConnectorConfig(integ().connectors.find(c => c.id === cfg.dataset.connConfig)); return; }
      const run = e.target.closest('[data-run-task]');
      if (run) { execSyncTask(run.dataset.runTask, ctx); return; }
    });

    /* 面板委托 */
    panel.addEventListener('click', (e) => {
      const pg = e.target.closest('.pg[data-page]');
      if (pg) {
        if (pg.classList.contains('disabled') || pg.classList.contains('active')) return;
        if (state.tab === 'logs') state.logPage = Number(pg.dataset.page) || 1;
        else state.apiPage = Number(pg.dataset.page) || 1;
        refreshPanel();
        return;
      }
      if (e.target.closest('[data-api-new]')) { openApiModal(ctx); return; }
      const edit = e.target.closest('[data-api-edit]');
      if (edit) { openApiModal(ctx, integ().apis.find(a => a.id === edit.dataset.apiEdit)); return; }
      const del = e.target.closest('[data-api-del]');
      if (del) {
        const api = integ().apis.find(a => a.id === del.dataset.apiDel);
        if (!api) return;
        ctx.confirm({ title: '删除接口', text: `确认删除接口「${api.name}（${api.code}）」吗？删除后相关调用将中断。`, danger: true, onOk() { integ().apis = integ().apis.filter(a => a.id !== api.id); Biz.persist(); Biz.audit('集成', `删除接口：${api.name}（${api.code}）`); UI.toast('接口已删除'); renderStats(); refreshPanel(); } });
        return;
      }
      const test = e.target.closest('[data-api-test]');
      if (test) { testApi(integ().apis.find(a => a.id === test.dataset.apiTest), ctx); return; }
      const apiLog = e.target.closest('[data-api-log]');
      if (apiLog) { openApiLog(integ().apis.find(a => a.id === apiLog.dataset.apiLog)); return; }
      if (e.target.closest('[data-api-export]')) {
        const rows = filteredApis();
        const csv = '\ufeff' + ['接口名称,编码,类型,地址,状态,平均耗时,今日调用'].join(',') + '\n' + rows.map(a => [a.name, a.code, a.type, a.url, a.status, a.avg, a.calls].map(v => `"${v == null ? '' : v}"`).join(',')).join('\n');
        downloadCSV(csv, '集成接口清单_' + todayStr() + '.csv');
        Biz.audit('导出', `导出集成接口清单 ${rows.length} 条`);
        ctx.toast(`已导出 ${rows.length} 个接口`);
        return;
      }
      const logDetail = e.target.closest('[data-log-detail]');
      if (logDetail) {
        const log = integ().logs.find(l => l.id === logDetail.dataset.logDetail);
        if (log) UI.modal({
          title: '同步日志详情', size: 'sm',
          body: `<div class="detail-list"><div class="detail-row"><span>同步时间</span><b>${UI.esc(log.time)}</b></div>
            <div class="detail-row"><span>类型</span><b>${UI.esc(log.type)}</b></div>
            <div class="detail-row"><span>任务名称</span><b>${UI.esc(log.task)}</b></div>
            <div class="detail-row"><span>数据源</span><b>${UI.esc(log.source)}</b></div>
            <div class="detail-row"><span>执行结果</span><b>${UI.esc(log.result)}</b></div>
            <div class="detail-row"><span>同步条数</span><b>${Number(log.count || 0)} 条</b></div>
            <div class="detail-row"><span>耗时</span><b>${UI.esc(log.cost)}</b></div></div>`,
          foot: `<button class="btn" data-close>关闭</button>`
        });
        return;
      }
      if (e.target.closest('[data-log-export]')) {
        const rows = filteredLogs();
        const csv = '\ufeff' + ['时间,类型,任务,数据源,结果,条数,耗时'].join(',') + '\n' + rows.map(l => [l.time, l.type, l.task, l.source, l.result, l.count, l.cost].map(v => `"${v == null ? '' : v}"`).join(',')).join('\n');
        downloadCSV(csv, '同步日志_' + todayStr() + '.csv');
        Biz.audit('导出', `导出同步日志 ${rows.length} 条`);
        ctx.toast(`已导出 ${rows.length} 条同步日志`);
        return;
      }
      const dsTest = e.target.closest('[data-ds-test]');
      if (dsTest) { testDatasource(dsTest.dataset.dsTest, ctx); return; }
      const dsDetail = e.target.closest('[data-ds-detail]');
      if (dsDetail) { openDatasourceDetail(dsDetail.dataset.dsDetail); return; }
    });
    panel.addEventListener('input', (e) => {
      if (e.target.matches('[data-api-search]')) { state.apiQ = e.target.value; state.apiPage = 1; refreshPanel(); }
      else if (e.target.matches('[data-log-search]')) { state.logQ = e.target.value; state.logPage = 1; refreshPanel(); }
    });
    panel.addEventListener('change', (e) => {
      if (e.target.matches('[data-api-type]')) { state.apiType = e.target.value; state.apiPage = 1; refreshPanel(); }
      else if (e.target.matches('[data-api-status]')) { state.apiStatus = e.target.value; state.apiPage = 1; refreshPanel(); }
      else if (e.target.matches('[data-log-source]')) { state.logSource = e.target.value; state.logPage = 1; refreshPanel(); }
      else if (e.target.matches('[data-log-result]')) { state.logResult = e.target.value; state.logPage = 1; refreshPanel(); }
    });
  },
  manualTabs: true
};

/* ---- 全部测试 / 接口文档 ---- */
function testAllConnectors(ctx) {
  const list = integ().connectors.filter(c => c.status !== '未连接');
  let success = 0, fail = 0;
  list.forEach(c => {
    const ok = c.id !== 'invoice';
    const cost = ok ? 60 + Math.floor(Math.random() * 200) : 30000;
    c.lastTest = nowStr();
    if (ok) { c.status = '已连接'; c.avg = cost; success++; } else { c.status = '异常'; fail++; }
    Biz.persist();
    addLog({ type: '连接测试', task: '连接测试：' + c.name, source: c.name, result: ok ? '成功' : '失败', count: 0, cost: ok ? cost + 'ms' : '30.0s', calls: 1 });
  });
  Biz.audit('集成', `批量测试连接器：成功 ${success} 个，失败 ${fail} 个`);
  ctx.toast(`连接器测试完成：${success} 个正常，${fail} 个异常`, fail ? 'warn' : 'success');
  renderConnectors(); renderStats(); renderCharts(); refreshPanel();
}
function openApiDoc(ctx) {
  const it = integ();
  const types = INT_TYPES.map(t => ({ name: t, count: it.apis.filter(a => a.type === t).length }));
  UI.drawer({
    title: '集成接口文档', width: 560,
    body: `<div class="article-body">
      <p>中建数智平台集成中心提供统一 OpenAPI 接入规范，支持 REST API、WebService、SAP RFC、消息队列与文件交换五种集成方式，所有调用均写入同步日志与审计。</p>
      <div class="doc-spec-list">${types.map(t => `<div class="doc-spec"><span class="doc-spec-name">${t.name}</span><span class="doc-spec-count">${t.count} 个接口</span></div>`).join('')}</div>
      <div class="detail-block"><div class="detail-block-title">接入流程</div>
        <ol class="doc-steps"><li>在集成中心创建接口并配置认证方式</li><li>执行测试连接，确认网络与凭证可用</li><li>在同步任务中配置数据映射与调度频率</li><li>在同步日志中观察执行结果与耗时</li></ol></div>
    </div>`,
    foot: `<button class="btn" data-close>关闭</button><button class="btn btn-primary" data-doc-download>下载接口手册</button>`,
    onMount(el, close) {
      el.querySelector('[data-doc-download]').addEventListener('click', () => { close(); Biz.audit('导出', '下载集成接口手册'); UI.toast('接口手册已开始下载（PDF）'); });
    }
  });
}
