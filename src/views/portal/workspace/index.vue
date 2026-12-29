<template>
  <div class="space-y-4">
    <!-- 页面标题行 -->
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-2">
        <h1 class="text-[20px] font-semibold tracking-tight text-[var(--ems-text-primary)]">
          首页工作台
        </h1>
        <el-tooltip content="汇总当前厂区范围的今日负荷、待处置告警与日常运维待办" placement="right">
          <HelpCircle :size="15" :stroke-width="1.5" class="text-[var(--ems-text-muted)] cursor-help" />
        </el-tooltip>
      </div>

      <div class="flex items-center gap-2">
        <el-button @click="router.push('/portal/monitor')">实时监控</el-button>
        <el-button @click="router.push('/portal/lighting')">照明控制</el-button>
        <el-button type="primary" @click="router.push('/portal/reports')">生成报表</el-button>
      </div>
    </div>

    <!-- 顶部 4 张等宽 KPI 卡片 -->
    <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      <div
        v-for="item in kpis"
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
            :class="item.changeRate <= 0 ? 'text-[#059669]' : 'text-[#D97706]'"
          >
            {{ item.changeRate > 0 ? '+' : '' }}{{ item.changeRate }}%
          </span>
          <span class="text-[var(--ems-text-muted)]">{{ item.compareLabel }}</span>
        </div>
      </div>
    </div>

    <!-- 中部 Bento 网格：左 8 负荷曲线 + 右 4 运维待办 -->
    <div class="grid grid-cols-1 xl:grid-cols-12 gap-4">
      <!-- 今日负荷趋势图 -->
      <section
        class="xl:col-span-8 rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] p-5"
      >
        <div class="flex items-center justify-between gap-2 mb-4">
          <div class="flex items-center gap-1.5">
            <h2 class="text-[15px] font-medium text-[var(--ems-text-primary)]">今日实时负荷曲线</h2>
            <el-tooltip content="每 2 小时采样汇总所选厂区一级进线有功功率 (kW)" placement="top">
              <HelpCircle :size="14" :stroke-width="1.5" class="text-[var(--ems-text-muted)] cursor-help" />
            </el-tooltip>
          </div>
          <span class="text-[12px] text-[var(--ems-text-muted)] tnum">单位：kW</span>
        </div>

        <div ref="loadChartRef" class="h-[268px] w-full" />
      </section>

      <!-- 运维待办清单 -->
      <section
        class="xl:col-span-4 rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] p-5 flex flex-col"
      >
        <div class="flex items-center justify-between mb-3.5">
          <h2 class="text-[15px] font-medium text-[var(--ems-text-primary)]">今日运维待办</h2>
          <span class="text-[12px] text-[var(--ems-text-muted)] tnum">
            未完成 {{ pendingTodoCount }} 项
          </span>
        </div>

        <div class="flex-1 divide-y divide-[var(--ems-border-subtle)]">
          <div
            v-for="todo in todos"
            :key="todo.id"
            class="py-3 first:pt-1 last:pb-1 flex items-start gap-2.5"
          >
            <el-checkbox :model-value="todo.done" @change="handleToggleTodo(todo.id)" />
            <div class="min-w-0 flex-1">
              <div
                class="text-[13.5px] leading-snug cursor-pointer hover:text-[var(--ems-primary)] transition-colors"
                :class="
                  todo.done
                    ? 'line-through text-[var(--ems-text-muted)]'
                    : 'text-[var(--ems-text-primary)]'
                "
                @click="router.push(todo.routePath)"
              >
                {{ todo.title }}
              </div>
              <div class="mt-1 flex items-center justify-between gap-2 text-[12px] text-[var(--ems-text-muted)]">
                <span class="truncate">{{ todo.factoryName }}</span>
                <span class="tnum shrink-0">{{ todo.dueAt }}</span>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>

    <!-- 底部：近期用能告警列表 -->
    <section class="rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] overflow-hidden">
      <div class="px-5 py-3.5 border-b border-[var(--ems-border)] flex items-center justify-between">
        <div class="flex items-center gap-2">
          <h2 class="text-[15px] font-medium text-[var(--ems-text-primary)]">近期告警动态</h2>
          <span class="text-[12px] text-[var(--ems-text-muted)] tnum">共 {{ alerts.length }} 条</span>
        </div>
        <el-button link type="primary" @click="router.push('/portal/monitor')">查看全部监测</el-button>
      </div>

      <el-table :data="alerts" class="w-full" empty-text="当前厂区暂无告警记录">
        <el-table-column prop="occurredAt" label="发生时间" width="152">
          <template #default="{ row }">
            <span class="tnum text-[var(--ems-text-secondary)]">{{ row.occurredAt }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="factoryName" label="所属厂区" min-width="150" show-overflow-tooltip />
        <el-table-column prop="deviceName" label="监测对象" min-width="170" show-overflow-tooltip />
        <el-table-column prop="category" label="告警类型" width="110" />
        <el-table-column prop="message" label="告警内容" min-width="260" show-overflow-tooltip />
        <el-table-column prop="status" label="处置状态" width="108">
          <template #default="{ row }">
            <StatusBadge
              :type="getAlertStatusMeta(row.status).type"
              :text="getAlertStatusMeta(row.status).label"
              dot
            />
          </template>
        </el-table-column>
        <el-table-column label="操作" width="128" fixed="right">
          <template #default="{ row }">
            <div class="flex items-center gap-3">
              <button
                v-if="row.status === 'pending'"
                type="button"
                class="text-[13px] text-[var(--ems-primary)] hover:underline"
                @click="handleAlertAction(row.id, 'acknowledged')"
              >
                确认
              </button>
              <button
                v-if="row.status !== 'resolved'"
                type="button"
                class="text-[13px] text-[var(--ems-text-secondary)] hover:text-[var(--ems-text-primary)]"
                @click="handleAlertAction(row.id, 'resolved')"
              >
                闭环
              </button>
              <span v-else class="text-[12.5px] text-[var(--ems-text-muted)]">已闭环</span>
            </div>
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
import { HelpCircle } from 'lucide-vue-next'
import * as echarts from 'echarts'
import {
  getWorkspaceOverviewApi,
  toggleTodoDoneApi,
  updateAlertStatusApi
} from '@/api/energy'
import { usePortalStore } from '@/stores/portal'
import { useAppStore } from '@/stores/app'
import StatusBadge, { type StatusBadgeType } from '@/components/StatusBadge.vue'
import type { EnergyAlertItem, PortalKpiMetric, WorkspaceTodoItem } from '@/types/energy'

const router = useRouter()
const portalStore = usePortalStore()
const appStore = useAppStore()

const kpis = ref<PortalKpiMetric[]>([])
const alerts = ref<EnergyAlertItem[]>([])
const todos = ref<WorkspaceTodoItem[]>([])
const hourlyData = ref<{ times: string[]; kw: number[] }>({ times: [], kw: [] })

const loadChartRef = ref<HTMLElement | null>(null)
let chartInstance: echarts.ECharts | null = null
let resizeObserver: ResizeObserver | null = null

const pendingTodoCount = computed(() => todos.value.filter((t) => !t.done).length)

const alertStatusMap: Record<EnergyAlertItem['status'], { label: string; type: StatusBadgeType }> = {
  pending: { label: '待处理', type: 'danger' },
  acknowledged: { label: '处理中', type: 'warning' },
  resolved: { label: '已闭环', type: 'success' }
}

function getAlertStatusMeta(status: EnergyAlertItem['status']) {
  return alertStatusMap[status] ?? alertStatusMap.pending
}

function renderChart() {
  if (!loadChartRef.value) return
  if (!chartInstance) {
    chartInstance = echarts.init(loadChartRef.value)
  }
  const style = getComputedStyle(document.documentElement)
  const primary = style.getPropertyValue('--ems-primary').trim() || '#2563eb'
  const textMuted = style.getPropertyValue('--ems-text-muted').trim() || '#94a3b8'
  const border = style.getPropertyValue('--ems-border').trim() || '#e2e8f0'
  const surface = style.getPropertyValue('--ems-surface').trim() || '#ffffff'
  const textPrimary = style.getPropertyValue('--ems-text-primary').trim() || '#0f172a'

  chartInstance.setOption({
    grid: { top: 16, right: 16, bottom: 26, left: 52 },
    tooltip: {
      trigger: 'axis',
      backgroundColor: surface,
      borderColor: border,
      borderWidth: 1,
      textStyle: { color: textPrimary, fontSize: 12 },
      formatter: (params: unknown) => {
        const list = params as Array<{ axisValue: string; value: number }>
        const p = list[0]
        return `<div style="font-variant-numeric:tabular-nums">
          <div style="color:${textMuted};margin-bottom:4px">${p.axisValue}</div>
          <div style="font-weight:600">${Number(p.value).toLocaleString()} kW</div>
        </div>`
      }
    },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: hourlyData.value.times,
      axisLine: { lineStyle: { color: border } },
      axisTick: { show: false },
      axisLabel: { color: textMuted, fontSize: 11 }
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
      {
        name: '实时负荷',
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
        data: hourlyData.value.kw
      }
    ]
  })
}

async function fetchData() {
  const res = await getWorkspaceOverviewApi(portalStore.selectedFactoryId)
  kpis.value = res.kpis
  alerts.value = res.alerts
  todos.value = res.todos
  hourlyData.value = res.todayHourlyKw
  await nextTick()
  renderChart()
}

async function handleAlertAction(id: string, status: EnergyAlertItem['status']) {
  await updateAlertStatusApi(id, status)
  ElMessage.success(status === 'acknowledged' ? '已确认告警' : '告警已闭环')
  await fetchData()
}

async function handleToggleTodo(id: string) {
  todos.value = await toggleTodoDoneApi(id)
}

watch(() => portalStore.selectedFactoryId, fetchData)
watch(() => [appStore.themeMode, appStore.themeColor], () => {
  nextTick(renderChart)
})

onMounted(() => {
  fetchData()
  if (loadChartRef.value) {
    resizeObserver = new ResizeObserver(() => chartInstance?.resize())
    resizeObserver.observe(loadChartRef.value)
  }
})

onBeforeUnmount(() => {
  resizeObserver?.disconnect()
  chartInstance?.dispose()
})
</script>
