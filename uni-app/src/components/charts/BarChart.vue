<template>
  <view class="bar-wrap" :style="{ height: height + 'rpx' }">
    <view class="bars">
      <view v-for="(d, i) in data" :key="i" class="bar-col">
        <text class="bar-val">{{ formatter ? formatter(d, i) : d }}</text>
        <view class="bar-track"><view class="bar" :style="{ height: pct(d) + '%', background: colorAt(i) }"></view></view>
        <text class="bar-label">{{ labels[i] || '' }}</text>
      </view>
    </view>
  </view>
</template>
<script>
export default {
  name: 'BarChart',
  props: { labels: { type: Array, default: () => [] }, data: { type: Array, default: () => [] }, colors: { type: Array, default: () => [] }, height: { type: Number, default: 240 }, formatter: Function, color: String },
  computed: { max() { return Math.max(...this.data.map(Number), 1); } },
  methods: {
    pct(d) { return Math.max(2, Math.round(Number(d) / this.max * 100)); },
    colorAt(i) { return (this.colors && this.colors[i]) || this.color || ['#4FA3FF', '#4DDC9F', '#F5C86B', '#B49CFF', '#FF8B94'][i % 5]; }
  }
};
</script>
<style scoped>
.bar-wrap { width: 100%; }
.bars { display: flex; align-items: flex-end; gap: 10rpx; height: 100%; padding-top: 34rpx; }
.bar-col { flex: 1; display: flex; flex-direction: column; align-items: center; height: 100%; min-width: 0; }
.bar-val { font-size: 18rpx; color: #8a99ad; height: 26rpx; }
.lead .bar-val { color: #8fa6c6; }
.bar-track { flex: 1; width: 60%; max-width: 42rpx; display: flex; align-items: flex-end; border-radius: 8rpx; background: rgba(138,153,173,.08); overflow: hidden; }
.bar { width: 100%; border-radius: 8rpx 8rpx 0 0; transition: height .4s; }
.bar-label { font-size: 18rpx; color: #8a99ad; margin-top: 8rpx; height: 24rpx; white-space: nowrap; }
.lead .bar-label { color: #8fa6c6; }
</style>
