import type { Directive, DirectiveBinding } from 'vue'
import { useAuthStore } from '@/stores/auth'

function checkPermission(el: HTMLElement, binding: DirectiveBinding<string | string[]>) {
  const { value } = binding
  if (!value) return
  const authStore = useAuthStore()
  const allowed = authStore.hasPermission(value)
  if (!allowed) {
    el.style.display = 'none'
    el.setAttribute('data-no-perm', 'true')
  } else {
    if (el.getAttribute('data-no-perm') === 'true') {
      el.style.display = ''
      el.removeAttribute('data-no-perm')
    }
  }
}

export const permissionDirective: Directive<HTMLElement, string | string[]> = {
  mounted(el, binding) {
    checkPermission(el, binding)
  },
  updated(el, binding) {
    checkPermission(el, binding)
  }
}
