<template>
  <view class="tabbar">
    <view v-for="t in tabs" :key="t.key" class="tab" :class="{ active: active === t.key }" @tap="go(t)">
      <image class="ico" :src="t.iconUrl" />
      <text>{{ t.label }}</text>
      <view v-if="t.badge" class="dot">{{ t.badge > 99 ? '99+' : t.badge }}</view>
    </view>
  </view>
</template>
<script>
import { store, unreadCount, approvals, allMyTasks } from '../store/index.js';
import { icon } from '../utils/icons.js';
export default {
  name: 'TabBar',
  props: { active: String },
  data() { return { store }; },
  computed: {
    tabs() {
      const lead = store.mode === 'lead';
      const color = lead ? '#6f86a8' : '#8a99ad';
      const activeColor = lead ? '#5ea8ff' : '#2f7fe0';
      const badgeOf = { approvals: this.badgeMap.approvals, tasks: this.badgeMap.tasks, alerts: this.badgeMap.alerts };
      const mk = (key, label, ic) => ({ key, label, badge: badgeOf[key], iconUrl: icon(ic, key === this.active ? activeColor : color, 1.9) });
      if (lead) {
        return [mk('home', '驾驶舱', 'home'), mk('projects', '项目', 'folder'), mk('approvals', '审批', 'check'), mk('alerts', '预警', 'alert'), mk('me', '我的', 'user')];
      }
      return [mk('home', '工作台', 'home'), mk('projects', '项目', 'folder'), mk('tasks', '任务', 'tasks'), mk('approvals', '审批', 'check'), mk('me', '我的', 'user')];
    },
    badgeMap() {
      const lead = store.mode === 'lead';
      const pending = approvals('pending').length;
      const my = allMyTasks().filter(t => t.status !== '已完成').length;
      const alerts = (store.db.projectRisks || []).filter(r => r.status !== '已关闭' && r.status !== '已缓解').length;
      return { approvals: pending, tasks: my, alerts };
    }
  },
  methods: {
    go(t) {
      const map = {
        home: store.mode === 'lead' ? '/pages/lead/home/index' : '/pages/pm/home/index',
        projects: store.mode === 'lead' ? '/pages/lead/projects/index' : '/pages/pm/projects/index',
        approvals: store.mode === 'lead' ? '/pages/lead/approvals/index' : '/pages/pm/approvals/index',
        alerts: '/pages/lead/alerts/index',
        tasks: '/pages/pm/tasks/index',
        me: store.mode === 'lead' ? '/pages/lead/me/index' : '/pages/pm/me/index'
      };
      if (t.key === this.active) return;
      uni.reLaunch({ url: map[t.key] });
    }
  }
};
</script>
<style scoped>
.ico { width: 40rpx; height: 40rpx; }
</style>
