import {
  DEFAULT_USER_PASSWORD,
  type DataScope,
  type PageResult,
  type SafeUser,
  type Status,
  type UserAccount
} from '@/types/system'
import { formatNow, generateId, loadDb, saveDb, simulateDelay } from '@/mock/db'
import {
  collectEnterpriseSubtree,
  filterUsersByScope,
  getActiveSessionUser,
  resolveSessionScopeContext
} from '@/mock/dataScope'
import type { MockDatabase } from '@/mock/db'

export interface UserQuery {
  enterpriseId?: string // '' 或 'ALL' 表示全部；选中集团/事业部时自动包含下属工厂
  roleId?: string
  dataScope?: DataScope | ''
  keyword?: string
  status?: Status | ''
  page?: number
  pageSize?: number
}

function toSafeUser(user: UserAccount): SafeUser {
  const { password: _pwd, ...safe } = user
  return safe
}

export async function getUserList(
  query: UserQuery = {}
): Promise<PageResult<SafeUser>> {
  const db = loadDb()
  let list = filterUsersByScope(db.users.map(toSafeUser), db)

  if (query.enterpriseId && query.enterpriseId !== 'ALL') {
    const allowedEntIds = collectEnterpriseSubtree(db.enterprises, [query.enterpriseId])
    list = list.filter((u) => allowedEntIds.has(u.enterpriseId))
  }

  if (query.roleId) {
    list = list.filter((u) => u.roleId === query.roleId)
  }

  if (query.dataScope) {
    list = list.filter((u) => u.dataScope === query.dataScope)
  }

  if (query.status !== '' && query.status !== undefined) {
    list = list.filter((u) => u.status === query.status)
  }

  if (query.keyword?.trim()) {
    const kw = query.keyword.trim().toLowerCase()
    list = list.filter(
      (u) =>
        u.username.toLowerCase().includes(kw) ||
        u.realName.toLowerCase().includes(kw) ||
        (u.phone || '').toLowerCase().includes(kw) ||
        u.title.toLowerCase().includes(kw) ||
        (u.email || '').toLowerCase().includes(kw)
    )
  }

  const total = list.length
  const page = query.page ?? 1
  const pageSize = query.pageSize ?? 10
  const start = (page - 1) * pageSize
  const paged = list.slice(start, start + pageSize)

  return simulateDelay({ list: paged, total, page, pageSize })
}

export async function getAllUsers(): Promise<SafeUser[]> {
  const db = loadDb()
  return simulateDelay(filterUsersByScope(db.users.map(toSafeUser), db))
}

function assertUserPayloadAllowed(
  db: MockDatabase,
  payload: Partial<Pick<UserAccount, 'enterpriseId' | 'deptId' | 'roleId' | 'dataScope' | 'customFactoryIds'>>,
  existing?: UserAccount
) {
  const entId = payload.enterpriseId ?? existing?.enterpriseId
  if (entId && (!existing || entId !== existing.enterpriseId)) {
    const ent = db.enterprises.find((e) => e.id === entId)
    if (!ent || ent.status === 0) {
      throw new Error('不可分配已停用的单位，请重新选择')
    }
  }

  const deptId = payload.deptId ?? existing?.deptId
  if (deptId && (!existing || deptId !== existing.deptId)) {
    const dept = db.departments.find((d) => d.id === deptId)
    if (!dept || dept.status === 0) {
      throw new Error('不可分配已停用的部门，请重新选择')
    }
  }

  const roleId = payload.roleId ?? existing?.roleId
  if (roleId && (!existing || roleId !== existing.roleId)) {
    const role = db.roles.find((r) => r.id === roleId)
    if (!role || role.status === 0) {
      throw new Error('不可分配已停用的业务角色，请重新选择')
    }
  }

  const operator = getActiveSessionUser(db)
  if (!operator) return
  const opCtx = resolveSessionScopeContext(db)
  const targetScope = payload.dataScope ?? existing?.dataScope ?? 'FACTORY_AND_CHILD'

  if (!opCtx.isAll && targetScope === 'ALL') {
    throw new Error('当前账号无权授予「全部」数据权限')
  }
  if (opCtx.deptOnly && targetScope !== 'DEPT') {
    throw new Error('当前账号仅可授予「仅本部门」数据权限')
  }
  if (targetScope === 'CUSTOM_FACTORY' && !opCtx.isAll) {
    const factoryIds = payload.customFactoryIds ?? existing?.customFactoryIds ?? []
    if (factoryIds.some((fid) => !opCtx.allowedEnterpriseIds.has(fid))) {
      throw new Error('不可授予超出当前账号数据权限范围的工厂')
    }
  }
}

export async function createUser(
  payload: Omit<UserAccount, 'id' | 'createdAt' | 'lastLoginAt' | 'password' | 'mustChangePassword'> & {
    password?: string
  }
): Promise<SafeUser> {
  const db = loadDb()
  if (
    db.users.some(
      (u) => u.username.toLowerCase() === payload.username.trim().toLowerCase()
    )
  ) {
    throw new Error(`登录账号「${payload.username}」已存在`)
  }

  assertUserPayloadAllowed(db, payload)

  const dataScope: DataScope = payload.dataScope || 'FACTORY_AND_CHILD'
  const created: UserAccount = {
    ...payload,
    username: payload.username.trim(),
    password: payload.password || DEFAULT_USER_PASSWORD,
    mustChangePassword: true,
    dataScope,
    customFactoryIds:
      dataScope === 'CUSTOM_FACTORY' ? [...(payload.customFactoryIds || [])] : [],
    id: generateId('user'),
    createdAt: formatNow()
  }
  db.users.push(created)
  saveDb(db)
  return simulateDelay(toSafeUser(created))
}

export async function updateUser(
  id: string,
  payload: Partial<Omit<UserAccount, 'id' | 'createdAt' | 'password'>>
): Promise<SafeUser> {
  const db = loadDb()
  const idx = db.users.findIndex((u) => u.id === id)
  if (idx === -1) throw new Error('未找到对应用户账号')

  const existing = db.users[idx]
  if (existing.id === 'user-admin' && payload.status === 0) {
    throw new Error('内置超级管理员账号受系统保护，不允许停用')
  }

  if (
    payload.username &&
    db.users.some(
      (u) =>
        u.id !== id &&
        u.username.toLowerCase() === payload.username!.trim().toLowerCase()
    )
  ) {
    throw new Error(`登录账号「${payload.username}」已被占用`)
  }

  assertUserPayloadAllowed(db, payload, existing)

  const next: UserAccount = { ...existing, ...payload }
  if (next.dataScope !== 'CUSTOM_FACTORY') {
    next.customFactoryIds = []
  }

  db.users[idx] = next
  saveDb(db)
  return simulateDelay(toSafeUser(db.users[idx]))
}

export async function resetUserPassword(id: string): Promise<{ defaultPassword: string }> {
  const db = loadDb()
  if (id === 'user-admin') {
    throw new Error('内置超级管理员账号受系统保护，不允许重置密码')
  }
  const target = db.users.find((u) => u.id === id)
  if (!target) throw new Error('未找到对应用户账号')
  target.password = DEFAULT_USER_PASSWORD
  target.mustChangePassword = true
  saveDb(db)
  return simulateDelay({ defaultPassword: DEFAULT_USER_PASSWORD })
}

export async function deleteUser(id: string): Promise<void> {
  const db = loadDb()
  if (id === 'user-admin') {
    throw new Error('内置超级管理员账号受系统保护，不允许删除')
  }
  db.users = db.users.filter((u) => u.id !== id)
  saveDb(db)
  return simulateDelay(undefined)
}
