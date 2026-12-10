<script setup>
import { useQuery } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { deliveriesApi } from '../../api/endpoints'
import StatusTimeline from '../../components/StatusTimeline.vue'
import {
  Badge,
  Card,
  ConfirmModal,
  ErrorAlert,
  Icon,
  KeyValue,
  KeyValueRow,
  Loading,
  PageTitle,
  StatusBadge,
} from '../../components/ui'
import { useApiMutation } from '../../components/ui/mutation'
import { formatDateTime, formatDistance, formatMoney, fullName } from '../../lib/format'
import { failureReasonLabel, vehicleLabel } from '../../lib/labels'
import AssignCourierModal from './AssignCourierModal.vue'
import { UNCLAIMED_ALERT_MINUTES } from './counters'
import ResolveFailureModal from './ResolveFailureModal.vue'

const route = useRoute()
const id = computed(() => String(route.params.id ?? ''))
const dialog = ref(null)

const {
  data: delivery,
  isLoading,
  error,
  refetch,
} = useQuery({
  queryKey: computed(() => ['deliveries', 'detail', id.value]),
  queryFn: () => deliveriesApi.get(id.value),
  refetchInterval: 15_000,
})

const unassign = useApiMutation((note) => deliveriesApi.unassign(id.value, note), {
  invalidate: [['deliveries'], ['couriers'], ['orders']],
  success: 'Estafeta removido. A entrega voltou ao pool.',
  onSuccess: () => {
    dialog.value = null
  },
})

const unlock = useApiMutation((note) => deliveriesApi.unlockCode(id.value, note), {
  invalidate: [['deliveries'], ['orders']],
  success: 'Código desbloqueado. As tentativas foram reiniciadas.',
  onSuccess: () => {
    dialog.value = null
  },
})

function can(a) {
  return delivery.value?.allowedActions.includes(a)
}

function hasCoords(loc) {
  return loc?.latitude !== null && loc?.latitude !== undefined && loc?.longitude !== null && loc?.longitude !== undefined
}
</script>

<template>
  <Loading v-if="isLoading" />
  <ErrorAlert v-else-if="error || !delivery" :error="error" :on-retry="() => refetch()" />
  <template v-else>
    <PageTitle
      :title="`Entrega ${delivery.subOrderNumber}`"
      :crumbs="[{ label: 'Painel', to: '/' }, { label: 'Entregas', to: '/deliveries' }, { label: delivery.subOrderNumber }]"
    >
      <template #subtitle>
        <span class="d-inline-flex flex-wrap gap-2 align-items-center">
          <StatusBadge kind="delivery" :value="delivery.status" />
          <Badge v-if="delivery.codeLocked" tone="danger">Código bloqueado</Badge>
          <Badge v-if="delivery.attemptNumber > 1" tone="info">Tentativa {{ delivery.attemptNumber }}</Badge>
          <span>
            Encomenda <RouterLink :to="`/orders/${delivery.orderId}`">{{ delivery.orderNumber }}</RouterLink>
          </span>
        </span>
      </template>
      <template #actions>
        <button v-if="can('ASSIGN')" type="button" class="btn btn-primary" @click="dialog = 'assign'">
          <Icon name="bx-user-check" class="me-1" /> Atribuir estafeta
        </button>
        <button
          v-if="can('UNASSIGN')"
          type="button"
          class="btn btn-warning"
          @click="
            () => {
              unassign.reset()
              dialog = 'unassign'
            }
          "
        >
          <Icon name="bx-user-x" class="me-1" /> Remover estafeta
        </button>
        <button v-if="can('RESOLVE_FAILURE')" type="button" class="btn btn-danger" @click="dialog = 'resolve'">
          <Icon name="bx-error" class="me-1" /> Resolver falha
        </button>
        <button
          v-if="can('UNLOCK_CODE')"
          type="button"
          class="btn btn-dark"
          @click="
            () => {
              unlock.reset()
              dialog = 'unlock'
            }
          "
        >
          <Icon name="bx-lock-open" class="me-1" /> Desbloquear código
        </button>
      </template>
    </PageTitle>

    <div
      v-if="delivery.status === 'AVAILABLE' && delivery.unclaimedMinutes !== null && delivery.unclaimedMinutes >= UNCLAIMED_ALERT_MINUTES"
      class="alert alert-warning"
    >
      <Icon name="bx-time" class="me-1" /> Disponível há <strong>{{ delivery.unclaimedMinutes }} min</strong> sem estafeta.
      <template v-if="delivery.unclaimedAlertedAt">
        Alerta enviado às {{ formatDateTime(delivery.unclaimedAlertedAt) }}.
      </template>
    </div>
    <div v-if="delivery.status === 'FAILED'" class="alert alert-danger">
      <strong>Entrega falhada:</strong> {{ failureReasonLabel(delivery.failureReason) }}
      <template v-if="delivery.failureNote"> — “{{ delivery.failureNote }}”</template>
      ({{ formatDateTime(delivery.failedAt) }}). Escolha nova tentativa ou cancelamento.
    </div>

    <div class="row">
      <div class="col-xl-8">
        <div class="row">
          <div class="col-md-6">
            <Card title="Recolha (loja)" class-name="h-100">
              <KeyValue v-if="delivery.pickup">
                <KeyValueRow label="Loja" :value="delivery.pickup.storeName" />
                <KeyValueRow label="Telefone" :value="delivery.pickup.phoneNumber" />
                <KeyValueRow label="Bairro" :value="delivery.pickup.neighborhood" />
                <KeyValueRow label="Rua" :value="delivery.pickup.street" />
                <KeyValueRow label="Referência" :value="delivery.pickup.reference" />
                <KeyValueRow label="Mapa">
                  <a
                    v-if="hasCoords(delivery.pickup)"
                    :href="`https://www.openstreetmap.org/?mlat=${delivery.pickup.latitude}&mlon=${delivery.pickup.longitude}#map=17/${delivery.pickup.latitude}/${delivery.pickup.longitude}`"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Abrir <Icon name="bx-link-external" />
                  </a>
                  <template v-else>—</template>
                </KeyValueRow>
              </KeyValue>
              <p v-else class="text-muted mb-0">—</p>
            </Card>
          </div>
          <div class="col-md-6">
            <Card title="Entrega (cliente)" class-name="h-100">
              <KeyValue v-if="delivery.dropoff">
                <KeyValueRow label="Destinatário" :value="delivery.dropoff.recipientName" />
                <KeyValueRow label="Telefone" :value="delivery.dropoff.recipientPhone" />
                <KeyValueRow label="Bairro" :value="delivery.dropoff.neighborhood" />
                <KeyValueRow label="Rua" :value="delivery.dropoff.street" />
                <KeyValueRow label="Edifício" :value="delivery.dropoff.building" />
                <KeyValueRow label="Referência" :value="delivery.dropoff.reference" />
                <KeyValueRow label="Mapa">
                  <a
                    v-if="hasCoords(delivery.dropoff)"
                    :href="`https://www.openstreetmap.org/?mlat=${delivery.dropoff.latitude}&mlon=${delivery.dropoff.longitude}#map=17/${delivery.dropoff.latitude}/${delivery.dropoff.longitude}`"
                    target="_blank"
                    rel="noreferrer"
                  >
                    Abrir <Icon name="bx-link-external" />
                  </a>
                  <template v-else>—</template>
                </KeyValueRow>
              </KeyValue>
              <p v-else class="text-muted mb-0">—</p>
            </Card>
          </div>
        </div>
        <Card title="Artigos" no-body>
          <div class="table-responsive">
            <table class="table mb-0 align-middle">
              <thead class="bg-light-subtle">
                <tr>
                  <th>Produto</th>
                  <th>Variante</th>
                  <th class="text-end">Qtd.</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="(it, i) in delivery.items" :key="i">
                  <td>{{ it.name }}</td>
                  <td>{{ it.variantLabel ?? 'Padrão' }}</td>
                  <td class="text-end">{{ it.quantity }}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </Card>
        <Card title="Histórico de estados">
          <StatusTimeline :entries="delivery.statusHistory" />
        </Card>
      </div>
      <div class="col-xl-4">
        <Card title="Código de entrega">
          <div class="d-flex align-items-center justify-content-between">
            <span class="delivery-code">{{ delivery.deliveryCode ?? '—' }}</span>
            <Badge v-if="delivery.codeLocked" tone="danger">Bloqueado</Badge>
            <Badge v-else tone="success">Activo</Badge>
          </div>
          <p class="text-muted fs-13 mb-0 mt-2">
            Tentativas erradas: {{ delivery.codeFailedAttempts }}. Nunca partilhe o código com o estafeta — o cliente mostra-o na entrega.
          </p>
        </Card>
        <Card title="Estafeta">
          <KeyValue v-if="delivery.courier">
            <KeyValueRow label="Nome">
              <RouterLink :to="`/couriers/${delivery.courier.id}`">
                {{ fullName(delivery.courier.firstName, delivery.courier.lastName) }}
              </RouterLink>
            </KeyValueRow>
            <KeyValueRow label="Telefone" :value="delivery.courier.phoneNumber" />
            <KeyValueRow
              label="Veículo"
              :value="`${vehicleLabel(delivery.courier.vehicleType)}${delivery.courier.vehiclePlate ? ` · ${delivery.courier.vehiclePlate}` : ''}`"
            />
          </KeyValue>
          <p v-else class="text-muted mb-0">Nenhum estafeta atribuído.</p>
        </Card>
        <Card title="Resumo">
          <KeyValue
            :items="[
              ['Distância', formatDistance(delivery.distanceMeters)],
              ['Taxa de entrega', formatMoney(delivery.fee)],
              ['Criada', formatDateTime(delivery.createdAt)],
              ['Disponível', formatDateTime(delivery.availableAt)],
              ['Atribuída', formatDateTime(delivery.assignedAt)],
              ['Recolhida', formatDateTime(delivery.pickedUpAt)],
              ['Entregue', formatDateTime(delivery.deliveredAt)],
              ['Falhou', formatDateTime(delivery.failedAt)],
            ]"
          />
        </Card>
      </div>
    </div>

    <AssignCourierModal v-if="dialog === 'assign'" :delivery="delivery" @close="dialog = null" />
    <ResolveFailureModal v-if="dialog === 'resolve'" :delivery="delivery" @close="dialog = null" />
    <ConfirmModal
      :open="dialog === 'unassign'"
      title="Remover estafeta"
      message="A entrega volta ao pool de entregas disponíveis e o estafeta é notificado."
      tone="warning"
      confirm-label="Remover"
      text-label="Nota (opcional)"
      :pending="unassign.isPending.value"
      :error="unassign.error.value"
      @close="dialog = null"
      @confirm="(note) => unassign.mutate(note)"
    />
    <ConfirmModal
      :open="dialog === 'unlock'"
      title="Desbloquear código de entrega"
      message="Reinicia as tentativas do código. Confirme a identidade do cliente antes de desbloquear."
      tone="dark"
      confirm-label="Desbloquear"
      text-label="Nota (opcional)"
      :pending="unlock.isPending.value"
      :error="unlock.error.value"
      @close="dialog = null"
      @confirm="(note) => unlock.mutate(note)"
    />
  </template>
</template>
