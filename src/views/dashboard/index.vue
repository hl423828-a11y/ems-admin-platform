<template>
  <div class="space-y-4">
    <!-- 页面主标题行 -->
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-3">
        <h1 class="ems-page-title">平台概览</h1>
        <span class="text-[12.5px] text-[var(--ems-text-secondary)] tnum">
          {{ authStore.currentUser?.realName }} · {{ authStore.currentRole?.name }} ·
          {{ currentDataScopeLabel }}
        </span>
      </div>

      <div class="flex items-center gap-2 shrink-0">
        <el-button v-permission="'energy:meter:list'" @click="router.push('/energy/meters')">计量表计</el-button>
        <el-button v-permission="'energy:binding:list'" @click="router.push('/energy/bindings')">计量关联</el-button>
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
        <div class="text-[12.5px] font-medium text-[var(--ems-text-secondary)]">{{ card.title }}</div>
        <div class="mt-2 flex items-baseline gap-1.5 tnum">
          <span class="text-[26px] leading-8 font-semibold tracking-tight text-[var(--ems-text-primary)]">
            {{ card.value }}
          </span>
          <span class="text-[12px] text-[var(--ems-text-muted)]">{{ card.unit }}</span>
        </div>
        <div class="mt-2.5 text-[12px] text-[var(--ems-text-secondary)] tnum">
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
import { getAllAreas, getMeterList } from '@/api/energyConfig'
import EnergyTrendChart from './components/EnergyTrendChart.vue'

const router = useRouter()
const authStore = useAuthStore()

const counts = ref({
  enterprises: 0,
  factories: 0,
  activeEnterprises: 0,
  departments: 0,
  areas: 0,
  meters: 0,
  onlineMeters: 0,
  offlineMeters: 0,
  users: 0,
  activeUsers: 0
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
    title: '空间与部门',
    value: counts.value.areas + counts.value.departments,
    unit: '个',
    desc: `空间区域 ${counts.value.areas} 个 · 部门车间 ${counts.value.departments} 个`,
    path: '/energy/areas'
  },
  {
    title: '计量表计',
    value: counts.value.meters,
    unit: '块',
    desc: `在线 ${counts.value.onlineMeters} 块 · 离线 ${counts.value.offlineMeters} 块`,
    path: '/energy/meters'
  },
  {
    title: '系统用户',
    value: counts.value.users,
    unit: '人',
    desc: `启用账号 ${counts.value.activeUsers} 人 · 已授 ${authStore.permissionCodes.size} 项权限`,
    path: '/system/user'
  }
])

onMounted(async () => {
  const [ents, depts, users, areas, meters] = await Promise.all([
    getAllEnterprises(),
    getAllDepartments(),
    getAllUsers(),
    getAllAreas(),
    getMeterList()
  ])
  counts.value = {
    enterprises: ents.length,
    factories: ents.filter((e) => e.orgType === 'factory' || e.orgType === 'park').length,
    activeEnterprises: ents.filter((e) => e.status === 1).length,
    departments: depts.length,
    areas: areas.length,
    meters: meters.length,
    onlineMeters: meters.filter((m) => m.onlineStatus === 'online').length,
    offlineMeters: meters.filter((m) => m.onlineStatus === 'offline').length,
    users: users.length,
    activeUsers: users.filter((u) => u.status === 1).length
  }
})
</script>
