<template>
  <div>
    <label :for="inputId" class="block text-sm font-semibold text-slate-700">
      {{ resolvedLabel }}
    </label>

    <input
      :id="inputId"
      ref="inputRef"
      type="file"
      accept="image/*"
      class="hidden"
      @change="handleFileChange"
    >

    <div
      v-if="modelValue"
      class="mt-1.5 flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-3"
    >
      <div class="flex min-w-0 items-center gap-3">
        <div class="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-white">
          <img
            v-if="!previewBroken"
            :src="modelValue"
            :alt="$t('upload.previewAlt', { label: resolvedLabel })"
            class="h-full w-full object-cover"
            @error="previewBroken = true"
          >
          <ImageOff v-else class="h-5 w-5 text-slate-400" />
        </div>
        <div class="min-w-0">
          <p class="truncate text-xs font-semibold text-slate-800">
            {{ uploadedFileName || $t('upload.imageLoaded') }}
          </p>
          <p class="mt-0.5 text-[11px] text-slate-500">
            {{ modelValue.startsWith('data:') ? $t('upload.base64Ready') : $t('upload.existingUrl') }}
          </p>
        </div>
      </div>

      <div class="flex shrink-0 items-center gap-2">
        <button
          type="button"
          class="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          @click="triggerPicker"
        >
          {{ $t('common.change') }}
        </button>
        <button
          type="button"
          class="rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-50"
          @click="clearImage"
        >
          {{ $t('common.remove') }}
        </button>
      </div>
    </div>

    <button
      v-else
      type="button"
      class="mt-1.5 flex w-full flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed px-4 py-6 text-center transition"
      :class="
        isDragging
          ? 'border-indigo-500 bg-indigo-50/70'
          : 'border-slate-300 bg-slate-50/50 hover:border-indigo-400 hover:bg-indigo-50/30'
      "
      @click="triggerPicker"
      @dragover.prevent="isDragging = true"
      @dragleave.prevent="isDragging = false"
      @drop.prevent="handleDrop"
    >
      <div class="flex h-10 w-10 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
        <Upload class="h-5 w-5" />
      </div>
      <p class="text-sm font-semibold text-slate-700">
        {{ $t('upload.clickOrDrop') }}
      </p>
      <p class="text-xs text-slate-400">
        {{ $t('upload.formatHint', { max: maxSizeMb }) }}
      </p>
    </button>

    <p v-if="activeError" class="mt-1.5 text-xs font-medium text-red-600">
      {{ activeError }}
    </p>
  </div>
</template>

<script setup lang="ts">
import { ImageOff, Upload } from '@lucide/vue'

const props = withDefaults(
  defineProps<{
    modelValue: string
    label?: string
    error?: string
    maxSizeMb?: number
    inputId?: string
  }>(),
  {
    label: '',
    error: '',
    maxSizeMb: 5,
    inputId: 'base64-image-upload',
  },
)

const emit = defineEmits<{
  'update:modelValue': [value: string]
  'clear-error': []
}>()

const { t } = useI18n()

const resolvedLabel = computed(() => props.label || t('upload.image'))

const inputRef = ref<HTMLInputElement | null>(null)
const uploadedFileName = ref('')
const localError = ref('')
const isDragging = ref(false)
const previewBroken = ref(false)

const activeError = computed(() => localError.value || props.error)

watch(
  () => props.modelValue,
  (val) => {
    previewBroken.value = false
    if (!val) {
      uploadedFileName.value = ''
      if (inputRef.value) {
        inputRef.value.value = ''
      }
    }
  },
)

function triggerPicker() {
  inputRef.value?.click()
}

function readFile(file: File) {
  localError.value = ''
  emit('clear-error')

  if (!file.type.startsWith('image/')) {
    localError.value = t('upload.invalidType')
    return
  }

  const maxBytes = props.maxSizeMb * 1024 * 1024
  if (file.size > maxBytes) {
    localError.value = t('upload.tooLarge', { max: props.maxSizeMb })
    return
  }

  const reader = new FileReader()
  reader.onload = () => {
    if (typeof reader.result === 'string') {
      uploadedFileName.value = file.name
      previewBroken.value = false
      emit('update:modelValue', reader.result)
    }
  }
  reader.onerror = () => {
    localError.value = t('upload.readFailed')
  }
  reader.readAsDataURL(file)
}

function handleFileChange(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (file) {
    readFile(file)
  }
}

function handleDrop(event: DragEvent) {
  isDragging.value = false
  const file = event.dataTransfer?.files?.[0]
  if (file) {
    readFile(file)
  }
}

function clearImage() {
  localError.value = ''
  uploadedFileName.value = ''
  previewBroken.value = false
  if (inputRef.value) {
    inputRef.value.value = ''
  }
  emit('clear-error')
  emit('update:modelValue', '')
}
</script>
