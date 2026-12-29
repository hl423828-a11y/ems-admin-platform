<template>
  <div class="ems-filterbar" :class="{ 'ems-filterbar--bordered': bordered }">
    <div class="ems-filterbar-controls">
      <slot />
      <div v-if="showActions" class="ems-filterbar-actions">
        <slot name="actions">
          <el-button type="primary" :loading="loading" @click="emit('search')">
            {{ searchText }}
          </el-button>
          <el-button @click="emit('reset')">
            {{ resetText }}
          </el-button>
        </slot>
      </div>
    </div>

    <div v-if="$slots.extra" class="ems-filterbar-extra">
      <slot name="extra" />
    </div>
  </div>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    bordered?: boolean
    showActions?: boolean
    searchText?: string
    resetText?: string
    loading?: boolean
  }>(),
  {
    bordered: true,
    showActions: true,
    searchText: '查询',
    resetText: '重置',
    loading: false
  }
)

const emit = defineEmits<{
  (e: 'search'): void
  (e: 'reset'): void
}>()
</script>
