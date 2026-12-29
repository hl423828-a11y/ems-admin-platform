<template>
  <Drawer v-model="visible" title="用户详情" size="500px" :show-footer="true">
    <template v-if="user">
      <!-- 顶部精简信息行 -->
      <div class="pb-4 flex items-start justify-between gap-3">
        <div class="min-w-0">
          <h3 class="text-[16px] font-semibold text-[var(--ems-text-primary)] truncate">
            {{ user.realName }}
            <span class="ml-1.5 text-[13px] font-normal font-mono text-[var(--ems-text-muted)]">
              @{{ user.username }}
            </span>
          </h3>
          <div class="mt-1 text-[12.5px] text-[var(--ems-text-secondary)]">
            {{ user.title || '—' }}
          </div>
        </div>
        <StatusBadge
          :type="user.status === 1 ? 'success' : 'danger'"
          dot
          :text="user.status === 1 ? '启用' : '停用'"
        />
      </div>

      <!-- 标准左 120px 不换行详情列表 -->
      <div class="ems-detail-list">
        <div class="ems-detail-row">
          <span class="ems-detail-label">归属工厂 / 单位</span>
          <span class="ems-detail-value">{{ enterpriseName }}</span>
        </div>
        <div class="ems-detail-row">
          <span class="ems-detail-label">归属部门 / 车间</span>
          <span class="ems-detail-value">{{ deptName }}</span>
        </div>
        <div class="ems-detail-row">
          <span class="ems-detail-label">业务角色</span>
          <span class="ems-detail-value">{{ role?.name || '—' }}</span>
        </div>
        <div class="ems-detail-row">
          <span class="ems-detail-label">数据权限</span>
          <span class="ems-detail-value">
            <div>{{ DATA_SCOPE_MAP[user.dataScope]?.label || '—' }}</div>
            <div
              v-if="user.dataScope === 'CUSTOM_FACTORY' && authorizedFactoryNames.length"
              class="text-[12.5px] text-[var(--ems-text-secondary)] mt-1"
            >
              {{ authorizedFactoryNames.join('、') }}
            </div>
          </span>
        </div>
        <div class="ems-detail-row">
          <span class="ems-detail-label">手机号码</span>
          <span class="ems-detail-value font-mono tnum">{{ user.phone || '—' }}</span>
        </div>
        <div class="ems-detail-row">
          <span class="ems-detail-label">电子邮箱</span>
          <span class="ems-detail-value">{{ user.email || '—' }}</span>
        </div>
        <div class="ems-detail-row">
          <span class="ems-detail-label">最后登录</span>
          <span class="ems-detail-value text-[var(--ems-text-secondary)] tnum">
            {{ user.lastLoginAt || '—' }}
          </span>
        </div>
        <div class="ems-detail-row">
          <span class="ems-detail-label">创建时间</span>
          <span class="ems-detail-value text-[var(--ems-text-secondary)] tnum">
            {{ user.createdAt }}
          </span>
        </div>
      </div>
    </template>

    <template #footer>
      <div class="flex items-center justify-end w-full">
        <el-button type="primary" @click="visible = false">关闭</el-button>
      </div>
    </template>
  </Drawer>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import {
  DATA_SCOPE_MAP,
  type Department,
  type Enterprise,
  type Role,
  type SafeUser
} from '@/types/system'

const props = defineProps<{
  modelValue: boolean
  user: SafeUser | null
  enterprises: Enterprise[]
  departments: Department[]
  roles: Role[]
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (v) => emit('update:modelValue', v)
})

const role = computed(() =>
  props.user ? props.roles.find((r) => r.id === props.user?.roleId) : undefined
)

const enterpriseName = computed(() => {
  if (!props.user) return '—'
  return props.enterprises.find((e) => e.id === props.user?.enterpriseId)?.name || '—'
})

const deptName = computed(() => {
  if (!props.user?.deptId) return '—'
  return props.departments.find((d) => d.id === props.user?.deptId)?.name || '—'
})

const authorizedFactoryNames = computed(() =>
  (props.user?.customFactoryIds || []).map(
    (id) => props.enterprises.find((e) => e.id === id)?.name || id
  )
)
</script>
