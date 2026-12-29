<template>
  <div class="ems-card p-5">
    <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
      <div class="flex items-center gap-1.5">
        <h2 class="ems-card-title">月度综合能耗趋势</h2>
        <el-tooltip content="按一级计量边界汇总折算，单位：吨标准煤（tce）" placement="top">
          <CircleHelp :size="14" :stroke-width="1.6" class="text-[var(--ems-text-muted)] cursor-help" />
        </el-tooltip>
      </div>
      <div class="flex items-center gap-4 text-[12px] text-[var(--ems-text-secondary)] tnum">
        <span>
          年度累计 <strong class="text-[var(--ems-text-primary)] font-medium">41,860</strong> tce
        </span>
        <span class="text-[var(--ems-border)]">|</span>
        <span>
          同比 <strong class="text-[#047857] dark:text-[#34D399] font-medium">-6.4%</strong>
        </span>
      </div>
    </div>
    <div ref="chartEl" class="w-full h-[240px]" />
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { CircleHelp } from 'lucide-vue-next'
import * as echarts from 'echarts/core'
import { LineChart } from 'echarts/charts'
import { GridComponent, TooltipComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import { useAppStore } from '@/stores/app'

echarts.use([LineChart, GridComponent, TooltipComponent, CanvasRenderer])

const appStore = useAppStore()
const chartEl = ref<HTMLDivElement>()
let chartInstance: echarts.ECharts | null = null

const months = [
  '1月', '2月', '3月', '4月', '5月', '6月',
  '7月', '8月', '9月', '10月', '11月', '12月'
]
const values = [3420, 3180, 3560, 3490, 3620, 3780, 3910, 3840, 3520, 3290, 3150, 3100]

function updateChartOption() {
  if (!chartInstance) return
  const dark = appStore.isDark
  const preset = appStore.activeColorPreset
  const lineColor = dark ? preset.darkPrimary : preset.primary
  const axisLineColor = dark ? '#1F2937' : '#E2E8F0'
  const splitLineColor = dark ? '#1E293B' : '#F1F5F9'
  const xAxisTextColor = dark ? '#94A3B8' : '#64748B'
  const yAxisTextColor = dark ? '#64748B' : '#94A3B8'
  const tooltipBg = dark ? '#111827' : '#FFFFFF'
  const tooltipBorder = dark ? '#334155' : '#E2E8F0'
  const tooltipText = dark ? '#F1F5F9' : '#0F172A'
  const tooltipSub = dark ? '#94A3B8' : '#64748B'

  chartInstance.setOption({
    grid: {
      top: 16,
      right: 16,
      bottom: 28,
      left: 48
    },
    tooltip: {
      trigger: 'axis',
      backgroundColor: tooltipBg,
      borderColor: tooltipBorder,
      borderWidth: 1,
      padding: [8, 12],
      textStyle: {
        color: tooltipText,
        fontSize: 12,
        fontFamily: 'Inter, -apple-system, PingFang SC, sans-serif'
      },
      extraCssText: dark
        ? 'box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45); border-radius: 8px;'
        : 'box-shadow: 0 6px 20px rgba(15, 23, 42, 0.08); border-radius: 8px;',
      formatter: (params: unknown) => {
        const list = params as Array<{ name: string; value: number }>
        const p = list[0]
        if (!p) return ''
        return `<div style="font-variant-numeric: tabular-nums;">
          <div style="color:${tooltipSub};margin-bottom:4px;">2026年 ${p.name}</div>
          <div style="display:flex;align-items:center;gap:6px;">
            <span style="display:inline-block;width:6px;height:6px;border-radius:9999px;background:${lineColor};"></span>
            <span>综合能耗：</span>
            <strong style="color:${tooltipText};font-weight:600;">${Number(p.value).toLocaleString()} tce</strong>
          </div>
        </div>`
      }
    },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: months,
      axisLine: { lineStyle: { color: axisLineColor } },
      axisTick: { show: false },
      axisLabel: { color: xAxisTextColor, fontSize: 12 }
    },
    yAxis: {
      type: 'value',
      min: 2500,
      splitNumber: 4,
      axisLine: { show: false },
      axisTick: { show: false },
      splitLine: { lineStyle: { color: splitLineColor, type: 'dashed' } },
      axisLabel: { color: yAxisTextColor, fontSize: 12 }
    },
    series: [
      {
        type: 'line',
        smooth: 0.35,
        showSymbol: false,
        symbol: 'circle',
        symbolSize: 6,
        data: values,
        lineStyle: {
          width: 2.25,
          color: lineColor
        },
        itemStyle: {
          color: lineColor,
          borderColor: dark ? '#111827' : '#FFFFFF',
          borderWidth: 2
        },
        areaStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: `rgba(${preset.rgb}, ${dark ? 0.28 : 0.16})` },
            { offset: 1, color: `rgba(${preset.rgb}, 0.00)` }
          ])
        }
      }
    ]
  })
}

function handleResize() {
  chartInstance?.resize()
}

watch(
  () => [appStore.isDark, appStore.themeColor],
  () => {
    updateChartOption()
  }
)

onMounted(() => {
  if (chartEl.value) {
    chartInstance = echarts.init(chartEl.value)
    updateChartOption()
  }
  window.addEventListener('resize', handleResize)
})

onBeforeUnmount(() => {
  window.removeEventListener('resize', handleResize)
  chartInstance?.dispose()
})
</script>
