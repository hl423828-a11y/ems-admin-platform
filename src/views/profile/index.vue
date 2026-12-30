<template>
  <div class="space-y-4">
    <!-- 页面主标题行 -->
    <div class="flex items-center justify-between gap-3">
      <h1 class="ems-page-title">个人中心</h1>
    </div>

    <div v-if="user" class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
      <!-- 左侧：账号概览与组织权限（只读） -->
      <section class="lg:col-span-5 ems-card p-5">
        <div class="pb-4 flex items-center justify-between gap-3 border-b border-[var(--ems-border)]">
          <div class="flex items-center gap-3 min-w-0">
            <div
              class="w-10 h-10 rounded-full bg-[var(--ems-surface-muted)] border border-[var(--ems-border)] text-[var(--ems-text-regular)] text-[15px] font-semibold flex items-center justify-center shrink-0"
            >
              {{ userInitial }}
            </div>
            <div class="min-w-0">
              <div class="flex items-baseline gap-1.5 min-w-0">
                <span class="text-[15px] font-semibold text-[var(--ems-text-primary)] truncate">
                  {{ user.realName }}
                </span>
                <span class="text-[12.5px] text-[var(--ems-text-muted)] font-mono tnum shrink-0">
                  @{{ user.username }}
                </span>
              </div>
              <div class="mt-0.5 text-[12.5px] text-[var(--ems-text-secondary)] truncate">
                {{ user.title || '—' }}
              </div>
            </div>
          </div>

          <StatusBadge
            :type="user.status === 1 ? 'success' : 'danger'"
            dot
            :text="user.status === 1 ? '启用' : '停用'"
          />
        </div>

        <div class="ems-detail-list mt-1">
          <div class="ems-detail-row">
            <span class="ems-detail-label">归属企业 / 工厂</span>
            <span class="ems-detail-value">{{ enterpriseName }}</span>
          </div>
          <div class="ems-detail-row">
            <span class="ems-detail-label">归属部门 / 车间</span>
            <span class="ems-detail-value">{{ deptName }}</span>
          </div>
          <div class="ems-detail-row">
            <span class="ems-detail-label">业务角色</span>
            <span class="ems-detail-value">{{ authStore.currentRole?.name || '—' }}</span>
          </div>
          <div class="ems-detail-row">
            <span class="ems-detail-label">数据权限</span>
            <span class="ems-detail-value">
              <div>{{ dataScopeLabel }}</div>
              <div
                v-if="user.dataScope === 'CUSTOM_FACTORY' && authorizedFactoryNames.length"
                class="text-[12.5px] text-[var(--ems-text-secondary)] mt-1"
              >
                {{ authorizedFactoryNames.join('、') }}
              </div>
            </span>
          </div>
          <div class="ems-detail-row">
            <span class="ems-detail-label">最近登录</span>
            <span class="ems-detail-value text-[var(--ems-text-secondary)] tnum whitespace-nowrap">
              {{ user.lastLoginAt || '—' }}
            </span>
          </div>
          <div class="ems-detail-row">
            <span class="ems-detail-label">创建时间</span>
            <span class="ems-detail-value text-[var(--ems-text-secondary)] tnum whitespace-nowrap">
              {{ user.createdAt || '—' }}
            </span>
          </div>
        </div>
      </section>

      <!-- 右侧：基本资料编辑 + 账号安全 -->
      <div class="lg:col-span-7 space-y-4">
        <section class="ems-card p-5">
          <div class="flex items-center justify-between pb-3 mb-4 border-b border-[var(--ems-border)]">
            <h2 class="text-[15px] font-medium text-[var(--ems-text-primary)]">基本资料</h2>
          </div>

          <el-form
            ref="formRef"
            :model="form"
            :rules="rules"
            label-position="top"
            class="ems-drawer-form"
            hide-required-asterisk
          >
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
              <el-form-item label="登录账号">
                <el-input :model-value="user.username" disabled class="font-mono" />
              </el-form-item>

              <el-form-item label="姓名" prop="realName">
                <el-input v-model="form.realName" placeholder="请输入姓名" maxlength="32" />
              </el-form-item>

              <el-form-item label="岗位职务">
                <el-input :model-value="user.title || '—'" disabled />
              </el-form-item>

              <el-form-item label="手机号码" prop="phone">
                <el-input v-model="form.phone" placeholder="请输入手机号码" maxlength="20" clearable />
              </el-form-item>
            </div>

            <el-form-item label="电子邮箱" prop="email" class="!mb-0">
              <el-input v-model="form.email" placeholder="请输入电子邮箱" maxlength="64" clearable />
            </el-form-item>
          </el-form>

          <div class="mt-5 pt-4 border-t border-[var(--ems-border)] flex items-center justify-end gap-2">
            <el-button :disabled="!isDirty || saving" @click="resetForm">重置</el-button>
            <el-button type="primary" :disabled="!isDirty" :loading="saving" @click="handleSave">
              保存修改
            </el-button>
          </div>
        </section>

        <section class="ems-card p-5">
          <div class="flex items-center justify-between pb-3 mb-4 border-b border-[var(--ems-border)]">
            <h2 class="text-[15px] font-medium text-[var(--ems-text-primary)]">账号安全</h2>
          </div>

          <div class="flex flex-wrap items-center justify-between gap-3">
            <div class="min-w-0">
              <div class="text-[14px] font-medium text-[var(--ems-text-primary)]">登录密码</div>
              <div class="mt-0.5 text-[12.5px] text-[var(--ems-text-secondary)]">
                已设置，建议定期更新以保障账号安全
              </div>
            </div>
            <el-button @click="pwdDialogVisible = true">修改密码</el-button>
          </div>
        </section>
      </div>
    </div>

    <ChangePasswordDialog v-model="pwdDialogVisible" />
  </div>
</template>

<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import { updateProfileApi } from '@/api/auth'
import { loadDb } from '@/mock/db'
import { useAuthStore } from '@/stores/auth'
import { DATA_SCOPE_MAP } from '@/types/system'
import ChangePasswordDialog from '@/components/ChangePasswordDialog.vue'

const authStore = useAuthStore()
const user = computed(() => authStore.currentUser)

const formRef = ref<FormInstance>()
const saving = ref(false)
const pwdDialogVisible = ref(false)

const form = reactive({
  realName: '',
  phone: '',
  email: ''
})

function syncFormFromUser() {
  form.realName = user.value?.realName || ''
  form.phone = user.value?.phone || ''
  form.email = user.value?.email || ''
}

watch(
  user,
  () => {
    syncFormFromUser()
  },
  { immediate: true }
)

const isDirty = computed(() => {
  if (!user.value) return false
  return (
    form.realName.trim() !== (user.value.realName || '') ||
    form.phone.trim() !== (user.value.phone || '') ||
    form.email.trim() !== (user.value.email || '')
  )
})

const userInitial = computed(() => {
  const name = user.value?.realName || user.value?.username || 'U'
  return name.slice(0, 1).toUpperCase()
})

const enterpriseName = computed(() => authStore.currentEnterpriseName || '—')
const deptName = computed(() => authStore.currentDeptName || '—')

const dataScopeLabel = computed(() => {
  if (!user.value) return '—'
  return DATA_SCOPE_MAP[user.value.dataScope]?.label || '—'
})

const authorizedFactoryNames = computed(() => {
  const ids = user.value?.customFactoryIds || []
  if (!ids.length) return []
  const db = loadDb()
  return ids.map((id) => db.enterprises.find((e) => e.id === id)?.name || id)
})

const rules: FormRules<typeof form> = {
  realName: [{ required: true, message: '请输入姓名', trigger: 'blur' }],
  phone: [
    {
      validator: (_rule, val: string, cb) => {
        const trimmed = (val || '').trim()
        if (!trimmed || /^1\d{10}$/.test(trimmed) || /^[\d-]{7,20}$/.test(trimmed)) {
          cb()
        } else {
          cb(new Error('请输入有效的手机或联系电话'))
        }
      },
      trigger: 'blur'
    }
  ],
  email: [
    {
      validator: (_rule, val: string, cb) => {
        const trimmed = (val || '').trim()
        if (!trimmed || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
          cb()
        } else {
          cb(new Error('请输入有效的电子邮箱'))
        }
      },
      trigger: 'blur'
    }
  ]
}

function resetForm() {
  syncFormFromUser()
  formRef.value?.clearValidate()
}

async function handleSave() {
  if (!formRef.value || !user.value) return
  try {
    await formRef.value.validate()
  } catch {
    return
  }

  saving.value = true
  try {
    const updated = await updateProfileApi(user.value.id, {
      realName: form.realName,
      phone: form.phone,
      email: form.email
    })
    authStore.updateCurrentUser(updated)
    ElMessage.success('个人资料已更新')
  } catch (err) {
    ElMessage.error(err instanceof Error ? err.message : '保存失败')
  } finally {
    saving.value = false
  }
}
</script>
