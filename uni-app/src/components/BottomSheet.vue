<template>
  <view v-if="visible">
    <view class="mask" @tap="$emit('close')"></view>
    <view class="sheet">
      <view class="sheet-handle"></view>
      <view class="row between" style="margin-bottom: 20rpx">
        <view>
          <view class="sheet-title">{{ title }}</view>
          <view v-if="subtitle" class="muted f12 mt4">{{ subtitle }}</view>
        </view>
        <view class="close" @tap="$emit('close')"><image class="cico" :src="closeIcon" /></view>
      </view>
      <slot></slot>
      <view class="safe-bottom"></view>
    </view>
  </view>
</template>
<script>
import { icon } from '../utils/icons.js';
import { store } from '../store/index.js';
export default {
  name: 'BottomSheet', props: { visible: Boolean, title: String, subtitle: String }, emits: ['close'],
  data() { return { closeIcon: icon('close', store.mode === 'lead' ? '#9fb4d4' : '#8a99ad', 2, 32) }; }
};
</script>
<style scoped>
.close { width: 56rpx; height: 56rpx; border-radius: 50%; background: rgba(138,153,173,.12); display: flex; align-items: center; justify-content: center; }
.cico { width: 28rpx; height: 28rpx; }
</style>
