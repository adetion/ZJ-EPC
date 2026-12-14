<template>
  <ApprovalListView mode="pm" title="项目审批" subtitle="项目管理中心 · 审批协同" />
</template>
<script>
import ApprovalListView from '../../../components/approval/ApprovalListView.vue';
import { applyMode } from '../../../components/approval/mode.js';
export default {
  components: { ApprovalListView },
  created() { applyMode('pm'); }
};
</script>
