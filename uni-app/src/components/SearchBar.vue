<template>
  <view class="searchbar">
    <image class="sico" :src="searchIcon" />
    <input class="sin" :value="modelValue" :placeholder="placeholder" placeholder-class="ph" confirm-type="search" @input="$emit('update:modelValue', $event.detail.value)" @confirm="$emit('confirm')" />
    <view v-if="modelValue" class="clear" @tap="$emit('update:modelValue','')"><image class="cico" :src="closeIcon" /></view>
  </view>
</template>
<script>
import { icon } from '../utils/icons.js';
import { store } from '../store/index.js';
export default {
  name: 'SearchBar', props: { modelValue: String, placeholder: { type: String, default: '搜索项目、任务、审批' } }, emits: ['update:modelValue', 'confirm'],
  data() { return { searchIcon: icon('search', store.mode === 'lead' ? '#7f93b2' : '#8a99ad', 2, 32), closeIcon: icon('close', '#8a99ad', 2, 28) }; }
};
</script>
<style scoped>
.searchbar { height: 76rpx; border-radius: 18rpx; background: #fff; display: flex; align-items: center; gap: 12rpx; padding: 0 22rpx; border: 1rpx solid #e7eef8; }
.lead .searchbar { background: rgba(255,255,255,.06); border-color: rgba(120,170,240,.16); }
.sico { width: 32rpx; height: 32rpx; }
.sin { flex: 1; font-size: 25rpx; color: #1d2b45; }
.lead .sin { color: #eaf2ff; }
.ph { color: #9aa9bd; }
.clear { width: 44rpx; height: 44rpx; display: flex; align-items: center; justify-content: center; }
.cico { width: 24rpx; height: 24rpx; }
</style>
