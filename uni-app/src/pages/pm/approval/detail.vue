<template>
  <ApprovalDetailView mode="pm" :approval-id="id" />
</template>
<script>
import ApprovalDetailView from '../../../components/approval/ApprovalDetailView.vue';
import { applyMode } from '../../../components/approval/mode.js';
export default {
  components: { ApprovalDetailView },
  data() { return { id: '' }; },
  created() { applyMode('pm'); },
  onLoad(q) { this.id = q && q.id ? q.id : ''; }
};
</script>
