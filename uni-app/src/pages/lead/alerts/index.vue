<template>
  <view class="app-page lead alerts-page">
    <AppHeader title="风险预警中心" subtitle="风险 · 问题 · 超期 · 回款 · 审批" :show-bell="true" :bell-count="unread" />
    <view class="page-pad alerts-body">
      <!-- 等级统计 -->
      <view class="alert-stats">
        <view class="astat high" :class="{ active: level === '高' }" @tap="toggleLevel('高')">
          <text class="as-num money">{{ center.counts.high }}</text>
          <text class="as-label">高风险</text>
        </view>
        <view class="astat mid" :class="{ active: level === '中' }" @tap="toggleLevel('中')">
          <text class="as-num money">{{ center.counts.mid }}</text>
          <text class="as-label">中风险</text>
        </view>
        <view class="astat low" :class="{ active: level === '低' }" @tap="toggleLevel('低')">
          <text class="as-num money">{{ center.counts.low }}</text>
          <text class="as-label">低风险</text>
        </view>
        <view class="astat all" :class="{ active: level === '' }" @tap="level = ''">
          <text class="as-num money">{{ center.counts.total }}</text>
          <text class="as-label">全部预警</text>
        </view>
      </view>
      <view v-if="level" class="level-tip row between" @tap="level = ''">
        <text class="f12 muted">已筛选「{{ level }}风险」预警 {{ filtered.length }} 条</text>
        <text class="f12 clear-tip">清除筛选</text>
      </view>

      <!-- 类型筛选 -->
      <view class="chips alert-chips">
        <view v-for="c in center.chips" :key="c.key" class="chip" :class="{ active: filterType === c.key }" @tap="filterType = c.key">
          {{ c.label }}<text class="chip-cnt">{{ c.count }}</text>
        </view>
      </view>

      <!-- 预警列表 -->
      <view class="alert-list">
        <view
          v-for="a in filtered" :key="a.id"
          class="alert-card" :class="'lv-' + levelKey(a.level)" @tap="openDetail(a)">
          <view class="ac-top row between gap12">
            <view class="row gap12 grow">
              <view class="lv-dot" :style="{ background: levelColor(a.level) }"></view>
              <text class="ac-title ellipsis">{{ a.title }}</text>
            </view>
            <text class="lv-text" :style="{ color: levelColor(a.level) }">{{ a.level }}风险</text>
          </view>
          <view class="ac-desc muted f12 ellipsis2 mt8">{{ a.desc }}</view>
          <view class="ac-meta row between mt12">
            <text class="muted f12 ellipsis">{{ a.projectName }}</text>
            <text class="muted f12">{{ a.owner }} · {{ date(a.date) }}</text>
          </view>
          <view class="ac-foot row between mt12">
            <text class="tag gray">{{ a.type }}</text>
            <view class="row gap8">
              <StatusTag :status="a.status" />
              <text class="f12 detail-link">查看详情 ›</text>
            </view>
          </view>
        </view>
        <EmptyState v-if="!filtered.length" text="当前筛选条件下暂无风险预警" />
      </view>

      <view class="alerts-foot muted f12">共 {{ filtered.length }} 条预警 · 数据来自项目风险 / 问题 / 任务 / 回款 / 审批实时聚合</view>
    </view>

    <!-- 预警详情 BottomSheet -->
    <BottomSheet :visible="sheet" :title="active.title || ''" :subtitle="(active.type || '') + ' · ' + (active.projectName || '')" @close="sheet = false">
      <view v-if="active.title" class="sheet-body">
        <view class="detail-rows">
          <view class="d-row"><text class="d-label">预警等级</text><text class="lv-text" :style="{ color: levelColor(active.level) }">{{ active.level }}风险</text></view>
          <view class="d-row"><text class="d-label">预警类型</text><text class="d-val">{{ active.type }}</text></view>
          <view class="d-row"><text class="d-label">所属项目</text><text class="d-val ellipsis">{{ active.projectName || '--' }}</text></view>
          <view class="d-row"><text class="d-label">责任人</text><text class="d-val">{{ active.owner || '--' }}</text></view>
          <view class="d-row"><text class="d-label">发生日期</text><text class="d-val">{{ date(active.date) }}</text></view>
          <view class="d-row"><text class="d-label">当前状态</text><StatusTag :status="active.status" /></view>
        </view>
        <view class="d-desc">
          <view class="d-title">预警说明</view>
          <view class="muted f13">{{ active.desc }}；建议项目组评估影响并制定应对措施，必要时发起审批流程。</view>
        </view>
        <view class="sheet-actions">
          <button class="btn primary block" @tap="viewProject">查看项目</button>
          <view class="row gap16 mt16">
            <button class="btn grow" @tap="notifyTeam">通知项目组</button>
            <button class="btn grow" @tap="goApproval">转到审批</button>
          </view>
        </view>
        <view class="safe-bottom"></view>
      </view>
    </BottomSheet>

    <TabBar active="alerts" />
  </view>
</template>

<script>
import AppHeader from '../../../components/AppHeader.vue';
import BottomSheet from '../../../components/BottomSheet.vue';
import StatusTag from '../../../components/StatusTag.vue';
import EmptyState from '../../../components/EmptyState.vue';
import TabBar from '../../../components/TabBar.vue';
import { store, saveDB, me, unreadCount, toast } from '../../../store/index.js';
import { date, today } from '../../../utils/format.js';
import { alertCenter, filterAlerts, levelColor } from '../../../utils/insight.js';

export default {
  components: { AppHeader, BottomSheet, StatusTag, EmptyState, TabBar },
  data() {
    return {
      filterType: '全部',
      level: '',
      sheet: false,
      active: {}
    };
  },
  computed: {
    center() { return alertCenter(); },
    unread() { return unreadCount(); },
    filtered() {
      return filterAlerts(this.center.list, this.filterType, this.level);
    }
  },
  methods: {
    date,
    levelColor,
    levelKey(level) { return level === '高' ? 'high' : level === '中' ? 'mid' : 'low'; },
    toggleLevel(level) { this.level = this.level === level ? '' : level; },
    openDetail(a) { this.active = a; this.sheet = true; },
    viewProject() {
      const a = this.active;
      this.sheet = false;
      if (!a.projectId) { toast('该预警未关联项目'); return; }
      uni.navigateTo({ url: '/pages/lead/project/detail?id=' + a.projectId, fail: () => uni.reLaunch({ url: '/pages/lead/projects/index' }) });
    },
    notifyTeam() {
      const a = this.active;
      store.db.notices = store.db.notices || [];
      store.db.notices.unshift({
        id: 'N' + Date.now(), type: '预警',
        title: '风险预警通知：' + a.title,
        detail: `${a.projectName || '项目'} · ${a.level}风险 · 请项目组及时评估并反馈处置计划。`,
        link: a.projectId ? '/pages/lead/project/detail?id=' + a.projectId : '/pages/lead/alerts/index',
        to: a.owner || me(), time: today(), read: false
      });
      saveDB();
      this.sheet = false;
      toast('已通知项目组：' + (a.owner || '项目负责人'));
    },
    goApproval() {
      const a = this.active;
      this.sheet = false;
      if (a.approvalId) {
        uni.navigateTo({ url: '/pages/lead/approval/detail?id=' + a.approvalId, fail: () => uni.reLaunch({ url: '/pages/lead/approvals/index' }) });
      } else {
        toast('已跳转审批中心，请发起风险处置审批');
        setTimeout(() => uni.navigateTo({ url: '/pages/lead/approvals/index', fail: () => uni.reLaunch({ url: '/pages/lead/approvals/index' }) }), 500);
      }
    }
  }
};
</script>

<style scoped>
.alerts-page { padding-bottom: calc(150rpx + env(safe-area-inset-bottom)); }
.alerts-body { padding-top: 6rpx; }

/* 等级统计 */
.alert-stats { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12rpx; margin-bottom: 20rpx; }
.astat {
  border-radius: 20rpx; padding: 20rpx 10rpx; text-align: center;
  background: rgba(255, 255, 255, .05); border: 1rpx solid rgba(120, 170, 240, .14);
  display: flex; flex-direction: column; align-items: center; gap: 4rpx;
}
.astat .as-num { font-size: 40rpx; font-weight: 700; line-height: 1.1; }
.astat .as-label { font-size: 20rpx; color: #8fa6c6; }
.astat.high .as-num { color: #ff8b94; }
.astat.mid .as-num { color: #f5c86b; }
.astat.low .as-num { color: #7db8ff; }
.astat.all .as-num { color: #eaf2ff; }
.astat.high { background: rgba(255, 120, 130, .09); border-color: rgba(255, 120, 130, .22); }
.astat.mid { background: rgba(245, 200, 107, .08); border-color: rgba(245, 200, 107, .2); }
.astat.low { background: rgba(79, 163, 255, .09); border-color: rgba(79, 163, 255, .22); }
.astat.active { box-shadow: inset 0 0 0 2rpx rgba(255, 255, 255, .32); }
.astat.active .as-label { color: #eaf2ff; }

.level-tip { padding: 6rpx 4rpx 14rpx; }
.clear-tip { color: #7db8ff; }

.alert-chips { flex-wrap: wrap; white-space: normal; overflow: visible; gap: 12rpx; margin-bottom: 20rpx; }
.alert-chips .chip { gap: 8rpx; height: 52rpx; padding: 0 18rpx; }
.chip-cnt { font-size: 19rpx; color: #7f93b2; margin-left: 6rpx; }
.chip.active .chip-cnt { color: rgba(255, 255, 255, .85); }

/* 预警卡片 */
.alert-list { display: flex; flex-direction: column; gap: 18rpx; }
.alert-card {
  background: linear-gradient(160deg, rgba(19, 42, 74, .96), rgba(11, 26, 48, .96));
  border: 1rpx solid rgba(90, 150, 230, .16); border-radius: 22rpx;
  padding: 24rpx 26rpx; position: relative; overflow: hidden;
}
.alert-card::before { content: ''; position: absolute; left: 0; top: 0; bottom: 0; width: 6rpx; }
.alert-card.lv-high::before { background: linear-gradient(180deg, #ff8b94, #e4555f); }
.alert-card.lv-mid::before { background: linear-gradient(180deg, #f5c86b, #e8a93c); }
.alert-card.lv-low::before { background: linear-gradient(180deg, #7db8ff, #4fa3ff); }
.lv-dot { width: 14rpx; height: 14rpx; border-radius: 50%; flex: none; }
.ac-title { font-size: 28rpx; font-weight: 600; color: #eaf2ff; max-width: 100%; }
.lv-text { font-size: 22rpx; font-weight: 600; flex: none; }
.ac-desc { line-height: 1.55; }
.ac-meta { gap: 16rpx; }
.ac-foot { padding-top: 14rpx; border-top: 1rpx dashed rgba(120, 170, 240, .14); }
.detail-link { color: #7db8ff; }
.alerts-foot { text-align: center; margin: 34rpx 0 6rpx; }

/* 详情弹层 */
.detail-rows { border-top: 1rpx solid rgba(120, 170, 240, .14); }
.d-row { display: flex; align-items: center; justify-content: space-between; gap: 20rpx; padding: 20rpx 0; border-bottom: 1rpx solid rgba(120, 170, 240, .1); }
.d-label { font-size: 23rpx; color: #7f93b2; flex: none; }
.d-val { font-size: 25rpx; color: #eaf2ff; text-align: right; }
.d-desc { margin-top: 22rpx; background: rgba(120, 170, 240, .08); border-radius: 16rpx; padding: 20rpx 22rpx; }
.d-title { font-size: 24rpx; font-weight: 600; color: #cfe2ff; margin-bottom: 8rpx; }
.sheet-actions { margin-top: 28rpx; }
</style>
