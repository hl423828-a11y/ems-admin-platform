import type { IotDeviceSnapshot } from '@/types/energyConfig'

/**
 * 底层物联网平台（IoT 平台）设备与物模型快照池
 * 包含：已绑定至 EMS 的存量设备 + 多回路一机多表设备 + 刚接入尚未建档的新设备
 */
export const SEED_IOT_DEVICES: IotDeviceSnapshot[] = [
  // ---------- 苏州高新第一工厂 (ent-fac-1) ----------
  {
    iotDeviceId: 'iot-sz-hv01',
    deviceCode: 'IOT-SZ-EL-001',
    deviceName: '10kV高压进线智能电表 #1',
    productName: '安科瑞 ACR10R 多功能表',
    enterpriseId: 'ent-fac-1',
    medium: 'electricity',
    online: true,
    gatewayCode: 'GW-SZ-01',
    properties: [
      {
        propertyKey: 'ep_total',
        propertyName: '正向有功总电能',
        unit: 'kWh',
        unitScale: 1,
        latestRawValue: 148932.8,
        updatedAt: '2026-12-29 21:20'
      }
    ]
  },
  {
    iotDeviceId: 'iot-sz-east-mch',
    deviceCode: 'IOT-SZ-EL-101M',
    deviceName: '东区多回路导轨表（冲压/焊装）',
    productName: '正泰 DDSU666 多回路表 (一机多支路)',
    enterpriseId: 'ent-fac-1',
    medium: 'electricity',
    online: true,
    gatewayCode: 'GW-SZ-01',
    properties: [
      {
        propertyKey: 'ch0_ep_total',
        propertyName: '总进线回路正向有功电能',
        unit: 'kWh',
        unitScale: 1,
        latestRawValue: 82419.4,
        updatedAt: '2026-12-29 21:20'
      },
      {
        propertyKey: 'ch1_ep_total',
        propertyName: '支路1-冲压主产线电能',
        unit: 'kWh',
        unitScale: 1,
        latestRawValue: 48628.0,
        updatedAt: '2026-12-29 21:20'
      },
      {
        propertyKey: 'ch2_ep_total',
        propertyName: '支路2-自动焊装线电能',
        unit: 'kWh',
        unitScale: 1,
        latestRawValue: 31845.6,
        updatedAt: '2026-12-29 21:20'
      },
      {
        propertyKey: 'ch3_ep_total',
        propertyName: '支路3-新建冲压二线电能 (待建档)',
        unit: 'Wh',
        unitScale: 0.001,
        latestRawValue: 12468500,
        updatedAt: '2026-12-29 21:20'
      }
    ]
  },
  {
    iotDeviceId: 'iot-sz-south-mch',
    deviceCode: 'IOT-SZ-EL-102M',
    deviceName: '南区涂装配电多回路采集终端',
    productName: '安科瑞 AMC96L 电力仪表',
    enterpriseId: 'ent-fac-1',
    medium: 'electricity',
    online: true,
    gatewayCode: 'GW-SZ-02',
    properties: [
      {
        propertyKey: 'ep_total',
        propertyName: '涂装总表正向有功电能',
        unit: 'kWh',
        unitScale: 1,
        latestRawValue: 61291.2,
        updatedAt: '2026-12-29 21:20'
      },
      {
        propertyKey: 'ch1_ep_total',
        propertyName: '电泳烘干工艺电能',
        unit: 'kWh',
        unitScale: 1,
        latestRawValue: 39426.8,
        updatedAt: '2026-12-29 21:20'
      },
      {
        propertyKey: 'ch2_ep_total',
        propertyName: '涂装洁净空调电能',
        unit: 'kWh',
        unitScale: 1,
        latestRawValue: 19844.5,
        updatedAt: '2026-12-29 21:20'
      }
    ]
  },
  {
    iotDeviceId: 'iot-sz-util-el',
    deviceCode: 'IOT-SZ-EL-103',
    deviceName: '动力中心空压配电终端',
    productName: '施耐德 PM5350 电力监控仪',
    enterpriseId: 'ent-fac-1',
    medium: 'electricity',
    online: true,
    gatewayCode: 'GW-SZ-01',
    properties: [
      {
        propertyKey: 'ep_total',
        propertyName: '正向有功总电能',
        unit: 'kWh',
        unitScale: 1,
        latestRawValue: 34218.6,
        updatedAt: '2026-12-29 21:20'
      }
    ]
  },
  {
    iotDeviceId: 'iot-sz-wt-01',
    deviceCode: 'IOT-SZ-WT-001',
    deviceName: '市政DN200超声波水表',
    productName: 'NB-IoT 远传超声波流量计',
    enterpriseId: 'ent-fac-1',
    medium: 'water',
    online: true,
    gatewayCode: 'GW-SZ-03',
    properties: [
      {
        propertyKey: 'total_flow',
        propertyName: '累计供水流量',
        unit: 't',
        unitScale: 1,
        latestRawValue: 198436.2,
        updatedAt: '2026-12-29 21:18'
      }
    ]
  },
  {
    iotDeviceId: 'iot-sz-wt-new',
    deviceCode: 'IOT-SZ-WT-104',
    deviceName: '西区新建纯水制备流量计 (待建档)',
    productName: '电磁流量计 Modbus-RTU',
    enterpriseId: 'ent-fac-1',
    medium: 'water',
    online: true,
    gatewayCode: 'GW-SZ-03',
    properties: [
      {
        propertyKey: 'total_flow_l',
        propertyName: '累计流量 (升)',
        unit: 'L',
        unitScale: 0.001,
        latestRawValue: 3842500,
        updatedAt: '2026-12-29 21:18'
      }
    ]
  },
  {
    iotDeviceId: 'iot-sz-gs-01',
    deviceCode: 'IOT-SZ-GS-001',
    deviceName: '燃气调压站体积修正仪',
    productName: '罗茨流量计+温压补偿仪',
    enterpriseId: 'ent-fac-1',
    medium: 'gas',
    online: true,
    gatewayCode: 'GW-SZ-03',
    properties: [
      {
        propertyKey: 'std_total_vol',
        propertyName: '标况累计用气量',
        unit: 'Nm³',
        unitScale: 1,
        latestRawValue: 682428.0,
        updatedAt: '2026-12-29 21:18'
      }
    ]
  },

  // ---------- 无锡精密装备第二工厂 (ent-fac-2) ----------
  {
    iotDeviceId: 'iot-wx-hv01',
    deviceCode: 'IOT-WX-EL-001',
    deviceName: '110kV总变主进线智能终端',
    productName: '南瑞继保 PCS-9611',
    enterpriseId: 'ent-fac-2',
    medium: 'electricity',
    online: true,
    gatewayCode: 'GW-WX-01',
    properties: [
      {
        propertyKey: 'ep_total',
        propertyName: '正向有功总电能',
        unit: 'kWh',
        unitScale: 1,
        latestRawValue: 112656.4,
        updatedAt: '2026-12-29 21:20'
      }
    ]
  },
  {
    iotDeviceId: 'iot-wx-el-103',
    deviceCode: 'IOT-WX-EL-103',
    deviceName: '总变站房自用电采集终端',
    productName: '安科瑞 ACR10R',
    enterpriseId: 'ent-fac-2',
    medium: 'electricity',
    online: false,
    gatewayCode: 'GW-WX-01',
    properties: [
      {
        propertyKey: 'ep_total',
        propertyName: '正向有功总电能',
        unit: 'kWh',
        unitScale: 1,
        latestRawValue: 9840.2,
        updatedAt: '2026-12-29 19:40'
      }
    ]
  },
  {
    iotDeviceId: 'iot-wx-el-new',
    deviceCode: 'IOT-WX-EL-201',
    deviceName: 'B栋五轴CNC加工中心专表 (待建档)',
    productName: '安科瑞 AMC96L 电力仪表',
    enterpriseId: 'ent-fac-2',
    medium: 'electricity',
    online: true,
    gatewayCode: 'GW-WX-02',
    properties: [
      {
        propertyKey: 'ep_total',
        propertyName: '正向有功总电能',
        unit: 'kWh',
        unitScale: 1,
        latestRawValue: 15280.0,
        updatedAt: '2026-12-29 21:20'
      }
    ]
  },

  // ---------- 苏州零碳产业园 (ent-park-1) ----------
  {
    iotDeviceId: 'iot-pk-el-01',
    deviceCode: 'IOT-PK-EL-001',
    deviceName: '零碳园区10kV并网智能电表',
    productName: '华为智能微网计量终端',
    enterpriseId: 'ent-park-1',
    medium: 'electricity',
    online: true,
    gatewayCode: 'GW-PK-01',
    properties: [
      {
        propertyKey: 'ep_total',
        propertyName: '并网正向有功电能',
        unit: 'kWh',
        unitScale: 1,
        latestRawValue: 64292.0,
        updatedAt: '2026-12-29 21:20'
      }
    ]
  },

  // ---------- 华北绿电算力中心 (ent-dc-1) ----------
  {
    iotDeviceId: 'iot-dc-el-01',
    deviceCode: 'IOT-DC-EL-001',
    deviceName: '算力中心双回路高压计量终端',
    productName: '施耐德 ION7400 电能质量表',
    enterpriseId: 'ent-dc-1',
    medium: 'electricity',
    online: true,
    gatewayCode: 'GW-DC-01',
    properties: [
      {
        propertyKey: 'ep_total',
        propertyName: '总进线正向有功电能',
        unit: 'kWh',
        unitScale: 1,
        latestRawValue: 184232.0,
        updatedAt: '2026-12-29 21:20'
      }
    ]
  }
]
