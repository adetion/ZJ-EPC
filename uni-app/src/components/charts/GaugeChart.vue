<template>
  <view class="gauge-wrap" :style="{ width: size + 'rpx', height: (size * 0.62) + 'rpx' }">
    <view class="gauge" :style="{ background: cone, width: size + 'rpx', height: size + 'rpx' }"></view>
    <view class="gauge-cover">
      <text class="g-val money">{{ value }}<text class="g-unit">{{ unit }}</text></text>
      <text class="g-label">{{ label }}</text>
    </view>
  </view>
</template>
<script>
export default {
  name: 'GaugeChart',
  props: { value: [Number, String], max: { type: Number, default: 100 }, label: String, unit: String, color: { type: String, default: '#4FA3FF' }, size: { type: Number, default: 220 } },
  computed: {
    cone() { const p = Math.min(1, Number(this.value) / this.max) * 75; return `conic-gradient(from 135deg, ${this.color} 0 ${p}%, rgba(138,153,173,.14) ${p}% 75%, transparent 75% 100%)`; }
  }
};
</script>
<style scoped>
.gauge-wrap { position: relative; overflow: hidden; }
.gauge { border-radius: 50%; position: absolute; top: 0; left: 0; }
.gauge-cover { position: absolute; left: 50%; bottom: 4rpx; transform: translateX(-50%); display: flex; flex-direction: column; align-items: center; }
.g-val { font-size: 40rpx; font-weight: 700; color: #eaf2ff; }
.pm .g-val { color: #1d2b45; }
.g-unit { font-size: 20rpx; font-weight: 400; margin-left: 2rpx; }
.g-label { font-size: 19rpx; color: #8a99ad; }
</style>
