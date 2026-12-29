import type {
  EnergyType,
  EnergyUnitLevel,
  Enterprise,
  EnterpriseOrgType,
  EnterpriseTreeNode,
  IndustryType,
  Status
} from '@/types/system'
import { buildTree, formatNow, generateId, loadDb, saveDb, simulateDelay } from '@/mock/db'
import { filterEnterprisesByScope } from '@/mock/dataScope'

export interface EnterpriseQuery {
  keyword?: string
  status?: Status | ''
  orgType?: EnterpriseOrgType | ''
  industry?: IndustryType | ''
  unitLevel?: EnergyUnitLevel | ''
}

export interface CreateEnterprisePayload {
  parentId: string
  orgType: EnterpriseOrgType
  name: string
  code: string
  energyTypes: EnergyType[]
  contactName: string
  contactPhone?: string
  creditCode?: string
  industry?: IndustryType
  unitLevel?: EnergyUnitLevel
  annualQuotaTce?: number
  region?: string
  address?: string
  sort?: number
  status?: Status
  remark?: string
}

export interface EnterpriseStats {
  total: number
  groupAndSubCount: number
  factoryAndParkCount: number
  keyUnits: number
  activeRootQuotaTce: number
}

function enrichEnterpriseTree(nodes: EnterpriseTreeNode[]): EnterpriseTreeNode[] {
  const walk = (node: EnterpriseTreeNode): { sumQuota: number; facCount: number } => {
    if (!node.children || node.children.length === 0) {
      node.subQuotaSum = 0
      node.childFactoryCount = 0
      return {
        sumQuota: node.status === 1 ? Number(node.annualQuotaTce) || 0 : 0,
        facCount: node.orgType === 'factory' || node.orgType === 'park' ? 1 : 0
      }
    }

    let childQuotaSum = 0
    let childFacSum = 0
    for (const child of node.children) {
      const res = walk(child)
      childQuotaSum += res.sumQuota
      childFacSum += res.facCount
    }

    node.subQuotaSum = childQuotaSum
    node.childFactoryCount = childFacSum

    return {
      sumQuota: childQuotaSum > 0 ? childQuotaSum : node.status === 1 ? Number(node.annualQuotaTce) || 0 : 0,
      facCount: childFacSum + (node.orgType === 'factory' || node.orgType === 'park' ? 1 : 0)
    }
  }

  for (const root of nodes) {
    walk(root)
  }
  return nodes
}

export async function getEnterpriseTree(
  query: EnterpriseQuery = {}
): Promise<EnterpriseTreeNode[]> {
  const db = loadDb()
  let items = filterEnterprisesByScope([...db.enterprises], db)

  const hasFilter =
    Boolean(query.keyword?.trim()) ||
    Boolean(query.orgType) ||
    Boolean(query.industry) ||
    Boolean(query.unitLevel) ||
    (query.status !== '' && query.status !== undefined)

  if (hasFilter) {
    const kw = query.keyword?.trim().toLowerCase() || ''
    const matchedIds = new Set(
      items
        .filter((item) => {
          if (
            kw &&
            !(
              item.name.toLowerCase().includes(kw) ||
              item.code.toLowerCase().includes(kw)
            )
          ) {
            return false
          }
          if (query.orgType && item.orgType !== query.orgType) return false
          if (query.industry && item.industry !== query.industry) return false
          if (query.unitLevel && item.unitLevel !== query.unitLevel) return false
          if (
            query.status !== '' &&
            query.status !== undefined &&
            item.status !== query.status
          ) {
            return false
          }
          return true
        })
        .map((i) => i.id)
    )

    const byId = new Map(items.map((i) => [i.id, i]))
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
    items = items.filter((i) => keepIds.has(i.id))
  }

  const tree = buildTree(items) as EnterpriseTreeNode[]
  return simulateDelay(enrichEnterpriseTree(tree))
}

export async function getAllEnterprises(): Promise<Enterprise[]> {
  const db = loadDb()
  return simulateDelay(filterEnterprisesByScope([...db.enterprises], db))
}

export async function getEnterpriseStats(): Promise<EnterpriseStats> {
  const db = loadDb()
  const scoped = filterEnterprisesByScope([...db.enterprises], db)
  const total = scoped.length
  const groupAndSubCount = scoped.filter(
    (e) => e.orgType === 'group' || e.orgType === 'subsidiary'
  ).length
  const factoryAndParkCount = scoped.filter(
    (e) => e.orgType === 'factory' || e.orgType === 'park'
  ).length
  const keyUnits = scoped.filter((e) => e.unitLevel === 'key_unit').length
  const activeRootQuotaTce = scoped
    .filter((e) => e.parentId === '0' && e.status === 1)
    .reduce((sum, e) => sum + (Number(e.annualQuotaTce) || 0), 0)

  return simulateDelay({
    total,
    groupAndSubCount,
    factoryAndParkCount,
    keyUnits,
    activeRootQuotaTce
  })
}

export async function createEnterprise(
  payload: CreateEnterprisePayload
): Promise<Enterprise> {
  const db = loadDb()
  if (db.enterprises.some((e) => e.code.toLowerCase() === payload.code.trim().toLowerCase())) {
    throw new Error(`单位编码「${payload.code}」已存在`)
  }
  const parentId = payload.parentId || '0'
  if (parentId !== '0') {
    const parent = db.enterprises.find((e) => e.id === parentId)
    if (parent && (parent.orgType === 'factory' || parent.orgType === 'park')) {
      throw new Error(`「${parent.name}」为末端工厂/园区节点，不可挂载下级企业`)
    }
    if (payload.orgType === 'group') {
      throw new Error('集团总部节点仅允许位于顶层，不可挂载在已有单位下')
    }
    if (parent && parent.status === 0 && (payload.status ?? 1) === 1) {
      throw new Error(`上级单位「${parent.name}」处于停用状态，不可在其下新建启用单位`)
    }
  } else if (payload.orgType !== 'group') {
    throw new Error('顶层根节点仅允许创建「集团总部」类型')
  }

  const siblingCount = db.enterprises.filter((e) => e.parentId === parentId).length
  const created: Enterprise = {
    id: generateId('ent'),
    parentId,
    orgType: payload.orgType,
    name: payload.name.trim(),
    code: payload.code.trim().toUpperCase(),
    energyTypes: [...payload.energyTypes],
    contactName: payload.contactName.trim(),
    contactPhone: payload.contactPhone?.trim() || undefined,
    creditCode: payload.creditCode?.trim().toUpperCase() || undefined,
    industry: payload.industry || undefined,
    unitLevel: payload.unitLevel || undefined,
    annualQuotaTce:
      payload.annualQuotaTce === undefined || payload.annualQuotaTce === null
        ? undefined
        : Number(payload.annualQuotaTce),
    region: payload.region?.trim() || undefined,
    address: payload.address?.trim() || undefined,
    sort: payload.sort ?? siblingCount + 1,
    status: payload.status ?? 1,
    remark: payload.remark?.trim() || undefined,
    createdAt: formatNow()
  }
  db.enterprises.push(created)
  saveDb(db)
  return simulateDelay(created)
}

function isDescendant(
  all: Enterprise[],
  sourceId: string,
  targetParentId: string
): boolean {
  const byId = new Map(all.map((e) => [e.id, e]))
  let curr = byId.get(targetParentId)
  while (curr) {
    if (curr.id === sourceId) return true
    if (curr.parentId === '0') break
    curr = byId.get(curr.parentId)
  }
  return false
}

export async function updateEnterprise(
  id: string,
  payload: Partial<Omit<Enterprise, 'id' | 'createdAt'>>
): Promise<Enterprise> {
  const db = loadDb()
  const idx = db.enterprises.findIndex((e) => e.id === id)
  if (idx === -1) throw new Error('未找到对应单位记录')

  if (payload.parentId && payload.parentId !== '0') {
    if (payload.parentId === id || isDescendant(db.enterprises, id, payload.parentId)) {
      throw new Error('上级单位不能选择自身或下属子公司/工厂')
    }
    const targetParent = db.enterprises.find((e) => e.id === payload.parentId)
    if (
      targetParent &&
      (targetParent.orgType === 'factory' || targetParent.orgType === 'park')
    ) {
      throw new Error(`「${targetParent.name}」为末端工厂/园区节点，不可作为上级单位`)
    }
  }

  const nextOrgType = payload.orgType ?? db.enterprises[idx].orgType
  const nextParentId = payload.parentId ?? db.enterprises[idx].parentId
  if (nextParentId !== '0' && nextOrgType === 'group') {
    throw new Error('非顶层节点不可设置为「集团总部」类型')
  }
  if (
    (nextOrgType === 'factory' || nextOrgType === 'park') &&
    db.enterprises.some((e) => e.parentId === id)
  ) {
    throw new Error('该单位存在下级节点，不可修改为末端工厂/园区类型')
  }

  const nextStatus = payload.status ?? db.enterprises[idx].status
  if (nextParentId !== '0' && nextStatus === 1) {
    const parent = db.enterprises.find((e) => e.id === nextParentId)
    if (parent && parent.status === 0) {
      throw new Error(`上级单位「${parent.name}」处于停用状态，请先启用上级单位`)
    }
  }

  if (
    payload.code &&
    db.enterprises.some(
      (e) => e.id !== id && e.code.toLowerCase() === payload.code!.trim().toLowerCase()
    )
  ) {
    throw new Error(`单位编码「${payload.code}」已被其他单位占用`)
  }

  db.enterprises[idx] = { ...db.enterprises[idx], ...payload }
  saveDb(db)
  return simulateDelay(db.enterprises[idx])
}

export async function getEnterpriseRelatedCount(id: string): Promise<{
  childEnterpriseCount: number
  activeChildEnterpriseCount: number
  deptCount: number
  userCount: number
}> {
  const db = loadDb()
  const children = db.enterprises.filter((e) => e.parentId === id)
  const childEnterpriseCount = children.length
  const activeChildEnterpriseCount = children.filter((e) => e.status === 1).length
  const deptCount = db.departments.filter((d) => d.enterpriseId === id).length
  const userCount = db.users.filter((u) => u.enterpriseId === id).length
  return simulateDelay(
    { childEnterpriseCount, activeChildEnterpriseCount, deptCount, userCount },
    40
  )
}

export async function deleteEnterprise(id: string): Promise<void> {
  const db = loadDb()
  const hasChildren = db.enterprises.some((e) => e.parentId === id)
  if (hasChildren) {
    throw new Error('该节点下存在下属子公司或工厂，请先删除或迁移下级单位')
  }
  const boundUsers = db.users.filter((u) => u.enterpriseId === id).length
  if (boundUsers > 0) {
    throw new Error(`该单位下仍关联 ${boundUsers} 名用户，请先调整用户归属后再删除`)
  }
  db.enterprises = db.enterprises.filter((e) => e.id !== id)
  db.departments = db.departments.filter((d) => d.enterpriseId !== id)
  // 清理用户中对该工厂的指定数据权限引用
  for (const user of db.users) {
    if (user.customFactoryIds?.length) {
      user.customFactoryIds = user.customFactoryIds.filter((fid) => fid !== id)
    }
  }
  saveDb(db)
  return simulateDelay(undefined)
}
