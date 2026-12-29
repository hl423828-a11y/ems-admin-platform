<template>
  <Drawer
    v-model="visible"
    :title="isEdit ? '编辑角色' : '新增角色'"
    size="500px"
    :confirm-text="isEdit ? '保存' : '创建'"
    :confirm-loading="submitting"
    :dirty="isDirty"
    @close="handleClose"
    @confirm="handleSubmit"
  >
    <el-form
      ref="formRef"
      :model="form"
      :rules="rules"
      label-position="top"
      class="ems-drawer-form"
    >
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
        <el-form-item label="角色名称" prop="name">
          <el-input
            v-model="form.name"
            placeholder="如 工厂能源管理员"
            maxlength="32"
            clearable
          />
        </el-form-item>

        <el-form-item label="角色编码" prop="code">
          <el-input
            v-model="form.code"
            :disabled="Boolean(record?.isBuiltin)"
            placeholder="如 factory_admin"
            maxlength="32"
            clearable
            @blur="normalizeCode"
          />
        </el-form-item>

        <el-form-item label="角色描述" prop="description" class="sm:col-span-2">
          <el-input
            v-model="form.description"
            type="textarea"
            :rows="3"
            placeholder="简述该角色对应的岗位职责与功能边界"
            maxlength="200"
            show-word-limit
          />
        </el-form-item>
      </div>

      <!-- 低频设置默认折叠 -->
      <div class="border-t border-[var(--ems-border)] mt-3 pt-3.5">
        <button
          type="button"
          class="w-full flex items-center justify-between py-1 text-left group"
          @click="showAdvanced = !showAdvanced"
        >
          <span class="text-[13px] font-medium text-[var(--ems-text-regular)] group-hover:text-[var(--ems-text-primary)]">
            更多设置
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
import { ChevronDown } from 'lucide-vue-next'
import type { Role } from '@/types/system'
import { createRole, getRoleList, updateRole } from '@/api/role'

const props = defineProps<{
  modelValue: boolean
  record: Role | null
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
const submitting = ref(false)
const showAdvanced = ref(false)
const initialSnapshot = ref('')

interface RoleFormState {
  name: string
  code: string
  sort: number
  description: string
}

function getEmptyForm(): RoleFormState {
  return {
    name: '',
    code: '',
    sort: 1,
    description: ''
  }
}

const form = reactive<RoleFormState>(getEmptyForm())

function serializeForm(): string {
  return JSON.stringify(form)
}

const isDirty = computed(
  () => Boolean(initialSnapshot.value) && serializeForm() !== initialSnapshot.value
)

const rules: FormRules<RoleFormState> = {
  name: [{ required: true, message: '请输入角色名称', trigger: 'blur' }],
  code: [
    { required: true, message: '请输入角色编码', trigger: 'blur' },
    {
      pattern: /^[a-zA-Z0-9_-]{2,32}$/,
      message: '仅支持字母、数字、下划线或中划线',
      trigger: 'blur'
    }
  ]
}

function normalizeCode() {
  if (form.code) {
    form.code = form.code.trim().toLowerCase()
  }
}

async function initFormState() {
  showAdvanced.value = false
  if (props.record) {
    Object.assign(form, {
      name: props.record.name,
      code: props.record.code,
      sort: props.record.sort,
      description: props.record.description ?? ''
    })
  } else {
    const existing = await getRoleList()
    const nextSort = existing.length ? Math.max(...existing.map((r) => r.sort || 0)) + 1 : 1
    Object.assign(form, {
      ...getEmptyForm(),
      sort: nextSort
    })
  }

  await nextTick()
  formRef.value?.clearValidate()
  initialSnapshot.value = serializeForm()
}

watch(
  () => [props.modelValue, props.record] as const,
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

async function handleSubmit() {
  if (!formRef.value) return
  try {
    await formRef.value.validate()
  } catch {
    return
  }

  submitting.value = true
  try {
    const payload = {
      name: form.name.trim(),
      code: form.code.trim().toLowerCase(),
      sort: form.sort,
      status: props.record ? props.record.status : (1 as const),
      description: form.description.trim()
    }

    if (props.record) {
      await updateRole(props.record.id, payload)
      ElMessage.success('角色信息已更新')
    } else {
      await createRole(payload)
      ElMessage.success('角色创建成功，可在列表中分配功能权限')
    }
    initialSnapshot.value = serializeForm()
    visible.value = false
    emit('saved')
  } catch (err) {
    ElMessage.error(err instanceof Error ? err.message : '操作失败')
  } finally {
    submitting.value = false
  }
}
</script>
