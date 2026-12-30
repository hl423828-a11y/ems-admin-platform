<template>
  <div class="space-y-4">
    <!-- 顶部标题栏 -->
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-1.5">
        <h1 class="ems-page-title">历史导入</h1>
        <el-tooltip
          content="用于系统上线初期批量导入历史月度/年度能耗数据，补齐历史账本并自动支撑业务端同比核对"
          placement="right"
        >
          <CircleHelp
            :size="14"
            :stroke-width="1.5"
            class="text-[var(--ems-text-muted)] cursor-help"
          />
        </el-tooltip>
      </div>

      <div class="flex items-center gap-2">
        <el-button
          v-permission="'energy:dataops:historyImport'"
          @click="openQuickBaselineDrawer"
        >
          单条补录
        </el-button>
        <el-button
          v-permission="'energy:dataops:historyImport'"
          type="primary"
          @click="openImportDialog"
        >
          批量导入
        </el-button>
      </div>
    </div>

    <DataTable
      :data="baselines"
      :loading="loadingBaselines"
      :show-pagination="true"
      :page-size="12"
      max-height="calc(100vh - 230px)"
      total-unit="条历史记录"
      empty-text="暂无导入的历史能耗数据，可点击右上角「批量导入」下载模板并上传 CSV，或「单条补录」"
    >
      <template #toolbar>
        <FilterBar
          :bordered="false"
          :loading="loadingBaselines"
          @search="loadBaselines"
          @reset="resetHistoryFilter"
        >
          <el-select
            v-model="historyFilter.treeMode"
            placeholder="维度视角"
            clearable
            class="!w-32"
            @change="loadBaselines"
          >
            <el-option value="area" label="按区域" />
            <el-option value="department" label="按部门" />
          </el-select>

          <el-select
            v-model="historyFilter.medium"
            placeholder="能源介质"
            clearable
            class="!w-32"
            @change="loadBaselines"
          >
            <el-option
              v-for="m in ANALYSIS_MEDIUM_OPTIONS"
              :key="m.value"
              :label="m.label"
              :value="m.value"
            />
          </el-select>

          <template #extra>
            <span>共 {{ baselines.length }} 条</span>
          </template>
        </FilterBar>
      </template>

      <el-table-column label="维度" width="88">
        <template #default="{ row }">
          <span class="text-[13.5px] text-[var(--ems-text-regular)]">
            {{ row.treeMode === 'area' ? '按区域' : '按部门' }}
          </span>
        </template>
      </el-table-column>

      <el-table-column prop="nodeName" label="区域 / 部门" min-width="190" show-overflow-tooltip>
        <template #default="{ row }">
          <span class="text-[14px] font-medium text-[var(--ems-text-primary)]">{{ row.nodeName }}</span>
        </template>
      </el-table-column>

      <el-table-column label="介质" width="84">
        <template #default="{ row }">
          <span class="text-[13.5px] text-[var(--ems-text-regular)]">
            {{ ANALYSIS_MEDIUM_MAP[row.medium as AnalysisMedium].label }}
          </span>
        </template>
      </el-table-column>

      <el-table-column prop="period" label="统计周期" width="118">
        <template #default="{ row }">
          <span class="font-mono text-[13px] whitespace-nowrap text-[var(--ems-text-primary)] tnum">{{ row.period }}</span>
        </template>
      </el-table-column>

      <el-table-column label="历史用量" width="150" align="right" class-name="ems-col-num">
        <template #default="{ row }">
          <span class="text-[13.5px] font-medium text-[var(--ems-text-primary)] tnum">
            {{ row.usage.toLocaleString() }}
          </span>
          <span class="ml-1 text-[11.5px] text-[var(--ems-text-muted)]">
            {{ ANALYSIS_MEDIUM_MAP[row.medium as AnalysisMedium].unit }}
          </span>
        </template>
      </el-table-column>

      <el-table-column prop="operator" label="导入人" width="92" show-overflow-tooltip />

      <el-table-column prop="importedAt" label="导入时间" width="158">
        <template #default="{ row }">
          <span class="text-[13px] whitespace-nowrap text-[var(--ems-text-secondary)] tnum">{{ row.importedAt }}</span>
        </template>
      </el-table-column>

      <el-table-column label="操作" width="82" fixed="right" class-name="ems-col-action">
        <template #default="{ row }">
          <el-button
            v-permission="'energy:dataops:historyImport'"
            link
            type="danger"
            size="small"
            @click="handleDeleteBaseline(row)"
          >
            删除
          </el-button>
        </template>
      </el-table-column>
    </DataTable>

    <!-- 两步式批量导入弹窗 -->
    <el-dialog
      v-model="importDialogVisible"
      title="批量导入历史能耗"
      width="500px"
      destroy-on-close
      @closed="clearSelectedFile"
    >
      <div class="space-y-4">
        <!-- 第一步：下载模板 -->
        <div class="rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface-subtle)] p-4 flex items-center justify-between gap-4">
          <div class="min-w-0">
            <div class="text-[13.5px] font-medium text-[var(--ems-text-primary)]">
              1. 下载标准导入模板
            </div>
            <div class="mt-1 text-[12px] text-[var(--ems-text-secondary)]">
              模板已预填系统区域，直接填写历史用量即可，留空行自动忽略
            </div>
          </div>
          <el-button size="small" class="shrink-0" @click="downloadHistoryTemplate">
            <span class="inline-flex items-center gap-1.5">
              <Download :size="13" :stroke-width="1.6" />
              下载模板 (.csv)
            </span>
          </el-button>
        </div>

        <!-- 第二步：上传文件 -->
        <div class="space-y-2">
          <div class="text-[13.5px] font-medium text-[var(--ems-text-primary)]">
            2. 上传填写好的 CSV 文件
          </div>
          <div
            class="rounded-[8px] border border-dashed p-6 text-center transition-colors cursor-pointer"
            :class="
              isDragOver
                ? 'border-[var(--ems-primary)] bg-[var(--ems-primary-soft)]/50'
                : 'border-[var(--ems-border-strong)] bg-[var(--ems-surface-subtle)] hover:border-[var(--ems-primary)]'
            "
            @click="triggerCsvUpload"
            @dragover.prevent="isDragOver = true"
            @dragleave.prevent="isDragOver = false"
            @drop.prevent="handleFileDrop"
          >
            <input
              ref="fileInputRef"
              type="file"
              accept=".csv,text/csv"
              class="hidden"
              @change="handleCsvFileChange"
            />
            <template v-if="selectedCsvFile">
              <div class="inline-flex items-center gap-2 px-3 py-1.5 rounded-[6px] border border-[var(--ems-primary-border)] bg-[var(--ems-primary-soft)] text-[13px] text-[var(--ems-primary)] font-medium">
                <FileSpreadsheet :size="15" :stroke-width="1.6" />
                <span class="max-w-[260px] truncate">{{ selectedCsvFile.name }}</span>
                <button
                  type="button"
                  class="ml-1 hover:text-[var(--ems-text-primary)]"
                  title="移除文件"
                  @click.stop="clearSelectedFile"
                >
                  <X :size="13" :stroke-width="1.8" />
                </button>
              </div>
              <div class="mt-2 text-[12px] text-[var(--ems-text-muted)]">
                点击区域可重新选择文件
              </div>
            </template>
            <template v-else>
              <Upload :size="22" :stroke-width="1.5" class="mx-auto text-[var(--ems-text-muted)]" />
              <div class="mt-2 text-[13px] text-[var(--ems-text-primary)]">
                点击选择或拖拽 CSV 文件到此区域
              </div>
              <div class="mt-1 text-[12px] text-[var(--ems-text-muted)]">
                支持标准 UTF-8 CSV 格式，自动兼容 Excel 日期格式
              </div>
            </template>
          </div>
        </div>
      </div>

      <template #footer>
        <div class="flex justify-end gap-2">
          <el-button @click="importDialogVisible = false">取消</el-button>
          <el-button
            type="primary"
            :disabled="!selectedCsvFile"
            :loading="importingCsv"
            @click="confirmCsvImport"
          >
            开始导入
          </el-button>
        </div>
      </template>
    </el-dialog>

    <!-- 单条补录历史能耗抽屉 -->
    <Drawer
      v-model="baselineDrawerVisible"
      title="单条补录历史能耗"
      size="480px"
      confirm-text="保存记录"
      :confirm-loading="submittingBaseline"
      @confirm="submitQuickBaseline"
    >
      <el-form
        ref="baselineFormRef"
        :model="baselineForm"
        :rules="baselineRules"
        label-position="top"
        class="ems-drawer-form"
      >
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-x-4">
          <el-form-item label="维度视角" prop="treeMode">
            <el-select v-model="baselineForm.treeMode" class="w-full" @change="loadTargetNodesForBaseline">
              <el-option value="area" label="按区域" />
              <el-option value="department" label="按部门" />
            </el-select>
          </el-form-item>

          <el-form-item label="能源介质" prop="medium">
            <el-select v-model="baselineForm.medium" class="w-full">
              <el-option
                v-for="m in ANALYSIS_MEDIUM_OPTIONS"
                :key="m.value"
                :label="`${m.label} (${m.unit})`"
                :value="m.value"
              />
            </el-select>
          </el-form-item>

          <el-form-item label="统计节点" prop="nodeId" class="sm:col-span-2">
            <el-select v-model="baselineForm.nodeId" filterable placeholder="选择区域或部门节点" class="w-full">
              <el-option
                v-for="n in baselineNodeOptions"
                :key="n.id"
                :label="n.label"
                :value="n.id"
              />
            </el-select>
          </el-form-item>

          <el-form-item label="统计周期（月 / 年）" prop="period">
            <el-input v-model="baselineForm.period" placeholder="如 2025-12 或 2025" maxlength="10" />
          </el-form-item>

          <el-form-item :label="`历史用量 (${ANALYSIS_MEDIUM_MAP[baselineForm.medium].unit})`" prop="usage">
            <el-input-number
              v-model="baselineForm.usage"
              :min="0"
              :max="999999999"
              controls-position="right"
              class="!w-full"
            />
          </el-form-item>
        </div>
      </el-form>
    </Drawer>
  </div>
</template>

<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { CircleHelp, Download, FileSpreadsheet, Upload, X } from 'lucide-vue-next'
import type { StatisticsTreeMode, StatisticsTreeNode } from '@/types/energy'
import {
  ANALYSIS_MEDIUM_MAP,
  ANALYSIS_MEDIUM_OPTIONS,
  type AnalysisMedium,
  type HistoricalBaselineRecord
} from '@/types/energyConfig'
import {
  deleteHistoricalBaseline,
  getHistoricalBaselines,
  upsertHistoricalBaselines
} from '@/api/energyConfig'
import { getStatisticsTreeApi } from '@/api/energy'
import { useAuthStore } from '@/stores/auth'

const authStore = useAuthStore()

const loadingBaselines = ref(false)
const baselines = ref<HistoricalBaselineRecord[]>([])
const historyFilter = reactive<{ treeMode: StatisticsTreeMode | ''; medium: AnalysisMedium | '' }>({
  treeMode: '',
  medium: ''
})

const baselineDrawerVisible = ref(false)
const baselineFormRef = ref<FormInstance>()
const submittingBaseline = ref(false)
const baselineNodeOptions = ref<Array<{ id: string; label: string }>>([])
const baselineForm = reactive<{
  treeMode: StatisticsTreeMode
  medium: AnalysisMedium
  nodeId: string
  period: string
  usage: number
}>({
  treeMode: 'area',
  medium: 'electricity',
  nodeId: '',
  period: '2025-12',
  usage: 0
})

const fileInputRef = ref<HTMLInputElement>()
const importDialogVisible = ref(false)
const selectedCsvFile = ref<File | null>(null)
const isDragOver = ref(false)
const importingCsv = ref(false)

const baselineRules: FormRules<typeof baselineForm> = {
  treeMode: [{ required: true, message: '请选择维度', trigger: 'change' }],
  medium: [{ required: true, message: '请选择介质', trigger: 'change' }],
  nodeId: [{ required: true, message: '请选择统计节点', trigger: 'change' }],
  period: [
    { required: true, message: '请填写统计周期', trigger: 'blur' },
    { pattern: /^\d{4}(-\d{2})?$/, message: '格式需为 YYYY-MM 或 YYYY', trigger: 'blur' }
  ],
  usage: [{ required: true, message: '请填写历史用量', trigger: 'change' }]
}

async function loadBaselines() {
  loadingBaselines.value = true
  try {
    baselines.value = await getHistoricalBaselines({
      treeMode: historyFilter.treeMode || undefined,
      medium: historyFilter.medium || ''
    })
  } finally {
    loadingBaselines.value = false
  }
}

function resetHistoryFilter() {
  historyFilter.treeMode = ''
  historyFilter.medium = ''
  loadBaselines()
}

function flattenTreeNodes(nodes: StatisticsTreeNode[]): Array<{ id: string; label: string }> {
  const list: Array<{ id: string; label: string }> = []
  for (const n of nodes) {
    list.push({ id: n.id, label: n.label })
    if (n.children?.length) list.push(...flattenTreeNodes(n.children))
  }
  return list
}

async function loadTargetNodesForBaseline() {
  const tree = await getStatisticsTreeApi(baselineForm.treeMode)
  baselineNodeOptions.value = flattenTreeNodes(tree)
  baselineForm.nodeId = baselineNodeOptions.value[0]?.id || ''
}

async function openQuickBaselineDrawer() {
  await loadTargetNodesForBaseline()
  baselineForm.usage = 0
  baselineDrawerVisible.value = true
}

async function submitQuickBaseline() {
  if (!baselineFormRef.value) return
  try {
    await baselineFormRef.value.validate()
  } catch {
    return
  }

  const nodeLabel =
    baselineNodeOptions.value.find((n) => n.id === baselineForm.nodeId)?.label || baselineForm.nodeId

  submittingBaseline.value = true
  try {
    await upsertHistoricalBaselines(
      [
        {
          treeMode: baselineForm.treeMode,
          nodeId: baselineForm.nodeId,
          nodeName: nodeLabel,
          medium: baselineForm.medium,
          period: baselineForm.period.trim(),
          usage: baselineForm.usage
        }
      ],
      authStore.currentUser?.realName || '系统管理员'
    )
    ElMessage.success('历史能耗数据已保存')
    baselineDrawerVisible.value = false
    await loadBaselines()
  } finally {
    submittingBaseline.value = false
  }
}

async function handleDeleteBaseline(row: HistoricalBaselineRecord) {
  try {
    await ElMessageBox.confirm(
      `确认删除「${row.nodeName}」在 ${row.period} 的历史能耗记录？`,
      '删除确认',
      { type: 'warning', confirmButtonText: '确认删除', cancelButtonText: '取消' }
    )
    await deleteHistoricalBaseline(row.id)
    ElMessage.success('已删除')
    await loadBaselines()
  } catch {
    // cancelled
  }
}

function normalizeCsvCell(raw: string): string {
  let s = (raw || '').trim()
  if (s.startsWith('="') && s.endsWith('"')) s = s.slice(2, -1)
  if (s.startsWith('"') && s.endsWith('"')) s = s.slice(1, -1)
  return s.replace(/^'/, '').trim()
}

function normalizePeriod(raw: string): string {
  const s = normalizeCsvCell(raw)
  if (/^\d{4}$/.test(s)) return s
  const ym = s.match(/^(\d{4})[-/.年](\d{1,2})/)
  if (ym) return `${ym[1]}-${ym[2].padStart(2, '0')}`
  const monthMap: Record<string, string> = {
    jan: '01', feb: '02', mar: '03', apr: '04', may: '05', jun: '06',
    jul: '07', aug: '08', sep: '09', oct: '10', nov: '11', dec: '12'
  }
  const monYr = s.match(/^([A-Za-z]{3})[-/\s](\d{2,4})$/)
  if (monYr && monthMap[monYr[1].toLowerCase()]) {
    const yr = monYr[2].length === 2 ? `20${monYr[2]}` : monYr[2]
    return `${yr}-${monthMap[monYr[1].toLowerCase()]}`
  }
  const yrMon = s.match(/^(\d{2,4})[-/\s]([A-Za-z]{3})$/)
  if (yrMon && monthMap[yrMon[2].toLowerCase()]) {
    const yr = yrMon[1].length === 2 ? `20${yrMon[1]}` : yrMon[1]
    return `${yr}-${monthMap[yrMon[2].toLowerCase()]}`
  }
  return s
}

function parseTreeMode(raw: string): StatisticsTreeMode {
  const s = normalizeCsvCell(raw).toLowerCase()
  return s.includes('部门') || s === 'department' ? 'department' : 'area'
}

function parseMedium(raw: string): AnalysisMedium {
  const s = normalizeCsvCell(raw).toLowerCase()
  if (s.includes('水') || s === 'water') return 'water'
  if (s.includes('气') || s === 'gas') return 'gas'
  return 'electricity'
}

async function downloadHistoryTemplate() {
  const areaTree = await getStatisticsTreeApi('area')
  const areaNodes = flattenTreeNodes(areaTree).slice(0, 8)
  const headers = [
    '维度(按区域/按部门)',
    '区域或部门名称',
    '能源介质(电力/水/天然气)',
    '统计周期(如2025-12)',
    '历史用量(填数字，留空则忽略)'
  ]
  const sampleRows = areaNodes.length
    ? areaNodes.map((n, idx) => [
        '按区域',
        n.label,
        '电力',
        '="2025-12"',
        idx === 0 ? '980000' : ''
      ])
    : [
        ['按区域', '东区厂房（冲压/焊装）', '电力', '="2025-12"', '980000'],
        ['按部门', '冲压与焊装一车间', '电力', '="2025-12"', '']
      ]
  const csv = '\uFEFF' + [headers.join(','), ...sampleRows.map((r) => r.join(','))].join('\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = '历史能耗数据导入模板.csv'
  a.click()
  URL.revokeObjectURL(url)
  ElMessage.success('已下载模板（已预填系统区域，直接填写用量后上传即可）')
}

function openImportDialog() {
  clearSelectedFile()
  importDialogVisible.value = true
}

function clearSelectedFile() {
  selectedCsvFile.value = null
  isDragOver.value = false
  if (fileInputRef.value) fileInputRef.value.value = ''
}

function triggerCsvUpload() {
  fileInputRef.value?.click()
}

function handleCsvFileChange(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  selectedCsvFile.value = file
}

function handleFileDrop(e: DragEvent) {
  isDragOver.value = false
  const file = e.dataTransfer?.files?.[0]
  if (!file) return
  if (!file.name.toLowerCase().endsWith('.csv')) {
    ElMessage.warning('请上传 .csv 格式文件')
    return
  }
  selectedCsvFile.value = file
}

async function confirmCsvImport() {
  const file = selectedCsvFile.value
  if (!file) return
  importingCsv.value = true
  try {
    const text = await file.text()
    const lines = text
      .replace(/^\uFEFF/, '')
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
    if (lines.length <= 1) {
      ElMessage.warning('CSV 文件为空或仅有表头')
      return
    }

    const [areaTree, deptTree] = await Promise.all([
      getStatisticsTreeApi('area'),
      getStatisticsTreeApi('department')
    ])
    const areaNameMap = new Map(flattenTreeNodes(areaTree).map((n) => [n.label, n.id]))
    const deptNameMap = new Map(flattenTreeNodes(deptTree).map((n) => [n.label, n.id]))

    const items = lines
      .slice(1)
      .map((line) => {
        const cols = line.split(',').map(normalizeCsvCell)
        const treeMode = parseTreeMode(cols[0])
        const nodeName = cols[1] || ''
        const medium = parseMedium(cols[2])
        const period = normalizePeriod(cols[3])
        const usageStr = cols[4]
        if (!nodeName || !period || usageStr === undefined || usageStr === '') return null
        const usage = Number(usageStr)
        if (Number.isNaN(usage)) return null
        const nameMap = treeMode === 'department' ? deptNameMap : areaNameMap
        const nodeId = nameMap.get(nodeName) || nodeName
        return { treeMode, nodeId, nodeName, medium, period, usage }
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x))

    if (!items.length) {
      ElMessage.warning('未识别到有效的历史用量数据行，请检查用量列是否已填写数字')
      return
    }

    const count = await upsertHistoricalBaselines(
      items,
      authStore.currentUser?.realName || '系统管理员'
    )
    ElMessage.success(`成功导入 ${count} 条历史能耗记录`)
    importDialogVisible.value = false
    clearSelectedFile()
    await loadBaselines()
  } catch {
    ElMessage.error('CSV 解析失败，请按模板格式核对')
  } finally {
    importingCsv.value = false
  }
}

onMounted(loadBaselines)
</script>
