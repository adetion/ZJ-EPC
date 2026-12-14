<template>
  <view class="app-page lead project-detail">
    <template v-if="p">
      <AppHeader title="项目全业务穿透" :subtitle="p.code + ' · ' + p.customer" back>
        <template #actions>
          <view class="icon-btn" @tap="toggleFav"><image class="hd-ico" :src="favIcon" /></view>
          <view class="icon-btn" @tap="moreVisible = true"><image class="hd-ico" :src="icons.more" /></view>
        </template>
      </AppHeader>

      <view class="page-pad detail-pad">
        <!-- ============ Hero ============ -->
        <view class="hero-card">
          <view class="hero-glow"></view>
          <view class="row between hero-head">
            <view class="grow" style="min-width:0">
              <view class="row gap12">
                <view class="health-dot" :style="{ background: healthColor(stats.health) }"></view>
                <text class="hero-name ellipsis2">{{ p.name }}</text>
              </view>
              <view class="row gap8 mt12 hero-tags">
                <StatusTag :status="p.status" />
                <text class="tag blue">{{ p.stage || '—' }}</text>
                <text class="tag gray">{{ p.type || '项目' }}</text>
                <text class="tag" :class="healthClass">{{ stats.health }}</text>
              </view>
              <view class="muted f12 mt12 ellipsis">客户 · {{ p.customer }}</view>
              <view class="muted f12 mt8 ellipsis">项目经理 {{ p.manager }} · 客户经理 {{ p.customerManager || '—' }}</view>
            </view>
            <view class="ring" :style="ringStyle">
              <view class="ring-in">
                <text class="ring-num money">{{ p.progress || 0 }}</text>
                <text class="ring-pct">%</text>
                <text class="ring-label">进度</text>
              </view>
            </view>
          </view>

          <view class="hero-kpis">
            <view v-for="k in heroKpis" :key="k.label" class="hk">
              <view class="hk-vrow">
                <text class="hk-v money" :class="k.cls">{{ k.value }}</text>
                <text v-if="k.unit" class="hk-u">{{ k.unit }}</text>
              </view>
              <text class="hk-l">{{ k.label }}</text>
              <text v-if="k.sub" class="hk-sub">{{ k.sub }}</text>
            </view>
          </view>

          <view class="hero-foot row between">
            <text class="muted f12">立项 {{ date(p.start) }} · 计划验收 {{ date(p.planAcceptDate || p.end) }}</text>
            <text class="hero-more" @tap="switchTab('biz')">经营明细 ›</text>
          </view>
        </view>

        <!-- ============ 页签 ============ -->
        <scroll-view class="ptabs-scroll" scroll-x :show-scrollbar="false" :scroll-into-view="'tab_' + tab" scroll-with-animation>
          <view class="ptabs">
            <view v-for="t in tabs" :key="t.key" :id="'tab_' + t.key" class="ptab" :class="{ active: tab === t.key }" @tap="switchTab(t.key)">
              {{ t.label }}<text v-if="t.badge" class="ptab-badge">{{ t.badge }}</text>
            </view>
          </view>
        </scroll-view>

        <!-- ============ 概览 ============ -->
        <block v-if="tab === 'overview'">
          <SectionCard title="阶段进度" more="甘特视图" @more="switchTab('gantt')">
            <view v-for="ph in stageRows" :key="ph.id" class="stage-row">
              <view class="row between">
                <view class="row gap8"><text class="f13 fw6">{{ ph.name }}</text><text v-if="ph.current" class="tag blue">当前</text></view>
                <text class="muted f12">{{ ph.progress }}%</text>
              </view>
              <view class="mt8"><ProgressBar :value="ph.progress" :color="progressColor(ph.progress)" /></view>
              <view class="row between mt8">
                <text class="muted f12">{{ date(ph.start) }} ~ {{ date(ph.end) }}</text>
                <text class="muted f12">{{ ph.status }}</text>
              </view>
            </view>
            <EmptyState v-if="!stageRows.length" text="暂无阶段计划" />
          </SectionCard>

          <SectionCard title="里程碑时间轴" :more="p.milestones.length + ' 个'">
            <view class="timeline">
              <view v-for="m in p.milestones" :key="m.id" class="tl-item" :class="{ done: m.status === '已完成' }">
                <view class="tl-line"></view>
                <view class="tl-dot"></view>
                <view class="grow" style="min-width:0">
                  <view class="row between">
                    <text class="f13 fw6 ellipsis">{{ m.name }}</text>
                    <StatusTag :status="m.status || (m.date < today() ? '已延期' : '未开始')" />
                  </view>
                  <view class="muted f12 mt4">{{ date(m.date) }} · {{ m.owner || p.manager }}</view>
                </view>
              </view>
            </view>
            <EmptyState v-if="!p.milestones.length" text="暂无里程碑" />
          </SectionCard>

          <SectionCard title="任务完成" :more="stats.taskDone + ' / ' + stats.taskTotal">
            <view class="task-stats">
              <view class="ts"><text class="tsv money">{{ stats.taskDone }}</text><text class="tsl">已完成</text></view>
              <view class="ts"><text class="tsv money">{{ stats.taskTotal - stats.taskDone }}</text><text class="tsl">进行中/待办</text></view>
              <view class="ts"><text class="tsv money" :class="{ red: stats.overdueTasks }">{{ stats.overdueTasks }}</text><text class="tsl">已逾期</text></view>
              <view class="ts"><text class="tsv money">{{ tasks.length ? Math.round(stats.taskDone / Math.max(1, stats.taskTotal) * 100) : 0 }}%</text><text class="tsl">完成率</text></view>
            </view>
            <view v-for="t in upcomingTasks" :key="t.id" class="mini-task" @tap="openTask(t)">
              <view class="row between">
                <text class="f13 ellipsis">{{ t.name }}</text>
                <StatusTag :status="t.status" />
              </view>
              <view class="muted f12 mt4">{{ t.owner }} · 截止 {{ date(t.end) }} · 进度 {{ t.progress || 0 }}%</view>
            </view>
            <EmptyState v-if="!upcomingTasks.length" text="暂无待办任务" />
          </SectionCard>

          <SectionCard title="风险与问题 TOP" :more="'共 ' + (stats.riskCount + stats.issueCount) + ' 项'" @more="switchTab('risk')">
            <view v-for="r in topRisks" :key="r.id" class="top-risk" @tap="openRisk(r)">
              <view class="row between">
                <view class="row gap8 grow" style="min-width:0">
                  <text class="tag" :class="levelCls(r.level)">{{ r.level || '中' }}</text>
                  <text class="f13 ellipsis">{{ r.title }}</text>
                </view>
                <StatusTag :status="r.status" />
              </view>
              <view class="muted f12 mt4">{{ r.impact || '项目风险' }} · 责任人 {{ r.owner || '—' }} · {{ date(r.createdAt) }}</view>
            </view>
            <view v-for="i in topIssues" :key="i.id" class="top-risk" @tap="openIssue(i)">
              <view class="row between">
                <view class="row gap8 grow" style="min-width:0">
                  <text class="tag orange">问题</text>
                  <text class="f13 ellipsis">{{ i.title }}</text>
                </view>
                <StatusTag :status="i.status" />
              </view>
              <view class="muted f12 mt4">责任人 {{ i.owner || '—' }} · 期望解决 {{ date(i.dueDate) }}</view>
            </view>
            <EmptyState v-if="!topRisks.length && !topIssues.length" text="当前无风险与问题" />
          </SectionCard>

          <SectionCard title="近期动态" more="项目动态" @more="switchTab('more')">
            <view class="timeline">
              <view v-for="f in feeds" :key="f.id" class="tl-item done">
                <view class="tl-line"></view>
                <view class="tl-dot"></view>
                <view class="grow" style="min-width:0">
                  <view class="row between">
                    <text class="f13 fw6">{{ f.user || p.manager }}<text class="tag blue ml8">{{ f.type || '动态' }}</text></text>
                    <text class="muted f12">{{ date(f.createdAt) }}</text>
                  </view>
                  <view class="f13 muted mt4 ellipsis2">{{ f.content }}</view>
                </view>
              </view>
            </view>
            <EmptyState v-if="!feeds.length" text="暂无项目动态" />
          </SectionCard>
        </block>

        <!-- ============ 进展甘特 ============ -->
        <block v-if="tab === 'gantt'">
          <SectionCard title="项目进展甘特（领导只读）" :more="tasks.length + ' 任务 · ' + p.milestones.length + ' 里程碑'">
            <GanttMobile :project="p" :editable="false" initial-view="month" @changed="onGanttChanged" />
          </SectionCard>
          <SectionCard title="计划概况">
            <view class="g-sum">
              <view class="gs"><text class="gsv money">{{ p.milestones.filter(m => m.status === '已完成').length }}</text><text class="gsl">已完成里程碑</text></view>
              <view class="gs"><text class="gsv money">{{ stats.overdueTasks }}</text><text class="gsl">逾期任务</text></view>
              <view class="gs"><text class="gsv money">{{ date(p.planAcceptDate || p.end) }}</text><text class="gsl">计划验收</text></view>
              <view class="gs"><text class="gsv money">{{ p.progress || 0 }}%</text><text class="gsl">整体进度</text></view>
            </view>
            <view class="muted f12 mt16">点击甘特任务可查看详情；支持日/周/月视图、缩放、今日定位与关键路径高亮（领导只读，不可拖动改期）。</view>
          </SectionCard>
        </block>

        <!-- ============ 经营 ============ -->
        <block v-if="tab === 'biz'">
          <SectionCard title="收款与开票趋势" more="近 6 个月">
            <LineChart :labels="trendLabels" :series="trendSeries" legend />
            <view class="trend-foot row between">
              <view class="tf"><text class="tfv money">{{ money(totalReceived) }}</text><text class="tfl">累计回款</text></view>
              <view class="tf"><text class="tfv money">{{ money(totalInvoiced) }}</text><text class="tfl">累计开票</text></view>
              <view class="tf"><text class="tfv money" :class="{ red: stats.profit < 0 }">{{ money(stats.profit) }}</text><text class="tfl">项目毛利</text></view>
            </view>
          </SectionCard>

          <SectionCard title="成本构成" :more="'累计 ' + money(stats.cost)">
            <DonutChart v-if="costDist.length" :data="costDist" :size="196" :center-value="money(stats.cost)" center-label="累计成本" />
            <EmptyState v-else text="暂无成本明细" />
            <view v-for="c in costRows" :key="c.id" class="biz-line">
              <view class="grow"><text class="f13 ellipsis">{{ c.title || c.type }}</text><text class="muted f12 ml8">{{ c.type }}</text></view>
              <text class="money f13">{{ money(c.amount) }}</text>
            </view>
          </SectionCard>

          <SectionCard title="合同清单" :more="contracts.length + ' 份'" @more="openCategory('contract')">
            <view v-for="c in contracts" :key="c.id" class="biz-row" @tap="openCategory('contract')">
              <view class="grow" style="min-width:0">
                <view class="row between"><text class="f13 fw6 ellipsis">{{ c.name }}</text><StatusTag :status="c.status" /></view>
                <view class="muted f12 mt4">{{ c.code }} · {{ c.customerName || p.customer }}</view>
              </view>
              <view class="biz-amount"><text class="money f13">{{ money(c.amount) }}</text><text class="muted f12">已收 {{ money(c.received) }}</text></view>
            </view>
            <EmptyState v-if="!contracts.length" text="暂无关联合同" />
          </SectionCard>

          <SectionCard title="收款记录" :more="payments.length + ' 笔'" @more="openCategory('payment')">
            <view v-for="x in payments" :key="x.id" class="biz-row" @tap="openCategory('payment')">
              <view class="grow" style="min-width:0">
                <view class="row between"><text class="f13 ellipsis">{{ x.contractName || '项目收款' }}</text><text class="tag green">{{ x.status || '已到账' }}</text></view>
                <view class="muted f12 mt4">{{ x.code }} · {{ date(x.date) }} · {{ x.method || '银行转账' }}</view>
              </view>
              <text class="money f13">{{ money(x.amount) }}</text>
            </view>
            <EmptyState v-if="!payments.length" text="暂无收款记录" />
          </SectionCard>

          <SectionCard title="发票记录" :more="invoices.length + ' 张'" @more="openCategory('invoice')">
            <view v-for="x in invoices" :key="x.id" class="biz-row" @tap="openCategory('invoice')">
              <view class="grow" style="min-width:0">
                <view class="row between"><text class="f13 ellipsis">{{ x.contractName || '项目发票' }}</text><text class="tag green">{{ x.status || '已开票' }}</text></view>
                <view class="muted f12 mt4">{{ x.code }} · {{ date(x.issueDate) }} · 税率 {{ x.taxRate || 6 }}%</view>
              </view>
              <text class="money f13">{{ money(x.amount) }}</text>
            </view>
            <EmptyState v-if="!invoices.length" text="暂无发票记录" />
          </SectionCard>

          <SectionCard title="结算单" :more="settlements.length + ' 份'" @more="openCategory('settle')">
            <view v-for="x in settlements" :key="x.id" class="biz-row">
              <view class="grow" style="min-width:0">
                <view class="row between"><text class="f13 ellipsis">{{ x.contractName }} · {{ x.period }}</text><StatusTag :status="x.status" /></view>
                <view class="muted f12 mt4">应收 {{ money(x.amount) }} · 已收 {{ money(x.received) }}</view>
              </view>
              <text class="money f13">{{ date(x.date) }}</text>
            </view>
            <EmptyState v-if="!settlements.length" text="暂无结算单" />
          </SectionCard>
        </block>

        <!-- ============ 风险问题 ============ -->
        <block v-if="tab === 'risk'">
          <SectionCard title="风险台账" :more="'未关闭 ' + stats.riskCount + ' 项'">
            <view v-for="r in risks" :key="r.id" :id="'risk_' + r.id" class="risk-card" @tap="openRisk(r)">
              <view class="row between">
                <view class="row gap8 grow" style="min-width:0">
                  <text class="tag" :class="levelCls(r.level)">{{ r.level || '中' }}风险</text>
                  <text class="f13 fw6 ellipsis">{{ r.title }}</text>
                </view>
                <StatusTag :status="r.status" />
              </view>
              <view class="muted f12 mt8">影响 {{ r.impact || '—' }} · 责任人 {{ r.owner || '—' }} · 概率 {{ r.probability || 0 }}%</view>
              <view class="f12 muted mt4 ellipsis2">{{ r.mitigation || '暂无应对措施' }}</view>
            </view>
            <EmptyState v-if="!risks.length" text="暂无风险台账" />
          </SectionCard>

          <SectionCard title="问题清单" :more="'未解决 ' + stats.issueCount + ' 项'">
            <view v-for="i in issues" :key="i.id" :id="'issue_' + i.id" class="risk-card" @tap="openIssue(i)">
              <view class="row between">
                <view class="row gap8 grow" style="min-width:0">
                  <text class="tag orange">问题</text>
                  <text class="f13 fw6 ellipsis">{{ i.title }}</text>
                </view>
                <StatusTag :status="i.status" />
              </view>
              <view class="muted f12 mt8">责任人 {{ i.owner || '—' }} · 期望解决 {{ date(i.dueDate) }}</view>
            </view>
            <EmptyState v-if="!issues.length" text="暂无问题记录" />
          </SectionCard>
        </block>

        <!-- ============ 团队 ============ -->
        <block v-if="tab === 'team'">
          <SectionCard title="项目团队" :more="members.length + ' 人'">
            <view class="member-grid">
              <view v-for="m in members" :key="m.name" class="member-card" @tap="openMember(m)">
                <view class="avatar" :style="{ background: avatarColor(m.name) }">{{ (m.name || '陈').slice(-1) }}</view>
                <view class="grow" style="min-width:0">
                  <view class="f13 fw6 ellipsis">{{ m.name }}</view>
                  <view class="muted f12 ellipsis">{{ m.role }}</view>
                  <view class="muted f12 ellipsis">{{ m.dept }}</view>
                </view>
              </view>
            </view>
            <EmptyState v-if="!members.length" text="暂无团队成员" />
          </SectionCard>

          <SectionCard title="团队任务负荷" :more="tasks.length + ' 项任务'">
            <view v-for="m in members" :key="'w' + m.name" class="biz-row" @tap="openMember(m)">
              <view class="grow" style="min-width:0">
                <view class="row between"><text class="f13">{{ m.name }}</text><text class="muted f12">{{ ownerTasks(m.name).length }} 项</text></view>
                <view class="mt8"><ProgressBar :value="ownerRate(m.name)" :color="progressColor(ownerRate(m.name))" /></view>
              </view>
            </view>
          </SectionCard>
        </block>

        <!-- ============ 审批 ============ -->
        <block v-if="tab === 'approval'">
          <SectionCard title="待我决策" :more="pendingApprovals.length + ' 项'">
            <view v-for="a in pendingApprovals" :key="a.id" :id="'ap_' + a.id" class="apv-card">
              <view class="row between">
                <view class="row gap8 grow" style="min-width:0">
                  <text class="tag blue">{{ a.type }}</text>
                  <text class="f13 fw6 ellipsis">{{ a.title }}</text>
                </view>
                <text class="tag orange">待审批</text>
              </view>
              <view class="muted f12 mt8">申请人 {{ a.applicant }} · 当前节点 {{ a.node }} · 截止 {{ date(a.dueAt) }}</view>
              <view class="muted f12 mt4 ellipsis2">事由：{{ a.reason || '—' }}</view>
              <view class="apv-actions">
                <button class="btn sm primary" @tap.stop="goApproval(a)">审批决策</button>
                <button class="btn sm" @tap.stop="openApproval(a)">查看详情</button>
              </view>
            </view>
            <EmptyState v-if="!pendingApprovals.length" text="项目暂无待审批事项" />
          </SectionCard>

          <SectionCard title="审批历史" :more="approvalsAll.length + ' 条'">
            <view v-for="a in approvalsAll" :key="'h' + a.id" class="apv-line" @tap="openApproval(a)">
              <view class="grow" style="min-width:0">
                <view class="row between"><text class="f13 ellipsis">{{ a.type }}</text><StatusTag :status="a.status === 'pending' ? '待审批' : a.status === 'approved' ? '已通过' : '已驳回'" /></view>
                <view class="muted f12 mt4">{{ a.applicant }} · {{ a.node }} · {{ date(a.createdAt) }}</view>
              </view>
              <text class="tag gray">{{ a.id }}</text>
            </view>
            <EmptyState v-if="!approvalsAll.length" text="暂无审批记录" />
          </SectionCard>
        </block>

        <!-- ============ 更多 ============ -->
        <block v-if="tab === 'more'">
          <SectionCard title="业务穿透" more="分组卡片">
            <view class="more-grid">
              <view v-for="m in moreCards" :key="m.key" :id="'more_' + m.key" class="more-card" @tap="openCategory(m.key)">
                <view class="row between">
                  <text class="mc-label">{{ m.label }}</text>
                  <text class="mc-count money">{{ m.count }}</text>
                </view>
                <view class="muted f12 mt8 ellipsis">{{ m.sub }}</view>
                <view class="mc-arrow">查看明细 ›</view>
              </view>
            </view>
          </SectionCard>

          <SectionCard title="项目档案">
            <view class="list-row">
              <text class="muted f13 grow">项目编码</text><text class="f13 mono">{{ p.code }}</text>
            </view>
            <view class="list-row">
              <text class="muted f13 grow">项目类型</text><text class="f13">{{ p.type || '—' }}</text>
            </view>
            <view class="list-row">
              <text class="muted f13 grow">立项 / 计划验收</text><text class="f13">{{ date(p.start) }} ~ {{ date(p.planAcceptDate || p.end) }}</text>
            </view>
            <view class="list-row">
              <text class="muted f13 grow">预算 / 累计成本</text><text class="f13 money">{{ money(p.budget) }} / {{ money(stats.cost) }}</text>
            </view>
            <view class="list-row">
              <text class="muted f13 grow">验收状态</text><StatusTag :status="(p.acceptance && p.acceptance.status) || '待验收'" />
            </view>
          </SectionCard>
        </block>

        <view class="bar-space"></view>
      </view>

      <!-- ============ 固定决策操作条 ============ -->
      <view class="act-bar">
        <view class="act" id="act_opinion" @tap="openOpinion">
          <image class="act-ico" :src="icons.edit" /><text>发起批示</text>
        </view>
        <view class="act" id="act_contract" @tap="openContracts">
          <image class="act-ico" :src="icons.doc" /><text>查看合同</text>
        </view>
        <view class="act" id="act_payment" @tap="openPayments">
          <image class="act-ico" :src="icons.money" /><text>查看回款</text>
        </view>
        <view class="act primary" id="act_gantt" @tap="switchTab('gantt')">
          <image class="act-ico light" :src="icons.gantt" /><text>进入甘特</text>
        </view>
      </view>

      <!-- ============ 通用详情弹层 ============ -->
      <BottomSheet :visible="sheet.visible" :title="sheet.title" :subtitle="sheet.subtitle" @close="closeSheet">
        <!-- 通用记录 -->
        <view v-if="sheet.kind === 'record'">
          <view class="detail-grid">
            <view v-for="f in sheet.fields" :key="f.label" class="dg"><text class="dl">{{ f.label }}</text><text class="dv">{{ f.value }}</text></view>
          </view>
          <view v-if="sheet.items && sheet.items.length" class="sheet-list">
            <view v-for="(it, i) in sheet.items" :key="i" class="sheet-li">
              <view class="grow" style="min-width:0"><text class="sl-t ellipsis">{{ it.title }}</text><text class="sl-d ellipsis">{{ it.desc }}</text></view>
              <text class="sl-v" :class="it.cls || ''">{{ it.value }}</text>
            </view>
          </view>
          <view class="sheet-actions"><button class="btn" @tap="closeSheet">关闭</button></view>
        </view>

        <!-- 列表 -->
        <view v-else-if="sheet.kind === 'list'">
          <view v-if="sheet.items && sheet.items.length" class="sheet-list">
            <view v-for="(it, i) in sheet.items" :key="i" class="sheet-li">
              <view class="grow" style="min-width:0"><text class="sl-t ellipsis">{{ it.title }}</text><text class="sl-d ellipsis">{{ it.desc }}</text></view>
              <view class="sl-right"><text class="sl-v money">{{ it.value }}</text><text v-if="it.tag" class="tag" :class="it.tagCls || 'gray'">{{ it.tag }}</text></view>
            </view>
          </view>
          <EmptyState v-else text="暂无相关记录" />
          <view class="sheet-actions"><button class="btn" @tap="closeSheet">关闭</button></view>
        </view>

        <!-- 风险 -->
        <view v-else-if="sheet.kind === 'risk'">
          <view class="detail-grid">
            <view class="dg"><text class="dl">风险等级</text><text class="dv">{{ sheet.data.level || '中' }}</text></view>
            <view class="dg"><text class="dl">当前状态</text><text class="dv">{{ sheet.data.status }}</text></view>
            <view class="dg"><text class="dl">责任人</text><text class="dv">{{ sheet.data.owner || '—' }}</text></view>
            <view class="dg"><text class="dl">发生概率</text><text class="dv">{{ sheet.data.probability || 0 }}%</text></view>
            <view class="dg"><text class="dl">影响维度</text><text class="dv">{{ sheet.data.impact || '—' }}</text></view>
            <view class="dg"><text class="dl">提出日期</text><text class="dv">{{ date(sheet.data.createdAt) }}</text></view>
          </view>
          <view class="sheet-block"><text class="dl">应对措施</text><text class="f13 mt8">{{ sheet.data.mitigation || '暂无应对措施' }}</text></view>
          <view class="sheet-actions">
            <button class="btn" @tap="closeSheet">关闭</button>
            <button class="btn" @tap="decideRisk('已缓解')">标记已缓解</button>
            <button class="btn danger" @tap="decideRisk('已关闭')">关闭风险</button>
          </view>
        </view>

        <!-- 问题 -->
        <view v-else-if="sheet.kind === 'issue'">
          <view class="detail-grid">
            <view class="dg"><text class="dl">问题级别</text><text class="dv">{{ sheet.data.level || '中' }}</text></view>
            <view class="dg"><text class="dl">当前状态</text><text class="dv">{{ sheet.data.status }}</text></view>
            <view class="dg"><text class="dl">责任人</text><text class="dv">{{ sheet.data.owner || '—' }}</text></view>
            <view class="dg"><text class="dl">期望解决</text><text class="dv">{{ date(sheet.data.dueDate) }}</text></view>
          </view>
          <view v-if="sheet.data.description" class="sheet-block"><text class="dl">问题描述</text><text class="f13 mt8">{{ sheet.data.description }}</text></view>
          <view class="sheet-actions">
            <button class="btn" @tap="closeSheet">关闭</button>
            <button class="btn primary" @tap="decideIssue('已解决')">标记已解决</button>
          </view>
        </view>

        <!-- 成员 -->
        <view v-else-if="sheet.kind === 'member'">
          <view class="detail-grid">
            <view class="dg"><text class="dl">成员</text><text class="dv">{{ sheet.data.name }}</text></view>
            <view class="dg"><text class="dl">项目角色</text><text class="dv">{{ sheet.data.role }}</text></view>
            <view class="dg"><text class="dl">所属部门</text><text class="dv">{{ sheet.data.dept }}</text></view>
            <view class="dg"><text class="dl">联系电话</text><text class="dv">{{ sheet.data.phone || '—' }}</text></view>
          </view>
          <view class="sheet-block"><text class="dl">参与任务（{{ sheet.items.length }} 项）</text></view>
          <view v-if="sheet.items.length" class="sheet-list">
            <view v-for="(it, i) in sheet.items" :key="i" class="sheet-li">
              <view class="grow" style="min-width:0"><text class="sl-t ellipsis">{{ it.title }}</text><text class="sl-d ellipsis">{{ it.desc }}</text></view>
              <text class="tag" :class="it.tagCls">{{ it.tag }}</text>
            </view>
          </view>
          <EmptyState v-else text="暂无参与任务" />
          <view class="sheet-actions"><button class="btn" @tap="closeSheet">关闭</button></view>
        </view>

        <!-- 审批 -->
        <view v-else-if="sheet.kind === 'approval'">
          <view class="detail-grid">
            <view class="dg"><text class="dl">审批类型</text><text class="dv">{{ sheet.data.type }}</text></view>
            <view class="dg"><text class="dl">当前节点</text><text class="dv">{{ sheet.data.node }}</text></view>
            <view class="dg"><text class="dl">申请人</text><text class="dv">{{ sheet.data.applicant }}</text></view>
            <view class="dg"><text class="dl">申请日期</text><text class="dv">{{ date(sheet.data.createdAt) }}</text></view>
          </view>
          <view class="sheet-block"><text class="dl">申请事由</text><text class="f13 mt8">{{ sheet.data.reason || '—' }}</text></view>
          <view v-if="sheet.data.history && sheet.data.history.length" class="sheet-block">
            <text class="dl">审批轨迹</text>
            <view v-for="(h, i) in sheet.data.history" :key="i" class="apv-line" style="cursor: default">
              <view class="grow"><text class="f13">{{ h.node }} · {{ h.user }}</text><view class="muted f12">{{ h.time }} · {{ h.action }}</view></view>
            </view>
          </view>
          <view class="sheet-actions">
            <button class="btn" @tap="closeSheet">关闭</button>
            <button class="btn primary" @tap="goApproval(sheet.data)">进入审批决策</button>
          </view>
        </view>

        <!-- 发起批示 -->
        <view v-else-if="sheet.kind === 'opinion'">
          <view class="muted f12">批示对象：{{ p.name }} · {{ p.code }}</view>
          <textarea v-model="opinion" class="opinion-input" data-opinion placeholder="请输入批示意见（如：同意推进，请重点控制回款风险）" />
          <view class="quick-op">
            <view v-for="o in quickOpinions" :key="o" class="qo" :class="{ on: opinion === o }" @tap="opinion = o">{{ o }}</view>
          </view>
          <view v-if="pendingApprovals.length" class="op-approvals">
            <view class="sheet-block"><text class="dl">关联待审批事项（提交批示将同意该审批）</text></view>
            <view v-for="a in pendingApprovals" :key="a.id" class="op-ap" :class="{ on: selectedApprovalId === a.id }" @tap="selectedApprovalId = a.id">
              <view class="grow" style="min-width:0"><text class="f13 ellipsis">{{ a.type }}</text><view class="muted f12 ellipsis">{{ a.title }} · {{ a.applicant }}</view></view>
              <view class="radio" :class="{ on: selectedApprovalId === a.id }"></view>
            </view>
          </view>
          <view v-else class="muted f12 mt16">项目当前暂无待审批事项，提交批示仅记录领导意见。</view>
          <view class="sheet-actions">
            <button class="btn" @tap="closeSheet">取消</button>
            <button class="btn primary" data-submit-opinion @tap="submitOpinion">提交批示</button>
          </view>
        </view>
      </BottomSheet>

      <!-- 更多操作 -->
      <BottomSheet :visible="moreVisible" title="更多操作" :subtitle="p.code" @close="moreVisible = false">
        <view class="more-actions">
          <view class="ma" @tap="toggleFav"><text class="ma-t">{{ p.favorite ? '取消收藏项目' : '收藏项目' }}</text><text class="ma-d">在项目穿透列表中优先关注</text></view>
          <view class="ma" @tap="copyCode"><text class="ma-t">复制项目编码</text><text class="ma-d">{{ p.code }}</text></view>
          <view class="ma" @tap="goApprovals"><text class="ma-t">审批中心</text><text class="ma-d">查看全部待办审批</text></view>
          <view class="ma" @tap="goAlerts"><text class="ma-t">风险预警中心</text><text class="ma-d">查看集团项目风险预警</text></view>
          <view class="ma" @tap="goHome"><text class="ma-t">返回决策驾驶舱</text><text class="ma-d">回到领导首页</text></view>
        </view>
      </BottomSheet>
    </template>

    <template v-else>
      <AppHeader title="项目详情" back />
      <view class="page-pad"><EmptyState text="项目不存在或已归档" /></view>
    </template>
  </view>
</template>

<script>
import AppHeader from '../../../components/AppHeader.vue';
import SectionCard from '../../../components/SectionCard.vue';
import StatusTag from '../../../components/StatusTag.vue';
import ProgressBar from '../../../components/ProgressBar.vue';
import EmptyState from '../../../components/EmptyState.vue';
import BottomSheet from '../../../components/BottomSheet.vue';
import GanttMobile from '../../../components/GanttMobile.vue';
import LineChart from '../../../components/charts/LineChart.vue';
import DonutChart from '../../../components/charts/DonutChart.vue';
import {
  store, projects, projectById, projectStats, projectPhases, projectStages, projectMembers,
  projectRisks, projectIssues, projectContracts, projectPayments, projectInvoices, projectCosts,
  projectBudgets, projectDocs, projectWeekly, projectComms, projectTravels, projectSettlements,
  projectShares, projectApprovals, projectFeeds, approve, updateRisk, updateIssue,
  updateProject, toast, navigate
} from '../../../store/index.js';
import { money, date, today, statusColor, healthColor, avatarColor, progressColor } from '../../../utils/format.js';
import { icon } from '../../../utils/icons.js';

const COST_COLORS = ['#4FA3FF', '#4DDC9F', '#F5C86B', '#FF8B94', '#B49CFF', '#59D5F0'];

export default {
  name: 'LeadProjectDetail',
  components: { AppHeader, SectionCard, StatusTag, ProgressBar, EmptyState, BottomSheet, GanttMobile, LineChart, DonutChart },
  data() {
    return {
      mode: store.mode,
      id: '',
      tab: 'overview',
      opinion: '',
      selectedApprovalId: '',
      moreVisible: false,
      sheet: { visible: false, kind: '', title: '', subtitle: '', fields: [], items: [], data: null },
      quickOpinions: ['同意推进，请关注回款风险', '同意，请确保交付质量', '请加快进度，按节点交付', '暂缓，请补充说明后上报'],
      icons: {
        more: icon('more', '#cfe2ff', 2, 34),
        edit: icon('edit', '#cfe2ff', 2, 32),
        doc: icon('doc', '#cfe2ff', 2, 32),
        money: icon('money', '#cfe2ff', 2, 32),
        gantt: icon('gantt', '#eaf2ff', 2, 32),
        starOn: icon('star', '#F5C86B', 2, 34),
        starOff: icon('star', '#cfe2ff', 2, 34)
      }
    };
  },
  computed: {
    p() { return projectById(this.id) || null; },
    px() { return this.p ? (this.p.short ? this.p : { ...this.p, short: this.p.name }) : null; },
    stats() { return this.px ? projectStats(this.px) : null; },
    tasks() { return (this.p && this.p.tasks) || []; },
    risks() { return this.p ? projectRisks(this.p) : []; },
    issues() { return this.p ? projectIssues(this.p) : []; },
    contracts() { return this.px ? projectContracts(this.px) : []; },
    payments() { return this.px ? projectPayments(this.px) : []; },
    invoices() { return this.px ? projectInvoices(this.px) : []; },
    costs() { return this.p ? projectCosts(this.p) : []; },
    settlements() { return this.p ? projectSettlements(this.p) : []; },
    docs() { return this.p ? projectDocs(this.p) : []; },
    weekly() { return this.p ? projectWeekly(this.p) : []; },
    comms() { return this.p ? projectComms(this.p) : []; },
    travels() { return this.p ? projectTravels(this.p) : []; },
    budgets() { return this.p ? projectBudgets(this.p) : []; },
    shares() { return this.p ? projectShares(this.p) : []; },
    members() { return this.p ? projectMembers(this.p) : []; },
    feeds() {
      if (!this.p) return [];
      return projectFeeds(this.p).slice().sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || ''))).slice(0, 6);
    },
    approvalsAll() {
      if (!this.p) return [];
      return projectApprovals(this.p).slice().sort((a, b) => {
        const pa = a.status === 'pending' ? 0 : 1, pb = b.status === 'pending' ? 0 : 1;
        return pa - pb || String(b.createdAt || '').localeCompare(String(a.createdAt || ''));
      });
    },
    pendingApprovals() { return this.approvalsAll.filter(a => a.status === 'pending'); },
    favIcon() { return this.p && this.p.favorite ? this.icons.starOn : this.icons.starOff; },
    healthClass() { return this.stats && this.stats.health === '风险' ? 'red' : this.stats && this.stats.health === '关注' ? 'orange' : 'green'; },
    ringStyle() {
      const v = Math.max(0, Math.min(100, Number(this.p && this.p.progress) || 0));
      const deg = v * 3.6;
      const color = v >= 80 ? '#4DDC9F' : v >= 50 ? '#5EA8FF' : '#F5C86B';
      return { background: 'conic-gradient(' + color + ' ' + deg + 'deg, rgba(120,170,240,.16) ' + deg + 'deg)' };
    },
    heroKpis() {
      const s = this.stats;
      return [
        { label: '合同额', value: money(s.amount), sub: '合同 ' + s.contractCount + ' 份' },
        { label: '已回款', value: money(s.received), sub: '回款率 ' + Math.round(s.receivedRate) + '%' },
        { label: '已开票', value: money(s.invoiced), sub: '开票率 ' + Math.round(s.invoicedRate) + '%' },
        { label: '累计成本', value: money(s.cost), sub: '成本率 ' + Math.round(s.costRate) + '%' },
        { label: '项目毛利', value: money(s.profit), cls: s.profit < 0 ? 'red' : 'green', sub: '按合同额-成本' },
        { label: '待审批', value: s.pendingApprovals, unit: '项', cls: s.pendingApprovals ? 'gold' : '', sub: '待我决策' }
      ];
    },
    stageRows() {
      if (!this.p) return [];
      const ph = projectPhases(this.p);
      if (ph.length) {
        const curIdx = ph.findIndex(x => (x.progress || 0) < 100);
        return ph.map((x, i) => ({ id: x.id, name: x.name, start: x.start, end: x.end, progress: Number(x.progress) || 0, current: i === curIdx, status: (Number(x.progress) || 0) >= 100 ? '已完成' : (i === curIdx ? '进行中' : '未开始') }));
      }
      return projectStages(this.p).map(x => ({ id: x.id, name: x.name, start: x.planDate, end: x.planDate, progress: x.status === '已完成' ? 100 : 0, status: x.status || '未开始' }));
    },
    upcomingTasks() {
      return this.tasks.filter(t => t.status !== '已完成').slice().sort((a, b) => String(a.end || '').localeCompare(String(b.end || ''))).slice(0, 5);
    },
    topRisks() {
      return this.risks.filter(r => r.status !== '已关闭' && r.status !== '已缓解').slice()
        .sort((a, b) => (b.level === '高' ? 2 : b.level === '中' ? 1 : 0) - (a.level === '高' ? 2 : a.level === '中' ? 1 : 0)).slice(0, 3);
    },
    topIssues() { return this.issues.filter(i => i.status !== '已解决').slice(0, 3); },
    trendMonths() {
      const out = [];
      const now = new Date();
      for (let i = 5; i >= 0; i--) { const d = new Date(now.getFullYear(), now.getMonth() - i, 1); out.push({ label: (d.getMonth() + 1) + '月', key: d.toISOString().slice(0, 7) }); }
      return out;
    },
    trendLabels() { return this.trendMonths.map(m => m.label); },
    trendSeries() {
      const months = this.trendMonths.map(m => m.key);
      const pay = months.map(m => +(this.payments.filter(x => (x.type === '收款' || !x.type) && String(x.date || '').slice(0, 7) === m).reduce((s, x) => s + (x.amount || 0), 0) / 10000).toFixed(1));
      const inv = months.map(m => +(this.invoices.filter(x => String(x.issueDate || '').slice(0, 7) === m).reduce((s, x) => s + (x.amount || 0), 0) / 10000).toFixed(1));
      return [{ name: '回款', data: pay, color: '#4FA3FF' }, { name: '开票', data: inv, color: '#F5C86B' }];
    },
    totalReceived() { return this.payments.filter(x => x.type === '收款' || !x.type).reduce((s, x) => s + (x.amount || 0), 0); },
    totalInvoiced() { return this.invoices.reduce((s, x) => s + (x.amount || 0), 0); },
    costDist() {
      const map = {};
      this.costs.forEach(c => { const k = c.type || '其他'; map[k] = (map[k] || 0) + (Number(c.amount) || 0); });
      return Object.keys(map).filter(k => map[k] > 0).map((k, i) => ({ name: k + '成本', value: +(map[k] / 10000).toFixed(1), color: COST_COLORS[i % COST_COLORS.length] }));
    },
    costRows() { return this.costs.slice().sort((a, b) => (b.amount || 0) - (a.amount || 0)).slice(0, 5); },
    purchaseRequests() {
      if (!this.p) return [];
      return (store.db.purchaseRequests || []).filter(x => x.projectId === this.p.id || x.projectName === this.p.name);
    },
    purchaseOrders() {
      if (!this.p) return [];
      return (store.db.purchaseOrders || []).filter(x => x.projectId === this.p.id || x.projectName === this.p.name);
    },
    tabs() {
      const s = this.stats || {};
      return [
        { key: 'overview', label: '概览' },
        { key: 'gantt', label: '进展甘特' },
        { key: 'biz', label: '经营' },
        { key: 'risk', label: '风险问题', badge: (s.riskCount || 0) + (s.issueCount || 0) },
        { key: 'team', label: '团队' },
        { key: 'approval', label: '审批', badge: (s.pendingApprovals || 0) },
        { key: 'more', label: '更多' }
      ];
    },
    moreCards() {
      const s = this.stats || {};
      return [
        { key: 'contract', label: '合同', count: this.contracts.length, sub: '合同额 ' + money(s.amount) },
        { key: 'payment', label: '收款', count: this.payments.length, sub: '回款 ' + money(s.received) },
        { key: 'invoice', label: '发票', count: this.invoices.length, sub: '已开票 ' + money(s.invoiced) },
        { key: 'settle', label: '结算', count: this.settlements.length, sub: this.settlements.length ? this.settlements[0].status : '暂无结算单' },
        { key: 'purchase', label: '采购', count: this.purchaseRequests.length + this.purchaseOrders.length, sub: '需求 ' + this.purchaseRequests.length + ' · 订单 ' + this.purchaseOrders.length },
        { key: 'budget', label: '预算', count: this.budgets.length, sub: '预算 ' + money(this.p.budget) },
        { key: 'doc', label: '文档', count: this.docs.length, sub: this.docs.length ? this.docs[0].name : '暂无文档' },
        { key: 'weekly', label: '周报', count: this.weekly.length, sub: this.weekly.length ? this.weekly[0].week : '暂无周报' },
        { key: 'acceptance', label: '验收', count: (this.p.acceptance && this.p.acceptance.files) ? this.p.acceptance.files.length : 0, sub: (this.p.acceptance && this.p.acceptance.status) || '待验收' },
        { key: 'comm', label: '交流', count: this.comms.length, sub: this.comms.length ? this.comms[0].type : '暂无交流记录' },
        { key: 'travel', label: '差旅', count: this.travels.length, sub: '费用 ' + money(this.travels.reduce((a, b) => a + (b.amount || 0), 0)) },
        { key: 'share', label: '共享', count: this.shares.length, sub: '查看/编辑/管理授权' }
      ];
    }
  },
  onLoad(q) {
    this.id = (q && q.id) || (projects()[0] || {}).id || '';
  },
  methods: {
    money, date, today, statusColor, healthColor, avatarColor, progressColor,
    levelCls(l) { return l === '高' ? 'red' : l === '中' ? 'orange' : 'gray'; },
    switchTab(key) { this.tab = key; },
    toggleFav() {
      if (!this.p) return;
      updateProject(this.p.id, { favorite: !this.p.favorite });
      toast(this.p.favorite ? '已取消收藏' : '已收藏项目');
    },
    onGanttChanged() { toast('项目计划已更新'); },
    ownerTasks(name) { return this.tasks.filter(t => t.owner === name); },
    ownerRate(name) {
      const rows = this.ownerTasks(name);
      if (!rows.length) return 0;
      return Math.round(rows.reduce((s, t) => s + (Number(t.progress) || (t.status === '已完成' ? 100 : 0)), 0) / rows.length);
    },
    closeSheet() { this.sheet = { visible: false, kind: '', title: '', subtitle: '', fields: [], items: [], data: null }; },
    openTask(t) {
      this.sheet = {
        visible: true, kind: 'record', title: t.name, subtitle: '项目任务', data: t,
        fields: [
          { label: '负责人', value: t.owner || '—' }, { label: '任务状态', value: t.status || '—' },
          { label: '开始日期', value: date(t.start) }, { label: '截止日期', value: date(t.end) },
          { label: '优先级', value: t.priority || '中' }, { label: '当前进度', value: (t.progress || 0) + '%' }
        ],
        items: []
      };
    },
    openRisk(r) {
      this.sheet = { visible: true, kind: 'risk', title: r.title, subtitle: '项目风险 · ' + (r.level || '中') + '风险', data: r, fields: [], items: [] };
    },
    openIssue(i) {
      this.sheet = { visible: true, kind: 'issue', title: i.title, subtitle: '项目问题', data: i, fields: [], items: [] };
    },
    openMember(m) {
      const rows = this.ownerTasks(m.name).map(t => ({ title: t.name, desc: date(t.start) + ' ~ ' + date(t.end), tag: t.status, tagCls: t.status === '已完成' ? 'green' : 'blue' }));
      this.sheet = { visible: true, kind: 'member', title: m.name, subtitle: m.role + ' · ' + m.dept, data: m, fields: [], items: rows };
    },
    openApproval(a) {
      if (!a) return;
      this.sheet = { visible: true, kind: 'approval', title: a.title, subtitle: a.type + ' · ' + a.id, data: a, fields: [], items: [] };
    },
    goApproval(a) {
      if (!a) return;
      navigate('/pages/lead/approval/detail?id=' + a.id);
    },
    goApprovals() { this.moreVisible = false; navigate('/pages/lead/approvals/index'); },
    goAlerts() { this.moreVisible = false; uni.reLaunch({ url: '/pages/lead/alerts/index' }); },
    goHome() { this.moreVisible = false; uni.reLaunch({ url: '/pages/lead/home/index' }); },
    copyCode() {
      this.moreVisible = false;
      uni.setClipboardData({ data: this.p ? this.p.code : '', success: () => toast('项目编码已复制') });
    },
    openContracts() { this.openCategory('contract'); },
    openPayments() { this.openCategory('payment'); },
    openCategory(key) {
      const p = this.p;
      let title = '';
      let items = [];
      let subtitle = '';
      if (key === 'contract') {
        title = '合同清单';
        items = this.contracts.map(c => ({ title: c.name, desc: c.code + ' · ' + date(c.signDate), value: money(c.amount), tag: c.status, tagCls: 'blue' }));
        subtitle = this.contracts.length + ' 份合同 · 合计 ' + money(this.stats.amount);
      } else if (key === 'payment') {
        title = '收款记录';
        items = this.payments.map(x => ({ title: x.contractName || '项目收款', desc: (x.code || '') + ' · ' + date(x.date) + ' · ' + (x.method || '银行转账'), value: money(x.amount), tag: x.status || '已到账', tagCls: 'green' }));
        subtitle = this.payments.length + ' 笔 · 累计 ' + money(this.stats.received);
      } else if (key === 'invoice') {
        title = '发票记录';
        items = this.invoices.map(x => ({ title: x.contractName || '项目发票', desc: (x.code || '') + ' · ' + date(x.issueDate) + ' · 税率 ' + (x.taxRate || 6) + '%', value: money(x.amount), tag: x.status || '已开票', tagCls: 'green' }));
        subtitle = this.invoices.length + ' 张 · 累计 ' + money(this.stats.invoiced);
      } else if (key === 'settle') {
        title = '结算单';
        items = this.settlements.map(x => ({ title: (x.contractName || '') + ' · ' + (x.period || ''), desc: '应收 ' + money(x.amount) + ' · 已收 ' + money(x.received) + ' · ' + date(x.date), value: '', tag: x.status, tagCls: 'orange' }));
        subtitle = this.settlements.length + ' 份结算单';
      } else if (key === 'purchase') {
        title = '采购需求与订单';
        items = this.purchaseRequests.map(x => ({ title: x.title, desc: '需求 ' + x.code + ' · ' + (x.applicant || '') + ' · ' + date(x.createdAt), value: money(x.amount), tag: x.status, tagCls: 'blue' }))
          .concat(this.purchaseOrders.map(x => ({ title: x.title, desc: '订单 ' + x.code + ' · ' + (x.supplierName || ''), value: money(x.amount), tag: x.status, tagCls: 'green' })));
        subtitle = '需求 ' + this.purchaseRequests.length + ' 条 · 订单 ' + this.purchaseOrders.length + ' 条';
      } else if (key === 'budget') {
        title = '预算科目';
        items = this.budgets.map(x => ({ title: x.subject, desc: (x.types || []).join(' / ') + ' · ' + (x.remark || ''), value: money(x.budget), tag: '预算', tagCls: 'purple' }));
        subtitle = this.budgets.length + ' 个科目 · 预算合计 ' + money(this.stats.budget);
      } else if (key === 'doc') {
        title = '项目文档';
        items = this.docs.map(x => ({ title: x.name, desc: (x.category || '') + ' · ' + (x.uploader || '') + ' · ' + date(x.uploadDate), value: x.size || '', tag: x.status, tagCls: 'blue' }));
        subtitle = this.docs.length + ' 份文档';
      } else if (key === 'weekly') {
        title = '项目周报';
        items = this.weekly.map(x => ({ title: x.week + ' · ' + (x.author || ''), desc: x.thisWeek || '', value: (x.progress || 0) + '%', tag: x.status, tagCls: 'orange' }));
        subtitle = this.weekly.length + ' 份周报';
      } else if (key === 'acceptance') {
        title = '项目验收';
        const acc = (p && p.acceptance) || {};
        items = [{ title: '验收状态：' + (acc.status || '待验收'), desc: '验收日期 ' + date(acc.date) + ' · 材料 ' + ((acc.files || []).join('、') || '暂无'), value: '', tag: acc.status || '待验收', tagCls: 'green' }];
        subtitle = '验收材料 ' + ((acc.files || []).length) + ' 份';
      } else if (key === 'comm') {
        title = '交流记录';
        items = this.comms.map(x => ({ title: x.title, desc: (x.type || '沟通') + ' · ' + (x.contact || '') + ' · ' + date(x.date), value: '', tag: x.type || '交流', tagCls: 'blue' }));
        subtitle = this.comms.length + ' 条交流记录';
      } else if (key === 'travel') {
        title = '差旅台账';
        items = this.travels.map(x => ({ title: (x.traveler || '') + ' · ' + (x.from || '') + '→' + (x.to || ''), desc: (x.purpose || '') + ' · ' + date(x.date), value: money(x.amount), tag: x.status || '已完成', tagCls: 'green' }));
        subtitle = this.travels.length + ' 条差旅 · 合计 ' + money(this.travels.reduce((a, b) => a + (b.amount || 0), 0));
      } else if (key === 'share') {
        title = '共享设置';
        items = this.shares.map(x => ({ title: x.targetName, desc: (x.targetType || '') + ' · ' + date(x.createdAt), value: '', tag: x.permission, tagCls: 'purple' }));
        subtitle = this.shares.length + ' 个共享对象';
      }
      if (!title) return;
      this.sheet = { visible: true, kind: 'list', title, subtitle, items, fields: [], data: null };
    },
    openOpinion() {
      this.selectedApprovalId = this.pendingApprovals.length ? this.pendingApprovals[0].id : '';
      this.sheet = { visible: true, kind: 'opinion', title: '发起批示', subtitle: this.p ? this.p.name : '', fields: [], items: [], data: null };
    },
    submitOpinion() {
      if (this.opinion.trim().length < 2) { toast('请输入至少 2 个字的批示意见'); return; }
      const ap = this.pendingApprovals.find(x => x.id === this.selectedApprovalId) || this.pendingApprovals[0];
      if (ap) {
        approve(ap.id, this.opinion.trim(), 'approve');
        toast('批示已提交，审批已同意');
      } else {
        toast('项目暂无待审批事项，批示已记录');
      }
      this.opinion = '';
      this.closeSheet();
    },
    decideRisk(status) {
      const r = this.sheet.data;
      if (!r) return;
      updateRisk(r.id, { status });
      toast('风险状态已更新为「' + status + '」');
      this.closeSheet();
    },
    decideIssue(status) {
      const i = this.sheet.data;
      if (!i) return;
      updateIssue(i.id, { status });
      toast('问题状态已更新为「' + status + '」');
      this.closeSheet();
    }
  }
};
</script>

<style scoped>
.project-detail { padding-bottom: 0; }
.detail-pad { padding-bottom: 0; }
.hd-ico { width: 34rpx; height: 34rpx; }
.bar-space { height: calc(150rpx + env(safe-area-inset-bottom)); }

/* ============ Hero ============ */
.hero-card { position: relative; border-radius: 28rpx; padding: 28rpx; background: linear-gradient(155deg, rgba(24, 56, 96, .96), rgba(9, 24, 44, .98)); border: 1rpx solid rgba(90, 150, 230, .2); overflow: hidden; }
.hero-glow { position: absolute; width: 420rpx; height: 420rpx; border-radius: 50%; right: -180rpx; top: -200rpx; background: radial-gradient(circle, rgba(79, 163, 255, .28), transparent 70%); }
.hero-head { position: relative; }
.health-dot { width: 16rpx; height: 16rpx; border-radius: 50%; flex: none; margin-top: 8rpx; }
.hero-name { font-size: 34rpx; font-weight: 700; line-height: 1.35; }
.hero-tags { flex-wrap: wrap; }
.ring { width: 140rpx; height: 140rpx; border-radius: 50%; flex: none; display: flex; align-items: center; justify-content: center; }
.ring-in { width: 112rpx; height: 112rpx; border-radius: 50%; background: #0c1e36; display: flex; align-items: baseline; justify-content: center; flex-wrap: wrap; padding-top: 26rpx; box-sizing: border-box; }
.ring-num { font-size: 38rpx; font-weight: 700; color: #eaf2ff; line-height: 1; }
.ring-pct { font-size: 20rpx; color: #8fa6c6; }
.ring-label { width: 100%; text-align: center; font-size: 18rpx; color: #7f93b2; margin-top: 6rpx; }
.hero-kpis { position: relative; display: flex; flex-wrap: wrap; margin-top: 22rpx; border-top: 1rpx solid rgba(120, 170, 240, .12); padding-top: 20rpx; }
.hk { width: 33.33%; padding: 8rpx 0; }
.hk-vrow { display: flex; align-items: baseline; gap: 4rpx; }
.hk-v { font-size: 32rpx; font-weight: 700; color: #eaf2ff; }
.hk-v.gold { color: #f5c86b; }
.hk-v.green { color: #4ddc9f; }
.hk-v.red { color: #ff8b94; }
.hk-u { font-size: 18rpx; color: #7f93b2; }
.hk-l { display: block; font-size: 19rpx; color: #7f93b2; margin-top: 2rpx; }
.hk-sub { display: block; font-size: 17rpx; color: #62799a; margin-top: 2rpx; }
.hero-foot { position: relative; margin-top: 18rpx; padding-top: 16rpx; border-top: 1rpx solid rgba(120, 170, 240, .1); }
.hero-more { font-size: 21rpx; color: #7db8ff; }

/* ============ 页签 ============ */
.ptabs-scroll { margin: 20rpx -28rpx 0; }
.ptabs { display: inline-flex; gap: 8rpx; padding: 0 28rpx 12rpx; }
.ptab { flex: none; height: 66rpx; padding: 0 24rpx; border-radius: 16rpx; display: flex; align-items: center; gap: 6rpx; font-size: 25rpx; color: #8fa6c6; background: rgba(255, 255, 255, .04); border: 1rpx solid rgba(120, 170, 240, .14); }
.ptab.active { color: #eaf2ff; font-weight: 600; background: linear-gradient(120deg, rgba(61, 141, 240, .34), rgba(47, 111, 224, .22)); border-color: rgba(94, 168, 255, .55); }
.ptab-badge { min-width: 28rpx; height: 28rpx; padding: 0 7rpx; border-radius: 14rpx; background: rgba(228, 85, 95, .85); color: #fff; font-size: 17rpx; display: flex; align-items: center; justify-content: center; }

/* ============ 概览 ============ */
.stage-row { padding: 18rpx 0; border-bottom: 1rpx solid rgba(120, 170, 240, .1); }
.stage-row:last-child { border-bottom: none; }
.timeline { position: relative; }
.tl-item { position: relative; display: flex; gap: 18rpx; padding: 0 0 26rpx 10rpx; }
.tl-line { position: absolute; left: 17rpx; top: 22rpx; bottom: -4rpx; width: 2rpx; background: rgba(120, 170, 240, .18); }
.tl-item:last-child .tl-line { display: none; }
.tl-dot { width: 16rpx; height: 16rpx; border-radius: 50%; background: #5ea8ff; flex: none; margin-top: 8rpx; position: relative; z-index: 1; box-shadow: 0 0 0 6rpx rgba(94, 168, 255, .12); }
.tl-item.done .tl-dot { background: #4ddc9f; box-shadow: 0 0 0 6rpx rgba(77, 220, 159, .12); }
.tl-item:last-child { padding-bottom: 0; }
.task-stats { display: flex; padding: 8rpx 0 18rpx; }
.ts { flex: 1; display: flex; flex-direction: column; gap: 4rpx; }
.tsv { font-size: 32rpx; font-weight: 700; color: #eaf2ff; }
.tsv.red { color: #ff8b94; }
.tsl { font-size: 19rpx; color: #7f93b2; }
.mini-task { padding: 16rpx 0; border-top: 1rpx solid rgba(120, 170, 240, .1); }
.top-risk { padding: 16rpx 0; border-top: 1rpx solid rgba(120, 170, 240, .1); }
.top-risk:first-of-type { border-top: none; }
.ml8 { margin-left: 8rpx; }

/* ============ 甘特 ============ */
.g-sum { display: flex; flex-wrap: wrap; }
.gs { width: 50%; padding: 12rpx 0; display: flex; flex-direction: column; gap: 4rpx; }
.gsv { font-size: 30rpx; font-weight: 700; color: #eaf2ff; }
.gsl { font-size: 19rpx; color: #7f93b2; }

/* ============ 经营 ============ */
.trend-foot { margin-top: 18rpx; padding-top: 16rpx; border-top: 1rpx solid rgba(120, 170, 240, .1); }
.tf { display: flex; flex-direction: column; gap: 4rpx; }
.tfv { font-size: 28rpx; font-weight: 700; color: #eaf2ff; }
.tfv.red { color: #ff8b94; }
.tfl { font-size: 19rpx; color: #7f93b2; }
.biz-row { display: flex; align-items: center; gap: 16rpx; padding: 18rpx 0; border-top: 1rpx solid rgba(120, 170, 240, .1); }
.biz-row:first-of-type { border-top: none; }
.biz-amount { display: flex; flex-direction: column; align-items: flex-end; gap: 2rpx; flex: none; }
.biz-line { display: flex; align-items: center; gap: 12rpx; padding: 14rpx 0; border-top: 1rpx solid rgba(120, 170, 240, .08); }
.biz-line:first-of-type { border-top: none; }

/* ============ 风险 / 团队 / 审批 ============ */
.risk-card { padding: 20rpx 0; border-top: 1rpx solid rgba(120, 170, 240, .1); }
.risk-card:first-of-type { border-top: none; }
.member-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16rpx; }
.member-card { display: flex; align-items: center; gap: 14rpx; padding: 18rpx; border-radius: 18rpx; background: rgba(255, 255, 255, .04); border: 1rpx solid rgba(120, 170, 240, .12); min-width: 0; }
.member-card .avatar { width: 60rpx; height: 60rpx; font-size: 24rpx; }
.apv-card { padding: 20rpx 0; border-top: 1rpx solid rgba(120, 170, 240, .1); }
.apv-card:first-of-type { border-top: none; }
.apv-actions { display: flex; gap: 14rpx; margin-top: 16rpx; }
.apv-line { display: flex; align-items: center; gap: 14rpx; padding: 16rpx 0; border-top: 1rpx solid rgba(120, 170, 240, .08); }
.apv-line:first-of-type { border-top: none; }

/* ============ 更多 ============ */
.more-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16rpx; }
.more-card { padding: 20rpx; border-radius: 18rpx; background: rgba(255, 255, 255, .04); border: 1rpx solid rgba(120, 170, 240, .12); min-width: 0; }
.mc-label { font-size: 25rpx; font-weight: 600; color: #eaf2ff; }
.mc-count { font-size: 30rpx; font-weight: 700; color: #5ea8ff; }
.mc-arrow { margin-top: 10rpx; font-size: 19rpx; color: #6f86a8; }

/* ============ 固定操作条 ============ */
.act-bar { position: fixed; left: 0; right: 0; bottom: 0; z-index: 80; display: flex; gap: 10rpx; padding: 14rpx 20rpx calc(14rpx + env(safe-area-inset-bottom)); background: rgba(6, 16, 30, .96); border-top: 1rpx solid rgba(90, 150, 230, .16); backdrop-filter: blur(18px); }
.act { flex: 1; height: 84rpx; border-radius: 18rpx; background: rgba(255, 255, 255, .06); border: 1rpx solid rgba(120, 170, 240, .18); display: flex; align-items: center; justify-content: center; gap: 6rpx; font-size: 22rpx; color: #cfe2ff; }
.act.primary { background: linear-gradient(120deg, #3d8df0, #2f6fe0); border: none; color: #fff; font-weight: 600; }
.act-ico { width: 30rpx; height: 30rpx; }
.act-ico.light { opacity: .95; }

/* ============ 弹层内容 ============ */
.detail-grid { display: flex; flex-wrap: wrap; background: rgba(138, 153, 173, .07); border-radius: 16rpx; padding: 20rpx; }
.dg { width: 50%; display: flex; flex-direction: column; gap: 6rpx; padding: 8rpx 0; }
.dl { font-size: 20rpx; color: #7f93b2; }
.dv { font-size: 25rpx; font-weight: 600; color: #eaf2ff; }
.sheet-block { margin-top: 20rpx; display: flex; flex-direction: column; gap: 6rpx; }
.sheet-list { margin-top: 10rpx; }
.sheet-li { display: flex; align-items: center; gap: 16rpx; padding: 16rpx 0; border-bottom: 1rpx solid rgba(120, 170, 240, .1); }
.sheet-li:last-child { border-bottom: none; }
.sl-t { display: block; font-size: 24rpx; color: #eaf2ff; }
.sl-d { display: block; font-size: 19rpx; color: #7f93b2; margin-top: 4rpx; }
.sl-v { font-size: 24rpx; font-weight: 600; color: #eaf2ff; }
.sl-right { display: flex; flex-direction: column; align-items: flex-end; gap: 6rpx; flex: none; }
.sheet-actions { display: flex; gap: 14rpx; margin-top: 24rpx; }
.sheet-actions .btn { flex: 1; }
.sheet-actions .btn.danger { background: rgba(255, 120, 130, .14); color: #ff8b94; border-color: rgba(255, 120, 130, .3); }
.opinion-input { width: 100%; min-height: 180rpx; margin-top: 18rpx; padding: 20rpx; border-radius: 16rpx; background: rgba(255, 255, 255, .05); border: 1rpx solid rgba(120, 170, 240, .18); color: #eaf2ff; font-size: 24rpx; box-sizing: border-box; }
.quick-op { display: flex; flex-wrap: wrap; gap: 12rpx; margin-top: 16rpx; }
.qo { padding: 12rpx 18rpx; border-radius: 12rpx; font-size: 21rpx; color: #a9bdd9; background: rgba(255, 255, 255, .05); border: 1rpx solid rgba(120, 170, 240, .18); }
.qo.on { color: #eaf2ff; background: rgba(61, 141, 240, .3); border-color: rgba(94, 168, 255, .5); }
.op-approvals { margin-top: 10rpx; }
.op-ap { display: flex; align-items: center; gap: 16rpx; padding: 18rpx; margin-top: 12rpx; border-radius: 16rpx; background: rgba(255, 255, 255, .04); border: 1rpx solid rgba(120, 170, 240, .14); }
.op-ap.on { border-color: rgba(94, 168, 255, .55); background: rgba(61, 141, 240, .16); }
.radio { width: 30rpx; height: 30rpx; border-radius: 50%; border: 2rpx solid rgba(120, 170, 240, .45); flex: none; }
.radio.on { border-color: #5ea8ff; background: radial-gradient(circle, #5ea8ff 42%, transparent 46%); }
.more-actions { margin-top: 4rpx; }
.ma { padding: 22rpx 0; border-bottom: 1rpx solid rgba(120, 170, 240, .1); }
.ma:last-child { border-bottom: none; }
.ma-t { display: block; font-size: 26rpx; color: #eaf2ff; font-weight: 600; }
.ma-d { display: block; font-size: 20rpx; color: #7f93b2; margin-top: 4rpx; }
</style>
