<template>
  <view class="progress" :class="{ lg }"><view class="fill" :style="{ width: Math.max(0, Math.min(100, value)) + '%', background: color || '#2f7fe0' }"></view></view>
</template>
<script>
export default { name: 'ProgressBar', props: { value: [Number, String], color: String, lg: Boolean } };
</script>
<style scoped>
.fill { display: block; height: 100%; border-radius: 8rpx; }
</style>
