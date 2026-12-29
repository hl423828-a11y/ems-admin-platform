<template>
  <div class="space-y-4">
    <!-- 页面主标题行 -->
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-3">
        <h1 class="ems-page-title">平台概览</h1>
        <span class="text-[12.5px] text-[#64748B] tnum">
          {{ authStore.currentUser?.realName }} · {{ authStore.currentRole?.name }} ·
          {{ currentDataScopeLabel }}
        </span>
      </div>

      <div class="flex items-center gap-2 shrink-0">
        <el-button @click="router.push('/system/role')">角色管理</el-button>
        <el-button type="primary" @click="router.push('/system/enterprise')">企业管理</el-button>
      </div>
    </div>

    <!-- 核心 KPI 指标卡：纯文字与数字，无装饰图标与彩色胶囊 -->
    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      <div
        v-for="card in statCards"
        :key="card.title"
        class="ems-card ems-card-hover p-4 cursor-pointer"
        @click="router.push(card.path)"
      >
        <div class="text-[12.5px] font-medium text-[#64748B]">{{ card.title }}</div>
        <div class="mt-2 flex items-baseline gap-1.5 tnum">
          <span class="text-[26px] leading-8 font-semibold tracking-tight text-[#0F172A]">
            {{ card.value }}
          </span>
          <span class="text-[12px] text-[#94A3B8]">{{ card.unit }}</span>
        </div>
        <div class="mt-2.5 text-[12px] text-[#64748B] tnum">
          {{ card.desc }}
        </div>
      </div>
    </div>

    <!-- 极简 ECharts 趋势图 -->
    <EnergyTrendChart />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { DATA_SCOPE_MAP } from '@/types/system'
import { getAllEnterprises } from '@/api/enterprise'
import { getAllDepartments } from '@/api/department'
import { getAllUsers } from '@/api/user'
import { getRoleList } from '@/api/role'
import EnergyTrendChart from './components/EnergyTrendChart.vue'

const router = useRouter()
const authStore = useAuthStore()

const counts = ref({
  enterprises: 0,
  factories: 0,
  activeEnterprises: 0,
  departments: 0,
  users: 0,
  activeUsers: 0,
  roles: 0
})

const currentDataScopeLabel = computed(() => {
  const scope = authStore.effectiveDataScope.scope
  return DATA_SCOPE_MAP[scope]?.label || '-'
})

const statCards = computed(() => [
  {
    title: '企业与工厂',
    value: counts.value.enterprises,
    unit: '家',
    desc: `工厂/场站 ${counts.value.factories} 座，在运 ${counts.value.activeEnterprises} 家`,
    path: '/system/enterprise'
  },
  {
    title: '部门与车间',
    value: counts.value.departments,
    unit: '个',
    desc: '组织部门与分户空间节点',
    path: '/system/department'
  },
  {
    title: '系统用户',
    value: counts.value.users,
    unit: '人',
    desc: `启用账号 ${counts.value.activeUsers} 人`,
    path: '/system/user'
  },
  {
    title: '业务角色',
    value: counts.value.roles,
    unit: '个',
    desc: `当前已授权 ${authStore.permissionCodes.size} 项权限`,
    path: '/system/role'
  }
])

onMounted(async () => {
  const [ents, depts, users, roles] = await Promise.all([
    getAllEnterprises(),
    getAllDepartments(),
    getAllUsers(),
    getRoleList()
  ])
  counts.value = {
    enterprises: ents.length,
    factories: ents.filter((e) => e.orgType === 'factory' || e.orgType === 'park').length,
    activeEnterprises: ents.filter((e) => e.status === 1).length,
    departments: depts.length,
    users: users.length,
    activeUsers: users.filter((u) => u.status === 1).length,
    roles: roles.length
  }
})
</script>
