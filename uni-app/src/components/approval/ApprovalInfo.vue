<template>
  <view class="ap-info" :class="mode">
    <view class="card-title">
      <view class="t">审批表单</view>
      <view class="more">{{ approval.type }}</view>
    </view>
    <view class="kv-list">
      <view v-for="(row, i) in rows" :key="i" class="kv" :class="{ strong: row.strong }">
        <text class="k">{{ row.k }}</text>
        <text class="v" :class="{ money: row.strong }">{{ row.v }}</text>
      </view>
    </view>
    <view class="ap-reason" v-if="approval.reason">
      <text class="k">申请事由</text>
      <text class="r">{{ approval.reason }}</text>
    </view>
  </view>
</template>
<script>
import { store } from '../../store/index.js';
import { money } from '../../utils/format.js';
export default {
  name: 'ApprovalInfo',
  props: { approval: { type: Object, required: true } },
  data() { return { mode: store.mode }; },
  computed: {
    rows() {
      const a = this.approval || {};
      const form = a.form || {};
      const list = [];
      Object.keys(form).forEach((k) => {
        const v = form[k];
        const isAmount = /金额|费用|预算|价款/.test(k) && Number(v) > 0;
        list.push({ k, v: isAmount ? money(v) + ' 元' : String(v == null ? '--' : v), strong: isAmount });
      });
      if (!list.length) {
        list.push({ k: '审批标题', v: a.title || '--' });
        list.push({ k: '项目名称', v: a.projectName || '--' });
      }
      return list;
    }
  }
};
</script>
<style scoped>
.ap-info { border-radius: 24rpx; padding: 26rpx; background: #fff; border: 1rpx solid #e9f0fa; box-shadow: 0 6rpx 20rpx rgba(24, 60, 120, .05); }
.ap-info.lead { background: linear-gradient(160deg, rgba(19, 42, 74, .96), rgba(11, 26, 48, .96)); border: 1rpx solid rgba(90, 150, 230, .16); box-shadow: 0 10rpx 30rpx rgba(0, 8, 24, .4); }
.kv-list { display: flex; flex-direction: column; gap: 0; }
.kv { display: flex; align-items: flex-start; justify-content: space-between; gap: 20rpx; padding: 16rpx 0; border-bottom: 1rpx solid #f1f5fa; }
.lead .kv { border-bottom-color: rgba(120, 170, 240, .1); }
.kv:last-child { border-bottom: none; }
.kv .k { font-size: 23rpx; color: #8a99ad; flex: none; width: 168rpx; }
.lead .kv .k { color: #7f93b2; }
.kv .v { font-size: 24rpx; color: #1d2b45; text-align: right; flex: 1; word-break: break-all; }
.lead .kv .v { color: #e2eeff; }
.kv.strong .v { font-size: 30rpx; color: #2f7fe0; font-weight: 700; }
.lead .kv.strong .v { color: #f5c86b; }
.ap-reason { margin-top: 18rpx; padding: 18rpx; border-radius: 14rpx; background: #f6f9fe; border: 1rpx solid #e8f0fb; }
.lead .ap-reason { background: rgba(120, 170, 240, .07); border-color: rgba(120, 170, 240, .16); }
.ap-reason .k { font-size: 21rpx; color: #8a99ad; display: block; }
.ap-reason .r { font-size: 23rpx; color: #47566e; display: block; margin-top: 8rpx; line-height: 1.6; }
.lead .ap-reason .r { color: #bfd4f0; }
</style>
