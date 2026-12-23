<script setup>
import { computed, ref } from 'vue'
import { ApiError } from '../../api/client'
import { inAppMessagesApi } from '../../api/endpoints'
import { ConflictBanner, ErrorAlert, Field, Modal } from '../../components/ui'
import { inputCls } from '../../components/ui/helpers'
import { useApiMutation } from '../../components/ui/mutation'
import { instantToLocalInput, localInputToInstant } from '../../lib/format'
import AudienceSelector from './AudienceSelector.vue'
import DeepLinkField from './DeepLinkField.vue'
import MessageImageField from './MessageImageField.vue'
import PreviewImage from './PreviewImage.vue'
import { cleanTargetFilter } from './audienceHelpers'

const IN_APP_AUDIENCES = ['ALL_USERS', 'ALL_BUYERS', 'ALL_MERCHANTS', 'ALL_COURIERS', 'SPECIFIC_USERS', 'SEGMENT']
const TRIGGER_PRESETS = ['APP_OPEN', 'HOME_VIEW', 'CHECKOUT_START']

const props = defineProps({
  initial: { type: Object, default: null },
})

const emit = defineEmits(['close', 'reload'])

const isEdit = computed(() => props.initial !== null)
const title = ref(props.initial?.title ?? '')
const body = ref(props.initial?.body ?? '')
const imageUrl = ref(props.initial?.imageUrl ?? '')
const layoutType = ref(props.initial?.layoutType ?? 'MODAL')
const primaryActionLabel = ref(props.initial?.primaryActionLabel ?? '')
const primaryDeepLink = ref(props.initial?.primaryDeepLink ?? '')
const secondaryActionLabel = ref(props.initial?.secondaryActionLabel ?? '')
const targetApp = ref(props.initial?.targetApp ?? 'STORE_APP')
const targetAudience = ref(props.initial?.targetAudience ?? 'ALL_USERS')
const targetFilter = ref(props.initial?.targetFilter ?? {})
const triggerEvent = ref(props.initial?.triggerEvent ?? 'APP_OPEN')
const fiamTriggerEvent = ref(props.initial?.fiamTriggerEvent ?? '')
const priority = ref(String(props.initial?.priority ?? 0))
const maxImpressionsPerUser = ref(String(props.initial?.maxImpressionsPerUser ?? 1))
const startsAt = ref(instantToLocalInput(props.initial?.startsAt))
const endsAt = ref(instantToLocalInput(props.initial?.endsAt))
const touched = ref(false)
const linkIncomplete = ref(false)

const createMutation = useApiMutation(inAppMessagesApi.create, {
  invalidate: [['in-app-messages']],
  success: 'Mensagem In-App criada como rascunho.',
  onSuccess: () => emit('close'),
})

const updateMutation = useApiMutation((payload) => inAppMessagesApi.update(props.initial.id, payload), {
  invalidate: [['in-app-messages']],
  refreshOnConflict: false,
  success: 'Mensagem In-App actualizada.',
  onSuccess: () => emit('close'),
})

const activePending = computed(() =>
  isEdit.value ? updateMutation.isPending.value : createMutation.isPending.value,
)
const activeError = computed(() => (isEdit.value ? updateMutation.error.value : createMutation.error.value))

const maxImpNum = computed(() => Number(maxImpressionsPerUser.value))
const prioNum = computed(() => Number(priority.value))
const startsIso = computed(() => localInputToInstant(startsAt.value))
const endsIso = computed(() => localInputToInstant(endsAt.value))

const localErrors = computed(() => ({
  deepLink: linkIncomplete.value ? 'Escolha o destino ou “Nenhum”.' : undefined,
  title: !title.value.trim() ? 'Obrigatório.' : title.value.trim().length > 150 ? 'Máximo 150 caracteres.' : undefined,
  body: !body.value.trim() ? 'Obrigatório.' : body.value.trim().length > 1000 ? 'Máximo 1000 caracteres.' : undefined,
  maxImpressionsPerUser: !Number.isInteger(maxImpNum.value) || maxImpNum.value < 1 ? 'Inteiro >= 1.' : undefined,
  priority: !Number.isInteger(prioNum.value) ? 'Deve ser um inteiro.' : undefined,
  endsAt:
    startsIso.value && endsIso.value && endsIso.value <= startsIso.value
      ? 'Deve ser posterior ao início.'
      : undefined,
  targetFilter:
    targetAudience.value === 'SPECIFIC_USERS' &&
    (!targetFilter.value.userIds || targetFilter.value.userIds.length === 0)
      ? 'Seleccione pelo menos um utilizador.'
      : undefined,
}))

const server = computed(() => (activeError.value instanceof ApiError ? activeError.value.fieldErrors : {}))
function err(k) {
  return server.value[k] ?? (touched.value ? localErrors.value[k] : undefined)
}

const isPresetTrigger = computed(() => TRIGGER_PRESETS.includes(triggerEvent.value))

function handleSave() {
  touched.value = true
  if (Object.values(localErrors.value).some(Boolean)) return

  const req = {
    title: title.value.trim(),
    body: body.value.trim(),
    imageUrl: imageUrl.value.trim() || undefined,
    layoutType: layoutType.value,
    primaryActionLabel: primaryActionLabel.value.trim() || undefined,
    primaryDeepLink: primaryDeepLink.value.trim() || undefined,
    secondaryActionLabel: secondaryActionLabel.value.trim() || undefined,
    fiamTriggerEvent: fiamTriggerEvent.value.trim() || undefined,
    targetApp: targetApp.value,
    targetAudience: targetAudience.value,
    targetFilter: cleanTargetFilter(targetAudience.value, targetFilter.value),
    triggerEvent: triggerEvent.value.trim() || 'APP_OPEN',
    priority: prioNum.value,
    maxImpressionsPerUser: maxImpNum.value,
    startsAt: startsIso.value ?? undefined,
    endsAt: endsIso.value ?? undefined,
  }

  if (isEdit.value && props.initial) {
    updateMutation.mutate({ ...req, version: props.initial.version })
  } else {
    createMutation.mutate(req)
  }
}

function onReload() {
  updateMutation.reset()
  if (props.initial) emit('reload', props.initial.id)
}
</script>

<template>
  <Modal
    open
    size="xl"
    :title="isEdit ? `Editar mensagem In-App — ${initial.title}` : 'Nova mensagem In-App'"
    :on-submit="handleSave"
    @close="$emit('close')"
  >
    <ConflictBanner v-if="isEdit && initial" :error="activeError" :on-reload="onReload" />
    <ErrorAlert
      v-if="
        activeError !== null &&
        activeError !== undefined &&
        !(activeError instanceof ApiError && activeError.code === 'CONCURRENT_MODIFICATION') &&
        Object.keys(server).length === 0
      "
      :error="activeError"
    />

    <div class="row g-4">
      <div class="col-lg-7">
        <div class="row">
          <div class="col-md-8">
            <Field label="Título" required :error="err('title')">
              <input v-model="title" :class="inputCls(err('title'))" maxlength="150" autofocus />
            </Field>
          </div>
          <div class="col-md-4">
            <Field label="Layout" required>
              <select v-model="layoutType" class="form-select">
                <option value="MODAL">Modal</option>
                <option value="BANNER">Banner</option>
                <option value="CARD">Cartão</option>
                <option value="FULL_SCREEN">Ecrã inteiro</option>
              </select>
            </Field>
          </div>
        </div>

        <Field label="Corpo da mensagem" required :error="err('body')">
          <textarea v-model="body" :class="inputCls(err('body'))" rows="3" maxlength="1000" />
        </Field>

        <div class="row">
          <div class="col-md-6">
            <Field label="Botão principal (opcional)">
              <input v-model="primaryActionLabel" class="form-control" maxlength="60" placeholder="Ver oferta" />
            </Field>
          </div>
          <div class="col-md-6">
            <Field label="Botão secundário (opcional)">
              <input v-model="secondaryActionLabel" class="form-control" maxlength="60" placeholder="Agora não" />
            </Field>
          </div>
        </div>

        <DeepLinkField
          v-model="primaryDeepLink"
          label="O botão principal abre (opcional)"
          :error="err('deepLink')"
          :store-app="targetApp === 'STORE_APP'"
          @incomplete="linkIncomplete = $event"
        />

        <MessageImageField v-model="imageUrl" :deep-link="primaryDeepLink" :store-app="targetApp === 'STORE_APP'" />

        <div class="row">
          <div class="col-md-4">
            <Field label="App alvo" required>
              <select v-model="targetApp" class="form-select">
                <option value="STORE_APP">Store App</option>
                <option value="DELIVERY_APP">Delivery App</option>
              </select>
            </Field>
          </div>
          <div class="col-md-4">
            <Field label="Gatilho (triggerEvent)">
              <select
                class="form-select mb-1"
                :value="isPresetTrigger ? triggerEvent : '__CUSTOM__'"
                @change="triggerEvent = $event.target.value === '__CUSTOM__' ? '' : $event.target.value"
              >
                <option value="APP_OPEN">APP_OPEN</option>
                <option value="HOME_VIEW">HOME_VIEW</option>
                <option value="CHECKOUT_START">CHECKOUT_START</option>
                <option value="__CUSTOM__">Personalizado…</option>
              </select>
              <input
                v-if="!isPresetTrigger"
                v-model="triggerEvent"
                class="form-control form-control-sm"
                placeholder="EVENTO_CUSTOM"
              />
            </Field>
          </div>
          <div class="col-md-4">
            <Field label="Evento FIAM (opcional)">
              <input v-model="fiamTriggerEvent" class="form-control" maxlength="100" placeholder="fiam_event" />
            </Field>
          </div>
        </div>

        <AudienceSelector
          :audiences="IN_APP_AUDIENCES"
          :audience="targetAudience"
          :filter="targetFilter"
          :error="err('targetFilter')"
          @audience-change="
            (a) => {
              targetAudience = a
              targetFilter = {}
            }
          "
          @filter-change="targetFilter = $event"
        />

        <div class="row">
          <div class="col-md-3">
            <Field label="Prioridade" :error="err('priority')">
              <input v-model="priority" type="number" :class="inputCls(err('priority'))" />
            </Field>
          </div>
          <div class="col-md-3">
            <Field label="Máx. impressões / util." :error="err('maxImpressionsPerUser')">
              <input
                v-model="maxImpressionsPerUser"
                type="number"
                min="1"
                :class="inputCls(err('maxImpressionsPerUser'))"
              />
            </Field>
          </div>
          <div class="col-md-3">
            <Field label="Início (Luanda)">
              <input v-model="startsAt" type="datetime-local" class="form-control" />
            </Field>
          </div>
          <div class="col-md-3">
            <Field label="Fim (Luanda)" :error="err('endsAt')">
              <input v-model="endsAt" type="datetime-local" :class="inputCls(err('endsAt'))" />
            </Field>
          </div>
        </div>
      </div>

      <div class="col-lg-5">
        <div class="text-uppercase text-muted fs-12 fw-semibold mb-2 text-center">Pré-visualização no telemóvel</div>
        <div class="inapp-phone-frame">
          <div class="inapp-phone-bg">
            <div class="inapp-skel-bar w-50 mb-3" />
            <div class="inapp-skel-box mb-2" />
            <div class="inapp-skel-bar w-75 mb-2" />
            <div class="inapp-skel-bar w-100" />
          </div>
          <div :class="`inapp-overlay layout-${layoutType}`">
            <div class="inapp-surface">
              <PreviewImage v-if="imageUrl.trim()" :src="imageUrl.trim()" class="inapp-img" />
              <div class="inapp-content">
                <div class="fw-bold fs-14 mb-1">{{ title.trim() || 'Título da mensagem' }}</div>
                <div class="fs-12 text-muted mb-2">
                  {{ body.trim() || 'Conteúdo apresentado ao utilizador dentro da app.' }}
                </div>
                <div class="d-flex gap-2 flex-wrap">
                  <span v-if="primaryActionLabel.trim()" class="btn btn-xs btn-primary py-1 px-2 fs-11">
                    {{ primaryActionLabel.trim() }}
                  </span>
                  <span v-if="secondaryActionLabel.trim()" class="btn btn-xs btn-light border py-1 px-2 fs-11">
                    {{ secondaryActionLabel.trim() }}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <template #footer>
      <button type="button" class="btn btn-light" :disabled="activePending" @click="$emit('close')">Cancelar</button>
      <button type="submit" class="btn btn-primary" :disabled="activePending">
        <span v-if="activePending" class="spinner-border spinner-border-sm me-1" />
        {{ isEdit ? 'Guardar alterações' : 'Criar rascunho' }}
      </button>
    </template>
  </Modal>
</template>
