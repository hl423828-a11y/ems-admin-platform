<template>
  <Drawer
    v-model="visible"
    :title="drawerTitle"
    size="500px"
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
        <el-form-item label="上级空间区域" prop="parentId" class="sm:col-span-2">
          <el-tree-select
            v-model="form.parentId"
            :data="parentTreeOptions"
            :props="{ label: 'name', value: 'id', children: 'children', disabled: 'disabled' }"
            check-strictly
            default-expand-all
            placeholder="请选择上级区域"
            class="w-full"
            @change="handleParentChange"
          />
        </el-form-item>

        <el-form-item label="区域类型" prop="areaType">
          <el-select
            v-model="form.areaType"
            placeholder="请选择区域类型"
            class="w-full"
            @change="handleTypeChange"
          >
            <el-option
              v-for="(meta, key) in AREA_TYPE_MAP"
              :key="key"
              :label="meta.label"
              :value="key"
            />
          </el-select>
        </el-form-item>

        <el-form-item label="区域编码" prop="code">
          <el-input
            v-model="form.code"
            placeholder="如 F01-A-WEST"
            maxlength="32"
            clearable
            @input="codeManuallyEdited = true"
          >
            <template v-if="!isEdit" #suffix>
              <el-tooltip content="自动生成区域编码" placement="top">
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

        <el-form-item label="区域名称" prop="name" class="sm:col-span-2">
          <el-input
            ref="nameInputRef"
            v-model="form.name"
            placeholder="如 东区厂房（冲压/焊装）"
            maxlength="40"
            clearable
          />
        </el-form-item>

        <el-form-item label="建筑面积 (㎡)" prop="floorAreaSqm">
          <el-input-number
            v-model="form.floorAreaSqm"
            :min="0"
            :max="999999"
            :step="100"
            controls-position="right"
            placeholder="选填"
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

        <el-form-item label="备注说明" prop="remark" class="sm:col-span-2 !mb-0">
          <el-input
            v-model="form.remark"
            type="textarea"
            :rows="3"
            maxlength="120"
            show-word-limit
            placeholder="选填，记录厂房用途或覆盖工艺范围"
          />
        </el-form-item>
      </div>
    </el-form>
  </Drawer>
</template>

<script setup lang="ts">
import { computed, nextTick, reactive, ref, watch } from 'vue'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import { Sparkles } from 'lucide-vue-next'
import {
  AREA_TYPE_MAP,
  type AreaNode,
  type AreaTreeNode,
  type AreaType
} from '@/types/energyConfig'
import { createArea, getAllAreas, updateArea } from '@/api/energyConfig'

interface TreeOption {
  id: string
  name: string
  disabled?: boolean
  children?: TreeOption[]
}

const props = defineProps<{
  modelValue: boolean
  enterpriseId: string
  enterpriseCode?: string
  areaTree: AreaTreeNode[]
  record: AreaNode | null
  defaultParentId?: string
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
  if (isEdit.value) return '编辑空间区域'
  if (props.defaultParentId && props.defaultParentId !== '0') return '新增下级区域'
  return '新增空间区域'
})

const formRef = ref<FormInstance>()
const nameInputRef = ref<{ focus: () => void }>()
const submitting = ref(false)
const continueMode = ref(false)
const codeManuallyEdited = ref(false)
const initialSnapshot = ref('')
const factoryAreas = ref<AreaNode[]>([])

interface AreaFormState {
  parentId: string
  name: string
  code: string
  areaType: AreaType
  floorAreaSqm: number | undefined
  sort: number
  remark: string
}

function getEmptyForm(): AreaFormState {
  return {
    parentId: props.defaultParentId || '0',
    name: '',
    code: '',
    areaType: props.defaultParentId && props.defaultParentId !== '0' ? 'line' : 'building',
    floorAreaSqm: undefined,
    sort: 1,
    remark: ''
  }
}

const form = reactive<AreaFormState>(getEmptyForm())

const isDirty = computed(
  () => Boolean(initialSnapshot.value) && JSON.stringify(form) !== initialSnapshot.value
)

const rules: FormRules<AreaFormState> = {
  parentId: [{ required: true, message: '请选择上级区域', trigger: 'change' }],
  areaType: [{ required: true, message: '请选择区域类型', trigger: 'change' }],
  name: [{ required: true, message: '请输入区域名称', trigger: 'blur' }],
  code: [
    { required: true, message: '请输入区域编码', trigger: 'blur' },
    {
      pattern: /^[A-Za-z0-9_-]{2,32}$/,
      message: '编码仅支持字母、数字、中划线或下划线',
      trigger: 'blur'
    }
  ]
}

function mapTreeOptions(
  nodes: AreaTreeNode[],
  blockedId?: string,
  parentBlocked = false
): TreeOption[] {
  return nodes.map((node) => {
    const isDisabled = parentBlocked || (blockedId !== undefined && node.id === blockedId)
    return {
      id: node.id,
      name: `${node.name}（${AREA_TYPE_MAP[node.areaType].label}）`,
      disabled: isDisabled,
      children: node.children?.length
        ? mapTreeOptions(node.children, blockedId, isDisabled)
        : undefined
    }
  })
}

const parentTreeOptions = computed<TreeOption[]>(() => [
  {
    id: '0',
    name: '顶级区域（直属当前工厂）',
    children: mapTreeOptions(props.areaTree, props.record?.id)
  }
])

function computeNextSort(parentId: string): number {
  const siblings = factoryAreas.value.filter((a) => a.parentId === parentId)
  if (!siblings.length) return 1
  return Math.max(...siblings.map((s) => s.sort || 0)) + 1
}

function resolvePrefix(): string {
  const code = (props.enterpriseCode || '').trim().toUpperCase()
  if (!code) return 'AREA'
  const parts = code.split('-').filter(Boolean)
  return parts[parts.length - 1] || code
}

function generateSuggestedCode(areaType: AreaType): string {
  const prefix = resolvePrefix()
  const tagMap: Record<AreaType, string> = {
    building: 'BLD',
    zone: 'ZN',
    line: 'LN',
    utility: 'UTL',
    outdoor: 'OUT'
  }
  const tag = tagMap[areaType]
  const existing = new Set(factoryAreas.value.map((a) => a.code.toUpperCase()))
  let seq = factoryAreas.value.filter((a) => a.areaType === areaType).length + 1
  while (seq < 999) {
    const candidate = `${prefix}-A-${tag}${String(seq).padStart(2, '0')}`
    if (!existing.has(candidate)) return candidate
    seq += 1
  }
  return `${prefix}-A-${Date.now().toString().slice(-3)}`
}

function applySuggestedCode(force = false) {
  if (isEdit.value) return
  if (!force && codeManuallyEdited.value) return
  form.code = generateSuggestedCode(form.areaType)
  if (force) codeManuallyEdited.value = false
}

function handleParentChange(parentId: string) {
  if (isEdit.value) return
  form.sort = computeNextSort(parentId)
  if (parentId !== '0' && form.areaType === 'building') {
    form.areaType = 'line'
    applySuggestedCode(false)
  }
}

function handleTypeChange() {
  if (!isEdit.value) applySuggestedCode(false)
}

async function initForm() {
  factoryAreas.value = await getAllAreas(props.enterpriseId)
  codeManuallyEdited.value = false

  if (props.record) {
    Object.assign(form, {
      parentId: props.record.parentId,
      name: props.record.name,
      code: props.record.code,
      areaType: props.record.areaType,
      floorAreaSqm: props.record.floorAreaSqm,
      sort: props.record.sort,
      remark: props.record.remark || ''
    })
  } else {
    Object.assign(form, getEmptyForm())
    form.sort = computeNextSort(form.parentId)
    applySuggestedCode(true)
  }

  await nextTick()
  formRef.value?.clearValidate()
  initialSnapshot.value = JSON.stringify(form)
}

watch(
  () => [props.modelValue, props.record, props.defaultParentId, props.enterpriseId] as const,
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
    const payload = {
      enterpriseId: props.enterpriseId,
      parentId: form.parentId || '0',
      name: form.name.trim(),
      code: form.code.trim().toUpperCase(),
      areaType: form.areaType,
      floorAreaSqm: form.floorAreaSqm || undefined,
      sort: form.sort,
      status: props.record ? props.record.status : (1 as const),
      remark: form.remark.trim() || undefined
    }

    if (props.record) {
      await updateArea(props.record.id, payload)
      ElMessage.success('空间区域已更新')
      initialSnapshot.value = JSON.stringify(form)
      visible.value = false
      emit('saved')
    } else {
      await createArea(payload)
      ElMessage.success(`空间区域「${payload.name}」创建成功`)
      emit('saved')

      if (keepOpen) {
        factoryAreas.value = await getAllAreas(props.enterpriseId)
        form.name = ''
        form.remark = ''
        form.sort = computeNextSort(form.parentId)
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
