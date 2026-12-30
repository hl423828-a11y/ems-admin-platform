export type EnergyMedium = 'electricity' | 'water' | 'gas' | 'steam'

export interface FactoryOption {
  id: string
  name: string
  code: string
  annualQuotaTce: number
}

export interface PortalKpiMetric {
  key: string
  label: string
  value: number
  unit: string
  changeRate: number // 正数为上升，负数为下降
  compareLabel: string
  tooltip?: string
}

export interface EnergyAlertItem {
  id: string
  factoryId: string
  factoryName: string
  deviceName: string
  level: 'danger' | 'warning' | 'info'
  category: '需量越限' | '通讯离线' | '功率因数' | '非生产空转' | '照明异常'
  message: string
  occurredAt: string // YYYY-MM-DD HH:mm
  status: 'pending' | 'acknowledged' | 'resolved'
}

export interface WorkspaceTodoItem {
  id: string
  title: string
  factoryName: string
  dueAt: string // YYYY-MM-DD HH:mm
  priority: 'high' | 'medium' | 'low'
  routePath: string
  done: boolean
}

export interface CockpitSummary {
  kpis: PortalKpiMetric[]
  quotaUsedTce: number
  quotaTotalTce: number
  quotaPercent: number
  hourlyLoadTrend: {
    times: string[]
    actualKw: number[]
    baselineKw: number[]
    demandLimitKw: number
  }
  mediumShare: {
    name: string
    medium: EnergyMedium
    tce: number
    costYuan: number
    percent: number
  }[]
  factoryRanking: {
    factoryId: string
    factoryName: string
    tce: number
    quotaTce: number
    completionRate: number
    unitCost: number
    status: 'normal' | 'warning' | 'exceed'
  }[]
}

export interface RealtimeMeterPoint {
  id: string
  factoryId: string
  factoryName: string
  workshopName: string
  meterCode: string
  meterName: string
  medium: EnergyMedium
  voltageLevel: string
  powerKw: number
  loadRate: number
  powerFactor: number
  todayKwh: number
  demand15mKw: number
  demandLimitKw: number
  online: boolean
  updatedAt: string // YYYY-MM-DD HH:mm
}

export interface LightingCircuit {
  id: string
  factoryId: string
  factoryName: string
  zoneName: string
  circuitCode: string
  circuitName: string
  lampCount: number
  ratedKw: number
  currentKw: number
  brightness: number // 0 - 100
  mode: 'manual' | 'schedule' | 'sensor'
  scheduleRange: string
  isOn: boolean
  online: boolean
  updatedAt: string // YYYY-MM-DD HH:mm
}

export type LampStatus = 'on' | 'off' | 'fault' | 'offline'

export type LightingSceneId = 'production' | 'patrol' | 'break' | 'night' | 'all_off'

export interface LightingLamp {
  id: string
  code: string
  name: string
  factoryId: string
  zoneId: string
  zoneName: string
  circuitId: string
  circuitCode: string
  fixtureType: '高棚灯' | '三防灯' | '线性工矿灯' | '智慧路灯' | '面板灯'
  protocol: 'DALI-2' | 'KNX' | 'Zigbee'
  /** 2D 厂区归一化坐标 (0-1000 x 0-560 坐标系) */
  x: number
  y: number
  /** 安装高度 (m) */
  mountHeightM: number
  ratedW: number
  currentW: number
  voltageV: number
  currentA: number
  brightness: number // 0 - 100
  colorTempK: number // 3000 - 6500
  illuminanceLux: number // 实时照度 lx
  runtimeHours: number
  lifespanHours: number
  mode: 'manual' | 'schedule' | 'sensor'
  isOn: boolean
  online: boolean
  faultMessage?: string
  updatedAt: string // YYYY-MM-DD HH:mm
}

export interface FactoryZoneBlock {
  id: string
  factoryId: string
  name: string
  code: string
  category: 'production' | 'warehouse' | 'office' | 'utility' | 'outdoor'
  /** 2D 平面矩形区域 (0-1000 x 0-560) */
  x: number
  y: number
  w: number
  h: number
  /** 2.5D 建筑层高像素 */
  heightPx: number
  circuitId: string
  aisleCount?: number
}

export interface LightingControlLog {
  id: string
  factoryId: string
  targetType: 'lamp' | 'circuit' | 'scene'
  targetName: string
  action: string
  operator: string
  result: 'success' | 'failed'
  operatedAt: string // YYYY-MM-DD HH:mm
}

export interface EnergyAnalysisQuery {
  factoryId?: string
  medium: EnergyMedium
  granularity: 'day' | 'month' | 'year'
}

export interface EnergyAnalysisResult {
  summary: {
    totalUsage: number
    unit: string
    totalTce: number
    totalCostYuan: number
    yoyPercent: number
    momPercent: number
    avgUnitPrice: number
  }
  trend: {
    labels: string[]
    current: number[]
    previous: number[]
  }
  touBreakdown: {
    period: '尖峰' | '高峰' | '平段' | '低谷'
    kwh: number
    costYuan: number
    ratio: number
  }[]
  workshopCompare: {
    workshopName: string
    factoryName: string
    usage: number
    tce: number
    costYuan: number
    unitIntensity: number
    yoyPercent: number
  }[]
}

export interface EnergyReportItem {
  id: string
  reportNo: string
  title: string
  type: '日报' | '月报' | '电费核对' | '能源平衡' | '定额考核'
  factoryId: string
  factoryName: string
  period: string
  totalTce: number
  totalCostYuan: number
  generatedAt: string // YYYY-MM-DD HH:mm
  status: 'ready' | 'generating'
  triggerSource?: 'manual' | 'schedule'
  scheduleName?: string
  yoyRate?: number
  momRate?: number
  lossRate?: number
  summaryNote?: string
  recommendations?: string[]
  trendLabels?: string[]
  trendValues?: number[]
  balanceRows?: {
    tier: string
    nodeName: string
    inputVal: number
    subMeterSum: number
    diffVal: number
    lossRate: number
  }[]
  rows: {
    itemName: string
    electricityKwh: number
    waterTon: number
    gasNm3: number
    tce: number
    costYuan: number
  }[]
}

export interface ReportSchedulePlan {
  id: string
  name: string
  type: EnergyReportItem['type']
  factoryId: string
  factoryName: string
  frequency: 'daily' | 'weekly' | 'monthly'
  runTime: string // HH:mm
  dayOfWeek?: number // 1..7
  dayOfMonth?: number // 1..28
  cronDesc: string
  autoPdf: boolean
  enabled: boolean
  lastRunAt?: string // YYYY-MM-DD HH:mm
  nextRunAt: string // YYYY-MM-DD HH:mm
}

// ==================== 能源分析 6 大子模块类型 ====================

export type StatisticsTreeMode = 'area' | 'department'

export interface StatisticsTreeNode {
  id: string
  label: string
  level: 'group' | 'factory' | 'leaf'
  weight: number // 相对全集团的权重占比
  yoy: number
  children?: StatisticsTreeNode[]
}

export interface EnergyStatisticsRow {
  id: string
  nodeName: string
  timeValues: number[] // 与 trend.labels 一一对应的各时段用量
  currentUsage: number
  prevUsage: number
  momPercent: number
  yoyUsage: number
  yoyPercent: number
  sharePercent: number
}

export interface EnergyStatisticsTimeRow {
  label: string
  currentUsage: number
  prevUsage: number
  momPercent: number
  yoyUsage: number
  yoyPercent: number
  sharePercent: number
}

export interface EnergyStatisticsResult {
  nodeId: string
  nodeName: string
  medium: EnergyMedium
  unit: string
  kpis: {
    currentTotal: number
    prevTotal: number
    momPercent: number
    yoyTotal: number
    yoyPercent: number
    avgValue: number
    peakValue: number
    peakLabel: string
  }
  trend: {
    labels: string[]
    values: number[]
  }
  rows: EnergyStatisticsRow[]
  timeRows: EnergyStatisticsTimeRow[]
}

export interface EnergyComparePoint {
  label: string
  current: number
  baseline: number
  diff: number
  rate: number // %
}

export interface EnergyCompareResult {
  nodeId: string
  nodeName: string
  medium: EnergyMedium
  unit: string
  currentTotal: number
  baselineTotal: number
  diffTotal: number
  ratePercent: number
  peakIncreaseLabel: string
  peakIncreaseRate: number
  points: EnergyComparePoint[]
}

export interface EnergyTrendResult {
  unit: string
  labels: string[]
  actual: number[]
  baseline: number[] // ISO 50001 EnB 能源基准线
  movingAvg: number[]
  stats: {
    total: number
    avg: number
    maxVal: number
    maxLabel: string
    minVal: number
    minLabel: string
    baselineDeviation: number // %
  }
}

export interface EnergyBenchmarkItem {
  id: string
  rank: number
  name: string
  parentName: string
  currentUsage: number
  avgSlotUsage: number
  peakSlotUsage: number
  peakSlotLabel: string
  diffToAvgRate: number // 较已选均值偏差 %
  sharePercent: number
  trendValues: number[]
}

export interface EnergyBenchmarkResult {
  medium: EnergyMedium
  unit: string
  labels: string[]
  totalUsage: number
  avgUsage: number
  maxItem: { name: string; value: number } | null
  minItem: { name: string; value: number } | null
  items: EnergyBenchmarkItem[]
}

export interface EnergyFlowNode {
  name: string
  depth?: number
}

export interface EnergyFlowLink {
  source: string
  target: string
  value: number
}

export interface EnergyBalanceRow {
  tier: string
  nodeName: string
  inputVal: number
  subMeterSum: number
  diffVal: number
  lossRate: number // %
}

export interface EnergyFlowResult {
  unit: string
  totalInput: number
  effectiveUsage: number
  totalLoss: number
  overallLossRate: number
  nodes: EnergyFlowNode[]
  links: EnergyFlowLink[]
  balanceRows: EnergyBalanceRow[]
}
