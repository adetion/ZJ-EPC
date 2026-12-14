<template>
  <view class="kpi" :class="[type, accent]">
    <view class="kpi-label">{{ label }}</view>
    <view class="kpi-value-row">
      <text class="kpi-value money">{{ value }}</text>
      <text v-if="unit" class="unit">{{ unit }}</text>
    </view>
    <view class="kpi-sub row between">
      <text class="muted">{{ sub }}</text>
      <text v-if="trend !== ''" :class="trend >= 0 ? 'up' : 'down'" class="trend">{{ trend >= 0 ? '▲' : '▼' }} {{ Math.abs(trend) }}%</text>
    </view>
  </view>
</template>
<script>
export default { name: 'KpiCard', props: { label: String, value: [String, Number], unit: String, sub: { type: String, default: '' }, trend: { type: [Number, String], default: '' }, accent: { type: String, default: '' }, type: { type: String, default: 'normal' } } };
</script>
<style scoped>
.kpi { border-radius: 22rpx; padding: 24rpx; position: relative; overflow: hidden; }
.kpi.normal { background: rgba(255,255,255,.06); border: 1rpx solid rgba(120,170,240,.14); }
.pm .kpi.normal, .kpi.pm { background: #fff; border: 1rpx solid #e9f0fa; box-shadow: 0 6rpx 20rpx rgba(24,60,120,.05); }
.kpi.gold { background: linear-gradient(140deg, rgba(245,200,107,.16), rgba(245,200,107,.04)); border-color: rgba(245,200,107,.24); }
.kpi.blue { background: linear-gradient(140deg, rgba(79,163,255,.18), rgba(47,127,224,.05)); border-color: rgba(79,163,255,.25); }
.kpi-label { font-size: 22rpx; color: #8fa6c6; }
.pm .kpi-label { color: #7c8ba1; }
.kpi-value-row { display: flex; align-items: baseline; margin-top: 8rpx; }
.kpi-value { font-size: 44rpx; font-weight: 700; letter-spacing: -1rpx; color: #eaf2ff; }
.pm .kpi-value { color: #1d2b45; }
.kpi.gold .kpi-value { color: #f5c86b; }
.kpi-sub { margin-top: 10rpx; font-size: 20rpx; }
.trend { font-size: 20rpx; }
</style>
