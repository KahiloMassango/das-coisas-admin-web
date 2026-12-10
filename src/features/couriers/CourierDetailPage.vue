<script setup>
import { useInfiniteQuery, useQuery } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { ApiError } from '../../api/client'
import { couriersApi } from '../../api/endpoints'
import {
  Card,
  ConfirmModal,
  Empty,
  ErrorAlert,
  Icon,
  KeyValue,
  LoadMore,
  Loading,
  PageTitle,
  StatTile,
  StatusBadge,
} from '../../components/ui'
import { useApiMutation } from '../../components/ui/mutation'
import { formatDateTime, fullName } from '../../lib/format'
import { statusMaps, vehicleLabel } from '../../lib/labels'
import DeliveryTable from '../deliveries/DeliveryTable.vue'
import EditCourierModal from './EditCourierModal.vue'
import ResetCourierPasswordModal from './ResetCourierPasswordModal.vue'

const route = useRoute()
const id = computed(() => String(route.params.id ?? ''))
const confirmState = ref(null)
const editOpen = ref(false)
const resetPwdOpen = ref(false)
const historyStatus = ref('')

const { data: courier, isLoading, error, refetch } = useQuery({
  queryKey: computed(() => ['couriers', 'detail', id.value]),
  queryFn: () => couriersApi.get(id.value),
})

const {
  data: historyData,
  isLoading: historyLoading,
  error: historyError,
  hasNextPage,
  isFetchingNextPage,
  fetchNextPage,
} = useInfiniteQuery({
  queryKey: computed(() => ['couriers', 'deliveries', id.value, historyStatus.value]),
  queryFn: ({ pageParam }) =>
    couriersApi.deliveries(id.value, { status: historyStatus.value || undefined, cursor: pageParam, limit: 20 }),
  initialPageParam: undefined,
  getNextPageParam: (last) => last.nextCursor ?? undefined,
})

const mutation = useApiMutation(
  ({ to, force }) => couriersApi.updateStatus(id.value, to, force || undefined),
  {
    invalidate: [['couriers'], ['deliveries']],
    success: (c) => (c.status === 'SUSPENDED' ? 'Estafeta suspenso.' : 'Estafeta reactivado.'),
    onSuccess: () => {
      confirmState.value = null
    },
  },
)

// 409 with activeDeliveryCount → offer to suspend anyway and return the deliveries to the pool.
const activeConflict = computed(() =>
  mutation.error.value instanceof ApiError &&
  mutation.error.value.code === 'INVALID_STATUS_TRANSITION' &&
  'activeDeliveryCount' in mutation.error.value.details
    ? Number(mutation.error.value.details.activeDeliveryCount)
    : null,
)

const items = computed(() => historyData.value?.pages.flatMap((p) => p.items) ?? [])
</script>

<template>
  <Loading v-if="isLoading" />
  <ErrorAlert v-else-if="error || !courier" :error="error" :on-retry="() => refetch()" />
  <template v-else>
    <PageTitle
      :title="fullName(courier.firstName, courier.lastName)"
      :crumbs="[{ label: 'Painel', to: '/' }, { label: 'Estafetas', to: '/couriers' }, { label: courier.firstName }]"
    >
      <template #subtitle>
        <span class="d-inline-flex gap-2">
          <StatusBadge kind="courier" :value="courier.status" />
          <StatusBadge kind="availability" :value="courier.availability" />
          <span v-if="courier.mustChangePassword" class="badge badge-soft-warning">
            Ainda não alterou a palavra-passe temporária
          </span>
        </span>
      </template>
      <template #actions>
        <button type="button" class="btn btn-primary" @click="editOpen = true">
          <Icon name="bx-edit" class="me-1" /> Editar Estafeta
        </button>
        <button type="button" class="btn btn-soft-warning" @click="resetPwdOpen = true">
          <Icon name="bx-key" class="me-1" /> Redefinir Senha
        </button>
        <button
          v-if="courier.status === 'ACTIVE'"
          type="button"
          class="btn btn-danger"
          @click="
            () => {
              mutation.reset()
              confirmState = { to: 'SUSPENDED', force: false }
            }
          "
        >
          <Icon name="bx-block" class="me-1" /> Suspender
        </button>
        <button
          v-else
          type="button"
          class="btn btn-success"
          @click="
            () => {
              mutation.reset()
              confirmState = { to: 'ACTIVE', force: false }
            }
          "
        >
          <Icon name="bx-play-circle" class="me-1" /> Reactivar
        </button>
      </template>
    </PageTitle>

    <div class="row">
      <div class="col-md-4">
        <StatTile
          icon="bxs-truck"
          label="Entregas activas"
          :value="`${courier.activeDeliveryCount} / ${courier.maxActiveDeliveries}`"
          :tone="courier.activeDeliveryCount >= courier.maxActiveDeliveries ? 'warning' : 'primary'"
        />
      </div>
      <div class="col-md-4">
        <StatTile icon="bx-check-circle" label="Entregues hoje" :value="courier.deliveredToday" tone="success" />
      </div>
      <div class="col-md-4">
        <StatTile icon="bx-map" label="Última localização" tone="info">
          <template #value>
            <span class="fs-16">{{ formatDateTime(courier.lastLocationAt) }}</span>
          </template>
          <template v-if="courier.lastLatitude !== null && courier.lastLongitude !== null" #hint>
            <a
              :href="`https://www.openstreetmap.org/?mlat=${courier.lastLatitude}&mlon=${courier.lastLongitude}#map=16/${courier.lastLatitude}/${courier.lastLongitude}`"
              target="_blank"
              rel="noreferrer"
            >
              Ver no mapa <Icon name="bx-link-external" />
            </a>
          </template>
        </StatTile>
      </div>
    </div>

    <div class="row">
      <div class="col-xl-4">
        <Card title="Dados">
          <div class="d-flex align-items-center gap-3 mb-3">
            <img
              v-if="courier.imageUrl"
              :src="courier.imageUrl"
              alt=""
              class="avatar-md rounded-circle border object-fit-cover"
            />
            <div v-else class="avatar-md rounded-circle bg-light d-flex align-items-center justify-content-center">
              <Icon name="bx-user" class="fs-24 text-muted" />
            </div>
            <div class="min-w-0">
              <div class="fw-semibold text-dark">{{ fullName(courier.firstName, courier.lastName) }}</div>
              <div class="d-flex flex-wrap gap-1 mt-1">
                <StatusBadge kind="active" :value="courier.isActive" />
                <span class="text-muted fs-12 ms-1">v{{ courier.version }}</span>
              </div>
            </div>
          </div>
          <KeyValue
            :items="[
              ['Telefone', courier.phoneNumber],
              ['WhatsApp', courier.whatsappNumber],
              ['Email', courier.email],
              ['Veículo', vehicleLabel(courier.vehicleType)],
              ['Matrícula', courier.vehiclePlate],
              ['Criado em', formatDateTime(courier.createdAt)],
              ['Actualizado em', formatDateTime(courier.updatedAt)],
            ]"
          />
        </Card>
      </div>
      <div class="col-xl-8">
        <Card title="Histórico de entregas" no-body>
          <template #actions>
            <select v-model="historyStatus" class="form-select form-select-sm w-auto">
              <option value="">Todos os estados</option>
              <option v-for="[k, [label]] in Object.entries(statusMaps.delivery)" :key="k" :value="k">
                {{ label }}
              </option>
            </select>
          </template>
          <Loading v-if="historyLoading" />
          <div v-else-if="historyError" class="p-3">
            <ErrorAlert :error="historyError" />
          </div>
          <Empty v-else-if="items.length === 0" icon="bxs-truck" title="Sem entregas" />
          <DeliveryTable v-else :items="items" hide-courier />
          <LoadMore :has-more="!!hasNextPage" :loading="isFetchingNextPage" @click="fetchNextPage()" />
        </Card>
      </div>
    </div>

    <ConfirmModal
      :open="!!confirmState"
      :title="confirmState?.to === 'SUSPENDED' ? 'Suspender estafeta' : 'Reactivar estafeta'"
      :tone="confirmState?.to === 'SUSPENDED' ? 'danger' : 'success'"
      :confirm-label="activeConflict ? 'Suspender e devolver ao pool' : confirmState?.to === 'SUSPENDED' ? 'Suspender' : 'Reactivar'"
      :pending="mutation.isPending.value"
      :error="activeConflict ? null : mutation.error.value"
      @close="confirmState = null"
      @confirm="() => confirmState && mutation.mutate({ to: confirmState.to, force: confirmState.force || activeConflict !== null })"
    >
      <template #message>
        <div v-if="activeConflict" class="alert alert-warning mb-0">
          O estafeta tem <strong>{{ activeConflict }}</strong> entrega(s) activa(s). Ao continuar, as entregas ainda não
          recolhidas voltam ao pool e o estafeta é suspenso.
        </div>
        <template v-else-if="confirmState?.to === 'SUSPENDED'">
          O estafeta deixa de poder iniciar sessão e aceitar entregas.
        </template>
        <template v-else>O estafeta volta a poder iniciar sessão e aceitar entregas.</template>
      </template>
    </ConfirmModal>

    <EditCourierModal
      v-if="editOpen"
      :key="`${courier.id}:${courier.version}`"
      :open="editOpen"
      :courier="courier"
      @close="editOpen = false"
      @reload="refetch()"
    />
    <ResetCourierPasswordModal
      v-if="resetPwdOpen"
      :key="`pwd:${courier.id}`"
      :open="resetPwdOpen"
      :courier="courier"
      @close="resetPwdOpen = false"
    />
  </template>
</template>
