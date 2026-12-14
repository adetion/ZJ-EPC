<template>
  <BottomSheet :visible="visible" :title="title" :subtitle="subtitle" @close="$emit('close')">
    <view class="op-sheet" :class="mode">
      <view class="chips">
        <view v-for="(p, i) in phrases" :key="i" class="chip" :class="{ active: text === p }" @tap="usePhrase(p)">{{ p }}</view>
      </view>
      <textarea class="op-textarea" :value="text" :maxlength="200" placeholder="请输入审批意见 / 批示内容（选填）" placeholder-class="ph" @input="text = $event.detail.value" />
      <view class="row between op-foot">
        <text class="muted f12">{{ text.length }}/200</text>
        <view class="row gap12">
          <view class="btn ghost sm" @tap="$emit('close')">取消</view>
          <view class="btn primary sm" @tap="save">保存意见</view>
        </view>
      </view>
    </view>
  </BottomSheet>
</template>
<script>
import { store } from '../../store/index.js';
import BottomSheet from '../BottomSheet.vue';
export default {
  name: 'OpinionSheet',
  components: { BottomSheet },
  props: {
    visible: Boolean,
    value: { type: String, default: '' },
    mode: { type: String, default: 'lead' },
    title: { type: String, default: '填写审批意见' },
    subtitle: { type: String, default: '' }
  },
  emits: ['close', 'save'],
  data() { return { text: this.value || '', store }; },
  computed: {
    phrases() {
      return this.mode === 'lead'
        ? ['同意，请按计划推进', '情况属实，同意', '请补充材料后再报', '请分管领导阅办', '按合同约定执行']
        : ['同意，请继续办理', '情况属实，同意', '已核实，同意', '请补充材料后重新提交', '预算内，同意执行'];
    }
  },
  watch: {
    visible(v) { if (v) this.text = this.value || ''; }
  },
  methods: {
    usePhrase(p) { this.text = this.text === p ? p : p; },
    save() { this.$emit('save', this.text.trim()); this.$emit('update:value', this.text.trim()); }
  }
};
</script>
<style scoped>
.op-sheet { padding-top: 4rpx; }
.op-textarea { margin-top: 20rpx; width: 100%; min-height: 200rpx; padding: 22rpx; border-radius: 16rpx; background: #f6f9fe; border: 1rpx solid #e6eef9; font-size: 25rpx; line-height: 1.6; color: #1d2b45; }
.lead .op-textarea { background: rgba(120, 170, 240, .07); border-color: rgba(120, 170, 240, .16); color: #eaf2ff; }
.ph { color: #9aa9bd; }
.op-foot { margin-top: 22rpx; align-items: center; }
</style>
