export type Status = 0 | 1

export type EnergyType = 'electricity' | 'water' | 'gas'

export type IndustryType =
  | '智能制造'
  | '工业园区'
  | '商业综合体'
  | '数据中心'
  | '新能源场站'
  | '公共建筑'

export type EnergyUnitLevel = 'key_unit' | 'normal_unit' | 'demo_unit'

// 单集团多工厂核算层级：集团总部 -> 分子公司/事业部 -> 工厂基地 / 园区场站
export type EnterpriseOrgType = 'group' | 'subsidiary' | 'factory' | 'park'

export interface Enterprise {
  id: string
  parentId: string // '0' 表示集团总部根节点
  orgType: EnterpriseOrgType
  name: string
  code: string
  creditCode?: string
  industry?: IndustryType
  unitLevel?: EnergyUnitLevel
  energyTypes: EnergyType[]
  annualQuotaTce?: number // 本级年度综合能耗指标（吨标准煤 tce），留空表示未设置
  region?: string
  address?: string
  contactName: string
  contactPhone?: string
  sort: number
  status: Status
  remark?: string
  createdAt: string // YYYY-MM-DD HH:mm
}

export interface EnterpriseTreeNode extends Enterprise {
  children?: EnterpriseTreeNode[]
  subQuotaSum?: number
  childFactoryCount?: number
}

// 厂内组织与用能空间类型（与企业层级清晰解耦）
export type DeptType = 'department' | 'workshop' | 'utility'

export interface Department {
  id: string
  enterpriseId: string
  parentId: string // '0' for root
  name: string
  code: string
  type: DeptType
  leader: string
  phone?: string
  email?: string
  sort: number
  status: Status
  createdAt: string // YYYY-MM-DD HH:mm
}

export interface DepartmentTreeNode extends Department {
  children?: DepartmentTreeNode[]
}

export type PermissionType = 'D' | 'M' | 'B' // D: 目录, M: 菜单, B: 按钮

export interface Permission {
  id: string
  parentId: string // '0' for root
  type: PermissionType
  name: string
  permCode: string
  path?: string
  component?: string
  icon?: string
  sort: number
  visible: boolean
  status: Status
  createdAt: string // YYYY-MM-DD HH:mm
}

export interface PermissionTreeNode extends Permission {
  children?: PermissionTreeNode[]
}

/**
 * 与行政归属部门、功能角色完全正交的 4 级数据权限（单一真源归口在用户维度）：
 * - ALL: 全部（全集团及所有下属工厂与部门）
 * - FACTORY_AND_CHILD: 本工厂及下级（用户归属工厂/事业部及所有下级车间与部门）
 * - CUSTOM_FACTORY: 指定工厂（跨厂勾选指定工厂/园区节点，不受行政归属部门限制）
 * - DEPT: 仅本部门（仅限用户归属部门/车间）
 */
export type DataScope = 'ALL' | 'FACTORY_AND_CHILD' | 'CUSTOM_FACTORY' | 'DEPT'

/**
 * 业务角色（纯粹管理功能菜单与按钮操作权限）
 */
export interface Role {
  id: string
  name: string
  code: string
  permissionIds: string[]
  sort: number
  status: Status
  isBuiltin?: boolean
  description?: string
  createdAt: string // YYYY-MM-DD HH:mm
}

/**
 * 用户账号（三权正交：行政归属 + 功能角色 + 数据权限）
 */
export const DEFAULT_USER_PASSWORD = 'Hnems@2026'

export interface UserAccount {
  id: string
  username: string
  password: string
  realName: string
  title: string
  // 1. 行政归属
  enterpriseId: string
  deptId: string
  // 2. 功能角色
  roleId: string
  // 3. 数据权限（与行政归属解耦）
  dataScope: DataScope
  customFactoryIds: string[]
  mustChangePassword?: boolean
  phone?: string
  email?: string
  status: Status
  lastLoginAt?: string // YYYY-MM-DD HH:mm
  createdAt: string // YYYY-MM-DD HH:mm
}

export type SafeUser = Omit<UserAccount, 'password'>

export interface EffectiveDataScope {
  scope: DataScope
  factoryIds: string[]
}

export function resolveUserDataScope(
  user?: Pick<UserAccount, 'dataScope' | 'customFactoryIds'> | null
): EffectiveDataScope {
  const scope: DataScope = user?.dataScope || 'DEPT'
  return {
    scope,
    factoryIds: scope === 'CUSTOM_FACTORY' ? user?.customFactoryIds || [] : []
  }
}

export interface LoginPayload {
  username: string
  password: string
  remember?: boolean
}

export interface LoginResult {
  token: string
  user: SafeUser
}

export interface PageResult<T> {
  list: T[]
  total: number
  page: number
  pageSize: number
}

// 字典常量配置
export const INDUSTRY_OPTIONS: IndustryType[] = [
  '智能制造',
  '工业园区',
  '商业综合体',
  '数据中心',
  '新能源场站',
  '公共建筑'
]

export const ENTERPRISE_ORG_TYPE_MAP: Record<
  EnterpriseOrgType,
  { label: string; shortLabel: string }
> = {
  group: { label: '集团总部', shortLabel: '集团' },
  subsidiary: { label: '分子公司', shortLabel: '子司' },
  factory: { label: '工厂基地', shortLabel: '工厂' },
  park: { label: '园区场站', shortLabel: '园区' }
}

export const ENERGY_TYPE_MAP: Record<
  EnergyType,
  { label: string; color: string; bg: string }
> = {
  electricity: { label: '电力', color: '#0284c7', bg: '#e0f2fe' },
  water: { label: '用水', color: '#0891b2', bg: '#cffafe' },
  gas: { label: '天然气', color: '#d97706', bg: '#fef3c7' }
}

export const UNIT_LEVEL_MAP: Record<EnergyUnitLevel, { label: string }> = {
  key_unit: { label: '重点用能单位' },
  normal_unit: { label: '一般用能单位' },
  demo_unit: { label: '零碳示范单位' }
}

export const DEPT_TYPE_MAP: Record<DeptType, { label: string }> = {
  department: { label: '职能部门' },
  workshop: { label: '车间产线' },
  utility: { label: '动力站房' }
}

export const PERM_TYPE_MAP: Record<PermissionType, { label: string }> = {
  D: { label: '目录' },
  M: { label: '菜单' },
  B: { label: '按钮' }
}

export const DATA_SCOPE_OPTIONS: Array<{
  value: DataScope
  label: string
  desc: string
}> = [
  {
    value: 'ALL',
    label: '全部',
    desc: '可访问集团及下属所有工厂、车间与部门数据'
  },
  {
    value: 'FACTORY_AND_CHILD',
    label: '本工厂及下级',
    desc: '可访问归属工厂/事业部及其下辖全部车间与部门数据'
  },
  {
    value: 'CUSTOM_FACTORY',
    label: '指定工厂',
    desc: '按勾选的指定工厂/园区节点授权，与行政归属部门解耦'
  },
  {
    value: 'DEPT',
    label: '仅本部门',
    desc: '仅可访问归属部门或车间范围内的业务数据'
  }
]

export const DATA_SCOPE_MAP: Record<DataScope, { label: string; desc: string }> = {
  ALL: DATA_SCOPE_OPTIONS[0],
  FACTORY_AND_CHILD: DATA_SCOPE_OPTIONS[1],
  CUSTOM_FACTORY: DATA_SCOPE_OPTIONS[2],
  DEPT: DATA_SCOPE_OPTIONS[3]
}
