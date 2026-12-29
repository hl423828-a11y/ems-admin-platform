<template>
  <span
    class="ems-status-badge"
    :class="[
      `ems-status-badge--${type}`,
      { 'ems-status-badge--pill': pill }
    ]"
  >
    <span v-if="dot" class="ems-status-badge__dot" />
    <slot>{{ text }}</slot>
  </span>
</template>

<script setup lang="ts">
export type StatusBadgeType = 'success' | 'warning' | 'danger' | 'info' | 'default'

withDefaults(
  defineProps<{
    type?: StatusBadgeType
    text?: string
    dot?: boolean
    pill?: boolean
  }>(),
  {
    type: 'default',
    text: '',
    dot: false,
    pill: false
  }
)
</script>
