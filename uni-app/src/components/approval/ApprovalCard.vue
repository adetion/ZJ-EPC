<template>
  <view class="ap-card" :class="[currentMode, statusCls]" @tap="onCard">
    <view class="row between ap-top">
      <view class="row gap8" style="min-width: 0">
        <view class="tag" :class="typeCls">{{ item.type }}</view>
        <StatusTag :status="statusText" />
      </view>
      <view class="ap-due" :class="{ overdue: due.overdue, soon: due.soon }">
        <image class="di" :src="dueIcon" />
        <text>{{ due.text }}</text>
      </view>
    </view>
    <view class="ap-title ellipsis2">{{ item.title }}</view>
    <view class="ap-project row gap8">
      <image class="pi" :src="folderIcon" />
      <text class="ellipsis grow">{{ item.projectName }}</text>
      <text v-if="item.flowKey" class="ap-flow mono">{{ item.flowKey.toUpperCase() }}</text>
    </view>
    <view class="ap-grid">
      <view class="g">
        <text class="k">申请人</text>
        <text class="v ellipsis">{{ item.applicant }} · {{ item.dept }}</text>
      </view>
      <view class="g">
        <text class="k">当前节点</text>
        <text class="v ellipsis">{{ item.node }}</text>
      </view>
      <view class="g">
        <text class="k">审批金额</text>
        <text class="v money">{{ amountText }}<text class="unit">{{ amountUnit }}</text></text>
      </view>
      <view class="g">
        <text class="k">发起日期</text>
        <text class="v mono">{{ item.createdAt }}</text>
      </view>
    </view>
    <view class="ap-foot row between">
      <text class="ap-no mono">审批单 {{ item.id }}</text>
      <view class="ap-go row gap8">
        <text>{{ item.status === 'pending' ? '去审批' : '查看结果' }}</text>
        <image class="gi" :src="arrowIcon" />
      </view>
    </view>
  </view>
</template>
<script>
import { store } from '../../store/index.js';
import { icon } from '../../utils/icons.js';
import { money, today, daysBetween } from '../../utils/format.js';
import StatusTag from '../StatusTag.vue';
export default {
  name: 'ApprovalCard',
  components: { StatusTag },
  props: { item: { type: Object, required: true }, mode: { type: String, default: '' } },
  emits: ['select'],
  data() { return { store }; },
  computed: {
    currentMode() { return this.mode || store.mode; },
    statusText() { return this.item.status === 'pending' ? '待审批' : this.item.status === 'approved' ? '已通过' : '已驳回'; },
    statusCls() { return this.item.status === 'pending' ? 'pending' : this.item.status === 'approved' ? 'approved' : 'rejected'; },
    typeCls() {
      const t = this.item.type || '';
      if (/风险|预警/.test(t)) return 'red';
      if (/验收|立项/.test(t)) return 'purple';
      if (/合同|用印/.test(t)) return 'blue';
      if (/付款|费用/.test(t)) return 'orange';
      return 'gray';
    },
    amountText() { const v = Number(this.item.amount || 0); return v ? money(v) : '0'; },
    amountUnit() { const v = Number(this.item.amount || 0); if (!v) return ''; return Math.abs(v) >= 10000 ? '元' : '元'; },
    due() {
      if (this.item.status !== 'pending') return { text: this.item.status === 'approved' ? '已通过' : '已驳回', overdue: false, soon: false };
      const d = this.item.dueAt;
      if (!d) return { text: '--', overdue: false, soon: false };
      const t = today();
      const over = daysBetween(d, t);
      const diff = daysBetween(t, d);
      if (over > 0) return { text: '已超时 ' + over + ' 天', overdue: true, soon: false };
      if (diff === 0) return { text: '今日到期', overdue: false, soon: true };
      if (diff <= 2) return { text: diff + ' 天后到期', overdue: false, soon: true };
      return { text: diff + ' 天后到期', overdue: false, soon: false };
    },
    dueIcon() { return icon('clock', this.due.overdue ? '#e4555f' : this.due.soon ? '#f2a93b' : (this.currentMode === 'lead' ? '#7f93b2' : '#8a99ad'), 2, 26); },
    folderIcon() { return icon('folder', this.currentMode === 'lead' ? '#5ea8ff' : '#2f7fe0', 2, 28); },
    arrowIcon() { return icon('right', this.currentMode === 'lead' ? '#6f86a8' : '#9aa9bd', 2, 26); }
  },
  methods: {
    onCard() { this.$emit('select', this.item); }
  }
};
</script>
<style scoped>
.ap-card { border-radius: 24rpx; padding: 26rpx; position: relative; overflow: hidden; background: #fff; border: 1rpx solid #e9f0fa; box-shadow: 0 6rpx 20rpx rgba(24, 60, 120, .05); }
.ap-card + .ap-card { margin-top: 20rpx; }
.ap-card.lead { background: linear-gradient(160deg, rgba(19, 42, 74, .96), rgba(11, 26, 48, .96)); border: 1rpx solid rgba(90, 150, 230, .16); box-shadow: 0 10rpx 30rpx rgba(0, 8, 24, .4); }
.ap-card.pending::before { content: ''; position: absolute; left: 0; top: 0; bottom: 0; width: 6rpx; background: #f2a93b; }
.ap-card.approved::before { content: ''; position: absolute; left: 0; top: 0; bottom: 0; width: 6rpx; background: #22b573; }
.ap-card.rejected::before { content: ''; position: absolute; left: 0; top: 0; bottom: 0; width: 6rpx; background: #e4555f; }
.ap-top { align-items: center; }
.ap-due { display: flex; align-items: center; gap: 6rpx; font-size: 21rpx; color: #8a99ad; flex: none; }
.lead .ap-due { color: #8fa6c6; }
.ap-due.overdue { color: #e4555f; font-weight: 600; }
.ap-due.soon { color: #d98b1e; font-weight: 600; }
.lead .ap-due.soon { color: #f5c86b; }
.di { width: 26rpx; height: 26rpx; }
.ap-title { font-size: 29rpx; font-weight: 700; line-height: 1.45; margin-top: 18rpx; color: #1d2b45; }
.lead .ap-title { color: #eef5ff; }
.ap-project { margin-top: 12rpx; font-size: 23rpx; color: #5c6b81; }
.lead .ap-project { color: #a9bdd9; }
.pi { width: 28rpx; height: 28rpx; flex: none; }
.ap-flow { font-size: 19rpx; color: #9aa9bd; }
.lead .ap-flow { color: #6f86a8; }
.ap-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14rpx 20rpx; margin-top: 20rpx; padding-top: 18rpx; border-top: 1rpx dashed #eef3fa; }
.lead .ap-grid { border-top-color: rgba(120, 170, 240, .14); }
.ap-grid .g { display: flex; flex-direction: column; gap: 4rpx; min-width: 0; }
.ap-grid .k { font-size: 20rpx; color: #9aa9bd; }
.lead .ap-grid .k { color: #6f86a8; }
.ap-grid .v { font-size: 23rpx; color: #33415c; }
.lead .ap-grid .v { color: #d5e5fb; }
.ap-grid .v.money { font-size: 27rpx; color: #2f7fe0; font-weight: 700; }
.lead .ap-grid .v.money { color: #f5c86b; }
.ap-foot { margin-top: 18rpx; }
.ap-no { font-size: 19rpx; color: #a9b6c8; }
.lead .ap-no { color: #5f779a; }
.ap-go { font-size: 22rpx; color: #2f7fe0; align-items: center; }
.lead .ap-go { color: #7db8ff; }
.gi { width: 24rpx; height: 24rpx; }
</style>
