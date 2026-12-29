import type { Permission, PermissionTreeNode } from '@/types/system'
import { buildTree, loadDb, simulateDelay } from '@/mock/db'

export async function getPermissionTree(): Promise<PermissionTreeNode[]> {
  const db = loadDb()
  const items = db.permissions.filter((p) => p.status === 1)
  return simulateDelay(buildTree(items) as PermissionTreeNode[])
}

export async function getAllPermissions(): Promise<Permission[]> {
  const db = loadDb()
  return simulateDelay(db.permissions.filter((p) => p.status === 1))
}
