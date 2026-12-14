<template><view class="tag" :class="cls">{{ status }}</view></template>
<script>
import { statusColor } from '../utils/format.js';
export default {
  name: 'StatusTag', props: { status: String },
  computed: {
    cls() {
      const s = this.status || '';
      if (/健康|完成|通过|已结项|已到账|已开票|已验真|已审核|已用印/.test(s)) return 'green';
      if (/风险|驳回|延期|超期|未完成|已终止|不合格/.test(s)) return 'red';
      if (/关注|审批中|待|进行中|跟进|处理中|结算中|筹备/.test(s)) return 'orange';
      return 'gray';
    }
  }
};
</script>
