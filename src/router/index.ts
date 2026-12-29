import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import { ElMessage } from 'element-plus'
import MainLayout from '@/layout/MainLayout.vue'
import PortalLayout from '@/layout/PortalLayout.vue'
import { useAuthStore } from '@/stores/auth'

const routes: RouteRecordRaw[] = [
  {
    path: '/login',
    name: 'Login',
    component: () => import('@/views/login/index.vue'),
    meta: { title: '系统登录', public: true }
  },
  {
    path: '/change-password',
    name: 'ForceChangePassword',
    component: () => import('@/views/login/force-password.vue'),
    meta: { title: '修改初始密码' }
  },
  {
    path: '/',
    component: MainLayout,
    redirect: '/dashboard',
    children: [
      {
        path: 'dashboard',
        name: 'Dashboard',
        component: () => import('@/views/dashboard/index.vue'),
        meta: { title: '平台概览', perm: 'dashboard:view' }
      },
      {
        path: 'system/enterprise',
        name: 'EnterpriseManage',
        component: () => import('@/views/system/enterprise/index.vue'),
        meta: { title: '企业管理', parentTitle: '组织与权限', perm: 'sys:enterprise:list' }
      },
      {
        path: 'system/department',
        name: 'DepartmentManage',
        component: () => import('@/views/system/department/index.vue'),
        meta: { title: '部门管理', parentTitle: '组织与权限', perm: 'sys:dept:list' }
      },
      {
        path: 'system/user',
        name: 'UserManage',
        component: () => import('@/views/system/user/index.vue'),
        meta: { title: '用户管理', parentTitle: '组织与权限', perm: 'sys:user:list' }
      },
      {
        path: 'system/role',
        name: 'RoleManage',
        component: () => import('@/views/system/role/index.vue'),
        meta: { title: '角色管理', parentTitle: '组织与权限', perm: 'sys:role:list' }
      }
    ]
  },
  {
    path: '/portal',
    component: PortalLayout,
    redirect: '/portal/workspace',
    children: [
      {
        path: 'workspace',
        name: 'PortalWorkspace',
        component: () => import('@/views/portal/workspace/index.vue'),
        meta: { title: '首页工作台' }
      },
      {
        path: 'cockpit',
        name: 'PortalCockpit',
        component: () => import('@/views/portal/cockpit/index.vue'),
        meta: { title: '能源驾驶舱' }
      },
      {
        path: 'monitor',
        name: 'PortalMonitor',
        component: () => import('@/views/portal/monitor/index.vue'),
        meta: { title: '实时监控' }
      },
      {
        path: 'analysis',
        redirect: '/portal/analysis/statistics'
      },
      {
        path: 'analysis/statistics',
        name: 'PortalAnalysisStatistics',
        component: () => import('@/views/portal/analysis/statistics.vue'),
        meta: { title: '能耗统计', parentTitle: '能源分析', hideFactorySelector: true }
      },
      {
        path: 'analysis/yoy',
        name: 'PortalAnalysisYoy',
        component: () => import('@/views/portal/analysis/yoy.vue'),
        meta: { title: '能耗同比', parentTitle: '能源分析', hideFactorySelector: true }
      },
      {
        path: 'analysis/mom',
        name: 'PortalAnalysisMom',
        component: () => import('@/views/portal/analysis/mom.vue'),
        meta: { title: '能耗环比', parentTitle: '能源分析', hideFactorySelector: true }
      },
      {
        path: 'analysis/benchmark',
        name: 'PortalAnalysisBenchmark',
        component: () => import('@/views/portal/analysis/benchmark.vue'),
        meta: { title: '横向对比', parentTitle: '能源分析', hideFactorySelector: true }
      },
      {
        path: 'analysis/flow',
        name: 'PortalAnalysisFlow',
        component: () => import('@/views/portal/analysis/flow.vue'),
        meta: { title: '能源流向', parentTitle: '能源分析' }
      },
      {
        path: 'lighting',
        name: 'PortalLighting',
        component: () => import('@/views/portal/lighting/index.vue'),
        meta: { title: '照明控制' }
      },
      {
        path: 'reports',
        name: 'PortalReports',
        component: () => import('@/views/portal/reports/index.vue'),
        meta: { title: '报表中心' }
      }
    ]
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: '/dashboard'
  }
]

const router = createRouter({
  history: createWebHistory(),
  routes
})

router.beforeEach((to, _from, next) => {
  const authStore = useAuthStore()
  const isPublic = Boolean(to.meta?.public)

  // 未登录拦截至登录页
  if (!isPublic && !authStore.isAuthenticated) {
    next({
      path: '/login',
      query: to.fullPath && to.fullPath !== '/dashboard' ? { redirect: to.fullPath } : undefined
    })
    return
  }

  // 已登录访问登录页则直达首页或强制改密页
  if (to.path === '/login' && authStore.isAuthenticated) {
    next(authStore.mustChangePassword ? '/change-password' : '/dashboard')
    return
  }

  // 首次登录或重置密码后，强制拦截至改密页
  if (authStore.isAuthenticated && authStore.mustChangePassword && to.path !== '/change-password') {
    next('/change-password')
    return
  }

  // 已完成改密的账号不允许停留在强制改密页
  if (authStore.isAuthenticated && !authStore.mustChangePassword && to.path === '/change-password') {
    next('/dashboard')
    return
  }

  // 页面级 RBAC 权限校验
  const requiredPerm = to.meta?.perm as string | undefined
  if (requiredPerm && !authStore.hasPermission(requiredPerm)) {
    ElMessage.warning('当前角色暂无该页面访问权限，已返回平台概览')
    if (to.path !== '/dashboard') {
      next('/dashboard')
      return
    }
  }

  next()
})

export default router
