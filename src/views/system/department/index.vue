<template>
  <div class="space-y-4">
    <!-- 页面标题行（去副标题、去 KPI 摘要卡） -->
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-1.5">
        <h1 class="ems-page-title">部门管理</h1>
        <el-tooltip
          content="按集团及下属工厂分别维护职能部门、车间产线与动力站层级树"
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
          v-permission="'sys:dept:add'"
          type="primary"
          :disabled="!selectedEnterpriseId || currentEnterprise?.status === 0"
          @click="openCreate('0')"
        >
          新增部门
        </el-button>
      </div>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-[264px_minmax(0,1fr)] gap-4 items-start">
      <!-- 左侧：单集团多工厂组织树（极简纯文字） -->
      <div class="rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] overflow-hidden">
        <div
          class="px-4 py-3 border-b border-[var(--ems-border)] flex items-center justify-between gap-2"
        >
          <span class="ems-card-title">集团与工厂</span>
          <span class="text-[12px] text-[var(--ems-text-muted)] tnum">
            {{ enterprises.length }}
          </span>
        </div>

        <div class="p-3">
          <el-input
            v-model="enterpriseFilter"
            placeholder="筛选集团或工厂"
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

      <!-- 右侧：全局 DataTable + FilterBar -->
      <div class="min-w-0">
        <DataTable
          :data="deptTree"
          :loading="loading"
          :table-key="tableKey"
          :default-expand-all="expandAll"
          :tree-mode="true"
          :show-pagination="false"
          :row-class-name="getRowClassName"
          max-height="calc(100vh - 208px)"
          empty-text="当前单位下暂无部门节点"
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
                placeholder="搜索部门名称、编码或负责人"
                clearable
                class="!w-60"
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
                <span>共 {{ visibleDeptCount }} 条</span>
              </template>
            </FilterBar>
          </template>

          <el-table-column
            prop="name"
            label="部门名称"
            min-width="200"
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

          <el-table-column label="部门编码" width="132" align="left" show-overflow-tooltip>
            <template #default="{ row }">
              <span class="text-[13px] font-mono text-[var(--ems-text-secondary)] tnum">
                {{ row.code }}
              </span>
            </template>
          </el-table-column>

          <el-table-column label="组织类型" width="104" align="left">
            <template #default="{ row }">
              <span class="text-[13.5px] text-[var(--ems-text-regular)]">
                {{ DEPT_TYPE_MAP[row.type as DeptType].label }}
              </span>
            </template>
          </el-table-column>

          <el-table-column label="负责人" width="96" align="left" show-overflow-tooltip>
            <template #default="{ row }">
              <span class="text-[13.5px] text-[var(--ems-text-regular)]">
                {{ row.leader }}
              </span>
            </template>
          </el-table-column>

          <el-table-column label="联系电话" width="128" align="left">
            <template #default="{ row }">
              <span class="text-[13px] font-mono text-[var(--ems-text-secondary)] tnum">
                {{ row.phone || '—' }}
              </span>
            </template>
          </el-table-column>

          <el-table-column
            prop="sort"
            label="排序"
            width="76"
            align="right"
            class-name="ems-col-num"
          >
            <template #default="{ row }">
              <span class="text-[13.5px] text-[var(--ems-text-secondary)] tnum">
                {{ row.sort }}
              </span>
            </template>
          </el-table-column>

          <el-table-column label="创建时间" width="146" align="left">
            <template #default="{ row }">
              <span class="text-[13px] text-[var(--ems-text-secondary)] tnum">
                {{ row.createdAt }}
              </span>
            </template>
          </el-table-column>

          <el-table-column label="状态" width="88" align="left">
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
            width="116"
            fixed="right"
            align="left"
            class-name="ems-col-action"
          >
            <template #default="{ row }">
              <div class="inline-flex items-center gap-1.5">
                <el-button
                  v-permission="'sys:dept:edit'"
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
                        v-if="authStore.hasPermission('sys:dept:add')"
                        command="addChild"
                      >
                        新增下级
                      </el-dropdown-item>
                      <el-dropdown-item
                        v-if="authStore.hasPermission('sys:dept:edit')"
                        command="toggleStatus"
                      >
                        {{ row.status === 1 ? '停用' : '启用' }}
                      </el-dropdown-item>
                      <el-dropdown-item
                        v-if="authStore.hasPermission('sys:dept:delete')"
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

    <DepartmentFormDrawer
      v-model="drawerVisible"
      :enterprise-id="selectedEnterpriseId"
      :enterprise-name="currentEnterprise?.name || ''"
      :enterprise-code="currentEnterprise?.code || ''"
      :dept-tree="fullEnterpriseTree"
      :record="editingRecord"
      :default-parent-id="defaultParentId"
      @saved="fetchTree"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage, ElMessageBox, type ElTree } from 'element-plus'
import { CircleHelp, MoreHorizontal, Search } from 'lucide-vue-next'
import {
  DEPT_TYPE_MAP,
  ENTERPRISE_ORG_TYPE_MAP,
  type Department,
  type DepartmentTreeNode,
  type DeptType,
  type Enterprise,
  type EnterpriseOrgType,
  type EnterpriseTreeNode,
  type Status
} from '@/types/system'
import { getAllEnterprises, getEnterpriseTree } from '@/api/enterprise'
import {
  deleteDepartment,
  getDepartmentRelatedCount,
  getDepartmentTree,
  updateDepartment
} from '@/api/department'
import { useAuthStore } from '@/stores/auth'
import DepartmentFormDrawer from './components/DepartmentFormDrawer.vue'

const route = useRoute()
const authStore = useAuthStore()

const entTreeRef = ref<InstanceType<typeof ElTree>>()
const enterprises = ref<Enterprise[]>([])
const enterpriseTree = ref<EnterpriseTreeNode[]>([])
const enterpriseFilter = ref('')
const selectedEnterpriseId = ref('')

const loading = ref(false)
const deptTree = ref<DepartmentTreeNode[]>([])
const fullEnterpriseTree = ref<DepartmentTreeNode[]>([])
const expandAll = ref(true)
const tableKey = ref(0)

const query = reactive<{
  keyword: string
  status: Status | ''
}>({
  keyword: '',
  status: ''
})

const drawerVisible = ref(false)
const editingRecord = ref<Department | null>(null)
const defaultParentId = ref('0')

const currentEnterprise = computed(() =>
  enterprises.value.find((e) => e.id === selectedEnterpriseId.value)
)

const hasMoreActions = computed(
  () =>
    authStore.hasPermission('sys:dept:add') ||
    authStore.hasPermission('sys:dept:edit') ||
    authStore.hasPermission('sys:dept:delete')
)

function countDepts(nodes: DepartmentTreeNode[]): number {
  return nodes.reduce((sum, n) => sum + 1 + (n.children ? countDepts(n.children) : 0), 0)
}

const visibleDeptCount = computed(() => countDepts(deptTree.value))

function filterEnterpriseNode(value: string, data: Record<string, unknown>) {
  if (!value.trim()) return true
  const kw = value.trim().toLowerCase()
  const name = String(data.name || '').toLowerCase()
  const code = String(data.code || '').toLowerCase()
  return name.includes(kw) || code.includes(kw)
}

watch(enterpriseFilter, (val) => {
  entTreeRef.value?.filter(val)
})

async function loadEnterprises() {
  const [flat, tree] = await Promise.all([getAllEnterprises(), getEnterpriseTree()])
  enterprises.value = flat
  enterpriseTree.value = tree

  const queryEntId = route.query.enterpriseId as string | undefined
  if (queryEntId && flat.some((e) => e.id === queryEntId)) {
    selectedEnterpriseId.value = queryEntId
  } else {
    const defaultTarget = flat.find((e) => e.orgType === 'factory') || flat[0]
    selectedEnterpriseId.value = defaultTarget?.id || ''
  }

  await nextTick()
  if (selectedEnterpriseId.value) {
    entTreeRef.value?.setCurrentKey(selectedEnterpriseId.value)
  }
}

async function fetchTree() {
  if (!selectedEnterpriseId.value) {
    deptTree.value = []
    fullEnterpriseTree.value = []
    return
  }
  loading.value = true
  try {
    const [filtered, full] = await Promise.all([
      getDepartmentTree({
        enterpriseId: selectedEnterpriseId.value,
        keyword: query.keyword,
        status: query.status
      }),
      getDepartmentTree({ enterpriseId: selectedEnterpriseId.value })
    ])
    deptTree.value = filtered
    fullEnterpriseTree.value = full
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

function openEdit(row: Department) {
  editingRecord.value = row
  defaultParentId.value = row.parentId
  drawerVisible.value = true
}

function getRowClassName({ row }: { row: DepartmentTreeNode }) {
  return row.status === 0 ? 'ems-row-disabled' : ''
}

function handleMoreCommand(cmd: string, row: DepartmentTreeNode) {
  if (cmd === 'addChild') {
    openCreate(row.id)
  } else if (cmd === 'toggleStatus') {
    handleToggleStatus(row)
  } else if (cmd === 'delete') {
    handleDelete(row)
  }
}

async function handleToggleStatus(row: DepartmentTreeNode) {
  const nextStatus: Status = row.status === 1 ? 0 : 1
  const actionText = nextStatus === 1 ? '启用' : '停用'

  let msg = `确认重新启用部门「${row.name}」？`
  if (nextStatus === 0) {
    const { activeChildDeptCount, userCount } = await getDepartmentRelatedCount(row.id)
    if (activeChildDeptCount > 0) {
      ElMessage.warning(
        `「${row.name}」下仍有 ${activeChildDeptCount} 个启用中的子部门，请先停用下级节点`
      )
      return
    }
    msg =
      userCount > 0
        ? `「${row.name}」当前关联 ${userCount} 名用户，停用后将无法作为新用户的归属部门，确认停用？`
        : `停用后「${row.name}」将无法作为新用户的归属部门，确认停用？`
  }

  try {
    await ElMessageBox.confirm(msg, `${actionText}确认`, {
      type: 'warning',
      confirmButtonText: `确认${actionText}`,
      cancelButtonText: '取消',
      confirmButtonClass: nextStatus === 0 ? 'el-button--danger' : undefined
    })
    await updateDepartment(row.id, { status: nextStatus })
    ElMessage.success(`已${actionText}「${row.name}」`)
    fetchTree()
  } catch (err) {
    if (err !== 'cancel' && err instanceof Error) {
      ElMessage.error(err.message)
    }
  }
}

async function handleDelete(row: DepartmentTreeNode) {
  const { childDeptCount, userCount } = await getDepartmentRelatedCount(row.id)
  if (childDeptCount > 0) {
    ElMessage.warning(`「${row.name}」下存在 ${childDeptCount} 个子部门，请先删除下级节点`)
    return
  }
  if (userCount > 0) {
    ElMessage.warning(`「${row.name}」下仍关联 ${userCount} 名用户，请先调整用户归属后再删除`)
    return
  }

  try {
    await ElMessageBox.confirm(
      `确认删除部门「${row.name}（${row.code}）」？删除后无法恢复。`,
      '删除确认',
      {
        type: 'warning',
        confirmButtonText: '确认删除',
        cancelButtonText: '取消',
        confirmButtonClass: 'el-button--danger'
      }
    )
    await deleteDepartment(row.id)
    ElMessage.success('部门已删除')
    fetchTree()
  } catch (err) {
    if (err !== 'cancel' && err instanceof Error) {
      ElMessage.error(err.message)
    }
  }
}

onMounted(async () => {
  await loadEnterprises()
  await fetchTree()
})
</script>
