<template>
  <view class="app-page" :class="mode">
    <AppHeader back title="审批详情" :subtitle="a ? a.type + ' · ' + a.id : '审批详情'" />
    <view class="page-pad" v-if="a">
      <!-- 待办时限 / 已处理结果横幅 -->
      <view v-if="a.status === 'pending'" class="status-banner" :class="{ overdue: due.overdue }">
        <image class="sb-ico" :src="bannerIcon" />
        <view class="grow">
          <view class="sb-title">{{ mode === 'lead' ? '待您审批并作出批示' : '待您审批处理' }}</view>
          <view class="sb-sub">当前节点：{{ a.node }} · {{ due.text }}</view>
        </view>
        <StatusTag status="待审批" />
      </view>
      <view v-else class="status-banner result" :class="a.status">
        <image class="sb-ico" :src="bannerIcon" />
        <view class="grow">
          <view class="sb-title">{{ a.status === 'approved' ? '审批已通过' : '审批已驳回' }}</view>
          <view class="sb-sub">{{ a.approvedBy || '审批人' }} · {{ a.approvedAt || '--' }}</view>
        </view>
        <StatusTag :status="a.status === 'approved' ? '已通过' : '已驳回'" />
      </view>

      <!-- 项目上下文 -->
      <view class="card ctx-card" @tap="goProject">
        <view class="row between ctx-top">
          <view class="row gap12" style="min-width: 0">
            <view class="ctx-ico"><image class="ci" :src="folderIcon" /></view>
            <view class="grow" style="min-width: 0">
              <view class="ctx-name ellipsis">{{ projectName }}</view>
              <view class="ctx-sub ellipsis">{{ customer }} · 项目经理 {{ manager }}</view>
            </view>
          </view>
          <view class="row gap8 ctx-link"><text>项目详情</text><image class="gi" :src="arrowIcon" /></view>
        </view>
        <view class="ctx-metrics">
          <view class="m">
            <text class="mv money">{{ projectAmount }}</text>
            <text class="mk">项目金额</text>
          </view>
          <view class="m">
            <text class="mv">{{ projectStatus }}</text>
            <text class="mk">项目状态</text>
          </view>
          <view class="m">
            <text class="mv">{{ progress }}<text class="mvu">%</text></text>
            <text class="mk">当前进度</text>
          </view>
        </view>
        <view class="progress"><view class="bar" :style="{ width: progress + '%' }"></view></view>
        <view class="ctx-foot row between">
          <text class="muted f12">项目编号 {{ projectCode }}</text>
          <text class="ctx-hint">查看项目全景</text>
        </view>
      </view>

      <!-- 审批单信息 -->
      <view class="card mt24">
        <view class="row between">
          <view class="tag blue">{{ a.type }}</view>
          <StatusTag :status="statusText" />
        </view>
        <view class="ap-title">{{ a.title }}</view>
        <view class="meta-grid">
          <view class="mg">
            <text class="k">申请人</text>
            <text class="v">{{ a.applicant }}</text>
          </view>
          <view class="mg">
            <text class="k">申请部门</text>
            <text class="v">{{ a.dept }}</text>
          </view>
          <view class="mg">
            <text class="k">发起日期</text>
            <text class="v mono">{{ a.createdAt }}</text>
          </view>
          <view class="mg">
            <text class="k">审批时限</text>
            <text class="v" :class="{ red: due.overdue, orange: due.soon }">{{ a.dueAt || '--' }}</text>
          </view>
          <view class="mg">
            <text class="k">当前节点</text>
            <text class="v">{{ a.node }}</text>
          </view>
          <view class="mg">
            <text class="k">审批金额</text>
            <text class="v money">{{ a.amount ? moneyText : '--' }}</text>
          </view>
        </view>
      </view>

      <!-- 表单 -->
      <view class="mt24"><ApprovalInfo :approval="a" /></view>

      <!-- 轨迹 -->
      <view class="card mt24">
        <view class="card-title">
          <view class="t">审批轨迹</view>
          <view class="more">{{ (a.history || []).length }} 条记录</view>
        </view>
        <ApprovalTimeline :items="a.history || []" :pending="a.status === 'pending'" />
      </view>

      <!-- 批示 / 审批操作 -->
      <view v-if="a.status === 'pending'" class="card mt24">
        <view class="card-title">
          <view class="t">{{ mode === 'lead' ? '批示意见' : '审批意见' }}</view>
          <view class="more" @tap="sheetVisible = true">全屏填写</view>
        </view>
        <view class="chips">
          <view v-for="(p, i) in phrases" :key="i" class="chip" :class="{ active: opinion === p }" @tap="pickPhrase(p)">{{ p }}</view>
        </view>
        <textarea
          class="op-input"
          :value="opinion"
          :maxlength="200"
          :placeholder="mode === 'lead' ? '请输入批示意见（同意可留空使用快捷批示）' : '请输入审批意见（同意可留空使用快捷意见）'"
          placeholder-class="op-ph"
          @input="opinion = $event.detail.value"
        />
        <view class="row between mt12">
          <text class="muted f12">{{ opinion.length }}/200</text>
          <text class="muted f12">审批结果将实时回写项目业务数据</text>
        </view>
        <view class="op-btns">
          <view class="btn danger grow" :class="{ disabled: submitting }" @tap="submit('reject')">驳回</view>
          <view class="btn primary grow" :class="{ disabled: submitting }" @tap="submit('approve')">{{ mode === 'lead' ? '同意并批示' : '同意通过' }}</view>
        </view>
      </view>

      <!-- 已处理：只读结果 -->
      <view v-else class="card mt24">
        <view class="card-title">
          <view class="t">处理结果</view>
          <view class="more">{{ a.approvedAt || '--' }}</view>
        </view>
        <view class="result-kv">
          <view class="r"><text class="k">审批结果</text><text class="v" :class="a.status === 'approved' ? 'green' : 'red'">{{ a.status === 'approved' ? '已通过' : '已驳回' }}</text></view>
          <view class="r"><text class="k">处理人</text><text class="v">{{ a.approvedBy || '--' }}</text></view>
          <view class="r"><text class="k">处理时间</text><text class="v mono">{{ a.approvedAt || '--' }}</text></view>
          <view class="r"><text class="k">{{ mode === 'lead' ? '批示意见' : '审批意见' }}</text><text class="v">{{ a.opinion || '无' }}</text></view>
        </view>
        <view class="notice-line">该审批已完成处理，当前为只读状态。</view>
      </view>

      <view class="safe-bottom"></view>
    </view>

    <EmptyState v-else text="未找到该审批单">
      <view class="btn primary sm mt16" @tap="backToList">返回审批列表</view>
    </EmptyState>

    <OpinionSheet
      :visible="sheetVisible"
      :value="opinion"
      :mode="mode"
      :title="mode === 'lead' ? '填写批示意见' : '填写审批意见'"
      :subtitle="a ? a.title : ''"
      @close="sheetVisible = false"
      @save="onSheetSave"
    />
  </view>
</template>
<script>
import { store, approvalById, approvals, approve, projectById, toast } from '../../store/index.js';
import { icon } from '../../utils/icons.js';
import { money, today, daysBetween } from '../../utils/format.js';
import AppHeader from '../AppHeader.vue';
import StatusTag from '../StatusTag.vue';
import EmptyState from '../EmptyState.vue';
import ApprovalInfo from './ApprovalInfo.vue';
import ApprovalTimeline from './ApprovalTimeline.vue';
import OpinionSheet from './OpinionSheet.vue';

export default {
  name: 'ApprovalDetailView',
  components: { AppHeader, StatusTag, EmptyState, ApprovalInfo, ApprovalTimeline, OpinionSheet },
  props: {
    mode: { type: String, default: 'lead' },
    approvalId: { type: String, default: '' }
  },
  data() {
    return { opinion: '', submitting: false, sheetVisible: false, store };
  },
  computed: {
    id() { return this.approvalId || (approvals('pending')[0] || approvals()[0] || {}).id || ''; },
    a() { return this.id ? approvalById(this.id) : null; },
    project() { return this.a && this.a.projectId ? projectById(this.a.projectId) : null; },
    projectName() { return (this.project && this.project.name) || (this.a && this.a.projectName) || '--'; },
    customer() { return (this.project && this.project.customer) || (this.a && this.a.form && this.a.form['所属客户']) || '--'; },
    manager() { return (this.project && this.project.manager) || '--'; },
    projectCode() { return (this.project && this.project.code) || '--'; },
    progress() { return this.project ? Number(this.project.progress || 0) : 0; },
    projectStatus() { return (this.project && this.project.status) || '--'; },
    projectAmount() {
      const v = Number((this.project && this.project.amount) || (this.a && this.a.amount) || 0);
      return v ? money(v) : '0';
    },
    moneyText() { return this.a && this.a.amount ? money(this.a.amount) + ' 元' : '--'; },
    statusText() { return !this.a ? '待审批' : this.a.status === 'pending' ? '待审批' : this.a.status === 'approved' ? '已通过' : '已驳回'; },
    due() {
      if (!this.a) return { text: '--', overdue: false, soon: false };
      if (this.a.status !== 'pending') return { text: '已处理', overdue: false, soon: false };
      const t = today();
      const over = daysBetween(this.a.dueAt, t);
      const diff = daysBetween(t, this.a.dueAt);
      if (this.a.dueAt && over > 0) return { text: '已超时 ' + over + ' 天', overdue: true, soon: false };
      if (diff === 0) return { text: '今日到期', overdue: false, soon: true };
      if (diff <= 2) return { text: diff + ' 天后到期', overdue: false, soon: true };
      return { text: diff + ' 天后到期', overdue: false, soon: false };
    },
    phrases() {
      return this.mode === 'lead'
        ? ['同意，请按计划推进', '情况属实，同意', '请补充材料后再报', '请分管领导阅办', '按合同约定执行']
        : ['同意，请继续办理', '情况属实，同意', '已核实，同意', '请补充材料后重新提交', '预算内，同意执行'];
    },
    folderIcon() { return icon('folder', this.mode === 'lead' ? '#5ea8ff' : '#2f7fe0', 2, 34); },
    arrowIcon() { return icon('right', this.mode === 'lead' ? '#6f86a8' : '#9aa9bd', 2, 28); },
    bannerIcon() {
      if (this.a && this.a.status === 'approved') return icon('check', '#22b573', 2.4, 34);
      if (this.a && this.a.status === 'rejected') return icon('close', '#e4555f', 2.4, 32);
      return icon(this.due.overdue ? 'alert' : 'clock', this.due.overdue ? '#e4555f' : (this.mode === 'lead' ? '#f5c86b' : '#f2a93b'), 2.2, 32);
    }
  },
  watch: {
    a: {
      immediate: true,
      handler(v) {
        if (v && v.status !== 'pending' && !this.opinion) this.opinion = v.opinion || '';
      }
    }
  },
  methods: {
    pickPhrase(p) { this.opinion = this.opinion === p ? p : p; },
    onSheetSave(val) { this.opinion = val; this.sheetVisible = false; },
    goProject() {
      if (!this.a) return;
      if (!this.project) { toast('关联项目不存在或已删除'); return; }
      const url = this.mode === 'lead' ? '/pages/lead/project/detail?id=' : '/pages/pm/project/detail?id=';
      uni.navigateTo({ url: url + this.project.id, fail: () => uni.reLaunch({ url: url + this.project.id }) });
    },
    submit(action) {
      if (!this.a || this.a.status !== 'pending' || this.submitting) return;
      const opinion = String(this.opinion || '').trim();
      if (action === 'reject' && !opinion) {
        toast('驳回时请填写审批意见');
        this.sheetVisible = true;
        return;
      }
      const p1 = this.project ? {
        status: this.project.status, progress: this.project.progress, planStatus: this.project.planStatus,
        acceptance: this.project.acceptance ? this.project.acceptance.status : ''
      } : null;
      const defOpinion = action === 'approve'
        ? (this.mode === 'lead' ? '同意，请按计划推进' : '同意，请继续办理')
        : '驳回：请补充材料后重新提交';
      this.submitting = true;
      let ok = false;
      try { ok = approve(this.a.id, opinion || defOpinion, action); } catch (e) { ok = false; }
      this.submitting = false;
      if (!ok) { toast('操作失败，请稍后重试'); return; }
      const p2 = this.project;
      const changed = [];
      if (p1 && p2) {
        if (p1.status !== p2.status) changed.push('项目' + p2.status);
        if (p1.progress !== p2.progress) changed.push('进度' + p2.progress + '%');
        if (p1.planStatus !== p2.planStatus && p2.planStatus) changed.push('计划' + p2.planStatus);
        if ((p2.acceptance ? p2.acceptance.status : '') !== p1.acceptance) changed.push('验收' + (p2.acceptance ? p2.acceptance.status : ''));
      }
      const msg = action === 'approve'
        ? (changed.length ? '已同意，' + changed.slice(0, 2).join('、') + '已同步' : '已同意，审批已通过')
        : (changed.length ? '已驳回，' + changed.slice(0, 2).join('、') + '已同步' : '已驳回，申请人将收到通知');
      toast(msg);
      setTimeout(() => this.backToList(), 900);
    },
    backToList() {
      const list = this.mode === 'lead' ? '/pages/lead/approvals/index' : '/pages/pm/approvals/index';
      const pages = getCurrentPages();
      if (pages.length > 1) uni.navigateBack();
      else uni.reLaunch({ url: list });
    }
  }
};
</script>
<style scoped>
.status-banner { display: flex; align-items: center; gap: 14rpx; padding: 22rpx 24rpx; border-radius: 20rpx; margin-bottom: 20rpx; background: rgba(242, 169, 59, .1); border: 1rpx solid rgba(242, 169, 59, .26); }
.status-banner.overdue { background: rgba(228, 85, 95, .1); border-color: rgba(228, 85, 95, .3); }
.status-banner.result.approved { background: rgba(34, 181, 115, .1); border-color: rgba(34, 181, 115, .28); }
.status-banner.result.rejected { background: rgba(228, 85, 95, .1); border-color: rgba(228, 85, 95, .28); }
.sb-ico { width: 36rpx; height: 36rpx; flex: none; }
.sb-title { font-size: 26rpx; font-weight: 700; color: #1d2b45; }
.lead .sb-title { color: #f1f6ff; }
.sb-sub { font-size: 21rpx; color: #6b7c93; margin-top: 4rpx; }
.lead .sb-sub { color: #9db2cf; }

/* 项目上下文 */
.ctx-card { padding: 26rpx; }
.ctx-top { align-items: center; }
.ctx-ico { width: 62rpx; height: 62rpx; border-radius: 16rpx; background: rgba(47, 127, 224, .1); display: flex; align-items: center; justify-content: center; flex: none; }
.lead .ctx-ico { background: rgba(94, 168, 255, .14); }
.ci { width: 34rpx; height: 34rpx; }
.ctx-name { font-size: 28rpx; font-weight: 700; color: #1d2b45; }
.lead .ctx-name { color: #eef5ff; }
.ctx-sub { font-size: 21rpx; color: #8a99ad; margin-top: 6rpx; }
.lead .ctx-sub { color: #8fa6c6; }
.ctx-link { font-size: 21rpx; color: #2f7fe0; flex: none; }
.lead .ctx-link { color: #7db8ff; }
.gi { width: 24rpx; height: 24rpx; }
.ctx-metrics { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12rpx; margin-top: 22rpx; padding-top: 20rpx; border-top: 1rpx dashed #eef3fa; }
.lead .ctx-metrics { border-top-color: rgba(120, 170, 240, .14); }
.ctx-metrics .m { display: flex; flex-direction: column; gap: 6rpx; }
.ctx-metrics .mv { font-size: 30rpx; font-weight: 700; color: #1d2b45; }
.lead .ctx-metrics .mv { color: #eaf2ff; }
.ctx-metrics .mv.money { color: #2f7fe0; }
.lead .ctx-metrics .mv.money { color: #f5c86b; }
.mvu { font-size: 20rpx; font-weight: 500; }
.ctx-metrics .mk { font-size: 20rpx; color: #9aa9bd; }
.progress { height: 10rpx; border-radius: 6rpx; background: #eef3fa; overflow: hidden; margin-top: 18rpx; }
.lead .progress { background: rgba(120, 170, 240, .14); }
.progress .bar { height: 100%; border-radius: 6rpx; background: linear-gradient(90deg, #2f7fe0, #22b573); }
.ctx-foot { margin-top: 14rpx; align-items: center; }
.ctx-hint { font-size: 21rpx; color: #8a99ad; }

/* 审批单 */
.ap-title { font-size: 31rpx; font-weight: 700; line-height: 1.5; margin-top: 16rpx; color: #1d2b45; }
.lead .ap-title { color: #eef5ff; }
.meta-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16rpx 20rpx; margin-top: 22rpx; padding-top: 20rpx; border-top: 1rpx dashed #eef3fa; }
.lead .meta-grid { border-top-color: rgba(120, 170, 240, .14); }
.mg { display: flex; flex-direction: column; gap: 5rpx; min-width: 0; }
.mg .k { font-size: 20rpx; color: #9aa9bd; }
.mg .v { font-size: 24rpx; color: #33415c; }
.lead .mg .v { color: #d5e5fb; }
.mg .v.money { color: #2f7fe0; font-weight: 700; }
.lead .mg .v.money { color: #f5c86b; }
.mg .v.red { color: #e4555f; font-weight: 600; }
.mg .v.orange { color: #d98b1e; font-weight: 600; }

/* 意见输入 */
.op-input { width: 100%; min-height: 180rpx; margin-top: 18rpx; padding: 20rpx 22rpx; border-radius: 16rpx; background: #f7fafe; border: 1rpx solid #e6eef9; font-size: 25rpx; line-height: 1.6; color: #1d2b45; }
.lead .op-input { background: rgba(120, 170, 240, .07); border-color: rgba(120, 170, 240, .16); color: #eaf2ff; }
.op-ph { color: #9aa9bd; }
.op-btns { display: flex; gap: 20rpx; margin-top: 24rpx; }
.op-btns .btn { height: 78rpx; font-size: 28rpx; border-radius: 18rpx; }
.btn.disabled { opacity: .6; }
.lead .op-btns .btn.danger { background: rgba(228, 85, 95, .14); border-color: rgba(255, 120, 130, .3); color: #ff9aa2; }
.lead .op-btns .btn.primary { box-shadow: 0 8rpx 22rpx rgba(47, 127, 224, .38); }

/* 已处理结果 */
.result-kv { display: flex; flex-direction: column; }
.result-kv .r { display: flex; justify-content: space-between; gap: 24rpx; padding: 16rpx 0; border-bottom: 1rpx solid #f1f5fa; }
.lead .result-kv .r { border-bottom-color: rgba(120, 170, 240, .1); }
.result-kv .r:last-child { border-bottom: none; }
.result-kv .k { font-size: 22rpx; color: #8a99ad; flex: none; }
.result-kv .v { font-size: 24rpx; color: #1d2b45; text-align: right; word-break: break-all; }
.lead .result-kv .v { color: #e2eeff; }
.result-kv .v.green { color: #169c63; font-weight: 600; }
.result-kv .v.red { color: #d9414d; font-weight: 600; }
.notice-line { margin-top: 18rpx; font-size: 21rpx; color: #9aa9bd; }
.chips .chip { flex: none; white-space: nowrap; }
</style>
