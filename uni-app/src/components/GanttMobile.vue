<template>
  <view class="gantt" :class="store.mode">
    <view class="g-toolbar">
      <view class="seg">
        <view v-for="v in views" :key="v.key" class="item" :class="{ active: view === v.key }" @tap="setView(v.key)">{{ v.label }}</view>
      </view>
      <view class="tools">
        <view class="tool" @tap="zoom(-1)">－</view>
        <view class="tool" @tap="scrollToday">今天</view>
        <view class="tool" @tap="zoom(1)">＋</view>
        <view class="tool" :class="{ on: criticalOn }" @tap="toggleCritical">关键路径</view>
      </view>
    </view>
    <view class="g-meta row between">
      <text class="muted f12">{{ rangeLabel }} · {{ rows.length }} 项</text>
      <text class="muted f12">{{ doneCount }}/{{ taskCount }} 已完成</text>
    </view>
    <scroll-view
      class="g-scroll" scroll-x :scroll-left="scrollLeft" :show-scrollbar="false"
      @scroll="onScroll" @touchstart="onPinchStart" @touchmove="onPinchMove" @touchend="onPinchEnd">
      <view class="g-content" :style="{ width: totalW + 'px' }">
        <view class="g-head">
          <view class="g-head-label" :style="{ width: labelW + 'px' }">
            <text class="f12 fw6">任务 / 阶段</text>
          </view>
          <view class="g-head-track" :style="{ width: chartW + 'px' }">
            <view v-for="(m, i) in months" :key="i" class="g-month" :style="{ left: m.left + 'px', width: m.width + 'px' }">{{ m.label }}</view>
            <view v-for="(t, i) in ticks" :key="'t' + i" class="g-tick" :style="{ left: t.left + 'px' }">{{ t.label }}</view>
          </view>
        </view>
        <view class="g-today" v-if="todayX >= 0 && todayX <= chartW" :style="{ left: (labelW + todayX) + 'px', height: (rows.length * rowH) + 'px' }"></view>
        <view v-for="(r, idx) in rows" :key="r.id" class="g-row" :style="{ height: rowH + 'px' }">
          <view class="g-label" :class="r.kind" :style="{ width: labelW + 'px' }" @tap="onRowTap(r)">
            <view v-if="r.kind === 'phase'" class="row gap8 grow">
              <view class="chev" @tap.stop="togglePhase(r.id)"><image class="chev-ico" :src="r.collapsed ? chevRight : chevDown" /></view>
              <text class="lab-name ellipsis fw6">{{ r.name }}</text>
              <text class="lab-pct">{{ r.progress }}%</text>
            </view>
            <view v-else-if="r.kind === 'milestone'" class="row gap8 grow">
              <view class="ms-dot"></view>
              <text class="lab-name ellipsis">{{ r.name }}</text>
            </view>
            <view v-else class="row gap8 grow">
              <view class="task-dot" :style="{ background: statusColor(r.status) }"></view>
              <view class="grow" style="min-width:0">
                <text class="lab-name ellipsis">{{ r.name }}</text>
                <text class="lab-sub ellipsis">{{ r.owner || '未分配' }} · {{ r.status || '未开始' }}</text>
              </view>
            </view>
          </view>
          <view class="g-track" :style="{ width: chartW + 'px', height: rowH + 'px' }">
            <view class="g-grid" v-for="(t, i) in ticks" :key="'g' + i" :style="{ left: t.left + 'px' }"></view>
            <view v-if="r.kind === 'phase'" class="phase-bar" :style="phaseStyle(r)"></view>
            <view v-else-if="r.kind === 'milestone'" class="ms-node" :style="{ left: (xOf(r.date) - 9) + 'px', top: ((rowH - 18) / 2) + 'px' }" @tap="selectItem(r)"></view>
            <view v-else class="bar"
                  :class="{ critical: criticalSet.has(r.id), done: r.progress >= 100, dragging: drag && drag.id === r.id }"
                  :style="barStyle(r)"
                  @touchstart.stop="onBarTouchStart(r, $event)"
                  @touchmove.stop.prevent="onBarTouchMove($event)"
                  @touchend.stop="onBarTouchEnd()"
                  @click.stop="onBarClick(r)">
              <view class="bar-fill" :style="{ width: (drag && drag.id === r.id ? drag.progress ?? r.progress : r.progress) + '%' }"></view>
              <text v-if="barWidth(r) > 54" class="bar-text ellipsis">{{ r.progress }}%</text>
            </view>
            <view v-if="hasBaseline(r)" class="baseline" :style="baselineStyle(r)"></view>
          </view>
        </view>
        <view class="g-bottom-space"></view>
      </view>
    </scroll-view>
    <view class="g-tip">{{ editable ? '拖动任务条改期 · 点击任务查看/更新 · 双指缩放时间轴' : '点击任务查看详情 · 双指缩放时间轴' }}</view>

    <BottomSheet :visible="!!selected" :title="selected ? selected.name : ''" :subtitle="selected ? (selected.kind === 'milestone' ? '里程碑' : selected.kind === 'phase' ? '阶段汇总' : '项目任务') : ''" @close="selected = null">
      <view v-if="selected">
        <view class="detail-grid">
          <view class="dg"><text class="dl">负责人</text><text class="dv">{{ selected.owner || '—' }}</text></view>
          <view class="dg"><text class="dl">状态</text><view class="tag" :class="selected.status === '已完成' ? 'green' : selected.status === '进行中' ? 'blue' : 'gray'">{{ selected.status || '未开始' }}</view></view>
          <view class="dg"><text class="dl">开始</text><text class="dv">{{ selected.start || selected.date }}</text></view>
          <view class="dg"><text class="dl">结束</text><text class="dv">{{ selected.end || selected.date }}</text></view>
          <view class="dg"><text class="dl">工期</text><text class="dv">{{ durationOf(selected) }} 天</text></view>
          <view class="dg"><text class="dl">进度</text><text class="dv">{{ selected.progress || 0 }}%</text></view>
        </view>
        <view v-if="selected.deps && selected.deps.length" class="dep-row">
          <text class="dl">前置任务</text><text class="dv">{{ depNames(selected) }}</text>
        </view>
        <block v-if="selected.kind === 'task' && editable">
          <view class="sheet-sec-title">更新进度</view>
          <slider :value="Number(selected.progress) || 0" activeColor="#2F7FE0" backgroundColor="rgba(138,153,173,.18)" block-size="22" @change="onProgressChange" />
          <view class="quick-row">
            <view v-for="p in [0, 25, 50, 75, 100]" :key="p" class="qbtn" :class="{ on: Number(selected.progress) === p }" @tap="setProgress(p)">{{ p }}%</view>
          </view>
          <view class="sheet-sec-title">调整计划</view>
          <view class="date-row">
            <view class="date-col"><text class="dl">开始</text><view class="row gap8"><view class="date-btn" @tap="shiftDate('start', -1)">-1天</view><text class="date-v">{{ selected.start }}</text><view class="date-btn" @tap="shiftDate('start', 1)">+1天</view></view></view>
            <view class="date-col"><text class="dl">结束</text><view class="row gap8"><view class="date-btn" @tap="shiftDate('end', -1)">-1天</view><text class="date-v">{{ selected.end }}</text><view class="date-btn" @tap="shiftDate('end', 1)">+1天</view></view></view>
          </view>
          <view class="sheet-actions">
            <button class="btn" @tap="selected = null">取消</button>
            <button class="btn primary" @tap="saveSelected">保存并同步</button>
          </view>
        </block>
        <block v-else>
          <view class="sheet-actions">
            <button class="btn" @tap="selected = null">关闭</button>
            <button class="btn primary" @tap="goProject">查看项目详情</button>
          </view>
        </block>
      </view>
    </BottomSheet>
  </view>
</template>
<script>
import { store, updateTask, updateMilestone, saveDB, toast } from '../store/index.js';
import { addDays, daysBetween, today, statusColor, money } from '../utils/format.js';
import { criticalPath, taskDuration } from '../utils/critical.js';
import { icon } from '../utils/icons.js';
import BottomSheet from './BottomSheet.vue';

export default {
  name: 'GanttMobile',
  components: { BottomSheet },
  props: {
    project: { type: Object, required: true },
    editable: { type: Boolean, default: false },
    fullscreen: Boolean,
    initialView: { type: String, default: 'week' }
  },
  data() {
    return {
      store, statusColor, money,
      view: this.initialView, zoomFactor: 1,
      scrollLeft: 0, labelW: 0,
      rowH: 58,
      collapsed: {},
      selected: null,
      drag: null,
      criticalOn: false,
      pinch: null,
      chevRight: icon('right', store.mode === 'lead' ? '#8fa6c6' : '#8a99ad', 2, 26),
      chevDown: icon('chevron-down', store.mode === 'lead' ? '#8fa6c6' : '#8a99ad', 2, 26)
    };
  },
  computed: {
    views() { return [{ key: 'day', label: '日' }, { key: 'week', label: '周' }, { key: 'month', label: '月' }]; },
    pxPerDay() {
      const base = this.view === 'day' ? 26 : this.view === 'week' ? 12 : 6.2;
      return base * this.zoomFactor;
    },
    allItems() { return (this.project.tasks || []).concat((this.project.milestones || []).map(m => ({ ...m, type: 'milestone' }))); },
    range() {
      const ds = [];
      (this.project.tasks || []).forEach(t => { if (t.start) ds.push(new Date(t.start + 'T00:00:00')); if (t.end) ds.push(new Date(t.end + 'T00:00:00')); });
      (this.project.milestones || []).forEach(m => { if (m.date) ds.push(new Date(m.date + 'T00:00:00')); });
      (this.project.phases || []).forEach(p => { ds.push(new Date(p.start + 'T00:00:00')); ds.push(new Date(p.end + 'T00:00:00')); });
      const now = new Date();
      if (!ds.length) return { start: addDays(now, -7), end: addDays(now, 30) };
      const min = new Date(Math.min(...ds.map(d => d.getTime())));
      const max = new Date(Math.max(...ds.map(d => d.getTime())));
      return { start: addDays(min, -2), end: addDays(max, 4) };
    },
    totalDays() { return Math.max(14, daysBetween(this.range.start, this.range.end) + 1); },
    chartW() { return Math.round(this.totalDays * this.pxPerDay); },
    totalW() { return this.labelW + this.chartW; },
    rows() {
      const list = [];
      const tasks = this.project.tasks || []; const phases = (this.project.phases || []).slice().sort((a, b) => a.order - b.order);
      phases.forEach(ph => {
        const phTasks = tasks.filter(t => t.phaseId === ph.id);
        const done = phTasks.filter(t => t.status === '已完成').length;
        const progress = phTasks.length ? Math.round(phTasks.reduce((s, t) => s + (Number(t.progress) || 0), 0) / phTasks.length) : ph.progress || 0;
        list.push({ id: ph.id, kind: 'phase', name: ph.name, start: ph.start, end: ph.end, progress, collapsed: !!this.collapsed[ph.id], owner: '', status: '' });
        if (!this.collapsed[ph.id]) {
          phTasks.slice().sort((a, b) => String(a.start).localeCompare(String(b.start))).forEach(t => list.push({ ...t, kind: 'task' }));
          (this.project.milestones || []).filter(m => m.date >= ph.start && m.date <= ph.end).forEach(m => list.push({ id: m.id, kind: 'milestone', name: m.name, date: m.date, status: m.status, owner: m.owner, progress: m.status === '已完成' ? 100 : 0 }));
        }
      });
      const orphan = tasks.filter(t => !phases.some(ph => ph.id === t.phaseId));
      orphan.forEach(t => list.push({ ...t, kind: 'task' }));
      if (!phases.length) (this.project.milestones || []).forEach(m => list.push({ id: m.id, kind: 'milestone', name: m.name, date: m.date, status: m.status, owner: m.owner, progress: m.status === '已完成' ? 100 : 0 }));
      return list;
    },
    taskCount() { return (this.project.tasks || []).length; },
    doneCount() { return (this.project.tasks || []).filter(t => t.status === '已完成').length; },
    months() {
      const out = []; const start = new Date(this.range.start + 'T00:00:00'); const end = new Date(this.range.end + 'T00:00:00');
      let cur = new Date(start.getFullYear(), start.getMonth(), 1);
      while (cur <= end) {
        const next = new Date(cur.getFullYear(), cur.getMonth() + 1, 1);
        const from = Math.max(cur.getTime(), start.getTime()); const to = Math.min(next.getTime(), end.getTime());
        const left = daysBetween(this.range.start, new Date(from + 86400000 * 0.5).toISOString().slice(0, 10)) * this.pxPerDay;
        const width = Math.max(36, daysBetween(new Date(from).toISOString().slice(0, 10), new Date(to).toISOString().slice(0, 10)) * this.pxPerDay);
        out.push({ label: `${cur.getMonth() + 1}月`, left, width });
        cur = next;
      }
      return out;
    },
    ticks() {
      const out = []; const step = this.view === 'day' ? 2 : this.view === 'week' ? 7 : 15;
      for (let d = 0; d < this.totalDays; d += step) {
        const dt = addDays(this.range.start, d);
        out.push({ left: d * this.pxPerDay, label: String(dt).slice(5).replace('-', '/') });
      }
      return out;
    },
    todayX() { const t = today(); if (t < this.range.start || t > this.range.end) return -1; return daysBetween(this.range.start, t) * this.pxPerDay; },
    criticalSet() { return this.criticalOn ? criticalPath((this.project.tasks || []).map(t => ({ ...t, start: t.start, end: t.end }))) : new Set(); },
    rangeLabel() { return this.range.start + ' ~ ' + this.range.end; }
  },
  mounted() {
    const sys = uni.getSystemInfoSync();
    this.labelW = Math.round(sys.windowWidth * (this.fullscreen ? 0.34 : 0.32));
    this.rowH = this.fullscreen ? 62 : 58;
    // 项目跨度大时默认月视图，避免时间轴过宽
    try {
      const ds = [];
      (this.project.tasks || []).forEach(t => { if (t.start) ds.push(new Date(t.start + 'T00:00:00')); if (t.end) ds.push(new Date(t.end + 'T00:00:00')); });
      (this.project.phases || []).forEach(p => { ds.push(new Date(p.start + 'T00:00:00')); ds.push(new Date(p.end + 'T00:00:00')); });
      if (ds.length) { const span = Math.round((Math.max(...ds.map(d => d.getTime())) - Math.min(...ds.map(d => d.getTime()))) / 86400000); if (span > 150) this.view = 'month'; }
    } catch (e) {}
    // 默认折叠已完成阶段（任务全部完成），首屏聚焦当前/未来阶段，避免历史任务占屏
    try {
      const tasks = this.project.tasks || [];
      (this.project.phases || []).forEach(ph => {
        const phTasks = tasks.filter(t => t.phaseId === ph.id);
        if (phTasks.length && phTasks.every(t => t.status === '已完成')) this.collapsed[ph.id] = true;
      });
    } catch (e) {}
    setTimeout(() => this.scrollInitial(), 220);
  },
  methods: {
    xOf(d) { return Math.round(daysBetween(this.range.start, d) * this.pxPerDay); },
    durationOf(it) { return it.kind === 'milestone' ? 0 : Math.max(1, daysBetween(it.start, it.end) + 1); },
    barWidth(r) { return Math.max(14, (this.durationOf(r)) * this.pxPerDay); },
    barStyle(r) {
      const left = this.xOf(this.drag && this.drag.id === r.id ? this.drag.start : r.start);
      return { left: left + 'px', width: this.barWidth(r) + 'px', top: ((this.rowH - 24) / 2) + 'px' };
    },
    phaseStyle(r) {
      const left = this.xOf(r.start); const w = Math.max(24, (daysBetween(r.start, r.end) + 1) * this.pxPerDay);
      return { left: left + 'px', width: w + 'px', top: ((this.rowH - 16) / 2) + 'px' };
    },
    baselineStyle(r) {
      if (!r.baselineStart) return {};
      const left = this.xOf(r.baselineStart); const w = Math.max(10, (daysBetween(r.baselineStart, r.baselineEnd || r.end) + 1) * this.pxPerDay);
      return { left: left + 'px', width: w + 'px', top: ((this.rowH - 4) / 2 - 14) + 'px' };
    },
    hasBaseline(r) { return r.kind === 'task' && r.baselineStart && r.baselineEnd; },
    togglePhase(id) { this.$set ? this.$set(this.collapsed, id, !this.collapsed[id]) : (this.collapsed[id] = !this.collapsed[id]); },
    setView(v) { this.view = v; this.scrollToday(); },
    zoom(dir) { this.zoomFactor = Math.min(1.9, Math.max(0.62, this.zoomFactor + (dir > 0 ? 0.16 : -0.16))); },
    toggleCritical() { this.criticalOn = !this.criticalOn; if (this.criticalOn) toast('已高亮关键路径'); },
    scrollInitial() {
      // 首屏定位今天：项目历史任务可向左滑动查看，后续任务向右滑动
      const sys = uni.getSystemInfoSync();
      const x = Math.max(0, this.todayX);
      const target = Math.max(0, Math.round(x - sys.windowWidth * 0.42));
      this.scrollLeft = target;
      this.$nextTick(() => {
        try {
          const inner = this.$el && (this.$el.querySelector('.g-scroll .uni-scroll-view') || this.$el.querySelector('.uni-scroll-view'));
          if (inner) inner.scrollLeft = target;
        } catch (e) {}
      });
      // 同时把上方工具栏「今天」可随时回到今天
    },
    scrollToday() {
      const x = this.todayX >= 0 ? this.todayX : 0;
      const sys = uni.getSystemInfoSync();
      const target = Math.max(0, Math.round(this.labelW + x - sys.windowWidth * 0.52));
      this.scrollLeft = target;
      this.$nextTick(() => {
        try {
          const inner = this.$el && (this.$el.querySelector('.g-scroll .uni-scroll-view') || this.$el.querySelector('.uni-scroll-view'));
          if (inner) inner.scrollLeft = target;
        } catch (e) {}
      });
      setTimeout(() => {
        this.scrollLeft = target;
        try {
          const inner = this.$el && (this.$el.querySelector('.g-scroll .uni-scroll-view') || this.$el.querySelector('.uni-scroll-view'));
          if (inner && inner.scrollLeft !== target) inner.scrollLeft = target;
        } catch (e) {}
      }, 120);
    },
    onScroll(e) { this.scrollLeft = e.detail.scrollLeft; },
    onPinchStart(e) {
      if (e.touches && e.touches.length === 2) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        this.pinch = { dist: Math.abs(dx), factor: this.zoomFactor };
      }
    },
    onPinchMove(e) {
      if (this.pinch && e.touches && e.touches.length === 2) {
        const dx = e.touches[0].clientX - e.touches[1].clientX;
        const ratio = Math.abs(dx) / (this.pinch.dist || 1);
        this.zoomFactor = Math.min(1.9, Math.max(0.62, this.pinch.factor * ratio));
      }
    },
    onPinchEnd() { this.pinch = null; },
    onRowTap(r) { if (r.kind !== 'phase') this.selectItem(r); },
    onBarClick(r) { if (!this.drag || !this.drag.moved) this.selectItem(r); },
    onBarTouchStart(r, e) {
      if (!this.editable) return;
      const t = e.touches && e.touches[0]; if (!t) return;
      this.drag = { id: r.id, kind: r.kind, startX: t.clientX, origStart: r.start, origEnd: r.end, start: r.start, end: r.end, moved: false };
      this.__dragRow = r;
    },
    onBarTouchMove(e) {
      if (!this.drag) return;
      const t = e.touches && e.touches[0]; if (!t) return;
      const dx = t.clientX - this.drag.startX;
      if (Math.abs(dx) > 6) this.drag.moved = true;
      const delta = Math.round(dx / this.pxPerDay);
      if (!delta && !this.drag.moved) return;
      this.drag.start = addDays(this.drag.origStart, delta);
      this.drag.end = addDays(this.drag.origEnd, delta);
    },
    onBarTouchEnd() {
      if (!this.drag) return;
      const d = this.drag; const moved = d.moved;
      if (moved && this.editable && d.start !== d.origStart) {
        if (d.kind === 'milestone') updateMilestone(this.project.id, d.id, { date: d.start });
        else updateTask(this.project.id, d.id, { start: d.start, end: d.end });
        toast(`已调整「${(this.__dragRow || {}).name || ''}」计划`);
        this.$emit('changed');
      }
      setTimeout(() => { this.drag = null; this.__dragRow = null; }, 60);
    },
    selectItem(r) {
      this.selected = JSON.parse(JSON.stringify(r));
      this.selected.progress = Number(this.selected.progress) || (this.selected.status === '已完成' ? 100 : 0);
    },
    depNames(it) {
      const map = new Map((this.project.tasks || []).map(t => [t.id, t.name]));
      return (it.deps || []).map(d => map.get(typeof d === 'string' ? d : d.id)).filter(Boolean).join('、') || '—';
    },
    onProgressChange(e) { this.selected.progress = e.detail.value; this.selected.status = e.detail.value >= 100 ? '已完成' : (e.detail.value > 0 ? '进行中' : '未开始'); },
    setProgress(p) { this.selected.progress = p; this.selected.status = p >= 100 ? '已完成' : p > 0 ? '进行中' : '未开始'; },
    shiftDate(field, delta) {
      if (this.selected.kind === 'milestone') { this.selected.date = addDays(this.selected.date, delta); return; }
      this.selected[field] = addDays(this.selected[field], delta);
      if (this.selected.end < this.selected.start) this.selected.end = this.selected.start;
    },
    saveSelected() {
      const s = this.selected; if (!s) return;
      if (s.kind === 'milestone') {
        updateMilestone(this.project.id, s.id, { date: s.date, status: s.progress >= 100 ? '已完成' : s.status || '未开始' });
      } else if (s.kind === 'task') {
        updateTask(this.project.id, s.id, { progress: s.progress, status: s.status, start: s.start, end: s.end });
      }
      toast('已同步项目计划');
      this.selected = null;
      this.$emit('changed');
    },
    goProject() {
      this.selected = null;
      const lead = store.mode === 'lead';
      uni.navigateTo({ url: (lead ? '/pages/lead/project/detail' : '/pages/pm/project/detail') + '?id=' + this.project.id });
    }
  }
};
</script>
<style scoped>
.gantt { width: 100%; }
.g-toolbar { display: flex; align-items: center; gap: 14rpx; }
.g-toolbar .seg { width: 260rpx; flex: none; }
.tools { display: flex; gap: 8rpx; margin-left: auto; }
.tool { height: 56rpx; min-width: 56rpx; padding: 0 14rpx; border-radius: 12rpx; background: rgba(138,153,173,.1); display: flex; align-items: center; justify-content: center; font-size: 21rpx; color: #5c6b81; }
.lead .tool { background: rgba(255,255,255,.06); color: #a9bdd9; }
.tool.on { background: rgba(228,85,95,.14); color: #d9414d; }
.g-meta { margin: 14rpx 2rpx 10rpx; }
.g-scroll { width: 100%; }
.g-content { position: relative; }
.g-head { display: flex; align-items: stretch; height: 64rpx; background: rgba(138,153,173,.06); border-radius: 10rpx 10rpx 0 0; }
.lead .g-head { background: rgba(120,170,240,.08); }
.g-head-label { flex: none; display: flex; align-items: center; padding: 0 12rpx; position: sticky; left: 0; z-index: 6; background: #eef3f9; border-radius: 10rpx 0 0 0; }
.lead .g-head-label { background: #122a48; color: #b9cde8; }
.g-head-track { position: relative; flex: none; overflow: hidden; }
.g-month { position: absolute; top: 0; height: 34rpx; line-height: 34rpx; font-size: 19rpx; color: #5c6b81; padding-left: 8rpx; border-left: 1rpx solid rgba(138,153,173,.16); white-space: nowrap; }
.lead .g-month { color: #9fb4d4; }
.g-tick { position: absolute; bottom: 2rpx; font-size: 17rpx; color: #9aa9bd; transform: translateX(-40%); }
.g-row { display: flex; border-bottom: 1rpx solid #f1f5fa; }
.lead .g-row { border-bottom-color: rgba(120,170,240,.09); }
.g-label { flex: none; display: flex; align-items: center; padding: 0 10rpx; position: sticky; left: 0; z-index: 5; background: #fff; border-right: 1rpx solid #eef3f9; overflow: hidden; }
.lead .g-label { background: #0e2038; border-right-color: rgba(120,170,240,.12); }
.g-label.phase { background: #f8fbff; }
.lead .g-label.phase { background: #112744; }
.g-label.milestone { background: #fff; }
.lead .g-label.milestone { background: #0e2038; }
.lab-name { font-size: 21rpx; color: #1d2b45; line-height: 1.25; white-space: normal; display: -webkit-box; -webkit-line-clamp: 1; -webkit-box-orient: vertical; }
.lead .lab-name { color: #dce9fb; }
.lab-sub { font-size: 16rpx; color: #8a99ad; margin-top: 1rpx; }
.lab-pct { font-size: 18rpx; color: #8a99ad; margin-left: auto; }
.chev { width: 34rpx; height: 34rpx; display: flex; align-items: center; justify-content: center; flex: none; }
.chev-ico { width: 24rpx; height: 24rpx; }
.task-dot { width: 12rpx; height: 12rpx; border-radius: 50%; flex: none; margin-top: 2rpx; }
.ms-dot { width: 14rpx; height: 14rpx; background: #e4555f; transform: rotate(45deg); border-radius: 3rpx; flex: none; }
.g-track { position: relative; flex: none; overflow: hidden; }
.g-grid { position: absolute; top: 0; bottom: 0; width: 1rpx; background: rgba(138,153,173,.1); }
.g-today { position: absolute; top: 64rpx; width: 3rpx; background: #e4555f; z-index: 3; opacity: .8; }
.phase-bar { position: absolute; height: 16rpx; border-radius: 6rpx; background: repeating-linear-gradient(45deg, rgba(122,111,240,.5), rgba(122,111,240,.5) 5rpx, rgba(122,111,240,.28) 5rpx, rgba(122,111,240,.28) 10rpx); }
.ms-node { position: absolute; width: 18rpx; height: 18rpx; background: #e4555f; transform: rotate(45deg); border-radius: 3rpx; border: 2rpx solid #fff; box-shadow: 0 0 0 1rpx #e4555f; z-index: 4; }
.bar { position: absolute; height: 24rpx; border-radius: 7rpx; background: rgba(47,127,224,.16); border: 1rpx solid rgba(47,127,224,.45); overflow: hidden; z-index: 4; }
.lead .bar { background: rgba(79,163,255,.16); border-color: rgba(79,163,255,.45); }
.bar .bar-fill { position: absolute; left: 0; top: 0; bottom: 0; background: linear-gradient(90deg, #2f7fe0, #58a6f5); }
.lead .bar .bar-fill { background: linear-gradient(90deg, #2f6fe0, #63a9ff); }
.bar.done .bar-fill { background: linear-gradient(90deg, #22b573, #4ddc9f); }
.bar.critical { border-color: #e4555f; box-shadow: 0 0 0 1rpx rgba(228,85,95,.3); }
.bar.critical .bar-fill { background: linear-gradient(90deg, #e4555f, #ff8b94); }
.bar-text { position: relative; z-index: 2; display: block; text-align: center; font-size: 16rpx; line-height: 24rpx; color: #fff; }
.baseline { position: absolute; height: 4rpx; border-radius: 2rpx; background: rgba(138,153,173,.45); z-index: 2; }
.g-tip { font-size: 19rpx; color: #9aa9bd; text-align: center; padding: 14rpx 0 4rpx; }
.lead .g-tip { color: #6f86a8; }
.g-bottom-space { height: 10rpx; }
/* 详情弹层 */
.detail-grid { display: flex; flex-wrap: wrap; gap: 18rpx 0; background: rgba(138,153,173,.07); border-radius: 16rpx; padding: 22rpx; }
.dg { width: 50%; display: flex; flex-direction: column; gap: 6rpx; }
.dl { font-size: 20rpx; color: #8a99ad; }
.lead .dl { color: #7f93b2; }
.dv { font-size: 25rpx; font-weight: 600; }
.dep-row { display: flex; align-items: center; gap: 14rpx; margin-top: 16rpx; }
.sheet-sec-title { font-size: 24rpx; font-weight: 700; margin: 24rpx 0 10rpx; }
.quick-row { display: flex; gap: 12rpx; margin-top: 10rpx; }
.qbtn { flex: 1; height: 54rpx; border-radius: 10rpx; background: rgba(138,153,173,.1); display: flex; align-items: center; justify-content: center; font-size: 21rpx; color: #5c6b81; }
.lead .qbtn { background: rgba(255,255,255,.06); color: #a9bdd9; }
.qbtn.on { background: #2f7fe0; color: #fff; }
.date-row { display: flex; flex-direction: column; gap: 16rpx; }
.date-col { display: flex; align-items: center; justify-content: space-between; }
.date-btn { height: 48rpx; padding: 0 14rpx; border-radius: 10rpx; background: rgba(47,127,224,.1); color: #2f7fe0; font-size: 20rpx; display: flex; align-items: center; }
.lead .date-btn { background: rgba(79,163,255,.14); color: #7db8ff; }
.date-v { font-size: 23rpx; font-weight: 600; min-width: 150rpx; text-align: center; }
.sheet-actions { display: flex; gap: 16rpx; margin-top: 26rpx; }
.sheet-actions .btn { flex: 1; }
</style>
