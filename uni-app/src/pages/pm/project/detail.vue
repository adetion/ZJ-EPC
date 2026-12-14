<template>
  <view class="app-page proj-detail" :class="mode">
    <AppHeader title="项目工作台" :subtitle="p ? p.code : '项目详情'" back :showBell="true" :bellCount="unread">
      <template #actions>
        <view class="hd-ic" @tap="toggleFavorite">
          <image class="hd-img" :src="favIcon" />
        </view>
        <view class="hd-ic" @tap="moreSheet = true">
          <image class="hd-img" :src="moreIcon" />
        </view>
      </template>
    </AppHeader>

    <view v-if="!p" class="page-pad mt24">
      <EmptyState text="项目不存在或已删除" />
    </view>

    <block v-else>
      <!-- ================= Hero ================= -->
      <view class="page-pad">
        <view class="hero">
          <view class="hero-glow"></view>
          <view class="hero-top row between">
            <view class="grow">
              <view class="hero-name ellipsis2">{{ p.name }}</view>
              <view class="hero-code">{{ p.code }}</view>
            </view>
            <view class="ring" :style="ringStyle">
              <view class="ring-in">
                <text class="ring-v money">{{ p.progress }}</text>
                <text class="ring-u">%</text>
              </view>
            </view>
          </view>
          <view class="hero-tags row gap8">
            <view class="htag">{{ p.stage }}</view>
            <view class="htag">{{ p.status }}</view>
            <view class="htag" :class="healthClass">{{ healthText }}</view>
            <view class="htag" v-if="p.favorite">已收藏</view>
          </view>
          <view class="hero-rows">
            <view class="hero-row">
              <text class="hr-l">项目经理</text>
              <view class="row gap8">
                <view class="mini-avatar">{{ (p.manager || '—').slice(-2) }}</view>
                <text class="hr-v">{{ p.manager }}</text>
              </view>
            </view>
            <view class="hero-row">
              <text class="hr-l">客户单位</text>
              <text class="hr-v ellipsis">{{ p.customer }}</text>
            </view>
            <view class="hero-row">
              <text class="hr-l">计划周期</text>
              <text class="hr-v">{{ p.start }} ~ {{ p.end }}</text>
            </view>
          </view>
          <view class="hero-bar"><view class="hero-fill" :style="{ width: (p.progress || 0) + '%' }"></view></view>
          <view class="row between mt8">
            <text class="hero-sub">整体进度 {{ p.progress || 0 }}%</text>
            <text class="hero-sub">任务 {{ stats.taskDone }}/{{ stats.taskTotal }} 已完成</text>
          </view>
        </view>
      </view>

      <!-- ================= 经营 KPI 横滑 ================= -->
      <scroll-view scroll-x class="kpi-scroll" :show-scrollbar="false">
        <view class="kpi-row">
          <view class="kpi-card primary">
            <text class="kl">合同额</text>
            <view class="kv-row"><text class="kv money">{{ money(stats.amount) }}</text></view>
            <text class="ks">销售合同 {{ stats.contractCount }} 份</text>
          </view>
          <view class="kpi-card">
            <text class="kl">已回款 / 回款率</text>
            <view class="kv-row"><text class="kv money">{{ money(stats.received) }}</text><text class="krate">{{ stats.receivedRate.toFixed(1) }}%</text></view>
            <view class="kbar"><view class="kbar-fill green" :style="{ width: Math.min(100, stats.receivedRate) + '%' }"></view></view>
          </view>
          <view class="kpi-card">
            <text class="kl">已开票</text>
            <view class="kv-row"><text class="kv money">{{ money(stats.invoiced) }}</text></view>
            <text class="ks">开票率 {{ stats.invoicedRate.toFixed(1) }}%</text>
          </view>
          <view class="kpi-card">
            <text class="kl">已发生成本</text>
            <view class="kv-row"><text class="kv money">{{ money(stats.cost) }}</text></view>
            <text class="ks">成本率 {{ stats.costRate.toFixed(1) }}%</text>
          </view>
          <view class="kpi-card">
            <text class="kl">项目毛利</text>
            <view class="kv-row"><text class="kv money" :class="stats.profit >= 0 ? 'green-t' : 'red-t'">{{ money(stats.profit) }}</text></view>
            <text class="ks">合同额 - 成本</text>
          </view>
          <view class="kpi-card">
            <text class="kl">预算执行</text>
            <view class="kv-row"><text class="kv money">{{ budgetRate.toFixed(1) }}%</text></view>
            <view class="kbar"><view class="kbar-fill blue" :style="{ width: Math.min(100, budgetRate) + '%' }"></view></view>
          </view>
        </view>
      </scroll-view>

      <!-- ================= 模块页签（横滑） ================= -->
      <scroll-view scroll-x class="tab-scroll" :show-scrollbar="false" :scroll-into-view="'tab_' + tab" scroll-with-animation>
        <view class="tabs-inner">
          <view v-for="t in tabs" :id="'tab_' + t.key" :key="t.key" class="tab-item" :class="{ active: tab === t.key }" @tap="switchTab(t.key)">
            <text>{{ t.label }}</text>
            <text v-if="t.count" class="tab-count">{{ t.count }}</text>
          </view>
        </view>
      </scroll-view>

      <view class="page-pad tab-body">
        <!-- ================= 概览 ================= -->
        <block v-if="tab === 'overview'">
          <SectionCard title="阶段进度">
            <view v-for="ph in phases" :key="ph.id" class="stage-row">
              <view class="stage-line">
                <view class="stage-dot" :class="stageDotClass(ph)"></view>
                <view class="stage-connector"></view>
              </view>
              <view class="grow stage-main">
                <view class="row between">
                  <text class="fw6 f13">{{ ph.name }}</text>
                  <text class="tag" :class="stageTagClass(ph)">{{ stageStatus(ph) }}</text>
                </view>
                <view class="muted f12 mt8">{{ ph.start }} ~ {{ ph.end }} · 任务 {{ phaseTaskCount(ph) }} 项</view>
                <view class="row gap12 mt8">
                  <ProgressBar :value="phaseProgress(ph)" class="grow" />
                  <text class="f12 muted">{{ phaseProgress(ph) }}%</text>
                </view>
              </view>
            </view>
          </SectionCard>

          <SectionCard title="里程碑" :more="p.milestones.length + ' 个'">
            <view v-if="!p.milestones.length"><EmptyState text="暂无里程碑" /></view>
            <view v-for="m in p.milestones" :key="m.id" class="ms-row">
              <view class="ms-date"><text class="ms-d">{{ String(m.date || '').slice(5) }}</text><text class="ms-y">{{ String(m.date || '').slice(0, 4) }}</text></view>
              <view class="grow">
                <view class="fw6 f13">{{ m.name }}</view>
                <view class="muted f12 mt8">负责人 {{ m.owner || '—' }}</view>
              </view>
              <view class="tag" :class="m.status === '已完成' ? 'green' : (m.status === '进行中' ? 'blue' : 'gray')">{{ m.status || '未开始' }}</view>
            </view>
          </SectionCard>

          <SectionCard title="风险 TOP" more="风险问题" @more="switchTab('risk')">
            <view v-if="!riskTop.length"><EmptyState text="暂无未关闭风险" /></view>
            <view v-for="r in riskTop" :key="r.id" class="risk-row" @tap="switchTab('risk')">
              <view class="risk-ico" :class="r.level === '高' ? 'red' : (r.level === '中' ? 'orange' : 'blue')">{{ r.level }}</view>
              <view class="grow">
                <view class="fw6 f13 ellipsis">{{ r.title }}</view>
                <view class="muted f12 mt8">{{ r.impact || '项目风险' }} · 责任人 {{ r.owner || '—' }} · {{ r.createdAt }}</view>
              </view>
              <view class="tag" :class="r.status === '跟进中' ? 'orange' : 'gray'">{{ r.status }}</view>
            </view>
          </SectionCard>

          <SectionCard title="近期动态" more="沟通交流" @more="switchTab('comms')">
            <view v-if="!recentFeeds.length"><EmptyState text="暂无项目动态" /></view>
            <view v-for="f in recentFeeds" :key="f.id" class="feed-row">
              <view class="feed-dot"></view>
              <view class="grow">
                <view class="fw6 f13">{{ f.content }}</view>
                <view class="muted f12 mt8">{{ f.user || '系统' }} · {{ f.createdAt }} · {{ f.type || '动态' }}</view>
              </view>
            </view>
          </SectionCard>

          <SectionCard title="我的任务" more="全部任务" @more="switchTab('tasks')">
            <view v-if="!myTaskList.length" class="muted f12 mb12">暂无指派给我的任务，以下展示项目近期未完成任务：</view>
            <view v-for="t in overviewTasks" :key="t.id" class="my-task" @tap="openTask(t)">
              <view class="row between">
                <text class="fw6 f13 ellipsis">{{ t.name }}</text>
                <view class="tag" :class="taskTagClass(t.status)">{{ t.status }}</view>
              </view>
              <view class="row gap12 mt8">
                <ProgressBar :value="t.progress || 0" class="grow" />
                <text class="f12 muted">{{ t.progress || 0 }}%</text>
                <text class="f12 muted">{{ t.end }}</text>
              </view>
            </view>
          </SectionCard>

          <SectionCard title="项目审批" more="审批中心" @more="goApprovals">
            <view v-if="!pendingApprovals.length"><EmptyState text="暂无待处理审批" /></view>
            <view v-for="a in pendingApprovals" :key="a.id" class="approval-row">
              <view class="ap-ico">审</view>
              <view class="grow">
                <view class="fw6 f13 ellipsis">{{ a.title }}</view>
                <view class="muted f12 mt8">{{ a.type }} · {{ a.applicant }} · 截止 {{ a.dueAt }}</view>
              </view>
              <view class="tag orange">{{ a.node }}</view>
            </view>
          </SectionCard>
        </block>

        <!-- ================= 任务 ================= -->
        <block v-else-if="tab === 'tasks'">
          <view class="row between">
            <scroll-view scroll-x class="filter-scroll" :show-scrollbar="false">
              <view class="chips" style="padding-bottom: 0">
                <view v-for="f in taskFilters" :key="f.key" class="chip" :class="{ active: taskFilter === f.key }" @tap="taskFilter = f.key">{{ f.label }}</view>
              </view>
            </scroll-view>
            <view class="btn sm primary add-task-btn" @tap="openForm('task')">＋ 新增任务</view>
          </view>
          <view class="muted f12 mt12">共 {{ filteredTaskCount }} 项任务 · 已完成 {{ doneTaskCount }} 项 · 逾期 {{ overdueCount }} 项</view>

          <view v-if="!groupedTasks.length" class="mt16"><EmptyState text="当前筛选下暂无任务" /></view>
          <view v-for="g in groupedTasks" :key="g.phase.id" class="card phase-card">
            <view class="phase-head row between" @tap="togglePhase(g.phase.id)">
              <view class="row gap12">
                <view class="phase-mark"></view>
                <text class="fw7 f14">{{ g.phase.name }}</text>
                <text class="muted f12">{{ g.tasks.length }} 项</text>
              </view>
              <view class="row gap8">
                <text class="f12 muted">{{ g.progress }}%</text>
                <text class="collapse-ico">{{ collapsedPhases[g.phase.id] ? '展开' : '收起' }}</text>
              </view>
            </view>
            <ProgressBar :value="g.progress" class="mt8" />
            <view v-if="!collapsedPhases[g.phase.id]" class="task-list mt8">
              <view v-for="t in g.tasks" :key="t.id" class="task-item" :class="{ 'is-overdue': isOverdue(t) }" @tap="openTask(t)">
                <view class="row between gap12">
                  <text class="task-name ellipsis">{{ t.name }}</text>
                  <view class="tag" :class="taskTagClass(t.status)">{{ t.status }}</view>
                </view>
                <view class="row between mt8">
                  <view class="row gap8">
                    <view class="mini-avatar" :style="{ background: avatarColor(t.owner) }">{{ (t.owner || '—').slice(-2) }}</view>
                    <text class="muted f12">{{ t.owner || '未分配' }}</text>
                    <view v-if="t.priority" class="tag" :class="prioClass(t.priority)">{{ t.priority }}优先级</view>
                  </view>
                  <text class="muted f12">{{ t.start }} ~ {{ t.end }}</text>
                </view>
                <view class="row gap12 mt8">
                  <ProgressBar :value="t.progress || 0" class="grow" />
                  <text class="f12 muted">{{ t.progress || 0 }}%</text>
                </view>
                <view v-if="isOverdue(t)" class="overdue-tip">已逾期 · 截止 {{ t.end }}</view>
                <view class="row gap8 mt8 task-acts">
                  <view class="btn xs" @tap.stop="advanceTask(t)">推进状态</view>
                  <view class="btn xs ghost" @tap.stop="quickProgress(t)">进度 +25%</view>
                </view>
              </view>
            </view>
          </view>
        </block>

        <!-- ================= 甘特 ================= -->
        <block v-else-if="tab === 'gantt'">
          <view class="card">
            <view class="row between">
              <view>
                <view class="card-title" style="margin-bottom: 6rpx"><view class="t">项目甘特</view></view>
                <view class="muted f12">拖动任务条改期 · 日/周/月切换 · 关键路径</view>
              </view>
              <view class="btn sm" @tap="goFullGantt">全屏甘特</view>
            </view>
            <view class="mt16">
              <GanttMobile :project="p" editable @changed="onGanttChanged" />
            </view>
          </view>
        </block>

        <!-- ================= 经营 ================= -->
        <block v-else-if="tab === 'finance'">
          <SectionCard title="预算执行">
            <view class="row between">
              <view>
                <view class="muted f12">预算总额</view>
                <view class="f18 fw7 money mt8">{{ money(budgetTotal) }}</view>
              </view>
              <view>
                <view class="muted f12">已发生成本</view>
                <view class="f18 fw7 money mt8">{{ money(costTotal) }}</view>
              </view>
              <view>
                <view class="muted f12">执行率</view>
                <view class="f18 fw7 mt8" :class="budgetRate > 100 ? 'red-t' : 'blue-t'">{{ budgetRate.toFixed(1) }}%</view>
              </view>
            </view>
            <ProgressBar :value="Math.min(100, budgetRate)" class="mt16" :color="budgetRate > 100 ? '#E4555F' : '#2F7FE0'" />
            <view class="mt16">
              <view v-for="b in budgetRows" :key="b.id" class="budget-row">
                <view class="row between">
                  <text class="fw6 f13">{{ b.subject }}</text>
                  <text class="f12 muted">预算 {{ money(b.budget) }} · 已用 {{ money(b.used) }}</text>
                </view>
                <view class="row gap12 mt8">
                  <ProgressBar :value="Math.min(100, b.rate)" class="grow" :color="b.rate > 100 ? '#E4555F' : '#2F7FE0'" />
                  <text class="f12 muted" style="width: 88rpx; text-align: right">{{ b.rate.toFixed(1) }}%</text>
                </view>
              </view>
            </view>
            <view class="row gap12 mt16">
              <view class="btn sm grow" @tap="openForm('budget')">＋ 新增预算</view>
              <view class="btn sm grow" @tap="openForm('cost')">＋ 登记成本</view>
            </view>
          </SectionCard>

          <SectionCard title="成本构成">
            <view v-if="!costDonut.length"><EmptyState text="暂无成本数据" /></view>
            <DonutChart v-else :data="costDonut" :size="196" :center-value="money(costTotal)" center-label="累计成本" />
            <view v-for="c in costs" :key="c.id" class="list-row">
              <view class="cost-ico">{{ c.type }}</view>
              <view class="grow ml12">
                <view class="fw6 f13">{{ c.title }}</view>
                <view class="muted f12 mt8">{{ c.date }} · {{ c.source || '项目成本' }} · {{ c.owner || '' }}</view>
              </view>
              <text class="fw6 f13 money">{{ money(c.amount) }}</text>
            </view>
          </SectionCard>

          <SectionCard title="开票记录" :more="invoices.length + ' 张'">
            <view v-if="!invoices.length"><EmptyState text="暂无开票记录" /></view>
            <view v-for="iv in invoices" :key="iv.id" class="invoice-row">
              <view class="inv-ico">票</view>
              <view class="grow">
                <view class="fw6 f13">{{ iv.contractName || '项目开票' }}</view>
                <view class="muted f12 mt8">{{ iv.issueDate }} · {{ iv.type }}</view>
              </view>
              <view style="text-align: right">
                <view class="fw6 f13 money">{{ money(iv.amount) }}</view>
                <view class="tag mt8" :class="iv.status === '已开票' ? 'green' : 'orange'">{{ iv.status }}</view>
              </view>
            </view>
          </SectionCard>

          <SectionCard title="结算单" :more="settlements.length + ' 单'">
            <view v-if="!settlements.length"><EmptyState text="暂无结算单" /></view>
            <view v-for="s in settlements" :key="s.id" class="settle-row">
              <view class="grow">
                <view class="fw6 f13">{{ s.period }} · {{ s.contractName }}</view>
                <view class="muted f12 mt8">{{ s.date }} · 已收 {{ money(s.received) }} / {{ money(s.amount) }}</view>
              </view>
              <view class="tag" :class="s.status === '已结算' ? 'green' : 'orange'">{{ s.status }}</view>
            </view>
          </SectionCard>
        </block>

        <!-- ================= 合同回款 ================= -->
        <block v-else-if="tab === 'contract'">
          <SectionCard title="回款概览">
            <view class="row between">
              <view><view class="muted f12">合同总额</view><view class="f18 fw7 money mt8">{{ money(stats.amount) }}</view></view>
              <view><view class="muted f12">已回款</view><view class="f18 fw7 money mt8">{{ money(stats.received) }}</view></view>
              <view><view class="muted f12">回款率</view><view class="f18 fw7 mt8 blue-t">{{ stats.receivedRate.toFixed(1) }}%</view></view>
            </view>
            <ProgressBar :value="Math.min(100, stats.receivedRate)" class="mt16" color="#22B573" />
          </SectionCard>

          <SectionCard title="合同台账" :more="contracts.length + ' 份'">
            <view v-if="!contracts.length"><EmptyState text="暂无项目合同" /></view>
            <view v-for="c in contracts" :key="c.id" class="contract-row">
              <view class="row between gap12">
                <text class="fw6 f13 ellipsis">{{ c.name }}</text>
                <view class="tag" :class="c.status === '执行中' ? 'blue' : 'gray'">{{ c.status }}</view>
              </view>
              <view class="muted f12 mt8">{{ c.type }} · {{ c.manager }} · 签订 {{ c.signDate }}</view>
              <view class="row between mt8">
                <text class="f12 muted">合同额 <text class="fw6 money" style="color: #1d2b45">{{ money(c.amount) }}</text></text>
                <text class="f12 muted">已收 <text class="fw6 money" style="color: #22B573">{{ money(c.received) }}</text></text>
              </view>
            </view>
          </SectionCard>

          <SectionCard title="回款记录" :more="payments.length + ' 笔'">
            <view v-if="!payments.length"><EmptyState text="暂无回款记录" /></view>
            <view v-for="pay in payments" :key="pay.id" class="list-row">
              <view class="pay-ico" :class="pay.type === '付款' ? 'red' : 'green'">{{ pay.type === '付款' ? '付' : '收' }}</view>
              <view class="grow ml12">
                <view class="fw6 f13">{{ pay.contractName || '项目回款' }}</view>
                <view class="muted f12 mt8">{{ pay.date }} · {{ pay.method || '银行转账' }}</view>
              </view>
              <view style="text-align: right">
                <view class="fw6 f13 money" :style="{ color: pay.type === '付款' ? '#E4555F' : '#22B573' }">{{ pay.type === '付款' ? '-' : '+' }}{{ money(pay.amount) }}</view>
                <view class="tag mt8" :class="pay.status === '已到账' ? 'green' : 'orange'">{{ pay.status }}</view>
              </view>
            </view>
          </SectionCard>

          <SectionCard title="开票记录" :more="invoices.length + ' 张'">
            <view v-if="!invoices.length"><EmptyState text="暂无开票记录" /></view>
            <view v-for="iv in invoices" :key="iv.id" class="list-row">
              <view class="inv-ico">票</view>
              <view class="grow ml12">
                <view class="fw6 f13">{{ iv.type }} · {{ iv.contractName }}</view>
                <view class="muted f12 mt8">{{ iv.issueDate }} · 税率 {{ iv.taxRate || 6 }}%</view>
              </view>
              <view style="text-align: right">
                <view class="fw6 f13 money">{{ money(iv.amount) }}</view>
                <view class="tag mt8" :class="iv.status === '已开票' ? 'green' : 'orange'">{{ iv.status }}</view>
              </view>
            </view>
          </SectionCard>
        </block>

        <!-- ================= 采购 ================= -->
        <block v-else-if="tab === 'purchase'">
          <SectionCard title="采购需求" :more="purchaseRequests.length + ' 条'">
            <view v-if="!purchaseRequests.length"><EmptyState text="暂无采购需求" /></view>
            <view v-for="r in purchaseRequests" :key="r.id" class="purchase-row">
              <view class="pr-ico">需</view>
              <view class="grow">
                <view class="row between gap12"><text class="fw6 f13 ellipsis">{{ r.title }}</text><view class="tag" :class="r.status === '已审批' ? 'green' : 'gray'">{{ r.status }}</view></view>
                <view class="muted f12 mt8">{{ r.code }} · {{ r.type }} · {{ r.applicant }} · {{ r.createdAt }}</view>
              </view>
              <text class="fw6 f13 money">{{ money(r.amount) }}</text>
            </view>
          </SectionCard>

          <SectionCard title="询价 / 招标" :more="purchaseInquiries.length + ' 个'">
            <view v-if="!purchaseInquiries.length"><EmptyState text="暂无询价招标记录" /></view>
            <view v-for="q in purchaseInquiries" :key="q.id" class="purchase-row">
              <view class="pr-ico blue">询</view>
              <view class="grow">
                <view class="row between gap12"><text class="fw6 f13 ellipsis">{{ q.title }}</text><view class="tag" :class="q.status === '已完成' ? 'green' : 'orange'">{{ q.status }}</view></view>
                <view class="muted f12 mt8">{{ q.code }} · {{ (q.suppliers || []).length }} 家供应商 · 截止 {{ q.deadline }}</view>
              </view>
            </view>
          </SectionCard>

          <SectionCard title="采购合同" :more="purchaseContracts.length + ' 份'">
            <view v-if="!purchaseContracts.length"><EmptyState text="暂无采购合同" /></view>
            <view v-for="c in purchaseContracts" :key="c.id" class="purchase-row">
              <view class="pr-ico purple">合</view>
              <view class="grow">
                <view class="fw6 f13 ellipsis">{{ c.name }}</view>
                <view class="muted f12 mt8">{{ c.type }} · {{ c.manager }} · {{ c.signDate }}</view>
              </view>
              <text class="fw6 f13 money">{{ money(c.amount) }}</text>
            </view>
          </SectionCard>
        </block>

        <!-- ================= 风险问题 ================= -->
        <block v-else-if="tab === 'risk'">
          <SectionCard title="项目风险" :more="risks.length + ' 项'">
            <view class="row gap12 mb12">
              <view class="btn sm grow" @tap="openForm('risk')">＋ 新增风险</view>
              <view class="btn sm grow" @tap="openForm('issue')">＋ 新增问题</view>
            </view>
            <view v-if="!risks.length"><EmptyState text="暂无项目风险" /></view>
            <view v-for="r in risks" :key="r.id" class="risk-card">
              <view class="row between gap12">
                <view class="row gap8 grow" style="min-width: 0">
                  <view class="risk-ico" :class="r.level === '高' ? 'red' : (r.level === '中' ? 'orange' : 'blue')">{{ r.level }}</view>
                  <text class="fw6 f13 ellipsis">{{ r.title }}</text>
                </view>
                <view class="tag" :class="riskTagClass(r.status)" @tap.stop="cycleRisk(r)">{{ r.status }} · 推进</view>
              </view>
              <view class="muted f12 mt8">影响 {{ r.impact || '进度' }} · 责任人 {{ r.owner }} · {{ r.createdAt }}</view>
              <view v-if="r.mitigation" class="risk-mitigation">应对：{{ r.mitigation }}</view>
            </view>
          </SectionCard>

          <SectionCard title="项目问题" :more="issues.length + ' 项'">
            <view v-if="!issues.length"><EmptyState text="暂无项目问题" /></view>
            <view v-for="it in issues" :key="it.id" class="risk-card">
              <view class="row between gap12">
                <view class="row gap8 grow" style="min-width: 0">
                  <view class="risk-ico" :class="it.level === '高' ? 'red' : (it.level === '中' ? 'orange' : 'blue')">{{ it.level }}</view>
                  <text class="fw6 f13 ellipsis">{{ it.title }}</text>
                </view>
                <view class="tag" :class="issueTagClass(it.status)" @tap.stop="cycleIssue(it)">{{ it.status }} · 推进</view>
              </view>
              <view class="muted f12 mt8">责任人 {{ it.owner }} · 创建 {{ it.createdAt }} · 截止 {{ it.dueDate }}</view>
              <view v-if="it.description" class="risk-mitigation">{{ it.description }}</view>
            </view>
          </SectionCard>
        </block>

        <!-- ================= 文件周报 ================= -->
        <block v-else-if="tab === 'docs'">
          <view class="seg doc-seg">
            <view class="item" :class="{ active: docTab === 'docs' }" @tap="docTab = 'docs'">项目文件 {{ docs.length }}</view>
            <view class="item" :class="{ active: docTab === 'weekly' }" @tap="docTab = 'weekly'">项目周报 {{ weekly.length }}</view>
          </view>

          <block v-if="docTab === 'docs'">
            <view class="row between mt16">
              <text class="muted f12">共 {{ docs.length }} 份项目文件</text>
              <view class="btn sm primary" @tap="openForm('doc')">＋ 上传文档</view>
            </view>
            <view v-if="!docs.length" class="mt16"><EmptyState text="暂无项目文件" /></view>
            <view v-for="d in docs" :key="d.id" class="card doc-card">
              <view class="row gap16">
                <view class="doc-ico">档</view>
                <view class="grow">
                  <view class="fw6 f13 ellipsis">{{ d.name }}</view>
                  <view class="muted f12 mt8">{{ d.folder || d.category }} · {{ d.size }} · {{ d.uploader }} · {{ d.uploadDate }}</view>
                </view>
                <view class="tag" :class="d.status === '已上传' ? 'green' : 'gray'">{{ d.status }}</view>
              </view>
            </view>
          </block>

          <block v-else>
            <view class="row between mt16">
              <text class="muted f12">共 {{ weekly.length }} 份项目周报</text>
              <view class="btn sm primary" @tap="openForm('weekly')">＋ 新建周报</view>
            </view>
            <view v-if="!weekly.length" class="mt16"><EmptyState text="暂无项目周报" /></view>
            <view v-for="w in weekly" :key="w.id" class="card weekly-card">
              <view class="row between">
                <text class="fw7 f14">{{ w.week }}</text>
                <view class="tag" :class="w.status === '已通过' ? 'green' : (w.status === '审批中' ? 'orange' : 'gray')">{{ w.status }}</view>
              </view>
              <view class="muted f12 mt8">{{ w.author }} · {{ w.createdAt }} · 进度 {{ w.progress }}%</view>
              <view class="weekly-sec"><text class="ws-l">本周完成</text><text class="ws-v">{{ w.thisWeek }}</text></view>
              <view class="weekly-sec"><text class="ws-l">下周计划</text><text class="ws-v">{{ w.nextWeek }}</text></view>
              <view class="weekly-sec" v-if="w.issues"><text class="ws-l">问题风险</text><text class="ws-v">{{ w.issues }}</text></view>
              <ProgressBar :value="w.progress || 0" class="mt12" />
            </view>
          </block>
        </block>

        <!-- ================= 验收 ================= -->
        <block v-else-if="tab === 'acceptance'">
          <SectionCard title="验收状态">
            <view class="accept-hero row between">
              <view>
                <view class="muted f12">当前状态</view>
                <view class="f18 fw7 mt8">{{ acceptance.status }}</view>
                <view class="muted f12 mt8">{{ acceptance.date ? '验收日期 ' + acceptance.date : '尚未发起验收' }}</view>
              </view>
              <view class="accept-ico" :class="acceptance.status === '已验收' ? 'green' : 'orange'">{{ acceptance.status === '已验收' ? '√' : '待' }}</view>
            </view>
            <view class="row gap12 mt16">
              <view class="btn sm grow" :class="{ disabled: acceptance.status === '已验收' }" @tap="startAcceptance">发起验收</view>
              <view class="btn sm grow primary" :class="{ disabled: acceptance.status === '已验收' }" @tap="confirmAcceptance">确认验收</view>
            </view>
            <view class="muted f12 mt12">发起后写入验收状态并同步项目动态；确认验收将回写项目进度 100% 与结项状态。</view>
          </SectionCard>

          <SectionCard title="验收材料" :more="acceptanceDocs.length + ' 份'">
            <view v-if="!acceptanceDocs.length"><EmptyState text="暂无验收材料，可先在文件页上传" /></view>
            <view v-for="d in acceptanceDocs" :key="d.id" class="list-row">
              <view class="doc-ico">档</view>
              <view class="grow ml12">
                <view class="fw6 f13">{{ d.name }}</view>
                <view class="muted f12 mt8">{{ d.folder || d.category }} · {{ d.uploadDate }}</view>
              </view>
              <view class="tag green">{{ d.status }}</view>
            </view>
          </SectionCard>

          <SectionCard title="验收流程">
            <view v-for="(s, i) in acceptanceSteps" :key="i" class="accept-step">
              <view class="as-dot" :class="{ done: s.done, now: s.now }"></view>
              <view class="grow">
                <view class="fw6 f13">{{ s.name }}</view>
                <view class="muted f12 mt8">{{ s.desc }}</view>
              </view>
              <view class="tag" :class="s.done ? 'green' : (s.now ? 'orange' : 'gray')">{{ s.done ? '已完成' : (s.now ? '进行中' : '未开始') }}</view>
            </view>
          </SectionCard>
        </block>

        <!-- ================= 团队组织 ================= -->
        <block v-else-if="tab === 'team'">
          <view class="row between">
            <text class="muted f12">项目成员 {{ members.length }} 人</text>
            <view class="btn sm primary" @tap="openForm('member')">＋ 添加成员</view>
          </view>
          <view class="team-grid mt16">
            <view v-for="m in members" :key="m.name" class="card member-card">
              <view class="row between">
                <view class="mini-avatar lg" :style="{ background: avatarColor(m.name) }">{{ m.name.slice(-2) }}</view>
                <view class="member-del" @tap.stop="askRemoveMember(m)">移除</view>
              </view>
              <view class="fw7 f14 mt12">{{ m.name }}</view>
              <view class="muted f12 mt8">{{ m.dept }}</view>
              <view class="tag blue mt8">{{ m.role }}</view>
              <view class="muted f12 mt8">{{ m.phone || '—' }}</view>
            </view>
          </view>

          <SectionCard title="项目组织职责" class="mt16">
            <view v-if="!p.projectOrg || !p.projectOrg.length"><EmptyState text="暂无组织职责配置" /></view>
            <view v-for="o in (p.projectOrg || [])" :key="o.id" class="list-row">
              <view class="mini-avatar" :style="{ background: avatarColor(o.name) }">{{ o.name.slice(-2) }}</view>
              <view class="grow ml12">
                <view class="fw6 f13">{{ o.name }} · {{ o.role }}</view>
                <view class="muted f12 mt8">{{ o.responsibility }}</view>
              </view>
              <view class="tag gray">{{ o.dept }}</view>
            </view>
          </SectionCard>
        </block>

        <!-- ================= 沟通交流 ================= -->
        <block v-else-if="tab === 'comms'">
          <view class="row between">
            <text class="muted f12">沟通记录 {{ comms.length }} 条</text>
            <view class="row gap8">
              <view class="btn sm" @tap="openForm('comm')">＋ 新增沟通</view>
            </view>
          </view>
          <view v-if="!comms.length" class="mt16"><EmptyState text="暂无项目沟通记录" /></view>
          <view v-for="c in comms" :key="c.id" class="card comm-card">
            <view class="row between">
              <view class="row gap12">
                <view class="comm-ico">{{ c.type }}</view>
                <text class="fw6 f13">{{ c.title }}</text>
              </view>
              <text class="muted f12">{{ c.date }}</text>
            </view>
            <view class="comm-content">{{ c.content }}</view>
            <view class="muted f12 mt8" v-if="c.nextAction">后续动作：{{ c.nextAction }}</view>
            <view class="muted f12 mt8">{{ c.user }} · 客户 {{ c.customer }}{{ c.contact ? ' · 联系人 ' + c.contact : '' }}</view>
          </view>

          <SectionCard title="项目动态" :more="feeds.length + ' 条'" class="mt16">
            <view v-if="!feeds.length"><EmptyState text="暂无项目动态" /></view>
            <view v-for="f in feeds" :key="f.id" class="feed-row">
              <view class="feed-dot"></view>
              <view class="grow">
                <view class="fw6 f13">{{ f.content }}</view>
                <view class="muted f12 mt8">{{ f.user || '系统' }} · {{ f.createdAt }}</view>
              </view>
            </view>
          </SectionCard>
        </block>

        <!-- ================= 阶段共享 ================= -->
        <block v-else-if="tab === 'share'">
          <SectionCard title="阶段台账" :more="stages.length + ' 个阶段'">
            <view v-if="!stages.length"><EmptyState text="暂无阶段台账" /></view>
            <view v-for="s in stages" :key="s.id" class="list-row">
              <view class="stage-tag">{{ s.order }}</view>
              <view class="grow ml12">
                <view class="row between"><text class="fw6 f13">{{ s.name }}</text><view class="tag" :class="s.status === '已完成' ? 'green' : (s.status === '进行中' ? 'blue' : 'gray')">{{ s.status }}</view></view>
                <view class="muted f12 mt8">计划 {{ s.planDate }} · {{ s.desc }}</view>
              </view>
            </view>
          </SectionCard>

          <SectionCard title="共享设置" :more="shares.length + ' 条'">
            <view class="row gap12 mb12">
              <view class="btn sm grow" @tap="openForm('share')">＋ 新增共享</view>
            </view>
            <view v-if="!shares.length"><EmptyState text="暂无共享记录" /></view>
            <view v-for="s in shares" :key="s.id" class="list-row">
              <view class="share-ico">{{ s.targetType === '部门' ? '部' : '人' }}</view>
              <view class="grow ml12">
                <view class="fw6 f13">{{ s.targetName }}</view>
                <view class="muted f12 mt8">{{ s.targetType }} · 创建 {{ s.createdAt }}</view>
              </view>
              <view class="tag" :class="s.permission === '编辑' ? 'blue' : 'gray'">{{ s.permission }}</view>
            </view>
          </SectionCard>
        </block>
      </view>

      <!-- ================= 右下角悬浮快捷操作 ================= -->
      <view class="fab" @tap="quickSheet = true">
        <image class="fab-ico" :src="plusIcon" />
        <text class="fab-txt">快捷</text>
      </view>
    </block>

    <!-- ================= 快捷操作 BottomSheet ================= -->
    <BottomSheet :visible="quickSheet" title="快捷操作" subtitle="全部操作实时写入项目数据并刷新" @close="quickSheet = false">
      <view class="quick-grid">
        <view v-for="a in quickActions" :key="a.key" class="quick-item" @tap="doQuick(a.key)">
          <view class="q-ico" :class="a.color"><image class="q-img" :src="a.icon" /></view>
          <text class="q-label">{{ a.label }}</text>
        </view>
      </view>
    </BottomSheet>

    <!-- ================= 更多操作 ================= -->
    <BottomSheet :visible="moreSheet" title="项目操作" @close="moreSheet = false">
      <view class="more-list">
        <view class="more-row" @tap="toggleFavoriteFromMore">
          <image class="more-ico" :src="favIcon" />
          <text class="grow">{{ p && p.favorite ? '取消收藏项目' : '收藏项目' }}</text>
          <image class="more-arrow" :src="arrowIcon" />
        </view>
        <view class="more-row" @tap="goFullGantt">
          <image class="more-ico" :src="iconGantt" />
          <text class="grow">全屏甘特</text>
          <image class="more-arrow" :src="arrowIcon" />
        </view>
        <view class="more-row" @tap="goApprovals">
          <image class="more-ico" :src="iconShield" />
          <text class="grow">审批中心</text>
          <image class="more-arrow" :src="arrowIcon" />
        </view>
        <view class="more-row" @tap="goProjectList">
          <image class="more-ico" :src="iconFolder" />
          <text class="grow">项目列表</text>
          <image class="more-arrow" :src="arrowIcon" />
        </view>
        <view class="more-row" @tap="copyCode">
          <image class="more-ico" :src="iconDoc" />
          <text class="grow">复制项目编码</text>
          <image class="more-arrow" :src="arrowIcon" />
        </view>
      </view>
    </BottomSheet>

    <!-- ================= 任务详情 / 更新 ================= -->
    <BottomSheet :visible="!!taskSheet" :title="taskSheet ? taskSheet.name : '任务详情'" :subtitle="taskSheet ? (taskSheet.start + ' ~ ' + taskSheet.end) : ''" @close="taskSheet = null">
      <view v-if="taskSheet">
        <view class="detail-grid">
          <view class="dg"><text class="dl">负责人</text><text class="dv">{{ taskSheet.owner || '未分配' }}</text></view>
          <view class="dg"><text class="dl">所属阶段</text><text class="dv">{{ phaseName(taskSheet.phaseId) }}</text></view>
          <view class="dg"><text class="dl">优先级</text><text class="dv">{{ taskSheet.priority || '中' }}</text></view>
          <view class="dg"><text class="dl">状态</text><view class="tag" :class="taskTagClass(taskSheet.status)">{{ taskSheet.status }}</view></view>
          <view class="dg"><text class="dl">工期</text><text class="dv">{{ duration(taskSheet) }} 天</text></view>
          <view class="dg"><text class="dl">当前进度</text><text class="dv">{{ taskSheet.progress || 0 }}%</text></view>
        </view>

        <view class="sheet-sec-title">更新进度</view>
        <slider :value="Number(taskSheet.progress) || 0" activeColor="#2F7FE0" backgroundColor="rgba(138,153,173,.18)" block-size="22" @change="onTaskSlider" />
        <view class="quick-row">
          <view v-for="pp in [0, 25, 50, 75, 100]" :key="pp" class="qbtn" :class="{ on: Number(taskSheet.progress) === pp }" @tap="setTaskProgress(pp)">{{ pp }}%</view>
        </view>

        <view class="sheet-sec-title">推进状态</view>
        <view class="row gap8">
          <view v-for="st in ['未开始', '进行中', '已完成']" :key="st" class="btn sm grow" :class="taskSheet.status === st ? 'primary' : ''" @tap="setTaskStatus(st)">{{ st }}</view>
        </view>

        <view class="sheet-sec-title">调整计划（±1 天）</view>
        <view class="date-col"><text class="dl">开始</text><view class="row gap8"><view class="date-btn" @tap="shiftTaskDate('start', -1)">-1天</view><text class="date-v">{{ taskSheet.start }}</text><view class="date-btn" @tap="shiftTaskDate('start', 1)">+1天</view></view></view>
        <view class="date-col mt12"><text class="dl">结束</text><view class="row gap8"><view class="date-btn" @tap="shiftTaskDate('end', -1)">-1天</view><text class="date-v">{{ taskSheet.end }}</text><view class="date-btn" @tap="shiftTaskDate('end', 1)">+1天</view></view></view>

        <view class="row gap12 mt24">
          <view class="btn grow danger" @tap="deleteTask">删除</view>
          <view class="btn grow" @tap="taskSheet = null">取消</view>
          <view class="btn grow primary" @tap="saveTask">保存并同步</view>
        </view>
      </view>
    </BottomSheet>

    <!-- ================= 通用表单 BottomSheet ================= -->
    <BottomSheet :visible="form.visible" :title="formTitle" :subtitle="formSubtitle" @close="closeForm">
      <view class="form">
        <block v-if="form.type === 'task'">
          <view class="field"><text class="fl">任务名称 <text class="req">*</text></text><input class="inp" v-model="form.data.name" placeholder="请输入任务名称" maxlength="40" /></view>
          <view class="field"><text class="fl">负责人</text><picker :range="form.ranges.owner" @change="onPick('owner', $event)"><view class="inp picker"><text>{{ form.data.owner }}</text><image class="pk-arrow" :src="arrowIcon" /></view></picker></view>
          <view class="field"><text class="fl">所属阶段</text><picker :range="form.ranges.phaseName" @change="onPick('phaseName', $event)"><view class="inp picker"><text>{{ form.data.phaseName }}</text><image class="pk-arrow" :src="arrowIcon" /></view></picker></view>
          <view class="row gap16">
            <view class="field grow"><text class="fl">开始日期</text><picker mode="date" :value="form.data.start" @change="onDatePick('start', $event)"><view class="inp picker"><text>{{ form.data.start }}</text><image class="pk-arrow" :src="arrowIcon" /></view></picker></view>
            <view class="field grow"><text class="fl">结束日期</text><picker mode="date" :value="form.data.end" @change="onDatePick('end', $event)"><view class="inp picker"><text>{{ form.data.end }}</text><image class="pk-arrow" :src="arrowIcon" /></view></picker></view>
          </view>
          <view class="field"><text class="fl">优先级</text><view class="chips"><view v-for="pr in ['高', '中', '低']" :key="pr" class="chip" :class="{ active: form.data.priority === pr }" @tap="form.data.priority = pr">{{ pr }}</view></view></view>
        </block>

        <block v-else-if="form.type === 'risk'">
          <view class="field"><text class="fl">风险标题 <text class="req">*</text></text><input class="inp" v-model="form.data.title" placeholder="请输入风险标题" maxlength="40" /></view>
          <view class="row gap16">
            <view class="field grow"><text class="fl">风险等级</text><view class="chips"><view v-for="lv in ['高', '中', '低']" :key="lv" class="chip" :class="{ active: form.data.level === lv }" @tap="form.data.level = lv">{{ lv }}</view></view></view>
            <view class="field grow"><text class="fl">影响维度</text><picker :range="form.ranges.impact" @change="onPick('impact', $event)"><view class="inp picker"><text>{{ form.data.impact }}</text><image class="pk-arrow" :src="arrowIcon" /></view></picker></view>
          </view>
          <view class="field"><text class="fl">应对措施</text><textarea class="inp area" v-model="form.data.mitigation" placeholder="请输入应对措施" maxlength="120" /></view>
        </block>

        <block v-else-if="form.type === 'issue'">
          <view class="field"><text class="fl">问题标题 <text class="req">*</text></text><input class="inp" v-model="form.data.title" placeholder="请输入问题标题" maxlength="40" /></view>
          <view class="field"><text class="fl">问题等级</text><view class="chips"><view v-for="lv in ['高', '中', '低']" :key="lv" class="chip" :class="{ active: form.data.level === lv }" @tap="form.data.level = lv">{{ lv }}</view></view></view>
          <view class="field"><text class="fl">问题描述</text><textarea class="inp area" v-model="form.data.description" placeholder="请描述问题与影响" maxlength="120" /></view>
        </block>

        <block v-else-if="form.type === 'cost'">
          <view class="field"><text class="fl">成本类型</text><view class="chips"><view v-for="tp in ['人工', '差旅', '采购', '报销', '其他']" :key="tp" class="chip" :class="{ active: form.data.type === tp }" @tap="form.data.type = tp">{{ tp }}</view></view></view>
          <view class="field"><text class="fl">成本标题 <text class="req">*</text></text><input class="inp" v-model="form.data.title" placeholder="请输入成本标题" maxlength="40" /></view>
          <view class="field"><text class="fl">金额（元） <text class="req">*</text></text><input class="inp" type="number" v-model="form.data.amount" placeholder="请输入金额" /></view>
          <view class="field"><text class="fl">备注</text><input class="inp" v-model="form.data.remark" placeholder="备注说明（选填）" maxlength="60" /></view>
        </block>

        <block v-else-if="form.type === 'budget'">
          <view class="field"><text class="fl">预算科目 <text class="req">*</text></text><input class="inp" v-model="form.data.subject" placeholder="如：人力成本 / 差旅费用" maxlength="30" /></view>
          <view class="row gap16">
            <view class="field grow"><text class="fl">预算金额（元） <text class="req">*</text></text><input class="inp" type="number" v-model="form.data.budget" placeholder="请输入预算金额" /></view>
            <view class="field grow"><text class="fl">对应成本类型</text><picker :range="form.ranges.budgetType" @change="onPick('budgetType', $event)"><view class="inp picker"><text>{{ form.data.budgetType }}</text><image class="pk-arrow" :src="arrowIcon" /></view></picker></view>
          </view>
          <view class="field"><text class="fl">备注</text><input class="inp" v-model="form.data.remark" placeholder="备注说明（选填）" maxlength="60" /></view>
        </block>

        <block v-else-if="form.type === 'doc'">
          <view class="field"><text class="fl">文档名称 <text class="req">*</text></text><input class="inp" v-model="form.data.name" placeholder="如：项目周报-W46.pdf" maxlength="50" /></view>
          <view class="row gap16">
            <view class="field grow"><text class="fl">所属目录</text><picker :range="form.ranges.folder" @change="onPick('folder', $event)"><view class="inp picker"><text>{{ form.data.folder }}</text><image class="pk-arrow" :src="arrowIcon" /></view></picker></view>
            <view class="field grow"><text class="fl">文档类型</text><picker :range="form.ranges.docCategory" @change="onPick('docCategory', $event)"><view class="inp picker"><text>{{ form.data.docCategory }}</text><image class="pk-arrow" :src="arrowIcon" /></view></picker></view>
          </view>
          <view class="field"><text class="fl">文件大小</text><input class="inp" v-model="form.data.size" placeholder="如：1.2 MB" /></view>
        </block>

        <block v-else-if="form.type === 'weekly'">
          <view class="field"><text class="fl">周报周期 <text class="req">*</text></text><input class="inp" v-model="form.data.week" placeholder="如：2026-W46" maxlength="20" /></view>
          <view class="field"><text class="fl">整体进度（%）</text><input class="inp" type="number" v-model="form.data.progress" placeholder="0-100" /></view>
          <view class="field"><text class="fl">本周完成 <text class="req">*</text></text><textarea class="inp area" v-model="form.data.thisWeek" placeholder="请输入本周完成事项" maxlength="120" /></view>
          <view class="field"><text class="fl">下周计划</text><textarea class="inp area" v-model="form.data.nextWeek" placeholder="请输入下周计划" maxlength="120" /></view>
          <view class="field"><text class="fl">问题风险</text><input class="inp" v-model="form.data.issues" placeholder="问题风险（选填）" maxlength="80" /></view>
        </block>

        <block v-else-if="form.type === 'comm'">
          <view class="field"><text class="fl">沟通类型</text><view class="chips"><view v-for="tp in ['会议', '客户拜访', '电话沟通', '邮件沟通', '其他']" :key="tp" class="chip" :class="{ active: form.data.type === tp }" @tap="form.data.type = tp">{{ tp }}</view></view></view>
          <view class="field"><text class="fl">沟通主题 <text class="req">*</text></text><input class="inp" v-model="form.data.title" placeholder="请输入沟通主题" maxlength="40" /></view>
          <view class="field"><text class="fl">沟通内容</text><textarea class="inp area" v-model="form.data.content" placeholder="请输入沟通内容与结论" maxlength="160" /></view>
          <view class="field"><text class="fl">后续动作</text><input class="inp" v-model="form.data.nextAction" placeholder="后续动作（选填）" maxlength="60" /></view>
        </block>

        <block v-else-if="form.type === 'share'">
          <view class="field"><text class="fl">共享对象类型</text><view class="chips"><view v-for="tp in ['人员', '部门']" :key="tp" class="chip" :class="{ active: form.data.targetType === tp }" @tap="form.data.targetType = tp">{{ tp }}</view></view></view>
          <view class="field"><text class="fl">共享对象 <text class="req">*</text></text><picker :range="form.ranges.targetName" @change="onPick('targetName', $event)"><view class="inp picker"><text>{{ form.data.targetName }}</text><image class="pk-arrow" :src="arrowIcon" /></view></picker></view>
          <view class="field"><text class="fl">共享权限</text><view class="chips"><view v-for="pm in ['查看', '编辑']" :key="pm" class="chip" :class="{ active: form.data.permission === pm }" @tap="form.data.permission = pm">{{ pm }}</view></view></view>
        </block>

        <block v-else-if="form.type === 'member'">
          <view class="field"><text class="fl">选择成员 <text class="req">*</text></text><picker :range="form.ranges.memberName" @change="onPick('memberName', $event)"><view class="inp picker"><text>{{ form.data.memberName }}</text><image class="pk-arrow" :src="arrowIcon" /></view></picker></view>
          <view class="muted f12">成员将加入项目团队并同步至项目成员列表（可随时移除）</view>
        </block>

        <block v-else-if="form.type === 'progress'">
          <view class="field"><text class="fl">项目整体进度：{{ form.data.progress }}%</text><slider :value="Number(form.data.progress) || 0" activeColor="#2F7FE0" backgroundColor="rgba(138,153,173,.18)" block-size="24" @change="onProgressSlider" /></view>
          <view class="quick-row">
            <view v-for="pp in [0, 20, 40, 60, 80, 100]" :key="pp" class="qbtn" :class="{ on: Number(form.data.progress) === pp }" @tap="form.data.progress = pp">{{ pp }}%</view>
          </view>
        </block>

        <block v-else-if="form.type === 'approval'">
          <view class="field"><text class="fl">审批类型</text><picker :range="form.ranges.approvalType" @change="onPick('approvalType', $event)"><view class="inp picker"><text>{{ form.data.approvalType }}</text><image class="pk-arrow" :src="arrowIcon" /></view></picker></view>
          <view class="field"><text class="fl">审批标题 <text class="req">*</text></text><input class="inp" v-model="form.data.title" placeholder="请输入审批标题" maxlength="40" /></view>
          <view class="field"><text class="fl">审批说明</text><textarea class="inp area" v-model="form.data.reason" placeholder="请输入审批说明" maxlength="120" /></view>
          <view class="muted f12">提交后将生成待审批单并写入项目动态与通知。</view>
        </block>

        <view class="row gap12 mt24">
          <view class="btn grow" @tap="closeForm">取消</view>
          <view class="btn grow primary" @tap="submitForm">确定</view>
        </view>
      </view>
    </BottomSheet>

    <view class="safe-bottom"></view>
  </view>
</template>

<script>
import {
  store, projectById, projectStats, projectPhases, projectRisks, projectIssues, projectDocs,
  projectWeekly, projectBudgets, projectCosts, projectContracts, projectPayments, projectInvoices,
  projectSettlements, projectComms, projectFeeds, projectShares, projectStages, projectApprovals,
  projectMembers, updateTask, addTask, removeTask, updateProject, setProjectProgress,
  updateRisk, updateIssue, addRisk, addIssue, addDoc, addWeekly, addComm, addFeed,
  addBudget, addCost, updateAcceptance, addMember, removeMember, addProjectShare,
  saveDB, toast, navigate, unreadCount
} from '../../../store/index.js';
import AppHeader from '../../../components/AppHeader.vue';
import SectionCard from '../../../components/SectionCard.vue';
import ProgressBar from '../../../components/ProgressBar.vue';
import BottomSheet from '../../../components/BottomSheet.vue';
import EmptyState from '../../../components/EmptyState.vue';
import GanttMobile from '../../../components/GanttMobile.vue';
import DonutChart from '../../../components/charts/DonutChart.vue';
import { icon } from '../../../utils/icons.js';
import { money, today, addDays, daysBetween, avatarColor } from '../../../utils/format.js';

const TABS = [
  { key: 'overview', label: '概览' },
  { key: 'tasks', label: '任务' },
  { key: 'gantt', label: '甘特' },
  { key: 'finance', label: '经营' },
  { key: 'contract', label: '合同回款' },
  { key: 'purchase', label: '采购' },
  { key: 'risk', label: '风险问题' },
  { key: 'docs', label: '文件周报' },
  { key: 'acceptance', label: '验收' },
  { key: 'team', label: '团队组织' },
  { key: 'comms', label: '沟通交流' },
  { key: 'share', label: '阶段共享' }
];

export default {
  name: 'PMProjectDetail',
  components: { AppHeader, SectionCard, ProgressBar, BottomSheet, EmptyState, GanttMobile, DonutChart },
  data() {
    return {
      mode: store.mode,
      store,
      projectId: 'p001',
      tab: 'overview',
      tabs: TABS,
      taskFilter: 'all',
      taskFilters: [{ key: 'all', label: '全部' }, { key: 'doing', label: '未完成' }, { key: 'overdue', label: '逾期' }, { key: 'done', label: '已完成' }],
      collapsedPhases: {},
      docTab: 'docs',
      quickSheet: false,
      moreSheet: false,
      taskSheet: null,
      form: { visible: false, type: '', data: {}, ranges: {} },
      quickActions: [
        { key: 'task', label: '新建任务', color: 'blue', icon: icon('tasks', '#2F7FE0', 2, 40) },
        { key: 'risk', label: '新增风险', color: 'red', icon: icon('alert', '#E4555F', 2, 40) },
        { key: 'progress', label: '更新进度', color: 'green', icon: icon('trend', '#22B573', 2, 40) },
        { key: 'approval', label: '发起审批', color: 'orange', icon: icon('shield', '#F2A93B', 2, 40) },
        { key: 'doc', label: '上传文档', color: 'purple', icon: icon('doc', '#7A6FF0', 2, 40) },
        { key: 'weekly', label: '新建周报', color: 'teal', icon: icon('calendar', '#21B3A3', 2, 40) },
        { key: 'comm', label: '新增沟通', color: 'blue', icon: icon('send', '#2F7FE0', 2, 40) },
        { key: 'acceptance', label: '发起验收', color: 'orange', icon: icon('check', '#F2A93B', 2, 40) }
      ],
      icons: {
        plus: icon('plus', '#FFFFFF', 2.4, 40),
        star: icon('star', '#8A99AD', 2, 36),
        more: icon('more', '#33415C', 2, 34),
        gantt: icon('gantt', '#2F7FE0', 2, 32),
        shield: icon('shield', '#F2A93B', 2, 32),
        folder: icon('folder', '#7A6FF0', 2, 32),
        doc: icon('doc', '#2F7FE0', 2, 32),
        arrow: icon('right', '#B4C0D2', 2, 28)
      }
    };
  },
  computed: {
    p() { return projectById(this.projectId); },
    stats() { return this.p ? projectStats(this.p) : { amount: 0, received: 0, invoiced: 0, cost: 0, budget: 0, profit: 0, receivedRate: 0, invoicedRate: 0, costRate: 0, taskTotal: 0, taskDone: 0, riskList: [], issueList: [], contractCount: 0 }; },
    unread() { return unreadCount(); },
    healthText() { return this.stats.health || '健康'; },
    healthClass() { return this.healthText === '健康' ? 'green' : this.healthText === '风险' ? 'red' : 'orange'; },
    ringStyle() { const v = Math.max(0, Math.min(100, Number(this.p ? this.p.progress : 0))); return { background: 'conic-gradient(#FFFFFF 0% ' + v + '%, rgba(255,255,255,.22) ' + v + '% 100%)' }; },
    favIcon() { return this.icons.star; },
    moreIcon() { return this.icons.more; },
    plusIcon() { return this.icons.plus; },
    arrowIcon() { return this.icons.arrow; },
    iconGantt() { return this.icons.gantt; },
    iconShield() { return this.icons.shield; },
    iconFolder() { return this.icons.folder; },
    iconDoc() { return this.icons.doc; },
    phases() { return this.p ? projectPhases(this.p) : []; },
    tasks() { return (this.p && this.p.tasks ? this.p.tasks : []); },
    riskList() { return this.p ? projectRisks(this.p) : []; },
    issueList() { return this.p ? projectIssues(this.p) : []; },
    risks() { return this.riskList; },
    issues() { return this.issueList; },
    riskTop() { return this.riskList.slice().sort((a, b) => ('高' === a.level ? 0 : 1) - ('高' === b.level ? 0 : 1)).slice(0, 3); },
    recentFeeds() { return this.feeds.slice(0, 4); },
    feeds() { return this.p ? projectFeeds(this.p) : []; },
    myTaskList() { const who = store.user.name; return this.tasks.filter(t => t.owner === who || t.owner === (this.p && this.p.manager)).slice(0, 4); },
    overviewTasks() {
      if (this.myTaskList.length) return this.myTaskList;
      const doing = this.tasks.filter(t => t.status !== '已完成');
      return (doing.length ? doing : this.tasks).slice(0, 4);
    },
    pendingApprovals() { return this.p ? projectApprovals(this.p).filter(a => a.status === 'pending') : []; },
    budgets() { return this.p ? projectBudgets(this.p) : []; },
    costs() { return this.p ? projectCosts(this.p) : []; },
    budgetTotal() { return this.budgets.reduce((s, b) => s + Number(b.budget || 0), 0); },
    costTotal() { return this.costs.reduce((s, c) => s + Number(c.amount || 0), 0) || this.stats.cost; },
    budgetRate() { return this.budgetTotal ? (this.costTotal / this.budgetTotal * 100) : 0; },
    budgetRows() {
      return this.budgets.map(b => {
        const types = b.types || [];
        const used = this.costs.filter(c => types.indexOf(c.type) >= 0).reduce((s, c) => s + Number(c.amount || 0), 0);
        const budget = Number(b.budget || 0);
        return { ...b, used, rate: budget ? used / budget * 100 : 0 };
      });
    },
    costDonut() {
      const map = {};
      this.costs.forEach(c => { const k = c.type || '其他'; map[k] = (map[k] || 0) + Number(c.amount || 0); });
      return Object.keys(map).map(k => ({ name: k, value: Math.round(map[k]) }));
    },
    contracts() { return this.p ? projectContracts(this.p) : []; },
    payments() { return this.p ? projectPayments(this.p) : []; },
    invoices() { return this.p ? projectInvoices(this.p) : []; },
    settlements() { return this.p ? projectSettlements(this.p) : []; },
    docs() { return this.p ? projectDocs(this.p) : []; },
    weekly() { return this.p ? projectWeekly(this.p) : []; },
    comms() { return this.p ? projectComms(this.p) : []; },
    shares() { return this.p ? projectShares(this.p) : []; },
    stages() { return this.p ? projectStages(this.p) : []; },
    members() { return this.p ? projectMembers(this.p) : []; },
    acceptance() { return this.p && this.p.acceptance ? this.p.acceptance : { status: '待验收', date: null, files: [] }; },
    acceptanceDocs() { return this.docs.filter(d => /验收/.test(d.folder || '') || /验收/.test(d.category || '') || /验收/.test(d.name || '')); },
    acceptanceSteps() {
      const acc = this.acceptance;
      const planDone = !!(this.p && this.p.planApproved);
      const doing = acc.status === '验收中';
      return [
        { name: '项目计划审批', desc: this.p && this.p.planStatus ? '计划状态：' + this.p.planStatus : '项目计划编制与审批', done: planDone, now: !planDone },
        { name: '验收材料提交', desc: '上传验收报告与交付物清单', done: this.acceptanceDocs.length > 0, now: doing && this.acceptanceDocs.length === 0 },
        { name: '客户验收确认', desc: '客户确认验收结果并签署验收单', done: acc.status === '已验收', now: acc.status === '验收中' },
        { name: '项目结项归档', desc: '项目结项、档案归档与结算', done: acc.status === '已验收', now: false }
      ];
    },
    purchaseRequests() { return (store.db.purchaseRequests || []).filter(x => x.projectId === this.projectId); },
    purchaseInquiries() { return (store.db.purchaseInquiries || []).filter(x => x.projectId === this.projectId || (this.p && x.projectName === this.p.name)); },
    purchaseContracts() { return (store.db.contracts || []).filter(c => (c.projectId === this.projectId || (this.p && c.projectName === this.p.name)) && String(c.type || '').indexOf('采购') >= 0); },
    filteredTasks() {
      const f = this.taskFilter;
      return this.tasks.filter(t => {
        if (f === 'doing') return t.status !== '已完成';
        if (f === 'done') return t.status === '已完成';
        if (f === 'overdue') return this.isOverdue(t);
        return true;
      });
    },
    filteredTaskCount() { return this.filteredTasks.length; },
    doneTaskCount() { return this.tasks.filter(t => t.status === '已完成').length; },
    overdueCount() { return this.tasks.filter(t => this.isOverdue(t)).length; },
    groupedTasks() {
      const groups = [];
      const phaseIds = new Set();
      this.phases.forEach(ph => {
        phaseIds.add(ph.id);
        const tasks = this.filteredTasks.filter(t => t.phaseId === ph.id);
        if (!tasks.length) return;
        const all = this.tasks.filter(t => t.phaseId === ph.id);
        const progress = all.length ? Math.round(all.reduce((s, t) => s + Number(t.progress || 0), 0) / all.length) : 0;
        groups.push({ phase: ph, tasks, progress });
      });
      const orphans = this.filteredTasks.filter(t => !phaseIds.has(t.phaseId));
      if (orphans.length) groups.push({ phase: { id: '_orphan', name: '其他任务' }, tasks: orphans, progress: 0 });
      return groups;
    },
    formTitle() { return { task: '新建任务', risk: '新增风险', issue: '新增问题', cost: '登记成本', budget: '新增预算', doc: '上传文档', weekly: '新建周报', comm: '新增沟通', share: '新增共享', member: '添加成员', progress: '更新项目进度', approval: '发起项目审批' }[this.form.type] || '编辑'; },
    formSubtitle() { return this.p ? (this.p.short || this.p.name) : ''; }
  },
  onLoad(options) {
    if (options && options.id) this.projectId = options.id;
    store.ui.activeProject = this.projectId;
    if (options && options.tab && TABS.some(t => t.key === options.tab)) this.tab = options.tab;
  },
  methods: {
    money, avatarColor,
    switchTab(key) { this.tab = key; },
    toggleFavorite() {
      if (!this.p) return;
      updateProject(this.projectId, { favorite: !this.p.favorite });
      toast(this.p.favorite ? '已收藏项目' : '已取消收藏');
    },
    toggleFavoriteFromMore() { this.toggleFavorite(); this.moreSheet = false; },
    goFullGantt() { this.moreSheet = false; navigate('/pages/pm/project/gantt?id=' + this.projectId); },
    goApprovals() { navigate('/pages/pm/approvals/index'); },
    goProjectList() { this.moreSheet = false; navigate('/pages/pm/projects/index'); },
    copyCode() {
      this.moreSheet = false;
      if (this.p) { uni.setClipboardData({ data: this.p.code, success: () => toast('项目编码已复制') }); }
    },
    isOverdue(t) { return t.status !== '已完成' && t.end && t.end < today(); },
    taskTagClass(s) { return s === '已完成' ? 'green' : (s === '进行中' ? 'blue' : (s === '已延期' ? 'red' : 'gray')); },
    prioClass(p) { return p === '高' ? 'red' : (p === '中' ? 'orange' : 'gray'); },
    riskTagClass(s) { return s === '已关闭' ? 'gray' : (s === '已缓解' ? 'green' : 'orange'); },
    issueTagClass(s) { return s === '已解决' ? 'green' : (s === '处理中' ? 'blue' : 'orange'); },
    stageDotClass(ph) { const v = this.phaseProgress(ph); return v >= 100 ? 'done' : (v > 0 ? 'doing' : ''); },
    stageTagClass(ph) { const v = this.phaseProgress(ph); return v >= 100 ? 'green' : (v > 0 ? 'blue' : 'gray'); },
    stageStatus(ph) { const v = this.phaseProgress(ph); return v >= 100 ? '已完成' : (v > 0 ? '进行中' : '未开始'); },
    phaseTaskCount(ph) { return this.tasks.filter(t => t.phaseId === ph.id).length; },
    phaseProgress(ph) {
      const ts = this.tasks.filter(t => t.phaseId === ph.id);
      if (!ts.length) return 0;
      return Math.round(ts.reduce((s, t) => s + Number(t.progress || 0), 0) / ts.length);
    },
    phaseName(id) { const ph = this.phases.find(x => x.id === id); return ph ? ph.name : '未分阶段'; },
    duration(t) { return t && t.start && t.end ? Math.max(1, daysBetween(t.start, t.end) + 1) : 0; },
    togglePhase(id) { this.collapsedPhases = { ...this.collapsedPhases, [id]: !this.collapsedPhases[id] }; },
    openTask(t) { this.taskSheet = { ...t }; },
    onTaskSlider(e) { if (this.taskSheet) this.taskSheet.progress = Number(e.detail.value); },
    setTaskProgress(pp) { if (this.taskSheet) this.taskSheet.progress = pp; },
    setTaskStatus(s) { if (this.taskSheet) this.taskSheet.status = s; },
    shiftTaskDate(field, delta) {
      if (!this.taskSheet) return;
      this.taskSheet[field] = addDays(this.taskSheet[field], delta);
      if (this.taskSheet.end < this.taskSheet.start) this.taskSheet.end = this.taskSheet.start;
    },
    saveTask() {
      const t = this.taskSheet;
      if (!t) return;
      const progress = Number(t.progress) || 0;
      const status = progress >= 100 ? '已完成' : (t.status || '进行中');
      updateTask(this.projectId, t.id, { progress, status, start: t.start, end: t.end });
      addFeed(this.projectId, '更新任务「' + t.name + '」进度至 ' + progress + '%');
      this.taskSheet = null;
      toast('任务已更新并同步项目计划');
    },
    deleteTask() {
      const t = this.taskSheet;
      if (!t) return;
      uni.showModal({
        title: '删除任务', content: '确定删除「' + t.name + '」吗？',
        success: (res) => {
          if (res.confirm) {
            removeTask(this.projectId, t.id);
            this.taskSheet = null;
            toast('任务已删除');
          }
        }
      });
    },
    advanceTask(t) {
      const next = t.status === '未开始' ? '进行中' : (t.status === '进行中' ? '已完成' : '进行中');
      const progress = next === '已完成' ? 100 : (t.status === '未开始' ? Math.max(10, Number(t.progress) || 0) : Math.max(50, Number(t.progress) || 0));
      updateTask(this.projectId, t.id, { status: next, progress });
      addFeed(this.projectId, '推进任务「' + t.name + '」至' + next + '（' + progress + '%）');
      toast('任务已推进至' + next);
    },
    quickProgress(t) {
      const progress = Math.min(100, Number(t.progress || 0) + 25);
      const status = progress >= 100 ? '已完成' : '进行中';
      updateTask(this.projectId, t.id, { progress, status });
      toast('任务进度已更新至 ' + progress + '%');
    },
    onGanttChanged() {
      toast('甘特计划已同步至项目任务');
      addFeed(this.projectId, '在甘特图中调整了任务计划');
    },
    cycleRisk(r) {
      const order = ['跟进中', '已缓解', '已关闭'];
      const next = order[(order.indexOf(r.status) + 1) % order.length];
      updateRisk(r.id, { status: next });
      toast('风险状态已更新为' + next);
    },
    cycleIssue(it) {
      const order = ['待处理', '处理中', '已解决'];
      const next = order[(order.indexOf(it.status) + 1) % order.length];
      updateIssue(it.id, { status: next });
      toast('问题状态已更新为' + next);
    },
    startAcceptance() {
      updateAcceptance(this.projectId, { status: '验收中', date: today() });
      addFeed(this.projectId, '发起项目验收');
      toast('已发起项目验收');
    },
    confirmAcceptance() {
      uni.showModal({
        title: '确认验收', content: '确认验收将回写项目进度 100% 并结项，是否继续？',
        success: (res) => {
          if (res.confirm) {
            updateAcceptance(this.projectId, { status: '已验收', date: today() });
            addFeed(this.projectId, '项目验收完成，项目结项');
            toast('验收完成，项目已结项');
          }
        }
      });
    },
    askRemoveMember(m) {
      uni.showModal({
        title: '移除成员', content: '确定将「' + m.name + '」移出项目团队吗？',
        success: (res) => { if (res.confirm) { removeMember(this.projectId, m.name); toast('已移除成员 ' + m.name); } }
      });
    },
    doQuick(key) {
      this.quickSheet = false;
      if (key === 'acceptance') { this.switchTab('acceptance'); return; }
      this.openForm(key);
    },
    buildRanges(type) {
      const memberNames = this.members.map(m => m.name);
      const owners = memberNames.concat((store.db.employees || []).map(e => e.name));
      const unique = [...new Set(owners)].filter(Boolean);
      const phaseNames = this.phases.map(ph => ph.name);
      const employeeNames = (store.db.employees || []).map(e => e.name);
      const projectFiles = this.p && this.p.fileFolders ? this.p.fileFolders : ['项目文档'];
      if (type === 'task') return { owner: unique.slice(0, 20), phaseName: phaseNames };
      if (type === 'risk') return { impact: ['进度', '成本', '质量', '回款', '安全'] };
      if (type === 'doc') return { folder: projectFiles, docCategory: ['过程文档', '立项文档', '设计文档', '测试文档', '验收文档', '会议纪要'] };
      if (type === 'member') return { memberName: employeeNames.filter(n => !this.members.some(m => m.name === n)) };
      if (type === 'share') return { targetName: employeeNames.concat((store.db.departments || []).map(d => d.name)) };
      if (type === 'budget') return { budgetType: ['人工', '差旅', '采购', '报销', '其他'] };
      if (type === 'approval') return { approvalType: ['项目验收审批', '项目变更审批', '付款审批', '采购审批', '用章审批'] };
      return {};
    },
    openForm(type) {
      const ranges = this.buildRanges(type);
      const d = {};
      const p = this.p || {};
      if (type === 'task') Object.assign(d, { name: '', owner: (this.members[0] || {}).name || store.user.name, phaseName: (this.phases[0] || {}).name || '', start: today(), end: addDays(today(), 5), priority: '中' });
      if (type === 'risk') Object.assign(d, { title: '', level: '中', impact: '进度', mitigation: '' });
      if (type === 'issue') Object.assign(d, { title: '', level: '中', description: '' });
      if (type === 'cost') Object.assign(d, { type: '人工', title: '', amount: '', remark: '' });
      if (type === 'budget') Object.assign(d, { subject: '', budget: '', budgetType: '其他', remark: '' });
      if (type === 'doc') Object.assign(d, { name: '', folder: (ranges.folder || ['项目文档'])[0], docCategory: '过程文档', size: '1.2 MB' });
      if (type === 'weekly') Object.assign(d, { week: this.currentWeek(), progress: p.progress || 0, thisWeek: '', nextWeek: '', issues: '' });
      if (type === 'comm') Object.assign(d, { type: '会议', title: '', content: '', nextAction: '' });
      if (type === 'share') Object.assign(d, { targetType: '人员', targetName: (ranges.targetName || [''])[0] || '', permission: '查看' });
      if (type === 'member') Object.assign(d, { memberName: (ranges.memberName || [''])[0] || '' });
      if (type === 'progress') Object.assign(d, { progress: p.progress || 0 });
      if (type === 'approval') Object.assign(d, { approvalType: '项目变更审批', title: p.name ? p.name + ' · 项目变更审批' : '', reason: '' });
      this.form = { visible: true, type, data: d, ranges };
    },
    currentWeek() {
      const dt = new Date();
      const start = new Date(dt.getFullYear(), 0, 1);
      const week = Math.ceil((((dt - start) / 86400000) + start.getDay() + 1) / 7);
      return dt.getFullYear() + '-W' + String(week).padStart(2, '0');
    },
    closeForm() { this.form.visible = false; },
    onPick(field, e) { const arr = this.form.ranges[field] || []; this.form.data[field] = arr[Number(e.detail.value)] || this.form.data[field]; },
    onDatePick(field, e) { this.form.data[field] = e.detail.value; },
    onProgressSlider(e) { this.form.data.progress = Number(e.detail.value); },
    submitForm() {
      const d = this.form.data;
      const type = this.form.type;
      const fail = (msg) => toast(msg);
      if (type === 'task') {
        if (!d.name || !d.name.trim()) return fail('请输入任务名称');
        const ph = this.phases.find(x => x.name === d.phaseName);
        addTask(this.projectId, { name: d.name.trim(), owner: d.owner, phaseId: ph ? ph.id : '', start: d.start, end: d.end, priority: d.priority, status: '未开始', progress: 0 });
        addFeed(this.projectId, '新增任务「' + d.name.trim() + '」');
        this.closeForm(); this.switchTab('tasks'); toast('任务已创建');
        return;
      }
      if (type === 'risk') {
        if (!d.title || !d.title.trim()) return fail('请输入风险标题');
        addRisk(this.projectId, { title: d.title.trim(), level: d.level, impact: d.impact, mitigation: d.mitigation });
        addFeed(this.projectId, '新增风险「' + d.title.trim() + '」');
        this.closeForm(); this.switchTab('risk'); toast('风险已登记');
        return;
      }
      if (type === 'issue') {
        if (!d.title || !d.title.trim()) return fail('请输入问题标题');
        addIssue(this.projectId, { title: d.title.trim(), level: d.level, description: d.description });
        addFeed(this.projectId, '新增问题「' + d.title.trim() + '」');
        this.closeForm(); this.switchTab('risk'); toast('问题已登记');
        return;
      }
      if (type === 'cost') {
        if (!d.title || !d.amount) return fail('请填写成本标题与金额');
        addCost(this.projectId, { type: d.type, title: d.title.trim(), amount: Number(d.amount) || 0, remark: d.remark });
        addFeed(this.projectId, '登记成本「' + d.title.trim() + '」' + money(Number(d.amount) || 0));
        this.closeForm(); this.switchTab('finance'); toast('成本已登记');
        return;
      }
      if (type === 'budget') {
        if (!d.subject || !d.budget) return fail('请填写预算科目与金额');
        addBudget(this.projectId, { subject: d.subject.trim(), budget: Number(d.budget) || 0, types: [d.budgetType], remark: d.remark });
        addFeed(this.projectId, '新增预算科目「' + d.subject.trim() + '」');
        this.closeForm(); this.switchTab('finance'); toast('预算已新增');
        return;
      }
      if (type === 'doc') {
        if (!d.name || !d.name.trim()) return fail('请输入文档名称');
        addDoc(this.projectId, { name: d.name.trim(), category: d.docCategory, folder: d.folder, size: d.size });
        addFeed(this.projectId, '上传文档「' + d.name.trim() + '」');
        this.closeForm(); this.switchTab('docs'); this.docTab = 'docs'; toast('文档已上传');
        return;
      }
      if (type === 'weekly') {
        if (!d.week || !d.thisWeek) return fail('请填写周报周期与本周完成');
        addWeekly(this.projectId, { week: d.week.trim(), progress: Number(d.progress) || 0, thisWeek: d.thisWeek.trim(), nextWeek: d.nextWeek, issues: d.issues });
        addFeed(this.projectId, '提交周报「' + d.week.trim() + '」');
        this.closeForm(); this.switchTab('docs'); this.docTab = 'weekly'; toast('周报已创建');
        return;
      }
      if (type === 'comm') {
        if (!d.title || !d.title.trim()) return fail('请输入沟通主题');
        addComm(this.projectId, { type: d.type, title: d.title.trim(), content: d.content, nextAction: d.nextAction });
        addFeed(this.projectId, '新增沟通「' + d.title.trim() + '」');
        this.closeForm(); this.switchTab('comms'); toast('沟通记录已新增');
        return;
      }
      if (type === 'share') {
        if (!d.targetName) return fail('请选择共享对象');
        addProjectShare(this.projectId, { targetType: d.targetType, targetName: d.targetName, permission: d.permission });
        this.closeForm(); this.switchTab('share'); toast('共享设置已新增');
        return;
      }
      if (type === 'member') {
        if (!d.memberName) return fail('请选择成员');
        addMember(this.projectId, d.memberName);
        addFeed(this.projectId, '新增项目成员「' + d.memberName + '」');
        this.closeForm(); this.switchTab('team'); toast('成员已加入项目团队');
        return;
      }
      if (type === 'progress') {
        setProjectProgress(this.projectId, Number(d.progress) || 0);
        addFeed(this.projectId, '更新项目整体进度至 ' + (Number(d.progress) || 0) + '%');
        this.closeForm(); this.switchTab('overview'); toast('项目进度已更新');
        return;
      }
      if (type === 'approval') {
        if (!d.title || !d.title.trim()) return fail('请输入审批标题');
        const appr = {
          id: 'APM' + Date.now(), projectId: this.projectId, projectName: this.p.name, flowKey: 'f008',
          type: d.approvalType, title: d.title.trim(), applicant: store.user.name, dept: store.user.dept,
          amount: this.p.amount, node: '项目经理审批', status: 'pending', createdAt: today(),
          dueAt: addDays(today(), 3), reason: d.reason || ''
        };
        store.db.approvals = store.db.approvals || [];
        store.db.approvals.unshift(appr);
        store.db.notices = store.db.notices || [];
        store.db.notices.unshift({ id: 'N' + Date.now(), type: '审批', title: appr.title, detail: store.user.name + ' 发起' + d.approvalType, link: '/pages/pm/approvals/index', to: store.user.name, time: today(), read: false });
        saveDB();
        addFeed(this.projectId, '发起审批「' + appr.title + '」');
        this.closeForm(); this.switchTab('overview'); toast('审批已发起，等待项目经理处理');
      }
    }
  }
};
</script>

<style scoped>
.proj-detail { padding-bottom: calc(190rpx + env(safe-area-inset-bottom)); }
.hd-ic { width: 64rpx; height: 64rpx; border-radius: 50%; background: #fff; box-shadow: 0 4rpx 14rpx rgba(30, 70, 130, .1); display: flex; align-items: center; justify-content: center; }
.hd-img { width: 34rpx; height: 34rpx; }

/* ---------- Hero ---------- */
.hero { position: relative; overflow: hidden; margin-top: 20rpx; padding: 30rpx; border-radius: 28rpx; color: #fff; background: linear-gradient(135deg, #2f7fe0 0%, #1f5fc4 62%, #1a4fa8 100%); box-shadow: 0 16rpx 40rpx rgba(30, 90, 180, .32); }
.hero-glow { position: absolute; right: -80rpx; top: -90rpx; width: 300rpx; height: 300rpx; border-radius: 50%; background: radial-gradient(circle, rgba(255,255,255,.22), transparent 70%); }
.hero-name { font-size: 36rpx; font-weight: 700; line-height: 1.35; padding-right: 16rpx; }
.hero-code { font-size: 20rpx; color: rgba(255,255,255,.72); margin-top: 8rpx; letter-spacing: .4rpx; }
.ring { width: 132rpx; height: 132rpx; border-radius: 50%; flex: none; display: flex; align-items: center; justify-content: center; position: relative; }
.ring-in { width: 106rpx; height: 106rpx; border-radius: 50%; background: rgba(20, 66, 140, .92); display: flex; align-items: baseline; justify-content: center; padding-top: 24rpx; }
.ring-v { font-size: 44rpx; font-weight: 700; }
.ring-u { font-size: 20rpx; margin-left: 2rpx; color: rgba(255,255,255,.8); }
.hero-tags { margin-top: 18rpx; flex-wrap: wrap; }
.htag { height: 38rpx; padding: 0 14rpx; border-radius: 8rpx; background: rgba(255,255,255,.16); font-size: 20rpx; display: inline-flex; align-items: center; }
.htag.green { background: rgba(34,181,115,.28); }
.htag.orange { background: rgba(242,169,59,.3); }
.htag.red { background: rgba(228,85,95,.32); }
.hero-rows { margin-top: 18rpx; display: flex; flex-direction: column; gap: 10rpx; }
.hero-row { display: flex; align-items: center; justify-content: space-between; gap: 16rpx; }
.hero-row .hr-l { font-size: 21rpx; color: rgba(255,255,255,.66); flex: none; }
.hero-row .hr-v { font-size: 23rpx; color: #fff; font-weight: 500; }
.mini-avatar { width: 40rpx; height: 40rpx; border-radius: 50%; background: rgba(255,255,255,.24); color: #fff; font-size: 18rpx; display: flex; align-items: center; justify-content: center; flex: none; }
.mini-avatar.lg { width: 84rpx; height: 84rpx; font-size: 30rpx; }
.hero-bar { margin-top: 18rpx; height: 12rpx; border-radius: 8rpx; background: rgba(255,255,255,.22); overflow: hidden; }
.hero-fill { height: 100%; border-radius: 8rpx; background: linear-gradient(90deg, #ffffff, #bfe0ff); }
.hero-sub { font-size: 20rpx; color: rgba(255,255,255,.78); }

/* ---------- KPI ---------- */
.kpi-scroll { margin-top: 22rpx; width: 100%; white-space: nowrap; }
.kpi-row { display: flex; gap: 16rpx; padding: 0 28rpx 6rpx; }
.kpi-card { flex: none; width: 240rpx; padding: 22rpx; border-radius: 20rpx; background: #fff; box-shadow: 0 6rpx 22rpx rgba(24,60,120,.06); border: 1rpx solid #e9f0fa; display: flex; flex-direction: column; }
.kpi-card.primary { background: linear-gradient(150deg, #eaf3ff, #f7fbff); border-color: #cfe2fa; }
.kpi-card .kl { font-size: 20rpx; color: #8a99ad; }
.kv-row { margin-top: 10rpx; display: flex; align-items: baseline; gap: 8rpx; }
.kpi-card .kv { font-size: 34rpx; color: #1d2b45; line-height: 1; }
.kpi-card .krate { font-size: 20rpx; color: #169c63; font-weight: 600; }
.kpi-card .ks { margin-top: 10rpx; font-size: 18rpx; color: #9aa9bd; }
.kbar { margin-top: 12rpx; height: 8rpx; border-radius: 4rpx; background: #eef3f9; overflow: hidden; }
.kbar-fill { height: 100%; border-radius: 4rpx; }
.kbar-fill.green { background: linear-gradient(90deg, #22b573, #4ddc9f); }
.kbar-fill.blue { background: linear-gradient(90deg, #2f7fe0, #6ab0ff); }

/* ---------- 页签 ---------- */
.tab-scroll { margin-top: 22rpx; width: 100%; white-space: nowrap; }
.tabs-inner { display: flex; gap: 10rpx; padding: 0 28rpx 8rpx; }
.tab-item { flex: none; height: 62rpx; padding: 0 22rpx; border-radius: 31rpx; background: #fff; border: 1rpx solid #e6eef8; color: #5c6b81; font-size: 23rpx; display: flex; align-items: center; gap: 6rpx; }
.tab-item.active { background: #2f7fe0; border-color: #2f7fe0; color: #fff; font-weight: 600; box-shadow: 0 6rpx 16rpx rgba(47,127,224,.28); }
.tab-count { min-width: 28rpx; height: 28rpx; padding: 0 6rpx; border-radius: 14rpx; background: rgba(138,153,173,.14); color: #7c8ba1; font-size: 17rpx; display: inline-flex; align-items: center; justify-content: center; }
.tab-item.active .tab-count { background: rgba(255,255,255,.25); color: #fff; }
.tab-body { margin-top: 18rpx; }

/* ---------- 通用 ---------- */
.green-t { color: #169c63; }
.red-t { color: #d9414d; }
.blue-t { color: #2f7fe0; }
.ml12 { margin-left: 12rpx; }
.req { color: #e4555f; }
.section { margin-bottom: 24rpx; }

/* ---------- 概览 ---------- */
.stage-row { display: flex; gap: 18rpx; padding: 6rpx 0 26rpx; }
.stage-row:last-child { padding-bottom: 0; }
.stage-line { width: 20rpx; flex: none; display: flex; flex-direction: column; align-items: center; }
.stage-dot { width: 18rpx; height: 18rpx; border-radius: 50%; background: #d7e1ee; margin-top: 8rpx; flex: none; }
.stage-dot.doing { background: #2f7fe0; box-shadow: 0 0 0 6rpx rgba(47,127,224,.14); }
.stage-dot.done { background: #22b573; }
.stage-connector { flex: 1; width: 2rpx; background: #eef3f9; margin-top: 8rpx; }
.stage-main { padding-bottom: 2rpx; }
.ms-row { display: flex; align-items: center; gap: 18rpx; padding: 18rpx 0; border-bottom: 1rpx solid #f1f5fa; }
.ms-row:last-child { border-bottom: none; padding-bottom: 0; }
.ms-date { width: 92rpx; height: 82rpx; border-radius: 14rpx; background: #f4f8ff; display: flex; flex-direction: column; align-items: center; justify-content: center; flex: none; }
.ms-d { font-size: 26rpx; font-weight: 700; color: #2f7fe0; }
.ms-y { font-size: 18rpx; color: #9aa9bd; }
.risk-row { display: flex; align-items: center; gap: 16rpx; padding: 18rpx 0; border-bottom: 1rpx solid #f1f5fa; }
.risk-row:last-child { border-bottom: none; padding-bottom: 0; }
.risk-ico { width: 52rpx; height: 52rpx; border-radius: 12rpx; display: flex; align-items: center; justify-content: center; font-size: 22rpx; font-weight: 700; flex: none; }
.risk-ico.red { background: rgba(228,85,95,.12); color: #d9414d; }
.risk-ico.orange { background: rgba(242,169,59,.16); color: #cf881d; }
.risk-ico.blue { background: rgba(47,127,224,.1); color: #2f7fe0; }
.feed-row { display: flex; gap: 16rpx; padding: 16rpx 0; border-bottom: 1rpx solid #f1f5fa; }
.feed-row:last-child { border-bottom: none; padding-bottom: 0; }
.feed-dot { width: 14rpx; height: 14rpx; border-radius: 50%; background: #2f7fe0; margin-top: 10rpx; flex: none; box-shadow: 0 0 0 6rpx rgba(47,127,224,.1); }
.my-task { padding: 18rpx 0; border-bottom: 1rpx solid #f1f5fa; }
.my-task:last-child { border-bottom: none; padding-bottom: 0; }
.approval-row { display: flex; align-items: center; gap: 16rpx; padding: 18rpx 0; border-bottom: 1rpx solid #f1f5fa; }
.approval-row:last-child { border-bottom: none; padding-bottom: 0; }
.ap-ico { width: 52rpx; height: 52rpx; border-radius: 12rpx; background: rgba(242,169,59,.16); color: #cf881d; font-size: 22rpx; font-weight: 700; display: flex; align-items: center; justify-content: center; flex: none; }

/* ---------- 任务 ---------- */
.filter-scroll { max-width: 440rpx; }
.add-task-btn { flex: none; margin-left: 12rpx; }
.phase-card { margin-top: 18rpx; padding: 24rpx; }
.phase-head { padding-bottom: 4rpx; }
.phase-mark { width: 8rpx; height: 26rpx; border-radius: 4rpx; background: linear-gradient(180deg, #2f7fe0, #6ab0ff); }
.collapse-ico { font-size: 19rpx; color: #8a99ad; }
.task-list { display: flex; flex-direction: column; gap: 2rpx; }
.task-item { padding: 20rpx 0; border-bottom: 1rpx solid #f1f5fa; }
.task-item:last-child { border-bottom: none; padding-bottom: 4rpx; }
.task-name { font-size: 26rpx; font-weight: 600; color: #1d2b45; }
.task-item.is-overdue .task-name { color: #d9414d; }
.overdue-tip { margin-top: 8rpx; font-size: 19rpx; color: #d9414d; background: rgba(228,85,95,.08); border-radius: 8rpx; padding: 6rpx 12rpx; display: inline-flex; }
.task-acts .btn.xs { height: 46rpx; font-size: 20rpx; padding: 0 16rpx; border-radius: 10rpx; }

/* ---------- 财务 ---------- */
.budget-row { padding: 16rpx 0; border-bottom: 1rpx solid #f1f5fa; }
.budget-row:last-child { border-bottom: none; padding-bottom: 0; }
.cost-ico, .inv-ico, .pr-ico, .doc-ico, .pay-ico { width: 56rpx; height: 56rpx; border-radius: 14rpx; display: flex; align-items: center; justify-content: center; font-size: 22rpx; font-weight: 600; flex: none; }
.cost-ico { background: rgba(47,127,224,.1); color: #2f7fe0; }
.inv-ico { background: rgba(122,111,240,.12); color: #6a5de0; }
.pay-ico.green { background: rgba(34,181,115,.12); color: #169c63; }
.pay-ico.red { background: rgba(228,85,95,.1); color: #d9414d; }
.invoice-row, .settle-row, .contract-row, .purchase-row { display: flex; align-items: center; gap: 16rpx; padding: 18rpx 0; border-bottom: 1rpx solid #f1f5fa; }
.invoice-row:last-child, .settle-row:last-child, .contract-row:last-child, .purchase-row:last-child { border-bottom: none; padding-bottom: 0; }
.contract-row { display: block; }
.settle-row { align-items: flex-start; }
.pr-ico { background: rgba(47,127,224,.1); color: #2f7fe0; }
.pr-ico.blue { background: rgba(33,179,163,.12); color: #189d90; }
.pr-ico.purple { background: rgba(122,111,240,.12); color: #6a5de0; }

/* ---------- 风险 ---------- */
.risk-card { padding: 18rpx 0; border-bottom: 1rpx solid #f1f5fa; }
.risk-card:last-child { border-bottom: none; padding-bottom: 0; }
.risk-mitigation { margin-top: 10rpx; padding: 12rpx 16rpx; border-radius: 10rpx; background: #f7fafd; font-size: 21rpx; color: #7c8ba1; line-height: 1.5; }

/* ---------- 文件周报 ---------- */
.doc-seg { width: 100%; }
.doc-card { margin-top: 16rpx; padding: 22rpx; }
.doc-ico { background: rgba(122,111,240,.12); color: #6a5de0; }
.weekly-card { margin-top: 16rpx; padding: 24rpx; }
.weekly-sec { margin-top: 14rpx; display: flex; flex-direction: column; gap: 6rpx; }
.ws-l { font-size: 20rpx; color: #8a99ad; }
.ws-v { font-size: 22rpx; color: #5c6b81; line-height: 1.5; }

/* ---------- 验收 ---------- */
.accept-hero { padding: 22rpx; border-radius: 18rpx; background: linear-gradient(140deg, #f4f9ff, #eef5ff); border: 1rpx solid #dbe9fb; }
.accept-ico { width: 92rpx; height: 92rpx; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 36rpx; font-weight: 700; flex: none; }
.accept-ico.green { background: rgba(34,181,115,.12); color: #169c63; }
.accept-ico.orange { background: rgba(242,169,59,.16); color: #cf881d; }
.accept-step { display: flex; align-items: center; gap: 16rpx; padding: 18rpx 0; border-bottom: 1rpx solid #f1f5fa; }
.accept-step:last-child { border-bottom: none; padding-bottom: 0; }
.as-dot { width: 16rpx; height: 16rpx; border-radius: 50%; background: #d7e1ee; flex: none; }
.as-dot.done { background: #22b573; }
.as-dot.now { background: #f2a93b; box-shadow: 0 0 0 6rpx rgba(242,169,59,.14); }

/* ---------- 团队 ---------- */
.team-grid { display: flex; flex-wrap: wrap; gap: 16rpx; }
.member-card { width: calc(50% - 8rpx); padding: 22rpx; }
.member-del { font-size: 19rpx; color: #d9414d; padding: 6rpx 14rpx; border-radius: 20rpx; background: rgba(228,85,95,.08); }

/* ---------- 沟通 ---------- */
.comm-card { margin-top: 16rpx; padding: 24rpx; }
.comm-ico { height: 40rpx; padding: 0 14rpx; border-radius: 8rpx; background: rgba(47,127,224,.1); color: #2f7fe0; font-size: 20rpx; display: inline-flex; align-items: center; }
.comm-content { margin-top: 14rpx; font-size: 23rpx; color: #5c6b81; line-height: 1.6; }

/* ---------- 共享 ---------- */
.stage-tag { width: 48rpx; height: 48rpx; border-radius: 12rpx; background: #f4f8ff; color: #2f7fe0; font-size: 22rpx; font-weight: 700; display: flex; align-items: center; justify-content: center; flex: none; }
.share-ico { width: 52rpx; height: 52rpx; border-radius: 50%; background: rgba(122,111,240,.12); color: #6a5de0; font-size: 21rpx; font-weight: 600; display: flex; align-items: center; justify-content: center; flex: none; }

/* ---------- FAB ---------- */
.fab { position: fixed; right: 30rpx; bottom: calc(44rpx + env(safe-area-inset-bottom)); width: 112rpx; height: 112rpx; border-radius: 50%; background: linear-gradient(135deg, #2f7fe0, #1f5fc4); box-shadow: 0 14rpx 32rpx rgba(47,127,224,.42); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2rpx; z-index: 80; }
.fab-ico { width: 40rpx; height: 40rpx; }
.fab-txt { font-size: 17rpx; color: rgba(255,255,255,.92); letter-spacing: 1rpx; }
.quick-grid { display: flex; flex-wrap: wrap; }
.quick-item { width: 25%; display: flex; flex-direction: column; align-items: center; gap: 10rpx; padding: 16rpx 0; }
.q-ico { width: 84rpx; height: 84rpx; border-radius: 24rpx; display: flex; align-items: center; justify-content: center; }
.q-ico.blue { background: rgba(47,127,224,.1); }
.q-ico.red { background: rgba(228,85,95,.1); }
.q-ico.green { background: rgba(34,181,115,.12); }
.q-ico.orange { background: rgba(242,169,59,.14); }
.q-ico.purple { background: rgba(122,111,240,.12); }
.q-ico.teal { background: rgba(33,179,163,.12); }
.q-img { width: 40rpx; height: 40rpx; }
.q-label { font-size: 21rpx; color: #5c6b81; }
.more-row { display: flex; align-items: center; gap: 16rpx; padding: 24rpx 4rpx; border-bottom: 1rpx solid #f1f5fa; font-size: 26rpx; color: #33415c; }
.more-row:last-child { border-bottom: none; }
.more-ico { width: 34rpx; height: 34rpx; }
.more-arrow { width: 26rpx; height: 26rpx; }

/* ---------- Task sheet ---------- */
.detail-grid { display: flex; flex-wrap: wrap; gap: 18rpx 0; background: #f7fafd; border-radius: 16rpx; padding: 22rpx; }
.dg { width: 50%; display: flex; flex-direction: column; gap: 6rpx; }
.dl { font-size: 20rpx; color: #8a99ad; }
.dv { font-size: 24rpx; font-weight: 600; color: #1d2b45; }
.sheet-sec-title { font-size: 24rpx; font-weight: 700; margin: 26rpx 0 10rpx; color: #1d2b45; }
.quick-row { display: flex; gap: 12rpx; margin-top: 10rpx; }
.qbtn { flex: 1; height: 54rpx; border-radius: 10rpx; background: #f1f5fa; display: flex; align-items: center; justify-content: center; font-size: 21rpx; color: #5c6b81; }
.qbtn.on { background: #2f7fe0; color: #fff; }
.date-col { display: flex; align-items: center; justify-content: space-between; }
.date-btn { height: 48rpx; padding: 0 14rpx; border-radius: 10rpx; background: rgba(47,127,224,.1); color: #2f7fe0; font-size: 20rpx; display: flex; align-items: center; }
.date-v { font-size: 23rpx; font-weight: 600; min-width: 150rpx; text-align: center; }

/* ---------- Form ---------- */
.field { margin-bottom: 22rpx; }
.fl { display: block; font-size: 22rpx; color: #5c6b81; margin-bottom: 10rpx; }
.inp { width: 100%; min-height: 76rpx; border-radius: 14rpx; background: #f6f9fd; border: 1rpx solid #e6eef8; padding: 0 20rpx; font-size: 25rpx; color: #1d2b45; display: flex; align-items: center; }
textarea.area { min-height: 140rpx; padding: 16rpx 20rpx; line-height: 1.5; }
.picker { justify-content: space-between; padding: 0 20rpx; }
.pk-arrow { width: 24rpx; height: 24rpx; }
.chips { display: flex; flex-wrap: wrap; gap: 12rpx; }
.chips .chip { height: 56rpx; padding: 0 22rpx; border-radius: 28rpx; background: #f6f9fd; border: 1rpx solid #e4ecf6; color: #5c6b81; font-size: 22rpx; display: flex; align-items: center; }
.chips .chip.active { background: #2f7fe0; border-color: #2f7fe0; color: #fff; }
</style>
