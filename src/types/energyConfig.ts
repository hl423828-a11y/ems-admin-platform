import type { EnergyMedium, StatisticsTreeMode } from '@/types/energy'
import type { Status } from '@/types/system'

/** MVP 能源分析核心介质（电 / 水 / 天然气） */
export type AnalysisMedium = Extract<EnergyMedium, 'electricity' | 'water' | 'gas'>

export const ANALYSIS_MEDIUM_OPTIONS: Array<{
  value: AnalysisMedium
  label: string
  unit: string
}> = [
  { value: 'electricity', label: '电力', unit: 'kWh' },
  { value: 'water', label: '水', unit: 't' },
  { value: 'gas', label: '天然气', unit: 'Nm³' }
]

export const ANALYSIS_MEDIUM_MAP: Record<
  AnalysisMedium,
  { label: string; unit: string }
> = {
  electricity: { label: '电力', unit: 'kWh' },
  water: { label: '水', unit: 't' },
  gas: { label: '天然气', unit: 'Nm³' }
}

// ==================== 1. 空间区域模型（独立于行政部门树） ====================

export type AreaType = 'building' | 'zone' | 'line' | 'utility' | 'outdoor'

export const AREA_TYPE_MAP: Record<AreaType, { label: string }> = {
  building: { label: '厂房楼栋' },
  zone: { label: '功能区域' },
  line: { label: '工艺产线区' },
  utility: { label: '公辅站房' },
  outdoor: { label: '室外公共区' }
}

export interface AreaNode {
  id: string
  enterpriseId: string
  parentId: string // '0' 表示工厂下顶级区域
  name: string
  code: string
  areaType: AreaType
  floorAreaSqm?: number // 预留面积字段，供 P1 面积单耗对标平滑扩展
  sort: number
  status: Status
  remark?: string
  createdAt: string // YYYY-MM-DD HH:mm
}

export interface AreaTreeNode extends AreaNode {
  children?: AreaTreeNode[]
  /** 仅用于表格展示：安装于本区域的表计数量 */
  installedMeterCount?: number
  /** 仅用于表格展示：本区域在统计口径中绑定的表计数量 */
  boundMeterCount?: number
}

// ==================== 2. 计量表计模型（GB 17167 三级计量） ====================

export type MeterTier = 1 | 2 | 3
export type MeterCollectMode = 'auto' | 'manual'
export type ManualReadCycle = 'daily' | 'weekly' | 'monthly'
export type MeterOnlineStatus = 'online' | 'offline' | 'disabled'

export const METER_TIER_MAP: Record<MeterTier, { label: string; shortLabel: string }> = {
  1: { label: '一级总表', shortLabel: '一级' },
  2: { label: '二级次级表', shortLabel: '二级' },
  3: { label: '三级末端表', shortLabel: '三级' }
}

export const METER_COLLECT_MODE_MAP: Record<MeterCollectMode, { label: string }> = {
  auto: { label: '自动远传' },
  manual: { label: '人工抄表' }
}

export const MANUAL_READ_CYCLE_MAP: Record<ManualReadCycle, { label: string; maxDays: number }> = {
  daily: { label: '按日抄表', maxDays: 1 },
  weekly: { label: '按周抄表', maxDays: 7 },
  monthly: { label: '按月抄表', maxDays: 30 }
}

export const METER_ONLINE_STATUS_MAP: Record<
  MeterOnlineStatus,
  { label: string; badge: 'success' | 'danger' | 'default' }
> = {
  online: { label: '在线', badge: 'success' },
  offline: { label: '离线', badge: 'danger' },
  disabled: { label: '停用', badge: 'default' }
}

export interface MeterDevice {
  id: string
  enterpriseId: string
  areaId?: string // 物理安装区域，仅作资产定位，不绑定统计口径
  code: string
  name: string
  medium: AnalysisMedium
  tier: MeterTier
  ratio: number // 综合倍率（CT*PT 或流量系数），默认 1
  rolloverMax?: number // 满量程翻转值（可选）
  collectMode: MeterCollectMode
  manualReadCycle?: ManualReadCycle // 仅人工抄表时使用：按日 / 按周 / 按月
  /** 关联底层 IoT 平台设备与累计量属性（自动远传模式） */
  iotDeviceId?: string
  iotDeviceName?: string
  iotPropertyKey?: string
  iotUnitScale?: number // IoT 原始单位 -> EMS 标准单位换算系数，默认 1
  gatewayCode?: string
  tagCode?: string
  initReading: number // 启用期初底数
  latestReading: number // 当前最新示数
  latestReadAt: string // YYYY-MM-DD HH:mm
  /** 月基准参考用量（反映表计当前运行负荷，用于时序切片聚合计算） */
  baseMonthlyUsage: number
  /** 同比变化基准趋势（%），供表计级历史周期切片生成 */
  yoyTrend: number
  onlineStatus: MeterOnlineStatus
  status: Status
  enabledAt: string // YYYY-MM-DD HH:mm
  remark?: string
  createdAt: string // YYYY-MM-DD HH:mm
}

export interface IotPropertyOption {
  propertyKey: string
  propertyName: string
  unit: string
  unitScale: number // 换算到 EMS 标准单位 (kWh / t / Nm³) 的系数
  latestRawValue: number
  updatedAt: string // YYYY-MM-DD HH:mm
}

export interface IotDeviceSnapshot {
  iotDeviceId: string
  deviceCode: string
  deviceName: string
  productName: string
  enterpriseId: string
  medium: AnalysisMedium
  online: boolean
  gatewayCode: string
  properties: IotPropertyOption[]
}

export interface MeterReplaceLog {
  id: string
  meterId: string
  enterpriseId: string
  oldMeterCode: string
  oldFinalReading: number
  oldRatio: number
  newMeterCode: string
  newInitReading: number
  newRatio: number
  effectiveAt: string // YYYY-MM-DD HH:mm
  operator: string
  remark: string
  createdAt: string // YYYY-MM-DD HH:mm
}

// ==================== 3. 统计口径配置（多维解耦绑表） ====================

export type BindingCalcMode = 'BINDING' | 'CHILDREN_SUM'

export const BINDING_CALC_MODE_MAP: Record<BindingCalcMode, { label: string; desc: string }> = {
  BINDING: {
    label: '按绑定表计计算',
    desc: '通过所选表计的正负号与分摊比例直接核算本节点用量'
  },
  CHILDREN_SUM: {
    label: '按子节点自动汇总',
    desc: '自动累加所有直接下级节点用量，避免与子表重复计量'
  }
}

export interface NodeMeterBindingItem {
  meterId: string
  sign: 1 | -1 // +1 正向累加，-1 反向扣减
  weightRatio: number // 0.01 ~ 1（前端按 1% ~ 100% 展示）
}

export interface AnalysisNodeBinding {
  id: string
  treeMode: StatisticsTreeMode // 'area' | 'department'
  enterpriseId: string // 归属工厂 ID，集团根节点为 'ent-group-1'
  nodeId: string // 区域 ID / 部门 ID / 工厂 ID / 集团 ID
  medium: AnalysisMedium
  calcMode: BindingCalcMode
  items: NodeMeterBindingItem[]
  updatedAt: string // YYYY-MM-DD HH:mm
}

// ==================== 4. 三级能流拓扑模型（仅按区域物理计量层级） ====================

export interface EnergyFlowConfigNode {
  id: string
  enterpriseId: string
  medium: AnalysisMedium
  parentId: string // '0' 表示该厂区该介质的一级进线总表根节点
  tier: MeterTier
  name: string
  areaId?: string // 关联的物理空间区域
  meterIds: string[] // 绑定实测输入表计（支持多路进线总表并联）
  sort: number
  status: Status
  remark?: string
  updatedAt: string // YYYY-MM-DD HH:mm
}

export interface EnergyFlowConfigTreeNode extends EnergyFlowConfigNode {
  children?: EnergyFlowConfigTreeNode[]
  /** 实时估算月输入量（按已绑表计汇总，便于拓扑页实时核对平衡） */
  previewInput?: number
  previewSubSum?: number
  previewDiff?: number
  previewLossRate?: number
}

// ==================== 5. 口径与拓扑体检结果 ====================

export type CheckSeverity = 'error' | 'warning' | 'info'

export interface TopologyCheckIssue {
  id: string
  severity: CheckSeverity
  category: string
  targetName: string
  message: string
}

// ==================== 6. 人工抄表补录与历史同比基准 ====================

export interface ManualReadingRecord {
  id: string
  meterId: string
  enterpriseId: string
  meterCode: string
  meterName: string
  medium: AnalysisMedium
  readingAt: string // YYYY-MM-DD HH:mm
  prevReading: number
  currentReading: number
  ratio: number
  deltaUsage: number
  operator: string
  remark: string
  createdAt: string // YYYY-MM-DD HH:mm
}

export interface HistoricalBaselineRecord {
  id: string
  treeMode: StatisticsTreeMode
  nodeId: string
  nodeName: string
  medium: AnalysisMedium
  period: string // YYYY-MM 或 YYYY
  usage: number
  operator: string
  importedAt: string // YYYY-MM-DD HH:mm
}

// ==================== 7. 表计设备实时点位监测模型 ====================

export type TelemetryPointCategory = 'energy' | 'power' | 'pf' | 'electrical' | 'flow'

export interface MeterTelemetryPoint {
  key: string
  name: string
  tagCode: string
  category: TelemetryPointCategory
  categoryLabel: string
  value: number
  displayValue: string
  unit: string
  updatedAt: string // YYYY-MM-DD HH:mm
  status: 'normal' | 'warning' | 'offline'
}

export interface MeterTelemetrySummary {
  meter: MeterDevice
  enterpriseName: string
  areaName: string
  /** 关键摘要指标（随介质自适应：电=正反向有功/功率/PF，水气=累计/瞬时/压力/温度） */
  highlights: Array<{
    key: string
    label: string
    value: string
    unit: string
    warn?: boolean
  }>
  points: MeterTelemetryPoint[]
}

export interface MonitorTreeNode {
  id: string
  label: string
  nodeType: 'factory' | 'area' | 'meter'
  meterId?: string
  medium?: AnalysisMedium
  onlineStatus?: MeterOnlineStatus
  children?: MonitorTreeNode[]
}
