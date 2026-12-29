import type DataTable from '@/components/DataTable.vue'
import type Drawer from '@/components/Drawer.vue'
import type FilterBar from '@/components/FilterBar.vue'
import type StatusBadge from '@/components/StatusBadge.vue'

declare module 'vue' {
  export interface GlobalComponents {
    DataTable: typeof DataTable
    Drawer: typeof Drawer
    FilterBar: typeof FilterBar
    StatusBadge: typeof StatusBadge
  }
}

export {}
