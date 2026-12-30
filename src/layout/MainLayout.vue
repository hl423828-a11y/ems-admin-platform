<template>
  <div class="flex h-screen w-screen overflow-hidden ems-canvas">
    <!-- 左侧固定导航栏 -->
    <aside
      class="ems-sidebar flex flex-col transition-all duration-200 shrink-0 select-none"
      :class="[
        appStore.sidebarCollapsed ? 'w-[64px]' : 'w-[224px]',
        appStore.effectiveSidebarDark ? 'ems-sidebar--dark' : ''
      ]"
    >
      <!-- 品牌标识区（56px） -->
      <div
        class="ems-sidebar-brand h-14 flex items-center px-4 border-b border-[var(--ems-border-subtle)] gap-2.5 overflow-hidden cursor-pointer"
        @click="router.push('/dashboard')"
      >
        <div
          class="ems-brand-logo w-7 h-7 rounded-[6px] flex items-center justify-center shrink-0 text-white"
        >
          <Zap :size="15" :stroke-width="1.8" />
        </div>
        <span
          v-if="!appStore.sidebarCollapsed"
          class="ems-sidebar-title text-[14px] font-semibold tracking-tight text-[var(--ems-text-primary)] truncate"
        >
          能源管理平台
        </span>
      </div>

      <!-- 导航菜单 -->
      <el-scrollbar class="flex-1 py-3">
        <el-menu
          :default-active="route.path"
          :collapse="appStore.sidebarCollapsed"
          :collapse-transition="false"
          router
          class="ems-sidebar-menu"
        >
          <template v-for="item in authStore.menuTree" :key="item.id">
            <el-sub-menu
              v-if="item.type === 'D' && item.children?.length"
              :index="item.path || item.id"
            >
              <template #title>
                <AppIcon :name="item.icon" :size="16" class="ems-menu-icon mr-2.5 shrink-0" />
                <span>{{ item.name }}</span>
              </template>
              <el-menu-item
                v-for="child in item.children"
                :key="child.id"
                :index="child.path || child.id"
              >
                <AppIcon :name="child.icon" :size="14" class="ems-menu-icon mr-2 shrink-0" />
                <template #title>{{ child.name }}</template>
              </el-menu-item>
            </el-sub-menu>

            <el-menu-item v-else :index="item.path || item.id">
              <AppIcon :name="item.icon" :size="16" class="ems-menu-icon mr-2.5 shrink-0" />
              <template #title>{{ item.name }}</template>
            </el-menu-item>
          </template>
        </el-menu>
      </el-scrollbar>
    </aside>

    <!-- 右侧主区 -->
    <div class="flex-1 flex flex-col min-w-0 overflow-hidden">
      <!-- 顶部状态栏：高 56px，左右边距 16px -->
      <header class="ems-header h-14 px-4 flex items-center justify-between gap-4 shrink-0">
        <div class="flex items-center gap-3 min-w-0">
          <button
            type="button"
            class="h-8 w-8 inline-flex items-center justify-center rounded-[6px] text-[var(--ems-text-secondary)] hover:text-[var(--ems-text-primary)] hover:bg-[var(--ems-surface-muted)] transition-colors"
            :title="appStore.sidebarCollapsed ? '展开导航' : '收起导航'"
            @click="appStore.toggleSidebar"
          >
            <PanelLeftOpen v-if="appStore.sidebarCollapsed" :size="16" :stroke-width="1.6" />
            <PanelLeftClose v-else :size="16" :stroke-width="1.6" />
          </button>

          <div class="h-4 w-px bg-[var(--ems-border)]" />

          <el-breadcrumb separator="/" class="text-[13px]">
            <el-breadcrumb-item :to="{ path: '/dashboard' }">首页</el-breadcrumb-item>
            <el-breadcrumb-item v-if="route.meta.parentTitle">
              <span class="text-[var(--ems-text-secondary)]">{{ route.meta.parentTitle }}</span>
            </el-breadcrumb-item>
            <el-breadcrumb-item>
              <span class="text-[var(--ems-text-primary)] font-medium">{{ route.meta.title }}</span>
            </el-breadcrumb-item>
          </el-breadcrumb>
        </div>

        <!-- 全局搜索 + 主题切换 + 用户账号菜单 -->
        <div class="flex items-center gap-2 shrink-0">
          <button
            type="button"
            class="hidden md:flex items-center justify-between gap-3 h-8 w-48 lg:w-52 px-2.5 rounded-[6px] ems-header-control text-[12.5px]"
            @click="searchVisible = true"
          >
            <span class="flex items-center gap-2">
              <Search :size="13.5" :stroke-width="1.6" />
              <span>搜索...</span>
            </span>
            <kbd
              class="text-[10.5px] font-sans text-[var(--ems-text-secondary)] bg-[var(--ems-surface)] border border-[var(--ems-border)] rounded px-1.5 py-0.5 leading-none"
            >
              Ctrl K
            </kbd>
          </button>

          <button
            type="button"
            class="h-8 px-2.5 inline-flex items-center gap-1.5 rounded-[6px] ems-header-control text-[12.5px] font-medium text-[var(--ems-text-regular)] hover:text-[var(--ems-primary)]"
            @click="router.push('/portal/workspace')"
          >
            <LayoutGrid :size="14" :stroke-width="1.6" />
            <span class="hidden sm:inline">业务工作台</span>
          </button>

          <ThemeSwitcher />

          <!-- 右上角用户账号下拉菜单（240px 极简规范） -->
          <el-dropdown
            trigger="click"
            placement="bottom-end"
            :offset="8"
            :show-arrow="false"
            popper-class="ems-user-dropdown-popper"
            @command="handleUserCommand"
          >
            <button
              type="button"
              class="h-8 pl-1.5 pr-2.5 inline-flex items-center gap-2 rounded-[6px] ems-header-control"
            >
              <span
                class="w-5 h-5 rounded-full bg-[#F1F5F9] border border-[#E2E8F0] text-[#334155] text-[11px] font-semibold inline-flex items-center justify-center shrink-0"
              >
                {{ userInitial }}
              </span>
              <span
                class="text-[12.5px] font-medium text-[var(--ems-text-primary)] max-w-[96px] truncate"
              >
                {{ authStore.currentUser?.realName || authStore.currentUser?.username || '未登录' }}
              </span>
              <ChevronDown
                :size="13"
                :stroke-width="1.6"
                class="text-[var(--ems-text-muted)] shrink-0"
              />
            </button>

            <template #dropdown>
              <el-dropdown-menu class="ems-user-dropdown-menu">
                <div class="px-3 py-2.5 flex items-center gap-2.5 border-b border-[#E2E8F0]">
                  <div
                    class="w-8 h-8 rounded-full bg-[#F1F5F9] border border-[#E2E8F0] text-[#334155] text-[13px] font-semibold flex items-center justify-center shrink-0"
                  >
                    {{ userInitial }}
                  </div>
                  <div class="min-w-0 flex-1 leading-snug">
                    <div class="flex items-baseline gap-1.5 min-w-0">
                      <span class="text-[13.5px] font-semibold text-[#0F172A] truncate">
                        {{ authStore.currentUser?.realName || '未登录' }}
                      </span>
                      <span
                        v-if="authStore.currentUser?.username"
                        class="text-[12px] font-normal text-[#94A3B8] font-mono tnum shrink-0"
                      >
                        @{{ authStore.currentUser.username }}
                      </span>
                    </div>
                    <div class="text-[12px] text-[#64748B] truncate mt-0.5">
                      {{ userSubInfo }}
                    </div>
                  </div>
                </div>

                <div class="p-1">
                  <el-dropdown-item command="profile" class="ems-user-menu-item">
                    <UserRound :size="14" :stroke-width="1.6" class="mr-2 text-[#64748B] shrink-0" />
                    <span>个人中心</span>
                  </el-dropdown-item>
                  <el-dropdown-item command="password" class="ems-user-menu-item">
                    <KeyRound :size="14" :stroke-width="1.6" class="mr-2 text-[#64748B] shrink-0" />
                    <span>修改密码</span>
                  </el-dropdown-item>
                </div>

                <div class="border-t border-[#E2E8F0] p-1">
                  <el-dropdown-item
                    command="logout"
                    class="ems-user-menu-item ems-user-menu-item--danger"
                  >
                    <LogOut :size="14" :stroke-width="1.6" class="mr-2 text-[#DC2626] shrink-0" />
                    <span>退出登录</span>
                  </el-dropdown-item>
                </div>
              </el-dropdown-menu>
            </template>
          </el-dropdown>
        </div>
      </header>

      <!-- 主工作区：左右外边距 16px，自适应铺满宽屏 -->
      <main class="flex-1 overflow-y-auto px-4 py-4">
        <div class="w-full">
          <router-view :key="authStore.currentRoleId" />
        </div>
      </main>
    </div>

    <GlobalSearchModal v-model="searchVisible" />
    <ChangePasswordDialog v-model="pwdDialogVisible" />
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  ChevronDown,
  KeyRound,
  LayoutGrid,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  UserRound,
  Zap
} from 'lucide-vue-next'
import AppIcon from '@/components/AppIcon.vue'
import GlobalSearchModal from '@/components/GlobalSearchModal.vue'
import ChangePasswordDialog from '@/components/ChangePasswordDialog.vue'
import ThemeSwitcher from '@/components/ThemeSwitcher.vue'
import { useAppStore } from '@/stores/app'
import { useAuthStore } from '@/stores/auth'

const route = useRoute()
const router = useRouter()
const appStore = useAppStore()
const authStore = useAuthStore()

const searchVisible = ref(false)
const pwdDialogVisible = ref(false)

const userInitial = computed(() => {
  const name = authStore.currentUser?.realName || authStore.currentUser?.username || 'U'
  return name.slice(0, 1).toUpperCase()
})

const userSubInfo = computed(() => {
  const title = authStore.currentUser?.title || authStore.currentRole?.name || ''
  const org = authStore.currentDeptName || authStore.currentEnterpriseName || ''
  return [title, org].filter(Boolean).join(' · ') || '系统账号'
})

function handleKeydown(e: KeyboardEvent) {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault()
    searchVisible.value = !searchVisible.value
  }
}

onMounted(() => {
  authStore.refreshFromDb()
  window.addEventListener('keydown', handleKeydown)
})
onBeforeUnmount(() => window.removeEventListener('keydown', handleKeydown))

function handleUserCommand(cmd: string) {
  if (cmd === 'profile') {
    router.push('/profile')
  } else if (cmd === 'password') {
    pwdDialogVisible.value = true
  } else if (cmd === 'logout') {
    handleLogout()
  }
}

async function handleLogout() {
  try {
    await ElMessageBox.confirm('确认退出当前登录账号？', '退出登录', {
      type: 'warning',
      confirmButtonText: '退出登录',
      cancelButtonText: '取消'
    })
    authStore.logout()
    ElMessage.success('已退出登录')
    router.replace('/login')
  } catch {
    // cancelled
  }
}
</script>
