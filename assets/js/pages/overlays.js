/* ============================================================
   中建数智平台 · 全局弹层（全程对接业务中台 Biz 实时数据）
   搜索 / 考勤 / 消息 / 智能助手 / 个人中心
   ============================================================ */
import { icon } from '../core/icons.js';
import * as UI from '../core/ui.js';
import { store, applyTheme } from '../core/store.js';
import { Biz } from '../core/biz.js';
import { navigate } from '../core/router.js';

const esc = UI.esc;
const LS_SEARCH = 'zjdigital.search.history.v1';
const LS_PREF = 'zjdigital.pref.v1';
const WEEK = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];

function readLS(key, def) {
  try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : def; } catch (e) { return def; }
}
function writeLS(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) { /* ignore */ } }
const todayStr = () => UI.fmtDate(new Date(), 'YYYY-MM-DD');
const nowTime = () => UI.fmtDate(new Date(), 'HH:mm:ss');
const money = (n) => Number(n || 0).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const num = (n) => Number(n || 0).toLocaleString('zh-CN');
const me = () => Biz.currentUser().name;
const asDate = (v) => (v instanceof Date ? v : new Date(v));
const fmtDT = (v) => (v ? UI.fmtDate(asDate(v), 'YYYY-MM-DD HH:mm') : '--');

function cleanupDropdowns() {
  setTimeout(() => { document.querySelectorAll('.dropdown-panel').forEach(p => p.remove()); }, 0);
}
function syncTopbarNotices() {
  const dot = document.querySelector('#noticeBtn .red-dot');
  if (dot && Biz.unreadCount() === 0) dot.remove();
}
function go(route) {
  if (!route) return;
  const qs = String(route);
  if (qs.startsWith('/workflow/task/')) { navigate(qs); return; }
  navigate(qs);
}

/* ============================================================
   1. 全局搜索（Biz.searchAll）
   ============================================================ */
const DEFAULT_HISTORY = ['智慧工地', '中建三局', '合同审批', '项目收款风险'];
const SEARCH_SCOPE_LABEL = {
  customers: '客户', opportunities: '商机', quotes: '报价单', contracts: '合同', projects: '项目',
  suppliers: '供应商', tickets: '服务工单', expenseClaims: '费用报销', knowledgeDocs: '知识文档', users: '人员', workflow: '流程'
};

function hotSearches() {
  const list = [];
  Biz.all('contracts').slice(0, 3).forEach(c => list.push(c.customerName || c.name));
  Biz.all('customers').slice(0, 3).forEach(c => list.push(c.name));
  Biz.all('projects').slice(0, 2).forEach(p => list.push(p.name));
  return [...new Set(list)].slice(0, 8);
}
function quickEntries() {
  const s = Biz.stats();
  const favs = Biz.all('knowledgeDocs').filter(d => (d.favoriteUsers || []).includes(me())).length;
  return [
    { label: '我的待办', desc: `${s.todos} 条待处理流程`, icon: 'clipboard-list', route: '/workflow', color: 'blue' },
    { label: '我发起的', desc: `${Biz.myInstances().length} 个流程实例`, icon: 'send', route: '/workflow?tab=mine', color: 'green' },
    { label: '我的收藏', desc: `${favs} 篇知识文档`, icon: 'star', route: '/knowledge', color: 'teal' },
    { label: '数据报表', desc: '经营分析看板', icon: 'bar-chart-3', route: '/reports', color: 'cyan' }
  ];
}
function routeForItem(groupKey, item) {
  if (groupKey === 'workflow') return '/workflow/task/' + item.id;
  if (groupKey === 'knowledgeDocs') return '/knowledge?doc=' + item.id;
  if (groupKey === 'customers') return '/crm/customers';
  return item.route || '/workbench';
}
function hl(text, kw) {
  const e = esc(text);
  const q = String(kw || '').trim();
  if (!q) return e;
  try {
    const safe = esc(q).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return e.replace(new RegExp('(' + safe + ')', 'gi'), '<mark class="ov-mark">$1</mark>');
  } catch (e2) { return e; }
}

export function openSearch(keyword = '') {
  cleanupDropdowns();
  let history = readLS(LS_SEARCH, DEFAULT_HISTORY.slice());
  if (!Array.isArray(history) || !history.length) history = DEFAULT_HISTORY.slice();
  const hot = hotSearches();
  const m = UI.modal({
    title: '微搜 · 全平台智能搜索（业务中台实时数据）',
    size: 'lg',
    body: `<div class="ov-search">
      <div class="ov-search-bar">
        <span class="ov-search-scope">${icon('search', 15)} 全平台</span>
        <input id="ovSearchInput" value="${esc(keyword)}" placeholder="搜索客户、商机、合同、项目、供应商、工单、文档、流程、人员..." autocomplete="off">
        <button class="btn btn-primary btn-sm" id="ovSearchGo">${icon('search', 14)} 搜索</button>
        <span class="ov-search-kbd">ESC</span>
      </div>
      <div class="ov-search-tabs" id="ovSearchTabs"></div>
      <div class="ov-search-body" id="ovSearchBody"></div>
    </div>`,
    onMount(el, close) {
      const input = el.querySelector('#ovSearchInput');
      const body = el.querySelector('#ovSearchBody');
      const tabsBox = el.querySelector('#ovSearchTabs');
      let scope = 'all';
      let keywordNow = (keyword || '').trim();

      const saveHistory = (kw) => {
        const q = String(kw || '').trim();
        if (!q) return;
        history = [q, ...history.filter(h => h !== q)].slice(0, 8);
        writeLS(LS_SEARCH, history);
      };

      const drawDefault = () => {
        tabsBox.innerHTML = '';
        body.innerHTML = `
          <div class="ov-sec">
            <div class="ov-sec-head"><span>${icon('clock', 14)} 搜索历史</span><span class="ov-sec-action" data-clear-history>${icon('trash-2', 12)} 清空</span></div>
            <div class="ov-chips">${history.map(h => `<span class="ov-chip" data-history="${esc(h)}">${esc(h)}<i data-history-del="${esc(h)}">${icon('x', 10)}</i></span>`).join('') || '<span class="text-3 f12">暂无搜索历史</span>'}</div>
          </div>
          <div class="ov-sec">
            <div class="ov-sec-head"><span>${icon('trending-up', 14)} 热门搜索</span><span class="text-3 f11">来自平台业务数据</span></div>
            <div class="ov-hot-list">${hot.map((h, i) => `<span class="ov-hot-item" data-hot="${esc(h)}"><i class="ov-hot-no ${i < 3 ? 'top' : ''}">${i + 1}</i>${esc(h)}</span>`).join('')}</div>
          </div>
          <div class="ov-sec">
            <div class="ov-sec-head"><span>${icon('layout-grid', 14)} 快捷入口</span></div>
            <div class="ov-quick-grid">${quickEntries().map(q => `<div class="ov-quick" data-route="${q.route}">
              <div class="ov-quick-ico ${q.color}">${icon(q.icon, 17)}</div>
              <div><div class="ov-quick-label">${q.label}</div><div class="ov-quick-desc">${esc(q.desc)}</div></div>
            </div>`).join('')}</div>
          </div>
          <div class="ov-sec">
            <div class="ov-sec-head"><span>${icon('git-branch', 14)} 我的待办流程</span><span class="ov-sec-action" data-go-workflow>前往流程中心 ${icon('chevron-right', 11)}</span></div>
            <div class="ov-recent-list">${Biz.myTasks('todo').slice(0, 3).map(t => `<div class="ov-recent-item" data-route="/workflow/task/${esc(t.id)}">
              <span class="tag tag-blue">${esc(t.category)}</span>
              <span class="ov-recent-title">${esc(t.title)}</span>
              <span class="ov-recent-date mono">${esc(UI.fmtDate(asDate(t.createdAt), 'MM-DD HH:mm'))}</span>
            </div>`).join('') || '<div class="text-3 f12">暂无待办流程</div>'}</div>
          </div>
          <div class="ov-search-foot">${icon('info', 12)} 搜索引擎直连业务中台：客户 / 商机 / 报价 / 合同 / 项目 / 供应商 / 工单 / 报销 / 文档 / 流程 / 人员 · 共 ${Biz.all('customers').length + Biz.all('contracts').length + Biz.all('projects').length + Biz.all('knowledgeDocs').length} 条可检索业务数据</div>`;
        bindDefault();
      };

      const drawResults = (kw) => {
        const groups = Biz.searchAll(kw);
        const total = groups.reduce((s, g) => s + g.items.length, 0);
        tabsBox.innerHTML = `<span class="ov-tab active" data-scope="all">全部 <b>${total}</b></span>${groups.map(g => `<span class="ov-tab" data-scope="${esc(g.key)}">${esc(g.title)} <b>${g.items.length}</b></span>`).join('')}`;
        if (!total) {
          body.innerHTML = `<div class="ov-search-empty">${UI.empty('未找到相关内容', `没有与「${esc(kw)}」匹配的业务数据，换个关键词试试`, 'search')}
            <div class="ov-empty-suggest">您可以试试：${hot.slice(0, 4).map(h => `<span class="ov-chip" data-hot="${esc(h)}">${esc(h)}</span>`).join('')}</div></div>`;
        } else {
          const showGroups = scope === 'all' ? groups : groups.filter(g => g.key === scope);
          body.innerHTML = `<div class="ov-result-tip">共找到 <b>${total}</b> 条与「<span class="text-primary">${esc(kw)}</span>」相关的业务数据${scope === 'all' ? '' : ' · 已按范围筛选'}</div>` +
            showGroups.map(g => `<div class="ov-group">
              <div class="ov-group-head">${icon(g.icon, 14)} ${esc(g.title)}<span class="ov-group-count">${g.items.length} 条</span></div>
              ${g.items.map(it => `<div class="ov-result-item" data-route="${esc(routeForItem(g.key, it))}">
                <div class="ov-result-title">${hl(it.title, kw)}</div>
                <div class="ov-result-sub">${hl(it.sub, kw)}</div>
                <span class="tag tag-gray ov-result-tag">${esc(SEARCH_SCOPE_LABEL[g.key] || g.title)}</span>
              </div>`).join('')}
            </div>`).join('') + `<div class="ov-search-foot">${icon('info', 12)} 点击结果可直接跳转至对应业务页面（流程结果进入流程详情）</div>`;
        }
        bindResults();
      };

      const bindDefault = () => {
        body.querySelectorAll('[data-history]').forEach(chip => chip.addEventListener('click', (e) => {
          if (e.target.closest('[data-history-del]')) {
            const h = e.target.closest('[data-history-del]').dataset.historyDel;
            history = history.filter(x => x !== h);
            writeLS(LS_SEARCH, history);
            drawDefault();
            return;
          }
          input.value = chip.dataset.history;
          keywordNow = chip.dataset.history;
          saveHistory(keywordNow);
          drawResults(keywordNow);
        }));
        body.querySelector('[data-clear-history]')?.addEventListener('click', () => {
          history = [];
          writeLS(LS_SEARCH, history);
          UI.toast('搜索历史已清空');
          drawDefault();
        });
        body.querySelectorAll('[data-hot]').forEach(item => item.addEventListener('click', () => {
          input.value = item.dataset.hot;
          keywordNow = item.dataset.hot;
          saveHistory(keywordNow);
          drawResults(keywordNow);
        }));
        body.querySelectorAll('[data-route]').forEach(item => item.addEventListener('click', () => { close(); go(item.dataset.route); }));
        body.querySelector('[data-go-workflow]')?.addEventListener('click', () => { close(); navigate('/workflow'); });
      };

      const bindResults = () => {
        body.querySelectorAll('[data-route]').forEach(item => item.addEventListener('click', () => { close(); go(item.dataset.route); }));
        body.querySelectorAll('[data-hot]').forEach(item => item.addEventListener('click', () => {
          input.value = item.dataset.hot;
          keywordNow = item.dataset.hot;
          saveHistory(keywordNow);
          drawResults(keywordNow);
        }));
        tabsBox.querySelectorAll('[data-scope]').forEach(tab => tab.addEventListener('click', () => {
          scope = tab.dataset.scope;
          tabsBox.querySelectorAll('.ov-tab').forEach(t => t.classList.toggle('active', t === tab));
          drawResults(keywordNow);
        }));
      };

      const doSearch = () => {
        keywordNow = input.value.trim();
        if (!keywordNow) { drawDefault(); return; }
        saveHistory(keywordNow);
        scope = 'all';
        drawResults(keywordNow);
      };
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') doSearch(); });
      el.querySelector('#ovSearchGo').addEventListener('click', doSearch);
      if (keywordNow) drawResults(keywordNow); else drawDefault();
      setTimeout(() => input.focus(), 60);
    }
  });
  return m;
}

/* ============================================================
   2. 考勤打卡（Biz.punch + attendance 统计）
   ============================================================ */
function attendanceData() {
  const user = me();
  const all = Biz.all('attendance').filter(a => a.user === user);
  const today = all.find(a => a.date === todayStr()) || null;
  const month = all.filter(a => (a.date || '').slice(0, 7) === todayStr().slice(0, 7));
  const late = month.filter(a => a.status === '迟到').length;
  const days = month.length;
  const hours = month.reduce((s, a) => s + (Number(a.hours) || 0), 0);
  const now = new Date();
  const workdays = [...Array(now.getDate())].filter((_, i) => { const d = new Date(now.getFullYear(), now.getMonth(), i + 1); return d.getDay() !== 0 && d.getDay() !== 6; }).length;
  return {
    all, today, month, late, days, hours,
    rate: workdays ? Math.min(100, +(days / workdays * 100).toFixed(1)) : 0,
    overtime: Math.max(0, +(hours - days * 8).toFixed(1))
  };
}
function last7Days() {
  const days = [];
  const now = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    days.push({ key: UI.fmtDate(d, 'YYYY-MM-DD'), label: ['日', '一', '二', '三', '四', '五', '六'][d.getDay()] });
  }
  return days;
}

export function openAttendance() {
  cleanupDropdowns();
  const m = UI.modal({
    title: '考勤打卡',
    size: 'lg',
    body: '',
    onMount(el, close) {
      const draw = () => {
        const data = attendanceData();
        const user = Biz.currentUser();
        const week = last7Days().map(d => {
          const rec = data.all.find(a => a.date === d.key);
          return { ...d, hours: rec ? (Number(rec.hours) || 0) : 0, rec };
        });
        const maxH = Math.max(10, ...week.map(w => w.hours));
        const now = new Date();
        el.querySelector('.modal-body').innerHTML = `<div class="ov-att">
          <div class="ov-att-left">
            <div class="ov-att-clock-wrap">
              <div class="ov-att-clock" id="ovAttClock">${UI.fmtDate(now, 'HH:mm:ss')}</div>
              <div class="ov-att-date">${UI.fmtDate(now, 'YYYY年MM月DD日')} · ${WEEK[now.getDay()]}</div>
              <div class="ov-att-loc">${icon('map-pin', 13)} 定位：上海市闵行区中建大厦（办公 Wi-Fi） <span class="tag tag-green">已进入考勤范围</span></div>
            </div>
            <div class="ov-att-punch">
              <button class="btn btn-primary btn-lg" data-punch="上班" ${data.today && data.today.clockIn ? 'disabled' : ''}>${icon('check-circle', 16)} ${data.today && data.today.clockIn ? `上班已打卡 ${data.today.clockIn}` : '上班打卡'}</button>
              <button class="btn btn-lg" data-punch="下班" ${data.today && data.today.clockOut ? 'disabled' : ''}>${icon('log-out', 16)} ${data.today && data.today.clockOut ? `下班已打卡 ${data.today.clockOut}` : '下班打卡'}</button>
            </div>
            <div class="ov-att-punch-tip">${icon('info', 13)} 今日上班 ${data.today && data.today.clockIn ? data.today.clockIn : '未打卡'} · 下班 ${data.today && data.today.clockOut ? data.today.clockOut : '未打卡'} · 打卡记录实时写入考勤台账</div>
            <div class="ov-att-rule">
              <div class="ov-att-rule-title">${icon('clock-3', 14)} 考勤规则</div>
              <div class="ov-att-rule-row"><span>工作时间</span><b>09:00 - 18:00</b></div>
              <div class="ov-att-rule-row"><span>打卡范围</span><b>中建大厦（Wi-Fi 定位）</b></div>
              <div class="ov-att-rule-row"><span>考勤状态</span><b>${data.today ? data.today.status || '正常' : '今日未打卡'}</b></div>
              <div class="ov-att-rule-row"><span>当前角色</span><b>${esc(user.dept)} · ${esc(user.role)}</b></div>
            </div>
          </div>
          <div class="ov-att-right">
            <div class="ov-att-sec-title">${icon('calendar-days', 14)} 今日记录<span class="text-3 f11">${todayStr()}</span></div>
            <div class="ov-att-records">${data.today ? `
              <div class="ov-att-record"><div class="ov-att-record-ico in">${icon('arrow-right', 14)}</div>
                <div class="ov-att-record-main"><div class="ov-att-record-label">上班打卡</div><div class="ov-att-record-meta">${esc(data.today.clockIn || '--:--')} · ${esc(data.today.location || '中建大厦')}</div></div>
                <span class="tag ${data.today.status === '迟到' ? 'tag-orange' : 'tag-green'}">${esc(data.today.status || '正常')}</span></div>
              <div class="ov-att-record"><div class="ov-att-record-ico out">${icon('log-out', 14)}</div>
                <div class="ov-att-record-main"><div class="ov-att-record-label">下班打卡</div><div class="ov-att-record-meta">${esc(data.today.clockOut || '--:--')} · ${esc(data.today.location || '中建大厦')}</div></div>
                <span class="tag ${data.today.clockOut ? 'tag-green' : 'tag-gray'}">${data.today.clockOut ? '正常' : '未打卡'}</span></div>
            ` : '<div class="ov-att-record"><div class="ov-att-record-main"><div class="ov-att-record-label">今日暂无打卡记录</div><div class="ov-att-record-meta">点击「上班打卡」开始今日考勤</div></div><span class="tag tag-gray">未打卡</span></div>'}
            </div>
            <div class="ov-att-sec-title">${icon('chart-column', 14)} 本月统计<span class="text-3 f11">${todayStr().slice(0, 7)}</span></div>
            <div class="ov-att-stats">
              ${[
                { v: data.days, u: '天', l: '出勤天数', cls: 'blue' },
                { v: data.late, u: '次', l: '迟到', cls: data.late ? 'orange' : 'green' },
                { v: '0', u: '次', l: '早退', cls: 'green' },
                { v: data.overtime, u: 'h', l: '加班时长', cls: 'orange' },
                { v: Math.max(0, 22 - data.days), u: '天', l: '本月剩余', cls: 'gray' },
                { v: data.rate, u: '%', l: '出勤率', cls: 'blue' }
              ].map(s => `<div class="ov-att-stat ${s.cls}"><div class="v">${s.v}<span>${s.u}</span></div><div class="l">${s.l}</div></div>`).join('')}
            </div>
            <div class="ov-att-sec-title">${icon('chart-bar', 14)} 近 7 天工时<span class="text-3 f11">单位：小时</span></div>
            <div class="ov-att-week">
              ${week.map(w => `<div class="ov-att-bar-item">
                <div class="ov-att-bar-wrap"><div class="ov-att-bar" style="height:${Math.round(w.hours / maxH * 100)}%"><span>${w.hours || ''}</span></div></div>
                <div class="ov-att-bar-label">周${w.label}</div></div>`).join('')}
            </div>
          </div>
        </div>`;
        el.querySelectorAll('[data-punch]').forEach(btn => btn.addEventListener('click', () => {
          if (btn.disabled) { UI.toast('今日该打卡已完成', 'warn'); return; }
          const type = btn.dataset.punch;
          try {
            const rec = Biz.punch(type);
            UI.toast(`${type}打卡成功 · ${type === '上班' ? rec.clockIn : rec.clockOut}`);
            draw();
          } catch (e) { UI.toast(e.message || '打卡失败', 'error'); }
        }));
      };
      draw();
      let clockEl = () => el.querySelector('#ovAttClock');
      const timer = setInterval(() => { const c = clockEl(); if (c) c.textContent = UI.fmtDate(new Date(), 'HH:mm:ss'); }, 1000);
      const escHandler = (e) => { if (e.key === 'Escape') close(); };
      document.addEventListener('keydown', escHandler);
      const mask = el;
      const obs = new MutationObserver(() => {
        if (!document.body.contains(mask)) { clearInterval(timer); document.removeEventListener('keydown', escHandler); obs.disconnect(); }
      });
      obs.observe(document.body, { childList: true });
    }
  });
  return m;
}

/* ============================================================
   3. 消息通知（Biz.myNotices）
   ============================================================ */
const NOTICE_META = {
  '待办': { icon: 'clipboard-list', cls: 'blue' },
  '审批': { icon: 'check-circle', cls: 'green' },
  '预警': { icon: 'triangle-alert', cls: 'red' },
  '公告': { icon: 'flag', cls: 'orange' },
  '系统': { icon: 'settings', cls: 'gray' },
  '抄送': { icon: 'users', cls: 'blue' },
  '流程': { icon: 'git-branch', cls: 'blue' },
  '财务': { icon: 'wallet', cls: 'green' },
  '合同': { icon: 'file-pen-line', cls: 'green' },
  '知识': { icon: 'book-open', cls: 'teal' },
  '行政': { icon: 'building-2', cls: 'orange' },
  '商机': { icon: 'target', cls: 'purple' },
  '工单': { icon: 'headset', cls: 'purple' }
};
const NOTICE_ROUTE = { '待办': '/workflow', '审批': '/workflow', '预警': '/projects', '公告': '/knowledge', '系统': '/platform/settings', '抄送': '/workflow', '流程': '/workflow', '财务': '/finance/center?tab=expense', '合同': '/contracts', '知识': '/knowledge', '行政': '/admin/facility', '商机': '/crm/opportunities', '工单': '/service/tickets' };

export function openNotifications() {
  cleanupDropdowns();
  let tab = '全部';
  const drawer = UI.drawer({
    title: '消息中心',
    width: 470,
    body: `<div class="ov-note">
      <div class="ov-note-toolbar">
        <span class="ov-note-unread">未读 <b id="ovNoteUnread">${Biz.unreadCount()}</b> 条 · 共 ${Biz.myNotices().length} 条</span>
        <span class="spacer"></span>
        <button class="btn btn-ghost btn-sm" id="ovNoteReadAll">${icon('check-check', 13)} 全部已读</button>
      </div>
      <div class="ov-note-tabs" id="ovNoteTabs"></div>
      <div class="ov-note-list" id="ovNoteList"></div>
    </div>`,
    foot: `<button class="btn btn-ghost btn-sm" id="ovNoteSetting">${icon('settings', 13)} 消息设置</button><span class="spacer"></span><button class="btn" data-close>关闭</button>`,
    onMount(el, close) {
      const listEl = el.querySelector('#ovNoteList');
      const tabsEl = el.querySelector('#ovNoteTabs');
      const unreadEl = el.querySelector('#ovNoteUnread');
      const drawTabs = () => {
        const notices = Biz.myNotices();
        const types = ['全部', ...Object.keys(NOTICE_META).filter(t => notices.some(n => n.type === t))];
        if (!types.includes(tab)) tab = '全部';
        tabsEl.innerHTML = types.map(t => {
          const count = t === '全部' ? notices.length : notices.filter(n => n.type === t).length;
          const unread = t === '全部' ? notices.filter(n => !n.read).length : notices.filter(n => n.type === t && !n.read).length;
          return `<span class="ov-note-tab ${t === tab ? 'active' : ''}" data-note-tab="${esc(t)}">${esc(t)}<span class="tab-count">${count}</span>${unread ? '<i class="ov-note-tab-dot"></i>' : ''}</span>`;
        }).join('');
      };
      const draw = () => {
        const notices = Biz.myNotices().filter(n => tab === '全部' || n.type === tab);
        drawTabs();
        listEl.innerHTML = notices.length ? notices.map(n => {
          const meta = NOTICE_META[n.type] || NOTICE_META['系统'];
          return `<div class="ov-note-item ${n.read ? 'read' : ''}" data-note-id="${esc(n.id)}">
            <div class="ov-note-ico ${meta.cls}">${icon(meta.icon, 16)}</div>
            <div class="ov-note-main">
              <div class="ov-note-title">${esc(n.title)}</div>
              <div class="ov-note-meta">${esc(n.type)}<span class="kn-sep">·</span>${esc(n.time)}${n.detail ? `<span class="kn-sep">·</span>${esc(n.detail)}` : ''}${n.read ? '' : '<span class="ov-note-unread-dot"></span>'}</div>
            </div>
            <span class="ov-note-go">${icon('chevron-right', 13)}</span>
          </div>`;
        }).join('') : UI.empty(tab === '全部' ? '暂无消息通知' : `暂无「${tab}」类型消息`, '新的业务消息将实时推送到这里', 'bell');
        unreadEl.textContent = Biz.unreadCount();
        listEl.querySelectorAll('[data-note-id]').forEach(item => item.addEventListener('click', () => {
          const id = item.dataset.noteId;
          const notice = Biz.myNotices().find(n => n.id === id);
          if (!notice) return;
          Biz.markNoticeRead(id);
          syncTopbarNotices();
          close();
          UI.toast('已标记为已读，正在打开关联业务');
          const route = notice.link || NOTICE_ROUTE[notice.type];
          if (route) setTimeout(() => go(route), 220);
        }));
      };
      draw();
      tabsEl.addEventListener('click', (e) => {
        const t = e.target.closest('[data-note-tab]');
        if (!t) return;
        tab = t.dataset.noteTab;
        draw();
      });
      el.querySelector('#ovNoteReadAll').addEventListener('click', () => {
        const before = Biz.unreadCount();
        Biz.markAllNoticesRead();
        syncTopbarNotices();
        draw();
        UI.toast(before ? `已将 ${before} 条消息标记为已读` : '当前没有未读消息');
      });
      el.querySelector('#ovNoteSetting').addEventListener('click', () => UI.toast('消息提醒设置：待办、审批、预警、抄送通知均已开启'));
    }
  });
  return drawer;
}

/* ============================================================
   4. 中建数智助手（Biz 实时数据问答）
   ============================================================ */
function suggestions() {
  return [
    '我还有多少待办流程？',
    '本月合同签约与回款情况？',
    '哪些项目存在风险？',
    '帮我起草一份会议通知',
    '知识库最近有哪些新文档？',
    '本月我的考勤情况怎么样？'
  ];
}
function assistantAnswer(q) {
  const text = String(q || '');
  const has = (re) => re.test(text);
  const s = Biz.stats();
  const fs = Biz.flowStats();
  const todo = Biz.myTasks('todo');
  const contracts = Biz.all('contracts');
  const riskProjects = Biz.all('projects').filter(p => p.risk || p.riskLevel === '高风险' || p.riskLevel === '中风险');
  const docs = Biz.all('knowledgeDocs');
  const att = attendanceData();

  if (has(/你好|您好|hi|hello|在吗/i)) {
    return {
      html: `您好，我是<b>中建数智助手</b>，已直连业务中台（客户、商机、合同、项目、采购、财务、流程、知识库、考勤）。当前平台有 <b>${todo.length} 条</b>待办流程、<b>${contracts.length} 份</b>合同、<b>${Biz.all('projects').length} 个</b>在管项目、<b>${docs.length} 篇</b>知识文档。您可以直接提问。`,
      sources: ['业务中台'], actions: [{ label: '打开流程中心', route: '/workflow' }]
    };
  }
  if (has(/待办|审批|流程|办理/)) {
    const first = todo[0];
    return {
      html: `您当前有 <b>${todo.length} 条待办流程</b>，平台在办流程实例 <b>${fs.running}</b> 个，累计发起 ${fs.total} 个。${first ? `<br><br>最紧急的一条：「${esc(first.title)}」<br>类型：${esc(first.category)} · 当前节点：${esc(first.nodeName)} · 发起人：${esc(first.initiator)}` : '<br><br>当前没有待办流程。'}`,
      sources: ['流程引擎', '工作台'],
      actions: [{ label: '前往流程中心', route: '/workflow' }, { label: '查看流程监控', route: '/workflow?tab=monitor' }]
    };
  }
  if (has(/合同|签约|回款|收款|开票/)) {
    const total = contracts.reduce((sum, c) => sum + (Number(c.amount) || 0), 0);
    const received = contracts.reduce((sum, c) => sum + (Number(c.received) || 0), 0);
    const rate = total ? +(received / total * 100).toFixed(1) : 0;
    const running = contracts.filter(c => c.status === '执行中').length;
    return {
      html: `平台合同共 <b>${contracts.length} 份</b>，合同总额 <b>${(total / 10000).toFixed(2)} 万元</b>；已回款 <b>${(received / 10000).toFixed(2)} 万元</b>，整体回款率 <b>${rate}%</b>。<br><br>其中执行中 ${running} 份、已生效 ${contracts.filter(c => c.status === '已生效').length} 份、已完成 ${contracts.filter(c => c.status === '已完成' || c.status === '已归档').length} 份。合同审批全部通过后会自动回写合同状态并生成项目草稿。`,
      sources: ['合同中心', '财务资金部'],
      actions: [{ label: '查看合同中心', route: '/contracts' }]
    };
  }
  if (has(/风险|预警|逾期|延期/)) {
    const top = riskProjects.slice(0, 3).map(p => `「${esc(p.name)}」(${esc(p.status)} · 进度 ${p.progress}%)`).join('、');
    return {
      html: `当前平台识别 <b>${riskProjects.length} 个风险项目</b>${riskProjects.length ? '：<br>' + riskProjects.slice(0, 3).map((p, i) => `${i + 1}. ${esc(p.name)} · 进度 ${p.progress}% · 负责人 ${esc(p.manager)}`).join('<br>') : '。'}<br><br>另有 <b>${contracts.filter(c => c.riskLevel && c.riskLevel !== '低风险').length} 份</b>合同标记为中/高风险，建议优先跟进回款与履约节点。${top ? '' : ''}`,
      sources: ['项目中心', '合同中心'],
      actions: [{ label: '查看项目中心', route: '/projects' }]
    };
  }
  if (has(/客户|商机/)) {
    const customers = Biz.all('customers');
    return {
      html: `平台客户共 <b>${customers.length} 家</b>，其中 A 类客户 ${customers.filter(c => c.level === 'A').length} 家；商机 <b>${Biz.all('opportunities').length} 条</b>，预计金额合计 ${(Biz.all('opportunities').reduce((sum, o) => sum + (o.amount || 0), 0) / 10000).toFixed(2)} 万元。<br><br>客户跟进情况可直接在客户中心查看 360° 视图与跟进记录。`,
      sources: ['客户中心', '商机管道'],
      actions: [{ label: '查看客户中心', route: '/crm/customers' }, { label: '查看商机管道', route: '/crm/opportunities' }]
    };
  }
  if (has(/项目|交付|进度/)) {
    const projects = Biz.all('projects');
    const done = projects.filter(p => p.progress >= 100 || p.status === '已完成').length;
    return {
      html: `平台在管项目 <b>${projects.length} 个</b>，已完成 ${done} 个，平均进度 <b>${(projects.reduce((sum, p) => sum + (p.progress || 0), 0) / Math.max(1, projects.length)).toFixed(1)}%</b>。<br><br>${projects.slice(0, 3).map(p => `· ${esc(p.name)}：${p.progress}%（${esc(p.stage || p.status)}）`).join('<br>')}`,
      sources: ['项目中心'],
      actions: [{ label: '查看项目中心', route: '/projects' }]
    };
  }
  if (has(/知识|文档|方案|案例/)) {
    const hot = docs.slice().sort((a, b) => (b.views || 0) - (a.views || 0))[0];
    return {
      html: `知识文档中心现有 <b>${docs.length} 篇</b>知识资产（已发布 ${docs.filter(d => d.status === '已发布').length} 篇），累计下载 ${num(docs.reduce((sum, d) => sum + (d.downloads || 0), 0))} 次。${hot ? `<br><br>浏览量最高：「${esc(hot.title)}」（${num(hot.views)} 次浏览 · ${esc(hot.category)}）` : ''}`,
      sources: ['知识文档中心'],
      actions: [{ label: '前往知识文档', route: '/knowledge' }]
    };
  }
  if (has(/考勤|出勤|打卡|请假/)) {
    return {
      html: `您本月出勤 <b>${att.days} 天</b>，迟到 ${att.late} 次，累计工时 ${att.hours.toFixed(1)} 小时，出勤率 <b>${att.rate}%</b>。<br><br>今日${att.today ? `：上班 ${esc(att.today.clockIn || '未打卡')} · 下班 ${esc(att.today.clockOut || '未打卡')} · 状态 ${esc(att.today.status || '正常')}` : '暂无打卡记录，可点击顶部「考勤」完成打卡'}。`,
      sources: ['人事中心', '考勤台账'],
      actions: [{ label: '打开考勤打卡', attendance: true }]
    };
  }
  if (has(/会议|通知|起草|邮件/)) {
    const draft = `中建数智平台 2026 年 11 月经营分析会通知\n时间：2026-11-20（周五）14:00-16:00\n地点：中建数智大厦 A 座 15F 第一会议室\n参会：数字化管理部、市场营销部、项目管理部、财务资金部负责人\n议题：1. 本月合同签约与回款情况；2. 重点项目交付风险与处置；3. 2027 年数字化预算编制。\n请各部门于会前提交汇报材料，联系人：${me()}。`;
    return {
      html: `已根据平台当前数据为您起草会议通知：<br><br><div class="ov-as-draft">${esc(draft).replace(/\n/g, '<br>')}</div>`,
      sources: ['智能助手 · 文档生成'],
      actions: [{ label: '复制通知内容', copy: draft }, { label: '发起会议流程', route: '/workflow' }]
    };
  }
  if (has(/消息|通知|未读/)) {
    return {
      html: `您有 <b>${Biz.unreadCount()} 条未读消息</b>，消息中心累计 ${Biz.myNotices().length} 条，类型包括待办、审批、预警、公告、抄送、财务、合同等。`,
      sources: ['消息中心'], actions: [{ label: '打开消息中心', notifications: true }]
    };
  }
  if (has(/角色|权限/)) {
    const u = Biz.currentUser();
    const perms = Biz.rolePermissions(u.role);
    return {
      html: `当前登录人 <b>${esc(u.name)}</b>（${esc(u.dept)} · ${esc(u.role)}），权限范围：<b>${perms.includes('*') ? '全部模块（系统管理员）' : perms.join('、')}</b>。<br><br>可在个人中心或右上角头像菜单切换演示角色，实时体验不同角色的菜单与页面权限差异。`,
      sources: ['权限中心'], actions: [{ label: '打开个人中心', profile: true }]
    };
  }
  return {
    html: `已为您检索业务中台实时数据：当前有 <b>${todo.length} 条待办流程</b>、<b>${contracts.length} 份合同</b>、<b>${Biz.all('projects').length} 个在管项目</b>、<b>${docs.length} 篇知识文档</b>、<b>${Biz.all('customers').length} 家客户</b>。<br><br>您可以继续询问「本月签约与回款」「项目风险」「我的待办」「起草会议通知」「本月考勤」等问题。`,
    sources: ['业务中台'], actions: []
  };
}

export function openAssistant() {
  cleanupDropdowns();
  const drawer = UI.drawer({
    title: '中建数智助手',
    width: 500,
    body: `<div class="ov-as">
      <div class="ov-as-hero">
        <div class="ov-as-logo">${icon('sparkles', 22)}</div>
        <div class="ov-as-hero-main">
          <div class="ov-as-hero-title">中建数智助手<span class="tag tag-blue">业务中台在线</span></div>
          <div class="ov-as-hero-sub">AI 业务助理 · 直连流程 / 合同 / 项目 / 客户 / 知识库 / 考勤实时数据</div>
        </div>
        <button class="icon-btn" id="ovAsClear" title="清空对话">${icon('refresh-cw', 15)}</button>
      </div>
      <div class="ov-as-suggest-wrap">
        <div class="ov-as-suggest-head"><span>${icon('wand-sparkles', 13)} 猜你想问</span><span class="ov-as-refresh" id="ovAsRefresh">换一批 ${icon('refresh-cw', 11)}</span></div>
        <div class="ov-as-suggest" id="ovAsSuggest"></div>
      </div>
      <div class="ov-as-msgs" id="ovAsMsgs"></div>
      <div class="ov-as-inputbar">
        <input class="input" id="ovAsInput" placeholder="输入您的问题，如：本月合同签约与回款情况？" autocomplete="off">
        <button class="btn btn-primary" id="ovAsSend">${icon('send', 15)} 发送</button>
      </div>
      <div class="ov-as-foot">${icon('shield-check', 12)} 答复基于业务中台实时数据（Biz）生成 · 数据更新至 ${UI.fmtDate(new Date(), 'YYYY-MM-DD HH:mm')}</div>
    </div>`,
    onMount(el, close) {
      const msgs = el.querySelector('#ovAsMsgs');
      const input = el.querySelector('#ovAsInput');
      const suggestWrap = el.querySelector('#ovAsSuggest');
      let offset = 0;
      let turn = 0;
      const drawSuggest = () => {
        const list = suggestions();
        suggestWrap.innerHTML = [0, 1, 2, 3].map(i => list[(offset + i) % list.length]).map(q => `<span class="ov-as-chip" data-q="${esc(q)}">${esc(q)}</span>`).join('');
        suggestWrap.querySelectorAll('[data-q]').forEach(chip => chip.addEventListener('click', () => send(chip.dataset.q)));
      };
      el.querySelector('#ovAsRefresh').addEventListener('click', () => { offset = (offset + 4) % suggestions().length; drawSuggest(); });
      const scrollBottom = () => { msgs.scrollTop = msgs.scrollHeight; };
      const appendBot = (answer, typing) => {
        const div = document.createElement('div');
        div.className = 'ov-as-msg bot';
        div.innerHTML = `<div class="ov-as-avatar">${icon('sparkles', 13)}</div>
          <div class="ov-as-bubble">
            <div class="ov-as-text">${answer.html}</div>
            ${answer.sources && answer.sources.length ? `<div class="ov-as-sources">${icon('database', 11)} 数据来源：${answer.sources.map(s => `<span>${esc(s)}</span>`).join('')}</div>` : ''}
            ${answer.actions && answer.actions.length ? `<div class="ov-as-actions">${answer.actions.map((a, i) => `<span class="ov-as-action" data-action="${i}">${esc(a.label)}${icon('chevron-right', 11)}</span>`).join('')}</div>` : ''}
          </div>`;
        msgs.appendChild(div);
        div.querySelectorAll('[data-action]').forEach(btn => btn.addEventListener('click', () => {
          const act = answer.actions[Number(btn.dataset.action)];
          if (!act) return;
          if (act.copy) {
            try { navigator.clipboard.writeText(act.copy); UI.toast('内容已复制到剪贴板'); } catch (e) { UI.toast('复制失败，请手动选择文本复制', 'warn'); }
          } else if (act.attendance) { close(); openAttendance(); }
          else if (act.notifications) { close(); openNotifications(); }
          else if (act.profile) { close(); openPersonalCenter(); }
          else if (act.route) { close(); navigate(act.route); }
        }));
        scrollBottom();
      };
      const appendUser = (q) => {
        msgs.insertAdjacentHTML('beforeend', `<div class="ov-as-msg user"><div class="ov-as-bubble">${esc(q)}</div><div class="ov-as-avatar user">${UI.avatar(me(), 'sm')}</div></div>`);
        scrollBottom();
      };
      const send = (q) => {
        const question = String(q || input.value || '').trim();
        if (!question) return;
        input.value = '';
        turn += 1;
        appendUser(question);
        const typing = document.createElement('div');
        typing.className = 'ov-as-msg bot ov-as-typing';
        typing.innerHTML = `<div class="ov-as-avatar">${icon('sparkles', 13)}</div><div class="ov-as-bubble"><span class="ov-dot"></span><span class="ov-dot"></span><span class="ov-dot"></span></div>`;
        msgs.appendChild(typing);
        scrollBottom();
        setTimeout(() => {
          typing.remove();
          appendBot(assistantAnswer(question));
          if (turn === 1) UI.toast('中建数智助手已接入业务中台实时数据');
        }, 480 + Math.random() * 360);
      };
      const welcome = {
        html: `您好，我是<b>中建数智助手</b>，已接入中建数智平台业务中台，可为您提供流程审批、合同回款、项目风险、客户商机、知识检索、考勤统计等实时问答与文档生成。请选择下方问题或直接输入需求。`,
        sources: ['业务中台'], actions: []
      };
      appendBot(welcome);
      drawSuggest();
      el.querySelector('#ovAsSend').addEventListener('click', () => send());
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') send(); });
      el.querySelector('#ovAsClear').addEventListener('click', () => {
        msgs.innerHTML = '';
        turn = 0;
        appendBot(welcome);
        UI.toast('对话已清空');
      });
      setTimeout(() => input.focus(), 80);
    }
  });
  return drawer;
}

/* ============================================================
   5. 个人中心（真实账号 / 权限 / 统计）
   ============================================================ */
const PREF_DEFAULT = { twoFactor: false, remindTodo: true, remindNotice: true, remindKnowledge: false, fontSize: 'normal', language: '简体中文' };

function myStats() {
  const docs = Biz.all('knowledgeDocs');
  return {
    todo: Biz.myTasks('todo').length,
    done: Biz.myTasks('done').length,
    flows: Biz.myInstances().length,
    fav: docs.filter(d => (d.favoriteUsers || []).includes(me())).length,
    unread: Biz.unreadCount(),
    role: Biz.currentUser().role
  };
}

export function openPersonalCenter() {
  cleanupDropdowns();
  const user = Biz.currentUser();
  const su = store.user || {};
  const pref = { ...PREF_DEFAULT, ...readLS(LS_PREF, {}) };
  const stats = myStats();
  const m = UI.modal({
    title: '个人中心',
    size: 'lg',
    body: `<div class="ov-pc">
      <aside class="ov-pc-side">
        <div class="ov-pc-hero">
          ${UI.avatar(user.name, 'xl')}
          <div class="ov-pc-hero-name">${esc(user.name)}<span class="tag tag-blue">${esc(user.role)}</span></div>
          <div class="ov-pc-hero-sub">${esc(user.dept)} · ${esc(su.post || '业务经理')}</div>
          <div class="ov-pc-hero-sub">${esc(su.company || '中建数智科技有限公司')}</div>
        </div>
        <div class="ov-pc-info">
          <div class="ov-pc-info-row"><span>登录账号</span><b>${esc(user.loginId)}</b></div>
          <div class="ov-pc-info-row"><span>手机号码</span><b>${esc(su.phone || '138****6688')}</b></div>
          <div class="ov-pc-info-row"><span>电子邮箱</span><b>${esc(su.email || 'chenyifan@demo.com')}</b></div>
          <div class="ov-pc-info-row"><span>权限范围</span><b>${esc(user.role === '系统管理员' ? '全部模块' : '按角色授权')}</b></div>
        </div>
        <div class="ov-pc-stats">
          <div><b>${stats.todo}</b><span>待办流程</span></div>
          <div><b>${stats.done}</b><span>已办流程</span></div>
          <div><b>${stats.fav}</b><span>知识收藏</span></div>
        </div>
        <div class="ov-pc-sec">
          <div class="ov-pc-sec-title">${icon('shield-check', 13)} 账号状态</div>
          <div class="ov-pc-tags"><span class="tag tag-green">三级等保</span><span class="tag tag-blue">手机已绑定</span><span class="tag ${pref.twoFactor ? 'tag-green' : 'tag-gray'}">双因素${pref.twoFactor ? '已开启' : '未开启'}</span></div>
          <div class="ov-pc-login-tip">${icon('clock', 12)} 本次登录：${UI.fmtDate(new Date(), 'YYYY-MM-DD HH:mm')} · 上海</div>
          <div class="ov-pc-login-tip">${icon('mail', 12)} 未读消息 ${stats.unread} 条 · 我发起的流程 ${stats.flows} 个</div>
        </div>
      </aside>
      <section class="ov-pc-main">
        <div class="tabs-line ov-pc-tabs" id="ovPcTabs">
          <div class="tab active" data-pc-tab="profile">个人资料</div>
          <div class="tab" data-pc-tab="security">账号安全</div>
          <div class="tab" data-pc-tab="pref">偏好设置</div>
          <div class="tab" data-pc-tab="role">角色与权限</div>
        </div>
        <div class="ov-pc-content" id="ovPcContent"></div>
      </section>
    </div>`,
    foot: `<button class="btn btn-ghost ov-pc-logout" id="ovPcLogout">${icon('log-out', 14)} 退出登录</button>
      <span class="spacer"></span>
      <button class="btn" data-close>关闭</button>
      <button class="btn btn-primary" id="ovPcSave">${icon('save', 14)} 保存设置</button>`,
    onMount(el, close) {
      const content = el.querySelector('#ovPcContent');
      const tabsBox = el.querySelector('#ovPcTabs');
      let tab = 'profile';
      const profileHTML = () => `<div class="ov-pc-sec-title">${icon('id-card', 14)} 基本信息</div>
        <div class="form-grid">
          ${UI.formItem('姓名', `<input class="input" id="pcName" value="${esc(user.name)}" disabled>`)}
          ${UI.formItem('平台角色', `<input class="input" value="${esc(user.role)}" disabled>`)}
          ${UI.formItem('所属部门', `<input class="input" id="pcDept" value="${esc(user.dept)}" disabled>`)}
          ${UI.formItem('岗位', `<input class="input" id="pcPost" value="${esc(su.post || '业务经理')}">`)}
          ${UI.formItem('手机号码', `<input class="input" id="pcPhone" value="${esc(su.phone || '138****6688')}">`)}
          ${UI.formItem('电子邮箱', `<input class="input" id="pcEmail" value="${esc(su.email || 'chenyifan@demo.com')}">`)}
          ${UI.formItem('办公地点', `<input class="input" id="pcOffice" value="中建数智大厦 A 座 15F · 工位 A-1526">`)}
          ${UI.formItem('直属上级', `<input class="input" value="周婉婷 · 数字化管理部" disabled>`)}
        </div>
        ${UI.formItem('个人简介', `<textarea class="textarea" id="pcBio" placeholder="请输入个人简介...">负责中建数智平台业务流程设计、流程引擎与知识文档运营，主导智慧工地、合同全生命周期等数字化项目落地。</textarea>`)}
        <div class="notice-bar mt12">${icon('info', 14)} 姓名、部门、角色由组织权限中心统一维护，如需调整请联系系统管理员。</div>`;
      const securityHTML = () => `<div class="ov-pc-sec-title">${icon('shield-check', 14)} 账号安全</div>
        <div class="ov-pc-list">
          ${[
            { t: '登录密码', d: '上次修改：2026-08-12 · 建议每 90 天更新一次', v: '安全', cls: 'green', act: '修改密码' },
            { t: '手机绑定', d: `${esc(su.phone || '138****6688')} · 已通过短信验证`, v: '已绑定', cls: 'blue', act: '更换手机' },
            { t: '邮箱绑定', d: `${esc(su.email || 'chenyifan@demo.com')} · 用于接收流程与预警提醒`, v: '已绑定', cls: 'blue', act: '更换邮箱' }
          ].map(it => `<div class="ov-pc-list-item">
            <div class="ov-pc-list-main"><div class="ov-pc-list-title">${it.t}</div><div class="ov-pc-list-desc">${it.d}</div></div>
            <span class="tag tag-${it.cls}">${it.v}</span>
            <button class="btn btn-sm" data-sec-act="${esc(it.act)}">${it.act}</button>
          </div>`).join('')}
          <div class="ov-pc-list-item">
            <div class="ov-pc-list-main"><div class="ov-pc-list-title">双因素认证</div><div class="ov-pc-list-desc">开启后登录需额外验证手机动态码，提升账号安全性</div></div>
            <span class="tag ${pref.twoFactor ? 'tag-green' : 'tag-gray'}">${pref.twoFactor ? '已开启' : '未开启'}</span>
            ${UI.switchEl(pref.twoFactor).replace('data-switch', 'data-pref="twoFactor"')}
          </div>
        </div>
        <div class="ov-pc-sec-title">${icon('monitor', 14)} 登录设备</div>
        <div class="ov-pc-devices">
          ${[
            { n: 'Chrome · macOS', ip: '10.18.36.28 · 上海', time: '当前在线', cur: true },
            { n: '企业微信 · iPhone 15', ip: '10.18.42.117 · 上海', time: '2026-11-17 09:12', cur: false }
          ].map(dv => `<div class="ov-pc-device">
            <div class="ov-pc-device-ico">${icon(dv.cur ? 'monitor' : 'smartphone', 15)}</div>
            <div class="ov-pc-device-main"><div class="ov-pc-device-name">${dv.n}${dv.cur ? '<span class="tag tag-green">当前设备</span>' : ''}</div><div class="ov-pc-device-meta">${dv.ip} · ${dv.time}</div></div>
            ${dv.cur ? '' : '<button class="btn btn-xs" data-device-out="1">退出</button>'}
          </div>`).join('')}
        </div>`;
      const prefHTML = () => `<div class="ov-pc-sec-title">${icon('sliders-horizontal', 14)} 外观与主题</div>
        <div class="ov-pc-themes">
          ${[{ name: '中建蓝', color: '#1f6fd6' }, { name: '青绿', color: '#0b6e63' }, { name: '深棕', color: '#8a4b12' }].map(t => `<div class="ov-pc-theme ${(store.state.settings.themeColor || '#1f6fd6') === t.color ? 'active' : ''}" data-theme-color="${t.color}">
            <span class="ov-pc-swatch" style="background:${t.color}"></span><span>${t.name}</span>
            ${(store.state.settings.themeColor || '#1f6fd6') === t.color ? `<span class="ov-pc-theme-check">${icon('check', 12)}</span>` : ''}
          </div>`).join('')}
        </div>
        <div class="ov-pc-sec-title">${icon('bell', 14)} 消息提醒</div>
        <div class="ov-pc-list">
          ${[
            { key: 'remindTodo', t: '流程待办提醒', d: '新待办、催办、超期预警通过站内消息推送' },
            { key: 'remindNotice', t: '系统公告提醒', d: '平台升级、安全公告与运维通知' },
            { key: 'remindKnowledge', t: '知识推荐提醒', d: '订阅主题下的新文档发布时推送通知' }
          ].map(it => `<div class="ov-pc-list-item">
            <div class="ov-pc-list-main"><div class="ov-pc-list-title">${it.t}</div><div class="ov-pc-list-desc">${it.d}</div></div>
            ${UI.switchEl(!!pref[it.key]).replace('data-switch', `data-pref="${it.key}"`)}
          </div>`).join('')}
        </div>
        <div class="ov-pc-sec-title">${icon('settings-2', 14)} 其他偏好</div>
        <div class="form-grid">
          ${UI.formItem('界面字号', `<div class="segmented" id="pcFontSize">${['标准', '较大'].map((f, i) => `<span class="seg-item ${(pref.fontSize === 'normal' ? 0 : 1) === i ? 'active' : ''}" data-font="${i === 0 ? 'normal' : 'large'}">${f}</span>`).join('')}</div>`)}
          ${UI.formItem('系统语言', UI.select({ options: ['简体中文', '繁體中文', 'English'], value: pref.language, name: 'pcLanguage' }))}
        </div>`;
      const roleHTML = () => {
        const roles = Biz.roles();
        const u = Biz.currentUser();
        const perms = Biz.rolePermissions(u.role);
        const labels = Biz.permissionLabels();
        return `<div class="ov-pc-sec-title">${icon('user-cog', 14)} 当前角色与权限</div>
          <div class="notice-bar">${icon('info', 14)} 当前角色：<b>${esc(u.role)}</b> · ${perms.includes('*') ? '拥有全部模块权限' : '共授权 ' + perms.length + ' 个模块'}（角色由组织权限中心统一维护）</div>
          <div class="ov-pc-perm-list">${perms.includes('*')
            ? Object.values(labels).map(l => `<span class="tag tag-green">${esc(l)}</span>`).join('')
            : perms.map(p => `<span class="tag tag-blue">${esc(labels[p.split('.')[0]] || p)}</span>`).join('')}</div>
          <div class="ov-pc-sec-title">${icon('refresh-cw', 14)} 切换演示角色（真实生效）</div>
          <div class="ov-pc-roles">${roles.map(r => `<div class="ov-pc-role ${r === u.role ? 'active' : ''}" data-role="${esc(r)}">
            <div class="ov-pc-role-name">${esc(r)}${r === u.role ? '<span class="tag tag-green">当前</span>' : ''}</div>
            <div class="ov-pc-role-desc">${esc((Biz.rolePermissions(r).includes('*') ? '全部模块' : (Biz.rolePermissions(r).length + ' 个模块权限')))}</div>
          </div>`).join('')}</div>
          <div class="notice-bar mt12">${icon('info', 14)} 切换角色后页面菜单与按钮权限将按新角色实时生效（当前演示环境会刷新页面）。</div>`;
      };
      const draw = () => {
        if (tab === 'profile') content.innerHTML = profileHTML();
        else if (tab === 'security') content.innerHTML = securityHTML();
        else if (tab === 'pref') content.innerHTML = prefHTML();
        else content.innerHTML = roleHTML();
        bindContent();
      };
      const bindContent = () => {
        content.querySelectorAll('[data-sec-act]').forEach(btn => btn.addEventListener('click', () => {
          const act = btn.dataset.secAct;
          if (act === '修改密码') {
            UI.modal({
              title: '修改登录密码', size: 'sm',
              body: `${UI.formItem('当前密码', '<input class="input" type="password" placeholder="请输入当前密码">')}
                ${UI.formItem('新密码', '<input class="input" type="password" placeholder="8-20 位，包含字母与数字">')}
                ${UI.formItem('确认新密码', '<input class="input" type="password" placeholder="请再次输入新密码">')}`,
              foot: `<button class="btn" data-close>取消</button><button class="btn btn-primary" id="pwdOk">确认修改</button>`,
              onMount(inner, innerClose) {
                inner.querySelector('#pwdOk').addEventListener('click', () => {
                  innerClose();
                  Biz.audit('安全', `${me()} 修改登录密码`);
                  UI.toast('登录密码修改成功，请使用新密码重新登录');
                });
              }
            });
          } else {
            Biz.audit('安全', `${me()} 发起「${act}」操作`);
            UI.toast(`已打开「${act}」验证流程，请按提示完成身份验证`);
          }
        }));
        content.querySelectorAll('[data-pref]').forEach(sw => sw.addEventListener('click', () => {
          const key = sw.dataset.pref;
          pref[key] = !pref[key];
          sw.classList.toggle('on', pref[key]);
          writeLS(LS_PREF, pref);
          UI.toast(`${sw.closest('.ov-pc-list-item').querySelector('.ov-pc-list-title').textContent}已${pref[key] ? '开启' : '关闭'}`);
          if (key === 'twoFactor') draw();
        }));
        content.querySelectorAll('[data-theme-color]').forEach(item => item.addEventListener('click', () => {
          store.updateSettings({ themeColor: item.dataset.themeColor });
          applyTheme(store.state.settings);
          Biz.audit('系统设置', `切换主题色为 ${item.dataset.themeColor}`);
          draw();
          UI.toast('平台主题色已更新');
        }));
        content.querySelectorAll('[data-font]').forEach(seg => seg.addEventListener('click', () => {
          pref.fontSize = seg.dataset.font;
          writeLS(LS_PREF, pref);
          content.querySelectorAll('[data-font]').forEach(x => x.classList.toggle('active', x === seg));
          UI.toast(`界面字号已切换为${seg.textContent}`);
        }));
        content.querySelectorAll('[data-device-out]').forEach(btn => btn.addEventListener('click', () => {
          btn.closest('.ov-pc-device').remove();
          Biz.audit('安全', '退出远端登录设备');
          UI.toast('该设备已退出登录');
        }));
        content.querySelectorAll('[data-role]').forEach(item => item.addEventListener('click', () => {
          const role = item.dataset.role;
          if (role === Biz.currentUser().role) return;
          UI.confirm({
            title: '切换演示角色', text: `确定切换为「${esc(role)}」吗？<div class="text-3 f12 mt8">切换后菜单与页面权限将按新角色生效，方便演示不同岗位权限差异。</div>`,
            okText: '切换并刷新',
            onOk() {
              Biz.setRole(role);
              UI.toast('已切换角色：' + role);
              setTimeout(() => location.reload(), 500);
            }
          });
        }));
        content.querySelector('[name="pcLanguage"]')?.addEventListener('change', (e) => { pref.language = e.target.value; writeLS(LS_PREF, pref); });
      };
      tabsBox.addEventListener('click', (e) => {
        const t = e.target.closest('[data-pc-tab]');
        if (!t || t.dataset.pcTab === tab) return;
        tab = t.dataset.pcTab;
        tabsBox.querySelectorAll('.tab').forEach(x => x.classList.toggle('active', x === t));
        draw();
      });
      draw();

      el.querySelector('#ovPcSave').addEventListener('click', () => {
        if (tab === 'profile' && store.state.user) {
          const post = content.querySelector('#pcPost')?.value.trim();
          const phone = content.querySelector('#pcPhone')?.value.trim();
          const email = content.querySelector('#pcEmail')?.value.trim();
          if (post) store.state.user.post = post;
          if (phone) store.state.user.phone = phone;
          if (email) store.state.user.email = email;
          store.save();
          Biz.audit('个人中心', `${me()} 更新个人资料`);
        }
        writeLS(LS_PREF, pref);
        Biz.audit('个人中心', `${me()} 保存${tab === 'profile' ? '个人资料' : tab === 'security' ? '账号安全' : tab === 'pref' ? '偏好设置' : '角色权限'}设置`);
        UI.toast('设置已保存');
      });
      el.querySelector('#ovPcLogout').addEventListener('click', () => {
        UI.confirm({
          title: '退出登录', danger: true, okText: '退出登录',
          text: '确定要退出中建数智平台吗？',
          onOk() {
            close();
            store.logout();
            UI.toast('已安全退出中建数智平台');
            setTimeout(() => { location.hash = '#/login'; location.reload(); }, 320);
          }
        });
      });
    }
  });
  return m;
}

/* ---------------- 顶栏搜索增强：接管顶栏搜索入口 ---------------- */
function hijackTopSearch() {
  if (window.__zjTopSearchEnhanced) return;
  window.__zjTopSearchEnhanced = true;
  document.addEventListener('click', (e) => {
    const btn = e.target.closest && e.target.closest('#globalSearchBtn');
    if (!btn) return;
    e.preventDefault();
    e.stopPropagation();
    openSearch(document.querySelector('#globalSearchInput')?.value || '');
  }, true);
  document.addEventListener('keydown', (e) => {
    const input = e.target.closest && e.target.closest('#globalSearchInput');
    const shortcut = (e.metaKey || e.ctrlKey) && String(e.key).toLowerCase() === 'k';
    if (!(input && e.key === 'Enter') && !shortcut) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    openSearch(input?.value || '');
  }, true);
}
hijackTopSearch();

export default { openSearch, openAttendance, openNotifications, openAssistant, openPersonalCenter };
