<template>
  <div class="space-y-4">
    <!-- 顶部标题栏 -->
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-1.5">
        <h1 class="ems-page-title">计量关联</h1>
        <el-tooltip
          content="将同一套物理表计按「区域树」与「部门树」独立映射，支持正负号加减、分摊比例及子节点汇总模式，直接驱动能耗统计、同比、环比与横向对比"
          placement="right"
        >
          <CircleHelp
            :size="14"
            :stroke-width="1.5"
            class="text-[var(--ems-text-muted)] cursor-help"
          />
        </el-tooltip>
      </div>

      <div class="flex items-center gap-2">
        <el-button
          v-permission="'energy:binding:validate'"
          :loading="checking"
          @click="handleHealthCheck"
        >
          <span>关联体检</span>
          <span
            v-if="checkIssues.length > 0"
            class="ml-1.5 inline-flex items-center justify-center min-w-[18px] h-[18px] px-1 rounded-full text-[11px] font-semibold bg-[#FEF2F2] text-[#DC2626] border border-[#FECACA] tnum"
          >
            {{ checkIssues.length }}
          </span>
        </el-button>
      </div>
    </div>

    <!-- 统一筛选控制栏 -->
    <section
      class="rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3"
    >
      <div class="flex flex-wrap items-center gap-3">
        <!-- 维度视角切换 -->
        <div
          class="inline-flex items-center p-0.5 rounded-[6px] bg-[var(--ems-surface-muted)] border border-[var(--ems-border-subtle)]"
        >
          <button
            type="button"
            class="h-7 px-3 rounded-[5px] text-[12.5px] font-medium transition-all"
            :class="
              treeMode === 'area'
                ? 'bg-[var(--ems-surface)] text-[var(--ems-text-primary)] shadow-[0_1px_2px_rgba(15,23,42,0.06)]'
                : 'text-[var(--ems-text-secondary)] hover:text-[var(--ems-text-primary)]'
            "
            @click="switchTreeMode('area')"
          >
            按区域关联
          </button>
          <button
            type="button"
            class="h-7 px-3 rounded-[5px] text-[12.5px] font-medium transition-all"
            :class="
              treeMode === 'department'
                ? 'bg-[var(--ems-surface)] text-[var(--ems-text-primary)] shadow-[0_1px_2px_rgba(15,23,42,0.06)]'
                : 'text-[var(--ems-text-secondary)] hover:text-[var(--ems-text-primary)]'
            "
            @click="switchTreeMode('department')"
          >
            按部门关联
          </button>
        </div>

        <!-- 介质切换 -->
        <div
          class="inline-flex items-center p-0.5 rounded-[6px] bg-[var(--ems-surface-muted)] border border-[var(--ems-border-subtle)]"
        >
          <button
            v-for="m in ANALYSIS_MEDIUM_OPTIONS"
            :key="m.value"
            type="button"
            class="h-7 px-3 rounded-[5px] text-[12.5px] font-medium transition-all"
            :class="
              medium === m.value
                ? 'bg-[var(--ems-surface)] text-[var(--ems-primary)] shadow-[0_1px_2px_rgba(15,23,42,0.06)]'
                : 'text-[var(--ems-text-secondary)] hover:text-[var(--ems-text-primary)]'
            "
            @click="switchMedium(m.value)"
          >
            {{ m.label }}
          </button>
        </div>
      </div>

      <div class="flex items-center gap-2">
        <el-select
          v-model="selectedFactoryId"
          placeholder="选择工厂"
          class="!w-48"
          @change="handleFactoryChange"
        >
          <el-option
            v-for="fac in plantOptions"
            :key="fac.id"
            :label="fac.name"
            :value="fac.id"
          />
        </el-select>
      </div>
    </section>

    <!-- 主工作区：左侧统计对象树 + 右侧口径编辑器 -->
    <div class="grid grid-cols-1 lg:grid-cols-[290px_minmax(0,1fr)] gap-4 items-start">
      <!-- 左侧树 -->
      <aside class="rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] overflow-hidden">
        <div class="px-4 py-3 border-b border-[var(--ems-border)] flex items-center justify-between gap-2">
          <span class="ems-card-title">
            {{ treeMode === 'area' ? '空间区域树' : '行政部门树' }}
          </span>
          <span class="text-[12px] text-[var(--ems-text-muted)] tnum">
            已配 {{ configuredLeafCount }}/{{ totalTreeNodeCount }}
          </span>
        </div>

        <div class="p-3">
          <el-input
            v-model="treeKeyword"
            :placeholder="treeMode === 'area' ? '搜索区域节点' : '搜索部门/车间'"
            clearable
            size="small"
            class="mb-2.5"
          >
            <template #prefix>
              <Search :size="13" :stroke-width="1.5" class="text-[var(--ems-text-muted)]" />
            </template>
          </el-input>

          <div class="max-h-[calc(100vh-295px)] overflow-y-auto pr-0.5">
            <el-tree
              ref="nodeTreeRef"
              :data="targetTree"
              node-key="id"
              default-expand-all
              highlight-current
              :expand-on-click-node="false"
              :filter-node-method="filterNode"
              :props="{ label: 'label', children: 'children' }"
              @node-click="handleSelectNode"
            >
              <template #default="{ data }">
                <div class="flex items-center justify-between w-full pr-1.5 min-w-0 gap-2">
                  <span class="text-[13px] text-[var(--ems-text-regular)] truncate" :title="data.label">
                    {{ data.label }}
                  </span>
                  <span
                    class="text-[11px] shrink-0 tnum"
                    :class="getNodeTagClass(data.id, data.hasChildren)"
                  >
                    {{ getNodeTagText(data.id, data.hasChildren) }}
                  </span>
                </div>
              </template>
            </el-tree>
          </div>
        </div>
      </aside>

      <!-- 右侧口径配置区 -->
      <section class="rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] overflow-hidden min-w-0">
        <div
          v-if="!selectedNode"
          class="py-16 text-center text-[13px] text-[var(--ems-text-muted)]"
        >
          请在左侧选择需要配置统计口径的节点
        </div>

        <template v-else>
          <!-- 节点头 -->
          <div class="px-5 py-3.5 border-b border-[var(--ems-border)] flex flex-wrap items-center justify-between gap-3">
            <div class="flex items-center gap-2 min-w-0">
              <h2 class="text-[15px] font-medium text-[var(--ems-text-primary)] truncate">
                {{ selectedNode.label }}
              </h2>
              <span class="text-[12px] text-[var(--ems-text-muted)]">
                {{ ANALYSIS_MEDIUM_MAP[medium].label }} ({{ ANALYSIS_MEDIUM_MAP[medium].unit }})
              </span>
            </div>

            <div class="flex items-center gap-2">
              <el-button
                v-permission="'energy:binding:edit'"
                type="primary"
                size="small"
                :loading="saving"
                @click="openMeterPicker"
              >
                关联表计
              </el-button>
            </div>
          </div>

          <div class="p-5 space-y-4">
            <!-- 关联表计状态说明 -->
            <div class="flex items-center justify-between gap-2">
              <div class="text-[13px] font-medium text-[var(--ems-text-primary)]">
                关联表计清单
                <span class="ml-1.5 text-[12px] font-normal text-[var(--ems-text-muted)]">
                  （{{
                    draft.items.length
                      ? `已绑定 ${draft.items.length} 块，按实测累加`
                      : selectedNode.hasChildren
                        ? '未单独绑表，自动汇总下级子节点'
                        : '尚未绑定表计'
                  }}）
                </span>
              </div>
            </div>

            <el-table
              :data="draftRows"
              class="ems-datatable w-full border border-[var(--ems-border)] rounded-[6px] overflow-hidden"
              :empty-text="
                selectedNode.hasChildren
                  ? '当前节点未单独绑表，系统将自动累加下级子节点用量'
                  : '尚未绑定表计，请从上方下拉框选择表计添加'
              "
            >
              <el-table-column label="表计编号" width="136">
                <template #default="{ row }">
                  <span class="font-mono text-[13px] text-[var(--ems-text-secondary)] tnum">
                    {{ row.meter?.code || row.meterId }}
                  </span>
                </template>
              </el-table-column>

              <el-table-column label="表计名称" min-width="200" show-overflow-tooltip>
                <template #default="{ row }">
                  <span class="text-[13.5px] font-medium text-[var(--ems-text-primary)]">
                    {{ row.meter?.name || '未知表计' }}
                  </span>
                </template>
              </el-table-column>

              <el-table-column label="计量层级" width="108">
                <template #default="{ row }">
                  <span class="text-[13px] text-[var(--ems-text-secondary)] whitespace-nowrap">
                    {{ row.meter ? METER_TIER_MAP[row.meter.tier as MeterTier].label : '—' }}
                  </span>
                </template>
              </el-table-column>

              <el-table-column label="采集方式" width="100">
                <template #default="{ row }">
                  <span class="text-[13px] text-[var(--ems-text-secondary)] whitespace-nowrap">
                    {{ row.meter ? (row.meter.collectMode === 'auto' ? '自动远传' : '人工抄表') : '—' }}
                  </span>
                </template>
              </el-table-column>

              <el-table-column label="操作" width="82" align="left">
                <template #default="{ $index }">
                  <el-button
                    v-permission="'energy:binding:edit'"
                    link
                    type="danger"
                    size="small"
                    @click="removeMeterRow($index)"
                  >
                    移除
                  </el-button>
                </template>
              </el-table-column>
            </el-table>
          </div>
        </template>
      </section>
    </div>

    <!-- 弹窗多选：关联表计 -->
    <el-dialog
      v-model="pickerVisible"
      title="选择关联表计"
      width="740px"
      destroy-on-close
      class="ems-dialog"
    >
      <div class="space-y-3">
        <div class="flex flex-wrap items-center gap-2.5">
          <el-input
            v-model="pickerKeyword"
            placeholder="搜索表计名称或编号"
            clearable
            class="!w-60"
          >
            <template #prefix>
              <Search :size="14" :stroke-width="1.5" class="text-[var(--ems-text-muted)]" />
            </template>
          </el-input>

          <el-select
            v-model="pickerTier"
            placeholder="计量层级"
            clearable
            class="!w-32"
          >
            <el-option :value="1" label="一级总表" />
            <el-option :value="2" label="二级次级表" />
            <el-option :value="3" label="三级末端表" />
          </el-select>

          <span class="ml-auto text-[12px] text-[var(--ems-text-muted)] tnum">
            当前厂区可用 {{ activeFactoryMeters.length }} 块
          </span>
        </div>

        <el-table
          ref="pickerTableRef"
          :data="filteredPickerMeters"
          row-key="id"
          max-height="360px"
          class="ems-datatable w-full border border-[var(--ems-border)] rounded-[6px] overflow-hidden"
          empty-text="暂无符合条件的表计"
          @selection-change="handlePickerSelectionChange"
        >
          <el-table-column type="selection" width="44" :reserve-selection="true" />

          <el-table-column prop="code" label="表计编号" width="122">
            <template #default="{ row }">
              <span class="font-mono text-[13px] text-[var(--ems-text-secondary)] tnum">
                {{ row.code }}
              </span>
            </template>
          </el-table-column>

          <el-table-column prop="name" label="表计名称" min-width="170" show-overflow-tooltip>
            <template #default="{ row }">
              <span class="text-[13.5px] font-medium text-[var(--ems-text-primary)]">
                {{ row.name }}
              </span>
            </template>
          </el-table-column>

          <el-table-column label="层级" width="96">
            <template #default="{ row }">
              <span class="text-[13px] text-[var(--ems-text-secondary)] whitespace-nowrap">
                {{ METER_TIER_MAP[row.tier as MeterTier].label }}
              </span>
            </template>
          </el-table-column>

          <el-table-column label="安装区域" min-width="130" show-overflow-tooltip>
            <template #default="{ row }">
              <span class="text-[12.5px] text-[var(--ems-text-secondary)]">
                {{ row.areaId ? areaNameMap.get(row.areaId) || '—' : '—' }}
              </span>
            </template>
          </el-table-column>

          <el-table-column label="本维度占用" min-width="126" show-overflow-tooltip>
            <template #default="{ row }">
              <span
                v-if="otherNodeOccupiedMap.get(row.id)"
                class="text-[12px] text-[#D97706]"
              >
                已绑：{{ otherNodeOccupiedMap.get(row.id) }}
              </span>
              <span v-else class="text-[12px] text-[var(--ems-text-muted)]">未占用</span>
            </template>
          </el-table-column>
        </el-table>
      </div>

      <template #footer>
        <div class="flex items-center justify-between w-full">
          <span class="text-[12.5px] text-[var(--ems-text-secondary)] tnum">
            已选 <strong class="text-[var(--ems-text-primary)]">{{ pickerSelectedIds.length }}</strong> 块表计
          </span>
          <div class="flex items-center gap-2">
            <el-button @click="pickerVisible = false">取消</el-button>
            <el-button type="primary" @click="confirmMeterPicker">确定</el-button>
          </div>
        </div>
      </template>
    </el-dialog>

    <!-- 计量关联体检抽屉 -->
    <Drawer
      v-model="checkDrawerVisible"
      title="计量关联体检"
      size="480px"
      :show-footer="false"
    >
      <div class="space-y-4">
        <div class="text-[12.5px] text-[var(--ems-text-secondary)]">
          检查范围：{{ currentFactoryName }} · {{ treeMode === 'area' ? '按区域关联' : '按部门关联' }} ·
          {{ ANALYSIS_MEDIUM_MAP[medium].label }}
        </div>

        <div
          v-if="!checkIssues.length"
          class="space-y-3"
        >
          <div class="rounded-[8px] border border-[#A7F3D0] bg-[#ECFDF5]/60 p-3.5 text-[13px] text-[#047857] font-medium">
            体检通过，未发现漏配、孤儿表或重复绑定风险。
          </div>

          <div class="rounded-[8px] border border-[var(--ems-border)] divide-y divide-[var(--ems-border-subtle)] bg-[var(--ems-surface)]">
            <div class="px-3.5 py-2.5 flex items-center justify-between text-[13px]">
              <span class="text-[var(--ems-text-primary)]">末级节点表计覆盖校验</span>
              <StatusBadge type="success" text="通过" dot />
            </div>
            <div class="px-3.5 py-2.5 flex items-center justify-between text-[13px]">
              <span class="text-[var(--ems-text-primary)]">厂区未关联孤儿表排查</span>
              <StatusBadge type="success" text="通过" dot />
            </div>
            <div class="px-3.5 py-2.5 flex items-center justify-between text-[13px]">
              <span class="text-[var(--ems-text-primary)]">同级节点重复计入校验</span>
              <StatusBadge type="success" text="通过" dot />
            </div>
          </div>
        </div>

        <div v-else class="space-y-2.5">
          <div
            v-for="item in checkIssues"
            :key="item.id"
            class="rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] p-3.5 space-y-1.5"
          >
            <div class="flex items-center justify-between gap-2">
              <span class="text-[13.5px] font-medium text-[var(--ems-text-primary)]">
                {{ item.targetName }}
              </span>
              <StatusBadge
                :type="item.severity === 'error' ? 'danger' : item.severity === 'warning' ? 'warning' : 'info'"
                :text="item.category"
              />
            </div>
            <div class="text-[12.5px] text-[var(--ems-text-secondary)] leading-relaxed">
              {{ item.message }}
            </div>
          </div>
        </div>
      </div>
    </Drawer>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue'
import { ElMessage, type ElTree } from 'element-plus'
import { CircleHelp, Search } from 'lucide-vue-next'
import type { StatisticsTreeMode } from '@/types/energy'
import type { Enterprise } from '@/types/system'
import {
  ANALYSIS_MEDIUM_MAP,
  ANALYSIS_MEDIUM_OPTIONS,
  METER_TIER_MAP,
  type AnalysisMedium,
  type AnalysisNodeBinding,
  type AreaNode,
  type BindingCalcMode,
  type MeterDevice,
  type MeterTier,
  type NodeMeterBindingItem,
  type TopologyCheckIssue
} from '@/types/energyConfig'
import { getAllEnterprises } from '@/api/enterprise'
import { getDepartmentTree } from '@/api/department'
import {
  getAllAreas,
  getAreaTree,
  getMeterList,
  getNodeBindings,
  runBindingHealthCheck,
  saveNodeBinding
} from '@/api/energyConfig'

interface TargetTreeNode {
  id: string
  label: string
  hasChildren: boolean
  childCount: number
  children?: TargetTreeNode[]
}

const treeMode = ref<StatisticsTreeMode>('area')
const medium = ref<AnalysisMedium>('electricity')
const enterprises = ref<Enterprise[]>([])
const selectedFactoryId = ref('')

const targetTree = ref<TargetTreeNode[]>([])
const factoryMeters = ref<MeterDevice[]>([])
const factoryAreas = ref<AreaNode[]>([])
const bindings = ref<AnalysisNodeBinding[]>([])

const treeKeyword = ref('')
const nodeTreeRef = ref<InstanceType<typeof ElTree>>()
const selectedNodeId = ref('')

const pickerVisible = ref(false)
const pickerKeyword = ref('')
const pickerTier = ref<MeterTier | ''>('')
const pickerSelectedIds = ref<string[]>([])
const pickerTableRef = ref<{
  clearSelection: () => void
  toggleRowSelection: (row: MeterDevice, selected?: boolean) => void
}>()
const saving = ref(false)
const checking = ref(false)
const checkDrawerVisible = ref(false)
const checkIssues = ref<TopologyCheckIssue[]>([])

const draft = reactive<{
  calcMode: BindingCalcMode
  items: NodeMeterBindingItem[]
}>({
  calcMode: 'BINDING',
  items: []
})

const plantOptions = computed(() =>
  enterprises.value.filter(
    (e) => (e.orgType === 'factory' || e.orgType === 'park') && e.status === 1
  )
)

const currentFactoryName = computed(
  () => plantOptions.value.find((f) => f.id === selectedFactoryId.value)?.name || ''
)

const bindingMap = computed(() => new Map(bindings.value.map((b) => [b.nodeId, b])))
const meterMap = computed(() => new Map(factoryMeters.value.map((m) => [m.id, m])))
const areaNameMap = computed(() => new Map(factoryAreas.value.map((a) => [a.id, a.name])))

const activeFactoryMeters = computed(() => factoryMeters.value.filter((m) => m.status === 1))

const filteredPickerMeters = computed(() => {
  const kw = pickerKeyword.value.trim().toLowerCase()
  return activeFactoryMeters.value.filter((m) => {
    if (pickerTier.value && m.tier !== pickerTier.value) return false
    if (kw && !m.name.toLowerCase().includes(kw) && !m.code.toLowerCase().includes(kw)) {
      return false
    }
    return true
  })
})

const otherNodeOccupiedMap = computed(() => {
  const nodeNameMap = new Map(flatNodes.value.map((n) => [n.id, n.label]))
  const map = new Map<string, string>()
  for (const b of bindings.value) {
    if (b.nodeId === selectedNodeId.value || b.calcMode !== 'BINDING') continue
    const label = nodeNameMap.get(b.nodeId) || b.nodeId
    for (const item of b.items) {
      if (!map.has(item.meterId)) map.set(item.meterId, label)
    }
  }
  return map
})

function flattenNodes(nodes: TargetTreeNode[]): TargetTreeNode[] {
  const res: TargetTreeNode[] = []
  for (const n of nodes) {
    res.push(n)
    if (n.children?.length) res.push(...flattenNodes(n.children))
  }
  return res
}

const flatNodes = computed(() => flattenNodes(targetTree.value))
const selectedNode = computed(
  () => flatNodes.value.find((n) => n.id === selectedNodeId.value) || null
)

const totalTreeNodeCount = computed(() => flatNodes.value.length)
const configuredLeafCount = computed(
  () =>
    flatNodes.value.filter((n) => {
      const b = bindingMap.value.get(n.id)
      if (!b) return n.hasChildren
      return b.calcMode === 'CHILDREN_SUM' || b.items.length > 0
    }).length
)

const draftRows = computed(() =>
  draft.items.map((item) => ({
    ...item,
    meter: meterMap.value.get(item.meterId)
  }))
)

function getNodeTagText(nodeId: string, hasChildren: boolean): string {
  const b = bindingMap.value.get(nodeId)
  if (!b) return hasChildren ? '子汇总' : '未配'
  if (b.calcMode === 'CHILDREN_SUM') return '子汇总'
  return b.items.length ? `${b.items.length}表` : '未配'
}

function getNodeTagClass(nodeId: string, hasChildren: boolean): string {
  const b = bindingMap.value.get(nodeId)
  if (!b) return hasChildren ? 'text-[var(--ems-text-muted)]' : 'text-[#D97706]'
  if (b.calcMode === 'CHILDREN_SUM') return 'text-[var(--ems-text-muted)]'
  return b.items.length ? 'text-[#059669] font-medium' : 'text-[#D97706]'
}

function filterNode(value: string, data: Record<string, unknown>) {
  if (!value.trim()) return true
  return String(data.label || '').toLowerCase().includes(value.trim().toLowerCase())
}

watch(treeKeyword, (v) => nodeTreeRef.value?.filter(v))

function mapRawTree(
  nodes: Array<{ id: string; name: string; status: number; children?: any[] }>
): TargetTreeNode[] {
  return nodes
    .filter((n) => n.status === 1)
    .map((n) => {
      const children = n.children?.length ? mapRawTree(n.children) : []
      return {
        id: n.id,
        label: n.name,
        hasChildren: children.length > 0,
        childCount: children.length,
        children: children.length ? children : undefined
      }
    })
}

function loadDraftForNode(node: TargetTreeNode | null) {
  if (!node) {
    draft.calcMode = 'BINDING'
    draft.items = []
    return
  }
  const existing = bindingMap.value.get(node.id)
  if (existing) {
    draft.calcMode = existing.calcMode
    draft.items = existing.items.map((i) => ({ ...i }))
  } else {
    draft.calcMode = node.hasChildren ? 'CHILDREN_SUM' : 'BINDING'
    draft.items = []
  }
}

async function reloadWorkspace() {
  if (!selectedFactoryId.value) return
  const [meters, areaList, nodeBindings, rawTree] = await Promise.all([
    getMeterList({ enterpriseId: selectedFactoryId.value, medium: medium.value }),
    getAllAreas(selectedFactoryId.value),
    getNodeBindings({
      treeMode: treeMode.value,
      medium: medium.value,
      enterpriseId: selectedFactoryId.value
    }),
    treeMode.value === 'area'
      ? getAreaTree({ enterpriseId: selectedFactoryId.value, status: 1 })
      : getDepartmentTree({ enterpriseId: selectedFactoryId.value, status: 1 })
  ])

  factoryMeters.value = meters
  factoryAreas.value = areaList
  bindings.value = nodeBindings

  const childTrees = mapRawTree(rawTree as any[])
  const facName = currentFactoryName.value || '当前厂区'
  targetTree.value = [
    {
      id: selectedFactoryId.value,
      label: facName,
      hasChildren: childTrees.length > 0,
      childCount: childTrees.length,
      children: childTrees.length ? childTrees : undefined
    }
  ]

  const all = flattenNodes(targetTree.value)
  if (!all.some((n) => n.id === selectedNodeId.value)) {
    // 默认选中第一个二级区域/车间，直观展示表计绑定
    selectedNodeId.value = childTrees[0]?.id || selectedFactoryId.value
  }

  await nextTick()
  nodeTreeRef.value?.setCurrentKey(selectedNodeId.value)
  loadDraftForNode(selectedNode.value)

  // 静默体检以更新顶部角标提示
  checkIssues.value = await runBindingHealthCheck({
    treeMode: treeMode.value,
    medium: medium.value,
    enterpriseId: selectedFactoryId.value
  })
}

async function handleFactoryChange() {
  await reloadWorkspace()
}

function switchTreeMode(mode: StatisticsTreeMode) {
  if (treeMode.value === mode) return
  treeMode.value = mode
  selectedNodeId.value = ''
  treeKeyword.value = ''
  reloadWorkspace()
}

function switchMedium(val: AnalysisMedium) {
  if (medium.value === val) return
  medium.value = val
  reloadWorkspace()
}

function handleSelectNode(node: TargetTreeNode) {
  if (node.id === selectedNodeId.value) return
  selectedNodeId.value = node.id
  loadDraftForNode(node)
}

async function openMeterPicker() {
  pickerKeyword.value = ''
  pickerTier.value = ''
  const selectedSet = new Set(draft.items.map((i) => i.meterId))
  pickerSelectedIds.value = [...selectedSet]
  pickerVisible.value = true
  await nextTick()
  pickerTableRef.value?.clearSelection()
  for (const m of activeFactoryMeters.value) {
    if (selectedSet.has(m.id)) {
      pickerTableRef.value?.toggleRowSelection(m, true)
    }
  }
}

function handlePickerSelectionChange(rows: MeterDevice[]) {
  pickerSelectedIds.value = rows.map((r) => r.id)
}

async function confirmMeterPicker() {
  draft.items = pickerSelectedIds.value.map((meterId) => ({
    meterId,
    sign: 1 as const,
    weightRatio: 1
  }))
  draft.calcMode =
    draft.items.length > 0
      ? 'BINDING'
      : selectedNode.value?.hasChildren
        ? 'CHILDREN_SUM'
        : 'BINDING'
  pickerVisible.value = false
  await persistCurrentNodeBinding('关联表计已更新并实时生效')
}

async function removeMeterRow(index: number) {
  draft.items.splice(index, 1)
  if (!draft.items.length && selectedNode.value?.hasChildren) {
    draft.calcMode = 'CHILDREN_SUM'
  }
  await persistCurrentNodeBinding('已移除表计并同步更新统计口径')
}

async function persistCurrentNodeBinding(successMsg: string) {
  if (!selectedNode.value || !selectedFactoryId.value) return
  saving.value = true
  try {
    const resolvedMode: BindingCalcMode =
      draft.items.length > 0
        ? 'BINDING'
        : selectedNode.value.hasChildren
          ? 'CHILDREN_SUM'
          : 'BINDING'
    await saveNodeBinding({
      treeMode: treeMode.value,
      enterpriseId: selectedFactoryId.value,
      nodeId: selectedNode.value.id,
      medium: medium.value,
      calcMode: resolvedMode,
      items: draft.items
    })
    bindings.value = await getNodeBindings({
      treeMode: treeMode.value,
      medium: medium.value,
      enterpriseId: selectedFactoryId.value
    })
    checkIssues.value = await runBindingHealthCheck({
      treeMode: treeMode.value,
      medium: medium.value,
      enterpriseId: selectedFactoryId.value
    })
    ElMessage.success(successMsg)
  } catch (err) {
    ElMessage.error(err instanceof Error ? err.message : '保存失败')
  } finally {
    saving.value = false
  }
}

async function handleHealthCheck() {
  checking.value = true
  try {
    checkIssues.value = await runBindingHealthCheck({
      treeMode: treeMode.value,
      medium: medium.value,
      enterpriseId: selectedFactoryId.value
    })
    checkDrawerVisible.value = true
  } finally {
    checking.value = false
  }
}

onMounted(async () => {
  enterprises.value = await getAllEnterprises()
  selectedFactoryId.value = plantOptions.value[0]?.id || ''
  await reloadWorkspace()
})
</script>
