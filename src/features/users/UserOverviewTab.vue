<script setup>
import { Badge, Icon, KeyValue } from '../../components/ui'
import { formatDateTime } from '../../lib/format'
import { appLabel } from '../../lib/labels'

defineProps({
  user: { type: Object, required: true },
})
</script>

<template>
  <div class="d-flex flex-column gap-4">
    <div>
      <h6 class="fw-semibold mb-2">Moradas guardadas ({{ user.addresses.length }})</h6>
      <p v-if="user.addresses.length === 0" class="text-muted fs-13 mb-0">Nenhuma morada guardada.</p>
      <div v-else class="row g-2">
        <div v-for="a in user.addresses" :key="a.userAddressId" class="col-md-6">
          <div class="border rounded p-3 h-100">
            <div class="d-flex align-items-center justify-content-between gap-2 mb-1">
              <strong>{{ a.label || a.neighborhood }}</strong>
              <Badge v-if="a.isDefault" tone="primary">Padrão</Badge>
            </div>
            <div class="fs-13">{{ a.recipientName }} · {{ a.recipientPhone }}</div>
            <div class="text-muted fs-12 mt-1">
              {{ [a.street, a.building, a.neighborhood, a.municipality, a.province].filter(Boolean).join(', ') }}
            </div>
            <div v-if="a.reference" class="text-muted fs-12">Ref.: {{ a.reference }}</div>
            <div class="mt-2 fs-12">
              <a
                :href="`https://www.openstreetmap.org/?mlat=${a.latitude}&mlon=${a.longitude}#map=17/${a.latitude}/${a.longitude}`"
                target="_blank"
                rel="noreferrer"
              >
                {{ a.latitude.toFixed(5) }}, {{ a.longitude.toFixed(5) }} <Icon name="bx-link-external" />
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>

    <div>
      <h6 class="fw-semibold mb-2">Dispositivos registados ({{ user.devices.length }})</h6>
      <p v-if="user.devices.length === 0" class="text-muted fs-13 mb-0">Nenhum dispositivo registado.</p>
      <div v-else class="table-responsive border rounded">
        <table class="table table-sm align-middle mb-0">
          <thead class="bg-light-subtle">
            <tr>
              <th>Aplicação</th>
              <th>Plataforma</th>
              <th>Versão</th>
              <th>Fuso horário</th>
              <th>Última actividade</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="d in user.devices" :key="d.id">
              <td class="fw-medium">{{ appLabel(d.app) }}</td>
              <td>{{ d.platform }}</td>
              <td>{{ d.appVersion ?? '—' }}</td>
              <td>{{ d.timezone }}</td>
              <td class="text-nowrap fs-13">{{ formatDateTime(d.lastSeenAt) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <div class="row g-3">
      <div class="col-md-6">
        <h6 class="fw-semibold mb-2">Interesses ({{ user.interests.length }})</h6>
        <p v-if="user.interests.length === 0" class="text-muted fs-13 mb-0">Sem categorias de interesse registadas.</p>
        <div v-else class="d-flex flex-wrap gap-1">
          <Badge v-for="i in user.interests" :key="i.categoryId" tone="primary">
            {{ i.categoryName }}
          </Badge>
        </div>
      </div>
      <div class="col-md-6">
        <h6 class="fw-semibold mb-2">Preferências de notificação</h6>
        <KeyValue
          v-if="user.notificationPreferences"
          :items="[
            ['Push de marketing', user.notificationPreferences.marketingPush ? 'Sim' : 'Não'],
            ['Baixas de preço', user.notificationPreferences.priceDropPush ? 'Sim' : 'Não'],
            ['Lembrete de carrinho', user.notificationPreferences.cartReminderPush ? 'Sim' : 'Não'],
            ['Pedido de avaliação', user.notificationPreferences.reviewPromptPush ? 'Sim' : 'Não'],
            [
              'Horas de silêncio',
              `${user.notificationPreferences.quietHoursStart} – ${user.notificationPreferences.quietHoursEnd}`,
            ],
          ]"
        />
        <p v-else class="text-muted fs-13 mb-0">Sem preferências registadas.</p>
      </div>
    </div>
  </div>
</template>
