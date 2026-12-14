<template>
  <view class="launch">
    <view class="bg-glow"></view>
    <view class="brand">
      <view class="logo">中建</view>
      <view class="bname">中建数智平台</view>
      <view class="ben">DIGITAL OPERATION PLATFORM</view>
    </view>
    <view class="panel">
      <view class="p-title">移动应用入口</view>
      <view class="p-sub">请选择要进入的工作台</view>
      <view class="mode-card lead" @tap="enter('lead')">
        <view class="mc-icon"><image class="mi" :src="icons.chart" /></view>
        <view class="grow">
          <view class="mc-title">领导决策驾驶舱</view>
          <view class="mc-desc">项目穿透 · 经营驾驶舱 · 风险预警 · 审批决策</view>
        </view>
        <image class="mc-arrow" :src="icons.right" />
      </view>
      <view class="mode-card pm" @tap="enter('pm')">
        <view class="mc-icon"><image class="mi" :src="icons.folder" /></view>
        <view class="grow">
          <view class="mc-title">项目管理中心</view>
          <view class="mc-desc">我的项目 · 任务甘特 · 项目全业务 · 审批协同</view>
        </view>
        <image class="mc-arrow" :src="icons.right2" />
      </view>
      <view class="tip">当前访问：{{ host }} · 演示账号 陈一凡</view>
    </view>
  </view>
</template>
<script>
import { icon } from '../../utils/icons.js';
import { setMode, APP_MODE, APP_CONFIG } from '../../utils/mode.js';
export default {
  data() {
    return {
      host: (typeof location !== 'undefined' && location.hostname) || APP_CONFIG.host,
      icons: { chart: icon('chart', '#7db8ff', 2, 48), folder: icon('folder', '#7db8ff', 2, 48), right: icon('right', '#8fa6c6', 2, 32), right2: icon('right', '#8a99ad', 2, 32) }
    };
  },
  onLoad(q) {
    const mode = q && q.mode;
    if (mode === 'lead') return this.go('lead');
    if (mode === 'pm') return this.go('pm');
    // 正式域名自动进入对应端；本地/预览显示选择页
    if (location.hostname.indexOf('jsc') >= 0) return this.go('lead');
    if (location.hostname.indexOf('xm') >= 0) return this.go('pm');
  },
  methods: {
    enter(mode) { setMode(mode); },
    go(mode) {
      uni.setStorageSync('zj.mobile.mode', mode);
      uni.reLaunch({ url: mode === 'lead' ? '/pages/lead/home/index' : '/pages/pm/home/index' });
    }
  }
};
</script>
<style scoped>
.launch { min-height: 100vh; background: radial-gradient(120% 70% at 50% -10%, #17457f 0%, #0a1c36 45%, #050e1c 100%); color: #eaf2ff; padding: calc(120rpx + env(safe-area-inset-top)) 44rpx 60rpx; position: relative; overflow: hidden; }
.bg-glow { position: absolute; width: 600rpx; height: 600rpx; border-radius: 50%; background: radial-gradient(circle, rgba(79,163,255,.28), transparent 70%); top: -180rpx; right: -180rpx; }
.brand { display: flex; flex-direction: column; align-items: flex-start; gap: 8rpx; position: relative; }
.logo { width: 96rpx; height: 96rpx; border-radius: 24rpx; background: linear-gradient(140deg, #3d8df0, #1f5bc0); display: flex; align-items: center; justify-content: center; font-size: 34rpx; font-weight: 700; letter-spacing: 2rpx; box-shadow: 0 12rpx 30rpx rgba(40,110,220,.4); }
.bname { font-size: 46rpx; font-weight: 700; margin-top: 24rpx; letter-spacing: 2rpx; }
.ben { font-size: 20rpx; color: #7f9fc9; letter-spacing: 4rpx; }
.panel { margin-top: 90rpx; position: relative; }
.p-title { font-size: 34rpx; font-weight: 700; }
.p-sub { font-size: 23rpx; color: #8fa6c6; margin-top: 8rpx; margin-bottom: 34rpx; }
.mode-card { display: flex; align-items: center; gap: 22rpx; padding: 32rpx 28rpx; border-radius: 26rpx; margin-bottom: 22rpx; background: rgba(255,255,255,.06); border: 1rpx solid rgba(120,170,240,.18); }
.mode-card.pm { background: rgba(255,255,255,.1); }
.mc-icon { width: 88rpx; height: 88rpx; border-radius: 22rpx; background: rgba(79,163,255,.14); display: flex; align-items: center; justify-content: center; flex: none; }
.mi { width: 46rpx; height: 46rpx; }
.mc-title { font-size: 31rpx; font-weight: 700; }
.mc-desc { font-size: 21rpx; color: #8fa6c6; margin-top: 8rpx; }
.mc-arrow { width: 32rpx; height: 32rpx; }
.tip { margin-top: 40rpx; text-align: center; font-size: 20rpx; color: #6f86a8; }
</style>
