<script setup>
import { useRouter } from 'vue-router'
import { Badge, Icon, StatusBadge } from '../../components/ui'
import { formatDateTime, formatDistance, formatMoney, fullName } from '../../lib/format'
import { failureReasonLabel } from '../../lib/labels'
import { UNCLAIMED_ALERT_MINUTES } from './counters'

defineProps({
  items: { type: Array, required: true },
  hideCourier: { type: Boolean, default: false },
})

const router = useRouter()

function lastEventAt(d) {
  return d.deliveredAt ?? d.failedAt ?? d.pickedUpAt ?? d.assignedAt ?? d.availableAt ?? d.createdAt
}

function isUnclaimed(d) {
  return d.status === 'AVAILABLE' && d.unclaimedMinutes !== null
}

function isLate(d) {
  return isUnclaimed(d) && (d.unclaimedMinutes ?? 0) >= UNCLAIMED_ALERT_MINUTES
}
</script>

<template>
  <div class="table-responsive">
    <table class="table align-middle mb-0 table-hover table-centered table-clickable">
      <thead class="bg-light-subtle">
        <tr>
          <th>Sub-encomenda</th>
          <th>Loja → destino</th>
          <th>Estado</th>
          <th v-if="!hideCourier">Estafeta</th>
          <th class="text-end">Distância · taxa</th>
          <th>Tempo</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="d in items" :key="d.id" @click="router.push(`/deliveries/${d.id}`)">
          <td>
            <div class="fw-medium text-dark">{{ d.subOrderNumber }}</div>
            <div class="text-muted fs-12">{{ d.orderNumber }}</div>
          </td>
          <td>
            <div class="fw-medium">{{ d.storeName }}</div>
            <div class="text-muted fs-12">
              {{ d.pickupNeighborhood ?? '—' }} <Icon name="bx-right-arrow-alt" /> {{ d.dropoffNeighborhood ?? '—' }}
            </div>
          </td>
          <td>
            <div class="d-flex flex-wrap gap-1">
              <StatusBadge kind="delivery" :value="d.status" />
              <Badge v-if="d.codeLocked" tone="danger">
                <Icon name="bx-lock" /> Código bloqueado
              </Badge>
              <Badge v-if="d.attemptNumber > 1" tone="info">Tentativa {{ d.attemptNumber }}</Badge>
            </div>
            <div v-if="d.failureReason" class="text-danger fs-12 mt-1">{{ failureReasonLabel(d.failureReason) }}</div>
          </td>
          <td v-if="!hideCourier">
            <template v-if="d.courier">{{ fullName(d.courier.firstName, d.courier.lastName) }}</template>
            <span v-else class="text-muted">—</span>
          </td>
          <td class="text-end text-nowrap">
            <div>{{ formatDistance(d.distanceMeters) }}</div>
            <div class="text-muted fs-12">{{ formatMoney(d.fee) }}</div>
          </td>
          <td class="text-nowrap">
            <span v-if="isUnclaimed(d)" :class="isLate(d) ? 'text-danger fw-semibold' : 'text-warning'">
              <Icon name="bx-time" /> {{ d.unclaimedMinutes }} min sem estafeta
            </span>
            <span v-else class="text-muted fs-13">{{ formatDateTime(lastEventAt(d)) }}</span>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
