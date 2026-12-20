<template>
  <div class="space-y-6">
    <!-- Page Header -->
    <div class="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h1 class="text-2xl font-bold tracking-tight text-slate-900">
          Users
        </h1>
        <p class="mt-1 text-sm text-slate-500">
          Manage user accounts, profile avatars, roles, and access positions.
        </p>
      </div>

      <div class="flex items-center gap-2.5 self-start sm:self-auto">
        <button
          type="button"
          class="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:opacity-60"
          :disabled="isLoading"
          @click="loadUsers"
        >
          <RefreshCw class="h-4 w-4" :class="{ 'animate-spin': isLoading }" />
          <span>Refresh</span>
        </button>

        <button
          type="button"
          class="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700 focus:outline-none focus:ring-3 focus:ring-indigo-600/25"
          @click="openCreateModal"
        >
          <Plus class="h-4 w-4" />
          <span>Add User</span>
        </button>
      </div>
    </div>

    <!-- API Error Banner -->
    <div
      v-if="pageError"
      class="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
      role="alert"
    >
      {{ pageError }}
    </div>

    <!-- User Table Card -->
    <section class="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
      <!-- Toolbar -->
      <div class="flex flex-col gap-3 border-b border-slate-200 p-5 lg:flex-row lg:items-center lg:justify-between">
        <div class="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div class="relative w-full sm:w-64">
            <Search class="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              v-model.trim="searchQuery"
              type="search"
              placeholder="Search name, username, email..."
              aria-label="Search users"
              class="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 transition focus:border-indigo-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
            >
          </div>

          <select
            v-model="roleFilter"
            aria-label="Filter by role"
            class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700 transition focus:border-indigo-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
          >
            <option value="all">All Roles</option>
            <option v-for="opt in roleOptions" :key="opt.value" :value="opt.value">
              {{ opt.label }}
            </option>
          </select>

          <select
            v-model="positionFilter"
            aria-label="Filter by position"
            class="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700 transition focus:border-indigo-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
          >
            <option value="all">All Positions</option>
            <option v-for="pos in positionOptions" :key="pos.value" :value="pos.value">
              {{ pos.value }}: {{ pos.label }}
            </option>
          </select>
        </div>

        <p class="text-xs font-medium text-slate-500">
          Showing <span class="font-semibold text-slate-700">{{ filteredUsers.length }}</span> of
          <span class="font-semibold text-slate-700">{{ usersList.length }}</span> users
        </p>
      </div>

      <!-- Table -->
      <div class="overflow-x-auto">
        <table class="w-full min-w-[740px] border-collapse text-left text-sm">
          <thead>
            <tr class="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <th class="w-16 px-5 py-3.5">ID</th>
              <th class="px-4 py-3.5">User</th>
              <th class="px-4 py-3.5">Email</th>
              <th class="px-4 py-3.5">Role</th>
              <th class="px-4 py-3.5">Position</th>
              <th class="w-32 px-5 py-3.5 text-right">Actions</th>
            </tr>
          </thead>

          <tbody class="divide-y divide-slate-100">
            <tr v-if="isLoading && usersList.length === 0">
              <td colspan="6" class="px-5 py-12 text-center text-sm text-slate-500">
                Loading users...
              </td>
            </tr>

            <tr
              v-for="item in paginatedUsers"
              v-else
              :key="item.id"
              class="transition hover:bg-slate-50/80"
            >
              <td class="px-5 py-3.5 font-mono text-xs font-semibold text-slate-500 tabular-nums">
                #{{ item.id }}
              </td>

              <td class="px-4 py-3.5">
                <div class="flex items-center gap-3">
                  <div class="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-slate-200 bg-indigo-50 text-xs font-bold uppercase text-indigo-700">
                    <img
                      v-if="item.image && !brokenImages[item.id]"
                      :src="item.image"
                      :alt="item.name"
                      class="h-full w-full object-cover"
                      @error="brokenImages[item.id] = true"
                    >
                    <span v-else>{{ getInitials(item.name) }}</span>
                  </div>
                  <div class="min-w-0">
                    <p class="truncate font-semibold text-slate-900">
                      {{ item.name }}
                      <span
                        v-if="item.id === currentUser?.id"
                        class="ml-1.5 rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700"
                      >
                        You
                      </span>
                    </p>
                    <p class="truncate text-xs text-slate-500">@{{ item.username }}</p>
                  </div>
                </div>
              </td>

              <td class="px-4 py-3.5 text-slate-600">
                {{ item.email }}
              </td>

              <td class="px-4 py-3.5">
                <span
                  class="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize"
                  :class="roleBadgeClass(item.role)"
                >
                  {{ item.role }}
                </span>
              </td>

              <td class="px-4 py-3.5">
                <span
                  class="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold"
                  :class="positionBadgeClass(item.position)"
                >
                  <span class="font-mono opacity-75">{{ item.position }}</span>
                  <span>·</span>
                  <span>{{ positionLabel(item.position) }}</span>
                </span>
              </td>

              <td class="px-5 py-3.5 text-right">
                <div class="inline-flex items-center justify-end gap-1.5">
                  <button
                    type="button"
                    class="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-600"
                    title="Edit user"
                    aria-label="Edit user"
                    @click="openEditModal(item)"
                  >
                    <Pencil class="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    class="rounded-lg border border-slate-200 p-1.5 text-slate-600 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-40"
                    :disabled="item.id === currentUser?.id"
                    :title="item.id === currentUser?.id ? 'Cannot delete active account' : 'Delete user'"
                    aria-label="Delete user"
                    @click="requestDelete(item)"
                  >
                    <Trash2 class="h-4 w-4" />
                  </button>
                </div>
              </td>
            </tr>

            <tr v-if="!isLoading && filteredUsers.length === 0">
              <td colspan="6" class="px-5 py-12 text-center">
                <p class="text-sm font-medium text-slate-600">No users found</p>
                <p class="mt-1 text-xs text-slate-400">
                  Adjust your filters or create a new user account.
                </p>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <TablePagination
        v-model:page="currentPage"
        v-model:page-size="pageSize"
        :total-items="totalItems"
      />
    </section>

    <!-- Add / Edit User Modal -->
    <div
      v-if="isModalOpen"
      class="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="user-modal-title"
      @click.self="closeModal"
    >
      <div class="flex max-h-[90vh] w-full max-w-lg flex-col rounded-2xl border border-slate-200 bg-white shadow-xl">
        <div class="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2 id="user-modal-title" class="text-lg font-bold text-slate-900">
            {{ editingId !== null ? 'Edit User' : 'Add User' }}
          </h2>
          <button
            type="button"
            class="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Close modal"
            @click="closeModal"
          >
            <X class="h-5 w-5" />
          </button>
        </div>

        <form class="flex-1 space-y-4 overflow-y-auto px-6 py-5" @submit.prevent="saveUser">
          <div
            v-if="modalError"
            class="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
            role="alert"
          >
            {{ modalError }}
          </div>

          <Base64ImageUpload
            v-model="form.image"
            input-id="user-image-file"
            label="Profile Image (Base64)"
          />

          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div class="sm:col-span-2">
              <label for="user-name" class="block text-sm font-semibold text-slate-700">
                Full Name
              </label>
              <input
                id="user-name"
                v-model.trim="form.name"
                type="text"
                required
                placeholder="e.g. Jane Doe"
                class="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
              >
            </div>

            <div>
              <label for="user-username" class="block text-sm font-semibold text-slate-700">
                Username
              </label>
              <input
                id="user-username"
                v-model.trim="form.username"
                type="text"
                required
                minlength="2"
                placeholder="e.g. janedoe"
                class="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
              >
            </div>

            <div>
              <label for="user-email" class="block text-sm font-semibold text-slate-700">
                Email
              </label>
              <input
                id="user-email"
                v-model.trim="form.email"
                type="email"
                required
                placeholder="jane@example.com"
                class="mt-1 w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
              >
            </div>

            <div>
              <label for="user-role" class="block text-sm font-semibold text-slate-700">
                Role
              </label>
              <select
                id="user-role"
                v-model="form.role"
                required
                class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
              >
                <option v-for="opt in roleOptions" :key="opt.value" :value="opt.value">
                  {{ opt.label }}
                </option>
              </select>
            </div>

            <div>
              <label for="user-position" class="block text-sm font-semibold text-slate-700">
                Position
              </label>
              <select
                id="user-position"
                v-model.number="form.position"
                required
                class="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
              >
                <option v-for="pos in positionOptions" :key="pos.value" :value="pos.value">
                  {{ pos.value }} - {{ pos.label }}
                </option>
              </select>
            </div>

            <div class="sm:col-span-2">
              <label for="user-password" class="block text-sm font-semibold text-slate-700">
                Password
                <span v-if="editingId !== null" class="text-xs font-normal text-slate-400">
                  (leave blank to keep current password)
                </span>
              </label>
              <div class="relative mt-1 flex items-center">
                <input
                  id="user-password"
                  v-model="form.password"
                  :type="showPassword ? 'text' : 'password'"
                  :required="editingId === null"
                  :minlength="editingId === null ? 6 : undefined"
                  autocomplete="new-password"
                  :placeholder="editingId === null ? 'Minimum 6 characters' : 'Optional new password'"
                  class="w-full rounded-lg border border-slate-300 py-2 pr-10 pl-3.5 text-sm text-slate-900 focus:border-indigo-600 focus:outline-none focus:ring-2 focus:ring-indigo-600/15"
                >
                <button
                  type="button"
                  class="absolute right-2 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                  :aria-label="showPassword ? 'Hide password' : 'Show password'"
                  @click="showPassword = !showPassword"
                >
                  <EyeOff v-if="showPassword" class="h-4 w-4" />
                  <Eye v-else class="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          <div class="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <button
              type="button"
              class="rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              :disabled="isSaving"
              @click="closeModal"
            >
              Cancel
            </button>
            <button
              type="submit"
              class="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-70"
              :disabled="isSaving"
            >
              {{ isSaving ? 'Saving...' : editingId !== null ? 'Save Changes' : 'Create User' }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- Delete Confirmation Modal -->
    <ConfirmModal
      :open="Boolean(pendingDelete)"
      title="Delete User"
      :message="`Are you sure you want to delete &quot;${pendingDelete?.name ?? ''}&quot; (@${pendingDelete?.username ?? ''})? This action cannot be undone.`"
      confirm-text="Delete"
      cancel-text="Cancel"
      variant="danger"
      @confirm="confirmDelete"
      @cancel="cancelDelete"
    />
  </div>
</template>

<script setup lang="ts">
import { Eye, EyeOff, Pencil, Plus, RefreshCw, Search, Trash2, X } from '@lucide/vue'
import type { AuthUser, UserPositionCode, UserRole } from '~/composables/useAuth'

definePageMeta({
  layout: 'default',
  middleware: 'auth',
  title: 'User List',
})

useHead({
  title: 'Users | Ads Management',
})

const roleOptions: Array<{ value: UserRole; label: string }> = [
  { value: 'developer', label: 'Developer' },
  { value: 'admin', label: 'Admin' },
  { value: 'client', label: 'Client' },
]

const positionOptions: Array<{ value: UserPositionCode; label: string }> = [
  { value: 1, label: 'Superadmin' },
  { value: 2, label: 'Admin' },
  { value: 3, label: 'User' },
]

const config = useRuntimeConfig()
const apiBaseUrl = config.public.apiBaseUrl.replace(/\/+$/, '')
const { token, user: currentUser, fetchUser } = useAuth()

const usersList = ref<AuthUser[]>([])
const isLoading = ref(false)
const pageError = ref('')
const brokenImages = reactive<Record<number, boolean>>({})

const searchQuery = ref('')
const roleFilter = ref<'all' | UserRole>('all')
const positionFilter = ref<'all' | UserPositionCode>('all')

const filteredUsers = computed(() => {
  const query = searchQuery.value.toLowerCase()
  return usersList.value.filter((item) => {
    const matchesRole = roleFilter.value === 'all' || item.role === roleFilter.value
    const matchesPosition =
      positionFilter.value === 'all' || Number(item.position) === positionFilter.value
    const matchesQuery =
      !query ||
      item.name.toLowerCase().includes(query) ||
      item.username.toLowerCase().includes(query) ||
      item.email.toLowerCase().includes(query) ||
      String(item.id).includes(query)

    return matchesRole && matchesPosition && matchesQuery
  })
})

const {
  currentPage,
  pageSize,
  totalItems,
  paginatedItems: paginatedUsers,
  resetPage,
} = usePagination(filteredUsers)

watch([searchQuery, roleFilter, positionFilter], resetPage)

function extractApiError(err: unknown, fallback: string): string {
  const fetchErr = err as {
    data?: { message?: string | string[]; statusMessage?: string }
    statusMessage?: string
  }
  const msg = fetchErr?.data?.message
  if (Array.isArray(msg) && msg.length > 0) {
    return msg[0] || fallback
  }
  if (typeof msg === 'string' && msg) {
    return msg
  }
  return fetchErr?.data?.statusMessage || fetchErr?.statusMessage || fallback
}

function authHeaders() {
  return {
    Authorization: `Bearer ${token.value ?? ''}`,
  }
}

async function loadUsers() {
  if (!token.value) return
  isLoading.value = true
  pageError.value = ''

  try {
    const res = await $fetch<{ users: AuthUser[] }>(`${apiBaseUrl}/users`, {
      headers: authHeaders(),
    })
    usersList.value = res.users
  } catch (err: unknown) {
    pageError.value = extractApiError(err, 'Unable to load users from the backend API.')
  } finally {
    isLoading.value = false
  }
}

onMounted(loadUsers)

// Add / Edit Modal
const isModalOpen = ref(false)
const editingId = ref<number | null>(null)
const isSaving = ref(false)
const modalError = ref('')
const showPassword = ref(false)

const form = reactive<{
  name: string
  username: string
  email: string
  password: string
  image: string
  role: UserRole
  position: UserPositionCode
}>({
  name: '',
  username: '',
  email: '',
  password: '',
  image: '',
  role: 'client',
  position: 3,
})

function openCreateModal() {
  editingId.value = null
  modalError.value = ''
  showPassword.value = false
  form.name = ''
  form.username = ''
  form.email = ''
  form.password = ''
  form.image = ''
  form.role = 'client'
  form.position = 3
  isModalOpen.value = true
}

function openEditModal(item: AuthUser) {
  editingId.value = item.id
  modalError.value = ''
  showPassword.value = false
  form.name = item.name
  form.username = item.username
  form.email = item.email
  form.password = ''
  form.image = item.image ?? ''
  form.role = item.role
  form.position = Number(item.position) === 1 || Number(item.position) === 2 ? (Number(item.position) as UserPositionCode) : 3
  isModalOpen.value = true
}

function closeModal() {
  isModalOpen.value = false
}

async function saveUser() {
  modalError.value = ''
  isSaving.value = true

  try {
    if (editingId.value !== null) {
      const payload: Record<string, unknown> = {
        name: form.name,
        username: form.username,
        email: form.email,
        image: form.image || null,
        role: form.role,
        position: form.position,
      }
      if (form.password) {
        payload.password = form.password
      }

      const res = await $fetch<{ user: AuthUser }>(`${apiBaseUrl}/users/${editingId.value}`, {
        method: 'PATCH',
        headers: authHeaders(),
        body: payload,
      })

      const idx = usersList.value.findIndex((u) => u.id === editingId.value)
      if (idx !== -1) {
        usersList.value[idx] = res.user
      }
      brokenImages[res.user.id] = false

      if (res.user.id === currentUser.value?.id) {
        await fetchUser()
      }
    } else {
      const res = await $fetch<{ user: AuthUser }>(`${apiBaseUrl}/users`, {
        method: 'POST',
        headers: authHeaders(),
        body: {
          name: form.name,
          username: form.username,
          email: form.email,
          password: form.password,
          image: form.image || null,
          role: form.role,
          position: form.position,
        },
      })
      usersList.value.push(res.user)
    }

    closeModal()
  } catch (err: unknown) {
    modalError.value = extractApiError(err, 'Failed to save user.')
  } finally {
    isSaving.value = false
  }
}

// Delete Confirmation
const pendingDelete = ref<AuthUser | null>(null)

function requestDelete(item: AuthUser) {
  pendingDelete.value = item
}

function cancelDelete() {
  pendingDelete.value = null
}

async function confirmDelete() {
  if (!pendingDelete.value) return
  const targetId = pendingDelete.value.id
  pageError.value = ''

  try {
    await $fetch(`${apiBaseUrl}/users/${targetId}`, {
      method: 'DELETE',
      headers: authHeaders(),
    })
    usersList.value = usersList.value.filter((item) => item.id !== targetId)
  } catch (err: unknown) {
    pageError.value = extractApiError(err, 'Failed to delete user.')
  } finally {
    pendingDelete.value = null
  }
}

function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0] ?? '')
    .join('')
    .toUpperCase()
}

function positionLabel(position: UserPositionCode | number): string {
  if (Number(position) === 1) return 'Superadmin'
  if (Number(position) === 2) return 'Admin'
  return 'User'
}

function roleBadgeClass(role: UserRole): string {
  if (role === 'developer') return 'bg-violet-50 text-violet-700'
  if (role === 'admin') return 'bg-emerald-50 text-emerald-700'
  return 'bg-sky-50 text-sky-700'
}

function positionBadgeClass(position: UserPositionCode | number): string {
  if (Number(position) === 1) return 'bg-amber-50 text-amber-800'
  if (Number(position) === 2) return 'bg-indigo-50 text-indigo-700'
  return 'bg-slate-100 text-slate-700'
}
</script>
