import type {
  Department,
  Enterprise,
  Permission,
  Role,
  UserAccount
} from '@/types/system'
import {
  SEED_DEPARTMENTS,
  SEED_ENTERPRISES,
  SEED_PERMISSIONS,
  SEED_ROLES,
  SEED_USERS
} from './seed'

const STORAGE_KEY = 'ems_platform_mock_db_v10'

export interface MockDatabase {
  enterprises: Enterprise[]
  departments: Department[]
  permissions: Permission[]
  roles: Role[]
  users: UserAccount[]
}

function clone<T>(data: T): T {
  return JSON.parse(JSON.stringify(data))
}

function getInitialDb(): MockDatabase {
  return {
    enterprises: clone(SEED_ENTERPRISES),
    departments: clone(SEED_DEPARTMENTS),
    permissions: clone(SEED_PERMISSIONS),
    roles: clone(SEED_ROLES),
    users: clone(SEED_USERS)
  }
}

export function loadDb(): MockDatabase {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      const initial = getInitialDb()
      saveDb(initial)
      return initial
    }
    const parsed = JSON.parse(raw) as Partial<MockDatabase>
    const hasValidSchema =
      Array.isArray(parsed.enterprises) &&
      Array.isArray(parsed.departments) &&
      Array.isArray(parsed.permissions) &&
      Array.isArray(parsed.roles) &&
      Array.isArray(parsed.users) &&
      parsed.users.every((u) => Boolean(u.dataScope)) &&
      !parsed.permissions.some((p) => p.id === 'perm-menu') &&
      parsed.permissions.some((p) => p.id === 'perm-portal-manual-reading') &&
      parsed.permissions.some((p) => p.id === 'perm-energy-area' && p.name === '区域管理') &&
      parsed.permissions.some((p) => p.id === 'perm-energy-binding' && p.name === '计量关联') &&
      parsed.permissions.some((p) => p.id === 'perm-portal-flow')

    if (!hasValidSchema) {
      const initial = getInitialDb()
      saveDb(initial)
      return initial
    }
    const db = parsed as MockDatabase
    // 静态功能权限树始终以代码 SEED_PERMISSIONS 为唯一真源，避免菜单名/权限码被旧缓存锁死
    db.permissions = clone(SEED_PERMISSIONS)
    return db
  } catch {
    const initial = getInitialDb()
    saveDb(initial)
    return initial
  }
}

export function saveDb(db: MockDatabase): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db))
}

export function resetDb(): MockDatabase {
  const initial = getInitialDb()
  saveDb(initial)
  return initial
}

export function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
}

export function formatNow(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function simulateDelay<T>(result: T, ms = 120): Promise<T> {
  return new Promise((resolve) => {
    setTimeout(() => resolve(clone(result)), ms)
  })
}

export function buildTree<T extends { id: string; parentId: string; sort: number }>(
  items: T[]
): Array<T & { children?: Array<T & { children?: any[] }> }> {
  const map = new Map<string, T & { children?: any[] }>()
  const roots: Array<T & { children?: any[] }> = []

  const sorted = [...items].sort((a, b) => a.sort - b.sort)

  for (const item of sorted) {
    map.set(item.id, { ...item })
  }

  for (const item of sorted) {
    const node = map.get(item.id)!
    if (item.parentId === '0' || !map.has(item.parentId)) {
      roots.push(node)
    } else {
      const parent = map.get(item.parentId)!
      if (!parent.children) parent.children = []
      parent.children.push(node)
    }
  }

  return roots
}
