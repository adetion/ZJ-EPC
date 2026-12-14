<template>
  <view class="app-page" :class="mode">
    <AppHeader :title="title" :subtitle="subtitle" showBell :bellCount="unread" />
    <view class="page-pad">
      <view v-if="overdueCount" class="due-alert" @tap="showOverdue">
        <image class="da-ico" :src="alertIcon" />
        <text class="grow">有 {{ overdueCount }} 条审批已超时，请优先处理</text>
        <text class="da-go">立即处理</text>
      </view>

      <view class="kpi-grid">
        <KpiCard label="待审批" :value="stats.pending" unit="单" :sub="'超时 ' + overdueCount + ' 单'" :type="mode === 'lead' ? 'gold' : 'normal'" />
        <KpiCard label="已通过" :value="stats.approved" unit="单" :sub="'通过率 ' + passRate + '%'" />
        <KpiCard label="已驳回" :value="stats.rejected" unit="单" sub="请关注驳回原因" />
      </view>

      <view class="seg mt24">
        <view class="item" :class="{ active: tab === 'pending' }" @tap="setTab('pending')">待审批 {{ stats.pending }}</view>
        <view class="item" :class="{ active: tab === 'done' }" @tap="setTab('done')">已审批 {{ stats.done }}</view>
        <view class="item" :class="{ active: tab === 'mine' }" @tap="setTab('mine')">我发起 {{ stats.mine }}</view>
      </view>

      <view class="mt20">
        <SearchBar v-model="kw" :placeholder="placeholder" />
      </view>

      <view class="chips mt16">
        <view class="chip" :class="{ active: typeFilter === '' }" @tap="typeFilter = ''">全部类型</view>
        <view class="chip" :class="{ active: typeFilter === '__overdue' }" @tap="typeFilter = '__overdue'">超时优先</view>
        <view v-for="t in types" :key="t" class="chip" :class="{ active: typeFilter === t }" @tap="typeFilter = t">{{ t }}</view>
      </view>

      <view class="list-head row between mt24">
        <text class="lh-title">{{ tabLabel }}</text>
        <text class="muted f12">共 {{ filtered.length }} 条审批</text>
      </view>

      <view v-if="filtered.length" class="list-wrap">
        <ApprovalCard v-for="a in filtered" :key="a.id" :item="a" :mode="mode" @select="openDetail" />
      </view>
      <EmptyState v-else :text="emptyText" />

      <view class="safe-bottom"></view>
    </view>
    <TabBar active="approvals" />
  </view>
</template>
<script>
import { store, approvals, unreadCount, me } from '../../store/index.js';
import { icon } from '../../utils/icons.js';
import { today, daysBetween } from '../../utils/format.js';
import AppHeader from '../AppHeader.vue';
import TabBar from '../TabBar.vue';
import KpiCard from '../KpiCard.vue';
import SearchBar from '../SearchBar.vue';
import EmptyState from '../EmptyState.vue';
import ApprovalCard from './ApprovalCard.vue';

export default {
  name: 'ApprovalListView',
  components: { AppHeader, TabBar, KpiCard, SearchBar, EmptyState, ApprovalCard },
  props: {
    mode: { type: String, default: 'lead' },
    title: { type: String, default: '审批中心' },
    subtitle: { type: String, default: '' }
  },
  data() {
    return { tab: 'pending', kw: '', typeFilter: '', store };
  },
  computed: {
    all() { return approvals(); },
    unread() { return unreadCount(); },
    stats() {
      const list = this.all;
      return {
        pending: list.filter(a => a.status === 'pending').length,
        approved: list.filter(a => a.status === 'approved').length,
        rejected: list.filter(a => a.status === 'rejected').length,
        done: list.filter(a => a.status !== 'pending').length,
        mine: list.filter(a => a.applicant === me()).length
      };
    },
    passRate() { const total = this.stats.approved + this.stats.rejected; return total ? Math.round(this.stats.approved / total * 100) : 0; },
    overdueCount() { const t = today(); return this.all.filter(a => a.status === 'pending' && a.dueAt && a.dueAt < t).length; },
    types() { return [...new Set(this.all.map(a => a.type))]; },
    placeholder() { return '搜索审批标题 / 项目 / 申请人'; },
    alertIcon() { return icon('alert', this.mode === 'lead' ? '#ff8b94' : '#e4555f', 2, 30); },
    tabLabel() { return this.tab === 'pending' ? '待我审批' : this.tab === 'done' ? '已审批记录' : '我发起的审批'; },
    emptyText() {
      if (this.tab === 'pending') return this.typeFilter || this.kw ? '没有匹配的待审批事项' : '暂无待审批事项，全部处理完成';
      if (this.tab === 'done') return '暂无已审批记录';
      return '暂无我发起的审批';
    },
    baseList() {
      const list = this.all;
      if (this.tab === 'pending') return list.filter(a => a.status === 'pending');
      if (this.tab === 'done') return list.filter(a => a.status !== 'pending');
      return list.filter(a => a.applicant === me());
    },
    filtered() {
      const t = today();
      const kw = String(this.kw || '').trim().toLowerCase();
      let list = this.baseList.slice();
      if (this.typeFilter === '__overdue') list = list.filter(a => a.status === 'pending' && a.dueAt && a.dueAt < t);
      else if (this.typeFilter) list = list.filter(a => a.type === this.typeFilter);
      if (kw) {
        list = list.filter(a => [a.title, a.projectName, a.applicant, a.dept, a.type, a.node, a.id, a.flowKey, JSON.stringify(a.form || {})].join(' ').toLowerCase().indexOf(kw) >= 0);
      }
      if (this.tab === 'pending') {
        list.sort((a, b) => {
          const ao = a.dueAt && a.dueAt < t ? 1 : 0, bo = b.dueAt && b.dueAt < t ? 1 : 0;
          if (ao !== bo) return bo - ao;
          return String(a.dueAt || '9999').localeCompare(String(b.dueAt || '9999'));
        });
      } else {
        list.sort((a, b) => String(b.approvedAt || b.createdAt).localeCompare(String(a.approvedAt || a.createdAt)));
      }
      return list;
    }
  },
  methods: {
    setTab(tab) { this.tab = tab; this.typeFilter = ''; },
    showOverdue() { this.tab = 'pending'; this.typeFilter = '__overdue'; },
    openDetail(a) {
      const base = this.mode === 'lead' ? '/pages/lead/approval/detail' : '/pages/pm/approval/detail';
      uni.navigateTo({ url: base + '?id=' + a.id, fail: () => uni.reLaunch({ url: base + '?id=' + a.id }) });
    }
  }
};
</script>
<style scoped>
.kpi-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14rpx; }
.due-alert { display: flex; align-items: center; gap: 12rpx; padding: 20rpx 22rpx; border-radius: 18rpx; margin-bottom: 20rpx; font-size: 23rpx; color: #e4555f; background: #fff3f4; border: 1rpx solid #ffd9dd; }
.lead .due-alert { color: #ff9aa2; background: rgba(228, 85, 95, .1); border-color: rgba(255, 120, 130, .24); }
.da-ico { width: 32rpx; height: 32rpx; flex: none; }
.da-go { font-size: 22rpx; font-weight: 600; color: #e4555f; flex: none; }
.lead .da-go { color: #ff8b94; }
.list-head { align-items: baseline; }
.lh-title { font-size: 28rpx; font-weight: 700; color: #1d2b45; }
.lead .lh-title { color: #eef5ff; }
.list-wrap { margin-top: 18rpx; }
.chips .chip { flex: none; white-space: nowrap; }
:deep(.searchbar .sin) { background: transparent; }
</style>
