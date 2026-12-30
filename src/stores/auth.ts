import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import {
  resolveUserDataScope,
  type EffectiveDataScope,
  type LoginPayload,
  type Permission,
  type PermissionTreeNode,
  type Role,
  type SafeUser
} from '@/types/system'
import { buildTree, loadDb } from '@/mock/db'
import { loginApi } from '@/api/auth'

const TOKEN_KEY = 'ems_access_token'
const USER_KEY = 'ems_current_user'
const ACTIVE_ROLE_KEY = 'ems_active_role_id'

function readStorage(key: string): string | null {
  return localStorage.getItem(key) ?? sessionStorage.getItem(key)
}

function readStoredUser(): SafeUser | null {
  try {
    const raw = readStorage(USER_KEY)
    return raw ? (JSON.parse(raw) as SafeUser) : null
  } catch {
    return null
  }
}

export const useAuthStore = defineStore('auth', () => {
  const token = ref<string>(readStorage(TOKEN_KEY) || '')
  const currentUser = ref<SafeUser | null>(readStoredUser())

  const roles = ref<Role[]>([])
  const permissions = ref<Permission[]>([])
  const currentRoleId = ref<string>(
    readStorage(ACTIVE_ROLE_KEY) || currentUser.value?.roleId || 'role-super'
  )

  const isAuthenticated = computed(() => Boolean(token.value && currentUser.value))
  const mustChangePassword = computed(() => Boolean(currentUser.value?.mustChangePassword))

  function refreshFromDb() {
    const db = loadDb()
    roles.value = db.roles.filter((r) => r.status === 1)
    permissions.value = db.permissions.filter((p) => p.status === 1)

    if (currentUser.value) {
      const latestUser = db.users.find((u) => u.id === currentUser.value?.id)
      const latestRole = latestUser ? roles.value.find((r) => r.id === latestUser.roleId) : null
      if (!latestUser || latestUser.status !== 1 || !latestRole) {
        logout()
        return
      }
      const { password: _pwd, ...safe } = latestUser
      currentUser.value = safe
      currentRoleId.value = safe.roleId
      const targetStorage = localStorage.getItem(TOKEN_KEY) ? localStorage : sessionStorage
      targetStorage.setItem(USER_KEY, JSON.stringify(safe))
      targetStorage.setItem(ACTIVE_ROLE_KEY, safe.roleId)
    }

    if (!roles.value.some((r) => r.id === currentRoleId.value)) {
      currentRoleId.value = roles.value[0]?.id || 'role-super'
      localStorage.setItem(ACTIVE_ROLE_KEY, currentRoleId.value)
    }
  }

  refreshFromDb()

  const currentRole = computed<Role | undefined>(() =>
    roles.value.find((r) => r.id === currentRoleId.value)
  )

  const effectiveDataScope = computed<EffectiveDataScope>(() =>
    resolveUserDataScope(currentUser.value)
  )

  const currentEnterpriseName = computed(() => {
    if (!currentUser.value) return ''
    const db = loadDb()
    return (
      db.enterprises.find((e) => e.id === currentUser.value?.enterpriseId)?.name ||
      '集团总部'
    )
  })

  const currentDeptName = computed(() => {
    if (!currentUser.value) return ''
    const db = loadDb()
    return db.departments.find((d) => d.id === currentUser.value?.deptId)?.name || ''
  })

  const permissionIdSet = computed<Set<string>>(() => {
    const role = currentRole.value
    if (!role) return new Set()
    if (role.code === 'super_admin') {
      return new Set(permissions.value.map((p) => p.id))
    }
    return new Set(role.permissionIds)
  })

  const permissionCodes = computed<Set<string>>(() => {
    const ids = permissionIdSet.value
    const codes = new Set<string>()
    for (const p of permissions.value) {
      if (ids.has(p.id) && p.permCode) {
        codes.add(p.permCode)
      }
    }
    return codes
  })

  // 侧边栏菜单树（只保留目录 D 和 菜单 M 且 visible=true）
  const menuTree = computed<PermissionTreeNode[]>(() => {
    const ids = permissionIdSet.value
    const visibleItems = permissions.value.filter(
      (p) => (p.type === 'D' || p.type === 'M') && p.visible && ids.has(p.id)
    )
    const tree = buildTree(visibleItems) as PermissionTreeNode[]
    return tree.filter((node) => {
      if (node.type === 'D') {
        return Array.isArray(node.children) && node.children.length > 0
      }
      return true
    })
  })

  function hasPermission(code: string | string[]): boolean {
    if (currentRole.value?.code === 'super_admin') return true
    if (Array.isArray(code)) {
      return code.some((c) => permissionCodes.value.has(c))
    }
    return permissionCodes.value.has(code)
  }

  async function login(payload: LoginPayload): Promise<SafeUser> {
    const res = await loginApi(payload)
    token.value = res.token
    currentUser.value = res.user
    currentRoleId.value = res.user.roleId

    // 清理两个存储槽后再按「记住登录状态」写入
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(USER_KEY)
    localStorage.removeItem(ACTIVE_ROLE_KEY)
    sessionStorage.removeItem(TOKEN_KEY)
    sessionStorage.removeItem(USER_KEY)
    sessionStorage.removeItem(ACTIVE_ROLE_KEY)

    const targetStorage = payload.remember === false ? sessionStorage : localStorage
    targetStorage.setItem(TOKEN_KEY, res.token)
    targetStorage.setItem(USER_KEY, JSON.stringify(res.user))
    targetStorage.setItem(ACTIVE_ROLE_KEY, res.user.roleId)

    refreshFromDb()
    return res.user
  }

  function logout() {
    token.value = ''
    currentUser.value = null
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(USER_KEY)
    localStorage.removeItem(ACTIVE_ROLE_KEY)
    sessionStorage.removeItem(TOKEN_KEY)
    sessionStorage.removeItem(USER_KEY)
    sessionStorage.removeItem(ACTIVE_ROLE_KEY)
  }

  function updateCurrentUser(user: SafeUser) {
    currentUser.value = user
    const targetStorage = localStorage.getItem(TOKEN_KEY) ? localStorage : sessionStorage
    targetStorage.setItem(USER_KEY, JSON.stringify(user))
  }

  return {
    token,
    currentUser,
    isAuthenticated,
    mustChangePassword,
    roles,
    permissions,
    currentRoleId,
    currentRole,
    effectiveDataScope,
    currentEnterpriseName,
    currentDeptName,
    permissionCodes,
    menuTree,
    hasPermission,
    login,
    logout,
    updateCurrentUser,
    refreshFromDb
  }
})

// 开发期热更新 seed / db 时自动同步左侧菜单，无需手动整页刷新
const hot = (import.meta as unknown as { hot?: { accept: (deps: string[], cb: () => void) => void } }).hot
if (hot) {
  hot.accept(['@/mock/db', '@/mock/seed'], () => {
    const store = useAuthStore()
    store.refreshFromDb()
  })
}
