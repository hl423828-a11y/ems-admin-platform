<template>
  <component
    :is="resolvedIcon"
    :size="size"
    :stroke-width="strokeWidth"
    class="shrink-0"
  />
</template>

<script setup lang="ts">
import { computed, type Component } from 'vue'
import {
  Activity,
  BarChart3,
  Bell,
  Building2,
  Cpu,
  Factory,
  FileText,
  Gauge,
  GitFork,
  KeyRound,
  Layers,
  LayoutDashboard,
  LayoutGrid,
  List,
  Lock,
  MapPin,
  Menu,
  Network,
  PieChart,
  Settings,
  Shield,
  Sliders,
  Sun,
  TrendingUp,
  Users,
  Wrench,
  Zap
} from 'lucide-vue-next'

const props = withDefaults(
  defineProps<{
    name?: string
    size?: number
    strokeWidth?: number
  }>(),
  {
    name: 'LayoutGrid',
    size: 16,
    strokeWidth: 1.5
  }
)

// 统一映射 Lucide 细线条图标（兼容历史 Element 图标名称）
const LUCIDE_ICON_MAP: Record<string, Component> = {
  LayoutDashboard,
  Building2,
  Factory,
  Network,
  KeyRound,
  Shield,
  Users,
  Settings,
  Zap,
  Sun,
  Gauge,
  GitFork,
  MapPin,
  Activity,
  TrendingUp,
  BarChart3,
  PieChart,
  Cpu,
  Bell,
  FileText,
  Layers,
  Lock,
  List,
  Menu,
  Sliders,
  Wrench,
  LayoutGrid,
  // 历史 seed 图标名无缝映射到 Lucide 1.5px 图标
  Odometer: LayoutDashboard,
  Setting: Settings,
  OfficeBuilding: Building2,
  Share: Network,
  Key: KeyRound,
  UserFilled: Shield,
  Lightning: Zap,
  Sunny: Sun,
  DataLine: Activity,
  TrendCharts: TrendingUp,
  Monitor: Gauge,
  Connection: Layers,
  Document: FileText,
  Tickets: List,
  Histogram: BarChart3,
  Operation: Sliders,
  Management: Users,
  Tools: Wrench
}

const resolvedIcon = computed<Component>(() => {
  if (!props.name) return LayoutGrid
  return LUCIDE_ICON_MAP[props.name] || LayoutGrid
})
</script>
