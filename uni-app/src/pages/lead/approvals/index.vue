<template>
  <ApprovalListView mode="lead" title="审批中心" subtitle="领导决策 · 审批与批示" />
</template>
<script>
import ApprovalListView from '../../../components/approval/ApprovalListView.vue';
import { applyMode } from '../../../components/approval/mode.js';
export default {
  components: { ApprovalListView },
  created() { applyMode('lead'); }
};
</script>
