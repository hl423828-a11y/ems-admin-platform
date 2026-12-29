import { ref } from 'vue'
import { defineStore } from 'pinia'
import { PORTAL_FACTORIES } from '@/mock/energySeed'
import type { FactoryOption } from '@/types/energy'

export const usePortalStore = defineStore('portal', () => {
  const selectedFactoryId = ref<string>('ALL')
  const factories = ref<FactoryOption[]>([...PORTAL_FACTORIES])

  function setFactory(id: string) {
    selectedFactoryId.value = id
  }

  return {
    selectedFactoryId,
    factories,
    setFactory
  }
})
