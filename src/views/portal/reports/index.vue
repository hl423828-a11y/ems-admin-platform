<template>
  <div class="space-y-4">
    <!-- 标题与主操作 -->
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-2">
        <h1 class="text-[20px] font-semibold tracking-tight text-[var(--ems-text-primary)]">
          报表中心
        </h1>
        <el-tooltip content="生成、在线预览并导出能源日报、月报、分时电费核对单及三级平衡表" placement="right">
          <HelpCircle :size="15" :stroke-width="1.5" class="text-[var(--ems-text-muted)] cursor-help" />
        </el-tooltip>
      </div>

      <el-button type="primary" @click="createVisible = true">新建报表</el-button>
    </div>

    <!-- 报表筛选与列表 -->
    <section class="rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] overflow-hidden">
      <div
        class="px-4 py-3 border-b border-[var(--ems-border)] flex flex-wrap items-center justify-between gap-3"
      >
        <div class="flex flex-wrap items-center gap-2.5">
          <el-input
            v-model="keyword"
            placeholder="搜索报表名称或编号"
            clearable
            class="!w-64"
            @input="fetchReports"
          />
          <el-select v-model="typeFilter" class="!w-36" @change="fetchReports">
            <el-option label="全部类型" value="ALL" />
            <el-option label="日报" value="日报" />
            <el-option label="月报" value="月报" />
            <el-option label="电费核对" value="电费核对" />
            <el-option label="能源平衡" value="能源平衡" />
            <el-option label="定额考核" value="定额考核" />
          </el-select>
          <el-button @click="resetFilter">重置</el-button>
        </div>
        <span class="text-[12.5px] text-[var(--ems-text-muted)] tnum">共 {{ reports.length }} 条</span>
      </div>

      <el-table :data="reports" class="w-full" empty-text="暂无报表记录">
        <el-table-column prop="reportNo" label="报表编号" width="168">
          <template #default="{ row }">
            <span class="font-mono text-[12.5px] text-[var(--ems-text-secondary)] tnum">
              {{ row.reportNo }}
            </span>
          </template>
        </el-table-column>
        <el-table-column prop="title" label="报表名称" min-width="240" show-overflow-tooltip />
        <el-table-column prop="type" label="类型" width="96" />
        <el-table-column prop="factoryName" label="核算范围" min-width="150" show-overflow-tooltip />
        <el-table-column prop="period" label="统计周期" width="108">
          <template #default="{ row }">
            <span class="tnum text-[var(--ems-text-secondary)]">{{ row.period }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="totalTce" label="综合能耗 (tce)" align="right" width="132">
          <template #default="{ row }">
            <span class="tnum font-medium">{{ row.totalTce.toLocaleString() }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="totalCostYuan" label="估算费用 (元)" align="right" width="138">
          <template #default="{ row }">
            <span class="tnum">{{ row.totalCostYuan.toLocaleString() }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="generatedAt" label="生成时间" width="148">
          <template #default="{ row }">
            <span class="tnum text-[var(--ems-text-secondary)]">{{ row.generatedAt }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="status" label="状态" width="96">
          <template #default="{ row }">
            <StatusBadge
              :type="row.status === 'ready' ? 'success' : 'info'"
              :text="row.status === 'ready' ? '已生成' : '生成中'"
              dot
            />
          </template>
        </el-table-column>
        <el-table-column label="操作" width="132" fixed="right">
          <template #default="{ row }">
            <div class="flex items-center gap-3">
              <button
                type="button"
                class="text-[13px] text-[var(--ems-primary)] hover:underline"
                @click="openPreview(row)"
              >
                预览
              </button>
              <button
                type="button"
                class="text-[13px] text-[var(--ems-text-secondary)] hover:text-[var(--ems-text-primary)]"
                @click="exportCsv(row)"
              >
                导出
              </button>
            </div>
          </template>
        </el-table-column>
      </el-table>
    </section>

    <!-- 报表在线预览抽屉 -->
    <el-drawer
      v-model="previewVisible"
      :title="activeReport?.title || '报表预览'"
      size="680px"
      destroy-on-close
    >
      <div v-if="activeReport" class="space-y-5">
        <div class="grid grid-cols-3 gap-3 pb-4 border-b border-[var(--ems-border)] text-[13px]">
          <div>
            <div class="text-[12px] text-[var(--ems-text-muted)]">报表编号</div>
            <div class="mt-1 font-mono tnum text-[var(--ems-text-primary)]">{{ activeReport.reportNo }}</div>
          </div>
          <div>
            <div class="text-[12px] text-[var(--ems-text-muted)]">统计周期</div>
            <div class="mt-1 tnum text-[var(--ems-text-primary)]">{{ activeReport.period }}</div>
          </div>
          <div>
            <div class="text-[12px] text-[var(--ems-text-muted)]">综合能耗 / 费用</div>
            <div class="mt-1 tnum font-medium text-[var(--ems-text-primary)]">
              {{ activeReport.totalTce.toLocaleString() }} tce · ¥{{ activeReport.totalCostYuan.toLocaleString() }}
            </div>
          </div>
        </div>

        <el-table :data="activeReport.rows" class="w-full">
          <el-table-column prop="itemName" label="核算项" min-width="150" />
          <el-table-column prop="electricityKwh" label="用电 (kWh)" align="right" width="110">
            <template #default="{ row }">
              <span class="tnum">{{ row.electricityKwh.toLocaleString() }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="waterTon" label="用水 (t)" align="right" width="90">
            <template #default="{ row }">
              <span class="tnum">{{ row.waterTon.toLocaleString() }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="gasNm3" label="天然气 (Nm³)" align="right" width="105">
            <template #default="{ row }">
              <span class="tnum">{{ row.gasNm3.toLocaleString() }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="tce" label="标煤 (tce)" align="right" width="95">
            <template #default="{ row }">
              <span class="tnum font-medium">{{ row.tce.toLocaleString() }}</span>
            </template>
          </el-table-column>
          <el-table-column prop="costYuan" label="费用 (元)" align="right" width="108">
            <template #default="{ row }">
              <span class="tnum">{{ row.costYuan.toLocaleString() }}</span>
            </template>
          </el-table-column>
        </el-table>
      </div>

      <template #footer>
        <div class="flex justify-end gap-2">
          <el-button @click="previewVisible = false">关闭</el-button>
          <el-button v-if="activeReport" type="primary" @click="exportCsv(activeReport)">
            导出 CSV
          </el-button>
        </div>
      </template>
    </el-drawer>

    <!-- 新建报表弹窗 -->
    <el-dialog v-model="createVisible" title="新建能源报表" width="460px" destroy-on-close>
      <el-form label-position="top" :model="createForm">
        <el-form-item label="报表名称" required>
          <el-input v-model="createForm.title" placeholder="例如：2026年12月能源月报" />
        </el-form-item>
        <el-form-item label="报表类型" required>
          <el-select v-model="createForm.type" class="w-full">
            <el-option label="日报" value="日报" />
            <el-option label="月报" value="月报" />
            <el-option label="电费核对" value="电费核对" />
            <el-option label="能源平衡" value="能源平衡" />
            <el-option label="定额考核" value="定额考核" />
          </el-select>
        </el-form-item>
        <el-form-item label="核算厂区" required>
          <el-select v-model="createForm.factoryId" class="w-full">
            <el-option label="全集团（多厂区汇总）" value="ALL" />
            <el-option
              v-for="fac in portalStore.factories"
              :key="fac.id"
              :label="fac.name"
              :value="fac.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="统计周期" required>
          <el-input v-model="createForm.period" placeholder="如 2026-12 或 2026-12-29" />
        </el-form-item>
      </el-form>
      <template #footer>
        <div class="flex justify-end gap-2">
          <el-button @click="createVisible = false">取消</el-button>
          <el-button type="primary" @click="handleCreateReport">立即生成</el-button>
        </div>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { HelpCircle } from 'lucide-vue-next'
import { createReportApi, getReportsApi } from '@/api/energy'
import { usePortalStore } from '@/stores/portal'
import StatusBadge from '@/components/StatusBadge.vue'
import type { EnergyReportItem } from '@/types/energy'

const portalStore = usePortalStore()

const reports = ref<EnergyReportItem[]>([])
const keyword = ref('')
const typeFilter = ref('ALL')

const previewVisible = ref(false)
const activeReport = ref<EnergyReportItem | null>(null)

const createVisible = ref(false)
const createForm = reactive<{
  title: string
  type: EnergyReportItem['type']
  factoryId: string
  period: string
}>({
  title: '2026年12月重点厂区用能核对报',
  type: '月报',
  factoryId: 'ALL',
  period: '2026-12'
})

async function fetchReports() {
  reports.value = await getReportsApi({
    factoryId: portalStore.selectedFactoryId,
    type: typeFilter.value,
    keyword: keyword.value
  })
}

function resetFilter() {
  keyword.value = ''
  typeFilter.value = 'ALL'
  fetchReports()
}

function openPreview(row: EnergyReportItem) {
  activeReport.value = row
  previewVisible.value = true
}

function exportCsv(report: EnergyReportItem) {
  const header = ['核算项', '用电(kWh)', '用水(t)', '天然气(Nm³)', '折合标煤(tce)', '估算费用(元)']
  const lines = [
    header.join(','),
    ...report.rows.map((r) =>
      [r.itemName, r.electricityKwh, r.waterTon, r.gasNm3, r.tce, r.costYuan].join(',')
    )
  ]
  const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `${report.reportNo}-${report.title}.csv`
  a.click()
  URL.revokeObjectURL(url)
  ElMessage.success(`已导出 ${report.reportNo}.csv`)
}

async function handleCreateReport() {
  if (!createForm.title.trim()) {
    ElMessage.warning('请输入报表名称')
    return
  }
  await createReportApi({
    title: createForm.title.trim(),
    type: createForm.type,
    factoryId: createForm.factoryId,
    period: createForm.period.trim() || '2026-12'
  })
  createVisible.value = false
  ElMessage.success('报表已生成')
  await fetchReports()
}

watch(() => portalStore.selectedFactoryId, fetchReports)
onMounted(fetchReports)
</script>
