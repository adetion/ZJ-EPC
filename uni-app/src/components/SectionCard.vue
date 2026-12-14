<template>
  <view class="card section">
    <view v-if="title" class="card-title">
      <view class="t row gap8"><slot name="icon"></slot>{{ title }}</view>
      <view v-if="more" class="more" @tap="$emit('more')">{{ more }} <image class="arrow" :src="arrow" /></view>
    </view>
    <slot></slot>
  </view>
</template>
<script>
import { icon } from '../utils/icons.js';
import { store } from '../store/index.js';
export default {
  name: 'SectionCard', props: { title: String, more: String },
  data() { return { arrow: icon('right', store.mode === 'lead' ? '#7f93b2' : '#8a99ad', 2, 32) }; }
};
</script>
<style scoped>
.arrow { width: 24rpx; height: 24rpx; }
</style>
