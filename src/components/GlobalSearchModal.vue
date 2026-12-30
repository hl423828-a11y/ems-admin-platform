<template>
  <el-dialog
    v-model="visible"
    :show-close="false"
    width="560px"
    top="12vh"
    class="ems-search-dialog"
    @opened="focusInput"
  >
    <div class="flex items-center gap-2.5 pb-3 border-b border-[var(--ems-border)]">
      <Search :size="16" :stroke-width="1.5" class="text-[var(--ems-text-muted)] shrink-0" />
      <input
        ref="inputRef"
        v-model="keyword"
        type="text"
        placeholder="搜索页面、集团/工厂档案或角色名称..."
        class="w-full text-[14px] text-[var(--ems-text-primary)] placeholder-[var(--ems-text-muted)] outline-none bg-transparent"
      />
      <kbd
        class="text-[11px] text-[var(--ems-text-muted)] bg-[var(--ems-surface-subtle)] border border-[var(--ems-border)] rounded px-1.5 py-0.5 shrink-0"
      >
        ESC
      </kbd>
    </div>

    <div class="mt-3 max-h-[360px] overflow-y-auto space-y-4">
      <!-- 功能导航 -->
      <div v-if="filteredPages.length">
        <div class="text-[12px] font-medium text-[var(--ems-text-secondary)] px-2 mb-1.5">功能模块</div>
        <div class="space-y-0.5">
          <button
            v-for="item in filteredPages"
            :key="item.path"
            type="button"
            class="w-full flex items-center justify-between px-2.5 py-2 rounded-[6px] text-left hover:bg-[var(--ems-surface-subtle)] transition-colors"
            @click="go(item.path)"
          >
            <div class="flex items-center gap-2.5">
              <AppIcon :name="item.icon" :size="15" class="text-[var(--ems-text-secondary)]" />
              <span class="text-[14px] text-[var(--ems-text-primary)]">{{ item.name }}</span>
            </div>
            <span class="text-[12px] text-[var(--ems-text-muted)] font-mono">{{ item.path }}</span>
          </button>
        </div>
      </div>

      <!-- 企业 / 工厂直达 -->
      <div v-if="filteredEnterprises.length">
        <div class="text-[12px] font-medium text-[var(--ems-text-secondary)] px-2 mb-1.5">企业与工厂档案</div>
        <div class="space-y-0.5">
          <button
            v-for="ent in filteredEnterprises"
            :key="ent.id"
            type="button"
            class="w-full flex items-center justify-between px-2.5 py-2 rounded-[6px] text-left hover:bg-[var(--ems-surface-subtle)] transition-colors"
            @click="goEnterpriseDept(ent.id)"
          >
            <div class="flex items-center gap-2 min-w-0">
              <Building2 :size="15" :stroke-width="1.5" class="text-[var(--ems-text-muted)] shrink-0" />
              <span class="text-[14px] text-[var(--ems-text-primary)] truncate">{{ ent.name }}</span>
              <span class="text-[12px] text-[var(--ems-text-secondary)] tnum shrink-0">{{ ent.code }}</span>
            </div>
            <span class="text-[12px] ems-primary-text shrink-0">查看部门 →</span>
          </button>
        </div>
      </div>

      <!-- 角色直达 -->
      <div v-if="filteredRoles.length">
        <div class="text-[12px] font-medium text-[var(--ems-text-secondary)] px-2 mb-1.5">系统与企业角色</div>
        <div class="space-y-0.5">
          <button
            v-for="r in filteredRoles"
            :key="r.id"
            type="button"
            class="w-full flex items-center justify-between px-2.5 py-2 rounded-[6px] text-left hover:bg-[var(--ems-surface-subtle)] transition-colors"
            @click="go('/system/role')"
          >
            <div class="flex items-center gap-2">
              <Shield :size="15" :stroke-width="1.5" class="text-[var(--ems-text-muted)] shrink-0" />
              <span class="text-[14px] text-[var(--ems-text-primary)]">{{ r.name }}</span>
            </div>
            <span class="text-[12px] text-[var(--ems-text-muted)] font-mono">{{ r.code }}</span>
          </button>
        </div>
      </div>

      <div
        v-if="!filteredPages.length && !filteredEnterprises.length && !filteredRoles.length"
        class="py-10 text-center text-[13px] text-[var(--ems-text-muted)]"
      >
        未找到与「{{ keyword }}」相关的页面或档案
      </div>
    </div>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { Building2, Search, Shield } from 'lucide-vue-next'
import AppIcon from '@/components/AppIcon.vue'
import { useAuthStore } from '@/stores/auth'
import { getAllEnterprises } from '@/api/enterprise'
import { getRoleList } from '@/api/role'
import type { Enterprise, Role } from '@/types/system'

const props = defineProps<{
  modelValue: boolean
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
}>()

const router = useRouter()
const authStore = useAuthStore()

const visible = computed({
  get: () => props.modelValue,
  set: (v) => emit('update:modelValue', v)
})

const inputRef = ref<HTMLInputElement>()
const keyword = ref('')
const enterprises = ref<Enterprise[]>([])
const roles = ref<Role[]>([])

const pages = computed(() => {
  const all = [
    { name: '平台概览', path: '/dashboard', icon: 'LayoutDashboard', perm: 'dashboard:view' },
    { name: '区域管理', path: '/energy/areas', icon: 'MapPin', perm: 'energy:area:list' },
    { name: '表计管理', path: '/energy/meters', icon: 'Gauge', perm: 'energy:meter:list' },
    { name: '计量关联', path: '/energy/bindings', icon: 'Sliders', perm: 'energy:binding:list' },
    { name: '历史导入', path: '/energy/data-ops', icon: 'FileText', perm: 'energy:dataops:list' },
    { name: '企业管理', path: '/system/enterprise', icon: 'Building2', perm: 'sys:enterprise:list' },
    { name: '部门管理', path: '/system/department', icon: 'Network', perm: 'sys:dept:list' },
    { name: '用户管理', path: '/system/user', icon: 'Users', perm: 'sys:user:list' },
    { name: '角色管理', path: '/system/role', icon: 'Shield', perm: 'sys:role:list' }
  ]
  return all.filter((p) => authStore.hasPermission(p.perm))
})

const filteredPages = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  if (!kw) return pages.value
  return pages.value.filter(
    (p) => p.name.toLowerCase().includes(kw) || p.path.toLowerCase().includes(kw)
  )
})

const filteredEnterprises = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  const list = kw
    ? enterprises.value.filter(
        (e) =>
          e.name.toLowerCase().includes(kw) ||
          e.code.toLowerCase().includes(kw) ||
          (e.region || '').toLowerCase().includes(kw)
      )
    : enterprises.value.slice(0, 4)
  return list.slice(0, 6)
})

const filteredRoles = computed(() => {
  const kw = keyword.value.trim().toLowerCase()
  if (!kw) return []
  return roles.value
    .filter((r) => r.name.toLowerCase().includes(kw) || r.code.toLowerCase().includes(kw))
    .slice(0, 4)
})

watch(visible, async (open) => {
  if (open) {
    keyword.value = ''
    const [ents, roleList] = await Promise.all([getAllEnterprises(), getRoleList()])
    enterprises.value = ents
    roles.value = roleList
  }
})

function focusInput() {
  nextTick(() => inputRef.value?.focus())
}

function go(path: string) {
  visible.value = false
  router.push(path)
}

function goEnterpriseDept(enterpriseId: string) {
  visible.value = false
  router.push({ path: '/system/department', query: { enterpriseId } })
}
</script>

