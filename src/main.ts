import { createApp } from 'vue'
import { createPinia } from 'pinia'
import ElementPlus from 'element-plus'
import * as ElementPlusIconsVue from '@element-plus/icons-vue'
import 'element-plus/dist/index.css'
import 'element-plus/theme-chalk/dark/css-vars.css'
import '@/styles/index.css'

import App from './App.vue'
import router from './router'
import DataTable from '@/components/DataTable.vue'
import Drawer from '@/components/Drawer.vue'
import FilterBar from '@/components/FilterBar.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import { permissionDirective } from '@/directives/permission'
import { useAppStore } from '@/stores/app'

const app = createApp(App)
const pinia = createPinia()

for (const [key, component] of Object.entries(ElementPlusIconsVue)) {
  app.component(key, component)
}

app.component('DataTable', DataTable)
app.component('Drawer', Drawer)
app.component('FilterBar', FilterBar)
app.component('StatusBadge', StatusBadge)

app.use(pinia)
// 挂载前即刻初始化并应用持久化主题，避免首屏闪烁
useAppStore(pinia)

app.use(router)
app.use(ElementPlus)
app.directive('permission', permissionDirective)

app.mount('#app')
