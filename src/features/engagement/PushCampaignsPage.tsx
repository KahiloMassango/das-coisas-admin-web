import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { ApiError } from '../../api/client'
import { pushCampaignsApi } from '../../api/endpoints'
import type {
  AdminNotificationAudience,
  AdminNotificationCampaign,
  AdminNotificationCampaignStatus,
  CreateAdminNotificationCampaignRequest,
  EstimateAudienceResponse,
  NotificationCategory,
  NotificationTargetFilter,
} from '../../api/types'
import { ConfirmModal, Modal } from '../../components/ui/Modal'
import {
  Badge,
  Card,
  Empty,
  ErrorAlert,
  Field,
  Icon,
  KeyValue,
  Loading,
  PageTitle,
  Pagination,
  Spinner,
  StatusBadge,
  Tabs,
} from '../../components/ui/basics'
import { inputCls } from '../../components/ui/helpers'
import { useApiMutation } from '../../components/ui/mutation'
import { formatDateTime, localInputToInstant } from '../../lib/format'
import { useDebounced, useUrlFilters } from '../../lib/hooks'
import { audienceLabel, notificationCategoryLabel } from '../../lib/labels'
import { AudienceSelector, DeepLinkField, cleanTargetFilter } from './AudienceSelector'

const FILTER_KEYS = ['status'] as const
const PUSH_AUDIENCES: AdminNotificationAudience[] = [
  'ALL_BUYERS',
  'ALL_MERCHANTS',
  'ALL_COURIERS',
  'SPECIFIC_USERS',
  'SEGMENT',
]

type SendMode = 'draft' | 'now' | 'schedule'

interface DataPair {
  id: number
  key: string
  value: string
}

let pairSeq = 0

function readEstimate(res: EstimateAudienceResponse | undefined) {
  if (!res) return null
  const eligible = res.eligibleUsers ?? res.targetedUsers ?? res.estimatedUsers ?? 0
  const active = res.usersWithActiveDevices ?? res.activeDevices ?? res.estimatedDevices ?? 0
  return { eligible, active }
}

export function PushCampaignsPage() {
  const qc = useQueryClient()
  const { values, set, page } = useUrlFilters(FILTER_KEYS)
  const status = (values.status || '') as AdminNotificationCampaignStatus | ''

  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [imageUrl, setImageUrl] = useState('')
  const [deepLink, setDeepLink] = useState('')
  const [fiamTriggerEvent, setFiamTriggerEvent] = useState('')
  const [dataPairs, setDataPairs] = useState<DataPair[]>([])
  const [category, setCategory] = useState<NotificationCategory>('MARKETING')
  const [audience, setAudience] = useState<AdminNotificationAudience>('ALL_BUYERS')
  const [filter, setFilter] = useState<NotificationTargetFilter>({})
  const [respectQuietHours, setRespectQuietHours] = useState(true)
  const [respectMarketingCap, setRespectMarketingCap] = useState(true)
  const [saveToInbox, setSaveToInbox] = useState(true)
  const [sendMode, setSendMode] = useState<SendMode>('draft')
  const [scheduledAt, setScheduledAt] = useState('')
  const [touched, setTouched] = useState(false)

  const [confirmAction, setConfirmAction] = useState<{ type: 'send' | 'cancel'; campaign: AdminNotificationCampaign } | null>(null)
  const [detailCampaign, setDetailCampaign] = useState<AdminNotificationCampaign | null>(null)

  const listFilters = { status: status || undefined, page, size: 20 }
  const history = useQuery({
    queryKey: ['push-campaigns', 'list', listFilters],
    queryFn: () => pushCampaignsApi.list(listFilters),
    placeholderData: keepPreviousData,
  })

  const estimatePayload = useDebounced(
    {
      targetAudience: audience,
      targetFilter: cleanTargetFilter(audience, filter),
      category,
      respectQuietHours,
      respectMarketingCap,
    },
    400,
  )

  const estimateQuery = useQuery({
    queryKey: ['push-campaigns', 'estimate', estimatePayload],
    queryFn: () => pushCampaignsApi.estimateAudience(estimatePayload),
    retry: false,
  })

  const createMutation = useApiMutation(
    ({ req, sendNow }: { req: CreateAdminNotificationCampaignRequest; sendNow: boolean }) =>
      sendNow ? pushCampaignsApi.createAndSend(req) : pushCampaignsApi.create({ ...req, sendImmediately: false }),
    {
      invalidate: [['push-campaigns']],
      success: (c, { sendNow }) =>
        sendNow || c?.status === 'SENT' || c?.status === 'SENDING'
          ? 'Campanha push colocada em envio.'
          : c?.status === 'SCHEDULED'
            ? `Campanha agendada para ${formatDateTime(c.scheduledAt)}.`
            : 'Rascunho de campanha guardado.',
      onSuccess: () => {
        setTitle('')
        setBody('')
        setImageUrl('')
        setDeepLink('')
        setFiamTriggerEvent('')
        setDataPairs([])
        setScheduledAt('')
        setSendMode('draft')
        setTouched(false)
      },
      onError: (_err, { sendNow }) => {
        if (sendNow) void qc.invalidateQueries({ queryKey: ['push-campaigns'] })
      },
    },
  )

  const sendMutation = useApiMutation((id: string) => pushCampaignsApi.send(id), {
    invalidate: [['push-campaigns']],
    success: 'Envio da campanha iniciado.',
    onSuccess: () => setConfirmAction(null),
  })

  const cancelMutation = useApiMutation((id: string) => pushCampaignsApi.cancel(id), {
    invalidate: [['push-campaigns']],
    success: 'Campanha cancelada.',
    onSuccess: () => setConfirmAction(null),
  })

  const scheduledIso = localInputToInstant(scheduledAt)
  const scheduledInPast = sendMode === 'schedule' && (!scheduledIso || new Date(scheduledIso).getTime() <= Date.now())

  const localErrors = {
    title: !title.trim() ? 'Obrigatório.' : title.trim().length > 150 ? 'Máximo 150 caracteres.' : undefined,
    body: !body.trim() ? 'Obrigatório.' : body.trim().length > 500 ? 'Máximo 500 caracteres.' : undefined,
    targetFilter:
      audience === 'SPECIFIC_USERS' && (!filter.userIds || filter.userIds.length === 0)
        ? 'Seleccione pelo menos um utilizador.'
        : undefined,
    scheduledAt: sendMode === 'schedule' && scheduledInPast ? 'Indique uma data e hora futura (hora de Luanda).' : undefined,
  }

  const server = createMutation.error instanceof ApiError ? createMutation.error.fieldErrors : {}
  const err = (k: keyof typeof localErrors) => server[k] ?? (touched ? localErrors[k] : undefined)
  const estimate = readEstimate(estimateQuery.data)

  function handleSubmit() {
    setTouched(true)
    if (Object.values(localErrors).some(Boolean)) return

    const dataPayload: Record<string, string> = {}
    for (const p of dataPairs) {
      if (p.key.trim()) dataPayload[p.key.trim()] = p.value
    }

    const req: CreateAdminNotificationCampaignRequest = {
      title: title.trim(),
      body: body.trim(),
      imageUrl: imageUrl.trim() || undefined,
      deepLink: deepLink.trim() || undefined,
      fiamTriggerEvent: fiamTriggerEvent.trim() || undefined,
      dataPayload: Object.keys(dataPayload).length > 0 ? dataPayload : undefined,
      category,
      targetAudience: audience,
      targetFilter: cleanTargetFilter(audience, filter),
      respectQuietHours,
      respectMarketingCap,
      saveToInbox,
      sendImmediately: false,
      scheduledAt: sendMode === 'schedule' && scheduledIso ? scheduledIso : undefined,
    }
    createMutation.mutate({ req, sendNow: sendMode === 'now' })
  }

  return (
    <>
      <PageTitle
        title="Campanhas Push FCM"
        subtitle="Envio de notificações push segmentadas com suporte a deep links e eventos FIAM."
        crumbs={[{ label: 'Painel', to: '/' }, { label: 'Comunicação' }, { label: 'Push FCM' }]}
      />

      <Card title="Compositor de notificação">
        {createMutation.error !== null && Object.keys(server).length === 0 && <ErrorAlert error={createMutation.error} />}
        <div className="row g-4">
          <div className="col-xl-7">
            <div className="row">
              <div className="col-md-8">
                <Field label="Título" required error={err('title')} hint={`${title.length}/150 caracteres`}>
                  <input className={inputCls(err('title'))} maxLength={150} value={title} onChange={(e) => setTitle(e.target.value)} />
                </Field>
              </div>
              <div className="col-md-4">
                <Field label="Categoria">
                  <select className="form-select" value={category} onChange={(e) => setCategory(e.target.value as NotificationCategory)}>
                    <option value="MARKETING">Marketing</option>
                    <option value="TRANSACTIONAL">Transaccional</option>
                  </select>
                </Field>
              </div>
            </div>

            <Field label="Mensagem" required error={err('body')} hint={`${body.length}/500 caracteres`}>
              <textarea className={inputCls(err('body'))} rows={3} maxLength={500} value={body} onChange={(e) => setBody(e.target.value)} />
            </Field>

            <div className="row">
              <div className="col-md-6">
                <Field label="URL da imagem (opcional)">
                  <input className="form-control" maxLength={500} placeholder="https://…" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} />
                </Field>
              </div>
              <div className="col-md-6">
                <Field label="Evento FIAM (opcional)" hint="Dispara evento no Firebase In-App Messaging ao chegar.">
                  <input
                    className="form-control"
                    maxLength={100}
                    placeholder="ex.: promo_flash_open"
                    value={fiamTriggerEvent}
                    onChange={(e) => setFiamTriggerEvent(e.target.value)}
                  />
                </Field>
              </div>
            </div>

            <DeepLinkField value={deepLink} onChange={setDeepLink} />

            <div className="mb-3">
              <div className="d-flex align-items-center justify-content-between mb-1">
                <label className="form-label mb-0">Payload adicional (`dataPayload`, opcional)</label>
                <button
                  type="button"
                  className="btn btn-xs btn-soft-primary"
                  onClick={() => setDataPairs((prev) => [...prev, { id: ++pairSeq, key: '', value: '' }])}
                >
                  <Icon name="bx-plus" /> Adicionar par
                </button>
              </div>
              {dataPairs.map((pair) => (
                <div key={pair.id} className="input-group input-group-sm mb-1">
                  <input
                    className="form-control"
                    placeholder="Chave"
                    value={pair.key}
                    onChange={(e) => setDataPairs((prev) => prev.map((x) => (x.id === pair.id ? { ...x, key: e.target.value } : x)))}
                  />
                  <input
                    className="form-control"
                    placeholder="Valor"
                    value={pair.value}
                    onChange={(e) => setDataPairs((prev) => prev.map((x) => (x.id === pair.id ? { ...x, value: e.target.value } : x)))}
                  />
                  <button
                    type="button"
                    className="btn btn-soft-danger"
                    onClick={() => setDataPairs((prev) => prev.filter((x) => x.id !== pair.id))}
                    aria-label="Remover par"
                  >
                    <Icon name="bx-trash" />
                  </button>
                </div>
              ))}
            </div>

            <AudienceSelector
              audiences={PUSH_AUDIENCES}
              audience={audience}
              onAudienceChange={(a) => {
                setAudience(a)
                setFilter({})
              }}
              filter={filter}
              onFilterChange={setFilter}
              error={err('targetFilter')}
            />

            <div className="d-flex flex-wrap gap-3 mb-3">
              <label className="form-check form-switch">
                <input type="checkbox" className="form-check-input" checked={respectQuietHours} onChange={(e) => setRespectQuietHours(e.target.checked)} />
                <span className="form-check-label fs-13">Respeitar horas de silêncio</span>
              </label>
              <label className="form-check form-switch">
                <input type="checkbox" className="form-check-input" checked={respectMarketingCap} onChange={(e) => setRespectMarketingCap(e.target.checked)} />
                <span className="form-check-label fs-13">Respeitar limite diário de marketing</span>
              </label>
              <label className="form-check form-switch">
                <input type="checkbox" className="form-check-input" checked={saveToInbox} onChange={(e) => setSaveToInbox(e.target.checked)} />
                <span className="form-check-label fs-13">Guardar na caixa de entrada</span>
              </label>
            </div>

            <div className="border rounded p-3 mb-3 bg-light-subtle">
              <label className="form-label fs-13 fw-semibold">Modo de entrega</label>
              <div className="d-flex flex-wrap gap-3 mb-2">
                {(
                  [
                    ['draft', 'Guardar rascunho'],
                    ['now', 'Enviar agora'],
                    ['schedule', 'Agendar'],
                  ] as const
                ).map(([m, label]) => (
                  <label key={m} className="form-check cursor-pointer">
                    <input type="radio" name="push-send-mode" className="form-check-input" checked={sendMode === m} onChange={() => setSendMode(m)} />
                    <span className="form-check-label">{label}</span>
                  </label>
                ))}
              </div>
              {sendMode === 'schedule' && (
                <Field label="Data e hora de envio (hora de Luanda)" required error={err('scheduledAt')} className="mb-0">
                  <input type="datetime-local" className={inputCls(err('scheduledAt'))} value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} />
                </Field>
              )}
            </div>

            <button type="button" className="btn btn-primary" disabled={createMutation.isPending} onClick={handleSubmit}>
              {createMutation.isPending && <span className="spinner-border spinner-border-sm me-1" />}
              {sendMode === 'now' ? 'Criar e enviar agora' : sendMode === 'schedule' ? 'Criar e agendar' : 'Guardar rascunho'}
            </button>
          </div>

          <div className="col-xl-5">
            <div className="border rounded p-3 mb-3 bg-light-subtle">
              <div className="d-flex align-items-center justify-content-between mb-2">
                <strong className="fs-13 text-uppercase text-muted">Estimativa de audiência</strong>
                <button
                  type="button"
                  className="btn btn-xs btn-soft-primary"
                  disabled={estimateQuery.isFetching}
                  onClick={() => void estimateQuery.refetch()}
                >
                  {estimateQuery.isFetching ? <Spinner small /> : <Icon name="bx-refresh" />} Estimar audiência
                </button>
              </div>
              {estimateQuery.error ? (
                <div className="text-danger fs-13">Não foi possível estimar a audiência para este filtro.</div>
              ) : estimate ? (
                <div className="fs-15 fw-semibold text-dark">
                  {estimate.eligible} utilizadores elegíveis ({estimate.active} com dispositivos activos)
                </div>
              ) : (
                <div className="text-muted fs-13">A calcular…</div>
              )}
            </div>

            <div className="border rounded p-3">
              <div className="text-uppercase text-muted fs-12 fw-semibold mb-2">Pré-visualização móvel</div>
              <div className="push-preview-card">
                <div className="d-flex align-items-center justify-content-between mb-1">
                  <div className="d-flex align-items-center gap-2">
                    <span className="push-app-badge">LdC</span>
                    <span className="fs-12 fw-semibold">Loja das Coisas</span>
                  </div>
                  <span className="fs-11 text-muted">agora</span>
                </div>
                <div className="d-flex gap-2 align-items-start">
                  <div className="flex-grow-1 min-w-0">
                    <div className="fw-semibold fs-14 text-dark text-break">{title.trim() || 'Título da notificação'}</div>
                    <div className="fs-13 text-muted text-break">{body.trim() || 'O texto da notificação push aparece aqui tal como no telemóvel.'}</div>
                  </div>
                  {imageUrl.trim() && (
                    <img src={imageUrl.trim()} alt="" className="rounded object-fit-cover flex-shrink-0" width={48} height={48} />
                  )}
                </div>
                {(deepLink.trim() || fiamTriggerEvent.trim()) && (
                  <div className="d-flex flex-wrap gap-1 mt-2 pt-2 border-top">
                    {deepLink.trim() && <code className="fs-11">{deepLink.trim()}</code>}
                    {fiamTriggerEvent.trim() && <Badge tone="info">FIAM: {fiamTriggerEvent.trim()}</Badge>}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </Card>

      <div className="card">
        <div className="card-header pb-0 border-bottom-0">
          <Tabs
            value={status}
            onChange={(v) => set({ status: v })}
            options={[
              { value: '', label: 'Todas' },
              { value: 'DRAFT', label: 'Rascunhos' },
              { value: 'SCHEDULED', label: 'Agendadas' },
              { value: 'SENDING', label: 'A enviar' },
              { value: 'SENT', label: 'Enviadas' },
              { value: 'PARTIALLY_FAILED', label: 'Parciais' },
              { value: 'CANCELLED', label: 'Canceladas' },
            ]}
          />
        </div>
        {history.isLoading ? (
          <Loading />
        ) : history.error ? (
          <div className="p-3">
            <ErrorAlert error={history.error} onRetry={() => void history.refetch()} />
          </div>
        ) : history.data?.items.length === 0 ? (
          <Empty icon="bx-bell" title="Sem campanhas push" />
        ) : (
          <div className="table-responsive">
            <table className="table align-middle mb-0 table-centered">
              <thead className="bg-light-subtle">
                <tr>
                  <th>Campanha</th>
                  <th>Audiência</th>
                  <th>Estado</th>
                  <th>Resultados</th>
                  <th>Agendada / Enviada</th>
                  <th className="text-end">Acções</th>
                </tr>
              </thead>
              <tbody>
                {history.data?.items.map((c) => {
                  const actionable = c.status === 'DRAFT' || c.status === 'SCHEDULED'
                  return (
                    <tr key={c.id}>
                      <td>
                        <div className="fw-medium text-dark">{c.title}</div>
                        <div className="text-muted fs-12 text-truncate-cell">{c.body}</div>
                        {c.fiamTriggerEvent && <Badge tone="info" className="mt-1">FIAM: {c.fiamTriggerEvent}</Badge>}
                      </td>
                      <td>
                        <div>{audienceLabel(c.targetAudience)}</div>
                        <div className="text-muted fs-12">{notificationCategoryLabel(c.category)}</div>
                      </td>
                      <td>
                        <StatusBadge kind="pushCampaign" value={c.status} />
                      </td>
                      <td className="fs-12 text-nowrap">
                        <div>Alvo: {c.targetedCount ?? '—'} · Enviadas: {c.sentCount ?? '—'}</div>
                        <div className="text-muted">Adiadas: {c.deferredCount ?? 0} · Falhadas: {c.failedCount ?? 0}</div>
                      </td>
                      <td className="fs-13 text-nowrap">
                        {c.sentAt ? formatDateTime(c.sentAt) : c.scheduledAt ? formatDateTime(c.scheduledAt) : formatDateTime(c.createdAt)}
                      </td>
                      <td className="text-end text-nowrap">
                        <div className="d-inline-flex gap-1">
                          <button type="button" className="btn btn-sm btn-light" onClick={() => setDetailCampaign(c)}>
                            Detalhe
                          </button>
                          {actionable && (
                            <>
                              <button
                                type="button"
                                className="btn btn-sm btn-soft-success"
                                onClick={() => {
                                  sendMutation.reset()
                                  setConfirmAction({ type: 'send', campaign: c })
                                }}
                              >
                                Enviar
                              </button>
                              <button
                                type="button"
                                className="btn btn-sm btn-soft-danger"
                                onClick={() => {
                                  cancelMutation.reset()
                                  setConfirmAction({ type: 'cancel', campaign: c })
                                }}
                              >
                                Cancelar
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
        {history.data && (
          <Pagination
            page={history.data.page}
            totalPages={history.data.totalPages}
            totalItems={history.data.totalItems}
            onChange={(p) => set({ page: String(p) })}
          />
        )}
      </div>

      <ConfirmModal
        open={!!confirmAction}
        title={confirmAction?.type === 'send' ? 'Enviar campanha push' : 'Cancelar campanha push'}
        tone={confirmAction?.type === 'send' ? 'success' : 'danger'}
        confirmLabel={confirmAction?.type === 'send' ? 'Enviar agora' : 'Cancelar campanha'}
        message={
          confirmAction?.type === 'send'
            ? `Enviar imediatamente a campanha “${confirmAction.campaign.title}” para a audiência seleccionada?`
            : `Cancelar a campanha “${confirmAction?.campaign.title}”?`
        }
        pending={confirmAction?.type === 'send' ? sendMutation.isPending : cancelMutation.isPending}
        error={confirmAction?.type === 'send' ? sendMutation.error : cancelMutation.error}
        onClose={() => setConfirmAction(null)}
        onConfirm={() => {
          if (!confirmAction) return
          if (confirmAction.type === 'send') sendMutation.mutate(confirmAction.campaign.id)
          else cancelMutation.mutate(confirmAction.campaign.id)
        }}
      />

      {detailCampaign && (
        <Modal
          open
          size="lg"
          title={detailCampaign.title}
          onClose={() => setDetailCampaign(null)}
          footer={<button type="button" className="btn btn-light" onClick={() => setDetailCampaign(null)}>Fechar</button>}
        >
          <p className="mb-3">{detailCampaign.body}</p>
          <KeyValue
            items={[
              ['Estado', <StatusBadge key="st" kind="pushCampaign" value={detailCampaign.status} />],
              ['Categoria', notificationCategoryLabel(detailCampaign.category)],
              ['Audiência', audienceLabel(detailCampaign.targetAudience)],
              ['Deep link', detailCampaign.deepLink ? <code key="dl">{detailCampaign.deepLink}</code> : '—'],
              ['Evento FIAM', detailCampaign.fiamTriggerEvent],
              ['Horas de silêncio / Cap / Inbox', `${detailCampaign.respectQuietHours ? 'Sim' : 'Não'} / ${detailCampaign.respectMarketingCap ? 'Sim' : 'Não'} / ${detailCampaign.saveToInbox ? 'Sim' : 'Não'}`],
              ['Alvo / Enviadas / Adiadas / Falhadas', `${detailCampaign.targetedCount ?? '—'} / ${detailCampaign.sentCount ?? '—'} / ${detailCampaign.deferredCount ?? 0} / ${detailCampaign.failedCount ?? 0}`],
              ['Agendada para', formatDateTime(detailCampaign.scheduledAt)],
              ['Enviada em', formatDateTime(detailCampaign.sentAt)],
              ['Criada em', formatDateTime(detailCampaign.createdAt)],
            ]}
          />
        </Modal>
      )}
    </>
  )
}
