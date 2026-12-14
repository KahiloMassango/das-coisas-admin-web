<script setup>
import { useQuery, useQueryClient } from '@tanstack/vue-query'
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { notificationsApi } from '../../api/endpoints'
import { formatDateTime } from '../../lib/format'
import { alertKindLabel } from '../../lib/labels'
import { usePushNotifications } from '../../lib/firebaseNotifications'
import { Icon, Spinner } from '../ui'
import { useDropdown } from './useDropdown'

const KIND_ICON = {
  UNCLAIMED_DELIVERY: ['bx-time', 'warning'],
  CODE_LOCKED: ['bx-lock', 'danger'],
  DELIVERY_FAILED: ['bx-error', 'danger'],
  REFUND_MANUAL_REQUIRED: ['bx-undo', 'warning'],
  REFUND_FAILED: ['bx-error-circle', 'danger'],
}

const notificationsKey = ['notifications']

const { open: ddOpen, setOpen: setDdOpen, toggle: toggleDd, elRef: ddRef } = useDropdown()
const router = useRouter()
const qc = useQueryClient()
const {
  permission: pushPermission,
  status: pushStatus,
  isConfigured: pushConfigured,
  isSupported: pushSupported,
  enablePushNotifications,
} = usePushNotifications()

const { data, isLoading } = useQuery({
  queryKey: notificationsKey,
  queryFn: () => notificationsApi.list(undefined, 30),
  refetchInterval: 60_000,
})

const items = computed(() => data.value?.items ?? [])
const unread = computed(() => items.value.filter((n) => !n.readAt).length)

async function openNotification(n) {
  setDdOpen(false)
  if (!n.readAt) {
    try {
      await notificationsApi.markRead(n.id)
    } finally {
      void qc.invalidateQueries({ queryKey: notificationsKey })
    }
  }
  if (n.deepLink && n.deepLink.startsWith('/')) router.push(n.deepLink)
}

async function markAll() {
  await notificationsApi.markAllRead()
  void qc.invalidateQueries({ queryKey: notificationsKey })
}

function kindMeta(n) {
  const kind = typeof n.data?.kind === 'string' ? n.data.kind : ''
  const [icon, tone] = KIND_ICON[kind] ?? ['bx-bell', 'primary']
  return { kind, icon, tone }
}
</script>

<template>
  <div ref="ddRef" class="dropdown topbar-item">
    <button
      type="button"
      class="topbar-button position-relative"
      :aria-expanded="ddOpen"
      aria-label="Alertas"
      @click="toggleDd()"
    >
      <Icon name="bx-bell" class="fs-24 align-middle" />
      <span v-if="unread > 0" class="position-absolute topbar-badge fs-10 translate-middle badge bg-danger rounded-pill">
        {{ unread > 9 ? '9+' : unread }}
      </span>
    </button>
    <div
      :class="`dropdown-menu py-0 dropdown-lg dropdown-menu-end${ddOpen ? ' show' : ''}`"
      style="right: 0; top: 100%"
    >
      <div class="p-3 border-bottom border-dashed d-flex align-items-center justify-content-between">
        <h6 class="m-0 fs-16 fw-semibold">Alertas</h6>
        <button
          v-if="unread > 0"
          type="button"
          class="btn btn-link btn-sm p-0 text-dark text-decoration-underline"
          @click="markAll()"
        >
          Marcar todos como lidos
        </button>
      </div>
      <div
        v-if="pushConfigured && pushSupported"
        class="px-3 py-2 border-bottom bg-light-subtle d-flex align-items-center justify-content-between gap-2 fs-12"
      >
        <template v-if="pushPermission === 'default'">
          <span class="text-muted">Receber alertas em tempo real</span>
          <button
            type="button"
            class="btn btn-sm btn-soft-primary d-inline-flex align-items-center gap-1"
            :disabled="pushStatus === 'registering'"
            @click="enablePushNotifications()"
          >
            <Spinner v-if="pushStatus === 'registering'" small />
            <Icon v-else name="bx-bell-plus" class="fs-14" />
            <span>Ativar notificações push</span>
          </button>
        </template>
        <template v-else-if="pushPermission === 'granted' && pushStatus === 'registered'">
          <span class="text-muted d-inline-flex align-items-center gap-1">
            <Icon name="bx-check-circle" class="fs-15 text-success" />
            <span>Notificações push ativas</span>
          </span>
        </template>
        <template v-else-if="pushPermission === 'granted' && pushStatus === 'error'">
          <span class="text-danger">Falha ao ativar push</span>
          <button
            type="button"
            class="btn btn-sm btn-soft-danger"
            @click="enablePushNotifications()"
          >
            Tentar ativar push
          </button>
        </template>
        <template v-else-if="pushPermission === 'granted'">
          <span class="text-muted d-inline-flex align-items-center gap-1">
            <Spinner v-if="pushStatus === 'registering'" small />
            <span>A sincronizar notificações push…</span>
          </span>
        </template>
        <template v-else-if="pushPermission === 'denied'">
          <span class="text-muted">Notificações bloqueadas no navegador.</span>
        </template>
      </div>
      <div class="alerts-scroll">
        <div v-if="isLoading" class="p-3 text-center">
          <Spinner small />
        </div>
        <div v-else-if="items.length === 0" class="p-3 text-center text-muted">Sem alertas.</div>
        <button
          v-for="n in items"
          :key="n.id"
          type="button"
          :class="`dropdown-item py-3 border-bottom text-wrap d-flex gap-2${n.readAt ? '' : ' bg-light-subtle'}`"
          @click="openNotification(n)"
        >
          <span
            :class="`avatar-sm flex-shrink-0 rounded-circle bg-${kindMeta(n).tone} bg-opacity-10 d-flex align-items-center justify-content-center`"
          >
            <Icon :name="kindMeta(n).icon" :class="`fs-20 text-${kindMeta(n).tone}`" />
          </span>
          <span class="flex-grow-1 text-start">
            <span class="d-block fw-medium">
              {{ n.title || alertKindLabel(kindMeta(n).kind) }}
              <span v-if="!n.readAt" class="badge bg-primary ms-1 fs-10">novo</span>
            </span>
            <span class="d-block text-muted fs-13">{{ n.body }}</span>
            <span class="d-block text-muted fs-12 mt-1">{{ formatDateTime(n.createdAt) }}</span>
          </span>
        </button>
      </div>
    </div>
  </div>
</template>
