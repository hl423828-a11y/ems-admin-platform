import type { StatisticsTreeMode } from '@/types/energy'
import type {
  AnalysisMedium,
  AnalysisNodeBinding,
  AreaNode,
  AreaTreeNode,
  BindingCalcMode,
  EnergyFlowConfigNode,
  EnergyFlowConfigTreeNode,
  HistoricalBaselineRecord,
  ManualReadingRecord,
  MeterCollectMode,
  MeterDevice,
  MeterOnlineStatus,
  MeterReplaceLog,
  MeterTelemetryPoint,
  MeterTelemetrySummary,
  MeterTier,
  MonitorTreeNode,
  NodeMeterBindingItem,
  TopologyCheckIssue
} from '@/types/energyConfig'
import type { Status } from '@/types/system'
import { buildTree, formatNow, generateId, loadDb, simulateDelay } from '@/mock/db'
import { collectEnterpriseSubtree, resolveSessionScopeContext } from '@/mock/dataScope'
import { loadEnergyDb, saveEnergyDb } from '@/mock/energyConfigDb'
import { SEED_IOT_DEVICES } from '@/mock/iotSeed'
import type { IotDeviceSnapshot } from '@/types/energyConfig'

// ==================== 1. 空间区域管理 API ====================

export interface AreaQuery {
  enterpriseId: string
  keyword?: string
  status?: Status | ''
}

function filterAreaTree(
  nodes: AreaTreeNode[],
  predicate: (node: AreaTreeNode) => boolean
): AreaTreeNode[] {
  const result: AreaTreeNode[] = []
  for (const node of nodes) {
    const children = node.children ? filterAreaTree(node.children, predicate) : []
    if (predicate(node) || children.length > 0) {
      result.push({
        ...node,
        children: children.length > 0 ? children : undefined
      })
    }
  }
  return result
}

export async function getAllAreas(enterpriseId?: string): Promise<AreaNode[]> {
  const sysDb = loadDb()
  const ctx = resolveSessionScopeContext(sysDb)
  const db = loadEnergyDb()
  const list = db.areas.filter((a) => {
    if (!ctx.isAll && !ctx.allowedEnterpriseIds.has(a.enterpriseId)) return false
    if (enterpriseId && a.enterpriseId !== enterpriseId) return false
    return true
  })
  return simulateDelay(list, 60)
}

export async function getAreaTree(query: AreaQuery): Promise<AreaTreeNode[]> {
  const sysDb = loadDb()
  const ctx = resolveSessionScopeContext(sysDb)
  if (!ctx.isAll && !ctx.allowedEnterpriseIds.has(query.enterpriseId)) {
    return simulateDelay([], 60)
  }

  const db = loadEnergyDb()
  const enterpriseAreas = db.areas.filter((a) => a.enterpriseId === query.enterpriseId)

  // 统计每个区域关联的安装表计与统计口径绑表数
  const installedCountMap = new Map<string, number>()
  for (const m of db.meters) {
    if (m.enterpriseId === query.enterpriseId && m.areaId && m.status === 1) {
      installedCountMap.set(m.areaId, (installedCountMap.get(m.areaId) || 0) + 1)
    }
  }
  const boundCountMap = new Map<string, number>()
  for (const b of db.bindings) {
    if (b.treeMode === 'area' && b.enterpriseId === query.enterpriseId && b.calcMode === 'BINDING') {
      boundCountMap.set(b.nodeId, (boundCountMap.get(b.nodeId) || 0) + b.items.length)
    }
  }

  const enriched = enterpriseAreas.map((a) => ({
    ...a,
    installedMeterCount: installedCountMap.get(a.id) || 0,
    boundMeterCount: boundCountMap.get(a.id) || 0
  }))

  let tree = buildTree(enriched) as AreaTreeNode[]

  const kw = query.keyword?.trim().toLowerCase() || ''
  if (kw || query.status !== undefined && query.status !== '') {
    tree = filterAreaTree(tree, (node) => {
      const matchKw =
        !kw ||
        node.name.toLowerCase().includes(kw) ||
        node.code.toLowerCase().includes(kw)
      const matchStatus =
        query.status === undefined || query.status === '' || node.status === query.status
      return matchKw && matchStatus
    })
  }

  return simulateDelay(tree, 80)
}

export async function createArea(
  payload: Omit<AreaNode, 'id' | 'createdAt'>
): Promise<AreaNode> {
  const db = loadEnergyDb()
  const code = payload.code.trim().toUpperCase()
  const duplicated = db.areas.some(
    (a) => a.enterpriseId === payload.enterpriseId && a.code.toUpperCase() === code
  )
  if (duplicated) {
    throw new Error(`该厂区下已存在区域编码「${code}」`)
  }
  const record: AreaNode = {
    ...payload,
    id: generateId('area'),
    code,
    name: payload.name.trim(),
    createdAt: formatNow()
  }
  db.areas.push(record)
  saveEnergyDb(db)
  return simulateDelay(record, 80)
}

export async function updateArea(
  id: string,
  payload: Partial<Omit<AreaNode, 'id' | 'createdAt' | 'enterpriseId'>>
): Promise<AreaNode> {
  const db = loadEnergyDb()
  const target = db.areas.find((a) => a.id === id)
  if (!target) throw new Error('空间区域不存在')

  if (payload.code) {
    const code = payload.code.trim().toUpperCase()
    const duplicated = db.areas.some(
      (a) =>
        a.id !== id &&
        a.enterpriseId === target.enterpriseId &&
        a.code.toUpperCase() === code
    )
    if (duplicated) throw new Error(`该厂区下已存在区域编码「${code}」`)
    payload.code = code
  }

  if (payload.parentId && payload.parentId === id) {
    throw new Error('不能将区域自身设为上级区域')
  }

  Object.assign(target, payload)
  saveEnergyDb(db)
  return simulateDelay(target, 80)
}

export async function getAreaRelatedCount(id: string): Promise<{
  childAreaCount: number
  activeChildAreaCount: number
  meterCount: number
  bindingCount: number
  flowNodeCount: number
}> {
  const db = loadEnergyDb()
  const children = db.areas.filter((a) => a.parentId === id)
  return simulateDelay(
    {
      childAreaCount: children.length,
      activeChildAreaCount: children.filter((c) => c.status === 1).length,
      meterCount: db.meters.filter((m) => m.areaId === id).length,
      bindingCount: db.bindings.filter(
        (b) => b.treeMode === 'area' && b.nodeId === id && b.items.length > 0
      ).length,
      flowNodeCount: 0
    },
    40
  )
}

export async function deleteArea(id: string): Promise<void> {
  const db = loadEnergyDb()
  if (db.areas.some((a) => a.parentId === id)) {
    throw new Error('该区域下存在下级空间节点，请先删除下级节点')
  }
  db.areas = db.areas.filter((a) => a.id !== id)
  // 清理该区域的绑定记录与表计位置引用
  db.bindings = db.bindings.filter((b) => !(b.treeMode === 'area' && b.nodeId === id))
  for (const m of db.meters) {
    if (m.areaId === id) m.areaId = undefined
  }
  saveEnergyDb(db)
  await simulateDelay(undefined, 80)
}

// ==================== 2. 计量表计管理 API ====================

export interface MeterQuery {
  enterpriseId?: string
  keyword?: string
  medium?: AnalysisMedium | ''
  tier?: MeterTier | ''
  collectMode?: MeterCollectMode | ''
  onlineStatus?: MeterOnlineStatus | ''
}

export async function getMeterList(query?: MeterQuery): Promise<MeterDevice[]> {
  const sysDb = loadDb()
  const ctx = resolveSessionScopeContext(sysDb)
  const db = loadEnergyDb()
  const kw = query?.keyword?.trim().toLowerCase() || ''

  const filterSubtree =
    query?.enterpriseId && query.enterpriseId !== 'ALL'
      ? collectEnterpriseSubtree(sysDb.enterprises, [query.enterpriseId])
      : null

  const list = db.meters.filter((m) => {
    if (!ctx.isAll && !ctx.allowedEnterpriseIds.has(m.enterpriseId)) return false
    if (filterSubtree && !filterSubtree.has(m.enterpriseId)) {
      return false
    }
    if (query?.medium && m.medium !== query.medium) return false
    if (query?.tier && m.tier !== query.tier) return false
    if (query?.collectMode && m.collectMode !== query.collectMode) return false
    if (query?.onlineStatus && m.onlineStatus !== query.onlineStatus) return false
    if (kw) {
      const hit =
        m.name.toLowerCase().includes(kw) ||
        m.code.toLowerCase().includes(kw) ||
        (m.gatewayCode || '').toLowerCase().includes(kw) ||
        (m.tagCode || '').toLowerCase().includes(kw)
      if (!hit) return false
    }
    return true
  })

  return simulateDelay(list, 80)
}

export async function createMeter(
  payload: Omit<MeterDevice, 'id' | 'createdAt' | 'latestReadAt' | 'enabledAt'> & {
    enabledAt?: string
  }
): Promise<MeterDevice> {
  const db = loadEnergyDb()
  const code = payload.code.trim().toUpperCase()
  if (db.meters.some((m) => m.code.toUpperCase() === code)) {
    throw new Error(`表计编号「${code}」已存在，请更换唯一编号`)
  }
  const now = formatNow()
  const record: MeterDevice = {
    ...payload,
    id: generateId('mtr'),
    code,
    name: payload.name.trim(),
    enabledAt: payload.enabledAt || now,
    latestReadAt: now,
    createdAt: now
  }
  db.meters.unshift(record)
  saveEnergyDb(db)
  return simulateDelay(record, 80)
}

export async function updateMeter(
  id: string,
  payload: Partial<Omit<MeterDevice, 'id' | 'createdAt'>>
): Promise<MeterDevice> {
  const db = loadEnergyDb()
  const target = db.meters.find((m) => m.id === id)
  if (!target) throw new Error('计量表计不存在')

  if (payload.code) {
    const code = payload.code.trim().toUpperCase()
    if (db.meters.some((m) => m.id !== id && m.code.toUpperCase() === code)) {
      throw new Error(`表计编号「${code}」已被其他表计占用`)
    }
    payload.code = code
  }

  // 若变更了停用状态，同步在线状态
  if (payload.status === 0) {
    payload.onlineStatus = 'disabled'
  } else if (payload.status === 1 && target.onlineStatus === 'disabled') {
    payload.onlineStatus = 'online'
  }

  // 若仅调整综合倍率，按比例更新月参考用量以反映实时核算变化
  if (
    typeof payload.ratio === 'number' &&
    payload.ratio > 0 &&
    payload.ratio !== target.ratio &&
    payload.baseMonthlyUsage === undefined
  ) {
    target.baseMonthlyUsage = Math.max(
      1,
      Math.round((target.baseMonthlyUsage * payload.ratio) / (target.ratio || 1))
    )
  }

  Object.assign(target, payload)
  saveEnergyDb(db)
  return simulateDelay(target, 80)
}

export async function getMeterRelatedCount(id: string): Promise<{
  bindingCount: number
  flowNodeCount: number
  replaceLogCount: number
}> {
  const db = loadEnergyDb()
  return simulateDelay(
    {
      bindingCount: db.bindings.filter((b) => b.items.some((i) => i.meterId === id)).length,
      flowNodeCount: 0,
      replaceLogCount: db.replaceLogs.filter((r) => r.meterId === id).length
    },
    40
  )
}

export async function deleteMeter(id: string): Promise<void> {
  const db = loadEnergyDb()
  const usedInBinding = db.bindings.some((b) => b.items.some((i) => i.meterId === id))
  if (usedInBinding) {
    throw new Error('该表计已被计量关联引用，请先解除引用或直接停用')
  }
  db.meters = db.meters.filter((m) => m.id !== id)
  db.replaceLogs = db.replaceLogs.filter((r) => r.meterId !== id)
  saveEnergyDb(db)
  await simulateDelay(undefined, 80)
}

export async function getMeterReplaceLogs(meterId: string): Promise<MeterReplaceLog[]> {
  const db = loadEnergyDb()
  const logs = db.replaceLogs
    .filter((r) => r.meterId === meterId)
    .sort((a, b) => (a.effectiveAt < b.effectiveAt ? 1 : -1))
  return simulateDelay(logs, 60)
}

export async function registerMeterReplace(payload: {
  meterId: string
  oldFinalReading: number
  newMeterCode: string
  newInitReading: number
  newRatio: number
  newIotDeviceId?: string
  newIotDeviceName?: string
  newIotPropertyKey?: string
  newIotUnitScale?: number
  effectiveAt: string
  operator: string
  remark: string
}): Promise<MeterReplaceLog> {
  const db = loadEnergyDb()
  const meter = db.meters.find((m) => m.id === payload.meterId)
  if (!meter) throw new Error('计量表计不存在')

  const nextCode = payload.newMeterCode.trim().toUpperCase()
  if (
    nextCode !== meter.code.toUpperCase() &&
    db.meters.some((m) => m.id !== meter.id && m.code.toUpperCase() === nextCode)
  ) {
    throw new Error(`新表编号「${nextCode}」已存在`)
  }

  const log: MeterReplaceLog = {
    id: generateId('rep'),
    meterId: meter.id,
    enterpriseId: meter.enterpriseId,
    oldMeterCode: meter.code,
    oldFinalReading: payload.oldFinalReading,
    oldRatio: meter.ratio,
    newMeterCode: nextCode,
    newInitReading: payload.newInitReading,
    newRatio: payload.newRatio,
    effectiveAt: payload.effectiveAt,
    operator: payload.operator,
    remark: payload.remark.trim(),
    createdAt: formatNow()
  }

  // 若综合倍率变化，同步修正计算基准，确保前台趋势即时体现倍率调整
  if (payload.newRatio > 0 && payload.newRatio !== meter.ratio) {
    meter.baseMonthlyUsage = Math.max(
      1,
      Math.round((meter.baseMonthlyUsage * payload.newRatio) / (meter.ratio || 1))
    )
  }

  meter.code = nextCode
  meter.ratio = payload.newRatio
  meter.initReading = payload.newInitReading
  meter.latestReading = payload.newInitReading
  meter.latestReadAt = payload.effectiveAt
  if (meter.collectMode === 'auto' && payload.newIotDeviceId !== undefined) {
    meter.iotDeviceId = payload.newIotDeviceId || undefined
    meter.iotDeviceName = payload.newIotDeviceName || undefined
    meter.iotPropertyKey = payload.newIotPropertyKey || undefined
    meter.iotUnitScale = payload.newIotUnitScale || 1
  }
  meter.onlineStatus = meter.status === 1 ? 'online' : 'disabled'

  db.replaceLogs.unshift(log)
  saveEnergyDb(db)
  return simulateDelay(log, 90)
}

// ==================== 3. 统计口径配置 API（区域/部门双视角解耦绑表） ====================

export async function getNodeBindings(params: {
  treeMode: StatisticsTreeMode
  medium: AnalysisMedium
  enterpriseId?: string
}): Promise<AnalysisNodeBinding[]> {
  const db = loadEnergyDb()
  const list = db.bindings.filter(
    (b) =>
      b.treeMode === params.treeMode &&
      b.medium === params.medium &&
      (!params.enterpriseId || params.enterpriseId === 'ALL' || b.enterpriseId === params.enterpriseId)
  )
  return simulateDelay(list, 60)
}

export async function saveNodeBinding(payload: {
  treeMode: StatisticsTreeMode
  enterpriseId: string
  nodeId: string
  medium: AnalysisMedium
  calcMode: BindingCalcMode
  items: NodeMeterBindingItem[]
}): Promise<AnalysisNodeBinding> {
  const db = loadEnergyDb()
  const now = formatNow()
  const existing = db.bindings.find(
    (b) =>
      b.treeMode === payload.treeMode &&
      b.nodeId === payload.nodeId &&
      b.medium === payload.medium
  )

  const normalizedItems =
    payload.calcMode === 'BINDING'
      ? payload.items.map((item) => ({
          meterId: item.meterId,
          sign: item.sign === -1 ? (-1 as const) : (1 as const),
          weightRatio: Math.min(1, Math.max(0.01, Number(item.weightRatio) || 1))
        }))
      : []

  if (existing) {
    existing.calcMode = payload.calcMode
    existing.items = normalizedItems
    existing.enterpriseId = payload.enterpriseId
    existing.updatedAt = now
    saveEnergyDb(db)
    return simulateDelay(existing, 80)
  }

  const record: AnalysisNodeBinding = {
    id: generateId('bnd'),
    treeMode: payload.treeMode,
    enterpriseId: payload.enterpriseId,
    nodeId: payload.nodeId,
    medium: payload.medium,
    calcMode: payload.calcMode,
    items: normalizedItems,
    updatedAt: now
  }
  db.bindings.push(record)
  saveEnergyDb(db)
  return simulateDelay(record, 80)
}

/** 一键统计口径健康体检：检查孤儿表、未配置末级节点、重复绑定与分摊超 100% */
export async function runBindingHealthCheck(params: {
  treeMode: StatisticsTreeMode
  medium: AnalysisMedium
  enterpriseId?: string
}): Promise<TopologyCheckIssue[]> {
  const sysDb = loadDb()
  const db = loadEnergyDb()
  const issues: TopologyCheckIssue[] = []

  const filterEnt = (entId: string) =>
    !params.enterpriseId || params.enterpriseId === 'ALL' || entId === params.enterpriseId

  const activeMeters = db.meters.filter(
    (m) => m.status === 1 && m.medium === params.medium && filterEnt(m.enterpriseId)
  )
  const modeBindings = db.bindings.filter(
    (b) => b.treeMode === params.treeMode && b.medium === params.medium && filterEnt(b.enterpriseId)
  )

  // 1. 检查末级节点是否未绑定表计
  if (params.treeMode === 'area') {
    const activeAreas = db.areas.filter((a) => a.status === 1 && filterEnt(a.enterpriseId))
    const parentIds = new Set(activeAreas.map((a) => a.parentId))
    const leaves = activeAreas.filter((a) => !parentIds.has(a.id))
    for (const leaf of leaves) {
      const b = modeBindings.find((x) => x.nodeId === leaf.id)
      if (!b || (b.calcMode === 'BINDING' && b.items.length === 0)) {
        issues.push({
          id: `iss-leaf-${leaf.id}`,
          severity: 'warning',
          category: '末级未配置',
          targetName: leaf.name,
          message: '末级空间区域未绑定计量表计，前台能耗统计将显示为 0'
        })
      }
    }
  } else {
    const activeDepts = sysDb.departments.filter(
      (d) => d.status === 1 && filterEnt(d.enterpriseId) && d.enterpriseId !== 'ent-group-1' && d.enterpriseId !== 'ent-sub-1'
    )
    const parentIds = new Set(activeDepts.map((d) => d.parentId))
    const leaves = activeDepts.filter((d) => !parentIds.has(d.id))
    for (const leaf of leaves) {
      const b = modeBindings.find((x) => x.nodeId === leaf.id)
      if (!b || (b.calcMode === 'BINDING' && b.items.length === 0)) {
        issues.push({
          id: `iss-dept-${leaf.id}`,
          severity: 'warning',
          category: '末级未配置',
          targetName: leaf.name,
          message: '末级部门/车间未绑定计量表计，按部门统计将显示为 0'
        })
      }
    }
  }

  // 2. 检查二/三级孤儿表（在线但未被本维度任何节点引用）
  const usedMeterIds = new Set<string>()
  const meterRatioSum = new Map<string, number>()
  for (const b of modeBindings) {
    if (b.calcMode !== 'BINDING') continue
    for (const item of b.items) {
      usedMeterIds.add(item.meterId)
      if (item.sign === 1) {
        meterRatioSum.set(item.meterId, (meterRatioSum.get(item.meterId) || 0) + item.weightRatio)
      }
    }
  }

  for (const m of activeMeters) {
    if (m.tier >= 1 && !usedMeterIds.has(m.id)) {
      issues.push({
        id: `iss-orphan-${m.id}`,
        severity: 'info',
        category: '未挂载表计',
        targetName: `${m.name} (${m.code})`,
        message: `该${m.tier}级表计在当前${params.treeMode === 'area' ? '区域' : '部门'}关联中未被任何节点绑定`
      })
    }
    const sumRatio = meterRatioSum.get(m.id) || 0
    if (sumRatio > 1.001) {
      issues.push({
        id: `iss-over-${m.id}`,
        severity: 'error',
        category: '重复计入风险',
        targetName: `${m.name} (${m.code})`,
        message: `正向分摊系数累计达 ${Math.round(sumRatio * 100)}%，超过 100%，可能导致汇总翻倍`
      })
    }
  }

  // 3. 检查引用了已停用表计的口径
  for (const b of modeBindings) {
    for (const item of b.items) {
      const m = db.meters.find((x) => x.id === item.meterId)
      if (m && m.status === 0) {
        issues.push({
          id: `iss-dis-${b.id}-${m.id}`,
          severity: 'warning',
          category: '引用已停用表计',
          targetName: `${m.name} (${m.code})`,
          message: '该表计已处于停用状态，请核查是否需要从统计口径中移除或换表'
        })
      }
    }
  }

  return simulateDelay(issues, 80)
}

// ==================== 4. 三级能流拓扑配置 API（仅按区域物理计量层级） ====================

export async function getFlowConfigTree(params: {
  enterpriseId: string
  medium: AnalysisMedium
}): Promise<EnergyFlowConfigTreeNode[]> {
  const sysDb = loadDb()
  const ctx = resolveSessionScopeContext(sysDb)
  if (!ctx.isAll && !ctx.allowedEnterpriseIds.has(params.enterpriseId)) {
    return simulateDelay([], 60)
  }

  const db = loadEnergyDb()
  const list = db.flowNodes.filter(
    (f) => f.enterpriseId === params.enterpriseId && f.medium === params.medium
  )

  const meterMap = new Map(db.meters.map((m) => [m.id, m]))
  const tree = buildTree(list) as EnergyFlowConfigTreeNode[]

  // 递归填充实时月参考输入与下级汇总差额预览
  const annotate = (node: EnergyFlowConfigTreeNode): number => {
    const inputVal = node.meterIds.reduce((sum, mid) => {
      const m = meterMap.get(mid)
      if (!m || m.status === 0) return sum
      return sum + m.baseMonthlyUsage
    }, 0)
    node.previewInput = inputVal

    if (node.children?.length) {
      const subSum = node.children.reduce((sum, child) => sum + annotate(child), 0)
      const diff = inputVal - subSum
      node.previewSubSum = subSum
      node.previewDiff = diff
      node.previewLossRate = inputVal > 0 ? Number(((diff / inputVal) * 100).toFixed(2)) : 0
    }
    return inputVal
  }

  tree.forEach((root) => annotate(root))
  return simulateDelay(tree, 80)
}

export async function createFlowConfigNode(
  payload: Omit<EnergyFlowConfigNode, 'id' | 'updatedAt'>
): Promise<EnergyFlowConfigNode> {
  const db = loadEnergyDb()
  if (payload.parentId === '0') {
    const existsRoot = db.flowNodes.some(
      (f) =>
        f.enterpriseId === payload.enterpriseId &&
        f.medium === payload.medium &&
        f.parentId === '0'
    )
    if (existsRoot) {
      throw new Error('该工厂当前能源介质已存在一级总表根节点，请在根节点下新增下级流向节点')
    }
  }
  const record: EnergyFlowConfigNode = {
    ...payload,
    id: generateId('flw'),
    name: payload.name.trim(),
    updatedAt: formatNow()
  }
  db.flowNodes.push(record)
  saveEnergyDb(db)
  return simulateDelay(record, 80)
}

export async function updateFlowConfigNode(
  id: string,
  payload: Partial<Omit<EnergyFlowConfigNode, 'id' | 'enterpriseId' | 'medium' | 'updatedAt'>>
): Promise<EnergyFlowConfigNode> {
  const db = loadEnergyDb()
  const target = db.flowNodes.find((f) => f.id === id)
  if (!target) throw new Error('能流拓扑节点不存在')

  if (payload.parentId) {
    if (payload.parentId === id) {
      throw new Error('不能将节点自身设为上级节点')
    }
    // 环路检测：确保新 parentId 不是当前节点的子孙
    let cursor = db.flowNodes.find((f) => f.id === payload.parentId)
    while (cursor) {
      if (cursor.id === id) {
        throw new Error('上级节点选择会导致能流拓扑成环，请重新选择')
      }
      cursor =
        cursor.parentId !== '0'
          ? db.flowNodes.find((f) => f.id === cursor!.parentId)
          : undefined
    }
  }

  Object.assign(target, payload, { updatedAt: formatNow() })
  saveEnergyDb(db)
  return simulateDelay(target, 80)
}

export async function deleteFlowConfigNode(id: string): Promise<void> {
  const db = loadEnergyDb()
  if (db.flowNodes.some((f) => f.parentId === id)) {
    throw new Error('该拓扑节点下仍有下级分表节点，请先删除下级节点')
  }
  db.flowNodes = db.flowNodes.filter((f) => f.id !== id)
  saveEnergyDb(db)
  await simulateDelay(undefined, 80)
}

export async function runFlowHealthCheck(params: {
  enterpriseId: string
  medium: AnalysisMedium
}): Promise<TopologyCheckIssue[]> {
  const db = loadEnergyDb()
  const issues: TopologyCheckIssue[] = []
  const nodes = db.flowNodes.filter(
    (f) => f.enterpriseId === params.enterpriseId && f.medium === params.medium && f.status === 1
  )
  const meterMap = new Map(db.meters.map((m) => [m.id, m]))

  const roots = nodes.filter((n) => n.parentId === '0')
  if (roots.length === 0) {
    issues.push({
      id: 'flw-no-root',
      severity: 'error',
      category: '缺少一级总表节点',
      targetName: '当前工厂拓扑',
      message: '尚未配置一级进线总表根节点，前台「能源流向」页面将无法绘制桑基图'
    })
  }

  // 检查节点空绑、跨介质绑定及负损耗风险
  const meterUsageMap = new Map<string, string[]>()
  for (const node of nodes) {
    if (!node.meterIds.length) {
      issues.push({
        id: `flw-empty-${node.id}`,
        severity: 'error',
        category: '未绑定实测表计',
        targetName: node.name,
        message: '能流节点必须绑定至少一块实测表计，否则输入量为 0'
      })
    }
    for (const mid of node.meterIds) {
      const m = meterMap.get(mid)
      if (!m) continue
      if (m.medium !== params.medium) {
        issues.push({
          id: `flw-med-${node.id}-${mid}`,
          severity: 'error',
          category: '介质不匹配',
          targetName: `${node.name} / ${m.code}`,
          message: '绑定表计与当前拓扑能源介质不一致'
        })
      }
      const list = meterUsageMap.get(mid) || []
      list.push(node.name)
      meterUsageMap.set(mid, list)
    }

    const children = nodes.filter((c) => c.parentId === node.id)
    if (children.length > 0) {
      const inputVal = node.meterIds.reduce(
        (s, mid) => s + (meterMap.get(mid)?.status === 1 ? meterMap.get(mid)!.baseMonthlyUsage : 0),
        0
      )
      const childSum = children.reduce(
        (s, c) =>
          s +
          c.meterIds.reduce(
            (cs, mid) =>
              cs + (meterMap.get(mid)?.status === 1 ? meterMap.get(mid)!.baseMonthlyUsage : 0),
            0
          ),
        0
      )
      if (childSum > inputVal && inputVal > 0) {
        issues.push({
          id: `flw-neg-${node.id}`,
          severity: 'warning',
          category: '出现负损耗偏差',
          targetName: node.name,
          message: `下级分表汇总 (${childSum.toLocaleString()}) 大于总表输入 (${inputVal.toLocaleString()})，请核查互感器倍率或拓扑归属`
        })
      } else if (inputVal > 0 && (inputVal - childSum) / inputVal > 0.12) {
        const rate = (((inputVal - childSum) / inputVal) * 100).toFixed(1)
        issues.push({
          id: `flw-highloss-${node.id}`,
          severity: 'info',
          category: '未计量差额偏高',
          targetName: node.name,
          message: `总分差额占比达 ${rate}%，建议核查是否存在漏挂二级/三级分表`
        })
      }
    }
  }

  for (const [mid, nodeNames] of meterUsageMap.entries()) {
    if (nodeNames.length > 1) {
      const m = meterMap.get(mid)
      issues.push({
        id: `flw-dup-${mid}`,
        severity: 'error',
        category: '表计重复挂载',
        targetName: `${m?.name || mid} (${m?.code || ''})`,
        message: `同一块表计被重复挂载于：${nodeNames.join('、')}`
      })
    }
  }

  return simulateDelay(issues, 80)
}

// ==================== 5. 人工抄表补录与历史同比基准导入 API ====================

export async function getManualReadings(params?: {
  enterpriseId?: string
  meterId?: string
}): Promise<ManualReadingRecord[]> {
  const sysDb = loadDb()
  const ctx = resolveSessionScopeContext(sysDb)
  const db = loadEnergyDb()
  const list = db.manualReadings.filter((r) => {
    if (!ctx.isAll && !ctx.allowedEnterpriseIds.has(r.enterpriseId)) return false
    if (params?.enterpriseId && params.enterpriseId !== 'ALL' && r.enterpriseId !== params.enterpriseId) {
      return false
    }
    if (params?.meterId && r.meterId !== params.meterId) return false
    return true
  })
  return simulateDelay(list, 60)
}

export async function addManualReading(payload: {
  meterId: string
  readingAt: string
  currentReading: number
  operator: string
  remark: string
}): Promise<ManualReadingRecord> {
  const db = loadEnergyDb()
  const meter = db.meters.find((m) => m.id === payload.meterId)
  if (!meter) throw new Error('计量表计不存在')

  const prevReading = meter.latestReading
  if (payload.currentReading < prevReading) {
    throw new Error(`本次示数 (${payload.currentReading}) 不能小于上期底数 (${prevReading})，若已更换新表请先做换表登记`)
  }

  const deltaUsage = Number(((payload.currentReading - prevReading) * meter.ratio).toFixed(2))
  const record: ManualReadingRecord = {
    id: generateId('rdg'),
    meterId: meter.id,
    enterpriseId: meter.enterpriseId,
    meterCode: meter.code,
    meterName: meter.name,
    medium: meter.medium,
    readingAt: payload.readingAt,
    prevReading,
    currentReading: payload.currentReading,
    ratio: meter.ratio,
    deltaUsage,
    operator: payload.operator,
    remark: payload.remark.trim(),
    createdAt: formatNow()
  }

  meter.latestReading = payload.currentReading
  meter.latestReadAt = payload.readingAt
  if (meter.status === 1) meter.onlineStatus = 'online'

  db.manualReadings.unshift(record)
  saveEnergyDb(db)
  return simulateDelay(record, 80)
}

export async function getHistoricalBaselines(params?: {
  treeMode?: StatisticsTreeMode
  medium?: AnalysisMedium | ''
}): Promise<HistoricalBaselineRecord[]> {
  const db = loadEnergyDb()
  const list = db.historicalBaselines.filter((r) => {
    if (params?.treeMode && r.treeMode !== params.treeMode) return false
    if (params?.medium && r.medium !== params.medium) return false
    return true
  })
  return simulateDelay(list, 60)
}

export async function upsertHistoricalBaselines(
  items: Array<{
    treeMode: StatisticsTreeMode
    nodeId: string
    nodeName: string
    medium: AnalysisMedium
    period: string
    usage: number
  }>,
  operator: string
): Promise<number> {
  const db = loadEnergyDb()
  const now = formatNow()
  let count = 0

  for (const item of items) {
    if (!item.nodeId || !item.period || !(item.usage >= 0)) continue
    const existing = db.historicalBaselines.find(
      (b) =>
        b.treeMode === item.treeMode &&
        b.nodeId === item.nodeId &&
        b.medium === item.medium &&
        b.period === item.period
    )
    if (existing) {
      existing.usage = item.usage
      existing.nodeName = item.nodeName
      existing.operator = operator
      existing.importedAt = now
    } else {
      db.historicalBaselines.unshift({
        id: generateId('his'),
        ...item,
        operator,
        importedAt: now
      })
    }
    count += 1
  }

  saveEnergyDb(db)
  return simulateDelay(count, 80)
}

export async function deleteHistoricalBaseline(id: string): Promise<void> {
  const db = loadEnergyDb()
  db.historicalBaselines = db.historicalBaselines.filter((b) => b.id !== id)
  saveEnergyDb(db)
  await simulateDelay(undefined, 60)
}

// ==================== 6. 底层物联网平台（IoT）设备同步与点位映射 API ====================

export interface IotDeviceWithBinding extends Omit<IotDeviceSnapshot, 'properties'> {
  properties: Array<
    IotDeviceSnapshot['properties'][number] & {
      boundMeterCode?: string
      boundMeterName?: string
    }
  >
}

export async function getIotDevices(params?: {
  enterpriseId?: string
  medium?: AnalysisMedium
}): Promise<IotDeviceWithBinding[]> {
  const db = loadEnergyDb()
  const filtered = SEED_IOT_DEVICES.filter((d) => {
    if (params?.enterpriseId && params.enterpriseId !== 'ALL' && d.enterpriseId !== params.enterpriseId) {
      return false
    }
    if (params?.medium && d.medium !== params.medium) return false
    return true
  })

  const enriched: IotDeviceWithBinding[] = filtered.map((dev) => ({
    ...dev,
    properties: dev.properties.map((prop) => {
      const bound = db.meters.find(
        (m) => m.iotDeviceId === dev.iotDeviceId && m.iotPropertyKey === prop.propertyKey
      )
      return {
        ...prop,
        boundMeterCode: bound?.code,
        boundMeterName: bound?.name
      }
    })
  }))

  return simulateDelay(enriched, 60)
}

export async function syncMeterFromIot(meterId: string): Promise<MeterDevice> {
  const db = loadEnergyDb()
  const meter = db.meters.find((m) => m.id === meterId)
  if (!meter) throw new Error('计量表计不存在')
  if (meter.collectMode !== 'auto' || !meter.iotDeviceId || !meter.iotPropertyKey) {
    throw new Error('该表计尚未关联底层 IoT 设备点位')
  }

  const iotDev = SEED_IOT_DEVICES.find((d) => d.iotDeviceId === meter.iotDeviceId)
  const iotProp = iotDev?.properties.find((p) => p.propertyKey === meter.iotPropertyKey)
  if (!iotDev || !iotProp) {
    throw new Error('底层 IoT 平台未找到对应设备或属性点位')
  }

  const scale = meter.iotUnitScale || iotProp.unitScale || 1
  const syncedVal = Number((iotProp.latestRawValue * scale).toFixed(1))

  meter.onlineStatus = meter.status === 0 ? 'disabled' : iotDev.online ? 'online' : 'offline'
  if (iotDev.online) {
    meter.latestReading = Math.max(meter.latestReading, syncedVal)
    meter.latestReadAt = formatNow()
  }

  saveEnergyDb(db)
  return simulateDelay({ ...meter }, 90)
}

// ==================== 7. 实时监控：表计树 & 正向有功/反向有功等多点位实时遥测 API ====================

export async function getMonitorMeterTree(params?: {
  factoryId?: string
  medium?: AnalysisMedium | ''
}): Promise<MonitorTreeNode[]> {
  const sysDb = loadDb()
  const ctx = resolveSessionScopeContext(sysDb)
  const db = loadEnergyDb()

  const factories = sysDb.enterprises
    .filter((e) => {
      if (e.orgType !== 'factory' && e.orgType !== 'park') return false
      if (e.status !== 1) return false
      if (!ctx.isAll && !ctx.allowedEnterpriseIds.has(e.id)) return false
      if (params?.factoryId && params.factoryId !== 'ALL' && e.id !== params.factoryId) return false
      return true
    })
    .sort((a, b) => a.sort - b.sort)

  const tree: MonitorTreeNode[] = []

  for (const fac of factories) {
    const facAreas = db.areas
      .filter((a) => a.enterpriseId === fac.id && a.status === 1)
      .sort((a, b) => a.sort - b.sort)
    const facMeters = db.meters.filter((m) => {
      if (m.enterpriseId !== fac.id || m.status !== 1) return false
      if (params?.medium && m.medium !== params.medium) return false
      return true
    })

    if (!facMeters.length) continue

    const areaMap = new Map<string, MonitorTreeNode>()
    for (const a of facAreas) {
      areaMap.set(a.id, {
        id: `mon-area-${a.id}`,
        label: a.name,
        nodeType: 'area',
        children: []
      })
    }

    const ungroupedMeters: MonitorTreeNode[] = []
    for (const m of facMeters) {
      const mNode: MonitorTreeNode = {
        id: m.id,
        label: m.name,
        nodeType: 'meter',
        meterId: m.id,
        medium: m.medium,
        onlineStatus: m.onlineStatus
      }
      if (m.areaId && areaMap.has(m.areaId)) {
        areaMap.get(m.areaId)!.children!.push(mNode)
      } else {
        ungroupedMeters.push(mNode)
      }
    }

    // 仅保留含表计的区域子树
    const areaRoots: MonitorTreeNode[] = []
    for (const a of facAreas) {
      const node = areaMap.get(a.id)!
      if (a.parentId !== '0' && areaMap.has(a.parentId)) {
        if (node.children?.length) {
          areaMap.get(a.parentId)!.children!.push(node)
        }
      }
    }
    for (const a of facAreas) {
      const node = areaMap.get(a.id)!
      if (a.parentId === '0' && node.children?.length) {
        areaRoots.push(node)
      }
    }

    tree.push({
      id: `mon-fac-${fac.id}`,
      label: fac.name,
      nodeType: 'factory',
      children: [...areaRoots, ...ungroupedMeters]
    })
  }

  return simulateDelay(tree, 60)
}

function deterministicJitter(seedStr: string, tick: number, span = 0.03): number {
  let h = 0
  for (let i = 0; i < seedStr.length; i++) h = (h * 31 + seedStr.charCodeAt(i)) % 1000
  const wave = Math.sin(h + tick * 0.85)
  return 1 + wave * span
}

export async function getMonitorMeterListTelemetry(
  meterIds: string[],
  refreshTick = 0
): Promise<MeterTelemetrySummary[]> {
  const results = await Promise.all(
    meterIds.map((id) => getMeterTelemetryDetail(id, refreshTick))
  )
  return results.filter((x): x is MeterTelemetrySummary => Boolean(x))
}

export async function getMeterTelemetryDetail(
  meterId: string,
  refreshTick = 0
): Promise<MeterTelemetrySummary | null> {
  const sysDb = loadDb()
  const db = loadEnergyDb()
  const meter = db.meters.find((m) => m.id === meterId)
  if (!meter) return null

  const enterpriseName =
    sysDb.enterprises.find((e) => e.id === meter.enterpriseId)?.name || '未知工厂'
  const areaName =
    (meter.areaId && db.areas.find((a) => a.id === meter.areaId)?.name) || '未分配区域'

  const isOffline = meter.onlineStatus === 'offline' || meter.status === 0
  const ptStatus = isOffline ? ('offline' as const) : ('normal' as const)
  const updatedAt = isOffline ? meter.latestReadAt : refreshTick > 0 ? formatNow() : meter.latestReadAt
  const j = (tag: string, span = 0.025) =>
    isOffline ? 1 : deterministicJitter(`${meter.id}_${tag}`, refreshTick, span)

  if (meter.medium === 'electricity') {
    const forwardActive = Number((meter.latestReading * meter.ratio * (isOffline ? 1 : 1 + refreshTick * 0.0001)).toFixed(2))
    const reverseActive = Number((forwardActive * (meter.tier === 1 ? 0.018 : 0.002)).toFixed(2))
    const forwardReactive = Number((forwardActive * 0.28).toFixed(2))
    const reverseReactive = Number((forwardActive * 0.012).toFixed(2))

    const sharpEp = Number((forwardActive * 0.14).toFixed(2))
    const peakEp = Number((forwardActive * 0.36).toFixed(2))
    const flatEp = Number((forwardActive * 0.31).toFixed(2))
    const valleyEp = Number((forwardActive - sharpEp - peakEp - flatEp).toFixed(2))

    const baseKw = Math.max(12, Math.round((meter.baseMonthlyUsage / 720) * 1.15))
    const activePower = isOffline ? 0 : Number((baseKw * j('P', 0.04)).toFixed(1))
    const pf = isOffline
      ? 0
      : Number(Math.min(0.99, Math.max(0.84, (meter.id.includes('f2') ? 0.88 : 0.94) * j('PF', 0.015))).toFixed(2))
    const pfa = isOffline ? 0 : Number(Math.min(0.99, Math.max(0.81, pf * j('PFa', 0.02))).toFixed(2))
    const pfb = isOffline ? 0 : Number(Math.min(0.99, Math.max(0.81, pf * j('PFb', 0.02))).toFixed(2))
    const pfc = isOffline ? 0 : Number(Math.min(0.99, Math.max(0.81, pf * j('PFc', 0.02))).toFixed(2))

    const pa = isOffline ? 0 : Number((activePower * 0.34 * j('Pa', 0.03)).toFixed(1))
    const pb = isOffline ? 0 : Number((activePower * 0.33 * j('Pb', 0.03)).toFixed(1))
    const pc = isOffline ? 0 : Number(Math.max(0, activePower - pa - pb).toFixed(1))

    const apparentPower = isOffline || pf === 0 ? 0 : Number((activePower / pf).toFixed(1))
    const reactivePower = isOffline
      ? 0
      : Number(Math.sqrt(Math.max(0, apparentPower * apparentPower - activePower * activePower)).toFixed(1))
    const demand15m = isOffline ? 0 : Number((activePower * 1.03).toFixed(1))

    const baseV = meter.tier === 1 ? 10000 : 220
    const ua = isOffline ? 0 : Number((baseV * j('Ua', 0.008)).toFixed(1))
    const ub = isOffline ? 0 : Number((baseV * j('Ub', 0.008)).toFixed(1))
    const uc = isOffline ? 0 : Number((baseV * j('Uc', 0.008)).toFixed(1))

    const baseI = isOffline ? 0 : (activePower * 1000) / (1.732 * (meter.tier === 1 ? 10000 : 380) * (pf || 0.9))
    const ia = isOffline ? 0 : Number((baseI * j('Ia', 0.035)).toFixed(1))
    const ib = isOffline ? 0 : Number((baseI * j('Ib', 0.035)).toFixed(1))
    const ic = isOffline ? 0 : Number((baseI * j('Ic', 0.035)).toFixed(1))
    const freq = isOffline ? 0 : Number((50 * j('Hz', 0.001)).toFixed(2))

    const mkPt = (
      key: string,
      name: string,
      tagCode: string,
      category: MeterTelemetryPoint['category'],
      categoryLabel: string,
      value: number,
      unit: string,
      warn = false
    ): MeterTelemetryPoint => ({
      key,
      name,
      tagCode,
      category,
      categoryLabel,
      value,
      displayValue: value.toLocaleString(undefined, { maximumFractionDigits: 2 }),
      unit,
      updatedAt,
      status: isOffline ? 'offline' : warn ? 'warning' : 'normal'
    })

    const points: MeterTelemetryPoint[] = [
      mkPt('ep_imp', '正向有功总电能', 'Ep_Imp_Total', 'energy', '电能示数', forwardActive, 'kWh'),
      mkPt('ep_exp', '反向有功总电能', 'Ep_Exp_Total', 'energy', '电能示数', reverseActive, 'kWh'),
      mkPt('eq_imp', '正向无功总电能', 'Eq_Imp_Total', 'energy', '电能示数', forwardReactive, 'kvarh'),
      mkPt('eq_exp', '反向无功总电能', 'Eq_Exp_Total', 'energy', '电能示数', reverseReactive, 'kvarh'),
      mkPt('ep_sharp', '尖峰正向有功电能', 'Ep_Sharp', 'energy', '电能示数', sharpEp, 'kWh'),
      mkPt('ep_peak', '高峰正向有功电能', 'Ep_Peak', 'energy', '电能示数', peakEp, 'kWh'),
      mkPt('ep_flat', '平段正向有功电能', 'Ep_Flat', 'energy', '电能示数', flatEp, 'kWh'),
      mkPt('ep_valley', '低谷正向有功电能', 'Ep_Valley', 'energy', '电能示数', valleyEp, 'kWh'),
      mkPt('p_total', '总有功功率', 'P_Total', 'power', '功率', activePower, 'kW'),
      mkPt('p_a', 'A相有功功率', 'P_A', 'power', '功率', pa, 'kW'),
      mkPt('p_b', 'B相有功功率', 'P_B', 'power', '功率', pb, 'kW'),
      mkPt('p_c', 'C相有功功率', 'P_C', 'power', '功率', pc, 'kW'),
      mkPt('q_total', '总无功功率', 'Q_Total', 'power', '功率', reactivePower, 'kvar'),
      mkPt('s_total', '总视在功率', 'S_Total', 'power', '功率', apparentPower, 'kVA'),
      mkPt('demand_15m', '15min 滑动需量', 'Demand_15m', 'power', '功率', demand15m, 'kW'),
      mkPt('pf_avg', '总功率因数', 'PF_Total', 'pf', '功率因数', pf, '', !isOffline && pf < 0.9),
      mkPt('pf_a', 'A相功率因数', 'PF_A', 'pf', '功率因数', pfa, '', !isOffline && pfa < 0.9),
      mkPt('pf_b', 'B相功率因数', 'PF_B', 'pf', '功率因数', pfb, '', !isOffline && pfb < 0.9),
      mkPt('pf_c', 'C相功率因数', 'PF_C', 'pf', '功率因数', pfc, '', !isOffline && pfc < 0.9),
      mkPt('ua', 'A相电压', 'U_A', 'electrical', '电压与电流', ua, 'V'),
      mkPt('ub', 'B相电压', 'U_B', 'electrical', '电压与电流', ub, 'V'),
      mkPt('uc', 'C相电压', 'U_C', 'electrical', '电压与电流', uc, 'V'),
      mkPt('ia', 'A相电流', 'I_A', 'electrical', '电压与电流', ia, 'A'),
      mkPt('ib', 'B相电流', 'I_B', 'electrical', '电压与电流', ib, 'A'),
      mkPt('ic', 'C相电流', 'I_C', 'electrical', '电压与电流', ic, 'A'),
      mkPt('freq', '电网频率', 'Freq', 'electrical', '电压与电流', freq, 'Hz')
    ]

    return simulateDelay(
      {
        meter,
        enterpriseName,
        areaName,
        highlights: [
          {
            key: 'ep_imp',
            label: '正向有功总电能',
            value: forwardActive.toLocaleString(undefined, { maximumFractionDigits: 2 }),
            unit: 'kWh'
          },
          {
            key: 'ep_exp',
            label: '反向有功总电能',
            value: reverseActive.toLocaleString(undefined, { maximumFractionDigits: 2 }),
            unit: 'kWh'
          },
          {
            key: 'p_total',
            label: '当前总有功功率',
            value: activePower.toLocaleString(),
            unit: 'kW'
          },
          {
            key: 'pf_avg',
            label: '平均功率因数',
            value: isOffline ? '—' : pf.toFixed(2),
            unit: '',
            warn: !isOffline && pf < 0.9
          }
        ],
        points
      },
      60
    )
  }

  // 水表 / 天然气表点位
  const isWater = meter.medium === 'water'
  const totalFlow = Number((meter.latestReading * meter.ratio).toFixed(2))
  const revFlow = Number((totalFlow * 0.001).toFixed(2))
  const instFlow = isOffline
    ? 0
    : Number(((meter.baseMonthlyUsage / 720) * 1.1 * j('flow', 0.05)).toFixed(2))
  const pressure = isOffline
    ? 0
    : Number(((isWater ? 0.36 : 42.5) * j('press', 0.02)).toFixed(2))
  const temp = isOffline
    ? 0
    : Number(((isWater ? 18.4 : 21.2) * j('temp', 0.02)).toFixed(1))

  const unitTotal = isWater ? 't' : 'Nm³'
  const unitInst = isWater ? 'm³/h' : 'Nm³/h'
  const unitPress = isWater ? 'MPa' : 'kPa'

  const points: MeterTelemetryPoint[] = [
    {
      key: 'flow_fwd',
      name: isWater ? '正向累计供水量' : '标况正向累计用气量',
      tagCode: isWater ? 'Flow_Fwd_Total' : 'Gas_Std_Total',
      category: 'flow',
      categoryLabel: '流量示数',
      value: totalFlow,
      displayValue: totalFlow.toLocaleString(undefined, { maximumFractionDigits: 2 }),
      unit: unitTotal,
      updatedAt,
      status: ptStatus
    },
    {
      key: 'flow_rev',
      name: isWater ? '反向累计流量' : '工况累计流量',
      tagCode: isWater ? 'Flow_Rev_Total' : 'Gas_Work_Total',
      category: 'flow',
      categoryLabel: '流量示数',
      value: revFlow,
      displayValue: revFlow.toLocaleString(undefined, { maximumFractionDigits: 2 }),
      unit: unitTotal,
      updatedAt,
      status: ptStatus
    },
    {
      key: 'flow_inst',
      name: isWater ? '瞬时体积流量' : '瞬时标况流量',
      tagCode: 'Flow_Instant',
      category: 'flow',
      categoryLabel: '工况参数',
      value: instFlow,
      displayValue: instFlow.toLocaleString(undefined, { maximumFractionDigits: 2 }),
      unit: unitInst,
      updatedAt,
      status: ptStatus
    },
    {
      key: 'pressure',
      name: isWater ? '管网供水压力' : '调压后燃气压力',
      tagCode: 'Pipe_Pressure',
      category: 'flow',
      categoryLabel: '工况参数',
      value: pressure,
      displayValue: pressure.toLocaleString(undefined, { maximumFractionDigits: 2 }),
      unit: unitPress,
      updatedAt,
      status: ptStatus
    },
    {
      key: 'temp',
      name: isWater ? '介质温度' : '燃气温度',
      tagCode: 'Medium_Temp',
      category: 'flow',
      categoryLabel: '工况参数',
      value: temp,
      displayValue: temp.toFixed(1),
      unit: '℃',
      updatedAt,
      status: ptStatus
    }
  ]

  return simulateDelay(
    {
      meter,
      enterpriseName,
      areaName,
      highlights: [
        {
          key: 'flow_fwd',
          label: isWater ? '正向累计供水量' : '标况累计用气量',
          value: totalFlow.toLocaleString(undefined, { maximumFractionDigits: 2 }),
          unit: unitTotal
        },
        {
          key: 'flow_rev',
          label: isWater ? '反向累计流量' : '工况累计流量',
          value: revFlow.toLocaleString(undefined, { maximumFractionDigits: 2 }),
          unit: unitTotal
        },
        {
          key: 'flow_inst',
          label: '当前瞬时流量',
          value: instFlow.toLocaleString(undefined, { maximumFractionDigits: 2 }),
          unit: unitInst
        },
        {
          key: 'pressure',
          label: isWater ? '管网压力' : '燃气压力',
          value: pressure.toLocaleString(undefined, { maximumFractionDigits: 2 }),
          unit: unitPress
        }
      ],
      points
    },
    60
  )
}
