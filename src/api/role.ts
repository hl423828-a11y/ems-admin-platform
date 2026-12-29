import type { Role, Status } from '@/types/system'
import { formatNow, generateId, loadDb, saveDb, simulateDelay } from '@/mock/db'

export interface RoleQuery {
  keyword?: string
  status?: Status | ''
}

export async function getRoleList(query: RoleQuery = {}): Promise<Role[]> {
  const db = loadDb()
  let list = [...db.roles].sort((a, b) => a.sort - b.sort)

  if (query.keyword?.trim()) {
    const kw = query.keyword.trim().toLowerCase()
    list = list.filter(
      (r) =>
        r.name.toLowerCase().includes(kw) ||
        r.code.toLowerCase().includes(kw) ||
        (r.description || '').toLowerCase().includes(kw)
    )
  }
  if (query.status !== '' && query.status !== undefined) {
    list = list.filter((r) => r.status === query.status)
  }

  return simulateDelay(list)
}

export async function createRole(
  payload: Omit<Role, 'id' | 'createdAt' | 'permissionIds'>
): Promise<Role> {
  const db = loadDb()
  if (db.roles.some((r) => r.code.toLowerCase() === payload.code.trim().toLowerCase())) {
    throw new Error(`角色编码「${payload.code}」已存在`)
  }
  const created: Role = {
    ...payload,
    id: generateId('role'),
    permissionIds: ['perm-dashboard'],
    createdAt: formatNow()
  }
  db.roles.push(created)
  saveDb(db)
  return simulateDelay(created)
}

export async function updateRole(
  id: string,
  payload: Partial<Omit<Role, 'id' | 'createdAt'>>
): Promise<Role> {
  const db = loadDb()
  const idx = db.roles.findIndex((r) => r.id === id)
  if (idx === -1) throw new Error('未找到对应角色')

  const existing = db.roles[idx]
  if (existing.isBuiltin && payload.status === 0) {
    throw new Error('内置超级管理员角色受系统保护，不允许停用')
  }

  if (
    payload.code &&
    db.roles.some(
      (r) => r.id !== id && r.code.toLowerCase() === payload.code!.trim().toLowerCase()
    )
  ) {
    throw new Error(`角色编码「${payload.code}」已被占用`)
  }

  db.roles[idx] = { ...existing, ...payload }
  saveDb(db)
  return simulateDelay(db.roles[idx])
}

export async function assignRolePermissions(
  id: string,
  permissionIds: string[]
): Promise<Role> {
  return updateRole(id, { permissionIds })
}

export async function deleteRole(id: string): Promise<void> {
  const db = loadDb()
  const target = db.roles.find((r) => r.id === id)
  if (!target) return
  if (target.isBuiltin) {
    throw new Error('内置超级管理员角色受系统保护，不允许删除')
  }
  const boundCount = db.users.filter((u) => u.roleId === id).length
  if (boundCount > 0) {
    throw new Error(`该角色已关联 ${boundCount} 名用户，请先调整用户角色后再删除`)
  }
  db.roles = db.roles.filter((r) => r.id !== id)
  saveDb(db)
  return simulateDelay(undefined)
}
