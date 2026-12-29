<template>
  <div class="space-y-4">
    <!-- 页面标题行 -->
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-2">
        <h1 class="text-[20px] font-semibold tracking-tight text-[var(--ems-text-primary)]">
          能源驾驶舱
        </h1>
        <el-tooltip content="面向集团与工厂管理层的综合能耗、费用成本与年度定额执行总览" placement="right">
          <HelpCircle :size="15" :stroke-width="1.5" class="text-[var(--ems-text-muted)] cursor-help" />
        </el-tooltip>
      </div>

      <div class="flex items-center gap-2 text-[12.5px] text-[var(--ems-text-secondary)]">
        <span class="tnum">统计周期：2026-12</span>
      </div>
    </div>

    <!-- 顶部 4 张核心 KPI 卡片 -->
    <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      <div
        v-for="item in summary?.kpis ?? []"
        :key="item.key"
        class="rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] px-5 py-4"
      >
        <div class="flex items-center gap-1.5 text-[12.5px] font-medium text-[var(--ems-text-secondary)]">
          <span>{{ item.label }}</span>
          <el-tooltip v-if="item.tooltip" :content="item.tooltip" placement="top">
            <HelpCircle :size="13" :stroke-width="1.5" class="text-[var(--ems-text-muted)] cursor-help" />
          </el-tooltip>
        </div>

        <div class="mt-2.5 flex items-baseline gap-1.5">
          <span class="text-[26px] font-semibold tracking-tight text-[var(--ems-text-primary)] tnum">
            {{ item.value.toLocaleString() }}
          </span>
          <span class="text-[12.5px] text-[var(--ems-text-muted)]">{{ item.unit }}</span>
        </div>

        <div class="mt-2 flex items-center gap-1.5 text-[12px]">
          <span
            class="font-medium tnum"
            :class="item.changeRate <= 0 ? 'text-[#059669]' : 'text-[#DC2626]'"
          >
            {{ item.changeRate > 0 ? '+' : '' }}{{ item.changeRate }}%
          </span>
          <span class="text-[var(--ems-text-muted)]">{{ item.compareLabel }}</span>
        </div>
      </div>
    </div>

    <!-- 中部 Bento 网格：左 8 负荷与需量基线 + 右 4 介质占比 -->
    <div class="grid grid-cols-1 xl:grid-cols-12 gap-4">
      <section
        class="xl:col-span-8 rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] p-5"
      >
        <div class="flex items-center justify-between gap-2 mb-4">
          <div class="flex items-center gap-1.5">
            <h2 class="text-[15px] font-medium text-[var(--ems-text-primary)]">
              24小时负荷与基线对比
            </h2>
            <el-tooltip content="对比今日实测负荷与历史同周期基线负荷，虚线为申报需量红线" placement="top">
              <HelpCircle :size="14" :stroke-width="1.5" class="text-[var(--ems-text-muted)] cursor-help" />
            </el-tooltip>
          </div>
          <span class="text-[12px] text-[var(--ems-text-muted)] tnum">
            申报需量上限：{{ (summary?.hourlyLoadTrend.demandLimitKw ?? 0).toLocaleString() }} kW
          </span>
        </div>
        <div ref="trendChartRef" class="h-[280px] w-full" />
      </section>

      <section
        class="xl:col-span-4 rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] p-5 flex flex-col"
      >
        <div class="flex items-center justify-between mb-3">
          <h2 class="text-[15px] font-medium text-[var(--ems-text-primary)]">能源介质结构</h2>
          <span class="text-[12px] text-[var(--ems-text-muted)]">折标煤占比</span>
        </div>

        <div ref="pieChartRef" class="h-[170px] w-full" />

        <div class="mt-3 divide-y divide-[var(--ems-border-subtle)] text-[13px]">
          <div
            v-for="m in summary?.mediumShare ?? []"
            :key="m.medium"
            class="py-2 flex items-center justify-between gap-2"
          >
            <span class="text-[var(--ems-text-regular)]">{{ m.name }}</span>
            <div class="flex items-center gap-4 tnum">
              <span class="text-[var(--ems-text-primary)] font-medium">
                {{ m.tce.toLocaleString() }} <span class="text-[11.5px] font-normal text-[var(--ems-text-muted)]">tce</span>
              </span>
              <span class="w-11 text-right text-[var(--ems-text-secondary)]">{{ m.percent }}%</span>
            </div>
          </div>
        </div>
      </section>
    </div>

    <!-- 底部 Bento 网格：年度定额执行进度 + 厂区能耗对标 -->
    <div class="grid grid-cols-1 xl:grid-cols-12 gap-4">
      <section
        class="xl:col-span-4 rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] p-5 flex flex-col justify-between"
      >
        <div>
          <div class="flex items-center justify-between">
            <h2 class="text-[15px] font-medium text-[var(--ems-text-primary)]">年度能耗定额执行</h2>
            <StatusBadge
              :type="(summary?.quotaPercent ?? 0) > 95 ? 'warning' : 'success'"
              :text="(summary?.quotaPercent ?? 0) > 95 ? '临近预警' : '受控正常'"
              dot
            />
          </div>

          <div class="mt-5 flex items-baseline justify-between">
            <div>
              <div class="text-[12px] text-[var(--ems-text-muted)]">本年累计综合能耗</div>
              <div class="mt-1 text-[28px] font-semibold text-[var(--ems-text-primary)] tnum">
                {{ (summary?.quotaUsedTce ?? 0).toLocaleString() }}
                <span class="text-[13px] font-normal text-[var(--ems-text-muted)]">tce</span>
              </div>
            </div>
            <div class="text-right">
              <div class="text-[12px] text-[var(--ems-text-muted)]">完成率</div>
              <div class="mt-1 text-[22px] font-semibold text-[var(--ems-primary)] tnum">
                {{ summary?.quotaPercent ?? 0 }}%
              </div>
            </div>
          </div>

          <el-progress
            class="mt-4"
            :percentage="Math.min(100, summary?.quotaPercent ?? 0)"
            :stroke-width="8"
            :show-text="false"
          />
        </div>

        <div
          class="mt-6 pt-3.5 border-t border-[var(--ems-border-subtle)] flex items-center justify-between text-[12.5px]"
        >
          <span class="text-[var(--ems-text-secondary)]">年度下达定额总盘</span>
          <span class="font-medium text-[var(--ems-text-primary)] tnum">
            {{ (summary?.quotaTotalTce ?? 0).toLocaleString() }} tce
          </span>
        </div>
      </section>

      <section
        class="xl:col-span-8 rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] overflow-hidden"
      >
        <div class="px-5 py-3.5 border-b border-[var(--ems-border)] flex items-center justify-between">
          <h2 class="text-[15px] font-medium text-[var(--ems-text-primary)]">厂区能耗对标考核</h2>
          <span class="text-[12px] text-[var(--ems-text-muted)] tnum">
            共 {{ summary?.factoryRanking.length ?? 0 }} 个核算主体
          </span>
        </div>

        <el-table :data="summary?.factoryRanking ?? []" class="w-full">
          <el-table-column prop="factoryName" label="厂区名称" min-width="170" />
          <el-table-column prop="tce" label="累计能耗 (tce)" align="right" width="140">
            <template #default="{ row }">
              <span class="tnum font-medium">{{ row.tce.toLocaleString() }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="quotaTce" label="年度定额 (tce)" align="right" width="140">
            <template #default="{ row }">
              <span class="tnum text-[var(--ems-text-secondary)]">{{ row.quotaTce.toLocaleString() }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="completionRate" label="定额进度" align="right" width="110">
            <template #default="{ row }">
              <span
                class="tnum font-medium"
                :class="row.completionRate > 100 ? 'text-[#DC2626]' : 'text-[var(--ems-text-primary)]'"
              >
                {{ row.completionRate }}%
              </span>
            </template>
          </el-table-column>
          <el-table-column prop="unitCost" label="度电均价 (元)" align="right" width="120">
            <template #default="{ row }">
              <span class="tnum">{{ row.unitCost.toFixed(2) }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="status" label="考核状态" width="104">
            <template #default="{ row }">
              <StatusBadge
                :type="row.status === 'exceed' ? 'danger' : row.status === 'warning' ? 'warning' : 'success'"
                :text="row.status === 'exceed' ? '超标' : row.status === 'warning' ? '预警' : '达标'"
                dot
              />
            </template>
          </el-table-column>
        </el-table>
      </section>
    </div>
  </div>
</template>

<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { HelpCircle } from 'lucide-vue-next'
import * as echarts from 'echarts'
import { getCockpitSummaryApi } from '@/api/energy'
import { usePortalStore } from '@/stores/portal'
import { useAppStore } from '@/stores/app'
import StatusBadge from '@/components/StatusBadge.vue'
import type { CockpitSummary } from '@/types/energy'

const portalStore = usePortalStore()
const appStore = useAppStore()

const summary = ref<CockpitSummary | null>(null)
const trendChartRef = ref<HTMLElement | null>(null)
const pieChartRef = ref<HTMLElement | null>(null)

let trendChart: echarts.ECharts | null = null
let pieChart: echarts.ECharts | null = null
let ro: ResizeObserver | null = null

function renderCharts() {
  if (!summary.value) return
  const style = getComputedStyle(document.documentElement)
  const primary = style.getPropertyValue('--ems-primary').trim() || '#2563eb'
  const textMuted = style.getPropertyValue('--ems-text-muted').trim() || '#94a3b8'
  const border = style.getPropertyValue('--ems-border').trim() || '#e2e8f0'
  const surface = style.getPropertyValue('--ems-surface').trim() || '#ffffff'
  const textPrimary = style.getPropertyValue('--ems-text-primary').trim() || '#0f172a'

  if (trendChartRef.value) {
    if (!trendChart) trendChart = echarts.init(trendChartRef.value)
    const t = summary.value.hourlyLoadTrend
    trendChart.setOption({
      grid: { top: 24, right: 20, bottom: 26, left: 54 },
      legend: {
        right: 0,
        top: 0,
        itemWidth: 12,
        itemHeight: 8,
        textStyle: { color: textMuted, fontSize: 12 }
      },
      tooltip: {
        trigger: 'axis',
        backgroundColor: surface,
        borderColor: border,
        borderWidth: 1,
        textStyle: { color: textPrimary, fontSize: 12 }
      },
      xAxis: {
        type: 'category',
        boundaryGap: false,
        data: t.times,
        axisLine: { lineStyle: { color: border } },
        axisTick: { show: false },
        axisLabel: { color: textMuted, fontSize: 11 }
      },
      yAxis: {
        type: 'value',
        splitLine: { lineStyle: { color: border, type: 'dashed' } },
        axisLabel: { color: textMuted, fontSize: 11 }
      },
      series: [
        {
          name: '今日实测负荷',
          type: 'line',
          smooth: 0.35,
          showSymbol: false,
          lineStyle: { width: 2, color: primary },
          itemStyle: { color: primary },
          areaStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: `${primary}24` },
              { offset: 1, color: `${primary}02` }
            ])
          },
          data: t.actualKw
        },
        {
          name: '历史基线',
          type: 'line',
          smooth: 0.35,
          showSymbol: false,
          lineStyle: { width: 1.5, type: 'dashed', color: '#94A3B8' },
          itemStyle: { color: '#94A3B8' },
          data: t.baselineKw
        }
      ]
    })
  }

  if (pieChartRef.value) {
    if (!pieChart) pieChart = echarts.init(pieChartRef.value)
    pieChart.setOption({
      tooltip: {
        trigger: 'item',
        backgroundColor: surface,
        borderColor: border,
        borderWidth: 1,
        textStyle: { color: textPrimary, fontSize: 12 },
        formatter: '{b}: {c} tce ({d}%)'
      },
      series: [
        {
          type: 'pie',
          radius: ['58%', '82%'],
          center: ['50%', '50%'],
          avoidLabelOverlap: false,
          label: { show: false },
          itemStyle: { borderColor: surface, borderWidth: 2 },
          color: [primary, '#0EA5E9', '#10B981'],
          data: summary.value.mediumShare.map((m) => ({
            name: m.name,
            value: m.tce
          }))
        }
      ]
    })
  }
}

async function fetchData() {
  summary.value = await getCockpitSummaryApi(portalStore.selectedFactoryId)
  await nextTick()
  renderCharts()
}

watch(() => portalStore.selectedFactoryId, fetchData)
watch(() => [appStore.themeMode, appStore.themeColor], () => nextTick(renderCharts))

onMounted(() => {
  fetchData()
  ro = new ResizeObserver(() => {
    trendChart?.resize()
    pieChart?.resize()
  })
  if (trendChartRef.value) ro.observe(trendChartRef.value)
  if (pieChartRef.value) ro.observe(pieChartRef.value)
})

onBeforeUnmount(() => {
  ro?.disconnect()
  trendChart?.dispose()
  pieChart?.dispose()
})
</script>
