<template>
  <div class="space-y-4">
    <!-- 顶部标题栏 -->
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-1.5">
        <h1 class="ems-page-title">区域管理</h1>
        <el-tooltip
          content="按工厂独立维护物理空间树（厂房/楼栋/工艺区/站房），与行政部门解耦，直接驱动业务端「按区域」分析树与能源流向空间归属"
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
        <el-button @click="toggleExpandAll">
          {{ expandAll ? '折叠全部' : '展开全部' }}
        </el-button>
        <el-button
          v-permission="'energy:area:add'"
          type="primary"
          :disabled="!canManageCurrentEnterprise"
          @click="openCreate('0')"
        >
          新增区域
        </el-button>
      </div>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-[264px_minmax(0,1fr)] gap-4 items-start">
      <!-- 左侧：集团与工厂组织树 -->
      <div class="rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] overflow-hidden">
        <div
          class="px-4 py-3 border-b border-[var(--ems-border)] flex items-center justify-between gap-2"
        >
          <span class="ems-card-title">所属工厂</span>
          <span class="text-[12px] text-[var(--ems-text-muted)] tnum">
            {{ enterprises.length }}
          </span>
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

      <!-- 右侧：空间区域树表 -->
      <div class="min-w-0">
        <DataTable
          :data="areaTree"
          :loading="loading"
          :table-key="tableKey"
          :default-expand-all="expandAll"
          :tree-mode="true"
          :show-pagination="false"
          :row-class-name="getRowClassName"
          max-height="calc(100vh - 208px)"
          :empty-text="emptyTip"
        >
          <template #toolbar>
            <FilterBar
              :bordered="false"
              :loading="loading"
              @search="fetchTree"
              @reset="handleReset"
            >
              <el-input
                v-model="query.keyword"
                placeholder="搜索区域名称或编码"
                clearable
                class="!w-64"
                @keyup.enter="fetchTree"
                @clear="fetchTree"
              >
                <template #prefix>
                  <Search :size="14" :stroke-width="1.5" class="text-[var(--ems-text-muted)]" />
                </template>
              </el-input>

              <el-select
                v-model="query.status"
                placeholder="状态"
                clearable
                class="!w-24"
                @change="fetchTree"
              >
                <el-option label="启用" :value="1" />
                <el-option label="停用" :value="0" />
              </el-select>

              <template #extra>
                <span v-if="currentEnterprise" class="text-[var(--ems-text-regular)] font-medium">
                  {{ currentEnterprise.name }}
                </span>
                <span>共 {{ visibleAreaCount }} 条</span>
              </template>
            </FilterBar>
          </template>

          <el-table-column
            prop="name"
            label="区域名称"
            min-width="210"
            align="left"
            show-overflow-tooltip
          >
            <template #default="{ row }">
              <span
                class="text-[14px] font-medium truncate"
                :class="
                  row.status === 0
                    ? 'text-[var(--ems-text-muted)]'
                    : 'text-[var(--ems-text-primary)]'
                "
              >
                {{ row.name }}
              </span>
            </template>
          </el-table-column>

          <el-table-column label="区域编码" width="136" align="left" show-overflow-tooltip>
            <template #default="{ row }">
              <span class="text-[13px] font-mono text-[var(--ems-text-secondary)] tnum">
                {{ row.code }}
              </span>
            </template>
          </el-table-column>

          <el-table-column label="区域类型" width="108" align="left">
            <template #default="{ row }">
              <span class="text-[13.5px] text-[var(--ems-text-regular)]">
                {{ AREA_TYPE_MAP[row.areaType as AreaType].label }}
              </span>
            </template>
          </el-table-column>

          <el-table-column label="安装表计" width="88" align="right" class-name="ems-col-num">
            <template #default="{ row }">
              <span class="text-[13.5px] text-[var(--ems-text-regular)] tnum">
                {{ row.installedMeterCount ?? 0 }}
              </span>
            </template>
          </el-table-column>

          <el-table-column label="口径绑表" width="88" align="right" class-name="ems-col-num">
            <template #default="{ row }">
              <span class="text-[13.5px] text-[var(--ems-text-regular)] tnum">
                {{ row.boundMeterCount ?? 0 }}
              </span>
            </template>
          </el-table-column>

          <el-table-column label="创建时间" width="142" align="left">
            <template #default="{ row }">
              <span class="text-[13px] text-[var(--ems-text-secondary)] tnum">
                {{ row.createdAt }}
              </span>
            </template>
          </el-table-column>

          <el-table-column label="状态" width="84" align="left">
            <template #default="{ row }">
              <StatusBadge
                :type="row.status === 1 ? 'success' : 'danger'"
                dot
                :text="row.status === 1 ? '启用' : '停用'"
              />
            </template>
          </el-table-column>

          <el-table-column
            label="操作"
            width="112"
            fixed="right"
            align="left"
            class-name="ems-col-action"
          >
            <template #default="{ row }">
              <div class="inline-flex items-center gap-1.5">
                <el-button
                  v-permission="'energy:area:edit'"
                  link
                  type="primary"
                  size="small"
                  @click="openEdit(row)"
                >
                  编辑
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
                        v-if="authStore.hasPermission('energy:area:add')"
                        command="addChild"
                      >
                        新增下级
                      </el-dropdown-item>
                      <el-dropdown-item
                        v-if="authStore.hasPermission('energy:area:edit')"
                        command="toggleStatus"
                      >
                        {{ row.status === 1 ? '停用' : '启用' }}
                      </el-dropdown-item>
                      <el-dropdown-item
                        v-if="authStore.hasPermission('energy:area:delete')"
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

    <AreaFormDrawer
      v-model="drawerVisible"
      :enterprise-id="selectedEnterpriseId"
      :enterprise-code="currentEnterprise?.code || ''"
      :area-tree="fullAreaTree"
      :record="editingRecord"
      :default-parent-id="defaultParentId"
      @saved="fetchTree"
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
import { AREA_TYPE_MAP, type AreaNode, type AreaTreeNode, type AreaType } from '@/types/energyConfig'
import { getAllEnterprises, getEnterpriseTree } from '@/api/enterprise'
import { deleteArea, getAreaRelatedCount, getAreaTree, updateArea } from '@/api/energyConfig'
import { useAuthStore } from '@/stores/auth'
import AreaFormDrawer from './components/AreaFormDrawer.vue'

const authStore = useAuthStore()

const entTreeRef = ref<InstanceType<typeof ElTree>>()
const enterprises = ref<Enterprise[]>([])
const enterpriseTree = ref<EnterpriseTreeNode[]>([])
const enterpriseFilter = ref('')
const selectedEnterpriseId = ref('')

const loading = ref(false)
const areaTree = ref<AreaTreeNode[]>([])
const fullAreaTree = ref<AreaTreeNode[]>([])
const expandAll = ref(true)
const tableKey = ref(0)

const query = reactive<{ keyword: string; status: Status | '' }>({
  keyword: '',
  status: ''
})

const drawerVisible = ref(false)
const editingRecord = ref<AreaNode | null>(null)
const defaultParentId = ref('0')

const currentEnterprise = computed(() =>
  enterprises.value.find((e) => e.id === selectedEnterpriseId.value)
)

const isPhysicalPlant = computed(
  () =>
    currentEnterprise.value?.orgType === 'factory' || currentEnterprise.value?.orgType === 'park'
)

const canManageCurrentEnterprise = computed(
  () => Boolean(selectedEnterpriseId.value) && isPhysicalPlant.value && currentEnterprise.value?.status === 1
)

const emptyTip = computed(() => {
  if (!currentEnterprise.value) return '请先选择左侧工厂或园区'
  if (!isPhysicalPlant.value) return '集团与事业部节点仅作组织汇总，请在左侧选择具体工厂或园区维护物理空间区域'
  return '当前厂区下暂无空间区域节点'
})

const hasMoreActions = computed(
  () =>
    authStore.hasPermission('energy:area:add') ||
    authStore.hasPermission('energy:area:edit') ||
    authStore.hasPermission('energy:area:delete')
)

function countNodes(nodes: AreaTreeNode[]): number {
  return nodes.reduce((sum, n) => sum + 1 + (n.children ? countNodes(n.children) : 0), 0)
}

const visibleAreaCount = computed(() => countNodes(areaTree.value))

function filterEnterpriseNode(value: string, data: Record<string, unknown>) {
  if (!value.trim()) return true
  const kw = value.trim().toLowerCase()
  return (
    String(data.name || '').toLowerCase().includes(kw) ||
    String(data.code || '').toLowerCase().includes(kw)
  )
}

watch(enterpriseFilter, (val) => entTreeRef.value?.filter(val))

async function loadEnterprises() {
  const [flat, tree] = await Promise.all([getAllEnterprises(), getEnterpriseTree()])
  enterprises.value = flat
  enterpriseTree.value = tree
  const defaultTarget =
    flat.find((e) => (e.orgType === 'factory' || e.orgType === 'park') && e.status === 1) ||
    flat[0]
  selectedEnterpriseId.value = defaultTarget?.id || ''

  await nextTick()
  if (selectedEnterpriseId.value) {
    entTreeRef.value?.setCurrentKey(selectedEnterpriseId.value)
  }
}

async function fetchTree() {
  if (!selectedEnterpriseId.value || !isPhysicalPlant.value) {
    areaTree.value = []
    fullAreaTree.value = []
    return
  }
  loading.value = true
  try {
    const [filtered, full] = await Promise.all([
      getAreaTree({
        enterpriseId: selectedEnterpriseId.value,
        keyword: query.keyword,
        status: query.status
      }),
      getAreaTree({ enterpriseId: selectedEnterpriseId.value })
    ])
    areaTree.value = filtered
    fullAreaTree.value = full
  } finally {
    loading.value = false
  }
}

function handleEnterpriseNodeClick(node: EnterpriseTreeNode) {
  if (selectedEnterpriseId.value === node.id) return
  selectedEnterpriseId.value = node.id
  query.keyword = ''
  query.status = ''
  fetchTree()
}

function toggleExpandAll() {
  expandAll.value = !expandAll.value
  tableKey.value += 1
}

function handleReset() {
  query.keyword = ''
  query.status = ''
  fetchTree()
}

function openCreate(parentId: string) {
  editingRecord.value = null
  defaultParentId.value = parentId
  drawerVisible.value = true
}

function openEdit(row: AreaNode) {
  editingRecord.value = row
  defaultParentId.value = row.parentId
  drawerVisible.value = true
}

function getRowClassName({ row }: { row: AreaTreeNode }) {
  return row.status === 0 ? 'ems-row-disabled' : ''
}

function handleMoreCommand(cmd: string, row: AreaTreeNode) {
  if (cmd === 'addChild') openCreate(row.id)
  else if (cmd === 'toggleStatus') handleToggleStatus(row)
  else if (cmd === 'delete') handleDelete(row)
}

async function handleToggleStatus(row: AreaTreeNode) {
  const nextStatus: Status = row.status === 1 ? 0 : 1
  const actionText = nextStatus === 1 ? '启用' : '停用'

  if (nextStatus === 0) {
    const { activeChildAreaCount } = await getAreaRelatedCount(row.id)
    if (activeChildAreaCount > 0) {
      ElMessage.warning(`「${row.name}」下仍有 ${activeChildAreaCount} 个启用中的子区域，请先停用下级节点`)
      return
    }
  }

  try {
    await ElMessageBox.confirm(
      nextStatus === 0
        ? `停用后「${row.name}」将不再展示于业务端按区域分析树中，确认停用？`
        : `确认重新启用空间区域「${row.name}」？`,
      `${actionText}确认`,
      {
        type: 'warning',
        confirmButtonText: `确认${actionText}`,
        cancelButtonText: '取消',
        confirmButtonClass: nextStatus === 0 ? 'el-button--danger' : undefined
      }
    )
    await updateArea(row.id, { status: nextStatus })
    ElMessage.success(`已${actionText}「${row.name}」`)
    fetchTree()
  } catch (err) {
    if (err !== 'cancel' && err instanceof Error) ElMessage.error(err.message)
  }
}

async function handleDelete(row: AreaTreeNode) {
  const { childAreaCount, bindingCount } = await getAreaRelatedCount(row.id)
  if (childAreaCount > 0) {
    ElMessage.warning(`「${row.name}」下存在 ${childAreaCount} 个下级区域，请先删除下级节点`)
    return
  }

  const tip =
    bindingCount > 0
      ? `「${row.name}」已配置 ${bindingCount} 项统计口径，删除将同步清理其口径绑定，确认删除？`
      : `确认删除空间区域「${row.name}（${row.code}）」？删除后无法恢复。`

  try {
    await ElMessageBox.confirm(tip, '删除确认', {
      type: 'warning',
      confirmButtonText: '确认删除',
      cancelButtonText: '取消',
      confirmButtonClass: 'el-button--danger'
    })
    await deleteArea(row.id)
    ElMessage.success('空间区域已删除')
    fetchTree()
  } catch (err) {
    if (err !== 'cancel' && err instanceof Error) ElMessage.error(err.message)
  }
}

onMounted(async () => {
  await loadEnterprises()
  await fetchTree()
})
</script>
