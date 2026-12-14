<template>
  <view class="donut-row">
    <view class="donut" :style="{ width: size + 'rpx', height: size + 'rpx', background: gradient }">
      <view class="donut-hole" :style="{ width: (size * 0.64) + 'rpx', height: (size * 0.64) + 'rpx' }">
        <text class="donut-val money">{{ centerValue }}</text>
        <text class="donut-lb">{{ centerLabel }}</text>
      </view>
    </view>
    <view class="legend">
      <view v-for="(d, i) in data" :key="i" class="legend-row">
        <i :style="{ background: colorAt(i) }"></i>
        <text class="lg-name">{{ d.name }}</text>
        <text class="lg-val money">{{ d.value }}{{ unit }}</text>
      </view>
    </view>
  </view>
</template>
<script>
export default {
  name: 'DonutChart',
  props: { data: { type: Array, default: () => [] }, colors: { type: Array, default: () => ['#4FA3FF', '#4DDC9F', '#F5C86B', '#FF8B94', '#B49CFF'] }, size: { type: Number, default: 200 }, centerValue: [String, Number], centerLabel: { type: String, default: '' }, unit: { type: String, default: '' } },
  computed: {
    total() { return this.data.reduce((s, d) => s + Number(d.value || 0), 0) || 1; },
    gradient() {
      let acc = 0; const parts = [];
      this.data.forEach((d, i) => {
        const start = acc / this.total * 360; acc += Number(d.value || 0); const end = acc / this.total * 360;
        parts.push(`${this.colorAt(i)} ${start.toFixed(1)}deg ${end.toFixed(1)}deg`);
      });
      if (acc < this.total) parts.push(`rgba(138,153,173,.15) ${(acc / this.total * 360).toFixed(1)}deg 360deg`);
      return `conic-gradient(${parts.join(',')})`;
    }
  },
  methods: { colorAt(i) { return this.colors[i % this.colors.length]; } }
};
</script>
<style scoped>
.donut-row { display: flex; align-items: center; gap: 24rpx; }
.donut { border-radius: 50%; display: flex; align-items: center; justify-content: center; flex: none; }
.donut-hole { border-radius: 50%; background: #fff; display: flex; flex-direction: column; align-items: center; justify-content: center; }
.lead .donut-hole { background: #0d1f37; }
.donut-val { font-size: 34rpx; font-weight: 700; }
.lead .donut-val { color: #eaf2ff; }
.donut-lb { font-size: 18rpx; color: #8a99ad; margin-top: 2rpx; }
.legend { flex: 1; display: flex; flex-direction: column; gap: 12rpx; }
.legend-row { display: flex; align-items: center; gap: 10rpx; font-size: 21rpx; color: #5c6b81; }
.lead .legend-row { color: #a9bdd9; }
.legend-row i { width: 14rpx; height: 14rpx; border-radius: 4rpx; }
.lg-name { flex: 1; }
.lg-val { font-weight: 600; }
</style>
