<template>
  <div class="space-y-4">
    <!-- 页面标题行 -->
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-1.5">
        <h1 class="ems-page-title">用户管理</h1>
        <el-tooltip
          content="行政归属、业务角色与数据权限三权独立配置；选中左侧单位自动汇总下属工厂人员"
          placement="right"
        >
          <CircleHelp
            :size="14"
            :stroke-width="1.5"
            class="text-[var(--ems-text-muted)] cursor-help"
          />
        </el-tooltip>
      </div>

      <el-button v-permission="'sys:user:add'" type="primary" @click="openCreate">
        新增用户
      </el-button>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-[264px_minmax(0,1fr)] gap-4 items-start">
      <!-- 左侧：单集团多工厂组织筛选树 -->
      <div class="rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] overflow-hidden">
        <div
          class="px-4 py-3 border-b border-[var(--ems-border)] flex items-center justify-between gap-2"
        >
          <span class="ems-card-title">集团与工厂</span>
          <span class="text-[12px] text-[var(--ems-text-muted)] tnum">{{ allUsers.length }}</span>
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
              :data="treeWithAllRoot"
              node-key="id"
              default-expand-all
              highlight-current
              :expand-on-click-node="false"
              :filter-node-method="filterEnterpriseNode"
              :props="{ label: 'name', children: 'children' }"
              @node-click="handleEnterpriseClick"
            >
              <template #default="{ data }">
                <div class="flex items-center justify-between w-full pr-1.5 min-w-0 gap-2">
                  <span
                    class="text-[13px] text-[var(--ems-text-regular)] truncate"
                    :title="data.name"
                  >
                    {{ data.name }}
                  </span>
                  <span class="text-[11.5px] text-[var(--ems-text-muted)] tnum shrink-0">
                    {{ getSubtreeUserCount(data.id) }}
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
          :data="tableData"
          :loading="loading"
          :remote-pagination="true"
          :total="total"
          total-unit="名用户"
          v-model:page="query.page"
          v-model:page-size="query.pageSize"
          :row-class-name="getRowClassName"
          max-height="calc(100vh - 256px)"
          empty-text="暂无匹配的用户账号"
          @page-change="fetchUsers"
        >
          <template #toolbar>
            <FilterBar
              :bordered="false"
              :loading="loading"
              @search="handleSearch"
              @reset="handleReset"
            >
              <el-input
                v-model="query.keyword"
                placeholder="搜索姓名、账号或手机号"
                clearable
                class="!w-64"
                @keyup.enter="handleSearch"
                @clear="handleSearch"
              >
                <template #prefix>
                  <Search :size="14" :stroke-width="1.5" class="text-[var(--ems-text-muted)]" />
                </template>
              </el-input>

              <el-select
                v-model="query.roleId"
                placeholder="角色"
                clearable
                class="!w-36"
                @change="handleSearch"
              >
                <el-option v-for="r in roles" :key="r.id" :label="r.name" :value="r.id" />
              </el-select>

              <el-select
                v-model="query.dataScope"
                placeholder="数据权限"
                clearable
                class="!w-32"
                @change="handleSearch"
              >
                <el-option
                  v-for="opt in DATA_SCOPE_OPTIONS"
                  :key="opt.value"
                  :label="opt.label"
                  :value="opt.value"
                />
              </el-select>

              <el-select
                v-model="query.status"
                placeholder="状态"
                clearable
                class="!w-24"
                @change="handleSearch"
              >
                <el-option label="启用" :value="1" />
                <el-option label="停用" :value="0" />
              </el-select>

              <template #extra>
                <span>共 {{ total }} 人</span>
              </template>
            </FilterBar>
          </template>

          <el-table-column prop="realName" label="姓名" min-width="96" align="left" show-overflow-tooltip>
            <template #default="{ row }">
              <span
                class="text-[14px] font-medium cursor-pointer hover:text-[var(--ems-primary)] transition-colors"
                :class="
                  row.status === 0
                    ? 'text-[var(--ems-text-muted)]'
                    : 'text-[var(--ems-text-primary)]'
                "
                @click="openDetail(row)"
              >
                {{ row.realName }}
              </span>
            </template>
          </el-table-column>

          <el-table-column prop="username" label="登录账号" width="116" align="left" show-overflow-tooltip>
            <template #default="{ row }">
              <span class="text-[13px] font-mono text-[var(--ems-text-secondary)] tnum">
                {{ row.username }}
              </span>
            </template>
          </el-table-column>

          <!-- 1. 行政归属 -->
          <el-table-column label="归属部门" min-width="184" align="left" show-overflow-tooltip>
            <template #default="{ row }">
              <span class="text-[13.5px] text-[var(--ems-text-regular)]">
                {{ formatOrgDept(row) }}
              </span>
            </template>
          </el-table-column>

          <!-- 2. 功能角色 -->
          <el-table-column label="业务角色" min-width="132" align="left" show-overflow-tooltip>
            <template #default="{ row }">
              <span class="text-[13.5px] text-[var(--ems-text-regular)]">
                {{ getRoleName(row.roleId) }}
              </span>
            </template>
          </el-table-column>

          <!-- 3. 独立数据权限（单一真源） -->
          <el-table-column label="数据权限" min-width="136" align="left" show-overflow-tooltip>
            <template #default="{ row }">
              <el-tooltip
                v-if="row.dataScope === 'CUSTOM_FACTORY'"
                :content="getCustomFactoryTooltip(row)"
                placement="top"
              >
                <span class="text-[13.5px] text-[var(--ems-text-regular)] cursor-help tnum">
                  指定工厂（{{ row.customFactoryIds?.length || 0 }}）
                </span>
              </el-tooltip>
              <span v-else class="text-[13.5px] text-[var(--ems-text-regular)]">
                {{ DATA_SCOPE_MAP[row.dataScope as DataScope]?.label || '—' }}
              </span>
            </template>
          </el-table-column>

          <el-table-column label="最后登录" width="146" align="left">
            <template #default="{ row }">
              <span class="text-[13px] text-[var(--ems-text-secondary)] tnum">
                {{ row.lastLoginAt || '—' }}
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

          <!-- 操作列：仅保留详情与编辑，启停与重置密码收进更多菜单并带二次确认 -->
          <el-table-column
            label="操作"
            width="136"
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
                  v-permission="'sys:user:edit'"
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
                        v-if="authStore.hasPermission('sys:user:resetPwd')"
                        :disabled="isProtectedUser(row)"
                        command="resetPwd"
                      >
                        重置密码
                      </el-dropdown-item>
                      <el-dropdown-item
                        v-if="authStore.hasPermission('sys:user:edit')"
                        :disabled="isProtectedUser(row)"
                        command="toggleStatus"
                      >
                        {{ row.status === 1 ? '停用' : '启用' }}
                      </el-dropdown-item>
                      <el-dropdown-item
                        v-if="authStore.hasPermission('sys:user:delete')"
                        :disabled="isProtectedUser(row)"
                        command="delete"
                        divided
                      >
                        <span
                          :class="
                            isProtectedUser(row)
                              ? 'text-[var(--ems-text-muted)]'
                              : 'text-[#DC2626]'
                          "
                        >
                          删除
                        </span>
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

    <UserFormDrawer
      v-model="formDrawerVisible"
      :enterprises="enterprises"
      :enterprise-tree="enterpriseTree"
      :roles="roles"
      :record="editingUser"
      :default-enterprise-id="query.enterpriseId"
      @saved="handleSaved"
    />

    <UserDetailDrawer
      v-model="detailDrawerVisible"
      :user="detailTargetUser"
      :enterprises="enterprises"
      :departments="departments"
      :roles="roles"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox, type ElTree } from 'element-plus'
import { CircleHelp, MoreHorizontal, Search } from 'lucide-vue-next'
import {
  DATA_SCOPE_MAP,
  DATA_SCOPE_OPTIONS,
  DEFAULT_USER_PASSWORD,
  type DataScope,
  type Department,
  type Enterprise,
  type EnterpriseTreeNode,
  type Role,
  type SafeUser,
  type Status
} from '@/types/system'
import { getAllEnterprises, getEnterpriseTree } from '@/api/enterprise'
import { getAllDepartments } from '@/api/department'
import { getRoleList } from '@/api/role'
import {
  deleteUser,
  getAllUsers,
  getUserList,
  resetUserPassword,
  updateUser
} from '@/api/user'
import { useAuthStore } from '@/stores/auth'
import UserFormDrawer from './components/UserFormDrawer.vue'
import UserDetailDrawer from './components/UserDetailDrawer.vue'

interface EntFilterNode {
  id: string
  name: string
  children?: EntFilterNode[]
}

const authStore = useAuthStore()

const entTreeRef = ref<InstanceType<typeof ElTree>>()
const enterpriseFilter = ref('')

const enterprises = ref<Enterprise[]>([])
const enterpriseTree = ref<EnterpriseTreeNode[]>([])
const departments = ref<Department[]>([])
const roles = ref<Role[]>([])
const allUsers = ref<SafeUser[]>([])

const loading = ref(false)
const tableData = ref<SafeUser[]>([])
const total = ref(0)

const query = reactive<{
  enterpriseId: string
  roleId: string
  dataScope: DataScope | ''
  keyword: string
  status: Status | ''
  page: number
  pageSize: number
}>({
  enterpriseId: 'ALL',
  roleId: '',
  dataScope: '',
  keyword: '',
  status: '',
  page: 1,
  pageSize: 10
})

const formDrawerVisible = ref(false)
const editingUser = ref<SafeUser | null>(null)
const detailDrawerVisible = ref(false)
const detailTargetUser = ref<SafeUser | null>(null)

const hasMoreActions = computed(
  () =>
    authStore.hasPermission('sys:user:resetPwd') ||
    authStore.hasPermission('sys:user:edit') ||
    authStore.hasPermission('sys:user:delete')
)

const treeWithAllRoot = computed<EntFilterNode[]>(() => [
  {
    id: 'ALL',
    name: '全部可见单位',
    children: enterpriseTree.value as unknown as EntFilterNode[]
  }
])

const roleMap = computed(() => new Map(roles.value.map((r) => [r.id, r])))
const enterpriseMap = computed(() => new Map(enterprises.value.map((e) => [e.id, e])))
const deptMap = computed(() => new Map(departments.value.map((d) => [d.id, d])))

function isProtectedUser(row: SafeUser): boolean {
  return row.id === 'user-admin' || authStore.currentUser?.id === row.id
}

function getRowClassName({ row }: { row: SafeUser }): string {
  return row.status === 0 ? 'ems-row-disabled' : ''
}

function getSubtreeUserCount(entId: string): number {
  if (entId === 'ALL') return allUsers.value.length
  const allowed = new Set<string>([entId])
  const queue = [entId]
  while (queue.length > 0) {
    const curr = queue.shift()!
    for (const ent of enterprises.value) {
      if (ent.parentId === curr && !allowed.has(ent.id)) {
        allowed.add(ent.id)
        queue.push(ent.id)
      }
    }
  }
  return allUsers.value.filter((u) => allowed.has(u.enterpriseId)).length
}

function formatOrgDept(user: SafeUser): string {
  const entName = enterpriseMap.value.get(user.enterpriseId)?.name || ''
  const deptName = user.deptId ? deptMap.value.get(user.deptId)?.name || '' : ''
  if (entName && deptName) return `${entName} / ${deptName}`
  return entName || deptName || '—'
}

function getRoleName(roleId: string): string {
  return roleMap.value.get(roleId)?.name || '—'
}

function getCustomFactoryTooltip(user: SafeUser): string {
  const names = (user.customFactoryIds || [])
    .map((id) => enterpriseMap.value.get(id)?.name || id)
    .join('、')
  return names ? `授权工厂：${names}` : '未选择工厂'
}

function filterEnterpriseNode(value: string, data: Record<string, unknown>) {
  if (!value.trim()) return true
  const kw = value.trim().toLowerCase()
  return String(data.name || '').toLowerCase().includes(kw)
}

watch(enterpriseFilter, (val) => {
  entTreeRef.value?.filter(val)
})

async function loadMeta() {
  const [ents, entTree, depts, roleList] = await Promise.all([
    getAllEnterprises(),
    getEnterpriseTree(),
    getAllDepartments(),
    getRoleList()
  ])
  enterprises.value = ents
  enterpriseTree.value = entTree
  departments.value = depts
  roles.value = roleList

  await nextTick()
  entTreeRef.value?.setCurrentKey(query.enterpriseId)
}

async function fetchUsers() {
  loading.value = true
  try {
    const [res, flatUsers] = await Promise.all([getUserList(query), getAllUsers()])
    tableData.value = res.list
    total.value = res.total
    allUsers.value = flatUsers
  } finally {
    loading.value = false
  }
}

function handleEnterpriseClick(node: EntFilterNode) {
  if (query.enterpriseId === node.id) return
  query.enterpriseId = node.id
  query.page = 1
  fetchUsers()
}

function handleSearch() {
  query.page = 1
  fetchUsers()
}

function handleReset() {
  query.roleId = ''
  query.dataScope = ''
  query.keyword = ''
  query.status = ''
  query.page = 1
  fetchUsers()
}

function openCreate() {
  editingUser.value = null
  formDrawerVisible.value = true
}

function openEdit(row: SafeUser) {
  editingUser.value = row
  formDrawerVisible.value = true
}

function openDetail(row: SafeUser) {
  detailTargetUser.value = row
  detailDrawerVisible.value = true
}

async function handleResetPwd(row: SafeUser) {
  if (isProtectedUser(row)) {
    ElMessage.warning('内置管理员或当前登录账号不可重置密码')
    return
  }

  try {
    await ElMessageBox.confirm(
      `确认将「${row.realName}（${row.username}）」的密码重置为系统默认密码 ${DEFAULT_USER_PASSWORD}？重置后该账号下次登录须强制修改密码。`,
      '重置密码确认',
      {
        type: 'warning',
        confirmButtonText: '确认重置',
        cancelButtonText: '取消'
      }
    )
    const { defaultPassword } = await resetUserPassword(row.id)
    ElMessage.success(
      `已重置「${row.realName}」密码为默认密码 ${defaultPassword}，下次登录须修改`
    )
    fetchUsers()
  } catch (err) {
    if (err !== 'cancel' && err instanceof Error) {
      ElMessage.error(err.message)
    }
  }
}

function handleMoreCommand(cmd: string, row: SafeUser) {
  if (cmd === 'resetPwd') {
    handleResetPwd(row)
  } else if (cmd === 'toggleStatus') {
    handleToggleStatus(row)
  } else if (cmd === 'delete') {
    handleDelete(row)
  }
}

function handleSaved() {
  authStore.refreshFromDb()
  fetchUsers()
}

async function handleToggleStatus(row: SafeUser) {
  if (isProtectedUser(row)) {
    ElMessage.warning('内置管理员或当前登录账号不可停用')
    return
  }

  const nextStatus: Status = row.status === 1 ? 0 : 1
  const actionText = nextStatus === 1 ? '启用' : '停用'
  const msg =
    nextStatus === 0
      ? `停用后账号「${row.realName}（${row.username}）」将无法登录系统，确认停用？`
      : `确认重新启用账号「${row.realName}（${row.username}）」？`

  try {
    await ElMessageBox.confirm(msg, `${actionText}确认`, {
      type: 'warning',
      confirmButtonText: `确认${actionText}`,
      cancelButtonText: '取消',
      confirmButtonClass: nextStatus === 0 ? 'el-button--danger' : undefined
    })
    await updateUser(row.id, { status: nextStatus })
    ElMessage.success(`已${actionText}「${row.realName}」`)
    fetchUsers()
  } catch (err) {
    if (err !== 'cancel' && err instanceof Error) {
      ElMessage.error(err.message)
    }
  }
}

async function handleDelete(row: SafeUser) {
  if (isProtectedUser(row)) {
    ElMessage.warning('内置管理员或当前登录账号不可删除')
    return
  }

  try {
    await ElMessageBox.confirm(
      `确认删除账号「${row.realName}（${row.username}）」？删除后不可恢复。`,
      '删除确认',
      {
        type: 'warning',
        confirmButtonText: '确认删除',
        cancelButtonText: '取消',
        confirmButtonClass: 'el-button--danger'
      }
    )
    await deleteUser(row.id)
    ElMessage.success('已删除')
    fetchUsers()
  } catch (err) {
    if (err !== 'cancel' && err instanceof Error) {
      ElMessage.error(err.message)
    }
  }
}

onMounted(async () => {
  await loadMeta()
  await fetchUsers()
})
</script>
