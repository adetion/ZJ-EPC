<template>
  <view class="app-page" :class="mode">
    <!-- ================= 顶部驾驶舱 Header ================= -->
    <view class="hero">
      <view class="hero-glow"></view>
      <view class="hero-grid"></view>
      <view class="hero-top row between">
        <view class="mode-pill">
          <view class="mp-dot"></view>
          <text class="mp-name">决策驾驶舱</text>
          <text class="mp-en">DECISION COCKPIT</text>
        </view>
        <view class="row gap16">
          <view class="hero-icon" @tap="goNotice">
            <image class="hi-ico" :src="icons.bell" />
            <view v-if="unread" class="badge-dot">{{ unread > 99 ? '99+' : unread }}</view>
          </view>
          <view class="hero-icon" :class="{ spinning: refreshing }" @tap="refresh(true)">
            <image class="hi-ico" :src="icons.refresh" />
          </view>
        </view>
      </view>

      <view class="hello-row mt24">
        <view class="avatar hero-avatar">{{ avatarText }}</view>
        <view class="grow" style="min-width:0">
          <view class="hello">{{ user.name }}，您好</view>
          <view class="hello-sub">{{ user.title }} · {{ user.dept }}</view>
        </view>
        <view class="lead-badge">
          <text class="lb-num money">{{ stats.pendingApprovals }}</text>
          <text class="lb-label">待我决策</text>
        </view>
      </view>

      <view class="hero-meta row between mt20">
        <text class="date-text">{{ dateText }}</text>
        <text class="sync-text">数据实时同步 · {{ store.version }}</text>
      </view>
    </view>

    <view class="page-pad">
      <!-- ================= 8 项核心 KPI ================= -->
      <view class="sec">
        <view class="sec-head row between">
          <view class="sec-title">核心经营指标</view>
          <view class="sec-extra" @tap="go('insight')">经营分析 <text class="ar">›</text></view>
        </view>
        <view v-if="loading" class="kpi-grid">
          <view v-for="i in 8" :key="i" class="kpi-cell skeleton"><view class="sk-line w60"></view><view class="sk-line w80 mt12"></view><view class="sk-line w40 mt12"></view></view>
        </view>
        <view v-else class="kpi-grid">
          <view v-for="(k, i) in kpis" :key="k.key" class="kpi-cell" :class="{ danger: k.danger }" @tap="onKpi(k)">
            <KpiCard :label="k.label" :value="k.value" :unit="k.unit || ''" :sub="k.sub" :trend="k.trend" :accent="k.accent || ''" />
          </view>
        </view>
      </view>

      <!-- ================= 趋势 / 健康 / 类型 ================= -->
      <SectionCard class="sec-card" title="签约与回款趋势" :more="'近 6 月'" @more="go('insight')">
        <view v-if="loading" class="chart-skeleton"></view>
        <template v-else>
          <LineChart :labels="trendLabels" :series="trendSeries" legend />
          <view class="trend-sum row between">
            <view class="ts-item">
              <view class="ts-label"><i class="ts-dot blue"></i>签约金额合计</view>
              <view class="ts-val money">{{ money(sumSign) }}</view>
            </view>
            <view class="ts-divider"></view>
            <view class="ts-item">
              <view class="ts-label"><i class="ts-dot gold"></i>回款金额合计</view>
              <view class="ts-val money">{{ money(sumPay) }}</view>
            </view>
          </view>
        </template>
      </SectionCard>

      <SectionCard class="sec-card" title="项目健康分布" :more="'风险预警'" @more="go('alerts')">
        <view v-if="loading" class="chart-skeleton"></view>
        <EmptyState v-else-if="!projectCount" text="暂无项目数据" />
        <DonutChart v-else :data="healthData" :colors="healthColors" :size="200" :center-value="projectCount" center-label="项目总数" />
      </SectionCard>

      <SectionCard class="sec-card" title="项目类型金额分布" :more="'项目穿透'" @more="go('projects')">
        <view v-if="loading" class="chart-skeleton"></view>
        <EmptyState v-else-if="!categoryData.length" text="暂无类型金额数据" />
        <template v-else>
          <BarChart :labels="categoryLabels" :data="categoryData" :colors="barColors" :height="260" :formatter="fmtBar" />
          <view class="type-foot row between">
            <text class="f12 muted">共 {{ stats.categories.length }} 类项目</text>
            <text class="f12 muted">金额单位：万元 · 按合同额排序</text>
          </view>
        </template>
      </SectionCard>

      <!-- ================= 重点项目穿透 ================= -->
      <SectionCard class="sec-card" title="重点项目穿透" :more="`全部 ${stats.projects.length} 个`" @more="go('projects')">
        <view v-if="loading" class="list-skeleton"><view v-for="i in 3" :key="i" class="sk-card"></view></view>
        <EmptyState v-else-if="!topProjects.length" text="暂无项目数据" />
        <view v-else class="proj-list">
          <view v-for="(item, idx) in topProjects" :key="item.p.id" class="proj-card" @tap="openProject(item.p)">
            <view class="row between">
              <view class="row gap12 grow" style="min-width:0">
                <view class="rank" :class="'rank-' + (idx + 1)">{{ idx + 1 }}</view>
                <view class="health-dot" :style="{ background: healthColor(item.s.health) }"></view>
                <text class="proj-name ellipsis">{{ item.p.name }}</text>
              </view>
              <StatusTag :status="item.p.status" />
            </view>
            <view class="proj-metrics">
              <view class="pmetric"><text class="pmv money">{{ money(item.s.amount) }}</text><text class="pml">合同额</text></view>
              <view class="pmetric"><text class="pmv money">{{ money(item.s.received) }}</text><text class="pml">已回款</text></view>
              <view class="pmetric"><text class="pmv">{{ Math.round(item.s.receivedRate) }}<text class="punit">%</text></text><text class="pml">回款率</text></view>
              <view class="pmetric"><text class="pmv">{{ item.p.progress || 0 }}<text class="punit">%</text></text><text class="pml">进度</text></view>
            </view>
            <view class="proj-progress">
              <ProgressBar :value="item.p.progress || 0" :color="progressColor(item.p.progress || 0)" />
            </view>
            <view class="row between proj-foot">
              <view class="row gap8">
                <view class="health-pill" :class="healthClass(item.s.health)">{{ item.s.health }}</view>
                <text v-if="item.s.riskCount" class="risk-text">风险 {{ item.s.riskCount }} 项</text>
                <text v-else class="f12 muted">暂无风险</text>
              </view>
              <text class="f12 muted ellipsis" style="max-width:300rpx">{{ item.p.customer }}</text>
            </view>
          </view>
        </view>
      </SectionCard>

      <!-- ================= 风险与预警 ================= -->
      <SectionCard class="sec-card" title="风险与预警" :more="`全部 ${alertList.length} 条`" @more="go('alerts')">
        <view v-if="loading" class="list-skeleton"><view v-for="i in 3" :key="i" class="sk-line w100 mb12"></view></view>
        <EmptyState v-else-if="!alertsTop.length" text="暂无风险预警，项目运行平稳" />
        <view v-else class="alert-list">
          <view v-for="a in alertsTop" :key="a.id" class="alert-row" @tap="openAlert(a)">
            <view class="alert-level" :class="levelClass(a.level)"></view>
            <view class="grow" style="min-width:0">
              <view class="row gap8">
                <text class="tag" :class="levelTag(a.level)">{{ a.level === '高' ? '高风险' : a.level === '中' ? '中风险' : '低风险' }}</text>
                <text class="alert-title ellipsis">{{ a.title }}</text>
              </view>
              <view class="alert-desc mt6 ellipsis">{{ a.desc }}</view>
              <view class="row between mt8">
                <text class="f12 muted">{{ a.type }} · {{ a.projectName }}</text>
                <text class="f12 muted">{{ a.date }}</text>
              </view>
            </view>
            <text class="chev">›</text>
          </view>
        </view>
      </SectionCard>

      <!-- ================= 待我决策 ================= -->
      <SectionCard class="sec-card" title="待我决策" :more="`${stats.pendingApprovals} 条待办`" @more="go('approvals')">
        <view v-if="loading" class="list-skeleton"><view v-for="i in 2" :key="i" class="sk-card"></view></view>
        <EmptyState v-else-if="!approvalTop.length" text="暂无待决策事项，审批已全部处理" />
        <view v-else class="approval-list">
          <view v-for="a in approvalTop" :key="a.id" class="approval-row" @tap="openApproval(a)">
            <view class="row between">
              <text class="ap-title ellipsis grow">{{ a.title }}</text>
              <text v-if="dueLeft(a) <= 1" class="tag red ap-urgent">时限紧急</text>
            </view>
            <view class="ap-meta">
              <text class="tag blue">{{ a.type }}</text>
              <text class="ap-applicant">{{ a.applicant }}</text>
              <text v-if="a.amount" class="ap-amount money">{{ money(a.amount) }}</text>
              <text class="ap-due">时限 {{ a.dueAt }}</text>
            </view>
            <view class="row between ap-foot">
              <text class="f12 muted ellipsis" style="max-width:330rpx">{{ a.projectName }} · {{ a.node }}</text>
              <view class="row gap12">
                <view class="btn sm danger" @tap.stop="openReject(a)">驳回</view>
                <view class="btn sm primary" @tap.stop="quickApprove(a)">同意</view>
              </view>
            </view>
          </view>
        </view>
      </SectionCard>

      <!-- ================= 快捷入口 ================= -->
      <SectionCard class="sec-card" title="快捷入口">
        <view class="quick-grid">
          <view v-for="q in quickEntries" :key="q.key" class="quick-item" @tap="onQuick(q)">
            <view class="quick-ico" :style="{ background: q.bg, borderColor: q.border }">
              <image class="qi" :src="q.iconUrl" />
            </view>
            <text class="quick-label">{{ q.label }}</text>
          </view>
        </view>
      </SectionCard>

      <view class="foot-tip">
        <text>中建数智平台 · 领导决策驾驶舱</text>
        <text class="muted">数据来自项目/合同/资金/审批实时聚合</text>
      </view>
      <view class="safe-bottom"></view>
    </view>

    <!-- 驳回意见面板 -->
    <BottomSheet :visible="rejectVisible" title="驳回审批" :subtitle="rejectTarget ? rejectTarget.title : ''" @close="closeReject">
      <view class="reject-body">
        <view class="f13 mb12 muted">驳回意见</view>
        <textarea class="reject-input" v-model="rejectOpinion" placeholder="请填写驳回原因，审批意见将同步给申请人" maxlength="200" />
        <view class="reject-actions row gap16 mt20">
          <view class="btn ghost grow" @tap="closeReject">取消</view>
          <view class="btn danger grow" @tap="confirmReject">确认驳回</view>
        </view>
      </view>
    </BottomSheet>

    <TabBar active="home" />
  </view>
</template>

<script>
import {
  store, leadStats, alerts, approve, unreadCount, navigate
} from '../../../store/index.js';
import KpiCard from '../../../components/KpiCard.vue';
import SectionCard from '../../../components/SectionCard.vue';
import StatusTag from '../../../components/StatusTag.vue';
import ProgressBar from '../../../components/ProgressBar.vue';
import EmptyState from '../../../components/EmptyState.vue';
import TabBar from '../../../components/TabBar.vue';
import BottomSheet from '../../../components/BottomSheet.vue';
import LineChart from '../../../components/charts/LineChart.vue';
import BarChart from '../../../components/charts/BarChart.vue';
import DonutChart from '../../../components/charts/DonutChart.vue';
import { icon } from '../../../utils/icons.js';
import { money, progressColor, healthColor } from '../../../utils/format.js';

const BAR_COLORS = ['#4FA3FF', '#4DDC9F', '#F5C86B', '#B49CFF', '#FF8B94', '#39C6D8'];
const HEALTH_COLORS = ['#4DDC9F', '#F5C86B', '#FF8B94'];

export default {
  components: {
    KpiCard, SectionCard, StatusTag, ProgressBar, EmptyState, TabBar, BottomSheet,
    LineChart, BarChart, DonutChart
  },
  data() {
    return {
      mode: store.mode,
      store,
      user: store.user,
      stats: leadStats(),
      alertList: alerts(),
      loading: true,
      refreshing: false,
      loaded: false,
      rejectVisible: false,
      rejectTarget: null,
      rejectOpinion: '',
      healthColors: HEALTH_COLORS,
      barColors: BAR_COLORS,
      icons: {
        bell: icon('bell', '#cfe2ff', 2, 36),
        refresh: icon('refresh', '#cfe2ff', 2, 34)
      }
    };
  },
  computed: {
    avatarText() { return String(this.user.avatar || this.user.name || '陈').slice(0, 1); },
    unread() { return unreadCount(); },
    dateText() {
      const d = new Date();
      const weeks = ['日', '一', '二', '三', '四', '五', '六'];
      return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 星期${weeks[d.getDay()]}`;
    },
    projectCount() { return this.stats.projects.length; },
    topProjects() { return (this.stats.topProjects || []).slice(0, 5); },
    alertsTop() { return (this.alertList || []).slice(0, 4); },
    approvalTop() { return (this.stats.approvalList || []).slice(0, 3); },
    trendLabels() { return (this.stats.months || []).map(m => m.slice(5) + '月'); },
    trendSeries() {
      return [
        { name: '签约金额', data: this.stats.signTrend || [], color: '#4FA3FF' },
        { name: '回款金额', data: this.stats.payTrend || [], color: '#F5C86B' }
      ];
    },
    sumSign() { return (this.stats.signTrend || []).reduce((a, b) => a + Number(b || 0), 0); },
    sumPay() { return (this.stats.payTrend || []).reduce((a, b) => a + Number(b || 0), 0); },
    healthData() { return this.stats.healthDist || []; },
    categoryData() {
      const list = (this.stats.categories || []).slice().sort((a, b) => b.value - a.value).slice(0, 6);
      return list.map(x => +(Number(x.value || 0) / 10000).toFixed(1));
    },
    categoryLabels() {
      const list = (this.stats.categories || []).slice().sort((a, b) => b.value - a.value).slice(0, 6);
      return list.map(x => String(x.name || '其他').slice(0, 4));
    },
    kpis() {
      const s = this.stats;
      const list = s.projects || [];
      const active = list.filter(p => !['已结项', '已完成'].includes(p.status)).length;
      const done = list.filter(p => ['已结项', '已完成'].includes(p.status)).length;
      const avgProgress = list.length ? Math.round(list.reduce((a, p) => a + (Number(p.progress) || 0), 0) / list.length) : 0;
      const overdueTasks = (s.allStats || []).reduce((a, x) => a + (x.s.overdueTasks || 0), 0);
      const highAlerts = (this.alertList || []).filter(a => a.level === '高').length;
      const signTrend = s.signTrend || [];
      const payTrend = s.payTrend || [];
      const signTrendPct = signTrend.length > 1 && signTrend[signTrend.length - 2] ? Math.round((signTrend[signTrend.length - 1] - signTrend[signTrend.length - 2]) / signTrend[signTrend.length - 2] * 100) : '';
      const payTrendPct = payTrend.length > 1 && payTrend[payTrend.length - 2] ? Math.round((payTrend[payTrend.length - 1] - payTrend[payTrend.length - 2]) / payTrend[payTrend.length - 2] * 100) : '';
      return [
        { key: 'amount', label: '合同总额', value: money(s.amount), sub: `在建 ${active} 个 · 已结项 ${done} 个`, accent: 'gold', trend: signTrendPct, route: 'projects', danger: false },
        { key: 'received', label: '累计回款', value: money(s.received), sub: `回款率 ${Math.round(s.receivedRate)}%`, accent: 'blue', trend: payTrendPct, route: 'insight', danger: false },
        { key: 'projects', label: '项目总数', value: list.length, unit: '个', sub: `平均进度 ${avgProgress}%`, route: 'projects', danger: false },
        { key: 'active', label: '在建项目', value: active, unit: '个', sub: `占比 ${list.length ? Math.round(active / list.length * 100) : 0}%`, route: 'projects', danger: false },
        { key: 'risk', label: '风险项目', value: s.riskProjects, unit: '个', sub: `高风险预警 ${highAlerts} 条`, route: 'alerts', danger: true },
        { key: 'delay', label: '延期项目', value: s.delayProjects, unit: '个', sub: `超期任务 ${overdueTasks} 项`, route: 'projects', danger: true },
        { key: 'pending', label: '待我审批', value: s.pendingApprovals, unit: '条', sub: `今日需决策`, accent: 'blue', route: 'approvals', danger: false },
        { key: 'rate', label: '平均回款率', value: Math.round(s.receivedRate), unit: '%', sub: `回款 ${money(s.received)}`, route: 'insight', danger: false }
      ];
    },
    quickEntries() {
      const mk = (key, label, ic, color) => ({ key, label, iconUrl: icon(ic, color, 2, 46), bg: color + '1A', border: color + '33' });
      return [
        mk('projects', '项目穿透', 'folder', '#4FA3FF'),
        mk('insight', '经营分析', 'chart', '#F5C86B'),
        mk('alerts', '风险预警', 'alert', '#FF8B94'),
        mk('approvals', '审批中心', 'check', '#4DDC9F'),
        mk('notice', '消息中心', 'bell', '#B49CFF'),
        mk('switch', '切换演示端', 'refresh', '#8FA6C6')
      ];
    }
  },
  onLoad() { this.loadData(); },
  onShow() { if (this.loaded) this.reloadData(false); },
  methods: {
    money, progressColor, healthColor,
    healthClass(h) { return h === '健康' ? 'h-green' : h === '关注' ? 'h-orange' : 'h-red'; },
    levelClass(l) { return l === '高' ? 'lv-high' : l === '中' ? 'lv-mid' : 'lv-low'; },
    levelTag(l) { return l === '高' ? 'red' : l === '中' ? 'orange' : 'gray'; },
    fmtBar(v) { return String(Math.round(Number(v || 0))); },
    dueLeft(a) {
      if (!a || !a.dueAt) return 99;
      const d = Math.round((new Date(String(a.dueAt).slice(0, 10) + 'T00:00:00') - new Date(new Date().toISOString().slice(0, 10) + 'T00:00:00')) / 86400000);
      return isNaN(d) ? 99 : d;
    },
    loadData() {
      this.loading = true;
      setTimeout(() => {
        this.stats = leadStats();
        this.alertList = alerts();
        this.loading = false;
        this.loaded = true;
      }, 140);
    },
    reloadData(silent = true) {
      this.stats = leadStats();
      this.alertList = alerts();
      if (!silent) this.loading = false;
    },
    refresh(manual = false) {
      if (!manual) return this.reloadData(true);
      this.refreshing = true;
      setTimeout(() => {
        this.reloadData(true);
        this.refreshing = false;
        uni.showToast({ title: '已刷新实时数据', icon: 'none' });
      }, 320);
    },
    go(key) {
      const map = {
        projects: '/pages/lead/projects/index',
        insight: '/pages/lead/insight/index',
        alerts: '/pages/lead/alerts/index',
        approvals: '/pages/lead/approvals/index',
        notice: '/pages/lead/me/index?tab=notice'
      };
      if (map[key]) navigate(map[key]);
    },
    goNotice() { navigate('/pages/lead/me/index?tab=notice'); },
    openProject(p) { if (p && p.id) navigate('/pages/lead/project/detail?id=' + p.id); },
    openApproval(a) { if (a && a.id) navigate('/pages/lead/approval/detail?id=' + a.id); },
    openAlert(a) {
      if (!a) return;
      if (a.approvalId) return navigate('/pages/lead/approval/detail?id=' + a.approvalId);
      if (a.projectId) return navigate('/pages/lead/project/detail?id=' + a.projectId);
      navigate('/pages/lead/alerts/index');
    },
    onKpi(k) {
      if (k.route === 'alerts') return this.go('alerts');
      if (k.route === 'approvals') return this.go('approvals');
      if (k.route === 'insight') return this.go('insight');
      this.go('projects');
    },
    quickApprove(a) {
      if (!a) return;
      uni.showModal({
        title: '快速审批',
        content: `确认同意「${a.title}」？\n同意后将实时回写项目业务状态。`,
        confirmText: '同意',
        confirmColor: '#2F7FE0',
        success: (res) => {
          if (!res.confirm) return;
          const ok = approve(a.id, '同意（移动端快速审批）', 'approve');
          if (!ok) return uni.showToast({ title: '审批失败，请重试', icon: 'none' });
          this.reloadData(true);
          uni.showToast({ title: '已同意，业务状态已回写', icon: 'none' });
        }
      });
    },
    openReject(a) {
      this.rejectTarget = a;
      this.rejectOpinion = '';
      this.rejectVisible = true;
    },
    closeReject() { this.rejectVisible = false; this.rejectTarget = null; },
    confirmReject() {
      const a = this.rejectTarget;
      if (!a) return;
      const ok = approve(a.id, this.rejectOpinion || '不同意，请补充材料后重新提交', 'reject');
      if (!ok) return uni.showToast({ title: '驳回失败，请重试', icon: 'none' });
      this.closeReject();
      this.reloadData(true);
      uni.showToast({ title: '已驳回，意见已同步申请人', icon: 'none' });
    },
    onQuick(q) {
      if (q.key === 'switch') return this.switchMode();
      this.go(q.key === 'notice' ? 'notice' : q.key);
    },
    switchMode() {
      uni.showActionSheet({
        itemList: ['切换到项目管理中心', '返回启动页重新选择'],
        success: (res) => {
          if (res.tapIndex === 1) return uni.reLaunch({ url: '/pages/launch/index' });
          uni.setStorageSync('zj.mobile.mode', 'pm');
          // #ifdef H5
          window.location.hash = '#/pages/pm/home/index';
          window.location.reload();
          // #endif
          // #ifndef H5
          uni.reLaunch({ url: '/pages/pm/home/index' });
          // #endif
        }
      });
    }
  }
};
</script>

<style scoped>
/* ================= 顶部驾驶舱 ================= */
.hero {
  position: relative; margin-bottom: 26rpx; padding: calc(22rpx + env(safe-area-inset-top)) 32rpx 30rpx;
  background: linear-gradient(158deg, #17457f 0%, #102f59 46%, #08182e 100%);
  border-bottom-left-radius: 40rpx; border-bottom-right-radius: 40rpx;
  overflow: hidden; box-shadow: 0 16rpx 44rpx rgba(0, 8, 24, .5);
}
.hero-glow {
  position: absolute; width: 520rpx; height: 420rpx; right: -160rpx; top: -180rpx;
  background: radial-gradient(circle, rgba(79, 163, 255, .34), transparent 68%);
}
.hero-grid {
  position: absolute; inset: 0; opacity: .5;
  background-image: linear-gradient(rgba(120, 180, 255, .05) 1rpx, transparent 1rpx), linear-gradient(90deg, rgba(120, 180, 255, .05) 1rpx, transparent 1rpx);
  background-size: 44rpx 44rpx;
  mask-image: linear-gradient(180deg, #000 0%, transparent 82%);
}
.hero-top { position: relative; z-index: 2; }
.mode-pill {
  display: flex; align-items: center; gap: 10rpx; height: 52rpx; padding: 0 20rpx;
  border-radius: 26rpx; background: rgba(79, 163, 255, .14); border: 1rpx solid rgba(90, 160, 255, .28);
  backdrop-filter: blur(10px);
}
.mp-dot { width: 12rpx; height: 12rpx; border-radius: 50%; background: #4ddc9f; box-shadow: 0 0 12rpx rgba(77, 220, 159, .9); }
.mp-name { font-size: 23rpx; font-weight: 700; color: #cfe6ff; letter-spacing: 1rpx; }
.mp-en { font-size: 16rpx; color: #6f94c4; letter-spacing: 1.6rpx; }
.hero-icon {
  width: 66rpx; height: 66rpx; border-radius: 50%; display: flex; align-items: center; justify-content: center;
  background: rgba(255, 255, 255, .08); border: 1rpx solid rgba(120, 170, 240, .18); position: relative;
}
.hi-ico { width: 34rpx; height: 34rpx; }
.hero-icon.spinning { opacity: .55; }
.hello-row { position: relative; z-index: 2; display: flex; align-items: center; gap: 20rpx; }
.hero-avatar {
  width: 92rpx; height: 92rpx; border-radius: 28rpx; font-size: 38rpx;
  background: linear-gradient(140deg, #3d8df0, #1f5bc0); box-shadow: 0 10rpx 26rpx rgba(40, 110, 220, .4);
}
.hello { font-size: 38rpx; font-weight: 700; letter-spacing: 1rpx; color: #f2f8ff; }
.hello-sub { font-size: 22rpx; color: #8fb0d9; margin-top: 8rpx; }
.lead-badge {
  display: flex; flex-direction: column; align-items: center; padding: 10rpx 18rpx; border-radius: 18rpx;
  background: rgba(245, 200, 107, .1); border: 1rpx solid rgba(245, 200, 107, .26); flex: none;
}
.lb-num { font-size: 40rpx; color: #f5c86b; line-height: 1.1; }
.lb-label { font-size: 18rpx; color: #c9a45f; margin-top: 2rpx; }
.hero-meta { position: relative; z-index: 2; }
.date-text { font-size: 21rpx; color: #8fb0d9; letter-spacing: .5rpx; }
.sync-text { font-size: 18rpx; color: #5f7fa8; }

/* ================= 通用区块 ================= */
.sec { margin-bottom: 26rpx; }
.sec-card { margin-bottom: 26rpx; }
.sec-head { margin-bottom: 18rpx; padding: 0 4rpx; }
.sec-title { font-size: 30rpx; font-weight: 700; letter-spacing: .5rpx; color: #eaf2ff; }
.sec-title::before { content: ''; display: inline-block; width: 6rpx; height: 26rpx; border-radius: 4rpx; background: linear-gradient(180deg, #4fa3ff, #2f6fe0); margin-right: 12rpx; vertical-align: -4rpx; }
.sec-extra { font-size: 21rpx; color: #7f93b2; display: flex; align-items: center; gap: 2rpx; }
.ar { font-size: 26rpx; }

/* ================= KPI ================= */
.kpi-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16rpx; }
.kpi-cell :deep(.kpi) { padding: 20rpx 22rpx; border-radius: 20rpx; }
.kpi-cell :deep(.kpi-label) { font-size: 21rpx; }
.kpi-cell :deep(.kpi-value) { font-size: 38rpx; letter-spacing: -.5rpx; }
.kpi-cell :deep(.kpi-sub) { margin-top: 6rpx; font-size: 18rpx; }
.kpi-cell :deep(.trend) { font-size: 18rpx; }
.kpi-cell.danger :deep(.kpi-value) { color: #ff8b94; }

/* ================= 图表 ================= */
.trend-sum { display: flex; align-items: center; margin-top: 16rpx; padding-top: 18rpx; border-top: 1rpx dashed rgba(120, 170, 240, .14); }
.ts-item { flex: 1; }
.ts-label { display: flex; align-items: center; gap: 8rpx; font-size: 19rpx; color: #8fa6c6; }
.ts-dot { width: 12rpx; height: 12rpx; border-radius: 4rpx; display: inline-block; }
.ts-dot.blue { background: #4fa3ff; }
.ts-dot.gold { background: #f5c86b; }
.ts-val { font-size: 30rpx; color: #eaf2ff; margin-top: 6rpx; }
.ts-divider { width: 1rpx; height: 48rpx; background: rgba(120, 170, 240, .16); margin: 0 24rpx; }
.type-foot { margin-top: 12rpx; }

/* ================= 重点项目穿透 ================= */
.proj-list { display: flex; flex-direction: column; gap: 18rpx; }
.proj-card {
  background: linear-gradient(160deg, rgba(19, 42, 74, .92), rgba(10, 25, 46, .92));
  border: 1rpx solid rgba(90, 150, 230, .16); border-radius: 20rpx; padding: 22rpx;
}
.proj-card:active { border-color: rgba(79, 163, 255, .4); }
.rank { width: 38rpx; height: 38rpx; border-radius: 10rpx; display: flex; align-items: center; justify-content: center; font-size: 21rpx; font-weight: 700; color: #cfe2ff; background: rgba(79, 163, 255, .16); flex: none; }
.rank-1 { background: linear-gradient(140deg, #f7d98c, #eda52e); color: #6b3d00; }
.rank-2 { background: rgba(207, 226, 255, .2); color: #dfeaff; }
.rank-3 { background: rgba(245, 200, 107, .18); color: #f5c86b; }
.health-dot { width: 14rpx; height: 14rpx; border-radius: 50%; flex: none; }
.proj-name { font-size: 27rpx; font-weight: 700; color: #eaf2ff; }
.proj-metrics { display: flex; margin-top: 18rpx; }
.pmetric { flex: 1; display: flex; flex-direction: column; gap: 4rpx; }
.pmv { font-size: 26rpx; font-weight: 700; color: #dce9fb; }
.punit { font-size: 18rpx; font-weight: 400; color: #8fa6c6; margin-left: 1rpx; }
.pml { font-size: 17rpx; color: #7f93b2; }
.proj-progress { margin-top: 14rpx; }
.proj-foot { margin-top: 14rpx; padding-top: 14rpx; border-top: 1rpx dashed rgba(120, 170, 240, .12); }
.health-pill { font-size: 18rpx; padding: 3rpx 10rpx; border-radius: 8rpx; }
.h-green { color: #4ddc9f; background: rgba(77, 220, 159, .12); }
.h-orange { color: #f5c86b; background: rgba(245, 200, 107, .12); }
.h-red { color: #ff8b94; background: rgba(255, 139, 148, .12); }
.risk-text { font-size: 18rpx; color: #ff8b94; }

/* ================= 风险预警 ================= */
.alert-list { display: flex; flex-direction: column; }
.alert-row { display: flex; gap: 16rpx; padding: 20rpx 0; border-bottom: 1rpx solid rgba(120, 170, 240, .1); align-items: flex-start; }
.alert-row:last-child { border-bottom: none; padding-bottom: 4rpx; }
.alert-level { width: 6rpx; height: 62rpx; border-radius: 4rpx; flex: none; margin-top: 4rpx; }
.lv-high { background: linear-gradient(180deg, #ff8b94, #e4555f); }
.lv-mid { background: linear-gradient(180deg, #f5c86b, #f2a93b); }
.lv-low { background: rgba(138, 153, 173, .6); }
.alert-title { font-size: 25rpx; font-weight: 600; color: #eaf2ff; flex: 1; min-width: 0; }
.alert-desc { font-size: 21rpx; color: #8fa6c6; }
.chev { font-size: 34rpx; color: #5f7fa8; align-self: center; }

/* ================= 待我决策 ================= */
.approval-list { display: flex; flex-direction: column; gap: 18rpx; }
.approval-row { padding: 20rpx 0; border-bottom: 1rpx solid rgba(120, 170, 240, .1); }
.approval-row:last-child { border-bottom: none; padding-bottom: 4rpx; }
.ap-title { font-size: 26rpx; font-weight: 600; color: #eaf2ff; }
.ap-urgent { flex: none; margin-left: 12rpx; }
.ap-meta { display: flex; align-items: center; flex-wrap: wrap; gap: 12rpx; margin-top: 12rpx; }
.ap-applicant { font-size: 21rpx; color: #8fa6c6; }
.ap-amount { font-size: 26rpx; color: #f5c86b; }
.ap-due { font-size: 20rpx; color: #7f93b2; margin-left: auto; }
.ap-foot { margin-top: 16rpx; }

/* ================= 快捷入口 ================= */
.quick-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 22rpx 12rpx; }
.quick-item { display: flex; flex-direction: column; align-items: center; gap: 10rpx; }
.quick-ico { width: 88rpx; height: 88rpx; border-radius: 24rpx; border: 1rpx solid rgba(120, 170, 240, .18); display: flex; align-items: center; justify-content: center; }
.qi { width: 42rpx; height: 42rpx; }
.quick-label { font-size: 21rpx; color: #a9bdd9; }

/* ================= 驳回面板 ================= */
.reject-body { padding: 4rpx 0 8rpx; }
.reject-input { width: 100%; min-height: 160rpx; background: rgba(255, 255, 255, .06); border: 1rpx solid rgba(120, 170, 240, .2); border-radius: 16rpx; padding: 20rpx; font-size: 25rpx; color: #eaf2ff; }
.reject-actions { display: flex; }

/* ================= 骨架屏 / 空态 ================= */
.skeleton { background: rgba(255, 255, 255, .05); border: 1rpx solid rgba(120, 170, 240, .12); border-radius: 20rpx; padding: 24rpx 22rpx; }
.sk-line { height: 22rpx; border-radius: 10rpx; background: rgba(120, 170, 240, .14); }
.w40 { width: 40%; } .w60 { width: 60%; } .w80 { width: 80%; } .w100 { width: 100%; }
.sk-card { height: 150rpx; border-radius: 20rpx; background: rgba(120, 170, 240, .1); margin-bottom: 16rpx; }
.chart-skeleton { height: 260rpx; border-radius: 18rpx; background: rgba(120, 170, 240, .1); }
.list-skeleton { padding: 4rpx 0; }

/* ================= 页脚 ================= */
.foot-tip { display: flex; flex-direction: column; align-items: center; gap: 8rpx; padding: 40rpx 0 24rpx; font-size: 19rpx; color: #6f86a8; }
</style>
