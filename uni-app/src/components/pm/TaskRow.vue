<template>
  <view class="trow" @tap="$emit('open', task)">
    <view class="pri-bar" :class="'pri-' + priorityKey"></view>
    <view class="grow tmain">
      <view class="tname ellipsis">{{ task.name }}</view>
      <view class="tmeta row gap8">
        <text class="tag" :class="priorityCls">{{ task.priority || '中' }}</text>
        <text class="proj ellipsis">{{ task.projectShort || task.projectName }}</text>
        <text class="dot">·</text>
        <text class="phase ellipsis">{{ task.phaseName || '项目任务' }}</text>
      </view>
    </view>
    <view class="tright">
      <text class="tdue" :class="dueCls">{{ dueText }}</text>
      <view class="btn sm primary tbtn" @tap.stop="$emit('done', task)">完成</view>
    </view>
  </view>
</template>
<script>
import { daysBetween, today } from '../../utils/format.js';

export default {
  name: 'PmTaskRow',
  props: { task: { type: Object, required: true } },
  emits: ['open', 'done'],
  computed: {
    priorityKey() {
      const p = this.task.priority || '中';
      return p === '高' ? 'high' : p === '低' ? 'low' : 'mid';
    },
    priorityCls() {
      return this.priorityKey === 'high' ? 'red' : this.priorityKey === 'low' ? 'gray' : 'orange';
    },
    dueState() {
      const end = this.task.end;
      if (!end) return { text: '无截止', cls: 'muted' };
      const d = daysBetween(today(), end);
      if (d < 0) return { text: '超期 ' + (-d) + ' 天', cls: 'overdue' };
      if (d === 0) return { text: '今天截止', cls: 'soon' };
      if (d === 1) return { text: '明天截止', cls: 'soon' };
      return { text: String(end).slice(5) + ' 截止', cls: '' };
    },
    dueText() { return this.dueState.text; },
    dueCls() { return this.dueState.cls; }
  }
};
</script>
<style scoped>
.trow { display: flex; align-items: center; gap: 18rpx; padding: 22rpx 0; position: relative; }
.trow + .trow { border-top: 1rpx solid #f2f6fb; }
.pri-bar { width: 8rpx; height: 56rpx; border-radius: 6rpx; flex: none; }
.pri-high { background: linear-gradient(180deg, #f0666f, #e4555f); }
.pri-mid { background: linear-gradient(180deg, #f6b95f, #f2a93b); }
.pri-low { background: #c3cfdf; }
.tmain { min-width: 0; }
.tname { font-size: 27rpx; font-weight: 600; color: #1d2b45; line-height: 1.35; }
.tmeta { margin-top: 8rpx; overflow: hidden; }
.tmeta .tag { height: 32rpx; padding: 0 10rpx; font-size: 18rpx; flex: none; }
.proj { font-size: 21rpx; color: #7c8ba1; max-width: 190rpx; }
.phase { font-size: 21rpx; color: #9aa9bd; max-width: 150rpx; }
.dot { color: #c0cbda; font-size: 20rpx; }
.tright { display: flex; flex-direction: column; align-items: flex-end; gap: 10rpx; flex: none; }
.tdue { font-size: 20rpx; color: #9aa9bd; font-family: "DIN Alternate", monospace; }
.tdue.overdue { color: #e4555f; font-weight: 600; }
.tdue.soon { color: #e08b2a; font-weight: 600; }
.tbtn { height: 52rpx; padding: 0 22rpx; font-size: 22rpx; border-radius: 12rpx; }
</style>
