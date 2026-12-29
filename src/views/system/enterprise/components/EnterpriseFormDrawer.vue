<template>
  <Drawer
    v-model="visible"
    :title="drawerTitle"
    size="560px"
    :confirm-text="isEdit ? '保存' : '创建'"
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
      <!-- 核心必填与高频信息 -->
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
        <el-form-item label="上级单位" prop="parentId" class="sm:col-span-2">
          <el-tree-select
            v-model="form.parentId"
            :data="parentTreeOptions"
            :props="{ label: 'name', value: 'id', children: 'children', disabled: 'disabled' }"
            check-strictly
            default-expand-all
            placeholder="请选择上级集团或分子公司"
            class="w-full"
            @change="handleParentChange"
          />
        </el-form-item>

        <el-form-item label="节点类型" prop="orgType">
          <el-select
            v-model="form.orgType"
            placeholder="请选择节点类型"
            class="w-full"
            @change="handleOrgTypeChange"
          >
            <el-option
              v-for="(meta, key) in ENTERPRISE_ORG_TYPE_MAP"
              :key="key"
              :label="meta.label"
              :value="key"
              :disabled="!isOrgTypeAllowed(key as EnterpriseOrgType)"
            />
          </el-select>
        </el-form-item>

        <el-form-item label="单位编码" prop="code">
          <el-input
            ref="codeInputRef"
            v-model="form.code"
            placeholder="自动生成或手动输入，如 HN-HD-F04"
            maxlength="32"
            clearable
            @input="codeManuallyEdited = true"
          >
            <template v-if="!isEdit" #suffix>
              <el-tooltip content="按上级前缀与同级序号自动生成编码" placement="top">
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

        <el-form-item label="单位名称" prop="name" class="sm:col-span-2">
          <el-input
            ref="nameInputRef"
            v-model="form.name"
            placeholder="如 苏州高新第一工厂"
            maxlength="60"
            clearable
          />
        </el-form-item>

        <el-form-item label="主要用能类型" prop="energyTypes" class="sm:col-span-2">
          <el-checkbox-group v-model="form.energyTypes" class="ems-energy-grid">
            <el-checkbox
              v-for="(meta, key) in ENERGY_TYPE_MAP"
              :key="key"
              :value="key"
            >
              {{ meta.label }}
            </el-checkbox>
          </el-checkbox-group>
        </el-form-item>

        <el-form-item label="能源负责人" prop="contactName">
          <el-select
            v-model="form.contactName"
            filterable
            allow-create
            default-first-option
            clearable
            placeholder="选择已有人员或输入姓名"
            class="w-full"
            @change="handleContactSelect"
          >
            <el-option
              v-for="person in contactOptions"
              :key="person.name"
              :label="person.name"
              :value="person.name"
            >
              <div class="flex items-center justify-between gap-2">
                <span>{{ person.name }}</span>
                <span v-if="person.phone" class="text-[12px] font-mono text-[var(--ems-text-muted)] tnum">
                  {{ person.phone }}
                </span>
              </div>
            </el-option>
          </el-select>
        </el-form-item>

        <el-form-item label="联系电话" prop="contactPhone">
          <el-input
            v-model="form.contactPhone"
            placeholder="选择负责人自动带出或手动填写"
            maxlength="20"
            clearable
          />
        </el-form-item>
      </div>

      <!-- 低频补充档案与配置（默认折叠） -->
      <div class="border-t border-[var(--ems-border)] mt-3 pt-3.5">
        <button
          type="button"
          class="w-full flex items-center justify-between py-1 text-left group"
          @click="showAdvanced = !showAdvanced"
        >
          <span class="text-[13px] font-medium text-[var(--ems-text-regular)] group-hover:text-[var(--ems-text-primary)]">
            更多配置与补充档案
            <span
              v-if="filledAdvancedCount > 0"
              class="ml-1.5 text-[12px] font-normal text-[var(--ems-text-muted)] tnum"
            >
              已填 {{ filledAdvancedCount }} 项
            </span>
          </span>
          <span
            class="inline-flex items-center gap-1 text-[12px] text-[var(--ems-text-secondary)] group-hover:text-[var(--ems-text-primary)] transition-colors shrink-0"
          >
            <span>{{ showAdvanced ? '收起' : '展开' }}</span>
            <ChevronDown
              :size="14"
              :stroke-width="1.6"
              class="transition-transform duration-150"
              :class="{ 'rotate-180': showAdvanced }"
            />
          </span>
        </button>

        <div v-show="showAdvanced" class="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-x-4">
          <el-form-item label="所属行业" prop="industry">
            <el-select
              v-model="form.industry"
              placeholder="请选择所属行业"
              clearable
              class="w-full"
            >
              <el-option v-for="ind in INDUSTRY_OPTIONS" :key="ind" :label="ind" :value="ind" />
            </el-select>
          </el-form-item>

          <el-form-item label="用能单位等级" prop="unitLevel">
            <el-select v-model="form.unitLevel" placeholder="请选择等级" clearable class="w-full">
              <el-option
                v-for="(meta, key) in UNIT_LEVEL_MAP"
                :key="key"
                :label="meta.label"
                :value="key"
              />
            </el-select>
          </el-form-item>

          <el-form-item label="年度能耗指标（tce / 年）" prop="annualQuotaTce">
            <el-input-number
              v-model="form.annualQuotaTce"
              :min="0"
              :max="9999999"
              :step="500"
              :value-on-clear="undefined"
              placeholder="未设置"
              controls-position="right"
              class="!w-full"
            />
          </el-form-item>

          <el-form-item label="统一信用代码" prop="creditCode">
            <el-input
              v-model="form.creditCode"
              placeholder="18 位统一社会信用代码"
              maxlength="18"
              clearable
            />
          </el-form-item>

          <el-form-item label="行政区划" prop="region">
            <el-cascader
              v-model="regionPath"
              :options="CHINA_REGION_OPTIONS"
              :props="{ value: 'value', label: 'label', children: 'children', expandTrigger: 'hover' }"
              filterable
              clearable
              placeholder="请选择省 / 市"
              class="!w-full"
            />
          </el-form-item>

          <el-form-item label="显示排序" prop="sort">
            <el-input-number
              v-model="form.sort"
              :min="1"
              :max="999"
              controls-position="right"
              class="!w-full"
            />
          </el-form-item>

          <el-form-item label="详细地址" prop="address" class="sm:col-span-2">
            <el-input
              v-model="form.address"
              placeholder="厂区或办公详细地址"
              maxlength="120"
              clearable
            />
          </el-form-item>

          <el-form-item label="备注" prop="remark" class="sm:col-span-2 !mb-0">
            <el-input
              v-model="form.remark"
              type="textarea"
              :rows="2"
              placeholder="记录厂区工艺或计量接入备注"
              maxlength="200"
              show-word-limit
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
import { ChevronDown, Sparkles } from 'lucide-vue-next'
import {
  ENERGY_TYPE_MAP,
  ENTERPRISE_ORG_TYPE_MAP,
  INDUSTRY_OPTIONS,
  UNIT_LEVEL_MAP,
  type EnergyType,
  type EnergyUnitLevel,
  type Enterprise,
  type EnterpriseOrgType,
  type EnterpriseTreeNode,
  type IndustryType,
  type SafeUser
} from '@/types/system'
import { createEnterprise, getAllEnterprises, updateEnterprise } from '@/api/enterprise'
import { getAllUsers } from '@/api/user'
import {
  CHINA_REGION_OPTIONS,
  formatRegionFromPath,
  parseRegionToPath
} from '@/constants/regions'

interface TreeOption {
  id: string
  name: string
  disabled?: boolean
  children?: TreeOption[]
}

const props = defineProps<{
  modelValue: boolean
  enterpriseTree: EnterpriseTreeNode[]
  record: Enterprise | null
  defaultParentId?: string
  defaultOrgType?: EnterpriseOrgType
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
const drawerTitle = computed(() => {
  if (isEdit.value) return '编辑单位'
  if (props.defaultParentId && props.defaultParentId !== '0') return '新增下级单位'
  return '新增单位'
})

const formRef = ref<FormInstance>()
const nameInputRef = ref<{ focus: () => void }>()
const submitting = ref(false)
const continueMode = ref(false)
const showAdvanced = ref(false)

const allEnterprises = ref<Enterprise[]>([])
const allUsers = ref<SafeUser[]>([])

const codeManuallyEdited = ref(false)
const initialSnapshot = ref('')

interface EnterpriseFormState {
  parentId: string
  orgType: EnterpriseOrgType
  name: string
  code: string
  creditCode: string
  industry: IndustryType | ''
  unitLevel: EnergyUnitLevel | ''
  energyTypes: EnergyType[]
  annualQuotaTce: number | undefined
  region: string
  address: string
  contactName: string
  contactPhone: string
  sort: number
  remark: string
}

function getEmptyForm(): EnterpriseFormState {
  return {
    parentId: props.defaultParentId || '0',
    orgType:
      props.defaultOrgType ||
      (props.defaultParentId && props.defaultParentId !== '0' ? 'factory' : 'group'),
    name: '',
    code: '',
    creditCode: '',
    industry: '',
    unitLevel: '',
    energyTypes: [],
    annualQuotaTce: undefined,
    region: '',
    address: '',
    contactName: '',
    contactPhone: '',
    sort: 1,
    remark: ''
  }
}

const form = reactive<EnterpriseFormState>(getEmptyForm())

const regionPath = computed<string[]>({
  get: () => parseRegionToPath(form.region),
  set: (val) => {
    form.region = formatRegionFromPath(val)
  }
})

function serializeForm(): string {
  return JSON.stringify(form)
}

const isDirty = computed(() => Boolean(initialSnapshot.value) && serializeForm() !== initialSnapshot.value)

const filledAdvancedCount = computed(() => {
  let count = 0
  if (form.industry) count += 1
  if (form.unitLevel) count += 1
  if (form.annualQuotaTce !== undefined && form.annualQuotaTce !== null) count += 1
  if (form.creditCode.trim()) count += 1
  if (form.region.trim()) count += 1
  if (form.address.trim()) count += 1
  if (form.remark.trim()) count += 1
  return count
})

const hasChildrenWhenEditing = computed(() => {
  if (!props.record) return false
  return allEnterprises.value.some((e) => e.parentId === props.record?.id)
})

const hasExistingRootGroup = computed(() =>
  allEnterprises.value.some((e) => e.parentId === '0' && e.id !== props.record?.id)
)

function isOrgTypeAllowed(type: EnterpriseOrgType): boolean {
  if (form.parentId === '0') {
    return type === 'group'
  }
  if (type === 'group') return false
  if (hasChildrenWhenEditing.value && (type === 'factory' || type === 'park')) {
    return false
  }
  return true
}

const contactOptions = computed(() => {
  const map = new Map<string, { name: string; phone: string }>()
  for (const u of allUsers.value) {
    if (u.realName && !map.has(u.realName)) {
      map.set(u.realName, { name: u.realName, phone: u.phone || '' })
    }
  }
  for (const e of allEnterprises.value) {
    if (e.contactName && !map.has(e.contactName)) {
      map.set(e.contactName, { name: e.contactName, phone: e.contactPhone || '' })
    }
  }
  return Array.from(map.values())
})

const rules: FormRules<EnterpriseFormState> = {
  parentId: [{ required: true, message: '请选择上级单位', trigger: 'change' }],
  orgType: [{ required: true, message: '请选择节点类型', trigger: 'change' }],
  name: [{ required: true, message: '请输入单位名称', trigger: 'blur' }],
  code: [
    { required: true, message: '请输入单位编码', trigger: 'blur' },
    {
      pattern: /^[A-Za-z0-9_-]{2,32}$/,
      message: '编码仅支持字母、数字、中划线或下划线',
      trigger: 'blur'
    }
  ],
  energyTypes: [
    {
      type: 'array',
      required: true,
      min: 1,
      message: '请至少选择一种主要用能类型',
      trigger: 'change'
    }
  ],
  contactName: [{ required: true, message: '请选择或输入能源负责人', trigger: 'change' }],
  creditCode: [
    {
      validator: (_rule, val: string, cb) => {
        if (!val || !val.trim()) return cb()
        if (!/^[0-9A-Z]{18}$/.test(val.trim().toUpperCase())) {
          cb(new Error('请输入 18 位大写字母与数字组合'))
        } else {
          cb()
        }
      },
      trigger: 'blur'
    }
  ],
  contactPhone: [
    {
      validator: (_rule, val: string, cb) => {
        if (!val || !val.trim()) return cb()
        if (!/^1[3-9]\d{9}$|^0\d{2,3}-?\d{7,8}$/.test(val.trim())) {
          cb(new Error('请输入有效的手机号或座机号码'))
        } else {
          cb()
        }
      },
      trigger: 'blur'
    }
  ]
}

function mapTreeOptions(
  nodes: EnterpriseTreeNode[],
  blockedId?: string,
  parentBlocked = false
): TreeOption[] {
  return nodes.map((node) => {
    const isLeafEntity = node.orgType === 'factory' || node.orgType === 'park'
    const isDisabled =
      parentBlocked || isLeafEntity || (blockedId !== undefined && node.id === blockedId)
    return {
      id: node.id,
      name: `${node.name}（${ENTERPRISE_ORG_TYPE_MAP[node.orgType].shortLabel}）`,
      disabled: isDisabled,
      children: node.children?.length
        ? mapTreeOptions(node.children, blockedId, parentBlocked || node.id === blockedId)
        : undefined
    }
  })
}

const parentTreeOptions = computed<TreeOption[]>(() => [
  {
    id: '0',
    name: '集团根节点（顶层）',
    disabled: hasExistingRootGroup.value && props.record?.parentId !== '0',
    children: mapTreeOptions(props.enterpriseTree, props.record?.id)
  }
])

function computeNextSort(parentId: string): number {
  const siblings = allEnterprises.value.filter((e) => e.parentId === parentId)
  if (!siblings.length) return 1
  return Math.max(...siblings.map((s) => s.sort || 0)) + 1
}

function generateSuggestedCode(parentId: string, orgType: EnterpriseOrgType): string {
  const existingCodes = new Set(allEnterprises.value.map((e) => e.code.toUpperCase()))
  const parent = allEnterprises.value.find((e) => e.id === parentId)
  const rawBase = parent ? parent.code.replace(/-(GROUP|SUB)$/i, '') : 'HN'
  const typeTagMap: Record<EnterpriseOrgType, string> = {
    group: 'GROUP',
    subsidiary: 'SUB',
    factory: 'F',
    park: 'PARK'
  }
  const tag = typeTagMap[orgType]
  let seq = allEnterprises.value.filter((e) => e.parentId === parentId && e.orgType === orgType).length + 1
  while (seq < 999) {
    const candidate =
      orgType === 'group'
        ? `${rawBase}-${tag}`
        : `${rawBase}-${tag}${String(seq).padStart(2, '0')}`
    if (!existingCodes.has(candidate.toUpperCase())) {
      return candidate.toUpperCase()
    }
    seq += 1
  }
  return `${rawBase}-${tag}${Date.now().toString().slice(-3)}`
}

function applySuggestedCode(force = false) {
  if (isEdit.value) return
  if (!force && codeManuallyEdited.value) return
  form.code = generateSuggestedCode(form.parentId, form.orgType)
  if (force) codeManuallyEdited.value = false
}

function handleParentChange(parentId: string) {
  if (!isOrgTypeAllowed(form.orgType)) {
    form.orgType = parentId === '0' ? 'group' : 'factory'
  }
  if (!isEdit.value) {
    form.sort = computeNextSort(parentId)
    applySuggestedCode(false)
  }
}

function handleOrgTypeChange() {
  if (!isEdit.value) {
    applySuggestedCode(false)
  }
}

function handleContactSelect(name: string) {
  if (!name) return
  const match = contactOptions.value.find((p) => p.name === name)
  if (match?.phone) {
    form.contactPhone = match.phone
  }
}

async function initFormState() {
  const [ents, users] = await Promise.all([getAllEnterprises(), getAllUsers()])
  allEnterprises.value = ents
  allUsers.value = users

  showAdvanced.value = false
  codeManuallyEdited.value = false

  if (props.record) {
    Object.assign(form, {
      parentId: props.record.parentId,
      orgType: props.record.orgType,
      name: props.record.name,
      code: props.record.code,
      creditCode: props.record.creditCode ?? '',
      industry: props.record.industry ?? '',
      unitLevel: props.record.unitLevel ?? '',
      energyTypes: [...props.record.energyTypes],
      annualQuotaTce: props.record.annualQuotaTce ?? undefined,
      region: props.record.region ?? '',
      address: props.record.address ?? '',
      contactName: props.record.contactName,
      contactPhone: props.record.contactPhone ?? '',
      sort: props.record.sort,
      remark: props.record.remark ?? ''
    })
  } else {
    const init = getEmptyForm()
    if (init.parentId === '0' && ents.some((e) => e.parentId === '0')) {
      init.parentId = ents.find((e) => e.parentId === '0')?.id || '0'
      init.orgType = 'factory'
    }
    if (init.parentId !== '0' && init.orgType === 'group') {
      init.orgType = 'factory'
    }
    Object.assign(form, init)
    form.sort = computeNextSort(form.parentId)
    applySuggestedCode(true)
  }

  await nextTick()
  formRef.value?.clearValidate()
  initialSnapshot.value = serializeForm()
}

watch(
  () => [props.modelValue, props.record, props.defaultParentId, props.defaultOrgType] as const,
  ([open]) => {
    if (open) {
      initFormState()
    }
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
    const payload = {
      parentId: form.parentId || '0',
      orgType: form.orgType,
      name: form.name.trim(),
      code: form.code.trim().toUpperCase(),
      creditCode: form.creditCode.trim().toUpperCase() || undefined,
      industry: form.industry || undefined,
      unitLevel: form.unitLevel || undefined,
      energyTypes: [...form.energyTypes],
      annualQuotaTce:
        form.annualQuotaTce === undefined || form.annualQuotaTce === null
          ? undefined
          : Number(form.annualQuotaTce),
      region: form.region.trim() || undefined,
      address: form.address.trim() || undefined,
      contactName: form.contactName.trim(),
      contactPhone: form.contactPhone.trim() || undefined,
      sort: form.sort,
      status: props.record ? props.record.status : (1 as const),
      remark: form.remark.trim() || undefined
    }

    if (props.record) {
      await updateEnterprise(props.record.id, payload)
      ElMessage.success('单位信息已更新')
      initialSnapshot.value = serializeForm()
      visible.value = false
      emit('saved')
    } else {
      await createEnterprise(payload)
      ElMessage.success(`「${payload.name}」创建成功`)
      emit('saved')

      if (keepOpen) {
        allEnterprises.value = await getAllEnterprises()
        form.name = ''
        form.creditCode = ''
        form.address = ''
        form.annualQuotaTce = undefined
        form.remark = ''
        form.sort = computeNextSort(form.parentId)
        codeManuallyEdited.value = false
        applySuggestedCode(true)
        await nextTick()
        formRef.value?.clearValidate()
        initialSnapshot.value = serializeForm()
        nameInputRef.value?.focus()
      } else {
        initialSnapshot.value = serializeForm()
        visible.value = false
      }
    }
  } catch (err) {
    ElMessage.error(err instanceof Error ? err.message : '操作失败')
  } finally {
    submitting.value = false
    continueMode.value = false
  }
}
</script>
