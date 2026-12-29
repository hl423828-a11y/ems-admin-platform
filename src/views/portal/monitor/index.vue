<template>
  <div class="space-y-4">
    <!-- 标题行 -->
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-2">
        <h1 class="text-[20px] font-semibold tracking-tight text-[var(--ems-text-primary)]">
          实时监控
        </h1>
        <el-tooltip content="实时监测各厂区进线主变、车间分表有功功率、15分钟需量与功率因数" placement="right">
          <HelpCircle :size="15" :stroke-width="1.5" class="text-[var(--ems-text-muted)] cursor-help" />
        </el-tooltip>
      </div>

      <div class="flex items-center gap-2.5">
        <span class="text-[12px] text-[var(--ems-text-muted)] tnum">
          最近刷新：{{ lastRefreshedAt }}
        </span>
        <el-button @click="handleRefresh">
          <RefreshCw :size="14" :stroke-width="1.6" class="mr-1.5" />
          刷新数据
        </el-button>
      </div>
    </div>

    <!-- 顶部 4 张汇总指标 -->
    <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
      <div class="rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] px-5 py-4">
        <div class="text-[12.5px] font-medium text-[var(--ems-text-secondary)]">表计在线数</div>
        <div class="mt-2 flex items-baseline gap-1.5">
          <span class="text-[24px] font-semibold text-[var(--ems-text-primary)] tnum">
            {{ onlineCount }}
          </span>
          <span class="text-[12.5px] text-[var(--ems-text-muted)] tnum">/ {{ meters.length }} 台</span>
        </div>
      </div>

      <div class="rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] px-5 py-4">
        <div class="text-[12.5px] font-medium text-[var(--ems-text-secondary)]">监测点实时总功率</div>
        <div class="mt-2 flex items-baseline gap-1.5">
          <span class="text-[24px] font-semibold text-[var(--ems-text-primary)] tnum">
            {{ totalPowerKw.toLocaleString() }}
          </span>
          <span class="text-[12.5px] text-[var(--ems-text-muted)]">kW</span>
        </div>
      </div>

      <div class="rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] px-5 py-4">
        <div class="text-[12.5px] font-medium text-[var(--ems-text-secondary)]">最高 15min 需量负载率</div>
        <div class="mt-2 flex items-baseline gap-1.5">
          <span
            class="text-[24px] font-semibold tnum"
            :class="maxDemandRatio >= 90 ? 'text-[#DC2626]' : 'text-[var(--ems-text-primary)]'"
          >
            {{ maxDemandRatio }}
          </span>
          <span class="text-[12.5px] text-[var(--ems-text-muted)]">%</span>
        </div>
      </div>

      <div class="rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] px-5 py-4">
        <div class="text-[12.5px] font-medium text-[var(--ems-text-secondary)]">待处置告警</div>
        <div class="mt-2 flex items-baseline gap-1.5">
          <span class="text-[24px] font-semibold text-[var(--ems-text-primary)] tnum">
            {{ pendingAlertsCount }}
          </span>
          <span class="text-[12.5px] text-[var(--ems-text-muted)]">条</span>
        </div>
      </div>
    </div>

    <!-- 实时表计遥测列表 -->
    <section class="rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] overflow-hidden">
      <div
        class="px-4 py-3 border-b border-[var(--ems-border)] flex flex-wrap items-center justify-between gap-3"
      >
        <div class="flex flex-wrap items-center gap-2.5">
          <el-input
            v-model="keyword"
            placeholder="搜索表计名称、编码或车间"
            clearable
            class="!w-64"
            @input="fetchMeters"
          />
          <el-select v-model="onlineFilter" class="!w-32" @change="fetchMeters">
            <el-option label="全部状态" value="ALL" />
            <el-option label="通讯在线" value="online" />
            <el-option label="通讯离线" value="offline" />
          </el-select>
          <el-button @click="resetFilter">重置</el-button>
        </div>
        <span class="text-[12.5px] text-[var(--ems-text-muted)] tnum">共 {{ meters.length }} 条</span>
      </div>

      <el-table :data="meters" class="w-full" empty-text="未匹配到监测点数据">
        <el-table-column prop="meterName" label="监测点名称" min-width="180" show-overflow-tooltip />
        <el-table-column prop="meterCode" label="表计编码" width="120">
          <template #default="{ row }">
            <span class="font-mono text-[12.5px] text-[var(--ems-text-secondary)] tnum">
              {{ row.meterCode }}
            </span>
          </template>
        </el-table-column>
        <el-table-column prop="workshopName" label="所属车间 / 区域" min-width="140" show-overflow-tooltip />
        <el-table-column prop="voltageLevel" label="电压等级" width="90" />
        <el-table-column prop="powerKw" label="实时功率 (kW)" align="right" width="130">
          <template #default="{ row }">
            <span class="tnum font-medium text-[var(--ems-text-primary)]">
              {{ row.powerKw.toLocaleString() }}
            </span>
          </template>
        </el-table-column>
        <el-table-column prop="demand15mKw" label="15min 需量 (kW)" align="right" width="140">
          <template #default="{ row }">
            <span
              class="tnum"
              :class="
                row.demand15mKw / row.demandLimitKw >= 0.9
                  ? 'text-[#DC2626] font-medium'
                  : 'text-[var(--ems-text-regular)]'
              "
            >
              {{ row.demand15mKw.toLocaleString() }}
            </span>
          </template>
        </el-table-column>
        <el-table-column prop="powerFactor" label="功率因数" align="right" width="100">
          <template #default="{ row }">
            <span
              class="tnum"
              :class="row.powerFactor < 0.9 ? 'text-[#D97706] font-medium' : 'text-[var(--ems-text-regular)]'"
            >
              {{ row.powerFactor.toFixed(2) }}
            </span>
          </template>
        </el-table-column>
        <el-table-column prop="todayKwh" label="今日电量 (kWh)" align="right" width="135">
          <template #default="{ row }">
            <span class="tnum">{{ row.todayKwh.toLocaleString() }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="online" label="通讯状态" width="100">
          <template #default="{ row }">
            <StatusBadge
              :type="row.online ? 'success' : 'danger'"
              :text="row.online ? '在线' : '离线'"
              dot
            />
          </template>
        </el-table-column>
        <el-table-column label="操作" width="88" fixed="right">
          <template #default="{ row }">
            <button
              type="button"
              class="text-[13px] text-[var(--ems-primary)] hover:underline"
              @click="openDetail(row)"
            >
              详情
            </button>
          </template>
        </el-table-column>
      </el-table>
    </section>

    <!-- 告警处置区 -->
    <section class="rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] overflow-hidden">
      <div class="px-5 py-3.5 border-b border-[var(--ems-border)] flex items-center justify-between">
        <h2 class="text-[15px] font-medium text-[var(--ems-text-primary)]">实时告警队列</h2>
        <span class="text-[12px] text-[var(--ems-text-muted)] tnum">共 {{ alerts.length }} 条</span>
      </div>
      <el-table :data="alerts" class="w-full" empty-text="暂无告警">
        <el-table-column prop="occurredAt" label="时间" width="150">
          <template #default="{ row }">
            <span class="tnum text-[var(--ems-text-secondary)]">{{ row.occurredAt }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="deviceName" label="设备 / 监测点" min-width="170" show-overflow-tooltip />
        <el-table-column prop="category" label="类型" width="110" />
        <el-table-column prop="message" label="告警描述" min-width="260" show-overflow-tooltip />
        <el-table-column prop="status" label="状态" width="104">
          <template #default="{ row }">
            <StatusBadge
              :type="row.status === 'pending' ? 'danger' : row.status === 'acknowledged' ? 'warning' : 'success'"
              :text="row.status === 'pending' ? '待处理' : row.status === 'acknowledged' ? '处理中' : '已闭环'"
              dot
            />
          </template>
        </el-table-column>
        <el-table-column label="操作" width="124" fixed="right">
          <template #default="{ row }">
            <div class="flex items-center gap-3">
              <button
                v-if="row.status === 'pending'"
                type="button"
                class="text-[13px] text-[var(--ems-primary)] hover:underline"
                @click="handleAlert(row.id, 'acknowledged')"
              >
                确认
              </button>
              <button
                v-if="row.status !== 'resolved'"
                type="button"
                class="text-[13px] text-[var(--ems-text-secondary)] hover:text-[var(--ems-text-primary)]"
                @click="handleAlert(row.id, 'resolved')"
              >
                闭环
              </button>
              <span v-else class="text-[12.5px] text-[var(--ems-text-muted)]">已闭环</span>
            </div>
          </template>
        </el-table-column>
      </el-table>
    </section>

    <!-- 监测点遥测详情抽屉（三段式布局） -->
    <el-drawer
      v-model="drawerVisible"
      :title="activeMeter?.meterName || '监测点详情'"
      size="460px"
      destroy-on-close
    >
      <div v-if="activeMeter" class="space-y-5">
        <div class="flex items-center justify-between pb-3 border-b border-[var(--ems-border)]">
          <span class="font-mono text-[13px] text-[var(--ems-text-secondary)] tnum">
            {{ activeMeter.meterCode }}
          </span>
          <StatusBadge
            :type="activeMeter.online ? 'success' : 'danger'"
            :text="activeMeter.online ? '通讯在线' : '通讯离线'"
            dot
          />
        </div>

        <dl class="space-y-3 text-[13.5px]">
          <div class="flex items-center">
            <dt class="w-[124px] shrink-0 text-[var(--ems-text-secondary)] whitespace-nowrap">所属厂区</dt>
            <dd class="text-[var(--ems-text-primary)]">{{ activeMeter.factoryName }}</dd>
          </div>
          <div class="flex items-center">
            <dt class="w-[124px] shrink-0 text-[var(--ems-text-secondary)] whitespace-nowrap">安装位置</dt>
            <dd class="text-[var(--ems-text-primary)]">{{ activeMeter.workshopName }}</dd>
          </div>
          <div class="flex items-center">
            <dt class="w-[124px] shrink-0 text-[var(--ems-text-secondary)] whitespace-nowrap">电压等级</dt>
            <dd class="text-[var(--ems-text-primary)] tnum">{{ activeMeter.voltageLevel }}</dd>
          </div>
          <div class="flex items-center">
            <dt class="w-[124px] shrink-0 text-[var(--ems-text-secondary)] whitespace-nowrap">当前有功功率</dt>
            <dd class="text-[var(--ems-text-primary)] font-medium tnum">
              {{ activeMeter.powerKw.toLocaleString() }} kW
            </dd>
          </div>
          <div class="flex items-center">
            <dt class="w-[124px] shrink-0 text-[var(--ems-text-secondary)] whitespace-nowrap">15min 需量 / 上限</dt>
            <dd class="text-[var(--ems-text-primary)] tnum">
              {{ activeMeter.demand15mKw.toLocaleString() }} / {{ activeMeter.demandLimitKw.toLocaleString() }} kW
            </dd>
          </div>
          <div class="flex items-center">
            <dt class="w-[124px] shrink-0 text-[var(--ems-text-secondary)] whitespace-nowrap">当前负载率</dt>
            <dd class="text-[var(--ems-text-primary)] tnum">{{ activeMeter.loadRate }}%</dd>
          </div>
          <div class="flex items-center">
            <dt class="w-[124px] shrink-0 text-[var(--ems-text-secondary)] whitespace-nowrap">功率因数</dt>
            <dd class="text-[var(--ems-text-primary)] tnum">{{ activeMeter.powerFactor.toFixed(2) }}</dd>
          </div>
          <div class="flex items-center">
            <dt class="w-[124px] shrink-0 text-[var(--ems-text-secondary)] whitespace-nowrap">今日累计电量</dt>
            <dd class="text-[var(--ems-text-primary)] tnum">
              {{ activeMeter.todayKwh.toLocaleString() }} kWh
            </dd>
          </div>
          <div class="flex items-center">
            <dt class="w-[124px] shrink-0 text-[var(--ems-text-secondary)] whitespace-nowrap">最近采集时间</dt>
            <dd class="text-[var(--ems-text-secondary)] tnum">{{ activeMeter.updatedAt }}</dd>
          </div>
        </dl>
      </div>

      <template #footer>
        <div class="flex justify-end">
          <el-button @click="drawerVisible = false">关闭</el-button>
        </div>
      </template>
    </el-drawer>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { HelpCircle, RefreshCw } from 'lucide-vue-next'
import { getAlertsApi, getRealtimeMetersApi, updateAlertStatusApi } from '@/api/energy'
import { usePortalStore } from '@/stores/portal'
import StatusBadge from '@/components/StatusBadge.vue'
import type { EnergyAlertItem, RealtimeMeterPoint } from '@/types/energy'

const portalStore = usePortalStore()

const meters = ref<RealtimeMeterPoint[]>([])
const alerts = ref<EnergyAlertItem[]>([])
const keyword = ref('')
const onlineFilter = ref('ALL')
const lastRefreshedAt = ref('2026-12-29 21:20')

const drawerVisible = ref(false)
const activeMeter = ref<RealtimeMeterPoint | null>(null)

const onlineCount = computed(() => meters.value.filter((m) => m.online).length)
const totalPowerKw = computed(() => meters.value.reduce((sum, m) => sum + m.powerKw, 0))
const maxDemandRatio = computed(() => {
  if (!meters.value.length) return 0
  const max = Math.max(
    ...meters.value.map((m) => (m.demandLimitKw ? (m.demand15mKw / m.demandLimitKw) * 100 : 0))
  )
  return Number(max.toFixed(1))
})
const pendingAlertsCount = computed(() => alerts.value.filter((a) => a.status === 'pending').length)

function formatNow() {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}

async function fetchMeters() {
  meters.value = await getRealtimeMetersApi({
    factoryId: portalStore.selectedFactoryId,
    keyword: keyword.value,
    online: onlineFilter.value === 'ALL' ? undefined : onlineFilter.value
  })
}

async function fetchAlerts() {
  alerts.value = await getAlertsApi(portalStore.selectedFactoryId)
}

async function handleRefresh() {
  await Promise.all([fetchMeters(), fetchAlerts()])
  lastRefreshedAt.value = formatNow()
  ElMessage.success('实时遥测数据已刷新')
}

function resetFilter() {
  keyword.value = ''
  onlineFilter.value = 'ALL'
  fetchMeters()
}

function openDetail(row: RealtimeMeterPoint) {
  activeMeter.value = row
  drawerVisible.value = true
}

async function handleAlert(id: string, status: EnergyAlertItem['status']) {
  await updateAlertStatusApi(id, status)
  ElMessage.success(status === 'acknowledged' ? '已确认告警' : '告警已闭环')
  await fetchAlerts()
}

watch(() => portalStore.selectedFactoryId, () => {
  fetchMeters()
  fetchAlerts()
})

onMounted(() => {
  fetchMeters()
  fetchAlerts()
})
</script>
