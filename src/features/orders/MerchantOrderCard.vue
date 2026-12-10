<script setup>
import { computed, ref } from 'vue'
import StatusTimeline from '../../components/StatusTimeline.vue'
import { Badge, Card, Icon, KeyValue, KeyValueRow, StatusBadge } from '../../components/ui'
import { formatDateTime, formatDistance, formatMoney, formatPercent, toNumber } from '../../lib/format'
import { cancelReasonLabel, failureReasonLabel } from '../../lib/labels'

const props = defineProps({
  mo: { type: Object, required: true },
})

defineEmits(['cancel'])

const showHistory = ref(false)
const d = computed(() => props.mo.delivery)
</script>

<template>
  <Card no-body>
    <template #title>
      <span class="d-inline-flex flex-wrap align-items-center gap-2">
        <Icon name="bx-store" />
        <RouterLink :to="`/merchants/${mo.merchantProfileId}`">{{ mo.storeName }}</RouterLink>
        <span class="text-muted fs-13">{{ mo.subOrderNumber }}</span>
        <StatusBadge kind="merchantOrder" :value="mo.status" />
      </span>
    </template>
    <template v-if="mo.canAdminCancel" #actions>
      <button type="button" class="btn btn-sm btn-soft-danger" @click="$emit('cancel')">
        <Icon name="bx-x" /> Cancelar
      </button>
    </template>
    <div class="table-responsive">
      <table class="table mb-0 align-middle">
        <thead class="bg-light-subtle">
          <tr>
            <th>Produto</th>
            <th class="text-end">Preço</th>
            <th class="text-end">Qtd.</th>
            <th class="text-end">Total</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="it in mo.items" :key="it.id">
            <td>
              <div class="d-flex align-items-center gap-2">
                <img v-if="it.imageUrl" :src="it.imageUrl" alt="" class="avatar-sm rounded object-fit-cover" />
                <span v-else class="avatar-sm rounded bg-light d-flex align-items-center justify-content-center">
                  <Icon name="bx-image" class="text-muted" />
                </span>
                <div class="min-w-0">
                  <div class="fw-medium text-dark">{{ it.productName }}</div>
                  <div class="text-muted fs-12">
                    {{ it.variantLabel ?? 'Padrão' }}{{ it.sku ? ` · ${it.sku}` : '' }}
                  </div>
                </div>
              </div>
            </td>
            <td class="text-end text-nowrap">
              <div
                v-if="it.regularUnitPrice !== it.unitPrice && (toNumber(it.regularUnitPrice) ?? 0) > (toNumber(it.unitPrice) ?? 0)"
                class="text-muted text-decoration-line-through fs-12"
              >
                {{ formatMoney(it.regularUnitPrice) }}
              </div>
              {{ formatMoney(it.unitPrice) }}
            </td>
            <td class="text-end">{{ it.quantity }}</td>
            <td class="text-end text-nowrap">{{ formatMoney(it.totalPrice) }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <div class="card-body border-top">
      <div class="row g-3">
        <div class="col-md-6">
          <h6 class="text-muted text-uppercase fs-12 mb-2">Valores</h6>
          <KeyValue>
            <KeyValueRow label="Subtotal" :value="formatMoney(mo.subtotal)" />
            <KeyValueRow
              :label="`Desconto${mo.discountFundedBy ? ` (${mo.discountFundedBy === 'PLATFORM' ? 'plataforma' : 'loja'})` : ''}`"
              :value="`−${formatMoney(mo.discountAmount)}`"
            />
            <KeyValueRow label="Entrega" :value="formatMoney(mo.deliveryFee)" />
            <KeyValueRow label="Total">
              <strong>{{ formatMoney(mo.total) }}</strong>
            </KeyValueRow>
            <KeyValueRow :label="`Comissão (${formatPercent(mo.commissionRate, 2)})`" :value="formatMoney(mo.commissionAmount)" />
            <KeyValueRow label="A pagar à loja" :value="formatMoney(mo.merchantPayout)" />
          </KeyValue>
        </div>
        <div class="col-md-6">
          <h6 class="text-muted text-uppercase fs-12 mb-2">Entrega</h6>
          <KeyValue v-if="d">
            <KeyValueRow label="Estado">
              <RouterLink :to="`/deliveries/${d.id}`">
                <StatusBadge kind="delivery" :value="d.status" />
              </RouterLink>
            </KeyValueRow>
            <KeyValueRow label="Estafeta">
              <RouterLink v-if="d.courierProfileId" :to="`/couriers/${d.courierProfileId}`">{{ d.courierName }}</RouterLink>
              <template v-else>—</template>
            </KeyValueRow>
            <KeyValueRow label="Distância · taxa" :value="`${formatDistance(d.distanceMeters)} · ${formatMoney(d.fee)}`" />
            <KeyValueRow label="Código">
              <span class="font-monospace">
                {{ d.deliveryCode ?? '—' }}
                <Badge v-if="d.codeLocked" tone="danger" class-name="ms-1">bloqueado</Badge>
              </span>
            </KeyValueRow>
            <KeyValueRow
              label="Falha"
              :value="d.failureReason ? `${failureReasonLabel(d.failureReason)}${d.failureNote ? ` — ${d.failureNote}` : ''}` : '—'"
            />
          </KeyValue>
          <p v-else class="text-muted mb-0">Sem entrega associada.</p>
        </div>
      </div>
      <div v-if="mo.cancelReason" class="alert alert-dark mt-3 mb-0 fs-13">
        Cancelada: {{ cancelReasonLabel(mo.cancelReason) }}
        <template v-if="mo.cancelNote"> — “{{ mo.cancelNote }}”</template>
        ({{ formatDateTime(mo.cancelledAt) }})
      </div>
      <button type="button" class="btn btn-link px-0 mt-2" @click="showHistory = !showHistory">
        <Icon :name="showHistory ? 'bx-chevron-up' : 'bx-chevron-down'" /> Histórico de estados ({{ mo.statusHistory.length }})
      </button>
      <div v-if="showHistory" class="mt-2">
        <StatusTimeline :entries="mo.statusHistory" kind="merchantOrder" />
      </div>
    </div>
  </Card>
</template>
