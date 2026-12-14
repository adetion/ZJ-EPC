<template>
  <view class="app-page lead me-page">
    <AppHeader title="我的" subtitle="PERSONAL CENTER · 领导决策驾驶舱" :show-bell="true" :bell-count="unread" />

    <view class="page-pad">
      <!-- 用户卡 -->
      <view class="user-card">
        <view class="uc-glow"></view>
        <view class="uc-top">
          <view class="uc-avatar">{{ user.avatar }}</view>
          <view class="grow uc-info">
            <view class="uc-name">{{ user.name }}<text class="uc-role-tag">{{ user.role }}</text></view>
            <view class="uc-title">{{ user.title }}</view>
            <view class="uc-dept"><image class="uc-dept-ico" :src="icons.team" />{{ user.dept }}</view>
          </view>
          <view class="uc-setting" @tap="goSettings">
            <image class="uc-setting-ico" :src="icons.gear" />
          </view>
        </view>
        <view class="uc-bottom">
          <view class="uc-badge" v-if="unread > 0"><text class="uc-badge-num">{{ unread }}</text> 条未读消息</view>
          <view class="uc-badge quiet" v-else>消息已全部读完</view>
          <view class="uc-live"><text class="live-dot"></text>演示账号在线</view>
        </view>
      </view>

      <!-- 我的决策数据 -->
      <view class="sec-head">
        <view class="sec-title"><text class="sec-bar"></text>我的决策数据</view>
        <text class="sec-note">数据实时来自业务中台</text>
      </view>
      <view class="kpi-grid">
        <KpiCard v-for="k in decisionKpis" :key="k.label" :label="k.label" :value="k.value" :unit="k.unit" :sub="k.sub" :type="k.type" />
      </view>

      <!-- 快捷入口 -->
      <SectionCard title="快捷入口" class="mt24">
        <view class="quick-grid">
          <view v-for="q in quickEntries" :key="q.key" class="quick-item" @tap="onQuick(q)">
            <view class="quick-ico" :class="q.color">
              <image class="quick-img" :src="q.icon" />
              <view v-if="q.badge" class="quick-badge">{{ q.badge > 99 ? '99+' : q.badge }}</view>
            </view>
            <text class="quick-label">{{ q.label }}</text>
            <text class="quick-desc">{{ q.desc }}</text>
          </view>
        </view>
      </SectionCard>

      <!-- 消息中心 -->
      <view id="messages" class="anchor"></view>
      <SectionCard title="消息中心" :more="listMode === 'brief' ? '全部消息' : '收起列表'" @more="toggleListMode" class="mt24">
        <view class="notice-bar row between">
          <view class="row gap8">
            <text class="notice-count">{{ unread > 0 ? unread + ' 条未读' : '全部已读' }}</text>
            <text class="notice-total">· 共 {{ mineNotices.length }} 条</text>
          </view>
          <view class="notice-actions">
            <view v-if="listMode === 'all'" class="chips-inline">
              <view class="chip mini" :class="{ active: noticeFilter === 'all' }" @tap="noticeFilter = 'all'">全部</view>
              <view class="chip mini" :class="{ active: noticeFilter === 'unread' }" @tap="noticeFilter = 'unread'">未读</view>
            </view>
            <view class="btn sm ghost" :class="{ disabled: unread === 0 }" @tap="onReadAll">
              <image class="btn-ico" :src="icons.doneAll" />全部已读
            </view>
          </view>
        </view>

        <view v-if="displayNotices.length">
          <view v-for="n in displayNotices" :key="n.id" class="notice-item" :class="{ unread: !n.read }" @tap="openNotice(n)">
            <view class="notice-ico" :style="{ background: noticeBg(n) }">
              <image class="notice-img" :src="noticeIcon(n)" />
              <view v-if="!n.read" class="notice-dot"></view>
            </view>
            <view class="grow notice-main">
              <view class="notice-title ellipsis">{{ n.title }}</view>
              <view class="notice-meta">
                <text class="tag blue mini-tag">{{ n.type }}</text>
                <text class="notice-time">{{ timeText(n.time) }}</text>
                <text v-if="n.detail" class="notice-detail ellipsis">{{ n.detail }}</text>
              </view>
            </view>
            <image class="notice-arrow" :src="icons.right" />
          </view>
        </view>
        <EmptyState v-else :text="noticeFilter === 'unread' && listMode === 'all' ? '暂无未读消息' : '暂无消息通知'" />
      </SectionCard>

      <!-- 设置 -->
      <view id="settings" class="anchor"></view>
      <SectionCard title="设置" class="mt24">
        <view class="set-row">
          <view class="set-ico"><image class="set-img" :src="icons.bell" /></view>
          <view class="grow">
            <view class="set-label">消息通知</view>
            <view class="set-desc">接收审批待办与风险预警推送，设置保存在本机</view>
          </view>
          <view class="switch" :class="{ on: noticeEnabled }" @tap="toggleNotice">
            <view class="switch-knob"></view>
          </view>
        </view>

        <view class="set-row">
          <view class="set-ico"><image class="set-img" :src="icons.moon" /></view>
          <view class="grow">
            <view class="set-label">当前主题</view>
            <view class="set-desc">深色领导驾驶舱主题 · 根据访问域名自动识别</view>
          </view>
          <view class="set-value"><text class="theme-dot"></text>{{ store.config.theme === 'dark' ? '深色领导主题' : '浅色工作台主题' }}</view>
        </view>

        <view class="set-row" @tap="openSheet('mode')">
          <view class="set-ico"><image class="set-img" :src="icons.switchIcon" /></view>
          <view class="grow">
            <view class="set-label">切换演示端</view>
            <view class="set-desc">跳转至「项目管理中心」PM 工作台体验</view>
          </view>
          <view class="set-value row gap8">项目管理中心<image class="set-arrow" :src="icons.right" /></view>
        </view>

        <view class="set-row" @tap="openSheet('reset')">
          <view class="set-ico danger"><image class="set-img" :src="icons.refresh" /></view>
          <view class="grow">
            <view class="set-label danger-text">清除数据并重置演示数据</view>
            <view class="set-desc">清除本机修改，恢复初始演示数据（审批 / 项目 / 消息）</view>
          </view>
          <image class="set-arrow" :src="icons.right" />
        </view>

        <view class="set-row" @tap="openSheet('about')">
          <view class="set-ico"><image class="set-img" :src="icons.info" /></view>
          <view class="grow">
            <view class="set-label">关于系统</view>
            <view class="set-desc">中建数智移动端 · 领导决策驾驶舱</view>
          </view>
          <view class="set-value row gap8">v{{ store.version }}<image class="set-arrow" :src="icons.right" /></view>
        </view>
      </SectionCard>

      <!-- 底部备案 -->
      <view class="foot">
        <view class="foot-line"></view>
        <view class="foot-brand">{{ store.config.brand }} · {{ store.config.name }}</view>
        <view class="foot-sub">演示环境 · 数据来源：本机演示数据（移动端 H5）</view>
        <view class="foot-sub">© 2026 中建数智科技有限公司 · 沪ICP备2026006688号-1（演示）</view>
      </view>
      <view class="safe-bottom"></view>
    </view>

    <TabBar active="me" />

    <!-- 切换演示端确认 -->
    <BottomSheet :visible="sheet === 'mode'" title="切换演示端" subtitle="领导决策驾驶舱 → 项目管理中心" @close="sheet = ''">
      <view class="sheet-body">
        <view class="sheet-block">
          <view class="sheet-block-title">即将进入「项目管理中心」</view>
          <view class="sheet-block-text">项目管理中心面向项目经理角色，提供我的项目、任务甘特、项目全业务工作台与协同审批。切换演示端不会清除当前演示数据。</view>
        </view>
        <view class="sheet-kv"><text>当前演示端</text><text class="fw6">领导决策驾驶舱</text></view>
        <view class="sheet-kv"><text>目标演示端</text><text class="fw6 go">项目管理中心（PM）</text></view>
        <view class="sheet-kv"><text>演示账号</text><text class="fw6">陈一凡</text></view>
        <view class="sheet-btns">
          <view class="btn ghost" @tap="sheet = ''">取消</view>
          <view class="btn primary" @tap="confirmSwitchMode">确认切换</view>
        </view>
      </view>
    </BottomSheet>

    <!-- 重置数据确认 -->
    <BottomSheet :visible="sheet === 'reset'" title="重置演示数据" subtitle="该操作不可撤销" @close="sheet = ''">
      <view class="sheet-body">
        <view class="sheet-warn">将清除本机保存的全部演示修改（审批状态、任务进度、项目数据、消息已读状态等），并恢复为初始演示数据。</view>
        <view class="sheet-kv"><text>影响范围</text><text class="fw6">本机浏览器演示数据</text></view>
        <view class="sheet-kv"><text>重置后</text><text class="fw6">审批 {{ stats.pending }} 条待批 · 消息 {{ mineNotices.length }} 条</text></view>
        <view class="sheet-btns">
          <view class="btn ghost" @tap="sheet = ''">取消</view>
          <view class="btn danger" @tap="confirmReset">确认重置</view>
        </view>
      </view>
    </BottomSheet>

    <!-- 关于 -->
    <BottomSheet :visible="sheet === 'about'" title="关于系统" subtitle="中建数智平台 · 移动端" @close="sheet = ''">
      <view class="sheet-body">
        <view class="about-brand">
          <view class="about-logo">中建</view>
          <view class="grow">
            <view class="about-name">{{ store.config.brand }} · {{ store.config.name }}</view>
            <view class="about-en">{{ store.config.en }}</view>
          </view>
          <view class="about-ver">v{{ store.version }}</view>
        </view>
        <view class="sheet-block">
          <view class="sheet-block-title">数据来源说明</view>
          <view class="sheet-block-text">页面数据来自移动端数据中台 store 层：项目、审批、风险、消息等均读取本机持久化演示数据，操作后实时回写并保存于本机浏览器。</view>
        </view>
        <view class="sheet-kv"><text>演示账号</text><text class="fw6">{{ user.name }} · {{ user.title }}</text></view>
        <view class="sheet-kv"><text>访问环境</text><text class="fw6">{{ host }}</text></view>
        <view class="sheet-kv"><text>运行版本</text><text class="fw6">H5 · uni-app Vue3 · v{{ store.version }}</text></view>
        <view class="sheet-kv"><text>服务支持</text><text class="fw6">中建数智科技有限公司</text></view>
        <view class="sheet-btns">
          <view class="btn primary block" @tap="sheet = ''">我知道了</view>
        </view>
      </view>
    </BottomSheet>
  </view>
</template>

<script>
import { store, leadStats, projects, approvals, myNotices, unreadCount, readNotice, readAllNotices, alerts, resetDB, toast, navigate } from '../../../store/index.js';
import { setMode } from '../../../utils/mode.js';
import { icon } from '../../../utils/icons.js';
import { timeAgo } from '../../../utils/format.js';
import AppHeader from '../../../components/AppHeader.vue';
import TabBar from '../../../components/TabBar.vue';
import SectionCard from '../../../components/SectionCard.vue';
import KpiCard from '../../../components/KpiCard.vue';
import EmptyState from '../../../components/EmptyState.vue';
import BottomSheet from '../../../components/BottomSheet.vue';

const NOTICE_KEY = 'zj.mobile.notice.enabled';
const gearPath = '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>';
const svg = (path, color, w) => 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + w + '" viewBox="0 0 24 24" fill="none" stroke="' + color + '" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + path + '</svg>');
const gearIcon = svg(gearPath, '#dbe9ff', 44);
const switchIcon = svg('<path d="M16 3h5v5"/><path d="M8 21H3v-5"/><path d="M21 3 3 21"/>', '#8fb6ea', 40);
const moonIcon = svg('<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>', '#8fb6ea', 40);
const infoIcon = svg('<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 8h.01"/>', '#8fb6ea', 40);

export default {
  name: 'LeadMe',
  components: { AppHeader, TabBar, SectionCard, KpiCard, EmptyState, BottomSheet },
  data() {
    return {
      store,
      user: store.user,
      unread: 0,
      listMode: 'brief',
      noticeFilter: 'all',
      tabNoticeApplied: false,
      sheet: '',
      noticeEnabled: true,
      host: (typeof location !== 'undefined' && location.hostname) || store.config.host,
      icons: {
        gear: gearIcon,
        switchIcon,
        moon: moonIcon,
        info: infoIcon,
        team: icon('team', '#9fc3f2', 2, 28),
        right: icon('right', '#6f86a8', 2, 26),
        bell: icon('bell', '#8fb6ea', 2, 34),
        refresh: icon('refresh', '#ff8b94', 2, 34),
        doneAll: icon('check', '#8fa6c6', 2.2, 26),
        check: icon('check', '#7db8ff', 2, 34),
        alert: icon('alert', '#ff8b94', 2, 34),
        chart: icon('chart', '#7db8ff', 2, 34),
        folder: icon('folder', '#4ddc9f', 2, 34),
        inbox: icon('inbox', '#f5c86b', 2, 34),
        send: icon('send', '#f5c86b', 2, 34),
        doc: icon('doc', '#9fb4d4', 2, 34)
      }
    };
  },
  computed: {
    mineNotices() { return myNotices(); },
    displayNotices() {
      const list = myNotices();
      if (this.listMode !== 'all') return list.slice(0, 5);
      return this.noticeFilter === 'unread' ? list.filter(n => !n.read) : list;
    },
    stats() {
      const s = leadStats();
      const pending = s.pendingApprovals;
      const list = approvals();
      const approved = list.filter(a => a.status === 'approved');
      const month = new Date().toISOString().slice(0, 7);
      const approvedMonth = approved.filter(a => String(a.approvedAt || a.createdAt || '').slice(0, 7) === month).length;
      const riskAlerts = alerts().filter(a => a.level === '高').length;
      return {
        pending,
        projects: projects().length,
        activeProjects: projects().filter(p => p.status !== '已结项' && p.status !== '已完成').length,
        risk: s.riskProjects,
        riskAlerts,
        approvedMonth,
        approvedTotal: approved.length
      };
    },
    decisionKpis() {
      const s = this.stats;
      return [
        { label: '待审批事项', value: s.pending, unit: '项', sub: '审批中心待处理决策', type: 'gold' },
        { label: '已关注项目', value: s.projects, unit: '个', sub: '进行中 ' + s.activeProjects + ' 个', type: 'blue' },
        { label: '风险项目', value: s.risk, unit: '个', sub: '高风险预警 ' + s.riskAlerts + ' 条', type: 'normal' },
        { label: '本月已批', value: s.approvedMonth, unit: '项', sub: '累计已批 ' + s.approvedTotal + ' 项', type: 'normal' }
      ];
    },
    quickEntries() {
      const s = this.stats;
      return [
        { key: 'approvals', label: '审批中心', desc: '待批 ' + s.pending, color: 'blue', icon: this.icons.check, badge: s.pending },
        { key: 'alerts', label: '风险预警', desc: '高风险 ' + s.riskAlerts, color: 'red', icon: this.icons.alert, badge: s.riskAlerts },
        { key: 'insight', label: '经营分析', desc: '经营 / 资金 / 组织', color: 'gold', icon: this.icons.chart, badge: 0 },
        { key: 'projects', label: '项目穿透', desc: '关注 ' + s.projects + ' 个项目', color: 'green', icon: this.icons.folder, badge: 0 },
        { key: 'messages', label: '消息中心', desc: this.unread > 0 ? '未读 ' + this.unread + ' 条' : '全部已读', color: 'purple', icon: this.icons.inbox, badge: this.unread },
        { key: 'mode', label: '切换演示端', desc: '进入项目管理中心', color: 'gray', icon: this.icons.switchIcon, badge: 0 }
      ];
    }
  },
  onLoad(q) {
    try {
      const saved = uni.getStorageSync(NOTICE_KEY);
      this.noticeEnabled = !(saved === false || saved === 'off');
    } catch (e) { this.noticeEnabled = true; }
    this.applyNoticeTab(q && q.tab);
    this.syncUnread();
    try {
      if (typeof window !== 'undefined' && window.addEventListener) {
        this.__onHash = () => this.applyNoticeTab();
        window.addEventListener('hashchange', this.__onHash);
      }
    } catch (e) {}
  },
  onShow() { this.syncUnread(); this.applyNoticeTab(); },
  onReady() { this.applyNoticeTab(); },
  onUnload() {
    try {
      if (typeof window !== 'undefined' && this.__onHash) window.removeEventListener('hashchange', this.__onHash);
    } catch (e) {}
  },
  methods: {
    applyNoticeTab(tab) {
      let target = tab || '';
      if (!target) {
        try {
          const h = (typeof location !== 'undefined' && location.hash) || '';
          const m = h.match(/[?&]tab=([^&]+)/);
          if (m) target = decodeURIComponent(m[1]);
        } catch (e) {}
      }
      if (target === 'notice' && !this.tabNoticeApplied) {
        this.tabNoticeApplied = true;
        this.listMode = 'all';
        this.noticeFilter = 'all';
        setTimeout(() => this.scrollTo('#messages'), 300);
      }
    },
    syncUnread() { try { this.unread = unreadCount(); } catch (e) { this.unread = 0; } },
    timeText(t) { return timeAgo(t); },
    noticeRoute(n) {
      const link = String(n.link || '');
      if (link.indexOf('/pages/') === 0) return link;
      if (n.type === '待办' || n.type === '审批' || link.indexOf('workflow') >= 0 || link.indexOf('approv') >= 0) return '/pages/lead/approvals/index';
      if (n.type === '预警' || link.indexOf('projects') >= 0 || link.indexOf('risk') >= 0) return '/pages/lead/alerts/index';
      if (link.indexOf('insight') >= 0) return '/pages/lead/insight/index';
      return '';
    },
    noticeTone(n) {
      if (n.type === '预警') return { color: '#ff8b94', bg: 'rgba(255,120,130,.14)' };
      if (n.type === '公告') return { color: '#f5c86b', bg: 'rgba(245,200,107,.14)' };
      if (n.type === '审批') return { color: '#4ddc9f', bg: 'rgba(58,208,142,.14)' };
      if (n.type === '系统') return { color: '#9fb4d4', bg: 'rgba(160,185,220,.12)' };
      return { color: '#7db8ff', bg: 'rgba(79,163,255,.14)' };
    },
    noticeIcon(n) {
      const tone = this.noticeTone(n);
      const map = { 待办: 'tasks', 审批: 'check', 预警: 'alert', 公告: 'bell', 系统: 'shield' };
      return icon(map[n.type] || 'inbox', tone.color, 2, 34);
    },
    noticeBg(n) { return this.noticeTone(n).bg; },
    openNotice(n) {
      if (!n.read) { readNotice(n.id); this.syncUnread(); }
      const route = this.noticeRoute(n);
      if (route) {
        setTimeout(() => navigate(route), 120);
      } else {
        this.listMode = 'all';
        toast('已标记为已读');
        this.$nextTick(() => this.scrollTo('#messages'));
      }
    },
    onReadAll() {
      if (this.unread === 0) { toast('消息已全部读完'); return; }
      readAllNotices();
      this.syncUnread();
      toast('已全部标记为已读');
    },
    toggleListMode() {
      this.listMode = this.listMode === 'brief' ? 'all' : 'brief';
      if (this.listMode === 'all') this.$nextTick(() => this.scrollTo('#messages'));
    },
    onQuick(q) {
      if (q.key === 'approvals') return navigate('/pages/lead/approvals/index');
      if (q.key === 'alerts') return navigate('/pages/lead/alerts/index');
      if (q.key === 'insight') return navigate('/pages/lead/insight/index');
      if (q.key === 'projects') return navigate('/pages/lead/projects/index');
      if (q.key === 'messages') {
        this.listMode = 'all';
        this.noticeFilter = 'all';
        this.$nextTick(() => this.scrollTo('#messages'));
        return;
      }
      if (q.key === 'mode') return this.openSheet('mode');
    },
    toggleNotice() {
      this.noticeEnabled = !this.noticeEnabled;
      try { uni.setStorageSync(NOTICE_KEY, this.noticeEnabled ? 'on' : 'off'); } catch (e) {}
      toast(this.noticeEnabled ? '已开启消息通知' : '已关闭消息通知');
    },
    openSheet(kind) { this.sheet = kind; },
    goSettings() { this.scrollTo('#settings'); },
    scrollTo(selector) {
      try { uni.pageScrollTo({ selector: selector, duration: 260 }); return; } catch (e) {}
      try {
        const el = typeof document !== 'undefined' ? document.querySelector(selector) : null;
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } catch (e) {}
    },
    confirmSwitchMode() {
      this.sheet = '';
      toast('正在切换至项目管理中心');
      setTimeout(() => { try { setMode('pm'); } catch (e) { toast('切换失败，请重试'); } }, 180);
    },
    confirmReset() {
      this.sheet = '';
      try {
        resetDB();
        this.listMode = 'brief';
        this.noticeFilter = 'all';
        this.syncUnread();
        toast('演示数据已重置');
      } catch (e) { toast('重置失败，请重试'); }
    }
  }
};
</script>

<style scoped>
.me-page { padding-bottom: calc(150rpx + env(safe-area-inset-bottom)); }

/* ---------- 用户卡 ---------- */
.user-card {
  position: relative; overflow: hidden; border-radius: 28rpx; padding: 30rpx 28rpx 22rpx;
  background: linear-gradient(135deg, #17457f 0%, #123567 48%, #0c2445 100%);
  border: 1rpx solid rgba(120, 180, 255, .24);
  box-shadow: 0 14rpx 36rpx rgba(0, 10, 30, .45);
}
.uc-glow { position: absolute; right: -120rpx; top: -140rpx; width: 380rpx; height: 380rpx; border-radius: 50%; background: radial-gradient(circle, rgba(79, 163, 255, .34), transparent 68%); }
.uc-top { position: relative; display: flex; align-items: flex-start; gap: 22rpx; }
.uc-avatar {
  width: 108rpx; height: 108rpx; border-radius: 30rpx; flex: none;
  background: linear-gradient(140deg, #f5d489, #e0ac47);
  color: #3a2508; font-size: 44rpx; font-weight: 700; display: flex; align-items: center; justify-content: center;
  box-shadow: 0 10rpx 24rpx rgba(224, 172, 71, .3), inset 0 0 0 2rpx rgba(255, 255, 255, .32);
}
.uc-info { padding-top: 6rpx; }
.uc-name { display: flex; align-items: center; gap: 12rpx; font-size: 38rpx; font-weight: 700; letter-spacing: 1rpx; color: #f2f8ff; }
.uc-role-tag {
  height: 34rpx; padding: 0 12rpx; border-radius: 8rpx; font-size: 19rpx; font-weight: 500;
  color: #f5d489; background: rgba(245, 200, 107, .14); border: 1rpx solid rgba(245, 200, 107, .28);
  display: inline-flex; align-items: center;
}
.uc-title { margin-top: 8rpx; font-size: 23rpx; color: #9fc3f2; letter-spacing: .5rpx; }
.uc-dept { margin-top: 10rpx; display: inline-flex; align-items: center; gap: 8rpx; font-size: 21rpx; color: #7fa6d6; }
.uc-dept-ico { width: 26rpx; height: 26rpx; }
.uc-setting {
  width: 66rpx; height: 66rpx; border-radius: 50%; flex: none; display: flex; align-items: center; justify-content: center;
  background: rgba(255, 255, 255, .08); border: 1rpx solid rgba(140, 190, 255, .2);
}
.uc-setting-ico { width: 36rpx; height: 36rpx; }
.uc-bottom { position: relative; margin-top: 22rpx; padding-top: 18rpx; border-top: 1rpx solid rgba(120, 170, 240, .16); display: flex; align-items: center; justify-content: space-between; }
.uc-badge { display: inline-flex; align-items: center; gap: 8rpx; font-size: 21rpx; color: #f5c86b; }
.uc-badge-num { min-width: 34rpx; height: 34rpx; padding: 0 8rpx; border-radius: 17rpx; background: rgba(245, 200, 107, .16); display: inline-flex; align-items: center; justify-content: center; font-family: "DIN Alternate", monospace; font-weight: 700; }
.uc-badge.quiet { color: #6f86a8; }
.uc-live { display: inline-flex; align-items: center; gap: 8rpx; font-size: 20rpx; color: #7fa6d6; }
.live-dot { width: 12rpx; height: 12rpx; border-radius: 50%; background: #3ad08e; box-shadow: 0 0 0 5rpx rgba(58, 208, 142, .16); }

/* ---------- 区块标题 ---------- */
.sec-head { display: flex; align-items: baseline; justify-content: space-between; margin: 30rpx 2rpx 18rpx; }
.sec-title { display: flex; align-items: center; gap: 12rpx; font-size: 30rpx; font-weight: 700; color: #eaf2ff; }
.sec-bar { width: 8rpx; height: 26rpx; border-radius: 4rpx; background: linear-gradient(180deg, #6cb0ff, #2f6fe0); }
.sec-note { font-size: 20rpx; color: #6f86a8; }
.anchor { height: 0; }

/* ---------- 决策 KPI ---------- */
.kpi-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 18rpx; }

/* ---------- 快捷入口 ---------- */
.quick-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14rpx; }
.quick-item {
  display: flex; flex-direction: column; align-items: center; gap: 8rpx;
  padding: 22rpx 8rpx 18rpx; border-radius: 20rpx;
  background: rgba(255, 255, 255, .035); border: 1rpx solid rgba(120, 170, 240, .1);
}
.quick-ico { position: relative; width: 78rpx; height: 78rpx; border-radius: 24rpx; display: flex; align-items: center; justify-content: center; }
.quick-ico.blue { background: rgba(79, 163, 255, .16); }
.quick-ico.red { background: rgba(255, 120, 130, .16); }
.quick-ico.gold { background: rgba(245, 200, 107, .16); }
.quick-ico.green { background: rgba(58, 208, 142, .16); }
.quick-ico.purple { background: rgba(122, 111, 240, .18); }
.quick-ico.gray { background: rgba(160, 185, 220, .12); }
.quick-img { width: 38rpx; height: 38rpx; }
.quick-badge {
  position: absolute; top: -8rpx; right: -10rpx; min-width: 30rpx; height: 30rpx; padding: 0 7rpx;
  border-radius: 15rpx; background: #e4555f; color: #fff; font-size: 17rpx; font-weight: 600;
  display: flex; align-items: center; justify-content: center; border: 2rpx solid #0b1c33;
}
.quick-label { font-size: 24rpx; font-weight: 600; color: #e2edff; }
.quick-desc { font-size: 18rpx; color: #6f86a8; transform: scale(.96); }

/* ---------- 消息 ---------- */
.notice-bar { margin-bottom: 8rpx; }
.notice-count { font-size: 24rpx; font-weight: 600; color: #7db8ff; }
.notice-total { font-size: 20rpx; color: #6f86a8; }
.notice-actions { display: flex; align-items: center; gap: 12rpx; }
.chips-inline { display: flex; gap: 8rpx; }
.chip.mini { height: 44rpx; padding: 0 16rpx; border-radius: 22rpx; font-size: 20rpx; display: flex; align-items: center; background: rgba(255, 255, 255, .05); border: 1rpx solid rgba(120, 170, 240, .16); color: #9fb4d4; }
.chip.mini.active { background: rgba(79, 163, 255, .18); border-color: rgba(79, 163, 255, .4); color: #7db8ff; font-weight: 600; }
.btn.sm.ghost { height: 48rpx; font-size: 21rpx; padding: 0 14rpx; gap: 6rpx; }
.btn.sm.ghost.disabled { opacity: .5; }
.btn-ico { width: 24rpx; height: 24rpx; }
.notice-item { display: flex; align-items: center; gap: 18rpx; padding: 22rpx 0; border-bottom: 1rpx solid rgba(120, 170, 240, .1); }
.notice-item:last-child { border-bottom: none; }
.notice-ico { position: relative; width: 72rpx; height: 72rpx; border-radius: 20rpx; flex: none; display: flex; align-items: center; justify-content: center; }
.notice-img { width: 34rpx; height: 34rpx; }
.notice-dot { position: absolute; top: -6rpx; right: -6rpx; width: 18rpx; height: 18rpx; border-radius: 50%; background: #e4555f; border: 3rpx solid #0d1f37; }
.notice-item.unread .notice-title { color: #f0f6ff; font-weight: 600; }
.notice-main { min-width: 0; }
.notice-title { font-size: 25rpx; color: #c9d9ee; }
.notice-meta { margin-top: 8rpx; display: flex; align-items: center; gap: 10rpx; min-width: 0; }
.mini-tag { height: 30rpx; padding: 0 9rpx; font-size: 17rpx; }
.notice-time { font-size: 19rpx; color: #6f86a8; flex: none; }
.notice-detail { font-size: 19rpx; color: #5f7696; max-width: 250rpx; }
.notice-arrow { width: 26rpx; height: 26rpx; flex: none; opacity: .55; }

/* ---------- 设置 ---------- */
.set-row { display: flex; align-items: center; gap: 18rpx; padding: 24rpx 0; border-bottom: 1rpx solid rgba(120, 170, 240, .1); }
.set-row:last-child { border-bottom: none; }
.set-ico { width: 66rpx; height: 66rpx; border-radius: 18rpx; flex: none; display: flex; align-items: center; justify-content: center; background: rgba(255, 255, 255, .05); border: 1rpx solid rgba(120, 170, 240, .12); }
.set-ico.danger { background: rgba(255, 120, 130, .1); border-color: rgba(255, 120, 130, .2); }
.set-img { width: 34rpx; height: 34rpx; }
.set-label { font-size: 26rpx; font-weight: 600; color: #e2edff; }
.set-label.danger-text { color: #ff9aa2; }
.set-desc { margin-top: 6rpx; font-size: 20rpx; color: #6f86a8; line-height: 1.5; }
.set-value { display: flex; align-items: center; gap: 8rpx; font-size: 21rpx; color: #9fb4d4; flex: none; }
.set-arrow { width: 26rpx; height: 26rpx; opacity: .6; }
.theme-dot { width: 16rpx; height: 16rpx; border-radius: 50%; background: #f5c86b; box-shadow: 0 0 0 4rpx rgba(245, 200, 107, .16); }
.switch { width: 88rpx; height: 50rpx; border-radius: 25rpx; background: rgba(120, 170, 240, .18); position: relative; flex: none; transition: background .2s; }
.switch.on { background: linear-gradient(120deg, #3d8df0, #2f6fe0); }
.switch-knob { position: absolute; top: 5rpx; left: 5rpx; width: 40rpx; height: 40rpx; border-radius: 50%; background: #fff; box-shadow: 0 2rpx 8rpx rgba(0, 10, 30, .3); transition: left .2s; }
.switch.on .switch-knob { left: 43rpx; }

/* ---------- 弹层 ---------- */
.sheet-body { padding-bottom: 6rpx; }
.sheet-block { border-radius: 16rpx; background: rgba(255, 255, 255, .04); border: 1rpx solid rgba(120, 170, 240, .12); padding: 20rpx 22rpx; margin-bottom: 18rpx; }
.sheet-block-title { font-size: 25rpx; font-weight: 600; color: #e2edff; }
.sheet-block-text { margin-top: 8rpx; font-size: 21rpx; color: #8fa6c6; line-height: 1.65; }
.sheet-warn { border-radius: 16rpx; background: rgba(255, 120, 130, .08); border: 1rpx solid rgba(255, 120, 130, .24); color: #ffb3b9; font-size: 22rpx; line-height: 1.6; padding: 20rpx 22rpx; margin-bottom: 18rpx; }
.sheet-kv { display: flex; align-items: center; justify-content: space-between; padding: 14rpx 4rpx; font-size: 22rpx; color: #8fa6c6; border-bottom: 1rpx dashed rgba(120, 170, 240, .12); }
.sheet-kv .fw6 { color: #dfeaff; font-weight: 600; }
.sheet-kv .go { color: #7db8ff; }
.sheet-btns { display: flex; gap: 18rpx; margin-top: 28rpx; }
.sheet-btns .btn { flex: 1; height: 76rpx; }
.about-brand { display: flex; align-items: center; gap: 18rpx; padding: 8rpx 4rpx 22rpx; }
.about-logo { width: 88rpx; height: 88rpx; border-radius: 22rpx; background: linear-gradient(140deg, #3d8df0, #1f5bc0); display: flex; align-items: center; justify-content: center; font-size: 30rpx; font-weight: 700; color: #fff; letter-spacing: 1rpx; flex: none; }
.about-name { font-size: 27rpx; font-weight: 700; color: #eaf2ff; }
.about-en { margin-top: 4rpx; font-size: 18rpx; letter-spacing: 2rpx; color: #6f86a8; }
.about-ver { font-size: 22rpx; color: #7db8ff; font-family: "DIN Alternate", monospace; }

/* ---------- 底部备案 ---------- */
.foot { padding: 44rpx 0 20rpx; display: flex; flex-direction: column; align-items: center; gap: 8rpx; }
.foot-line { width: 60rpx; height: 4rpx; border-radius: 2rpx; background: rgba(120, 170, 240, .22); margin-bottom: 16rpx; }
.foot-brand { font-size: 22rpx; font-weight: 600; color: #8fa6c6; letter-spacing: .5rpx; }
.foot-sub { font-size: 18rpx; color: #5f7696; letter-spacing: .2rpx; }
</style>
