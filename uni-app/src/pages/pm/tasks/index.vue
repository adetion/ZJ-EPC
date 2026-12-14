<template>
  <view class="app-page pm tasks-page">
    <AppHeader title="任务中心" :subtitle="headerSub" show-bell :bell-count="unread">
      <template #actions>
        <view class="filter-btn" @tap="showFilterSheet = true">
          <image class="fb-ico" :src="icons.filter" />
        </view>
      </template>
    </AppHeader>

    <view class="page-pad">
      <!-- 统计卡 -->
      <view class="stats-grid">
        <KpiCard label="今日到期" :value="stats.today" unit="项" :sub="stats.today ? '需今日完成' : '今日无到期'" />
        <KpiCard label="进行中" :value="stats.doing" unit="项" sub="任务执行中" />
        <KpiCard label="已完成" :value="stats.done" unit="项" :sub="'完成率 ' + stats.doneRate + '%'" />
        <KpiCard label="逾期" :value="stats.overdue" unit="项" :sub="stats.overdue ? '需重点关注' : '暂无逾期'" />
      </view>

      <!-- 页签 -->
      <view class="seg mt24">
        <view v-for="t in tabs" :key="t.key" class="item" :class="{ active: active === t.key }" @tap="switchTab(t.key)">
          {{ t.label }}<text v-if="tabCount[t.key]" class="seg-count">{{ tabCount[t.key] }}</text>
        </view>
      </view>

      <!-- 搜索 -->
      <view class="mt20">
        <SearchBar v-model="keyword" placeholder="搜索任务 / 项目 / 负责人" @confirm="onSearch" />
      </view>

      <!-- 筛选状态条 -->
      <view v-if="keyword" class="search-tip mt16">
        <text class="muted f12">搜索「{{ keyword }}」共 {{ filtered.length }} 条结果</text>
        <text class="clear-txt" @tap="keyword = ''">清除</text>
      </view>

      <!-- 加载骨架 -->
      <view v-if="loading" class="mt20">
        <view v-for="i in 3" :key="i" class="card skeleton">
          <view class="sk-line w60"></view>
          <view class="sk-line w90 mt16"></view>
          <view class="sk-line w40 mt16"></view>
        </view>
      </view>

      <!-- 任务列表 -->
      <view v-else class="mt20 task-list">
        <view v-for="t in filtered" :key="t.id" class="card task-card" @tap="openTask(t)">
          <view class="row between">
            <view class="row gap8 grow">
              <view class="proj-dot" :class="t.health === '风险' ? 'risk' : ''"></view>
              <text class="proj ellipsis">{{ t.projectName }}</text>
            </view>
            <view class="row gap8">
              <view class="tag" :class="priorityCls(t.priority)">{{ t.priority || '中' }}优先</view>
              <StatusTag :status="displayStatus(t)" />
            </view>
          </view>
          <view class="task-name mt16">{{ t.name }}</view>
          <view class="task-meta mt12">
            <text class="meta-item"><image class="mi" :src="icons.folder" />{{ t.phaseName || '未分阶段' }}</text>
            <text class="meta-item"><image class="mi" :src="icons.user" />{{ t.owner }}</text>
          </view>
          <view class="task-date mt12">
            <image class="mi" :src="icons.calendar" />
            <text>{{ fmt(t.start) }} ~ {{ fmt(t.end) }}</text>
            <text class="due" :class="dueCls(t)">{{ dueText(t) }}</text>
          </view>
          <view class="progress-row mt20">
            <view class="grow">
              <ProgressBar :value="t.progress || 0" :color="progressColor(t.progress || 0)" />
            </view>
            <text class="pct mono">{{ Math.round(t.progress || 0) }}%</text>
          </view>
          <view class="task-actions mt20">
            <view v-if="t.status !== '已完成'" class="btn sm" @tap.stop="completeTask(t)">
              <image class="ai" :src="icons.check" />完成任务
            </view>
            <view v-if="t.status !== '已完成'" class="btn sm primary" @tap.stop="openTask(t)">
              <image class="ai" :src="icons.edit" />更新进度
            </view>
            <view v-else class="done-tip">
              <image class="ai" :src="icons.check" />该任务已完成归档
            </view>
          </view>
        </view>
        <EmptyState v-if="!filtered.length" :text="emptyText">
          <image class="empty-ico" :src="icons.tasks" />
        </EmptyState>
      </view>
      <view class="safe-bottom"></view>
    </view>

    <!-- 更新进度 -->
    <BottomSheet :visible="!!current" :title="current ? current.name : '更新任务进度'" :subtitle="current ? current.projectName : ''" @close="current = null">
      <view v-if="current">
        <view class="sheet-info">
          <view class="info-row">
            <text class="info-label">所属阶段</text>
            <text class="info-val">{{ current.phaseName || '未分阶段' }}</text>
          </view>
          <view class="info-row">
            <text class="info-label">负责人</text>
            <text class="info-val">{{ current.owner }}</text>
          </view>
          <view class="info-row">
            <text class="info-label">起止日期</text>
            <text class="info-val">{{ fmt(current.start) }} ~ {{ fmt(current.end) }}</text>
          </view>
          <view class="info-row">
            <text class="info-label">优先级</text>
            <text class="info-val">{{ current.priority || '中' }}</text>
          </view>
        </view>
        <view class="progress-head row between mt24">
          <text class="fw6">任务进度</text>
          <text class="progress-big mono">{{ draftProgress }}%</text>
        </view>
        <slider class="mt16" :value="draftProgress" :min="0" :max="100" :step="5" activeColor="#2f7fe0" backgroundColor="#eef3f9" block-size="24" @changing="onSlider" @change="onSlider" />
        <view class="quick-row mt16">
          <view v-for="q in quickValues" :key="q" class="quick" :class="{ active: draftProgress === q }" @tap="setProgress(q)">{{ q }}%</view>
        </view>
        <view class="preview mt20">
          <text class="muted f12">保存后状态将更新为</text>
          <StatusTag :status="draftStatus" />
        </view>
        <view class="sheet-actions mt24">
          <view class="btn block" @tap="current = null">取消</view>
          <view class="btn block primary" @tap="saveProgress">保存更新</view>
        </view>
      </view>
    </BottomSheet>

    <!-- 筛选说明 -->
    <BottomSheet :visible="showFilterSheet" title="任务筛选说明" subtitle="按截止时间与执行状态过滤" @close="showFilterSheet = false">
      <view class="filter-desc">
        <view class="fd-row"><view class="tag blue">全部</view><text>展示全部项目任务，共 {{ tabCount.all }} 项</text></view>
        <view class="fd-row"><view class="tag orange">今日</view><text>今日到期且未完成的任务，共 {{ tabCount.today }} 项</text></view>
        <view class="fd-row"><view class="tag blue">进行中</view><text>状态为进行中的任务，共 {{ tabCount.doing }} 项</text></view>
        <view class="fd-row"><view class="tag green">已完成</view><text>已完成归档任务，共 {{ tabCount.done }} 项</text></view>
        <view class="fd-row"><view class="tag red">逾期</view><text>已超过截止日期且未完成，共 {{ tabCount.overdue }} 项</text></view>
      </view>
      <view class="btn block primary mt24" @tap="showFilterSheet = false">知道了</view>
      <view class="safe-bottom"></view>
    </BottomSheet>

    <TabBar active="tasks" />
  </view>
</template>

<script>
import AppHeader from '../../../components/AppHeader.vue';
import TabBar from '../../../components/TabBar.vue';
import SearchBar from '../../../components/SearchBar.vue';
import StatusTag from '../../../components/StatusTag.vue';
import ProgressBar from '../../../components/ProgressBar.vue';
import EmptyState from '../../../components/EmptyState.vue';
import BottomSheet from '../../../components/BottomSheet.vue';
import KpiCard from '../../../components/KpiCard.vue';
import { store, allMyTasks, updateTask, unreadCount, toast } from '../../../store/index.js';
import { icon } from '../../../utils/icons.js';
import { date, daysBetween, today, progressColor } from '../../../utils/format.js';

export default {
  components: { AppHeader, TabBar, SearchBar, StatusTag, ProgressBar, EmptyState, BottomSheet, KpiCard },
  data() {
    return {
      mode: store.mode,
      active: 'all',
      keyword: '',
      loading: true,
      current: null,
      draftProgress: 0,
      showFilterSheet: false,
      quickValues: [0, 25, 50, 75, 100],
      icons: {
        filter: icon('filter', '#33415c', 2, 34),
        folder: icon('folder', '#8a99ad', 2, 26),
        user: icon('user', '#8a99ad', 2, 26),
        calendar: icon('calendar', '#8a99ad', 2, 26),
        check: icon('check', '#33415c', 2, 26),
        edit: icon('edit', '#ffffff', 2, 26),
        tasks: icon('tasks', '#c3cfdf', 1.6, 96)
      },
      tabs: [
        { key: 'all', label: '全部' },
        { key: 'today', label: '今日' },
        { key: 'doing', label: '进行中' },
        { key: 'done', label: '已完成' },
        { key: 'overdue', label: '逾期' }
      ]
    };
  },
  computed: {
    tasks() { return allMyTasks(); },
    unread() { return unreadCount(); },
    stats() {
      const list = this.tasks;
      const t = today();
      const done = list.filter(x => x.status === '已完成');
      return {
        today: list.filter(x => x.end === t && x.status !== '已完成').length,
        doing: list.filter(x => x.status === '进行中').length,
        done: done.length,
        doneRate: list.length ? Math.round(done.length / list.length * 100) : 0,
        overdue: list.filter(x => x.status !== '已完成' && x.end && x.end < t).length
      };
    },
    headerSub() {
      const left = this.tasks.filter(t => t.status !== '已完成').length;
      return '共 ' + this.tasks.length + ' 项任务 · 待办 ' + left + ' 项';
    },
    tabCount() {
      const list = this.tasks;
      const t = today();
      return {
        all: list.length,
        today: list.filter(x => x.end === t && x.status !== '已完成').length,
        doing: list.filter(x => x.status === '进行中').length,
        done: list.filter(x => x.status === '已完成').length,
        overdue: list.filter(x => x.status !== '已完成' && x.end && x.end < t).length
      };
    },
    filtered() {
      const t = today();
      let list = this.tasks;
      if (this.active === 'today') list = list.filter(x => x.end === t && x.status !== '已完成');
      else if (this.active === 'doing') list = list.filter(x => x.status === '进行中');
      else if (this.active === 'done') list = list.filter(x => x.status === '已完成');
      else if (this.active === 'overdue') list = list.filter(x => x.status !== '已完成' && x.end && x.end < t);
      if (this.keyword.trim()) {
        const k = this.keyword.trim().toLowerCase();
        list = list.filter(x => [x.name, x.projectName, x.owner, x.phaseName].join(' ').toLowerCase().indexOf(k) >= 0);
      }
      const order = { '高': 0, '中': 1, '低': 2 };
      return list.slice().sort((a, b) => {
        const ao = a.status === '已完成' ? 1 : 0;
        const bo = b.status === '已完成' ? 1 : 0;
        if (ao !== bo) return ao - bo;
        const ap = order[a.priority] != null ? order[a.priority] : 1;
        const bp = order[b.priority] != null ? order[b.priority] : 1;
        if (ap !== bp) return ap - bp;
        return String(a.end).localeCompare(String(b.end));
      });
    },
    draftStatus() {
      if (this.draftProgress >= 100) return '已完成';
      if (this.draftProgress > 0) return '进行中';
      return '未开始';
    },
    emptyText() {
      if (this.keyword.trim()) return '未找到匹配「' + this.keyword.trim() + '」的任务';
      const map = { all: '暂无项目任务', today: '今日没有到期的任务', doing: '暂无进行中的任务', done: '暂无已完成任务', overdue: '暂无逾期任务，项目执行良好' };
      return map[this.active] || '暂无任务';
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
    const tab = q && q.tab;
    if (tab && ['all', 'today', 'doing', 'done', 'overdue'].indexOf(tab) >= 0) this.active = tab;
  },
  onReady() {
    setTimeout(() => { this.loading = false; }, 260);
  },
  methods: {
    fmt(v) { return date(v).slice(5).replace('-', '/'); },
    switchTab(key) { this.active = key; },
    onSearch() {},
    priorityCls(p) { return p === '高' ? 'red' : p === '中' ? 'orange' : 'gray'; },
    displayStatus(t) {
      if (t.status !== '已完成' && t.end && t.end < today()) return '已延期';
      return t.status || '未开始';
    },
    dueCls(t) {
      if (t.status === '已完成') return 'done';
      if (t.end < today()) return 'over';
      if (t.end === today()) return 'today';
      return '';
    },
    dueText(t) {
      if (t.status === '已完成') return '已完成';
      const d = daysBetween(today(), t.end);
      if (d < 0) return '逾期 ' + Math.abs(d) + ' 天';
      if (d === 0) return '今日到期';
      return '剩余 ' + d + ' 天';
    },
    progressColor,
    openTask(t) {
      this.current = t;
      this.draftProgress = Math.round(Number(t.progress) || 0);
    },
    onSlider(e) { this.draftProgress = e.detail.value; },
    setProgress(v) { this.draftProgress = v; },
    saveProgress() {
      const t = this.current;
      if (!t) return;
      const p = Math.max(0, Math.min(100, this.draftProgress));
      const status = p >= 100 ? '已完成' : (p > 0 ? '进行中' : '未开始');
      const ok = updateTask(t.projectId, t.id, { progress: p, status });
      if (ok) toast(p >= 100 ? '任务已完成' : '任务进度已更新为 ' + p + '%');
      this.current = null;
    },
    completeTask(t) {
      uni.showModal({
        title: '完成任务',
        content: '确认将「' + t.name + '」标记为已完成？',
        confirmColor: '#2F7FE0',
        success: (res) => {
          if (!res.confirm) return;
          const ok = updateTask(t.projectId, t.id, { progress: 100, status: '已完成' });
          if (ok) toast('任务已完成并归档');
        }
      });
    }
  }
};
</script>

<style scoped>
.tasks-page { padding-bottom: calc(150rpx + env(safe-area-inset-bottom)); }
.filter-btn { width: 64rpx; height: 64rpx; border-radius: 50%; background: #fff; box-shadow: 0 4rpx 14rpx rgba(30, 70, 130, .1); display: flex; align-items: center; justify-content: center; }
.fb-ico { width: 32rpx; height: 32rpx; }
.stats-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 14rpx; }
.stats-grid :deep(.kpi) { padding: 18rpx 16rpx; border-radius: 18rpx; }
.stats-grid :deep(.kpi-label) { font-size: 20rpx; }
.stats-grid :deep(.kpi-value) { font-size: 40rpx; }
.stats-grid :deep(.kpi-sub) { font-size: 17rpx; margin-top: 6rpx; }
.stats-grid :deep(.kpi-sub .muted) { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.seg .item { position: relative; font-size: 23rpx; }
.seg-count { margin-left: 4rpx; font-size: 17rpx; opacity: .65; font-family: "DIN Alternate", monospace; }
.search-tip { display: flex; align-items: center; justify-content: space-between; padding: 0 8rpx; }
.clear-txt { font-size: 22rpx; color: #2f7fe0; padding: 4rpx 10rpx; }
.task-card { padding: 26rpx 26rpx 22rpx; border-radius: 22rpx; }
.task-card + .task-card { margin-top: 18rpx; }
.proj-dot { width: 12rpx; height: 12rpx; border-radius: 50%; background: #2f7fe0; flex: none; }
.proj-dot.risk { background: #e4555f; }
.proj { font-size: 22rpx; color: #6f7f95; max-width: 300rpx; }
.task-name { font-size: 30rpx; font-weight: 700; color: #1d2b45; line-height: 1.4; }
.task-meta { display: flex; align-items: center; gap: 22rpx; }
.meta-item { display: flex; align-items: center; gap: 6rpx; font-size: 21rpx; color: #8a99ad; max-width: 290rpx; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.mi { width: 24rpx; height: 24rpx; flex: none; }
.task-date { display: flex; align-items: center; gap: 8rpx; font-size: 21rpx; color: #7c8ba1; }
.due { margin-left: auto; font-size: 20rpx; color: #8a99ad; }
.due.over { color: #e4555f; font-weight: 600; }
.due.today { color: #cf881d; font-weight: 600; }
.due.done { color: #169c63; }
.progress-row { display: flex; align-items: center; gap: 16rpx; }
.pct { font-size: 24rpx; font-weight: 700; color: #33415c; width: 68rpx; text-align: right; }
.task-actions { display: flex; align-items: center; gap: 16rpx; }
.task-actions .btn { flex: 1; }
.ai { width: 26rpx; height: 26rpx; }
.done-tip { display: flex; align-items: center; gap: 8rpx; font-size: 21rpx; color: #169c63; }
.done-tip .ai { width: 24rpx; height: 24rpx; }
.empty-ico { width: 108rpx; height: 108rpx; }
.skeleton { padding: 30rpx 28rpx; }
.sk-line { height: 26rpx; border-radius: 8rpx; background: linear-gradient(90deg, #eef3f9 25%, #f7fafd 50%, #eef3f9 75%); background-size: 200% 100%; animation: sk 1.2s linear infinite; }
.sk-line.w60 { width: 60%; } .sk-line.w90 { width: 90%; height: 34rpx; } .sk-line.w40 { width: 40%; }
@keyframes sk { 0% { background-position: 200% 0; } 100% { background-position: -200% 0; } }
.sheet-info { background: #f7fafd; border-radius: 16rpx; padding: 6rpx 22rpx; }
.info-row { display: flex; align-items: center; justify-content: space-between; padding: 14rpx 0; border-bottom: 1rpx solid #eef3f9; }
.info-row:last-child { border-bottom: none; }
.info-label { font-size: 23rpx; color: #8a99ad; }
.info-val { font-size: 24rpx; color: #1d2b45; font-weight: 500; }
.progress-head { align-items: center; }
.progress-big { font-size: 40rpx; font-weight: 700; color: #2f7fe0; }
.quick-row { display: flex; gap: 12rpx; }
.quick { flex: 1; height: 60rpx; border-radius: 12rpx; background: #f2f6fc; color: #5c6b81; font-size: 23rpx; display: flex; align-items: center; justify-content: center; font-family: "DIN Alternate", monospace; }
.quick.active { background: rgba(47, 127, 224, .12); color: #2f7fe0; font-weight: 700; }
.preview { display: flex; align-items: center; justify-content: space-between; background: #f7fafd; border-radius: 14rpx; padding: 16rpx 20rpx; }
.sheet-actions { display: flex; gap: 18rpx; }
.sheet-actions .btn { flex: 1; height: 80rpx; border-radius: 18rpx; }
.filter-desc { display: flex; flex-direction: column; gap: 20rpx; }
.fd-row { display: flex; align-items: center; gap: 16rpx; font-size: 24rpx; color: #5c6b81; }
</style>
