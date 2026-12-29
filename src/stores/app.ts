import { computed, ref, watch } from 'vue'
import { defineStore } from 'pinia'
import { resetDb } from '@/mock/db'

export type ThemeMode = 'light' | 'dark' | 'system'
export type ThemeColorKey = 'blue' | 'emerald' | 'cyan' | 'indigo'
export type SidebarTheme = 'light' | 'dark'

export interface ThemeColorPreset {
  key: ThemeColorKey
  label: string
  desc: string
  primary: string
  darkPrimary: string
  rgb: string
  gradient: string
}

export const THEME_COLOR_PRESETS: ThemeColorPreset[] = [
  {
    key: 'blue',
    label: '商务深蓝',
    desc: '经典沉稳',
    primary: '#2563EB',
    darkPrimary: '#3B82F6',
    rgb: '37, 99, 235',
    gradient: 'linear-gradient(135deg, #2563EB 0%, #0284C7 100%)'
  },
  {
    key: 'emerald',
    label: '双碳翡翠',
    desc: '绿电零碳',
    primary: '#059669',
    darkPrimary: '#10B981',
    rgb: '5, 150, 105',
    gradient: 'linear-gradient(135deg, #059669 0%, #0D9488 100%)'
  },
  {
    key: 'cyan',
    label: '智控科技青',
    desc: '物联监测',
    primary: '#0284C7',
    darkPrimary: '#38BDF8',
    rgb: '2, 132, 199',
    gradient: 'linear-gradient(135deg, #0284C7 0%, #06B6D4 100%)'
  },
  {
    key: 'indigo',
    label: '典雅靛紫',
    desc: '现代极简',
    primary: '#4F46E5',
    darkPrimary: '#818CF8',
    rgb: '79, 70, 229',
    gradient: 'linear-gradient(135deg, #4F46E5 0%, #7C3AED 100%)'
  }
]

const THEME_STORAGE_KEY = 'ems_theme_config_v1'

interface StoredThemeConfig {
  themeMode: ThemeMode
  themeColor: ThemeColorKey
  sidebarTheme: SidebarTheme
}

function loadThemeConfig(): StoredThemeConfig {
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StoredThemeConfig>
      const validModes: ThemeMode[] = ['light', 'dark', 'system']
      const validColors: ThemeColorKey[] = ['blue', 'emerald', 'cyan', 'indigo']
      const validSidebars: SidebarTheme[] = ['light', 'dark']
      return {
        themeMode: validModes.includes(parsed.themeMode as ThemeMode)
          ? (parsed.themeMode as ThemeMode)
          : 'light',
        themeColor: validColors.includes(parsed.themeColor as ThemeColorKey)
          ? (parsed.themeColor as ThemeColorKey)
          : 'blue',
        sidebarTheme: validSidebars.includes(parsed.sidebarTheme as SidebarTheme)
          ? (parsed.sidebarTheme as SidebarTheme)
          : 'light'
      }
    }
  } catch {
    // ignore storage errors
  }
  return {
    themeMode: 'light',
    themeColor: 'blue',
    sidebarTheme: 'light'
  }
}

export const useAppStore = defineStore('app', () => {
  const sidebarCollapsed = ref(false)
  const initial = loadThemeConfig()

  const themeMode = ref<ThemeMode>(initial.themeMode)
  const themeColor = ref<ThemeColorKey>(initial.themeColor)
  const sidebarTheme = ref<SidebarTheme>(initial.sidebarTheme)

  const mediaQuery =
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-color-scheme: dark)')
      : null
  const systemPrefersDark = ref(mediaQuery ? mediaQuery.matches : false)

  if (mediaQuery) {
    const onSystemChange = (e: MediaQueryListEvent) => {
      systemPrefersDark.value = e.matches
    }
    mediaQuery.addEventListener('change', onSystemChange)
  }

  const isDark = computed(() =>
    themeMode.value === 'system' ? systemPrefersDark.value : themeMode.value === 'dark'
  )

  const effectiveSidebarDark = computed(() => isDark.value || sidebarTheme.value === 'dark')

  const activeColorPreset = computed(
    () => THEME_COLOR_PRESETS.find((p) => p.key === themeColor.value) || THEME_COLOR_PRESETS[0]
  )

  function applyThemeToDocument() {
    if (typeof document === 'undefined') return
    const root = document.documentElement
    root.classList.toggle('dark', isDark.value)
    root.dataset.themeColor = themeColor.value
    root.dataset.sidebarTheme = effectiveSidebarDark.value ? 'dark' : 'light'
  }

  function persistTheme() {
    try {
      const payload: StoredThemeConfig = {
        themeMode: themeMode.value,
        themeColor: themeColor.value,
        sidebarTheme: sidebarTheme.value
      }
      localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(payload))
    } catch {
      // ignore storage errors
    }
  }

  watch([isDark, themeColor, effectiveSidebarDark], () => {
    applyThemeToDocument()
    persistTheme()
  }, { immediate: true })

  function setThemeMode(mode: ThemeMode) {
    themeMode.value = mode
  }

  function toggleDarkMode() {
    themeMode.value = isDark.value ? 'light' : 'dark'
  }

  function setThemeColor(color: ThemeColorKey) {
    themeColor.value = color
  }

  function setSidebarTheme(style: SidebarTheme) {
    sidebarTheme.value = style
  }

  function resetTheme() {
    themeMode.value = 'light'
    themeColor.value = 'blue'
    sidebarTheme.value = 'light'
  }

  function toggleSidebar() {
    sidebarCollapsed.value = !sidebarCollapsed.value
  }

  function resetDemoData() {
    resetDb()
  }

  return {
    sidebarCollapsed,
    themeMode,
    themeColor,
    sidebarTheme,
    isDark,
    effectiveSidebarDark,
    activeColorPreset,
    setThemeMode,
    toggleDarkMode,
    setThemeColor,
    setSidebarTheme,
    resetTheme,
    toggleSidebar,
    resetDemoData
  }
})
