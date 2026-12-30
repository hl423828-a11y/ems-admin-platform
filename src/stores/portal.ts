import { ref } from 'vue'
import { defineStore } from 'pinia'
import { loadDb } from '@/mock/db'
import { resolveSessionScopeContext } from '@/mock/dataScope'
import type { FactoryOption } from '@/types/energy'

function readLiveFactories(): FactoryOption[] {
  const db = loadDb()
  const ctx = resolveSessionScopeContext(db)
  return db.enterprises
    .filter(
      (e) =>
        (e.orgType === 'factory' || e.orgType === 'park') &&
        e.status === 1 &&
        (ctx.isAll || ctx.allowedEnterpriseIds.has(e.id))
    )
    .sort((a, b) => a.sort - b.sort)
    .map((e) => ({
      id: e.id,
      name: e.name,
      code: e.code,
      annualQuotaTce: e.annualQuotaTce ?? 0
    }))
}

export const usePortalStore = defineStore('portal', () => {
  const selectedFactoryId = ref<string>('ALL')
  const factories = ref<FactoryOption[]>(readLiveFactories())

  function refreshFactories() {
    const next = readLiveFactories()
    factories.value = next
    if (
      selectedFactoryId.value !== 'ALL' &&
      !next.some((f) => f.id === selectedFactoryId.value)
    ) {
      selectedFactoryId.value = next.length === 1 ? next[0].id : 'ALL'
    }
  }

  function setFactory(id: string) {
    selectedFactoryId.value = id
  }

  return {
    selectedFactoryId,
    factories,
    refreshFactories,
    setFactory
  }
})
