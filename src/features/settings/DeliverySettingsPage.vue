<script setup>
import { useQuery } from '@tanstack/vue-query'
import { deliverySettingsApi } from '../../api/endpoints'
import { ErrorAlert, Loading } from '../../components/ui'
import DeliverySettingsView from './DeliverySettingsView.vue'

const { data, isLoading, error, refetch } = useQuery({
  queryKey: ['delivery-settings'],
  queryFn: deliverySettingsApi.get,
})
</script>

<template>
  <Loading v-if="isLoading" />
  <ErrorAlert v-else-if="error || !data" :error="error" :on-retry="() => refetch()" />
  <!-- Keyed by version: after a save (or a conflict refetch) the form starts again from the server values. -->
  <DeliverySettingsView v-else :key="data.version" :settings="data" />
</template>
