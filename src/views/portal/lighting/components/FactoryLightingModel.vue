<template>
  <div
    ref="stageRef"
    class="relative flex flex-col h-full w-full rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] overflow-hidden select-none"
  >
    <!-- 顶部画布工具栏 -->
    <div
      class="px-4 py-2 border-b border-[var(--ems-border)] flex flex-wrap items-center justify-between gap-2 bg-[var(--ems-surface)] shrink-0"
    >
      <div class="flex flex-wrap items-center gap-2">
        <div
          class="inline-flex items-center rounded-[6px] border border-[var(--ems-border)] bg-[var(--ems-surface-subtle)] p-0.5"
        >
          <button
            type="button"
            class="px-2.5 py-1 text-[12px] font-medium rounded-[4px] transition-colors flex items-center gap-1.5"
            :class="
              viewMode === 'isometric'
                ? 'bg-[var(--ems-surface)] text-[var(--ems-text-primary)] shadow-sm'
                : 'text-[var(--ems-text-secondary)] hover:text-[var(--ems-text-primary)]'
            "
            @click="viewMode = 'isometric'"
          >
            <Box :size="13" :stroke-width="1.5" />
            2.5D 工厂模型
          </button>
          <button
            type="button"
            class="px-2.5 py-1 text-[12px] font-medium rounded-[4px] transition-colors flex items-center gap-1.5"
            :class="
              viewMode === 'plan'
                ? 'bg-[var(--ems-surface)] text-[var(--ems-text-primary)] shadow-sm'
                : 'text-[var(--ems-text-secondary)] hover:text-[var(--ems-text-primary)]'
            "
            @click="viewMode = 'plan'"
          >
            <LayoutGrid :size="13" :stroke-width="1.5" />
            2D 平面图
          </button>
        </div>

        <button
          type="button"
          class="h-[28px] px-2.5 rounded-[6px] border text-[12px] font-medium transition-colors flex items-center gap-1.5"
          :class="
            showHeatmap
              ? 'border-[var(--ems-primary-border)] bg-[var(--ems-primary-soft)] text-[var(--ems-primary)]'
              : 'border-[var(--ems-border)] bg-[var(--ems-surface)] text-[var(--ems-text-secondary)] hover:text-[var(--ems-text-primary)]'
          "
          @click="showHeatmap = !showHeatmap"
        >
          <Sun :size="13" :stroke-width="1.5" />
          照度热力
        </button>

        <button
          type="button"
          class="h-[28px] px-2.5 rounded-[6px] border text-[12px] font-medium transition-colors flex items-center gap-1.5"
          :class="
            showLabels
              ? 'border-[var(--ems-primary-border)] bg-[var(--ems-primary-soft)] text-[var(--ems-primary)]'
              : 'border-[var(--ems-border)] bg-[var(--ems-surface)] text-[var(--ems-text-secondary)] hover:text-[var(--ems-text-primary)]'
          "
          @click="showLabels = !showLabels"
        >
          <Tag :size="13" :stroke-width="1.5" />
          分区标注
        </button>
      </div>

      <!-- 图例 -->
      <div class="flex flex-wrap items-center gap-3 text-[12px] text-[var(--ems-text-secondary)]">
        <span class="inline-flex items-center gap-1.5">
          <span class="w-2.5 h-2.5 rounded-full bg-[#F59E0B] ring-2 ring-[#F59E0B]/25" />
          开启
        </span>
        <span class="inline-flex items-center gap-1.5">
          <span class="w-2.5 h-2.5 rounded-full bg-[#94A3B8]" />
          关闭
        </span>
        <span class="inline-flex items-center gap-1.5">
          <span class="w-2.5 h-2.5 rounded-full bg-[#DC2626] ring-2 ring-[#DC2626]/25" />
          故障 / 离线
        </span>
        <span class="inline-flex items-center gap-1.5">
          <span class="w-2.5 h-2.5 rounded-full border-2 border-[var(--ems-primary)] bg-[var(--ems-surface)]" />
          选中点位
        </span>
      </div>
    </div>

    <!-- 交互式工厂模型画布 -->
    <div
      class="relative w-full flex-1 min-h-0 overflow-hidden factory-stage-bg"
      :class="viewMode === 'plan' ? 'cursor-grab active:cursor-grabbing' : ''"
    >
      <!-- ==================== 1. Three.js 2.5D 白模/暗调自适应视图 ==================== -->
      <div v-show="viewMode === 'isometric'" class="relative w-full h-full">
        <div ref="threeContainerRef" class="w-full h-full cursor-grab active:cursor-grabbing" />

        <!-- HTML Overlay：分区标注与高对比度灯具点位 -->
        <div class="pointer-events-none absolute inset-0 overflow-hidden z-10">
          <!-- 分区标注：车间顶角悬浮胶囊 + 细引线与锚点 -->
          <template v-if="showLabels">
            <svg class="pointer-events-none absolute inset-0 w-full h-full overflow-visible">
              <g v-for="z in projectedZones" :key="`z-line-${z.zone.id}`">
                <line
                  :x1="z.ax"
                  :y1="z.ay"
                  :x2="z.sx"
                  :y2="z.sy"
                  :stroke="selectedZoneId === z.zone.id ? 'var(--ems-primary)' : appStore.isDark ? 'rgba(148, 163, 184, 0.55)' : 'rgba(100, 116, 139, 0.45)'"
                  :stroke-width="selectedZoneId === z.zone.id ? 1.5 : 1"
                  stroke-dasharray="2 2"
                />
                <circle
                  :cx="z.ax"
                  :cy="z.ay"
                  r="3"
                  :fill="selectedZoneId === z.zone.id ? 'var(--ems-primary)' : appStore.isDark ? '#94A3B8' : '#64748B'"
                  :stroke="appStore.isDark ? '#0F172A' : '#FFFFFF'"
                  stroke-width="1.5"
                />
              </g>
            </svg>

            <button
              v-for="z in projectedZones"
              :key="`z-lbl-${z.zone.id}`"
              type="button"
              class="pointer-events-auto absolute -translate-x-1/2 -translate-y-full px-2.5 py-1 rounded-full border text-[11px] font-medium transition-colors whitespace-nowrap"
              :class="
                selectedZoneId === z.zone.id
                  ? 'border-[var(--ems-primary)] bg-[var(--ems-primary)] text-white shadow-sm z-20'
                  : ['zone-capsule-pill hover:border-[var(--ems-primary)] z-15', { 'is-dark': appStore.isDark }]
              "
              :style="{ left: `${z.sx}px`, top: `${z.sy}px` }"
              @click.stop="emit('select-zone', z.zone.id)"
            >
              {{ z.zone.name }}
              <span class="opacity-80 tnum ml-1">({{ getZoneOnCount(z.zone.id) }}/{{ getZoneLamps(z.zone.id).length }})</span>
            </button>
          </template>

          <!-- 灯具点位图标 -->
          <div
            v-for="item in projectedLamps"
            :key="`pin-${item.lamp.id}`"
            class="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer flex flex-col items-center group"
            :style="{ left: `${item.sx}px`, top: `${item.sy}px`, zIndex: selectedLampId === item.lamp.id ? 18 : 12 }"
            @click.stop="emit('select-lamp', item.lamp.id)"
            @mouseenter="handleLampEnter($event, item.lamp)"
            @mousemove="handleLampMove($event)"
            @mouseleave="hoveredLamp = null"
          >
            <div
              class="relative w-[24px] h-[24px] rounded-full flex items-center justify-center transition-transform duration-150 group-hover:scale-110"
              :class="getOverlayPinClass(item.lamp)"
            >
              <!-- 故障双重同心脉冲环 -->
              <template v-if="isLampFault(item.lamp)">
                <span class="overlay-alarm-ring" />
                <span class="overlay-alarm-ring delay" />
              </template>
              <!-- 定位闪烁波纹 -->
              <span v-if="identifyingLampId === item.lamp.id" class="overlay-identify-ring" />
              <!-- 选中外圈脉冲 -->
              <span v-if="selectedLampId === item.lamp.id" class="overlay-select-ring" />

              <Lightbulb :size="12" :stroke-width="2.1" />
            </div>
            <span
              class="mt-0.5 px-1 py-[0.5px] rounded-[3px] text-[9.5px] font-semibold tnum leading-tight border shadow-sm"
              :class="
                selectedLampId === item.lamp.id
                  ? 'bg-[var(--ems-primary)] text-white border-[var(--ems-primary)]'
                  : 'bg-[var(--ems-surface)]/90 text-[var(--ems-text-secondary)] border-[var(--ems-border)]'
              "
            >
              {{ item.lamp.code.split('-').pop() }}
            </span>
          </div>
        </div>
      </div>

      <!-- ==================== 2. 2D CAD 平面图视图 ==================== -->
      <svg
        v-show="viewMode === 'plan'"
        ref="planSvgRef"
        class="w-full h-full block"
        viewBox="0 0 1000 560"
        preserveAspectRatio="xMidYMid meet"
        @wheel.prevent="handlePlanWheel"
        @pointerdown="handlePlanPointerDown"
        @pointermove="handlePlanPointerMove"
        @pointerup="handlePlanPointerUp"
        @pointerleave="handlePlanPointerUp"
      >
        <defs>
          <pattern id="cadGrid" width="40" height="40" patternUnits="userSpaceOnUse">
            <path
              d="M 40 0 L 0 0 0 40"
              fill="none"
              stroke="var(--ems-border)"
              stroke-width="0.6"
              stroke-opacity="0.55"
            />
          </pattern>
          <radialGradient id="lampGlowWarm" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#F59E0B" stop-opacity="0.45" />
            <stop offset="55%" stop-color="#FBBF24" stop-opacity="0.18" />
            <stop offset="100%" stop-color="#F59E0B" stop-opacity="0" />
          </radialGradient>
          <radialGradient id="luxHeatGradient" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#F59E0B" stop-opacity="0.52" />
            <stop offset="45%" stop-color="#FBBF24" stop-opacity="0.24" />
            <stop offset="78%" stop-color="#38BDF8" stop-opacity="0.09" />
            <stop offset="100%" stop-color="#38BDF8" stop-opacity="0" />
          </radialGradient>
          <radialGradient id="lampFaultGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#DC2626" stop-opacity="0.38" />
            <stop offset="100%" stop-color="#DC2626" stop-opacity="0" />
          </radialGradient>
        </defs>

        <rect x="0" y="0" width="1000" height="560" fill="url(#cadGrid)" />

        <g :transform="`translate(${planPan.x} ${planPan.y}) translate(500 280) scale(${planZoom}) translate(-500 -280)`">
          <rect
            x="28"
            y="32"
            width="944"
            height="496"
            rx="6"
            class="factory-ground"
            stroke-width="1.2"
          />

          <g
            v-for="zone in zones"
            :key="zone.id"
            class="cursor-pointer"
            @click.stop="emit('select-zone', zone.id)"
          >
            <rect
              :x="zone.x"
              :y="zone.y"
              :width="zone.w"
              :height="zone.h"
              rx="4"
              :class="selectedZoneId === zone.id ? 'zone-floor-active' : 'zone-floor'"
              :stroke-width="selectedZoneId === zone.id ? 1.8 : 1.2"
            />
            <line
              v-for="aisle in getZoneAisles(zone)"
              :key="aisle.key"
              :x1="aisle.x1"
              :y1="aisle.y1"
              :x2="aisle.x2"
              :y2="aisle.y2"
              stroke="var(--ems-border-strong)"
              stroke-width="1"
              stroke-dasharray="5 5"
              opacity="0.55"
            />
            <g v-if="showLabels">
              <text
                :x="zone.x + 12"
                :y="zone.y + 22"
                class="text-[12px] font-semibold fill-[var(--ems-text-primary)]"
              >
                {{ zone.name }}
              </text>
              <text
                :x="zone.x + zone.w - 12"
                :y="zone.y + 22"
                text-anchor="end"
                class="text-[11px] fill-[var(--ems-text-secondary)] tnum"
              >
                {{ zone.code }} · {{ getZoneOnCount(zone.id) }}/{{ getZoneLamps(zone.id).length }} 开启
              </text>
            </g>
          </g>

          <g v-for="lamp in lamps" :key="`plan-glow-${lamp.id}`" class="pointer-events-none">
            <circle
              v-if="lamp.isOn"
              :cx="lamp.x"
              :cy="lamp.y"
              :r="showHeatmap ? 52 + lamp.brightness * 0.45 : 22 + lamp.brightness * 0.16"
              :fill="showHeatmap ? 'url(#luxHeatGradient)' : 'url(#lampGlowWarm)'"
              :opacity="Math.max(0.25, lamp.brightness / 100)"
            />
          </g>

          <g
            v-for="lamp in lamps"
            :key="`plan-${lamp.id}`"
            class="cursor-pointer"
            @click.stop="emit('select-lamp', lamp.id)"
            @mouseenter="handleLampEnter($event, lamp)"
            @mousemove="handleLampMove($event)"
            @mouseleave="hoveredLamp = null"
          >
            <circle
              v-if="identifyingLampId === lamp.id"
              :cx="lamp.x"
              :cy="lamp.y"
              r="20"
              fill="none"
              stroke="var(--ems-primary)"
              stroke-width="2"
              class="lamp-identify-ring"
            />
            <circle
              v-if="isLampFault(lamp)"
              :cx="lamp.x"
              :cy="lamp.y"
              r="16"
              fill="url(#lampFaultGlow)"
              class="lamp-fault-pulse"
            />
            <circle
              v-if="selectedLampId === lamp.id"
              :cx="lamp.x"
              :cy="lamp.y"
              r="13"
              fill="none"
              stroke="var(--ems-primary)"
              stroke-width="2"
            />
            <circle
              :cx="lamp.x"
              :cy="lamp.y"
              r="8"
              :fill="getLampOuterFill(lamp)"
              :stroke="getLampStroke(lamp)"
              stroke-width="1.5"
            />
            <circle :cx="lamp.x" :cy="lamp.y" r="3.5" :fill="getLampCoreFill(lamp)" />
            <text
              :x="lamp.x"
              :y="lamp.y + 19"
              text-anchor="middle"
              class="text-[10px] fill-[var(--ems-text-secondary)] tnum pointer-events-none"
            >
              {{ lamp.code.split('-').pop() }}
            </text>
          </g>
        </g>
      </svg>

      <!-- 左下角视图信息 -->
      <div
        class="pointer-events-none absolute left-3 bottom-3 z-20 px-2.5 py-1.5 rounded-[6px] border border-[var(--ems-border)] bg-[var(--ems-surface)]/90 backdrop-blur-sm text-[11.5px] text-[var(--ems-text-secondary)] flex items-center gap-2.5"
      >
        <span class="font-medium text-[var(--ems-text-primary)]">{{ factoryName }}</span>
        <span class="text-[var(--ems-border-strong)]">|</span>
        <span class="tnum">{{ Math.round(displayZoom * 100) }}%</span>
        <span class="text-[var(--ems-border-strong)]">|</span>
        <span>{{ viewMode === 'isometric' ? '左键平移 · 右键微旋 · 滚轮缩放' : '拖拽平移 · 滚轮缩放' }}</span>
      </div>

      <!-- 右下角缩放工具组 -->
      <div
        class="absolute right-3 bottom-3 z-20 inline-flex items-center rounded-[6px] border border-[var(--ems-border)] bg-[var(--ems-surface)]/90 backdrop-blur-sm overflow-hidden"
      >
        <button
          type="button"
          class="w-7 h-7 flex items-center justify-center text-[var(--ems-text-secondary)] hover:bg-[var(--ems-surface-muted)] hover:text-[var(--ems-text-primary)]"
          title="放大"
          @click="zoomBy(0.2)"
        >
          <ZoomIn :size="14" :stroke-width="1.5" />
        </button>
        <button
          type="button"
          class="w-7 h-7 flex items-center justify-center border-x border-[var(--ems-border)] text-[var(--ems-text-secondary)] hover:bg-[var(--ems-surface-muted)] hover:text-[var(--ems-text-primary)]"
          title="缩小"
          @click="zoomBy(-0.2)"
        >
          <ZoomOut :size="14" :stroke-width="1.5" />
        </button>
        <button
          type="button"
          class="w-7 h-7 flex items-center justify-center text-[var(--ems-text-secondary)] hover:bg-[var(--ems-surface-muted)] hover:text-[var(--ems-text-primary)]"
          title="复位视图"
          @click="resetView"
        >
          <RotateCcw :size="13" :stroke-width="1.5" />
        </button>
      </div>

      <!-- 悬浮点位遥测卡片 -->
      <div
        v-if="hoveredLamp"
        class="pointer-events-none absolute z-30 w-[228px] rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)]/95 backdrop-blur-md px-3 py-2.5 text-[12px]"
        :style="{
          left: `${tooltipPos.x}px`,
          top: `${tooltipPos.y}px`,
          boxShadow: 'var(--ems-popover-shadow)'
        }"
      >
        <div class="flex items-center justify-between gap-2">
          <span class="font-semibold text-[var(--ems-text-primary)] tnum">{{ hoveredLamp.code }}</span>
          <StatusBadge
            :type="isLampFault(hoveredLamp) ? 'danger' : hoveredLamp.isOn ? 'success' : 'default'"
            :text="!hoveredLamp.online ? '离线' : hoveredLamp.faultMessage ? '故障' : hoveredLamp.isOn ? '开启' : '关闭'"
            dot
          />
        </div>
        <div class="mt-1 text-[11.5px] text-[var(--ems-text-secondary)] truncate">
          {{ hoveredLamp.zoneName }} · {{ hoveredLamp.fixtureType }}
        </div>
        <div class="mt-2 pt-2 border-t border-[var(--ems-border-subtle)] grid grid-cols-2 gap-y-1 text-[11.5px]">
          <span class="text-[var(--ems-text-muted)]">实时功率</span>
          <span class="text-right font-medium text-[var(--ems-text-primary)] tnum">
            {{ hoveredLamp.currentW }} / {{ hoveredLamp.ratedW }} W
          </span>
          <span class="text-right font-medium text-[var(--ems-text-primary)] tnum hidden" />
          <span class="text-[var(--ems-text-muted)]">调光亮度</span>
          <span class="text-right font-medium text-[var(--ems-text-primary)] tnum">
            {{ hoveredLamp.brightness }}%
          </span>
          <span class="text-[var(--ems-text-muted)]">实时照度</span>
          <span class="text-right font-medium text-[var(--ems-text-primary)] tnum">
            {{ hoveredLamp.illuminanceLux }} lx
          </span>
        </div>
        <div
          v-if="hoveredLamp.faultMessage"
          class="mt-2 pt-1.5 border-t border-[var(--ems-border-subtle)] text-[11px] text-[#DC2626]"
        >
          {{ hoveredLamp.faultMessage }}
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, shallowRef, watch } from 'vue'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { Box, LayoutGrid, Lightbulb, RotateCcw, Sun, Tag, ZoomIn, ZoomOut } from 'lucide-vue-next'
import StatusBadge from '@/components/StatusBadge.vue'
import { useAppStore } from '@/stores/app'
import type { FactoryZoneBlock, LightingLamp } from '@/types/energy'

const props = defineProps<{
  factoryName: string
  zones: FactoryZoneBlock[]
  lamps: LightingLamp[]
  selectedLampId: string | null
  selectedZoneId: string | null
  identifyingLampId: string | null
}>()

const emit = defineEmits<{
  (e: 'select-lamp', lampId: string): void
  (e: 'select-zone', zoneId: string): void
  (e: 'clear-selection'): void
  (e: 'lamp-anchor', pos: { x: number; y: number } | null): void
}>()

const appStore = useAppStore()
const stageRef = ref<HTMLElement | null>(null)
const threeContainerRef = ref<HTMLElement | null>(null)
const planSvgRef = ref<SVGSVGElement | null>(null)

const viewMode = ref<'isometric' | 'plan'>('isometric')
const showHeatmap = ref(true)
const showLabels = ref(true)

// ==================== 1. 通用辅助 & 悬浮 Tooltip ====================
const hoveredLamp = ref<LightingLamp | null>(null)
const tooltipPos = reactive({ x: 16, y: 16 })

function getZoneLamps(zoneId: string): LightingLamp[] {
  return props.lamps.filter((l) => l.zoneId === zoneId)
}

function getZoneOnCount(zoneId: string): number {
  return props.lamps.filter((l) => l.zoneId === zoneId && l.isOn).length
}

function isLampFault(lamp: LightingLamp): boolean {
  return !lamp.online || Boolean(lamp.faultMessage)
}

function getOverlayPinClass(lamp: LightingLamp): string {
  if (isLampFault(lamp)) {
    return 'bg-[#991b1b] border-2 border-[#ef4444] text-[#fecaca] shadow-[0_0_12px_rgba(239,68,68,0.5)]'
  }
  if (lamp.isOn) {
    return lamp.colorTempK <= 3800
      ? 'bg-[#0f172a] border-2 border-[#f59e0b] text-[#fde68a] shadow-[0_3px_10px_rgba(245,158,11,0.35)]'
      : 'bg-[#0f172a] border-2 border-[#eab308] text-[#fef9c3] shadow-[0_3px_10px_rgba(234,179,8,0.3)]'
  }
  return 'bg-[var(--ems-surface)]/90 border border-[var(--ems-border-strong)] text-[var(--ems-text-muted)]'
}

function getLampOuterFill(lamp: LightingLamp): string {
  if (isLampFault(lamp)) return '#FEE2E2'
  if (lamp.isOn) return lamp.colorTempK <= 3800 ? '#FEF3C7' : '#FFFBEB'
  return 'var(--ems-surface-muted)'
}

function getLampStroke(lamp: LightingLamp): string {
  if (isLampFault(lamp)) return '#DC2626'
  if (lamp.isOn) return '#D97706'
  return 'var(--ems-border-strong)'
}

function getLampCoreFill(lamp: LightingLamp): string {
  if (isLampFault(lamp)) return '#DC2626'
  if (lamp.isOn) return lamp.colorTempK <= 3800 ? '#F59E0B' : '#FBBF24'
  return 'var(--ems-text-muted)'
}

function getZoneAisles(zone: FactoryZoneBlock) {
  const count = zone.aisleCount ?? 2
  const lines: { key: string; x1: number; y1: number; x2: number; y2: number }[] = []
  for (let i = 1; i <= count; i++) {
    const ratio = i / (count + 1)
    if (zone.w >= zone.h) {
      const y = zone.y + zone.h * ratio
      lines.push({ key: `${zone.id}-h-${i}`, x1: zone.x + 14, y1: y, x2: zone.x + zone.w - 14, y2: y })
    } else {
      const x = zone.x + zone.w * ratio
      lines.push({ key: `${zone.id}-v-${i}`, x1: x, y1: zone.y + 14, x2: x, y2: zone.y + zone.h - 14 })
    }
  }
  return lines
}

function updateTooltipPosition(e: MouseEvent) {
  const rect = stageRef.value?.getBoundingClientRect()
  if (!rect) return
  const cardW = 236
  const cardH = 148
  let x = e.clientX - rect.left + 14
  let y = e.clientY - rect.top - 36
  if (x + cardW > rect.width - 10) x = e.clientX - rect.left - cardW - 14
  if (y + cardH > rect.height - 10) y = rect.height - cardH - 10
  if (y < 52) y = 52
  tooltipPos.x = Math.max(8, x)
  tooltipPos.y = Math.max(52, y)
}

function handleLampEnter(e: MouseEvent, lamp: LightingLamp) {
  hoveredLamp.value = lamp
  updateTooltipPosition(e)
}

function handleLampMove(e: MouseEvent) {
  if (hoveredLamp.value) updateTooltipPosition(e)
}

// ==================== 2. Three.js 2.5D 白模/暗调自适应引擎 ====================
const WORLD_SCALE = 0.048
function toWorld(nx: number, ny: number, nz = 0): THREE.Vector3 {
  return new THREE.Vector3((nx - 500) * WORLD_SCALE, nz, (ny - 280) * WORLD_SCALE)
}

const FRUSTUM_SIZE = 27
const DEFAULT_CAM_POS = new THREE.Vector3(24, 26, 24)
const DEFAULT_TARGET = new THREE.Vector3(-4.2, 0, 0)

let scene: THREE.Scene | null = null
let camera: THREE.OrthographicCamera | null = null
let renderer: THREE.WebGLRenderer | null = null
let controls: OrbitControls | null = null
let animFrameId: number | null = null
let resizeObserver: ResizeObserver | null = null

let factoryGroup: THREE.Group | null = null
let lampsGroup: THREE.Group | null = null
let baseGridHelper: THREE.GridHelper | null = null
let borderInnerLine: THREE.LineSegments | null = null
let borderOuterLine: THREE.LineSegments | null = null
let groundMesh: THREE.Mesh | null = null
let ambientLight: THREE.AmbientLight | null = null
let hemiLight: THREE.HemisphereLight | null = null
let dirLight: THREE.DirectionalLight | null = null

const zoneFloorMeshMap = new Map<string, THREE.Mesh>()
const lampGlowMap = new Map<string, { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial }>()
const threeZoom = ref(1)

const projectedZones = shallowRef<
  { zone: FactoryZoneBlock; ax: number; ay: number; sx: number; sy: number }[]
>([])
const projectedLamps = shallowRef<{ lamp: LightingLamp; sx: number; sy: number }[]>([])

function createSoftGlowTexture(innerRgba: string, midRgba: string, outerRgba: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext('2d')!
  const grad = ctx.createRadialGradient(128, 128, 2, 128, 128, 124)
  grad.addColorStop(0, innerRgba)
  grad.addColorStop(0.45, midRgba)
  grad.addColorStop(1, outerRgba)
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 256, 256)
  return new THREE.CanvasTexture(canvas)
}

const glowTextures = {
  warm: createSoftGlowTexture('rgba(254, 243, 199, 0.72)', 'rgba(253, 230, 138, 0.28)', 'rgba(253, 230, 138, 0)'),
  cool: createSoftGlowTexture('rgba(224, 242, 254, 0.7)', 'rgba(186, 230, 253, 0.26)', 'rgba(186, 230, 253, 0)'),
  heat: createSoftGlowTexture('rgba(254, 240, 138, 0.65)', 'rgba(253, 224, 71, 0.24)', 'rgba(253, 224, 71, 0)'),
  fault: createSoftGlowTexture('rgba(254, 202, 202, 0.68)', 'rgba(248, 113, 113, 0.26)', 'rgba(239, 68, 68, 0)')
}

function getThemePalette() {
  const dark = appStore.isDark
  const preset = appStore.activeColorPreset
  const primaryHex = new THREE.Color(dark ? preset.darkPrimary : preset.primary)
  return {
    dark,
    primaryHex,
    borderHex: dark ? primaryHex : new THREE.Color(0x38bdf8),
    bgHex: dark ? 0x0b1120 : 0xf1f5f9,
    groundHex: dark ? 0x111827 : 0xedf2f7,
    gridMainHex: dark ? 0x334155 : 0xcbd5e1,
    gridSubHex: dark ? 0x1e293b : 0xe2e8f0,
    zoneFloorHex: dark ? 0x162033 : 0xffffff,
    zoneActiveHex: dark ? 0x1e293b : 0xf0f9ff,
    wallMainHex: dark ? 0x263449 : 0xffffff,
    wallIceHex: dark ? 0x1e293b : 0xdce3eb,
    equipHex: dark ? 0x334155 : 0xffffff,
    equipSideHex: dark ? 0x273549 : 0xdce3eb,
    edgeHex: dark ? 0x475569 : 0xb0becd
  }
}

function rebuildFactoryGeometry() {
  if (!scene || !factoryGroup) return
  while (factoryGroup.children.length > 0) {
    factoryGroup.remove(factoryGroup.children[0])
  }
  zoneFloorMeshMap.clear()

  const pal = getThemePalette()
  // 墙体与设备顶面纯白 (#FFFFFF)，侧面浅冰灰 (#DCE3EB)，呈现干净清爽的高级白模质感
  const wallMatMain = [
    new THREE.MeshStandardMaterial({ color: pal.wallIceHex, roughness: 0.55, metalness: 0.02 }),
    new THREE.MeshStandardMaterial({ color: pal.wallIceHex, roughness: 0.55, metalness: 0.02 }),
    new THREE.MeshStandardMaterial({ color: pal.wallMainHex, roughness: 0.45, metalness: 0.01 }),
    new THREE.MeshStandardMaterial({ color: pal.wallIceHex, roughness: 0.55, metalness: 0.02 }),
    new THREE.MeshStandardMaterial({ color: pal.wallMainHex, roughness: 0.5, metalness: 0.02 }),
    new THREE.MeshStandardMaterial({ color: pal.wallIceHex, roughness: 0.55, metalness: 0.02 })
  ]
  const wallMatIce = [
    new THREE.MeshStandardMaterial({ color: pal.wallIceHex, roughness: 0.58, metalness: 0.02 }),
    new THREE.MeshStandardMaterial({ color: pal.wallIceHex, roughness: 0.58, metalness: 0.02 }),
    new THREE.MeshStandardMaterial({ color: pal.wallMainHex, roughness: 0.45, metalness: 0.01 }),
    new THREE.MeshStandardMaterial({ color: pal.wallIceHex, roughness: 0.58, metalness: 0.02 }),
    new THREE.MeshStandardMaterial({ color: pal.wallIceHex, roughness: 0.58, metalness: 0.02 }),
    new THREE.MeshStandardMaterial({ color: pal.wallIceHex, roughness: 0.58, metalness: 0.02 })
  ]
  const equipMat = [
    new THREE.MeshStandardMaterial({ color: pal.equipSideHex, roughness: 0.58, metalness: 0.02 }),
    new THREE.MeshStandardMaterial({ color: pal.equipSideHex, roughness: 0.58, metalness: 0.02 }),
    new THREE.MeshStandardMaterial({ color: pal.equipHex, roughness: 0.42, metalness: 0.01 }),
    new THREE.MeshStandardMaterial({ color: pal.equipSideHex, roughness: 0.58, metalness: 0.02 }),
    new THREE.MeshStandardMaterial({ color: pal.wallIceHex, roughness: 0.55, metalness: 0.02 }),
    new THREE.MeshStandardMaterial({ color: pal.wallIceHex, roughness: 0.55, metalness: 0.02 })
  ]
  const edgeMat = new THREE.LineBasicMaterial({
    color: pal.edgeHex,
    transparent: true,
    opacity: pal.dark ? 0.5 : 0.36
  })

  const addBox = (
    x: number,
    z: number,
    w: number,
    d: number,
    h: number,
    mat: THREE.Material | THREE.Material[],
    castShadow = true
  ) => {
    const geo = new THREE.BoxGeometry(w, h, d)
    const mesh = new THREE.Mesh(geo, mat)
    mesh.position.set(x, h / 2, z)
    mesh.castShadow = castShadow
    mesh.receiveShadow = true
    factoryGroup!.add(mesh)

    const wire = new THREE.LineSegments(new THREE.EdgesGeometry(geo), edgeMat)
    wire.position.copy(mesh.position)
    factoryGroup!.add(wire)
  }

  for (const zone of props.zones) {
    const w = zone.w * WORLD_SCALE
    const d = zone.h * WORLD_SCALE
    const cx = (zone.x + zone.w / 2 - 500) * WORLD_SCALE
    const cz = (zone.y + zone.h / 2 - 280) * WORLD_SCALE
    const isSelected = props.selectedZoneId === zone.id

    // 分区底板
    const floorMat = new THREE.MeshStandardMaterial({
      color: isSelected ? pal.zoneActiveHex : pal.zoneFloorHex,
      roughness: 0.85,
      metalness: 0.04
    })
    const zFloor = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, d), floorMat)
    zFloor.position.set(cx, 0.04, cz)
    zFloor.receiveShadow = true
    zFloor.userData.zoneId = zone.id
    factoryGroup.add(zFloor)
    zoneFloorMeshMap.set(zone.id, zFloor)

    // 分区边线
    const edgeLine = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(w, 0.09, d)),
      new THREE.LineBasicMaterial({
        color: isSelected ? pal.primaryHex : pal.gridMainHex,
        transparent: true,
        opacity: isSelected ? 0.95 : 0.7
      })
    )
    edgeLine.position.set(cx, 0.045, cz)
    factoryGroup.add(edgeLine)

    if (zone.category === 'outdoor') {
      // 室外道路标柱示意
      addBox(cx - w * 0.35, cz, 0.25, 0.25, 0.6, wallMatIce, false)
      addBox(cx + w * 0.35, cz, 0.25, 0.25, 0.6, wallMatIce, false)
      continue
    }

    // 矮墙围合（后墙 + 左侧墙 + 前侧低矮挡墙 + 四角承重柱）
    const wallH = Math.min(2.1, Math.max(1.1, zone.heightPx * 0.032))
    const t = 0.22
    addBox(cx, cz - d / 2 + t / 2, w, t, wallH, wallMatMain)
    addBox(cx - w / 2 + t / 2, cz, t, d, wallH, wallMatIce)
    addBox(cx + w / 2 - t / 2, cz, t, d, wallH * 0.65, wallMatIce)
    // 前墙留通道口
    addBox(cx - w * 0.3, cz + d / 2 - t / 2, w * 0.36, t, wallH * 0.55, wallMatIce)
    addBox(cx + w * 0.3, cz + d / 2 - t / 2, w * 0.36, t, wallH * 0.55, wallMatIce)

    // 四角承重柱
    const colH = wallH + 0.35
    ;[
      [cx - w / 2 + 0.2, cz - d / 2 + 0.2],
      [cx + w / 2 - 0.2, cz - d / 2 + 0.2],
      [cx - w / 2 + 0.2, cz + d / 2 - 0.2],
      [cx + w / 2 - 0.2, cz + d / 2 - 0.2]
    ].forEach(([px, pz]) => addBox(px, pz, 0.36, 0.36, colH, wallMatIce))

    // 分区内示意白模设备/货架/工作台
    if (zone.category === 'warehouse') {
      const rows = Math.min(3, Math.max(2, zone.aisleCount ?? 2))
      for (let i = 0; i < rows; i++) {
        const offsetZ = ((i + 0.5) / rows - 0.5) * (d * 0.66)
        addBox(cx, cz + offsetZ, w * 0.68, d * 0.14, 1.55, equipMat)
      }
    } else if (zone.category === 'production') {
      addBox(cx, cz - d * 0.18, w * 0.68, d * 0.2, 0.72, equipMat)
      addBox(cx, cz + d * 0.18, w * 0.68, d * 0.2, 0.72, equipMat)
    } else {
      addBox(cx - w * 0.2, cz, w * 0.26, d * 0.48, 0.68, equipMat)
      addBox(cx + w * 0.2, cz, w * 0.26, d * 0.48, 0.68, equipMat)
    }
  }
}

function rebuildLamps3D() {
  if (!lampsGroup) return
  while (lampsGroup.children.length > 0) {
    lampsGroup.remove(lampsGroup.children[0])
  }
  lampGlowMap.clear()

  const pal = getThemePalette()
  const stemMat = new THREE.LineBasicMaterial({
    color: pal.gridMainHex,
    transparent: true,
    opacity: 0.65
  })

  for (const lamp of props.lamps) {
    const zone = props.zones.find((z) => z.id === lamp.zoneId)
    const lampH = zone?.category === 'outdoor' ? 2.2 : Math.min(2.9, Math.max(1.8, (zone?.heightPx ?? 48) * 0.048))
    const groundPos = toWorld(lamp.x, lamp.y, 0.09)
    const topPos = toWorld(lamp.x, lamp.y, lampH)

    // 地面光晕面片
    const glowMat = new THREE.MeshBasicMaterial({
      map: glowTextures.warm,
      transparent: true,
      opacity: 0,
      depthWrite: false
    })
    const glowMesh = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 5.6), glowMat)
    glowMesh.rotation.x = -Math.PI / 2
    glowMesh.position.copy(groundPos)
    lampsGroup.add(glowMesh)
    lampGlowMap.set(lamp.id, { mesh: glowMesh, mat: glowMat })

    // 垂直吊杆虚线
    const lineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(groundPos.x, 0.09, groundPos.z),
      topPos
    ])
    lampsGroup.add(new THREE.Line(lineGeo, stemMat))
  }

  syncLampGlows()
}

function syncLampGlows() {
  for (const lamp of props.lamps) {
    const entry = lampGlowMap.get(lamp.id)
    if (!entry) continue
    if (isLampFault(lamp)) {
      entry.mesh.visible = true
      entry.mat.map = glowTextures.fault
      entry.mat.opacity = 0.42
      entry.mesh.scale.set(0.7, 0.7, 1)
    } else if (lamp.isOn && lamp.brightness > 0) {
      const ratio = lamp.brightness / 100
      entry.mesh.visible = true
      entry.mat.map = showHeatmap.value
        ? glowTextures.heat
        : lamp.colorTempK <= 3800
          ? glowTextures.warm
          : glowTextures.cool
      entry.mat.opacity = 0.25 + 0.65 * ratio
      const s = (showHeatmap.value ? 0.8 : 0.55) + 0.65 * ratio
      entry.mesh.scale.set(s, s, 1)
    } else {
      entry.mesh.visible = false
    }
  }
}

function applyThemeToThreeScene() {
  if (!scene || !groundMesh || !baseGridHelper || !borderInnerLine || !borderOuterLine) return
  const pal = getThemePalette()
  scene.fog = new THREE.Fog(pal.bgHex, 60, 130)
  ;(groundMesh.material as THREE.MeshStandardMaterial).color.setHex(pal.groundHex)
  ;(borderInnerLine.material as THREE.LineBasicMaterial).color.copy(pal.borderHex)
  ;(borderOuterLine.material as THREE.LineBasicMaterial).color.copy(pal.borderHex)

  // 更新网格颜色与疏密
  const idx = scene.children.indexOf(baseGridHelper)
  scene.remove(baseGridHelper)
  baseGridHelper = new THREE.GridHelper(50, 20, pal.gridMainHex, pal.gridSubHex)
  baseGridHelper.position.y = 0.01
  baseGridHelper.scale.z = 28 / 50
  const gridMats = Array.isArray(baseGridHelper.material) ? baseGridHelper.material : [baseGridHelper.material]
  gridMats.forEach((m) => {
    m.transparent = true
    m.opacity = 0.35
  })
  if (idx >= 0) scene.add(baseGridHelper)

  if (ambientLight && dirLight && hemiLight) {
    ambientLight.intensity = pal.dark ? 0.55 : 1.15
    hemiLight.intensity = pal.dark ? 0.25 : 0.6
    dirLight.intensity = pal.dark ? 0.75 : 1.05
  }

  rebuildFactoryGeometry()
  rebuildLamps3D()
}

function initThreeScene() {
  const container = threeContainerRef.value
  if (!container) return

  const width = container.clientWidth || 720
  const height = container.clientHeight || 480
  const aspect = width / height
  const pal = getThemePalette()

  scene = new THREE.Scene()
  scene.fog = new THREE.Fog(pal.bgHex, 60, 130)

  camera = new THREE.OrthographicCamera(
    (-FRUSTUM_SIZE * aspect) / 2,
    (FRUSTUM_SIZE * aspect) / 2,
    FRUSTUM_SIZE / 2,
    -FRUSTUM_SIZE / 2,
    0.1,
    200
  )
  camera.position.copy(DEFAULT_CAM_POS)

  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
  renderer.setSize(width, height)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  container.appendChild(renderer.domElement)

  controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true
  controls.dampingFactor = 0.08
  controls.target.copy(DEFAULT_TARGET)
  controls.mouseButtons = {
    LEFT: THREE.MOUSE.PAN,
    MIDDLE: THREE.MOUSE.DOLLY,
    RIGHT: THREE.MOUSE.ROTATE
  }
  controls.minZoom = 0.55
  controls.maxZoom = 2.6
  controls.minPolarAngle = Math.PI / 6
  controls.maxPolarAngle = Math.PI / 2.5

  ambientLight = new THREE.AmbientLight(0xffffff, pal.dark ? 0.55 : 1.15)
  scene.add(ambientLight)

  hemiLight = new THREE.HemisphereLight(0xffffff, 0xe2e8f0, pal.dark ? 0.25 : 0.6)
  scene.add(hemiLight)

  dirLight = new THREE.DirectionalLight(0xffffff, pal.dark ? 0.75 : 1.05)
  dirLight.position.set(20, 34, 18)
  dirLight.castShadow = true
  dirLight.shadow.mapSize.width = 2048
  dirLight.shadow.mapSize.height = 2048
  dirLight.shadow.camera.left = -28
  dirLight.shadow.camera.right = 28
  dirLight.shadow.camera.top = 20
  dirLight.shadow.camera.bottom = -20
  dirLight.shadow.bias = -0.0005
  scene.add(dirLight)

  // 厂区底板 + 疏朗网格 + 精致浅青蓝双层细描边
  groundMesh = new THREE.Mesh(
    new THREE.BoxGeometry(50, 0.36, 28),
    new THREE.MeshStandardMaterial({ color: pal.groundHex, roughness: 0.9, metalness: 0.02 })
  )
  groundMesh.position.y = -0.18
  groundMesh.receiveShadow = true
  scene.add(groundMesh)

  baseGridHelper = new THREE.GridHelper(50, 20, pal.gridMainHex, pal.gridSubHex)
  baseGridHelper.position.y = 0.01
  baseGridHelper.scale.z = 28 / 50
  const initGridMats = Array.isArray(baseGridHelper.material) ? baseGridHelper.material : [baseGridHelper.material]
  initGridMats.forEach((m) => {
    m.transparent = true
    m.opacity = 0.35
  })
  scene.add(baseGridHelper)

  borderInnerLine = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(50.25, 0.04, 28.25)),
    new THREE.LineBasicMaterial({ color: pal.borderHex, transparent: true, opacity: 0.65 })
  )
  borderInnerLine.position.y = 0.02
  scene.add(borderInnerLine)

  borderOuterLine = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(51.1, 0.04, 29.1)),
    new THREE.LineBasicMaterial({ color: pal.borderHex, transparent: true, opacity: 0.28 })
  )
  borderOuterLine.position.y = 0.02
  scene.add(borderOuterLine)

  factoryGroup = new THREE.Group()
  scene.add(factoryGroup)

  lampsGroup = new THREE.Group()
  scene.add(lampsGroup)

  rebuildFactoryGeometry()
  rebuildLamps3D()

  // 点击区域底板选中分区（区分拖拽与点击）
  const raycaster = new THREE.Raycaster()
  const pointer = new THREE.Vector2()
  let downPos = { x: 0, y: 0 }

  renderer.domElement.addEventListener('pointerdown', (e) => {
    downPos = { x: e.clientX, y: e.clientY }
  })
  renderer.domElement.addEventListener('pointerup', (e) => {
    if (Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 5 || !camera || !renderer) return
    const rect = renderer.domElement.getBoundingClientRect()
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1
    raycaster.setFromCamera(pointer, camera)
    const hits = raycaster.intersectObjects(Array.from(zoneFloorMeshMap.values()), false)
    if (hits.length > 0 && hits[0].object.userData.zoneId) {
      emit('select-zone', hits[0].object.userData.zoneId)
    } else {
      emit('clear-selection')
    }
  })

  resizeObserver = new ResizeObserver(() => {
    if (!container || !camera || !renderer) return
    const w = container.clientWidth
    const h = container.clientHeight
    if (!w || !h) return
    const asp = w / h
    camera.left = (-FRUSTUM_SIZE * asp) / 2
    camera.right = (FRUSTUM_SIZE * asp) / 2
    camera.top = FRUSTUM_SIZE / 2
    camera.bottom = -FRUSTUM_SIZE / 2
    camera.updateProjectionMatrix()
    renderer.setSize(w, h)
  })
  resizeObserver.observe(container)

  const projVec = new THREE.Vector3()
  const topVec = new THREE.Vector3()
  const animate = () => {
    animFrameId = requestAnimationFrame(animate)
    if (!scene || !camera || !renderer || !controls) return
    controls.update()
    threeZoom.value = camera.zoom

    const w = container.clientWidth || 720
    const h = container.clientHeight || 480

    // 投影灯具点位
    const nextLamps = props.lamps.map((lamp) => {
      const zone = props.zones.find((z) => z.id === lamp.zoneId)
      const lampH = zone?.category === 'outdoor' ? 2.2 : Math.min(2.9, Math.max(1.8, (zone?.heightPx ?? 48) * 0.048))
      projVec.copy(toWorld(lamp.x, lamp.y, lampH)).project(camera!)
      return {
        lamp,
        sx: (projVec.x * 0.5 + 0.5) * w,
        sy: (-projVec.y * 0.5 + 0.5) * h
      }
    })
    projectedLamps.value = nextLamps

    // 投影分区标签：锚定在各自车间墙顶/外角柱上方，配垂直细引线清晰指明归属
    if (showLabels.value) {
      projectedZones.value = props.zones.map((zone) => {
        const isTopRow = zone.y < 200
        const wallH =
          zone.category === 'outdoor'
            ? 0.5
            : Math.min(2.1, Math.max(1.1, zone.heightPx * 0.032))
        const baseZ = zone.category === 'outdoor' ? 0.5 : wallH + 0.35
        const topZ = baseZ + 2.0

        // 上排车间锚定于后外墙中点，下排车间锚定于前左外角柱，确保不跨区、不遮挡灯具
        const anchorX = isTopRow ? zone.x + zone.w * 0.5 : zone.x + 8
        const anchorY = isTopRow ? zone.y + 6 : zone.y + zone.h - 8

        projVec.copy(toWorld(anchorX, anchorY, baseZ)).project(camera!)
        const ax = (projVec.x * 0.5 + 0.5) * w
        const ay = (-projVec.y * 0.5 + 0.5) * h

        topVec.copy(toWorld(anchorX, anchorY, topZ)).project(camera!)
        const sx = (topVec.x * 0.5 + 0.5) * w
        const sy = Math.max(30, (-topVec.y * 0.5 + 0.5) * h)

        return { zone, ax, ay, sx, sy }
      })
    }

    if (viewMode.value === 'isometric') {
      if (props.selectedLampId) {
        const found = nextLamps.find((item) => item.lamp.id === props.selectedLampId)
        emit('lamp-anchor', found ? { x: found.sx, y: found.sy + 44 } : null)
      } else {
        emit('lamp-anchor', null)
      }
    }

    renderer.render(scene, camera)
  }
  animate()
}

// ==================== 3. 2D 平面图平移缩放 ====================
const planZoom = ref(1)
const planPan = reactive({ x: 0, y: 0 })
const planDragging = ref(false)
const planDragStart = reactive({ x: 0, y: 0, panX: 0, panY: 0 })

function handlePlanWheel(e: WheelEvent) {
  const delta = e.deltaY < 0 ? 0.12 : -0.12
  planZoom.value = Number(Math.min(2.2, Math.max(0.65, planZoom.value + delta)).toFixed(2))
}

function handlePlanPointerDown(e: PointerEvent) {
  if ((e.target as HTMLElement)?.closest('.cursor-pointer')) return
  planDragging.value = true
  planDragStart.x = e.clientX
  planDragStart.y = e.clientY
  planDragStart.panX = planPan.x
  planDragStart.panY = planPan.y
}

function handlePlanPointerMove(e: PointerEvent) {
  if (!planDragging.value) return
  planPan.x = planDragStart.panX + (e.clientX - planDragStart.x)
  planPan.y = planDragStart.panY + (e.clientY - planDragStart.y)
}

function handlePlanPointerUp() {
  planDragging.value = false
}

const displayZoom = computed(() => (viewMode.value === 'isometric' ? threeZoom.value : planZoom.value))

function zoomBy(delta: number) {
  if (viewMode.value === 'isometric' && camera && controls) {
    camera.zoom = Number(Math.min(2.6, Math.max(0.55, camera.zoom + delta)).toFixed(2))
    camera.updateProjectionMatrix()
    controls.update()
  } else {
    planZoom.value = Number(Math.min(2.2, Math.max(0.65, planZoom.value + delta)).toFixed(2))
  }
}

function resetView() {
  if (viewMode.value === 'isometric' && camera && controls) {
    camera.position.copy(DEFAULT_CAM_POS)
    camera.zoom = 1
    camera.updateProjectionMatrix()
    controls.target.copy(DEFAULT_TARGET)
    controls.update()
  } else {
    planZoom.value = 1
    planPan.x = 0
    planPan.y = 0
  }
}

// ==================== 4. 响应式联动 ====================
watch(() => [appStore.isDark, appStore.themeColor], () => {
  applyThemeToThreeScene()
})

watch(() => props.zones, () => {
  rebuildFactoryGeometry()
}, { deep: true })

watch(() => props.selectedZoneId, () => {
  rebuildFactoryGeometry()
})

watch(() => props.lamps, () => {
  if (lampGlowMap.size !== props.lamps.length) {
    rebuildLamps3D()
  } else {
    syncLampGlows()
  }
}, { deep: true })

watch(showHeatmap, () => {
  syncLampGlows()
})

onMounted(() => {
  initThreeScene()
})

onBeforeUnmount(() => {
  if (animFrameId !== null) cancelAnimationFrame(animFrameId)
  resizeObserver?.disconnect()
  controls?.dispose()
  renderer?.dispose()
})
</script>

<style scoped>
.factory-stage-bg {
  background: radial-gradient(circle at 50% 45%, var(--ems-surface-subtle) 0%, var(--ems-surface-muted) 100%);
}

.zone-capsule-pill {
  background: rgba(255, 255, 255, 0.95);
  border-color: #e2e8f0;
  color: var(--ems-text-primary);
  box-shadow: 0 2px 8px rgba(15, 23, 42, 0.08);
}

.zone-capsule-pill.is-dark {
  background: rgba(17, 24, 39, 0.92);
  border-color: var(--ems-border-strong);
  color: var(--ems-text-primary);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.45);
}

.factory-ground {
  fill: var(--ems-surface);
  stroke: var(--ems-border-strong);
}

.zone-floor {
  fill: var(--ems-surface-subtle);
  stroke: var(--ems-border-strong);
  transition: fill 140ms ease, stroke 140ms ease;
}

.zone-floor:hover {
  fill: var(--ems-surface-muted);
}

.zone-floor-active {
  fill: var(--ems-primary-soft);
  stroke: var(--ems-primary);
}

@keyframes lampPulse {
  0% {
    opacity: 0.9;
    transform: scale(0.85);
  }
  70% {
    opacity: 0.25;
    transform: scale(1.35);
  }
  100% {
    opacity: 0.9;
    transform: scale(0.85);
  }
}

.lamp-fault-pulse {
  transform-box: fill-box;
  transform-origin: center;
  animation: lampPulse 1.8s ease-in-out infinite;
}

@keyframes identifyRipple {
  0% {
    opacity: 1;
    transform: scale(0.6);
  }
  100% {
    opacity: 0;
    transform: scale(1.8);
  }
}

.lamp-identify-ring {
  transform-box: fill-box;
  transform-origin: center;
  animation: identifyRipple 0.85s ease-out infinite;
}

@keyframes overlayRipple {
  0% {
    transform: scale(0.85);
    opacity: 0.95;
  }
  100% {
    transform: scale(1.95);
    opacity: 0;
  }
}

.overlay-alarm-ring {
  position: absolute;
  inset: -5px;
  border-radius: 9999px;
  border: 2px solid rgba(239, 68, 68, 0.78);
  animation: overlayRipple 1.4s ease-out infinite;
  pointer-events: none;
}

.overlay-alarm-ring.delay {
  animation-delay: 0.65s;
}

.overlay-identify-ring {
  position: absolute;
  inset: -6px;
  border-radius: 9999px;
  border: 2px solid var(--ems-primary);
  animation: overlayRipple 0.9s ease-out infinite;
  pointer-events: none;
}

@keyframes overlaySelectPulse {
  0%,
  100% {
    transform: scale(0.94);
    opacity: 1;
  }
  50% {
    transform: scale(1.14);
    opacity: 0.55;
  }
}

.overlay-select-ring {
  position: absolute;
  inset: -6px;
  border-radius: 9999px;
  border: 2px solid var(--ems-primary);
  box-shadow: 0 0 0 3px var(--ems-primary-soft);
  animation: overlaySelectPulse 1.5s ease-in-out infinite;
  pointer-events: none;
}
</style>
