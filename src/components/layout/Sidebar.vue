<script setup>
import { useQuery } from '@tanstack/vue-query'
import { computed } from 'vue'
import { merchantsApi, refundsApi } from '../../api/endpoints'
import { Icon } from '../ui'

const { data: pendingMerchants } = useQuery({
  queryKey: ['merchants', 'list', { status: 'PENDING', size: 1 }],
  queryFn: () => merchantsApi.list({ status: 'PENDING', size: 1 }),
  staleTime: 60_000,
})

const { data: manualRefunds } = useQuery({
  queryKey: ['refunds', 'list', { status: 'MANUAL_REQUIRED', size: 1 }],
  queryFn: () => refundsApi.list({ status: 'MANUAL_REQUIRED', size: 1 }),
  staleTime: 60_000,
})

const groups = computed(() => {
  const merchantsBadge = pendingMerchants.value?.totalItems ?? 0
  const refundsBadge = manualRefunds.value?.totalItems ?? 0
  return [
    {
      title: 'Geral',
      items: [
        { to: '/', label: 'Painel', icon: 'bx-grid-alt', end: true },
        { to: '/analytics', label: 'Análises', icon: 'bx-line-chart' },
      ],
    },
    {
      title: 'Operações',
      items: [
        { to: '/deliveries', label: 'Entregas', icon: 'bxs-truck' },
        { to: '/orders', label: 'Encomendas', icon: 'bx-receipt' },
        { to: '/refunds', label: 'Reembolsos', icon: 'bx-undo', badge: refundsBadge },
      ],
    },
    {
      title: 'Contas',
      items: [
        { to: '/merchants', label: 'Lojas', icon: 'bx-store', badge: merchantsBadge },
        { to: '/couriers', label: 'Estafetas', icon: 'bx-cycling' },
        { to: '/users', label: 'Utilizadores', icon: 'bx-user' },
        { to: '/buyers', label: 'Clientes', icon: 'bx-group' },
      ],
    },
    {
      title: 'Catálogo',
      items: [
        { to: '/catalog/categories', label: 'Categorias', icon: 'bx-category' },
        { to: '/catalog/attributes', label: 'Atributos', icon: 'bx-palette' },
      ],
    },
    {
      title: 'Marketing',
      items: [
        { to: '/campaigns', label: 'Campanhas', icon: 'bx-layout' },
        { to: '/coupons', label: 'Cupões', icon: 'bx-purchase-tag' },
        { to: '/reviews', label: 'Avaliações', icon: 'bx-star' },
      ],
    },
    {
      title: 'Comunicação',
      items: [
        { to: '/engagement/push', label: 'Push FCM', icon: 'bx-bell' },
        { to: '/engagement/in-app', label: 'Mensagens In-App', icon: 'bx-message-square-detail' },
      ],
    },
    {
      title: 'Finanças',
      items: [{ to: '/settlements', label: 'Liquidações', icon: 'bx-wallet' }],
    },
    {
      title: 'Configuração',
      items: [
        { to: '/delivery-settings', label: 'Preços de entrega', icon: 'bx-calculator' },
        { to: '/settings', label: 'Configurações', icon: 'bx-cog' },
      ],
    },
  ]
})
</script>

<template>
  <div class="main-nav">
    <div class="logo-box">
      <RouterLink to="/" class="brand" aria-label="Loja das Coisas — painel">
        <!-- <span class="brand-mark">LdC</span> -->
        <img src="/images/logo.svg" alt="Loja das Coisas" class="brand-logo"/>
        <span class="brand-name">Loja das Coisas</span>
        
      </RouterLink>
    </div>
    <div class="scrollbar sidebar-scroll">
      <ul id="navbar-nav" class="navbar-nav">
        <template v-for="g in groups" :key="g.title">
          <li class="menu-title">{{ g.title }}</li>
          <li v-for="item in g.items" :key="item.to" class="nav-item">
            <RouterLink
              :to="item.to"
              class="nav-link"
              :exact-active-class="item.end ? 'active' : undefined"
              :active-class="item.end ? undefined : 'active'"
            >
              <span class="nav-icon">
                <Icon :name="item.icon" />
              </span>
              <span class="nav-text">{{ item.label }}</span>
              <span v-if="item.badge" class="badge bg-danger rounded-pill ms-auto nav-badge">{{ item.badge }}</span>
            </RouterLink>
          </li>
        </template>
      </ul>
    </div>
  </div>
</template>
