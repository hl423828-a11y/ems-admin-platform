import type { Department, Enterprise, SafeUser, UserAccount } from '@/types/system'
import type { MockDatabase } from './db'

const USER_STORAGE_KEY = 'ems_current_user'

export function getActiveSessionUser(db: MockDatabase): UserAccount | null {
  try {
    const raw =
      localStorage.getItem(USER_STORAGE_KEY) ?? sessionStorage.getItem(USER_STORAGE_KEY)
    if (!raw) return null
    const stored = JSON.parse(raw) as Partial<SafeUser>
    if (!stored?.id) return null
    return db.users.find((u) => u.id === stored.id) || null
  } catch {
    return null
  }
}

export function collectEnterpriseSubtree(
  enterprises: Array<{ id: string; parentId: string }>,
  rootIds: string[]
): Set<string> {
  const result = new Set<string>()
  const queue = [...rootIds]
  for (const id of rootIds) {
    if (id) result.add(id)
  }
  while (queue.length > 0) {
    const curr = queue.shift()!
    for (const ent of enterprises) {
      if (ent.parentId === curr && !result.has(ent.id)) {
        result.add(ent.id)
        queue.push(ent.id)
      }
    }
  }
  return result
}

export interface ScopeFilterContext {
  isAll: boolean
  allowedEnterpriseIds: Set<string>
  deptOnly: boolean
  allowedDeptId: string
}

/**
 * 解析当前登录用户的 4 级数据权限过滤上下文（供组织管理及后续能源业务模块统一复用）
 */
export function resolveSessionScopeContext(db: MockDatabase): ScopeFilterContext {
  const user = getActiveSessionUser(db)
  const role = user ? db.roles.find((r) => r.id === user.roleId) : null
  if (
    !user ||
    user.id === 'user-admin' ||
    role?.code === 'super_admin' ||
    user.dataScope === 'ALL'
  ) {
    return {
      isAll: true,
      allowedEnterpriseIds: new Set(db.enterprises.map((e) => e.id)),
      deptOnly: false,
      allowedDeptId: ''
    }
  }

  if (user.dataScope === 'FACTORY_AND_CHILD') {
    return {
      isAll: false,
      allowedEnterpriseIds: collectEnterpriseSubtree(db.enterprises, [user.enterpriseId]),
      deptOnly: false,
      allowedDeptId: ''
    }
  }

  if (user.dataScope === 'CUSTOM_FACTORY') {
    const seeds = user.customFactoryIds?.length ? user.customFactoryIds : []
    return {
      isAll: false,
      allowedEnterpriseIds: collectEnterpriseSubtree(db.enterprises, seeds),
      deptOnly: false,
      allowedDeptId: ''
    }
  }

  // DEPT: 仅本部门
  return {
    isAll: false,
    allowedEnterpriseIds: new Set(user.enterpriseId ? [user.enterpriseId] : []),
    deptOnly: true,
    allowedDeptId: user.deptId || ''
  }
}

export function filterEnterprisesByScope(
  enterprises: Enterprise[],
  db: MockDatabase
): Enterprise[] {
  const ctx = resolveSessionScopeContext(db)
  if (ctx.isAll) return enterprises
  return enterprises.filter((e) => ctx.allowedEnterpriseIds.has(e.id))
}

export function filterDepartmentsByScope(
  departments: Department[],
  db: MockDatabase
): Department[] {
  const ctx = resolveSessionScopeContext(db)
  if (ctx.isAll) return departments
  return departments.filter((d) => {
    if (!ctx.allowedEnterpriseIds.has(d.enterpriseId)) return false
    if (ctx.deptOnly) {
      return Boolean(ctx.allowedDeptId) && d.id === ctx.allowedDeptId
    }
    return true
  })
}

export function filterUsersByScope<T extends Pick<UserAccount, 'enterpriseId' | 'deptId'>>(
  users: T[],
  db: MockDatabase
): T[] {
  const ctx = resolveSessionScopeContext(db)
  if (ctx.isAll) return users
  return users.filter((u) => {
    if (!ctx.allowedEnterpriseIds.has(u.enterpriseId)) return false
    if (ctx.deptOnly) {
      return Boolean(ctx.allowedDeptId) && u.deptId === ctx.allowedDeptId
    }
    return true
  })
}
