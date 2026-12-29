import type { FactoryZoneBlock, LightingControlLog, LightingLamp } from '@/types/energy'

/**
 * 各厂区建筑分区几何布局（基于 1000 x 560 标准化厂区坐标系）
 * 同时驱动 2.5D 轴测工厂模型与 2D CAD 平面图渲染
 */
export const FACTORY_ZONE_BLOCKS: FactoryZoneBlock[] = [
  // ==================== 苏州高新第一工厂 ====================
  {
    id: 'zn-sz-a',
    factoryId: 'ent-fac-1',
    name: '冲压焊装车间 A 区',
    code: 'ZONE-A1',
    category: 'production',
    x: 60,
    y: 65,
    w: 420,
    h: 210,
    heightPx: 54,
    circuitId: 'lt-101',
    aisleCount: 3
  },
  {
    id: 'zn-sz-b',
    factoryId: 'ent-fac-1',
    name: '冲压焊装车间 B 区',
    code: 'ZONE-B2',
    category: 'production',
    x: 520,
    y: 65,
    w: 420,
    h: 210,
    heightPx: 54,
    circuitId: 'lt-102',
    aisleCount: 2
  },
  {
    id: 'zn-sz-c',
    factoryId: 'ent-fac-1',
    name: '精密涂装车间',
    code: 'ZONE-C1',
    category: 'production',
    x: 60,
    y: 310,
    w: 420,
    h: 190,
    heightPx: 44,
    circuitId: 'lt-103',
    aisleCount: 2
  },
  {
    id: 'zn-sz-w',
    factoryId: 'ent-fac-1',
    name: '成品仓储物流区',
    code: 'ZONE-W1',
    category: 'warehouse',
    x: 520,
    y: 310,
    w: 420,
    h: 190,
    heightPx: 62,
    circuitId: 'lt-104',
    aisleCount: 4
  },

  // ==================== 无锡精密装备第二工厂 ====================
  {
    id: 'zn-wx-m',
    factoryId: 'ent-fac-2',
    name: '精密机加车间',
    code: 'ZONE-M1',
    category: 'production',
    x: 70,
    y: 80,
    w: 500,
    h: 230,
    heightPx: 52,
    circuitId: 'lt-201',
    aisleCount: 3
  },
  {
    id: 'zn-wx-h',
    factoryId: 'ent-fac-2',
    name: '热处理车间',
    code: 'ZONE-H2',
    category: 'utility',
    x: 610,
    y: 80,
    w: 320,
    h: 230,
    heightPx: 58,
    circuitId: 'lt-202',
    aisleCount: 2
  },
  {
    id: 'zn-wx-q',
    factoryId: 'ent-fac-2',
    name: '装配质检与发运区',
    code: 'ZONE-Q1',
    category: 'warehouse',
    x: 70,
    y: 345,
    w: 860,
    h: 150,
    heightPx: 40,
    circuitId: 'lt-201',
    aisleCount: 2
  },

  // ==================== 苏州零碳产业园 ====================
  {
    id: 'zn-pk-r',
    factoryId: 'ent-park-1',
    name: '园区公共道路',
    code: 'ZONE-R1',
    category: 'outdoor',
    x: 65,
    y: 75,
    w: 870,
    h: 135,
    heightPx: 14,
    circuitId: 'lt-301',
    aisleCount: 1
  },
  {
    id: 'zn-pk-o',
    factoryId: 'ent-park-1',
    name: '研发办公楼',
    code: 'ZONE-O3',
    category: 'office',
    x: 65,
    y: 250,
    w: 520,
    h: 245,
    heightPx: 66,
    circuitId: 'lt-302',
    aisleCount: 3
  },
  {
    id: 'zn-pk-e',
    factoryId: 'ent-park-1',
    name: '储能与微电网示范区',
    code: 'ZONE-E1',
    category: 'utility',
    x: 625,
    y: 250,
    w: 310,
    h: 245,
    heightPx: 36,
    circuitId: 'lt-301',
    aisleCount: 2
  }
]

function buildGridLamps(params: {
  factoryId: string
  zoneId: string
  zoneName: string
  circuitId: string
  circuitCode: string
  prefix: string
  fixtureType: LightingLamp['fixtureType']
  protocol: LightingLamp['protocol']
  cols: number
  rows: number
  startX: number
  endX: number
  startY: number
  endY: number
  mountHeightM: number
  ratedW: number
  brightness: number
  mode: LightingLamp['mode']
  isOn: boolean
  colorTempK: number
  faultIndex?: number
  faultMessage?: string
  offlineIndex?: number
}): LightingLamp[] {
  const result: LightingLamp[] = []
  let idx = 0
  for (let r = 0; r < params.rows; r++) {
    for (let c = 0; c < params.cols; c++) {
      idx += 1
      const x =
        params.cols === 1
          ? Math.round((params.startX + params.endX) / 2)
          : Math.round(params.startX + ((params.endX - params.startX) * c) / (params.cols - 1))
      const y =
        params.rows === 1
          ? Math.round((params.startY + params.endY) / 2)
          : Math.round(params.startY + ((params.endY - params.startY) * r) / (params.rows - 1))

      const isFault = params.faultIndex === idx
      const isOffline = params.offlineIndex === idx
      const effectiveOn = isFault || isOffline ? false : params.isOn
      const effectiveBrightness = effectiveOn ? params.brightness : 0
      const currentW = effectiveOn ? Number(((params.ratedW * effectiveBrightness) / 100).toFixed(1)) : 0
      const voltageV = isOffline ? 0 : 220 + ((idx * 3) % 7) - 3
      const currentA = effectiveOn && voltageV > 0 ? Number((currentW / voltageV).toFixed(2)) : 0
      const illuminanceLux = effectiveOn
        ? Math.round((effectiveBrightness / 100) * (params.fixtureType === '高棚灯' ? 420 : 320) + ((idx * 17) % 24))
        : 18 + ((idx * 5) % 12)

      result.push({
        id: `lamp-${params.prefix.toLowerCase()}-${String(idx).padStart(2, '0')}`,
        code: `${params.prefix}-L${String(idx).padStart(2, '0')}`,
        name: `${params.zoneName} ${idx}# ${params.fixtureType}`,
        factoryId: params.factoryId,
        zoneId: params.zoneId,
        zoneName: params.zoneName,
        circuitId: params.circuitId,
        circuitCode: params.circuitCode,
        fixtureType: params.fixtureType,
        protocol: params.protocol,
        x,
        y,
        mountHeightM: params.mountHeightM,
        ratedW: params.ratedW,
        currentW,
        voltageV,
        currentA,
        brightness: effectiveBrightness,
        colorTempK: params.colorTempK,
        illuminanceLux,
        runtimeHours: 11400 + idx * 420,
        lifespanHours: 50000,
        mode: params.mode,
        isOn: effectiveOn,
        online: !isOffline,
        faultMessage: isFault ? params.faultMessage : isOffline ? 'DALI-2 网关通信心跳超时' : undefined,
        updatedAt: '2026-12-29 21:18'
      })
    }
  }
  return result
}

export const SEED_LIGHTING_LAMPS: LightingLamp[] = [
  // 苏州高新第一工厂 - 冲压焊装车间 A 区 (8 盏高棚灯代表点位)
  ...buildGridLamps({
    factoryId: 'ent-fac-1',
    zoneId: 'zn-sz-a',
    zoneName: '冲压焊装车间 A 区',
    circuitId: 'lt-101',
    circuitCode: 'LT-SZ-A01',
    prefix: 'SZ-A1',
    fixtureType: '高棚灯',
    protocol: 'DALI-2',
    cols: 4,
    rows: 2,
    startX: 118,
    endX: 422,
    startY: 122,
    endY: 222,
    mountHeightM: 11.5,
    ratedW: 240,
    brightness: 80,
    mode: 'schedule',
    isOn: true,
    colorTempK: 5000
  }),
  // 苏州高新第一工厂 - 冲压焊装车间 B 区 (6 盏，含 1 盏驱动器故障告警)
  ...buildGridLamps({
    factoryId: 'ent-fac-1',
    zoneId: 'zn-sz-b',
    zoneName: '冲压焊装车间 B 区',
    circuitId: 'lt-102',
    circuitCode: 'LT-SZ-B02',
    prefix: 'SZ-B2',
    fixtureType: '高棚灯',
    protocol: 'DALI-2',
    cols: 3,
    rows: 2,
    startX: 590,
    endX: 870,
    startY: 122,
    endY: 222,
    mountHeightM: 11.5,
    ratedW: 240,
    brightness: 100,
    mode: 'manual',
    isOn: true,
    colorTempK: 5000,
    faultIndex: 5,
    faultMessage: 'LED 恒流驱动器过温保护断开'
  }),
  // 苏州高新第一工厂 - 精密涂装车间 (6 盏三防灯，感应联动 40%)
  ...buildGridLamps({
    factoryId: 'ent-fac-1',
    zoneId: 'zn-sz-c',
    zoneName: '精密涂装车间',
    circuitId: 'lt-103',
    circuitCode: 'LT-SZ-C01',
    prefix: 'SZ-C1',
    fixtureType: '三防灯',
    protocol: 'KNX',
    cols: 3,
    rows: 2,
    startX: 126,
    endX: 414,
    startY: 365,
    endY: 452,
    mountHeightM: 7.5,
    ratedW: 120,
    brightness: 40,
    mode: 'sensor',
    isOn: true,
    colorTempK: 5700
  }),
  // 苏州高新第一工厂 - 成品仓储物流区 (6 盏线性工矿灯，当前关闭，含 1 盏通信离线)
  ...buildGridLamps({
    factoryId: 'ent-fac-1',
    zoneId: 'zn-sz-w',
    zoneName: '成品仓储物流区',
    circuitId: 'lt-104',
    circuitCode: 'LT-SZ-W01',
    prefix: 'SZ-W1',
    fixtureType: '线性工矿灯',
    protocol: 'Zigbee',
    cols: 3,
    rows: 2,
    startX: 590,
    endX: 870,
    startY: 365,
    endY: 452,
    mountHeightM: 13.0,
    ratedW: 180,
    brightness: 0,
    mode: 'schedule',
    isOn: false,
    colorTempK: 4500,
    offlineIndex: 6
  }),

  // 无锡精密装备第二工厂 - 精密机加车间 (8 盏高棚灯)
  ...buildGridLamps({
    factoryId: 'ent-fac-2',
    zoneId: 'zn-wx-m',
    zoneName: '精密机加车间',
    circuitId: 'lt-201',
    circuitCode: 'LT-WX-M01',
    prefix: 'WX-M1',
    fixtureType: '高棚灯',
    protocol: 'DALI-2',
    cols: 4,
    rows: 2,
    startX: 135,
    endX: 505,
    startY: 145,
    endY: 255,
    mountHeightM: 10.0,
    ratedW: 200,
    brightness: 85,
    mode: 'schedule',
    isOn: true,
    colorTempK: 5000
  }),
  // 无锡精密装备第二工厂 - 热处理车间 (4 盏三防灯，含 1 盏故障)
  ...buildGridLamps({
    factoryId: 'ent-fac-2',
    zoneId: 'zn-wx-h',
    zoneName: '热处理车间',
    circuitId: 'lt-202',
    circuitCode: 'LT-WX-H02',
    prefix: 'WX-H2',
    fixtureType: '三防灯',
    protocol: 'KNX',
    cols: 2,
    rows: 2,
    startX: 690,
    endX: 850,
    startY: 145,
    endY: 255,
    mountHeightM: 9.0,
    ratedW: 140,
    brightness: 60,
    mode: 'sensor',
    isOn: true,
    colorTempK: 4000,
    faultIndex: 3,
    faultMessage: '灯具功率因数异常 (< 0.72)'
  }),
  // 无锡精密装备第二工厂 - 装配质检与发运区 (5 盏线性工矿灯)
  ...buildGridLamps({
    factoryId: 'ent-fac-2',
    zoneId: 'zn-wx-q',
    zoneName: '装配质检与发运区',
    circuitId: 'lt-201',
    circuitCode: 'LT-WX-M01',
    prefix: 'WX-Q1',
    fixtureType: '线性工矿灯',
    protocol: 'DALI-2',
    cols: 5,
    rows: 1,
    startX: 150,
    endX: 850,
    startY: 420,
    endY: 420,
    mountHeightM: 8.5,
    ratedW: 160,
    brightness: 85,
    mode: 'schedule',
    isOn: true,
    colorTempK: 5500
  }),

  // 苏州零碳产业园 - 园区公共道路 (6 盏智慧路灯)
  ...buildGridLamps({
    factoryId: 'ent-park-1',
    zoneId: 'zn-pk-r',
    zoneName: '园区公共道路',
    circuitId: 'lt-301',
    circuitCode: 'LT-PK-R01',
    prefix: 'PK-R1',
    fixtureType: '智慧路灯',
    protocol: 'Zigbee',
    cols: 6,
    rows: 1,
    startX: 125,
    endX: 875,
    startY: 142,
    endY: 142,
    mountHeightM: 8.0,
    ratedW: 120,
    brightness: 70,
    mode: 'schedule',
    isOn: true,
    colorTempK: 4000
  }),
  // 苏州零碳产业园 - 研发办公楼 (6 盏面板灯，当前关闭)
  ...buildGridLamps({
    factoryId: 'ent-park-1',
    zoneId: 'zn-pk-o',
    zoneName: '研发办公楼',
    circuitId: 'lt-302',
    circuitCode: 'LT-PK-O03',
    prefix: 'PK-O3',
    fixtureType: '面板灯',
    protocol: 'KNX',
    cols: 3,
    rows: 2,
    startX: 145,
    endX: 505,
    startY: 320,
    endY: 430,
    mountHeightM: 3.2,
    ratedW: 48,
    brightness: 0,
    mode: 'schedule',
    isOn: false,
    colorTempK: 4000
  }),
  // 苏州零碳产业园 - 储能与微电网示范区 (4 盏三防灯)
  ...buildGridLamps({
    factoryId: 'ent-park-1',
    zoneId: 'zn-pk-e',
    zoneName: '储能与微电网示范区',
    circuitId: 'lt-301',
    circuitCode: 'LT-PK-R01',
    prefix: 'PK-E1',
    fixtureType: '三防灯',
    protocol: 'Zigbee',
    cols: 2,
    rows: 2,
    startX: 700,
    endX: 860,
    startY: 320,
    endY: 430,
    mountHeightM: 5.5,
    ratedW: 90,
    brightness: 70,
    mode: 'sensor',
    isOn: true,
    colorTempK: 5000
  })
]

export const SEED_LIGHTING_LOGS: LightingControlLog[] = [
  {
    id: 'llog-01',
    factoryId: 'ent-fac-1',
    targetType: 'circuit',
    targetName: '立体库东侧通道回路 (LT-SZ-W01)',
    action: '定时策略自动关闭',
    operator: '策略引擎',
    result: 'success',
    operatedAt: '2026-12-29 20:30'
  },
  {
    id: 'llog-02',
    factoryId: 'ent-fac-1',
    targetType: 'lamp',
    targetName: 'SZ-B2-L05 (冲压焊装车间 B 区)',
    action: '驱动器过温告警触发保护断开',
    operator: 'DALI-2 网关',
    result: 'failed',
    operatedAt: '2026-12-29 19:42'
  },
  {
    id: 'llog-03',
    factoryId: 'ent-fac-1',
    targetType: 'scene',
    targetName: '苏州高新第一工厂 · 晚班生产模式',
    action: '下发场景：产线 80% / 涂装感应 40%',
    operator: '张运维',
    result: 'success',
    operatedAt: '2026-12-29 18:00'
  },
  {
    id: 'llog-04',
    factoryId: 'ent-fac-2',
    targetType: 'circuit',
    targetName: 'CNC 加工中心主照明 (LT-WX-M01)',
    action: '远程调光至 85%',
    operator: '李能管',
    result: 'success',
    operatedAt: '2026-12-29 17:45'
  },
  {
    id: 'llog-05',
    factoryId: 'ent-park-1',
    targetType: 'circuit',
    targetName: '主干道智慧路灯 1# 回路 (LT-PK-R01)',
    action: '经纬度光感自动开启 (70%)',
    operator: '策略引擎',
    result: 'success',
    operatedAt: '2026-12-29 17:30'
  }
]
