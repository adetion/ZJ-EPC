<template>
  <view class="empty"><slot></slot><text v-if="text">{{ text }}</text></view>
</template>
<script>export default { name: 'EmptyState', props: { text: { type: String, default: '暂无数据' } } };</script>
