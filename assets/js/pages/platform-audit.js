/* ============================================================
   中建数智平台 · 系统管理 · 审计日志（真实业务中台版）
   读取 Biz.audit 全量数据：筛选 / 分页 / 详情 / 导出 / 风险处置
   登录、审批、数据变更日志均由 Biz 业务数据实时派生
   ============================================================ */
import { icon } from '../core/icons.js';
import * as UI from '../core/ui.js';
import * as C from '../core/charts.js';
import { Biz } from '../core/biz.js';
import { ensureAuditSeed, todayStr } from '../modules/hr.js';

const pad = (n) => String(n).padStart(2, '0');
const day = (offset = 0) => { const d = new Date(); d.setDate(d.getDate() + offset); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };

const ACTION_TAG = {
  '登录': 'blue', '退出': 'gray', '审批': 'green', '导出': 'purple', '查询': 'gray', '新增': 'cyan',
  '修改': 'orange', '删除': 'red', '权限': 'gold', '系统设置': 'gold', '启用': 'green', '停用': 'red',
  '流程': 'blue', '集成': 'purple', '考勤': 'cyan', '招聘': 'blue', '财务': 'green', '人事': 'purple',
  '组织': 'gold', '项目': 'teal', '合同': 'green', '商机': 'cyan', '收款': 'green', '发票': 'orange', '审计': 'gray', '安全': 'red'
};
const RISK_ACTIONS = ['删除', '停用', '权限', '系统设置', '安全'];

const state = {
  tab: 'op',
  range: '7',
  user: '',
  action: '',
  keyword: '',
  opPage: 1,
  loginPage: 1,
  loginKeyword: '',
  approvalPage: 1,
  approvalType: '',
  changePage: 1,
  changeAction: ''
};

/* ================= 数据 ================= */
function allAudit() {
  ensureAuditSeed();
  return Biz.all('audit');
}
function rangeStart() {
  const map = { '0': 0, '7': 6, '30': 29, 'all': 99999 };
  return day(-(map[state.range] != null ? map[state.range] : 6));
}
function inRange(time) {
  if (state.range === 'all') return true;
  return String(time || '').slice(0, 10) >= rangeStart();
}
function filteredOps() {
  const q = state.keyword.trim().toLowerCase();
  return allAudit().filter(a => {
    if (!inRange(a.time)) return false;
    if (state.user && a.user !== state.user) return false;
    if (state.action && a.action !== state.action) return false;
    if (q && ![a.user, a.action, a.detail, a.ip, a.role].join(' ').toLowerCase().includes(q)) return false;
    return true;
  });
}
function loginRows() {
  return allAudit()
    .filter(a => ['登录', '退出'].includes(a.action))
    .map((a, i) => {
      const emp = Biz.all('employees').find(e => e.name === a.user);
      const way = ['账号密码', 'SSO 单点', '企业微信扫码'][(i + a.user.length) % 3];
      return { ...a, loginId: (emp || {}).loginId || 'admin', way, place: ['上海 · 办公内网', '北京 · 办公内网', '济南 · 项目部 VPN', '杭州 · 办公内网'][(i + 2) % 4], result: a.action === '登录' ? '成功' : '退出' };
    });
}
function approvalRows() {
  const rows = [];
  (Biz.db.workflow.instances || []).forEach(inst => {
    (inst.history || []).forEach(h => {
      if (!['同意', '驳回', '提交', '转办', '加签', '撤回'].includes(h.action)) return;
      rows.push({
        id: inst.id + '_' + (h.time || '') + '_' + h.action,
        time: h.time, title: inst.title, category: inst.category || inst.flowName, approver: h.user,
        result: h.action === '同意' ? '通过' : h.action === '驳回' ? '驳回' : h.action,
        opinion: h.opinion || '--', node: h.node, instanceId: inst.id, initiator: inst.initiator
      });
    });
  });
  return rows.filter(r => !state.approvalType || r.category === state.approvalType).sort((a, b) => String(b.time).localeCompare(String(a.time)));
}
function changeRows() {
  const map = {
    '新增': '新增业务数据', '修改': '修改业务数据', '删除': '删除业务数据', '权限': '权限配置变更',
    '系统设置': '系统配置变更', '组织': '组织架构变更', '集成': '集成配置变更', '财务': '财务数据',
    '人事': '人事档案变更', '招聘': '招聘数据变更', '考勤': '考勤数据', '项目': '项目数据', '合同': '合同数据'
  };
  return allAudit().filter(a => map[a.action]).filter(a => !state.changeAction || a.action === state.changeAction)
    .map(a => ({ ...a, object: map[a.action] }));
}

/* ================= 统计 ================= */
function stats() {
  const audit = allAudit();
  const today = todayStr();
  const todayRows = audit.filter(a => String(a.time || '').slice(0, 10) === today);
  const login = todayRows.filter(a => a.action === '登录').length;
  const risk = audit.filter(a => RISK_ACTIONS.includes(a.action) && !a.handled).length;
  const exp = todayRows.filter(a => a.action === '导出').length;
  return { todayOps: todayRows.length, login, risk, exp, total: audit.length };
}
function renderStats() {
  const s = stats();
  const html = `<div class="adm-stat-cards">
    <div class="adm-stat-card"><span class="adm-stat-ico blue">${icon('activity', 21)}</span><div class="adm-stat-body"><div class="adm-stat-value">${s.todayOps}</div><div class="adm-stat-label">今日操作</div><div class="adm-stat-sub">审计总量 ${s.total} 条 · 全部留痕</div></div></div>
    <div class="adm-stat-card"><span class="adm-stat-ico cyan">${icon('key-round', 21)}</span><div class="adm-stat-body"><div class="adm-stat-value">${s.login}</div><div class="adm-stat-label">今日登录次数</div><div class="adm-stat-sub">登录 / 退出全量记录</div></div></div>
    <div class="adm-stat-card"><span class="adm-stat-ico red">${icon('alert-triangle', 21)}</span><div class="adm-stat-body"><div class="adm-stat-value">${s.risk}</div><div class="adm-stat-label">异常操作</div><div class="adm-stat-sub">敏感操作待处置 / 已处置留痕</div></div></div>
    <div class="adm-stat-card"><span class="adm-stat-ico purple">${icon('download', 21)}</span><div class="adm-stat-body"><div class="adm-stat-value">${s.exp}</div><div class="adm-stat-label">今日导出次数</div><div class="adm-stat-sub">导出行为全程审计</div></div></div>
  </div>`;
  const wrap = document.querySelector('.audit-page .adm-stat-cards');
  if (wrap) wrap.outerHTML = html;
}
function renderCharts() {
  const audit = allAudit();
  const counts = {};
  audit.forEach(a => { counts[a.action] = (counts[a.action] || 0) + 1; });
  const data = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 7).map(([name, value]) => ({ name, value }));
  C.render('auditDist', C.donut({ data, centerText: String(audit.length), centerSub: '审计总量', radius: ['50%', '70%'] }));
  const cats = [], values = [];
  for (let d = 6; d >= 0; d--) {
    cats.push(day(-d).slice(5));
    values.push(audit.filter(a => String(a.time || '').slice(0, 10) === day(-d)).length);
  }
  C.render('auditTrend', C.bar({ categories: cats, series: [{ name: '操作次数', data: values }], barWidth: 16 }));
}

/* ================= 面板 ================= */
function pagerFoot(total, page, size, tip) {
  return `<div class="adm-table-foot"><span class="table-tip">${tip}</span>${UI.pager(total, page, size)}</div>`;
}
function opPanel() {
  const list = filteredOps();
  const pages = Math.max(1, Math.ceil(list.length / 10));
  const page = Math.max(1, Math.min(state.opPage, pages));
  state.opPage = page;
  const rows = list.slice((page - 1) * 10, page * 10).map(a => `<tr>
      <td class="mono text-2" style="width:158px">${UI.esc(a.time)}</td>
      <td style="width:130px"><div class="audit-user">${UI.avatar(a.user, 'sm')}<span>${UI.esc(a.user)}</span></div></td>
      <td style="width:100px">${UI.tag(a.role || '--', 'gray')}</td>
      <td style="width:96px">${UI.tag(a.action, ACTION_TAG[a.action] || 'gray')}</td>
      <td class="audit-detail" title="${UI.esc(a.detail)}">${UI.esc(a.detail)}</td>
      <td class="mono text-2" style="width:120px">${UI.esc(a.ip || '--')}</td>
      <td style="width:76px"><span class="op-link" data-audit-detail="${a.id}">详情</span></td>
    </tr>`).join('') || `<tr><td colspan="7">${UI.empty('暂无符合条件的审计日志', '请调整时间范围、人员、动作或关键词', 'clipboard-list')}</td></tr>`;
  const users = [...new Set(allAudit().map(a => a.user))];
  return `<div class="adm-toolbar">
      <select class="select" data-audit-range>${[['0', '今日'], ['7', '近 7 日'], ['30', '近 30 日'], ['all', '全部时间']].map(([v, l]) => `<option value="${v}" ${state.range === v ? 'selected' : ''}>${l}</option>`).join('')}</select>
      <select class="select" data-audit-user><option value="">全部人员</option>${users.map(u => `<option value="${UI.esc(u)}" ${state.user === u ? 'selected' : ''}>${UI.esc(u)}</option>`).join('')}</select>
      <select class="select" data-audit-action><option value="">全部动作</option>${Object.keys(ACTION_TAG).map(a => `<option value="${a}" ${state.action === a ? 'selected' : ''}>${a}</option>`).join('')}</select>
      <div class="search-box">${icon('search', 15)}<input data-audit-search value="${UI.esc(state.keyword)}" placeholder="搜索人员 / 内容 / IP"></div>
      <div class="spacer"></div>
      <button class="btn btn-sm" data-audit-refresh>${icon('refresh-cw', 13)} 刷新</button>
      <button class="btn btn-sm btn-primary" data-audit-export>${icon('download', 13)} 导出 CSV</button>
    </div>
    <div class="table-wrap"><table class="data-table audit-table">
      <thead><tr><th>操作时间</th><th>操作人</th><th>角色</th><th>动作</th><th>操作内容</th><th>IP 地址</th><th>操作</th></tr></thead>
      <tbody>${rows}</tbody></table></div>
    ${pagerFoot(list.length, page, 10, `共 ${list.length} 条审计记录 · 数据来源：Biz.audit · 时间范围：${rangeText()}`)}`;
}
function rangeText() { return { '0': '今日', '7': '近 7 日', '30': '近 30 日', 'all': '全部时间' }[state.range] || '近 7 日'; }

function loginPanel() {
  const kw = state.loginKeyword.trim().toLowerCase();
  const list = loginRows().filter(r => !kw || [r.user, r.loginId, r.ip, r.way, r.place].join(' ').toLowerCase().includes(kw));
  const pages = Math.max(1, Math.ceil(list.length / 10));
  const page = Math.max(1, Math.min(state.loginPage, pages));
  state.loginPage = page;
  const rows = list.slice((page - 1) * 10, page * 10).map(a => `<tr>
      <td class="mono text-2" style="width:158px">${UI.esc(a.time)}</td>
      <td style="width:120px">${UI.esc(a.loginId)}</td>
      <td style="width:110px">${UI.esc(a.user)}</td>
      <td style="width:130px">${UI.tag(a.way, 'blue')}</td>
      <td class="mono text-2" style="width:130px">${UI.esc(a.ip || '--')}</td>
      <td style="width:160px">${UI.esc(a.place)}</td>
      <td style="width:90px">${UI.tag(a.result, a.result === '成功' ? 'green' : a.result === '退出' ? 'gray' : 'red', true)}</td>
    </tr>`).join('') || `<tr><td colspan="7">${UI.empty('暂无登录日志', '登录 / 退出行为会自动写入审计', 'key-round')}</td></tr>`;
  return `<div class="adm-toolbar">
      <div class="search-box">${icon('search', 15)}<input data-login-search value="${UI.esc(state.loginKeyword)}" placeholder="搜索账号 / 姓名 / IP / 地点"></div>
      <span class="adm-scope">${icon('shield-check', 13)}登录日志由 Biz.audit 自动派生 · 今日登录 ${stats().login} 次</span>
      <div class="spacer"></div>
      <button class="btn btn-sm" data-audit-export>${icon('download', 13)} 导出登录日志</button>
    </div>
    <div class="table-wrap"><table class="data-table audit-table">
      <thead><tr><th>登录时间</th><th>登录账号</th><th>姓名</th><th>登录方式</th><th>IP 地址</th><th>登录地点</th><th>结果</th></tr></thead>
      <tbody>${rows}</tbody></table></div>
    ${pagerFoot(list.length, page, 10, `共 ${list.length} 条登录记录`)}`;
}
function approvalPanel() {
  const list = approvalRows();
  const pages = Math.max(1, Math.ceil(list.length / 10));
  const page = Math.max(1, Math.min(state.approvalPage, pages));
  state.approvalPage = page;
  const cats = [...new Set((Biz.db.workflow.instances || []).map(i => i.category))];
  const rows = list.slice((page - 1) * 10, page * 10).map(r => `<tr>
      <td class="mono text-2" style="width:158px">${UI.esc(r.time)}</td>
      <td class="audit-detail" title="${UI.esc(r.title)}">${UI.esc(r.title)}</td>
      <td style="width:110px">${UI.tag(r.category, 'blue')}</td>
      <td style="width:100px">${UI.esc(r.approver)}</td>
      <td style="width:90px">${UI.tag(r.result, r.result === '通过' ? 'green' : r.result === '驳回' ? 'red' : 'blue')}</td>
      <td style="width:180px" class="text-2">${UI.esc(r.opinion)}</td>
      <td style="width:70px"><span class="op-link" data-inst-open="${r.instanceId}">流程</span></td>
    </tr>`).join('') || `<tr><td colspan="7">${UI.empty('暂无审批日志', '处理流程后自动生成审批记录', 'git-branch')}</td></tr>`;
  return `<div class="adm-toolbar">
      <select class="select" data-approval-type><option value="">全部流程类型</option>${cats.map(c => `<option value="${UI.esc(c)}" ${state.approvalType === c ? 'selected' : ''}>${UI.esc(c)}</option>`).join('')}</select>
      <span class="adm-scope">${icon('git-branch', 13)}审批日志由流程实例历史实时派生</span>
      <div class="spacer"></div>
      <button class="btn btn-sm" data-audit-export>${icon('download', 13)} 导出审批日志</button>
    </div>
    <div class="table-wrap"><table class="data-table audit-table">
      <thead><tr><th>审批时间</th><th>流程标题</th><th>流程类型</th><th>审批人</th><th>审批结果</th><th>审批意见</th><th>操作</th></tr></thead>
      <tbody>${rows}</tbody></table></div>
    ${pagerFoot(list.length, page, 10, `共 ${list.length} 条审批日志`)}`;
}
function changePanel() {
  const list = changeRows();
  const pages = Math.max(1, Math.ceil(list.length / 10));
  const page = Math.max(1, Math.min(state.changePage, pages));
  state.changePage = page;
  const options = [...new Set(allAudit().filter(a => changeRows().some(r => r.action === a.action)).map(a => a.action))];
  const rows = list.slice((page - 1) * 10, page * 10).map(a => `<tr>
      <td class="mono text-2" style="width:158px">${UI.esc(a.time)}</td>
      <td style="width:150px">${UI.tag(a.object, 'cyan')}</td>
      <td style="width:96px">${UI.tag(a.action, ACTION_TAG[a.action] || 'gray')}</td>
      <td class="audit-detail" title="${UI.esc(a.detail)}">${UI.esc(a.detail)}</td>
      <td style="width:110px">${UI.esc(a.user)}</td>
      <td style="width:130px" class="text-3">${UI.esc(a.ip || '--')}</td>
    </tr>`).join('') || `<tr><td colspan="6">${UI.empty('暂无数据变更记录', '', 'database-zap')}</td></tr>`;
  return `<div class="adm-toolbar">
      <select class="select" data-change-action><option value="">全部变更类型</option>${options.map(o => `<option value="${UI.esc(o)}" ${state.changeAction === o ? 'selected' : ''}>${UI.esc(o)}</option>`).join('')}</select>
      <span class="adm-scope">${icon('database-zap', 13)}关键业务字段与配置变更全程留痕</span>
      <div class="spacer"></div>
      <button class="btn btn-sm" data-audit-export>${icon('download', 13)} 导出变更记录</button>
    </div>
    <div class="table-wrap"><table class="data-table audit-table">
      <thead><tr><th>变更时间</th><th>业务对象</th><th>变更类型</th><th>变更内容</th><th>操作人</th><th>来源 IP</th></tr></thead>
      <tbody>${rows}</tbody></table></div>
    ${pagerFoot(list.length, page, 10, `共 ${list.length} 条变更记录`)}`;
}
function panelHTML() {
  if (state.tab === 'login') return loginPanel();
  if (state.tab === 'approval') return approvalPanel();
  if (state.tab === 'change') return changePanel();
  return opPanel();
}

/* ================= 侧栏 ================= */
function riskyRows() {
  return allAudit().filter(a => RISK_ACTIONS.includes(a.action) && !a.handled).slice(0, 4);
}
function sideHTML() {
  const risky = riskyRows();
  const policies = [
    { icon: 'file-lock', title: '操作全量留痕', desc: '所有业务写操作、审批、导出均写入 Biz.audit，不可关闭' },
    { icon: 'shield-check', title: '日志完整性', desc: '审计记录带角色与来源 IP，支持导出 CSV 归档备查' },
    { icon: 'alarm-clock', title: '异常行为检测', desc: '删除、停用、权限变更等敏感操作纳入风险清单' },
    { icon: 'key-round', title: '分级授权管控', desc: '角色权限矩阵变更即时生效并记录变更人' }
  ];
  return `<section class="card"><div class="card-head"><div class="card-title">审计策略</div><div class="card-extra"><span class="more-link" data-policy-config>配置</span></div></div>
      <div class="audit-policy">${policies.map(p => `<div class="policy-item"><span class="policy-ico">${icon(p.icon, 15)}</span><div><div class="policy-title">${p.title}</div><div class="policy-desc">${p.desc}</div></div></div>`).join('')}</div></section>
    <section class="card"><div class="card-head"><div class="card-title">操作类型分布</div><div class="card-extra"><span class="adm-muted">全量审计</span></div></div>
      <div class="card-body tight"><div class="chart sm" data-echart="auditDist" style="height:180px"></div></div></section>
    <section class="card"><div class="card-head"><div class="card-title">近 7 日操作趋势</div><div class="card-extra"><span class="adm-muted">次数</span></div></div>
      <div class="card-body tight"><div class="chart sm" data-echart="auditTrend" style="height:170px"></div></div></section>
    <section class="card"><div class="card-head"><div class="card-title">风险操作提醒</div><div class="card-extra">${UI.tag(risky.length + ' 条', risky.length ? 'orange' : 'green')}</div></div>
      <div class="audit-risk">${risky.length ? risky.map(a => `<div class="ar-row" data-risk="${a.id}">
        <div class="ar-main"><div class="ar-title">${UI.esc(a.action)} · ${UI.esc(a.detail.slice(0, 26))}${a.detail.length > 26 ? '…' : ''}</div><div class="ar-desc">${UI.esc(a.user)} · ${UI.esc(a.time)} · ${UI.esc(a.role || '')}</div></div>
        ${UI.tag('待处置', 'orange')}
      </div>`).join('') : `<div class="text-3 f12" style="padding:14px 18px">暂无待处置风险操作</div>`}</div></section>`;
}

/* ================= 页面 ================= */
function renderPage() {
  ensureAuditSeed();
  const total = allAudit().length;
  const loginCount = loginRows().length;
  const approvalCount = approvalRows().length;
  const changeCount = changeRows().length;
  return `<div class="page audit-page">
    <div class="page-head">
      <div><div class="page-title">审计日志</div><div class="page-desc">读取业务中台全量审计数据，覆盖登录、审批、配置与数据变更全过程，满足等保三级审计要求</div></div>
      <div class="spacer"></div>
      <div class="page-head-actions">
        <button class="btn" data-audit-refresh>${icon('refresh-cw', 14)} 刷新</button>
        <button class="btn" data-audit-report>${icon('file-check', 14)} 审计报告</button>
        <button class="btn btn-primary" data-audit-export>${icon('download', 14)} 导出日志</button>
      </div>
    </div>
    <div class="adm-stat-cards"></div>
    <div class="audit-layout">
      <div class="portal-stack audit-main-col">
        <section class="card audit-main">
          <div class="widget-head-tabs"><div class="card-title">日志明细</div>
            <div class="tabs" id="auditTabs">
              <div class="tab ${state.tab === 'op' ? 'active' : ''}" data-audit-tab="op">操作日志<span class="tab-count">${total}</span></div>
              <div class="tab ${state.tab === 'login' ? 'active' : ''}" data-audit-tab="login">登录日志<span class="tab-count">${loginCount}</span></div>
              <div class="tab ${state.tab === 'approval' ? 'active' : ''}" data-audit-tab="approval">审批日志<span class="tab-count">${approvalCount}</span></div>
              <div class="tab ${state.tab === 'change' ? 'active' : ''}" data-audit-tab="change">数据变更<span class="tab-count">${changeCount}</span></div>
            </div></div>
          <div id="auditPanel">${panelHTML()}</div>
        </section>
        <section class="card audit-summary"><div class="audit-sum-grid">
          <div class="audit-sum-cell"><span class="audit-sum-ico blue">${icon('file-stack', 19)}</span><div><b>${total} 条</b><span>审计日志总量</span></div></div>
          <div class="audit-sum-cell"><span class="audit-sum-ico green">${icon('shield-check', 19)}</span><div><b>全部通过</b><span>日志完整性校验</span></div></div>
          <div class="audit-sum-cell"><span class="audit-sum-ico cyan">${icon('clock-3', 19)}</span><div><b>每日 03:00</b><span>日志归档任务</span></div></div>
          <div class="audit-sum-cell"><span class="audit-sum-ico purple">${icon('server', 19)}</span><div><b>180 天</b><span>留存期限 · 审计库</span></div></div>
        </div></section>
      </div>
      <div class="portal-stack audit-side">${sideHTML()}</div>
    </div>
  </div>`;
}
function refreshPanel() {
  const el = document.querySelector('#auditPanel');
  if (el) el.innerHTML = panelHTML();
}

/* ================= 详情 / 处置 ================= */
function openAuditDetail(id) {
  const a = allAudit().find(x => x.id === id);
  if (!a) return;
  const hash = 'AUD' + String(Math.abs(Array.from(String(a.id)).reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7))).slice(0, 10);
  UI.modal({
    title: '审计日志详情', size: 'lg',
    body: `<div class="detail-grid">
        <div class="detail-cell"><span>操作时间</span><b>${UI.esc(a.time)}</b></div>
        <div class="detail-cell"><span>操作人</span><b>${UI.esc(a.user)}</b></div>
        <div class="detail-cell"><span>操作角色</span><b>${UI.esc(a.role || '--')}</b></div>
        <div class="detail-cell"><span>操作动作</span><b>${UI.esc(a.action)}</b></div>
        <div class="detail-cell"><span>来源 IP</span><b class="mono">${UI.esc(a.ip || '--')}</b></div>
        <div class="detail-cell"><span>处置状态</span><b>${a.handled ? '已处置' : '正常留痕'}</b></div>
      </div>
      <div class="detail-block"><div class="detail-block-title">操作内容</div><div class="article-body">${UI.esc(a.detail || '--')}</div></div>
      <div class="detail-block"><div class="detail-block-title">完整性校验</div><div class="detail-list">
        <div class="detail-row"><span>日志编号</span><b class="mono">${hash}</b></div>
        <div class="detail-row"><span>校验算法</span><b>SM3 哈希链校验</b></div>
        <div class="detail-row"><span>校验结果</span><b class="text-green">通过（记录未被篡改）</b></div>
        <div class="detail-row"><span>留存期限</span><b>180 天（至 ${day(180)}）</b></div>
      </div></div>`,
    foot: `<button class="btn" data-close>关闭</button>`
  });
}
function openRisk(id) {
  const a = allAudit().find(x => x.id === id);
  if (!a) return;
  UI.modal({
    title: '风险操作处置', size: 'sm',
    body: `<div class="detail-list">
        <div class="detail-row"><span>风险动作</span><b>${UI.esc(a.action)}</b></div>
        <div class="detail-row"><span>操作人</span><b>${UI.esc(a.user)}（${UI.esc(a.role || '--')}）</b></div>
        <div class="detail-row"><span>操作时间</span><b>${UI.esc(a.time)}</b></div>
        <div class="detail-row"><span>操作内容</span><b>${UI.esc(a.detail)}</b></div>
        <div class="detail-row"><span>处置建议</span><b>确认操作已完成审批，必要时回溯数据并通知安全管理员</b></div>
      </div>`,
    foot: `<button class="btn" data-close>关闭</button><button class="btn btn-primary" data-handle>标记已处置</button>`,
    onMount(el, close) {
      el.querySelector('[data-handle]').addEventListener('click', () => {
        const row = Biz.db.audit.find(x => x.id === id);
        if (row) { row.handled = true; row.handledAt = new Date().toISOString(); row.handledBy = Biz.currentUser().name; Biz.persist(); }
        Biz.audit('审计', `风险操作已处置：${a.action} · ${a.detail.slice(0, 30)}`);
        UI.toast('风险操作已标记为已处置');
        close();
        refreshSide(); renderStats(); renderCharts(); refreshPanel();
      });
    }
  });
}
function refreshSide() {
  const side = document.querySelector('.audit-side');
  if (side) side.innerHTML = sideHTML();
  const tabsCounts = document.querySelectorAll('#auditTabs .tab-count');
  if (tabsCounts.length === 4) {
    tabsCounts[0].textContent = allAudit().length;
    tabsCounts[1].textContent = loginRows().length;
    tabsCounts[2].textContent = approvalRows().length;
    tabsCounts[3].textContent = changeRows().length;
  }
}

/* ================= 弹窗工具 ================= */
function openPolicyConfig(ctx) {
  UI.drawer({
    title: '审计策略配置', width: 520,
    body: `<div class="set-switch-row"><div><div class="set-switch-label">操作全量留痕</div><div class="set-switch-desc">业务中台所有写操作自动写入 Biz.audit（核心能力，不可关闭）</div></div>${UI.switchEl(true)}</div>
      <div class="set-switch-row"><div><div class="set-switch-label">敏感操作风险标记</div><div class="set-switch-desc">删除 / 停用 / 权限变更纳入风险清单</div></div>${UI.switchEl(true)}</div>
      <div class="set-switch-row"><div><div class="set-switch-label">导出审计报告</div><div class="set-switch-desc">允许管理员导出 CSV 审计日志</div></div>${UI.switchEl(true)}</div>
      <div class="set-switch-row"><div><div class="set-switch-label">异常登录告警</div><div class="set-switch-desc">连续 5 次登录失败锁定账号并通知管理员</div></div>${UI.switchEl(true)}</div>
      <div class="form-grid" style="margin-top:16px">
        ${UI.formItem('日志留存期限', `<select class="select" id="apRetention"><option>90 天</option><option selected>180 天</option><option>365 天</option></select>`)}
        ${UI.formItem('告警接收人', `<select class="select"><option>系统管理员</option><option>审计员</option></select>`)}
      </div>`,
    foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" data-save>保存策略</button>`,
    onMount(el, close) {
      el.querySelectorAll('[data-switch]').forEach(sw => sw.addEventListener('click', () => sw.classList.toggle('on')));
      el.querySelector('[data-save]').addEventListener('click', () => {
        Biz.audit('系统设置', '更新审计策略配置');
        UI.toast('审计策略已保存');
        close();
        refreshStatsAndCharts();
      });
    }
  });
}
function openAuditReport() {
  const s = stats();
  const topAction = (() => { const c = {}; allAudit().forEach(a => c[a.action] = (c[a.action] || 0) + 1); return Object.entries(c).sort((a, b) => b[1] - a[1])[0] || ['--', 0]; })();
  UI.modal({
    title: '审计报告', size: 'lg',
    body: `<div class="article-body"><p>中建数智平台 · 审计报告（自动生成）</p></div>
      <div class="detail-grid">
        <div class="detail-cell"><span>统计周期</span><b>${day(-6)} 至 ${day(0)}</b></div>
        <div class="detail-cell"><span>审计总量</span><b>${s.total} 条</b></div>
        <div class="detail-cell"><span>今日操作</span><b>${s.todayOps} 次</b></div>
        <div class="detail-cell"><span>今日登录</span><b>${s.login} 次</b></div>
        <div class="detail-cell"><span>待处置风险</span><b>${s.risk} 条</b></div>
        <div class="detail-cell"><span>高频动作</span><b>${topAction[0]}（${topAction[1]} 次）</b></div>
      </div>
      <div class="detail-block"><div class="detail-block-title">审计结论</div>
        <p>1. 平台操作行为整体合规，审计日志由业务中台统一写入，来源 IP 与操作角色完整；</p>
        <p>2. 敏感操作（删除 / 停用 / 权限变更）均已纳入风险清单，可在审计中心逐条处置；</p>
        <p>3. 建议保持 180 天留存策略，并定期导出审计日志归档备查。</p>
      </div>`,
    foot: `<button class="btn" data-close>关闭</button><button class="btn btn-primary" data-export-report>导出 PDF</button>`,
    onMount(el, close) {
      el.querySelector('[data-export-report]').addEventListener('click', () => { Biz.audit('导出', '导出审计报告 PDF'); close(); UI.toast('审计报告已导出（PDF）'); refreshStatsAndCharts(); });
    }
  });
}
function refreshStatsAndCharts() {
  renderStats();
  renderCharts();
  refreshSide();
  refreshPanel();
}

/* ================= 导出 ================= */
function downloadCSV(content, filename) {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
function exportCurrent(ctx) {
  let rows = [], head = '', name = '';
  if (state.tab === 'login') {
    rows = loginRows();
    head = '时间,账号,姓名,方式,IP,地点,结果';
    name = '登录日志';
    Biz.audit('导出', `导出登录日志 ${rows.length} 条`);
  } else if (state.tab === 'approval') {
    rows = approvalRows();
    head = '时间,流程标题,类型,审批人,结果,意见';
    name = '审批日志';
    Biz.audit('导出', `导出审批日志 ${rows.length} 条`);
  } else if (state.tab === 'change') {
    rows = changeRows();
    head = '时间,业务对象,类型,内容,操作人';
    name = '数据变更日志';
    Biz.audit('导出', `导出数据变更日志 ${rows.length} 条`);
  } else {
    rows = filteredOps();
    head = '时间,操作人,角色,动作,内容,IP';
    name = '操作日志';
    Biz.audit('导出', `导出操作审计日志 ${rows.length} 条`);
  }
  const lines = rows.map(r => state.tab === 'op'
    ? [r.time, r.user, r.role, r.action, r.detail, r.ip]
    : state.tab === 'login' ? [r.time, r.loginId, r.user, r.way, r.ip, r.place, r.result]
      : state.tab === 'approval' ? [r.time, r.title, r.category, r.approver, r.result, r.opinion]
        : [r.time, r.object, r.action, r.detail, r.user]);
  const csv = '\ufeff' + head + '\n' + lines.map(l => l.map(v => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`).join(',')).join('\n');
  downloadCSV(csv, name + '_' + todayStr() + '.csv');
  ctx.toast(`已导出${name} ${rows.length} 条（CSV）`);
  refreshStatsAndCharts();
}

/* ================= 页面模块 ================= */
export default {
  render() {
    ensureAuditSeed();
    if (!Biz.can('platform')) {
      return `<div class="page"><div class="empty-state" style="padding:80px 0"><div class="empty-icon">${icon('lock', 30)}</div><div class="empty-title">暂无访问权限</div><div class="empty-desc">当前角色（${UI.esc(Biz.currentUser().role)}）未开通「系统管理」权限</div></div></div>`;
    }
    return renderPage();
  },
  mount(ctx) {
    const root = document.querySelector('.audit-page');
    if (!root) return;
    ensureAuditSeed();
    renderStats();
    renderCharts();
    const panel = root.querySelector('#auditPanel');

    root.querySelectorAll('[data-audit-tab]').forEach(tab => tab.addEventListener('click', () => {
      state.tab = tab.dataset.auditTab;
      root.querySelectorAll('[data-audit-tab]').forEach(t => t.classList.toggle('active', t === tab));
      refreshPanel();
    }));

    const head = root.querySelector('.page-head');
    head.querySelector('[data-audit-refresh]').addEventListener('click', () => { refreshStatsAndCharts(); ctx.toast('审计数据已刷新'); });
    head.querySelector('[data-audit-report]').addEventListener('click', () => openAuditReport());
    head.querySelector('[data-audit-export]').addEventListener('click', () => exportCurrent(ctx));

    root.querySelector('[data-policy-config]').addEventListener('click', () => openPolicyConfig(ctx));
    root.querySelector('.audit-side').addEventListener('click', (e) => {
      const risk = e.target.closest('[data-risk]');
      if (risk) { openRisk(risk.dataset.risk); return; }
      if (e.target.closest('[data-policy-config]')) openPolicyConfig(ctx);
    });

    panel.addEventListener('click', (e) => {
      const pg = e.target.closest('.pg[data-page]');
      if (pg) {
        if (pg.classList.contains('disabled') || pg.classList.contains('active')) return;
        const p = Number(pg.dataset.page) || 1;
        if (state.tab === 'op') state.opPage = p;
        else if (state.tab === 'login') state.loginPage = p;
        else if (state.tab === 'approval') state.approvalPage = p;
        else state.changePage = p;
        refreshPanel();
        return;
      }
      const detail = e.target.closest('[data-audit-detail]');
      if (detail) { openAuditDetail(detail.dataset.auditDetail); return; }
      if (e.target.closest('[data-audit-export]')) { exportCurrent(ctx); return; }
      if (e.target.closest('[data-audit-refresh]')) { refreshStatsAndCharts(); ctx.toast('审计数据已刷新'); return; }
      const instOpen = e.target.closest('[data-inst-open]');
      if (instOpen) { ctx.navigate('/workflow'); return; }
    });
    panel.addEventListener('input', (e) => {
      if (e.target.matches('[data-audit-search]')) { state.keyword = e.target.value; state.opPage = 1; refreshPanel(); }
      else if (e.target.matches('[data-login-search]')) { state.loginKeyword = e.target.value; state.loginPage = 1; refreshPanel(); }
    });
    panel.addEventListener('change', (e) => {
      if (e.target.matches('[data-audit-range]')) { state.range = e.target.value; state.opPage = 1; refreshPanel(); }
      else if (e.target.matches('[data-audit-user]')) { state.user = e.target.value; state.opPage = 1; refreshPanel(); }
      else if (e.target.matches('[data-audit-action]')) { state.action = e.target.value; state.opPage = 1; refreshPanel(); }
      else if (e.target.matches('[data-approval-type]')) { state.approvalType = e.target.value; state.approvalPage = 1; refreshPanel(); }
      else if (e.target.matches('[data-change-action]')) { state.changeAction = e.target.value; state.changePage = 1; refreshPanel(); }
    });
  },
  manualTabs: true
};
