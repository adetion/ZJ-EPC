<template>
  <view class="app-page lead projects-page">
    <AppHeader title="项目穿透" subtitle="集团项目全景 · 经营 · 风险 · 进度" :show-bell="true" :bell-count="unread">
      <template #actions>
        <view class="icon-btn" @tap="refreshData"><image class="hd-ico" :src="icons.refresh" /></view>
        <view class="icon-btn" @tap="goAlerts"><image class="hd-ico" :src="icons.alert" /></view>
      </template>
    </AppHeader>

    <view class="page-pad">
      <!-- 汇总 KPI -->
      <view class="sum-kpis">
        <KpiCard label="在管项目" :value="list.length" unit="个" :sub="'在建 ' + activeCount + ' · 已结项 ' + doneCount" />
        <KpiCard label="合同总额" :value="money(sum.amount)" unit="万元" :sub="'合同 ' + sum.contractCount + ' 份'" accent="gold" />
        <KpiCard label="累计回款" :value="money(sum.received)" unit="万元" :sub="'回款率 ' + rate + '%'" accent="blue" />
        <KpiCard label="风险项目" :value="sum.riskProjects" unit="个" :sub="'延期 ' + sum.delayProjects + ' · 待审 ' + sum.pendingApprovals" type="risk" />
      </view>

      <!-- 搜索 -->
      <view class="search-row">
        <SearchBar v-model="q" placeholder="搜索项目名称 / 客户 / 编码" @confirm="onSearch" />
      </view>

      <!-- 筛选 -->
      <view class="chips chips-row">
        <view v-for="f in filters" :key="f.key" class="chip" :class="{ active: chip === f.key }" @tap="setChip(f.key)">
          {{ f.label }}<text class="chip-n">{{ filterCount(f.key) }}</text>
        </view>
      </view>

      <!-- 排序 / 结果数 -->
      <view class="sort-row">
        <text class="muted f12">共 {{ filtered.length }} 个项目</text>
        <view class="seg sort-seg">
          <view v-for="s in sorts" :key="s.key" class="item" :class="{ active: sort === s.key }" @tap="sort = s.key">{{ s.label }}</view>
        </view>
      </view>

      <!-- 项目卡片列表 -->
      <view v-for="p in visibleList" :key="p.id" class="pc-wrap" :data-pid="p.id">
        <ProjectCard :project="p" />
      </view>

      <EmptyState v-if="!filtered.length" text="没有符合条件的项目" />
      <view v-if="visibleList.length < filtered.length" class="load-more" @tap="showCount += 6">加载更多项目</view>
      <view v-else-if="filtered.length" class="load-more done">已显示全部 {{ filtered.length }} 个项目</view>
      <view class="safe-bottom"></view>
    </view>

    <TabBar active="projects" />
  </view>
</template>

<script>
import AppHeader from '../../../components/AppHeader.vue';
import TabBar from '../../../components/TabBar.vue';
import ProjectCard from '../../../components/ProjectCard.vue';
import KpiCard from '../../../components/KpiCard.vue';
import SearchBar from '../../../components/SearchBar.vue';
import EmptyState from '../../../components/EmptyState.vue';
import { store, projects, projectStats, me, unreadCount, toast, navigate, switchTab } from '../../../store/index.js';
import { money } from '../../../utils/format.js';
import { icon } from '../../../utils/icons.js';

export default {
  name: 'LeadProjects',
  components: { AppHeader, TabBar, ProjectCard, KpiCard, SearchBar, EmptyState },
  data() {
    return {
      mode: store.mode,
      q: '',
      appliedQ: '',
      chip: 'all',
      sort: 'amount',
      showCount: 6,
      ver: 0,
      filters: [
        { key: 'all', label: '全部' },
        { key: 'active', label: '在建' },
        { key: 'risk', label: '风险' },
        { key: 'delay', label: '延期' },
        { key: 'done', label: '已结项' },
        { key: 'focus', label: '我的关注' }
      ],
      sorts: [{ key: 'amount', label: '金额' }, { key: 'progress', label: '进度' }, { key: 'risk', label: '风险' }],
      icons: {
        refresh: icon('refresh', '#cfe2ff', 2, 34),
        alert: icon('alert', '#cfe2ff', 2, 34)
      }
    };
  },
  computed: {
    unread() { return unreadCount(); },
    list() { this.ver; return projects().map(p => (p.short ? p : { ...p, short: p.name })); },
    // 汇总口径：全部项目（与筛选无关），保证领导先看全局
    sum() {
      const rows = this.list.map(p => projectStats(p));
      return {
        amount: rows.reduce((s, x) => s + x.amount, 0),
        received: rows.reduce((s, x) => s + x.received, 0),
        riskProjects: this.list.filter(p => projectStats(p).health === '风险' || projectStats(p).riskCount > 0).length,
        delayProjects: this.list.filter(p => projectStats(p).overdueTasks > 0 || p.status === '延期').length,
        pendingApprovals: rows.reduce((s, x) => s + x.pendingApprovals, 0),
        contractCount: rows.reduce((s, x) => s + x.contractCount, 0)
      };
    },
    rate() {
      const s = this.sum;
      return s.amount ? Math.round(s.received / s.amount * 100) : 0;
    },
    activeCount() { return this.list.filter(p => p.status !== '已结项' && p.status !== '已完成').length; },
    doneCount() { return this.list.filter(p => p.status === '已结项' || p.status === '已完成').length; },
    filtered() {
      const kw = this.appliedQ.trim().toLowerCase();
      let rows = this.list.filter(p => {
        if (this.chip === 'active' && (p.status === '已结项' || p.status === '已完成')) return false;
        if (this.chip === 'risk' && !(projectStats(p).health === '风险' || projectStats(p).riskCount > 0)) return false;
        if (this.chip === 'delay' && !(projectStats(p).overdueTasks > 0 || p.status === '延期')) return false;
        if (this.chip === 'done' && !(p.status === '已结项' || p.status === '已完成')) return false;
        if (this.chip === 'focus' && !(p.favorite || p.customerManager === me() || p.manager === me())) return false;
        if (kw && ![p.name, p.customer, p.code, p.manager, p.type, p.stage].some(v => String(v || '').toLowerCase().indexOf(kw) >= 0)) return false;
        return true;
      });
      if (this.sort === 'progress') rows.sort((a, b) => (b.progress || 0) - (a.progress || 0));
      else if (this.sort === 'risk') rows.sort((a, b) => {
        const sa = projectStats(a), sb = projectStats(b);
        return (sb.riskCount + sb.overdueTasks + sb.issueCount) - (sa.riskCount + sa.overdueTasks + sa.issueCount) || String(b.start || '').localeCompare(String(a.start || ''));
      });
      else rows.sort((a, b) => (b.amount || 0) - (a.amount || 0));
      return rows;
    },
    visibleList() {
      this.ver;
      return this.filtered.slice(0, this.showCount);
    }
  },
  watch: {
    q(v) { this.appliedQ = v || ''; this.showCount = 6; }
  },
  methods: {
    money,
    onSearch() { this.appliedQ = this.q; this.showCount = 6; },
    setChip(key) { this.chip = key; this.showCount = 6; },
    filterCount(key) {
      const statsOf = (p) => projectStats(p);
      if (key === 'active') return this.list.filter(p => p.status !== '已结项' && p.status !== '已完成').length;
      if (key === 'risk') return this.list.filter(p => statsOf(p).health === '风险' || statsOf(p).riskCount > 0).length;
      if (key === 'delay') return this.list.filter(p => statsOf(p).overdueTasks > 0 || p.status === '延期').length;
      if (key === 'done') return this.list.filter(p => p.status === '已结项' || p.status === '已完成').length;
      if (key === 'focus') return this.list.filter(p => p.favorite || p.customerManager === me() || p.manager === me()).length;
      return this.list.length;
    },
    refreshData() { this.ver++; this.showCount = 6; toast('项目数据已刷新'); },
    goAlerts() { switchTab('/pages/lead/alerts/index'); }
  }
};
</script>

<style scoped>
.projects-page { padding-bottom: calc(150rpx + env(safe-area-inset-bottom)); }
.chips-row { display: flex; gap: 12rpx; overflow-x: auto; white-space: nowrap; padding-bottom: 4rpx; }
.chips-row::-webkit-scrollbar { display: none; }
.search-row :deep(.searchbar) { background: rgba(255,255,255,.06); border-color: rgba(120,170,240,.16); }
.search-row :deep(.sin), .search-row :deep(input) { background: transparent; color: #eaf2ff; }
.hd-ico { width: 34rpx; height: 34rpx; }
.sum-kpis { display: grid; grid-template-columns: 1fr 1fr; gap: 16rpx; }
.search-row { margin-top: 20rpx; }
.chips { margin-top: 18rpx; }
.chip-n { margin-left: 6rpx; font-size: 19rpx; opacity: .72; }
.sort-row { display: flex; align-items: center; justify-content: space-between; gap: 12rpx; margin: 20rpx 2rpx 16rpx; }
.sort-seg { width: 300rpx; flex: none; }
.sort-seg .item { height: 52rpx; font-size: 22rpx; }
.pc-wrap { margin-bottom: 20rpx; }
.load-more { text-align: center; font-size: 22rpx; color: #7f93b2; padding: 22rpx 0 10rpx; }
.load-more.done { color: #5f7698; font-size: 20rpx; }
</style>
