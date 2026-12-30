import {
  PORTAL_FACTORIES,
  SEED_ENERGY_ALERTS,
  SEED_ENERGY_REPORTS,
  SEED_LIGHTING_CIRCUITS,
  SEED_REALTIME_METERS,
  SEED_WORKSPACE_TODOS
} from '@/mock/energySeed'
import {
  buildLiveStatisticsTree,
  computeLiveBenchmark,
  computeLiveCompare,
  computeLiveFlow,
  computeLiveStatistics
} from '@/api/energyAnalysisEngine'
import {
  FACTORY_ZONE_BLOCKS,
  SEED_LIGHTING_LAMPS,
  SEED_LIGHTING_LOGS
} from '@/mock/lightingModelSeed'
import type {
  CockpitSummary,
  EnergyAlertItem,
  EnergyAnalysisQuery,
  EnergyAnalysisResult,
  EnergyBenchmarkResult,
  EnergyCompareResult,
  EnergyFlowResult,
  EnergyMedium,
  EnergyReportItem,
  EnergyStatisticsResult,
  EnergyTrendResult,
  FactoryOption,
  FactoryZoneBlock,
  LightingCircuit,
  LightingControlLog,
  LightingLamp,
  LightingSceneId,
  ReportSchedulePlan,
  PortalKpiMetric,
  RealtimeMeterPoint,
  StatisticsTreeMode,
  StatisticsTreeNode,
  WorkspaceTodoItem
} from '@/types/energy'

const STORAGE_KEYS = {
  alerts: 'ems_portal_alerts_v1',
  todos: 'ems_portal_todos_v1',
  lighting: 'ems_portal_lighting_v1',
  lightingLamps: 'ems_portal_lighting_lamps_v1',
  lightingLogs: 'ems_portal_lighting_logs_v1',
  reports: 'ems_portal_reports_v1',
  reportSchedules: 'ems_portal_report_schedules_v1'
}

function nowTimeStr(): string {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function loadOrSeed<T>(key: string, seed: T[]): T[] {
  try {
    const raw = localStorage.getItem(key)
    if (raw) return JSON.parse(raw) as T[]
  } catch {
    // ignore storage errors
  }
  const cloned = JSON.parse(JSON.stringify(seed)) as T[]
  try {
    localStorage.setItem(key, JSON.stringify(cloned))
  } catch {
    // ignore
  }
  return cloned
}

function saveStore<T>(key: string, data: T[]) {
  try {
    localStorage.setItem(key, JSON.stringify(data))
  } catch {
    // ignore
  }
}

export async function getPortalFactoriesApi(): Promise<FactoryOption[]> {
  return [...PORTAL_FACTORIES]
}

export async function getWorkspaceOverviewApi(factoryId = 'ALL'): Promise<{
  kpis: PortalKpiMetric[]
  alerts: EnergyAlertItem[]
  todos: WorkspaceTodoItem[]
  todayHourlyKw: { times: string[]; kw: number[] }
}> {
  const alerts = loadOrSeed(STORAGE_KEYS.alerts, SEED_ENERGY_ALERTS).filter(
    (a) => factoryId === 'ALL' || a.factoryId === factoryId
  )
  const todos = loadOrSeed(STORAGE_KEYS.todos, SEED_WORKSPACE_TODOS)
  const circuits = loadOrSeed(STORAGE_KEYS.lighting, SEED_LIGHTING_CIRCUITS).filter(
    (c) => factoryId === 'ALL' || c.factoryId === factoryId
  )
  const meters = SEED_REALTIME_METERS.filter(
    (m) => factoryId === 'ALL' || m.factoryId === factoryId
  )

  const totalPowerKw = meters.reduce((acc, m) => acc + (m.voltageLevel !== '380V' || m.id === 'm-302' ? m.powerKw : 0), 0) || 4680
  const todayKwh = meters.reduce((acc, m) => acc + (m.voltageLevel !== '380V' ? m.todayKwh : 0), 0) || 68420
  const pendingAlerts = alerts.filter((a) => a.status === 'pending').length
  const activeLightingCount = circuits.filter((c) => c.isOn).length

  const kpis: PortalKpiMetric[] = [
    {
      key: 'today_kwh',
      label: '今日累计用电',
      value: todayKwh,
      unit: 'kWh',
      changeRate: -3.4,
      compareLabel: '较昨日同期',
      tooltip: '统计所选厂区一级进线总表今日 00:00 至当前累计用电量'
    },
    {
      key: 'realtime_kw',
      label: '当前实时总负荷',
      value: totalPowerKw,
      unit: 'kW',
      changeRate: 2.1,
      compareLabel: '较昨日同时段',
      tooltip: '主变进线柜有功功率实时汇总'
    },
    {
      key: 'pending_alerts',
      label: '待处置告警',
      value: pendingAlerts,
      unit: '条',
      changeRate: pendingAlerts > 2 ? 12.5 : -20.0,
      compareLabel: '较昨日',
      tooltip: '包含需量越限、功率因数异常与非排班用能告警'
    },
    {
      key: 'lighting_on',
      label: '在线开启照明回路',
      value: activeLightingCount,
      unit: `/ ${circuits.length} 路`,
      changeRate: -8.0,
      compareLabel: '较上周均值',
      tooltip: '当前处于通电照明状态的智能控制回路数量'
    }
  ]

  const times = ['00:00', '02:00', '04:00', '06:00', '08:00', '10:00', '12:00', '14:00', '16:00', '18:00', '20:00', '21:20']
  const baseSeries = [3120, 2980, 2890, 3450, 6840, 8920, 8150, 9380, 9640, 8820, 9120, totalPowerKw]
  const scale = factoryId === 'ALL' ? 1 : factoryId === 'ent-fac-1' ? 0.5 : factoryId === 'ent-fac-2' ? 0.36 : 0.18
  const kw = baseSeries.map((v, i) => (i === baseSeries.length - 1 ? totalPowerKw : Math.round(v * scale)))

  return { kpis, alerts, todos, todayHourlyKw: { times, kw } }
}

export async function getCockpitSummaryApi(factoryId = 'ALL'): Promise<CockpitSummary> {
  const factor = factoryId === 'ALL' ? 1 : factoryId === 'ent-fac-1' ? 0.44 : factoryId === 'ent-fac-2' ? 0.35 : 0.21
  const quotaTotalTce = factoryId === 'ALL' ? 45100 : PORTAL_FACTORIES.find((f) => f.id === factoryId)?.annualQuotaTce ?? 18500
  const quotaUsedTce = Math.round(41860 * factor)
  const quotaPercent = Number(((quotaUsedTce / quotaTotalTce) * 100).toFixed(1))

  const kpis: PortalKpiMetric[] = [
    {
      key: 'month_tce',
      label: '本月综合能耗',
      value: Math.round(4218.6 * factor * 10) / 10,
      unit: 'tce',
      changeRate: -4.2,
      compareLabel: '环比上月',
      tooltip: '按 GB/T 2589 折标煤系数将电、水、天然气统一折算'
    },
    {
      key: 'month_cost',
      label: '本月预估能源费用',
      value: Math.round(3489200 * factor),
      unit: '元',
      changeRate: -2.8,
      compareLabel: '环比上月',
      tooltip: '含分时电度电费、基本需量电费及水气费用'
    },
    {
      key: 'avg_price',
      label: '综合度电均价',
      value: factoryId === 'ent-fac-2' ? 0.84 : 0.79,
      unit: '元/kWh',
      changeRate: -3.7,
      compareLabel: '同比去年',
      tooltip: '峰谷平加权平均电价，不含基本电费'
    },
    {
      key: 'carbon_emission',
      label: '本月参考碳排 (Scope 1+2)',
      value: Math.round(2486.4 * factor * 10) / 10,
      unit: 'tCO₂e',
      changeRate: -5.1,
      compareLabel: '环比上月',
      tooltip: '依据最新电网排放因子与天然气排放系数估算'
    }
  ]

  const times = ['00:00', '02:00', '04:00', '06:00', '08:00', '10:00', '12:00', '14:00', '16:00', '18:00', '20:00', '22:00']
  const actualRaw = [3200, 3050, 2980, 3680, 7420, 9120, 8340, 9480, 9720, 8950, 8640, 5420]
  const baselineRaw = [3400, 3300, 3250, 3900, 7600, 9300, 8600, 9550, 9800, 9100, 8800, 5800]

  const mediumShare = [
    { name: '电力', medium: 'electricity' as const, tce: Math.round(3210 * factor), costYuan: Math.round(2840000 * factor), percent: 76.1 },
    { name: '天然气', medium: 'gas' as const, tce: Math.round(812 * factor), costYuan: Math.round(492000 * factor), percent: 19.2 },
    { name: '工业新水', medium: 'water' as const, tce: Math.round(196 * factor), costYuan: Math.round(157200 * factor), percent: 4.7 }
  ]

  const factoryRanking = [
    { factoryId: 'ent-fac-1', factoryName: '苏州高新第一工厂', tce: 17120, quotaTce: 18500, completionRate: 92.5, unitCost: 0.78, status: 'normal' as const },
    { factoryId: 'ent-fac-2', factoryName: '无锡精密装备第二工厂', tce: 14580, quotaTce: 14200, completionRate: 102.7, unitCost: 0.84, status: 'exceed' as const },
    { factoryId: 'ent-park-1', factoryName: '苏州零碳产业园', tce: 10160, quotaTce: 12400, completionRate: 81.9, unitCost: 0.74, status: 'normal' as const }
  ].filter((f) => factoryId === 'ALL' || f.factoryId === factoryId)

  return {
    kpis,
    quotaUsedTce,
    quotaTotalTce,
    quotaPercent,
    hourlyLoadTrend: {
      times,
      actualKw: actualRaw.map((v) => Math.round(v * factor)),
      baselineKw: baselineRaw.map((v) => Math.round(v * factor)),
      demandLimitKw: Math.round(11800 * factor)
    },
    mediumShare,
    factoryRanking
  }
}

export async function getRealtimeMetersApi(params?: {
  factoryId?: string
  keyword?: string
  online?: string
}): Promise<RealtimeMeterPoint[]> {
  return SEED_REALTIME_METERS.filter((m) => {
    if (params?.factoryId && params.factoryId !== 'ALL' && m.factoryId !== params.factoryId) return false
    if (params?.online === 'online' && !m.online) return false
    if (params?.online === 'offline' && m.online) return false
    if (params?.keyword) {
      const kw = params.keyword.trim().toLowerCase()
      return (
        m.meterName.toLowerCase().includes(kw) ||
        m.meterCode.toLowerCase().includes(kw) ||
        m.workshopName.toLowerCase().includes(kw)
      )
    }
    return true
  })
}

export async function getAlertsApi(factoryId = 'ALL'): Promise<EnergyAlertItem[]> {
  return loadOrSeed(STORAGE_KEYS.alerts, SEED_ENERGY_ALERTS).filter(
    (a) => factoryId === 'ALL' || a.factoryId === factoryId
  )
}

export async function updateAlertStatusApi(
  id: string,
  status: EnergyAlertItem['status']
): Promise<EnergyAlertItem[]> {
  const list = loadOrSeed(STORAGE_KEYS.alerts, SEED_ENERGY_ALERTS)
  const target = list.find((a) => a.id === id)
  if (target) target.status = status
  saveStore(STORAGE_KEYS.alerts, list)
  return list
}

export async function toggleTodoDoneApi(id: string): Promise<WorkspaceTodoItem[]> {
  const list = loadOrSeed(STORAGE_KEYS.todos, SEED_WORKSPACE_TODOS)
  const target = list.find((t) => t.id === id)
  if (target) target.done = !target.done
  saveStore(STORAGE_KEYS.todos, list)
  return list
}

export async function getLightingCircuitsApi(params?: {
  factoryId?: string
  keyword?: string
  state?: string
}): Promise<LightingCircuit[]> {
  const list = loadOrSeed(STORAGE_KEYS.lighting, SEED_LIGHTING_CIRCUITS)
  return list.filter((c) => {
    if (params?.factoryId && params.factoryId !== 'ALL' && c.factoryId !== params.factoryId) return false
    if (params?.state === 'on' && !c.isOn) return false
    if (params?.state === 'off' && c.isOn) return false
    if (params?.keyword) {
      const kw = params.keyword.trim().toLowerCase()
      return (
        c.circuitName.toLowerCase().includes(kw) ||
        c.circuitCode.toLowerCase().includes(kw) ||
        c.zoneName.toLowerCase().includes(kw)
      )
    }
    return true
  })
}

function getCurrentOperatorName(): string {
  try {
    const raw =
      localStorage.getItem('ems_current_user') ?? sessionStorage.getItem('ems_current_user')
    if (!raw) return '系统操作员'
    const parsed = JSON.parse(raw) as { realName?: string; username?: string }
    return parsed.realName || parsed.username || '系统操作员'
  } catch {
    return '系统操作员'
  }
}

function appendLightingLog(entry: Omit<LightingControlLog, 'id' | 'operatedAt'>) {
  const logs = loadOrSeed(STORAGE_KEYS.lightingLogs, SEED_LIGHTING_LOGS)
  const item: LightingControlLog = {
    ...entry,
    id: `llog-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    operatedAt: nowTimeStr()
  }
  saveStore(STORAGE_KEYS.lightingLogs, [item, ...logs].slice(0, 80))
}

function recalcLampTelemetry(lamp: LightingLamp) {
  if (!lamp.online || lamp.faultMessage) {
    lamp.isOn = false
    lamp.brightness = 0
    lamp.currentW = 0
    lamp.currentA = 0
    lamp.illuminanceLux = 20
    return
  }
  if (!lamp.isOn || lamp.brightness <= 0) {
    lamp.isOn = false
    lamp.brightness = 0
    lamp.currentW = 0
    lamp.currentA = 0
    lamp.illuminanceLux = 22
  } else {
    lamp.isOn = true
    lamp.currentW = Number(((lamp.ratedW * lamp.brightness) / 100).toFixed(1))
    lamp.voltageV = lamp.voltageV || 220
    lamp.currentA = Number((lamp.currentW / lamp.voltageV).toFixed(2))
    const baseLux = lamp.fixtureType === '高棚灯' ? 420 : lamp.fixtureType === '面板灯' ? 350 : 320
    lamp.illuminanceLux = Math.round((lamp.brightness / 100) * baseLux + 18)
  }
}

function syncCircuitFromLamps(
  circuitId: string,
  circuits: LightingCircuit[],
  lamps: LightingLamp[],
  now: string
) {
  const circuit = circuits.find((c) => c.id === circuitId)
  if (!circuit) return
  const related = lamps.filter((l) => l.circuitId === circuitId)
  if (!related.length) return
  const active = related.filter((l) => l.isOn)
  const avgBrightness = active.length
    ? Math.round(active.reduce((s, l) => s + l.brightness, 0) / related.length)
    : 0
  circuit.isOn = active.length > 0
  circuit.brightness = avgBrightness
  circuit.currentKw = Number(((circuit.ratedKw * avgBrightness) / 100).toFixed(1))
  circuit.updatedAt = now
}

export async function getFactoryZonesApi(factoryId: string): Promise<FactoryZoneBlock[]> {
  return FACTORY_ZONE_BLOCKS.filter((z) => z.factoryId === factoryId)
}

export async function getLightingLampsApi(params?: {
  factoryId?: string
  zoneId?: string
  circuitId?: string
  keyword?: string
  status?: 'ALL' | 'on' | 'off' | 'fault'
}): Promise<LightingLamp[]> {
  const list = loadOrSeed(STORAGE_KEYS.lightingLamps, SEED_LIGHTING_LAMPS)
  return list.filter((l) => {
    if (params?.factoryId && params.factoryId !== 'ALL' && l.factoryId !== params.factoryId) return false
    if (params?.zoneId && params.zoneId !== 'ALL' && l.zoneId !== params.zoneId) return false
    if (params?.circuitId && l.circuitId !== params.circuitId) return false
    if (params?.status === 'on' && !l.isOn) return false
    if (params?.status === 'off' && (l.isOn || !l.online || Boolean(l.faultMessage))) return false
    if (params?.status === 'fault' && l.online && !l.faultMessage) return false
    if (params?.keyword) {
      const kw = params.keyword.trim().toLowerCase()
      return (
        l.code.toLowerCase().includes(kw) ||
        l.name.toLowerCase().includes(kw) ||
        l.zoneName.toLowerCase().includes(kw) ||
        l.circuitCode.toLowerCase().includes(kw)
      )
    }
    return true
  })
}

export async function updateLightingLampApi(
  id: string,
  patch: Partial<Pick<LightingLamp, 'isOn' | 'brightness' | 'colorTempK' | 'mode'>>
): Promise<LightingLamp> {
  const lamps = loadOrSeed(STORAGE_KEYS.lightingLamps, SEED_LIGHTING_LAMPS)
  const circuits = loadOrSeed(STORAGE_KEYS.lighting, SEED_LIGHTING_CIRCUITS)
  const target = lamps.find((l) => l.id === id)
  if (!target) throw new Error('灯具点位不存在')
  if (!target.online || target.faultMessage) {
    throw new Error('当前灯具处于故障或离线状态，无法执行远程控制')
  }

  const now = nowTimeStr()
  let actionDesc = ''

  if (typeof patch.isOn === 'boolean') {
    target.isOn = patch.isOn
    target.brightness = patch.isOn ? (target.brightness > 0 ? target.brightness : 80) : 0
    actionDesc = patch.isOn ? `远程开启（亮度 ${target.brightness}%）` : '远程关闭'
  }
  if (typeof patch.brightness === 'number') {
    target.brightness = patch.brightness
    target.isOn = patch.brightness > 0
    actionDesc = `单灯调光至 ${patch.brightness}%`
  }
  if (typeof patch.colorTempK === 'number') {
    target.colorTempK = patch.colorTempK
    actionDesc = `色温调节至 ${patch.colorTempK}K`
  }
  if (patch.mode) {
    target.mode = patch.mode
    const label = patch.mode === 'schedule' ? '定时策略' : patch.mode === 'sensor' ? '感应联动' : '手动控制'
    actionDesc = `切换控制策略为${label}`
  }

  recalcLampTelemetry(target)
  target.updatedAt = now

  syncCircuitFromLamps(target.circuitId, circuits, lamps, now)
  saveStore(STORAGE_KEYS.lightingLamps, lamps)
  saveStore(STORAGE_KEYS.lighting, circuits)

  if (actionDesc) {
    appendLightingLog({
      factoryId: target.factoryId,
      targetType: 'lamp',
      targetName: `${target.code} (${target.zoneName})`,
      action: actionDesc,
      operator: getCurrentOperatorName(),
      result: 'success'
    })
  }
  return { ...target }
}

export async function getLightingControlLogsApi(factoryId?: string): Promise<LightingControlLog[]> {
  let logs = loadOrSeed(STORAGE_KEYS.lightingLogs, SEED_LIGHTING_LOGS)

  // 清理历史版本页面挂载自动重复写入的冗余「生产全开」日志
  let keptOneLegacyInit = false
  const cleaned = logs.filter((item) => {
    const isLegacySpam =
      item.targetType === 'scene' &&
      item.operator === '当前值班员' &&
      item.action === '执行场景：生产全开（100%）'
    if (!isLegacySpam) return true
    if (!keptOneLegacyInit) {
      keptOneLegacyInit = true
      return true
    }
    return false
  })
  if (cleaned.length !== logs.length) {
    logs = cleaned
    saveStore(STORAGE_KEYS.lightingLogs, logs)
  }

  if (!factoryId || factoryId === 'ALL') return logs
  return logs.filter((l) => l.factoryId === factoryId)
}

export async function clearLightingControlLogsApi(factoryId?: string): Promise<void> {
  if (!factoryId || factoryId === 'ALL') {
    saveStore(STORAGE_KEYS.lightingLogs, [])
    return
  }
  const logs = loadOrSeed(STORAGE_KEYS.lightingLogs, SEED_LIGHTING_LOGS)
  saveStore(
    STORAGE_KEYS.lightingLogs,
    logs.filter((l) => l.factoryId !== factoryId)
  )
}

export async function applyLightingSceneApi(
  factoryId: string,
  sceneId: LightingSceneId,
  options?: { silent?: boolean }
): Promise<void> {
  const circuits = loadOrSeed(STORAGE_KEYS.lighting, SEED_LIGHTING_CIRCUITS)
  const lamps = loadOrSeed(STORAGE_KEYS.lightingLamps, SEED_LIGHTING_LAMPS)
  const now = nowTimeStr()

  const sceneLabels: Record<LightingSceneId, string> = {
    production: '生产全开（100%）',
    patrol: '巡检节能（40%）',
    break: '午休交接（25%）',
    night: '夜间安防（通道/路灯开启）',
    all_off: '全厂关闭（0%）'
  }

  const factoryName =
    PORTAL_FACTORIES.find((f) => f.id === factoryId)?.name ?? '全集团'

  for (const lamp of lamps) {
    if (factoryId !== 'ALL' && lamp.factoryId !== factoryId) continue
    if (!lamp.online || lamp.faultMessage) continue

    if (sceneId === 'production') {
      lamp.isOn = true
      lamp.brightness = 100
      lamp.mode = 'schedule'
    } else if (sceneId === 'patrol') {
      lamp.isOn = true
      lamp.brightness = 40
      lamp.mode = 'sensor'
    } else if (sceneId === 'break') {
      lamp.isOn = true
      lamp.brightness = 25
      lamp.mode = 'schedule'
    } else if (sceneId === 'night') {
      const keepOn =
        lamp.fixtureType === '智慧路灯' ||
        lamp.zoneName.includes('道路') ||
        lamp.zoneName.includes('涂装') ||
        lamp.zoneName.includes('热处理') ||
        lamp.zoneName.includes('储能')
      lamp.isOn = keepOn
      lamp.brightness = keepOn ? 50 : 0
      lamp.mode = 'sensor'
    } else {
      lamp.isOn = false
      lamp.brightness = 0
      lamp.mode = 'manual'
    }
    recalcLampTelemetry(lamp)
    lamp.updatedAt = now
  }

  const affectedCircuitIds = new Set(
    lamps
      .filter((l) => factoryId === 'ALL' || l.factoryId === factoryId)
      .map((l) => l.circuitId)
  )
  affectedCircuitIds.forEach((cid) => syncCircuitFromLamps(cid, circuits, lamps, now))

  saveStore(STORAGE_KEYS.lightingLamps, lamps)
  saveStore(STORAGE_KEYS.lighting, circuits)

  if (!options?.silent) {
    appendLightingLog({
      factoryId: factoryId === 'ALL' ? 'ent-fac-1' : factoryId,
      targetType: 'scene',
      targetName: `${factoryName} · 场景下发`,
      action: `执行场景：${sceneLabels[sceneId]}`,
      operator: getCurrentOperatorName(),
      result: 'success'
    })
  }
}

export async function updateLightingCircuitApi(
  id: string,
  patch: Partial<Pick<LightingCircuit, 'isOn' | 'brightness' | 'mode'>>
): Promise<LightingCircuit> {
  const list = loadOrSeed(STORAGE_KEYS.lighting, SEED_LIGHTING_CIRCUITS)
  const lamps = loadOrSeed(STORAGE_KEYS.lightingLamps, SEED_LIGHTING_LAMPS)
  const target = list.find((c) => c.id === id)
  if (!target) throw new Error('照明回路不存在')

  const now = nowTimeStr()
  let actionDesc = ''

  if (typeof patch.isOn === 'boolean') {
    target.isOn = patch.isOn
    if (!patch.isOn) {
      target.brightness = 0
      target.currentKw = 0
    } else if (target.brightness === 0) {
      target.brightness = 80
      target.currentKw = Number((target.ratedKw * 0.8).toFixed(1))
    }
    actionDesc = patch.isOn ? `回路开启（${target.brightness}%）` : '回路关闭'
  }
  if (typeof patch.brightness === 'number') {
    target.brightness = patch.brightness
    target.isOn = patch.brightness > 0
    target.currentKw = Number(((target.ratedKw * patch.brightness) / 100).toFixed(1))
    actionDesc = `回路调光至 ${patch.brightness}%`
  }
  if (patch.mode) {
    target.mode = patch.mode
    const label = patch.mode === 'schedule' ? '定时策略' : patch.mode === 'sensor' ? '感应联动' : '手动控制'
    actionDesc = `切换策略为${label}`
  }
  target.updatedAt = now

  for (const lamp of lamps) {
    if (lamp.circuitId !== id || !lamp.online || lamp.faultMessage) continue
    if (typeof patch.isOn === 'boolean' || typeof patch.brightness === 'number') {
      lamp.isOn = target.isOn
      lamp.brightness = target.brightness
      recalcLampTelemetry(lamp)
    }
    if (patch.mode) lamp.mode = patch.mode
    lamp.updatedAt = now
  }

  saveStore(STORAGE_KEYS.lighting, list)
  saveStore(STORAGE_KEYS.lightingLamps, lamps)

  if (actionDesc) {
    appendLightingLog({
      factoryId: target.factoryId,
      targetType: 'circuit',
      targetName: `${target.circuitName} (${target.circuitCode})`,
      action: actionDesc,
      operator: getCurrentOperatorName(),
      result: 'success'
    })
  }
  return { ...target }
}

export async function batchSwitchLightingApi(
  ids: string[],
  isOn: boolean
): Promise<void> {
  const list = loadOrSeed(STORAGE_KEYS.lighting, SEED_LIGHTING_CIRCUITS)
  const lamps = loadOrSeed(STORAGE_KEYS.lightingLamps, SEED_LIGHTING_LAMPS)
  const now = nowTimeStr()
  let firstFactoryId = 'ent-fac-1'
  for (const item of list) {
    if (ids.includes(item.id)) {
      firstFactoryId = item.factoryId
      item.isOn = isOn
      item.brightness = isOn ? 80 : 0
      item.currentKw = isOn ? Number((item.ratedKw * 0.8).toFixed(1)) : 0
      item.updatedAt = now
    }
  }
  for (const lamp of lamps) {
    if (ids.includes(lamp.circuitId) && lamp.online && !lamp.faultMessage) {
      lamp.isOn = isOn
      lamp.brightness = isOn ? 80 : 0
      recalcLampTelemetry(lamp)
      lamp.updatedAt = now
    }
  }
  saveStore(STORAGE_KEYS.lighting, list)
  saveStore(STORAGE_KEYS.lightingLamps, lamps)
  appendLightingLog({
    factoryId: firstFactoryId,
    targetType: 'circuit',
    targetName: `批量 ${ids.length} 路照明回路`,
    action: isOn ? '批量开启（80%）' : '批量关闭',
    operator: getCurrentOperatorName(),
    result: 'success'
  })
}

export async function getEnergyAnalysisApi(query: EnergyAnalysisQuery): Promise<EnergyAnalysisResult> {
  const factor = !query.factoryId || query.factoryId === 'ALL' ? 1 : query.factoryId === 'ent-fac-1' ? 0.45 : query.factoryId === 'ent-fac-2' ? 0.34 : 0.21

  const mediumMeta = {
    electricity: { unit: 'kWh', base: 4202000, tceCoeff: 0.0001229, price: 0.79 },
    water: { unit: 't', base: 31450, tceCoeff: 0.0002571, price: 4.8 },
    gas: { unit: 'Nm³', base: 123000, tceCoeff: 0.00133, price: 3.9 },
    steam: { unit: 't', base: 8600, tceCoeff: 0.092, price: 210 }
  }[query.medium]

  const granFactor = query.granularity === 'day' ? 1 / 30 : query.granularity === 'year' ? 12 : 1
  const totalUsage = Math.round(mediumMeta.base * factor * granFactor)
  const totalTce = Number((totalUsage * mediumMeta.tceCoeff).toFixed(1))
  const totalCostYuan = Math.round(totalUsage * mediumMeta.price)

  const labels =
    query.granularity === 'day'
      ? ['02:00', '04:00', '06:00', '08:00', '10:00', '12:00', '14:00', '16:00', '18:00', '20:00', '22:00', '24:00']
      : query.granularity === 'year'
        ? ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月']
        : ['12-01', '12-04', '12-07', '12-10', '12-13', '12-16', '12-19', '12-22', '12-25', '12-28', '12-29']

  const baseWeights = [0.78, 0.72, 0.85, 0.94, 1.05, 0.98, 1.12, 1.18, 1.04, 0.96, 0.91, 0.84].slice(0, labels.length)
  const avgBucket = totalUsage / labels.length
  const current = baseWeights.map((w) => Math.round(avgBucket * w))
  const previous = baseWeights.map((w) => Math.round(avgBucket * w * 1.05))

  const touBreakdown = [
    { period: '尖峰' as const, kwh: Math.round(totalUsage * 0.14), costYuan: Math.round(totalUsage * 0.14 * 1.24), ratio: 14.0 },
    { period: '高峰' as const, kwh: Math.round(totalUsage * 0.36), costYuan: Math.round(totalUsage * 0.36 * 0.96), ratio: 36.0 },
    { period: '平段' as const, kwh: Math.round(totalUsage * 0.31), costYuan: Math.round(totalUsage * 0.31 * 0.68), ratio: 31.0 },
    { period: '低谷' as const, kwh: Math.round(totalUsage * 0.19), costYuan: Math.round(totalUsage * 0.19 * 0.34), ratio: 19.0 }
  ]

  const workshopCompare = [
    { workshopName: '冲压焊装车间', factoryName: '苏州高新第一工厂', usage: Math.round(totalUsage * 0.31), tce: Number((totalTce * 0.31).toFixed(1)), costYuan: Math.round(totalCostYuan * 0.32), unitIntensity: 42.6, yoyPercent: -5.4 },
    { workshopName: '精密涂装车间', factoryName: '苏州高新第一工厂', usage: Math.round(totalUsage * 0.24), tce: Number((totalTce * 0.24).toFixed(1)), costYuan: Math.round(totalCostYuan * 0.24), unitIntensity: 38.2, yoyPercent: -2.1 },
    { workshopName: '热处理车间', factoryName: '无锡精密装备第二工厂', usage: Math.round(totalUsage * 0.27), tce: Number((totalTce * 0.27).toFixed(1)), costYuan: Math.round(totalCostYuan * 0.27), unitIntensity: 56.4, yoyPercent: 3.8 },
    { workshopName: '动力站房与辅助区', factoryName: '苏州零碳产业园', usage: Math.round(totalUsage * 0.18), tce: Number((totalTce * 0.18).toFixed(1)), costYuan: Math.round(totalCostYuan * 0.17), unitIntensity: 19.8, yoyPercent: -6.2 }
  ].filter((w) => !query.factoryId || query.factoryId === 'ALL' || PORTAL_FACTORIES.find((f) => f.id === query.factoryId)?.name === w.factoryName)

  return {
    summary: {
      totalUsage,
      unit: mediumMeta.unit,
      totalTce,
      totalCostYuan,
      yoyPercent: -4.2,
      momPercent: -1.8,
      avgUnitPrice: mediumMeta.price
    },
    trend: { labels, current, previous },
    touBreakdown,
    workshopCompare
  }
}

export async function getReportsApi(params?: {
  factoryId?: string
  type?: string
  keyword?: string
}): Promise<EnergyReportItem[]> {
  const list = loadOrSeed(STORAGE_KEYS.reports, SEED_ENERGY_REPORTS)
  return list.filter((r) => {
    if (params?.factoryId && params.factoryId !== 'ALL' && r.factoryId !== 'ALL' && r.factoryId !== params.factoryId) return false
    if (params?.type && params.type !== 'ALL' && r.type !== params.type) return false
    if (params?.keyword) {
      const kw = params.keyword.trim().toLowerCase()
      return r.title.toLowerCase().includes(kw) || r.reportNo.toLowerCase().includes(kw)
    }
    return true
  })
}

const SEED_REPORT_SCHEDULES: ReportSchedulePlan[] = [
  {
    id: 'sch-rpt-1',
    name: '全集团月度能源综合汇报',
    type: '月报',
    factoryId: 'ALL',
    factoryName: '全集团（多厂区汇总）',
    frequency: 'monthly',
    runTime: '08:30',
    dayOfMonth: 1,
    cronDesc: '每月 1 日 08:30',
    autoPdf: true,
    enabled: true,
    lastRunAt: '2026-12-01 08:30',
    nextRunAt: '2027-01-01 08:30'
  },
  {
    id: 'sch-rpt-2',
    name: '苏州一厂每日用能晨报',
    type: '日报',
    factoryId: 'ent-fac-1',
    factoryName: '苏州高新第一工厂',
    frequency: 'daily',
    runTime: '08:00',
    cronDesc: '每日 08:00',
    autoPdf: true,
    enabled: true,
    lastRunAt: '2026-12-30 08:00',
    nextRunAt: '2026-12-31 08:00'
  },
  {
    id: 'sch-rpt-3',
    name: '无锡二厂周度能源平衡与损耗汇报',
    type: '能源平衡',
    factoryId: 'ent-fac-2',
    factoryName: '无锡精密装备第二工厂',
    frequency: 'weekly',
    runTime: '09:00',
    dayOfWeek: 1,
    cronDesc: '每周一 09:00',
    autoPdf: true,
    enabled: false,
    lastRunAt: '2026-12-28 09:00',
    nextRunAt: '2027-01-04 09:00'
  }
]

function buildLiveReportContent(params: {
  factoryId: string
  period: string
  type: EnergyReportItem['type']
}): Pick<
  EnergyReportItem,
  | 'totalTce'
  | 'totalCostYuan'
  | 'yoyRate'
  | 'momRate'
  | 'lossRate'
  | 'summaryNote'
  | 'recommendations'
  | 'trendLabels'
  | 'trendValues'
  | 'balanceRows'
  | 'rows'
> {
  const granularity: 'day' | 'month' = params.period.length === 10 ? 'day' : 'month'
  const tree = buildLiveStatisticsTree('area')

  // 定位目标节点及其下级对标节点
  const findTargetNode = (
    nodes: { id: string; label: string; children?: any[] }[],
    targetId: string
  ): { id: string; label: string; children?: any[] } | null => {
    for (const n of nodes) {
      if (n.id === targetId) return n
      if (n.children?.length) {
        const hit = findTargetNode(n.children, targetId)
        if (hit) return hit
      }
    }
    return null
  }

  const rootNode =
    params.factoryId === 'ALL' ? tree[0] : findTargetNode(tree, params.factoryId) ?? tree[0]
  const childNodes = rootNode?.children?.length ? rootNode.children : rootNode ? [rootNode] : []
  const nodeIds = childNodes.map((c) => c.id)

  const elecBench = computeLiveBenchmark({
    treeMode: 'area',
    nodeIds,
    medium: 'electricity',
    granularity,
    period: params.period
  })
  const waterBench = computeLiveBenchmark({
    treeMode: 'area',
    nodeIds,
    medium: 'water',
    granularity,
    period: params.period
  })
  const gasBench = computeLiveBenchmark({
    treeMode: 'area',
    nodeIds,
    medium: 'gas',
    granularity,
    period: params.period
  })

  const elecMap = new Map(elecBench.items.map((i) => [i.id, i.currentUsage]))
  const waterMap = new Map(waterBench.items.map((i) => [i.id, i.currentUsage]))
  const gasMap = new Map(gasBench.items.map((i) => [i.id, i.currentUsage]))

  const rows = childNodes.map((n) => {
    const electricityKwh = elecMap.get(n.id) ?? 0
    const waterTon = waterMap.get(n.id) ?? 0
    const gasNm3 = gasMap.get(n.id) ?? 0
    const tce = Number(
      (electricityKwh * 0.0001229 + waterTon * 0.0000857 + gasNm3 * 0.0012143).toFixed(2)
    )
    const costYuan = Math.round(electricityKwh * 0.78 + waterTon * 4.2 + gasNm3 * 3.8)
    return {
      itemName: n.label,
      electricityKwh,
      waterTon,
      gasNm3,
      tce,
      costYuan
    }
  })

  const totalTce = Number(rows.reduce((s, r) => s + r.tce, 0).toFixed(2))
  const totalCostYuan = rows.reduce((s, r) => s + r.costYuan, 0)

  const yoyRes = rootNode
    ? computeLiveCompare({
        kind: 'yoy',
        treeMode: 'area',
        nodeId: rootNode.id,
        medium: 'electricity',
        granularity,
        period: params.period
      })
    : null
  const momRes = rootNode
    ? computeLiveCompare({
        kind: 'mom',
        treeMode: 'area',
        nodeId: rootNode.id,
        medium: 'electricity',
        granularity,
        period: params.period
      })
    : null
  const flowRes = computeLiveFlow({
    factoryId: params.factoryId,
    medium: 'electricity',
    granularity,
    period: params.period
  })

  const sortedByTce = [...rows].sort((a, b) => b.tce - a.tce)
  const topRow = sortedByTce[0]
  const yoyRate = yoyRes?.ratePercent ?? 0
  const momRate = momRes?.ratePercent ?? 0
  const lossRate = flowRes.overallLossRate ?? 0

  const summaryNote = `本统计周期（${params.period}）综合能耗 ${totalTce.toLocaleString()} tce，估算总用能费用 ¥${totalCostYuan.toLocaleString()}。主介质电力同比 ${yoyRate >= 0 ? '+' : ''}${yoyRate}%、环比 ${momRate >= 0 ? '+' : ''}${momRate}%；${
    topRow ? `重点用能单元为「${topRow.itemName}」（${topRow.tce.toLocaleString()} tce）。` : ''
  }`

  const recommendations: string[] = []
  if (topRow) {
    const share = totalTce > 0 ? ((topRow.tce / totalTce) * 100).toFixed(1) : '0.0'
    recommendations.push(
      `重点负荷管控：「${topRow.itemName}」占本期综合能耗 ${share}%，建议结合峰谷电价优化高耗能工段排产时段。`
    )
  }
  if (lossRate > 3) {
    recommendations.push(
      `线损与差额排查：本期电力综合未计量差额率达 ${lossRate}%（偏高），建议核查对应总分表互感器倍率与支路计量覆盖。`
    )
  } else {
    recommendations.push(
      `计量平衡良好：本期电力总分表综合差额率为 ${lossRate}%，处于行业 3% 以内合理区间，建议继续保持定期表计体检。`
    )
  }
  if (yoyRate > 5) {
    recommendations.push(
      `同比增幅预警：本期用电同比增长 ${yoyRate}%，建议联动产能数据核对单耗变化，排查空载待机能耗。`
    )
  } else {
    recommendations.push(
      `能效趋势稳定：本期用电同比变化 ${yoyRate >= 0 ? '+' : ''}${yoyRate}%，建议持续推进照明智能调光与空压机联控降耗。`
    )
  }

  return {
    totalTce,
    totalCostYuan,
    yoyRate,
    momRate,
    lossRate,
    summaryNote,
    recommendations,
    trendLabels: yoyRes?.points.map((p) => p.label) ?? [],
    trendValues: yoyRes?.points.map((p) => p.current) ?? [],
    balanceRows: flowRes.balanceRows,
    rows: rows.length ? rows : SEED_ENERGY_REPORTS[0].rows
  }
}

export async function createReportApi(payload: {
  title: string
  type: EnergyReportItem['type']
  factoryId: string
  period: string
  triggerSource?: 'manual' | 'schedule'
  scheduleName?: string
}): Promise<EnergyReportItem> {
  const list = loadOrSeed(STORAGE_KEYS.reports, SEED_ENERGY_REPORTS)
  const factoryName =
    payload.factoryId === 'ALL'
      ? '全集团（多厂区汇总）'
      : PORTAL_FACTORIES.find((f) => f.id === payload.factoryId)?.name ?? '指定厂区'

  const liveData = buildLiveReportContent({
    factoryId: payload.factoryId,
    period: payload.period,
    type: payload.type
  })

  const newReport: EnergyReportItem = {
    id: `rpt-${Date.now()}`,
    reportNo: `EMS-RPT-${payload.period.replace(/-/g, '')}-${String(list.length + 1).padStart(2, '0')}`,
    title: payload.title,
    type: payload.type,
    factoryId: payload.factoryId,
    factoryName,
    period: payload.period,
    generatedAt: nowTimeStr(),
    status: 'ready',
    triggerSource: payload.triggerSource ?? 'manual',
    scheduleName: payload.scheduleName,
    ...liveData
  }
  const next = [newReport, ...list]
  saveStore(STORAGE_KEYS.reports, next)
  return newReport
}

export async function deleteReportApi(id: string): Promise<void> {
  const list = loadOrSeed(STORAGE_KEYS.reports, SEED_ENERGY_REPORTS)
  saveStore(
    STORAGE_KEYS.reports,
    list.filter((r) => r.id !== id)
  )
}

export async function getReportSchedulesApi(): Promise<ReportSchedulePlan[]> {
  return loadOrSeed(STORAGE_KEYS.reportSchedules, SEED_REPORT_SCHEDULES)
}

export async function createReportScheduleApi(payload: {
  name: string
  type: EnergyReportItem['type']
  factoryId: string
  frequency: 'daily' | 'weekly' | 'monthly'
  runTime: string
  dayOfWeek?: number
  dayOfMonth?: number
  autoPdf: boolean
}): Promise<ReportSchedulePlan> {
  const list = loadOrSeed(STORAGE_KEYS.reportSchedules, SEED_REPORT_SCHEDULES)
  const factoryName =
    payload.factoryId === 'ALL'
      ? '全集团（多厂区汇总）'
      : PORTAL_FACTORIES.find((f) => f.id === payload.factoryId)?.name ?? '指定厂区'

  const weekMap = ['', '周一', '周二', '周三', '周四', '周五', '周六', '周日']
  const cronDesc =
    payload.frequency === 'daily'
      ? `每日 ${payload.runTime}`
      : payload.frequency === 'weekly'
        ? `每${weekMap[payload.dayOfWeek || 1]} ${payload.runTime}`
        : `每月 ${payload.dayOfMonth || 1} 日 ${payload.runTime}`

  const nextRunAt =
    payload.frequency === 'daily'
      ? `2026-12-31 ${payload.runTime}`
      : payload.frequency === 'weekly'
        ? `2027-01-04 ${payload.runTime}`
        : `2027-01-${String(payload.dayOfMonth || 1).padStart(2, '0')} ${payload.runTime}`

  const item: ReportSchedulePlan = {
    id: `sch-rpt-${Date.now()}`,
    name: payload.name,
    type: payload.type,
    factoryId: payload.factoryId,
    factoryName,
    frequency: payload.frequency,
    runTime: payload.runTime,
    dayOfWeek: payload.dayOfWeek,
    dayOfMonth: payload.dayOfMonth,
    cronDesc,
    autoPdf: payload.autoPdf,
    enabled: true,
    nextRunAt
  }
  saveStore(STORAGE_KEYS.reportSchedules, [item, ...list])
  return item
}

export async function toggleReportScheduleApi(id: string, enabled: boolean): Promise<void> {
  const list = loadOrSeed(STORAGE_KEYS.reportSchedules, SEED_REPORT_SCHEDULES)
  const target = list.find((s) => s.id === id)
  if (target) {
    target.enabled = enabled
    saveStore(STORAGE_KEYS.reportSchedules, list)
  }
}

export async function deleteReportScheduleApi(id: string): Promise<void> {
  const list = loadOrSeed(STORAGE_KEYS.reportSchedules, SEED_REPORT_SCHEDULES)
  saveStore(
    STORAGE_KEYS.reportSchedules,
    list.filter((s) => s.id !== id)
  )
}

export async function triggerReportScheduleNowApi(id: string): Promise<EnergyReportItem> {
  const list = loadOrSeed(STORAGE_KEYS.reportSchedules, SEED_REPORT_SCHEDULES)
  const plan = list.find((s) => s.id === id)
  if (!plan) throw new Error('定时计划不存在')

  const period = plan.frequency === 'daily' ? '2026-12-29' : '2026-12'
  const report = await createReportApi({
    title: `${plan.name}（${period}）`,
    type: plan.type,
    factoryId: plan.factoryId,
    period,
    triggerSource: 'schedule',
    scheduleName: plan.name
  })

  plan.lastRunAt = nowTimeStr()
  saveStore(STORAGE_KEYS.reportSchedules, list)
  return report
}

// ==================== 能源分析 6 大子模块 API ====================

function getFactoryScale(factoryId?: string): number {
  if (!factoryId || factoryId === 'ALL') return 1
  if (factoryId === 'ent-fac-1') return 0.45
  if (factoryId === 'ent-fac-2') return 0.34
  return 0.21
}

const MEDIUM_META: Record<EnergyMedium, { label: string; unit: string; baseMonth: number; tceCoeff: number; price: number }> = {
  electricity: { label: '电力', unit: 'kWh', baseMonth: 4202000, tceCoeff: 0.0001229, price: 0.79 },
  water: { label: '工业新水', unit: 't', baseMonth: 31450, tceCoeff: 0.0002571, price: 4.8 },
  gas: { label: '天然气', unit: 'Nm³', baseMonth: 123000, tceCoeff: 0.00133, price: 3.9 },
  steam: { label: '蒸汽热力', unit: 't', baseMonth: 8600, tceCoeff: 0.092, price: 210 }
}

/** 动态读取 OP 端「空间区域管理」/「部门管理」实时目录树（带 4 级数据权限过滤） */
export async function getStatisticsTreeApi(mode: StatisticsTreeMode): Promise<StatisticsTreeNode[]> {
  return buildLiveStatisticsTree(mode)
}

/** 1. 能耗统计（实时由 OP 端区域/部门树、表计台账与统计口径驱动） */
export async function getEnergyStatisticsApi(params: {
  treeMode: StatisticsTreeMode
  nodeId: string
  granularity: 'day' | 'month' | 'year' | 'custom'
  period: string
  customRange?: [string, string]
  medium: EnergyMedium
}): Promise<EnergyStatisticsResult> {
  return computeLiveStatistics(params)
}

/** 2. 能耗同比（实时由 OP 端统计口径驱动） */
export async function getEnergyYoyApi(params: {
  treeMode: StatisticsTreeMode
  nodeId: string
  medium: EnergyMedium
  granularity: 'day' | 'month' | 'year'
  period: string
}): Promise<EnergyCompareResult> {
  return computeLiveCompare({ ...params, kind: 'yoy' })
}

/** 3. 能耗环比（实时由 OP 端统计口径驱动） */
export async function getEnergyMomApi(params: {
  treeMode: StatisticsTreeMode
  nodeId: string
  medium: EnergyMedium
  granularity: 'day' | 'month' | 'year'
  period: string
}): Promise<EnergyCompareResult> {
  return computeLiveCompare({ ...params, kind: 'mom' })
}

/** 4. 能耗趋势（含 ISO 50001 EnB 能源基准线与移动均值） */
export async function getEnergyTrendApi(params: {
  factoryId?: string
  medium: EnergyMedium
  range: '24h' | '7d' | '30d' | '12m'
}): Promise<EnergyTrendResult> {
  const meta = MEDIUM_META[params.medium]
  const scale = getFactoryScale(params.factoryId)

  let labels: string[] = []
  let bucketBase = 0
  let curve: number[] = []

  if (params.range === '24h') {
    labels = ['00:00', '02:00', '04:00', '06:00', '08:00', '10:00', '12:00', '14:00', '16:00', '18:00', '20:00', '22:00']
    bucketBase = (meta.baseMonth / 30 / 12) * scale
    curve = [0.55, 0.52, 0.5, 0.64, 1.18, 1.38, 1.24, 1.42, 1.46, 1.28, 1.15, 0.78]
  } else if (params.range === '7d') {
    labels = ['12-23', '12-24', '12-25', '12-26', '12-27', '12-28', '12-29']
    bucketBase = (meta.baseMonth / 30) * scale
    curve = [1.04, 1.02, 0.98, 0.95, 0.84, 1.08, 1.06]
  } else if (params.range === '30d') {
    labels = ['12-02', '12-05', '12-08', '12-11', '12-14', '12-17', '12-20', '12-23', '12-26', '12-29']
    bucketBase = (meta.baseMonth / 10) * scale
    curve = [0.95, 0.99, 1.06, 1.02, 0.91, 1.04, 1.09, 1.03, 0.94, 1.05]
  } else {
    labels = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月']
    bucketBase = meta.baseMonth * scale
    curve = [0.9, 0.76, 0.95, 0.99, 1.03, 1.14, 1.26, 1.24, 1.06, 0.96, 0.94, 1.01]
  }

  const actual = curve.map((c) => Math.round(bucketBase * c))
  const baseline = curve.map((c) => Math.round(bucketBase * (c * 1.035)))
  const movingAvg = actual.map((_, i) => {
    const start = Math.max(0, i - 2)
    const slice = actual.slice(start, i + 1)
    return Math.round(slice.reduce((a, b) => a + b, 0) / slice.length)
  })

  const total = actual.reduce((a, b) => a + b, 0)
  const avg = Math.round(total / actual.length)
  const maxVal = Math.max(...actual)
  const minVal = Math.min(...actual)
  const maxLabel = labels[actual.indexOf(maxVal)]
  const minLabel = labels[actual.indexOf(minVal)]
  const baseTotal = baseline.reduce((a, b) => a + b, 0)
  const baselineDeviation = Number((((total - baseTotal) / baseTotal) * 100).toFixed(1))

  return {
    unit: meta.unit,
    labels,
    actual,
    baseline,
    movingAvg,
    stats: { total, avg, maxVal, maxLabel, minVal, minLabel, baselineDeviation }
  }
}

/** 5. 横向对比（实时由 OP 端区域/部门树与统计口径驱动） */
export async function getEnergyBenchmarkApi(params: {
  treeMode: StatisticsTreeMode
  nodeIds: string[]
  medium: EnergyMedium
  granularity: 'day' | 'month' | 'year' | 'custom'
  period: string
  customRange?: [string, string]
}): Promise<EnergyBenchmarkResult> {
  return computeLiveBenchmark(params)
}

/** 6. 能源流向（严格按 OP 端「能流拓扑配置」区域物理计量层级实时驱动） */
export async function getEnergyFlowApi(params: {
  factoryId?: string
  medium: EnergyMedium
  granularity: 'day' | 'month' | 'year' | 'custom'
  period: string
  customRange?: [string, string]
}): Promise<EnergyFlowResult> {
  return computeLiveFlow(params)
}
