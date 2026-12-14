<template>
  <view class="arow" @tap="$emit('open', approval)">
    <view class="aico"><image class="aico-img" :src="iconUrl" /></view>
    <view class="grow amain">
      <view class="atitle ellipsis">{{ approval.title }}</view>
      <view class="ameta row gap8">
        <text class="tag orange">{{ approval.type || '项目审批' }}</text>
        <text class="muted f12 ellipsis">{{ approval.applicant || '—' }} · {{ (approval.createdAt || '').slice(5) }}</text>
      </view>
    </view>
    <view class="aright">
      <view class="btn sm primary abtn" @tap.stop="$emit('approve', approval)">同意</view>
      <image class="chev" :src="chevIcon" />
    </view>
  </view>
</template>
<script>
import { icon } from '../../utils/icons.js';

export default {
  name: 'PmApprovalRow',
  props: { approval: { type: Object, required: true } },
  emits: ['open', 'approve'],
  data() {
    return {
      iconUrl: icon('check', '#2f7fe0', 2, 40),
      chevIcon: icon('right', '#c0cbda', 2, 30)
    };
  }
};
</script>
<style scoped>
.arow { display: flex; align-items: center; gap: 16rpx; padding: 22rpx 0; }
.arow + .arow { border-top: 1rpx solid #f2f6fb; }
.aico { width: 68rpx; height: 68rpx; border-radius: 18rpx; background: #eef5ff; display: flex; align-items: center; justify-content: center; flex: none; }
.aico-img { width: 36rpx; height: 36rpx; }
.amain { min-width: 0; }
.atitle { font-size: 27rpx; font-weight: 600; color: #1d2b45; line-height: 1.35; }
.ameta { margin-top: 8rpx; overflow: hidden; }
.ameta .tag { height: 32rpx; padding: 0 10rpx; font-size: 18rpx; flex: none; }
.aright { display: flex; align-items: center; gap: 8rpx; flex: none; }
.abtn { height: 54rpx; padding: 0 24rpx; font-size: 22rpx; border-radius: 12rpx; }
.chev { width: 26rpx; height: 26rpx; }
</style>
