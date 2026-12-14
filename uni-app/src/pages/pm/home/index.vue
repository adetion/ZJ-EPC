<template>
  <view class="app-page" :class="store.mode">
    <AppHeader title="项目管理中心" :subtitle="userLine" :show-bell="false">
      <template #actions>
        <view class="icon-btn" @tap="openSearch">
          <image class="hicon" :src="icons.search" />
        </view>
        <view class="icon-btn" @tap="goMessages">
          <image class="hicon" :src="icons.bell" />
          <view v-if="unread" class="badge-dot">{{ unread > 99 ? '99+' : unread }}</view>
        </view>
      </template>
    </AppHeader>

    <view class="page-pad">
      <!-- 工作台问候条 -->
      <view class="hero-card">
        <view class="hero-deco deco-1"></view>
        <view class="hero-deco deco-2"></view>
        <view class="row between hero-top">
          <view class="grow">
            <view class="hero-hi">{{ greeting }}，{{ userName }}</view>
            <view class="hero-date">{{ todayText }}</view>
          </view>
          <view class="hero-role">{{ roleText }}</view>
        </view>
        <view class="hero-chips row">
          <view class="hero-chip" @tap="goTasks">
            <text class="hc-v money">{{ topTasks.length > 0 ? topTasks.length : todayTaskCount }}</text>
            <text class="hc-l">近期任务</text>
          </view>
          <view class="hero-chip" @tap="goApprovals">
            <text class="hc-v money">{{ stats.pendingApprovals }}</text>
            <text class="hc-l">待办审批</text>
          </view>
          <view class="hero-chip" @tap="goProjects">
            <text class="hc-v money">{{ stats.activeProjects }}</text>
            <text class="hc-l">进行中项目</text>
          </view>
        </view>
      </view>

      <!-- 5 项 KPI -->
      <view class="kpi-grid">
        <view class="kg span3">
          <KpiCard label="我的项目" :value="stats.myProjects" unit="个" :sub="'在管 ' + stats.activeProjects + ' 个'" />
        </view>
        <view class="kg span3">
          <KpiCard label="进行中" :value="stats.activeProjects" unit="个" :sub="'项目总数 ' + stats.myProjects + ' 个'" accent="blue" />
        </view>
        <view class="kg span2">
          <KpiCard label="任务完成率" :value="Math.round(stats.taskRate)" unit="%" :sub="stats.taskDone + '/' + stats.myTasks + ' 已完成'" />
        </view>
        <view class="kg span2">
          <KpiCard label="待办审批" :value="stats.pendingApprovals" unit="条" sub="待我处理" />
        </view>
        <view class="kg span2">
          <KpiCard label="风险预警" :value="stats.alertCount" unit="条" :sub="'高等级 ' + highAlertCount + ' 条'" />
        </view>
      </view>

      <!-- 近期任务 -->
      <SectionCard title="近期任务" :more="'任务中心'" @more="goTasks">
        <view class="sec-tip row between" v-if="topTasks.length">
          <text class="muted f12">按截止时间排序，可快速完成任务</text>
          <text class="muted f12">{{ topTasks.length }} 项进行中</text>
        </view>
        <view class="task-list">
          <TaskRow v-for="t in topTasks" :key="t.projectId + '_' + t.id" :task="t" @open="openTask" @done="quickDone" />
        </view>
        <EmptyState v-if="!topTasks.length" text="暂无待处理任务，今日工作已全部完成" />
      </SectionCard>

      <!-- 我的项目 · 横向卡片 -->
      <SectionCard title="我的项目" :more="'全部项目'" @more="goProjects">
        <scroll-view v-if="topProjects.length" class="proj-scroll" scroll-x :show-scrollbar="false">
          <view class="proj-track">
            <view v-for="p in topProjects" :key="p.id" class="proj-slide">
              <ProjectCard :project="p" />
            </view>
          </view>
        </scroll-view>
        <EmptyState v-else text="暂无项目，可在项目列表查看全部项目" />
      </SectionCard>

      <!-- 待办审批 -->
      <SectionCard title="待办审批" :more="'审批中心'" @more="goApprovals">
        <view class="approval-list">
          <ApprovalRow v-for="a in topApprovals" :key="a.id" :approval="a" @open="openApproval" @approve="quickApprove" />
        </view>
        <EmptyState v-if="!topApprovals.length" text="暂无待办审批，审批已全部处理" />
      </SectionCard>

      <!-- 项目动态 -->
      <SectionCard title="项目动态">
        <view v-if="topFeeds.length" class="timeline">
          <view v-for="(f, i) in topFeeds" :key="f.id" class="tl-item" @tap="openFeed(f)">
            <view class="tl-rail">
              <view class="tl-dot" :class="{ first: i === 0 }"></view>
              <view v-if="i < topFeeds.length - 1" class="tl-line"></view>
            </view>
            <view class="tl-body">
              <view class="tl-content">{{ f.content }}</view>
              <view class="tl-meta row gap8">
                <text class="tl-proj ellipsis">{{ f.projectName }}</text>
                <text class="muted f12">{{ f.user }} · {{ timeAgo(f.createdAt) }}</text>
              </view>
            </view>
          </view>
        </view>
        <EmptyState v-else text="暂无项目动态" />
      </SectionCard>

      <!-- 风险预警 -->
      <SectionCard title="风险预警" :more="'全部项目'" @more="goProjects">
        <view class="risk-list">
          <view v-for="r in topAlerts" :key="r.id" class="risk-row" @tap="openRisk(r)">
            <view class="risk-level" :class="levelCls(r.level)">{{ r.level }}</view>
            <view class="grow" style="min-width: 0">
              <view class="risk-title ellipsis">{{ r.title }}</view>
              <view class="risk-desc muted f12 ellipsis">{{ r.desc }}</view>
            </view>
            <image class="chev" :src="icons.right" />
          </view>
        </view>
        <EmptyState v-if="!topAlerts.length" text="当前项目运行平稳，暂无风险预警" />
      </SectionCard>

      <!-- 快捷入口 -->
      <SectionCard title="快捷操作">
        <view class="quick-grid">
          <view v-for="q in quickActions" :key="q.key" class="q-item" @tap="doQuick(q.key)">
            <view class="q-ico" :style="{ background: q.bg }">
              <image class="q-img" :src="q.icon" />
            </view>
            <text class="q-label">{{ q.label }}</text>
          </view>
        </view>
      </SectionCard>

      <view class="page-foot muted f12">数据实时同步 · 中建数智项目管理中心</view>
    </view>

    <!-- 全局搜索 -->
    <BottomSheet :visible="searchVisible" title="全局搜索" subtitle="项目 · 任务 · 审批 · 合同" @close="searchVisible = false">
      <SearchBar v-model="searchQ" placeholder="搜索项目、任务、审批、合同" @confirm="noop" />
      <view class="search-results">
        <view v-for="(r, i) in searchResults" :key="i" class="sr-item" @tap="pickSearch(r)">
          <view class="tag blue sr-type">{{ r.type }}</view>
          <view class="grow" style="min-width: 0">
            <view class="sr-title ellipsis">{{ r.title }}</view>
            <view class="sr-desc muted f12 ellipsis">{{ r.desc }}</view>
          </view>
          <image class="chev" :src="icons.right" />
        </view>
        <EmptyState v-if="searchQ && !searchResults.length" text="未找到匹配内容" />
        <view v-if="!searchQ" class="search-hint muted f12">输入关键词搜索项目、任务、审批与合同</view>
      </view>
    </BottomSheet>

    <!-- 新建任务：选择项目 -->
    <BottomSheet :visible="taskPickerVisible" title="新建任务" subtitle="选择要添加任务的项目" @close="taskPickerVisible = false">
      <view v-for="p in allProjects" :key="p.id" class="pick-row" @tap="pickProjectForTask(p)">
        <view class="pick-ico"><image class="pick-img" :src="icons.folder" /></view>
        <view class="grow" style="min-width: 0">
          <view class="pick-name ellipsis">{{ p.name }}</view>
          <view class="muted f12 ellipsis">{{ p.code }} · 项目经理 {{ p.manager }}</view>
        </view>
        <image class="chev" :src="icons.right" />
      </view>
    </BottomSheet>

    <TabBar active="home" />
  </view>
</template>

<script>
import { store, pmHomeStats, projects, updateTask, approve, alerts, unreadCount, allMyTasks, searchAll, toast } from '../../../store/index.js';
import { icon } from '../../../utils/icons.js';
import { today, timeAgo as fmtTimeAgo } from '../../../utils/format.js';
import AppHeader from '../../../components/AppHeader.vue';
import TabBar from '../../../components/TabBar.vue';
import SectionCard from '../../../components/SectionCard.vue';
import KpiCard from '../../../components/KpiCard.vue';
import ProjectCard from '../../../components/ProjectCard.vue';
import EmptyState from '../../../components/EmptyState.vue';
import BottomSheet from '../../../components/BottomSheet.vue';
import SearchBar from '../../../components/SearchBar.vue';
import TaskRow from '../../../components/pm/TaskRow.vue';
import ApprovalRow from '../../../components/pm/ApprovalRow.vue';

export default {
  components: { AppHeader, TabBar, SectionCard, KpiCard, ProjectCard, EmptyState, BottomSheet, SearchBar, TaskRow, ApprovalRow },
  data() {
    // 本地/H5 预览时可能先以 lead 模式加载，PM 页面在此纠正运行模式，保证共享组件（TabBar/ProjectCard）正确
    try {
      if (uni.getStorageSync('zj.mobile.mode') !== 'pm') uni.setStorageSync('zj.mobile.mode', 'pm');
    } catch (e) {}
    if (store.mode !== 'pm') store.mode = 'pm';
    return {
      store,
      tick: 0,
      searchVisible: false,
      searchQ: '',
      taskPickerVisible: false,
      icons: {
        search: icon('search', '#2f4a72', 2, 38),
        bell: icon('bell', '#2f4a72', 2, 38),
        right: icon('right', '#c0cbda', 2, 30),
        folder: icon('folder', '#2f7fe0', 2, 36)
      },
      quickActions: [
        { key: 'newTask', label: '新建任务', icon: icon('plus', '#2f7fe0', 2, 40), bg: '#eef5ff' },
        { key: 'projects', label: '项目列表', icon: icon('folder', '#21b3a3', 2, 40), bg: '#e9f9f5' },
        { key: 'tasks', label: '任务中心', icon: icon('tasks', '#e08b2a', 2, 40), bg: '#fff5e8' },
        { key: 'approvals', label: '审批中心', icon: icon('check', '#7a6ff0', 2, 40), bg: '#f1efff' },
        { key: 'messages', label: '消息中心', icon: icon('bell', '#e4555f', 2, 40), bg: '#fdeef0' }
      ]
    };
  },
  computed: {
    userName() { return store.user.name || '陈一凡'; },
    userLine() { return this.userName + ' · 项目经理'; },
    roleText() { return '项目经理'; },
    stats() { this.tick; return pmHomeStats(); },
    todayTaskCount() { this.tick; const t = today(); return allMyTasks().filter(x => x.end === t && x.status !== '已完成').length; },
    topTasks() { this.tick; return pmHomeStats().tasks; },
    topProjects() { return projects().slice(0, 4); },
    topApprovals() { this.tick; return pmHomeStats().approvals; },
    topFeeds() { this.tick; return pmHomeStats().feeds.slice(0, 5); },
    topAlerts() { this.tick; return alerts().slice(0, 3); },
    highAlertCount() { this.tick; return alerts().filter(a => a.level === '高').length; },
    allProjects() { return projects(); },
    unread() { this.tick; return unreadCount(); },
    searchResults() { const q = this.searchQ.trim(); if (!q) return []; return searchAll(q).slice(0, 12); },
    greeting() {
      const h = new Date().getHours();
      if (h < 6) return '凌晨好';
      if (h < 12) return '上午好';
      if (h < 14) return '中午好';
      if (h < 18) return '下午好';
      return '晚上好';
    },
    todayText() {
      const d = new Date();
      const w = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][d.getDay()];
      return `${d.getMonth() + 1}月${d.getDate()}日 ${w} · 项目管理工作台`;
    }
  },
  onShow() { this.tick++; },
  mounted() { this.ensureMode(); },
  methods: {
    timeAgo(v) { return fmtTimeAgo(v); },
    ensureMode() {
      if (store.mode !== 'pm') store.mode = 'pm';
      try { if (uni.getStorageSync('zj.mobile.mode') !== 'pm') uni.setStorageSync('zj.mobile.mode', 'pm'); } catch (e) {}
    },
    refresh() { this.tick++; toast('数据已刷新'); },
    noop() {},
    levelCls(level) { return level === '高' ? 'high' : level === '中' ? 'mid' : 'low'; },
    openTask(t) { uni.navigateTo({ url: '/pages/pm/project/detail?id=' + t.projectId }); },
    quickDone(t) {
      if (!t || t.status === '已完成') return;
      updateTask(t.projectId, t.id, { progress: 100, status: '已完成', doneAt: today() });
      toast('已完成：' + t.name);
      this.tick++;
    },
    openApproval(a) { uni.navigateTo({ url: '/pages/pm/approval/detail?id=' + a.id }); },
    quickApprove(a) {
      approve(a.id, '同意（移动端快速审批）', 'approve');
      toast('已同意：' + (a.title || ''));
      this.tick++;
    },
    openFeed(f) { uni.navigateTo({ url: '/pages/pm/project/detail?id=' + f.projectId }); },
    openRisk(r) { if (r.projectId) uni.navigateTo({ url: '/pages/pm/project/detail?id=' + r.projectId }); },
    goProjects() { uni.reLaunch({ url: '/pages/pm/projects/index' }); },
    goTasks() { uni.reLaunch({ url: '/pages/pm/tasks/index' }); },
    goApprovals() { uni.reLaunch({ url: '/pages/pm/approvals/index' }); },
    goMessages() { uni.navigateTo({ url: '/pages/pm/messages/index' }); },
    openSearch() { this.searchVisible = true; this.searchQ = ''; },
    pickSearch(r) {
      this.searchVisible = false;
      if (r.approvalId) uni.navigateTo({ url: '/pages/pm/approval/detail?id=' + r.approvalId });
      else if (r.projectId) uni.navigateTo({ url: '/pages/pm/project/detail?id=' + r.projectId });
      else toast('该结果暂无可跳转页面');
    },
    doQuick(key) {
      if (key === 'newTask') { this.taskPickerVisible = true; return; }
      if (key === 'projects') return this.goProjects();
      if (key === 'tasks') return this.goTasks();
      if (key === 'approvals') return this.goApprovals();
      if (key === 'messages') return this.goMessages();
    },
    pickProjectForTask(p) {
      this.taskPickerVisible = false;
      uni.navigateTo({ url: '/pages/pm/project/detail?id=' + p.id + '&action=addTask' });
    }
  }
};
</script>

<style scoped>
.hicon { width: 36rpx; height: 36rpx; }

/* 问候 hero */
.hero-card {
  margin-top: 8rpx;
  border-radius: 28rpx;
  padding: 30rpx 30rpx 26rpx;
  background:
    radial-gradient(120% 140% at 92% 0%, rgba(126, 205, 255, 0.42), transparent 58%),
    linear-gradient(128deg, #2f7fe0 0%, #1f66c9 58%, #1a58b4 100%);
  color: #fff;
  position: relative;
  overflow: hidden;
  box-shadow: 0 10rpx 30rpx rgba(31, 102, 201, 0.28);
}
.hero-deco { position: absolute; border-radius: 50%; pointer-events: none; }
.deco-1 { width: 260rpx; height: 260rpx; right: -80rpx; top: -120rpx; background: rgba(255, 255, 255, 0.1); }
.deco-2 { width: 150rpx; height: 150rpx; right: 60rpx; bottom: -90rpx; border: 1rpx solid rgba(255, 255, 255, 0.22); }
.hero-top { position: relative; z-index: 2; }
.hero-hi { font-size: 34rpx; font-weight: 700; letter-spacing: 0.5rpx; }
.hero-date { font-size: 21rpx; color: rgba(255, 255, 255, 0.78); margin-top: 10rpx; }
.hero-role {
  flex: none; height: 44rpx; padding: 0 16rpx; border-radius: 22rpx;
  background: rgba(255, 255, 255, 0.18); border: 1rpx solid rgba(255, 255, 255, 0.25);
  font-size: 20rpx; display: flex; align-items: center;
}
.hero-chips { margin-top: 24rpx; gap: 16rpx; position: relative; z-index: 2; }
.hero-chip {
  flex: 1; min-width: 0; border-radius: 18rpx; padding: 16rpx 18rpx;
  background: rgba(255, 255, 255, 0.14); border: 1rpx solid rgba(255, 255, 255, 0.18);
  display: flex; flex-direction: column; gap: 4rpx;
}
.hc-v { font-size: 34rpx; font-weight: 700; line-height: 1.1; }
.hc-l { font-size: 19rpx; color: rgba(255, 255, 255, 0.78); }

/* KPI 网格 */
.kpi-grid { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 16rpx; margin-top: 24rpx; }
.kg { min-width: 0; }
.kg.span3 { grid-column: span 3; }
.kg.span2 { grid-column: span 2; }

.sec-tip { margin-bottom: 4rpx; }
.task-list { margin-top: 2rpx; }

/* 我的项目横滑 */
.proj-scroll { width: 100%; margin-top: 2rpx; }
.proj-track { display: flex; width: max-content; padding: 4rpx 0 6rpx; }
.proj-slide { width: 620rpx; flex: none; margin-right: 20rpx; }
.proj-slide:last-child { margin-right: 0; }

/* 动态时间线 */
.timeline { padding-top: 2rpx; }
.tl-item { display: flex; gap: 18rpx; }
.tl-rail { width: 26rpx; display: flex; flex-direction: column; align-items: center; flex: none; }
.tl-dot { width: 16rpx; height: 16rpx; border-radius: 50%; background: #cfe0f5; margin-top: 10rpx; flex: none; }
.tl-dot.first { background: #2f7fe0; box-shadow: 0 0 0 6rpx rgba(47, 127, 224, 0.12); }
.tl-line { width: 2rpx; flex: 1; background: #e8eff8; margin: 6rpx 0; min-height: 28rpx; }
.tl-body { flex: 1; min-width: 0; padding-bottom: 22rpx; }
.tl-item:last-child .tl-body { padding-bottom: 2rpx; }
.tl-content { font-size: 25rpx; color: #33415c; line-height: 1.55; }
.tl-meta { margin-top: 8rpx; overflow: hidden; }
.tl-proj { font-size: 21rpx; color: #2f7fe0; background: #eef5ff; border-radius: 8rpx; padding: 3rpx 10rpx; max-width: 320rpx; }

/* 风险 */
.risk-row { display: flex; align-items: center; gap: 16rpx; padding: 20rpx 0; }
.risk-row + .risk-row { border-top: 1rpx solid #f2f6fb; }
.risk-level { width: 56rpx; height: 56rpx; border-radius: 14rpx; display: flex; align-items: center; justify-content: center; font-size: 22rpx; font-weight: 700; flex: none; }
.risk-level.high { background: #fdeef0; color: #d9414d; }
.risk-level.mid { background: #fff5e8; color: #d9860f; }
.risk-level.low { background: #eef5ff; color: #2f7fe0; }
.risk-title { font-size: 26rpx; font-weight: 600; color: #1d2b45; }
.risk-desc { margin-top: 6rpx; }
.chev { width: 26rpx; height: 26rpx; flex: none; }

/* 快捷操作 */
.quick-grid { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 8rpx; }
.q-item { display: flex; flex-direction: column; align-items: center; gap: 12rpx; padding: 10rpx 0; }
.q-ico { width: 84rpx; height: 84rpx; border-radius: 24rpx; display: flex; align-items: center; justify-content: center; }
.q-img { width: 40rpx; height: 40rpx; }
.q-label { font-size: 21rpx; color: #4a5b73; }

/* 搜索 / 选择项目 */
.search-results { margin-top: 18rpx; }
.sr-item { display: flex; align-items: center; gap: 16rpx; padding: 20rpx 0; }
.sr-item + .sr-item { border-top: 1rpx solid #f2f6fb; }
.sr-type { flex: none; height: 34rpx; font-size: 18rpx; }
.sr-title { font-size: 26rpx; font-weight: 600; color: #1d2b45; }
.sr-desc { margin-top: 6rpx; }
.search-hint { text-align: center; padding: 30rpx 0 10rpx; }
.pick-row { display: flex; align-items: center; gap: 16rpx; padding: 20rpx 0; }
.pick-row + .pick-row { border-top: 1rpx solid #f2f6fb; }
.pick-ico { width: 72rpx; height: 72rpx; border-radius: 18rpx; background: #eef5ff; display: flex; align-items: center; justify-content: center; flex: none; }
.pick-img { width: 38rpx; height: 38rpx; }
.pick-name { font-size: 26rpx; font-weight: 600; color: #1d2b45; }

.page-foot { text-align: center; padding: 30rpx 0 10rpx; color: #b3bfd0; font-size: 20rpx; }
</style>
