<script setup>
import { Card, StatusBadge } from '../../components/ui'
import { formatDateTime, formatMoney } from '../../lib/format'
import { refundReasonLabel } from '../../lib/labels'

defineProps({
  order: { type: Object, required: true },
})
</script>

<template>
  <Card v-if="order.refunds.length > 0" title="Reembolsos" no-body>
    <template #actions>
      <RouterLink to="/refunds" class="btn btn-sm btn-light">Ver todos</RouterLink>
    </template>
    <div class="table-responsive">
      <table class="table mb-0 align-middle">
        <thead class="bg-light-subtle">
          <tr>
            <th>Sub-encomenda</th>
            <th>Motivo</th>
            <th>Estado</th>
            <th class="text-end">Valor</th>
            <th>Referência</th>
            <th>Data</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in order.refunds" :key="r.id">
            <td>{{ r.subOrderNumber ?? '—' }}</td>
            <td>{{ refundReasonLabel(r.reason) }}</td>
            <td>
              <RouterLink :to="`/refunds/${r.id}`">
                <StatusBadge kind="refund" :value="r.status" />
              </RouterLink>
            </td>
            <td class="text-end text-nowrap">{{ formatMoney(r.amount) }}</td>
            <td class="fs-13">{{ r.manualReference ?? r.providerRefundId ?? '—' }}</td>
            <td class="text-nowrap fs-13">{{ formatDateTime(r.createdAt) }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </Card>
</template>
