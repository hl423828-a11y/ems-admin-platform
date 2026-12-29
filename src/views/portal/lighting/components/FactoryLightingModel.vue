<template>
  <div
    ref="stageRef"
    class="relative flex flex-col rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] overflow-hidden select-none"
  >
    <!-- 顶部画布工具栏 -->
    <div
      class="px-4 py-2.5 border-b border-[var(--ems-border)] flex flex-wrap items-center justify-between gap-2 bg-[var(--ems-surface)]"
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
          <span class="w-2.5 h-2.5 rounded-full border-2 border-[#2563EB] bg-white" />
          选中点位
        </span>
      </div>
    </div>

    <!-- 交互式工厂模型画布 -->
    <div
      class="relative w-full h-[480px] overflow-hidden cursor-grab active:cursor-grabbing factory-stage-bg"
      @wheel.prevent="handleWheel"
      @pointerdown="handlePointerDown"
      @pointermove="handlePointerMove"
      @pointerup="handlePointerUp"
      @pointerleave="handlePointerLeave"
    >
      <svg
        class="w-full h-full block"
        :viewBox="viewMode === 'isometric' ? '0 0 1000 580' : '0 0 1000 560'"
        preserveAspectRatio="xMidYMid meet"
      >
        <defs>
          <!-- 工程底图网格 -->
          <pattern id="cadGrid" width="40" height="40" patternUnits="userSpaceOnUse">
            <path
              d="M 40 0 L 0 0 0 40"
              fill="none"
              stroke="var(--ems-border)"
              stroke-width="0.6"
              stroke-opacity="0.55"
            />
          </pattern>

          <!-- 暖光照明光晕 -->
          <radialGradient id="lampGlowWarm" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#F59E0B" stop-opacity="0.45" />
            <stop offset="55%" stop-color="#FBBF24" stop-opacity="0.18" />
            <stop offset="100%" stop-color="#F59E0B" stop-opacity="0" />
          </radialGradient>

          <!-- 照度热力层渐变 -->
          <radialGradient id="luxHeatGradient" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#F59E0B" stop-opacity="0.52" />
            <stop offset="45%" stop-color="#FBBF24" stop-opacity="0.24" />
            <stop offset="78%" stop-color="#38BDF8" stop-opacity="0.09" />
            <stop offset="100%" stop-color="#38BDF8" stop-opacity="0" />
          </radialGradient>

          <!-- 故障脉冲红晕 -->
          <radialGradient id="lampFaultGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#DC2626" stop-opacity="0.38" />
            <stop offset="100%" stop-color="#DC2626" stop-opacity="0" />
          </radialGradient>
        </defs>

        <!-- 背景底纹 -->
        <rect x="0" y="0" width="1000" height="580" fill="url(#cadGrid)" />

        <!-- 可平移缩放主场景组 -->
        <g :transform="`translate(${pan.x} ${pan.y}) translate(500 290) scale(${zoom}) translate(-500 -290)`">
          <!-- ==================== 2.5D 轴测工厂模型 ==================== -->
          <template v-if="viewMode === 'isometric'">
            <!-- 厂区地基外框 -->
            <polygon
              :points="isoRectPoints(24, 28, 952, 504, 0)"
              class="factory-ground"
              stroke-width="1.2"
            />
            <!-- 主干道中线 -->
            <line
              :x1="iso(500, 34, 0).x"
              :y1="iso(500, 34, 0).y"
              :x2="iso(500, 526, 0).x"
              :y2="iso(500, 526, 0).y"
              stroke="var(--ems-border-strong)"
              stroke-width="1"
              stroke-dasharray="5 5"
              opacity="0.65"
            />

            <!-- 厂房分区建筑块 -->
            <g
              v-for="zone in sortedZones"
              :key="zone.id"
              class="cursor-pointer group"
              @click.stop="emit('select-zone', zone.id)"
            >
              <!-- 地面底板 -->
              <polygon
                :points="isoRectPoints(zone.x, zone.y, zone.w, zone.h, 0)"
                :class="selectedZoneId === zone.id ? 'zone-floor-active' : 'zone-floor'"
                stroke-width="1.2"
              />

              <!-- 车间内部产线/通道标线 -->
              <line
                v-for="aisle in getZoneAisles(zone)"
                :key="aisle.key"
                :x1="iso(aisle.x1, aisle.y1, 0).x"
                :y1="iso(aisle.x1, aisle.y1, 0).y"
                :x2="iso(aisle.x2, aisle.y2, 0).x"
                :y2="iso(aisle.x2, aisle.y2, 0).y"
                stroke="var(--ems-border-strong)"
                stroke-width="0.9"
                stroke-dasharray="4 4"
                opacity="0.5"
              />

              <!-- 后侧建筑立面骨架 -->
              <polygon
                :points="isoWallPoints(zone.x, zone.y, zone.x + zone.w, zone.y, zone.heightPx)"
                class="zone-wall-back"
                stroke-width="0.9"
              />
              <polygon
                :points="isoWallPoints(zone.x, zone.y, zone.x, zone.y + zone.h, zone.heightPx)"
                class="zone-wall-side"
                stroke-width="0.9"
              />

              <!-- 2.5D 地面照度热力层 & 灯光投影池 -->
              <g v-for="lamp in getZoneLamps(zone.id)" :key="`floor-${lamp.id}`">
                <ellipse
                  v-if="lamp.isOn"
                  :cx="iso(lamp.x, lamp.y, 0).x"
                  :cy="iso(lamp.x, lamp.y, 0).y"
                  :rx="showHeatmap ? 46 + lamp.brightness * 0.45 : 22 + lamp.brightness * 0.2"
                  :ry="showHeatmap ? 25 + lamp.brightness * 0.24 : 12 + lamp.brightness * 0.11"
                  :fill="showHeatmap ? 'url(#luxHeatGradient)' : 'url(#lampGlowWarm)'"
                  :opacity="Math.max(0.25, lamp.brightness / 100)"
                />
              </g>

              <!-- 屋顶桁架线框（半透明，保证内部灯具清晰可见） -->
              <polygon
                :points="isoRectPoints(zone.x, zone.y, zone.w, zone.h, zone.heightPx)"
                fill="none"
                :stroke="selectedZoneId === zone.id ? 'var(--ems-primary)' : 'var(--ems-border-strong)'"
                :stroke-width="selectedZoneId === zone.id ? 1.6 : 1"
                stroke-dasharray="4 3"
                opacity="0.85"
              />

              <!-- 前侧半透明立柱与矮围墙 -->
              <line
                :x1="iso(zone.x + zone.w, zone.y, 0).x"
                :y1="iso(zone.x + zone.w, zone.y, 0).y"
                :x2="iso(zone.x + zone.w, zone.y, zone.heightPx).x"
                :y2="iso(zone.x + zone.w, zone.y, zone.heightPx).y"
                stroke="var(--ems-border-strong)"
                stroke-width="0.9"
                opacity="0.65"
              />
              <line
                :x1="iso(zone.x, zone.y + zone.h, 0).x"
                :y1="iso(zone.x, zone.y + zone.h, 0).y"
                :x2="iso(zone.x, zone.y + zone.h, zone.heightPx).x"
                :y2="iso(zone.x, zone.y + zone.h, zone.heightPx).y"
                stroke="var(--ems-border-strong)"
                stroke-width="0.9"
                opacity="0.65"
              />
              <line
                :x1="iso(zone.x + zone.w, zone.y + zone.h, 0).x"
                :y1="iso(zone.x + zone.w, zone.y + zone.h, 0).y"
                :x2="iso(zone.x + zone.w, zone.y + zone.h, zone.heightPx).x"
                :y2="iso(zone.x + zone.w, zone.y + zone.h, zone.heightPx).y"
                stroke="var(--ems-border-strong)"
                stroke-width="0.9"
                opacity="0.55"
              />

              <!-- 分区标注 -->
              <g v-if="showLabels">
                <g
                  :transform="`translate(${iso(zone.x + zone.w / 2, zone.y + zone.h, 0).x}, ${iso(zone.x + zone.w / 2, zone.y + zone.h, 0).y + 15})`"
                >
                  <rect
                    x="-76"
                    y="-11"
                    width="152"
                    height="22"
                    rx="4"
                    class="zone-label-bg"
                    :stroke="selectedZoneId === zone.id ? 'var(--ems-primary)' : 'var(--ems-border)'"
                    stroke-width="1"
                  />
                  <text
                    x="0"
                    y="4"
                    text-anchor="middle"
                    class="text-[11px] font-medium fill-[var(--ems-text-primary)]"
                  >
                    {{ zone.name }} ({{ getZoneOnCount(zone.id) }}/{{ getZoneLamps(zone.id).length }})
                  </text>
                </g>
              </g>
            </g>

            <!-- 2.5D 灯具点位层（位于建筑上方，保证点击无遮挡） -->
            <g
              v-for="lamp in lamps"
              :key="lamp.id"
              class="cursor-pointer"
              @click.stop="emit('select-lamp', lamp.id)"
              @mouseenter="handleLampEnter($event, lamp)"
              @mousemove="handleLampMove($event)"
              @mouseleave="hoveredLamp = null"
            >
              <!-- 垂直投射定位虚线 -->
              <line
                :x1="iso(lamp.x, lamp.y, getLampZ(lamp)).x"
                :y1="iso(lamp.x, lamp.y, getLampZ(lamp)).y"
                :x2="iso(lamp.x, lamp.y, 0).x"
                :y2="iso(lamp.x, lamp.y, 0).y"
                :stroke="lamp.isOn ? '#F59E0B' : 'var(--ems-border-strong)'"
                stroke-width="0.9"
                stroke-dasharray="2 2"
                :opacity="lamp.isOn ? 0.5 : 0.35"
              />

              <!-- 定位闪烁波纹 -->
              <circle
                v-if="identifyingLampId === lamp.id"
                :cx="iso(lamp.x, lamp.y, getLampZ(lamp)).x"
                :cy="iso(lamp.x, lamp.y, getLampZ(lamp)).y"
                r="18"
                fill="none"
                stroke="#2563EB"
                stroke-width="2"
                class="lamp-identify-ring"
              />

              <!-- 故障告警脉冲环 -->
              <circle
                v-if="isLampFault(lamp)"
                :cx="iso(lamp.x, lamp.y, getLampZ(lamp)).x"
                :cy="iso(lamp.x, lamp.y, getLampZ(lamp)).y"
                r="15"
                fill="url(#lampFaultGlow)"
                class="lamp-fault-pulse"
              />

              <!-- 选中高亮圈 -->
              <circle
                v-if="selectedLampId === lamp.id"
                :cx="iso(lamp.x, lamp.y, getLampZ(lamp)).x"
                :cy="iso(lamp.x, lamp.y, getLampZ(lamp)).y"
                r="12"
                fill="none"
                stroke="var(--ems-primary)"
                stroke-width="2"
              />

              <!-- 灯具外环 -->
              <circle
                :cx="iso(lamp.x, lamp.y, getLampZ(lamp)).x"
                :cy="iso(lamp.x, lamp.y, getLampZ(lamp)).y"
                r="7.5"
                :fill="getLampOuterFill(lamp)"
                :stroke="getLampStroke(lamp)"
                stroke-width="1.5"
              />
              <!-- 灯具发光核心 -->
              <circle
                :cx="iso(lamp.x, lamp.y, getLampZ(lamp)).x"
                :cy="iso(lamp.x, lamp.y, getLampZ(lamp)).y"
                r="3.4"
                :fill="getLampCoreFill(lamp)"
              />
            </g>
          </template>

          <!-- ==================== 2D CAD 平面图 ==================== -->
          <template v-else>
            <!-- 厂区外边界 -->
            <rect
              x="28"
              y="32"
              width="944"
              height="496"
              rx="6"
              class="factory-ground"
              stroke-width="1.2"
            />

            <!-- 分区矩形 -->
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

              <!-- 通道标线 -->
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

              <!-- 2D 分区角标 -->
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

            <!-- 2D 照度热力层 -->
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

            <!-- 2D 灯具点位 -->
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
                stroke="#2563EB"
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
              <circle
                :cx="lamp.x"
                :cy="lamp.y"
                r="3.5"
                :fill="getLampCoreFill(lamp)"
              />
              <text
                :x="lamp.x"
                :y="lamp.y + 19"
                text-anchor="middle"
                class="text-[10px] fill-[var(--ems-text-secondary)] tnum pointer-events-none"
              >
                {{ lamp.code.split('-').pop() }}
              </text>
            </g>
          </template>
        </g>
      </svg>

      <!-- 左下角视图信息与指北针 -->
      <div
        class="absolute left-3 bottom-3 px-2.5 py-1.5 rounded-[6px] border border-[var(--ems-border)] bg-[var(--ems-surface)]/95 text-[11.5px] text-[var(--ems-text-secondary)] flex items-center gap-2.5"
      >
        <span class="font-medium text-[var(--ems-text-primary)]">{{ factoryName }}</span>
        <span class="text-[var(--ems-border-strong)]">|</span>
        <span class="tnum">{{ Math.round(zoom * 100) }}%</span>
        <span class="text-[var(--ems-border-strong)]">|</span>
        <span>点击灯具单灯控制，点击车间区域筛选分区</span>
      </div>

      <!-- 右下角缩放工具组 -->
      <div
        class="absolute right-3 bottom-3 inline-flex items-center rounded-[6px] border border-[var(--ems-border)] bg-[var(--ems-surface)]/95 overflow-hidden"
      >
        <button
          type="button"
          class="w-7 h-7 flex items-center justify-center text-[var(--ems-text-secondary)] hover:bg-[var(--ems-surface-muted)] hover:text-[var(--ems-text-primary)]"
          title="放大"
          @click="zoomBy(0.15)"
        >
          <ZoomIn :size="14" :stroke-width="1.5" />
        </button>
        <button
          type="button"
          class="w-7 h-7 flex items-center justify-center border-x border-[var(--ems-border)] text-[var(--ems-text-secondary)] hover:bg-[var(--ems-surface-muted)] hover:text-[var(--ems-text-primary)]"
          title="缩小"
          @click="zoomBy(-0.15)"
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
        class="pointer-events-none absolute z-20 w-[228px] rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] px-3 py-2.5 text-[12px]"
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
          class="mt-2 pt-1.5 border-t border-[var(--ems-border-subtle)] text-[11px] text-[#B91C1C]"
        >
          {{ hoveredLamp.faultMessage }}
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { Box, LayoutGrid, RotateCcw, Sun, Tag, ZoomIn, ZoomOut } from 'lucide-vue-next'
import StatusBadge from '@/components/StatusBadge.vue'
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
}>()

const stageRef = ref<HTMLElement | null>(null)
const viewMode = ref<'isometric' | 'plan'>('isometric')
const showHeatmap = ref(true)
const showLabels = ref(true)

const zoom = ref(1)
const pan = reactive({ x: 0, y: 0 })
const dragging = ref(false)
const dragStart = reactive({ x: 0, y: 0, panX: 0, panY: 0 })

const hoveredLamp = ref<LightingLamp | null>(null)
const tooltipPos = reactive({ x: 16, y: 16 })

/** 2.5D 画家算法排序：按 (x + y) 从后往前渲染建筑 */
const sortedZones = computed(() =>
  [...props.zones].sort((a, b) => a.x + a.y - (b.x + b.y))
)

/** 标准化厂区坐标 (0..1000, 0..560, z) -> 2.5D 轴测投影坐标 */
function iso(x: number, y: number, z = 0): { x: number; y: number } {
  const cx = x - 500
  const cy = y - 280
  return {
    x: Number((500 + (cx - cy) * 0.56).toFixed(1)),
    y: Number((308 + (cx + cy) * 0.3 - z).toFixed(1))
  }
}

function isoRectPoints(x: number, y: number, w: number, h: number, z = 0): string {
  const p1 = iso(x, y, z)
  const p2 = iso(x + w, y, z)
  const p3 = iso(x + w, y + h, z)
  const p4 = iso(x, y + h, z)
  return `${p1.x},${p1.y} ${p2.x},${p2.y} ${p3.x},${p3.y} ${p4.x},${p4.y}`
}

function isoWallPoints(x1: number, y1: number, x2: number, y2: number, h: number): string {
  const b1 = iso(x1, y1, 0)
  const b2 = iso(x2, y2, 0)
  const t2 = iso(x2, y2, h)
  const t1 = iso(x1, y1, h)
  return `${b1.x},${b1.y} ${b2.x},${b2.y} ${t2.x},${t2.y} ${t1.x},${t1.y}`
}

function getZoneLamps(zoneId: string): LightingLamp[] {
  return props.lamps.filter((l) => l.zoneId === zoneId)
}

function getZoneOnCount(zoneId: string): number {
  return props.lamps.filter((l) => l.zoneId === zoneId && l.isOn).length
}

function getLampZ(lamp: LightingLamp): number {
  const zone = props.zones.find((z) => z.id === lamp.zoneId)
  if (!zone) return 38
  return zone.category === 'outdoor' ? 28 : Math.round(zone.heightPx * 0.85)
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

function isLampFault(lamp: LightingLamp): boolean {
  return !lamp.online || Boolean(lamp.faultMessage)
}

function getLampOuterFill(lamp: LightingLamp): string {
  if (isLampFault(lamp)) return '#FEF2F2'
  if (lamp.isOn) return '#FFFBEB'
  return '#F1F5F9'
}

function getLampStroke(lamp: LightingLamp): string {
  if (isLampFault(lamp)) return '#DC2626'
  if (lamp.isOn) return '#D97706'
  return '#94A3B8'
}

function getLampCoreFill(lamp: LightingLamp): string {
  if (isLampFault(lamp)) return '#DC2626'
  if (lamp.isOn) return '#F59E0B'
  return '#94A3B8'
}

function zoomBy(delta: number) {
  zoom.value = Number(Math.min(1.85, Math.max(0.65, zoom.value + delta)).toFixed(2))
}

function resetView() {
  zoom.value = 1
  pan.x = 0
  pan.y = 0
}

function handleWheel(e: WheelEvent) {
  zoomBy(e.deltaY < 0 ? 0.1 : -0.1)
}

function handlePointerDown(e: PointerEvent) {
  if ((e.target as HTMLElement)?.closest('button')) return
  dragging.value = true
  dragStart.x = e.clientX
  dragStart.y = e.clientY
  dragStart.panX = pan.x
  dragStart.panY = pan.y
}

function handlePointerMove(e: PointerEvent) {
  if (!dragging.value) return
  pan.x = dragStart.panX + (e.clientX - dragStart.x)
  pan.y = dragStart.panY + (e.clientY - dragStart.y)
}

function handlePointerUp() {
  dragging.value = false
}

function handlePointerLeave() {
  dragging.value = false
  hoveredLamp.value = null
}

function updateTooltipPosition(e: MouseEvent) {
  const container = stageRef.value
  if (!container) return
  const rect = container.getBoundingClientRect()
  const localX = e.clientX - rect.left
  const localY = e.clientY - rect.top - 42 // offset toolbar height
  const maxX = Math.max(12, rect.width - 244)
  const maxY = Math.max(12, 480 - 150)
  tooltipPos.x = Math.min(maxX, Math.max(12, localX + 14))
  tooltipPos.y = Math.min(maxY, Math.max(12, localY - 12))
}

function handleLampEnter(e: MouseEvent, lamp: LightingLamp) {
  hoveredLamp.value = lamp
  updateTooltipPosition(e)
}

function handleLampMove(e: MouseEvent) {
  if (hoveredLamp.value) updateTooltipPosition(e)
}
</script>

<style scoped>
.factory-stage-bg {
  background-color: var(--ems-surface-subtle);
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

.zone-wall-back {
  fill: var(--ems-surface-muted);
  fill-opacity: 0.55;
  stroke: var(--ems-border-strong);
}

.zone-wall-side {
  fill: var(--ems-border);
  fill-opacity: 0.35;
  stroke: var(--ems-border-strong);
}

.zone-label-bg {
  fill: var(--ems-surface);
  fill-opacity: 0.94;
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
</style>
