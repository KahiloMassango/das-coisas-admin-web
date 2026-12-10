<script setup>
import { useQuery } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { merchantsApi } from '../../api/endpoints'
import { hasRole } from '../../api/session'
import { useAuth } from '../../auth/auth'
import {
  Badge,
  Card,
  ConfirmModal,
  CopyButton,
  ErrorAlert,
  Icon,
  KeyValue,
  KeyValueRow,
  Loading,
  PageTitle,
  StatusBadge,
} from '../../components/ui'
import { useApiMutation } from '../../components/ui/mutation'
import { formatDateTime, formatIban, formatPercent, fullName, normalizeIban, toNumber } from '../../lib/format'
import { personTypeLabel, weekdayLabel } from '../../lib/labels'
import CommissionModal from './CommissionModal.vue'
import MerchantEditModal from './MerchantEditModal.vue'

/** Spec 7.4: PENDING → APPROVED | REJECTED, APPROVED → SUSPENDED, SUSPENDED → APPROVED. */
function transitionsFor(status) {
  switch (status) {
    case 'PENDING':
      return [
        {
          to: 'APPROVED',
          label: 'Aprovar',
          icon: 'bx-check-circle',
          tone: 'success',
          reasonRequired: false,
          reasonLabel: 'Nota de aprovação (opcional)',
          message: 'A loja passa a poder publicar produtos e receber encomendas.',
        },
        {
          to: 'REJECTED',
          label: 'Rejeitar',
          icon: 'bx-x',
          tone: 'danger',
          reasonRequired: true,
          reasonLabel: 'Motivo da rejeição',
          message: 'O comerciante é notificado e pode corrigir e voltar a submeter.',
        },
      ]
    case 'APPROVED':
      return [
        {
          to: 'SUSPENDED',
          label: 'Suspender',
          icon: 'bx-pause-circle',
          tone: 'danger',
          reasonRequired: true,
          reasonLabel: 'Motivo da suspensão',
          message: 'Os produtos da loja deixam de aparecer na pesquisa e na página inicial.',
        },
      ]
    case 'SUSPENDED':
      return [
        {
          to: 'APPROVED',
          label: 'Reactivar',
          icon: 'bx-play-circle',
          tone: 'success',
          reasonRequired: false,
          reasonLabel: 'Nota (opcional)',
          message: 'A loja volta a ficar visível e a receber encomendas.',
        },
      ]
    default:
      return []
  }
}

const route = useRoute()
const id = computed(() => String(route.params.id ?? ''))
const { user } = useAuth()
const isSuper = computed(() => hasRole(user.value, 'SUPER_USER'))
const transition = ref(null)
const commissionOpen = ref(false)
const editOpen = ref(false)

const { data: merchant, isLoading, error, refetch } = useQuery({
  queryKey: computed(() => ['merchants', 'detail', id.value]),
  queryFn: () => merchantsApi.get(id.value),
})

const statusMutation = useApiMutation(({ to, reason }) => merchantsApi.updateStatus(id.value, to, reason), {
  invalidate: [['merchants']],
  success: (m) => `Estado da loja actualizado: ${m.status}.`,
  onSuccess: () => {
    transition.value = null
  },
})

const sortedHours = computed(() =>
  [...(merchant.value?.openingHours ?? [])].sort(
    (a, b) => a.dayOfWeek - b.dayOfWeek || a.opensAt.localeCompare(b.opensAt),
  ),
)
</script>

<template>
  <Loading v-if="isLoading" />
  <ErrorAlert v-else-if="error || !merchant" :error="error" :on-retry="() => refetch()" />
  <template v-else>
    <PageTitle
      :title="merchant.storeName"
      :crumbs="[{ label: 'Painel', to: '/' }, { label: 'Lojas', to: '/merchants' }, { label: merchant.storeName }]"
    >
      <template #subtitle>
        <span class="d-inline-flex align-items-center gap-2">
          <StatusBadge kind="merchant" :value="merchant.status" />
          <span v-if="merchant.slug">/{{ merchant.slug }}</span>
        </span>
      </template>
      <template #actions>
        <button type="button" class="btn btn-primary" @click="editOpen = true">
          <Icon name="bx-edit" class="me-1" /> Editar loja
        </button>
        <button
          v-for="t in transitionsFor(merchant.status)"
          :key="t.to"
          type="button"
          :class="`btn btn-${t.tone}`"
          @click="
            () => {
              statusMutation.reset()
              transition = t
            }
          "
        >
          <Icon :name="t.icon" class="me-1" />
          {{ t.label }}
        </button>
      </template>
    </PageTitle>

    <div v-if="merchant.status === 'REJECTED' && merchant.rejectionReason" class="alert alert-danger">
      <strong>Motivo da rejeição:</strong> {{ merchant.rejectionReason }}
    </div>
    <div v-if="merchant.status === 'SUSPENDED' && merchant.rejectionReason" class="alert alert-dark">
      <strong>Motivo da suspensão:</strong> {{ merchant.rejectionReason }}
    </div>
    <div v-if="merchant.approvalNote" class="alert alert-info">Nota: {{ merchant.approvalNote }}</div>

    <div class="row">
      <div class="col-xl-8">
        <Card title="Dados da loja">
          <div class="d-flex gap-3 mb-3">
            <img v-if="merchant.logoUrl" :src="merchant.logoUrl" alt="" class="avatar-lg rounded border object-fit-cover" />
            <div v-else class="avatar-lg rounded bg-light d-flex align-items-center justify-content-center">
              <Icon name="bx-store" class="fs-32 text-muted" />
            </div>
            <div class="min-w-0">
              <h5 class="mb-1">{{ merchant.storeName }}</h5>
              <p class="text-muted mb-0 fs-13">{{ merchant.description || 'Sem descrição.' }}</p>
            </div>
          </div>
          <div class="row">
            <div class="col-md-6">
              <KeyValue
                :items="[
                  ['Tipo', personTypeLabel(merchant.personType)],
                  ['NIF', merchant.nif],
                  ['Telefone', merchant.phoneNumber],
                  ['WhatsApp', merchant.whatsappNumber],
                  ['Email', merchant.email],
                ]"
              />
            </div>
            <div class="col-md-6">
              <KeyValue
                :items="[
                  ['A aceitar encomendas', merchant.isAcceptingOrders ? 'Sim' : 'Não'],
                  ['Avaliação', `${toNumber(merchant.averageRating)?.toFixed(2) ?? '—'} (${merchant.reviewCount})`],
                  ['Seguidores', merchant.followerCount],
                  ['Submetida em', formatDateTime(merchant.submittedAt)],
                  ['Aprovada em', formatDateTime(merchant.approvedAt)],
                ]"
              />
            </div>
          </div>
        </Card>

        <div class="row">
          <div class="col-md-6">
            <Card title="Endereço de recolha" class-name="h-100">
              <KeyValue v-if="merchant.pickupAddress">
                <KeyValueRow label="Província" :value="merchant.pickupAddress.province" />
                <KeyValueRow label="Município" :value="merchant.pickupAddress.municipality" />
                <KeyValueRow label="Bairro" :value="merchant.pickupAddress.neighborhood" />
                <KeyValueRow label="Rua" :value="merchant.pickupAddress.street" />
                <KeyValueRow label="Edifício" :value="merchant.pickupAddress.building" />
                <KeyValueRow label="Referência" :value="merchant.pickupAddress.reference" />
                <KeyValueRow label="Coordenadas">
                  <a
                    v-if="merchant.pickupAddress.latitude !== null && merchant.pickupAddress.longitude !== null"
                    :href="`https://www.openstreetmap.org/?mlat=${merchant.pickupAddress.latitude}&mlon=${merchant.pickupAddress.longitude}#map=17/${merchant.pickupAddress.latitude}/${merchant.pickupAddress.longitude}`"
                    target="_blank"
                    rel="noreferrer"
                  >
                    {{ merchant.pickupAddress.latitude }}, {{ merchant.pickupAddress.longitude }}
                    <Icon name="bx-link-external" />
                  </a>
                  <template v-else>—</template>
                </KeyValueRow>
              </KeyValue>
              <p v-else class="text-muted mb-0">Ainda não definido.</p>
            </Card>
          </div>
          <div class="col-md-6">
            <Card title="Horário de funcionamento" class-name="h-100">
              <p v-if="merchant.openingHours.length === 0" class="text-muted mb-0">Sem horário definido.</p>
              <KeyValue
                v-else
                :items="
                  sortedHours.map((h) => [weekdayLabel(h.dayOfWeek), `${h.opensAt.slice(0, 5)} – ${h.closesAt.slice(0, 5)}`])
                "
              />
            </Card>
          </div>
        </div>
      </div>

      <div class="col-xl-4">
        <Card title="Comissão">
          <template v-if="isSuper" #actions>
            <button type="button" class="btn btn-sm btn-soft-primary" @click="commissionOpen = true">
              <Icon name="bx-edit" /> Alterar
            </button>
          </template>
          <h2 class="mb-1">{{ formatPercent(merchant.commissionRate, 2) }}</h2>
          <p class="text-muted fs-13 mb-0">
            Aplica-se a encomendas futuras; encomendas existentes mantêm a taxa calculada no checkout.
            {{ !isSuper ? ' Apenas super utilizadores podem alterar a comissão.' : '' }}
          </p>
        </Card>
        <Card title="Dados Bancários (IBAN)">
          <template #actions>
            <CopyButton v-if="merchant.iban" :value="normalizeIban(merchant.iban)" label="Copiar IBAN" />
            <Badge v-else tone="warning">IBAN não configurado</Badge>
          </template>
          <KeyValue>
            <KeyValueRow label="IBAN">
              <code v-if="merchant.iban">{{ formatIban(merchant.iban) }}</code>
              <template v-else>—</template>
            </KeyValueRow>
            <KeyValueRow label="Titular da conta" :value="merchant.ibanHolderName" />
            <KeyValueRow label="Banco" :value="merchant.bankName" />
          </KeyValue>
        </Card>
        <Card title="Responsável">
          <KeyValue
            :items="[
              ['Nome', fullName(merchant.ownerFirstName, merchant.ownerLastName)],
              ['Telefone', merchant.ownerPhoneNumber],
              ['Email', merchant.ownerEmail],
            ]"
          />
        </Card>
        <Card title="Atalhos">
          <div class="d-grid gap-2">
            <RouterLink class="btn btn-light text-start" :to="`/settlements?merchantId=${merchant.id}`">
              <Icon name="bx-wallet" class="me-1" /> Liquidações da loja
            </RouterLink>
            <RouterLink class="btn btn-light text-start" :to="`/reviews?merchantId=${merchant.id}`">
              <Icon name="bx-star" class="me-1" /> Avaliações dos produtos
            </RouterLink>
          </div>
        </Card>
        <p class="text-muted fs-12">
          Criada em {{ formatDateTime(merchant.createdAt) }} · actualizada em {{ formatDateTime(merchant.updatedAt) }} · v{{ merchant.version }}
        </p>
      </div>
    </div>

    <ConfirmModal
      :open="!!transition"
      :title="transition ? `${transition.label} loja` : ''"
      :message="transition?.message"
      :confirm-label="transition?.label"
      :tone="transition?.tone"
      :text-label="transition?.reasonLabel"
      :text-required="transition?.reasonRequired"
      :pending="statusMutation.isPending.value"
      :error="statusMutation.error.value"
      @close="transition = null"
      @confirm="(reason) => transition && statusMutation.mutate({ to: transition.to, reason })"
    />

    <CommissionModal v-if="isSuper" :open="commissionOpen" :merchant="merchant" @close="commissionOpen = false" />
    <MerchantEditModal
      v-if="editOpen"
      :key="`${merchant.id}:${merchant.version}`"
      :open="editOpen"
      :merchant="merchant"
      @close="editOpen = false"
      @reload="refetch()"
    />
  </template>
</template>
