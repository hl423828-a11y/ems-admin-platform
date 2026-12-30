<template>
  <div class="flex h-screen w-screen overflow-hidden ems-canvas">
    <!-- 左侧固定导航栏（与管理后台保持一致的折叠与明暗适配） -->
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
        @click="router.push('/portal/workspace')"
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
          能源业务工作台
        </span>
      </div>

      <!-- 左侧业务导航菜单 -->
      <el-scrollbar class="flex-1 py-3">
        <el-menu
          :default-active="route.path"
          :default-openeds="['/portal/analysis']"
          :collapse="appStore.sidebarCollapsed"
          :collapse-transition="false"
          router
          class="ems-sidebar-menu"
        >
          <template v-for="item in navItems" :key="item.path">
            <el-sub-menu v-if="item.children?.length" :index="item.path">
              <template #title>
                <component
                  :is="item.icon"
                  :size="16"
                  :stroke-width="1.5"
                  class="ems-menu-icon mr-2.5 shrink-0"
                />
                <span>{{ item.label }}</span>
              </template>
              <el-menu-item
                v-for="child in item.children"
                :key="child.path"
                :index="child.path"
              >
                <component
                  :is="child.icon"
                  :size="14"
                  :stroke-width="1.5"
                  class="ems-menu-icon mr-2 shrink-0"
                />
                <template #title>{{ child.label }}</template>
              </el-menu-item>
            </el-sub-menu>

            <el-menu-item v-else :index="item.path">
              <component
                :is="item.icon"
                :size="16"
                :stroke-width="1.5"
                class="ems-menu-icon mr-2.5 shrink-0"
              />
              <template #title>{{ item.label }}</template>
            </el-menu-item>
          </template>
        </el-menu>
      </el-scrollbar>
    </aside>

    <!-- 右侧主区 -->
    <div class="flex-1 flex flex-col min-w-0 overflow-hidden">
      <!-- 顶部全局栏：高 56px -->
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
            <el-breadcrumb-item :to="{ path: '/portal/workspace' }">业务工作台</el-breadcrumb-item>
            <el-breadcrumb-item v-if="route.meta.parentTitle">
              <span class="text-[var(--ems-text-secondary)]">{{ route.meta.parentTitle }}</span>
            </el-breadcrumb-item>
            <el-breadcrumb-item>
              <span class="text-[var(--ems-text-primary)] font-medium">{{ route.meta.title }}</span>
            </el-breadcrumb-item>
          </el-breadcrumb>
        </div>

        <!-- 右侧：厂区范围筛选 + 切回管理后台 + 主题切换 + 用户菜单 -->
        <div class="flex items-center gap-2 shrink-0">
          <el-select
            v-if="!route.meta.hideFactorySelector"
            v-model="portalStore.selectedFactoryId"
            size="small"
            class="!w-44 hidden sm:block"
            placeholder="选择厂区范围"
          >
            <el-option label="全集团（多厂区）" value="ALL" />
            <el-option
              v-for="fac in portalStore.factories"
              :key="fac.id"
              :label="fac.name"
              :value="fac.id"
            />
          </el-select>

          <button
            type="button"
            class="h-8 px-2.5 inline-flex items-center gap-1.5 rounded-[6px] ems-header-control text-[12.5px] font-medium text-[var(--ems-text-regular)] hover:text-[var(--ems-primary)]"
            @click="router.push('/dashboard')"
          >
            <Settings2 :size="14" :stroke-width="1.6" />
            <span class="hidden sm:inline">管理后台</span>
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

      <!-- 主内容工作区 -->
      <main class="flex-1 overflow-y-auto px-4 py-4">
        <div class="w-full">
          <router-view />
        </div>
      </main>
    </div>

    <ChangePasswordDialog v-model="pwdDialogVisible" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  Activity,
  ArrowLeftRight,
  BarChart3,
  CalendarRange,
  ChevronDown,
  ClipboardEdit,
  FileSpreadsheet,
  Gauge,
  GitFork,
  KeyRound,
  LayoutGrid,
  Lightbulb,
  LogOut,
  PanelLeftClose,
  PanelLeftOpen,
  PieChart,
  Scale,
  Settings2,
  UserRound,
  Zap
} from 'lucide-vue-next'
import { useAppStore } from '@/stores/app'
import { useAuthStore } from '@/stores/auth'
import { usePortalStore } from '@/stores/portal'
import ThemeSwitcher from '@/components/ThemeSwitcher.vue'
import ChangePasswordDialog from '@/components/ChangePasswordDialog.vue'

const route = useRoute()
const router = useRouter()
const appStore = useAppStore()
const authStore = useAuthStore()
const portalStore = usePortalStore()

onMounted(() => {
  portalStore.refreshFactories()
})

const pwdDialogVisible = ref(false)

const rawNavItems = [
  { path: '/portal/workspace', label: '首页工作台', icon: LayoutGrid },
  { path: '/portal/cockpit', label: '能源驾驶舱', icon: Gauge },
  { path: '/portal/monitor', label: '实时监控', icon: Activity },
  { path: '/portal/manual-reading', label: '人工抄表', icon: ClipboardEdit, perm: 'portal:manual-reading' },
  {
    path: '/portal/analysis',
    label: '能源分析',
    icon: BarChart3,
    children: [
      { path: '/portal/analysis/statistics', label: '能耗统计', icon: PieChart, perm: 'portal:analysis:statistics' },
      { path: '/portal/analysis/yoy', label: '能耗同比', icon: CalendarRange, perm: 'portal:analysis:yoy' },
      { path: '/portal/analysis/mom', label: '能耗环比', icon: ArrowLeftRight, perm: 'portal:analysis:mom' },
      { path: '/portal/analysis/benchmark', label: '横向对比', icon: Scale, perm: 'portal:analysis:benchmark' },
      { path: '/portal/analysis/flow', label: '能源流向', icon: GitFork, perm: 'portal:analysis:flow' }
    ]
  },
  { path: '/portal/lighting', label: '照明控制', icon: Lightbulb },
  { path: '/portal/reports', label: '报表中心', icon: FileSpreadsheet }
]

const navItems = computed(() =>
  rawNavItems
    .map((item) => {
      if (!item.children) {
        return !item.perm || authStore.hasPermission(item.perm) ? item : null
      }
      const visibleChildren = item.children.filter((c) => !c.perm || authStore.hasPermission(c.perm))
      return visibleChildren.length ? { ...item, children: visibleChildren } : null
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x))
)

const userInitial = computed(() => {
  const name = authStore.currentUser?.realName || authStore.currentUser?.username || 'U'
  return name.slice(0, 1).toUpperCase()
})

const userSubInfo = computed(() => {
  const title = authStore.currentUser?.title || authStore.currentRole?.name || ''
  const org = authStore.currentEnterpriseName || ''
  return [title, org].filter(Boolean).join(' · ') || '系统账号'
})

async function handleUserCommand(cmd: string) {
  if (cmd === 'profile') {
    router.push('/portal/profile')
    return
  }
  if (cmd === 'password') {
    pwdDialogVisible.value = true
    return
  }
  if (cmd === 'logout') {
    try {
      await ElMessageBox.confirm('确认退出当前登录账号？', '退出登录', {
        type: 'warning',
        confirmButtonText: '确认退出',
        cancelButtonText: '取消'
      })
      authStore.logout()
      ElMessage.success('已退出登录')
      router.replace('/login')
    } catch {
      // cancelled
    }
  }
}
</script>
