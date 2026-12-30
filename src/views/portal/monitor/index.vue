<template>
  <div class="flex flex-col lg:flex-row gap-4 items-start">
    <!-- 左侧区域与表计设备树（256px，支持收起、介质筛选与搜索） -->
    <aside
      v-show="!treeCollapsed"
      class="w-full lg:w-[256px] shrink-0 rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] flex flex-col overflow-hidden lg:sticky lg:top-0 lg:h-[calc(100vh-88px)]"
    >
      <div class="p-3 border-b border-[var(--ems-border)] space-y-2.5">
        <div
          class="grid grid-cols-4 p-0.5 rounded-[6px] bg-[var(--ems-surface-muted)] border border-[var(--ems-border-subtle)]"
        >
          <button
            v-for="m in mediumFilterOptions"
            :key="m.value"
            type="button"
            class="h-7 rounded-[5px] text-[12px] font-medium transition-all"
            :class="
              mediumFilter === m.value
                ? 'bg-[var(--ems-surface)] text-[var(--ems-text-primary)] shadow-[0_1px_2px_rgba(15,23,42,0.06)]'
                : 'text-[var(--ems-text-secondary)] hover:text-[var(--ems-text-primary)]'
            "
            @click="switchMediumFilter(m.value)"
          >
            {{ m.label }}
          </button>
        </div>

        <el-input
          v-model="treeKeyword"
          placeholder="搜索区域或表计"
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
          :current-node-key="selectedNodeKey"
          :filter-node-method="filterTreeNode"
          default-expand-all
          highlight-current
          :expand-on-click-node="false"
          @node-click="handleNodeClick"
        >
          <template #default="{ data: node }">
            <div class="flex items-center justify-between gap-1.5 w-full min-w-0 pr-1.5 text-[13px]">
              <div class="flex items-center gap-1.5 min-w-0">
                <Factory
                  v-if="node.nodeType === 'factory'"
                  :size="14"
                  :stroke-width="1.5"
                  class="text-[var(--ems-text-muted)] shrink-0"
                />
                <MapPin
                  v-else-if="node.nodeType === 'area'"
                  :size="13.5"
                  :stroke-width="1.5"
                  class="text-[var(--ems-text-muted)] shrink-0"
                />
                <Gauge
                  v-else
                  :size="13.5"
                  :stroke-width="1.5"
                  :class="
                    node.onlineStatus === 'offline'
                      ? 'text-[#DC2626] shrink-0'
                      : 'text-[var(--ems-primary)] shrink-0'
                  "
                />
                <span class="truncate" :title="node.label">{{ node.label }}</span>
              </div>
              <span
                v-if="node.nodeType === 'meter'"
                class="w-1.5 h-1.5 rounded-full shrink-0"
                :class="
                  node.onlineStatus === 'offline'
                    ? 'bg-[#DC2626]'
                    : node.onlineStatus === 'disabled'
                      ? 'bg-[#94A3B8]'
                      : 'bg-[#059669]'
                "
              />
            </div>
          </template>
        </el-tree>
      </el-scrollbar>
    </aside>

    <!-- 右侧点位监测主工作区 -->
    <div class="flex-1 min-w-0 w-full space-y-4">
      <!-- 顶部标题栏 -->
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex items-center gap-2 min-w-0">
          <button
            type="button"
            class="hidden lg:inline-flex h-7 w-7 items-center justify-center rounded-[6px] border border-[var(--ems-border)] bg-[var(--ems-surface)] text-[var(--ems-text-secondary)] hover:text-[var(--ems-text-primary)] transition-colors shrink-0"
            :title="treeCollapsed ? '展开左侧目录树' : '收起左侧目录树'"
            @click="treeCollapsed = !treeCollapsed"
          >
            <PanelLeftOpen v-if="treeCollapsed" :size="14" :stroke-width="1.6" />
            <PanelLeftClose v-else :size="14" :stroke-width="1.6" />
          </button>

          <h1 class="text-[20px] font-semibold tracking-tight text-[var(--ems-text-primary)] truncate">
            {{ selectedNodeLabel || '实时监控' }}
          </h1>

          <el-tooltip
            content="按区域或表计设备实时监测正向有功、反向有功、功率、功率因数、三相电压电流及水气工况点位"
            placement="right"
          >
            <HelpCircle
              :size="15"
              :stroke-width="1.5"
              class="text-[var(--ems-text-muted)] cursor-help shrink-0"
            />
          </el-tooltip>
        </div>

        <div class="flex items-center gap-2.5">
          <span class="text-[12px] text-[var(--ems-text-muted)] tnum">
            最近刷新：{{ lastRefreshedAt }}
          </span>
          <el-button :loading="loading" @click="handleRefresh">
            <RefreshCw :size="14" :stroke-width="1.6" class="mr-1.5" />
            刷新数据
          </el-button>
        </div>
      </div>

      <!-- 筛选与视图切换控制栏 -->
      <section
        class="rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3"
      >
        <div class="flex flex-wrap items-center gap-2.5">
          <div
            class="inline-flex items-center p-0.5 rounded-[6px] bg-[var(--ems-surface-muted)] border border-[var(--ems-border-subtle)]"
          >
            <button
              v-for="g in categoryOptions"
              :key="g.value"
              type="button"
              class="h-7 px-3 rounded-[5px] text-[12.5px] font-medium transition-all whitespace-nowrap"
              :class="
                categoryFilter === g.value
                  ? 'bg-[var(--ems-surface)] text-[var(--ems-text-primary)] shadow-[0_1px_2px_rgba(15,23,42,0.06)]'
                  : 'text-[var(--ems-text-secondary)] hover:text-[var(--ems-text-primary)]'
              "
              @click="categoryFilter = g.value"
            >
              {{ g.label }}
            </button>
          </div>

          <el-input
            v-model="pointKeyword"
            placeholder="搜索点位名称或编码"
            clearable
            class="!w-64"
          >
            <template #prefix>
              <Search :size="14" :stroke-width="1.5" class="text-[var(--ems-text-muted)]" />
            </template>
          </el-input>
        </div>

        <div class="flex items-center gap-2.5">
          <span class="text-[12px] text-[var(--ems-text-muted)] tnum">
            共 {{ bundles.length }} 块表计
          </span>
          <div
            class="inline-flex items-center p-0.5 rounded-[6px] bg-[var(--ems-surface-muted)] border border-[var(--ems-border-subtle)]"
          >
            <button
              type="button"
              class="h-7 px-2.5 rounded-[5px] text-[12px] font-medium transition-all"
              :class="
                viewMode === 'cards'
                  ? 'bg-[var(--ems-surface)] text-[var(--ems-text-primary)] shadow-[0_1px_2px_rgba(15,23,42,0.06)]'
                  : 'text-[var(--ems-text-secondary)] hover:text-[var(--ems-text-primary)]'
              "
              @click="viewMode = 'cards'"
            >
              卡片
            </button>
            <button
              type="button"
              class="h-7 px-2.5 rounded-[5px] text-[12px] font-medium transition-all"
              :class="
                viewMode === 'table'
                  ? 'bg-[var(--ems-surface)] text-[var(--ems-text-primary)] shadow-[0_1px_2px_rgba(15,23,42,0.06)]'
                  : 'text-[var(--ems-text-secondary)] hover:text-[var(--ems-text-primary)]'
              "
              @click="viewMode = 'table'"
            >
              列表
            </button>
          </div>
        </div>
      </section>

      <!-- 空态 -->
      <section
        v-if="!bundles.length"
        class="rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] py-16 text-center text-[13px] text-[var(--ems-text-muted)]"
      >
        当前节点下暂无可监测的表计设备
      </section>

      <!-- 按表计设备分块展示 -->
      <div v-else class="space-y-4">
        <section
          v-for="bundle in bundles"
          :key="bundle.meter.id"
          class="rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] overflow-hidden"
        >
          <!-- 设备头 -->
          <div
            class="px-5 py-3.5 border-b border-[var(--ems-border)] flex flex-wrap items-center justify-between gap-3"
          >
            <div class="flex flex-wrap items-center gap-2.5 min-w-0">
              <span
                class="w-2 h-2 rounded-full shrink-0"
                :class="
                  bundle.meter.onlineStatus === 'offline'
                    ? 'bg-[#DC2626]'
                    : bundle.meter.onlineStatus === 'disabled'
                      ? 'bg-[#94A3B8]'
                      : 'bg-[#059669]'
                "
              />
              <h2 class="text-[15px] font-semibold text-[var(--ems-text-primary)] truncate">
                {{ bundle.meter.name }}
              </h2>
              <span
                class="px-2 py-0.5 rounded-[4px] border border-[var(--ems-border)] bg-[var(--ems-surface-subtle)] font-mono text-[12px] text-[var(--ems-text-secondary)] tnum"
              >
                {{ bundle.meter.code }}
              </span>
              <span class="text-[12.5px] text-[var(--ems-text-muted)]">
                {{ bundle.areaName }} · {{ ANALYSIS_MEDIUM_MAP[bundle.meter.medium].label }} · 倍率 {{ bundle.meter.ratio }}
              </span>
            </div>

            <StatusBadge
              :type="METER_ONLINE_STATUS_MAP[bundle.meter.onlineStatus].badge"
              dot
              :text="METER_ONLINE_STATUS_MAP[bundle.meter.onlineStatus].label"
            />
          </div>

          <!-- 卡片分组视图（参考图布局 + 极简 B 端视觉） -->
          <div v-if="viewMode === 'cards'" class="p-5 space-y-5">
            <div
              v-if="!getGroupedPoints(bundle).length"
              class="py-8 text-center text-[13px] text-[var(--ems-text-muted)]"
            >
              未匹配到符合条件的监测点位
            </div>

            <div
              v-for="group in getGroupedPoints(bundle)"
              :key="group.categoryLabel"
              class="space-y-3"
            >
              <!-- 分组标题行 -->
              <div class="flex items-center gap-2.5">
                <span class="text-[13px] font-semibold text-[var(--ems-text-primary)]">
                  {{ group.categoryLabel }}
                </span>
                <span class="text-[11.5px] text-[var(--ems-text-muted)] tnum">
                  {{ group.items.length }}
                </span>
                <div class="flex-1 h-px bg-[var(--ems-border-subtle)]" />
              </div>

              <!-- 点位网格卡片 -->
              <div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-3">
                <div
                  v-for="pt in group.items"
                  :key="pt.key"
                  class="rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface-subtle)] hover:border-[var(--ems-border-strong)] transition-colors px-3.5 py-3 flex flex-col justify-between min-w-0"
                >
                  <div class="flex items-baseline justify-between gap-1.5 min-w-0">
                    <span
                      class="text-[12px] font-medium text-[var(--ems-text-secondary)] truncate"
                      :title="pt.name"
                    >
                      {{ pt.name }}
                    </span>
                    <span v-if="pt.unit" class="text-[11px] text-[var(--ems-text-muted)] shrink-0">
                      {{ pt.unit }}
                    </span>
                  </div>

                  <div class="mt-2 flex items-baseline gap-1 min-w-0">
                    <span
                      class="text-[20px] leading-6 font-semibold tracking-tight tnum truncate"
                      :class="
                        pt.status === 'offline'
                          ? 'text-[var(--ems-text-muted)]'
                          : pt.status === 'warning'
                            ? 'text-[#D97706]'
                            : 'text-[var(--ems-text-primary)]'
                      "
                      :title="`${pt.displayValue} ${pt.unit}`"
                    >
                      {{ pt.status === 'offline' && pt.value === 0 ? '—' : pt.displayValue }}
                    </span>
                  </div>

                  <div class="mt-2.5 flex items-center justify-between gap-1.5 text-[11px] text-[var(--ems-text-muted)] tnum">
                    <span class="font-mono truncate">{{ pt.tagCode }}</span>
                    <span class="shrink-0">{{ pt.updatedAt.slice(5) }}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- 列表视图 -->
          <el-table
            v-else
            :data="getFilteredPoints(bundle)"
            class="ems-datatable w-full"
            empty-text="未匹配到监测点位"
          >
            <el-table-column prop="name" label="点位名称" min-width="180" show-overflow-tooltip>
              <template #default="{ row }">
                <span class="text-[14px] font-medium text-[var(--ems-text-primary)]">
                  {{ row.name }}
                </span>
              </template>
            </el-table-column>

            <el-table-column prop="tagCode" label="点位标识" width="144">
              <template #default="{ row }">
                <span class="font-mono text-[13px] text-[var(--ems-text-secondary)] tnum">
                  {{ row.tagCode }}
                </span>
              </template>
            </el-table-column>

            <el-table-column prop="categoryLabel" label="点位分组" width="108" />

            <el-table-column label="当前实时值" width="176" align="right" class-name="ems-col-num">
              <template #default="{ row }">
                <span
                  class="text-[14px] font-semibold tnum"
                  :class="
                    row.status === 'offline'
                      ? 'text-[var(--ems-text-muted)]'
                      : row.status === 'warning'
                        ? 'text-[#D97706]'
                        : 'text-[var(--ems-text-primary)]'
                  "
                >
                  {{ row.status === 'offline' && row.value === 0 ? '—' : row.displayValue }}
                </span>
                <span v-if="row.unit" class="ml-1 text-[12px] text-[var(--ems-text-muted)]">
                  {{ row.unit }}
                </span>
              </template>
            </el-table-column>

            <el-table-column prop="updatedAt" label="更新时间" width="152">
              <template #default="{ row }">
                <span class="text-[13px] text-[var(--ems-text-secondary)] tnum">
                  {{ row.updatedAt }}
                </span>
              </template>
            </el-table-column>

            <el-table-column label="状态" width="90">
              <template #default="{ row }">
                <StatusBadge
                  :type="
                    row.status === 'offline'
                      ? 'danger'
                      : row.status === 'warning'
                        ? 'warning'
                        : 'success'
                  "
                  dot
                  :text="
                    row.status === 'offline'
                      ? '离线'
                      : row.status === 'warning'
                        ? '预警'
                        : '正常'
                  "
                />
              </template>
            </el-table-column>
          </el-table>
        </section>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { nextTick, onMounted, ref, watch } from 'vue'
import { ElMessage, type ElTree } from 'element-plus'
import {
  Factory,
  Gauge,
  HelpCircle,
  MapPin,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  Search
} from 'lucide-vue-next'
import {
  ANALYSIS_MEDIUM_MAP,
  METER_ONLINE_STATUS_MAP,
  type AnalysisMedium,
  type MeterTelemetryPoint,
  type MeterTelemetrySummary,
  type MonitorTreeNode,
  type TelemetryPointCategory
} from '@/types/energyConfig'
import { getMonitorMeterListTelemetry, getMonitorMeterTree } from '@/api/energyConfig'
import { formatNow } from '@/mock/db'
import { usePortalStore } from '@/stores/portal'

const portalStore = usePortalStore()

const treeRef = ref<InstanceType<typeof ElTree>>()
const treeCollapsed = ref(false)
const treeKeyword = ref('')
const mediumFilter = ref<AnalysisMedium | ''>('')
const treeData = ref<MonitorTreeNode[]>([])
const selectedNodeKey = ref('')
const selectedNodeLabel = ref('')
const selectedMeterIds = ref<string[]>([])

const loading = ref(false)
const refreshTick = ref(0)
const lastRefreshedAt = ref('2026-12-29 21:20')
const bundles = ref<MeterTelemetrySummary[]>([])

const viewMode = ref<'cards' | 'table'>('cards')
const categoryFilter = ref<'ALL' | TelemetryPointCategory>('ALL')
const pointKeyword = ref('')

const mediumFilterOptions: Array<{ label: string; value: AnalysisMedium | '' }> = [
  { label: '全部', value: '' },
  { label: '电力', value: 'electricity' },
  { label: '水', value: 'water' },
  { label: '燃气', value: 'gas' }
]

const categoryOptions: Array<{ label: string; value: 'ALL' | TelemetryPointCategory }> = [
  { label: '全部点位', value: 'ALL' },
  { label: '电能示数', value: 'energy' },
  { label: '功率', value: 'power' },
  { label: '功率因数', value: 'pf' },
  { label: '电压与电流', value: 'electrical' }
]

function getFilteredPoints(bundle: MeterTelemetrySummary): MeterTelemetryPoint[] {
  const kw = pointKeyword.value.trim().toLowerCase()
  return bundle.points.filter((p) => {
    if (
      bundle.meter.medium === 'electricity' &&
      categoryFilter.value !== 'ALL' &&
      p.category !== categoryFilter.value
    ) {
      return false
    }
    if (kw && !p.name.toLowerCase().includes(kw) && !p.tagCode.toLowerCase().includes(kw)) {
      return false
    }
    return true
  })
}

function getGroupedPoints(
  bundle: MeterTelemetrySummary
): Array<{ categoryLabel: string; items: MeterTelemetryPoint[] }> {
  const pts = getFilteredPoints(bundle)
  const map = new Map<string, MeterTelemetryPoint[]>()
  for (const p of pts) {
    const list = map.get(p.categoryLabel) || []
    list.push(p)
    map.set(p.categoryLabel, list)
  }
  return Array.from(map.entries()).map(([categoryLabel, items]) => ({ categoryLabel, items }))
}

function filterTreeNode(value: string, data: Record<string, unknown>) {
  if (!value.trim()) return true
  return String(data.label || '').toLowerCase().includes(value.trim().toLowerCase())
}

watch(treeKeyword, (val) => treeRef.value?.filter(val))

function collectMeterIds(node: MonitorTreeNode): string[] {
  if (node.nodeType === 'meter' && node.meterId) return [node.meterId]
  const res: string[] = []
  for (const c of node.children || []) {
    res.push(...collectMeterIds(c))
  }
  return res
}

function findNodeById(nodes: MonitorTreeNode[], id: string): MonitorTreeNode | null {
  for (const n of nodes) {
    if (n.id === id) return n
    if (n.children?.length) {
      const hit = findNodeById(n.children, id)
      if (hit) return hit
    }
  }
  return null
}

function pickDefaultNode(nodes: MonitorTreeNode[]): MonitorTreeNode | null {
  // 默认选中第一个二级区域节点（若无区域则选第一个工厂），直观展示该区域下的表计分组卡片
  for (const fac of nodes) {
    const firstArea = fac.children?.find((c) => c.nodeType === 'area')
    if (firstArea) return firstArea
    if (fac.children?.length) return fac
  }
  return nodes[0] || null
}

async function fetchTelemetry() {
  if (!selectedMeterIds.value.length) {
    bundles.value = []
    return
  }
  loading.value = true
  try {
    bundles.value = await getMonitorMeterListTelemetry(selectedMeterIds.value, refreshTick.value)
  } finally {
    loading.value = false
  }
}

async function loadTree() {
  treeData.value = await getMonitorMeterTree({
    factoryId: portalStore.selectedFactoryId,
    medium: mediumFilter.value
  })

  const currentNode = selectedNodeKey.value
    ? findNodeById(treeData.value, selectedNodeKey.value)
    : null
  const target = currentNode || pickDefaultNode(treeData.value)

  if (target) {
    selectedNodeKey.value = target.id
    selectedNodeLabel.value = target.label
    selectedMeterIds.value = collectMeterIds(target)
  } else {
    selectedNodeKey.value = ''
    selectedNodeLabel.value = '实时监控'
    selectedMeterIds.value = []
  }

  await nextTick()
  if (selectedNodeKey.value) {
    treeRef.value?.setCurrentKey(selectedNodeKey.value)
  }
  await fetchTelemetry()
}

function switchMediumFilter(val: AnalysisMedium | '') {
  if (mediumFilter.value === val) return
  mediumFilter.value = val
  loadTree()
}

function handleNodeClick(node: MonitorTreeNode) {
  selectedNodeKey.value = node.id
  selectedNodeLabel.value = node.label
  selectedMeterIds.value = collectMeterIds(node)
  fetchTelemetry()
}

async function handleRefresh() {
  refreshTick.value += 1
  await fetchTelemetry()
  lastRefreshedAt.value = formatNow()
  ElMessage.success('实时点位数据已刷新')
}

watch(() => portalStore.selectedFactoryId, loadTree)

onMounted(loadTree)
</script>
