<template>
  <div class="space-y-4">
    <!-- 顶部标题与全局控制栏 -->
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-2">
        <h1 class="text-[20px] font-semibold tracking-tight text-[var(--ems-text-primary)]">
          照明控制
        </h1>
        <el-tooltip
          content="基于厂区 2.5D/2D 模型可视化展示灯具分布，支持单灯与回路级实时遥测、调光调色温、场景下发与故障定位"
          placement="right"
        >
          <HelpCircle :size="15" :stroke-width="1.5" class="text-[var(--ems-text-muted)] cursor-help" />
        </el-tooltip>
      </div>

      <div class="flex flex-wrap items-center gap-2">
        <el-select
          v-model="activeFactoryId"
          class="!w-48"
          @change="handleFactoryChange"
        >
          <el-option
            v-for="f in portalStore.factories"
            :key="f.id"
            :label="f.name"
            :value="f.id"
          />
        </el-select>

        <el-dropdown trigger="click" @command="(cmd: LightingSceneId) => handleApplyScene(cmd)">
          <el-button>
            <span class="inline-flex items-center gap-1.5">
              <SlidersHorizontal :size="14" :stroke-width="1.5" />
              场景下发
              <ChevronDown :size="13" :stroke-width="1.5" />
            </span>
          </el-button>
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item command="production">生产全开 (100%)</el-dropdown-item>
              <el-dropdown-item command="patrol">巡检节能 (40%)</el-dropdown-item>
              <el-dropdown-item command="break">午休交接 (25%)</el-dropdown-item>
              <el-dropdown-item command="night">夜间安防 (通道 / 路灯)</el-dropdown-item>
              <el-dropdown-item command="all_off" divided>全厂关闭 (0%)</el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>

        <el-button @click="handleBatchSwitch(true)">全部开启</el-button>
        <el-button type="danger" plain @click="handleBatchSwitch(false)">全部关闭</el-button>
      </div>
    </div>

    <!-- 顶部 4 张核心监测 KPI 卡 -->
    <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      <div class="rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] px-5 py-4">
        <div class="text-[12.5px] font-medium text-[var(--ems-text-secondary)]">在线监测灯具</div>
        <div class="mt-2 flex items-baseline gap-1.5">
          <span class="text-[24px] font-semibold text-[var(--ems-text-primary)] tnum">
            {{ onlineLampCount.toLocaleString() }}
          </span>
          <span class="text-[12.5px] text-[var(--ems-text-muted)] tnum">
            / {{ factoryLamps.length.toLocaleString() }} 盏
          </span>
        </div>
      </div>

      <div class="rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] px-5 py-4">
        <div class="text-[12.5px] font-medium text-[var(--ems-text-secondary)]">当前点亮灯具</div>
        <div class="mt-2 flex items-baseline gap-1.5">
          <span class="text-[24px] font-semibold text-[var(--ems-text-primary)] tnum">
            {{ activeLampCount.toLocaleString() }}
          </span>
          <span class="text-[12.5px] text-[var(--ems-text-muted)] tnum">
            盏 · 平均照度 {{ avgIlluminanceLux.toLocaleString() }} lx
          </span>
        </div>
      </div>

      <div class="rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] px-5 py-4">
        <div class="text-[12.5px] font-medium text-[var(--ems-text-secondary)]">实时照明功率</div>
        <div class="mt-2 flex items-baseline gap-1.5">
          <span class="text-[24px] font-semibold text-[var(--ems-text-primary)] tnum">
            {{ totalCurrentKw.toFixed(1) }}
          </span>
          <span class="text-[12.5px] text-[var(--ems-text-muted)] tnum">
            / {{ totalRatedKw.toFixed(1) }} kW
          </span>
        </div>
      </div>

      <div
        class="rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] px-5 py-4"
        :class="faultLamps.length > 0 ? 'cursor-pointer hover:border-[var(--ems-border-strong)] transition-colors' : ''"
        @click="locateFirstFaultLamp"
      >
        <div class="flex items-center justify-between">
          <span class="text-[12.5px] font-medium text-[var(--ems-text-secondary)]">故障 / 离线点位</span>
          <span
            v-if="faultLamps.length > 0"
            class="text-[12px] text-[var(--ems-primary)] font-medium"
          >
            定位排查
          </span>
        </div>
        <div class="mt-2 flex items-baseline gap-1.5">
          <span
            class="text-[24px] font-semibold tnum"
            :class="faultLamps.length > 0 ? 'text-[#B91C1C]' : 'text-[var(--ems-text-primary)]'"
          >
            {{ faultLamps.length }}
          </span>
          <span class="text-[12.5px] text-[var(--ems-text-muted)]">处</span>
        </div>
      </div>
    </div>

    <!-- 主工作区：左侧交互式工厂模型 + 右侧监测与远程控制面板 -->
    <div ref="modelSectionRef" class="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
      <div class="xl:col-span-8 min-w-0">
        <FactoryLightingModel
          :factory-name="activeFactoryName"
          :zones="zones"
          :lamps="factoryLamps"
          :selected-lamp-id="selectedLampId"
          :selected-zone-id="selectedZoneId"
          :identifying-lamp-id="identifyingLampId"
          @select-lamp="handleSelectLamp"
          @select-zone="handleSelectZone"
        />
      </div>

      <!-- 右侧：单灯 / 分区监测与远程控制面板 -->
      <aside
        class="xl:col-span-4 rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] flex flex-col h-[528px] overflow-hidden"
      >
        <!-- 模式 A：已选中单灯点位 -->
        <template v-if="selectedLamp">
          <div class="px-4 py-3 border-b border-[var(--ems-border)] flex items-center justify-between gap-2 shrink-0">
            <div class="min-w-0 flex items-center gap-2">
              <span class="text-[15px] font-medium text-[var(--ems-text-primary)] tnum truncate">
                {{ selectedLamp.code }}
              </span>
              <StatusBadge
                :type="isLampFault(selectedLamp) ? 'danger' : selectedLamp.isOn ? 'success' : 'default'"
                :text="getLampStatusText(selectedLamp)"
                dot
              />
            </div>
            <div class="flex items-center gap-1.5 shrink-0">
              <el-button size="small" @click="triggerIdentifyLamp(selectedLamp.id)">
                <span class="inline-flex items-center gap-1">
                  <Crosshair :size="13" :stroke-width="1.5" />
                  定位闪烁
                </span>
              </el-button>
              <button
                type="button"
                class="p-1 rounded-[4px] text-[var(--ems-text-muted)] hover:bg-[var(--ems-surface-muted)] hover:text-[var(--ems-text-primary)]"
                title="返回分区总览"
                @click="selectedLampId = null"
              >
                <X :size="15" :stroke-width="1.5" />
              </button>
            </div>
          </div>

          <div class="flex-1 overflow-y-auto px-4 py-3.5 space-y-4">
            <!-- 基本位置信息 -->
            <div class="text-[13px] text-[var(--ems-text-secondary)] flex items-center justify-between gap-2">
              <span class="truncate">{{ selectedLamp.zoneName }} · {{ selectedLamp.fixtureType }}</span>
              <span class="text-[12px] text-[var(--ems-text-muted)] tnum shrink-0">
                {{ selectedLamp.protocol }}
              </span>
            </div>

            <!-- 故障告警条 -->
            <div
              v-if="isLampFault(selectedLamp)"
              class="rounded-[6px] border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-[12.5px] text-[#B91C1C] flex items-start gap-2"
            >
              <AlertTriangle :size="15" :stroke-width="1.5" class="shrink-0 mt-0.5" />
              <span>{{ selectedLamp.faultMessage || '设备通信离线，请检查网关及回路供电状态' }}</span>
            </div>

            <!-- 实时电气与光学监测 -->
            <div class="grid grid-cols-2 gap-x-4 gap-y-2.5 pt-1 border-t border-[var(--ems-border-subtle)]">
              <div>
                <div class="text-[12px] text-[var(--ems-text-muted)]">实时功率</div>
                <div class="mt-0.5 text-[15px] font-semibold text-[var(--ems-text-primary)] tnum">
                  {{ selectedLamp.currentW }}
                  <span class="text-[12px] font-normal text-[var(--ems-text-muted)]">/ {{ selectedLamp.ratedW }} W</span>
                </div>
              </div>
              <div>
                <div class="text-[12px] text-[var(--ems-text-muted)]">实时照度</div>
                <div class="mt-0.5 text-[15px] font-semibold text-[var(--ems-text-primary)] tnum">
                  {{ selectedLamp.illuminanceLux }}
                  <span class="text-[12px] font-normal text-[var(--ems-text-muted)]">lx</span>
                </div>
              </div>
              <div>
                <div class="text-[12px] text-[var(--ems-text-muted)]">电压 / 电流</div>
                <div class="mt-0.5 text-[13.5px] font-medium text-[var(--ems-text-primary)] tnum">
                  {{ selectedLamp.voltageV }} V / {{ selectedLamp.currentA.toFixed(2) }} A
                </div>
              </div>
              <div>
                <div class="text-[12px] text-[var(--ems-text-muted)]">累计点亮 / 寿命</div>
                <div class="mt-0.5 text-[13.5px] font-medium text-[var(--ems-text-primary)] tnum">
                  {{ selectedLamp.runtimeHours.toLocaleString() }} h
                  <span class="text-[12px] text-[var(--ems-text-muted)]">
                    ({{ getLifespanHealth(selectedLamp) }}%)
                  </span>
                </div>
              </div>
            </div>

            <!-- 单灯远程控制区 -->
            <div class="pt-3 border-t border-[var(--ems-border)] space-y-3.5">
              <div class="flex items-center justify-between">
                <span class="text-[13px] font-medium text-[var(--ems-text-primary)]">单灯电源开关</span>
                <el-switch
                  :model-value="selectedLamp.isOn"
                  :disabled="isLampFault(selectedLamp)"
                  @change="(val: string | number | boolean) => handleLampSwitch(selectedLamp!, Boolean(val))"
                />
              </div>

              <div>
                <div class="flex items-center justify-between text-[13px]">
                  <span class="font-medium text-[var(--ems-text-primary)]">远程调光</span>
                  <span class="text-[var(--ems-text-secondary)] tnum">{{ selectedLamp.brightness }}%</span>
                </div>
                <el-slider
                  :model-value="selectedLamp.brightness"
                  :step="5"
                  :disabled="isLampFault(selectedLamp)"
                  :show-tooltip="false"
                  class="mt-1"
                  @change="(val: number | number[]) => handleLampBrightness(selectedLamp!, Number(val))"
                />
              </div>

              <div>
                <div class="flex items-center justify-between text-[13px] mb-1.5">
                  <span class="font-medium text-[var(--ems-text-primary)]">色温调节</span>
                  <span class="text-[var(--ems-text-secondary)] tnum">{{ selectedLamp.colorTempK }} K</span>
                </div>
                <div class="grid grid-cols-4 gap-1.5">
                  <button
                    v-for="ct in [3000, 4000, 5000, 6000]"
                    :key="ct"
                    type="button"
                    :disabled="isLampFault(selectedLamp)"
                    class="h-[28px] rounded-[5px] border text-[12px] tnum transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
                    :class="
                      selectedLamp.colorTempK === ct
                        ? 'border-[var(--ems-primary)] bg-[var(--ems-primary-soft)] text-[var(--ems-primary)] font-medium'
                        : 'border-[var(--ems-border)] text-[var(--ems-text-secondary)] hover:text-[var(--ems-text-primary)]'
                    "
                    @click="handleLampColorTemp(selectedLamp!, ct)"
                  >
                    {{ ct }}K
                  </button>
                </div>
              </div>

              <div class="flex items-center justify-between gap-3">
                <span class="text-[13px] font-medium text-[var(--ems-text-primary)] shrink-0">控制策略</span>
                <el-select
                  :model-value="selectedLamp.mode"
                  :disabled="isLampFault(selectedLamp)"
                  size="small"
                  class="!w-36"
                  @change="(val: LightingLamp['mode']) => handleLampMode(selectedLamp!, val)"
                >
                  <el-option label="定时策略" value="schedule" />
                  <el-option label="感应联动" value="sensor" />
                  <el-option label="手动控制" value="manual" />
                </el-select>
              </div>
            </div>

            <!-- 底部台账摘要 -->
            <div class="pt-3 border-t border-[var(--ems-border-subtle)] space-y-1.5 text-[12px] text-[var(--ems-text-secondary)]">
              <div class="flex justify-between">
                <span class="text-[var(--ems-text-muted)]">所属回路</span>
                <span class="tnum">{{ selectedLamp.circuitCode }}</span>
              </div>
              <div class="flex justify-between">
                <span class="text-[var(--ems-text-muted)]">安装高度</span>
                <span class="tnum">{{ selectedLamp.mountHeightM.toFixed(1) }} m</span>
              </div>
              <div class="flex justify-between">
                <span class="text-[var(--ems-text-muted)]">最近上报</span>
                <span class="tnum">{{ selectedLamp.updatedAt }}</span>
              </div>
            </div>
          </div>
        </template>

        <!-- 模式 B：分区 / 回路监测与集中控制 -->
        <template v-else>
          <div class="px-4 py-3 border-b border-[var(--ems-border)] flex items-center justify-between gap-2 shrink-0">
            <span class="text-[15px] font-medium text-[var(--ems-text-primary)]">分区监测与控制</span>
            <span class="text-[12px] text-[var(--ems-text-muted)] tnum">
              {{ zones.length }} 个车间分区
            </span>
          </div>

          <!-- 分区快捷切换条 -->
          <div class="px-4 py-2.5 border-b border-[var(--ems-border-subtle)] flex flex-wrap gap-1.5 shrink-0">
            <button
              v-for="z in zones"
              :key="z.id"
              type="button"
              class="px-2.5 py-1 rounded-[5px] border text-[12px] transition-colors"
              :class="
                activeZone?.id === z.id
                  ? 'border-[var(--ems-primary)] bg-[var(--ems-primary-soft)] text-[var(--ems-primary)] font-medium'
                  : 'border-[var(--ems-border)] text-[var(--ems-text-secondary)] hover:text-[var(--ems-text-primary)]'
              "
              @click="selectedZoneId = z.id"
            >
              {{ z.name }}
            </button>
          </div>

          <div v-if="activeZone && activeZoneCircuit" class="flex-1 overflow-y-auto px-4 py-3.5 space-y-4">
            <!-- 分区回路遥测 -->
            <div class="grid grid-cols-2 gap-x-4 gap-y-2.5">
              <div>
                <div class="text-[12px] text-[var(--ems-text-muted)]">回路功率</div>
                <div class="mt-0.5 text-[15px] font-semibold text-[var(--ems-text-primary)] tnum">
                  {{ activeZoneCircuit.currentKw.toFixed(1) }}
                  <span class="text-[12px] font-normal text-[var(--ems-text-muted)]">
                    / {{ activeZoneCircuit.ratedKw.toFixed(1) }} kW
                  </span>
                </div>
              </div>
              <div>
                <div class="text-[12px] text-[var(--ems-text-muted)]">点亮 / 总点位</div>
                <div class="mt-0.5 text-[15px] font-semibold text-[var(--ems-text-primary)] tnum">
                  {{ activeZoneLamps.filter((l) => l.isOn).length }}
                  <span class="text-[12px] font-normal text-[var(--ems-text-muted)]">
                    / {{ activeZoneLamps.length }} 盏
                  </span>
                </div>
              </div>
            </div>

            <!-- 分区回路远程控制 -->
            <div class="pt-3 border-t border-[var(--ems-border)] space-y-3">
              <div class="flex items-center justify-between">
                <span class="text-[13px] font-medium text-[var(--ems-text-primary)]">分区回路开关</span>
                <el-switch
                  :model-value="activeZoneCircuit.isOn"
                  @change="(val: string | number | boolean) => handleCircuitSwitch(activeZoneCircuit!, Boolean(val))"
                />
              </div>

              <div>
                <div class="flex items-center justify-between text-[13px]">
                  <span class="font-medium text-[var(--ems-text-primary)]">分区统一调光</span>
                  <span class="text-[var(--ems-text-secondary)] tnum">{{ activeZoneCircuit.brightness }}%</span>
                </div>
                <el-slider
                  :model-value="activeZoneCircuit.brightness"
                  :step="10"
                  :show-tooltip="false"
                  class="mt-1"
                  @change="(val: number | number[]) => handleCircuitBrightness(activeZoneCircuit!, Number(val))"
                />
              </div>

              <div class="flex items-center justify-between gap-3">
                <span class="text-[13px] font-medium text-[var(--ems-text-primary)] shrink-0">运行策略</span>
                <el-select
                  :model-value="activeZoneCircuit.mode"
                  size="small"
                  class="!w-36"
                  @change="(val: LightingCircuit['mode']) => handleCircuitMode(activeZoneCircuit!, val)"
                >
                  <el-option label="定时策略" value="schedule" />
                  <el-option label="感应联动" value="sensor" />
                  <el-option label="手动控制" value="manual" />
                </el-select>
              </div>
            </div>

            <!-- 分区内灯具快速列表 -->
            <div class="pt-3 border-t border-[var(--ems-border)]">
              <div class="flex items-center justify-between mb-2">
                <span class="text-[12.5px] font-medium text-[var(--ems-text-secondary)]">
                  分区灯具点位
                </span>
                <span class="text-[11.5px] text-[var(--ems-text-muted)]">点击进入单灯控制</span>
              </div>
              <div class="divide-y divide-[var(--ems-border-subtle)]">
                <button
                  v-for="lamp in activeZoneLamps"
                  :key="lamp.id"
                  type="button"
                  class="w-full py-2 px-1.5 flex items-center justify-between gap-2 text-left rounded-[4px] hover:bg-[var(--ems-surface-subtle)] transition-colors"
                  @click="handleSelectLamp(lamp.id)"
                >
                  <div class="min-w-0 flex items-center gap-2">
                    <span
                      class="w-2 h-2 rounded-full shrink-0"
                      :class="
                        isLampFault(lamp)
                          ? 'bg-[#DC2626]'
                          : lamp.isOn
                            ? 'bg-[#F59E0B]'
                            : 'bg-[#94A3B8]'
                      "
                    />
                    <span class="text-[13px] text-[var(--ems-text-primary)] tnum truncate">
                      {{ lamp.code }}
                    </span>
                  </div>
                  <div class="flex items-center gap-2.5 text-[12px] text-[var(--ems-text-secondary)] tnum shrink-0">
                    <span>{{ isLampFault(lamp) ? '异常' : `${lamp.brightness}%` }}</span>
                    <span class="w-12 text-right">{{ lamp.currentW }}W</span>
                  </div>
                </button>
              </div>
            </div>
          </div>
        </template>
      </aside>
    </div>

    <!-- 底部台账与控制日志选项卡 -->
    <section class="rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] overflow-hidden">
      <div
        class="px-4 py-2.5 border-b border-[var(--ems-border)] flex flex-wrap items-center justify-between gap-3"
      >
        <div class="flex items-center gap-1">
          <button
            v-for="tab in tableTabs"
            :key="tab.key"
            type="button"
            class="px-3 py-1.5 rounded-[6px] text-[13px] font-medium transition-colors"
            :class="
              activeTab === tab.key
                ? 'bg-[var(--ems-primary-soft)] text-[var(--ems-primary)]'
                : 'text-[var(--ems-text-secondary)] hover:text-[var(--ems-text-primary)] hover:bg-[var(--ems-surface-subtle)]'
            "
            @click="activeTab = tab.key"
          >
            {{ tab.label }}
            <span class="ml-1 text-[12px] opacity-80 tnum">{{ tab.count }}</span>
          </button>
        </div>

        <!-- 筛选栏 -->
        <div v-if="activeTab !== 'logs'" class="flex flex-wrap items-center gap-2">
          <el-input
            v-model="keyword"
            :placeholder="activeTab === 'circuits' ? '搜索回路名称、编码或区域' : '搜索灯具编号、区域或回路'"
            clearable
            size="small"
            class="!w-56"
          />
          <el-select v-model="stateFilter" size="small" class="!w-28">
            <el-option label="全部状态" value="ALL" />
            <el-option label="已开启" value="on" />
            <el-option label="已关闭" value="off" />
            <el-option v-if="activeTab === 'lamps'" label="故障 / 离线" value="fault" />
          </el-select>
          <el-button size="small" @click="resetFilter">重置</el-button>
        </div>
        <span v-else class="text-[12.5px] text-[var(--ems-text-muted)] tnum">
          共 {{ logs.length }} 条操作记录
        </span>
      </div>

      <!-- Tab 1: 照明回路列表 -->
      <el-table
        v-if="activeTab === 'circuits'"
        :data="filteredCircuits"
        class="w-full"
        empty-text="暂无照明回路数据"
      >
        <el-table-column prop="circuitName" label="照明回路" min-width="190" show-overflow-tooltip />
        <el-table-column prop="zoneName" label="所属区域" min-width="140" show-overflow-tooltip />
        <el-table-column prop="lampCount" label="灯具数" align="right" width="84">
          <template #default="{ row }">
            <span class="tnum">{{ row.lampCount }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="currentKw" label="实时功率 (kW)" align="right" width="124">
          <template #default="{ row }">
            <span class="tnum font-medium">{{ row.currentKw.toFixed(1) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="控制策略" width="136">
          <template #default="{ row }">
            <el-select
              :model-value="row.mode"
              size="small"
              class="!w-28"
              @change="(val: LightingCircuit['mode']) => handleCircuitMode(row, val)"
            >
              <el-option label="定时策略" value="schedule" />
              <el-option label="感应联动" value="sensor" />
              <el-option label="手动控制" value="manual" />
            </el-select>
          </template>
        </el-table-column>
        <el-table-column label="亮度调节" width="184">
          <template #default="{ row }">
            <div class="flex items-center gap-3 pr-2">
              <el-slider
                :model-value="row.brightness"
                :step="10"
                :show-tooltip="false"
                size="small"
                @change="(val: number | number[]) => handleCircuitBrightness(row, Number(val))"
              />
              <span class="w-9 text-right text-[12px] text-[var(--ems-text-secondary)] tnum shrink-0">
                {{ row.brightness }}%
              </span>
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="isOn" label="运行状态" width="96">
          <template #default="{ row }">
            <StatusBadge
              :type="row.isOn ? 'success' : 'default'"
              :text="row.isOn ? '开启' : '关闭'"
              dot
            />
          </template>
        </el-table-column>
        <el-table-column prop="updatedAt" label="更新时间" width="146">
          <template #default="{ row }">
            <span class="tnum text-[var(--ems-text-secondary)]">{{ row.updatedAt }}</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="132" fixed="right">
          <template #default="{ row }">
            <div class="flex items-center gap-3">
              <button
                type="button"
                class="text-[13px] text-[var(--ems-primary)] hover:underline"
                @click="locateCircuitOnModel(row)"
              >
                定位
              </button>
              <el-switch
                :model-value="row.isOn"
                size="small"
                @change="(val: string | number | boolean) => handleCircuitSwitch(row, Boolean(val))"
              />
            </div>
          </template>
        </el-table-column>
      </el-table>

      <!-- Tab 2: 单灯监测台账 -->
      <el-table
        v-else-if="activeTab === 'lamps'"
        :data="filteredLamps"
        class="w-full"
        empty-text="暂无匹配灯具点位"
      >
        <el-table-column prop="code" label="灯具编号" width="128">
          <template #default="{ row }">
            <span class="tnum font-medium">{{ row.code }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="zoneName" label="所属区域" min-width="150" show-overflow-tooltip />
        <el-table-column prop="fixtureType" label="灯具类型" width="104" />
        <el-table-column prop="protocol" label="协议" width="84" />
        <el-table-column prop="currentW" label="功率 (W)" align="right" width="96">
          <template #default="{ row }">
            <span class="tnum">{{ row.currentW }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="brightness" label="亮度 (%)" align="right" width="90">
          <template #default="{ row }">
            <span class="tnum">{{ row.brightness }}%</span>
          </template>
        </el-table-column>
        <el-table-column prop="illuminanceLux" label="照度 (lx)" align="right" width="96">
          <template #default="{ row }">
            <span class="tnum">{{ row.illuminanceLux }}</span>
          </template>
        </el-table-column>
        <el-table-column label="运行状态" width="96">
          <template #default="{ row }">
            <StatusBadge
              :type="isLampFault(row) ? 'danger' : row.isOn ? 'success' : 'default'"
              :text="getLampStatusText(row)"
              dot
            />
          </template>
        </el-table-column>
        <el-table-column prop="updatedAt" label="上报时间" width="146">
          <template #default="{ row }">
            <span class="tnum text-[var(--ems-text-secondary)]">{{ row.updatedAt }}</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="136" fixed="right">
          <template #default="{ row }">
            <div class="flex items-center gap-3">
              <button
                type="button"
                class="text-[13px] text-[var(--ems-primary)] hover:underline"
                @click="locateLampOnModel(row)"
              >
                定位
              </button>
              <el-switch
                :model-value="row.isOn"
                :disabled="isLampFault(row)"
                size="small"
                @change="(val: string | number | boolean) => handleLampSwitch(row, Boolean(val))"
              />
            </div>
          </template>
        </el-table-column>
      </el-table>

      <!-- Tab 3: 远程控制日志 -->
      <el-table
        v-else
        :data="logs"
        class="w-full"
        empty-text="暂无控制日志"
      >
        <el-table-column prop="operatedAt" label="操作时间" width="156">
          <template #default="{ row }">
            <span class="tnum text-[var(--ems-text-secondary)]">{{ row.operatedAt }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="targetName" label="控制对象" min-width="220" show-overflow-tooltip />
        <el-table-column prop="action" label="执行动作" min-width="220" show-overflow-tooltip />
        <el-table-column prop="operator" label="操作人" width="110" />
        <el-table-column prop="result" label="执行结果" width="96">
          <template #default="{ row }">
            <StatusBadge
              :type="row.result === 'success' ? 'success' : 'danger'"
              :text="row.result === 'success' ? '成功' : '异常'"
              dot
            />
          </template>
        </el-table-column>
      </el-table>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  AlertTriangle,
  ChevronDown,
  Crosshair,
  HelpCircle,
  SlidersHorizontal,
  X
} from 'lucide-vue-next'
import {
  applyLightingSceneApi,
  batchSwitchLightingApi,
  getFactoryZonesApi,
  getLightingCircuitsApi,
  getLightingControlLogsApi,
  getLightingLampsApi,
  updateLightingCircuitApi,
  updateLightingLampApi
} from '@/api/energy'
import { usePortalStore } from '@/stores/portal'
import StatusBadge from '@/components/StatusBadge.vue'
import FactoryLightingModel from './components/FactoryLightingModel.vue'
import type {
  FactoryZoneBlock,
  LightingCircuit,
  LightingControlLog,
  LightingLamp,
  LightingSceneId
} from '@/types/energy'

const portalStore = usePortalStore()

const activeFactoryId = ref<string>(
  portalStore.selectedFactoryId !== 'ALL'
    ? portalStore.selectedFactoryId
    : portalStore.factories[0]?.id ?? 'ent-fac-1'
)

const modelSectionRef = ref<HTMLElement | null>(null)
const zones = ref<FactoryZoneBlock[]>([])
const circuits = ref<LightingCircuit[]>([])
const factoryLamps = ref<LightingLamp[]>([])
const logs = ref<LightingControlLog[]>([])

const selectedZoneId = ref<string | null>(null)
const selectedLampId = ref<string | null>(null)
const identifyingLampId = ref<string | null>(null)
let identifyTimer: number | null = null

const activeTab = ref<'circuits' | 'lamps' | 'logs'>('circuits')
const keyword = ref('')
const stateFilter = ref<'ALL' | 'on' | 'off' | 'fault'>('ALL')

const activeFactoryName = computed(
  () => portalStore.factories.find((f) => f.id === activeFactoryId.value)?.name ?? '工厂模型'
)

const selectedLamp = computed(
  () => factoryLamps.value.find((l) => l.id === selectedLampId.value) ?? null
)

const activeZone = computed(
  () => zones.value.find((z) => z.id === selectedZoneId.value) ?? zones.value[0] ?? null
)

const activeZoneLamps = computed(() =>
  activeZone.value ? factoryLamps.value.filter((l) => l.zoneId === activeZone.value!.id) : []
)

const activeZoneCircuit = computed(() =>
  activeZone.value
    ? circuits.value.find((c) => c.id === activeZone.value!.circuitId) ?? circuits.value[0] ?? null
    : null
)

const onlineLampCount = computed(() => factoryLamps.value.filter((l) => l.online).length)
const activeLampCount = computed(() => factoryLamps.value.filter((l) => l.isOn).length)
const faultLamps = computed(() => factoryLamps.value.filter((l) => isLampFault(l)))

const avgIlluminanceLux = computed(() => {
  const lit = factoryLamps.value.filter((l) => l.isOn)
  if (!lit.length) return 0
  return Math.round(lit.reduce((s, l) => s + l.illuminanceLux, 0) / lit.length)
})

const totalCurrentKw = computed(() => circuits.value.reduce((s, c) => s + c.currentKw, 0))
const totalRatedKw = computed(() => circuits.value.reduce((s, c) => s + c.ratedKw, 0))

const filteredCircuits = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  return circuits.value.filter((c) => {
    if (stateFilter.value === 'on' && !c.isOn) return false
    if (stateFilter.value === 'off' && c.isOn) return false
    if (kw) {
      return (
        c.circuitName.toLowerCase().includes(kw) ||
        c.circuitCode.toLowerCase().includes(kw) ||
        c.zoneName.toLowerCase().includes(kw)
      )
    }
    return true
  })
})

const filteredLamps = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  return factoryLamps.value.filter((l) => {
    if (stateFilter.value === 'on' && !l.isOn) return false
    if (stateFilter.value === 'off' && (l.isOn || isLampFault(l))) return false
    if (stateFilter.value === 'fault' && !isLampFault(l)) return false
    if (kw) {
      return (
        l.code.toLowerCase().includes(kw) ||
        l.name.toLowerCase().includes(kw) ||
        l.zoneName.toLowerCase().includes(kw) ||
        l.circuitCode.toLowerCase().includes(kw)
      )
    }
    return true
  })
})

const tableTabs = computed(() => [
  { key: 'circuits' as const, label: '照明回路', count: circuits.value.length },
  { key: 'lamps' as const, label: '单灯台账', count: factoryLamps.value.length },
  { key: 'logs' as const, label: '控制日志', count: logs.value.length }
])

function isLampFault(lamp: LightingLamp): boolean {
  return !lamp.online || Boolean(lamp.faultMessage)
}

function getLampStatusText(lamp: LightingLamp): string {
  if (!lamp.online) return '离线'
  if (lamp.faultMessage) return '故障'
  return lamp.isOn ? '开启' : '关闭'
}

function getLifespanHealth(lamp: LightingLamp): number {
  return Math.max(0, Math.round(((lamp.lifespanHours - lamp.runtimeHours) / lamp.lifespanHours) * 100))
}

async function fetchAllData() {
  const fid = activeFactoryId.value
  const [zoneList, circuitList, lampList, logList] = await Promise.all([
    getFactoryZonesApi(fid),
    getLightingCircuitsApi({ factoryId: fid }),
    getLightingLampsApi({ factoryId: fid }),
    getLightingControlLogsApi(fid)
  ])
  zones.value = zoneList
  circuits.value = circuitList
  factoryLamps.value = lampList
  logs.value = logList

  if (!selectedZoneId.value || !zoneList.some((z) => z.id === selectedZoneId.value)) {
    selectedZoneId.value = zoneList[0]?.id ?? null
  }
  if (selectedLampId.value && !lampList.some((l) => l.id === selectedLampId.value)) {
    selectedLampId.value = null
  }
}

function handleFactoryChange(fid: string) {
  selectedLampId.value = null
  selectedZoneId.value = null
  if (portalStore.selectedFactoryId !== 'ALL') {
    portalStore.setFactory(fid)
  }
  fetchAllData()
}

function resetFilter() {
  keyword.value = ''
  stateFilter.value = 'ALL'
}

function handleSelectLamp(lampId: string) {
  selectedLampId.value = lampId
  const lamp = factoryLamps.value.find((l) => l.id === lampId)
  if (lamp) selectedZoneId.value = lamp.zoneId
}

function handleSelectZone(zoneId: string) {
  selectedZoneId.value = zoneId
  selectedLampId.value = null
}

function triggerIdentifyLamp(lampId: string) {
  identifyingLampId.value = lampId
  ElMessage.info('已下发定位闪烁指令，持续 3 秒')
  if (identifyTimer) window.clearTimeout(identifyTimer)
  identifyTimer = window.setTimeout(() => {
    identifyingLampId.value = null
  }, 3000)
}

function scrollToModel() {
  modelSectionRef.value?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
}

function locateLampOnModel(lamp: LightingLamp) {
  handleSelectLamp(lamp.id)
  triggerIdentifyLamp(lamp.id)
  scrollToModel()
}

function locateCircuitOnModel(circuit: LightingCircuit) {
  const zone = zones.value.find((z) => z.circuitId === circuit.id)
  if (zone) {
    selectedZoneId.value = zone.id
    selectedLampId.value = null
    scrollToModel()
  }
}

function locateFirstFaultLamp() {
  if (!faultLamps.value.length) return
  locateLampOnModel(faultLamps.value[0])
}

async function handleLampSwitch(lamp: LightingLamp, isOn: boolean) {
  try {
    await updateLightingLampApi(lamp.id, { isOn })
    ElMessage.success(`${lamp.code} 已${isOn ? '开启' : '关闭'}`)
    await fetchAllData()
  } catch (err) {
    ElMessage.error((err as Error).message)
  }
}

async function handleLampBrightness(lamp: LightingLamp, brightness: number) {
  try {
    await updateLightingLampApi(lamp.id, { brightness })
    ElMessage.success(`${lamp.code} 亮度已调整至 ${brightness}%`)
    await fetchAllData()
  } catch (err) {
    ElMessage.error((err as Error).message)
  }
}

async function handleLampColorTemp(lamp: LightingLamp, colorTempK: number) {
  try {
    await updateLightingLampApi(lamp.id, { colorTempK })
    ElMessage.success(`${lamp.code} 色温已切换至 ${colorTempK}K`)
    await fetchAllData()
  } catch (err) {
    ElMessage.error((err as Error).message)
  }
}

async function handleLampMode(lamp: LightingLamp, mode: LightingLamp['mode']) {
  try {
    await updateLightingLampApi(lamp.id, { mode })
    const label = mode === 'schedule' ? '定时策略' : mode === 'sensor' ? '感应联动' : '手动控制'
    ElMessage.success(`${lamp.code} 已切换为${label}`)
    await fetchAllData()
  } catch (err) {
    ElMessage.error((err as Error).message)
  }
}

async function handleCircuitSwitch(row: LightingCircuit, isOn: boolean) {
  await updateLightingCircuitApi(row.id, { isOn })
  ElMessage.success(`${row.circuitName} 已${isOn ? '开启' : '关闭'}`)
  await fetchAllData()
}

async function handleCircuitBrightness(row: LightingCircuit, brightness: number) {
  await updateLightingCircuitApi(row.id, { brightness })
  ElMessage.success(`${row.circuitName} 亮度已调整至 ${brightness}%`)
  await fetchAllData()
}

async function handleCircuitMode(row: LightingCircuit, mode: LightingCircuit['mode']) {
  await updateLightingCircuitApi(row.id, { mode })
  const label = mode === 'schedule' ? '定时策略' : mode === 'sensor' ? '感应联动' : '手动控制'
  ElMessage.success(`${row.circuitName} 已切换为${label}`)
  await fetchAllData()
}

async function handleApplyScene(sceneId: LightingSceneId) {
  const sceneNameMap: Record<LightingSceneId, string> = {
    production: '生产全开 (100%)',
    patrol: '巡检节能 (40%)',
    break: '午休交接 (25%)',
    night: '夜间安防',
    all_off: '全厂关闭 (0%)'
  }

  try {
    if (sceneId === 'all_off') {
      await ElMessageBox.confirm(
        `确认对「${activeFactoryName.value}」执行「全厂关闭」场景？所有在线照明将立即断电。`,
        '场景下发确认',
        { type: 'warning', confirmButtonText: '确认关闭', cancelButtonText: '取消' }
      )
    }
    await applyLightingSceneApi(activeFactoryId.value, sceneId)
    ElMessage.success(`已向 ${activeFactoryName.value} 下发「${sceneNameMap[sceneId]}」场景`)
    await fetchAllData()
  } catch {
    // cancelled
  }
}

async function handleBatchSwitch(isOn: boolean) {
  if (!circuits.value.length) return
  try {
    await ElMessageBox.confirm(
      `确认将「${activeFactoryName.value}」全部 ${circuits.value.length} 路照明回路${isOn ? '开启' : '关闭'}？`,
      '批量照明控制',
      {
        type: 'warning',
        confirmButtonText: isOn ? '确认开启' : '确认关闭',
        cancelButtonText: '取消'
      }
    )
    await batchSwitchLightingApi(
      circuits.value.map((c) => c.id),
      isOn
    )
    ElMessage.success(`已批量${isOn ? '开启' : '关闭'} ${circuits.value.length} 路照明回路`)
    await fetchAllData()
  } catch {
    // cancelled
  }
}

watch(
  () => portalStore.selectedFactoryId,
  (val) => {
    if (val !== 'ALL' && val !== activeFactoryId.value) {
      activeFactoryId.value = val
      selectedLampId.value = null
      selectedZoneId.value = null
      fetchAllData()
    }
  }
)

onMounted(fetchAllData)

onBeforeUnmount(() => {
  if (identifyTimer) window.clearTimeout(identifyTimer)
})
</script>
