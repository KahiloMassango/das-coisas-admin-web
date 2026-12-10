<script setup>
import { Card, StatusBadge } from '../../components/ui'
import { formatDateTime, formatMoney } from '../../lib/format'
import { paymentMethodLabel } from '../../lib/labels'

defineProps({
  order: { type: Object, required: true },
})
</script>

<template>
  <Card :title="`Pagamentos · ${paymentMethodLabel(order.paymentMethod)}`" no-body>
    <div v-if="order.payments.length === 0" class="card-body text-muted">Sem tentativas de pagamento.</div>
    <div v-else class="table-responsive">
      <table class="table mb-0 align-middle">
        <thead class="bg-light-subtle">
          <tr>
            <th>#</th>
            <th>Método</th>
            <th>Estado</th>
            <th class="text-end">Valor</th>
            <th>Detalhe</th>
            <th>Data</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="p in order.payments" :key="p.id">
            <td>{{ p.attemptNumber }}</td>
            <td>{{ paymentMethodLabel(p.method) }}</td>
            <td>
              <StatusBadge kind="payment" :value="p.status" />
            </td>
            <td class="text-end text-nowrap">{{ formatMoney(p.amount) }}</td>
            <td class="fs-13">
              <div v-if="p.referenceNumber">
                Entidade {{ p.referenceEntity }} · Ref. <span class="font-monospace">{{ p.referenceNumber }}</span>
              </div>
              <div v-if="p.maskedPhoneNumber">Telefone {{ p.maskedPhoneNumber }}</div>
              <div v-if="p.failureMessage" class="text-danger">{{ p.failureCode }}: {{ p.failureMessage }}</div>
              <div v-if="p.providerPaymentId" class="text-muted fs-12">{{ p.provider }} · {{ p.providerPaymentId }}</div>
            </td>
            <td class="text-nowrap fs-13">
              {{ formatDateTime(p.createdAt) }}
              <div v-if="p.paidAt" class="text-success fs-12">Pago {{ formatDateTime(p.paidAt) }}</div>
              <div v-else-if="p.expiresAt" class="text-muted fs-12">Expira {{ formatDateTime(p.expiresAt) }}</div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </Card>
</template>
