<template>
  <div class="flex flex-col gap-4 min-h-[calc(100vh-88px)]">
    <!-- 页面标题行（去副标题、去 KPI 卡片） -->
    <div class="flex flex-wrap items-center justify-between gap-3 shrink-0">
      <div class="flex items-center gap-1.5">
        <h1 class="ems-page-title">企业管理</h1>
        <el-tooltip
          content="维护集团总部、分子公司及下属工厂/园区的组织层级与基础用能档案"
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
          v-permission="'sys:enterprise:add'"
          type="primary"
          @click="openCreate(defaultRootParentId, defaultRootParentId === '0' ? 'group' : 'factory')"
        >
          新增企业
        </el-button>
      </div>
    </div>

    <!-- 全局 DataTable + FilterBar（铺满主工作区） -->
    <DataTable
      class="flex-1"
      :data="treeData"
      :loading="loading"
      :table-key="tableKey"
      :default-expand-all="expandAll"
      :tree-mode="true"
      :show-pagination="false"
      :row-class-name="getRowClassName"
      max-height="calc(100vh - 204px)"
      empty-text="暂无匹配的企业或工厂节点"
    >
      <template #toolbar>
        <FilterBar
          :bordered="false"
          :loading="loading"
          @search="fetchData"
          @reset="handleReset"
        >
          <el-input
            v-model="query.keyword"
            placeholder="搜索企业名称或编码"
            clearable
            class="!w-60"
            @keyup.enter="fetchData"
            @clear="fetchData"
          >
            <template #prefix>
              <Search :size="14" :stroke-width="1.5" class="text-[var(--ems-text-muted)]" />
            </template>
          </el-input>

          <el-select
            v-model="query.orgType"
            placeholder="节点类型"
            clearable
            class="!w-32"
            @change="fetchData"
          >
            <el-option
              v-for="(meta, key) in ENTERPRISE_ORG_TYPE_MAP"
              :key="key"
              :label="meta.label"
              :value="key"
            />
          </el-select>

          <el-select
            v-model="query.status"
            placeholder="状态"
            clearable
            class="!w-24"
            @change="fetchData"
          >
            <el-option label="启用" :value="1" />
            <el-option label="停用" :value="0" />
          </el-select>

          <template #extra>
            <span>共 {{ visibleNodeCount }} 条</span>
          </template>
        </FilterBar>
      </template>

      <!-- 单行纯文字 + 浅灰层级图标，无双行堆叠 -->
      <el-table-column
        prop="name"
        label="企业名称"
        min-width="280"
        align="left"
        fixed="left"
        show-overflow-tooltip
      >
        <template #default="{ row }">
          <span
            class="inline-flex items-center gap-2 min-w-0 cursor-pointer group"
            @click="openDetail(row)"
          >
            <component
              :is="ORG_TYPE_ICON_MAP[row.orgType as EnterpriseOrgType]"
              :size="15"
              :stroke-width="1.5"
              class="shrink-0 text-[var(--ems-text-muted)] group-hover:text-[var(--ems-primary)] transition-colors"
            />
            <span
              class="text-[14px] font-medium truncate group-hover:text-[var(--ems-primary)] transition-colors"
              :class="
                row.status === 0
                  ? 'text-[var(--ems-text-muted)]'
                  : 'text-[var(--ems-text-primary)]'
              "
            >
              {{ row.name }}
            </span>
          </span>
        </template>
      </el-table-column>

      <el-table-column prop="code" label="编码" min-width="140" align="left" show-overflow-tooltip>
        <template #default="{ row }">
          <span class="text-[13px] font-mono text-[var(--ems-text-secondary)] tnum">
            {{ row.code }}
          </span>
        </template>
      </el-table-column>

      <el-table-column label="节点类型" width="116" align="left">
        <template #default="{ row }">
          <span class="text-[13.5px] text-[var(--ems-text-regular)]">
            {{ ENTERPRISE_ORG_TYPE_MAP[row.orgType as EnterpriseOrgType].label }}
          </span>
        </template>
      </el-table-column>

      <el-table-column label="主要用能类型" min-width="196" align="left">
        <template #default="{ row }">
          <div class="flex items-center flex-nowrap gap-1 overflow-hidden">
            <span
              v-for="et in row.energyTypes as EnergyType[]"
              :key="et"
              class="ems-energy-chip"
            >
              {{ ENERGY_TYPE_MAP[et]?.label || et }}
            </span>
          </div>
        </template>
      </el-table-column>

      <el-table-column prop="contactName" label="负责人" width="112" align="left" show-overflow-tooltip>
        <template #default="{ row }">
          <span class="text-[13.5px] text-[var(--ems-text-regular)]">
            {{ row.contactName }}
          </span>
        </template>
      </el-table-column>

      <!-- 仅核心状态列使用 StatusBadge -->
      <el-table-column label="状态" width="96" align="left">
        <template #default="{ row }">
          <StatusBadge
            :type="row.status === 1 ? 'success' : 'danger'"
            dot
            :text="row.status === 1 ? '启用' : '停用'"
          />
        </template>
      </el-table-column>

      <!-- 操作列左对齐，直接暴露最多 2 项，高危启停与删除收进更多菜单并二次确认 -->
      <el-table-column
        label="操作"
        width="148"
        fixed="right"
        align="left"
        class-name="ems-col-action"
      >
        <template #default="{ row }">
          <div class="inline-flex items-center gap-1.5">
            <el-button link type="primary" size="small" @click="openDetail(row)">
              详情
            </el-button>
            <el-button
              v-permission="'sys:enterprise:edit'"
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
                    v-if="
                      authStore.hasPermission('sys:enterprise:add') &&
                      row.orgType !== 'factory' &&
                      row.orgType !== 'park'
                    "
                    command="addChild"
                  >
                    新增下级
                  </el-dropdown-item>
                  <el-dropdown-item
                    v-if="authStore.hasPermission('sys:enterprise:edit')"
                    command="toggleStatus"
                  >
                    {{ row.status === 1 ? '停用' : '启用' }}
                  </el-dropdown-item>
                  <el-dropdown-item
                    v-if="authStore.hasPermission('sys:enterprise:delete')"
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

    <EnterpriseFormDrawer
      v-model="formDrawerVisible"
      :enterprise-tree="fullTreeData"
      :record="editingRecord"
      :default-parent-id="defaultParentId"
      :default-org-type="defaultOrgType"
      @saved="fetchData"
    />

    <EnterpriseDetailDrawer
      v-model="detailDrawerVisible"
      :record="detailRecord"
      :all-enterprises="allEnterprises"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, type Component } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  Building,
  Building2,
  CircleHelp,
  Factory,
  Landmark,
  MoreHorizontal,
  Search
} from 'lucide-vue-next'
import {
  ENERGY_TYPE_MAP,
  ENTERPRISE_ORG_TYPE_MAP,
  type EnergyType,
  type Enterprise,
  type EnterpriseOrgType,
  type EnterpriseTreeNode,
  type Status
} from '@/types/system'
import {
  deleteEnterprise,
  getAllEnterprises,
  getEnterpriseRelatedCount,
  getEnterpriseTree,
  updateEnterprise
} from '@/api/enterprise'
import { useAuthStore } from '@/stores/auth'
import EnterpriseFormDrawer from './components/EnterpriseFormDrawer.vue'
import EnterpriseDetailDrawer from './components/EnterpriseDetailDrawer.vue'

const authStore = useAuthStore()

const ORG_TYPE_ICON_MAP: Record<EnterpriseOrgType, Component> = {
  group: Building2,
  subsidiary: Building,
  factory: Factory,
  park: Landmark
}

const loading = ref(false)
const treeData = ref<EnterpriseTreeNode[]>([])
const fullTreeData = ref<EnterpriseTreeNode[]>([])
const allEnterprises = ref<Enterprise[]>([])
const expandAll = ref(true)
const tableKey = ref(0)

const query = reactive<{
  keyword: string
  orgType: EnterpriseOrgType | ''
  status: Status | ''
}>({
  keyword: '',
  orgType: '',
  status: ''
})

const formDrawerVisible = ref(false)
const editingRecord = ref<Enterprise | null>(null)
const defaultParentId = ref('0')
const defaultOrgType = ref<EnterpriseOrgType>('factory')

const detailDrawerVisible = ref(false)
const detailRecord = ref<EnterpriseTreeNode | null>(null)

const hasMoreActions = computed(
  () =>
    authStore.hasPermission('sys:enterprise:add') ||
    authStore.hasPermission('sys:enterprise:edit') ||
    authStore.hasPermission('sys:enterprise:delete')
)

const defaultRootParentId = computed(() => {
  const rootGroup = allEnterprises.value.find((e) => e.parentId === '0')
  return rootGroup ? rootGroup.id : '0'
})

function countNodes(nodes: EnterpriseTreeNode[]): number {
  return nodes.reduce((sum, item) => sum + 1 + (item.children ? countNodes(item.children) : 0), 0)
}

const visibleNodeCount = computed(() => countNodes(treeData.value))

function getRowClassName({ row }: { row: EnterpriseTreeNode }): string {
  return row.status === 0 ? 'ems-row-disabled' : ''
}

async function fetchData() {
  loading.value = true
  try {
    const [filteredTree, fullTree, flatList] = await Promise.all([
      getEnterpriseTree(query),
      getEnterpriseTree(),
      getAllEnterprises()
    ])
    treeData.value = filteredTree
    fullTreeData.value = fullTree
    allEnterprises.value = flatList
  } finally {
    loading.value = false
  }
}

function toggleExpandAll() {
  expandAll.value = !expandAll.value
  tableKey.value += 1
}

function handleReset() {
  query.keyword = ''
  query.orgType = ''
  query.status = ''
  fetchData()
}

function openCreate(parentId: string, orgType: EnterpriseOrgType) {
  editingRecord.value = null
  defaultParentId.value = parentId
  defaultOrgType.value = orgType
  formDrawerVisible.value = true
}

function openCreateChild(row: EnterpriseTreeNode) {
  const nextType: EnterpriseOrgType = row.orgType === 'group' ? 'subsidiary' : 'factory'
  openCreate(row.id, nextType)
}

function openEdit(row: Enterprise) {
  editingRecord.value = row
  defaultParentId.value = row.parentId
  defaultOrgType.value = row.orgType
  formDrawerVisible.value = true
}

function openDetail(row: EnterpriseTreeNode) {
  detailRecord.value = row
  detailDrawerVisible.value = true
}

function handleMoreCommand(cmd: string, row: EnterpriseTreeNode) {
  if (cmd === 'addChild') {
    openCreateChild(row)
  } else if (cmd === 'toggleStatus') {
    handleToggleStatus(row)
  } else if (cmd === 'delete') {
    handleDelete(row)
  }
}

async function handleToggleStatus(row: EnterpriseTreeNode) {
  const nextStatus: Status = row.status === 1 ? 0 : 1
  const actionText = nextStatus === 1 ? '启用' : '停用'

  let detailHint = `确认重新启用「${row.name}」？`
  if (nextStatus === 0) {
    const { activeChildEnterpriseCount, userCount } = await getEnterpriseRelatedCount(row.id)
    if (activeChildEnterpriseCount > 0) {
      ElMessage.warning(
        `「${row.name}」下仍有 ${activeChildEnterpriseCount} 个启用中的下级单位，请先停用下级节点`
      )
      return
    }
    detailHint =
      userCount > 0
        ? `「${row.name}」下仍关联 ${userCount} 名用户，停用后将暂停纳入能耗监测统计，确认停用？`
        : `停用后「${row.name}」将暂停纳入能耗监测统计，是否继续？`
  }

  try {
    await ElMessageBox.confirm(detailHint, `${actionText}确认`, {
      type: 'warning',
      confirmButtonText: `确认${actionText}`,
      cancelButtonText: '取消',
      confirmButtonClass: nextStatus === 0 ? 'el-button--danger' : undefined
    })
    await updateEnterprise(row.id, { status: nextStatus })
    ElMessage.success(`已${actionText}「${row.name}」`)
    fetchData()
  } catch (err) {
    if (err !== 'cancel' && err instanceof Error) {
      ElMessage.error(err.message)
    }
  }
}

async function handleDelete(row: EnterpriseTreeNode) {
  const { childEnterpriseCount, deptCount, userCount } = await getEnterpriseRelatedCount(row.id)
  if (childEnterpriseCount > 0) {
    ElMessage.warning(
      `「${row.name}」下存在 ${childEnterpriseCount} 个下级单位，请先删除或迁移下级节点`
    )
    return
  }

  if (userCount > 0) {
    ElMessage.warning(
      `「${row.name}」下仍关联 ${userCount} 名用户，请先调整用户归属后再删除`
    )
    return
  }

  const extraWarn =
    deptCount > 0
      ? `该单位下存在 ${deptCount} 个内部部门，删除后将同步清理。`
      : '删除后该单位档案将不可恢复。'

  try {
    await ElMessageBox.confirm(`确认删除「${row.name}」？${extraWarn}`, '删除确认', {
      type: 'warning',
      confirmButtonText: '确认删除',
      cancelButtonText: '取消',
      confirmButtonClass: 'el-button--danger'
    })
    await deleteEnterprise(row.id)
    authStore.refreshFromDb()
    ElMessage.success('已删除')
    fetchData()
  } catch (err) {
    if (err !== 'cancel' && err instanceof Error) {
      ElMessage.error(err.message)
    }
  }
}

onMounted(fetchData)
</script>
