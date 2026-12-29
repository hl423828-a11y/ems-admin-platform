<template>
  <Drawer
    v-model="visible"
    :title="isEdit ? '编辑用户' : '新增用户'"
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
      <!-- 1. 账号信息 -->
      <div class="text-[12px] font-medium text-[var(--ems-text-secondary)] mb-3">
        账号信息
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
        <el-form-item label="登录账号" prop="username">
          <el-input
            ref="usernameInputRef"
            v-model="form.username"
            :disabled="isBuiltinAdmin"
            placeholder="字母或数字，如 zhangsan"
            maxlength="32"
            clearable
          />
        </el-form-item>

        <el-form-item label="真实姓名" prop="realName">
          <el-input v-model="form.realName" placeholder="请输入员工姓名" maxlength="20" clearable />
        </el-form-item>

        <el-form-item label="岗位职务" prop="title" class="sm:col-span-2">
          <el-select
            v-model="form.title"
            filterable
            allow-create
            default-first-option
            clearable
            placeholder="选择常见岗位或手动输入"
            class="w-full"
          >
            <el-option v-for="t in COMMON_TITLES" :key="t" :label="t" :value="t" />
          </el-select>
        </el-form-item>

        <div
          v-if="!isEdit"
          class="sm:col-span-2 mb-3 px-3 py-2 rounded-[6px] bg-[var(--ems-surface-subtle)] border border-[var(--ems-border)] text-[12.5px] text-[var(--ems-text-secondary)]"
        >
          新账号将自动使用系统默认密码
          <span class="font-mono font-medium text-[var(--ems-text-primary)] tnum">{{ DEFAULT_USER_PASSWORD }}</span>，首次登录须强制修改。
        </div>
      </div>

      <!-- 2. 行政归属 -->
      <div class="border-t border-[var(--ems-border)] my-4" />
      <div class="text-[12px] font-medium text-[var(--ems-text-secondary)] mb-3">
        行政归属
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
        <el-form-item label="归属工厂 / 单位" prop="enterpriseId">
          <el-tree-select
            v-model="form.enterpriseId"
            :data="enterpriseTreeOptions"
            :props="{ label: 'name', value: 'id', children: 'children', disabled: 'disabled' }"
            check-strictly
            default-expand-all
            placeholder="请选择归属单位"
            class="w-full"
            @change="handleEnterpriseChange"
          />
        </el-form-item>

        <el-form-item label="归属部门 / 车间" prop="deptId">
          <el-tree-select
            v-model="form.deptId"
            :data="deptTreeOptions"
            :props="{ label: 'name', value: 'id', children: 'children', disabled: 'disabled' }"
            check-strictly
            default-expand-all
            clearable
            :placeholder="deptTreeOptions.length ? '请选择归属部门' : '当前单位暂无部门'"
            class="w-full"
          />
        </el-form-item>
      </div>

      <!-- 3. 角色与数据权限（三权正交） -->
      <div class="border-t border-[var(--ems-border)] my-4" />
      <div class="text-[12px] font-medium text-[var(--ems-text-secondary)] mb-3">
        角色与数据权限
      </div>

      <div class="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
        <el-form-item label="业务角色" prop="roleId" class="sm:col-span-2">
          <el-select
            v-model="form.roleId"
            :disabled="isBuiltinAdmin"
            placeholder="请选择业务角色"
            class="w-full"
            @change="handleRoleChange"
          >
            <el-option
              v-for="role in roles"
              :key="role.id"
              :label="role.status === 0 ? `${role.name}（已停用）` : role.name"
              :value="role.id"
              :disabled="role.status === 0"
            >
              <div class="flex items-center justify-between gap-2">
                <span>{{ role.name }}{{ role.status === 0 ? '（已停用）' : '' }}</span>
                <span class="text-[12px] font-mono text-[var(--ems-text-muted)]">
                  {{ role.code }}
                </span>
              </div>
            </el-option>
          </el-select>
        </el-form-item>

        <el-form-item label="数据权限" prop="dataScope" class="sm:col-span-2">
          <el-select
            v-model="form.dataScope"
            :disabled="isBuiltinAdmin"
            class="w-full"
            @change="handleDataScopeChange"
          >
            <el-option
              v-for="opt in availableDataScopes"
              :key="opt.value"
              :label="opt.label"
              :value="opt.value"
            >
              <div class="flex items-center justify-between gap-3">
                <span>{{ opt.label }}</span>
                <span class="text-[12px] text-[var(--ems-text-muted)] truncate max-w-[260px]">
                  {{ opt.desc }}
                </span>
              </div>
            </el-option>
          </el-select>
        </el-form-item>

        <el-form-item
          v-if="form.dataScope === 'CUSTOM_FACTORY'"
          label="指定授权工厂"
          prop="customFactoryIds"
          class="sm:col-span-2"
        >
          <el-tree-select
            v-model="form.customFactoryIds"
            :data="enterpriseTreeOptions"
            :props="{ label: 'name', value: 'id', children: 'children', disabled: 'disabled' }"
            multiple
            show-checkbox
            check-strictly
            default-expand-all
            collapse-tags
            collapse-tags-tooltip
            placeholder="请选择授权访问的工厂或园区"
            class="w-full"
          />
        </el-form-item>
      </div>

      <!-- 4. 低频联系方式（默认折叠） -->
      <div class="border-t border-[var(--ems-border)] mt-3 pt-3.5">
        <button
          type="button"
          class="w-full flex items-center justify-between py-1 text-left group"
          @click="showAdvanced = !showAdvanced"
        >
          <span class="text-[13px] font-medium text-[var(--ems-text-regular)] group-hover:text-[var(--ems-text-primary)]">
            更多联系方式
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
          <el-form-item label="手机号码" prop="phone" class="!mb-0">
            <el-input v-model="form.phone" placeholder="11 位手机号" maxlength="20" clearable />
          </el-form-item>

          <el-form-item label="电子邮箱" prop="email" class="!mb-0">
            <el-input
              v-model="form.email"
              :placeholder="form.username ? `如 ${form.username}@hnzz.com` : '如 user@hnzz.com'"
              maxlength="60"
              clearable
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
import {
  DATA_SCOPE_OPTIONS,
  DEFAULT_USER_PASSWORD,
  ENTERPRISE_ORG_TYPE_MAP,
  type DataScope,
  type DepartmentTreeNode,
  type Enterprise,
  type EnterpriseTreeNode,
  type Role,
  type SafeUser
} from '@/types/system'
import { getDepartmentTree } from '@/api/department'
import { createUser, updateUser } from '@/api/user'
import { useAuthStore } from '@/stores/auth'

const authStore = useAuthStore()

const COMMON_TITLES = [
  '工厂能源管理员',
  '车间能源专员',
  '动力站运维班长',
  '安环能源主管',
  '集团能源审计专员',
  '设备运维工程师'
]

interface TreeOption {
  id: string
  name: string
  disabled?: boolean
  children?: TreeOption[]
}

const props = defineProps<{
  modelValue: boolean
  enterprises: Enterprise[]
  enterpriseTree: EnterpriseTreeNode[]
  roles: Role[]
  record: SafeUser | null
  defaultEnterpriseId?: string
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
const isBuiltinAdmin = computed(() => props.record?.id === 'user-admin')

const formRef = ref<FormInstance>()
const usernameInputRef = ref<{ focus: () => void }>()
const submitting = ref(false)
const continueMode = ref(false)
const showAdvanced = ref(false)
const deptTree = ref<DepartmentTreeNode[]>([])
const initialSnapshot = ref('')

interface UserFormState {
  username: string
  realName: string
  title: string
  enterpriseId: string
  deptId: string
  roleId: string
  dataScope: DataScope
  customFactoryIds: string[]
  phone: string
  email: string
}

function getEmptyForm(): UserFormState {
  const defaultEnt =
    props.defaultEnterpriseId && props.defaultEnterpriseId !== 'ALL'
      ? props.defaultEnterpriseId
      : props.enterprises.find((e) => e.status === 1)?.id || props.enterprises[0]?.id || ''
  const defaultRole =
    props.roles.find((r) => !r.isBuiltin && r.status === 1)?.id ||
    props.roles.find((r) => r.status === 1)?.id ||
    ''
  const opScope = authStore.effectiveDataScope.scope
  const defaultScope: DataScope =
    opScope === 'DEPT'
      ? 'DEPT'
      : opScope === 'CUSTOM_FACTORY'
        ? 'CUSTOM_FACTORY'
        : 'FACTORY_AND_CHILD'

  return {
    username: '',
    realName: '',
    title: '',
    enterpriseId: defaultEnt,
    deptId: '',
    roleId: defaultRole,
    dataScope: defaultScope,
    customFactoryIds: [],
    phone: '',
    email: ''
  }
}

const availableDataScopes = computed(() => {
  const opScope = authStore.effectiveDataScope.scope
  if (opScope === 'ALL') return DATA_SCOPE_OPTIONS
  if (opScope === 'FACTORY_AND_CHILD') {
    return DATA_SCOPE_OPTIONS.filter((o) => o.value !== 'ALL')
  }
  if (opScope === 'CUSTOM_FACTORY') {
    return DATA_SCOPE_OPTIONS.filter(
      (o) => o.value === 'CUSTOM_FACTORY' || o.value === 'DEPT'
    )
  }
  return DATA_SCOPE_OPTIONS.filter((o) => o.value === 'DEPT')
})

const form = reactive<UserFormState>(getEmptyForm())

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

const rules = computed<FormRules<UserFormState>>(() => ({
  username: [
    { required: true, message: '请输入登录账号', trigger: 'blur' },
    {
      pattern: /^[a-zA-Z0-9_.-]{3,32}$/,
      message: '账号需为 3-32 位字母、数字、点、下划线或中划线',
      trigger: 'blur'
    }
  ],
  realName: [{ required: true, message: '请输入真实姓名', trigger: 'blur' }],
  title: [{ required: true, message: '请选择或输入岗位职务', trigger: 'change' }],
  enterpriseId: [{ required: true, message: '请选择归属工厂或单位', trigger: 'change' }],
  deptId:
    form.dataScope === 'DEPT'
      ? [{ required: true, message: '仅本部门数据权限必须指定归属部门', trigger: 'change' }]
      : [],
  roleId: [{ required: true, message: '请选择业务角色', trigger: 'change' }],
  dataScope: [{ required: true, message: '请选择数据权限范围', trigger: 'change' }],
  customFactoryIds:
    form.dataScope === 'CUSTOM_FACTORY'
      ? [
          {
            type: 'array',
            required: true,
            min: 1,
            message: '指定工厂模式请至少选择一个工厂或园区',
            trigger: 'change'
          }
        ]
      : [],
  phone: [
    {
      validator: (_rule, val: string, cb) => {
        if (!val || !val.trim()) return cb()
        if (!/^1[3-9]\d{9}$/.test(val.trim())) {
          cb(new Error('请输入有效的 11 位手机号码'))
        } else {
          cb()
        }
      },
      trigger: 'blur'
    }
  ],
  email: [{ type: 'email', message: '电子邮箱格式不正确', trigger: 'blur' }]
}))

function mapEntTree(nodes: EnterpriseTreeNode[]): TreeOption[] {
  return nodes.map((n) => ({
    id: n.id,
    name: `${n.name}（${ENTERPRISE_ORG_TYPE_MAP[n.orgType].shortLabel}${n.status === 0 ? ' · 已停用' : ''}）`,
    disabled: n.status === 0,
    children: n.children?.length ? mapEntTree(n.children) : undefined
  }))
}

const enterpriseTreeOptions = computed<TreeOption[]>(() => mapEntTree(props.enterpriseTree))

function mapDeptTree(nodes: DepartmentTreeNode[]): TreeOption[] {
  return nodes.map((n) => ({
    id: n.id,
    name: n.status === 0 ? `${n.name}（已停用）` : n.name,
    disabled: n.status === 0,
    children: n.children?.length ? mapDeptTree(n.children) : undefined
  }))
}

const deptTreeOptions = computed<TreeOption[]>(() => mapDeptTree(deptTree.value))

async function loadDeptTree(enterpriseId: string) {
  if (!enterpriseId) {
    deptTree.value = []
    return
  }
  deptTree.value = await getDepartmentTree({ enterpriseId })
}

async function handleEnterpriseChange(entId: string) {
  form.deptId = ''
  await loadDeptTree(entId)
  // 若该单位下仅有唯一顶级部门且无子部门，自动带出减少一次点击
  if (deptTree.value.length === 1 && !deptTree.value[0].children?.length) {
    form.deptId = deptTree.value[0].id
  }
}

function handleRoleChange(roleId: string) {
  const target = props.roles.find((r) => r.id === roleId)
  if (target?.code === 'super_admin' && form.dataScope !== 'ALL') {
    form.dataScope = 'ALL'
    form.customFactoryIds = []
  }
}

function handleDataScopeChange(scope: DataScope) {
  if (scope !== 'CUSTOM_FACTORY') {
    form.customFactoryIds = []
  }
  nextTick(() => {
    formRef.value?.validateField('deptId').catch(() => {})
  })
}

async function initFormState() {
  showAdvanced.value = false
  if (props.record) {
    Object.assign(form, {
      username: props.record.username,
      realName: props.record.realName,
      title: props.record.title,
      enterpriseId: props.record.enterpriseId,
      deptId: props.record.deptId,
      roleId: props.record.roleId,
      dataScope: props.record.dataScope || 'FACTORY_AND_CHILD',
      customFactoryIds: [...(props.record.customFactoryIds || [])],
      phone: props.record.phone ?? '',
      email: props.record.email ?? ''
    })
    await loadDeptTree(props.record.enterpriseId)
  } else {
    const init = getEmptyForm()
    Object.assign(form, init)
    await loadDeptTree(init.enterpriseId)
  }

  await nextTick()
  formRef.value?.clearValidate()
  initialSnapshot.value = serializeForm()
}

watch(
  () => [props.modelValue, props.record, props.defaultEnterpriseId] as const,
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
    const commonPayload = {
      username: form.username.trim(),
      realName: form.realName.trim(),
      title: form.title.trim(),
      enterpriseId: form.enterpriseId,
      deptId: form.deptId,
      roleId: form.roleId,
      dataScope: form.dataScope,
      customFactoryIds:
        form.dataScope === 'CUSTOM_FACTORY' ? [...form.customFactoryIds] : [],
      phone: form.phone.trim() || undefined,
      email: form.email.trim() || undefined,
      status: props.record ? props.record.status : (1 as const)
    }

    if (props.record) {
      await updateUser(props.record.id, commonPayload)
      ElMessage.success('用户信息已更新')
      initialSnapshot.value = serializeForm()
      visible.value = false
      emit('saved')
    } else {
      await createUser(commonPayload)
      ElMessage.success(
        `账号「${commonPayload.username}」创建成功，默认密码 ${DEFAULT_USER_PASSWORD}`
      )
      emit('saved')

      if (keepOpen) {
        // 保留归属工厂、部门、角色、数据权限上下文，清空个人信息即可继续录入下一个员工
        form.username = ''
        form.realName = ''
        form.phone = ''
        form.email = ''
        await nextTick()
        formRef.value?.clearValidate()
        initialSnapshot.value = serializeForm()
        usernameInputRef.value?.focus()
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
