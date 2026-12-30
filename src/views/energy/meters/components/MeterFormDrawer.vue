<template>
  <Drawer
    v-model="visible"
    :title="isEdit ? '编辑计量表计' : '新增计量表计'"
    size="540px"
    :confirm-text="isEdit ? '保存' : '新增'"
    :confirm-loading="submitting && !continueMode"
    :show-save-and-continue="!isEdit"
    :save-and-continue-loading="submitting && continueMode"
    :dirty="isDirty"
    @close="handleClose"
    @confirm="handleSubmit(false)"
    @confirm-continue="handleSubmit(true)"
  >
    <el-form
      ref="formRef"
      :model="form"
      :rules="rules"
      label-position="top"
      class="ems-drawer-form"
    >
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
        <el-form-item label="所属工厂" prop="enterpriseId" class="sm:col-span-2">
          <el-select
            v-model="form.enterpriseId"
            :disabled="isEdit"
            placeholder="请选择所属工厂"
            class="w-full"
            @change="handleEnterpriseChange"
          >
            <el-option
              v-for="fac in plantOptions"
              :key="fac.id"
              :label="fac.name"
              :value="fac.id"
            />
          </el-select>
        </el-form-item>

        <el-form-item label="能源介质" prop="medium">
          <el-select
            v-model="form.medium"
            :disabled="isEdit"
            placeholder="请选择介质"
            class="w-full"
            @change="handleMediumChange"
          >
            <el-option
              v-for="m in ANALYSIS_MEDIUM_OPTIONS"
              :key="m.value"
              :label="`${m.label} (${m.unit})`"
              :value="m.value"
            />
          </el-select>
        </el-form-item>

        <el-form-item label="计量层级 (GB 17167)" prop="tier">
          <el-select v-model="form.tier" placeholder="请选择计量层级" class="w-full">
            <el-option :value="1" label="一级总表（进出厂贸易总表）" />
            <el-option :value="2" label="二级次级表（厂房/车间分表）" />
            <el-option :value="3" label="三级末端表（产线/重点设备）" />
          </el-select>
        </el-form-item>

        <el-form-item label="表计编号" prop="code">
          <el-input
            v-model="form.code"
            placeholder="如 SZ-EL-104"
            maxlength="32"
            clearable
            @input="codeManuallyEdited = true"
          >
            <template v-if="!isEdit" #suffix>
              <el-tooltip content="自动生成表计编号" placement="top">
                <button
                  type="button"
                  class="text-[var(--ems-text-muted)] hover:text-[var(--ems-primary)] inline-flex items-center transition-colors"
                  @click.stop="applySuggestedCode(true)"
                >
                  <Sparkles :size="13.5" :stroke-width="1.5" />
                </button>
              </el-tooltip>
            </template>
          </el-input>
        </el-form-item>

        <el-form-item label="安装空间区域" prop="areaId">
          <el-tree-select
            v-model="form.areaId"
            :data="areaTreeOptions"
            :props="{ label: 'name', value: 'id', children: 'children' }"
            check-strictly
            default-expand-all
            clearable
            placeholder="选填，定位表计物理位置"
            class="w-full"
          />
        </el-form-item>

        <el-form-item label="表计名称" prop="name" class="sm:col-span-2">
          <el-input
            ref="nameInputRef"
            v-model="form.name"
            placeholder="如 东区冲压二线配电表"
            maxlength="48"
            clearable
          />
        </el-form-item>

        <el-form-item label="综合倍率" prop="ratio">
          <el-input-number
            v-model="form.ratio"
            :min="0.01"
            :max="100000"
            :step="1"
            controls-position="right"
            class="!w-full"
          />
        </el-form-item>

        <el-form-item label="采集方式" prop="collectMode">
          <el-select v-model="form.collectMode" class="w-full">
            <el-option value="auto" label="自动远传（网关直采）" />
            <el-option value="manual" label="人工抄表（定期补录）" />
          </el-select>
        </el-form-item>

        <el-form-item
          v-if="form.collectMode === 'manual'"
          label="抄表周期"
          prop="manualReadCycle"
          class="sm:col-span-2"
        >
          <el-select v-model="form.manualReadCycle" class="w-full">
            <el-option
              v-for="(meta, key) in MANUAL_READ_CYCLE_MAP"
              :key="key"
              :label="meta.label"
              :value="key"
            />
          </el-select>
        </el-form-item>

        <template v-if="form.collectMode === 'auto'">
          <el-form-item label="关联 IoT 平台设备" prop="iotDeviceId" class="sm:col-span-2">
            <el-select
              v-model="form.iotDeviceId"
              filterable
              clearable
              placeholder="选择该厂区已接入 IoT 平台的采集设备"
              class="w-full"
              @change="handleIotDeviceChange"
            >
              <el-option
                v-for="dev in iotDevices"
                :key="dev.iotDeviceId"
                :label="`${dev.deviceName} (${dev.deviceCode})`"
                :value="dev.iotDeviceId"
              >
                <div class="flex items-center justify-between gap-3">
                  <span class="truncate">{{ dev.deviceName }}</span>
                  <span class="text-[12px] font-mono text-[var(--ems-text-muted)] shrink-0 tnum">
                    {{ dev.deviceCode }} · {{ dev.online ? '在线' : '离线' }}
                  </span>
                </div>
              </el-option>
            </el-select>
          </el-form-item>

          <el-form-item v-if="form.iotDeviceId" label="绑定累计示数属性" prop="iotPropertyKey">
            <el-select
              v-model="form.iotPropertyKey"
              filterable
              clearable
              placeholder="选择正向累计总示数属性"
              class="w-full"
              @change="handleIotPropertyChange"
            >
              <el-option
                v-for="prop in currentIotProperties"
                :key="prop.propertyKey"
                :label="`${prop.propertyName} (${prop.unit})`"
                :value="prop.propertyKey"
                :disabled="Boolean(prop.boundMeterCode && prop.boundMeterCode !== form.code)"
              >
                <div class="flex items-center justify-between gap-3">
                  <span class="truncate">{{ prop.propertyName }}</span>
                  <span class="text-[12px] font-mono text-[var(--ems-text-muted)] shrink-0 tnum">
                    {{
                      prop.boundMeterCode && prop.boundMeterCode !== form.code
                        ? `已绑 ${prop.boundMeterCode}`
                        : `${prop.propertyKey} · ${prop.unit}`
                    }}
                  </span>
                </div>
              </el-option>
            </el-select>
          </el-form-item>

          <el-form-item v-if="form.iotDeviceId" label="单位换算系数" prop="iotUnitScale">
            <el-input-number
              v-model="form.iotUnitScale"
              :min="0.0001"
              :max="1000"
              :step="0.1"
              controls-position="right"
              class="!w-full"
            />
          </el-form-item>

          <div
            v-if="selectedIotProp"
            class="sm:col-span-2 mb-4 rounded-[6px] border border-[var(--ems-border)] bg-[var(--ems-surface-subtle)] px-3.5 py-2.5 text-[12.5px] space-y-1 tnum"
          >
            <div class="flex items-center justify-between gap-2">
              <span class="text-[var(--ems-text-secondary)]">IoT 平台实时原值</span>
              <span class="font-medium text-[var(--ems-text-primary)]">
                {{ selectedIotProp.latestRawValue.toLocaleString() }} {{ selectedIotProp.unit }}
                （更新于 {{ selectedIotProp.updatedAt }}）
              </span>
            </div>
            <div class="flex items-center justify-between gap-2">
              <span class="text-[var(--ems-text-secondary)]">换算后 EMS 标准示数</span>
              <span class="font-semibold text-[#059669]">
                {{ Number((selectedIotProp.latestRawValue * form.iotUnitScale).toFixed(1)).toLocaleString() }}
                {{ currentUnit }}
              </span>
            </div>
          </div>
        </template>

        <template v-if="!isEdit">
          <el-form-item :label="`启用底数 (${currentUnit})`" prop="initReading" class="sm:col-span-2">
            <el-input-number
              v-model="form.initReading"
              :min="0"
              :precision="1"
              controls-position="right"
              class="!w-full"
            />
          </el-form-item>
        </template>

        <template v-else>
          <el-form-item :label="`期初底数 (${currentUnit})`" prop="initReading">
            <el-input-number
              v-model="form.initReading"
              :min="0"
              :precision="1"
              controls-position="right"
              class="!w-full"
            />
          </el-form-item>

          <el-form-item :label="`当前最新示数 (${currentUnit})`" prop="latestReading">
            <el-input-number
              v-model="form.latestReading"
              :min="0"
              :precision="1"
              controls-position="right"
              class="!w-full"
            />
          </el-form-item>
        </template>
      </div>

      <!-- 低频字段默认折叠，保持首屏紧凑无滚动 -->
      <div class="border-t border-[var(--ems-border)] mt-2 pt-3">
        <button
          type="button"
          class="w-full flex items-center justify-between py-1 text-left group"
          @click="showAdvanced = !showAdvanced"
        >
          <span class="text-[13px] font-medium text-[var(--ems-text-regular)] group-hover:text-[var(--ems-text-primary)]">
            更多设置（参考上限与备注）
          </span>
          <span class="inline-flex items-center gap-1 text-[12px] text-[var(--ems-text-secondary)] shrink-0">
            <span>{{ showAdvanced ? '收起' : '展开' }}</span>
            <ChevronDown
              :size="14"
              :stroke-width="1.6"
              class="transition-transform duration-150"
              :class="{ 'rotate-180': showAdvanced }"
            />
          </span>
        </button>

        <div v-show="showAdvanced" class="mt-3 grid grid-cols-1 gap-y-1">
          <el-form-item prop="baseMonthlyUsage">
            <template #label>
              <span class="inline-flex items-center gap-1">
                <span>月用量参考上限 ({{ currentUnit }}/月，选填)</span>
                <el-tooltip
                  content="用于异常用量突增预警与缺失区间估算校准；留空时系统按表计层级自动推算"
                  placement="top"
                >
                  <CircleHelp :size="13" :stroke-width="1.5" class="text-[var(--ems-text-muted)]" />
                </el-tooltip>
              </span>
            </template>
            <el-input-number
              v-model="form.baseMonthlyUsage"
              :min="1"
              :max="50000000"
              :step="1000"
              controls-position="right"
              placeholder="留空按层级自动推算"
              class="!w-full"
            />
          </el-form-item>

          <el-form-item label="备注说明" prop="remark" class="!mb-0">
            <el-input
              v-model="form.remark"
              type="textarea"
              :rows="2"
              maxlength="120"
              show-word-limit
              placeholder="选填，记录安装柜号、互感器规格等"
            />
          </el-form-item>
        </div>
      </div>
    </el-form>
  </Drawer>
</template>

<script setup lang="ts">
import { computed, nextTick, reactive, ref, watch } from 'vue'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import { ChevronDown, CircleHelp, Sparkles } from 'lucide-vue-next'
import type { Enterprise } from '@/types/system'
import {
  ANALYSIS_MEDIUM_MAP,
  ANALYSIS_MEDIUM_OPTIONS,
  MANUAL_READ_CYCLE_MAP,
  type AnalysisMedium,
  type AreaTreeNode,
  type ManualReadCycle,
  type MeterCollectMode,
  type MeterDevice,
  type MeterTier
} from '@/types/energyConfig'
import {
  createMeter,
  getAreaTree,
  getIotDevices,
  getMeterList,
  updateMeter,
  type IotDeviceWithBinding
} from '@/api/energyConfig'

const props = defineProps<{
  modelValue: boolean
  defaultEnterpriseId: string
  enterprises: Enterprise[]
  record: MeterDevice | null
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'saved'): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (v) => emit('update:modelValue', v)
})

const isEdit = computed(() => Boolean(props.record))
const formRef = ref<FormInstance>()
const nameInputRef = ref<{ focus: () => void }>()
const submitting = ref(false)
const continueMode = ref(false)
const showAdvanced = ref(false)
const codeManuallyEdited = ref(false)
const initialSnapshot = ref('')

const areaTreeOptions = ref<AreaTreeNode[]>([])
const existingMeters = ref<MeterDevice[]>([])
const iotDevices = ref<IotDeviceWithBinding[]>([])

const plantOptions = computed(() =>
  props.enterprises.filter(
    (e) => (e.orgType === 'factory' || e.orgType === 'park') && e.status === 1
  )
)

interface MeterFormState {
  enterpriseId: string
  areaId: string
  code: string
  name: string
  medium: AnalysisMedium
  tier: MeterTier
  ratio: number
  collectMode: MeterCollectMode
  manualReadCycle: ManualReadCycle
  iotDeviceId: string
  iotPropertyKey: string
  iotUnitScale: number
  gatewayCode: string
  tagCode: string
  initReading: number
  latestReading: number
  baseMonthlyUsage: number
  remark: string
}

function getDefaultBaseUsage(medium: AnalysisMedium, tier: MeterTier): number {
  if (medium === 'electricity') return tier === 1 ? 1200000 : tier === 2 ? 320000 : 120000
  if (medium === 'water') return tier === 1 ? 10000 : tier === 2 ? 3200 : 1200
  return tier === 1 ? 45000 : tier === 2 ? 15000 : 5000
}

function getEmptyForm(): MeterFormState {
  const isValidPlant = plantOptions.value.some((p) => p.id === props.defaultEnterpriseId)
  const entId = isValidPlant ? props.defaultEnterpriseId : plantOptions.value[0]?.id || ''
  return {
    enterpriseId: entId,
    areaId: '',
    code: '',
    name: '',
    medium: 'electricity',
    tier: 2,
    ratio: 40,
    collectMode: 'auto',
    manualReadCycle: 'monthly',
    iotDeviceId: '',
    iotPropertyKey: '',
    iotUnitScale: 1,
    gatewayCode: '',
    tagCode: '',
    initReading: 0,
    latestReading: 0,
    baseMonthlyUsage: 320000,
    remark: ''
  }
}

const form = reactive<MeterFormState>(getEmptyForm())
const currentUnit = computed(() => ANALYSIS_MEDIUM_MAP[form.medium].unit)
const isDirty = computed(
  () => Boolean(initialSnapshot.value) && JSON.stringify(form) !== initialSnapshot.value
)

const selectedIotDevice = computed(
  () => iotDevices.value.find((d) => d.iotDeviceId === form.iotDeviceId) || null
)

const currentIotProperties = computed(() => selectedIotDevice.value?.properties || [])

const selectedIotProp = computed(
  () => currentIotProperties.value.find((p) => p.propertyKey === form.iotPropertyKey) || null
)

const rules: FormRules<MeterFormState> = {
  enterpriseId: [{ required: true, message: '请选择所属工厂', trigger: 'change' }],
  medium: [{ required: true, message: '请选择能源介质', trigger: 'change' }],
  tier: [{ required: true, message: '请选择计量层级', trigger: 'change' }],
  code: [
    { required: true, message: '请输入表计编号', trigger: 'blur' },
    {
      pattern: /^[A-Za-z0-9_-]{2,32}$/,
      message: '编号仅支持字母、数字、中划线或下划线',
      trigger: 'blur'
    }
  ],
  name: [{ required: true, message: '请输入表计名称', trigger: 'blur' }],
  ratio: [{ required: true, message: '请输入综合倍率', trigger: 'change' }]
}

async function loadFactoryAreas(entId: string) {
  if (!entId) {
    areaTreeOptions.value = []
    iotDevices.value = []
    return
  }
  const [aTree, devs] = await Promise.all([
    getAreaTree({ enterpriseId: entId, status: 1 }),
    getIotDevices({ enterpriseId: entId, medium: form.medium })
  ])
  areaTreeOptions.value = aTree
  iotDevices.value = devs
}

function handleIotDeviceChange(devId: string) {
  form.iotPropertyKey = ''
  if (!devId) return
  const dev = iotDevices.value.find((d) => d.iotDeviceId === devId)
  if (!dev) return
  form.gatewayCode = dev.gatewayCode
  const firstAvailable = dev.properties.find(
    (p) => !p.boundMeterCode || p.boundMeterCode === form.code
  )
  if (firstAvailable) {
    form.iotPropertyKey = firstAvailable.propertyKey
    handleIotPropertyChange(firstAvailable.propertyKey)
  }
}

function handleIotPropertyChange(propKey: string) {
  if (!propKey || !selectedIotDevice.value) return
  const prop = selectedIotDevice.value.properties.find((p) => p.propertyKey === propKey)
  if (!prop) return
  form.iotUnitScale = prop.unitScale
  form.tagCode = `${selectedIotDevice.value.deviceCode}:${prop.propertyKey}`
  if (!isEdit.value) {
    const converted = Number((prop.latestRawValue * prop.unitScale).toFixed(1))
    form.initReading = converted
    form.latestReading = converted
    if (!form.name.trim()) {
      form.name = prop.propertyName.replace(/\s*\(待建档\)/, '')
    }
  }
}

function generateSuggestedCode(): string {
  const ent = props.enterprises.find((e) => e.id === form.enterpriseId)
  const parts = (ent?.code || 'EMS').split('-').filter(Boolean)
  const prefix = (parts[parts.length - 1] || 'EMS').toUpperCase()
  const medTag: Record<AnalysisMedium, string> = {
    electricity: 'EL',
    water: 'WT',
    gas: 'GS'
  }
  const existing = new Set(existingMeters.value.map((m) => m.code.toUpperCase()))
  let seq =
    existingMeters.value.filter(
      (m) => m.enterpriseId === form.enterpriseId && m.medium === form.medium
    ).length + 101
  while (seq < 999) {
    const candidate = `${prefix}-${medTag[form.medium]}-${seq}`
    if (!existing.has(candidate)) return candidate
    seq += 1
  }
  return `${prefix}-${medTag[form.medium]}-${Date.now().toString().slice(-3)}`
}

function applySuggestedCode(force = false) {
  if (isEdit.value) return
  if (!force && codeManuallyEdited.value) return
  form.code = generateSuggestedCode()
  if (force) codeManuallyEdited.value = false
}

async function handleEnterpriseChange(entId: string) {
  form.areaId = ''
  form.iotDeviceId = ''
  form.iotPropertyKey = ''
  await loadFactoryAreas(entId)
  applySuggestedCode(false)
}

async function handleMediumChange(med: AnalysisMedium) {
  if (isEdit.value) return
  form.ratio = med === 'electricity' ? 40 : 1
  form.baseMonthlyUsage = getDefaultBaseUsage(med, form.tier)
  form.iotDeviceId = ''
  form.iotPropertyKey = ''
  iotDevices.value = form.enterpriseId
    ? await getIotDevices({ enterpriseId: form.enterpriseId, medium: med })
    : []
  applySuggestedCode(false)
}

async function initForm() {
  existingMeters.value = await getMeterList()
  showAdvanced.value = false
  codeManuallyEdited.value = false

  if (props.record) {
    Object.assign(form, {
      enterpriseId: props.record.enterpriseId,
      areaId: props.record.areaId || '',
      code: props.record.code,
      name: props.record.name,
      medium: props.record.medium,
      tier: props.record.tier,
      ratio: props.record.ratio,
      collectMode: props.record.collectMode,
      manualReadCycle: props.record.manualReadCycle || 'monthly',
      iotDeviceId: props.record.iotDeviceId || '',
      iotPropertyKey: props.record.iotPropertyKey || '',
      iotUnitScale: props.record.iotUnitScale || 1,
      gatewayCode: props.record.gatewayCode || '',
      tagCode: props.record.tagCode || '',
      initReading: props.record.initReading,
      latestReading: props.record.latestReading,
      baseMonthlyUsage: props.record.baseMonthlyUsage,
      remark: props.record.remark || ''
    })
    await loadFactoryAreas(props.record.enterpriseId)
  } else {
    Object.assign(form, getEmptyForm())
    await loadFactoryAreas(form.enterpriseId)
    applySuggestedCode(true)
  }

  await nextTick()
  formRef.value?.clearValidate()
  initialSnapshot.value = JSON.stringify(form)
}

watch(
  () => [props.modelValue, props.record, props.defaultEnterpriseId] as const,
  ([open]) => {
    if (open) initForm()
  },
  { immediate: true }
)

function handleClose() {
  initialSnapshot.value = ''
  formRef.value?.clearValidate()
}

async function handleSubmit(keepOpen: boolean) {
  if (!formRef.value) return
  try {
    await formRef.value.validate()
  } catch {
    return
  }

  continueMode.value = keepOpen
  submitting.value = true
  try {
    if (props.record) {
      await updateMeter(props.record.id, {
        areaId: form.areaId || undefined,
        code: form.code.trim().toUpperCase(),
        name: form.name.trim(),
        tier: form.tier,
        ratio: form.ratio,
        collectMode: form.collectMode,
        manualReadCycle: form.collectMode === 'manual' ? form.manualReadCycle : undefined,
        iotDeviceId: form.collectMode === 'auto' ? form.iotDeviceId || undefined : undefined,
        iotDeviceName:
          form.collectMode === 'auto' ? selectedIotDevice.value?.deviceName || undefined : undefined,
        iotPropertyKey: form.collectMode === 'auto' ? form.iotPropertyKey || undefined : undefined,
        iotUnitScale: form.collectMode === 'auto' ? form.iotUnitScale || 1 : undefined,
        gatewayCode: form.collectMode === 'auto' ? form.gatewayCode.trim() || undefined : undefined,
        tagCode: form.collectMode === 'auto' ? form.tagCode.trim() || undefined : undefined,
        initReading: form.initReading,
        latestReading: form.latestReading,
        baseMonthlyUsage:
          form.baseMonthlyUsage || getDefaultBaseUsage(form.medium, form.tier),
        remark: form.remark.trim() || undefined
      })
      ElMessage.success('表计档案已更新')
      initialSnapshot.value = JSON.stringify(form)
      visible.value = false
      emit('saved')
    } else {
      await createMeter({
        enterpriseId: form.enterpriseId,
        areaId: form.areaId || undefined,
        code: form.code.trim().toUpperCase(),
        name: form.name.trim(),
        medium: form.medium,
        tier: form.tier,
        ratio: form.ratio,
        collectMode: form.collectMode,
        manualReadCycle: form.collectMode === 'manual' ? form.manualReadCycle : undefined,
        iotDeviceId: form.collectMode === 'auto' ? form.iotDeviceId || undefined : undefined,
        iotDeviceName:
          form.collectMode === 'auto' ? selectedIotDevice.value?.deviceName || undefined : undefined,
        iotPropertyKey: form.collectMode === 'auto' ? form.iotPropertyKey || undefined : undefined,
        iotUnitScale: form.collectMode === 'auto' ? form.iotUnitScale || 1 : undefined,
        gatewayCode: form.collectMode === 'auto' ? form.gatewayCode.trim() || undefined : undefined,
        tagCode: form.collectMode === 'auto' ? form.tagCode.trim() || undefined : undefined,
        initReading: form.initReading,
        latestReading: form.initReading,
        baseMonthlyUsage:
          form.baseMonthlyUsage || getDefaultBaseUsage(form.medium, form.tier),
        yoyTrend: -2.4,
        onlineStatus: 'online',
        status: 1,
        remark: form.remark.trim() || undefined
      })
      ElMessage.success(`表计「${form.name.trim()}」创建成功`)
      emit('saved')

      if (keepOpen) {
        existingMeters.value = await getMeterList()
        form.name = ''
        form.tagCode = ''
        form.remark = ''
        codeManuallyEdited.value = false
        applySuggestedCode(true)
        await nextTick()
        formRef.value?.clearValidate()
        initialSnapshot.value = JSON.stringify(form)
        nameInputRef.value?.focus()
      } else {
        initialSnapshot.value = JSON.stringify(form)
        visible.value = false
      }
    }
  } catch (err) {
    ElMessage.error(err instanceof Error ? err.message : '保存失败')
  } finally {
    submitting.value = false
    continueMode.value = false
  }
}
</script>
