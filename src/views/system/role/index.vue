<template>
  <div class="space-y-4">
    <!-- 页面标题行 -->
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-1.5">
        <h1 class="ems-page-title">角色管理</h1>
        <el-tooltip
          content="定义业务岗位角色并分配功能菜单与操作按钮权限（数据范围在用户管理中独立配置）"
          placement="right"
        >
          <CircleHelp
            :size="14"
            :stroke-width="1.5"
            class="text-[var(--ems-text-muted)] cursor-help"
          />
        </el-tooltip>
      </div>

      <el-button v-permission="'sys:role:add'" type="primary" @click="openCreate">
        新增角色
      </el-button>
    </div>

    <!-- 全局 DataTable + FilterBar -->
    <DataTable
      :data="roles"
      :loading="loading"
      :total="roles.length"
      total-unit="个角色"
      :row-class-name="getRowClassName"
      max-height="calc(100vh - 256px)"
      empty-text="暂无匹配的角色"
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
            placeholder="搜索角色名称或编码"
            clearable
            class="!w-64"
            @keyup.enter="fetchData"
            @clear="fetchData"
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
            @change="fetchData"
          >
            <el-option label="启用" :value="1" />
            <el-option label="停用" :value="0" />
          </el-select>

          <template #extra>
            <span>共 {{ roles.length }} 条</span>
          </template>
        </FilterBar>
      </template>

      <el-table-column prop="name" label="角色名称" min-width="160" align="left" show-overflow-tooltip>
        <template #default="{ row }">
          <span
            class="text-[14px] font-medium"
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

      <el-table-column prop="code" label="角色编码" width="156" align="left" show-overflow-tooltip>
        <template #default="{ row }">
          <span class="text-[13px] font-mono text-[var(--ems-text-secondary)] tnum">
            {{ row.code }}
          </span>
        </template>
      </el-table-column>

      <el-table-column
        label="功能权限"
        width="112"
        align="right"
        class-name="ems-col-num"
      >
        <template #default="{ row }">
          <span class="tnum text-[13.5px] text-[var(--ems-text-primary)]">
            {{ row.isBuiltin ? totalPermCount : row.permissionIds.length }}
          </span>
          <span class="tnum text-[12px] text-[var(--ems-text-muted)]"> / {{ totalPermCount }}</span>
        </template>
      </el-table-column>

      <el-table-column
        label="关联用户"
        width="100"
        align="right"
        class-name="ems-col-num"
      >
        <template #default="{ row }">
          <span class="tnum text-[13.5px] text-[var(--ems-text-primary)]">
            {{ roleUserCountMap.get(row.id) || 0 }}
          </span>
          <span class="text-[12px] text-[var(--ems-text-muted)] ml-1">人</span>
        </template>
      </el-table-column>

      <el-table-column prop="description" label="描述" min-width="220" align="left" show-overflow-tooltip>
        <template #default="{ row }">
          <span class="text-[13px] text-[var(--ems-text-secondary)]">
            {{ row.description || '—' }}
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
        width="160"
        fixed="right"
        align="left"
        class-name="ems-col-action"
      >
        <template #default="{ row }">
          <div class="inline-flex items-center gap-1.5">
            <el-button
              v-permission="'sys:role:assign'"
              link
              type="primary"
              size="small"
              @click="openAssignPerm(row)"
            >
              功能权限
            </el-button>
            <el-button
              v-permission="'sys:role:edit'"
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
                    v-if="authStore.hasPermission('sys:role:edit')"
                    :disabled="row.isBuiltin || row.id === authStore.currentRoleId"
                    command="toggleStatus"
                  >
                    {{ row.status === 1 ? '停用' : '启用' }}
                  </el-dropdown-item>
                  <el-dropdown-item
                    v-if="authStore.hasPermission('sys:role:delete')"
                    :disabled="row.isBuiltin"
                    command="delete"
                    divided
                  >
                    <span :class="row.isBuiltin ? 'text-[var(--ems-text-muted)]' : 'text-[#DC2626]'">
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

    <RoleFormDrawer
      v-model="formDrawerVisible"
      :record="editingRole"
      @saved="handleSaved"
    />

    <AssignPermissionDrawer
      v-model="permDrawerVisible"
      :role="assignTargetRole"
      @saved="handleSaved"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { CircleHelp, MoreHorizontal, Search } from 'lucide-vue-next'
import type { Role, SafeUser, Status } from '@/types/system'
import { getAllPermissions } from '@/api/permission'
import { deleteRole, getRoleList, updateRole } from '@/api/role'
import { getAllUsers } from '@/api/user'
import { useAuthStore } from '@/stores/auth'
import RoleFormDrawer from './components/RoleFormDrawer.vue'
import AssignPermissionDrawer from './components/AssignPermissionDrawer.vue'

const authStore = useAuthStore()

const loading = ref(false)
const roles = ref<Role[]>([])
const allUsers = ref<SafeUser[]>([])
const totalPermCount = ref(0)

const query = reactive<{
  keyword: string
  status: Status | ''
}>({
  keyword: '',
  status: ''
})

const formDrawerVisible = ref(false)
const editingRole = ref<Role | null>(null)
const permDrawerVisible = ref(false)
const assignTargetRole = ref<Role | null>(null)

const hasMoreActions = computed(
  () =>
    authStore.hasPermission('sys:role:edit') ||
    authStore.hasPermission('sys:role:delete')
)

const roleUserCountMap = computed(() => {
  const map = new Map<string, number>()
  for (const u of allUsers.value) {
    map.set(u.roleId, (map.get(u.roleId) || 0) + 1)
  }
  return map
})

function getRowClassName({ row }: { row: Role }) {
  return row.status === 0 ? 'ems-row-disabled' : ''
}

async function fetchData() {
  loading.value = true
  try {
    const [roleList, permList, userList] = await Promise.all([
      getRoleList(query),
      getAllPermissions(),
      getAllUsers()
    ])
    roles.value = roleList
    totalPermCount.value = permList.length
    allUsers.value = userList
  } finally {
    loading.value = false
  }
}

function handleReset() {
  query.keyword = ''
  query.status = ''
  fetchData()
}

function openCreate() {
  editingRole.value = null
  formDrawerVisible.value = true
}

function openEdit(row: Role) {
  editingRole.value = row
  formDrawerVisible.value = true
}

function openAssignPerm(row: Role) {
  assignTargetRole.value = row
  permDrawerVisible.value = true
}

function handleMoreCommand(cmd: string, row: Role) {
  if (cmd === 'toggleStatus') {
    handleToggleStatus(row)
  } else if (cmd === 'delete') {
    handleDelete(row)
  }
}

function handleSaved() {
  authStore.refreshFromDb()
  fetchData()
}

async function handleToggleStatus(row: Role) {
  if (row.isBuiltin) {
    ElMessage.warning('内置超级管理员角色不可停用')
    return
  }
  if (row.id === authStore.currentRoleId && row.status === 1) {
    ElMessage.warning('不可停用当前登录账号正在使用的角色')
    return
  }

  const nextStatus: Status = row.status === 1 ? 0 : 1
  const actionText = nextStatus === 1 ? '启用' : '停用'
  const boundUsers = roleUserCountMap.value.get(row.id) || 0
  const msg =
    nextStatus === 0
      ? boundUsers > 0
        ? `角色「${row.name}」已关联 ${boundUsers} 名用户，停用后关联账号将无法登录，确认停用？`
        : `确认停用角色「${row.name}」？`
      : `确认重新启用角色「${row.name}」？`

  try {
    await ElMessageBox.confirm(msg, `${actionText}确认`, {
      type: 'warning',
      confirmButtonText: `确认${actionText}`,
      cancelButtonText: '取消',
      confirmButtonClass: nextStatus === 0 ? 'el-button--danger' : undefined
    })
    await updateRole(row.id, { status: nextStatus })
    authStore.refreshFromDb()
    ElMessage.success(`已${actionText}「${row.name}」`)
    fetchData()
  } catch (err) {
    if (err !== 'cancel' && err instanceof Error) {
      ElMessage.error(err.message)
    }
  }
}

async function handleDelete(row: Role) {
  if (row.isBuiltin) {
    ElMessage.warning('内置角色不可删除')
    return
  }

  try {
    await ElMessageBox.confirm(`确认删除角色「${row.name}」？删除后不可恢复。`, '删除确认', {
      type: 'warning',
      confirmButtonText: '确认删除',
      cancelButtonText: '取消',
      confirmButtonClass: 'el-button--danger'
    })
    await deleteRole(row.id)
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
