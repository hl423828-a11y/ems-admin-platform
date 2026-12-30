import { buildTree, loadDb } from '@/mock/db'
import { resolveSessionScopeContext } from '@/mock/dataScope'
import { loadEnergyDb } from '@/mock/energyConfigDb'
import type {
  EnergyBenchmarkResult,
  EnergyCompareResult,
  EnergyFlowResult,
  EnergyMedium,
  EnergyStatisticsResult,
  StatisticsTreeMode,
  StatisticsTreeNode
} from '@/types/energy'
import type {
  AnalysisMedium,
  AnalysisNodeBinding,
  AreaNode,
  MeterDevice
} from '@/types/energyConfig'
import type { Department } from '@/types/system'

const UNIT_MAP: Record<EnergyMedium, string> = {
  electricity: 'kWh',
  water: 't',
  gas: 'Nm³',
  steam: 't'
}

interface TimeSlots {
  labels: string[]
  weights: number[]
  weightSum: number
  periodFactor: number
}

interface TripleSeries {
  current: number[]
  prev: number[]
  yoy: number[]
}

function hashSeed(str: string): number {
  let h = 0
  for (let i = 0; i < str.length; i++) {
    h = (h * 31 + str.charCodeAt(i)) % 100000
  }
  return h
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

function buildTimeSlots(
  granularity: 'day' | 'month' | 'year' | 'custom',
  period: string,
  customRange?: [string, string]
): TimeSlots {
  let labels: string[] = []
  let weights: number[] = []
  let periodFactor = 1

  if (granularity === 'day') {
    labels = Array.from({ length: 24 }, (_, h) => `${String(h).padStart(2, '0')}:00`)
    weights = [
      0.42, 0.39, 0.38, 0.38, 0.4, 0.45,
      0.58, 0.86, 1.18, 1.34, 1.42, 1.36,
      1.12, 1.38, 1.46, 1.52, 1.48, 1.32,
      1.18, 1.1, 0.96, 0.78, 0.56, 0.46
    ]
    periodFactor = 1 / 30
  } else if (granularity === 'month') {
    const days = getDaysInMonth(period)
    labels = Array.from({ length: days }, (_, i) => `${String(i + 1).padStart(2, '0')}日`)
    weights = Array.from({ length: days }, (_, i) => {
      const dow = i % 7
      const weekendDip = dow === 5 || dow === 6 ? 0.82 : 1.04
      return Number((weekendDip * (1 + Math.sin((i + 1) * 0.55) * 0.08)).toFixed(3))
    })
    periodFactor = 1
  } else if (granularity === 'custom') {
    const [s, e] = customRange ?? ['2026-12-15', '2026-12-29']
    labels = generateDateRangeLabels(s, e)
    weights = labels.map((_, i) => {
      const dow = i % 7
      return Number(
        ((dow === 5 || dow === 6 ? 0.84 : 1.03) * (1 + Math.cos((i + 1) * 0.48) * 0.07)).toFixed(3)
      )
    })
    periodFactor = labels.length / 30
  } else {
    labels = Array.from({ length: 12 }, (_, m) => `${m + 1}月`)
    weights = [0.91, 0.78, 0.96, 1.01, 1.04, 1.13, 1.24, 1.26, 1.08, 0.98, 0.95, 1.02]
    periodFactor = 12
  }

  const weightSum = weights.reduce((a, b) => a + b, 0) || 1
  return { labels, weights, weightSum, periodFactor }
}

function emptySeries(len: number): TripleSeries {
  return {
    current: Array.from({ length: len }, () => 0),
    prev: Array.from({ length: len }, () => 0),
    yoy: Array.from({ length: len }, () => 0)
  }
}

/** 计算单块物理表计在目标周期内的分时段序列（由 OP 表计台账实时驱动） */
function computeMeterSeries(
  meter: MeterDevice | undefined,
  slots: TimeSlots,
  period: string
): TripleSeries {
  if (!meter || meter.status === 0 || meter.baseMonthlyUsage <= 0) {
    return emptySeries(slots.labels.length)
  }

  const seed = hashSeed(`${meter.id}_${period}`)
  const periodJitter = 1 + ((seed % 11) - 5) * 0.008
  const baseTotal = meter.baseMonthlyUsage * slots.periodFactor * periodJitter

  const current: number[] = []
  const prev: number[] = []
  const yoy: number[] = []

  for (let i = 0; i < slots.labels.length; i++) {
    const phase = 1 + Math.sin((i + 1) * 0.65 + (seed % 7)) * 0.05
    const curVal = Math.max(1, Math.round(((baseTotal * slots.weights[i]) / slots.weightSum) * phase))
    const momWave = -0.015 + Math.cos((i + 1) * 0.75 + (seed % 5)) * 0.065
    const yoyWave = meter.yoyTrend / 100 + Math.sin((i + 1) * 0.55 + (seed % 9)) * 0.045
    current.push(curVal)
    prev.push(Math.max(1, Math.round(curVal / (1 + momWave))))
    yoy.push(Math.max(1, Math.round(curVal / (1 + yoyWave))))
  }

  return { current, prev, yoy }
}

function computeMeterTotal(meter: MeterDevice | undefined, slots: TimeSlots, period: string): number {
  const s = computeMeterSeries(meter, slots, period)
  return s.current.reduce((a, b) => a + b, 0)
}

// ==================== 1. 动态构建「按区域 / 按部门」分析目录树 ====================

function mapAreasToTree(areas: AreaNode[]): StatisticsTreeNode[] {
  const built = buildTree(areas)
  const convert = (nodes: any[]): StatisticsTreeNode[] =>
    nodes.map((n) => ({
      id: n.id,
      label: n.name,
      level: 'leaf',
      weight: 0,
      yoy: 0,
      children: n.children?.length ? convert(n.children) : undefined
    }))
  return convert(built)
}

function mapDeptsToTree(depts: Department[]): StatisticsTreeNode[] {
  const built = buildTree(depts)
  const convert = (nodes: any[]): StatisticsTreeNode[] =>
    nodes.map((n) => ({
      id: n.id,
      label: n.name,
      level: 'leaf',
      weight: 0,
      yoy: 0,
      children: n.children?.length ? convert(n.children) : undefined
    }))
  return convert(built)
}

export function buildLiveStatisticsTree(mode: StatisticsTreeMode): StatisticsTreeNode[] {
  const sysDb = loadDb()
  const energyDb = loadEnergyDb()
  const ctx = resolveSessionScopeContext(sysDb)

  // DEPT 仅本部门账号：按区域视角不暴露跨部门全厂空间，按部门视角仅返回本部门子树（不含上级工厂节点防越权）
  if (ctx.deptOnly) {
    if (mode === 'area') return []
    const facDepts = sysDb.departments.filter(
      (d) =>
        d.status === 1 &&
        ctx.allowedEnterpriseIds.has(d.enterpriseId) &&
        Boolean(ctx.allowedDeptId) &&
        (d.id === ctx.allowedDeptId || d.parentId === ctx.allowedDeptId)
    )
    return mapDeptsToTree(facDepts)
  }

  const groupEnt = sysDb.enterprises.find((e) => e.orgType === 'group')
  const factories = sysDb.enterprises
    .filter(
      (e) =>
        (e.orgType === 'factory' || e.orgType === 'park') &&
        e.status === 1 &&
        (ctx.isAll || ctx.allowedEnterpriseIds.has(e.id))
    )
    .sort((a, b) => a.sort - b.sort)

  const factoryNodes: StatisticsTreeNode[] = factories.map((fac) => {
    let children: StatisticsTreeNode[] = []
    if (mode === 'area') {
      const facAreas = energyDb.areas.filter((a) => a.enterpriseId === fac.id && a.status === 1)
      children = mapAreasToTree(facAreas)
    } else {
      const facDepts = sysDb.departments.filter((d) => d.enterpriseId === fac.id && d.status === 1)
      children = mapDeptsToTree(facDepts)
    }

    return {
      id: fac.id,
      label: fac.name,
      level: 'factory',
      weight: 0,
      yoy: 0,
      children: children.length ? children : undefined
    }
  })

  if (ctx.isAll || factoryNodes.length > 1) {
    return [
      {
        id: groupEnt?.id || 'ent-group-1',
        label: groupEnt?.name || '集团汇总',
        level: 'group',
        weight: 1,
        yoy: 0,
        children: factoryNodes
      }
    ]
  }

  return factoryNodes
}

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

// ==================== 2. 基于 OP 统计口径配置递归核算节点序列 ====================

function computeNodeSeries(
  treeMode: StatisticsTreeMode,
  node: StatisticsTreeNode,
  medium: AnalysisMedium,
  slots: TimeSlots,
  period: string,
  meterMap: Map<string, MeterDevice>,
  bindingMap: Map<string, AnalysisNodeBinding>,
  cache: Map<string, TripleSeries>
): TripleSeries {
  const cached = cache.get(node.id)
  if (cached) return cached

  const len = slots.labels.length
  const binding = bindingMap.get(node.id)

  let result: TripleSeries

  if (binding && binding.calcMode === 'BINDING') {
    const cur = Array.from({ length: len }, () => 0)
    const prv = Array.from({ length: len }, () => 0)
    const yy = Array.from({ length: len }, () => 0)

    for (const item of binding.items) {
      const mSeries = computeMeterSeries(meterMap.get(item.meterId), slots, period)
      const coef = item.sign * item.weightRatio
      for (let i = 0; i < len; i++) {
        cur[i] += mSeries.current[i] * coef
        prv[i] += mSeries.prev[i] * coef
        yy[i] += mSeries.yoy[i] * coef
      }
    }

    result = {
      current: cur.map((v) => Math.max(0, Math.round(v))),
      prev: prv.map((v) => Math.max(0, Math.round(v))),
      yoy: yy.map((v) => Math.max(0, Math.round(v)))
    }
  } else if (node.children?.length) {
    const cur = Array.from({ length: len }, () => 0)
    const prv = Array.from({ length: len }, () => 0)
    const yy = Array.from({ length: len }, () => 0)

    for (const child of node.children) {
      const cSeries = computeNodeSeries(
        treeMode,
        child,
        medium,
        slots,
        period,
        meterMap,
        bindingMap,
        cache
      )
      for (let i = 0; i < len; i++) {
        cur[i] += cSeries.current[i]
        prv[i] += cSeries.prev[i]
        yy[i] += cSeries.yoy[i]
      }
    }
    result = { current: cur, prev: prv, yoy: yy }
  } else {
    result = emptySeries(len)
  }

  cache.set(node.id, result)
  return result
}

function getBindingContext(treeMode: StatisticsTreeMode, medium: AnalysisMedium) {
  const energyDb = loadEnergyDb()
  const meterMap = new Map(energyDb.meters.map((m) => [m.id, m]))
  const bindingMap = new Map<string, AnalysisNodeBinding>()
  for (const b of energyDb.bindings) {
    if (b.treeMode === treeMode && b.medium === medium) {
      bindingMap.set(b.nodeId, b)
    }
  }
  return { meterMap, bindingMap }
}

function toAnalysisMedium(m: EnergyMedium): AnalysisMedium {
  return m === 'water' || m === 'gas' ? m : 'electricity'
}

// ==================== 3. 驱动前台 5 大能源分析页面 ====================

export function computeLiveStatistics(params: {
  treeMode: StatisticsTreeMode
  nodeId: string
  granularity: 'day' | 'month' | 'year' | 'custom'
  period: string
  customRange?: [string, string]
  medium: EnergyMedium
}): EnergyStatisticsResult {
  const medium = toAnalysisMedium(params.medium)
  const tree = buildLiveStatisticsTree(params.treeMode)
  const node = findTreeNode(tree, params.nodeId) ?? tree[0]
  const slots = buildTimeSlots(params.granularity, params.period, params.customRange)
  const unit = UNIT_MAP[medium]

  if (!node) {
    return {
      nodeId: '',
      nodeName: '暂无授权节点',
      medium,
      unit,
      kpis: {
        currentTotal: 0,
        prevTotal: 0,
        momPercent: 0,
        yoyTotal: 0,
        yoyPercent: 0,
        avgValue: 0,
        peakValue: 0,
        peakLabel: '-'
      },
      trend: { labels: slots.labels, values: slots.labels.map(() => 0) },
      rows: [],
      timeRows: []
    }
  }

  const { meterMap, bindingMap } = getBindingContext(params.treeMode, medium)
  const cache = new Map<string, TripleSeries>()
  const nodeSeries = computeNodeSeries(
    params.treeMode,
    node,
    medium,
    slots,
    params.period,
    meterMap,
    bindingMap,
    cache
  )

  const currentTotal = nodeSeries.current.reduce((a, b) => a + b, 0)
  const prevTotal = nodeSeries.prev.reduce((a, b) => a + b, 0)
  const yoyTotal = nodeSeries.yoy.reduce((a, b) => a + b, 0)

  const avgValue = Math.round(currentTotal / (slots.labels.length || 1))
  const peakValue = nodeSeries.current.length ? Math.max(...nodeSeries.current) : 0
  const peakLabel = slots.labels[nodeSeries.current.indexOf(peakValue)] || slots.labels[0] || '-'

  const listNodes = node.children?.length ? node.children : [node]
  const rows = listNodes.map((child) => {
    const cs = computeNodeSeries(
      params.treeMode,
      child,
      medium,
      slots,
      params.period,
      meterMap,
      bindingMap,
      cache
    )
    const cur = cs.current.reduce((a, b) => a + b, 0)
    const prev = cs.prev.reduce((a, b) => a + b, 0)
    const yoyBase = cs.yoy.reduce((a, b) => a + b, 0)
    return {
      id: child.id,
      nodeName: child.label,
      timeValues: cs.current,
      currentUsage: cur,
      prevUsage: prev,
      momPercent: prev ? Number((((cur - prev) / prev) * 100).toFixed(1)) : 0,
      yoyUsage: yoyBase,
      yoyPercent: yoyBase ? Number((((cur - yoyBase) / yoyBase) * 100).toFixed(1)) : 0,
      sharePercent: currentTotal ? Number(((cur / currentTotal) * 100).toFixed(1)) : 0
    }
  })

  const timeRows = slots.labels.map((label, idx) => {
    const cur = nodeSeries.current[idx] ?? 0
    const prev = nodeSeries.prev[idx] ?? 0
    const yoyBase = nodeSeries.yoy[idx] ?? 0
    return {
      label,
      currentUsage: cur,
      prevUsage: prev,
      momPercent: prev ? Number((((cur - prev) / prev) * 100).toFixed(1)) : 0,
      yoyUsage: yoyBase,
      yoyPercent: yoyBase ? Number((((cur - yoyBase) / yoyBase) * 100).toFixed(1)) : 0,
      sharePercent: currentTotal ? Number(((cur / currentTotal) * 100).toFixed(1)) : 0
    }
  })

  return {
    nodeId: node.id,
    nodeName: node.label,
    medium,
    unit,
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
      labels: slots.labels,
      values: nodeSeries.current
    },
    rows,
    timeRows
  }
}

function resolvePriorYearPeriod(period: string, granularity: 'day' | 'month' | 'year' | 'custom'): string {
  if (granularity === 'year') {
    const y = Number(period)
    return Number.isNaN(y) ? '' : String(y - 1)
  }
  if (granularity === 'month') {
    const [y, m] = period.split('-')
    const yn = Number(y)
    return Number.isNaN(yn) || !m ? '' : `${yn - 1}-${m}`
  }
  return ''
}

function applyImportedYoyBaseline(
  treeMode: StatisticsTreeMode,
  nodeId: string,
  medium: AnalysisMedium,
  granularity: 'day' | 'month' | 'year' | 'custom',
  period: string,
  yoyArr: number[]
): number[] {
  const targetPeriod = resolvePriorYearPeriod(period, granularity)
  if (!targetPeriod) return yoyArr
  const db = loadEnergyDb()
  const hit = db.historicalBaselines.find(
    (b) =>
      b.treeMode === treeMode &&
      b.nodeId === nodeId &&
      b.medium === medium &&
      b.period === targetPeriod
  )
  if (!hit) return yoyArr
  const curSum = yoyArr.reduce((a, b) => a + b, 0)
  if (curSum <= 0) {
    const perSlot = Math.round(hit.usage / (yoyArr.length || 1))
    return yoyArr.map(() => perSlot)
  }
  const scale = hit.usage / curSum
  return yoyArr.map((v) => Math.max(0, Math.round(v * scale)))
}

function getPrevMonthDays(period: string): number {
  const parts = period.split('-')
  const year = Number(parts[0]) || 2026
  const month = Number(parts[1]) || 12
  const prevDate = new Date(year, month - 1, 0)
  return prevDate.getDate()
}

export function computeLiveCompare(params: {
  treeMode: StatisticsTreeMode
  nodeId: string
  medium: EnergyMedium
  granularity: 'day' | 'month' | 'year'
  period: string
  kind: 'yoy' | 'mom'
}): EnergyCompareResult {
  const medium = toAnalysisMedium(params.medium)
  const tree = buildLiveStatisticsTree(params.treeMode)
  const node = findTreeNode(tree, params.nodeId) ?? tree[0]
  const slots = buildTimeSlots(params.granularity, params.period)
  const unit = UNIT_MAP[medium]

  if (!node) {
    return {
      nodeId: '',
      nodeName: '暂无授权节点',
      medium,
      unit,
      currentTotal: 0,
      baselineTotal: 0,
      diffTotal: 0,
      ratePercent: 0,
      peakIncreaseLabel: '-',
      peakIncreaseRate: 0,
      points: []
    }
  }

  const { meterMap, bindingMap } = getBindingContext(params.treeMode, medium)
  const cache = new Map<string, TripleSeries>()
  const series = computeNodeSeries(
    params.treeMode,
    node,
    medium,
    slots,
    params.period,
    meterMap,
    bindingMap,
    cache
  )

  const rawBaseArr =
    params.kind === 'yoy'
      ? applyImportedYoyBaseline(
          params.treeMode,
          node.id,
          medium,
          params.granularity,
          params.period,
          series.yoy
        )
      : series.prev

  // 月环比大小月真实日历对齐（如 3 月 29~31 日在上月 2 月无对应日，基线置 0）
  const prevMonthDays =
    params.kind === 'mom' && params.granularity === 'month' ? getPrevMonthDays(params.period) : 99

  const points = slots.labels.map((label, idx) => {
    const current = series.current[idx] ?? 0
    const baseline = idx < prevMonthDays ? (rawBaseArr[idx] ?? 0) : 0
    const diff = current - baseline
    const rate = baseline ? Number(((diff / baseline) * 100).toFixed(1)) : 0
    return { label, current, baseline, diff, rate }
  })

  const currentTotal = points.reduce((s, p) => s + p.current, 0)
  const baselineTotal = points.reduce((s, p) => s + p.baseline, 0)
  const diffTotal = currentTotal - baselineTotal
  const ratePercent = baselineTotal ? Number(((diffTotal / baselineTotal) * 100).toFixed(1)) : 0
  const peak = [...points].sort((a, b) => b.rate - a.rate)[0] ?? { label: '-', rate: 0 }

  return {
    nodeId: node.id,
    nodeName: node.label,
    medium,
    unit,
    currentTotal,
    baselineTotal,
    diffTotal,
    ratePercent,
    peakIncreaseLabel: peak.label,
    peakIncreaseRate: peak.rate,
    points
  }
}

export function computeLiveBenchmark(params: {
  treeMode: StatisticsTreeMode
  nodeIds: string[]
  medium: EnergyMedium
  granularity: 'day' | 'month' | 'year' | 'custom'
  period: string
  customRange?: [string, string]
}): EnergyBenchmarkResult {
  const medium = toAnalysisMedium(params.medium)
  const tree = buildLiveStatisticsTree(params.treeMode)
  const slots = buildTimeSlots(params.granularity, params.period, params.customRange)
  const unit = UNIT_MAP[medium]

  const resolvedNodes = params.nodeIds
    .map((id) => findTreeNodeWithParent(tree, id))
    .filter((x): x is { node: StatisticsTreeNode; parentName: string } => Boolean(x))

  if (!resolvedNodes.length) {
    return {
      medium,
      unit,
      labels: slots.labels,
      totalUsage: 0,
      avgUsage: 0,
      maxItem: null,
      minItem: null,
      items: []
    }
  }

  const { meterMap, bindingMap } = getBindingContext(params.treeMode, medium)
  const cache = new Map<string, TripleSeries>()

  const rawList = resolvedNodes.map(({ node, parentName }) => {
    const s = computeNodeSeries(
      params.treeMode,
      node,
      medium,
      slots,
      params.period,
      meterMap,
      bindingMap,
      cache
    )
    const currentUsage = s.current.reduce((a, b) => a + b, 0)
    const avgSlotUsage = Math.round(currentUsage / (s.current.length || 1))
    const peakSlotUsage = s.current.length ? Math.max(...s.current) : 0
    const peakSlotLabel = slots.labels[s.current.indexOf(peakSlotUsage)] || slots.labels[0] || '-'

    return {
      id: node.id,
      name: node.label,
      parentName,
      currentUsage,
      avgSlotUsage,
      peakSlotUsage,
      peakSlotLabel,
      trendValues: s.current
    }
  })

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
    medium,
    unit,
    labels: slots.labels,
    totalUsage,
    avgUsage,
    maxItem: { name: items[0].name, value: items[0].currentUsage },
    minItem: { name: items[items.length - 1].name, value: items[items.length - 1].currentUsage },
    items
  }
}

/** 能源流向：直接复用 OP「区域管理 + 计量关联（按区域）」计算桑基图与平衡表，无需单独维护能流拓扑 */
export function computeLiveFlow(params: {
  factoryId?: string
  medium: EnergyMedium
  granularity: 'day' | 'month' | 'year' | 'custom'
  period: string
  customRange?: [string, string]
}): EnergyFlowResult {
  const medium = toAnalysisMedium(params.medium)
  const unit = UNIT_MAP[medium]
  const slots = buildTimeSlots(params.granularity, params.period, params.customRange)

  const sysDb = loadDb()
  const energyDb = loadEnergyDb()
  const ctx = resolveSessionScopeContext(sysDb)

  const emptyResult: EnergyFlowResult = {
    unit,
    totalInput: 0,
    effectiveUsage: 0,
    totalLoss: 0,
    overallLossRate: 0,
    nodes: [],
    links: [],
    balanceRows: []
  }

  if (ctx.deptOnly) return emptyResult

  const { meterMap, bindingMap } = getBindingContext('area', medium)

  const directBindingVal = (nodeId: string): { hasDirect: boolean; value: number } => {
    const b = bindingMap.get(nodeId)
    if (!b || b.calcMode !== 'BINDING' || !b.items.length) {
      return { hasDirect: false, value: 0 }
    }
    const raw = b.items.reduce(
      (sum, item) =>
        sum +
        computeMeterTotal(meterMap.get(item.meterId), slots, params.period) *
          item.sign *
          item.weightRatio,
      0
    )
    return { hasDirect: true, value: Math.max(0, Math.round(raw)) }
  }

  interface AreaTreeItem extends AreaNode {
    children?: AreaTreeItem[]
  }

  const evalAreaNode = (area: AreaTreeItem): { value: number; hasDirect: boolean; hasAny: boolean } => {
    const direct = directBindingVal(area.id)
    if (direct.hasDirect) {
      return { value: direct.value, hasDirect: true, hasAny: true }
    }
    if (area.children?.length) {
      let sum = 0
      let hasAny = false
      for (const child of area.children) {
        const res = evalAreaNode(child)
        sum += res.value
        if (res.hasAny) hasAny = true
      }
      return { value: sum, hasDirect: false, hasAny }
    }
    return { value: 0, hasDirect: false, hasAny: false }
  }

  const makeBalanceRow = (
    tier: string,
    nodeName: string,
    inputVal: number,
    subMeterSum: number
  ) => {
    const diffVal = inputVal - subMeterSum
    const lossRate = inputVal > 0 ? Number(((diffVal / inputVal) * 100).toFixed(2)) : 0
    return { tier, nodeName, inputVal, subMeterSum, diffVal, lossRate }
  }

  // 单厂视角：直接读取厂区区域树 + 计量关联（支持工厂总表直绑差额核算 & 无总表按子节点汇总）
  if (params.factoryId && params.factoryId !== 'ALL') {
    const fac = sysDb.enterprises.find(
      (e) =>
        e.id === params.factoryId &&
        e.status === 1 &&
        (ctx.isAll || ctx.allowedEnterpriseIds.has(e.id))
    )
    if (!fac) return emptyResult

    const facAreas = energyDb.areas
      .filter((a) => a.enterpriseId === fac.id && a.status === 1)
      .sort((a, b) => a.sort - b.sort)
    const areaTree = buildTree(facAreas) as AreaTreeItem[]

    const facDirect = directBindingVal(fac.id)
    const topEvaluated = areaTree.map((a) => ({ area: a, ...evalAreaNode(a) }))
    const topSum = topEvaluated.reduce((s, x) => s + x.value, 0)
    const hasAnyChildBinding = topEvaluated.some((x) => x.hasAny)

    if (!facDirect.hasDirect && !hasAnyChildBinding) {
      return emptyResult
    }

    const totalInput = facDirect.hasDirect ? facDirect.value : topSum
    const nodeNameSet = new Set<string>()
    const usedNames = new Map<string, string>()
    const links: { source: string; target: string; value: number }[] = []
    const balanceRows: EnergyFlowResult['balanceRows'] = []

    const uniqueLabel = (id: string, rawName: string): string => {
      if (usedNames.has(id)) return usedNames.get(id)!
      let candidate = rawName
      let idx = 2
      while (nodeNameSet.has(candidate)) {
        candidate = `${rawName} (${idx++})`
      }
      nodeNameSet.add(candidate)
      usedNames.set(id, candidate)
      return candidate
    }

    const rootLabel = uniqueLabel(fac.id, fac.name)

    const appendAreaBranch = (
      parentLabel: string,
      area: AreaTreeItem,
      areaVal: number,
      hasDirect: boolean,
      depth: number
    ) => {
      const areaLabel = uniqueLabel(area.id, area.name)
      if (areaVal > 0) {
        links.push({ source: parentLabel, target: areaLabel, value: areaVal })
      }
      if (!area.children?.length) return

      let childSum = 0
      for (const child of area.children) {
        const childEval = evalAreaNode(child)
        if (!childEval.hasAny && childEval.value <= 0) continue
        childSum += childEval.value
        appendAreaBranch(areaLabel, child, childEval.value, childEval.hasDirect, depth + 1)
      }

      if (hasDirect) {
        const diff = areaVal - childSum
        if (diff > 0) {
          const lossNodeName = '三级支路未计量差额'
          nodeNameSet.add(lossNodeName)
          links.push({ source: areaLabel, target: lossNodeName, value: diff })
        }
        balanceRows.push(makeBalanceRow(`${depth}级 → ${depth + 1}级`, area.name, areaVal, childSum))
      }
    }

    for (const item of topEvaluated) {
      if (!item.hasAny && item.value <= 0) continue
      appendAreaBranch(rootLabel, item.area, item.value, item.hasDirect, 2)
    }

    const rootDiff = facDirect.hasDirect && topEvaluated.length > 0 ? totalInput - topSum : 0
    if (rootDiff > 0) {
      const lossNodeName = '一级未计量与线损'
      nodeNameSet.add(lossNodeName)
      links.push({ source: rootLabel, target: lossNodeName, value: rootDiff })
    }
    if (facDirect.hasDirect && topEvaluated.length > 0) {
      balanceRows.unshift(makeBalanceRow('一级 → 二级', `${fac.name}总表`, totalInput, topSum))
    }

    const effectiveUsage = topEvaluated.length > 0 ? topSum : totalInput
    const totalLoss = facDirect.hasDirect && topEvaluated.length > 0 ? rootDiff : 0
    const overallLossRate = totalInput > 0 ? Number(((totalLoss / totalInput) * 100).toFixed(2)) : 0

    return {
      unit,
      totalInput,
      effectiveUsage,
      totalLoss,
      overallLossRate,
      nodes: Array.from(nodeNameSet).map((name) => ({ name })),
      links,
      balanceRows
    }
  }

  // 集团视角（ALL）：动态聚合所有授权工厂 -> 各厂顶级区域节点
  const allowedFactories = sysDb.enterprises
    .filter(
      (e) =>
        (e.orgType === 'factory' || e.orgType === 'park') &&
        e.status === 1 &&
        (ctx.isAll || ctx.allowedEnterpriseIds.has(e.id))
    )
    .sort((a, b) => a.sort - b.sort)

  const rootTitleMap: Record<AnalysisMedium, string> = {
    electricity: '集团一级进线总表',
    water: '集团市政给水总表',
    gas: '集团燃气调压总表'
  }
  const groupRootName = rootTitleMap[medium]
  const nodeNameSet = new Set<string>()
  const links: { source: string; target: string; value: number }[] = []
  const balanceRows: EnergyFlowResult['balanceRows'] = []

  const facEntries: Array<{
    facName: string
    rootVal: number
    hasDirect: boolean
    tier2List: Array<{ label: string; val: number }>
  }> = []

  for (const fac of allowedFactories) {
    const facAreas = energyDb.areas
      .filter((a) => a.enterpriseId === fac.id && a.status === 1)
      .sort((a, b) => a.sort - b.sort)
    const areaTree = buildTree(facAreas) as AreaTreeItem[]

    const facDirect = directBindingVal(fac.id)
    const topEvaluated = areaTree
      .map((a) => ({ label: a.name, ...evalAreaNode(a) }))
      .filter((a) => a.hasAny || a.value > 0)

    if (!facDirect.hasDirect && !topEvaluated.length) continue

    const rootVal = facDirect.hasDirect
      ? facDirect.value
      : topEvaluated.reduce((s, x) => s + x.value, 0)

    facEntries.push({
      facName: fac.name,
      rootVal,
      hasDirect: facDirect.hasDirect,
      tier2List: topEvaluated.map((t) => ({ label: t.label, val: t.value }))
    })
  }

  if (!facEntries.length) return emptyResult

  // 集团视角（ALL）：各厂独立接入市电/市政管网，集团总输入 = 各厂总输入之和（不编造跨城线损）
  nodeNameSet.add(groupRootName)
  const groupTotalInput = facEntries.reduce((s, f) => s + f.rootVal, 0)

  let totalEffectiveUsage = 0
  let totalInternalLoss = 0

  for (const f of facEntries) {
    nodeNameSet.add(f.facName)
    if (f.rootVal > 0) {
      links.push({ source: groupRootName, target: f.facName, value: f.rootVal })
    }

    if (f.tier2List.length > 0) {
      let t2Sum = 0
      for (const t2 of f.tier2List) {
        t2Sum += t2.val
        let targetName = t2.label
        if (nodeNameSet.has(targetName) && targetName !== f.facName) {
          targetName = `${f.facName} · ${t2.label}`
        }
        nodeNameSet.add(targetName)
        if (t2.val > 0) {
          links.push({ source: f.facName, target: targetName, value: t2.val })
        }
      }
      totalEffectiveUsage += t2Sum
      if (f.hasDirect) {
        const fDiff = f.rootVal - t2Sum
        totalInternalLoss += fDiff
        if (fDiff > 0) {
          const lossName = '厂内未计量与线损'
          nodeNameSet.add(lossName)
          links.push({ source: f.facName, target: lossName, value: fDiff })
        }
        balanceRows.push(makeBalanceRow('一级 → 二级', `${f.facName}总表`, f.rootVal, t2Sum))
      }
    } else {
      totalEffectiveUsage += f.rootVal
    }
  }

  balanceRows.unshift(
    makeBalanceRow('全集团汇总', `${groupRootName}（各厂合计）`, groupTotalInput, totalEffectiveUsage)
  )

  const overallLossRate =
    groupTotalInput > 0 ? Number(((totalInternalLoss / groupTotalInput) * 100).toFixed(2)) : 0

  return {
    unit,
    totalInput: groupTotalInput,
    effectiveUsage: totalEffectiveUsage,
    totalLoss: totalInternalLoss,
    overallLossRate,
    nodes: Array.from(nodeNameSet).map((name) => ({ name })),
    links,
    balanceRows
  }
}
