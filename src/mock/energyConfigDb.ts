import type {
  AnalysisNodeBinding,
  AreaNode,
  EnergyFlowConfigNode,
  HistoricalBaselineRecord,
  ManualReadingRecord,
  MeterDevice,
  MeterReplaceLog
} from '@/types/energyConfig'
import {
  SEED_AREAS,
  SEED_BINDINGS,
  SEED_FLOW_NODES,
  SEED_METERS,
  SEED_REPLACE_LOGS
} from './energyConfigSeed'

const STORAGE_KEY = 'ems_energy_config_db_v1'

export interface EnergyConfigDatabase {
  areas: AreaNode[]
  meters: MeterDevice[]
  replaceLogs: MeterReplaceLog[]
  bindings: AnalysisNodeBinding[]
  flowNodes: EnergyFlowConfigNode[]
  manualReadings: ManualReadingRecord[]
  historicalBaselines: HistoricalBaselineRecord[]
}

function clone<T>(data: T): T {
  return JSON.parse(JSON.stringify(data))
}

function getInitialEnergyDb(): EnergyConfigDatabase {
  return {
    areas: clone(SEED_AREAS),
    meters: clone(SEED_METERS),
    replaceLogs: clone(SEED_REPLACE_LOGS),
    bindings: clone(SEED_BINDINGS),
    flowNodes: clone(SEED_FLOW_NODES),
    manualReadings: [],
    historicalBaselines: []
  }
}

export function loadEnergyDb(): EnergyConfigDatabase {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      const initial = getInitialEnergyDb()
      saveEnergyDb(initial)
      return initial
    }
    const parsed = JSON.parse(raw) as Partial<EnergyConfigDatabase>
    const valid =
      Array.isArray(parsed.areas) &&
      Array.isArray(parsed.meters) &&
      Array.isArray(parsed.replaceLogs) &&
      Array.isArray(parsed.bindings) &&
      Array.isArray(parsed.flowNodes)

    if (!valid) {
      const initial = getInitialEnergyDb()
      saveEnergyDb(initial)
      return initial
    }
    const db = parsed as EnergyConfigDatabase
    if (!Array.isArray(db.manualReadings)) db.manualReadings = []
    if (!Array.isArray(db.historicalBaselines)) db.historicalBaselines = []
    // 自动补齐旧缓存表计的 IoT 默认映射
    let patched = false
    const seedMap = new Map(SEED_METERS.map((m) => [m.id, m]))
    for (const m of db.meters) {
      if (!m.iotDeviceId) {
        const seed = seedMap.get(m.id)
        if (seed?.iotDeviceId) {
          m.iotDeviceId = seed.iotDeviceId
          m.iotDeviceName = seed.iotDeviceName
          m.iotPropertyKey = seed.iotPropertyKey
          m.iotUnitScale = seed.iotUnitScale
          patched = true
        }
      }
      if (m.collectMode === 'manual' && !m.manualReadCycle) {
        const seed = seedMap.get(m.id)
        m.manualReadCycle = seed?.manualReadCycle || 'monthly'
        patched = true
      }
    }
    // 自动补齐工厂级一级总表在按区域计量关联中的默认绑定（驱使能源流向桑基图直接复用）
    for (const seedBnd of SEED_BINDINGS) {
      if (
        seedBnd.nodeId.startsWith('ent-') &&
        seedBnd.calcMode === 'BINDING' &&
        !db.bindings.some(
          (b) =>
            b.treeMode === seedBnd.treeMode &&
            b.nodeId === seedBnd.nodeId &&
            b.medium === seedBnd.medium &&
            b.calcMode === 'BINDING' &&
            b.items.length > 0
        )
      ) {
        const idx = db.bindings.findIndex(
          (b) =>
            b.treeMode === seedBnd.treeMode &&
            b.nodeId === seedBnd.nodeId &&
            b.medium === seedBnd.medium
        )
        if (idx >= 0) db.bindings[idx] = clone(seedBnd)
        else db.bindings.push(clone(seedBnd))
        patched = true
      }
    }
    if (patched) saveEnergyDb(db)
    return db
  } catch {
    const initial = getInitialEnergyDb()
    saveEnergyDb(initial)
    return initial
  }
}

export function saveEnergyDb(db: EnergyConfigDatabase): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(db))
}
