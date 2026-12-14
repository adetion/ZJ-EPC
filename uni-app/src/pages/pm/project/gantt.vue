<template>
  <view class="app-page gantt-page" :class="mode">
    <AppHeader :title="p ? p.name : '项目甘特'" :subtitle="p ? p.code + ' · 全屏甘特' : '全屏甘特'" back rightText="项目详情" @right="goProject" />

    <view v-if="!p" class="page-pad mt24"><EmptyState text="项目不存在或已删除" /></view>

    <view v-else class="page-pad">
      <view class="card gantt-card">
        <view class="row between">
          <view class="row gap12">
            <view class="g-tag">全屏甘特</view>
            <text class="muted f12">{{ (p.tasks || []).length }} 项任务 · {{ (p.milestones || []).length }} 个里程碑</text>
          </view>
          <view class="tag blue">{{ p.stage }}</view>
        </view>
        <view class="row between mt12">
          <text class="muted f12">项目经理 {{ p.manager }} · 进度 {{ p.progress }}%</text>
          <view class="seg g-view">
            <view class="item active" @tap="noop">拖动 / 双指缩放</view>
          </view>
        </view>
        <view class="mt16">
          <GanttMobile :project="p" editable fullscreen @changed="onChanged" />
        </view>
      </view>

      <view class="gantt-tip">
        <text class="gt-l">操作提示</text>
        <text class="gt-v">左右滑动时间轴 · 日/周/月切换视图 · 拖动任务条改期 · 点击任务更新进度与日期，保存后自动同步项目计划。</text>
      </view>
      <view class="row gap12 mt16">
        <view class="btn grow" @tap="goProject">返回项目工作台</view>
        <view class="btn grow primary" @tap="scrollTopTip">任务改期已同步</view>
      </view>
    </view>

    <view class="safe-bottom"></view>
  </view>
</template>
<script>
import { store, projectById, toast, addFeed } from '../../../store/index.js';
import AppHeader from '../../../components/AppHeader.vue';
import EmptyState from '../../../components/EmptyState.vue';
import GanttMobile from '../../../components/GanttMobile.vue';

export default {
  name: 'PMProjectGantt',
  components: { AppHeader, EmptyState, GanttMobile },
  data() {
    return { mode: store.mode, projectId: 'p001' };
  },
  computed: {
    p() { return projectById(this.projectId); }
  },
  onLoad(options) {
    if (options && options.id) this.projectId = options.id;
    store.ui.activeProject = this.projectId;
  },
  methods: {
    onChanged() {
      toast('甘特计划已同步至项目任务');
      addFeed(this.projectId, '在甘特图中调整了任务计划');
    },
    goProject() {
      uni.redirectTo({ url: '/pages/pm/project/detail?id=' + this.projectId });
    },
    noop() {},
    scrollTopTip() {
      toast('计划变更已实时写入项目任务');
    }
  }
};
</script>
<style scoped>
.gantt-page { padding-bottom: calc(40rpx + env(safe-area-inset-bottom)); }
.gantt-card { margin-top: 20rpx; padding: 22rpx 18rpx; }
.g-tag { height: 40rpx; padding: 0 14rpx; border-radius: 8rpx; background: rgba(47,127,224,.1); color: #2f7fe0; font-size: 21rpx; display: inline-flex; align-items: center; }
.g-view { width: 240rpx; }
.g-view .item { font-size: 20rpx; }
.gantt-tip { margin-top: 18rpx; padding: 20rpx 22rpx; border-radius: 16rpx; background: #f4f8ff; border: 1rpx solid #e2edfb; display: flex; flex-direction: column; gap: 8rpx; }
.gt-l { font-size: 21rpx; font-weight: 600; color: #2f7fe0; }
.gt-v { font-size: 21rpx; color: #5c6b81; line-height: 1.6; }
</style>
