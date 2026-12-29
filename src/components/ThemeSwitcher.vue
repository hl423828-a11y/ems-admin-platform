<template>
  <div class="inline-flex items-center gap-1.5">
    <!-- 一键明暗快捷切换 -->
    <el-tooltip
      :content="appStore.isDark ? '切换为浅色外观' : '切换为深色外观'"
      placement="bottom"
    >
      <button
        type="button"
        class="h-8 w-8 inline-flex items-center justify-center rounded-[6px] ems-header-control"
        @click="appStore.toggleDarkMode"
      >
        <Sun v-if="appStore.isDark" :size="15" :stroke-width="1.7" class="text-amber-400" />
        <Moon v-else :size="15" :stroke-width="1.7" />
      </button>
    </el-tooltip>

    <!-- 主题设置浮层 -->
    <el-popover
      placement="bottom-end"
      :width="296"
      trigger="click"
      popper-class="ems-theme-popover"
    >
      <template #reference>
        <button
          type="button"
          class="h-8 px-2.5 inline-flex items-center gap-1.5 rounded-[6px] ems-header-control text-[12.5px] font-medium"
          title="主题与外观设置"
        >
          <Palette :size="14" :stroke-width="1.7" />
          <span class="hidden sm:inline">主题</span>
          <span
            class="w-2.5 h-2.5 rounded-full shrink-0 ring-1 ring-black/10"
            :style="{ background: appStore.activeColorPreset.gradient }"
          />
        </button>
      </template>

      <div class="space-y-4 py-0.5 select-none">
        <!-- 顶部标题与重置 -->
        <div class="flex items-center justify-between pb-2.5 border-b border-[var(--ems-border-subtle)]">
          <div class="flex items-center gap-2">
            <Palette :size="15" :stroke-width="1.75" class="ems-primary-text" />
            <span class="text-[13.5px] font-semibold text-[var(--ems-text-primary)]">
              主题与外观设置
            </span>
          </div>
          <button
            type="button"
            class="text-[11.5px] text-[var(--ems-text-secondary)] hover:text-[var(--ems-primary)] transition-colors"
            @click="appStore.resetTheme"
          >
            恢复默认
          </button>
        </div>

        <!-- 1. 外观模式 -->
        <div>
          <div class="text-[11.5px] font-medium text-[var(--ems-text-secondary)] mb-2">
            外观模式
          </div>
          <div
            class="grid grid-cols-3 gap-1 p-1 rounded-[8px] bg-[var(--ems-surface-subtle)] border border-[var(--ems-border)]"
          >
            <button
              v-for="item in modeOptions"
              :key="item.value"
              type="button"
              class="flex items-center justify-center gap-1.5 py-1.5 rounded-[6px] text-[12px] font-medium transition-all"
              :class="
                appStore.themeMode === item.value
                  ? 'bg-[var(--ems-surface)] text-[var(--ems-text-primary)] shadow-sm ring-1 ring-[var(--ems-border)]'
                  : 'text-[var(--ems-text-secondary)] hover:text-[var(--ems-text-primary)]'
              "
              @click="appStore.setThemeMode(item.value)"
            >
              <component :is="item.icon" :size="13" :stroke-width="1.75" />
              <span>{{ item.label }}</span>
            </button>
          </div>
        </div>

        <!-- 2. 主题配色方案 -->
        <div>
          <div class="text-[11.5px] font-medium text-[var(--ems-text-secondary)] mb-2">
            主题配色
          </div>
          <div class="grid grid-cols-2 gap-2">
            <button
              v-for="preset in THEME_COLOR_PRESETS"
              :key="preset.key"
              type="button"
              class="flex items-center justify-between gap-2 px-2.5 py-2 rounded-[8px] border text-left transition-all"
              :class="
                appStore.themeColor === preset.key
                  ? 'border-[var(--ems-primary)] bg-[var(--ems-primary-soft)]'
                  : 'border-[var(--ems-border)] bg-[var(--ems-surface)] hover:border-[var(--ems-border-strong)]'
              "
              @click="appStore.setThemeColor(preset.key)"
            >
              <div class="flex items-center gap-2 min-w-0">
                <span
                  class="w-4 h-4 rounded-full shrink-0 shadow-sm"
                  :style="{ background: preset.gradient }"
                />
                <div class="min-w-0">
                  <div class="text-[12px] font-medium text-[var(--ems-text-primary)] truncate">
                    {{ preset.label }}
                  </div>
                  <div class="text-[10.5px] text-[var(--ems-text-muted)] truncate">
                    {{ preset.desc }}
                  </div>
                </div>
              </div>
              <Check
                v-if="appStore.themeColor === preset.key"
                :size="13.5"
                :stroke-width="2.2"
                class="ems-primary-text shrink-0"
              />
            </button>
          </div>
        </div>

        <!-- 3. 侧边栏风格 -->
        <div>
          <div class="flex items-center justify-between mb-2">
            <span class="text-[11.5px] font-medium text-[var(--ems-text-secondary)]">
              侧边栏风格
            </span>
            <span
              v-if="appStore.isDark"
              class="text-[10.5px] text-[var(--ems-text-muted)]"
            >
              深色外观下自动暗色
            </span>
          </div>
          <div class="grid grid-cols-2 gap-2">
            <button
              type="button"
              :disabled="appStore.isDark"
              class="group rounded-[8px] border p-2 text-left transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              :class="
                !appStore.effectiveSidebarDark
                  ? 'border-[var(--ems-primary)] bg-[var(--ems-primary-soft)]'
                  : 'border-[var(--ems-border)] bg-[var(--ems-surface)] hover:border-[var(--ems-border-strong)]'
              "
              @click="appStore.setSidebarTheme('light')"
            >
              <div class="flex h-8 rounded-[5px] overflow-hidden border border-[#E2E8F0] mb-1.5">
                <div class="w-4 bg-white border-r border-[#E2E8F0] p-1 space-y-1">
                  <div class="h-1 rounded-full bg-[#2563EB]" />
                  <div class="h-1 rounded-full bg-[#CBD5E1]" />
                </div>
                <div class="flex-1 bg-[#F8FAFC] p-1 space-y-1">
                  <div class="h-1.5 w-8 rounded bg-white border border-[#E2E8F0]" />
                  <div class="h-3 rounded bg-white border border-[#E2E8F0]" />
                </div>
              </div>
              <div class="flex items-center justify-between">
                <span class="text-[12px] font-medium text-[var(--ems-text-primary)]">极简纯白</span>
                <Check
                  v-if="!appStore.effectiveSidebarDark"
                  :size="13"
                  :stroke-width="2.2"
                  class="ems-primary-text"
                />
              </div>
            </button>

            <button
              type="button"
              :disabled="appStore.isDark"
              class="group rounded-[8px] border p-2 text-left transition-all disabled:opacity-75 disabled:cursor-not-allowed"
              :class="
                appStore.effectiveSidebarDark
                  ? 'border-[var(--ems-primary)] bg-[var(--ems-primary-soft)]'
                  : 'border-[var(--ems-border)] bg-[var(--ems-surface)] hover:border-[var(--ems-border-strong)]'
              "
              @click="appStore.setSidebarTheme('dark')"
            >
              <div class="flex h-8 rounded-[5px] overflow-hidden border border-[#334155]/40 mb-1.5">
                <div class="w-4 bg-[#0F172A] p-1 space-y-1">
                  <div class="h-1 rounded-full bg-[#3B82F6]" />
                  <div class="h-1 rounded-full bg-[#475569]" />
                </div>
                <div class="flex-1 bg-[#F8FAFC] p-1 space-y-1">
                  <div class="h-1.5 w-8 rounded bg-white border border-[#E2E8F0]" />
                  <div class="h-3 rounded bg-white border border-[#E2E8F0]" />
                </div>
              </div>
              <div class="flex items-center justify-between">
                <span class="text-[12px] font-medium text-[var(--ems-text-primary)]">深邃暗色</span>
                <Check
                  v-if="appStore.effectiveSidebarDark"
                  :size="13"
                  :stroke-width="2.2"
                  class="ems-primary-text"
                />
              </div>
            </button>
          </div>
        </div>
      </div>
    </el-popover>
  </div>
</template>

<script setup lang="ts">
import { Check, Monitor, Moon, Palette, Sun } from 'lucide-vue-next'
import { THEME_COLOR_PRESETS, useAppStore, type ThemeMode } from '@/stores/app'

const appStore = useAppStore()

const modeOptions: Array<{ value: ThemeMode; label: string; icon: typeof Sun }> = [
  { value: 'light', label: '浅色', icon: Sun },
  { value: 'dark', label: '深色', icon: Moon },
  { value: 'system', label: '跟随系统', icon: Monitor }
]
</script>
