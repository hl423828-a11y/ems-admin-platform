<template>
  <Drawer v-model="visible" title="单位详情" size="520px" :show-footer="true">
    <template v-if="record">
      <!-- 顶部精简信息行（去套娃卡片、去多余彩色标签） -->
      <div class="pb-4 flex items-start justify-between gap-3">
        <div class="min-w-0">
          <h3 class="text-[16px] font-semibold text-[var(--ems-text-primary)] truncate">
            {{ record.name }}
          </h3>
          <div class="mt-1 text-[12.5px] text-[var(--ems-text-secondary)] tnum">
            {{ ENTERPRISE_ORG_TYPE_MAP[record.orgType].label }} ·
            <span class="font-mono">{{ record.code }}</span>
            <template v-if="record.unitLevel">
              · {{ UNIT_LEVEL_MAP[record.unitLevel].label }}
            </template>
          </div>
        </div>
        <StatusBadge
          :type="record.status === 1 ? 'success' : 'danger'"
          dot
          :text="record.status === 1 ? '启用' : '停用'"
        />
      </div>

      <!-- 关键汇总行（纯文字 + tabular-nums，无嵌套边框卡片） -->
      <div
        class="grid grid-cols-3 gap-4 py-3.5 border-t border-[var(--ems-border)] tnum"
      >
        <div>
          <div class="text-[12px] text-[var(--ems-text-secondary)]">直属下级</div>
          <div class="mt-1 text-[18px] font-semibold text-[var(--ems-text-primary)]">
            {{ related.childEnterpriseCount }}
            <span class="text-[12px] font-normal text-[var(--ems-text-muted)]">家</span>
          </div>
        </div>
        <div>
          <div class="text-[12px] text-[var(--ems-text-secondary)]">内部部门</div>
          <div class="mt-1 text-[18px] font-semibold text-[var(--ems-text-primary)]">
            {{ related.deptCount }}
            <span class="text-[12px] font-normal text-[var(--ems-text-muted)]">个</span>
          </div>
        </div>
        <div>
          <div class="text-[12px] text-[var(--ems-text-secondary)]">归属人员</div>
          <div class="mt-1 text-[18px] font-semibold text-[var(--ems-text-primary)]">
            {{ related.userCount }}
            <span class="text-[12px] font-normal text-[var(--ems-text-muted)]">人</span>
          </div>
        </div>
      </div>

      <!-- 标准左 120px 不换行详情列表 -->
      <div class="ems-detail-list">
        <div class="ems-detail-row">
          <span class="ems-detail-label">上级单位</span>
          <span class="ems-detail-value">{{ parentName }}</span>
        </div>
        <div class="ems-detail-row">
          <span class="ems-detail-label">统一信用代码</span>
          <span class="ems-detail-value font-mono tnum">{{ record.creditCode || '—' }}</span>
        </div>
        <div class="ems-detail-row">
          <span class="ems-detail-label">所属行业</span>
          <span class="ems-detail-value">{{ record.industry || '—' }}</span>
        </div>
        <div class="ems-detail-row">
          <span class="ems-detail-label">主要用能类型</span>
          <span class="ems-detail-value">
            {{ record.energyTypes.map((et) => ENERGY_TYPE_MAP[et].label).join('、') }}
          </span>
        </div>
        <div class="ems-detail-row">
          <span class="ems-detail-label">年度能耗指标</span>
          <span class="ems-detail-value tnum">
            <template v-if="record.annualQuotaTce !== undefined && record.annualQuotaTce !== null">
              <span class="font-medium">{{ record.annualQuotaTce.toLocaleString() }}</span>
              <span class="text-[12px] text-[var(--ems-text-muted)] ml-1">tce / 年</span>
            </template>
            <span v-else class="text-[var(--ems-text-muted)]">未设置</span>
            <span
              v-if="record.subQuotaSum && record.subQuotaSum > 0"
              class="block text-[12px] text-[var(--ems-text-secondary)] mt-0.5"
            >
              下属合计 {{ record.subQuotaSum.toLocaleString() }} tce
            </span>
          </span>
        </div>
        <div class="ems-detail-row">
          <span class="ems-detail-label">行政区划</span>
          <span class="ems-detail-value">{{ record.region || '—' }}</span>
        </div>
        <div class="ems-detail-row">
          <span class="ems-detail-label">详细地址</span>
          <span class="ems-detail-value">{{ record.address || '—' }}</span>
        </div>
        <div class="ems-detail-row">
          <span class="ems-detail-label">能源负责人</span>
          <span class="ems-detail-value">{{ record.contactName }}</span>
        </div>
        <div class="ems-detail-row">
          <span class="ems-detail-label">联系电话</span>
          <span class="ems-detail-value font-mono tnum">{{ record.contactPhone || '—' }}</span>
        </div>
        <div class="ems-detail-row">
          <span class="ems-detail-label">创建时间</span>
          <span class="ems-detail-value text-[var(--ems-text-secondary)] tnum">
            {{ record.createdAt }}
          </span>
        </div>
        <div class="ems-detail-row">
          <span class="ems-detail-label">备注</span>
          <span class="ems-detail-value text-[var(--ems-text-secondary)]">
            {{ record.remark || '—' }}
          </span>
        </div>
      </div>
    </template>

    <template #footer>
      <div class="flex items-center justify-between w-full gap-3">
        <el-button
          v-permission="'sys:dept:list'"
          @click="goToDepartment"
        >
          查看下属部门
        </el-button>
        <el-button type="primary" @click="visible = false">关闭</el-button>
      </div>
    </template>
  </Drawer>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import {
  ENERGY_TYPE_MAP,
  ENTERPRISE_ORG_TYPE_MAP,
  UNIT_LEVEL_MAP,
  type Enterprise,
  type EnterpriseTreeNode
} from '@/types/system'
import { getEnterpriseRelatedCount } from '@/api/enterprise'

const props = defineProps<{
  modelValue: boolean
  record: EnterpriseTreeNode | null
  allEnterprises: Enterprise[]
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
}>()

const router = useRouter()
const related = ref({ childEnterpriseCount: 0, deptCount: 0, userCount: 0 })

const visible = computed({
  get: () => props.modelValue,
  set: (v) => emit('update:modelValue', v)
})

const parentName = computed(() => {
  if (!props.record || props.record.parentId === '0') return '集团根节点'
  const found = props.allEnterprises.find((e) => e.id === props.record?.parentId)
  return found ? found.name : props.record.parentId
})

watch(
  () => [props.modelValue, props.record] as const,
  async ([open, rec]) => {
    if (open && rec) {
      related.value = await getEnterpriseRelatedCount(rec.id)
    }
  },
  { immediate: true }
)

function goToDepartment() {
  if (!props.record) return
  visible.value = false
  router.push({
    path: '/system/department',
    query: { enterpriseId: props.record.id }
  })
}
</script>
