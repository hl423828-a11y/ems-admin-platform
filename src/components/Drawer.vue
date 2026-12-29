<template>
  <el-drawer
    v-model="visible"
    :title="title"
    :size="size"
    :destroy-on-close="destroyOnClose"
    :close-on-click-modal="closeOnClickModal"
    :append-to-body="appendToBody"
    :before-close="handleBeforeClose"
    modal-class="ems-drawer-overlay"
    class="ems-drawer"
    @close="emit('close')"
  >
    <template v-if="$slots.header" #header>
      <slot name="header" />
    </template>

    <slot />

    <template v-if="showFooter || $slots.footer" #footer>
      <slot name="footer">
        <div class="flex items-center justify-end gap-2 w-full">
          <el-button :disabled="confirmLoading || saveAndContinueLoading" @click="handleCancel">
            {{ cancelText }}
          </el-button>
          <el-button
            v-if="showSaveAndContinue"
            :loading="saveAndContinueLoading"
            :disabled="confirmLoading"
            @click="emit('confirm-continue')"
          >
            {{ saveAndContinueText }}
          </el-button>
          <el-button
            type="primary"
            :loading="confirmLoading"
            :disabled="saveAndContinueLoading"
            @click="emit('confirm')"
          >
            {{ confirmText }}
          </el-button>
        </div>
      </slot>
    </template>
  </el-drawer>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { ElMessageBox } from 'element-plus'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    title?: string
    size?: string | number
    destroyOnClose?: boolean
    closeOnClickModal?: boolean
    appendToBody?: boolean
    showFooter?: boolean
    confirmText?: string
    cancelText?: string
    confirmLoading?: boolean
    showSaveAndContinue?: boolean
    saveAndContinueText?: string
    saveAndContinueLoading?: boolean
    dirty?: boolean
  }>(),
  {
    title: '',
    size: '500px',
    destroyOnClose: true,
    closeOnClickModal: true,
    appendToBody: true,
    showFooter: true,
    confirmText: '确定',
    cancelText: '取消',
    confirmLoading: false,
    showSaveAndContinue: false,
    saveAndContinueText: '保存并继续新增',
    saveAndContinueLoading: false,
    dirty: false
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'close'): void
  (e: 'cancel'): void
  (e: 'confirm'): void
  (e: 'confirm-continue'): void
}>()

const visible = computed({
  get: () => props.modelValue,
  set: (val) => emit('update:modelValue', val)
})

async function confirmDiscardIfDirty(): Promise<boolean> {
  if (!props.dirty) return true
  try {
    await ElMessageBox.confirm(
      '当前表单存在未保存的修改，关闭后将丢失已填写内容，确认关闭？',
      '放弃修改确认',
      {
        type: 'warning',
        confirmButtonText: '放弃并关闭',
        cancelButtonText: '继续编辑',
        confirmButtonClass: 'el-button--danger'
      }
    )
    return true
  } catch {
    return false
  }
}

async function handleBeforeClose(done: () => void) {
  if (props.confirmLoading || props.saveAndContinueLoading) return
  const ok = await confirmDiscardIfDirty()
  if (ok) {
    done()
  }
}

async function handleCancel() {
  const ok = await confirmDiscardIfDirty()
  if (ok) {
    visible.value = false
    emit('cancel')
  }
}
</script>
