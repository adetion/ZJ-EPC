<template>
  <view class="funnel">
    <view v-for="(d, i) in data" :key="i" class="f-row">
      <view class="f-bar" :style="{ width: pct(d) + '%', background: colorAt(i) }"></view>
      <view class="f-text"><text class="f-name">{{ d.name }}</text><text class="f-val money">{{ d.value }}{{ unit }}</text></view>
    </view>
  </view>
</template>
<script>
export default {
  name: 'FunnelChart',
  props: { data: { type: Array, default: () => [] }, unit: { type: String, default: '' }, colors: { type: Array, default: () => ['#4FA3FF', '#5CB7EF', '#4DDC9F', '#F5C86B', '#FF8B94'] } },
  computed: { max() { return Math.max(...this.data.map(d => Number(d.value)), 1); } },
  methods: { pct(d) { return Math.max(16, Number(d.value) / this.max * 100); }, colorAt(i) { return this.colors[i % this.colors.length]; } }
};
</script>
<style scoped>
.funnel { display: flex; flex-direction: column; gap: 14rpx; }
.f-row { position: relative; display: flex; align-items: center; }
.f-bar { height: 64rpx; border-radius: 10rpx; opacity: .92; }
.f-text { position: absolute; inset: 0; display: flex; align-items: center; justify-content: space-between; padding: 0 18rpx; font-size: 22rpx; }
.f-name { color: #fff; font-weight: 600; }
.f-val { color: rgba(255,255,255,.95); }
</style>
