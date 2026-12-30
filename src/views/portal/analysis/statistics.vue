<template>
  <div class="flex flex-col lg:flex-row gap-4 items-start">
    <!-- 左侧树形导航面板（252px，支持按区域 / 按部门切换与收起） -->
    <aside
      v-show="!treeCollapsed"
      class="w-full lg:w-[252px] shrink-0 rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] flex flex-col overflow-hidden lg:sticky lg:top-0 lg:h-[calc(100vh-88px)]"
    >
      <div class="p-3 border-b border-[var(--ems-border)] space-y-2.5">
        <!-- 50/50 极简分段切换器（仅本部门数据权限仅开放按部门） -->
        <div
          v-if="!isDeptOnly"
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
          :placeholder="treeMode === 'area' ? '搜索厂区或区域' : '搜索厂区或部门'"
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
              <span class="truncate" :title="node.label">{{ node.label }}</span>
            </div>
          </template>
        </el-tree>
      </el-scrollbar>
    </aside>

    <!-- 右侧主工作区 -->
    <div class="flex-1 min-w-0 w-full space-y-4">
      <!-- 顶部标题栏 -->
      <div class="flex flex-wrap items-center justify-between gap-3">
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
            {{ stats?.nodeName || '能耗统计' }}
          </h1>

          <el-tooltip
            content="按所选区域/部门节点统计电/水/气用量：日展示 24 小时，月按当月自然天数展示，年展示 12 个月，自定义支持最长 90 天按日统计"
            placement="right"
          >
            <HelpCircle :size="15" :stroke-width="1.5" class="text-[var(--ems-text-muted)] cursor-help shrink-0" />
          </el-tooltip>
        </div>
      </div>

      <!-- 统一 32px 筛选控制栏 -->
      <section
        class="rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3"
      >
        <div class="flex flex-wrap items-center gap-2.5">
          <!-- 能源介质切换 -->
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
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <!-- 日 / 月 / 年切换 -->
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
            v-if="granularity !== 'custom'"
            v-model="selectedPeriod"
            size="default"
            :type="granularity === 'day' ? 'date' : granularity === 'year' ? 'year' : 'month'"
            :value-format="granularity === 'day' ? 'YYYY-MM-DD' : granularity === 'year' ? 'YYYY' : 'YYYY-MM'"
            :clearable="false"
            class="!w-[136px]"
            @change="fetchStats"
          />

          <el-date-picker
            v-else
            v-model="customRange"
            size="default"
            type="daterange"
            value-format="YYYY-MM-DD"
            range-separator="至"
            start-placeholder="开始日期"
            end-placeholder="结束日期"
            :shortcuts="customShortcuts"
            :clearable="false"
            class="!w-[240px]"
            @change="handleCustomRangeChange"
          />
        </div>
      </section>

      <!-- 4 张核心 KPI 指标卡（紧凑排版，1440px 下无挤压折行） -->
      <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <div class="rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] px-4 py-3.5 min-w-0">
          <div class="text-[12px] font-medium text-[var(--ems-text-secondary)]">本期用量</div>
          <div class="mt-1.5 flex items-baseline gap-1 whitespace-nowrap">
            <span class="text-[22px] font-semibold tracking-tight text-[var(--ems-text-primary)] tnum">
              {{ (stats?.kpis.currentTotal ?? 0).toLocaleString() }}
            </span>
            <span class="text-[12px] text-[var(--ems-text-muted)]">{{ stats?.unit }}</span>
          </div>
          <div class="mt-1.5 text-[12px] text-[var(--ems-text-muted)] tnum truncate">
            {{ avgPrefix }} {{ (stats?.kpis.avgValue ?? 0).toLocaleString() }} {{ stats?.unit }}
          </div>
        </div>

        <div class="rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] px-4 py-3.5 min-w-0">
          <div class="text-[12px] font-medium text-[var(--ems-text-secondary)]">上期用量</div>
          <div class="mt-1.5 flex items-baseline gap-1 whitespace-nowrap">
            <span class="text-[22px] font-semibold tracking-tight text-[var(--ems-text-primary)] tnum">
              {{ (stats?.kpis.prevTotal ?? 0).toLocaleString() }}
            </span>
            <span class="text-[12px] text-[var(--ems-text-muted)]">{{ stats?.unit }}</span>
          </div>
          <div class="mt-1.5 text-[12px] text-[var(--ems-text-muted)] tnum">
            环比
            <span
              class="font-medium ml-0.5"
              :class="(stats?.kpis.momPercent ?? 0) <= 0 ? 'text-[#059669]' : 'text-[#DC2626]'"
            >
              {{ (stats?.kpis.momPercent ?? 0) > 0 ? '+' : '' }}{{ stats?.kpis.momPercent ?? 0 }}%
            </span>
          </div>
        </div>

        <div class="rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] px-4 py-3.5 min-w-0">
          <div class="text-[12px] font-medium text-[var(--ems-text-secondary)]">去年同期</div>
          <div class="mt-1.5 flex items-baseline gap-1 whitespace-nowrap">
            <span class="text-[22px] font-semibold tracking-tight text-[var(--ems-text-primary)] tnum">
              {{ (stats?.kpis.yoyTotal ?? 0).toLocaleString() }}
            </span>
            <span class="text-[12px] text-[var(--ems-text-muted)]">{{ stats?.unit }}</span>
          </div>
          <div class="mt-1.5 text-[12px] text-[var(--ems-text-muted)] tnum">
            同比
            <span
              class="font-medium ml-0.5"
              :class="(stats?.kpis.yoyPercent ?? 0) <= 0 ? 'text-[#059669]' : 'text-[#DC2626]'"
            >
              {{ (stats?.kpis.yoyPercent ?? 0) > 0 ? '+' : '' }}{{ stats?.kpis.yoyPercent ?? 0 }}%
            </span>
          </div>
        </div>

        <div class="rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] px-4 py-3.5 min-w-0">
          <div class="text-[12px] font-medium text-[var(--ems-text-secondary)]">时段峰值</div>
          <div class="mt-1.5 flex items-baseline gap-1 whitespace-nowrap">
            <span class="text-[22px] font-semibold tracking-tight text-[var(--ems-text-primary)] tnum">
              {{ (stats?.kpis.peakValue ?? 0).toLocaleString() }}
            </span>
            <span class="text-[12px] text-[var(--ems-text-muted)]">{{ stats?.unit }}</span>
          </div>
          <div class="mt-1.5 text-[12px] text-[var(--ems-text-muted)] tnum">
            {{ stats?.kpis.peakLabel || '-' }}
          </div>
        </div>
      </div>

      <!-- 趋势图卡片（日 24h / 月 28~31天 / 年 12个月） -->
      <section class="rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] p-5">
        <div class="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div class="flex items-center gap-2">
            <h2 class="text-[15px] font-medium text-[var(--ems-text-primary)]">用能趋势</h2>
            <span class="text-[12px] text-[var(--ems-text-muted)] tnum">{{ stats?.unit }}</span>
          </div>

          <div class="flex items-center gap-2">
            <div
              class="inline-flex items-center p-0.5 rounded-[6px] bg-[var(--ems-surface-muted)] border border-[var(--ems-border-subtle)]"
            >
              <button
                type="button"
                class="h-6 px-2.5 rounded-[4px] text-[12px] font-medium transition-all"
                :class="
                  chartType === 'bar'
                    ? 'bg-[var(--ems-surface)] text-[var(--ems-text-primary)] shadow-[0_1px_2px_rgba(15,23,42,0.06)]'
                    : 'text-[var(--ems-text-secondary)] hover:text-[var(--ems-text-primary)]'
                "
                @click="switchChartType('bar')"
              >
                柱状图
              </button>
              <button
                type="button"
                class="h-6 px-2.5 rounded-[4px] text-[12px] font-medium transition-all"
                :class="
                  chartType === 'line'
                    ? 'bg-[var(--ems-surface)] text-[var(--ems-text-primary)] shadow-[0_1px_2px_rgba(15,23,42,0.06)]'
                    : 'text-[var(--ems-text-secondary)] hover:text-[var(--ems-text-primary)]'
                "
                @click="switchChartType('line')"
              >
                折线图
              </button>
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
        </div>

        <div
          v-if="stats && stats.kpis.currentTotal === 0"
          class="h-[280px] flex flex-col items-center justify-center text-center text-[13px] text-[var(--ems-text-muted)]"
        >
          <span>当前节点暂未产生有效计量数据（可能尚未绑定表计或无抄表记录）</span>
        </div>
        <div v-show="!stats || stats.kpis.currentTotal > 0" ref="chartRef" class="h-[280px] w-full" />
      </section>

      <!-- 用能明细列表（按时段展示当前选中节点数据，与趋势图 100% 一致） -->
      <section class="rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] overflow-hidden">
        <div class="px-5 py-3.5 border-b border-[var(--ems-border)] flex items-center justify-between gap-2">
          <div class="flex items-center gap-2">
            <h2 class="text-[15px] font-medium text-[var(--ems-text-primary)]">用能明细</h2>
            <span class="text-[12px] text-[var(--ems-text-muted)] tnum">{{ stats?.unit }}</span>
          </div>
          <div class="flex items-center gap-2.5">
            <span class="text-[12px] text-[var(--ems-text-muted)] tnum">
              共 {{ stats?.timeRows.length ?? 0 }} 条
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
          :data="stats?.timeRows ?? []"
          show-summary
          :summary-method="getTimelineSummaries"
          class="ems-datatable w-full"
          empty-text="暂无统计数据"
        >
          <el-table-column prop="label" label="时段" min-width="120">
            <template #default="{ row }">
              <span class="tnum text-[var(--ems-text-primary)]">{{ row.label }}</span>
            </template>
          </el-table-column>

          <el-table-column
            prop="currentUsage"
            :label="`本期 (${stats?.unit || ''})`"
            align="right"
            min-width="130"
          >
            <template #default="{ row }">
              <span class="tnum font-medium text-[var(--ems-text-primary)]">
                {{ row.currentUsage.toLocaleString() }}
              </span>
            </template>
          </el-table-column>

          <el-table-column
            prop="prevUsage"
            :label="`上期 (${stats?.unit || ''})`"
            align="right"
            min-width="130"
          >
            <template #default="{ row }">
              <span class="tnum text-[var(--ems-text-secondary)]">
                {{ row.prevUsage.toLocaleString() }}
              </span>
            </template>
          </el-table-column>

          <el-table-column prop="momPercent" label="环比" align="right" width="94">
            <template #default="{ row }">
              <span
                class="tnum font-medium"
                :class="row.momPercent <= 0 ? 'text-[#059669]' : 'text-[#DC2626]'"
              >
                {{ row.momPercent > 0 ? '+' : '' }}{{ row.momPercent }}%
              </span>
            </template>
          </el-table-column>

          <el-table-column
            prop="yoyUsage"
            :label="`去年同期 (${stats?.unit || ''})`"
            align="right"
            min-width="130"
          >
            <template #default="{ row }">
              <span class="tnum text-[var(--ems-text-secondary)]">
                {{ row.yoyUsage.toLocaleString() }}
              </span>
            </template>
          </el-table-column>

          <el-table-column prop="yoyPercent" label="同比" align="right" width="94">
            <template #default="{ row }">
              <span
                class="tnum font-medium"
                :class="row.yoyPercent <= 0 ? 'text-[#059669]' : 'text-[#DC2626]'"
              >
                {{ row.yoyPercent > 0 ? '+' : '' }}{{ row.yoyPercent }}%
              </span>
            </template>
          </el-table-column>

          <el-table-column prop="sharePercent" label="占比" align="right" width="88">
            <template #default="{ row }">
              <span class="tnum text-[var(--ems-text-secondary)]">{{ row.sharePercent }}%</span>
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
import { getEnergyStatisticsApi, getStatisticsTreeApi } from '@/api/energy'
import { useAppStore } from '@/stores/app'
import { useAuthStore } from '@/stores/auth'
import type {
  EnergyMedium,
  EnergyStatisticsResult,
  EnergyStatisticsTimeRow,
  StatisticsTreeMode,
  StatisticsTreeNode
} from '@/types/energy'

const appStore = useAppStore()
const authStore = useAuthStore()
const isDeptOnly = computed(() => authStore.effectiveDataScope.scope === 'DEPT')

const treeMode = ref<StatisticsTreeMode>(isDeptOnly.value ? 'department' : 'area')
const treeCollapsed = ref(false)
const treeKeyword = ref('')
const treeData = ref<StatisticsTreeNode[]>([])
const selectedNodeId = ref('')
const treeRef = ref<InstanceType<typeof ElTree> | null>(null)

const medium = ref<EnergyMedium>('electricity')
const granularity = ref<'day' | 'month' | 'year' | 'custom'>('month')
const selectedPeriod = ref('2026-12')
const customRange = ref<[string, string]>(['2026-12-15', '2026-12-29'])
const chartType = ref<'bar' | 'line'>('bar')
const stats = ref<EnergyStatisticsResult | null>(null)

const chartRef = ref<HTMLElement | null>(null)
let chart: echarts.ECharts | null = null
let ro: ResizeObserver | null = null

const mediumOptions: { label: string; value: EnergyMedium }[] = [
  { label: '电力', value: 'electricity' },
  { label: '水', value: 'water' },
  { label: '天然气', value: 'gas' }
]

const granularityOptions: { label: string; value: 'day' | 'month' | 'year' | 'custom' }[] = [
  { label: '日', value: 'day' },
  { label: '月', value: 'month' },
  { label: '年', value: 'year' },
  { label: '自定义', value: 'custom' }
]

function makeRange(days: number): [Date, Date] {
  const end = new Date(2026, 11, 29)
  const start = new Date(end)
  start.setDate(end.getDate() - (days - 1))
  return [start, end]
}

const customShortcuts = [
  { text: '近 7 天', value: () => makeRange(7) },
  { text: '近 15 天', value: () => makeRange(15) },
  { text: '近 30 天', value: () => makeRange(30) }
]

const currentMediumLabel = computed(
  () => mediumOptions.find((m) => m.value === medium.value)?.label ?? '电力'
)

const avgPrefix = computed(() =>
  granularity.value === 'day' ? '小时均值' : granularity.value === 'year' ? '月均用量' : '日均用量'
)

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
  await fetchStats()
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
  fetchStats()
}

function switchMedium(val: EnergyMedium) {
  if (medium.value === val) return
  medium.value = val
  fetchStats()
}

function switchGranularity(val: 'day' | 'month' | 'year' | 'custom') {
  if (granularity.value === val) return
  granularity.value = val
  if (val === 'day') selectedPeriod.value = '2026-12-29'
  else if (val === 'year') selectedPeriod.value = '2026'
  else if (val === 'month') selectedPeriod.value = '2026-12'
  fetchStats()
}

function handleCustomRangeChange(val: [string, string] | null) {
  if (!val || val.length !== 2) return
  const diffDays =
    Math.floor(
      (new Date(`${val[1]}T00:00:00`).getTime() - new Date(`${val[0]}T00:00:00`).getTime()) /
        86400000
    ) + 1
  if (diffDays > 90) {
    ElMessage.warning('自定义统计跨度最长支持 90 天，已自动截取前 90 天')
    const capped = new Date(`${val[0]}T00:00:00`)
    capped.setDate(capped.getDate() + 89)
    const pad = (n: number) => String(n).padStart(2, '0')
    customRange.value = [
      val[0],
      `${capped.getFullYear()}-${pad(capped.getMonth() + 1)}-${pad(capped.getDate())}`
    ]
  }
  fetchStats()
}

function switchChartType(type: 'bar' | 'line') {
  if (chartType.value === type) return
  chartType.value = type
  renderChart()
}

function getTimelineSummaries(param: { columns: Array<{ property?: string }>; data: EnergyStatisticsTimeRow[] }) {
  const { columns, data: rows } = param
  const curSum = rows.reduce((acc, r) => acc + r.currentUsage, 0)
  const prevSum = rows.reduce((acc, r) => acc + r.prevUsage, 0)
  const yoySum = rows.reduce((acc, r) => acc + r.yoyUsage, 0)

  return columns.map((col, idx) => {
    if (idx === 0) return '合计'
    const prop = col.property as keyof EnergyStatisticsTimeRow | undefined
    if (prop === 'currentUsage') return curSum.toLocaleString()
    if (prop === 'prevUsage') return prevSum.toLocaleString()
    if (prop === 'yoyUsage') return yoySum.toLocaleString()
    if (prop === 'momPercent') {
      const rate = prevSum ? Number((((curSum - prevSum) / prevSum) * 100).toFixed(1)) : 0
      return `${rate > 0 ? '+' : ''}${rate}%`
    }
    if (prop === 'yoyPercent') {
      const rate = yoySum ? Number((((curSum - yoySum) / yoySum) * 100).toFixed(1)) : 0
      return `${rate > 0 ? '+' : ''}${rate}%`
    }
    if (prop === 'sharePercent') return '100%'
    return ''
  })
}

function renderChart() {
  if (!chartRef.value || !stats.value) return
  if (!chart) chart = echarts.init(chartRef.value)

  const style = getComputedStyle(document.documentElement)
  const primary = style.getPropertyValue('--ems-primary').trim() || '#2563eb'
  const textMuted = style.getPropertyValue('--ems-text-muted').trim() || '#94a3b8'
  const border = style.getPropertyValue('--ems-border').trim() || '#e2e8f0'
  const surface = style.getPropertyValue('--ems-surface').trim() || '#ffffff'
  const textPrimary = style.getPropertyValue('--ems-text-primary').trim() || '#0f172a'

  const unit = stats.value.unit
  const isBar = chartType.value === 'bar'
  const count = stats.value.trend.labels.length
  const labelInterval = count > 31 ? Math.ceil(count / 12) : granularity.value === 'month' ? 2 : granularity.value === 'day' ? 1 : 0
  const periodHint =
    granularity.value === 'custom'
      ? `${customRange.value[0]} ~ ${customRange.value[1]}`
      : selectedPeriod.value

  const avgValue = stats.value.kpis.avgValue
  const values = stats.value.trend.values
  const labels = stats.value.trend.labels
  const maxVal = Math.max(...values)
  const minVal = Math.min(...values)
  const maxIdx = values.indexOf(maxVal)
  const minIdx = values.indexOf(minVal)

  const avgMarkLine = {
    silent: true,
    symbol: 'none',
    lineStyle: {
      type: 'dashed' as const,
      color: textMuted,
      width: 1,
      opacity: 0.75
    },
    label: {
      show: true,
      position: 'insideEndTop' as const,
      formatter: `均值 ${avgValue.toLocaleString()}`,
      color: textMuted,
      fontSize: 11,
      distance: 4
    },
    data: [{ yAxis: avgValue }]
  }

  const markPointData: Array<Record<string, unknown>> = [
    {
      name: `峰值 (${labels[maxIdx]})`,
      coord: [labels[maxIdx], maxVal],
      value: maxVal,
      itemStyle: {
        color: '#FFFBEB',
        borderColor: '#F59E0B',
        borderWidth: 1.2
      },
      label: {
        color: '#B45309',
        formatter: () => '高'
      }
    }
  ]

  if (values.length > 1 && minIdx !== maxIdx) {
    markPointData.push({
      name: `谷值 (${labels[minIdx]})`,
      coord: [labels[minIdx], minVal],
      value: minVal,
      itemStyle: {
        color: '#F1F5F9',
        borderColor: '#94A3B8',
        borderWidth: 1.2
      },
      label: {
        color: '#475569',
        formatter: () => '低'
      }
    })
  }

  const extremeMarkPoint = {
    symbol: 'pin',
    symbolSize: 34,
    label: {
      fontSize: 11,
      fontWeight: 600,
      offset: [0, -2]
    },
    tooltip: {
      trigger: 'item',
      formatter: (p: { name?: string; value?: number }) =>
        `<div style="font-variant-numeric:tabular-nums">
          <div style="color:${textMuted};margin-bottom:2px">${p.name}</div>
          <div style="font-weight:600">${Number(p.value ?? 0).toLocaleString()} ${unit}</div>
        </div>`
    },
    data: markPointData
  }

  chart.setOption(
    {
      grid: { top: 44, right: 20, bottom: 28, left: 60 },
      tooltip: {
        trigger: 'axis',
        axisPointer: { type: isBar ? 'shadow' : 'line' },
        backgroundColor: surface,
        borderColor: border,
        borderWidth: 1,
        textStyle: { color: textPrimary, fontSize: 12 },
        formatter: (params: unknown) => {
          const p = (params as Array<{ axisValue: string; value: number }>)[0]
          const header = granularity.value === 'custom' ? p.axisValue : `${periodHint} · ${p.axisValue}`
          return `<div style="font-variant-numeric:tabular-nums">
            <div style="color:${textMuted};margin-bottom:3px">${header}</div>
            <div style="font-weight:600">${Number(p.value).toLocaleString()} ${unit}</div>
          </div>`
        }
      },
      xAxis: {
        type: 'category',
        boundaryGap: isBar,
        data: labels,
        axisLine: { lineStyle: { color: border } },
        axisTick: { show: false },
        axisLabel: {
          color: textMuted,
          fontSize: 11,
          interval: labelInterval
        }
      },
      yAxis: {
        type: 'value',
        splitLine: { lineStyle: { color: border, type: 'dashed' } },
        axisLabel: {
          color: textMuted,
          fontSize: 11,
          formatter: (v: number) => v.toLocaleString()
        }
      },
      series: [
        isBar
          ? {
              name: currentMediumLabel.value,
              type: 'bar',
              barMaxWidth: granularity.value === 'year' ? 28 : 14,
              itemStyle: { color: primary, borderRadius: [3, 3, 0, 0] },
              markLine: avgMarkLine,
              markPoint: extremeMarkPoint,
              data: values
            }
          : {
              name: currentMediumLabel.value,
              type: 'line',
              smooth: 0.35,
              showSymbol: false,
              symbolSize: 6,
              lineStyle: { width: 2, color: primary },
              itemStyle: { color: primary },
              areaStyle: {
                color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
                  { offset: 0, color: `${primary}28` },
                  { offset: 1, color: `${primary}02` }
                ])
              },
              markLine: avgMarkLine,
              markPoint: extremeMarkPoint,
              data: values
            }
      ]
    },
    true
  )
}

async function fetchStats() {
  stats.value = await getEnergyStatisticsApi({
    treeMode: treeMode.value,
    nodeId: selectedNodeId.value,
    granularity: granularity.value,
    period: selectedPeriod.value,
    customRange: granularity.value === 'custom' ? customRange.value : undefined,
    medium: medium.value
  })
  await nextTick()
  renderChart()
}

function exportChartPng() {
  if (!chart || !stats.value) return
  const surface =
    getComputedStyle(document.documentElement).getPropertyValue('--ems-surface').trim() || '#ffffff'
  const dataUrl = chart.getDataURL({
    type: 'png',
    pixelRatio: 2,
    backgroundColor: surface
  })
  const periodTag =
    granularity.value === 'custom'
      ? `${customRange.value[0]}_${customRange.value[1]}`
      : selectedPeriod.value
  const a = document.createElement('a')
  a.href = dataUrl
  a.download = `用能趋势_${currentMediumLabel.value}_${stats.value.nodeName}_${periodTag}.png`
  a.click()
  ElMessage.success('已导出趋势图 (PNG)')
}

function exportCsv() {
  if (!stats.value) return
  const modeLabel = treeMode.value === 'area' ? '区域' : '部门'
  const u = stats.value.unit
  const periodTag =
    granularity.value === 'custom'
      ? `${customRange.value[0]}_${customRange.value[1]}`
      : selectedPeriod.value

  const headers = [
    '时段',
    `本期(${u})`,
    `上期(${u})`,
    '环比(%)',
    `去年同期(${u})`,
    '同比(%)',
    '占比(%)'
  ]
  const lines = [
    headers.join(','),
    ...stats.value.timeRows.map((r) =>
      [r.label, r.currentUsage, r.prevUsage, r.momPercent, r.yoyUsage, r.yoyPercent, r.sharePercent].join(',')
    )
  ]
  const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `能耗统计_${currentMediumLabel.value}_${modeLabel}_${stats.value.nodeName}_${periodTag}.csv`
  a.click()
  URL.revokeObjectURL(url)
  ElMessage.success('已导出能耗统计明细')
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
