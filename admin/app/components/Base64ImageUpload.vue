<template>
  <div>
    <label :for="inputId" class="block text-sm font-semibold text-slate-700">
      {{ label }}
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
            :alt="`${label} preview`"
            class="h-full w-full object-cover"
            @error="previewBroken = true"
          >
          <ImageOff v-else class="h-5 w-5 text-slate-400" />
        </div>
        <div class="min-w-0">
          <p class="truncate text-xs font-semibold text-slate-800">
            {{ uploadedFileName || 'Image loaded' }}
          </p>
          <p class="mt-0.5 text-[11px] text-slate-500">
            {{ modelValue.startsWith('data:') ? 'Base64 encoded image ready' : 'Existing image URL' }}
          </p>
        </div>
      </div>

      <div class="flex shrink-0 items-center gap-2">
        <button
          type="button"
          class="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          @click="triggerPicker"
        >
          Change
        </button>
        <button
          type="button"
          class="rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-600 transition hover:bg-red-50"
          @click="clearImage"
        >
          Remove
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
        Click to upload or drag and drop
      </p>
      <p class="text-xs text-slate-400">
        PNG, JPG, WEBP up to {{ maxSizeMb }} MB (saved as Base64)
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
    label: 'Image',
    error: '',
    maxSizeMb: 5,
    inputId: 'base64-image-upload',
  },
)

const emit = defineEmits<{
  'update:modelValue': [value: string]
  'clear-error': []
}>()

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
    localError.value = 'Please select a valid image file (PNG, JPG, WEBP, GIF).'
    return
  }

  const maxBytes = props.maxSizeMb * 1024 * 1024
  if (file.size > maxBytes) {
    localError.value = `Image size must be ${props.maxSizeMb} MB or smaller.`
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
    localError.value = 'Failed to read the selected image.'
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
