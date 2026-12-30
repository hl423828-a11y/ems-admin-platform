<template>
  <div class="flex flex-col lg:flex-row gap-4 items-start">
    <!-- 左侧多选树形面板（252px，按区域 / 按部门，check-strictly 自由勾选同级/跨级节点） -->
    <aside
      v-show="!treeCollapsed"
      class="w-full lg:w-[252px] shrink-0 rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] flex flex-col overflow-hidden lg:sticky lg:top-0 lg:h-[calc(100vh-88px)]"
    >
      <div class="p-3 border-b border-[var(--ems-border)] space-y-2.5">
        <!-- 按区域 / 按部门分段器 -->
        <div
          v-if="!isDeptOnly"
          class="grid grid-cols-2 p-0.5 rounded-[6px] bg-[var(--ems-surface-muted)] border border-[var(--ems-border-subtle)]"
        >
          <button
            type="button"
            class="h-7 rounded-[5px] text-[12.5px] font-medium transition-all"
            :class="
              treeMode === 'area'
                ? 'bg-[var(--ems-surface)] text-[var(--ems-text-primary)] shadow-[0_1px_2px_rgba(15,23,42,0.06)]'
                : 'text-[var(--ems-text-secondary)] hover:text-[var(--ems-text-primary)]'
            "
            @click="switchTreeMode('area')"
          >
            按区域
          </button>
          <button
            type="button"
            class="h-7 rounded-[5px] text-[12.5px] font-medium transition-all"
            :class="
              treeMode === 'department'
                ? 'bg-[var(--ems-surface)] text-[var(--ems-text-primary)] shadow-[0_1px_2px_rgba(15,23,42,0.06)]'
                : 'text-[var(--ems-text-secondary)] hover:text-[var(--ems-text-primary)]'
            "
            @click="switchTreeMode('department')"
          >
            按部门
          </button>
        </div>

        <el-input
          v-model="treeKeyword"
          :placeholder="treeMode === 'area' ? '搜索区域' : '搜索部门'"
          clearable
          size="small"
        >
          <template #prefix>
            <Search :size="13" :stroke-width="1.6" class="text-[var(--ems-text-muted)]" />
          </template>
        </el-input>

        <div class="flex items-center justify-between text-[12px] text-[var(--ems-text-muted)] pt-0.5">
          <span class="tnum">已选 {{ checkedNodeIds.length }} / 8 项</span>
          <div class="flex items-center gap-2.5">
            <button
              type="button"
              class="hover:text-[var(--ems-primary)] transition-colors"
              @click="selectDefaultNodes"
            >
              默认
            </button>
            <button
              type="button"
              class="hover:text-[var(--ems-text-primary)] transition-colors"
              @click="clearCheckedNodes"
            >
              清空
            </button>
          </div>
        </div>
      </div>

      <el-scrollbar class="flex-1 p-2">
        <el-tree
          ref="treeRef"
          class="ems-tree"
          :data="treeData"
          node-key="id"
          :props="{ label: 'label', children: 'children' }"
          :filter-node-method="filterTreeNode"
          show-checkbox
          check-strictly
          default-expand-all
          :expand-on-click-node="false"
          @check="handleTreeCheck"
        >
          <template #default="{ data: node }">
            <div class="flex items-center justify-between gap-1.5 w-full min-w-0 pr-1.5 text-[13px] group">
              <div class="flex items-center gap-1.5 min-w-0">
                <Building2
                  v-if="node.level === 'group'"
                  :size="14"
                  :stroke-width="1.5"
                  class="text-[var(--ems-text-muted)] shrink-0"
                />
                <Factory
                  v-else-if="node.level === 'factory'"
                  :size="14"
                  :stroke-width="1.5"
                  class="text-[var(--ems-text-muted)] shrink-0"
                />
                <MapPin
                  v-else-if="treeMode === 'area'"
                  :size="13.5"
                  :stroke-width="1.5"
                  class="text-[var(--ems-text-muted)] shrink-0"
                />
                <Layers
                  v-else
                  :size="13.5"
                  :stroke-width="1.5"
                  class="text-[var(--ems-text-muted)] shrink-0"
                />
                <span class="truncate" :title="node.label">{{ node.label }}</span>
              </div>
              <button
                v-if="node.children?.length"
                type="button"
                class="opacity-0 group-hover:opacity-100 px-1.5 py-0.5 rounded-[4px] text-[11px] text-[var(--ems-primary)] hover:bg-[var(--ems-primary-soft)] transition-opacity shrink-0"
                title="一键勾选该节点下所有同级子节点"
                @click.stop="selectDirectChildren(node)"
              >
                对比下级
              </button>
            </div>
          </template>
        </el-tree>
      </el-scrollbar>
    </aside>

    <!-- 右侧对比工作区 -->
    <div class="flex-1 min-w-0 w-full space-y-4">
      <!-- 页面标题行 -->
      <div class="flex items-center justify-between gap-3">
        <div class="flex items-center gap-2 min-w-0">
          <button
            type="button"
            class="hidden lg:inline-flex h-7 w-7 items-center justify-center rounded-[6px] border border-[var(--ems-border)] bg-[var(--ems-surface)] text-[var(--ems-text-secondary)] hover:text-[var(--ems-text-primary)] transition-colors shrink-0"
            :title="treeCollapsed ? '展开左侧目录树' : '收起左侧目录树'"
            @click="toggleTreePanel"
          >
            <PanelLeftOpen v-if="treeCollapsed" :size="14" :stroke-width="1.6" />
            <PanelLeftClose v-else :size="14" :stroke-width="1.6" />
          </button>

          <h1 class="text-[20px] font-semibold tracking-tight text-[var(--ems-text-primary)]">
            横向对比
          </h1>

          <el-tooltip
            content="在左侧勾选多个区域或部门节点（最多 8 项），在同一时间维度下进行用能排名与分时段曲线对比"
            placement="right"
          >
            <HelpCircle :size="15" :stroke-width="1.5" class="text-[var(--ems-text-muted)] cursor-help shrink-0" />
          </el-tooltip>
        </div>
      </div>

      <!-- 统一筛选控制栏（介质 + 日/月/年/自定义 + 日期对比） -->
      <section
        class="rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3"
      >
        <!-- 能源介质 -->
        <div
          class="inline-flex items-center p-0.5 rounded-[6px] bg-[var(--ems-surface-muted)] border border-[var(--ems-border-subtle)]"
        >
          <button
            v-for="item in mediumOptions"
            :key="item.value"
            type="button"
            class="h-7 px-3 rounded-[5px] text-[12.5px] font-medium transition-all whitespace-nowrap"
            :class="
              medium === item.value
                ? 'bg-[var(--ems-surface)] text-[var(--ems-primary)] shadow-[0_1px_2px_rgba(15,23,42,0.06)]'
                : 'text-[var(--ems-text-secondary)] hover:text-[var(--ems-text-primary)]'
            "
            @click="switchMedium(item.value)"
          >
            {{ item.label }}
          </button>
        </div>

        <!-- 时间粒度 + 主日期 + 日期对比 -->
        <div class="flex flex-wrap items-center gap-2">
          <div
            class="inline-flex items-center p-0.5 rounded-[6px] bg-[var(--ems-surface-muted)] border border-[var(--ems-border-subtle)]"
          >
            <button
              v-for="g in granularityOptions"
              :key="g.value"
              type="button"
              class="h-7 px-2.5 rounded-[5px] text-[12.5px] font-medium transition-all"
              :class="
                granularity === g.value
                  ? 'bg-[var(--ems-surface)] text-[var(--ems-text-primary)] shadow-[0_1px_2px_rgba(15,23,42,0.06)]'
                  : 'text-[var(--ems-text-secondary)] hover:text-[var(--ems-text-primary)]'
              "
              @click="switchGranularity(g.value)"
            >
              {{ g.label }}
            </button>
          </div>

          <el-date-picker
            v-if="granularity !== 'custom'"
            v-model="selectedPeriod"
            :type="granularity === 'day' ? 'date' : granularity === 'year' ? 'year' : 'month'"
            :value-format="granularity === 'day' ? 'YYYY-MM-DD' : granularity === 'year' ? 'YYYY' : 'YYYY-MM'"
            :clearable="false"
            class="!w-[136px]"
            @change="fetchData"
          />
          <el-date-picker
            v-else
            v-model="customRange"
            type="daterange"
            value-format="YYYY-MM-DD"
            range-separator="至"
            start-placeholder="开始日期"
            end-placeholder="结束日期"
            :shortcuts="customShortcuts"
            :clearable="false"
            class="!w-[240px]"
            @change="handleCustomRangeChange"
          />
        </div>
      </section>

      <!-- 未勾选任何节点时的空状态 -->
      <section
        v-if="!checkedNodeIds.length"
        class="rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] py-16 flex flex-col items-center justify-center text-center"
      >
        <p class="text-[14px] font-medium text-[var(--ems-text-primary)]">
          尚未选择对比节点
        </p>
        <p class="mt-1 text-[12.5px] text-[var(--ems-text-muted)]">
          请在左侧目录树勾选 2 个及以上区域或部门，或点击恢复默认选择
        </p>
        <el-button class="mt-4" size="small" @click="selectDefaultNodes">恢复默认对比</el-button>
      </section>

      <template v-else>
        <!-- 已选对比对象快捷胶囊条（支持一键剔除超大节点） -->
        <div
          v-if="result?.items.length"
          class="flex flex-wrap items-center gap-1.5"
        >
          <span
            v-for="(item, idx) in result.items"
            :key="item.id"
            class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-[var(--ems-border)] bg-[var(--ems-surface)] text-[12px] text-[var(--ems-text-primary)]"
          >
            <span
              class="w-2 h-2 rounded-full shrink-0"
              :style="{ backgroundColor: SERIES_PALETTE[idx % SERIES_PALETTE.length] }"
            />
            <span class="max-w-[140px] truncate">{{ item.name }}</span>
            <button
              type="button"
              class="text-[var(--ems-text-muted)] hover:text-[var(--ems-text-primary)] transition-colors"
              title="移除该对比对象"
              @click="removeCheckedNode(item.id)"
            >
              <X :size="12" :stroke-width="1.8" />
            </button>
          </span>
        </div>

        <div
          v-if="checkedNodeIds.length === 1"
          class="rounded-[6px] border border-[var(--ems-border)] bg-[var(--ems-surface)] px-3.5 py-2 text-[12.5px] text-[var(--ems-text-secondary)]"
        >
          当前仅勾选 1 个对象，建议在左侧再勾选至少 1 个同级节点（或悬停上级节点点击「对比下级」）以进行横向对比。
        </div>

        <div
          v-if="hasAncestorOverlap"
          class="rounded-[6px] border border-[var(--ems-border)] bg-[var(--ems-surface)] px-3.5 py-2 text-[12.5px] text-[#B45309]"
        >
          当前已选节点包含上下级归属重叠，为防止重复累加，已自动隐藏「已选合计 / 节点均值 / 占比」统计，仅保留排名与趋势对比（建议勾选同级节点）。
        </div>

        <!-- 4 张对比概览 KPI 卡 -->
        <div class="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
          <div class="rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] px-4 py-3.5 min-w-0">
            <div class="text-[12px] font-medium text-[var(--ems-text-secondary)]">已选合计</div>
            <div class="mt-1.5 flex items-baseline gap-1 whitespace-nowrap">
              <span class="text-[22px] font-semibold tracking-tight text-[var(--ems-text-primary)] tnum">
                {{ hasAncestorOverlap ? '—' : (result?.totalUsage ?? 0).toLocaleString() }}
              </span>
              <span v-if="!hasAncestorOverlap" class="text-[12px] text-[var(--ems-text-muted)]">{{ result?.unit }}</span>
            </div>
            <div class="mt-1.5 text-[12px] text-[var(--ems-text-muted)] tnum">
              {{ hasAncestorOverlap ? '存在上下级重叠' : `共 ${result?.items.length ?? 0} 个对比对象` }}
            </div>
          </div>

          <div class="rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] px-4 py-3.5 min-w-0">
            <div class="text-[12px] font-medium text-[var(--ems-text-secondary)]">最高用能</div>
            <div class="mt-1.5 flex items-baseline gap-1 whitespace-nowrap">
              <span class="text-[22px] font-semibold tracking-tight text-[var(--ems-text-primary)] tnum">
                {{ (result?.maxItem?.value ?? 0).toLocaleString() }}
              </span>
              <span class="text-[12px] text-[var(--ems-text-muted)]">{{ result?.unit }}</span>
            </div>
            <div class="mt-1.5 text-[12px] text-[var(--ems-text-muted)] truncate">
              {{ result?.maxItem?.name || '-' }}
            </div>
          </div>

          <div class="rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] px-4 py-3.5 min-w-0">
            <div class="text-[12px] font-medium text-[var(--ems-text-secondary)]">最低用能</div>
            <div class="mt-1.5 flex items-baseline gap-1 whitespace-nowrap">
              <span class="text-[22px] font-semibold tracking-tight text-[var(--ems-text-primary)] tnum">
                {{ checkedNodeIds.length < 2 ? '—' : (result?.minItem?.value ?? 0).toLocaleString() }}
              </span>
              <span v-if="checkedNodeIds.length >= 2" class="text-[12px] text-[var(--ems-text-muted)]">{{ result?.unit }}</span>
            </div>
            <div class="mt-1.5 text-[12px] text-[var(--ems-text-muted)] truncate">
              {{ checkedNodeIds.length < 2 ? '需至少 2 项对比' : result?.minItem?.name || '-' }}
            </div>
          </div>

          <div class="rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] px-4 py-3.5 min-w-0">
            <div class="text-[12px] font-medium text-[var(--ems-text-secondary)]">节点均值</div>
            <div class="mt-1.5 flex items-baseline gap-1 whitespace-nowrap">
              <span class="text-[22px] font-semibold tracking-tight text-[var(--ems-text-primary)] tnum">
                {{ hasAncestorOverlap || checkedNodeIds.length < 2 ? '—' : (result?.avgUsage ?? 0).toLocaleString() }}
              </span>
              <span v-if="!hasAncestorOverlap && checkedNodeIds.length >= 2" class="text-[12px] text-[var(--ems-text-muted)]">{{ result?.unit }}</span>
            </div>
            <div class="mt-1.5 text-[12px] text-[var(--ems-text-muted)] tnum">
              {{
                hasAncestorOverlap
                  ? '存在上下级重叠'
                  : checkedNodeIds.length < 2
                    ? '需至少 2 项对比'
                    : `极差 ${((result?.maxItem?.value ?? 0) - (result?.minItem?.value ?? 0)).toLocaleString()} ${result?.unit}`
              }}
            </div>
          </div>
        </div>

        <!-- 中部双图表：左侧用能排名柱图 + 右侧多节点分时段趋势对比 -->
        <div class="grid grid-cols-1 xl:grid-cols-12 gap-4">
          <section class="xl:col-span-5 rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] p-5">
            <div class="flex items-center justify-between gap-2 mb-3.5">
              <div class="flex items-center gap-2">
                <h2 class="text-[15px] font-medium text-[var(--ems-text-primary)]">
                  {{ rankView === 'bar' ? '用能排名' : '用能占比' }}
                </h2>
                <span class="text-[12px] text-[var(--ems-text-muted)] tnum">{{ result?.unit }}</span>
              </div>
              <div class="flex items-center gap-1.5">
                <div
                  class="inline-flex items-center p-0.5 rounded-[6px] bg-[var(--ems-surface-muted)] border border-[var(--ems-border-subtle)]"
                >
                  <button
                    type="button"
                    class="h-6 px-2.5 rounded-[4px] text-[12px] font-medium transition-all"
                    :class="
                      rankView === 'bar'
                        ? 'bg-[var(--ems-surface)] text-[var(--ems-text-primary)] shadow-[0_1px_2px_rgba(15,23,42,0.06)]'
                        : 'text-[var(--ems-text-secondary)] hover:text-[var(--ems-text-primary)]'
                    "
                    @click="switchRankView('bar')"
                  >
                    排名
                  </button>
                  <el-tooltip
                    :disabled="!hasAncestorOverlap"
                    content="包含上下级重叠节点，不可计算占比"
                    placement="top"
                  >
                    <button
                      type="button"
                      :disabled="hasAncestorOverlap"
                      class="h-6 px-2.5 rounded-[4px] text-[12px] font-medium transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                      :class="
                        rankView === 'pie'
                          ? 'bg-[var(--ems-surface)] text-[var(--ems-text-primary)] shadow-[0_1px_2px_rgba(15,23,42,0.06)]'
                          : 'text-[var(--ems-text-secondary)] hover:text-[var(--ems-text-primary)]'
                      "
                      @click="switchRankView('pie')"
                    >
                      占比
                    </button>
                  </el-tooltip>
                </div>

                <el-tooltip content="导出图表 (PNG)" placement="top">
                  <button
                    type="button"
                    class="h-7 w-7 inline-flex items-center justify-center rounded-[6px] text-[var(--ems-text-secondary)] hover:text-[var(--ems-primary)] hover:bg-[var(--ems-surface-muted)] transition-colors"
                    @click="exportPng('rank')"
                  >
                    <Download :size="14" :stroke-width="1.6" />
                  </button>
                </el-tooltip>
              </div>
            </div>
            <div ref="rankChartRef" class="h-[292px] w-full" />
          </section>

          <section class="xl:col-span-7 rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] p-5">
            <div class="flex items-center justify-between gap-2 mb-3.5">
              <div class="flex items-center gap-2">
                <h2 class="text-[15px] font-medium text-[var(--ems-text-primary)]">趋势对比</h2>
                <span class="text-[12px] text-[var(--ems-text-muted)] tnum">{{ result?.unit }}</span>
              </div>
              <el-tooltip content="导出图表 (PNG)" placement="top">
                <button
                  type="button"
                  class="h-7 w-7 inline-flex items-center justify-center rounded-[6px] text-[var(--ems-text-secondary)] hover:text-[var(--ems-primary)] hover:bg-[var(--ems-surface-muted)] transition-colors"
                  @click="exportPng('trend')"
                >
                  <Download :size="14" :stroke-width="1.6" />
                </button>
              </el-tooltip>
            </div>
            <div ref="trendChartRef" class="h-[292px] w-full" />
          </section>
        </div>

        <!-- 底部排名对比明细表 -->
        <section class="rounded-[8px] border border-[var(--ems-border)] bg-[var(--ems-surface)] overflow-hidden">
          <div class="px-5 py-3.5 border-b border-[var(--ems-border)] flex items-center justify-between gap-2">
            <div class="flex items-center gap-2">
              <h2 class="text-[15px] font-medium text-[var(--ems-text-primary)]">对比明细</h2>
              <span class="text-[12px] text-[var(--ems-text-muted)] tnum">{{ result?.unit }}</span>
            </div>

            <div class="flex items-center gap-2.5">
              <span class="text-[12px] text-[var(--ems-text-muted)] tnum">
                共 {{ result?.items.length ?? 0 }} 项
              </span>
              <span class="h-3.5 w-px bg-[var(--ems-border)]" />
              <button
                type="button"
                class="h-7 px-2 rounded-[6px] inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[var(--ems-text-secondary)] hover:text-[var(--ems-primary)] hover:bg-[var(--ems-surface-muted)] transition-colors"
                @click="exportCsv"
              >
                <Download :size="13.5" :stroke-width="1.6" />
                <span>导出</span>
              </button>
            </div>
          </div>

          <el-table
            :data="result?.items ?? []"
            show-summary
            :summary-method="getSummaries"
            class="ems-datatable w-full"
            empty-text="暂无对比数据"
          >
            <el-table-column prop="rank" label="排名" width="76">
              <template #default="{ row }">
                <span class="tnum font-medium text-[var(--ems-text-secondary)]">{{ row.rank }}</span>
              </template>
            </el-table-column>

            <el-table-column
              prop="name"
              :label="treeMode === 'area' ? '区域' : '部门'"
              min-width="165"
              show-overflow-tooltip
            />

            <el-table-column prop="parentName" label="上级归属" min-width="145" show-overflow-tooltip>
              <template #default="{ row }">
                <span class="text-[var(--ems-text-secondary)]">{{ row.parentName }}</span>
              </template>
            </el-table-column>

            <el-table-column
              prop="currentUsage"
              :label="`用能总量 (${result?.unit || ''})`"
              align="right"
              min-width="132"
            >
              <template #default="{ row }">
                <span class="tnum font-medium text-[var(--ems-text-primary)]">
                  {{ row.currentUsage.toLocaleString() }}
                </span>
              </template>
            </el-table-column>

            <el-table-column
              prop="avgSlotUsage"
              :label="`时段均值 (${result?.unit || ''})`"
              align="right"
              min-width="124"
            >
              <template #default="{ row }">
                <span class="tnum text-[var(--ems-text-secondary)]">
                  {{ row.avgSlotUsage.toLocaleString() }}
                </span>
              </template>
            </el-table-column>

            <el-table-column
              prop="peakSlotUsage"
              :label="`时段峰值 (${result?.unit || ''})`"
              align="right"
              min-width="148"
            >
              <template #default="{ row }">
                <span class="tnum text-[var(--ems-text-primary)]">
                  {{ row.peakSlotUsage.toLocaleString() }}
                </span>
                <span class="ml-1 text-[11.5px] text-[var(--ems-text-muted)] tnum">
                  ({{ row.peakSlotLabel }})
                </span>
              </template>
            </el-table-column>

            <el-table-column prop="diffToAvgRate" label="较均值" align="right" width="96">
              <template #default="{ row }">
                <span class="tnum text-[var(--ems-text-secondary)]">
                  {{ hasAncestorOverlap || checkedNodeIds.length < 2 ? '—' : `${row.diffToAvgRate > 0 ? '+' : ''}${row.diffToAvgRate}%` }}
                </span>
              </template>
            </el-table-column>

            <el-table-column prop="sharePercent" label="占比" align="right" width="88">
              <template #default="{ row }">
                <span class="tnum text-[var(--ems-text-secondary)]">
                  {{ hasAncestorOverlap ? '—' : `${row.sharePercent}%` }}
                </span>
              </template>
            </el-table-column>
          </el-table>
        </section>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { ElMessage, type ElTree } from 'element-plus'
import {
  Building2,
  Download,
  Factory,
  HelpCircle,
  Layers,
  MapPin,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  X
} from 'lucide-vue-next'
import * as echarts from 'echarts'
import { getEnergyBenchmarkApi, getStatisticsTreeApi } from '@/api/energy'
import { useAppStore } from '@/stores/app'
import { useAuthStore } from '@/stores/auth'
import type {
  EnergyBenchmarkItem,
  EnergyBenchmarkResult,
  EnergyMedium,
  StatisticsTreeMode,
  StatisticsTreeNode
} from '@/types/energy'

const appStore = useAppStore()
const authStore = useAuthStore()
const isDeptOnly = computed(() => authStore.effectiveDataScope.scope === 'DEPT')

const treeMode = ref<StatisticsTreeMode>(isDeptOnly.value ? 'department' : 'area')
const treeCollapsed = ref(false)
const treeKeyword = ref('')
const treeData = ref<StatisticsTreeNode[]>([])
const checkedNodeIds = ref<string[]>([])
const treeRef = ref<InstanceType<typeof ElTree> | null>(null)

const medium = ref<EnergyMedium>('electricity')
const granularity = ref<'day' | 'month' | 'year' | 'custom'>('month')
const selectedPeriod = ref('2026-12')
const customRange = ref<[string, string]>(['2026-12-15', '2026-12-29'])
const rankView = ref<'bar' | 'pie'>('bar')

const result = ref<EnergyBenchmarkResult | null>(null)
const rankChartRef = ref<HTMLElement | null>(null)
const trendChartRef = ref<HTMLElement | null>(null)

let rankChart: echarts.ECharts | null = null
let trendChart: echarts.ECharts | null = null
let ro: ResizeObserver | null = null

const SERIES_PALETTE = [
  '#2563EB',
  '#0EA5E9',
  '#10B981',
  '#F59E0B',
  '#6366F1',
  '#EC4899',
  '#14B8A6',
  '#64748B'
]

const mediumOptions: { label: string; value: EnergyMedium }[] = [
  { label: '电力', value: 'electricity' },
  { label: '水', value: 'water' },
  { label: '天然气', value: 'gas' }
]

const granularityOptions: { label: string; value: 'day' | 'month' | 'year' | 'custom' }[] = [
  { label: '日', value: 'day' },
  { label: '月', value: 'month' },
  { label: '年', value: 'year' },
  { label: '自定义', value: 'custom' }
]

function makeRange(days: number): [Date, Date] {
  const end = new Date(2026, 11, 29)
  const start = new Date(end)
  start.setDate(end.getDate() - (days - 1))
  return [start, end]
}

const customShortcuts = [
  { text: '近 7 天', value: () => makeRange(7) },
  { text: '近 15 天', value: () => makeRange(15) },
  { text: '近 30 天', value: () => makeRange(30) }
]

const currentMediumLabel = computed(
  () => mediumOptions.find((m) => m.value === medium.value)?.label ?? '电力'
)

const mainPeriodLabel = computed(() =>
  granularity.value === 'custom' ? `${customRange.value[0]}~${customRange.value[1]}` : selectedPeriod.value
)

const hasAncestorOverlap = computed(() => {
  if (checkedNodeIds.value.length < 2) return false
  const checkedSet = new Set(checkedNodeIds.value)
  let overlap = false
  const walk = (nodes: StatisticsTreeNode[], hasSelectedAncestor: boolean) => {
    for (const n of nodes) {
      const selfSelected = checkedSet.has(n.id)
      if (selfSelected && hasSelectedAncestor) {
        overlap = true
        return
      }
      if (n.children?.length) walk(n.children, hasSelectedAncestor || selfSelected)
    }
  }
  walk(treeData.value, false)
  return overlap
})

function filterTreeNode(value: string, data: Record<string, unknown>) {
  if (!value) return true
  return String(data.label || '').toLowerCase().includes(value.trim().toLowerCase())
}

watch(treeKeyword, (val) => {
  treeRef.value?.filter(val)
})

function getDefaultNodeIds(nodes: StatisticsTreeNode[]): string[] {
  if (!nodes.length) return []
  // 默认勾选同级工厂或区域节点（最多 6 项），便于直接横向对比
  if (nodes.length === 1 && nodes[0].children?.length) {
    return nodes[0].children.slice(0, 6).map((c) => c.id)
  }
  return nodes.slice(0, 6).map((n) => n.id)
}

async function loadTree() {
  treeData.value = await getStatisticsTreeApi(treeMode.value)
  const defaults = getDefaultNodeIds(treeData.value)
  checkedNodeIds.value = defaults
  await nextTick()
  treeRef.value?.setCheckedKeys(defaults, false)
  await fetchData()
}

function switchTreeMode(mode: StatisticsTreeMode) {
  if (treeMode.value === mode) return
  treeMode.value = mode
  treeKeyword.value = ''
  loadTree()
}

function selectDefaultNodes() {
  const defaults = getDefaultNodeIds(treeData.value)
  checkedNodeIds.value = defaults
  treeRef.value?.setCheckedKeys(defaults, false)
  fetchData()
}

function clearCheckedNodes() {
  checkedNodeIds.value = []
  treeRef.value?.setCheckedKeys([], false)
  fetchData()
}

function selectDirectChildren(node: StatisticsTreeNode) {
  if (!node.children?.length) return
  const keys = node.children.slice(0, 8).map((c) => c.id)
  if (node.children.length > 8) {
    ElMessage.info(`「${node.label}」下共 ${node.children.length} 个子节点，已自动选取前 8 项`)
  }
  checkedNodeIds.value = keys
  treeRef.value?.setCheckedKeys(keys, false)
  fetchData()
}

function removeCheckedNode(id: string) {
  const next = checkedNodeIds.value.filter((k) => k !== id)
  checkedNodeIds.value = next
  treeRef.value?.setCheckedKeys(next, false)
  fetchData()
}

function handleTreeCheck(_node: StatisticsTreeNode, state: { checkedKeys: (string | number)[] }) {
  const keys = state.checkedKeys.map(String)
  if (keys.length > 8) {
    ElMessage.warning('单次横向对比最多支持勾选 8 个节点')
    const trimmed = keys.slice(0, 8)
    checkedNodeIds.value = trimmed
    treeRef.value?.setCheckedKeys(trimmed, false)
    return
  }
  checkedNodeIds.value = keys
  fetchData()
}

function toggleTreePanel() {
  treeCollapsed.value = !treeCollapsed.value
  nextTick(() => {
    rankChart?.resize()
    trendChart?.resize()
  })
}

function switchMedium(val: EnergyMedium) {
  if (medium.value === val) return
  medium.value = val
  fetchData()
}

function switchGranularity(val: 'day' | 'month' | 'year' | 'custom') {
  if (granularity.value === val) return
  granularity.value = val
  if (val === 'day') selectedPeriod.value = '2026-12-29'
  else if (val === 'year') selectedPeriod.value = '2026'
  else if (val === 'month') selectedPeriod.value = '2026-12'
  fetchData()
}

function handleCustomRangeChange(val: [string, string] | null) {
  if (!val || val.length !== 2) return
  const diffDays =
    Math.floor(
      (new Date(`${val[1]}T00:00:00`).getTime() - new Date(`${val[0]}T00:00:00`).getTime()) /
        86400000
    ) + 1
  if (diffDays > 90) {
    ElMessage.warning('自定义区间最长支持 90 天，已自动截取前 90 天')
    const capped = new Date(`${val[0]}T00:00:00`)
    capped.setDate(capped.getDate() + 89)
    const pad = (n: number) => String(n).padStart(2, '0')
    customRange.value = [
      val[0],
      `${capped.getFullYear()}-${pad(capped.getMonth() + 1)}-${pad(capped.getDate())}`
    ]
  }
  fetchData()
}

function switchRankView(view: 'bar' | 'pie') {
  if (view === 'pie' && hasAncestorOverlap.value) return
  if (rankView.value === view) return
  rankView.value = view
  renderCharts()
}

watch(hasAncestorOverlap, (overlap) => {
  if (overlap && rankView.value === 'pie') {
    rankView.value = 'bar'
    renderCharts()
  }
})

function getSummaries(param: { columns: Array<{ property?: string }>; data: EnergyBenchmarkItem[] }) {
  const { columns, data: rows } = param
  const curSum = rows.reduce((s, r) => s + r.currentUsage, 0)

  return columns.map((col, idx) => {
    if (idx === 0) return '合计'
    const prop = col.property as keyof EnergyBenchmarkItem | undefined
    if (prop === 'currentUsage') return hasAncestorOverlap.value ? '—' : curSum.toLocaleString()
    if (prop === 'sharePercent') return hasAncestorOverlap.value ? '—' : '100%'
    return ''
  })
}

function renderCharts() {
  if (!result.value || !result.value.items.length) {
    rankChart?.dispose()
    rankChart = null
    trendChart?.dispose()
    trendChart = null
    return
  }

  const style = getComputedStyle(document.documentElement)
  const textMuted = style.getPropertyValue('--ems-text-muted').trim() || '#94a3b8'
  const border = style.getPropertyValue('--ems-border').trim() || '#e2e8f0'
  const surface = style.getPropertyValue('--ems-surface').trim() || '#ffffff'
  const textPrimary = style.getPropertyValue('--ems-text-primary').trim() || '#0f172a'

  const items = result.value.items
  const unit = result.value.unit

  // 1. 排名柱图 / 占比环形图
  if (rankChartRef.value) {
    if (!rankChart) rankChart = echarts.init(rankChartRef.value)

    if (rankView.value === 'bar') {
      rankChart.setOption(
        {
          grid: { top: 20, right: 24, bottom: 24, left: 126 },
          tooltip: {
            trigger: 'axis',
            axisPointer: { type: 'shadow' },
            backgroundColor: surface,
            borderColor: border,
            borderWidth: 1,
            textStyle: { color: textPrimary, fontSize: 12 },
            valueFormatter: (val: unknown) => `${Number(val ?? 0).toLocaleString()} ${unit}`
          },
          xAxis: {
            type: 'value',
            splitLine: { lineStyle: { color: border, type: 'dashed' } },
            axisLabel: {
              color: textMuted,
              fontSize: 11,
              formatter: (v: number) => (v >= 10000 ? `${(v / 10000).toFixed(0)}万` : String(v))
            }
          },
          yAxis: {
            type: 'category',
            inverse: true,
            data: items.map((i) => `${i.rank}. ${i.name}`),
            axisLine: { lineStyle: { color: border } },
            axisTick: { show: false },
            axisLabel: {
              color: textPrimary,
              fontSize: 12,
              width: 112,
              overflow: 'truncate'
            }
          },
          series: [
            {
              name: '用能总量',
              type: 'bar',
              barMaxWidth: 20,
              data: items.map((i, idx) => ({
                value: i.currentUsage,
                itemStyle: {
                  color: SERIES_PALETTE[idx % SERIES_PALETTE.length],
                  borderRadius: [0, 3, 3, 0]
                }
              })),
              markLine:
                !hasAncestorOverlap.value && items.length >= 2
                  ? {
                      silent: true,
                      symbol: 'none',
                      lineStyle: { type: 'dashed', color: textMuted, width: 1, opacity: 0.85 },
                      label: {
                        formatter: `均值 ${result.value.avgUsage.toLocaleString()}`,
                        color: textMuted,
                        fontSize: 11,
                        position: 'insideEndTop'
                      },
                      data: [{ xAxis: result.value.avgUsage }]
                    }
                  : undefined
            }
          ]
        },
        true
      )
    } else {
      rankChart.setOption(
        {
          tooltip: {
            trigger: 'item',
            backgroundColor: surface,
            borderColor: border,
            borderWidth: 1,
            textStyle: { color: textPrimary, fontSize: 12 },
            formatter: (p: { name?: string; value?: number; percent?: number }) =>
              `<div style="font-variant-numeric:tabular-nums">
                <div style="color:${textMuted};margin-bottom:2px">${p.name}</div>
                <div style="font-weight:600">${Number(p.value ?? 0).toLocaleString()} ${unit} (${p.percent}%)</div>
              </div>`
          },
          legend: {
            bottom: 0,
            type: 'scroll',
            itemWidth: 10,
            itemHeight: 8,
            textStyle: { color: textMuted, fontSize: 11.5 }
          },
          series: [
            {
              name: '用能占比',
              type: 'pie',
              radius: ['50%', '74%'],
              center: ['50%', '44%'],
              avoidLabelOverlap: true,
              itemStyle: { borderColor: surface, borderWidth: 2 },
              label: {
                show: true,
                color: textPrimary,
                fontSize: 11.5,
                formatter: '{d}%'
              },
              labelLine: { length: 10, length2: 10 },
              color: SERIES_PALETTE,
              data: items.map((i) => ({
                name: i.name,
                value: i.currentUsage
              }))
            }
          ]
        },
        true
      )
    }
  }

  // 2. 多节点分时段趋势叠加折线图
  if (trendChartRef.value) {
    if (!trendChart) trendChart = echarts.init(trendChartRef.value)
    const count = result.value.labels.length
    const labelInterval =
      count > 31 ? Math.ceil(count / 12) : granularity.value === 'month' ? 2 : granularity.value === 'day' ? 1 : 0

    trendChart.setOption(
      {
        grid: { top: 38, right: 16, bottom: 26, left: 56 },
        legend: {
          top: 0,
          right: 0,
          type: 'scroll',
          itemWidth: 12,
          itemHeight: 8,
          textStyle: { color: textMuted, fontSize: 11.5 }
        },
        tooltip: {
          trigger: 'axis',
          backgroundColor: surface,
          borderColor: border,
          borderWidth: 1,
          textStyle: { color: textPrimary, fontSize: 12 },
          valueFormatter: (val: unknown) => `${Number(val ?? 0).toLocaleString()} ${unit}`
        },
        xAxis: {
          type: 'category',
          boundaryGap: false,
          data: result.value.labels,
          axisLine: { lineStyle: { color: border } },
          axisTick: { show: false },
          axisLabel: {
            color: textMuted,
            fontSize: 11,
            interval: labelInterval
          }
        },
        yAxis: {
          type: 'value',
          splitLine: { lineStyle: { color: border, type: 'dashed' } },
          axisLabel: { color: textMuted, fontSize: 11 }
        },
        series: items.map((item, idx) => ({
          name: item.name,
          type: 'line',
          smooth: 0.35,
          showSymbol: false,
          symbolSize: 5,
          lineStyle: { width: 2, color: SERIES_PALETTE[idx % SERIES_PALETTE.length] },
          itemStyle: { color: SERIES_PALETTE[idx % SERIES_PALETTE.length] },
          data: item.trendValues
        }))
      },
      true
    )
  }
}

async function fetchData() {
  result.value = await getEnergyBenchmarkApi({
    treeMode: treeMode.value,
    nodeIds: checkedNodeIds.value,
    medium: medium.value,
    granularity: granularity.value,
    period: selectedPeriod.value,
    customRange: granularity.value === 'custom' ? customRange.value : undefined
  })
  await nextTick()
  renderCharts()
  observeCharts()
}

function observeCharts() {
  ro?.disconnect()
  ro = new ResizeObserver(() => {
    rankChart?.resize()
    trendChart?.resize()
  })
  if (rankChartRef.value) ro.observe(rankChartRef.value)
  if (trendChartRef.value) ro.observe(trendChartRef.value)
}

function exportPng(kind: 'rank' | 'trend') {
  const target = kind === 'rank' ? rankChart : trendChart
  if (!target) return
  const surface =
    getComputedStyle(document.documentElement).getPropertyValue('--ems-surface').trim() || '#ffffff'
  const label = kind === 'rank' ? (rankView.value === 'bar' ? '用能排名' : '用能占比') : '趋势对比'
  const a = document.createElement('a')
  a.href = target.getDataURL({ type: 'png', pixelRatio: 2, backgroundColor: surface })
  a.download = `横向对比_${label}_${currentMediumLabel.value}_${mainPeriodLabel.value}.png`
  a.click()
  ElMessage.success('已导出图表 (PNG)')
}

function exportCsv() {
  if (!result.value || !result.value.items.length) return
  const u = result.value.unit
  const headers = [
    '排名',
    treeMode.value === 'area' ? '区域' : '部门',
    '上级归属',
    `用能总量(${u})`,
    `时段均值(${u})`,
    `时段峰值(${u})`,
    '峰值时段',
    '较均值(%)',
    '占比(%)'
  ]
  const lines = [
    headers.join(','),
    ...result.value.items.map((r) =>
      [r.rank, r.name, r.parentName, r.currentUsage, r.avgSlotUsage, r.peakSlotUsage, r.peakSlotLabel, r.diffToAvgRate, r.sharePercent].join(',')
    )
  ]
  const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `横向对比_${currentMediumLabel.value}_${mainPeriodLabel.value}.csv`
  a.click()
  URL.revokeObjectURL(url)
  ElMessage.success('已导出对比明细')
}

watch(() => [appStore.themeMode, appStore.themeColor], () => nextTick(renderCharts))

onMounted(loadTree)

onBeforeUnmount(() => {
  ro?.disconnect()
  rankChart?.dispose()
  trendChart?.dispose()
})
</script>
