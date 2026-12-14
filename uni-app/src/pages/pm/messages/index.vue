<template>
  <view class="app-page pm messages-page">
    <AppHeader title="消息中心" :subtitle="unread ? '您有 ' + unread + ' 条未读消息' : '所有消息均已读'" back :right-text="unread ? '全部已读' : ''" @right="readAll" />

    <view class="page-pad">
      <!-- 页签 -->
      <view class="seg">
        <view v-for="t in tabs" :key="t.key" class="item" :class="{ active: active === t.key }" @tap="active = t.key">
          {{ t.label }}<text v-if="tabCount[t.key]" class="seg-count">{{ tabCount[t.key] }}</text>
        </view>
      </view>

      <!-- 消息概览 -->
      <view class="msg-summary card mt20">
        <view class="sum-left">
          <view class="sum-num mono">{{ unread }}</view>
          <view class="sum-label">未读消息</view>
        </view>
        <view class="sum-divider"></view>
        <view class="sum-col">
          <view class="sum-row"><view class="tag blue">审批</view><text class="sum-count mono">{{ tabCount.approval }}</text></view>
          <view class="sum-row"><view class="tag orange">预警</view><text class="sum-count mono">{{ tabCount.warning }}</text></view>
        </view>
        <view class="sum-col">
          <view class="sum-row"><view class="tag green">通知</view><text class="sum-count mono">{{ tabCount.notice }}</text></view>
          <view class="sum-row"><view class="tag gray">全部</view><text class="sum-count mono">{{ tabCount.all }}</text></view>
        </view>
      </view>

      <!-- 加载骨架 -->
      <view v-if="loading" class="mt20">
        <view v-for="i in 3" :key="i" class="card skeleton">
          <view class="sk-line w60"></view>
          <view class="sk-line w90 mt16"></view>
          <view class="sk-line w40 mt16"></view>
        </view>
      </view>

      <!-- 消息列表 -->
      <view v-else class="mt20 msg-list">
        <view v-for="n in filtered" :key="n.id" class="card msg-card" :class="{ unread: !n.read }" @tap="openMessage(n)">
          <view class="row">
            <view class="msg-ico" :class="typeCls(n.type)">
              <image class="mi" :src="iconOf(n.type)" />
            </view>
            <view class="grow msg-main">
              <view class="row between">
                <text class="msg-title ellipsis2">{{ n.title }}</text>
                <view v-if="!n.read" class="unread-dot"></view>
              </view>
              <view v-if="n.detail" class="msg-detail ellipsis2 mt8">{{ n.detail }}</view>
              <view class="msg-foot mt12">
                <view class="row gap12">
                  <text class="tag" :class="typeCls(n.type)">{{ typeLabel(n.type) }}</text>
                  <text class="muted f12">{{ n.time }}</text>
                </view>
                <text class="state" :class="{ read: n.read }">{{ n.read ? '已读' : '未读' }}</text>
              </view>
            </view>
          </view>
        </view>
        <EmptyState v-if="!filtered.length" :text="emptyText">
          <image class="empty-ico" :src="icons.inbox" />
        </EmptyState>
      </view>
      <view class="safe-bottom"></view>
    </view>

    <!-- 通知详情 -->
    <BottomSheet :visible="!!current" :title="current ? current.title : ''" :subtitle="current ? typeLabel(current.type) + ' · ' + current.time : ''" @close="current = null">
      <view v-if="current">
        <view class="notice-body">{{ current.detail || '该消息暂无更多内容，请在 PC 端查看完整业务详情。' }}</view>
        <view class="notice-meta">
          <view class="nm-row"><text class="muted">消息类型</text><text>{{ typeLabel(current.type) }}</text></view>
          <view class="nm-row"><text class="muted">接收人</text><text>{{ current.to || '当前用户' }}</text></view>
          <view class="nm-row"><text class="muted">接收时间</text><text>{{ current.time }}</text></view>
          <view class="nm-row"><text class="muted">阅读状态</text><text>{{ current.read ? '已读' : '未读' }}</text></view>
        </view>
        <view class="sheet-actions mt24">
          <view class="btn block" @tap="current = null">关闭</view>
          <view v-if="current.link" class="btn block primary" @tap="goLink(current)">进入相关业务</view>
        </view>
        <view class="safe-bottom"></view>
      </view>
    </BottomSheet>

    <TabBar v-if="fromTab" active="me" />
  </view>
</template>

<script>
import AppHeader from '../../../components/AppHeader.vue';
import TabBar from '../../../components/TabBar.vue';
import BottomSheet from '../../../components/BottomSheet.vue';
import EmptyState from '../../../components/EmptyState.vue';
import { store, myNotices, unreadCount, readNotice, readAllNotices, approvals, toast } from '../../../store/index.js';
import { icon } from '../../../utils/icons.js';

const TYPE_GROUP = {
  approval: ['审批', '待办'],
  warning: ['预警', '风险', '告警'],
  notice: ['公告', '系统', '通知', '消息']
};

export default {
  components: { AppHeader, TabBar, BottomSheet, EmptyState },
  data() {
    return {
      mode: store.mode,
      active: 'all',
      loading: true,
      current: null,
      fromTab: false,
      icons: {
        approval: icon('check', '#2f7fe0', 2, 34),
        warning: icon('alert', '#cf881d', 2, 34),
        notice: icon('bell', '#169c63', 2, 34),
        inbox: icon('inbox', '#c3cfdf', 1.6, 96)
      },
      tabs: [
        { key: 'all', label: '全部' },
        { key: 'notice', label: '通知' },
        { key: 'approval', label: '审批' },
        { key: 'warning', label: '预警' }
      ]
    };
  },
  computed: {
    notices() { return myNotices(); },
    unread() { return unreadCount(); },
    tabCount() {
      const list = this.notices;
      return {
        all: list.length,
        notice: list.filter(n => this.groupOf(n.type) === 'notice').length,
        approval: list.filter(n => this.groupOf(n.type) === 'approval').length,
        warning: list.filter(n => this.groupOf(n.type) === 'warning').length
      };
    },
    filtered() {
      if (this.active === 'all') return this.notices;
      return this.notices.filter(n => this.groupOf(n.type) === this.active);
    },
    emptyText() {
      const map = { all: '暂无消息', notice: '暂无通知消息', approval: '暂无审批消息', warning: '暂无预警消息' };
      return map[this.active] || '暂无消息';
    }
  },
  onLoad(q) {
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
    this.loading = true;
    if (q && q.from === 'tab') this.fromTab = true;
  },
  onReady() {
    setTimeout(() => { this.loading = false; }, 260);
  },
  methods: {
    groupOf(type) {
      for (const g of Object.keys(TYPE_GROUP)) {
        if (TYPE_GROUP[g].indexOf(type) >= 0) return g;
      }
      return 'notice';
    },
    typeLabel(type) { return type || '通知'; },
    typeCls(type) {
      const g = this.groupOf(type);
      return g === 'approval' ? 'blue' : g === 'warning' ? 'orange' : 'green';
    },
    iconOf(type) {
      const g = this.groupOf(type);
      return g === 'approval' ? this.icons.approval : g === 'warning' ? this.icons.warning : this.icons.notice;
    },
    readAll() {
      if (!this.unread) return toast('所有消息均已读');
      readAllNotices();
      toast('已全部标记为已读');
    },
    openMessage(n) {
      if (!n.read) readNotice(n.id);
      if (this.groupOf(n.type) === 'approval') {
        const target = this.resolveApproval(n);
        if (target) {
          uni.navigateTo({ url: '/pages/pm/approval/detail?id=' + target.id, fail: () => uni.navigateTo({ url: '/pages/pm/approvals/index' }) });
        } else {
          uni.navigateTo({ url: '/pages/pm/approvals/index', fail: () => toast('审批中心加载中') });
        }
        return;
      }
      if (this.groupOf(n.type) === 'warning') {
        const project = this.resolveProject(n);
        if (project) uni.navigateTo({ url: '/pages/pm/project/detail?id=' + project.id, fail: () => toast('项目详情加载中') });
        else toast('已标记为已读，预警详情请在 PC 端查看');
        return;
      }
      this.current = n;
    },
    resolveApproval(n) {
      if (n.approvalId) {
        const hit = approvals().find(a => a.id === n.approvalId);
        if (hit) return hit;
      }
      const token = String(n.title || '').replace(/^待审批[:：]/, '').split('-')[0].trim();
      const pending = approvals('pending');
      return pending.find(a => a.title.indexOf(token) >= 0 || String(a.type).indexOf(token) >= 0) || pending[0] || null;
    },
    resolveProject(n) {
      const text = (n.title || '') + ' ' + (n.detail || '');
      const list = store.db.projects || [];
      return list.find(p => p.name && text.indexOf(p.name) >= 0) || null;
    },
    goLink(n) {
      this.current = null;
      const link = n.link || '';
      if (link.indexOf('workflow') >= 0) return uni.navigateTo({ url: '/pages/pm/approvals/index' });
      if (link.indexOf('projects') >= 0) return uni.navigateTo({ url: '/pages/pm/projects/index' });
      if (link.indexOf('approval') >= 0) return uni.navigateTo({ url: '/pages/pm/approvals/index' });
      toast('已打开相关业务模块');
    }
  }
};
</script>

<style scoped>
.messages-page { padding-bottom: calc(40rpx + env(safe-area-inset-bottom)); }
.seg .item { position: relative; font-size: 23rpx; }
.seg-count { margin-left: 4rpx; font-size: 17rpx; opacity: .65; font-family: "DIN Alternate", monospace; }
.msg-summary { display: flex; align-items: center; padding: 24rpx 28rpx; }
.sum-left { width: 150rpx; text-align: center; }
.sum-num { font-size: 52rpx; font-weight: 700; color: #2f7fe0; line-height: 1; }
.sum-label { font-size: 20rpx; color: #8a99ad; margin-top: 8rpx; }
.sum-divider { width: 1rpx; height: 72rpx; background: #eef3f9; }
.sum-col { flex: 1; padding-left: 28rpx; display: flex; flex-direction: column; gap: 12rpx; }
.sum-row { display: flex; align-items: center; justify-content: space-between; padding-right: 16rpx; }
.sum-count { font-size: 26rpx; font-weight: 700; color: #33415c; }
.msg-list .msg-card { padding: 24rpx 26rpx; border-radius: 20rpx; position: relative; }
.msg-card + .msg-card { margin-top: 16rpx; }
.msg-card.unread { border-left: 6rpx solid #2f7fe0; }
.msg-ico { width: 76rpx; height: 76rpx; border-radius: 22rpx; display: flex; align-items: center; justify-content: center; flex: none; margin-right: 20rpx; background: rgba(47, 127, 224, .1); }
.msg-ico.orange { background: rgba(242, 169, 59, .14); }
.msg-ico.green { background: rgba(34, 181, 115, .12); }
.mi { width: 36rpx; height: 36rpx; }
.msg-main { min-width: 0; }
.msg-title { font-size: 28rpx; font-weight: 500; color: #1d2b45; flex: 1; min-width: 0; line-height: 1.45; }
.unread .msg-title { font-weight: 700; }
.msg-detail { font-size: 22rpx; color: #7c8ba1; line-height: 1.55; }
.msg-foot { display: flex; align-items: center; justify-content: space-between; }
.msg-foot .tag { height: 34rpx; font-size: 19rpx; }
.state { font-size: 20rpx; color: #2f7fe0; }
.state.read { color: #b3bfd0; }
.unread-dot { width: 16rpx; height: 16rpx; border-radius: 50%; background: #e4555f; flex: none; margin-left: 12rpx; }
.empty-ico { width: 108rpx; height: 108rpx; }
.skeleton { padding: 30rpx 28rpx; }
.sk-line { height: 26rpx; border-radius: 8rpx; background: linear-gradient(90deg, #eef3f9 25%, #f7fafd 50%, #eef3f9 75%); background-size: 200% 100%; animation: sk 1.2s linear infinite; }
.sk-line.w60 { width: 60%; } .sk-line.w90 { width: 90%; height: 34rpx; } .sk-line.w40 { width: 40%; }
@keyframes sk { 0% { background-position: 200% 0; } 100% { background-position: -200% 0; } }
.notice-body { font-size: 26rpx; line-height: 1.75; color: #33415c; background: #f7fafd; border-radius: 16rpx; padding: 24rpx; }
.notice-meta { margin-top: 20rpx; }
.nm-row { display: flex; align-items: center; justify-content: space-between; padding: 16rpx 4rpx; border-bottom: 1rpx solid #f1f5fa; font-size: 24rpx; color: #1d2b45; }
.nm-row:last-child { border-bottom: none; }
.sheet-actions { display: flex; gap: 18rpx; }
.sheet-actions .btn { flex: 1; height: 80rpx; border-radius: 18rpx; }
</style>
