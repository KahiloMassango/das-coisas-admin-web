<script setup>
import { useQuery } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { ordersApi } from '../../api/endpoints'
import { Card, ConfirmModal, ErrorAlert, KeyValue, KeyValueRow, Loading, PageTitle, StatusBadge } from '../../components/ui'
import { useApiMutation } from '../../components/ui/mutation'
import { formatDateTime, formatMoney, fullName, toNumber } from '../../lib/format'
import MerchantOrderCard from './MerchantOrderCard.vue'
import PaymentsCard from './PaymentsCard.vue'
import RefundsCard from './RefundsCard.vue'

const route = useRoute()
const id = computed(() => String(route.params.id ?? ''))
const cancelTarget = ref(null)

const {
  data: order,
  isLoading,
  error,
  refetch,
} = useQuery({
  queryKey: computed(() => ['orders', 'detail', id.value]),
  queryFn: () => ordersApi.get(id.value),
})

const cancel = useApiMutation(({ moId, note }) => ordersApi.cancelMerchantOrder(moId, note), {
  invalidate: [['orders'], ['deliveries'], ['refunds']],
  success: 'Sub-encomenda cancelada. Stock reposto e reembolso criado.',
  onSuccess: () => {
    cancelTarget.value = null
  },
})
</script>

<template>
  <Loading v-if="isLoading" />
  <ErrorAlert v-else-if="error || !order" :error="error" :on-retry="() => refetch()" />
  <template v-else>
    <PageTitle
      :title="`Encomenda ${order.orderNumber}`"
      :crumbs="[{ label: 'Painel', to: '/' }, { label: 'Encomendas', to: '/orders' }, { label: order.orderNumber }]"
    >
      <template #subtitle>
        <span class="d-inline-flex gap-2 flex-wrap">
          <StatusBadge kind="orderPayment" :value="order.paymentStatus" />
          <StatusBadge kind="orderFulfillment" :value="order.fulfillmentStatus" />
          <span>Criada {{ formatDateTime(order.createdAt) }}</span>
        </span>
      </template>
    </PageTitle>

    <div class="row">
      <div class="col-xl-8">
        <MerchantOrderCard
          v-for="mo in order.merchantOrders"
          :key="mo.id"
          :mo="mo"
          @cancel="
            () => {
              cancel.reset()
              cancelTarget = mo
            }
          "
        />
        <PaymentsCard :order="order" />
        <RefundsCard :order="order" />
      </div>
      <div class="col-xl-4">
        <Card title="Totais">
          <KeyValue>
            <KeyValueRow label="Subtotal" :value="formatMoney(order.itemsSubtotal)" />
            <KeyValueRow
              label="Desconto"
              :value="order.couponCode ? `−${formatMoney(order.discountTotal)} (${order.couponCode})` : `−${formatMoney(order.discountTotal)}`"
            />
            <KeyValueRow label="Entrega" :value="formatMoney(order.deliveryFeeTotal)" />
            <KeyValueRow>
              <template #label><strong>Total</strong></template>
              <strong>{{ formatMoney(order.grandTotal) }}</strong>
            </KeyValueRow>
            <KeyValueRow label="Reembolsado">
              <span :class="(toNumber(order.refundedTotal) ?? 0) > 0 ? 'text-danger' : ''">
                {{ formatMoney(order.refundedTotal) }}
              </span>
            </KeyValueRow>
          </KeyValue>
        </Card>
        <Card title="Cliente">
          <KeyValue
            :items="[
              ['Nome', fullName(order.buyer?.firstName, order.buyer?.lastName)],
              ['Telefone', order.buyer?.phoneNumber],
              ['Email', order.buyer?.email],
            ]"
          />
        </Card>
        <Card title="Endereço de entrega">
          <KeyValue
            v-if="order.deliveryAddress"
            :items="[
              ['Destinatário', order.deliveryAddress.recipientName],
              ['Telefone', order.deliveryAddress.recipientPhone],
              ['Província', order.deliveryAddress.province],
              ['Município', order.deliveryAddress.municipality],
              ['Bairro', order.deliveryAddress.neighborhood],
              ['Rua', order.deliveryAddress.street],
              ['Edifício', order.deliveryAddress.building],
              ['Referência', order.deliveryAddress.reference],
            ]"
          />
          <p v-else class="text-muted mb-0">—</p>
        </Card>
        <Card title="Datas">
          <KeyValue
            :items="[
              ['Pagamento expira', formatDateTime(order.expiresAt)],
              ['Paga em', formatDateTime(order.paidAt)],
              ['Expirou em', formatDateTime(order.expiredAt)],
              ['Actualizada', formatDateTime(order.updatedAt)],
            ]"
          />
        </Card>
      </div>
    </div>

    <ConfirmModal
      :open="!!cancelTarget"
      :title="`Cancelar sub-encomenda ${cancelTarget?.subOrderNumber ?? ''}`"
      tone="danger"
      confirm-label="Cancelar sub-encomenda"
      text-label="Nota para o histórico"
      text-required
      :pending="cancel.isPending.value"
      :error="cancel.error.value"
      @close="cancelTarget = null"
      @confirm="(note) => cancelTarget && cancel.mutate({ moId: cancelTarget.id, note })"
    >
      <template v-if="cancelTarget" #message>
        <p class="mb-2">
          A sub-encomenda da loja <strong>{{ cancelTarget.storeName }}</strong> é cancelada, o stock é reposto e o cliente é
          reembolsado em <strong>{{ formatMoney(cancelTarget.total) }}</strong> (subtotal − desconto + entrega).
        </p>
        <p class="mb-0 text-muted fs-13">Só é possível antes da recolha pelo estafeta.</p>
      </template>
    </ConfirmModal>
  </template>
</template>
