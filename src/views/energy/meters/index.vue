<template>
  <div class="space-y-4">
    <!-- 顶部标题栏 -->
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-1.5">
        <h1 class="ems-page-title">表计管理</h1>
        <el-tooltip
          content="统一维护全集团电/水/气三级计量表计资产（GB 17167）、综合倍率及换表底数接续，为统计口径与能流拓扑提供唯一底层数据源"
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
          v-permission="'energy:meter:add'"
          type="primary"
          @click="openCreate"
        >
          新增表计
        </el-button>
      </div>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-[264px_minmax(0,1fr)] gap-4 items-start">
      <!-- 左侧：工厂树筛选 -->
      <div class="rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] overflow-hidden">
        <div
          class="px-4 py-3 border-b border-[var(--ems-border)] flex items-center justify-between gap-2"
        >
          <span class="ems-card-title">集团与工厂</span>
          <button
            type="button"
            class="text-[12px] text-[var(--ems-primary)] hover:underline"
            @click="selectAllFactories"
          >
            全部
          </button>
        </div>

        <div class="p-3">
          <el-input
            v-model="enterpriseFilter"
            placeholder="筛选工厂或园区"
            clearable
            size="small"
            class="mb-2.5"
          >
            <template #prefix>
              <Search :size="13" :stroke-width="1.5" class="text-[var(--ems-text-muted)]" />
            </template>
          </el-input>

          <div class="max-h-[calc(100vh-236px)] overflow-y-auto pr-0.5">
            <el-tree
              ref="entTreeRef"
              :data="enterpriseTree"
              node-key="id"
              default-expand-all
              highlight-current
              :expand-on-click-node="false"
              :filter-node-method="filterEnterpriseNode"
              :props="{ label: 'name', children: 'children' }"
              @node-click="handleEnterpriseNodeClick"
            >
              <template #default="{ data }">
                <div class="flex items-center justify-between w-full pr-1.5 min-w-0 gap-2">
                  <span
                    class="text-[13px] truncate"
                    :class="
                      data.status === 0
                        ? 'text-[var(--ems-text-muted)]'
                        : 'text-[var(--ems-text-regular)]'
                    "
                    :title="data.name"
                  >
                    {{ data.name }}
                  </span>
                  <span class="text-[11px] text-[var(--ems-text-muted)] shrink-0">
                    {{ ENTERPRISE_ORG_TYPE_MAP[data.orgType as EnterpriseOrgType].shortLabel }}
                  </span>
                </div>
              </template>
            </el-tree>
          </div>
        </div>
      </div>

      <!-- 右侧：计量表计列表 -->
      <div class="min-w-0">
        <DataTable
          :data="meters"
          :loading="loading"
          :show-pagination="true"
          :page-size="12"
          :page-sizes="[12, 20, 50]"
          :row-class-name="getRowClassName"
          max-height="calc(100vh - 260px)"
          total-unit="块表计"
          empty-text="当前筛选条件下暂无计量表计"
        >
          <template #toolbar>
            <FilterBar
              :bordered="false"
              :loading="loading"
              @search="fetchMeters"
              @reset="handleReset"
            >
              <el-input
                v-model="query.keyword"
                placeholder="搜索名称、编号或网关"
                clearable
                class="!w-64"
                @keyup.enter="fetchMeters"
                @clear="fetchMeters"
              >
                <template #prefix>
                  <Search :size="14" :stroke-width="1.5" class="text-[var(--ems-text-muted)]" />
                </template>
              </el-input>

              <el-select
                v-model="query.medium"
                placeholder="能源介质"
                clearable
                class="!w-32"
                @change="fetchMeters"
              >
                <el-option
                  v-for="m in ANALYSIS_MEDIUM_OPTIONS"
                  :key="m.value"
                  :label="m.label"
                  :value="m.value"
                />
              </el-select>

              <el-select
                v-model="query.tier"
                placeholder="计量层级"
                clearable
                class="!w-32"
                @change="fetchMeters"
              >
                <el-option :value="1" label="一级总表" />
                <el-option :value="2" label="二级次级表" />
                <el-option :value="3" label="三级末端表" />
              </el-select>

              <el-select
                v-model="query.onlineStatus"
                placeholder="通讯状态"
                clearable
                class="!w-32"
                @change="fetchMeters"
              >
                <el-option value="online" label="在线" />
                <el-option value="offline" label="离线" />
                <el-option value="disabled" label="停用" />
              </el-select>

              <template #extra>
                <div class="flex items-center gap-2">
                  <div
                    class="inline-flex items-center p-0.5 rounded-[5px] bg-[var(--ems-surface-muted)] border border-[var(--ems-border-subtle)] text-[12px]"
                  >
                    <button
                      type="button"
                      class="h-6 px-2 rounded-[4px] transition-colors tnum"
                      :class="
                        query.onlineStatus === ''
                          ? 'bg-[var(--ems-surface)] text-[var(--ems-text-primary)] font-medium'
                          : 'text-[var(--ems-text-secondary)] hover:text-[var(--ems-text-primary)]'
                      "
                      @click="quickFilterStatus('')"
                    >
                      全部 {{ statusCounts.all }}
                    </button>
                    <button
                      type="button"
                      class="h-6 px-2 rounded-[4px] transition-colors tnum"
                      :class="
                        query.onlineStatus === 'online'
                          ? 'bg-[var(--ems-surface)] text-[#059669] font-medium'
                          : 'text-[var(--ems-text-secondary)] hover:text-[var(--ems-text-primary)]'
                      "
                      @click="quickFilterStatus('online')"
                    >
                      在线 {{ statusCounts.online }}
                    </button>
                    <button
                      type="button"
                      class="h-6 px-2 rounded-[4px] transition-colors tnum"
                      :class="
                        query.onlineStatus === 'offline'
                          ? 'bg-[var(--ems-surface)] text-[#DC2626] font-medium'
                          : statusCounts.offline > 0
                            ? 'text-[#DC2626]'
                            : 'text-[var(--ems-text-secondary)]'
                      "
                      @click="quickFilterStatus('offline')"
                    >
                      离线 {{ statusCounts.offline }}
                    </button>
                  </div>
                  <span class="text-[var(--ems-text-regular)] font-medium">{{ currentFactoryLabel }}</span>
                </div>
              </template>
            </FilterBar>
          </template>

          <el-table-column prop="name" label="表计名称" min-width="180" align="left" show-overflow-tooltip>
            <template #default="{ row }">
              <span
                class="text-[14px] font-medium"
                :class="row.status === 0 ? 'text-[var(--ems-text-muted)]' : 'text-[var(--ems-text-primary)]'"
              >
                {{ row.name }}
              </span>
            </template>
          </el-table-column>

          <el-table-column prop="code" label="表计编号" width="124" align="left" show-overflow-tooltip>
            <template #default="{ row }">
              <span class="text-[13px] font-mono text-[var(--ems-text-secondary)] tnum">
                {{ row.code }}
              </span>
            </template>
          </el-table-column>

          <el-table-column label="介质" width="76" align="left">
            <template #default="{ row }">
              <span class="text-[13.5px] text-[var(--ems-text-regular)]">
                {{ ANALYSIS_MEDIUM_MAP[row.medium as AnalysisMedium].label }}
              </span>
            </template>
          </el-table-column>

          <el-table-column label="计量层级" width="96" align="left">
            <template #default="{ row }">
              <span class="text-[13.5px] text-[var(--ems-text-regular)]">
                {{ METER_TIER_MAP[row.tier as MeterTier].label }}
              </span>
            </template>
          </el-table-column>

          <el-table-column label="安装区域" min-width="140" align="left" show-overflow-tooltip>
            <template #default="{ row }">
              <span class="text-[13px] text-[var(--ems-text-secondary)]">
                {{ areaNameMap.get(row.areaId) || '—' }}
              </span>
            </template>
          </el-table-column>

          <el-table-column label="倍率" width="76" align="right" class-name="ems-col-num">
            <template #default="{ row }">
              <span class="text-[13.5px] text-[var(--ems-text-regular)] tnum">{{ row.ratio }}</span>
            </template>
          </el-table-column>

          <el-table-column label="采集点位 / IoT 映射" min-width="156" align="left" show-overflow-tooltip>
            <template #default="{ row }">
              <span
                v-if="row.collectMode === 'manual'"
                class="text-[12.5px] text-[var(--ems-text-muted)]"
              >
                人工抄表 · {{ MANUAL_READ_CYCLE_MAP[(row.manualReadCycle || 'monthly') as ManualReadCycle].label }}
              </span>
              <span
                v-else-if="row.iotPropertyKey"
                class="text-[12.5px] font-mono text-[var(--ems-text-secondary)] tnum"
              >
                {{ row.iotDeviceName || row.iotDeviceId }} · {{ row.iotPropertyKey }}
              </span>
              <span v-else class="text-[12.5px] text-[#D97706]">未绑定 IoT</span>
            </template>
          </el-table-column>

          <el-table-column label="最新示数" width="136" align="right" class-name="ems-col-num">
            <template #default="{ row }">
              <span class="text-[13.5px] text-[var(--ems-text-primary)] font-medium tnum">
                {{ row.latestReading.toLocaleString() }}
              </span>
              <span class="ml-1 text-[11.5px] text-[var(--ems-text-muted)]">
                {{ ANALYSIS_MEDIUM_MAP[row.medium as AnalysisMedium].unit }}
              </span>
            </template>
          </el-table-column>

          <el-table-column label="采集时间" width="142" align="left">
            <template #default="{ row }">
              <span class="text-[13px] text-[var(--ems-text-secondary)] tnum">
                {{ row.latestReadAt }}
              </span>
            </template>
          </el-table-column>

          <el-table-column label="状态" width="84" align="left">
            <template #default="{ row }">
              <StatusBadge
                :type="METER_ONLINE_STATUS_MAP[row.onlineStatus as MeterOnlineStatus].badge"
                dot
                :text="METER_ONLINE_STATUS_MAP[row.onlineStatus as MeterOnlineStatus].label"
              />
            </template>
          </el-table-column>

          <el-table-column
            label="操作"
            width="136"
            fixed="right"
            align="left"
            class-name="ems-col-action"
          >
            <template #default="{ row }">
              <div class="inline-flex items-center gap-1.5">
                <el-button
                  v-permission="'energy:meter:edit'"
                  link
                  type="primary"
                  size="small"
                  @click="openEdit(row)"
                >
                  编辑
                </el-button>

                <el-button
                  v-permission="'energy:meter:replace'"
                  link
                  type="primary"
                  size="small"
                  @click="openReplace(row)"
                >
                  换表
                </el-button>

                <el-dropdown
                  v-if="hasMoreActions"
                  trigger="click"
                  @command="(cmd: string) => handleMoreCommand(cmd, row)"
                >
                  <button type="button" class="ems-icon-btn" title="更多操作">
                    <MoreHorizontal :size="14" :stroke-width="1.5" />
                  </button>
                  <template #dropdown>
                    <el-dropdown-menu>
                      <el-dropdown-item
                        v-if="row.collectMode === 'auto' && row.iotDeviceId && authStore.hasPermission('energy:meter:edit')"
                        command="syncIot"
                      >
                        同步 IoT 读数
                      </el-dropdown-item>
                      <el-dropdown-item
                        v-if="authStore.hasPermission('energy:meter:edit')"
                        command="toggleStatus"
                      >
                        {{ row.status === 1 ? '停用' : '启用' }}
                      </el-dropdown-item>
                      <el-dropdown-item
                        v-if="authStore.hasPermission('energy:meter:delete')"
                        command="delete"
                        divided
                      >
                        <span class="text-[#DC2626]">删除</span>
                      </el-dropdown-item>
                    </el-dropdown-menu>
                  </template>
                </el-dropdown>
              </div>
            </template>
          </el-table-column>
        </DataTable>
      </div>
    </div>

    <MeterFormDrawer
      v-model="formDrawerVisible"
      :default-enterprise-id="selectedEnterpriseId"
      :enterprises="enterprises"
      :record="editingMeter"
      @saved="refreshAll"
    />

    <MeterReplaceDrawer
      v-model="replaceDrawerVisible"
      :meter="replacingMeter"
      @saved="fetchMeters"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox, type ElTree } from 'element-plus'
import { CircleHelp, MoreHorizontal, Search } from 'lucide-vue-next'
import {
  ENTERPRISE_ORG_TYPE_MAP,
  type Enterprise,
  type EnterpriseOrgType,
  type EnterpriseTreeNode,
  type Status
} from '@/types/system'
import {
  ANALYSIS_MEDIUM_MAP,
  ANALYSIS_MEDIUM_OPTIONS,
  MANUAL_READ_CYCLE_MAP,
  METER_ONLINE_STATUS_MAP,
  METER_TIER_MAP,
  type AnalysisMedium,
  type AreaNode,
  type ManualReadCycle,
  type MeterDevice,
  type MeterOnlineStatus,
  type MeterTier
} from '@/types/energyConfig'
import { getAllEnterprises, getEnterpriseTree } from '@/api/enterprise'
import {
  deleteMeter,
  getAllAreas,
  getMeterList,
  getMeterRelatedCount,
  syncMeterFromIot,
  updateMeter
} from '@/api/energyConfig'
import { useAuthStore } from '@/stores/auth'
import MeterFormDrawer from './components/MeterFormDrawer.vue'
import MeterReplaceDrawer from './components/MeterReplaceDrawer.vue'

const authStore = useAuthStore()

const entTreeRef = ref<InstanceType<typeof ElTree>>()
const enterprises = ref<Enterprise[]>([])
const enterpriseTree = ref<EnterpriseTreeNode[]>([])
const enterpriseFilter = ref('')
const selectedEnterpriseId = ref('ALL')

const areas = ref<AreaNode[]>([])
const meters = ref<MeterDevice[]>([])
const allFactoryMeters = ref<MeterDevice[]>([])
const loading = ref(false)

const query = reactive<{
  keyword: string
  medium: AnalysisMedium | ''
  tier: MeterTier | ''
  onlineStatus: MeterOnlineStatus | ''
}>({
  keyword: '',
  medium: '',
  tier: '',
  onlineStatus: ''
})

const formDrawerVisible = ref(false)
const editingMeter = ref<MeterDevice | null>(null)
const replaceDrawerVisible = ref(false)
const replacingMeter = ref<MeterDevice | null>(null)

const areaNameMap = computed(() => new Map(areas.value.map((a) => [a.id, a.name])))

const statusCounts = computed(() => ({
  all: allFactoryMeters.value.length,
  online: allFactoryMeters.value.filter((m) => m.onlineStatus === 'online').length,
  offline: allFactoryMeters.value.filter((m) => m.onlineStatus === 'offline').length
}))

const currentFactoryLabel = computed(() => {
  if (selectedEnterpriseId.value === 'ALL') return '全部工厂'
  return enterprises.value.find((e) => e.id === selectedEnterpriseId.value)?.name || '全部工厂'
})

const hasMoreActions = computed(
  () =>
    authStore.hasPermission('energy:meter:edit') ||
    authStore.hasPermission('energy:meter:delete')
)

function filterEnterpriseNode(value: string, data: Record<string, unknown>) {
  if (!value.trim()) return true
  const kw = value.trim().toLowerCase()
  return (
    String(data.name || '').toLowerCase().includes(kw) ||
    String(data.code || '').toLowerCase().includes(kw)
  )
}

watch(enterpriseFilter, (val) => entTreeRef.value?.filter(val))

async function loadMeta() {
  const [flat, tree, allAreas] = await Promise.all([
    getAllEnterprises(),
    getEnterpriseTree(),
    getAllAreas()
  ])
  enterprises.value = flat
  enterpriseTree.value = tree
  areas.value = allAreas
}

async function fetchMeters() {
  loading.value = true
  try {
    const entParam = selectedEnterpriseId.value || 'ALL'
    const [filtered, baseList] = await Promise.all([
      getMeterList({
        enterpriseId: entParam,
        keyword: query.keyword,
        medium: query.medium,
        tier: query.tier,
        onlineStatus: query.onlineStatus
      }),
      getMeterList({ enterpriseId: entParam })
    ])
    meters.value = filtered
    allFactoryMeters.value = baseList
  } finally {
    loading.value = false
  }
}

function quickFilterStatus(status: MeterOnlineStatus | '') {
  query.onlineStatus = status
  fetchMeters()
}

async function refreshAll() {
  areas.value = await getAllAreas()
  await fetchMeters()
}

function selectAllFactories() {
  selectedEnterpriseId.value = 'ALL'
  entTreeRef.value?.setCurrentKey(undefined)
  fetchMeters()
}

function handleEnterpriseNodeClick(node: EnterpriseTreeNode) {
  selectedEnterpriseId.value = node.id
  fetchMeters()
}

function handleReset() {
  query.keyword = ''
  query.medium = ''
  query.tier = ''
  query.onlineStatus = ''
  fetchMeters()
}

function openCreate() {
  editingMeter.value = null
  formDrawerVisible.value = true
}

function openEdit(row: MeterDevice) {
  editingMeter.value = row
  formDrawerVisible.value = true
}

function openReplace(row: MeterDevice) {
  replacingMeter.value = row
  replaceDrawerVisible.value = true
}

function getRowClassName({ row }: { row: MeterDevice }) {
  return row.status === 0 ? 'ems-row-disabled' : ''
}

function handleMoreCommand(cmd: string, row: MeterDevice) {
  if (cmd === 'syncIot') handleSyncIot(row)
  else if (cmd === 'toggleStatus') handleToggleStatus(row)
  else if (cmd === 'delete') handleDelete(row)
}

async function handleSyncIot(row: MeterDevice) {
  try {
    const updated = await syncMeterFromIot(row.id)
    ElMessage.success(
      `已从 IoT 平台同步「${updated.name}」：最新示数 ${updated.latestReading.toLocaleString()}`
    )
    await fetchMeters()
  } catch (err) {
    ElMessage.error(err instanceof Error ? err.message : 'IoT 同步失败')
  }
}

async function handleToggleStatus(row: MeterDevice) {
  const nextStatus: Status = row.status === 1 ? 0 : 1
  const actionText = nextStatus === 1 ? '启用' : '停用'
  const { bindingCount, flowNodeCount } = await getMeterRelatedCount(row.id)
  const impactTip =
    nextStatus === 0 && (bindingCount > 0 || flowNodeCount > 0)
      ? `该表计正被 ${bindingCount} 项统计口径与 ${flowNodeCount} 个能流节点引用，停用后将不再计入汇总，确认停用？`
      : `确认${actionText}表计「${row.name}（${row.code}）」？`

  try {
    await ElMessageBox.confirm(impactTip, `${actionText}确认`, {
      type: 'warning',
      confirmButtonText: `确认${actionText}`,
      cancelButtonText: '取消',
      confirmButtonClass: nextStatus === 0 ? 'el-button--danger' : undefined
    })
    await updateMeter(row.id, { status: nextStatus })
    ElMessage.success(`表计已${actionText}`)
    fetchMeters()
  } catch (err) {
    if (err !== 'cancel' && err instanceof Error) ElMessage.error(err.message)
  }
}

async function handleDelete(row: MeterDevice) {
  const { bindingCount, flowNodeCount } = await getMeterRelatedCount(row.id)
  if (bindingCount > 0 || flowNodeCount > 0) {
    ElMessage.warning(
      `该表计已被 ${bindingCount} 项统计口径及 ${flowNodeCount} 个能流节点引用，请先解除引用或停用`
    )
    return
  }

  try {
    await ElMessageBox.confirm(
      `确认删除表计「${row.name}（${row.code}）」？删除后无法恢复。`,
      '删除确认',
      {
        type: 'warning',
        confirmButtonText: '确认删除',
        cancelButtonText: '取消',
        confirmButtonClass: 'el-button--danger'
      }
    )
    await deleteMeter(row.id)
    ElMessage.success('计量表计已删除')
    fetchMeters()
  } catch (err) {
    if (err !== 'cancel' && err instanceof Error) ElMessage.error(err.message)
  }
}

onMounted(async () => {
  await loadMeta()
  await nextTick()
  await fetchMeters()
})
</script>
