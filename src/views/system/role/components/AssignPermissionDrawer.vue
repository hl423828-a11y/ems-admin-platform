<template>
  <Drawer
    v-model="visible"
    title="分配功能权限"
    size="520px"
    :show-footer="true"
  >
    <div v-if="role" class="flex flex-col h-full">
      <!-- 精简角色摘要（扁平无嵌套卡） -->
      <div class="pb-3.5 mb-3.5 border-b border-[var(--ems-border)] flex items-center justify-between gap-3">
        <div class="min-w-0">
          <div class="text-[14px] font-semibold text-[var(--ems-text-primary)] truncate">
            {{ role.name }}
            <span class="ml-1.5 text-[12px] font-normal font-mono text-[var(--ems-text-muted)]">
              {{ role.code }}
            </span>
          </div>
        </div>
        <StatusBadge
          v-if="role.isBuiltin"
          type="info"
          text="内置全量权限"
        />
      </div>

      <!-- 搜索与树控制条 -->
      <div class="space-y-2.5 mb-3">
        <el-input
          v-model="filterText"
          placeholder="筛选权限名称或标识"
          clearable
          size="small"
        >
          <template #prefix>
            <Search :size="13" :stroke-width="1.5" class="text-[var(--ems-text-muted)]" />
          </template>
        </el-input>

        <div class="flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
          <div class="flex items-center gap-4">
            <el-checkbox v-model="expandAll" size="small" @change="handleExpandAllChange">
              展开 / 折叠
            </el-checkbox>
            <el-checkbox
              v-model="checkAll"
              size="small"
              :disabled="Boolean(role.isBuiltin)"
              @change="handleCheckAllChange"
            >
              全选
            </el-checkbox>
            <el-checkbox v-model="checkStrictly" size="small" :disabled="Boolean(role.isBuiltin)">
              父子联动
            </el-checkbox>
          </div>
          <span class="text-[12px] text-[var(--ems-text-muted)] tnum">
            共 {{ allPermIds.length }} 项
          </span>
        </div>
      </div>

      <!-- 权限复选树（纯文字去彩色标签） -->
      <div
        class="flex-1 overflow-y-auto border border-[var(--ems-border)] rounded-[6px] p-3 bg-[var(--ems-surface)]"
      >
        <el-tree
          ref="treeRef"
          v-loading="loading"
          :data="permTree"
          node-key="id"
          show-checkbox
          default-expand-all
          :check-strictly="!checkStrictly"
          :filter-node-method="filterPermNode"
          :props="{ label: 'name', children: 'children' }"
        >
          <template #default="{ data }">
            <div class="flex items-center justify-between w-full pr-2 text-[13.5px] gap-2 min-w-0">
              <div class="flex items-center gap-2 min-w-0">
                <span class="text-[11.5px] text-[var(--ems-text-muted)] shrink-0">
                  {{ PERM_TYPE_MAP[data.type as PermissionType].label }}
                </span>
                <span class="text-[var(--ems-text-primary)] truncate">{{ data.name }}</span>
              </div>
              <span class="text-[11.5px] font-mono text-[var(--ems-text-muted)] shrink-0">
                {{ data.permCode }}
              </span>
            </div>
          </template>
        </el-tree>
      </div>
    </div>

    <template #footer>
      <div class="flex items-center justify-end gap-2 w-full">
        <el-button @click="visible = false">取消</el-button>
        <el-button
          type="primary"
          :disabled="Boolean(role?.isBuiltin)"
          :loading="submitting"
          @click="handleSubmit"
        >
          保存
        </el-button>
      </div>
    </template>
  </Drawer>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { ElMessage, type ElTree } from 'element-plus'
import { Search } from 'lucide-vue-next'
import {
  PERM_TYPE_MAP,
  type PermissionTreeNode,
  type PermissionType,
  type Role
} from '@/types/system'
import { getPermissionTree } from '@/api/permission'
import { assignRolePermissions } from '@/api/role'

const props = defineProps<{
  modelValue: boolean
  role: Role | null
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'saved'): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (v) => emit('update:modelValue', v)
})

const treeRef = ref<InstanceType<typeof ElTree>>()
const loading = ref(false)
const submitting = ref(false)
const permTree = ref<PermissionTreeNode[]>([])
const filterText = ref('')

const expandAll = ref(true)
const checkAll = ref(false)
const checkStrictly = ref(true)

const allPermIds = ref<string[]>([])
const leafIdSet = ref<Set<string>>(new Set())

watch(filterText, (val) => {
  treeRef.value?.filter(val)
})

function filterPermNode(value: string, data: Record<string, unknown>) {
  if (!value.trim()) return true
  const kw = value.trim().toLowerCase()
  return (
    String(data.name || '').toLowerCase().includes(kw) ||
    String(data.permCode || '').toLowerCase().includes(kw)
  )
}

function collectIds(nodes: PermissionTreeNode[]) {
  const ids: string[] = []
  const leaves = new Set<string>()
  const walk = (list: PermissionTreeNode[]) => {
    for (const node of list) {
      ids.push(node.id)
      if (node.children && node.children.length > 0) {
        walk(node.children)
      } else {
        leaves.add(node.id)
      }
    }
  }
  walk(nodes)
  allPermIds.value = ids
  leafIdSet.value = leaves
}

async function initTree() {
  if (!props.role) return
  loading.value = true
  filterText.value = ''
  try {
    permTree.value = await getPermissionTree()
    collectIds(permTree.value)
    expandAll.value = true
    checkStrictly.value = true

    await nextTick()
    const targetIds = props.role.isBuiltin ? allPermIds.value : props.role.permissionIds
    const initialChecked = targetIds.filter((id) => leafIdSet.value.has(id))
    treeRef.value?.setCheckedKeys(initialChecked, false)
    checkAll.value = allPermIds.value.length > 0 && targetIds.length >= allPermIds.value.length
  } finally {
    loading.value = false
  }
}

watch(
  () => [props.modelValue, props.role] as const,
  ([open]) => {
    if (open) {
      initTree()
    }
  },
  { immediate: true }
)

function handleExpandAllChange(val: string | number | boolean) {
  const expanded = Boolean(val)
  const nodesMap = treeRef.value?.store.nodesMap
  if (!nodesMap) return
  Object.values(nodesMap).forEach((node) => {
    node.expanded = expanded
  })
}

function handleCheckAllChange(val: string | number | boolean) {
  if (val) {
    treeRef.value?.setCheckedKeys(allPermIds.value, false)
  } else {
    treeRef.value?.setCheckedKeys([], false)
  }
}

async function handleSubmit() {
  if (!props.role || !treeRef.value) return
  submitting.value = true
  try {
    const checkedKeys = treeRef.value.getCheckedKeys(false) as string[]
    const halfCheckedKeys = checkStrictly.value
      ? (treeRef.value.getHalfCheckedKeys() as string[])
      : []
    const mergedIds = Array.from(new Set([...checkedKeys, ...halfCheckedKeys]))

    await assignRolePermissions(props.role.id, mergedIds)
    ElMessage.success(`已更新「${props.role.name}」的功能权限（${mergedIds.length} 项）`)
    visible.value = false
    emit('saved')
  } catch (err) {
    ElMessage.error(err instanceof Error ? err.message : '保存失败')
  } finally {
    submitting.value = false
  }
}
</script>
