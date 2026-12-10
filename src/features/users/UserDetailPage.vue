<script setup>
import { useQuery } from '@tanstack/vue-query'
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { ApiError } from '../../api/client'
import { usersApi } from '../../api/endpoints'
import { useAuth } from '../../auth/auth'
import {
  Badge,
  Card,
  ConfirmModal,
  CopyButton,
  Empty,
  ErrorAlert,
  Icon,
  KeyValue,
  KeyValueRow,
  Loading,
  PageTitle,
  StatTile,
  StatusBadge,
  Tabs,
} from '../../components/ui'
import { useApiMutation } from '../../components/ui/mutation'
import { formatDateTime, formatIban, formatMoney, formatPercent, fullName, shortId } from '../../lib/format'
import { roleLabel, vehicleLabel } from '../../lib/labels'
import UserOrdersTab from './UserOrdersTab.vue'
import UserOverviewTab from './UserOverviewTab.vue'
import UserReviewsTab from './UserReviewsTab.vue'

const route = useRoute()
const id = computed(() => String(route.params.id ?? ''))
const { user: currentUser } = useAuth()
const tab = ref('overview')
const ordersPage = ref(0)
const reviewsPage = ref(0)
const confirmToggle = ref(false)

const { data: userDetail, isLoading, error, refetch } = useQuery({
  queryKey: computed(() => ['users', 'detail', id.value]),
  queryFn: () => usersApi.get(id.value),
  retry: (count, err) => !(err instanceof ApiError && err.status === 404) && count < 2,
})

const statusMutation = useApiMutation((isActive) => usersApi.updateStatus(id.value, isActive), {
  invalidate: [['users']],
  success: (u) => (u.isActive ? 'Utilizador activado.' : 'Utilizador desactivado.'),
  onSuccess: () => {
    confirmToggle.value = false
  },
})

const displayName = computed(() =>
  userDetail.value ? fullName(userDetail.value.firstName, userDetail.value.lastName) : '—',
)
const isSelf = computed(() => currentUser.value?.id === userDetail.value?.id)
const is404 = computed(() => error.value instanceof ApiError && error.value.status === 404)
</script>

<template>
  <Loading v-if="isLoading" />
  <Card v-else-if="is404">
    <Empty icon="bx-user-x" title="Utilizador não encontrado">
      <RouterLink to="/users" class="btn btn-sm btn-primary mt-2">Voltar aos utilizadores</RouterLink>
    </Empty>
  </Card>
  <ErrorAlert v-else-if="error || !userDetail" :error="error" :on-retry="() => refetch()" />
  <template v-else>
    <PageTitle
      :title="displayName === '—' ? userDetail.phoneNumber : displayName"
      :crumbs="[
        { label: 'Painel', to: '/' },
        { label: 'Utilizadores', to: '/users' },
        { label: displayName === '—' ? shortId(userDetail.id) : displayName },
      ]"
    >
      <template #subtitle>
        <span class="d-inline-flex flex-wrap align-items-center gap-2">
          <StatusBadge kind="active" :value="userDetail.isActive" />
          <Badge v-for="r in userDetail.roles" :key="r" tone="secondary">{{ roleLabel(r) }}</Badge>
          <Badge v-if="userDetail.mustChangePassword" tone="warning">Alteração de senha obrigatória</Badge>
        </span>
      </template>
      <template #actions>
        <button
          type="button"
          :class="`btn ${userDetail.isActive ? 'btn-danger' : 'btn-success'}`"
          :disabled="isSelf"
          :title="isSelf ? 'Não pode alterar o estado da sua própria conta.' : undefined"
          @click="
            () => {
              statusMutation.reset()
              confirmToggle = true
            }
          "
        >
          <Icon :name="userDetail.isActive ? 'bx-block' : 'bx-check-circle'" class="me-1" />
          {{ userDetail.isActive ? 'Desactivar conta' : 'Activar conta' }}
        </button>
      </template>
    </PageTitle>

    <div class="row g-3 mb-3">
      <div class="col-6 col-md-3">
        <StatTile
          icon="bx-receipt"
          label="Encomendas"
          :value="userDetail.activity.totalOrders"
          tone="primary"
          :hint="`${userDetail.activity.paidOrders} pagas · ${userDetail.activity.completedOrders} concluídas`"
        />
      </div>
      <div class="col-6 col-md-3">
        <StatTile
          icon="bx-wallet"
          label="Total gasto"
          :value="formatMoney(userDetail.activity.totalSpent)"
          tone="success"
          :hint="userDetail.activity.lastOrderAt ? `Última: ${formatDateTime(userDetail.activity.lastOrderAt)}` : 'Sem encomendas'"
        />
      </div>
      <div class="col-6 col-md-3">
        <StatTile
          icon="bx-x-circle"
          label="Canceladas"
          :value="userDetail.activity.cancelledOrders"
          :tone="userDetail.activity.cancelledOrders > 0 ? 'danger' : 'secondary'"
          :hint="`${userDetail.activity.activeCartItemCount} artigo(s) no carrinho`"
        />
      </div>
      <div class="col-6 col-md-3">
        <StatTile
          icon="bx-star"
          label="Avaliações"
          :value="userDetail.activity.reviewCount"
          tone="info"
          :hint="`${userDetail.activity.wishlistCount} favoritos · ${userDetail.activity.followedStoresCount} lojas seguidas`"
        />
      </div>
    </div>

    <div class="row g-3 mb-3">
      <div class="col-xl-4">
        <Card title="Conta">
          <div class="d-flex align-items-center gap-3 mb-3">
            <img
              v-if="userDetail.imageUrl"
              :src="userDetail.imageUrl"
              alt=""
              class="avatar-md rounded-circle border object-fit-cover"
            />
            <div v-else class="avatar-md rounded-circle bg-primary bg-opacity-10 d-flex align-items-center justify-content-center">
              <span class="fw-bold text-primary">
                {{ (userDetail.firstName ?? userDetail.phoneNumber ?? '?').slice(0, 1).toUpperCase() }}
              </span>
            </div>
            <div class="min-w-0">
              <div class="fw-semibold text-dark">{{ displayName }}</div>
              <div class="d-flex align-items-center gap-2 mt-1">
                <code class="fs-12 text-muted">{{ shortId(userDetail.id) }}</code>
                <CopyButton :value="userDetail.id" label="UUID" />
              </div>
            </div>
          </div>
          <KeyValue>
            <KeyValueRow label="Telefone">
              <span class="d-inline-flex align-items-center gap-1">
                {{ userDetail.phoneNumber }}
                <Icon
                  :name="userDetail.phoneVerified ? 'bx-check-circle' : 'bx-x-circle'"
                  :class="userDetail.phoneVerified ? 'text-success' : 'text-muted'"
                />
              </span>
            </KeyValueRow>
            <KeyValueRow label="Email">
              <span v-if="userDetail.email" class="d-inline-flex align-items-center gap-1">
                {{ userDetail.email }}
                <Icon
                  :name="userDetail.emailVerified ? 'bx-check-circle' : 'bx-x-circle'"
                  :class="userDetail.emailVerified ? 'text-success' : 'text-muted'"
                />
              </span>
              <template v-else>—</template>
            </KeyValueRow>
            <KeyValueRow label="WhatsApp" :value="userDetail.whatsappNumber" />
            <KeyValueRow label="Último acesso" :value="formatDateTime(userDetail.lastLogin)" />
            <KeyValueRow label="Registado em" :value="formatDateTime(userDetail.createdAt)" />
            <KeyValueRow label="Actualizado em" :value="formatDateTime(userDetail.updatedAt)" />
          </KeyValue>
        </Card>

        <Card v-if="userDetail.merchantProfile" title="Perfil de Comerciante">
          <template #actions>
            <RouterLink :to="`/merchants/${userDetail.merchantProfile.merchantProfileId}`" class="btn btn-sm btn-soft-primary">
              Abrir loja
            </RouterLink>
          </template>
          <KeyValue>
            <KeyValueRow label="Loja" :value="userDetail.merchantProfile.storeName" />
            <KeyValueRow label="Slug" :value="userDetail.merchantProfile.slug" />
            <KeyValueRow label="Estado">
              <StatusBadge kind="merchant" :value="userDetail.merchantProfile.status" />
            </KeyValueRow>
            <KeyValueRow label="Comissão" :value="formatPercent(userDetail.merchantProfile.commissionRate, 2)" />
            <KeyValueRow label="IBAN">
              <code v-if="userDetail.merchantProfile.iban">{{ formatIban(userDetail.merchantProfile.iban) }}</code>
              <template v-else>Não configurado</template>
            </KeyValueRow>
          </KeyValue>
        </Card>

        <Card v-if="userDetail.courierProfile" title="Perfil de Estafeta">
          <template #actions>
            <RouterLink :to="`/couriers/${userDetail.courierProfile.courierProfileId}`" class="btn btn-sm btn-soft-primary">
              Abrir estafeta
            </RouterLink>
          </template>
          <KeyValue>
            <KeyValueRow label="Veículo" :value="vehicleLabel(userDetail.courierProfile.vehicleType)" />
            <KeyValueRow label="Matrícula" :value="userDetail.courierProfile.vehiclePlate" />
            <KeyValueRow label="Estado">
              <StatusBadge kind="courier" :value="userDetail.courierProfile.status" />
            </KeyValueRow>
            <KeyValueRow label="Disponibilidade">
              <StatusBadge kind="availability" :value="userDetail.courierProfile.availability" />
            </KeyValueRow>
          </KeyValue>
        </Card>
      </div>

      <div class="col-xl-8">
        <div class="card">
          <div class="card-header pb-0 border-bottom-0">
            <Tabs
              :value="tab"
              :options="[
                { value: 'overview', label: 'Resumo / Moradas & Dispositivos' },
                { value: 'orders', label: 'Encomendas', count: userDetail.activity.totalOrders },
                { value: 'reviews', label: 'Avaliações', count: userDetail.activity.reviewCount },
              ]"
              @change="tab = $event"
            />
          </div>
          <div class="card-body">
            <UserOverviewTab v-if="tab === 'overview'" :user="userDetail" />
            <UserOrdersTab
              v-else-if="tab === 'orders'"
              :user-id="userDetail.id"
              :page="ordersPage"
              @page-change="ordersPage = $event"
            />
            <UserReviewsTab
              v-else-if="tab === 'reviews'"
              :user-id="userDetail.id"
              :page="reviewsPage"
              @page-change="reviewsPage = $event"
            />
          </div>
        </div>
      </div>
    </div>

    <ConfirmModal
      :open="confirmToggle"
      :title="userDetail.isActive ? 'Desactivar utilizador' : 'Activar utilizador'"
      :tone="userDetail.isActive ? 'danger' : 'success'"
      :confirm-label="userDetail.isActive ? 'Desactivar' : 'Activar'"
      :message="
        userDetail.isActive
          ? `A conta de ${displayName === '—' ? userDetail.phoneNumber : displayName} deixará de poder iniciar sessão.`
          : `A conta de ${displayName === '—' ? userDetail.phoneNumber : displayName} voltará a poder iniciar sessão.`
      "
      :pending="statusMutation.isPending.value"
      :error="statusMutation.error.value"
      @close="confirmToggle = false"
      @confirm="() => statusMutation.mutate(!userDetail.isActive)"
    />
  </template>
</template>
