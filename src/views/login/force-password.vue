<template>
  <div class="min-h-screen w-full bg-[#F8FAFC] flex flex-col justify-center items-center px-4 py-10">
    <div class="w-full max-w-[404px] bg-white border border-[#E2E8F0] rounded-[8px] p-8">
      <!-- 品牌与主标题 -->
      <div class="mb-5">
        <div class="flex items-center gap-2.5 mb-5">
          <div
            class="w-7 h-7 rounded-[6px] bg-[#2563EB] flex items-center justify-center text-white shrink-0"
          >
            <Zap :size="15" :stroke-width="1.8" />
          </div>
          <span class="text-[14px] font-semibold tracking-tight text-[#0F172A]">
            能源管理平台
          </span>
        </div>

        <h1 class="text-[20px] leading-7 font-semibold text-[#0F172A] tracking-tight">
          设置新密码
        </h1>
        <p class="mt-1.5 text-[13px] text-[#64748B]">
          首次登录或密码已重置，请修改初始密码后进入系统
        </p>
      </div>

      <!-- 当前账号信息条 -->
      <div
        v-if="authStore.currentUser"
        class="mb-5 px-3 py-2 rounded-[6px] bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between text-[13px]"
      >
        <span class="font-medium text-[#0F172A] truncate">
          {{ authStore.currentUser.realName }}
        </span>
        <span class="font-mono text-[12px] text-[#64748B] tnum shrink-0">
          @{{ authStore.currentUser.username }}
        </span>
      </div>

      <!-- 表单 -->
      <el-form
        ref="formRef"
        :model="form"
        :rules="rules"
        label-position="top"
        hide-required-asterisk
        @submit.prevent="handleSubmit"
      >
        <el-form-item label="新密码" prop="newPassword">
          <el-input
            v-model="form.newPassword"
            type="password"
            size="large"
            placeholder="不少于 8 位，需包含字母和数字"
            autocomplete="new-password"
            show-password
          />
        </el-form-item>

        <el-form-item label="确认新密码" prop="confirmPassword" class="!mb-5">
          <el-input
            v-model="form.confirmPassword"
            type="password"
            size="large"
            placeholder="请再次输入新密码"
            autocomplete="new-password"
            show-password
            @keyup.enter="handleSubmit"
          />
        </el-form-item>

        <el-button
          type="primary"
          size="large"
          :loading="submitting"
          class="w-full"
          native-type="submit"
        >
          {{ submitting ? '保存中...' : '确认修改并进入系统' }}
        </el-button>
      </el-form>

      <div class="mt-4 text-center">
        <button
          type="button"
          class="text-[12.5px] text-[#64748B] hover:text-[#0F172A] transition-colors"
          @click="handleSwitchAccount"
        >
          切换其他账号登录
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import { Zap } from 'lucide-vue-next'
import { DEFAULT_USER_PASSWORD } from '@/types/system'
import { forceChangePasswordApi } from '@/api/auth'
import { useAuthStore } from '@/stores/auth'

const router = useRouter()
const authStore = useAuthStore()

const formRef = ref<FormInstance>()
const submitting = ref(false)

const form = reactive({
  newPassword: '',
  confirmPassword: ''
})

const rules: FormRules<typeof form> = {
  newPassword: [
    { required: true, message: '请输入新密码', trigger: 'blur' },
    {
      validator: (_rule, val: string, cb) => {
        if (!val || val.length < 8 || !/[a-zA-Z]/.test(val) || !/\d/.test(val)) {
          cb(new Error('新密码需不少于 8 位，且同时包含字母和数字'))
        } else if (val === DEFAULT_USER_PASSWORD) {
          cb(new Error('新密码不能与系统默认密码相同'))
        } else {
          cb()
        }
      },
      trigger: 'blur'
    }
  ],
  confirmPassword: [
    { required: true, message: '请再次输入新密码', trigger: 'blur' },
    {
      validator: (_rule, val: string, cb) => {
        if (val !== form.newPassword) {
          cb(new Error('两次输入的密码不一致'))
        } else {
          cb()
        }
      },
      trigger: 'blur'
    }
  ]
}

async function handleSubmit() {
  if (!formRef.value || !authStore.currentUser) return
  try {
    await formRef.value.validate()
  } catch {
    return
  }

  submitting.value = true
  try {
    const updated = await forceChangePasswordApi(
      authStore.currentUser.id,
      form.newPassword
    )
    authStore.updateCurrentUser(updated)
    ElMessage.success('密码修改成功，欢迎进入系统')
    router.replace('/dashboard')
  } catch (err) {
    ElMessage.error(err instanceof Error ? err.message : '修改失败')
  } finally {
    submitting.value = false
  }
}

function handleSwitchAccount() {
  authStore.logout()
  router.replace('/login')
}
</script>
