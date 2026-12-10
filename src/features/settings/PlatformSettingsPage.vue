<script setup>
import { useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { ApiError } from '../../api/client'
import { cartSettingsApi, platformSettingsApi } from '../../api/endpoints'
import {
  Card,
  ConfirmModal,
  ConflictBanner,
  Empty,
  ErrorAlert,
  Icon,
  Loading,
  PageTitle,
  SearchInput,
  Tabs,
} from '../../components/ui'
import { useApiMutation } from '../../components/ui/mutation'
import { settingCategoryLabel } from '../../lib/labels'
import CartSettingsForm from './CartSettingsForm.vue'
import SettingHistoryModal from './SettingHistoryModal.vue'
import SettingRow from './SettingRow.vue'

const CATEGORY_ORDER = [
  'DELIVERY',
  'CHECKOUT',
  'MERCHANT_ORDER',
  'HOME',
  'SEARCH',
  'NOTIFICATIONS',
  'CART_REMINDER',
  'WISHLIST',
  'REVIEWS',
  'ANALYTICS',
  'GEO',
]

const qc = useQueryClient()
const {
  data: settingsData,
  isLoading: settingsLoading,
  error: settingsError,
  refetch: refetchSettings,
} = useQuery({
  queryKey: ['platform-settings', 'list'],
  queryFn: () => platformSettingsApi.list(),
})

const {
  data: cartData,
  isLoading: cartLoading,
  error: cartError,
  refetch: refetchCart,
} = useQuery({
  queryKey: ['cart-settings'],
  queryFn: cartSettingsApi.get,
})

const category = ref('DELIVERY')
const search = ref('')
const drafts = ref({})
const rowErrors = ref({})
const historyKey = ref(null)
const resetTarget = ref(null)
const bulkConfirmOpen = ref(false)
const conflictError = ref(null)

const settings = computed(() => settingsData.value ?? [])

const categoriesAvailable = computed(() => {
  const present = new Set(settings.value.map((s) => s.category))
  return CATEGORY_ORDER.filter((c) => present.size === 0 || present.has(c))
})

const activeCategory = computed(() =>
  categoriesAvailable.value.includes(category.value) ? category.value : (categoriesAvailable.value[0] ?? 'DELIVERY'),
)

const filteredSettings = computed(() => {
  const q = search.value.trim().toLowerCase()
  return settings.value.filter((s) => {
    if (q) {
      return s.key.toLowerCase().includes(q) || s.description.toLowerCase().includes(q)
    }
    return s.category === activeCategory.value
  })
})

function getDraftValue(s) {
  return drafts.value[s.key] ?? s.currentValue
}

function isDirty(s) {
  return s.key in drafts.value && drafts.value[s.key] !== s.currentValue
}

function setDraftValue(s, next) {
  conflictError.value = null
  if (rowErrors.value[s.key]) {
    const copy = { ...rowErrors.value }
    delete copy[s.key]
    rowErrors.value = copy
  }
  if (next === s.currentValue) {
    const copy = { ...drafts.value }
    delete copy[s.key]
    drafts.value = copy
  } else {
    drafts.value = { ...drafts.value, [s.key]: next }
  }
}

function clearDrafts(keys) {
  const copy = { ...drafts.value }
  for (const k of keys) delete copy[k]
  drafts.value = copy
}

const saveOne = useApiMutation(({ s, value }) => platformSettingsApi.update(s.key, { value, version: s.version }), {
  invalidate: [['platform-settings']],
  refreshOnConflict: false,
  success: (updated) => `Parâmetro ${updated.key} guardado.`,
  onSuccess: (updated) => {
    conflictError.value = null
    clearDrafts([updated.key])
    qc.setQueryData(['platform-settings', 'list'], (prev) =>
      prev?.map((item) => (item.key === updated.key ? updated : item)),
    )
  },
  onError: (err, { s }) => {
    if (err instanceof ApiError && err.code === 'CONCURRENT_MODIFICATION') {
      conflictError.value = err
      return
    }
    if (err instanceof ApiError) {
      const msg = err.fieldErrors.value ?? err.fieldErrors[s.key] ?? err.message
      rowErrors.value = { ...rowErrors.value, [s.key]: msg }
    }
  },
})

const bulkSave = useApiMutation(({ items, reason }) => platformSettingsApi.bulkUpdate({ items, reason }), {
  invalidate: [['platform-settings']],
  refreshOnConflict: false,
  success: (updatedList) => `${updatedList.length} parâmetro(s) guardado(s).`,
  onSuccess: (updatedList) => {
    conflictError.value = null
    clearDrafts(updatedList.map((u) => u.key))
    bulkConfirmOpen.value = false
  },
  onError: (err) => {
    if (err instanceof ApiError && err.code === 'CONCURRENT_MODIFICATION') {
      bulkConfirmOpen.value = false
      conflictError.value = err
    }
  },
})

const resetMutation = useApiMutation(({ key, reason }) => platformSettingsApi.reset(key, reason), {
  invalidate: [['platform-settings']],
  refreshOnConflict: false,
  success: (updated) => `Parâmetro ${updated.key} reposto para o valor padrão.`,
  onSuccess: (updated) => {
    conflictError.value = null
    clearDrafts([updated.key])
    resetTarget.value = null
  },
  onError: (err) => {
    if (err instanceof ApiError && err.code === 'CONCURRENT_MODIFICATION') {
      resetTarget.value = null
      conflictError.value = err
    }
  },
})

const dirtyInView = computed(() => filteredSettings.value.filter(isDirty))

function reloadSettings() {
  conflictError.value = null
  rowErrors.value = {}
  void refetchSettings().then((res) => {
    if (res.data) drafts.value = {}
  })
}
</script>

<template>
  <PageTitle
    title="Configurações"
    subtitle="Parâmetros remotos da plataforma (ldc.*) agrupados por domínio, com histórico e reposição."
    :crumbs="[{ label: 'Painel', to: '/' }, { label: 'Configurações' }]"
  />

  <Card title="Parâmetros da plataforma (ldc.*)">
    <template #actions>
      <div class="d-flex flex-wrap align-items-center gap-2">
        <SearchInput v-model="search" placeholder="Filtrar chave ou descrição…" />
        <button
          v-if="dirtyInView.length > 0"
          type="button"
          class="btn btn-sm btn-primary"
          @click="
            () => {
              bulkSave.reset()
              bulkConfirmOpen = true
            }
          "
        >
          <Icon name="bx-save" class="me-1" /> Guardar alterações ({{ dirtyInView.length }})
        </button>
      </div>
    </template>

    <div v-if="!search.trim()" class="mb-3">
      <Tabs
        :value="activeCategory"
        :options="
          categoriesAvailable.map((c) => ({
            value: c,
            label: settingCategoryLabel(c),
            count: settings.filter((s) => s.category === c && s.isOverridden).length || undefined,
          }))
        "
        @change="category = $event"
      />
    </div>

    <ConflictBanner :error="conflictError" :on-reload="reloadSettings" />

    <Loading v-if="settingsLoading" />
    <ErrorAlert v-else-if="settingsError" :error="settingsError" :on-retry="() => refetchSettings()" />
    <Empty v-else-if="filteredSettings.length === 0" icon="bx-cog" title="Nenhum parâmetro encontrado" />
    <div v-else class="d-flex flex-column gap-3">
      <SettingRow
        v-for="s in filteredSettings"
        :key="s.key"
        :setting="s"
        :value="getDraftValue(s)"
        :dirty="isDirty(s)"
        :error="rowErrors[s.key]"
        :saving="saveOne.isPending.value && saveOne.variables.value?.s.key === s.key"
        @change="setDraftValue(s, $event)"
        @save="saveOne.mutate({ s, value: getDraftValue(s) })"
        @revert-local="setDraftValue(s, s.currentValue)"
        @reset-default="
          () => {
            resetMutation.reset()
            resetTarget = s
          }
        "
        @history="historyKey = s.key"
      />
    </div>
  </Card>

  <div class="row">
    <div class="col-lg-6">
      <Card title="Carrinho (legado)">
        <Loading v-if="cartLoading" />
        <ErrorAlert v-else-if="cartError || !cartData" :error="cartError" :on-retry="() => refetchCart()" />
        <CartSettingsForm v-else :key="cartData.version" :settings="cartData" />
      </Card>
    </div>
    <div class="col-lg-6">
      <Card title="Outras definições">
        <div class="d-grid gap-2">
          <RouterLink to="/delivery-settings" class="btn btn-light text-start">
            <Icon name="bx-calculator" class="me-1" /> Preços de entrega e simulador
          </RouterLink>
          <RouterLink to="/coupons" class="btn btn-light text-start">
            <Icon name="bx-purchase-tag" class="me-1" /> Cupões da plataforma
          </RouterLink>
        </div>
        <p class="text-muted fs-13 mt-3 mb-0">
          Comissões são definidas por loja (ficha da loja). Parâmetros operacionais acima aplicam-se imediatamente após guardar.
        </p>
      </Card>
    </div>
  </div>

  <SettingHistoryModal v-if="historyKey" :setting-key="historyKey" @close="historyKey = null" />

  <ConfirmModal
    :open="!!resetTarget"
    title="Repor valor padrão"
    tone="warning"
    confirm-label="Repor padrão"
    text-label="Motivo da reposição (opcional)"
    :pending="resetMutation.isPending.value"
    :error="resetMutation.error.value"
    @close="resetTarget = null"
    @confirm="(reason) => resetTarget && resetMutation.mutate({ key: resetTarget.key, reason: reason || undefined })"
  >
    <template v-if="resetTarget" #message>
      Repor <code>{{ resetTarget.key }}</code> de <code>{{ resetTarget.currentValue }}</code> para o valor padrão
      <code>{{ resetTarget.defaultValue }}</code>?
    </template>
  </ConfirmModal>

  <ConfirmModal
    :open="bulkConfirmOpen"
    title="Guardar alterações em lote"
    tone="primary"
    :confirm-label="`Guardar ${dirtyInView.length} alteração(ões)`"
    text-label="Motivo das alterações (opcional)"
    :pending="bulkSave.isPending.value"
    :error="bulkSave.error.value"
    @close="bulkConfirmOpen = false"
    @confirm="
      (reason) =>
        bulkSave.mutate({
          items: dirtyInView.map((s) => ({ key: s.key, value: getDraftValue(s), version: s.version })),
          reason: reason || undefined,
        })
    "
  >
    <template #message>
      <div class="border rounded p-2 bg-light-subtle fs-12" style="max-height: 180px; overflow-y: auto">
        <div v-for="s in dirtyInView" :key="s.key" class="mb-1">
          <code>{{ s.key }}</code>: <span class="text-muted">{{ s.currentValue }}</span> →
          <strong>{{ getDraftValue(s) }}</strong>
        </div>
      </div>
    </template>
  </ConfirmModal>
</template>
