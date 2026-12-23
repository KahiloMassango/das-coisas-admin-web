<script setup>
import { useQuery } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { categoriesApi, geoApi, usersApi } from '../../api/endpoints'
import { Badge, Field, Icon, Spinner } from '../../components/ui'
import { inputCls } from '../../components/ui/helpers'
import { fullName } from '../../lib/format'
import { useDebounced } from '../../lib/hooks'
import { appLabel, audienceLabel, roleLabel } from '../../lib/labels'

function flattenCategories(nodes, depth = 0) {
  const out = []
  for (const n of nodes) {
    out.push({ id: n.id, label: `${'— '.repeat(depth)}${n.name}` })
    if (n.children.length > 0) out.push(...flattenCategories(n.children, depth + 1))
  }
  return out
}

const props = defineProps({
  audiences: { type: Array, required: true },
  audience: { type: String, required: true },
  filter: { type: Object, required: true },
  error: { type: String, default: undefined },
})

const emit = defineEmits(['audience-change', 'filter-change'])

const userSearch = ref('')
const selectedLabels = ref({})
const debouncedSearch = useDebounced(userSearch, 300)

const { data: usersData, isFetching: usersFetching } = useQuery({
  queryKey: computed(() => ['users', 'picker', debouncedSearch.value]),
  queryFn: () => usersApi.list({ q: debouncedSearch.value.trim(), size: 8 }),
  enabled: computed(() => props.audience === 'SPECIFIC_USERS' && debouncedSearch.value.trim().length >= 2),
})

const { data: categoriesTree, isLoading: categoriesLoading } = useQuery({
  queryKey: ['categories', 'tree'],
  queryFn: categoriesApi.tree,
  enabled: computed(() => props.audience === 'SEGMENT'),
  staleTime: 300_000,
})

const {
  data: provincesData,
  isLoading: provincesLoading,
  error: provincesError,
  refetch: refetchProvinces,
} = useQuery({
  queryKey: ['geo', 'provinces'],
  queryFn: geoApi.provinces,
  enabled: computed(() => props.audience === 'SEGMENT'),
  staleTime: 300_000,
})

const categories = computed(() => flattenCategories(categoriesTree.value ?? []))
const selectedUserIds = computed(() => props.filter.userIds ?? [])
const selectedCategoryIds = computed(() => props.filter.interestCategoryIds ?? [])
const selectedProvinceIds = computed(() => props.filter.provinceIds ?? [])
// Ids typed by hand before this list existed may match no province; keep them visible so they can be removed.
const provinces = computed(() => {
  const known = [...(provincesData.value ?? [])].sort((a, b) => a.name.localeCompare(b.name, 'pt'))
  const unknown = selectedProvinceIds.value
    .filter((id) => !known.some((p) => p.id === id))
    .map((id) => ({ id, name: `Província desconhecida (${id.slice(0, 8)})` }))
  return [...known, ...unknown]
})

function addUser(id, label) {
  if (!id || selectedUserIds.value.includes(id)) return
  selectedLabels.value = { ...selectedLabels.value, [id]: label }
  emit('filter-change', { ...props.filter, userIds: [...selectedUserIds.value, id] })
  userSearch.value = ''
}

function removeUser(id) {
  emit('filter-change', { ...props.filter, userIds: selectedUserIds.value.filter((x) => x !== id) })
}

function toggleCategory(id) {
  const next = selectedCategoryIds.value.includes(id)
    ? selectedCategoryIds.value.filter((x) => x !== id)
    : [...selectedCategoryIds.value, id]
  emit('filter-change', { ...props.filter, interestCategoryIds: next })
}

function toggleProvince(id) {
  const next = selectedProvinceIds.value.includes(id)
    ? selectedProvinceIds.value.filter((x) => x !== id)
    : [...selectedProvinceIds.value, id]
  emit('filter-change', { ...props.filter, provinceIds: next })
}

function userOptionLabel(u) {
  const name = fullName(u.firstName, u.lastName)
  return `${name === '—' ? u.phoneNumber : name} (${u.phoneNumber})`
}
</script>

<template>
  <div class="mb-3">
    <Field label="Audiência alvo" required :error="error">
      <select
        :class="inputCls(error, 'form-select')"
        :value="audience"
        @change="$emit('audience-change', $event.target.value)"
      >
        <option v-for="a in audiences" :key="a" :value="a">{{ audienceLabel(a) }}</option>
      </select>
    </Field>

    <div v-if="audience === 'SPECIFIC_USERS'" class="border rounded p-3 bg-light-subtle">
      <label class="form-label fs-13">Seleccionar utilizadores ({{ selectedUserIds.length }})</label>
      <div class="input-group input-group-sm mb-2">
        <input
          v-model="userSearch"
          class="form-control"
          placeholder="Pesquisar por nome, telefone, email ou UUID…"
        />
        <button
          v-if="/^[0-9a-f-]{36}$/i.test(userSearch.trim())"
          type="button"
          class="btn btn-soft-primary"
          @click="addUser(userSearch.trim(), userSearch.trim())"
        >
          Adicionar UUID
        </button>
      </div>

      <div v-if="usersFetching" class="fs-12 text-muted mb-2">
        <Spinner small /> A pesquisar utilizadores…
      </div>

      <div
        v-if="usersData && usersData.items.length > 0"
        class="list-group list-group-flush border rounded mb-2"
        style="max-height: 180px; overflow-y: auto"
      >
        <button
          v-for="u in usersData.items"
          :key="u.id"
          type="button"
          :disabled="selectedUserIds.includes(u.id)"
          class="list-group-item list-group-item-action py-1 px-2 d-flex justify-content-between align-items-center fs-13"
          @click="addUser(u.id, userOptionLabel(u))"
        >
          <span>{{ userOptionLabel(u) }}</span>
          <Badge v-if="selectedUserIds.includes(u.id)" tone="secondary">Seleccionado</Badge>
          <Icon v-else name="bx-plus" />
        </button>
      </div>

      <div v-if="selectedUserIds.length > 0" class="d-flex flex-wrap gap-1">
        <span
          v-for="uid in selectedUserIds"
          :key="uid"
          class="badge badge-soft-primary d-inline-flex align-items-center gap-1 py-1 px-2"
        >
          <span>{{ selectedLabels[uid] ?? uid.slice(0, 8) }}</span>
          <button
            type="button"
            class="btn-close"
            style="font-size: 0.55rem"
            aria-label="Remover utilizador"
            @click="removeUser(uid)"
          />
        </span>
      </div>
      <div v-else class="text-muted fs-12">Pesquise pelo menos 2 caracteres para adicionar utilizadores.</div>
    </div>

    <div v-if="audience === 'SEGMENT'" class="border rounded p-3 bg-light-subtle">
      <div class="row g-2 mb-2">
        <div class="col-md-4">
          <label class="form-label fs-13 mb-1">Perfil</label>
          <select
            class="form-select form-select-sm"
            :value="filter.role ?? ''"
            @change="$emit('filter-change', { ...filter, role: $event.target.value || undefined })"
          >
            <option value="">Qualquer perfil</option>
            <option value="CLIENT">{{ roleLabel('CLIENT') }}</option>
            <option value="MERCHANT">{{ roleLabel('MERCHANT') }}</option>
            <option value="COURIER">{{ roleLabel('COURIER') }}</option>
          </select>
        </div>
        <div class="col-md-4">
          <label class="form-label fs-13 mb-1">Aplicação</label>
          <select
            class="form-select form-select-sm"
            :value="filter.app ?? ''"
            @change="$emit('filter-change', { ...filter, app: $event.target.value || undefined })"
          >
            <option value="">Qualquer app</option>
            <option value="STORE_APP">{{ appLabel('STORE_APP') }}</option>
            <option value="DELIVERY_APP">{{ appLabel('DELIVERY_APP') }}</option>
            <option value="STORE_ADMIN_WEB">{{ appLabel('STORE_ADMIN_WEB') }}</option>
          </select>
        </div>
        <div class="col-md-4">
          <label class="form-label fs-13 mb-1">Dias sem actividade (mín.)</label>
          <input
            type="number"
            min="0"
            class="form-control form-control-sm"
            placeholder="Ex.: 14"
            :value="filter.inactiveDaysMin ?? ''"
            @input="
              $emit('filter-change', {
                ...filter,
                inactiveDaysMin: $event.target.value === '' ? undefined : Math.max(0, Number($event.target.value)),
              })
            "
          />
        </div>
      </div>

      <div class="mb-2">
        <label class="form-label fs-13 mb-1">Categorias de interesse ({{ selectedCategoryIds.length }})</label>
        <div v-if="categoriesLoading" class="fs-12 text-muted">A carregar categorias…</div>
        <div v-else class="border rounded bg-body p-2" style="max-height: 130px; overflow-y: auto">
          <div class="row g-1">
            <div v-for="cat in categories" :key="cat.id" class="col-sm-6">
              <label class="form-check form-check-sm mb-0 fs-12 cursor-pointer">
                <input
                  type="checkbox"
                  class="form-check-input"
                  :checked="selectedCategoryIds.includes(cat.id)"
                  @change="toggleCategory(cat.id)"
                />
                <span class="form-check-label">{{ cat.label }}</span>
              </label>
            </div>
          </div>
        </div>
      </div>

      <div>
        <label class="form-label fs-13 mb-1">Províncias ({{ selectedProvinceIds.length }})</label>
        <div v-if="provincesLoading" class="fs-12 text-muted">A carregar províncias…</div>
        <div v-else-if="provincesError" class="fs-12 text-danger">
          Não foi possível carregar as províncias.
          <button type="button" class="btn btn-link btn-sm p-0 fs-12 align-baseline" @click="refetchProvinces()">
            Tentar de novo
          </button>
        </div>
        <div v-else class="border rounded bg-body p-2" style="max-height: 130px; overflow-y: auto">
          <div class="row g-1">
            <div v-for="p in provinces" :key="p.id" class="col-sm-6">
              <label class="form-check form-check-sm mb-0 fs-12 cursor-pointer">
                <input
                  type="checkbox"
                  class="form-check-input"
                  :checked="selectedProvinceIds.includes(p.id)"
                  @change="toggleProvince(p.id)"
                />
                <span class="form-check-label">{{ p.name }}</span>
              </label>
            </div>
          </div>
        </div>
        <div class="form-text fs-12">Sem nenhuma seleccionada, inclui todas as províncias.</div>
      </div>
    </div>
  </div>
</template>
