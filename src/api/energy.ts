import {
  PORTAL_FACTORIES,
  SEED_ENERGY_ALERTS,
  SEED_ENERGY_REPORTS,
  SEED_LIGHTING_CIRCUITS,
  SEED_REALTIME_METERS,
  SEED_WORKSPACE_TODOS
} from '@/mock/energySeed'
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
  reports: 'ems_portal_reports_v1'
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
      operator: '当前值班员',
      result: 'success'
    })
  }
  return { ...target }
}

export async function getLightingControlLogsApi(factoryId?: string): Promise<LightingControlLog[]> {
  const logs = loadOrSeed(STORAGE_KEYS.lightingLogs, SEED_LIGHTING_LOGS)
  if (!factoryId || factoryId === 'ALL') return logs
  return logs.filter((l) => l.factoryId === factoryId)
}

export async function applyLightingSceneApi(
  factoryId: string,
  sceneId: LightingSceneId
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

  appendLightingLog({
    factoryId: factoryId === 'ALL' ? 'ent-fac-1' : factoryId,
    targetType: 'scene',
    targetName: `${factoryName} · 场景下发`,
    action: `执行场景：${sceneLabels[sceneId]}`,
    operator: '当前值班员',
    result: 'success'
  })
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
      operator: '当前值班员',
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
    operator: '当前值班员',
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

export async function createReportApi(payload: {
  title: string
  type: EnergyReportItem['type']
  factoryId: string
  period: string
}): Promise<EnergyReportItem> {
  const list = loadOrSeed(STORAGE_KEYS.reports, SEED_ENERGY_REPORTS)
  const factoryName =
    payload.factoryId === 'ALL'
      ? '全集团（多厂区汇总）'
      : PORTAL_FACTORIES.find((f) => f.id === payload.factoryId)?.name ?? '指定厂区'

  const newReport: EnergyReportItem = {
    id: `rpt-${Date.now()}`,
    reportNo: `EMS-RPT-${payload.period.replace('-', '')}-${String(list.length + 1).padStart(2, '0')}`,
    title: payload.title,
    type: payload.type,
    factoryId: payload.factoryId,
    factoryName,
    period: payload.period,
    totalTce: 1842.4,
    totalCostYuan: 1528400,
    generatedAt: nowTimeStr(),
    status: 'ready',
    rows: SEED_ENERGY_REPORTS[0].rows
  }
  const next = [newReport, ...list]
  saveStore(STORAGE_KEYS.reports, next)
  return newReport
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

const AREA_TREE: StatisticsTreeNode[] = [
  {
    id: 'area-group',
    label: '华能智造科技集团',
    level: 'group',
    weight: 1,
    yoy: -4.2,
    children: [
      {
        id: 'area-fac-1',
        label: '苏州高新第一工厂',
        level: 'factory',
        weight: 0.45,
        yoy: -4.5,
        children: [
          { id: 'area-f1-east', label: '东区厂房（冲压/焊装）', level: 'leaf', weight: 0.22, yoy: -5.4 },
          { id: 'area-f1-south', label: '南区厂房（精密涂装）', level: 'leaf', weight: 0.15, yoy: -2.1 },
          { id: 'area-f1-util', label: '动力中心站房', level: 'leaf', weight: 0.08, yoy: -6.0 }
        ]
      },
      {
        id: 'area-fac-2',
        label: '无锡精密装备第二工厂',
        level: 'factory',
        weight: 0.34,
        yoy: 1.8,
        children: [
          { id: 'area-f2-a', label: 'A栋热处理厂房', level: 'leaf', weight: 0.21, yoy: 4.8 },
          { id: 'area-f2-b', label: 'B栋精密机加厂房', level: 'leaf', weight: 0.13, yoy: -3.2 }
        ]
      },
      {
        id: 'area-park-1',
        label: '苏州零碳产业园',
        level: 'factory',
        weight: 0.21,
        yoy: -5.1,
        children: [
          { id: 'area-pk-mg', label: '微网与公辅区', level: 'leaf', weight: 0.13, yoy: -6.2 },
          { id: 'area-pk-office', label: '研发办公楼', level: 'leaf', weight: 0.08, yoy: -2.8 }
        ]
      }
    ]
  }
]

const DEPT_TREE: StatisticsTreeNode[] = [
  {
    id: 'dept-group',
    label: '华能智造科技集团',
    level: 'group',
    weight: 1,
    yoy: -4.2,
    children: [
      {
        id: 'dept-fac-1',
        label: '苏州高新第一工厂',
        level: 'factory',
        weight: 0.45,
        yoy: -4.5,
        children: [
          { id: 'dept-f1-stamp', label: '冲压焊装车间', level: 'leaf', weight: 0.22, yoy: -5.4 },
          { id: 'dept-f1-paint', label: '精密涂装车间', level: 'leaf', weight: 0.15, yoy: -2.1 },
          { id: 'dept-f1-power', label: '动力保障部', level: 'leaf', weight: 0.08, yoy: -6.0 }
        ]
      },
      {
        id: 'dept-fac-2',
        label: '无锡精密装备第二工厂',
        level: 'factory',
        weight: 0.34,
        yoy: 1.8,
        children: [
          { id: 'dept-f2-heat', label: '热处理车间', level: 'leaf', weight: 0.21, yoy: 4.8 },
          { id: 'dept-f2-cnc', label: '精密机加车间', level: 'leaf', weight: 0.13, yoy: -3.2 }
        ]
      },
      {
        id: 'dept-park-1',
        label: '苏州零碳产业园',
        level: 'factory',
        weight: 0.21,
        yoy: -5.1,
        children: [
          { id: 'dept-pk-ops', label: '园区运维部', level: 'leaf', weight: 0.13, yoy: -6.2 },
          { id: 'dept-pk-admin', label: '综合行政部', level: 'leaf', weight: 0.08, yoy: -2.8 }
        ]
      }
    ]
  }
]

function findTreeNode(nodes: StatisticsTreeNode[], id: string): StatisticsTreeNode | null {
  for (const n of nodes) {
    if (n.id === id) return n
    if (n.children?.length) {
      const hit = findTreeNode(n.children, id)
      if (hit) return hit
    }
  }
  return null
}

export async function getStatisticsTreeApi(mode: StatisticsTreeMode): Promise<StatisticsTreeNode[]> {
  return JSON.parse(JSON.stringify(mode === 'area' ? AREA_TREE : DEPT_TREE)) as StatisticsTreeNode[]
}

function getDaysInMonth(period: string): number {
  const parts = period.split('-')
  const year = Number(parts[0]) || 2026
  const month = Number(parts[1]) || 12
  return new Date(year, month, 0).getDate()
}

function generateDateRangeLabels(startStr: string, endStr: string): string[] {
  const start = new Date(`${startStr}T00:00:00`)
  const end = new Date(`${endStr}T00:00:00`)
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) {
    return ['12-23', '12-24', '12-25', '12-26', '12-27', '12-28', '12-29']
  }
  const res: string[] = []
  const cursor = new Date(start)
  let guard = 0
  while (cursor <= end && guard < 90) {
    const mm = String(cursor.getMonth() + 1).padStart(2, '0')
    const dd = String(cursor.getDate()).padStart(2, '0')
    res.push(`${mm}-${dd}`)
    cursor.setDate(cursor.getDate() + 1)
    guard++
  }
  return res.length ? res : ['12-29']
}

/** 1. 能耗统计（MVP：按区域/按部门树、电/水/气单介质、日24h/月28~31天/年12月/自定义区间、不含折标与费用） */
export async function getEnergyStatisticsApi(params: {
  treeMode: StatisticsTreeMode
  nodeId: string
  granularity: 'day' | 'month' | 'year' | 'custom'
  period: string
  customRange?: [string, string]
  medium: EnergyMedium
}): Promise<EnergyStatisticsResult> {
  const tree = params.treeMode === 'area' ? AREA_TREE : DEPT_TREE
  const node = findTreeNode(tree, params.nodeId) ?? tree[0]
  const meta = MEDIUM_META[params.medium]

  let labels: string[] = []
  let weights: number[] = []
  let periodBase = 0

  if (params.granularity === 'day') {
    // 日统计：完整 24 小时 (00:00 ~ 23:00)
    labels = Array.from({ length: 24 }, (_, h) => `${String(h).padStart(2, '0')}:00`)
    weights = [
      0.42, 0.39, 0.38, 0.38, 0.40, 0.45,
      0.58, 0.86, 1.18, 1.34, 1.42, 1.36,
      1.12, 1.38, 1.46, 1.52, 1.48, 1.32,
      1.18, 1.10, 0.96, 0.78, 0.56, 0.46
    ]
    periodBase = (meta.baseMonth / 30) * node.weight
  } else if (params.granularity === 'month') {
    // 月统计：按所选自然月实际天数 (28 ~ 31 天)
    const days = getDaysInMonth(params.period)
    labels = Array.from({ length: days }, (_, i) => `${String(i + 1).padStart(2, '0')}日`)
    weights = Array.from({ length: days }, (_, i) => {
      const dow = i % 7
      const weekendDip = dow === 5 || dow === 6 ? 0.82 : 1.04
      const wave = 1 + Math.sin((i + 1) * 0.55) * 0.08
      return Number((weekendDip * wave).toFixed(3))
    })
    periodBase = meta.baseMonth * node.weight
  } else if (params.granularity === 'custom') {
    // 自定义区间：按日聚合（最多 90 天）
    const [startStr, endStr] = params.customRange ?? ['2026-12-15', '2026-12-29']
    labels = generateDateRangeLabels(startStr, endStr)
    weights = labels.map((_, i) => {
      const dow = i % 7
      const weekendDip = dow === 5 || dow === 6 ? 0.84 : 1.03
      const wave = 1 + Math.cos((i + 1) * 0.48) * 0.07
      return Number((weekendDip * wave).toFixed(3))
    })
    periodBase = (meta.baseMonth / 30) * labels.length * node.weight
  } else {
    // 年统计：完整 12 个月 (1月 ~ 12月)
    labels = Array.from({ length: 12 }, (_, m) => `${m + 1}月`)
    weights = [0.91, 0.78, 0.96, 1.01, 1.04, 1.13, 1.24, 1.26, 1.08, 0.98, 0.95, 1.02]
    periodBase = meta.baseMonth * 12 * node.weight
  }

  const weightSum = weights.reduce((a, b) => a + b, 0) || 1

  // 先计算各下级区域/部门在每个时间点上的精确整数用量，再向上汇总得到趋势图与 KPI，保证 100% 严丝合缝一致
  const listNodes = node.children?.length ? node.children : [node]
  const sumW = listNodes.reduce((s, c) => s + c.weight, 0) || 1
  const momOffsets = [-2.4, 1.6, -3.1, 2.8, -1.5, -0.9]

  const draftRows = listNodes.map((child, idx) => {
    const share = child.weight / sumW
    const timeValues = weights.map((w, tIdx) => {
      // 给不同区域/部门轻微的波峰错位，贴近真实分户曲线
      const phaseJitter = 1 + Math.sin((tIdx + 1) * 0.7 + idx * 1.1) * 0.04
      return Math.max(1, Math.round(((periodBase * share * w) / weightSum) * phaseJitter))
    })
    const cur = timeValues.reduce((a, b) => a + b, 0)
    const childMom = momOffsets[idx % momOffsets.length]
    const prev = Math.round(cur / (1 + childMom / 100))
    const yoyBase = Math.round(cur / (1 + child.yoy / 100))
    return {
      id: child.id,
      nodeName: child.label,
      timeValues,
      currentUsage: cur,
      prevUsage: prev,
      momPercent: childMom,
      yoyUsage: yoyBase,
      yoyPercent: child.yoy
    }
  })

  // 趋势图每个时间点的值 = 明细表对应时间列的精确合计
  const values = labels.map((_, tIdx) =>
    draftRows.reduce((sum, r) => sum + r.timeValues[tIdx], 0)
  )
  const currentTotal = values.reduce((a, b) => a + b, 0)
  const prevTotal = draftRows.reduce((s, r) => s + r.prevUsage, 0)
  const yoyTotal = draftRows.reduce((s, r) => s + r.yoyUsage, 0)

  const rows = draftRows.map((r) => ({
    ...r,
    sharePercent: currentTotal ? Number(((r.currentUsage / currentTotal) * 100).toFixed(1)) : 0
  }))

  const avgValue = Math.round(currentTotal / (values.length || 1))
  const peakValue = Math.max(...values)
  const peakLabel = labels[values.indexOf(peakValue)] || labels[0]

  // 同步生成按时段竖表数据（与趋势图 1:1 一致）
  const timeRows = labels.map((label, tIdx) => {
    const cur = values[tIdx]
    const slotMom = Number((Math.sin((tIdx + 1) * 0.9) * 4.5 - 1.2).toFixed(1))
    const slotYoy = Number((node.yoy + Math.cos((tIdx + 1) * 0.6) * 2.2).toFixed(1))
    const prev = Math.max(1, Math.round(cur / (1 + slotMom / 100)))
    const yoyBase = Math.max(1, Math.round(cur / (1 + slotYoy / 100)))
    return {
      label,
      currentUsage: cur,
      prevUsage: prev,
      momPercent: slotMom,
      yoyUsage: yoyBase,
      yoyPercent: slotYoy,
      sharePercent: currentTotal ? Number(((cur / currentTotal) * 100).toFixed(1)) : 0
    }
  })

  return {
    nodeId: node.id,
    nodeName: node.label,
    medium: params.medium,
    unit: meta.unit,
    kpis: {
      currentTotal,
      prevTotal,
      momPercent: prevTotal ? Number((((currentTotal - prevTotal) / prevTotal) * 100).toFixed(1)) : 0,
      yoyTotal,
      yoyPercent: yoyTotal ? Number((((currentTotal - yoyTotal) / yoyTotal) * 100).toFixed(1)) : 0,
      avgValue,
      peakValue,
      peakLabel
    },
    trend: {
      labels,
      values
    },
    rows,
    timeRows
  }
}

function buildCompareSeries(params: {
  treeMode: StatisticsTreeMode
  nodeId: string
  medium: EnergyMedium
  granularity: 'day' | 'month' | 'year'
  period: string
  kind: 'yoy' | 'mom'
}): EnergyCompareResult {
  const tree = params.treeMode === 'area' ? AREA_TREE : DEPT_TREE
  const node = findTreeNode(tree, params.nodeId) ?? tree[0]
  const meta = MEDIUM_META[params.medium]

  let labels: string[] = []
  let weights: number[] = []
  let periodBase = 0

  if (params.granularity === 'day') {
    labels = Array.from({ length: 24 }, (_, h) => `${String(h).padStart(2, '0')}:00`)
    weights = [
      0.42, 0.39, 0.38, 0.38, 0.40, 0.45,
      0.58, 0.86, 1.18, 1.34, 1.42, 1.36,
      1.12, 1.38, 1.46, 1.52, 1.48, 1.32,
      1.18, 1.10, 0.96, 0.78, 0.56, 0.46
    ]
    periodBase = (meta.baseMonth / 30) * node.weight
  } else if (params.granularity === 'month') {
    const days = getDaysInMonth(params.period)
    labels = Array.from({ length: days }, (_, i) => `${String(i + 1).padStart(2, '0')}日`)
    weights = Array.from({ length: days }, (_, i) => {
      const dow = i % 7
      const weekendDip = dow === 5 || dow === 6 ? 0.82 : 1.04
      return Number((weekendDip * (1 + Math.sin((i + 1) * 0.55) * 0.08)).toFixed(3))
    })
    periodBase = meta.baseMonth * node.weight
  } else {
    labels = Array.from({ length: 12 }, (_, m) => `${m + 1}月`)
    weights = [0.91, 0.78, 0.96, 1.01, 1.04, 1.13, 1.24, 1.26, 1.08, 0.98, 0.95, 1.02]
    periodBase = meta.baseMonth * 12 * node.weight
  }

  const weightSum = weights.reduce((a, b) => a + b, 0) || 1
  const seed = hashSeed(`${node.id}_${params.period}_${params.medium}_${params.kind}`)
  const dangerThreshold = params.kind === 'yoy' ? 8 : 10
  const warnThreshold = params.kind === 'yoy' ? 2 : 3

  const points = labels.map((label, idx) => {
    const current = Math.max(1, Math.round((periodBase * weights[idx]) / weightSum))
    const wave =
      params.kind === 'yoy'
        ? (node.yoy / 100) + Math.sin((idx + 1) * 0.65 + (seed % 7)) * 0.065
        : -0.015 + Math.cos((idx + 1) * 0.75 + (seed % 5)) * 0.085
    const baseline = Math.max(1, Math.round(current / (1 + wave)))
    const diff = current - baseline
    const rate = baseline ? Number(((diff / baseline) * 100).toFixed(1)) : 0
    const status =
      rate >= dangerThreshold
        ? ('danger' as const)
        : rate > warnThreshold
          ? ('warning' as const)
          : ('normal' as const)
    return { label, current, baseline, diff, rate, status }
  })

  const currentTotal = points.reduce((s, p) => s + p.current, 0)
  const baselineTotal = points.reduce((s, p) => s + p.baseline, 0)
  const diffTotal = currentTotal - baselineTotal
  const ratePercent = baselineTotal
    ? Number(((diffTotal / baselineTotal) * 100).toFixed(1))
    : 0
  const peak = [...points].sort((a, b) => b.rate - a.rate)[0] ?? { label: '-', rate: 0 }

  return {
    nodeId: node.id,
    nodeName: node.label,
    medium: params.medium,
    unit: meta.unit,
    currentTotal,
    baselineTotal,
    diffTotal,
    ratePercent,
    peakIncreaseLabel: peak.label,
    peakIncreaseRate: peak.rate,
    points
  }
}

/** 2. 能耗同比（MVP：左树按区域/部门单选 + 电/水/气 + 日/月/年） */
export async function getEnergyYoyApi(params: {
  treeMode: StatisticsTreeMode
  nodeId: string
  medium: EnergyMedium
  granularity: 'day' | 'month' | 'year'
  period: string
}): Promise<EnergyCompareResult> {
  return buildCompareSeries({ ...params, kind: 'yoy' })
}

/** 3. 能耗环比（MVP：左树按区域/部门单选 + 电/水/气 + 日/月/年） */
export async function getEnergyMomApi(params: {
  treeMode: StatisticsTreeMode
  nodeId: string
  medium: EnergyMedium
  granularity: 'day' | 'month' | 'year'
  period: string
}): Promise<EnergyCompareResult> {
  return buildCompareSeries({ ...params, kind: 'mom' })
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

function findTreeNodeWithParent(
  nodes: StatisticsTreeNode[],
  id: string,
  parentName = '集团顶层'
): { node: StatisticsTreeNode; parentName: string } | null {
  for (const n of nodes) {
    if (n.id === id) return { node: n, parentName }
    if (n.children?.length) {
      const hit = findTreeNodeWithParent(n.children, id, n.label)
      if (hit) return hit
    }
  }
  return null
}

function hashSeed(str: string): number {
  let h = 0
  for (let i = 0; i < str.length; i++) {
    h = (h * 31 + str.charCodeAt(i)) % 10000
  }
  return h
}

/** 5. 横向对比（MVP：树节点多选对比 + 日/月/年/自定义 + 多节点排名与分时段曲线） */
export async function getEnergyBenchmarkApi(params: {
  treeMode: StatisticsTreeMode
  nodeIds: string[]
  medium: EnergyMedium
  granularity: 'day' | 'month' | 'year' | 'custom'
  period: string
  customRange?: [string, string]
}): Promise<EnergyBenchmarkResult> {
  const tree = params.treeMode === 'area' ? AREA_TREE : DEPT_TREE
  const meta = MEDIUM_META[params.medium]

  let labels: string[] = []
  let baseWeights: number[] = []
  let granScale = 1

  if (params.granularity === 'day') {
    labels = Array.from({ length: 24 }, (_, h) => `${String(h).padStart(2, '0')}:00`)
    baseWeights = [
      0.42, 0.39, 0.38, 0.38, 0.40, 0.45,
      0.58, 0.86, 1.18, 1.34, 1.42, 1.36,
      1.12, 1.38, 1.46, 1.52, 1.48, 1.32,
      1.18, 1.10, 0.96, 0.78, 0.56, 0.46
    ]
    granScale = 1 / 30
  } else if (params.granularity === 'month') {
    const days = getDaysInMonth(params.period)
    labels = Array.from({ length: days }, (_, i) => `${String(i + 1).padStart(2, '0')}日`)
    baseWeights = Array.from({ length: days }, (_, i) => {
      const dow = i % 7
      const weekendDip = dow === 5 || dow === 6 ? 0.82 : 1.04
      return Number((weekendDip * (1 + Math.sin((i + 1) * 0.55) * 0.08)).toFixed(3))
    })
    granScale = 1
  } else if (params.granularity === 'custom') {
    const [s, e] = params.customRange ?? ['2026-12-15', '2026-12-29']
    labels = generateDateRangeLabels(s, e)
    baseWeights = labels.map((_, i) => {
      const dow = i % 7
      return Number(((dow === 5 || dow === 6 ? 0.84 : 1.03) * (1 + Math.cos((i + 1) * 0.5) * 0.07)).toFixed(3))
    })
    granScale = labels.length / 30
  } else {
    labels = Array.from({ length: 12 }, (_, m) => `${m + 1}月`)
    baseWeights = [0.91, 0.78, 0.96, 1.01, 1.04, 1.13, 1.24, 1.26, 1.08, 0.98, 0.95, 1.02]
    granScale = 12
  }

  const weightSum = baseWeights.reduce((a, b) => a + b, 0) || 1
  const periodFactor = 1 + ((hashSeed(params.period) % 11) - 5) * 0.008

  const resolvedNodes = params.nodeIds
    .map((id) => findTreeNodeWithParent(tree, id))
    .filter((x): x is { node: StatisticsTreeNode; parentName: string } => Boolean(x))

  if (!resolvedNodes.length) {
    return {
      medium: params.medium,
      unit: meta.unit,
      labels,
      totalUsage: 0,
      avgUsage: 0,
      maxItem: null,
      minItem: null,
      items: []
    }
  }

  const rawList = resolvedNodes.map(({ node, parentName }, idx) => {
    const nodeBase = meta.baseMonth * granScale * node.weight * periodFactor
    const trendValues = baseWeights.map((w, tIdx) => {
      const jitter = 1 + Math.sin((tIdx + 1) * 0.65 + idx * 1.45) * 0.09
      return Math.max(1, Math.round(((nodeBase * w) / weightSum) * jitter))
    })
    const currentUsage = trendValues.reduce((a, b) => a + b, 0)
    const avgSlotUsage = Math.round(currentUsage / (trendValues.length || 1))
    const peakSlotUsage = Math.max(...trendValues)
    const peakSlotLabel = labels[trendValues.indexOf(peakSlotUsage)] || labels[0]

    return {
      id: node.id,
      name: node.label,
      parentName,
      currentUsage,
      avgSlotUsage,
      peakSlotUsage,
      peakSlotLabel,
      trendValues
    }
  })

  // 按本期用量从高到低排名
  rawList.sort((a, b) => b.currentUsage - a.currentUsage)

  const totalUsage = rawList.reduce((s, x) => s + x.currentUsage, 0)
  const avgUsage = Math.round(totalUsage / rawList.length)

  const items = rawList.map((x, idx) => ({
    ...x,
    rank: idx + 1,
    diffToAvgRate: avgUsage ? Number((((x.currentUsage - avgUsage) / avgUsage) * 100).toFixed(1)) : 0,
    sharePercent: totalUsage ? Number(((x.currentUsage / totalUsage) * 100).toFixed(1)) : 0
  }))

  return {
    medium: params.medium,
    unit: meta.unit,
    labels,
    totalUsage,
    avgUsage,
    maxItem: { name: items[0].name, value: items[0].currentUsage },
    minItem: { name: items[items.length - 1].name, value: items[items.length - 1].currentUsage },
    items
  }
}

/** 6. 能源流向（MVP：按区域物理计量层级 + 电/水/气单介质 + 三级桑基图与能源平衡表） */
export async function getEnergyFlowApi(params: {
  factoryId?: string
  medium: EnergyMedium
  granularity: 'day' | 'month' | 'year' | 'custom'
  period: string
  customRange?: [string, string]
}): Promise<EnergyFlowResult> {
  const meta = MEDIUM_META[params.medium]
  const granScale =
    params.granularity === 'day'
      ? 1 / 30
      : params.granularity === 'year'
        ? 12
        : params.granularity === 'custom'
          ? generateDateRangeLabels(
              params.customRange?.[0] ?? '2026-12-15',
              params.customRange?.[1] ?? '2026-12-29'
            ).length / 30
          : 1

  const periodJitter = 1 + ((hashSeed(`${params.period}_${params.medium}`) % 9) - 4) * 0.01
  const scale = getFactoryScale(params.factoryId)
  const totalInput = Math.max(100, Math.round(meta.baseMonth * scale * granScale * periodJitter))
  const v = (ratio: number) => Math.max(1, Math.round(totalInput * ratio))

  const rootTitleMap: Record<EnergyMedium, string> = {
    electricity: '一级进线总表',
    water: '市政给水总表',
    gas: '燃气调压总表',
    steam: '蒸汽总管总表'
  }
  const rootName =
    !params.factoryId || params.factoryId === 'ALL'
      ? `集团${rootTitleMap[params.medium]}`
      : `${PORTAL_FACTORIES.find((f) => f.id === params.factoryId)?.name ?? '厂区'}${rootTitleMap[params.medium]}`

  let nodes: { name: string }[] = []
  let links: { source: string; target: string; value: number }[] = []
  let balanceRows: EnergyFlowResult['balanceRows'] = []
  let totalLoss = 0

  if (!params.factoryId || params.factoryId === 'ALL') {
    // 集团视角：集团总表 → 各厂区总表(+损耗) → 厂房/空间区域
    const f1 = v(0.435)
    const f2 = v(0.33)
    const pk = v(0.203)
    totalLoss = Math.max(1, totalInput - f1 - f2 - pk)

    const f1East = Math.round(f1 * 0.49)
    const f1South = Math.round(f1 * 0.33)
    const f1Util = Math.round(f1 * 0.16)
    const f1Loss = Math.max(1, f1 - f1East - f1South - f1Util)

    const f2A = Math.round(f2 * 0.59)
    const f2B = Math.round(f2 * 0.355)
    const f2Loss = Math.max(1, f2 - f2A - f2B)

    const pkMg = Math.round(pk * 0.61)
    const pkOffice = Math.round(pk * 0.365)
    const pkLoss = Math.max(1, pk - pkMg - pkOffice)

    nodes = [
      { name: rootName },
      { name: '苏州高新第一工厂' },
      { name: '无锡精密装备第二工厂' },
      { name: '苏州零碳产业园' },
      { name: '一级未计量与损耗' },
      { name: '东区厂房（冲压/焊装）' },
      { name: '南区厂房（精密涂装）' },
      { name: '动力中心站房' },
      { name: 'A栋热处理厂房' },
      { name: 'B栋精密机加厂房' },
      { name: '微网与公辅区' },
      { name: '研发办公楼' },
      { name: '厂内区域线损' }
    ]

    links = [
      { source: rootName, target: '苏州高新第一工厂', value: f1 },
      { source: rootName, target: '无锡精密装备第二工厂', value: f2 },
      { source: rootName, target: '苏州零碳产业园', value: pk },
      { source: rootName, target: '一级未计量与损耗', value: totalLoss },
      { source: '苏州高新第一工厂', target: '东区厂房（冲压/焊装）', value: f1East },
      { source: '苏州高新第一工厂', target: '南区厂房（精密涂装）', value: f1South },
      { source: '苏州高新第一工厂', target: '动力中心站房', value: f1Util },
      { source: '苏州高新第一工厂', target: '厂内区域线损', value: f1Loss },
      { source: '无锡精密装备第二工厂', target: 'A栋热处理厂房', value: f2A },
      { source: '无锡精密装备第二工厂', target: 'B栋精密机加厂房', value: f2B },
      { source: '无锡精密装备第二工厂', target: '厂内区域线损', value: f2Loss },
      { source: '苏州零碳产业园', target: '微网与公辅区', value: pkMg },
      { source: '苏州零碳产业园', target: '研发办公楼', value: pkOffice },
      { source: '苏州零碳产业园', target: '厂内区域线损', value: pkLoss }
    ]

    const makeRow = (tier: string, nodeName: string, inputVal: number, subMeterSum: number) => {
      const diffVal = Math.max(0, inputVal - subMeterSum)
      const lossRate = inputVal ? Number(((diffVal / inputVal) * 100).toFixed(2)) : 0
      const status =
        lossRate > 5 ? ('danger' as const) : lossRate > 3 ? ('warning' as const) : ('normal' as const)
      return { tier, nodeName, inputVal, subMeterSum, diffVal, lossRate, status }
    }

    balanceRows = [
      makeRow('一级 → 二级', rootName, totalInput, f1 + f2 + pk),
      makeRow('二级 → 三级', '苏州高新第一工厂总表', f1, f1East + f1South + f1Util),
      makeRow('二级 → 三级', '无锡精密装备第二工厂总表', f2, f2A + f2B),
      makeRow('二级 → 三级', '苏州零碳产业园总表', pk, pkMg + pkOffice)
    ]
  } else {
    // 单厂视角：厂区总表 → 二级厂房区域(+损耗) → 三级产线/末端区域
    const areaA = v(0.46)
    const areaB = v(0.31)
    const areaC = v(0.195)
    totalLoss = Math.max(1, totalInput - areaA - areaB - areaC)

    const a1 = Math.round(areaA * 0.64)
    const a2 = Math.round(areaA * 0.335)
    const aLoss = Math.max(1, areaA - a1 - a2)

    const b1 = Math.round(areaB * 0.58)
    const b2 = Math.round(areaB * 0.365)
    const bLoss = Math.max(1, areaB - b1 - b2)

    const c1 = Math.round(areaC * 0.72)
    const c2 = Math.round(areaC * 0.255)
    const cLoss = Math.max(1, areaC - c1 - c2)

    const zoneNames =
      params.factoryId === 'ent-fac-1'
        ? ['东区厂房（冲压/焊装）', '南区厂房（精密涂装）', '动力中心站房']
        : params.factoryId === 'ent-fac-2'
          ? ['A栋热处理厂房', 'B栋精密机加厂房', '公辅动力区']
          : ['微网与公辅区', '研发办公楼', '园区公共照明区']

    nodes = [
      { name: rootName },
      { name: zoneNames[0] },
      { name: zoneNames[1] },
      { name: zoneNames[2] },
      { name: '未计量与线损' },
      { name: '主工艺产线区' },
      { name: '热工与环境控制区' },
      { name: '公辅站房与照明区' },
      { name: '支路未计量差额' }
    ]

    links = [
      { source: rootName, target: zoneNames[0], value: areaA },
      { source: rootName, target: zoneNames[1], value: areaB },
      { source: rootName, target: zoneNames[2], value: areaC },
      { source: rootName, target: '未计量与线损', value: totalLoss },
      { source: zoneNames[0], target: '主工艺产线区', value: a1 },
      { source: zoneNames[0], target: '公辅站房与照明区', value: a2 },
      { source: zoneNames[0], target: '支路未计量差额', value: aLoss },
      { source: zoneNames[1], target: '热工与环境控制区', value: b1 },
      { source: zoneNames[1], target: '主工艺产线区', value: b2 },
      { source: zoneNames[1], target: '支路未计量差额', value: bLoss },
      { source: zoneNames[2], target: '公辅站房与照明区', value: c1 },
      { source: zoneNames[2], target: '热工与环境控制区', value: c2 },
      { source: zoneNames[2], target: '支路未计量差额', value: cLoss }
    ]

    const makeRow = (tier: string, nodeName: string, inputVal: number, subMeterSum: number) => {
      const diffVal = Math.max(0, inputVal - subMeterSum)
      const lossRate = inputVal ? Number(((diffVal / inputVal) * 100).toFixed(2)) : 0
      const status =
        lossRate > 5 ? ('danger' as const) : lossRate > 3 ? ('warning' as const) : ('normal' as const)
      return { tier, nodeName, inputVal, subMeterSum, diffVal, lossRate, status }
    }

    balanceRows = [
      makeRow('一级 → 二级', rootName, totalInput, areaA + areaB + areaC),
      makeRow('二级 → 三级', `${zoneNames[0]}分表`, areaA, a1 + a2),
      makeRow('二级 → 三级', `${zoneNames[1]}分表`, areaB, b1 + b2),
      makeRow('二级 → 三级', `${zoneNames[2]}分表`, areaC, c1 + c2)
    ]
  }

  const effectiveUsage = totalInput - totalLoss
  const overallLossRate = Number(((totalLoss / totalInput) * 100).toFixed(2))

  return {
    unit: meta.unit,
    totalInput,
    effectiveUsage,
    totalLoss,
    overallLossRate,
    nodes,
    links,
    balanceRows
  }
}
