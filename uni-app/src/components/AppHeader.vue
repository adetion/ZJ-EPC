<template>
  <view class="navbar" :class="{ onlight: mode === 'pm' }">
    <view v-if="back" class="back" @tap="goBack"><image class="bk-ico" :src="icon('back', mode === 'lead' ? '#cfe2ff' : '#33415c', 2.2)" /></view>
    <view class="grow">
      <view class="title ellipsis">{{ title }}</view>
      <view v-if="subtitle" class="sub ellipsis">{{ subtitle }}</view>
    </view>
    <view class="actions">
      <slot name="actions">
        <view v-if="showBell" class="icon-btn" @tap="openNotice">
          <image class="bell" :src="icon('bell', mode === 'lead' ? '#cfe2ff' : '#33415c', 2)" />
          <view v-if="bellCount" class="badge-dot">{{ bellCount > 99 ? '99+' : bellCount }}</view>
        </view>
        <view v-if="rightText" class="right-text" @tap="$emit('right')">{{ rightText }}</view>
      </slot>
    </view>
  </view>
</template>
<script>
import { icon } from '../utils/icons.js';
import { store, unreadCount } from '../store/index.js';
export default {
  name: 'AppHeader',
  props: {
    title: String, subtitle: String, back: Boolean, showBell: { type: Boolean, default: false }, bellCount: { type: Number, default: 0 }, rightText: { type: String, default: '' }
  },
  data() { return { mode: store.mode, icon }; },
  computed: { unread() { return unreadCount(); } },
  methods: {
    goBack() { const pages = getCurrentPages(); if (pages.length > 1) uni.navigateBack(); else uni.reLaunch({ url: store.mode === 'lead' ? '/pages/lead/home/index' : '/pages/pm/home/index' }); },
    openNotice() { uni.navigateTo({ url: store.mode === 'lead' ? '/pages/lead/me/index?tab=notice' : '/pages/pm/messages/index' }); }
  }
};
</script>
<style scoped>
.bk-ico { width: 34rpx; height: 34rpx; }
.bell { width: 34rpx; height: 34rpx; }
.right-text { font-size: 24rpx; color: #8a99ad; }
.lead .right-text { color: #8fa6c6; }
</style>
