<template>
  <div class="space-y-4">
    <!-- 页面标题行 -->
    <div class="flex items-center justify-between gap-3">
      <div class="flex items-center gap-2">
        <h1 class="text-[20px] font-semibold tracking-tight text-[var(--ems-text-primary)]">
          能源流向
        </h1>
        <el-tooltip
          content="依据 GB 17167 三级物理计量层级，按区域可视化追踪电/水/气总表流向及总分差额损耗（通过右上角厂区切换器查看全集团或单厂流向）"
          placement="right"
        >
          <HelpCircle :size="15" :stroke-width="1.5" class="text-[var(--ems-text-muted)] cursor-help" />
        </el-tooltip>
      </div>
    </div>

    <!-- 统一单行筛选控制栏（电/水/气 + 日/月/年/自定义） -->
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
            class="h-7 px-2.5 rounded-[5px] text-[12.5px] font-medium transition-all"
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
          :type="granularity === 'day' ? 'date' : granularity === 'year' ? 'year' : 'month'"
          :value-format="granularity === 'day' ? 'YYYY-MM-DD' : granularity === 'year' ? 'YYYY' : 'YYYY-MM'"
          :clearable="false"
          class="!w-[136px]"
          @change="fetchData"
        />
        <el-date-picker
          v-else
          v-model="customRange"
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

    <!-- 区域能源流向桑基图 -->
    <section class="rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] p-5">
      <div class="flex flex-wrap items-center justify-between gap-3 mb-3.5">
        <div class="flex flex-wrap items-center gap-x-4 gap-y-1">
          <div class="flex items-center gap-2">
            <h2 class="text-[15px] font-medium text-[var(--ems-text-primary)]">区域能源流向</h2>
            <span class="text-[12px] text-[var(--ems-text-muted)] tnum">{{ result?.unit }}</span>
          </div>
          <div
            v-if="result && result.nodes.length"
            class="flex flex-wrap items-center gap-3 text-[12px] text-[var(--ems-text-secondary)] tnum"
          >
            <span>
              总输入
              <strong class="font-medium text-[var(--ems-text-primary)] ml-1">{{
                (result.totalInput ?? 0).toLocaleString()
              }}</strong>
            </span>
            <span class="text-[var(--ems-border)]">·</span>
            <span>
              已分配
              <strong class="font-medium text-[var(--ems-text-primary)] ml-1">{{
                (result.effectiveUsage ?? 0).toLocaleString()
              }}</strong>
            </span>
            <template v-if="result.totalLoss !== 0">
              <span class="text-[var(--ems-border)]">·</span>
              <span>
                未计量差额
                <strong
                  class="font-medium ml-1"
                  :class="result.totalLoss < 0 ? 'text-[#DC2626]' : 'text-[#D97706]'"
                >
                  {{ (result.totalLoss ?? 0).toLocaleString() }}（{{
                    (result.overallLossRate ?? 0).toFixed(2)
                  }}%）
                </strong>
              </span>
            </template>
          </div>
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

      <div v-if="result && !result.nodes.length" class="py-16 text-center space-y-2.5">
        <p class="text-[14px] font-medium text-[var(--ems-text-primary)]">
          当前厂区该介质尚未配置计量关联
        </p>
        <p class="text-[12.5px] text-[var(--ems-text-muted)]">
          请前往管理后台「能源配置 → 计量关联」为工厂总表及下级区域绑定物理表计
        </p>
        <el-button
          v-if="authStore.hasPermission('energy:binding:list')"
          size="small"
          type="primary"
          @click="router.push('/energy/bindings')"
        >
          前往配置计量关联
        </el-button>
      </div>
      <div
        v-else
        ref="sankeyRef"
        :style="{ height: `${sankeyHeight}px` }"
        class="w-full"
      />
    </section>

    <!-- 底部：三级能源平衡核算明细表 -->
    <section class="rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] overflow-hidden">
      <div class="px-5 py-3.5 border-b border-[var(--ems-border)] flex items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <h2 class="text-[15px] font-medium text-[var(--ems-text-primary)]">平衡明细</h2>
          <span class="text-[12px] text-[var(--ems-text-muted)] tnum">{{ result?.unit }}</span>
        </div>

        <div class="flex items-center gap-2.5">
          <span class="text-[12px] text-[var(--ems-text-muted)] tnum">
            共 {{ result?.balanceRows.length ?? 0 }} 条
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
        :data="result?.balanceRows ?? []"
        class="ems-datatable w-full"
        empty-text="暂无能源平衡数据"
      >
        <el-table-column prop="tier" label="计量层级" width="120" />
        <el-table-column prop="nodeName" label="总表节点" min-width="190" show-overflow-tooltip />
        <el-table-column
          prop="inputVal"
          :label="`总表输入 (${result?.unit || ''})`"
          align="right"
          min-width="140"
        >
          <template #default="{ row }">
            <span class="tnum font-medium text-[var(--ems-text-primary)]">
              {{ row.inputVal.toLocaleString() }}
            </span>
          </template>
        </el-table-column>
        <el-table-column
          prop="subMeterSum"
          :label="`下级汇总 (${result?.unit || ''})`"
          align="right"
          min-width="140"
        >
          <template #default="{ row }">
            <span class="tnum text-[var(--ems-text-regular)]">
              {{ row.subMeterSum.toLocaleString() }}
            </span>
          </template>
        </el-table-column>
        <el-table-column
          prop="diffVal"
          :label="`差额 / 损耗 (${result?.unit || ''})`"
          align="right"
          min-width="135"
        >
          <template #default="{ row }">
            <span class="tnum text-[var(--ems-text-secondary)]">
              {{ row.diffVal.toLocaleString() }}
            </span>
          </template>
        </el-table-column>
        <el-table-column prop="lossRate" label="损耗率" align="right" width="110">
          <template #default="{ row }">
            <span class="tnum font-medium text-[var(--ems-text-primary)]">
              {{ row.lossRate.toFixed(2) }}%
            </span>
          </template>
        </el-table-column>
      </el-table>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { Download, HelpCircle } from 'lucide-vue-next'
import * as echarts from 'echarts'
import { getEnergyFlowApi } from '@/api/energy'
import { usePortalStore } from '@/stores/portal'
import { useAppStore } from '@/stores/app'
import { useAuthStore } from '@/stores/auth'
import type { EnergyFlowResult, EnergyMedium } from '@/types/energy'

const router = useRouter()
const portalStore = usePortalStore()
const appStore = useAppStore()
const authStore = useAuthStore()

const medium = ref<EnergyMedium>('electricity')
const granularity = ref<'day' | 'month' | 'year' | 'custom'>('month')
const selectedPeriod = ref('2026-12')
const customRange = ref<[string, string]>(['2026-12-15', '2026-12-29'])

const result = ref<EnergyFlowResult | null>(null)
const sankeyRef = ref<HTMLElement | null>(null)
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

const currentFactoryName = computed(
  () =>
    portalStore.factories.find((f) => f.id === portalStore.selectedFactoryId)?.name ??
    '全集团汇总'
)

const periodTag = computed(() =>
  granularity.value === 'custom'
    ? `${customRange.value[0]}_${customRange.value[1]}`
    : selectedPeriod.value
)

const sankeyHeight = computed(() => {
  const count = result.value?.nodes.length ?? 0
  return Math.min(540, Math.max(380, count * 30))
})

function switchMedium(val: EnergyMedium) {
  if (medium.value === val) return
  medium.value = val
  fetchData()
}

function switchGranularity(val: 'day' | 'month' | 'year' | 'custom') {
  if (granularity.value === val) return
  granularity.value = val
  if (val === 'day') selectedPeriod.value = '2026-12-29'
  else if (val === 'year') selectedPeriod.value = '2026'
  else if (val === 'month') selectedPeriod.value = '2026-12'
  fetchData()
}

function handleCustomRangeChange(val: [string, string] | null) {
  if (!val || val.length !== 2) return
  const diffDays =
    Math.floor(
      (new Date(`${val[1]}T00:00:00`).getTime() - new Date(`${val[0]}T00:00:00`).getTime()) /
        86400000
    ) + 1
  if (diffDays > 90) {
    ElMessage.warning('自定义区间最长支持 90 天，已自动截取前 90 天')
    const capped = new Date(`${val[0]}T00:00:00`)
    capped.setDate(capped.getDate() + 89)
    const pad = (n: number) => String(n).padStart(2, '0')
    customRange.value = [
      val[0],
      `${capped.getFullYear()}-${pad(capped.getMonth() + 1)}-${pad(capped.getDate())}`
    ]
  }
  fetchData()
}

function renderSankey() {
  if (!result.value || !result.value.nodes.length) {
    chart?.dispose()
    chart = null
    return
  }
  if (!sankeyRef.value) return
  if (!chart) chart = echarts.init(sankeyRef.value)

  const style = getComputedStyle(document.documentElement)
  const primary = style.getPropertyValue('--ems-primary').trim() || '#2563eb'
  const border = style.getPropertyValue('--ems-border').trim() || '#e2e8f0'
  const surface = style.getPropertyValue('--ems-surface').trim() || '#ffffff'
  const textPrimary = style.getPropertyValue('--ems-text-primary').trim() || '#0f172a'
  const textMuted = style.getPropertyValue('--ems-text-muted').trim() || '#94a3b8'
  const unit = result.value.unit

  chart.setOption(
    {
      tooltip: {
        trigger: 'item',
        backgroundColor: surface,
        borderColor: border,
        borderWidth: 1,
        textStyle: { color: textPrimary, fontSize: 12 },
        formatter: (params: unknown) => {
          const p = params as {
            dataType?: string
            name?: string
            value?: number
            data?: { source?: string; target?: string; value?: number }
          }
          if (p.dataType === 'edge' && p.data) {
            return `<div style="font-variant-numeric:tabular-nums">
              <div style="color:${textMuted};margin-bottom:2px">${p.data.source} → ${p.data.target}</div>
              <div style="font-weight:600">${Number(p.data.value ?? 0).toLocaleString()} ${unit}</div>
            </div>`
          }
          return `<div style="font-variant-numeric:tabular-nums">
            <div style="color:${textMuted};margin-bottom:2px">${p.name}</div>
            <div style="font-weight:600">${Number(p.value ?? 0).toLocaleString()} ${unit}</div>
          </div>`
        }
      },
      series: [
        {
          type: 'sankey',
          left: 16,
          right: 156,
          top: 12,
          bottom: 12,
          nodeWidth: 14,
          nodeGap: 14,
          emphasis: { focus: 'adjacency' },
          lineStyle: { color: 'gradient', curveness: 0.45, opacity: 0.35 },
          label: {
            color: textPrimary,
            fontSize: 12
          },
          color: [primary, '#0EA5E9', '#10B981', '#6366F1', '#F59E0B', '#14B8A6', '#64748B'],
          data: result.value.nodes,
          links: result.value.links
        }
      ]
    },
    true
  )
}

async function fetchData() {
  result.value = await getEnergyFlowApi({
    factoryId: portalStore.selectedFactoryId,
    medium: medium.value,
    granularity: granularity.value,
    period: selectedPeriod.value,
    customRange: granularity.value === 'custom' ? customRange.value : undefined
  })
  await nextTick()
  renderSankey()
}

function exportChartPng() {
  if (!chart) return
  const surface =
    getComputedStyle(document.documentElement).getPropertyValue('--ems-surface').trim() || '#ffffff'
  const a = document.createElement('a')
  a.href = chart.getDataURL({ type: 'png', pixelRatio: 2, backgroundColor: surface })
  a.download = `能源流向_${currentMediumLabel.value}_${currentFactoryName.value}_${periodTag.value}.png`
  a.click()
  ElMessage.success('已导出流向图 (PNG)')
}

function exportCsv() {
  if (!result.value) return
  const u = result.value.unit
  const headers = ['计量层级', '总表节点', `总表输入(${u})`, `下级汇总(${u})`, `差额/损耗(${u})`, '损耗率(%)']
  const lines = [
    headers.join(','),
    ...result.value.balanceRows.map((r) =>
      [r.tier, r.nodeName, r.inputVal, r.subMeterSum, r.diffVal, r.lossRate.toFixed(2)].join(',')
    )
  ]
  const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `能源平衡明细_${currentMediumLabel.value}_${currentFactoryName.value}_${periodTag.value}.csv`
  a.click()
  URL.revokeObjectURL(url)
  ElMessage.success('已导出平衡明细')
}

watch(() => portalStore.selectedFactoryId, fetchData)
watch(() => [appStore.themeMode, appStore.themeColor], () => nextTick(renderSankey))

onMounted(() => {
  fetchData()
  if (sankeyRef.value) {
    ro = new ResizeObserver(() => chart?.resize())
    ro.observe(sankeyRef.value)
  }
})

onBeforeUnmount(() => {
  ro?.disconnect()
  chart?.dispose()
})
</script>
