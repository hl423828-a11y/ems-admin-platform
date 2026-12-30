<template>
  <div class="space-y-4">
    <!-- 顶部标题与主操作 -->
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-2">
        <h1 class="text-[20px] font-semibold tracking-tight text-[var(--ems-text-primary)]">
          报表中心
        </h1>
        <el-tooltip
          content="对接能源分析接口定期自动生成日报/周报/月报，支持在线预览与一键导出 A4 汇报版 PDF"
          placement="right"
        >
          <HelpCircle :size="15" :stroke-width="1.5" class="text-[var(--ems-text-muted)] cursor-help" />
        </el-tooltip>
      </div>

      <div class="flex items-center gap-2">
        <el-button @click="openScheduleModal">
          <span class="inline-flex items-center gap-1.5">
            <Clock :size="14" :stroke-width="1.6" />
            新建定期计划
          </span>
        </el-button>
        <el-button type="primary" @click="createVisible = true">
          <span class="inline-flex items-center gap-1.5">
            <FilePlus2 :size="14" :stroke-width="1.6" />
            立即生成报表
          </span>
        </el-button>
      </div>
    </div>

    <!-- 视图切换 Tab（已生成报表 / 定期生成计划） -->
    <div class="flex items-center justify-between gap-3">
      <div
        class="inline-flex items-center p-0.5 rounded-[7px] bg-[var(--ems-surface-muted)] border border-[var(--ems-border)]"
      >
        <button
          type="button"
          class="h-8 px-3.5 rounded-[5px] text-[13px] font-medium transition-all flex items-center gap-1.5"
          :class="
            activeTab === 'reports'
              ? 'bg-[var(--ems-surface)] text-[var(--ems-text-primary)] shadow-sm'
              : 'text-[var(--ems-text-secondary)] hover:text-[var(--ems-text-primary)]'
          "
          @click="activeTab = 'reports'"
        >
          <FileText :size="14" :stroke-width="1.6" />
          已生成报表
          <span class="text-[11.5px] text-[var(--ems-text-muted)] tnum">({{ reports.length }})</span>
        </button>
        <button
          type="button"
          class="h-8 px-3.5 rounded-[5px] text-[13px] font-medium transition-all flex items-center gap-1.5"
          :class="
            activeTab === 'schedules'
              ? 'bg-[var(--ems-surface)] text-[var(--ems-text-primary)] shadow-sm'
              : 'text-[var(--ems-text-secondary)] hover:text-[var(--ems-text-primary)]'
          "
          @click="activeTab = 'schedules'"
        >
          <CalendarClock :size="14" :stroke-width="1.6" />
          定期生成计划
          <span class="text-[11.5px] text-[var(--ems-text-muted)] tnum">({{ schedules.length }})</span>
        </button>
      </div>
    </div>

    <!-- ==================== Tab 1：已生成报表 ==================== -->
    <section
      v-if="activeTab === 'reports'"
      class="rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] overflow-hidden"
    >
      <div
        class="px-4 py-3 border-b border-[var(--ems-border)] flex flex-wrap items-center justify-between gap-3"
      >
        <div class="flex flex-wrap items-center gap-2.5">
          <el-input
            v-model="keyword"
            placeholder="搜索报表名称或编号"
            clearable
            class="!w-64"
            @input="fetchReports"
          />
          <el-select v-model="typeFilter" class="!w-36" @change="fetchReports">
            <el-option label="全部类型" value="ALL" />
            <el-option label="日报" value="日报" />
            <el-option label="月报" value="月报" />
            <el-option label="电费核对" value="电费核对" />
            <el-option label="能源平衡" value="能源平衡" />
            <el-option label="定额考核" value="定额考核" />
          </el-select>
          <el-button @click="resetFilter">重置</el-button>
        </div>
        <span class="text-[12.5px] text-[var(--ems-text-muted)] tnum">共 {{ reports.length }} 份报表</span>
      </div>

      <el-table :data="reports" class="w-full" empty-text="暂无报表记录">
        <el-table-column prop="reportNo" label="报表编号" width="168">
          <template #default="{ row }">
            <span class="font-mono text-[12.5px] text-[var(--ems-text-secondary)] tnum">
              {{ row.reportNo }}
            </span>
          </template>
        </el-table-column>
        <el-table-column prop="title" label="报表名称" min-width="220" show-overflow-tooltip />
        <el-table-column prop="type" label="类型" width="88" />
        <el-table-column label="生成方式" width="96">
          <template #default="{ row }">
            <StatusBadge
              :type="row.triggerSource === 'schedule' ? 'info' : 'default'"
              :text="row.triggerSource === 'schedule' ? '定时生成' : '手动生成'"
            />
          </template>
        </el-table-column>
        <el-table-column prop="factoryName" label="核算范围" min-width="145" show-overflow-tooltip />
        <el-table-column prop="period" label="统计周期" width="118">
          <template #default="{ row }">
            <span class="tnum whitespace-nowrap text-[var(--ems-text-secondary)]">{{ row.period }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="totalTce" label="综合能耗 (tce)" align="right" width="128">
          <template #default="{ row }">
            <span class="tnum font-medium">{{ row.totalTce.toLocaleString() }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="totalCostYuan" label="估算费用 (元)" align="right" width="130">
          <template #default="{ row }">
            <span class="tnum">{{ row.totalCostYuan.toLocaleString() }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="generatedAt" label="生成时间" width="158">
          <template #default="{ row }">
            <span class="tnum whitespace-nowrap text-[var(--ems-text-secondary)]">{{ row.generatedAt }}</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="156" fixed="right">
          <template #default="{ row }">
            <div class="flex items-center gap-3">
              <button
                type="button"
                class="text-[13px] font-medium text-[var(--ems-primary)] hover:underline"
                @click="openPreview(row)"
              >
                预览
              </button>
              <button
                type="button"
                class="text-[13px] text-[var(--ems-text-secondary)] hover:text-[var(--ems-text-primary)]"
                @click="exportCsv(row)"
              >
                CSV
              </button>
              <button
                type="button"
                class="text-[13px] text-[#DC2626] hover:underline"
                @click="handleDeleteReport(row)"
              >
                删除
              </button>
            </div>
          </template>
        </el-table-column>
      </el-table>
    </section>

    <!-- ==================== Tab 2：定期生成计划 ==================== -->
    <section
      v-else
      class="rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] overflow-hidden"
    >
      <div
        class="px-4 py-3 border-b border-[var(--ems-border)] flex flex-wrap items-center justify-between gap-3"
      >
        <div class="text-[13px] text-[var(--ems-text-secondary)]">
          系统将按计划定时调用能源分析接口汇总实时数据并归档报表，支持随时手动触发一次试运行。
        </div>
        <span class="text-[12.5px] text-[var(--ems-text-muted)] tnum">
          已启用 {{ schedules.filter((s) => s.enabled).length }} / {{ schedules.length }} 项
        </span>
      </div>

      <el-table :data="schedules" class="w-full" empty-text="暂无定期生成计划">
        <el-table-column prop="name" label="计划名称" min-width="210" show-overflow-tooltip />
        <el-table-column prop="type" label="报表类型" width="96" />
        <el-table-column prop="factoryName" label="核算范围" min-width="155" show-overflow-tooltip />
        <el-table-column prop="cronDesc" label="执行周期" width="142">
          <template #default="{ row }">
            <span class="tnum font-medium text-[var(--ems-text-primary)]">{{ row.cronDesc }}</span>
          </template>
        </el-table-column>
        <el-table-column label="自动 PDF" width="96">
          <template #default="{ row }">
            <StatusBadge :type="row.autoPdf ? 'success' : 'default'" :text="row.autoPdf ? '是' : '否'" />
          </template>
        </el-table-column>
        <el-table-column prop="lastRunAt" label="上次生成" width="158">
          <template #default="{ row }">
            <span class="tnum whitespace-nowrap text-[var(--ems-text-secondary)]">{{ row.lastRunAt || '—' }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="nextRunAt" label="下次计划" width="158">
          <template #default="{ row }">
            <span class="tnum whitespace-nowrap text-[var(--ems-text-secondary)]">{{ row.enabled ? row.nextRunAt : '已暂停' }}</span>
          </template>
        </el-table-column>
        <el-table-column label="启用" width="76">
          <template #default="{ row }">
            <el-switch
              :model-value="row.enabled"
              size="small"
              @change="(val: string | number | boolean) => handleToggleSchedule(row, Boolean(val))"
            />
          </template>
        </el-table-column>
        <el-table-column label="操作" width="148" fixed="right">
          <template #default="{ row }">
            <div class="flex items-center gap-3">
              <button
                type="button"
                class="text-[13px] font-medium text-[var(--ems-primary)] hover:underline"
                @click="handleTriggerScheduleNow(row)"
              >
                立即生成
              </button>
              <button
                type="button"
                class="text-[13px] text-[#DC2626] hover:underline"
                @click="handleDeleteSchedule(row)"
              >
                删除
              </button>
            </div>
          </template>
        </el-table-column>
      </el-table>
    </section>

    <!-- ==================== A4 汇报版 PDF 在线预览弹窗 ==================== -->
    <el-dialog
      v-model="previewVisible"
      :title="`报表预览 · ${activeReport?.title || ''}`"
      width="860px"
      top="4vh"
      destroy-on-close
    >
      <div
        v-if="activeReport"
        class="max-h-[72vh] overflow-y-auto rounded-[8px] border border-[#E2E8F0] bg-[#F8FAFC] p-5"
      >
        <!-- A4 纸张模拟容器（始终白底黑字，确保所见即所得的 PDF 汇报效果） -->
        <div class="bg-white text-[#0F172A] rounded-[6px] border border-[#E2E8F0] shadow-sm p-7 space-y-6">
          <!-- 报告抬头 -->
          <div class="flex items-start justify-between gap-4 pb-4 border-b-2 border-[#0F172A]">
            <div>
              <div class="text-[11px] font-semibold tracking-wider uppercase text-[#2563EB]">
                ENTERPRISE ENERGY MANAGEMENT BRIEFING
              </div>
              <h2 class="mt-1 text-[20px] font-bold text-[#0F172A]">
                {{ activeReport.title }}
              </h2>
              <div class="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-[#64748B]">
                <span>核算范围：{{ activeReport.factoryName }}</span>
                <span>统计周期：{{ activeReport.period }}</span>
                <span>报表类型：{{ activeReport.type }}</span>
              </div>
            </div>
            <div class="text-right text-[11.5px] text-[#64748B] shrink-0 tnum space-y-0.5">
              <div class="font-mono font-medium text-[#0F172A]">{{ activeReport.reportNo }}</div>
              <div>生成时间：{{ activeReport.generatedAt }}</div>
              <div>来源：{{ activeReport.triggerSource === 'schedule' ? '定时计划自动生成' : '人工即时生成' }}</div>
            </div>
          </div>

          <!-- 核心 KPI 摘要 -->
          <div class="grid grid-cols-4 gap-3">
            <div class="rounded-[6px] border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-3">
              <div class="text-[11px] text-[#64748B]">综合能耗总量</div>
              <div class="mt-1 text-[18px] font-bold text-[#0F172A] tnum">
                {{ activeReport.totalTce.toLocaleString() }}
                <span class="text-[11px] font-normal text-[#64748B]">tce</span>
              </div>
            </div>
            <div class="rounded-[6px] border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-3">
              <div class="text-[11px] text-[#64748B]">估算总用能费用</div>
              <div class="mt-1 text-[18px] font-bold text-[#0F172A] tnum">
                ¥{{ activeReport.totalCostYuan.toLocaleString() }}
              </div>
            </div>
            <div class="rounded-[6px] border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-3">
              <div class="text-[11px] text-[#64748B]">主介质电力同比 / 环比</div>
              <div class="mt-1 text-[16px] font-bold text-[#0F172A] tnum">
                {{ formatSignedRate(activeReport.yoyRate) }} / {{ formatSignedRate(activeReport.momRate) }}
              </div>
            </div>
            <div class="rounded-[6px] border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-3">
              <div class="text-[11px] text-[#64748B]">电力总分表综合差额率</div>
              <div class="mt-1 text-[18px] font-bold text-[#0F172A] tnum">
                {{ (activeReport.lossRate ?? 2.4).toFixed(2) }}%
              </div>
            </div>
          </div>

          <!-- 一、管理摘要与节能建议 -->
          <div class="space-y-2.5">
            <h3 class="text-[13.5px] font-bold text-[#0F172A] border-l-3 border-[#2563EB] pl-2.5">
              一、执行摘要与管理建议
            </h3>
            <p class="text-[12.5px] leading-relaxed text-[#334155] bg-[#F8FAFC] rounded-[6px] p-3 border border-[#E2E8F0]">
              {{ getReportSummary(activeReport) }}
            </p>
            <ul class="space-y-1.5 text-[12.5px] text-[#334155] list-disc pl-5">
              <li v-for="(rec, idx) in getReportRecommendations(activeReport)" :key="idx">
                {{ rec }}
              </li>
            </ul>
          </div>

          <!-- 二、可视化图表分析（趋势图 + 占比饼图） -->
          <div class="space-y-2.5">
            <h3 class="text-[13.5px] font-bold text-[#0F172A] border-l-3 border-[#2563EB] pl-2.5">
              二、用能趋势与结构占比分析
            </h3>
            <div class="grid grid-cols-1 md:grid-cols-12 gap-3">
              <div class="md:col-span-7 rounded-[6px] border border-[#E2E8F0] bg-white p-3">
                <div class="text-[12px] font-semibold text-[#334155] mb-1">
                  分时段电力用能趋势 (kWh)
                </div>
                <div ref="previewTrendRef" class="h-[236px] w-full" />
              </div>
              <div class="md:col-span-5 rounded-[6px] border border-[#E2E8F0] bg-white p-3">
                <div class="text-[12px] font-semibold text-[#334155] mb-1">
                  核算单元标煤占比 (tce)
                </div>
                <div ref="previewPieRef" class="h-[236px] w-full" />
              </div>
            </div>
          </div>

          <!-- 三、分单元三介质用能明细 -->
          <div class="space-y-2.5">
            <h3 class="text-[13.5px] font-bold text-[#0F172A] border-l-3 border-[#2563EB] pl-2.5">
              三、分区域 / 厂区用能与费用明细
            </h3>
            <table class="w-full border-collapse text-[12px] tnum">
              <thead>
                <tr class="bg-[#F1F5F9] text-[#475569]">
                  <th class="border border-[#E2E8F0] px-2.5 py-2 text-left">核算单元</th>
                  <th class="border border-[#E2E8F0] px-2.5 py-2 text-right">用电 (kWh)</th>
                  <th class="border border-[#E2E8F0] px-2.5 py-2 text-right">用水 (t)</th>
                  <th class="border border-[#E2E8F0] px-2.5 py-2 text-right">天然气 (Nm³)</th>
                  <th class="border border-[#E2E8F0] px-2.5 py-2 text-right">标煤 (tce)</th>
                  <th class="border border-[#E2E8F0] px-2.5 py-2 text-right">费用 (元)</th>
                  <th class="border border-[#E2E8F0] px-2.5 py-2 text-right">标煤占比</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="r in activeReport.rows" :key="r.itemName">
                  <td class="border border-[#E2E8F0] px-2.5 py-1.5 font-medium text-[#0F172A]">{{ r.itemName }}</td>
                  <td class="border border-[#E2E8F0] px-2.5 py-1.5 text-right">{{ r.electricityKwh.toLocaleString() }}</td>
                  <td class="border border-[#E2E8F0] px-2.5 py-1.5 text-right">{{ r.waterTon.toLocaleString() }}</td>
                  <td class="border border-[#E2E8F0] px-2.5 py-1.5 text-right">{{ r.gasNm3.toLocaleString() }}</td>
                  <td class="border border-[#E2E8F0] px-2.5 py-1.5 text-right font-semibold">{{ r.tce.toLocaleString() }}</td>
                  <td class="border border-[#E2E8F0] px-2.5 py-1.5 text-right">{{ r.costYuan.toLocaleString() }}</td>
                  <td class="border border-[#E2E8F0] px-2.5 py-1.5 text-right">
                    {{ activeReport.totalTce > 0 ? ((r.tce / activeReport.totalTce) * 100).toFixed(1) : '0.0' }}%
                  </td>
                </tr>
                <tr class="bg-[#F8FAFC] font-bold">
                  <td class="border border-[#E2E8F0] px-2.5 py-2">合计</td>
                  <td class="border border-[#E2E8F0] px-2.5 py-2 text-right">
                    {{ activeReport.rows.reduce((s, r) => s + r.electricityKwh, 0).toLocaleString() }}
                  </td>
                  <td class="border border-[#E2E8F0] px-2.5 py-2 text-right">
                    {{ activeReport.rows.reduce((s, r) => s + r.waterTon, 0).toLocaleString() }}
                  </td>
                  <td class="border border-[#E2E8F0] px-2.5 py-2 text-right">
                    {{ activeReport.rows.reduce((s, r) => s + r.gasNm3, 0).toLocaleString() }}
                  </td>
                  <td class="border border-[#E2E8F0] px-2.5 py-2 text-right">{{ activeReport.totalTce.toLocaleString() }}</td>
                  <td class="border border-[#E2E8F0] px-2.5 py-2 text-right">{{ activeReport.totalCostYuan.toLocaleString() }}</td>
                  <td class="border border-[#E2E8F0] px-2.5 py-2 text-right">100%</td>
                </tr>
              </tbody>
            </table>
          </div>

          <!-- 四、能源平衡核算表（若存在） -->
          <div v-if="activeReport.balanceRows?.length" class="space-y-2.5">
            <h3 class="text-[13.5px] font-bold text-[#0F172A] border-l-3 border-[#2563EB] pl-2.5">
              四、电力总分表平衡核算
            </h3>
            <table class="w-full border-collapse text-[12px] tnum">
              <thead>
                <tr class="bg-[#F1F5F9] text-[#475569]">
                  <th class="border border-[#E2E8F0] px-2.5 py-2 text-left">核算层级</th>
                  <th class="border border-[#E2E8F0] px-2.5 py-2 text-left">上级节点</th>
                  <th class="border border-[#E2E8F0] px-2.5 py-2 text-right">上级输入 (kWh)</th>
                  <th class="border border-[#E2E8F0] px-2.5 py-2 text-right">下级汇总 (kWh)</th>
                  <th class="border border-[#E2E8F0] px-2.5 py-2 text-right">未计量差额 (kWh)</th>
                  <th class="border border-[#E2E8F0] px-2.5 py-2 text-right">损耗率</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(b, idx) in activeReport.balanceRows" :key="idx">
                  <td class="border border-[#E2E8F0] px-2.5 py-1.5">{{ b.tier }}</td>
                  <td class="border border-[#E2E8F0] px-2.5 py-1.5 font-medium">{{ b.nodeName }}</td>
                  <td class="border border-[#E2E8F0] px-2.5 py-1.5 text-right">{{ b.inputVal.toLocaleString() }}</td>
                  <td class="border border-[#E2E8F0] px-2.5 py-1.5 text-right">{{ b.subMeterSum.toLocaleString() }}</td>
                  <td class="border border-[#E2E8F0] px-2.5 py-1.5 text-right">{{ b.diffVal.toLocaleString() }}</td>
                  <td class="border border-[#E2E8F0] px-2.5 py-1.5 text-right">{{ b.lossRate }}%</td>
                </tr>
              </tbody>
            </table>
          </div>

          <!-- 报告页脚 -->
          <div class="pt-3 border-t border-[#E2E8F0] flex items-center justify-between text-[11px] text-[#94A3B8]">
            <span>制表系统：智慧能源与双碳管理平台</span>
            <span>数据口径：基于计量关联与能流平衡引擎实时核算</span>
          </div>
        </div>
      </div>

      <template #footer>
        <div class="flex flex-wrap items-center justify-between gap-4 w-full">
          <span class="text-[12px] text-[var(--ems-text-muted)] text-left flex-1 min-w-0">
            在打印弹窗中选择「另存为 PDF」即可保存 A4 汇报文档
          </span>
          <div class="flex items-center gap-2 shrink-0">
            <el-button @click="previewVisible = false">关闭</el-button>
            <el-button v-if="activeReport" @click="exportCsv(activeReport)">导出 CSV</el-button>
            <el-button v-if="activeReport" type="primary" @click="exportPdfReport(activeReport)">
              <span class="inline-flex items-center gap-1.5">
                <Printer :size="14" :stroke-width="1.6" />
                导出 PDF 汇报
              </span>
            </el-button>
          </div>
        </div>
      </template>
    </el-dialog>

    <!-- ==================== 立即生成报表弹窗 ==================== -->
    <el-dialog v-model="createVisible" title="立即生成能源报表" width="460px" destroy-on-close>
      <el-form label-position="top" :model="createForm">
        <el-form-item label="报表名称" required>
          <el-input v-model="createForm.title" placeholder="例如：2026年12月重点厂区能源月报" />
        </el-form-item>
        <el-form-item label="报表类型" required>
          <el-select v-model="createForm.type" class="w-full">
            <el-option label="日报" value="日报" />
            <el-option label="月报" value="月报" />
            <el-option label="电费核对" value="电费核对" />
            <el-option label="能源平衡" value="能源平衡" />
            <el-option label="定额考核" value="定额考核" />
          </el-select>
        </el-form-item>
        <el-form-item label="核算厂区" required>
          <el-select v-model="createForm.factoryId" class="w-full">
            <el-option label="全集团（多厂区汇总）" value="ALL" />
            <el-option
              v-for="fac in portalStore.factories"
              :key="fac.id"
              :label="fac.name"
              :value="fac.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="统计周期" required>
          <el-input v-model="createForm.period" placeholder="月报填 YYYY-MM，日报填 YYYY-MM-DD" />
        </el-form-item>
      </el-form>
      <template #footer>
        <div class="flex justify-end gap-2">
          <el-button @click="createVisible = false">取消</el-button>
          <el-button type="primary" @click="handleCreateReport">调用接口并生成</el-button>
        </div>
      </template>
    </el-dialog>

    <!-- ==================== 新建定期生成计划弹窗 ==================== -->
    <el-dialog v-model="scheduleVisible" title="新建定期报表生成计划" width="480px" destroy-on-close>
      <el-form label-position="top" :model="scheduleForm">
        <el-form-item label="计划名称" required>
          <el-input v-model="scheduleForm.name" placeholder="例如：苏州一厂月度管理汇报" />
        </el-form-item>
        <div class="grid grid-cols-2 gap-3">
          <el-form-item label="报表类型" required>
            <el-select v-model="scheduleForm.type" class="w-full">
              <el-option label="日报" value="日报" />
              <el-option label="月报" value="月报" />
              <el-option label="电费核对" value="电费核对" />
              <el-option label="能源平衡" value="能源平衡" />
              <el-option label="定额考核" value="定额考核" />
            </el-select>
          </el-form-item>
          <el-form-item label="核算厂区" required>
            <el-select v-model="scheduleForm.factoryId" class="w-full">
              <el-option label="全集团（多厂区汇总）" value="ALL" />
              <el-option
                v-for="fac in portalStore.factories"
                :key="fac.id"
                :label="fac.name"
                :value="fac.id"
              />
            </el-select>
          </el-form-item>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <el-form-item label="执行频率" required>
            <el-select v-model="scheduleForm.frequency" class="w-full">
              <el-option label="每日定时" value="daily" />
              <el-option label="每周定时" value="weekly" />
              <el-option label="每月定时" value="monthly" />
            </el-select>
          </el-form-item>
          <el-form-item label="生成时间" required>
            <el-time-picker
              v-model="scheduleForm.runTime"
              format="HH:mm"
              value-format="HH:mm"
              class="!w-full"
            />
          </el-form-item>
        </div>
        <el-form-item v-if="scheduleForm.frequency === 'weekly'" label="每周执行日">
          <el-select v-model="scheduleForm.dayOfWeek" class="w-full">
            <el-option label="每周一" :value="1" />
            <el-option label="每周二" :value="2" />
            <el-option label="每周三" :value="3" />
            <el-option label="每周四" :value="4" />
            <el-option label="每周五" :value="5" />
          </el-select>
        </el-form-item>
        <el-form-item v-if="scheduleForm.frequency === 'monthly'" label="每月执行日期">
          <el-input-number v-model="scheduleForm.dayOfMonth" :min="1" :max="28" class="!w-full" />
        </el-form-item>
        <el-form-item label="自动归档 PDF 汇报版">
          <el-switch v-model="scheduleForm.autoPdf" />
        </el-form-item>
      </el-form>
      <template #footer>
        <div class="flex justify-end gap-2">
          <el-button @click="scheduleVisible = false">取消</el-button>
          <el-button type="primary" @click="handleCreateSchedule">保存计划</el-button>
        </div>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import * as echarts from 'echarts'
import { ElMessage, ElMessageBox } from 'element-plus'
import { CalendarClock, Clock, FilePlus2, FileText, HelpCircle, Printer } from 'lucide-vue-next'
import {
  createReportApi,
  createReportScheduleApi,
  deleteReportApi,
  deleteReportScheduleApi,
  getReportSchedulesApi,
  getReportsApi,
  toggleReportScheduleApi,
  triggerReportScheduleNowApi
} from '@/api/energy'
import { usePortalStore } from '@/stores/portal'
import StatusBadge from '@/components/StatusBadge.vue'
import type { EnergyReportItem, ReportSchedulePlan } from '@/types/energy'

const portalStore = usePortalStore()

const activeTab = ref<'reports' | 'schedules'>('reports')
const reports = ref<EnergyReportItem[]>([])
const schedules = ref<ReportSchedulePlan[]>([])
const keyword = ref('')
const typeFilter = ref('ALL')

const previewVisible = ref(false)
const activeReport = ref<EnergyReportItem | null>(null)
const previewTrendRef = ref<HTMLElement | null>(null)
const previewPieRef = ref<HTMLElement | null>(null)
let previewTrendChart: echarts.ECharts | null = null
let previewPieChart: echarts.ECharts | null = null

const CHART_PALETTE = ['#2563EB', '#0EA5E9', '#10B981', '#F59E0B', '#6366F1', '#EC4899', '#14B8A6', '#64748B']

const createVisible = ref(false)
const createForm = reactive<{
  title: string
  type: EnergyReportItem['type']
  factoryId: string
  period: string
}>({
  title: '2026年12月重点厂区能源汇报',
  type: '月报',
  factoryId: 'ALL',
  period: '2026-12'
})

const scheduleVisible = ref(false)
const scheduleForm = reactive<{
  name: string
  type: EnergyReportItem['type']
  factoryId: string
  frequency: 'daily' | 'weekly' | 'monthly'
  runTime: string
  dayOfWeek: number
  dayOfMonth: number
  autoPdf: boolean
}>({
  name: '',
  type: '月报',
  factoryId: 'ALL',
  frequency: 'monthly',
  runTime: '08:30',
  dayOfWeek: 1,
  dayOfMonth: 1,
  autoPdf: true
})

async function fetchReports() {
  reports.value = await getReportsApi({
    factoryId: portalStore.selectedFactoryId,
    type: typeFilter.value,
    keyword: keyword.value
  })
}

async function fetchSchedules() {
  schedules.value = await getReportSchedulesApi()
}

function resetFilter() {
  keyword.value = ''
  typeFilter.value = 'ALL'
  fetchReports()
}

function getTrendSeries(report: EnergyReportItem): { labels: string[]; values: number[] } {
  if (report.trendLabels?.length && report.trendValues?.length) {
    return { labels: report.trendLabels, values: report.trendValues }
  }
  // 历史种子报表兜底生成平滑分时段趋势
  const totalElec = report.rows.reduce((s, r) => s + r.electricityKwh, 0) || 120000
  const isDaily = report.period.length === 10
  const count = isDaily ? 12 : 12
  const avg = Math.round(totalElec / count)
  const labels = isDaily
    ? Array.from({ length: count }, (_, i) => `${String(i * 2).padStart(2, '0')}:00`)
    : Array.from({ length: count }, (_, i) => `${i * 2 + 1}日`)
  const factors = [0.76, 0.72, 0.85, 1.06, 1.18, 1.12, 1.08, 1.2, 1.15, 1.04, 0.96, 0.88]
  const values = factors.map((f) => Math.round(avg * f))
  return { labels, values }
}

function buildTrendOption(report: EnergyReportItem, animated = true): echarts.EChartsOption {
  const { labels, values } = getTrendSeries(report)
  const interval = labels.length > 16 ? Math.ceil(labels.length / 10) : 0
  return {
    animation: animated,
    grid: { top: 20, right: 16, bottom: 26, left: 52 },
    tooltip: {
      trigger: 'axis',
      valueFormatter: (val: unknown) => `${Number(val ?? 0).toLocaleString()} kWh`
    },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: labels,
      axisLine: { lineStyle: { color: '#CBD5E1' } },
      axisTick: { show: false },
      axisLabel: { color: '#64748B', fontSize: 10.5, interval }
    },
    yAxis: {
      type: 'value',
      splitLine: { lineStyle: { color: '#E2E8F0', type: 'dashed' } },
      axisLabel: {
        color: '#64748B',
        fontSize: 10.5,
        formatter: (v: number) => (v >= 10000 ? `${(v / 10000).toFixed(1)}万` : String(v))
      }
    },
    series: [
      {
        name: '电力用能',
        type: 'line',
        smooth: 0.35,
        showSymbol: false,
        lineStyle: { width: 2.2, color: '#2563EB' },
        itemStyle: { color: '#2563EB' },
        areaStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: 'rgba(37, 99, 235, 0.22)' },
            { offset: 1, color: 'rgba(37, 99, 235, 0.02)' }
          ])
        },
        data: values
      }
    ]
  }
}

function buildPieOption(report: EnergyReportItem, animated = true): echarts.EChartsOption {
  const manyItems = report.rows.length > 4
  return {
    animation: animated,
    tooltip: {
      trigger: 'item',
      formatter: '{b}<br/>{c} tce ({d}%)'
    },
    legend: {
      bottom: 0,
      left: 'center',
      type: 'plain',
      itemWidth: 8,
      itemHeight: 8,
      itemGap: 8,
      textStyle: { color: '#475569', fontSize: 10 }
    },
    series: [
      {
        name: '标煤占比',
        type: 'pie',
        radius: manyItems ? ['36%', '54%'] : ['38%', '58%'],
        center: ['50%', manyItems ? '34%' : '38%'],
        avoidLabelOverlap: true,
        itemStyle: { borderColor: '#FFFFFF', borderWidth: 2 },
        label: { show: true, color: '#334155', fontSize: 10, formatter: '{d}%' },
        labelLine: { length: 5, length2: 5 },
        color: CHART_PALETTE,
        data: report.rows.map((r) => ({ name: r.itemName, value: r.tce }))
      }
    ]
  }
}

function disposePreviewCharts() {
  previewTrendChart?.dispose()
  previewTrendChart = null
  previewPieChart?.dispose()
  previewPieChart = null
}

function renderPreviewCharts() {
  if (!activeReport.value) return
  disposePreviewCharts()
  if (previewTrendRef.value) {
    previewTrendChart = echarts.init(previewTrendRef.value)
    previewTrendChart.setOption(buildTrendOption(activeReport.value, true))
  }
  if (previewPieRef.value) {
    previewPieChart = echarts.init(previewPieRef.value)
    previewPieChart.setOption(buildPieOption(activeReport.value, true))
  }
}

function renderOffscreenChartPng(
  option: echarts.EChartsOption,
  width: number,
  height: number
): string {
  const el = document.createElement('div')
  el.style.position = 'fixed'
  el.style.left = '-9999px'
  el.style.top = '-9999px'
  el.style.width = `${width}px`
  el.style.height = `${height}px`
  document.body.appendChild(el)
  const chart = echarts.init(el, undefined, { renderer: 'canvas', width, height })
  chart.setOption(option)
  const url = chart.getDataURL({ type: 'png', pixelRatio: 2, backgroundColor: '#ffffff' })
  chart.dispose()
  document.body.removeChild(el)
  return url
}

function openPreview(row: EnergyReportItem) {
  activeReport.value = row
  previewVisible.value = true
  nextTick(() => {
    setTimeout(renderPreviewCharts, 60)
  })
}

function formatSignedRate(rate?: number): string {
  if (typeof rate !== 'number') return '—'
  return `${rate >= 0 ? '+' : ''}${rate}%`
}

function getReportSummary(report: EnergyReportItem): string {
  if (report.summaryNote) return report.summaryNote
  const top = [...report.rows].sort((a, b) => b.tce - a.tce)[0]
  return `本统计周期（${report.period}）${report.factoryName}综合能耗 ${report.totalTce.toLocaleString()} tce，估算总用能费用 ¥${report.totalCostYuan.toLocaleString()}。${
    top ? `其中「${top.itemName}」为最大用能单元（${top.tce.toLocaleString()} tce）。` : ''
  }`
}

function getReportRecommendations(report: EnergyReportItem): string[] {
  if (report.recommendations?.length) return report.recommendations
  const top = [...report.rows].sort((a, b) => b.tce - a.tce)[0]
  return [
    top
      ? `重点单元优化：「${top.itemName}」综合能耗占比最高，建议结合峰谷时段调整高负荷产线运行计划。`
      : '建议持续跟踪各车间峰谷用能分布，优化错峰生产策略。',
    '定期核查总分表计量覆盖率与倍率台账，将未计量差额率控制在 3% 以内。',
    '结合照明智能调光与空压机联控策略，进一步降低非生产时段待机能耗。'
  ]
}

function exportCsv(report: EnergyReportItem) {
  const header = ['核算项', '用电(kWh)', '用水(t)', '天然气(Nm³)', '折合标煤(tce)', '估算费用(元)']
  const lines = [
    header.join(','),
    ...report.rows.map((r) =>
      [r.itemName, r.electricityKwh, r.waterTon, r.gasNm3, r.tce, r.costYuan].join(',')
    )
  ]
  const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${report.reportNo}-${report.title}.csv`
  a.click()
  URL.revokeObjectURL(url)
  ElMessage.success(`已导出 ${report.reportNo}.csv`)
}

/** 生成标准 A4 矢量汇报 HTML 并唤起 PDF 导出 */
function exportPdfReport(report: EnergyReportItem) {
  const win = window.open('', '_blank', 'width=960,height=780')
  if (!win) {
    ElMessage.warning('浏览器拦截了弹出窗口，请允许弹出窗口后重试导出 PDF')
    return
  }

  const totalElec = report.rows.reduce((s, r) => s + r.electricityKwh, 0)
  const totalWater = report.rows.reduce((s, r) => s + r.waterTon, 0)
  const totalGas = report.rows.reduce((s, r) => s + r.gasNm3, 0)
  const summary = getReportSummary(report)
  const recs = getReportRecommendations(report)
  const trendImg = renderOffscreenChartPng(buildTrendOption(report, false), 460, 240)
  const pieImg = renderOffscreenChartPng(buildPieOption(report, false), 330, 240)

  const rowsHtml = report.rows
    .map((r) => {
      const share = report.totalTce > 0 ? ((r.tce / report.totalTce) * 100).toFixed(1) : '0.0'
      return `<tr>
        <td>${r.itemName}</td>
        <td class="num">${r.electricityKwh.toLocaleString()}</td>
        <td class="num">${r.waterTon.toLocaleString()}</td>
        <td class="num">${r.gasNm3.toLocaleString()}</td>
        <td class="num bold">${r.tce.toLocaleString()}</td>
        <td class="num">${r.costYuan.toLocaleString()}</td>
        <td class="num">${share}%</td>
      </tr>`
    })
    .join('')

  const balanceHtml = report.balanceRows?.length
    ? `<h3>四、电力总分表平衡核算</h3>
       <table>
         <thead>
           <tr>
             <th>核算层级</th><th>上级节点</th><th class="num">上级输入 (kWh)</th>
             <th class="num">下级汇总 (kWh)</th><th class="num">未计量差额 (kWh)</th><th class="num">损耗率</th>
           </tr>
         </thead>
         <tbody>
           ${report.balanceRows
             .map(
               (b) => `<tr>
                 <td>${b.tier}</td>
                 <td>${b.nodeName}</td>
                 <td class="num">${b.inputVal.toLocaleString()}</td>
                 <td class="num">${b.subMeterSum.toLocaleString()}</td>
                 <td class="num">${b.diffVal.toLocaleString()}</td>
                 <td class="num">${b.lossRate}%</td>
               </tr>`
             )
             .join('')}
         </tbody>
       </table>`
    : ''

  const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <title>${report.reportNo} - ${report.title}</title>
  <style>
    @page { size: A4 portrait; margin: 14mm; }
    * { box-sizing: border-box; }
    body {
      font-family: "PingFang SC", "Microsoft YaHei", -apple-system, sans-serif;
      color: #0f172a;
      background: #ffffff;
      margin: 0;
      padding: 20px;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 2px solid #0f172a;
      padding-bottom: 12px;
      margin-bottom: 18px;
    }
    .kicker { font-size: 10px; font-weight: 700; color: #2563eb; letter-spacing: 0.8px; }
    h1 { font-size: 20px; margin: 4px 0 6px; }
    .meta { font-size: 11.5px; color: #64748b; }
    .meta-right { text-align: right; font-size: 11px; color: #64748b; line-height: 1.6; }
    .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-bottom: 18px; }
    .kpi { border: 1px solid #e2e8f0; background: #f8fafc; border-radius: 6px; padding: 10px 12px; }
    .kpi-label { font-size: 11px; color: #64748b; }
    .kpi-val { font-size: 17px; font-weight: 700; margin-top: 4px; font-variant-numeric: tabular-nums; }
    h3 { font-size: 13.5px; border-left: 3px solid #2563eb; padding-left: 8px; margin: 18px 0 10px; }
    .summary { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 10px 12px; font-size: 12px; line-height: 1.65; color: #334155; }
    .charts-row { display: grid; grid-template-columns: 7fr 5fr; gap: 12px; margin-bottom: 14px; page-break-inside: avoid; }
    .chart-box { border: 1px solid #e2e8f0; border-radius: 6px; padding: 10px; background: #fff; }
    .chart-title { font-size: 11.5px; font-weight: 600; color: #334155; margin-bottom: 6px; }
    .chart-box img { width: 100%; height: auto; display: block; }
    ul { margin: 8px 0 0; padding-left: 18px; font-size: 12px; line-height: 1.7; color: #334155; }
    table { width: 100%; border-collapse: collapse; font-size: 11.5px; font-variant-numeric: tabular-nums; }
    th, td { border: 1px solid #e2e8f0; padding: 7px 8px; text-align: left; }
    th { background: #f1f5f9; color: #475569; font-weight: 600; }
    .num { text-align: right; }
    .bold { font-weight: 700; }
    .total-row { background: #f8fafc; font-weight: 700; }
    .footer { margin-top: 24px; padding-top: 10px; border-top: 1px solid #e2e8f0; display: flex; justify-content: space-between; font-size: 10.5px; color: #94a3b8; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="kicker">ENTERPRISE ENERGY MANAGEMENT BRIEFING</div>
      <h1>${report.title}</h1>
      <div class="meta">核算范围：${report.factoryName} &nbsp;|&nbsp; 统计周期：${report.period} &nbsp;|&nbsp; 类型：${report.type}</div>
    </div>
    <div class="meta-right">
      <div style="color:#0f172a;font-weight:600;">${report.reportNo}</div>
      <div>生成时间：${report.generatedAt}</div>
      <div>来源：${report.triggerSource === 'schedule' ? '定时计划自动生成' : '人工即时生成'}</div>
    </div>
  </div>

  <div class="kpis">
    <div class="kpi"><div class="kpi-label">综合能耗总量</div><div class="kpi-val">${report.totalTce.toLocaleString()} tce</div></div>
    <div class="kpi"><div class="kpi-label">估算总用能费用</div><div class="kpi-val">¥${report.totalCostYuan.toLocaleString()}</div></div>
    <div class="kpi"><div class="kpi-label">电力同比 / 环比</div><div class="kpi-val">${formatSignedRate(report.yoyRate)} / ${formatSignedRate(report.momRate)}</div></div>
    <div class="kpi"><div class="kpi-label">电力总分表差额率</div><div class="kpi-val">${(report.lossRate ?? 2.4).toFixed(2)}%</div></div>
  </div>

  <h3>一、执行摘要与管理建议</h3>
  <div class="summary">${summary}</div>
  <ul>${recs.map((r) => `<li>${r}</li>`).join('')}</ul>

  <h3>二、用能趋势与结构占比分析</h3>
  <div class="charts-row">
    <div class="chart-box">
      <div class="chart-title">分时段电力用能趋势 (kWh)</div>
      <img src="${trendImg}" alt="用能趋势图" />
    </div>
    <div class="chart-box">
      <div class="chart-title">核算单元标煤占比 (tce)</div>
      <img src="${pieImg}" alt="标煤占比饼图" />
    </div>
  </div>

  <h3>三、分区域 / 厂区用能与费用明细</h3>
  <table>
    <thead>
      <tr>
        <th>核算单元</th><th class="num">用电 (kWh)</th><th class="num">用水 (t)</th>
        <th class="num">天然气 (Nm³)</th><th class="num">标煤 (tce)</th><th class="num">费用 (元)</th><th class="num">标煤占比</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
      <tr class="total-row">
        <td>合计</td>
        <td class="num">${totalElec.toLocaleString()}</td>
        <td class="num">${totalWater.toLocaleString()}</td>
        <td class="num">${totalGas.toLocaleString()}</td>
        <td class="num">${report.totalTce.toLocaleString()}</td>
        <td class="num">${report.totalCostYuan.toLocaleString()}</td>
        <td class="num">100%</td>
      </tr>
    </tbody>
  </table>

  ${balanceHtml}

  <div class="footer">
    <span>制表系统：智慧能源与双碳管理平台</span>
    <span>数据口径：基于计量关联与能流平衡引擎实时核算</span>
  </div>
</body>
</html>`

  win.document.open()
  win.document.write(html)
  win.document.close()
  win.focus()
  setTimeout(() => {
    win.print()
  }, 250)
}

async function handleCreateReport() {
  if (!createForm.title.trim()) {
    ElMessage.warning('请输入报表名称')
    return
  }
  const created = await createReportApi({
    title: createForm.title.trim(),
    type: createForm.type,
    factoryId: createForm.factoryId,
    period: createForm.period.trim() || '2026-12'
  })
  createVisible.value = false
  activeTab.value = 'reports'
  ElMessage.success('已结合实时接口生成能源报表')
  await fetchReports()
  openPreview(created)
}

async function handleDeleteReport(row: EnergyReportItem) {
  try {
    await ElMessageBox.confirm(`确认删除报表「${row.title}」？`, '删除确认', {
      type: 'warning',
      confirmButtonText: '确认删除',
      cancelButtonText: '取消'
    })
    await deleteReportApi(row.id)
    ElMessage.success('已删除报表')
    await fetchReports()
  } catch {
    // cancelled
  }
}

function openScheduleModal() {
  scheduleForm.name = ''
  scheduleVisible.value = true
}

async function handleCreateSchedule() {
  if (!scheduleForm.name.trim()) {
    ElMessage.warning('请输入计划名称')
    return
  }
  await createReportScheduleApi({
    name: scheduleForm.name.trim(),
    type: scheduleForm.type,
    factoryId: scheduleForm.factoryId,
    frequency: scheduleForm.frequency,
    runTime: scheduleForm.runTime || '08:30',
    dayOfWeek: scheduleForm.dayOfWeek,
    dayOfMonth: scheduleForm.dayOfMonth,
    autoPdf: scheduleForm.autoPdf
  })
  scheduleVisible.value = false
  activeTab.value = 'schedules'
  ElMessage.success('已新增定期报表生成计划')
  await fetchSchedules()
}

async function handleToggleSchedule(plan: ReportSchedulePlan, enabled: boolean) {
  await toggleReportScheduleApi(plan.id, enabled)
  plan.enabled = enabled
  ElMessage.success(`已${enabled ? '启用' : '暂停'}「${plan.name}」`)
}

async function handleTriggerScheduleNow(plan: ReportSchedulePlan) {
  const created = await triggerReportScheduleNowApi(plan.id)
  ElMessage.success(`已按计划生成最新报表：${created.reportNo}`)
  await Promise.all([fetchSchedules(), fetchReports()])
  activeTab.value = 'reports'
  openPreview(created)
}

async function handleDeleteSchedule(plan: ReportSchedulePlan) {
  try {
    await ElMessageBox.confirm(`确认删除定期计划「${plan.name}」？`, '删除确认', {
      type: 'warning',
      confirmButtonText: '确认删除',
      cancelButtonText: '取消'
    })
    await deleteReportScheduleApi(plan.id)
    ElMessage.success('已删除定期计划')
    await fetchSchedules()
  } catch {
    // cancelled
  }
}

watch(previewVisible, (open) => {
  if (!open) disposePreviewCharts()
})

watch(() => portalStore.selectedFactoryId, fetchReports)
onMounted(() => {
  fetchReports()
  fetchSchedules()
})

onBeforeUnmount(() => {
  disposePreviewCharts()
})
</script>
