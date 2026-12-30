<template>
  <div class="relative h-[calc(100vh-108px)] min-h-[620px] w-full flex flex-col gap-3">
    <!-- 顶部紧凑状态栏（系统主题融合） -->
    <header
      class="shrink-0 rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3"
    >
      <div class="flex items-center gap-2.5 min-w-0">
        <h1 class="text-[18px] font-semibold tracking-tight text-[var(--ems-text-primary)]">
          照明控制
        </h1>
        <el-select
          v-model="activeFactoryId"
          size="small"
          class="!w-44"
          @change="handleFactoryChange"
        >
          <el-option
            v-for="f in portalStore.factories"
            :key="f.id"
            :label="f.name"
            :value="f.id"
          />
        </el-select>
        <span
          class="px-2.5 py-0.5 rounded-full text-[11.5px] font-medium border border-[var(--ems-primary-border)] bg-[var(--ems-primary-soft)] text-[var(--ems-primary)]"
        >
          {{ activeControlModeLabel }}
        </span>
      </div>

      <!-- 右侧实时遥测胶囊与审计入口 -->
      <div class="flex flex-wrap items-center gap-2">
        <div
          class="px-2.5 py-1 rounded-[6px] border border-[var(--ems-border)] bg-[var(--ems-surface-subtle)] text-[12px] flex items-center gap-1.5 tnum"
        >
          <span class="text-[var(--ems-text-secondary)]">在线</span>
          <strong class="font-semibold text-[var(--ems-text-primary)]">
            {{ onlineLampCount }}/{{ factoryLamps.length }}
          </strong>
        </div>

        <div
          class="px-2.5 py-1 rounded-[6px] border border-[var(--ems-border)] bg-[var(--ems-surface-subtle)] text-[12px] flex items-center gap-1.5 tnum"
        >
          <span class="text-[var(--ems-text-secondary)]">点亮</span>
          <strong class="font-semibold text-[var(--ems-primary)]">{{ activeLampCount }} 盏</strong>
        </div>

        <div
          class="px-2.5 py-1 rounded-[6px] border border-[var(--ems-border)] bg-[var(--ems-surface-subtle)] text-[12px] flex items-center gap-1.5 tnum"
        >
          <span class="text-[var(--ems-text-secondary)]">实时功率</span>
          <strong class="font-semibold text-[var(--ems-text-primary)]">
            {{ totalCurrentKw.toFixed(1) }}
          </strong>
          <span class="text-[var(--ems-text-muted)]">/ {{ totalRatedKw.toFixed(1) }} kW</span>
        </div>

        <button
          v-if="faultLamps.length > 0"
          type="button"
          class="fault-pill-btn px-2.5 py-1 rounded-[6px] text-[12px] font-medium flex items-center gap-1.5 transition-colors tnum"
          :class="{ 'is-dark': appStore.isDark }"
          title="点击定位首个故障灯具"
          @click="locateFirstFaultLamp"
        >
          <AlertTriangle :size="13" :stroke-width="1.8" />
          故障 {{ faultLamps.length }} 处 · 定位
        </button>

        <el-button size="small" @click="logDrawerVisible = true">
          <span class="inline-flex items-center gap-1.5">
            <FileText :size="13" :stroke-width="1.5" />
            控制日志 ({{ logs.length }})
          </span>
        </el-button>
      </div>
    </header>

    <!-- 全画幅模型交互工作区（右侧完全留空，单灯在模型旁就近弹出控制） -->
    <div ref="canvasStageRef" class="relative flex-1 min-h-0">
      <FactoryLightingModel
        :factory-name="activeFactoryName"
        :zones="zones"
        :lamps="factoryLamps"
        :selected-lamp-id="selectedLampId"
        :selected-zone-id="selectedZoneId"
        :identifying-lamp-id="identifyingLampId"
        @select-lamp="handleSelectLamp"
        @select-zone="handleSelectZone"
        @clear-selection="handleClearSelection"
        @lamp-anchor="handleLampAnchor"
      />

      <!-- 左侧悬浮主控面板（Tab 切换：场景 / 分区 / 定时） -->
      <aside
        class="absolute top-[54px] left-3 bottom-12 z-20 transition-all duration-200 flex"
        :class="leftDockCollapsed ? 'w-auto' : 'w-[292px]'"
      >
        <div
          v-if="!leftDockCollapsed"
          class="w-full h-full rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)]/88 backdrop-blur-md shadow-lg flex flex-col overflow-hidden"
        >
          <!-- 模式 Tab 栏 -->
          <div class="p-2 border-b border-[var(--ems-border)] shrink-0">
            <div class="grid grid-cols-3 gap-1 p-0.5 rounded-[6px] bg-[var(--ems-surface-muted)]">
              <button
                v-for="tab in controlTabs"
                :key="tab.key"
                type="button"
                class="py-1.5 text-[12px] font-medium rounded-[5px] transition-all flex items-center justify-center gap-1"
                :class="
                  controlTab === tab.key
                    ? 'bg-[var(--ems-surface)] text-[var(--ems-primary)] shadow-sm'
                    : 'text-[var(--ems-text-secondary)] hover:text-[var(--ems-text-primary)]'
                "
                @click="controlTab = tab.key"
              >
                <component :is="tab.icon" :size="13" :stroke-width="1.6" />
                {{ tab.label }}
              </button>
            </div>
          </div>

          <!-- Tab 内容区 -->
          <div class="flex-1 overflow-y-auto p-3 space-y-3">
            <!-- 1. 场景模式 -->
            <template v-if="controlTab === 'scene'">
              <div class="flex items-center justify-between text-[12px] text-[var(--ems-text-secondary)]">
                <span>一键场景联动</span>
                <span class="text-[var(--ems-primary)] font-medium">{{ activeSceneName }}</span>
              </div>

              <div class="grid grid-cols-1 gap-2">
                <button
                  v-for="sc in scenePresets"
                  :key="sc.id"
                  type="button"
                  class="rounded-[7px] border px-3 py-2.5 text-left transition-all flex items-center justify-between gap-2"
                  :class="
                    activeSceneId === sc.id
                      ? 'border-[var(--ems-primary)] bg-[var(--ems-primary-soft)]'
                      : 'border-[var(--ems-border)] bg-[var(--ems-surface)]/70 hover:border-[var(--ems-border-strong)]'
                  "
                  @click="handleApplyScene(sc.id)"
                >
                  <div>
                    <div class="text-[13px] font-medium text-[var(--ems-text-primary)] flex items-center gap-1.5">
                      <span class="w-2 h-2 rounded-full shrink-0" :style="{ backgroundColor: sc.dotColor }" />
                      {{ sc.label }}
                    </div>
                    <div class="text-[11.5px] text-[var(--ems-text-secondary)] mt-0.5">{{ sc.desc }}</div>
                  </div>
                  <span
                    v-if="activeSceneId === sc.id"
                    class="text-[11px] font-medium text-[var(--ems-primary)] shrink-0"
                  >
                    生效中
                  </span>
                </button>
              </div>
            </template>

            <!-- 2. 分区手动控制 -->
            <template v-else-if="controlTab === 'manual'">
              <div class="grid grid-cols-2 gap-2">
                <el-button size="small" @click="handleBatchSwitch(true)">
                  <span class="inline-flex items-center gap-1">
                    <Power :size="12" :stroke-width="1.6" />
                    一键全开
                  </span>
                </el-button>
                <el-button size="small" type="danger" plain @click="handleBatchSwitch(false)">
                  一键全关
                </el-button>
              </div>

              <div class="space-y-2.5">
                <div
                  v-for="item in zoneCircuitCards"
                  :key="item.zone.id"
                  class="rounded-[7px] border p-2.5 transition-colors cursor-pointer"
                  :class="
                    selectedZoneId === item.zone.id
                      ? 'border-[var(--ems-primary)] bg-[var(--ems-primary-soft)]/60'
                      : 'border-[var(--ems-border)] bg-[var(--ems-surface)]/75 hover:border-[var(--ems-border-strong)]'
                  "
                  @click="handleSelectZone(item.zone.id)"
                >
                  <div class="flex items-center justify-between gap-2">
                    <div class="min-w-0">
                      <div class="text-[12.5px] font-medium text-[var(--ems-text-primary)] truncate">
                        {{ item.zone.name }}
                      </div>
                      <div class="text-[11px] text-[var(--ems-text-muted)] tnum mt-0.5">
                        {{ item.onCount }}/{{ item.totalCount }} 盏 ·
                        {{ item.circuit ? `${item.circuit.currentKw.toFixed(2)} kW` : '0 kW' }}
                      </div>
                    </div>
                    <div v-if="item.circuit" @click.stop>
                      <el-switch
                        size="small"
                        :model-value="item.circuit.isOn"
                        @change="(val: string | number | boolean) => handleCircuitSwitch(item.circuit!, Boolean(val))"
                      />
                    </div>
                  </div>

                  <div v-if="item.circuit" class="mt-2 flex items-center gap-2" @click.stop>
                    <span class="text-[11px] text-[var(--ems-text-secondary)] shrink-0">亮度</span>
                    <el-slider
                      size="small"
                      :model-value="item.circuit.brightness"
                      :step="10"
                      :show-tooltip="false"
                      class="flex-1"
                      @input="(val: number | number[]) => previewCircuitBrightness(item.circuit!, Number(val))"
                      @change="(val: number | number[]) => handleCircuitBrightness(item.circuit!, Number(val))"
                    />
                    <span class="text-[11px] font-medium text-[var(--ems-text-primary)] tnum w-8 text-right">
                      {{ item.circuit.brightness }}%
                    </span>
                  </div>
                </div>
              </div>
            </template>

            <!-- 3. 定时策略 -->
            <template v-else>
              <div class="flex items-center justify-between">
                <span class="text-[12px] text-[var(--ems-text-secondary)]">自动执行策略</span>
                <el-button size="small" type="primary" @click="scheduleModalOpen = true">
                  <span class="inline-flex items-center gap-1">
                    <Plus :size="12" :stroke-width="1.8" />
                    新增策略
                  </span>
                </el-button>
              </div>

              <div class="space-y-2">
                <div
                  v-for="sch in schedules"
                  :key="sch.id"
                  class="rounded-[7px] border border-[var(--ems-border)] bg-[var(--ems-surface)]/75 p-2.5 space-y-1.5"
                >
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-[14px] font-semibold text-[var(--ems-primary)] tnum">
                      {{ sch.time }}
                    </span>
                    <div class="flex items-center gap-2">
                      <button
                        type="button"
                        class="px-2 py-0.5 rounded-[4px] border border-[var(--ems-border)] text-[11px] text-[var(--ems-text-secondary)] hover:text-[var(--ems-primary)] hover:border-[var(--ems-primary)] transition-colors"
                        @click="runScheduleNow(sch)"
                      >
                        试运行
                      </button>
                      <el-switch v-model="sch.enabled" size="small" />
                    </div>
                  </div>
                  <div class="flex items-center justify-between text-[12px]">
                    <span class="text-[var(--ems-text-primary)] font-medium">{{ sch.actionLabel }}</span>
                    <span class="text-[11px] text-[var(--ems-text-muted)]">{{ sch.zoneLabel }}</span>
                  </div>
                </div>
              </div>
            </template>
          </div>
        </div>

        <!-- 折叠/展开手柄 -->
        <button
          type="button"
          class="self-start mt-2 ml-1.5 w-6 h-8 rounded-[6px] border border-[var(--ems-border)] bg-[var(--ems-surface)]/90 backdrop-blur-sm text-[var(--ems-text-secondary)] hover:text-[var(--ems-primary)] flex items-center justify-center shadow-sm"
          :title="leftDockCollapsed ? '展开控制面板' : '收起控制面板'"
          @click="leftDockCollapsed = !leftDockCollapsed"
        >
          <ChevronRight v-if="leftDockCollapsed" :size="14" :stroke-width="1.6" />
          <ChevronLeft v-else :size="14" :stroke-width="1.6" />
        </button>
      </aside>

      <!-- 模型上就近弹出的单灯控制气泡 Popover -->
      <div
        v-if="selectedLamp"
        class="lamp-popover-card absolute z-30 w-[276px] rounded-[10px] backdrop-blur-md p-3.5 space-y-3"
        :class="{ 'is-dark': appStore.isDark }"
        :style="popoverStyle"
      >
        <div class="flex items-start justify-between gap-2">
          <div class="min-w-0">
            <div class="flex items-center gap-2">
              <span class="text-[14.5px] font-semibold text-[var(--ems-text-primary)] tnum">
                {{ selectedLamp.code }}
              </span>
              <StatusBadge
                :type="isLampFault(selectedLamp) ? 'danger' : selectedLamp.isOn ? 'success' : 'default'"
                :text="getLampStatusText(selectedLamp)"
                dot
              />
            </div>
            <div class="text-[11.5px] text-[var(--ems-text-secondary)] truncate mt-0.5">
              {{ selectedLamp.zoneName }} · {{ selectedLamp.fixtureType }} · {{ selectedLamp.protocol }}
            </div>
          </div>

          <div class="flex items-center gap-1 shrink-0">
            <button
              type="button"
              class="p-1 rounded-[5px] text-[var(--ems-text-secondary)] hover:bg-[var(--ems-surface-muted)] hover:text-[var(--ems-primary)]"
              title="定位闪烁"
              @click="triggerIdentifyLamp(selectedLamp.id)"
            >
              <Crosshair :size="14" :stroke-width="1.6" />
            </button>
            <button
              type="button"
              class="p-1 rounded-[5px] text-[var(--ems-text-muted)] hover:bg-[var(--ems-surface-muted)] hover:text-[var(--ems-text-primary)]"
              title="关闭 (Esc)"
              @click="handleClearSelection"
            >
              <X :size="14" :stroke-width="1.6" />
            </button>
          </div>
        </div>

        <div
          v-if="isLampFault(selectedLamp)"
          class="fault-alert-box rounded-[6px] px-2.5 py-1.5 text-[11.5px] flex items-start gap-1.5"
          :class="{ 'is-dark': appStore.isDark }"
        >
          <AlertTriangle :size="14" :stroke-width="1.6" class="shrink-0 mt-0.5" />
          <span>{{ selectedLamp.faultMessage || '设备通信离线，请检查网关供电' }}</span>
        </div>

        <div
          class="grid grid-cols-3 gap-2 rounded-[6px] bg-[var(--ems-surface-subtle)] border border-[var(--ems-border-subtle)] px-2.5 py-2 text-center"
        >
          <div>
            <div class="text-[10.5px] text-[var(--ems-text-muted)]">实时功率</div>
            <div class="text-[12.5px] font-semibold text-[var(--ems-text-primary)] tnum mt-0.5">
              {{ selectedLamp.currentW }} W
            </div>
          </div>
          <div>
            <div class="text-[10.5px] text-[var(--ems-text-muted)]">照度</div>
            <div class="text-[12.5px] font-semibold text-[var(--ems-text-primary)] tnum mt-0.5">
              {{ selectedLamp.illuminanceLux }} lx
            </div>
          </div>
          <div>
            <div class="text-[10.5px] text-[var(--ems-text-muted)]">寿命健康</div>
            <div class="text-[12.5px] font-semibold text-[var(--ems-text-primary)] tnum mt-0.5">
              {{ getLifespanHealth(selectedLamp) }}%
            </div>
          </div>
        </div>

        <div class="flex items-center justify-between">
          <span class="text-[12.5px] font-medium text-[var(--ems-text-primary)]">电源开关</span>
          <el-switch
            :model-value="selectedLamp.isOn"
            :disabled="isLampFault(selectedLamp)"
            @change="(val: string | number | boolean) => handleLampSwitch(selectedLamp!, Boolean(val))"
          />
        </div>

        <div>
          <div class="flex items-center justify-between text-[12px]">
            <span class="font-medium text-[var(--ems-text-primary)]">调光亮度</span>
            <span class="text-[var(--ems-text-secondary)] tnum">{{ selectedLamp.brightness }}%</span>
          </div>
          <el-slider
            size="small"
            :model-value="selectedLamp.brightness"
            :step="5"
            :disabled="isLampFault(selectedLamp)"
            :show-tooltip="false"
            class="mt-0.5"
            @input="(val: number | number[]) => previewLampBrightness(selectedLamp!, Number(val))"
            @change="(val: number | number[]) => handleLampBrightness(selectedLamp!, Number(val))"
          />
        </div>

        <div>
          <div class="flex items-center justify-between text-[12px] mb-1.5">
            <span class="font-medium text-[var(--ems-text-primary)]">色温调节</span>
            <span class="text-[var(--ems-text-secondary)] tnum">{{ selectedLamp.colorTempK }}K</span>
          </div>
          <div class="grid grid-cols-4 gap-1.5">
            <button
              v-for="ct in [3000, 4000, 5000, 6000]"
              :key="ct"
              type="button"
              :disabled="isLampFault(selectedLamp)"
              class="h-[26px] rounded-[5px] border text-[11.5px] tnum transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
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
      </div>
    </div>

    <!-- 新增定时策略弹窗 -->
    <el-dialog v-model="scheduleModalOpen" title="新增定时策略" width="380px" destroy-on-close>
      <div class="space-y-3">
        <div>
          <div class="text-[12px] text-[var(--ems-text-secondary)] mb-1">执行时间</div>
          <el-time-picker
            v-model="newSchedule.time"
            format="HH:mm"
            value-format="HH:mm"
            placeholder="选择时间"
            class="!w-full"
          />
        </div>
        <div>
          <div class="text-[12px] text-[var(--ems-text-secondary)] mb-1">执行场景</div>
          <el-select v-model="newSchedule.sceneId" class="!w-full">
            <el-option
              v-for="sc in scenePresets"
              :key="sc.id"
              :label="sc.label"
              :value="sc.id"
            />
          </el-select>
        </div>
        <div>
          <div class="text-[12px] text-[var(--ems-text-secondary)] mb-1">适用范围</div>
          <el-select v-model="newSchedule.zoneLabel" class="!w-full">
            <el-option label="全厂区照明" value="全厂区照明" />
            <el-option v-for="z in zones" :key="z.id" :label="z.name" :value="z.name" />
          </el-select>
        </div>
      </div>
      <template #footer>
        <el-button @click="scheduleModalOpen = false">取消</el-button>
        <el-button type="primary" @click="saveNewSchedule">添加策略</el-button>
      </template>
    </el-dialog>

    <!-- 控制审计日志抽屉（三段式极简列表，支持类型筛选与搜索） -->
    <Drawer v-model="logDrawerVisible" title="照明控制操作日志" size="520px" :show-footer="true">
      <div class="space-y-3">
        <!-- 顶部筛选栏：类型分段 + 搜索框 -->
        <div class="space-y-2.5 pb-3 border-b border-[var(--ems-border)]">
          <div class="flex flex-wrap items-center gap-1.5">
            <button
              v-for="tab in logTypeOptions"
              :key="tab.value"
              type="button"
              class="h-7 px-2.5 rounded-[6px] text-[12px] font-medium border transition-colors tnum"
              :class="
                logTypeFilter === tab.value
                  ? 'border-[var(--ems-primary-border)] bg-[var(--ems-primary-soft)] text-[var(--ems-primary)]'
                  : 'border-[var(--ems-border)] bg-[var(--ems-surface)] text-[var(--ems-text-secondary)] hover:text-[var(--ems-text-primary)]'
              "
              @click="logTypeFilter = tab.value"
            >
              {{ tab.label }}
              <span class="ml-1 opacity-75">{{ getLogTypeCount(tab.value) }}</span>
            </button>
          </div>

          <el-input
            v-model="logKeyword"
            placeholder="搜索目标名称、操作内容或操作人"
            clearable
            size="default"
            class="!w-full"
          >
            <template #prefix>
              <Search :size="14" :stroke-width="1.5" class="text-[var(--ems-text-muted)]" />
            </template>
          </el-input>
        </div>

        <!-- 扁平分割线日志列表（去套娃卡片） -->
        <div v-if="filteredLogs.length" class="divide-y divide-[var(--ems-border)] -mx-2">
          <div
            v-for="log in filteredLogs"
            :key="log.id"
            class="px-2 py-3 hover:bg-[var(--ems-surface-subtle)] transition-colors rounded-[6px]"
          >
            <div class="flex items-center justify-between gap-3">
              <div class="flex items-center gap-2 min-w-0">
                <span
                  class="px-1.5 py-0.5 rounded-[4px] border border-[var(--ems-border)] bg-[var(--ems-surface-muted)] text-[11px] font-medium text-[var(--ems-text-secondary)] shrink-0"
                >
                  {{ LOG_TYPE_LABEL[log.targetType] }}
                </span>
                <span class="text-[13.5px] font-medium text-[var(--ems-text-primary)] truncate">
                  {{ log.targetName }}
                </span>
              </div>
              <span class="text-[12px] text-[var(--ems-text-muted)] tnum whitespace-nowrap shrink-0">
                {{ log.operatedAt }}
              </span>
            </div>

            <div class="mt-1.5 flex items-center justify-between gap-3 text-[12.5px]">
              <span class="text-[var(--ems-text-secondary)] truncate">{{ log.action }}</span>
              <span class="flex items-center gap-2 text-[12px] text-[var(--ems-text-muted)] shrink-0">
                <span>{{ log.operator }}</span>
                <StatusBadge
                  v-if="log.result === 'failed'"
                  type="danger"
                  dot
                  text="失败"
                />
              </span>
            </div>
          </div>
        </div>

        <!-- 空状态 -->
        <div v-else class="py-12 text-center">
          <div class="text-[13px] text-[var(--ems-text-muted)]">
            {{ logs.length ? '未找到匹配的控制日志' : '暂无控制日志' }}
          </div>
          <el-button
            v-if="logs.length && (logTypeFilter !== 'all' || logKeyword)"
            link
            type="primary"
            class="mt-2"
            @click="resetLogFilters"
          >
            重置筛选
          </el-button>
        </div>
      </div>

      <template #footer>
        <div class="flex items-center justify-between gap-4 w-full">
          <span class="flex-1 min-w-0 truncate text-[12px] text-[var(--ems-text-secondary)] tnum">
            <template v-if="logTypeFilter !== 'all' || logKeyword">
              筛选 {{ filteredLogs.length }} / {{ logs.length }} 条
            </template>
            <template v-else>
              共 {{ logs.length }} 条记录
            </template>
          </span>
          <div class="flex items-center gap-2 shrink-0">
            <el-button :disabled="!logs.length" @click="handleClearLogs">清空日志</el-button>
            <el-button type="primary" @click="logDrawerVisible = false">关闭</el-button>
          </div>
        </div>
      </template>
    </Drawer>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Clock,
  Crosshair,
  FileText,
  Layers,
  Plus,
  Power,
  Search,
  Sparkles,
  X
} from 'lucide-vue-next'
import {
  applyLightingSceneApi,
  batchSwitchLightingApi,
  clearLightingControlLogsApi,
  getFactoryZonesApi,
  getLightingCircuitsApi,
  getLightingControlLogsApi,
  getLightingLampsApi,
  updateLightingCircuitApi,
  updateLightingLampApi
} from '@/api/energy'
import { useAppStore } from '@/stores/app'
import { usePortalStore } from '@/stores/portal'
import Drawer from '@/components/Drawer.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import FactoryLightingModel from './components/FactoryLightingModel.vue'
import type {
  FactoryZoneBlock,
  LightingCircuit,
  LightingControlLog,
  LightingLamp,
  LightingSceneId
} from '@/types/energy'

const appStore = useAppStore()
const portalStore = usePortalStore()

const activeFactoryId = ref<string>(
  portalStore.selectedFactoryId !== 'ALL'
    ? portalStore.selectedFactoryId
    : portalStore.factories[0]?.id ?? 'ent-fac-1'
)

const canvasStageRef = ref<HTMLElement | null>(null)
const zones = ref<FactoryZoneBlock[]>([])
const circuits = ref<LightingCircuit[]>([])
const factoryLamps = ref<LightingLamp[]>([])
const logs = ref<LightingControlLog[]>([])

const selectedZoneId = ref<string | null>(null)
const selectedLampId = ref<string | null>(null)
const identifyingLampId = ref<string | null>(null)
const lampAnchor = ref<{ x: number; y: number } | null>(null)
let identifyTimer: number | null = null

const controlTab = ref<'scene' | 'manual' | 'schedule'>('scene')
const activeSceneId = ref<LightingSceneId | null>('production')
const leftDockCollapsed = ref(false)
const logDrawerVisible = ref(false)
const logTypeFilter = ref<'all' | LightingControlLog['targetType']>('all')
const logKeyword = ref('')

const LOG_TYPE_LABEL: Record<LightingControlLog['targetType'], string> = {
  scene: '场景',
  circuit: '回路',
  lamp: '单灯'
}

const logTypeOptions: { value: 'all' | LightingControlLog['targetType']; label: string }[] = [
  { value: 'all', label: '全部' },
  { value: 'scene', label: '场景下发' },
  { value: 'circuit', label: '回路控制' },
  { value: 'lamp', label: '单灯控制' }
]

const filteredLogs = computed(() => {
  const kw = logKeyword.value.trim().toLowerCase()
  return logs.value.filter((item) => {
    if (logTypeFilter.value !== 'all' && item.targetType !== logTypeFilter.value) return false
    if (!kw) return true
    return (
      item.targetName.toLowerCase().includes(kw) ||
      item.action.toLowerCase().includes(kw) ||
      item.operator.toLowerCase().includes(kw)
    )
  })
})

function getLogTypeCount(type: 'all' | LightingControlLog['targetType']) {
  if (type === 'all') return logs.value.length
  return logs.value.filter((item) => item.targetType === type).length
}

function resetLogFilters() {
  logTypeFilter.value = 'all'
  logKeyword.value = ''
}

async function handleClearLogs() {
  try {
    await ElMessageBox.confirm(
      `确认清空「${activeFactoryName.value}」的全部照明控制操作日志？此操作不可撤销。`,
      '清空操作日志',
      { type: 'warning', confirmButtonText: '确认清空', cancelButtonText: '取消' }
    )
    await clearLightingControlLogsApi(activeFactoryId.value)
    logs.value = []
    resetLogFilters()
    ElMessage.success('已清空当前厂区控制日志')
  } catch {
    // cancelled
  }
}

const controlTabs = [
  { key: 'scene' as const, label: '场景', icon: Sparkles },
  { key: 'manual' as const, label: '分区', icon: Layers },
  { key: 'schedule' as const, label: '定时', icon: Clock }
]

const scenePresets: {
  id: LightingSceneId
  label: string
  desc: string
  dotColor: string
}[] = [
  { id: 'production', label: '生产全开 (100%)', desc: '全厂车间高照度冷白照明', dotColor: '#0284C7' },
  { id: 'patrol', label: '巡检节能 (40%)', desc: '保留主通道及重点点位低亮', dotColor: '#059669' },
  { id: 'break', label: '午休交接 (25%)', desc: '降低产线照度，保留值守照明', dotColor: '#D97706' },
  { id: 'night', label: '夜间安防', desc: '仅保留通道与厂区外围照明', dotColor: '#6366F1' },
  { id: 'all_off', label: '全厂关闭 (0%)', desc: '切断全厂所有在线照明回路', dotColor: '#DC2626' }
]

interface ScheduleRule {
  id: number
  time: string
  sceneId: LightingSceneId
  actionLabel: string
  zoneLabel: string
  enabled: boolean
}

const schedules = ref<ScheduleRule[]>([
  { id: 1, time: '08:00', sceneId: 'production', actionLabel: '生产全开 (100%)', zoneLabel: '全厂区照明', enabled: true },
  { id: 2, time: '12:00', sceneId: 'break', actionLabel: '午休交接 (25%)', zoneLabel: '全厂区照明', enabled: true },
  { id: 3, time: '18:30', sceneId: 'patrol', actionLabel: '巡检节能 (40%)', zoneLabel: '全厂区照明', enabled: true },
  { id: 4, time: '22:00', sceneId: 'night', actionLabel: '夜间安防', zoneLabel: '全厂区照明', enabled: false }
])

const scheduleModalOpen = ref(false)
const newSchedule = reactive<{ time: string; sceneId: LightingSceneId; zoneLabel: string }>({
  time: '20:00',
  sceneId: 'patrol',
  zoneLabel: '全厂区照明'
})

const activeFactoryName = computed(
  () => portalStore.factories.find((f) => f.id === activeFactoryId.value)?.name ?? '工厂模型'
)

const activeControlModeLabel = computed(() => {
  if (controlTab.value === 'manual') return '手动分区控制'
  if (controlTab.value === 'schedule') return '定时策略模式'
  return '场景联动模式'
})

const activeSceneName = computed(
  () => scenePresets.find((s) => s.id === activeSceneId.value)?.label ?? '自定义调光'
)

const selectedLamp = computed(
  () => factoryLamps.value.find((l) => l.id === selectedLampId.value) ?? null
)

const zoneCircuitCards = computed(() =>
  zones.value.map((zone) => {
    const zLamps = factoryLamps.value.filter((l) => l.zoneId === zone.id)
    const circuit = circuits.value.find((c) => c.id === zone.circuitId) ?? null
    return {
      zone,
      circuit,
      onCount: zLamps.filter((l) => l.isOn).length,
      totalCount: zLamps.length
    }
  })
)

const onlineLampCount = computed(() => factoryLamps.value.filter((l) => l.online).length)
const activeLampCount = computed(() => factoryLamps.value.filter((l) => l.isOn).length)
const faultLamps = computed(() => factoryLamps.value.filter((l) => isLampFault(l)))
const totalCurrentKw = computed(() => circuits.value.reduce((s, c) => s + c.currentKw, 0))
const totalRatedKw = computed(() => circuits.value.reduce((s, c) => s + c.ratedKw, 0))

const popoverStyle = computed(() => {
  const stageW = canvasStageRef.value?.clientWidth ?? 1100
  const stageH = canvasStageRef.value?.clientHeight ?? 600
  const popW = 276
  const popH = 325
  const anchor = lampAnchor.value ?? { x: stageW * 0.62, y: stageH * 0.45 }

  let left = anchor.x + 24
  let top = anchor.y - popH * 0.55

  if (left + popW > stageW - 14) left = anchor.x - popW - 24
  if (left < 316 && !leftDockCollapsed.value) left = Math.min(stageW - popW - 14, anchor.x + 24)
  if (top < 54) top = 54
  if (top + popH > stageH - 46) top = Math.max(54, stageH - popH - 46)

  return {
    left: `${Math.round(left)}px`,
    top: `${Math.round(top)}px`
  }
})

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

function inferActiveScene(lamps: LightingLamp[]): LightingSceneId | null {
  const controllable = lamps.filter((l) => !isLampFault(l))
  if (!controllable.length) return null
  if (controllable.every((l) => !l.isOn || l.brightness === 0)) return 'all_off'
  if (controllable.every((l) => l.isOn && l.brightness === 100)) return 'production'
  if (controllable.every((l) => l.isOn && l.brightness === 40)) return 'patrol'
  if (controllable.every((l) => l.isOn && l.brightness === 25)) return 'break'
  return null
}

async function fetchAllData(syncSceneBadge = false) {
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

  if (syncSceneBadge) {
    activeSceneId.value = inferActiveScene(lampList)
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
  fetchAllData(true)
}

function handleSelectLamp(lampId: string) {
  selectedLampId.value = lampId
  const lamp = factoryLamps.value.find((l) => l.id === lampId)
  if (lamp) selectedZoneId.value = lamp.zoneId
}

function handleSelectZone(zoneId: string) {
  selectedZoneId.value = zoneId
  selectedLampId.value = null
  controlTab.value = 'manual'
}

function handleClearSelection() {
  selectedLampId.value = null
  lampAnchor.value = null
}

function handleLampAnchor(pos: { x: number; y: number } | null) {
  lampAnchor.value = pos
}

function triggerIdentifyLamp(lampId: string) {
  identifyingLampId.value = lampId
  ElMessage.info('已下发定位闪烁指令，持续 3 秒')
  if (identifyTimer) window.clearTimeout(identifyTimer)
  identifyTimer = window.setTimeout(() => {
    identifyingLampId.value = null
  }, 3000)
}

function locateFirstFaultLamp() {
  if (!faultLamps.value.length) return
  const target = faultLamps.value[0]
  handleSelectLamp(target.id)
  triggerIdentifyLamp(target.id)
}

async function handleLampSwitch(lamp: LightingLamp, isOn: boolean) {
  try {
    activeSceneId.value = null
    await updateLightingLampApi(lamp.id, { isOn })
    ElMessage.success(`${lamp.code} 已${isOn ? '开启' : '关闭'}`)
    await fetchAllData()
  } catch (err) {
    ElMessage.error((err as Error).message)
  }
}

function previewLampBrightness(lamp: LightingLamp, brightness: number) {
  lamp.brightness = brightness
  lamp.isOn = brightness > 0
}

function previewCircuitBrightness(circuit: LightingCircuit, brightness: number) {
  circuit.brightness = brightness
  circuit.isOn = brightness > 0
  for (const l of factoryLamps.value) {
    if (l.circuitId === circuit.id && !isLampFault(l)) {
      l.brightness = brightness
      l.isOn = brightness > 0
    }
  }
}

async function handleLampBrightness(lamp: LightingLamp, brightness: number) {
  try {
    activeSceneId.value = null
    await updateLightingLampApi(lamp.id, { brightness })
    ElMessage.success(`${lamp.code} 亮度已调整至 ${brightness}%`)
    await fetchAllData()
  } catch (err) {
    ElMessage.error((err as Error).message)
  }
}

async function handleLampColorTemp(lamp: LightingLamp, colorTempK: number) {
  try {
    activeSceneId.value = null
    await updateLightingLampApi(lamp.id, { colorTempK })
    ElMessage.success(`${lamp.code} 色温已切换至 ${colorTempK}K`)
    await fetchAllData()
  } catch (err) {
    ElMessage.error((err as Error).message)
  }
}

async function handleCircuitSwitch(row: LightingCircuit, isOn: boolean) {
  activeSceneId.value = null
  controlTab.value = 'manual'
  await updateLightingCircuitApi(row.id, { isOn })
  ElMessage.success(`${row.circuitName} 已${isOn ? '开启' : '关闭'}`)
  await fetchAllData()
}

async function handleCircuitBrightness(row: LightingCircuit, brightness: number) {
  activeSceneId.value = null
  controlTab.value = 'manual'
  await updateLightingCircuitApi(row.id, { brightness })
  ElMessage.success(`${row.circuitName} 亮度已调整至 ${brightness}%`)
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
    activeSceneId.value = sceneId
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
    activeSceneId.value = isOn ? 'production' : 'all_off'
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

async function runScheduleNow(sch: ScheduleRule) {
  controlTab.value = 'schedule'
  await handleApplyScene(sch.sceneId)
}

function saveNewSchedule() {
  const sc = scenePresets.find((s) => s.id === newSchedule.sceneId)
  schedules.value.push({
    id: Date.now(),
    time: newSchedule.time || '20:00',
    sceneId: newSchedule.sceneId,
    actionLabel: sc?.label ?? '自定义场景',
    zoneLabel: newSchedule.zoneLabel,
    enabled: true
  })
  schedules.value.sort((a, b) => a.time.localeCompare(b.time))
  scheduleModalOpen.value = false
  ElMessage.success('已添加定时照明策略')
}

function onKeyDown(e: KeyboardEvent) {
  if (e.key === 'Escape') handleClearSelection()
}

watch(
  () => portalStore.selectedFactoryId,
  (val) => {
    if (val !== 'ALL' && val !== activeFactoryId.value) {
      activeFactoryId.value = val
      selectedLampId.value = null
      selectedZoneId.value = null
      fetchAllData(true)
    }
  }
)

onMounted(async () => {
  // 初始化静默同步默认「生产全开 (100%)」场景，避免每次进入页面重复写入操作日志
  await applyLightingSceneApi(activeFactoryId.value, 'production', { silent: true })
  activeSceneId.value = 'production'
  await fetchAllData()
  window.addEventListener('keydown', onKeyDown)
})

onBeforeUnmount(() => {
  if (identifyTimer) window.clearTimeout(identifyTimer)
  window.removeEventListener('keydown', onKeyDown)
})
</script>

<style scoped>
.lamp-popover-card {
  background: rgba(255, 255, 255, 0.96);
  border: 1px solid #e2e8f0;
  box-shadow: 0 12px 32px rgba(15, 23, 42, 0.15);
}

.lamp-popover-card.is-dark {
  background: rgba(17, 24, 39, 0.96);
  border: 1px solid var(--ems-border-strong);
  box-shadow: 0 14px 36px rgba(0, 0, 0, 0.55);
}

.fault-pill-btn {
  border: 1px solid #fecaca;
  background: #fef2f2;
  color: #b91c1c;
}
.fault-pill-btn:hover {
  background: #fee2e2;
}

.fault-pill-btn.is-dark {
  border: 1px solid rgba(239, 68, 68, 0.38);
  background: rgba(127, 29, 29, 0.32);
  color: #fca5a5;
}
.fault-pill-btn.is-dark:hover {
  background: rgba(153, 27, 27, 0.48);
}

.fault-alert-box {
  border: 1px solid #fecaca;
  background: #fef2f2;
  color: #b91c1c;
}

.fault-alert-box.is-dark {
  border: 1px solid rgba(239, 68, 68, 0.35);
  background: rgba(127, 29, 29, 0.3);
  color: #fca5a5;
}
</style>
