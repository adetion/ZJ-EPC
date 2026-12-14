<template>
  <view class="pcard" :class="[mode, { compact }]" @tap="open">
    <view class="row between">
      <view class="row gap8 grow" style="min-width:0">
        <view class="health-dot" :style="{ background: healthColor(s.health) }"></view>
        <text class="pname ellipsis">{{ project.name }}</text>
      </view>
      <view class="tag" :class="statusCls">{{ project.status || '进行中' }}</view>
    </view>
    <view class="row between mt8">
      <text class="pcode muted f12">{{ project.code }}</text>
      <text class="muted f12">{{ project.customer || '' }}</text>
    </view>
    <view class="progress-row mt16">
      <view class="row between mb8">
        <text class="muted f12">项目进度</text>
        <text class="f12 fw6">{{ project.progress || 0 }}%</text>
      </view>
      <ProgressBar :value="project.progress || 0" :color="progressColor(project.progress || 0)" />
    </view>
    <view class="stats">
      <view class="stat"><text class="sv money">{{ money(s.amount) }}</text><text class="sl">合同额</text></view>
      <view class="stat"><text class="sv money">{{ money(s.received) }}</text><text class="sl">回款</text></view>
      <view class="stat"><text class="sv">{{ Math.round(s.receivedRate) }}%</text><text class="sl">回款率</text></view>
      <view class="stat"><text class="sv" :class="{ red: s.riskCount }">{{ s.riskCount }}</text><text class="sl">风险</text></view>
      <view class="stat"><text class="sv">{{ s.taskDone }}/{{ s.taskTotal }}</text><text class="sl">任务</text></view>
    </view>
    <view class="foot row between mt12">
      <view class="row gap8"><view class="avatar sm" :style="{ background: avatarColor(project.manager) }">{{ (project.manager || '陈').slice(-1) }}</view><text class="muted f12">项目经理 {{ project.manager }}</text></view>
      <view class="row gap12 f12 muted"><text>阶段 {{ project.stage || '—' }}</text><text v-if="s.pendingApprovals" class="tag orange" style="height:32rpx;font-size:18rpx">待审 {{ s.pendingApprovals }}</text></view>
    </view>
  </view>
</template>
<script>
import { projectStats } from '../store/index.js';
import { money, progressColor, healthColor, avatarColor } from '../utils/format.js';
import ProgressBar from './ProgressBar.vue';
export default {
  name: 'ProjectCard',
  components: { ProgressBar },
  props: { project: { type: Object, required: true }, compact: Boolean },
  data() { return { money, progressColor, healthColor, avatarColor, mode: (typeof uni !== 'undefined' && uni.getStorageSync('zj.mobile.mode')) || 'lead' }; },
  computed: {
    s() { return projectStats(this.project); },
    statusCls() { const st = this.project.status || ''; return /结项|完成/.test(st) ? 'green' : /风险|延期/.test(st) ? 'red' : /草稿/.test(st) ? 'gray' : 'blue'; }
  },
  methods: {
    open() {
      const lead = uni.getStorageSync('zj.mobile.mode') === 'lead';
      uni.navigateTo({ url: (lead ? '/pages/lead/project/detail' : '/pages/pm/project/detail') + '?id=' + this.project.id });
    }
  }
};
</script>
<style scoped>
.pcard { background: #fff; border-radius: 24rpx; padding: 26rpx; border: 1rpx solid #e9f0fa; box-shadow: 0 6rpx 20rpx rgba(24,60,120,.05); }
.lead .pcard { background: linear-gradient(160deg, rgba(20,44,78,.95), rgba(10,25,46,.95)); border-color: rgba(90,150,230,.16); box-shadow: none; }
.pcard + .pcard { margin-top: 20rpx; }
.health-dot { width: 14rpx; height: 14rpx; border-radius: 50%; flex: none; }
.pname { font-size: 29rpx; font-weight: 700; }
.pcode { letter-spacing: .5rpx; }
.progress-row { margin-top: 16rpx; }
.stats { display: flex; margin-top: 20rpx; border-top: 1rpx solid #f1f5fa; padding-top: 18rpx; }
.lead .stats { border-top-color: rgba(120,170,240,.12); }
.stat { flex: 1; display: flex; flex-direction: column; gap: 4rpx; }
.sv { font-size: 26rpx; font-weight: 700; }
.sv.red { color: #e4555f; }
.sl { font-size: 18rpx; color: #8a99ad; }
.lead .sl { color: #7f93b2; }
.foot { border-top: 1rpx dashed #f1f5fa; padding-top: 14rpx; }
.lead .foot { border-top-color: rgba(120,170,240,.12); }
</style>
