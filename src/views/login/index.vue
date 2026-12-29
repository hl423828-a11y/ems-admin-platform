<template>
  <div class="min-h-screen w-full bg-[#F8FAFC] flex flex-col justify-center items-center px-4 py-10">
    <div class="w-full max-w-[396px] bg-white border border-[#E2E8F0] rounded-[8px] p-8">
      <!-- 品牌与主标题 -->
      <div class="mb-6">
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
          账号登录
        </h1>
      </div>

      <!-- 错误提示 -->
      <div
        v-if="errorMsg"
        class="mb-4 px-3 py-2 rounded-[6px] bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-[13px] flex items-center gap-2"
      >
        <AlertCircle :size="15" :stroke-width="1.5" class="shrink-0" />
        <span>{{ errorMsg }}</span>
      </div>

      <!-- 登录表单 -->
      <el-form
        ref="formRef"
        :model="form"
        :rules="rules"
        label-position="top"
        hide-required-asterisk
        @submit.prevent="handleLogin"
      >
        <el-form-item label="账号" prop="username">
          <el-input
            v-model="form.username"
            size="large"
            placeholder="请输入账号"
            autocomplete="username"
            clearable
            @keyup.enter="handleLogin"
          />
        </el-form-item>

        <el-form-item label="密码" prop="password" class="!mb-3">
          <el-input
            v-model="form.password"
            type="password"
            size="large"
            placeholder="请输入密码"
            autocomplete="current-password"
            show-password
            @keyup.enter="handleLogin"
          />
        </el-form-item>

        <div class="flex items-center justify-between mb-5 text-[13px]">
          <el-checkbox v-model="form.remember">
            <span class="text-[#475569] text-[13px]">保持登录</span>
          </el-checkbox>
          <el-tooltip content="请联系系统管理员重置密码" placement="top">
            <button
              type="button"
              class="text-[#64748B] hover:text-[#2563EB] transition-colors text-[12px]"
            >
              忘记密码
            </button>
          </el-tooltip>
        </div>

        <el-button
          type="primary"
          size="large"
          :loading="submitting"
          class="w-full"
          native-type="submit"
        >
          {{ submitting ? '登录中...' : '登录' }}
        </el-button>
      </el-form>
    </div>
  </div>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import { AlertCircle, Zap } from 'lucide-vue-next'
import { useAuthStore } from '@/stores/auth'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()

const formRef = ref<FormInstance>()
const submitting = ref(false)
const errorMsg = ref('')

const form = reactive({
  username: 'admin',
  password: '',
  remember: true
})

const rules: FormRules<typeof form> = {
  username: [{ required: true, message: '请输入账号', trigger: 'blur' }],
  password: [{ required: true, message: '请输入密码', trigger: 'blur' }]
}

async function handleLogin() {
  if (!formRef.value) return
  try {
    await formRef.value.validate()
  } catch {
    return
  }

  errorMsg.value = ''
  submitting.value = true
  try {
    const user = await authStore.login({
      username: form.username,
      password: form.password,
      remember: form.remember
    })
    if (user.mustChangePassword) {
      ElMessage.info('请先修改初始密码')
      router.replace('/change-password')
      return
    }
    ElMessage.success(`欢迎，${user.realName}`)
    const redirect = (route.query.redirect as string) || '/dashboard'
    router.replace(redirect)
  } catch (err) {
    errorMsg.value = err instanceof Error ? err.message : '登录失败'
  } finally {
    submitting.value = false
  }
}
</script>
