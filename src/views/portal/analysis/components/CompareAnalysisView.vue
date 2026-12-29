<template>
  <div class="flex flex-col lg:flex-row gap-4 items-start">
    <!-- 左侧树形导航面板（232px，与能耗统计一致） -->
    <aside
      v-show="!treeCollapsed"
      class="w-full lg:w-[232px] shrink-0 rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] flex flex-col overflow-hidden lg:sticky lg:top-0 lg:h-[calc(100vh-88px)]"
    >
      <div class="p-3 border-b border-[var(--ems-border)] space-y-2.5">
        <div
          class="grid grid-cols-2 p-0.5 rounded-[6px] bg-[var(--ems-surface-muted)] border border-[var(--ems-border-subtle)]"
        >
          <button
            type="button"
            class="h-7 rounded-[5px] text-[12.5px] font-medium transition-all"
            :class="
              treeMode === 'area'
                ? 'bg-[var(--ems-surface)] text-[var(--ems-text-primary)] shadow-[0_1px_2px_rgba(15,23,42,0.06)]'
                : 'text-[var(--ems-text-secondary)] hover:text-[var(--ems-text-primary)]'
            "
            @click="switchTreeMode('area')"
          >
            按区域
          </button>
          <button
            type="button"
            class="h-7 rounded-[5px] text-[12.5px] font-medium transition-all"
            :class="
              treeMode === 'department'
                ? 'bg-[var(--ems-surface)] text-[var(--ems-text-primary)] shadow-[0_1px_2px_rgba(15,23,42,0.06)]'
                : 'text-[var(--ems-text-secondary)] hover:text-[var(--ems-text-primary)]'
            "
            @click="switchTreeMode('department')"
          >
            按部门
          </button>
        </div>

        <el-input
          v-model="treeKeyword"
          :placeholder="treeMode === 'area' ? '搜索区域' : '搜索部门'"
          clearable
          size="small"
        >
          <template #prefix>
            <Search :size="13" :stroke-width="1.6" class="text-[var(--ems-text-muted)]" />
          </template>
        </el-input>
      </div>

      <el-scrollbar class="flex-1 p-2">
        <el-tree
          ref="treeRef"
          class="ems-tree"
          :data="treeData"
          node-key="id"
          :props="{ label: 'label', children: 'children' }"
          :current-node-key="selectedNodeId"
          :filter-node-method="filterTreeNode"
          default-expand-all
          highlight-current
          :expand-on-click-node="false"
          @node-click="handleNodeClick"
        >
          <template #default="{ data: node }">
            <div class="flex items-center gap-1.5 min-w-0 pr-2 text-[13px]">
              <Building2
                v-if="node.level === 'group'"
                :size="14"
                :stroke-width="1.5"
                class="text-[var(--ems-text-muted)] shrink-0"
              />
              <Factory
                v-else-if="node.level === 'factory'"
                :size="14"
                :stroke-width="1.5"
                class="text-[var(--ems-text-muted)] shrink-0"
              />
              <MapPin
                v-else-if="treeMode === 'area'"
                :size="13.5"
                :stroke-width="1.5"
                class="text-[var(--ems-text-muted)] shrink-0"
              />
              <Layers
                v-else
                :size="13.5"
                :stroke-width="1.5"
                class="text-[var(--ems-text-muted)] shrink-0"
              />
              <span class="truncate">{{ node.label }}</span>
            </div>
          </template>
        </el-tree>
      </el-scrollbar>
    </aside>

    <!-- 右侧主工作区 -->
    <div class="flex-1 min-w-0 w-full space-y-4">
      <!-- 顶部标题栏 -->
      <div class="flex items-center justify-between gap-3">
        <div class="flex items-center gap-2 min-w-0">
          <button
            type="button"
            class="hidden lg:inline-flex h-7 w-7 items-center justify-center rounded-[6px] border border-[var(--ems-border)] bg-[var(--ems-surface)] text-[var(--ems-text-secondary)] hover:text-[var(--ems-text-primary)] transition-colors shrink-0"
            :title="treeCollapsed ? '展开左侧目录树' : '收起左侧目录树'"
            @click="toggleTreePanel"
          >
            <PanelLeftOpen v-if="treeCollapsed" :size="14" :stroke-width="1.6" />
            <PanelLeftClose v-else :size="14" :stroke-width="1.6" />
          </button>

          <h1 class="text-[20px] font-semibold tracking-tight text-[var(--ems-text-primary)] truncate">
            {{ result?.nodeName || pageTitle }}
          </h1>

          <el-tooltip :content="pageTooltip" placement="right">
            <HelpCircle :size="15" :stroke-width="1.5" class="text-[var(--ems-text-muted)] cursor-help shrink-0" />
          </el-tooltip>
        </div>
      </div>

      <!-- 统一单行筛选控制栏 -->
      <section
        class="rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3"
      >
        <div
          class="inline-flex items-center p-0.5 rounded-[6px] bg-[var(--ems-surface-muted)] border border-[var(--ems-border-subtle)]"
        >
          <button
            v-for="item in mediumOptions"
            :key="item.value"
            type="button"
            class="h-7 px-3 rounded-[5px] text-[12.5px] font-medium transition-all whitespace-nowrap"
            :class="
              medium === item.value
                ? 'bg-[var(--ems-surface)] text-[var(--ems-primary)] shadow-[0_1px_2px_rgba(15,23,42,0.06)]'
                : 'text-[var(--ems-text-secondary)] hover:text-[var(--ems-text-primary)]'
            "
            @click="switchMedium(item.value)"
          >
            {{ item.label }}
          </button>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <div
            class="inline-flex items-center p-0.5 rounded-[6px] bg-[var(--ems-surface-muted)] border border-[var(--ems-border-subtle)]"
          >
            <button
              v-for="g in granularityOptions"
              :key="g.value"
              type="button"
              class="h-7 px-3 rounded-[5px] text-[12.5px] font-medium transition-all"
              :class="
                granularity === g.value
                  ? 'bg-[var(--ems-surface)] text-[var(--ems-text-primary)] shadow-[0_1px_2px_rgba(15,23,42,0.06)]'
                  : 'text-[var(--ems-text-secondary)] hover:text-[var(--ems-text-primary)]'
              "
              @click="switchGranularity(g.value)"
            >
              {{ g.label }}
            </button>
          </div>

          <el-date-picker
            v-model="selectedPeriod"
            :type="granularity === 'day' ? 'date' : granularity === 'year' ? 'year' : 'month'"
            :value-format="granularity === 'day' ? 'YYYY-MM-DD' : granularity === 'year' ? 'YYYY' : 'YYYY-MM'"
            :clearable="false"
            class="!w-[136px]"
            @change="fetchData"
          />
        </div>
      </section>

      <!-- 4 张核心对比 KPI 卡 -->
      <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <div class="rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] px-4 py-3.5 min-w-0">
          <div class="text-[12px] font-medium text-[var(--ems-text-secondary)]">本期用量</div>
          <div class="mt-1.5 flex items-baseline gap-1 whitespace-nowrap">
            <span class="text-[22px] font-semibold tracking-tight text-[var(--ems-text-primary)] tnum">
              {{ (result?.currentTotal ?? 0).toLocaleString() }}
            </span>
            <span class="text-[12px] text-[var(--ems-text-muted)]">{{ result?.unit }}</span>
          </div>
          <div class="mt-1.5 text-[12px] text-[var(--ems-text-muted)] tnum">
            {{ selectedPeriod }}
          </div>
        </div>

        <div class="rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] px-4 py-3.5 min-w-0">
          <div class="text-[12px] font-medium text-[var(--ems-text-secondary)]">{{ baselineLabel }}</div>
          <div class="mt-1.5 flex items-baseline gap-1 whitespace-nowrap">
            <span class="text-[22px] font-semibold tracking-tight text-[var(--ems-text-primary)] tnum">
              {{ (result?.baselineTotal ?? 0).toLocaleString() }}
            </span>
            <span class="text-[12px] text-[var(--ems-text-muted)]">{{ result?.unit }}</span>
          </div>
          <div class="mt-1.5 text-[12px] text-[var(--ems-text-muted)]">
            {{ isYoy ? '去年同周期基线' : '上一相邻周期基线' }}
          </div>
        </div>

        <div class="rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] px-4 py-3.5 min-w-0">
          <div class="text-[12px] font-medium text-[var(--ems-text-secondary)]">增减量</div>
          <div class="mt-1.5 flex items-baseline gap-1 whitespace-nowrap">
            <span
              class="text-[22px] font-semibold tracking-tight tnum"
              :class="(result?.diffTotal ?? 0) <= 0 ? 'text-[#059669]' : 'text-[#DC2626]'"
            >
              {{ (result?.diffTotal ?? 0) > 0 ? '+' : '' }}{{ (result?.diffTotal ?? 0).toLocaleString() }}
            </span>
            <span class="text-[12px] text-[var(--ems-text-muted)]">{{ result?.unit }}</span>
          </div>
          <div class="mt-1.5 text-[12px] text-[var(--ems-text-muted)]">
            {{ (result?.diffTotal ?? 0) <= 0 ? '较基线下降' : '较基线上升' }}
          </div>
        </div>

        <div class="rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] px-4 py-3.5 min-w-0">
          <div class="text-[12px] font-medium text-[var(--ems-text-secondary)]">
            {{ isYoy ? '同比变化率' : '环比变化率' }}
          </div>
          <div class="mt-1.5 flex items-baseline gap-1 whitespace-nowrap">
            <span
              class="text-[22px] font-semibold tracking-tight tnum"
              :class="(result?.ratePercent ?? 0) <= 0 ? 'text-[#059669]' : 'text-[#DC2626]'"
            >
              {{ (result?.ratePercent ?? 0) > 0 ? '+' : '' }}{{ result?.ratePercent ?? 0 }}%
            </span>
          </div>
          <div class="mt-1.5 text-[12px] text-[var(--ems-text-muted)] tnum truncate">
            最大增幅 {{ result?.peakIncreaseLabel }} ({{ (result?.peakIncreaseRate ?? 0) > 0 ? '+' : '' }}{{ result?.peakIncreaseRate ?? 0 }}%)
          </div>
        </div>
      </div>

      <!-- 双轴对比趋势图（柱图 + 变化率折线） -->
      <section class="rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] p-5">
        <div class="flex items-center justify-between gap-2 mb-3.5">
          <div class="flex items-center gap-2">
            <h2 class="text-[15px] font-medium text-[var(--ems-text-primary)]">
              {{ isYoy ? '同比趋势' : '环比趋势' }}
            </h2>
            <span class="text-[12px] text-[var(--ems-text-muted)] tnum">
              {{ result?.unit }} / %
            </span>
          </div>

          <el-tooltip content="导出图表 (PNG)" placement="top">
            <button
              type="button"
              class="h-7 w-7 inline-flex items-center justify-center rounded-[6px] text-[var(--ems-text-secondary)] hover:text-[var(--ems-primary)] hover:bg-[var(--ems-surface-muted)] transition-colors"
              @click="exportChartPng"
            >
              <Download :size="14" :stroke-width="1.6" />
            </button>
          </el-tooltip>
        </div>

        <div ref="chartRef" class="h-[292px] w-full" />
      </section>

      <!-- 按时段对比明细表（与趋势图 1:1 一致，含表尾合计行） -->
      <section class="rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] overflow-hidden">
        <div class="px-5 py-3.5 border-b border-[var(--ems-border)] flex items-center justify-between gap-2">
          <div class="flex items-center gap-2">
            <h2 class="text-[15px] font-medium text-[var(--ems-text-primary)]">
              {{ isYoy ? '同比明细' : '环比明细' }}
            </h2>
            <span class="text-[12px] text-[var(--ems-text-muted)] tnum">{{ result?.unit }}</span>
          </div>

          <div class="flex items-center gap-2.5">
            <span class="text-[12px] text-[var(--ems-text-muted)] tnum">
              共 {{ result?.points.length ?? 0 }} 条
            </span>
            <span class="h-3.5 w-px bg-[var(--ems-border)]" />
            <button
              type="button"
              class="h-7 px-2 rounded-[6px] inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[var(--ems-text-secondary)] hover:text-[var(--ems-primary)] hover:bg-[var(--ems-surface-muted)] transition-colors"
              @click="exportCsv"
            >
              <Download :size="13.5" :stroke-width="1.6" />
              <span>导出</span>
            </button>
          </div>
        </div>

        <el-table
          :data="result?.points ?? []"
          show-summary
          :summary-method="getSummaries"
          class="ems-datatable w-full"
          empty-text="暂无对比数据"
        >
          <el-table-column prop="label" label="时段" min-width="116">
            <template #default="{ row }">
              <span class="tnum text-[var(--ems-text-primary)]">{{ row.label }}</span>
            </template>
          </el-table-column>

          <el-table-column
            prop="current"
            :label="`本期 (${result?.unit || ''})`"
            align="right"
            min-width="136"
          >
            <template #default="{ row }">
              <span class="tnum font-medium text-[var(--ems-text-primary)]">
                {{ row.current.toLocaleString() }}
              </span>
            </template>
          </el-table-column>

          <el-table-column
            prop="baseline"
            :label="`${baselineLabel} (${result?.unit || ''})`"
            align="right"
            min-width="136"
          >
            <template #default="{ row }">
              <span class="tnum text-[var(--ems-text-secondary)]">
                {{ row.baseline.toLocaleString() }}
              </span>
            </template>
          </el-table-column>

          <el-table-column prop="diff" label="增减量" align="right" width="124">
            <template #default="{ row }">
              <span class="tnum" :class="row.diff <= 0 ? 'text-[#059669]' : 'text-[#DC2626]'">
                {{ row.diff > 0 ? '+' : '' }}{{ row.diff.toLocaleString() }}
              </span>
            </template>
          </el-table-column>

          <el-table-column prop="rate" :label="isYoy ? '同比' : '环比'" align="right" width="102">
            <template #default="{ row }">
              <span class="tnum font-medium" :class="row.rate <= 0 ? 'text-[#059669]' : 'text-[#DC2626]'">
                {{ row.rate > 0 ? '+' : '' }}{{ row.rate }}%
              </span>
            </template>
          </el-table-column>

          <el-table-column prop="status" label="状态" width="110">
            <template #default="{ row }">
              <StatusBadge
                :type="row.status === 'danger' ? 'danger' : row.status === 'warning' ? 'warning' : 'success'"
                :text="getStatusText(row.status)"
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
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { ElMessage, type ElTree } from 'element-plus'
import {
  Building2,
  Download,
  Factory,
  HelpCircle,
  Layers,
  MapPin,
  PanelLeftClose,
  PanelLeftOpen,
  Search
} from 'lucide-vue-next'
import * as echarts from 'echarts'
import { getEnergyMomApi, getEnergyYoyApi, getStatisticsTreeApi } from '@/api/energy'
import { useAppStore } from '@/stores/app'
import StatusBadge from '@/components/StatusBadge.vue'
import type {
  EnergyComparePoint,
  EnergyCompareResult,
  EnergyMedium,
  StatisticsTreeMode,
  StatisticsTreeNode
} from '@/types/energy'

const props = defineProps<{
  mode: 'yoy' | 'mom'
}>()

const appStore = useAppStore()
const isYoy = computed(() => props.mode === 'yoy')

const treeMode = ref<StatisticsTreeMode>('area')
const treeCollapsed = ref(false)
const treeKeyword = ref('')
const treeData = ref<StatisticsTreeNode[]>([])
const selectedNodeId = ref('')
const treeRef = ref<InstanceType<typeof ElTree> | null>(null)

const medium = ref<EnergyMedium>('electricity')
const granularity = ref<'day' | 'month' | 'year'>(props.mode === 'yoy' ? 'year' : 'month')
const selectedPeriod = ref(props.mode === 'yoy' ? '2026' : '2026-12')

const result = ref<EnergyCompareResult | null>(null)
const chartRef = ref<HTMLElement | null>(null)
let chart: echarts.ECharts | null = null
let ro: ResizeObserver | null = null

const mediumOptions: { label: string; value: EnergyMedium }[] = [
  { label: '电力', value: 'electricity' },
  { label: '水', value: 'water' },
  { label: '天然气', value: 'gas' }
]

const granularityOptions: { label: string; value: 'day' | 'month' | 'year' }[] = [
  { label: '日', value: 'day' },
  { label: '月', value: 'month' },
  { label: '年', value: 'year' }
]

const currentMediumLabel = computed(
  () => mediumOptions.find((m) => m.value === medium.value)?.label ?? '电力'
)

const pageTitle = computed(() => (isYoy.value ? '能耗同比' : '能耗环比'))
const baselineLabel = computed(() => (isYoy.value ? '去年同期' : '上期用量'))
const pageTooltip = computed(() =>
  isYoy.value
    ? '按所选区域/部门节点对比本期与去年同期用量：日对比 24 小时，月对比当月天数，年对比 12 个月（同比 ≥ +8% 标红提醒）'
    : '按所选区域/部门节点对比本期与上一相邻周期用量波动：日对比昨日 24 小时，月对比上月逐日，年对比 12 个月（环比 ≥ +10% 标红预警）'
)

function getStatusText(status: EnergyComparePoint['status']) {
  if (isYoy.value) {
    return status === 'danger' ? '异常抬升' : status === 'warning' ? '偏高' : '正常'
  }
  return status === 'danger' ? '异动预警' : status === 'warning' ? '偏高' : '平稳'
}

function filterTreeNode(value: string, data: Record<string, unknown>) {
  if (!value) return true
  return String(data.label || '').toLowerCase().includes(value.trim().toLowerCase())
}

watch(treeKeyword, (val) => {
  treeRef.value?.filter(val)
})

async function loadTree() {
  treeData.value = await getStatisticsTreeApi(treeMode.value)
  const rootId = treeData.value[0]?.id || ''
  selectedNodeId.value = rootId
  await nextTick()
  treeRef.value?.setCurrentKey(rootId)
  await fetchData()
}

function switchTreeMode(mode: StatisticsTreeMode) {
  if (treeMode.value === mode) return
  treeMode.value = mode
  treeKeyword.value = ''
  loadTree()
}

function toggleTreePanel() {
  treeCollapsed.value = !treeCollapsed.value
  nextTick(() => chart?.resize())
}

function handleNodeClick(node: StatisticsTreeNode) {
  selectedNodeId.value = node.id
  fetchData()
}

function switchMedium(val: EnergyMedium) {
  if (medium.value === val) return
  medium.value = val
  fetchData()
}

function switchGranularity(val: 'day' | 'month' | 'year') {
  if (granularity.value === val) return
  granularity.value = val
  if (val === 'day') selectedPeriod.value = '2026-12-29'
  else if (val === 'year') selectedPeriod.value = '2026'
  else selectedPeriod.value = '2026-12'
  fetchData()
}

function getSummaries(param: { columns: Array<{ property?: string }>; data: EnergyComparePoint[] }) {
  const { columns, data: rows } = param
  const curSum = rows.reduce((s, r) => s + r.current, 0)
  const baseSum = rows.reduce((s, r) => s + r.baseline, 0)
  const diffSum = curSum - baseSum
  const rate = baseSum ? Number(((diffSum / baseSum) * 100).toFixed(1)) : 0

  return columns.map((col, idx) => {
    if (idx === 0) return '合计'
    const prop = col.property as keyof EnergyComparePoint | undefined
    if (prop === 'current') return curSum.toLocaleString()
    if (prop === 'baseline') return baseSum.toLocaleString()
    if (prop === 'diff') return `${diffSum > 0 ? '+' : ''}${diffSum.toLocaleString()}`
    if (prop === 'rate') return `${rate > 0 ? '+' : ''}${rate}%`
    return ''
  })
}

function renderChart() {
  if (!chartRef.value || !result.value) return
  if (!chart) chart = echarts.init(chartRef.value)

  const style = getComputedStyle(document.documentElement)
  const primary = style.getPropertyValue('--ems-primary').trim() || '#2563eb'
  const textMuted = style.getPropertyValue('--ems-text-muted').trim() || '#94a3b8'
  const border = style.getPropertyValue('--ems-border').trim() || '#e2e8f0'
  const surface = style.getPropertyValue('--ems-surface').trim() || '#ffffff'
  const textPrimary = style.getPropertyValue('--ems-text-primary').trim() || '#0f172a'

  const points = result.value.points
  const unit = result.value.unit
  const labelInterval = granularity.value === 'month' ? 2 : granularity.value === 'day' ? 1 : 0
  const lineColor = isYoy.value ? '#D97706' : '#0EA5E9'

  chart.setOption(
    {
      grid: { top: 32, right: 48, bottom: 26, left: 60 },
      legend: {
        right: 0,
        top: 0,
        itemWidth: 12,
        itemHeight: 8,
        textStyle: { color: textMuted, fontSize: 12 }
      },
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: 'shadow' },
        backgroundColor: surface,
        borderColor: border,
        borderWidth: 1,
        textStyle: { color: textPrimary, fontSize: 12 },
        formatter: (params: unknown) => {
          const list = params as Array<{ axisValue: string; seriesName: string; value: number; color: string }>
          const header = `${selectedPeriod.value} · ${list[0]?.axisValue ?? ''}`
          const rowsHtml = list
            .map((item) => {
              const suffix = item.seriesName.includes('率') ? '%' : ` ${unit}`
              const valStr = item.seriesName.includes('率')
                ? `${item.value > 0 ? '+' : ''}${item.value}${suffix}`
                : `${Number(item.value).toLocaleString()}${suffix}`
              return `<div style="display:flex;justify-content:space-between;gap:16px;margin-top:3px">
                <span style="color:${textMuted}"><span style="display:inline-block;width:7px;height:7px;border-radius:50%;background:${item.color};margin-right:6px"></span>${item.seriesName}</span>
                <span style="font-weight:600">${valStr}</span>
              </div>`
            })
            .join('')
          return `<div style="font-variant-numeric:tabular-nums"><div style="color:${textMuted};margin-bottom:4px">${header}</div>${rowsHtml}</div>`
        }
      },
      xAxis: {
        type: 'category',
        data: points.map((p) => p.label),
        axisLine: { lineStyle: { color: border } },
        axisTick: { show: false },
        axisLabel: { color: textMuted, fontSize: 11, interval: labelInterval }
      },
      yAxis: [
        {
          type: 'value',
          splitLine: { lineStyle: { color: border, type: 'dashed' } },
          axisLabel: {
            color: textMuted,
            fontSize: 11,
            formatter: (v: number) => v.toLocaleString()
          }
        },
        {
          type: 'value',
          splitLine: { show: false },
          axisLabel: { color: textMuted, fontSize: 11, formatter: '{value}%' }
        }
      ],
      series: [
        {
          name: '本期',
          type: 'bar',
          barMaxWidth: granularity.value === 'year' ? 16 : 9,
          itemStyle: { color: primary, borderRadius: [3, 3, 0, 0] },
          data: points.map((p) => p.current)
        },
        {
          name: baselineLabel.value,
          type: 'bar',
          barMaxWidth: granularity.value === 'year' ? 16 : 9,
          itemStyle: { color: '#CBD5E1', borderRadius: [3, 3, 0, 0] },
          data: points.map((p) => p.baseline)
        },
        {
          name: isYoy.value ? '同比增长率' : '环比增长率',
          type: 'line',
          yAxisIndex: 1,
          smooth: 0.3,
          showSymbol: granularity.value === 'year',
          symbolSize: 5,
          lineStyle: { width: 1.8, color: lineColor },
          itemStyle: { color: lineColor },
          data: points.map((p) => p.rate)
        }
      ]
    },
    true
  )
}

async function fetchData() {
  const payload = {
    treeMode: treeMode.value,
    nodeId: selectedNodeId.value,
    medium: medium.value,
    granularity: granularity.value,
    period: selectedPeriod.value
  }
  result.value = isYoy.value ? await getEnergyYoyApi(payload) : await getEnergyMomApi(payload)
  await nextTick()
  renderChart()
}

function exportChartPng() {
  if (!chart || !result.value) return
  const surface =
    getComputedStyle(document.documentElement).getPropertyValue('--ems-surface').trim() || '#ffffff'
  const a = document.createElement('a')
  a.href = chart.getDataURL({ type: 'png', pixelRatio: 2, backgroundColor: surface })
  a.download = `${pageTitle.value}_${currentMediumLabel.value}_${result.value.nodeName}_${selectedPeriod.value}.png`
  a.click()
  ElMessage.success('已导出图表 (PNG)')
}

function exportCsv() {
  if (!result.value) return
  const u = result.value.unit
  const rateCol = isYoy.value ? '同比(%)' : '环比(%)'
  const headers = ['时段', `本期(${u})`, `${baselineLabel.value}(${u})`, '增减量', rateCol, '状态']
  const lines = [
    headers.join(','),
    ...result.value.points.map((r) =>
      [r.label, r.current, r.baseline, r.diff, r.rate, getStatusText(r.status)].join(',')
    )
  ]
  const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${pageTitle.value}_${currentMediumLabel.value}_${result.value.nodeName}_${selectedPeriod.value}.csv`
  a.click()
  URL.revokeObjectURL(url)
  ElMessage.success('已导出对比明细')
}

watch(() => [appStore.themeMode, appStore.themeColor], () => nextTick(renderChart))

onMounted(() => {
  loadTree()
  if (chartRef.value) {
    ro = new ResizeObserver(() => chart?.resize())
    ro.observe(chartRef.value)
  }
})

onBeforeUnmount(() => {
  ro?.disconnect()
  chart?.dispose()
})
</script>
