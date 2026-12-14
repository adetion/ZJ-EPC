<template>
  <view class="app-page" :class="store.mode">
    <AppHeader title="项目列表" :subtitle="headerSub" :show-bell="true" :bell-count="unread" />

    <view class="page-pad">
      <!-- 搜索 -->
      <view class="search-wrap">
        <SearchBar v-model="q" placeholder="搜索项目名称 / 客户 / 编号 / 项目经理" @confirm="noop" />
      </view>

      <!-- 汇总 KPI -->
      <view class="kpi-grid">
        <view class="kg">
          <KpiCard label="项目总数" :value="stats.count" unit="个" :sub="'进行中 ' + stats.active + ' 个'" />
        </view>
        <view class="kg">
          <KpiCard label="在管项目" :value="stats.active" unit="个" :sub="'已结项 ' + stats.done + ' 个'" accent="blue" />
        </view>
        <view class="kg">
          <KpiCard label="合同总额" :value="stats.amountWan" unit="万元" :sub="'回款率 ' + stats.receivedRate + '%'" />
        </view>
        <view class="kg">
          <KpiCard label="回款总额" :value="stats.receivedWan" unit="万元" :sub="'已回款 / 合同额'" />
        </view>
      </view>

      <!-- 筛选 chips -->
      <view class="filter-wrap">
        <scroll-view class="chips-scroll" scroll-x :show-scrollbar="false">
          <view class="chips">
            <view v-for="c in chips" :key="c.key" class="chip" :class="{ active: filter === c.key }" @tap="pickFilter(c.key)">
              {{ c.label }}<text class="chip-count">{{ c.count }}</text>
            </view>
          </view>
        </scroll-view>
      </view>

      <!-- 结果栏 -->
      <view class="result-bar row between">
        <text class="muted f12">共 {{ sortedList.length }} 个项目</text>
        <view class="sort-btn row gap8" @tap="sortVisible = true">
          <image class="sicon" :src="icons.filter" />
          <text class="sort-label">{{ sortLabel }}</text>
          <image class="chev-down" :src="icons.down" />
        </view>
      </view>

      <!-- 项目列表 -->
      <view v-if="loading" class="skeleton-list">
        <view v-for="i in 3" :key="i" class="sk-card">
          <view class="sk-line w60"></view>
          <view class="sk-line w40"></view>
          <view class="sk-bar"></view>
          <view class="sk-line w80"></view>
        </view>
      </view>
      <view v-else class="proj-list">
        <ProjectCard v-for="p in sortedList" :key="p.id" :project="p" />
        <EmptyState v-if="!sortedList.length" :text="emptyText" />
      </view>

      <view class="page-foot muted f12">数据实时同步 · 项目列表支持筛选与排序</view>
    </view>

    <!-- 排序面板 -->
    <BottomSheet :visible="sortVisible" title="排序方式" subtitle="选择项目列表的排序规则" @close="sortVisible = false">
      <view v-for="opt in sortOptions" :key="opt.key" class="sort-option" :class="{ active: sort === opt.key }" @tap="pickSort(opt.key)">
        <view class="grow">
          <view class="so-label">{{ opt.label }}</view>
          <view class="muted f12">{{ opt.desc }}</view>
        </view>
        <view class="so-check" :class="{ on: sort === opt.key }">
          <image v-if="sort === opt.key" class="so-img" :src="icons.check" />
        </view>
      </view>
    </BottomSheet>

    <TabBar active="projects" />
  </view>
</template>

<script>
import { store, projects, projectStats, unreadCount, toast } from '../../../store/index.js';
import { icon } from '../../../utils/icons.js';
import AppHeader from '../../../components/AppHeader.vue';
import TabBar from '../../../components/TabBar.vue';
import KpiCard from '../../../components/KpiCard.vue';
import ProjectCard from '../../../components/ProjectCard.vue';
import EmptyState from '../../../components/EmptyState.vue';
import BottomSheet from '../../../components/BottomSheet.vue';
import SearchBar from '../../../components/SearchBar.vue';

export default {
  components: { AppHeader, TabBar, KpiCard, ProjectCard, EmptyState, BottomSheet, SearchBar },
  data() {
    try {
      if (uni.getStorageSync('zj.mobile.mode') !== 'pm') uni.setStorageSync('zj.mobile.mode', 'pm');
    } catch (e) {}
    if (store.mode !== 'pm') store.mode = 'pm';
    return {
      store,
      tick: 0,
      q: '',
      filter: 'all',
      sort: 'progress',
      sortVisible: false,
      loading: true,
      icons: {
        filter: icon('filter', '#4a5b73', 2, 30),
        down: icon('chevron-down', '#8a99ad', 2, 26),
        check: icon('check', '#ffffff', 2.4, 26)
      },
      sortOptions: [
        { key: 'progress', label: '按进度排序', desc: '项目进度由高到低' },
        { key: 'amount', label: '按金额排序', desc: '项目合同额由高到低' },
        { key: 'deadline', label: '按截止日期排序', desc: '项目结束日期由近到远' }
      ]
    };
  },
  computed: {
    allProjects() { this.tick; return projects(); },
    statsData() {
      this.tick;
      const list = projects();
      const amount = list.reduce((s, p) => s + (projectStats(p).amount || 0), 0);
      const received = list.reduce((s, p) => s + (projectStats(p).received || 0), 0);
      const active = list.filter(p => p.status !== '已结项' && p.status !== '已完成').length;
      const done = list.filter(p => p.status === '已结项' || p.status === '已完成').length;
      return { count: list.length, active, done, amount, received, amountWan: (amount / 10000).toFixed(0), receivedWan: (received / 10000).toFixed(0), receivedRate: amount ? Math.round(received / amount * 100) : 0 };
    },
    stats() { return this.statsData; },
    searchList() {
      this.tick;
      const kw = this.q.trim().toLowerCase();
      const list = projects();
      if (!kw) return list;
      return list.filter(p => [p.name, p.customer, p.code, p.manager, p.short].some(v => String(v || '').toLowerCase().indexOf(kw) >= 0));
    },
    chips() {
      const list = this.allProjects;
      const count = (fn) => list.filter(fn).length;
      return [
        { key: 'all', label: '全部', count: list.length },
        { key: 'active', label: '进行中', count: count(p => p.status !== '已结项' && p.status !== '已完成') },
        { key: 'risk', label: '风险', count: count(p => { const s = projectStats(p); return s.health === '风险' || s.riskCount > 0; }) },
        { key: 'delay', label: '延期', count: count(p => p.status === '延期' || projectStats(p).overdueTasks > 0) },
        { key: 'done', label: '已结项', count: count(p => p.status === '已结项' || p.status === '已完成') }
      ];
    },
    filterList() {
      const list = this.searchList;
      if (this.filter === 'active') return list.filter(p => p.status !== '已结项' && p.status !== '已完成');
      if (this.filter === 'risk') return list.filter(p => { const s = projectStats(p); return s.health === '风险' || s.riskCount > 0; });
      if (this.filter === 'delay') return list.filter(p => p.status === '延期' || projectStats(p).overdueTasks > 0);
      if (this.filter === 'done') return list.filter(p => p.status === '已结项' || p.status === '已完成');
      return list;
    },
    sortedList() {
      const list = this.filterList.slice();
      if (this.sort === 'amount') {
        const map = {};
        list.forEach(p => { map[p.id] = projectStats(p).amount || 0; });
        list.sort((a, b) => map[b.id] - map[a.id]);
      } else if (this.sort === 'deadline') {
        list.sort((a, b) => String(a.end || '9999-12-31').localeCompare(String(b.end || '9999-12-31')));
      } else {
        list.sort((a, b) => (Number(b.progress) || 0) - (Number(a.progress) || 0));
      }
      return list;
    },
    headerSub() {
      const s = this.statsData;
      return `${s.count} 个项目 · 在管 ${s.active} 个`;
    },
    sortLabel() { const o = this.sortOptions.find(x => x.key === this.sort); return o ? o.label.replace('排序', '') : '排序'; },
    unread() { return unreadCount(); },
    emptyText() {
      if (this.q.trim()) return '未找到匹配「' + this.q.trim() + '」的项目';
      if (this.filter !== 'all') return '当前筛选条件下暂无项目';
      return '暂无项目数据';
    }
  },
  onLoad() {
    this.loadTimer = setTimeout(() => { this.loading = false; }, 260);
  },
  onShow() { this.tick++; },
  beforeUnmount() { if (this.loadTimer) clearTimeout(this.loadTimer); },
  methods: {
    noop() {},
    pickFilter(key) { this.filter = key; },
    pickSort(key) { this.sort = key; this.sortVisible = false; toast('已切换排序：' + (this.sortOptions.find(o => o.key === key) || {}).label); },
    goDetail(p) { uni.navigateTo({ url: '/pages/pm/project/detail?id=' + p.id }); }
  }
};
</script>

<style scoped>
.search-wrap { margin-top: 8rpx; }
.kpi-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16rpx; margin-top: 24rpx; }
.kg { min-width: 0; }

.filter-wrap { margin-top: 24rpx; }
.chips-scroll { width: 100%; overflow: hidden; }
.chips { display: flex; gap: 12rpx; padding: 2rpx 28rpx 6rpx 0; width: max-content; }
.chip { height: 58rpx; padding: 0 22rpx; border-radius: 29rpx; background: #fff; border: 1rpx solid #e4ecf6; color: #5c6b81; font-size: 23rpx; display: flex; align-items: center; gap: 8rpx; white-space: nowrap; }
.chip.active { background: #2f7fe0; border-color: #2f7fe0; color: #fff; }
.chip-count { font-size: 19rpx; padding: 0 8rpx; height: 30rpx; line-height: 30rpx; border-radius: 15rpx; background: #eef3f9; color: #7c8ba1; font-family: "DIN Alternate", monospace; }
.chip.active .chip-count { background: rgba(255, 255, 255, 0.22); color: #fff; }

.result-bar { margin-top: 22rpx; }
.sort-btn { height: 56rpx; padding: 0 18rpx; border-radius: 16rpx; background: #fff; border: 1rpx solid #e7eef8; }
.sicon { width: 28rpx; height: 28rpx; }
.sort-label { font-size: 22rpx; color: #4a5b73; font-weight: 600; }
.chev-down { width: 24rpx; height: 24rpx; }

.proj-list { margin-top: 18rpx; }
.page-foot { text-align: center; padding: 30rpx 0 10rpx; color: #b3bfd0; font-size: 20rpx; }

/* 加载骨架 */
.skeleton-list { margin-top: 18rpx; }
.sk-card { background: #fff; border-radius: 24rpx; padding: 26rpx; border: 1rpx solid #e9f0fa; margin-bottom: 20rpx; }
.sk-line { height: 26rpx; border-radius: 8rpx; background: #eef3fa; margin-bottom: 16rpx; }
.sk-line.w60 { width: 60%; }
.sk-line.w40 { width: 40%; }
.sk-line.w80 { width: 80%; margin-bottom: 0; }
.sk-bar { height: 14rpx; border-radius: 8rpx; background: #eef3fa; margin: 24rpx 0 20rpx; }

/* 排序面板 */
.sort-option { display: flex; align-items: center; padding: 24rpx 4rpx; border-bottom: 1rpx solid #f2f6fb; }
.sort-option:last-child { border-bottom: none; }
.so-label { font-size: 27rpx; font-weight: 600; color: #1d2b45; }
.sort-option.active .so-label { color: #2f7fe0; }
.so-lab-desc { margin-top: 6rpx; }
.so-check { width: 44rpx; height: 44rpx; border-radius: 50%; border: 2rpx solid #dbe6f4; display: flex; align-items: center; justify-content: center; flex: none; }
.so-check.on { background: #2f7fe0; border-color: #2f7fe0; }
.so-img { width: 26rpx; height: 26rpx; }
</style>
