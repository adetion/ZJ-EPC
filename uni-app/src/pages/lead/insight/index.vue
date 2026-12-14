<template>
  <view class="app-page lead insight-page">
    <AppHeader title="决策分析" subtitle="经营 · 资金 · 风险 · 组织四维洞察" back :show-bell="true" :bell-count="unread" />
    <view class="page-pad insight-body">
      <view class="seg insight-seg">
        <view v-for="t in tabs" :key="t.key" class="item" :class="{ active: tab === t.key }" @tap="tab = t.key">{{ t.label }}</view>
      </view>

      <view class="kpi-grid">
        <KpiCard
          v-for="(k, i) in currentKpis" :key="tab + i"
          :label="k.label" :value="k.value" :unit="k.unit || ''" :sub="k.sub || ''"
          :accent="k.accent || ''" :class="{ full: currentKpis.length % 2 === 1 && i === currentKpis.length - 1 }" />
      </view>

      <!-- ==================== 经营 ==================== -->
      <template v-if="tab === 'business'">
        <SectionCard title="合同与回款趋势" more="近 6 个月">
          <LineChart :labels="biz.months" :series="lineSeries" legend />
        </SectionCard>

        <SectionCard title="项目类型金额分布">
          <BarChart :labels="categoryLabels" :data="categoryValues" height="250" :formatter="v => v + '万'" />
        </SectionCard>

        <SectionCard title="项目健康度">
          <DonutChart :data="biz.healthDist" :size="200" :center-value="biz.projectCount" center-label="在管项目" unit=" 个" />
        </SectionCard>

        <SectionCard title="项目阶段分布">
          <FunnelChart :data="biz.stageFunnel" unit=" 个" />
        </SectionCard>

        <SectionCard title="Top 项目排行" more="全部项目" @more="goProjects">
          <view v-for="(p, i) in biz.topProjects" :key="p.id" class="rank-row" @tap="goProject(p.id)">
            <view class="rank-no" :class="{ top: i < 3 }">{{ i + 1 }}</view>
            <view class="grow">
              <view class="row between gap12">
                <text class="pname ellipsis">{{ p.name }}</text>
                <text class="money amt">{{ p.amountText }}</text>
              </view>
              <view class="row between mt8">
                <text class="muted f12 ellipsis">{{ p.customer }}</text>
                <StatusTag :status="p.health" />
              </view>
              <ProgressBar :value="p.progress" class="mt8" />
            </view>
          </view>
          <EmptyState v-if="!biz.topProjects.length" text="暂无项目数据" />
        </SectionCard>

        <SectionCard title="客户贡献 TOP5" more="客户经营" @more="goCustomers">
          <view v-for="(c, i) in biz.customers" :key="c.name" class="cust-row">
            <view class="rank-no" :class="{ top: i < 3 }">{{ i + 1 }}</view>
            <view class="grow">
              <view class="row between gap12">
                <text class="pname ellipsis">{{ c.name }}</text>
                <text class="money amt">{{ c.amountText }}</text>
              </view>
              <view class="row between mt8">
                <text class="muted f12">合同 {{ c.count }} 份 · 回款 {{ c.receivedText }}</text>
                <text class="f12 rate">{{ c.rate }}%</text>
              </view>
              <ProgressBar :value="c.rate" color="#4DDC9F" class="mt8" />
            </view>
          </view>
          <EmptyState v-if="!biz.customers.length" text="暂无客户贡献数据" />
        </SectionCard>

        <SectionCard title="毛利率分析" :more="'平均 ' + biz.avgMargin + '%'">
          <BarChart :labels="marginLabels" :data="marginValues" height="250" :formatter="v => v + '%'" :colors="marginColors" />
        </SectionCard>
      </template>

      <!-- ==================== 资金 ==================== -->
      <template v-else-if="tab === 'finance'">
        <SectionCard title="整体回款率">
          <view class="gauge-box">
            <GaugeChart :value="fin.collectionRate" :max="100" unit="%" label="回款完成度" color="#4DDC9F" :size="230" />
            <view class="gauge-legend">
              <view class="gl-row"><text class="muted f12">应收未收</text><text class="money gl-val gold">{{ fin.receivableText }}</text></view>
              <view class="gl-row"><text class="muted f12">已回款</text><text class="money gl-val">{{ fin.receivedText }}</text></view>
              <view class="gl-row"><text class="muted f12">逾期笔数</text><text class="money gl-val red">{{ fin.overdueCount }} 笔</text></view>
            </view>
          </view>
        </SectionCard>

        <SectionCard title="月度回款" more="近 6 个月">
          <BarChart :labels="fin.months" :data="fin.receiveMonthly" height="240" :formatter="v => v + '万'" color="#4FA3FF" />
        </SectionCard>

        <SectionCard title="现金流分析">
          <LineChart :labels="fin.cashflow.labels" :series="fin.cashflow.series" legend />
        </SectionCard>

        <SectionCard title="资金结构">
          <DonutChart :data="fin.mix" :size="190" :center-value="fin.collectionRate + '%'" center-label="回款率" />
        </SectionCard>

        <SectionCard title="逾期回款清单" :more="fin.overdueCount + ' 笔'" @more="goProjects">
          <view v-for="(o, i) in fin.overdue" :key="o.id + i" class="overdue-row" @tap="goProject(o.projectId)">
            <view class="grow">
              <view class="row between gap12">
                <text class="pname ellipsis">{{ o.contractName }}</text>
                <text class="money amt red">{{ money(o.remain) }}</text>
              </view>
              <view class="row between mt8">
                <text class="muted f12 ellipsis">{{ o.customerName }} · {{ o.phase }}</text>
                <text class="f12 days">逾期 {{ o.overdueDays }} 天</text>
              </view>
              <view class="row between mt8 f12 muted">
                <text>应收日 {{ date(o.dueDate) }}</text>
                <text>责任人 {{ o.owner }}</text>
              </view>
            </view>
          </view>
          <EmptyState v-if="!fin.overdue.length" text="暂无逾期回款，资金状态健康" />
        </SectionCard>
      </template>

      <!-- ==================== 风险 ==================== -->
      <template v-else-if="tab === 'risk'">
        <SectionCard title="风险等级分布">
          <DonutChart :data="risk.levels" :size="200" :center-value="risk.totalRisks + risk.totalIssues" center-label="风险与问题" unit=" 项" :colors="['#FF8B94', '#F5C86B', '#4FA3FF']" />
        </SectionCard>

        <SectionCard title="风险类型分析">
          <BarChart :labels="riskTypeLabels" :data="riskTypeValues" height="250" color="#FF8B94" />
        </SectionCard>

        <SectionCard title="风险趋势" more="近 6 个月">
          <LineChart :labels="risk.trend.labels" :series="[{ name: '新增风险与问题', data: risk.trend.data, color: '#F5C86B' }]" legend />
        </SectionCard>

        <SectionCard title="风险项目 TOP" :more="risk.riskProjects + ' 个风险项目'" @more="goProjects">
          <view v-for="(p, i) in risk.topRiskProjects" :key="p.id" class="risk-row" @tap="goProject(p.id)">
            <view class="rank-no" :class="{ danger: i < 3 }">{{ i + 1 }}</view>
            <view class="grow">
              <view class="row between gap12">
                <text class="pname ellipsis">{{ p.name }}</text>
                <view class="row gap8">
                  <text class="tag red">{{ p.riskCount }} 项</text>
                  <StatusTag :status="p.health" />
                </view>
              </view>
              <view class="row between mt8">
                <text class="muted f12 ellipsis">项目经理 {{ p.manager }}</text>
                <text class="muted f12">{{ p.highCount ? '高风险 ' + p.highCount + ' 项' : '无高风险' }}</text>
              </view>
            </view>
          </view>
          <EmptyState v-if="!risk.topRiskProjects.length" text="暂无风险项目，经营态势平稳" />
        </SectionCard>

        <SectionCard title="逾期任务清单" :more="risk.overdueTaskCount + ' 项'">
          <view v-for="(t, i) in risk.overdueTasks" :key="t.id + i" class="task-row" @tap="goProject(t.projectId)">
            <image class="row-ico" :src="icons.task" />
            <view class="grow">
              <view class="row between gap12">
                <text class="pname ellipsis">{{ t.name }}</text>
                <text class="f12 red">逾期 {{ overdueDays(t.end) }} 天</text>
              </view>
              <view class="muted f12 mt8 ellipsis">{{ t.projectName }} · {{ t.owner }}</view>
            </view>
          </view>
          <EmptyState v-if="!risk.overdueTasks.length" text="暂无逾期任务" />
        </SectionCard>
      </template>

      <!-- ==================== 组织 ==================== -->
      <template v-else>
        <SectionCard title="部门人员分布">
          <BarChart :labels="org.deptLabels" :data="org.deptValues" height="260" color="#4FA3FF" />
        </SectionCard>

        <SectionCard title="绩效等级分布">
          <DonutChart :data="org.perfLevels" :size="190" :center-value="org.perfAvg" center-label="绩效均分" unit=" 人" />
        </SectionCard>

        <SectionCard title="项目成员负荷 TOP" more="项目管理部">
          <view v-for="m in org.memberLoad" :key="m.name" class="load-row">
            <view class="avatar sm" :style="{ background: avatarColor(m.name) }">{{ m.name.slice(-2) }}</view>
            <view class="grow">
              <view class="row between gap12">
                <text class="pname ellipsis">{{ m.name }}</text>
                <text class="f12 muted">{{ m.projects }} 个项目 · {{ m.tasks }} 任务</text>
              </view>
              <view class="row between mt8">
                <text class="muted f12">{{ m.dept }} · {{ m.post }}</text>
                <text class="f12 rate">{{ m.rate }}% 完成</text>
              </view>
              <ProgressBar :value="Math.min(100, m.projects * 16 + m.tasks * 4)" color="#F5C86B" class="mt8" />
            </view>
          </view>
          <EmptyState v-if="!org.memberLoad.length" text="暂无成员负荷数据" />
        </SectionCard>

        <SectionCard title="合同到期提醒" :more="'最近 ' + org.expiring.length + ' 人'">
          <view v-for="e in org.expiring" :key="e.name" class="expire-row" @tap="showEmployee(e)">
            <image class="row-ico" :src="icons.contract" />
            <view class="grow">
              <view class="row between gap12">
                <text class="pname ellipsis">{{ e.name }}</text>
                <text class="f12" :class="e.daysLeft <= 30 ? 'red' : 'gold'">{{ e.daysLeft }} 天后到期</text>
              </view>
              <view class="muted f12 mt8">{{ e.dept }} · {{ e.post }} · {{ date(e.contractEnd) }}</view>
            </view>
          </view>
          <EmptyState v-if="!org.expiring.length" text="近 90 天无劳动合同到期" />
        </SectionCard>
      </template>

      <view class="insight-foot muted f12">数据来自中建数智业务中台 · 实时聚合</view>
    </view>
  </view>
</template>

<script>
import AppHeader from '../../../components/AppHeader.vue';
import SectionCard from '../../../components/SectionCard.vue';
import KpiCard from '../../../components/KpiCard.vue';
import StatusTag from '../../../components/StatusTag.vue';
import ProgressBar from '../../../components/ProgressBar.vue';
import EmptyState from '../../../components/EmptyState.vue';
import LineChart from '../../../components/charts/LineChart.vue';
import BarChart from '../../../components/charts/BarChart.vue';
import DonutChart from '../../../components/charts/DonutChart.vue';
import GaugeChart from '../../../components/charts/GaugeChart.vue';
import FunnelChart from '../../../components/charts/FunnelChart.vue';
import { icon } from '../../../utils/icons.js';
import { avatarColor, money, date } from '../../../utils/format.js';
import { unreadCount } from '../../../store/index.js';
import { businessInsight, financeInsight, riskInsight, orgInsight } from '../../../utils/insight.js';

export default {
  components: { AppHeader, SectionCard, KpiCard, StatusTag, ProgressBar, EmptyState, LineChart, BarChart, DonutChart, GaugeChart, FunnelChart },
  data() {
    return {
      tab: 'business',
      tabs: [
        { key: 'business', label: '经营' },
        { key: 'finance', label: '资金' },
        { key: 'risk', label: '风险' },
        { key: 'org', label: '组织' }
      ],
      icons: {
        task: icon('tasks', '#7db8ff', 2, 40),
        contract: icon('doc', '#f5c86b', 2, 40)
      }
    };
  },
  computed: {
    unread() { return unreadCount(); },
    biz() { return businessInsight(); },
    fin() { return financeInsight(); },
    risk() { return riskInsight(); },
    org() {
      const o = orgInsight();
      o.deptLabels = o.depts.map(d => d.name.replace('部', ''));
      o.deptValues = o.depts.map(d => d.value);
      return o;
    },
    currentKpis() {
      if (this.tab === 'finance') return this.fin.kpis;
      if (this.tab === 'risk') return this.risk.kpis;
      if (this.tab === 'org') return this.org.kpis;
      return this.biz.kpis;
    },
    lineSeries() {
      return [
        { name: '签约金额(万元)', data: this.biz.signTrend, color: '#4FA3FF' },
        { name: '回款金额(万元)', data: this.biz.payTrend, color: '#4DDC9F' }
      ];
    },
    categoryLabels() { return this.biz.categories.map(c => c.name); },
    categoryValues() { return this.biz.categories.map(c => c.value); },
    marginLabels() { return this.biz.margins.map(m => m.name); },
    marginValues() { return this.biz.margins.map(m => m.margin); },
    marginColors() { return this.biz.margins.map(m => m.margin >= 25 ? '#4DDC9F' : m.margin >= 10 ? '#F5C86B' : '#FF8B94'); },
    riskTypeLabels() { return this.risk.types.map(t => t.name); },
    riskTypeValues() { return this.risk.types.map(t => t.value); }
  },
  methods: {
    money,
    date,
    avatarColor,
    goProject(id) {
      if (!id) return uni.navigateTo({ url: '/pages/lead/projects/index' });
      uni.navigateTo({ url: '/pages/lead/project/detail?id=' + id });
    },
    goProjects() { uni.navigateTo({ url: '/pages/lead/projects/index', fail: () => uni.reLaunch({ url: '/pages/lead/projects/index' }) }); },
    goCustomers() { uni.showToast({ title: '客户经营看板已接入业务中台', icon: 'none' }); },
    showEmployee(e) {
      uni.showModal({ title: e.name + ' · 劳动合同', content: `${e.dept} · ${e.post}\n合同到期：${date(e.contractEnd)}（${e.daysLeft} 天后）\n请及时安排续签沟通。`, showCancel: false, confirmText: '知道了' });
    },
    overdueDays(end) {
      const e = new Date(String(date(end)).slice(0, 10) + 'T00:00:00');
      if (isNaN(e)) return 0;
      return Math.max(0, Math.round((new Date(new Date().toISOString().slice(0, 10) + 'T00:00:00') - e) / 86400000));
    }
  }
};
</script>

<style scoped>
.insight-page { padding-bottom: calc(48rpx + env(safe-area-inset-bottom)); }
.insight-body { padding-top: 4rpx; }
.insight-seg { margin: 8rpx 0 22rpx; }
.kpi-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16rpx; margin-bottom: 24rpx; }
.kpi-grid .full { grid-column: span 2; }
.insight-page :deep(.card) { margin-top: 24rpx; }
.insight-page :deep(.kpi-grid + .card) { margin-top: 0; }

.rank-row, .cust-row, .risk-row, .overdue-row, .task-row, .load-row, .expire-row {
  display: flex; align-items: flex-start; gap: 16rpx; padding: 22rpx 0; border-bottom: 1rpx solid rgba(120, 170, 240, .1);
}
.rank-row:last-child, .cust-row:last-child, .risk-row:last-child, .overdue-row:last-child,
.task-row:last-child, .load-row:last-child, .expire-row:last-child { border-bottom: none; }
.rank-no {
  width: 40rpx; height: 40rpx; border-radius: 10rpx; flex: none; margin-top: 4rpx;
  display: flex; align-items: center; justify-content: center;
  font-size: 21rpx; font-weight: 700; color: #8fa6c6;
  background: rgba(120, 170, 240, .14); font-family: "DIN Alternate", monospace;
}
.rank-no.top { background: linear-gradient(140deg, #f5c86b, #e8a93c); color: #14243c; }
.rank-no.danger { background: linear-gradient(140deg, #ff8b94, #e4555f); color: #fff; }
.pname { font-size: 26rpx; font-weight: 600; color: #e8f1ff; max-width: 62%; }
.amt { font-size: 26rpx; color: #f5c86b; }
.amt.red { color: #ff8b94; }
.rate { color: #4ddc9f; }
.days { color: #ff8b94; }
.red { color: #ff8b94; }
.gold { color: #f5c86b; }
.row-ico { width: 40rpx; height: 40rpx; flex: none; margin-top: 4rpx; }
.gauge-box { display: flex; align-items: center; gap: 16rpx; }
.gauge-legend { flex: 1; display: flex; flex-direction: column; gap: 18rpx; }
.gl-row { display: flex; align-items: center; justify-content: space-between; gap: 10rpx; }
.gl-val { font-size: 26rpx; color: #eaf2ff; }
.insight-foot { text-align: center; margin: 40rpx 0 10rpx; }
</style>
