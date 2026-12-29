<template>
  <div class="ems-datatable-card">
    <!-- 全局 FilterBar 工具栏插槽 -->
    <div v-if="$slots.toolbar" class="ems-datatable-toolbar">
      <slot name="toolbar" />
    </div>

    <!-- 兼容已有页面的筛选栏插槽 -->
    <div v-else-if="$slots.filter || $slots['toolbar-extra']" class="ems-datatable-filter">
      <div class="flex flex-wrap items-center gap-2 min-w-0 flex-1">
        <slot name="filter" />
      </div>
      <div
        v-if="$slots['toolbar-extra']"
        class="flex items-center gap-2.5 shrink-0 text-[12px] text-[var(--ems-text-secondary)] tnum"
      >
        <slot name="toolbar-extra" />
      </div>
    </div>

    <!-- 固定表头 + 可滚动表体 -->
    <div class="ems-datatable-body">
      <el-table
        :key="tableKey"
        v-loading="loading"
        :data="displayData"
        :row-key="rowKey"
        :max-height="maxHeight"
        :default-expand-all="defaultExpandAll"
        :indent="indent"
        :tree-props="treeProps"
        :row-class-name="rowClassName"
        class="w-full ems-datatable"
        :class="{ 'ems-tree-table': treeMode }"
      >
        <slot />

        <template #empty>
          <div class="py-10 text-center text-[13px] text-[var(--ems-text-muted)]">
            {{ emptyText }}
          </div>
        </template>
      </el-table>
    </div>

    <!-- 统一底部分页栏 -->
    <div v-if="showPagination" class="ems-datatable-footer">
      <div class="text-[12px] text-[var(--ems-text-secondary)] tnum">
        <slot name="pagination-left" :total="resolvedTotal">
          共
          <strong class="font-semibold text-[var(--ems-text-primary)]">{{ resolvedTotal }}</strong>
          {{ totalUnit }}
        </slot>
      </div>

      <el-pagination
        v-model:current-page="innerPage"
        v-model:page-size="innerPageSize"
        :page-sizes="pageSizes"
        :total="paginationTotal"
        size="small"
        background
        layout="sizes, prev, pager, next"
        @size-change="handleSizeChange"
        @current-change="handleCurrentChange"
      />
    </div>
  </div>
</template>

<script setup lang="ts" generic="T extends Record<string, any> = Record<string, any>">
import { computed, ref, watch } from 'vue'

const props = withDefaults(
  defineProps<{
    data: T[]
    loading?: boolean
    rowKey?: string
    maxHeight?: string | number
    treeMode?: boolean
    indent?: number
    treeProps?: { children?: string; hasChildren?: string }
    defaultExpandAll?: boolean
    tableKey?: string | number
    rowClassName?: string | ((data: { row: T; rowIndex: number }) => string)
    emptyText?: string
    showPagination?: boolean
    remotePagination?: boolean
    total?: number
    totalUnit?: string
    page?: number
    pageSize?: number
    pageSizes?: number[]
  }>(),
  {
    loading: false,
    rowKey: 'id',
    maxHeight: 'calc(100vh - 340px)',
    treeMode: false,
    indent: 24,
    treeProps: () => ({ children: 'children' }),
    defaultExpandAll: true,
    tableKey: 0,
    emptyText: '暂无数据',
    showPagination: true,
    remotePagination: false,
    totalUnit: '条记录',
    page: 1,
    pageSize: 10,
    pageSizes: () => [10, 20, 50]
  }
)

const emit = defineEmits<{
  (e: 'update:page', val: number): void
  (e: 'update:pageSize', val: number): void
  (e: 'page-change', payload: { page: number; pageSize: number }): void
}>()

const innerPage = ref(props.page)
const innerPageSize = ref(props.pageSize)

watch(
  () => props.page,
  (val) => {
    if (val !== innerPage.value) innerPage.value = val
  }
)

watch(
  () => props.pageSize,
  (val) => {
    if (val !== innerPageSize.value) innerPageSize.value = val
  }
)

// 分页组件实际分页基数（客户端模式下按顶层数组长度分页，远程模式下按传入 total 分页）
const paginationTotal = computed(() =>
  props.remotePagination ? (props.total ?? props.data.length) : props.data.length
)

// 左侧文案展示总数（树形表格允许传入包含子节点的真实节点总数）
const resolvedTotal = computed(() => props.total ?? props.data.length)

watch(
  () => props.data.length,
  (len) => {
    if (props.remotePagination) return
    const maxPage = Math.max(1, Math.ceil(len / innerPageSize.value))
    if (innerPage.value > maxPage) {
      innerPage.value = 1
      emit('update:page', 1)
    }
  }
)

const displayData = computed(() => {
  if (!props.showPagination || props.remotePagination) {
    return props.data
  }
  const start = (innerPage.value - 1) * innerPageSize.value
  return props.data.slice(start, start + innerPageSize.value)
})

function handleSizeChange(size: number) {
  innerPage.value = 1
  innerPageSize.value = size
  emit('update:page', 1)
  emit('update:pageSize', size)
  emit('page-change', { page: 1, pageSize: size })
}

function handleCurrentChange(page: number) {
  innerPage.value = page
  emit('update:page', page)
  emit('page-change', { page, pageSize: innerPageSize.value })
}
</script>
