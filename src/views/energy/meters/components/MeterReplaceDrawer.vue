<template>
  <Drawer
    v-model="visible"
    title="换表 / 改倍率登记"
    size="540px"
    confirm-text="提交登记"
    :confirm-loading="submitting"
    :dirty="isDirty"
    @close="handleClose"
    @confirm="handleSubmit"
  >
    <div v-if="meter" class="space-y-5">
      <!-- 当前表计基础摘要 -->
      <div class="rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface-subtle)] p-3.5">
        <div class="flex items-center justify-between gap-2">
          <span class="text-[14px] font-medium text-[var(--ems-text-primary)]">
            {{ meter.name }}
          </span>
          <span class="text-[12.5px] font-mono text-[var(--ems-text-secondary)] tnum">
            {{ meter.code }}
          </span>
        </div>
        <div class="mt-2 grid grid-cols-3 gap-2 text-[12.5px] text-[var(--ems-text-secondary)]">
          <div>
            介质：<span class="text-[var(--ems-text-primary)]">{{ ANALYSIS_MEDIUM_MAP[meter.medium].label }}</span>
          </div>
          <div class="tnum">
            当前倍率：<span class="text-[var(--ems-text-primary)] font-medium">{{ meter.ratio }}</span>
          </div>
          <div class="tnum">
            最新示数：<span class="text-[var(--ems-text-primary)] font-medium">{{ meter.latestReading.toLocaleString() }}</span>
          </div>
        </div>
      </div>

      <!-- 换表 / 改倍率表单 -->
      <el-form
        ref="formRef"
        :model="form"
        :rules="rules"
        label-position="top"
        class="ems-drawer-form"
      >
        <!-- 变更类型极简切换：防止仅调倍率时误把起码底数重置为 0 -->
        <div class="mb-4">
          <div class="text-[12.5px] font-medium text-[var(--ems-text-secondary)] mb-1.5">
            变更类型
          </div>
          <div
            class="grid grid-cols-2 p-0.5 rounded-[6px] bg-[var(--ems-surface-muted)] border border-[var(--ems-border-subtle)]"
          >
            <button
              type="button"
              class="h-7 rounded-[5px] text-[12.5px] font-medium transition-all"
              :class="
                form.changeType === 'replace'
                  ? 'bg-[var(--ems-surface)] text-[var(--ems-text-primary)] shadow-[0_1px_2px_rgba(15,23,42,0.06)]'
                  : 'text-[var(--ems-text-secondary)] hover:text-[var(--ems-text-primary)]'
              "
              @click="switchChangeType('replace')"
            >
              更换新表
            </button>
            <button
              type="button"
              class="h-7 rounded-[5px] text-[12.5px] font-medium transition-all"
              :class="
                form.changeType === 'ratio_only'
                  ? 'bg-[var(--ems-surface)] text-[var(--ems-text-primary)] shadow-[0_1px_2px_rgba(15,23,42,0.06)]'
                  : 'text-[var(--ems-text-secondary)] hover:text-[var(--ems-text-primary)]'
              "
              @click="switchChangeType('ratio_only')"
            >
              仅调整倍率
            </button>
          </div>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
          <el-form-item
            :label="`${form.changeType === 'replace' ? '旧表最终示数' : '当前表盘示数'} (${unit})`"
            prop="oldFinalReading"
          >
            <el-input-number
              v-model="form.oldFinalReading"
              :min="0"
              :precision="1"
              controls-position="right"
              class="!w-full"
              @change="syncRatioOnlyReading"
            />
          </el-form-item>

          <el-form-item label="生效时间" prop="effectiveAt">
            <el-date-picker
              v-model="form.effectiveAt"
              type="datetime"
              format="YYYY-MM-DD HH:mm"
              value-format="YYYY-MM-DD HH:mm"
              placeholder="选择生效时间"
              class="!w-full"
            />
          </el-form-item>

          <template v-if="form.changeType === 'replace'">
            <el-form-item label="新表编号" prop="newMeterCode">
              <el-input v-model="form.newMeterCode" placeholder="输入新表唯一编号" maxlength="32" />
            </el-form-item>

            <el-form-item label="新综合倍率" prop="newRatio">
              <el-input-number
                v-model="form.newRatio"
                :min="0.01"
                :max="100000"
                controls-position="right"
                class="!w-full"
              />
            </el-form-item>

            <el-form-item :label="`新表起码底数 (${unit})`" prop="newInitReading" class="sm:col-span-2">
              <el-input-number
                v-model="form.newInitReading"
                :min="0"
                :precision="1"
                controls-position="right"
                class="!w-full"
              />
            </el-form-item>

            <template v-if="meter.collectMode === 'auto'">
              <el-form-item label="新表关联 IoT 设备" prop="newIotDeviceId">
                <el-select
                  v-model="form.newIotDeviceId"
                  filterable
                  clearable
                  placeholder="复用原通道可保持不变"
                  class="w-full"
                  @change="handleIotDeviceChange"
                >
                  <el-option
                    v-for="dev in iotDevices"
                    :key="dev.iotDeviceId"
                    :label="`${dev.deviceName} (${dev.deviceCode})`"
                    :value="dev.iotDeviceId"
                  />
                </el-select>
              </el-form-item>

              <el-form-item v-if="form.newIotDeviceId" label="绑定累计示数属性" prop="newIotPropertyKey">
                <el-select
                  v-model="form.newIotPropertyKey"
                  filterable
                  placeholder="选择新表累计属性"
                  class="w-full"
                  @change="handleIotPropertyChange"
                >
                  <el-option
                    v-for="prop in currentIotProperties"
                    :key="prop.propertyKey"
                    :label="`${prop.propertyName} (${prop.unit})`"
                    :value="prop.propertyKey"
                    :disabled="Boolean(prop.boundMeterCode && prop.boundMeterCode !== meter.code)"
                  />
                </el-select>
              </el-form-item>
            </template>
          </template>

          <template v-else>
            <el-form-item label="新综合倍率" prop="newRatio" class="sm:col-span-2">
              <el-input-number
                v-model="form.newRatio"
                :min="0.01"
                :max="100000"
                controls-position="right"
                class="!w-full"
              />
            </el-form-item>
          </template>

          <el-form-item label="变更原因说明" prop="remark" class="sm:col-span-2 !mb-0">
            <el-input
              v-model="form.remark"
              type="textarea"
              :rows="2"
              maxlength="120"
              show-word-limit
              :placeholder="
                form.changeType === 'replace'
                  ? '必填，如：故障更换新表、表计到期轮换'
                  : '必填，如：互感器由 300/5 增容为 400/5'
              "
            />
          </el-form-item>
        </div>
      </el-form>

      <!-- 历史换表记录 -->
      <div class="border-t border-[var(--ems-border)] pt-4">
        <div class="flex items-center justify-between mb-2.5">
          <span class="text-[13.5px] font-medium text-[var(--ems-text-primary)]">历史换表与倍率变更记录</span>
          <span class="text-[12px] text-[var(--ems-text-muted)] tnum">共 {{ logs.length }} 条</span>
        </div>

        <div v-if="!logs.length" class="py-5 text-center text-[12.5px] text-[var(--ems-text-muted)]">
          暂无换表或倍率变更记录
        </div>

        <div v-else class="space-y-2.5">
          <div
            v-for="item in logs"
            :key="item.id"
            class="rounded-[6px] border border-[var(--ems-border)] bg-[var(--ems-surface)] px-3 py-2.5 text-[12.5px] space-y-1"
          >
            <div class="flex items-center justify-between gap-2">
              <span class="font-medium text-[var(--ems-text-primary)] tnum">
                {{ item.effectiveAt }}
              </span>
              <span class="text-[var(--ems-text-muted)]">操作人：{{ item.operator }}</span>
            </div>
            <div class="text-[var(--ems-text-regular)] tnum">
              编号 {{ item.oldMeterCode }} → {{ item.newMeterCode }} ·
              倍率 {{ item.oldRatio }} → {{ item.newRatio }} ·
              底数 {{ item.oldFinalReading.toLocaleString() }} → {{ item.newInitReading.toLocaleString() }} {{ unit }}
            </div>
            <div class="text-[var(--ems-text-secondary)]">{{ item.remark }}</div>
          </div>
        </div>
      </div>
    </div>
  </Drawer>
</template>

<script setup lang="ts">
import { computed, nextTick, reactive, ref, watch } from 'vue'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import { ANALYSIS_MEDIUM_MAP, type MeterDevice, type MeterReplaceLog } from '@/types/energyConfig'
import {
  getIotDevices,
  getMeterReplaceLogs,
  registerMeterReplace,
  type IotDeviceWithBinding
} from '@/api/energyConfig'
import { formatNow } from '@/mock/db'
import { useAuthStore } from '@/stores/auth'

const props = defineProps<{
  modelValue: boolean
  meter: MeterDevice | null
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'saved'): void
}>()

const authStore = useAuthStore()

const visible = computed({
  get: () => props.modelValue,
  set: (v) => emit('update:modelValue', v)
})

const unit = computed(() => (props.meter ? ANALYSIS_MEDIUM_MAP[props.meter.medium].unit : ''))
const formRef = ref<FormInstance>()
const submitting = ref(false)
const logs = ref<MeterReplaceLog[]>([])
const iotDevices = ref<IotDeviceWithBinding[]>([])
const initialSnapshot = ref('')

interface ReplaceFormState {
  changeType: 'replace' | 'ratio_only'
  oldFinalReading: number
  newMeterCode: string
  newInitReading: number
  newRatio: number
  newIotDeviceId: string
  newIotPropertyKey: string
  newIotUnitScale: number
  effectiveAt: string
  remark: string
}

const form = reactive<ReplaceFormState>({
  changeType: 'replace',
  oldFinalReading: 0,
  newMeterCode: '',
  newInitReading: 0,
  newRatio: 1,
  newIotDeviceId: '',
  newIotPropertyKey: '',
  newIotUnitScale: 1,
  effectiveAt: '',
  remark: ''
})

const selectedIotDevice = computed(
  () => iotDevices.value.find((d) => d.iotDeviceId === form.newIotDeviceId) || null
)

const currentIotProperties = computed(() => selectedIotDevice.value?.properties || [])

const isDirty = computed(
  () => Boolean(initialSnapshot.value) && JSON.stringify(form) !== initialSnapshot.value
)

const rules: FormRules<ReplaceFormState> = {
  oldFinalReading: [{ required: true, message: '请填写旧表最终示数', trigger: 'change' }],
  newMeterCode: [{ required: true, message: '请填写新表编号', trigger: 'blur' }],
  newInitReading: [{ required: true, message: '请填写新表起码底数', trigger: 'change' }],
  newRatio: [{ required: true, message: '请填写新综合倍率', trigger: 'change' }],
  effectiveAt: [{ required: true, message: '请选择生效时间', trigger: 'change' }],
  remark: [{ required: true, message: '请填写变更原因', trigger: 'blur' }]
}

function switchChangeType(type: 'replace' | 'ratio_only') {
  form.changeType = type
  if (!props.meter) return
  if (type === 'ratio_only') {
    form.newMeterCode = props.meter.code
    form.newInitReading = form.oldFinalReading
    form.newIotDeviceId = props.meter.iotDeviceId || ''
    form.newIotPropertyKey = props.meter.iotPropertyKey || ''
    form.newIotUnitScale = props.meter.iotUnitScale || 1
  } else {
    form.newInitReading = 0
  }
}

function syncRatioOnlyReading() {
  if (form.changeType === 'ratio_only') {
    form.newInitReading = form.oldFinalReading
  }
}

function handleIotDeviceChange(devId: string) {
  form.newIotPropertyKey = ''
  if (!devId || !props.meter) return
  const dev = iotDevices.value.find((d) => d.iotDeviceId === devId)
  if (!dev) return
  const firstAvailable = dev.properties.find(
    (p) => !p.boundMeterCode || p.boundMeterCode === props.meter!.code
  )
  if (firstAvailable) {
    form.newIotPropertyKey = firstAvailable.propertyKey
    handleIotPropertyChange(firstAvailable.propertyKey)
  }
}

function handleIotPropertyChange(propKey: string) {
  if (!propKey || !selectedIotDevice.value) return
  const prop = selectedIotDevice.value.properties.find((p) => p.propertyKey === propKey)
  if (!prop) return
  form.newIotUnitScale = prop.unitScale
  // 若切换到全新的 IoT 设备/属性，自动带入新表当前起码底数
  if (
    form.newIotDeviceId !== props.meter?.iotDeviceId ||
    propKey !== props.meter?.iotPropertyKey
  ) {
    form.newInitReading = Number((prop.latestRawValue * prop.unitScale).toFixed(1))
  }
}

async function initState() {
  if (!props.meter) return
  const [replaceHistory, devs] = await Promise.all([
    getMeterReplaceLogs(props.meter.id),
    props.meter.collectMode === 'auto'
      ? getIotDevices({ enterpriseId: props.meter.enterpriseId, medium: props.meter.medium })
      : Promise.resolve([])
  ])
  logs.value = replaceHistory
  iotDevices.value = devs
  Object.assign(form, {
    changeType: 'replace',
    oldFinalReading: props.meter.latestReading,
    newMeterCode: props.meter.code,
    newInitReading: 0,
    newRatio: props.meter.ratio,
    newIotDeviceId: props.meter.iotDeviceId || '',
    newIotPropertyKey: props.meter.iotPropertyKey || '',
    newIotUnitScale: props.meter.iotUnitScale || 1,
    effectiveAt: formatNow(),
    remark: ''
  })
  await nextTick()
  formRef.value?.clearValidate()
  initialSnapshot.value = JSON.stringify(form)
}

watch(
  () => [props.modelValue, props.meter] as const,
  ([open]) => {
    if (open) initState()
  },
  { immediate: true }
)

function handleClose() {
  initialSnapshot.value = ''
  formRef.value?.clearValidate()
}

async function handleSubmit() {
  if (!formRef.value || !props.meter) return
  try {
    await formRef.value.validate()
  } catch {
    return
  }

  submitting.value = true
  try {
    const isRatioOnly = form.changeType === 'ratio_only'
    await registerMeterReplace({
      meterId: props.meter.id,
      oldFinalReading: form.oldFinalReading,
      newMeterCode: isRatioOnly ? props.meter.code : form.newMeterCode,
      newInitReading: isRatioOnly ? form.oldFinalReading : form.newInitReading,
      newRatio: form.newRatio,
      newIotDeviceId: !isRatioOnly && props.meter.collectMode === 'auto' ? form.newIotDeviceId : undefined,
      newIotDeviceName:
        !isRatioOnly && props.meter.collectMode === 'auto' ? selectedIotDevice.value?.deviceName : undefined,
      newIotPropertyKey: !isRatioOnly && props.meter.collectMode === 'auto' ? form.newIotPropertyKey : undefined,
      newIotUnitScale: !isRatioOnly && props.meter.collectMode === 'auto' ? form.newIotUnitScale : undefined,
      effectiveAt: form.effectiveAt,
      operator: authStore.currentUser?.realName || '系统管理员',
      remark: form.remark
    })
    ElMessage.success('换表/改倍率已登记，示数已接续生效')
    initialSnapshot.value = JSON.stringify(form)
    visible.value = false
    emit('saved')
  } catch (err) {
    ElMessage.error(err instanceof Error ? err.message : '登记失败')
  } finally {
    submitting.value = false
  }
}
</script>
