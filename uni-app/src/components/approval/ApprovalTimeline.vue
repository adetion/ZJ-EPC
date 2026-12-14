<template>
  <view class="ap-timeline" :class="mode">
    <view v-if="!items || !items.length" class="empty-sm">暂无审批轨迹</view>
    <view v-for="(h, i) in items" :key="i" class="tl-item" :class="{ active: i === items.length - 1 && pending, done: i !== items.length - 1 || !pending }">
      <view class="tl-line" v-if="i !== items.length - 1"></view>
      <view class="tl-dot">
        <view class="tl-dot-in"></view>
      </view>
      <view class="tl-body">
        <view class="tl-head">
          <text class="tl-node">{{ h.node || '审批节点' }}</text>
          <text class="tl-action" :class="actionCls(h.action)">{{ h.action || '提交' }}</text>
        </view>
        <view class="tl-meta">
          <text>{{ h.user || '--' }}</text>
          <text class="sep">·</text>
          <text class="mono">{{ h.time || '--' }}</text>
        </view>
        <view v-if="h.opinion" class="tl-opinion">{{ h.opinion }}</view>
      </view>
    </view>
  </view>
</template>
<script>
import { store } from '../../store/index.js';
export default {
  name: 'ApprovalTimeline',
  props: { items: { type: Array, default: () => [] }, pending: { type: Boolean, default: false } },
  data() { return { mode: store.mode }; },
  methods: {
    actionCls(action) {
      if (/驳回|退回/.test(action || '')) return 'red';
      if (/同意|通过/.test(action || '')) return 'green';
      return 'blue';
    }
  }
};
</script>
<style scoped>
.ap-timeline { position: relative; padding: 4rpx 0 4rpx 6rpx; }
.empty-sm { padding: 30rpx 0; text-align: center; color: #9aa9bd; font-size: 23rpx; }
.tl-item { position: relative; padding: 0 0 30rpx 46rpx; }
.tl-item:last-child { padding-bottom: 0; }
.tl-line { position: absolute; left: 17rpx; top: 30rpx; bottom: 0; width: 2rpx; background: #e7eef8; }
.lead .tl-line { background: rgba(120, 170, 240, .18); }
.tl-dot { position: absolute; left: 6rpx; top: 4rpx; width: 24rpx; height: 24rpx; border-radius: 50%; background: #fff; border: 3rpx solid #c6d6ea; display: flex; align-items: center; justify-content: center; }
.lead .tl-dot { background: #0d1f37; border-color: #2a4c76; }
.tl-dot-in { width: 8rpx; height: 8rpx; border-radius: 50%; background: #c6d6ea; }
.tl-item.done .tl-dot { border-color: #22b573; }
.tl-item.done .tl-dot-in { background: #22b573; }
.tl-item.active .tl-dot { border-color: #f2a93b; box-shadow: 0 0 0 6rpx rgba(242, 169, 59, .14); }
.tl-item.active .tl-dot-in { background: #f2a93b; }
.tl-head { display: flex; align-items: center; gap: 12rpx; flex-wrap: wrap; }
.tl-node { font-size: 25rpx; font-weight: 700; color: #1d2b45; }
.lead .tl-node { color: #eaf2ff; }
.tl-action { font-size: 19rpx; padding: 2rpx 10rpx; border-radius: 8rpx; }
.tl-action.green { background: rgba(34, 181, 115, .12); color: #169c63; }
.tl-action.red { background: rgba(228, 85, 95, .12); color: #d9414d; }
.tl-action.blue { background: rgba(47, 127, 224, .1); color: #2f7fe0; }
.tl-meta { margin-top: 8rpx; font-size: 21rpx; color: #8a99ad; display: flex; gap: 8rpx; align-items: center; }
.lead .tl-meta { color: #7f93b2; }
.tl-meta .sep { color: #c6d3e3; }
.tl-opinion { margin-top: 12rpx; padding: 14rpx 18rpx; border-radius: 12rpx; background: #f7faff; border: 1rpx solid #e9f1fb; font-size: 23rpx; color: #47566e; line-height: 1.6; }
.lead .tl-opinion { background: rgba(120, 170, 240, .07); border-color: rgba(120, 170, 240, .14); color: #bfd4f0; }
</style>
