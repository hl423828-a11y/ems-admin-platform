<template>
  <div class="space-y-4">
    <!-- 顶部标题行 -->
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-2">
        <h1 class="text-[20px] font-semibold tracking-tight text-[var(--ems-text-primary)]">
          人工抄表
        </h1>
        <el-tooltip
          content="针对无远传表计及断网表计进行现场抄表与示数补录（系统自动校验不小于上期底数并按倍率计算增量）"
          placement="right"
        >
          <HelpCircle
            :size="15"
            :stroke-width="1.5"
            class="text-[var(--ems-text-muted)] cursor-help"
          />
        </el-tooltip>
      </div>

      <div class="flex items-center gap-2">
        <span class="text-[12px] text-[var(--ems-text-muted)] tnum">
          人工抄表表计 {{ manualMetersCount }} 块 · 累计录入 {{ filteredReadings.length }} 条
        </span>
        <el-button type="primary" @click="openManualDrawer">
          手工抄表录入
        </el-button>
      </div>
    </div>

    <!-- 待抄表 / 逾期提醒条 -->
    <div
      v-if="overdueManualMeters.length > 0"
      class="rounded-[8px] border border-[#FDE68A] bg-[#FFFBEB] dark:bg-[var(--ems-surface)] dark:border-[var(--ems-border)] px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[12.5px]"
    >
      <div class="flex flex-wrap items-center gap-2 text-[#B45309]">
        <span class="font-medium">待抄表提醒：</span>
        <span>有 {{ overdueManualMeters.length }} 块人工抄表表计已超周期未录入示数</span>
        <button
          v-for="item in overdueManualMeters"
          :key="item.id"
          type="button"
          class="px-2 py-0.5 rounded-[4px] border border-[#FCD34D] bg-white/80 dark:bg-[var(--ems-surface-muted)] text-[12px] font-medium hover:border-[#D97706] transition-colors tnum"
          @click="openManualDrawerForMeter(item.id)"
        >
          {{ item.code }} · {{ item.name }}（{{ MANUAL_READ_CYCLE_MAP[item.manualReadCycle || 'monthly'].label }}）
        </button>
      </div>
    </div>

    <!-- 抄表补录流水表 -->
    <DataTable
      :data="filteredReadings"
      :loading="loadingReadings"
      :show-pagination="true"
      :page-size="12"
      max-height="calc(100vh - 260px)"
      total-unit="条抄表记录"
      empty-text="暂无手工抄表记录，点击右上角「手工抄表录入」添加"
    >
      <template #toolbar>
        <FilterBar
          :bordered="false"
          :loading="loadingReadings"
          @search="loadReadings"
          @reset="resetFilter"
        >
          <el-input
            v-model="keyword"
            placeholder="搜索表计名称或编号"
            clearable
            class="!w-64"
          >
            <template #prefix>
              <Search :size="14" :stroke-width="1.5" class="text-[var(--ems-text-muted)]" />
            </template>
          </el-input>

          <template #extra>
            <span>共 {{ filteredReadings.length }} 条</span>
          </template>
        </FilterBar>
      </template>

      <el-table-column prop="readingAt" label="抄表时间" width="146" align="left">
        <template #default="{ row }">
          <span class="text-[13px] text-[var(--ems-text-secondary)] tnum">{{ row.readingAt }}</span>
        </template>
      </el-table-column>

      <el-table-column prop="meterName" label="表计名称" min-width="170" show-overflow-tooltip>
        <template #default="{ row }">
          <span class="text-[14px] font-medium text-[var(--ems-text-primary)]">{{ row.meterName }}</span>
        </template>
      </el-table-column>

      <el-table-column prop="meterCode" label="表计编号" width="124">
        <template #default="{ row }">
          <span class="font-mono text-[13px] text-[var(--ems-text-secondary)] tnum">{{ row.meterCode }}</span>
        </template>
      </el-table-column>

      <el-table-column label="介质" width="74">
        <template #default="{ row }">
          <span class="text-[13.5px] text-[var(--ems-text-regular)]">
            {{ ANALYSIS_MEDIUM_MAP[row.medium as AnalysisMedium].label }}
          </span>
        </template>
      </el-table-column>

      <el-table-column label="上期底数" width="116" align="right" class-name="ems-col-num">
        <template #default="{ row }">
          <span class="text-[13px] text-[var(--ems-text-secondary)] tnum">
            {{ row.prevReading.toLocaleString() }}
          </span>
        </template>
      </el-table-column>

      <el-table-column label="本次示数" width="116" align="right" class-name="ems-col-num">
        <template #default="{ row }">
          <span class="text-[13.5px] font-medium text-[var(--ems-text-primary)] tnum">
            {{ row.currentReading.toLocaleString() }}
          </span>
        </template>
      </el-table-column>

      <el-table-column label="倍率" width="72" align="right" class-name="ems-col-num">
        <template #default="{ row }">
          <span class="text-[13px] text-[var(--ems-text-secondary)] tnum">{{ row.ratio }}</span>
        </template>
      </el-table-column>

      <el-table-column label="本次增量" width="132" align="right" class-name="ems-col-num">
        <template #default="{ row }">
          <span class="text-[13.5px] font-semibold text-[#059669] tnum">
            +{{ row.deltaUsage.toLocaleString() }}
          </span>
          <span class="ml-1 text-[11.5px] text-[var(--ems-text-muted)]">
            {{ ANALYSIS_MEDIUM_MAP[row.medium as AnalysisMedium].unit }}
          </span>
        </template>
      </el-table-column>

      <el-table-column prop="operator" label="录入人" width="88" show-overflow-tooltip />
      <el-table-column prop="remark" label="抄表 / 补录原因" min-width="160" show-overflow-tooltip />
    </DataTable>

    <!-- 手工抄表抽屉 -->
    <Drawer
      v-model="manualDrawerVisible"
      title="手工抄表录入"
      size="500px"
      confirm-text="提交抄表"
      :confirm-loading="submittingManual"
      @confirm="submitManualReading"
    >
      <el-form
        ref="manualFormRef"
        :model="manualForm"
        :rules="manualRules"
        label-position="top"
        class="ems-drawer-form"
      >
        <el-form-item label="选择表计（优先展示人工抄表表计）" prop="meterId">
          <el-select
            v-model="manualForm.meterId"
            filterable
            placeholder="请选择表计"
            class="w-full"
            @change="handleMeterChange"
          >
            <el-option
              v-for="m in sortedMetersForManual"
              :key="m.id"
              :label="`${m.code} · ${m.name}（${m.collectMode === 'manual' ? '人工' : '远传'}）`"
              :value="m.id"
            />
          </el-select>
        </el-form-item>

        <div
          v-if="selectedMeter"
          class="mb-4 rounded-[6px] border border-[var(--ems-border)] bg-[var(--ems-surface-subtle)] px-3.5 py-2.5 text-[12.5px] space-y-1 tnum"
        >
          <div class="flex items-center justify-between">
            <span class="text-[var(--ems-text-secondary)]">上期最新示数</span>
            <span class="font-medium text-[var(--ems-text-primary)]">
              {{ selectedMeter.latestReading.toLocaleString() }} {{ ANALYSIS_MEDIUM_MAP[selectedMeter.medium].unit }}
            </span>
          </div>
          <div class="flex items-center justify-between">
            <span class="text-[var(--ems-text-secondary)]">综合倍率 / 本次预估增量</span>
            <span class="font-medium text-[#059669]">
              ×{{ selectedMeter.ratio }} / +{{ previewDelta.toLocaleString() }} {{ ANALYSIS_MEDIUM_MAP[selectedMeter.medium].unit }}
            </span>
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
          <el-form-item label="抄表时间" prop="readingAt">
            <el-date-picker
              v-model="manualForm.readingAt"
              type="datetime"
              format="YYYY-MM-DD HH:mm"
              value-format="YYYY-MM-DD HH:mm"
              class="!w-full"
            />
          </el-form-item>

          <el-form-item label="本次表盘示数" prop="currentReading">
            <el-input-number
              v-model="manualForm.currentReading"
              :min="0"
              :precision="1"
              controls-position="right"
              class="!w-full"
            />
          </el-form-item>

          <el-form-item label="抄表 / 补录原因" prop="remark" class="sm:col-span-2 !mb-0">
            <el-input
              v-model="manualForm.remark"
              type="textarea"
              :rows="2"
              maxlength="120"
              show-word-limit
              placeholder="必填，如：定期人工抄表、网关闪断断点补录"
            />
          </el-form-item>
        </div>
      </el-form>
    </Drawer>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import { HelpCircle, Search } from 'lucide-vue-next'
import {
  ANALYSIS_MEDIUM_MAP,
  MANUAL_READ_CYCLE_MAP,
  type AnalysisMedium,
  type ManualReadingRecord,
  type MeterDevice
} from '@/types/energyConfig'
import { addManualReading, getManualReadings, getMeterList } from '@/api/energyConfig'
import { formatNow } from '@/mock/db'
import { useAuthStore } from '@/stores/auth'
import { usePortalStore } from '@/stores/portal'

const authStore = useAuthStore()
const portalStore = usePortalStore()

const meters = ref<MeterDevice[]>([])
const loadingReadings = ref(false)
const readings = ref<ManualReadingRecord[]>([])
const keyword = ref('')

const manualDrawerVisible = ref(false)
const manualFormRef = ref<FormInstance>()
const submittingManual = ref(false)
const manualForm = reactive({
  meterId: '',
  readingAt: '',
  currentReading: 0,
  remark: ''
})

const manualRules: FormRules<typeof manualForm> = {
  meterId: [{ required: true, message: '请选择表计', trigger: 'change' }],
  readingAt: [{ required: true, message: '请选择抄表时间', trigger: 'change' }],
  currentReading: [{ required: true, message: '请填写本次表盘示数', trigger: 'change' }],
  remark: [{ required: true, message: '请填写抄表或补录原因', trigger: 'blur' }]
}

const scopedMeters = computed(() =>
  meters.value.filter(
    (m) =>
      m.status === 1 &&
      (portalStore.selectedFactoryId === 'ALL' || m.enterpriseId === portalStore.selectedFactoryId)
  )
)

const manualMetersCount = computed(
  () => scopedMeters.value.filter((m) => m.collectMode === 'manual').length
)

const overdueManualMeters = computed(() => {
  const nowMs = Date.now()
  return scopedMeters.value.filter((m) => {
    if (m.collectMode !== 'manual') return false
    const cycle = m.manualReadCycle || 'monthly'
    const maxDays = MANUAL_READ_CYCLE_MAP[cycle].maxDays
    const lastMs = new Date(m.latestReadAt.replace(' ', 'T')).getTime()
    if (Number.isNaN(lastMs)) return false
    return (nowMs - lastMs) / 86400000 > maxDays
  })
})

const sortedMetersForManual = computed(() =>
  [...scopedMeters.value].sort((a, b) =>
    a.collectMode === b.collectMode ? 0 : a.collectMode === 'manual' ? -1 : 1
  )
)

const selectedMeter = computed(() => meters.value.find((m) => m.id === manualForm.meterId) || null)

const previewDelta = computed(() => {
  if (!selectedMeter.value) return 0
  const diff = manualForm.currentReading - selectedMeter.value.latestReading
  if (diff <= 0) return 0
  return Number((diff * selectedMeter.value.ratio).toFixed(2))
})

const filteredReadings = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  if (!kw) return readings.value
  return readings.value.filter(
    (r) => r.meterName.toLowerCase().includes(kw) || r.meterCode.toLowerCase().includes(kw)
  )
})

async function loadReadings() {
  loadingReadings.value = true
  try {
    readings.value = await getManualReadings({
      enterpriseId: portalStore.selectedFactoryId || 'ALL'
    })
  } finally {
    loadingReadings.value = false
  }
}

function resetFilter() {
  keyword.value = ''
  loadReadings()
}

function openManualDrawer() {
  const defaultMeter = overdueManualMeters.value[0] || sortedMetersForManual.value[0]
  manualForm.meterId = defaultMeter?.id || ''
  manualForm.readingAt = formatNow()
  manualForm.currentReading = defaultMeter ? defaultMeter.latestReading : 0
  manualForm.remark = ''
  manualDrawerVisible.value = true
}

function openManualDrawerForMeter(meterId: string) {
  const target = meters.value.find((m) => m.id === meterId)
  manualForm.meterId = meterId
  manualForm.readingAt = formatNow()
  manualForm.currentReading = target ? target.latestReading : 0
  manualForm.remark = ''
  manualDrawerVisible.value = true
}

function handleMeterChange(id: string) {
  const m = meters.value.find((x) => x.id === id)
  if (m) manualForm.currentReading = m.latestReading
}

async function submitManualReading() {
  if (!manualFormRef.value) return
  try {
    await manualFormRef.value.validate()
  } catch {
    return
  }

  submittingManual.value = true
  try {
    await addManualReading({
      meterId: manualForm.meterId,
      readingAt: manualForm.readingAt,
      currentReading: manualForm.currentReading,
      operator: authStore.currentUser?.realName || '值班员',
      remark: manualForm.remark
    })
    ElMessage.success('抄表记录已提交，表计示数已更新')
    manualDrawerVisible.value = false
    meters.value = await getMeterList()
    await loadReadings()
  } catch (err) {
    ElMessage.error(err instanceof Error ? err.message : '提交失败')
  } finally {
    submittingManual.value = false
  }
}

watch(() => portalStore.selectedFactoryId, loadReadings)

onMounted(async () => {
  meters.value = await getMeterList()
  await loadReadings()
})
</script>
