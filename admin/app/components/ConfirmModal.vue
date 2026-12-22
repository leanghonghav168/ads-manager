<template>
  <Teleport to="body">
    <div
      v-if="open"
      class="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
      aria-describedby="confirm-modal-desc"
      @click.self="emit('cancel')"
    >
      <div class="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div class="flex items-start gap-4">
          <div
            class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full"
            :class="variant === 'danger' ? 'bg-red-50 text-red-600' : 'bg-indigo-50 text-indigo-600'"
          >
            <AlertTriangle class="h-5 w-5" />
          </div>

          <div class="min-w-0 flex-1">
            <h3 id="confirm-modal-title" class="text-base font-bold text-slate-900">
              {{ resolvedTitle }}
            </h3>
            <p id="confirm-modal-desc" class="mt-1.5 text-sm leading-relaxed text-slate-500">
              {{ message }}
            </p>
          </div>

          <button
            type="button"
            class="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
            :aria-label="$t('confirm.closeAria')"
            @click="emit('cancel')"
          >
            <X class="h-4 w-4" />
          </button>
        </div>

        <div class="mt-6 flex justify-end gap-2.5">
          <button
            type="button"
            class="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            @click="emit('cancel')"
          >
            {{ resolvedCancelText }}
          </button>
          <button
            type="button"
            class="rounded-lg px-4 py-2 text-sm font-semibold text-white transition focus:outline-none focus:ring-3"
            :class="
              variant === 'danger'
                ? 'bg-red-600 hover:bg-red-700 focus:ring-red-600/25'
                : 'bg-indigo-600 hover:bg-indigo-700 focus:ring-indigo-600/25'
            "
            @click="emit('confirm')"
          >
            {{ resolvedConfirmText }}
          </button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { AlertTriangle, X } from '@lucide/vue'

const props = withDefaults(
  defineProps<{
    open: boolean
    title?: string
    message: string
    confirmText?: string
    cancelText?: string
    variant?: 'danger' | 'primary'
  }>(),
  {
    title: '',
    confirmText: '',
    cancelText: '',
    variant: 'danger',
  },
)

const emit = defineEmits<{
  confirm: []
  cancel: []
}>()

const { t } = useI18n()

const resolvedTitle = computed(() => props.title || t('confirm.defaultTitle'))
const resolvedConfirmText = computed(() => props.confirmText || t('common.confirm'))
const resolvedCancelText = computed(() => props.cancelText || t('common.cancel'))
</script>
