<template>
  <view class="app-page pm me-page">
    <AppHeader title="我的" subtitle="个人中心 · 数据与设置" show-bell :bell-count="unread" />

    <view class="page-pad">
      <!-- 用户卡 -->
      <view class="user-card">
        <view class="uc-bg"></view>
        <view class="row">
          <view class="avatar lg avatar-white">{{ user.avatar || (user.name || '用户').slice(-1) }}</view>
          <view class="grow uc-main">
            <view class="row gap12">
              <text class="uc-name">{{ user.name }}</text>
              <view class="uc-badge">演示账号</view>
            </view>
            <view class="uc-sub">{{ user.role || user.title }}</view>
            <view class="uc-dept">
              <image class="uci" :src="icons.briefcase" />
              <text>{{ user.dept }}</text>
              <view class="dot-sep"></view>
              <image class="uci" :src="icons.phone" />
              <text>{{ phone }}</text>
            </view>
          </view>
        </view>
        <view class="uc-meta">
          <view class="ucm-item">
            <text class="ucm-label">当前工作台</text>
            <text class="ucm-val">{{ mode === 'pm' ? '项目管理中心' : '领导决策驾驶舱' }}</text>
          </view>
          <view class="ucm-divider"></view>
          <view class="ucm-item">
            <text class="ucm-label">系统版本</text>
            <text class="ucm-val mono">{{ store.version }}</text>
          </view>
        </view>
      </view>

      <!-- 我的数据 -->
      <view class="section-title mt24"><text class="st-t">我的数据</text><text class="st-sub">实时统计</text></view>
      <view class="data-grid">
        <view class="data-cell" @tap="go('/pages/pm/projects/index')">
          <text class="dc-num mono">{{ data.projects }}</text>
          <text class="dc-label">我的项目</text>
        </view>
        <view class="data-cell" @tap="go('/pages/pm/tasks/index')">
          <text class="dc-num mono">{{ data.tasks }}</text>
          <text class="dc-label">我的任务</text>
        </view>
        <view class="data-cell" @tap="go('/pages/pm/approvals/index')">
          <text class="dc-num mono dc-warn">{{ data.pending }}</text>
          <text class="dc-label">待审批</text>
        </view>
        <view class="data-cell" @tap="go('/pages/pm/tasks/index?tab=done')">
          <text class="dc-num mono dc-green">{{ data.done }}</text>
          <text class="dc-label">已完成</text>
        </view>
      </view>

      <!-- 常用入口 -->
      <view class="section-title mt24"><text class="st-t">常用入口</text></view>
      <view class="card entry-card">
        <view class="entry-grid">
          <view v-for="e in entries" :key="e.label" class="entry" @tap="go(e.url)">
            <view class="entry-ico" :style="{ background: e.bg }">
              <image class="ei" :src="e.icon" />
            </view>
            <text class="entry-label">{{ e.label }}</text>
          </view>
        </view>
      </view>

      <!-- 设置 -->
      <view class="section-title mt24"><text class="st-t">设置</text></view>
      <view class="card setting-card">
        <view class="set-row">
          <view class="set-left">
            <view class="set-ico blue"><image class="si" :src="icons.bell" /></view>
            <view>
              <view class="set-title">消息通知</view>
              <view class="set-desc">接收审批、预警与业务通知</view>
            </view>
          </view>
          <switch :checked="notifyEnabled" color="#2F7FE0" style="transform: scale(.82)" @change="onNotifyChange" />
        </view>
        <view class="set-row" @tap="switchMode">
          <view class="set-left">
            <view class="set-ico purple"><image class="si" :src="icons.refresh" /></view>
            <view>
              <view class="set-title">切换演示端</view>
              <view class="set-desc">当前：{{ mode === 'pm' ? '项目管理中心' : '领导决策驾驶舱' }}</view>
            </view>
          </view>
          <view class="set-right"><text class="set-val">{{ mode === 'pm' ? 'PM' : 'LEAD' }}</text><image class="arrow" :src="icons.right" /></view>
        </view>
        <view class="set-row" @tap="about">
          <view class="set-left">
            <view class="set-ico green"><image class="si" :src="icons.shield" /></view>
            <view>
              <view class="set-title">关于系统</view>
              <view class="set-desc">中建数智移动端 · 版本信息</view>
            </view>
          </view>
          <view class="set-right"><image class="arrow" :src="icons.right" /></view>
        </view>
        <view class="set-row" @tap="resetDemo">
          <view class="set-left">
            <view class="set-ico orange"><image class="si" :src="icons.refresh" /></view>
            <view>
              <view class="set-title">重置演示数据</view>
              <view class="set-desc">恢复任务、审批与消息初始状态</view>
            </view>
          </view>
          <view class="set-right"><image class="arrow" :src="icons.right" /></view>
        </view>
        <view class="set-row" @tap="logout">
          <view class="set-left">
            <view class="set-ico red"><image class="si" :src="icons.user" /></view>
            <view>
              <view class="set-title">退出登录</view>
              <view class="set-desc">演示环境身份说明</view>
            </view>
          </view>
          <view class="set-right"><image class="arrow" :src="icons.right" /></view>
        </view>
      </view>

      <view class="footer">
        <view class="footer-brand">中建数智平台 · 移动应用</view>
        <view class="footer-desc">CSCEC DIGITAL INTELLIGENCE PLATFORM</view>
        <view class="footer-ver mono">v{{ store.version }} · {{ mode === 'pm' ? '项目管理中心' : '领导决策驾驶舱' }}</view>
      </view>
      <view class="safe-bottom"></view>
    </view>

    <TabBar active="me" />
  </view>
</template>

<script>
import AppHeader from '../../../components/AppHeader.vue';
import TabBar from '../../../components/TabBar.vue';
import { store, projects, allMyTasks, approvals, unreadCount, resetDB, me, toast } from '../../../store/index.js';
import { icon } from '../../../utils/icons.js';
import { setMode } from '../../../utils/mode.js';

export default {
  components: { AppHeader, TabBar },
  data() {
    return {
      store,
      mode: store.mode,
      notifyEnabled: true,
      icons: {
        briefcase: icon('briefcase', '#ffffff', 2, 28),
        phone: icon('phone', '#ffffff', 2, 28),
        bell: icon('bell', '#2f7fe0', 2, 34),
        refresh: icon('refresh', '#7a6ff0', 2, 34),
        shield: icon('shield', '#22b573', 2, 34),
        user: icon('user', '#e4555f', 2, 34),
        right: icon('right', '#b3bfd0', 2, 30)
      }
    };
  },
  computed: {
    user() { return store.user || {}; },
    unread() { return unreadCount(); },
    phone() {
      const emp = (store.db.employees || []).find(e => e.name === me());
      return emp && emp.phone ? emp.phone : '138****6688';
    },
    data() {
      const tasks = allMyTasks();
      return {
        projects: projects().length,
        tasks: tasks.length,
        pending: approvals('pending').length,
        done: tasks.filter(t => t.status === '已完成').length
      };
    },
    entries() {
      const myProject = projects().find(p => p.manager === me()) || projects()[0] || {};
      return [
        { label: '我的项目', url: '/pages/pm/projects/index', icon: icon('folder', '#2f7fe0', 2, 38), bg: 'rgba(47,127,224,.1)' },
        { label: '任务中心', url: '/pages/pm/tasks/index', icon: icon('tasks', '#21b3a3', 2, 38), bg: 'rgba(33,179,163,.1)' },
        { label: '审批中心', url: '/pages/pm/approvals/index', icon: icon('check', '#7a6ff0', 2, 38), bg: 'rgba(122,111,240,.1)' },
        { label: '消息中心', url: '/pages/pm/messages/index', icon: icon('bell', '#f2a93b', 2, 38), bg: 'rgba(242,169,59,.12)' },
        { label: '项目甘特', url: '/pages/pm/project/gantt?id=' + (myProject.id || 'p001') + '&projectId=' + (myProject.id || 'p001'), icon: icon('gantt', '#e4555f', 2, 38), bg: 'rgba(228,85,95,.1)' }
      ];
    }
  },
  onLoad() {
    // 本地直达页面时同步演示端模式（生产环境按域名自动识别，不触发）
    if (typeof location !== 'undefined' && /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && store.mode !== 'pm') {
      try {
        if (!sessionStorage.getItem('zj.mode.fix')) {
          sessionStorage.setItem('zj.mode.fix', '1');
          uni.setStorageSync('zj.mobile.mode', 'pm');
          setTimeout(() => location.reload(), 60);
        }
      } catch (e) {}
      return;
    }
    try { if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem('zj.mode.fix'); } catch (e) {}
  },
  onShow() {
    this.mode = store.mode;
    try {
      const v = uni.getStorageSync('zj.mobile.notify');
      this.notifyEnabled = v === '' || v === null || v === undefined ? true : !!v;
    } catch (e) { this.notifyEnabled = true; }
  },
  methods: {
    go(url) {
      uni.navigateTo({ url, fail: () => uni.reLaunch({ url: url.split('?')[0] }) });
    },
    onNotifyChange(e) {
      this.notifyEnabled = e.detail.value;
      try { uni.setStorageSync('zj.mobile.notify', this.notifyEnabled); } catch (err) {}
      toast(this.notifyEnabled ? '已开启消息通知' : '已关闭消息通知');
    },
    switchMode() {
      uni.showActionSheet({
        itemList: ['项目管理中心（当前）', '领导决策驾驶舱'],
        success: (res) => {
          if (res.tapIndex === 0) return toast('当前已在项目管理中心');
          uni.showModal({
            title: '切换演示端',
            content: '将切换到「领导决策驾驶舱」，并按领导视角重新加载数据，是否继续？',
            confirmColor: '#2F7FE0',
            success: (r) => { if (r.confirm) setMode('lead'); }
          });
        }
      });
    },
    about() {
      uni.showModal({
        title: '关于中建数智移动端',
        content: '中建数智平台 · 移动应用\n版本 v' + store.version + '\n覆盖项目、任务、审批、预警与个人中心，数据与 PC 端中台实时同步。\n演示账号：' + (store.user.name || '陈一凡'),
        showCancel: false,
        confirmText: '知道了',
        confirmColor: '#2F7FE0'
      });
    },
    resetDemo() {
      uni.showModal({
        title: '重置演示数据',
        content: '将恢复所有项目、任务、审批与消息的初始演示数据，当前操作记录会丢失，是否确认重置？',
        confirmColor: '#E4555F',
        confirmText: '确认重置',
        success: (res) => {
          if (!res.confirm) return;
          resetDB();
          this.mode = store.mode;
          toast('演示数据已重置');
        }
      });
    },
    logout() {
      uni.showModal({
        title: '退出登录',
        content: '当前为演示账号（' + (store.user.name || '陈一凡') + '），无需退出登录。如需切换工作台，可在「切换演示端」中操作，或返回应用入口页。',
        confirmText: '返回入口页',
        cancelText: '留在本页',
        confirmColor: '#2F7FE0',
        success: (res) => {
          if (res.confirm) uni.reLaunch({ url: '/pages/launch/index' });
        }
      });
    }
  }
};
</script>

<style scoped>
.me-page { padding-bottom: calc(150rpx + env(safe-area-inset-bottom)); }
.user-card { position: relative; border-radius: 26rpx; padding: 32rpx 28rpx 0; overflow: hidden; background: linear-gradient(130deg, #2f7fe0 0%, #3f8cf2 55%, #66a9f1 100%); color: #fff; box-shadow: 0 14rpx 34rpx rgba(28, 88, 176, .28); }
.uc-bg { position: absolute; right: -120rpx; top: -160rpx; width: 420rpx; height: 420rpx; border-radius: 50%; border: 26rpx solid rgba(255, 255, 255, .12); }
.avatar-white { background: rgba(255, 255, 255, .22); border: 3rpx solid rgba(255, 255, 255, .65); color: #fff; font-size: 40rpx; }
.uc-main { margin-left: 24rpx; position: relative; }
.uc-name { font-size: 38rpx; font-weight: 700; letter-spacing: 1rpx; }
.uc-badge { height: 32rpx; padding: 0 12rpx; border-radius: 16rpx; background: rgba(255, 255, 255, .22); font-size: 18rpx; display: flex; align-items: center; }
.uc-sub { font-size: 23rpx; color: rgba(255, 255, 255, .85); margin-top: 8rpx; }
.uc-dept { display: flex; align-items: center; gap: 8rpx; font-size: 20rpx; color: rgba(255, 255, 255, .78); margin-top: 10rpx; }
.uci { width: 24rpx; height: 24rpx; }
.dot-sep { width: 4rpx; height: 4rpx; border-radius: 50%; background: rgba(255, 255, 255, .55); margin: 0 4rpx; }
.uc-meta { display: flex; align-items: center; margin-top: 26rpx; background: rgba(255, 255, 255, .14); border-radius: 16rpx 16rpx 0 0; padding: 18rpx 24rpx; }
.ucm-item { flex: 1; display: flex; flex-direction: column; gap: 6rpx; }
.ucm-label { font-size: 19rpx; color: rgba(255, 255, 255, .7); }
.ucm-val { font-size: 22rpx; font-weight: 600; }
.ucm-divider { width: 1rpx; height: 44rpx; background: rgba(255, 255, 255, .25); margin: 0 24rpx; }
.section-title { display: flex; align-items: baseline; justify-content: space-between; padding: 0 6rpx 14rpx; }
.st-t { font-size: 30rpx; font-weight: 700; color: #1d2b45; }
.st-sub { font-size: 20rpx; color: #9aa9bd; }
.data-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 14rpx; }
.data-cell { background: #fff; border-radius: 18rpx; padding: 22rpx 8rpx; text-align: center; box-shadow: 0 6rpx 20rpx rgba(24, 60, 120, .05); border: 1rpx solid #e9f0fa; }
.dc-num { display: block; font-size: 42rpx; font-weight: 700; color: #1d2b45; line-height: 1.1; }
.dc-warn { color: #cf881d; }
.dc-green { color: #169c63; }
.dc-label { display: block; font-size: 20rpx; color: #8a99ad; margin-top: 8rpx; }
.entry-card { padding: 26rpx 16rpx; }
.entry-grid { display: flex; }
.entry { flex: 1; display: flex; flex-direction: column; align-items: center; gap: 12rpx; padding: 6rpx 0; }
.entry-ico { width: 82rpx; height: 82rpx; border-radius: 24rpx; display: flex; align-items: center; justify-content: center; }
.ei { width: 38rpx; height: 38rpx; }
.entry-label { font-size: 21rpx; color: #5c6b81; }
.setting-card { padding: 4rpx 26rpx; }
.set-row { display: flex; align-items: center; justify-content: space-between; padding: 24rpx 0; border-bottom: 1rpx solid #f1f5fa; }
.set-row:last-child { border-bottom: none; }
.set-left { display: flex; align-items: center; gap: 18rpx; }
.set-ico { width: 64rpx; height: 64rpx; border-radius: 18rpx; display: flex; align-items: center; justify-content: center; background: rgba(47, 127, 224, .1); }
.set-ico.purple { background: rgba(122, 111, 240, .1); }
.set-ico.green { background: rgba(34, 181, 115, .1); }
.set-ico.orange { background: rgba(242, 169, 59, .12); }
.set-ico.red { background: rgba(228, 85, 95, .1); }
.si { width: 34rpx; height: 34rpx; }
.set-title { font-size: 26rpx; font-weight: 500; color: #1d2b45; }
.set-desc { font-size: 20rpx; color: #8a99ad; margin-top: 4rpx; }
.set-right { display: flex; align-items: center; gap: 10rpx; }
.set-val { font-size: 22rpx; color: #2f7fe0; font-weight: 600; }
.arrow { width: 28rpx; height: 28rpx; }
.footer { padding: 40rpx 0 20rpx; text-align: center; }
.footer-brand { font-size: 23rpx; color: #8a99ad; }
.footer-desc { font-size: 17rpx; color: #b3bfd0; letter-spacing: 2rpx; margin-top: 6rpx; }
.footer-ver { font-size: 19rpx; color: #b3bfd0; margin-top: 8rpx; }
</style>
