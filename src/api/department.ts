import type { Department, DepartmentTreeNode, Status } from '@/types/system'
import { buildTree, formatNow, generateId, loadDb, saveDb, simulateDelay } from '@/mock/db'
import { filterDepartmentsByScope } from '@/mock/dataScope'

export interface DepartmentQuery {
  enterpriseId: string
  keyword?: string
  status?: Status | ''
}

function isDeptDescendant(
  all: Department[],
  sourceId: string,
  targetParentId: string
): boolean {
  const byId = new Map(all.map((d) => [d.id, d]))
  let curr = byId.get(targetParentId)
  while (curr) {
    if (curr.id === sourceId) return true
    if (curr.parentId === '0') break
    curr = byId.get(curr.parentId)
  }
  return false
}

export async function getDepartmentTree(
  query: DepartmentQuery
): Promise<DepartmentTreeNode[]> {
  const db = loadDb()
  let items = filterDepartmentsByScope(
    db.departments.filter((d) => d.enterpriseId === query.enterpriseId),
    db
  )

  if (query.status !== '' && query.status !== undefined) {
    items = items.filter((d) => d.status === query.status)
  }

  if (query.keyword?.trim()) {
    const kw = query.keyword.trim().toLowerCase()
    const matchedIds = new Set(
      items
        .filter(
          (d) =>
            d.name.toLowerCase().includes(kw) ||
            d.code.toLowerCase().includes(kw) ||
            d.leader.toLowerCase().includes(kw)
        )
        .map((d) => d.id)
    )
    const byId = new Map(items.map((d) => [d.id, d]))
    const keepIds = new Set<string>(matchedIds)
    for (const id of matchedIds) {
      let curr = byId.get(id)
      while (curr && curr.parentId !== '0') {
        if (byId.has(curr.parentId)) {
          keepIds.add(curr.parentId)
        }
        curr = byId.get(curr.parentId)
      }
    }
    items = items.filter((d) => keepIds.has(d.id))
  }

  return simulateDelay(buildTree(items) as DepartmentTreeNode[])
}

export async function getAllDepartments(): Promise<Department[]> {
  const db = loadDb()
  return simulateDelay(filterDepartmentsByScope([...db.departments], db))
}

export async function createDepartment(
  payload: Omit<Department, 'id' | 'createdAt'>
): Promise<Department> {
  const db = loadDb()
  const ent = db.enterprises.find((e) => e.id === payload.enterpriseId)
  if (!ent) throw new Error('未找到所属单位')
  if (ent.status === 0 && (payload.status ?? 1) === 1) {
    throw new Error(`所属单位「${ent.name}」处于停用状态，不可新增启用部门`)
  }
  if (payload.parentId && payload.parentId !== '0') {
    const parentDept = db.departments.find((d) => d.id === payload.parentId)
    if (parentDept && parentDept.status === 0 && (payload.status ?? 1) === 1) {
      throw new Error(`上级部门「${parentDept.name}」处于停用状态，不可在其下新建部门`)
    }
  }
  if (
    db.departments.some(
      (d) =>
        d.enterpriseId === payload.enterpriseId &&
        d.code.toLowerCase() === payload.code.trim().toLowerCase()
    )
  ) {
    throw new Error(`同一单位下部门编码「${payload.code}」已存在`)
  }
  const created: Department = {
    ...payload,
    id: generateId('dept'),
    createdAt: formatNow()
  }
  db.departments.push(created)
  saveDb(db)
  return simulateDelay(created)
}

export async function updateDepartment(
  id: string,
  payload: Partial<Omit<Department, 'id' | 'createdAt'>>
): Promise<Department> {
  const db = loadDb()
  const idx = db.departments.findIndex((d) => d.id === id)
  if (idx === -1) throw new Error('未找到对应部门')

  const existing = db.departments[idx]
  if (payload.parentId && payload.parentId !== '0') {
    if (
      payload.parentId === id ||
      isDeptDescendant(db.departments, id, payload.parentId)
    ) {
      throw new Error('上级部门不能选择自身或下属子部门')
    }
  }

  if (
    payload.code &&
    db.departments.some(
      (d) =>
        d.id !== id &&
        d.enterpriseId === existing.enterpriseId &&
        d.code.toLowerCase() === payload.code!.trim().toLowerCase()
    )
  ) {
    throw new Error(`同一单位下部门编码「${payload.code}」已被占用`)
  }

  const nextParentId = payload.parentId ?? existing.parentId
  const nextStatus = payload.status ?? existing.status
  if (nextStatus === 1) {
    const ent = db.enterprises.find((e) => e.id === existing.enterpriseId)
    if (ent && ent.status === 0) {
      throw new Error(`所属单位「${ent.name}」处于停用状态，请先启用所属单位`)
    }
    if (nextParentId !== '0') {
      const parentDept = db.departments.find((d) => d.id === nextParentId)
      if (parentDept && parentDept.status === 0) {
        throw new Error(`上级部门「${parentDept.name}」处于停用状态，请先启用上级部门`)
      }
    }
  }

  db.departments[idx] = { ...existing, ...payload }
  saveDb(db)
  return simulateDelay(db.departments[idx])
}

export async function getDepartmentRelatedCount(id: string): Promise<{
  childDeptCount: number
  activeChildDeptCount: number
  userCount: number
}> {
  const db = loadDb()
  const children = db.departments.filter((d) => d.parentId === id)
  return simulateDelay(
    {
      childDeptCount: children.length,
      activeChildDeptCount: children.filter((d) => d.status === 1).length,
      userCount: db.users.filter((u) => u.deptId === id).length
    },
    40
  )
}

export async function deleteDepartment(id: string): Promise<void> {
  const db = loadDb()
  const hasChildren = db.departments.some((d) => d.parentId === id)
  if (hasChildren) {
    throw new Error('该部门下存在子部门，请先删除或迁移下级部门')
  }
  const boundUsers = db.users.filter((u) => u.deptId === id).length
  if (boundUsers > 0) {
    throw new Error(`该部门下仍关联 ${boundUsers} 名用户，请先调整用户归属后再删除`)
  }
  db.departments = db.departments.filter((d) => d.id !== id)
  saveDb(db)
  return simulateDelay(undefined)
}
