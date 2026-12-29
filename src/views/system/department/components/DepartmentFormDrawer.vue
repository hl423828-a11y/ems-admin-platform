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
        <el-form-item label="上级部门" prop="parentId" class="sm:col-span-2">
          <el-tree-select
            v-model="form.parentId"
            :data="parentTreeOptions"
            :props="{ label: 'name', value: 'id', children: 'children', disabled: 'disabled' }"
            check-strictly
            default-expand-all
            placeholder="请选择上级部门"
            class="w-full"
            @change="handleParentChange"
          />
        </el-form-item>

        <el-form-item label="组织类型" prop="type">
          <el-select
            v-model="form.type"
            placeholder="请选择组织类型"
            class="w-full"
            @change="handleTypeChange"
          >
            <el-option
              v-for="(meta, key) in DEPT_TYPE_MAP"
              :key="key"
              :label="meta.label"
              :value="key"
            />
          </el-select>
        </el-form-item>

        <el-form-item label="部门编码" prop="code">
          <el-input
            v-model="form.code"
            placeholder="自动生成或手动输入，如 F01-WS03"
            maxlength="32"
            clearable
            @input="codeManuallyEdited = true"
          >
            <template v-if="!isEdit" #suffix>
              <el-tooltip content="按工厂前缀与类型自动生成编码" placement="top">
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

        <el-form-item label="部门名称" prop="name" class="sm:col-span-2">
          <el-input
            ref="nameInputRef"
            v-model="form.name"
            placeholder="如 冲压与焊装一车间"
            maxlength="40"
            clearable
          />
        </el-form-item>

        <el-form-item label="负责人" prop="leader" class="sm:col-span-2">
          <el-select
            v-model="form.leader"
            filterable
            allow-create
            default-first-option
            clearable
            placeholder="选择已有人员或输入姓名（选中自动带出联系方式）"
            class="w-full"
            @change="handleLeaderSelect"
          >
            <el-option
              v-for="person in leaderOptions"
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
      </div>

      <!-- 低频字段默认折叠 -->
      <div class="border-t border-[#E2E8F0] mt-3 pt-3.5">
        <button
          type="button"
          class="w-full flex items-center justify-between py-1 text-left group"
          @click="showAdvanced = !showAdvanced"
        >
          <span class="text-[13px] font-medium text-[var(--ems-text-regular)] group-hover:text-[var(--ems-text-primary)]">
            更多联系方式与设置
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
          <el-form-item label="联系电话" prop="phone">
            <el-input
              v-model="form.phone"
              placeholder="手机号或分机号"
              maxlength="20"
              clearable
            />
          </el-form-item>

          <el-form-item label="联系邮箱" prop="email">
            <el-input
              v-model="form.email"
              placeholder="如 ems@company.com"
              maxlength="60"
              clearable
            />
          </el-form-item>

          <el-form-item label="显示排序" prop="sort" class="!mb-0">
            <el-input-number
              v-model="form.sort"
              :min="1"
              :max="999"
              controls-position="right"
              class="!w-full"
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
  DEPT_TYPE_MAP,
  type Department,
  type DepartmentTreeNode,
  type DeptType,
  type SafeUser
} from '@/types/system'
import { createDepartment, getAllDepartments, updateDepartment } from '@/api/department'
import { getAllUsers } from '@/api/user'

interface TreeOption {
  id: string
  name: string
  disabled?: boolean
  children?: TreeOption[]
}

const props = defineProps<{
  modelValue: boolean
  enterpriseId: string
  enterpriseName: string
  enterpriseCode?: string
  deptTree: DepartmentTreeNode[]
  record: Department | null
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
  if (isEdit.value) return '编辑部门'
  if (props.defaultParentId && props.defaultParentId !== '0') return '新增下级部门'
  return '新增部门'
})

const formRef = ref<FormInstance>()
const nameInputRef = ref<{ focus: () => void }>()
const submitting = ref(false)
const continueMode = ref(false)
const showAdvanced = ref(false)
const codeManuallyEdited = ref(false)
const initialSnapshot = ref('')

const enterpriseDepts = ref<Department[]>([])
const allUsers = ref<SafeUser[]>([])

interface DeptFormState {
  parentId: string
  name: string
  code: string
  type: DeptType
  leader: string
  phone: string
  email: string
  sort: number
}

function getEmptyForm(): DeptFormState {
  return {
    parentId: props.defaultParentId || '0',
    name: '',
    code: '',
    type: props.defaultParentId && props.defaultParentId !== '0' ? 'workshop' : 'department',
    leader: '',
    phone: '',
    email: '',
    sort: 1
  }
}

const form = reactive<DeptFormState>(getEmptyForm())

function serializeForm(): string {
  return JSON.stringify(form)
}

const isDirty = computed(
  () => Boolean(initialSnapshot.value) && serializeForm() !== initialSnapshot.value
)

const filledAdvancedCount = computed(() => {
  let count = 0
  if (form.phone.trim()) count += 1
  if (form.email.trim()) count += 1
  return count
})

const leaderOptions = computed(() => {
  const map = new Map<string, { name: string; phone: string; email: string }>()
  // 优先展示同单位人员
  const sortedUsers = [...allUsers.value].sort((a, b) => {
    const aSame = a.enterpriseId === props.enterpriseId ? 0 : 1
    const bSame = b.enterpriseId === props.enterpriseId ? 0 : 1
    return aSame - bSame
  })
  for (const u of sortedUsers) {
    if (u.realName && !map.has(u.realName)) {
      map.set(u.realName, { name: u.realName, phone: u.phone || '', email: u.email || '' })
    }
  }
  for (const d of enterpriseDepts.value) {
    if (d.leader && !map.has(d.leader)) {
      map.set(d.leader, { name: d.leader, phone: d.phone || '', email: d.email || '' })
    }
  }
  return Array.from(map.values())
})

const rules: FormRules<DeptFormState> = {
  parentId: [{ required: true, message: '请选择上级部门', trigger: 'change' }],
  name: [{ required: true, message: '请输入部门名称', trigger: 'blur' }],
  code: [
    { required: true, message: '请输入部门编码', trigger: 'blur' },
    {
      pattern: /^[A-Za-z0-9_-]{2,32}$/,
      message: '编码仅支持字母、数字、中划线或下划线',
      trigger: 'blur'
    }
  ],
  type: [{ required: true, message: '请选择组织类型', trigger: 'change' }],
  leader: [{ required: true, message: '请选择或输入负责人', trigger: 'change' }],
  phone: [
    {
      validator: (_rule, val: string, cb) => {
        if (!val || !val.trim()) return cb()
        if (!/^1[3-9]\d{9}$|^0\d{2,3}-?\d{7,8}$/.test(val.trim())) {
          cb(new Error('请输入有效的手机号或座机号'))
        } else {
          cb()
        }
      },
      trigger: 'blur'
    }
  ],
  email: [{ type: 'email', message: '邮箱格式不正确', trigger: 'blur' }]
}

function mapTreeOptions(
  nodes: DepartmentTreeNode[],
  blockedId?: string,
  parentBlocked = false
): TreeOption[] {
  return nodes.map((node) => {
    const isDisabled = parentBlocked || (blockedId !== undefined && node.id === blockedId)
    return {
      id: node.id,
      name: `${node.name}（${DEPT_TYPE_MAP[node.type].label}）`,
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
    name: '顶级节点（无上级）',
    children: mapTreeOptions(props.deptTree, props.record?.id)
  }
])

function computeNextSort(parentId: string): number {
  const siblings = enterpriseDepts.value.filter((d) => d.parentId === parentId)
  if (!siblings.length) return 1
  return Math.max(...siblings.map((s) => s.sort || 0)) + 1
}

function resolveEnterprisePrefix(): string {
  const code = (props.enterpriseCode || '').trim().toUpperCase()
  if (!code) return 'DEPT'
  const parts = code.split('-').filter(Boolean)
  const last = parts[parts.length - 1]
  if (last === 'GROUP' || last === 'SUB') return parts[0] || 'HN'
  return last || code
}

function generateSuggestedCode(type: DeptType): string {
  const prefix = resolveEnterprisePrefix()
  const typeTagMap: Record<DeptType, string> = {
    department: 'DEPT',
    workshop: 'WS',
    utility: 'PWR'
  }
  const tag = typeTagMap[type]
  const existing = new Set(enterpriseDepts.value.map((d) => d.code.toUpperCase()))
  let seq = enterpriseDepts.value.filter((d) => d.type === type).length + 1
  while (seq < 999) {
    const candidate = `${prefix}-${tag}${String(seq).padStart(2, '0')}`
    if (!existing.has(candidate.toUpperCase())) return candidate.toUpperCase()
    seq += 1
  }
  return `${prefix}-${tag}${Date.now().toString().slice(-3)}`
}

function applySuggestedCode(force = false) {
  if (isEdit.value) return
  if (!force && codeManuallyEdited.value) return
  form.code = generateSuggestedCode(form.type)
  if (force) codeManuallyEdited.value = false
}

function handleParentChange(parentId: string) {
  if (isEdit.value) return
  form.sort = computeNextSort(parentId)
  const parent = enterpriseDepts.value.find((d) => d.id === parentId)
  if (parent && (parent.type === 'workshop' || parent.type === 'utility')) {
    form.type = parent.type
    applySuggestedCode(false)
  }
}

function handleTypeChange() {
  if (!isEdit.value) {
    applySuggestedCode(false)
  }
}

function handleLeaderSelect(name: string) {
  if (!name) return
  const match = leaderOptions.value.find((p) => p.name === name)
  if (match) {
    if (match.phone) form.phone = match.phone
    if (match.email) form.email = match.email
  }
}

async function initFormState() {
  const [allDepts, users] = await Promise.all([getAllDepartments(), getAllUsers()])
  enterpriseDepts.value = allDepts.filter((d) => d.enterpriseId === props.enterpriseId)
  allUsers.value = users

  showAdvanced.value = false
  codeManuallyEdited.value = false

  if (props.record) {
    Object.assign(form, {
      parentId: props.record.parentId,
      name: props.record.name,
      code: props.record.code,
      type: props.record.type,
      leader: props.record.leader,
      phone: props.record.phone ?? '',
      email: props.record.email ?? '',
      sort: props.record.sort
    })
  } else {
    const init = getEmptyForm()
    const parent = enterpriseDepts.value.find((d) => d.id === init.parentId)
    if (parent && (parent.type === 'workshop' || parent.type === 'utility')) {
      init.type = parent.type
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
  () => [props.modelValue, props.record, props.defaultParentId, props.enterpriseId] as const,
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
      enterpriseId: props.enterpriseId,
      parentId: form.parentId || '0',
      name: form.name.trim(),
      code: form.code.trim().toUpperCase(),
      type: form.type,
      leader: form.leader.trim(),
      phone: form.phone.trim() || undefined,
      email: form.email.trim() || undefined,
      sort: form.sort,
      status: props.record ? props.record.status : (1 as const)
    }

    if (props.record) {
      await updateDepartment(props.record.id, payload)
      ElMessage.success('部门信息已更新')
      initialSnapshot.value = serializeForm()
      visible.value = false
      emit('saved')
    } else {
      await createDepartment(payload)
      ElMessage.success(`部门「${payload.name}」创建成功`)
      emit('saved')

      if (keepOpen) {
        const allDepts = await getAllDepartments()
        enterpriseDepts.value = allDepts.filter((d) => d.enterpriseId === props.enterpriseId)
        form.name = ''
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
    ElMessage.error(err instanceof Error ? err.message : '保存失败')
  } finally {
    submitting.value = false
    continueMode.value = false
  }
}
</script>
