import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { ApiError } from '../../api/client'
import { inAppMessagesApi } from '../../api/endpoints'
import type {
  CreateInAppMessageRequest,
  InAppMessage,
  InAppMessageAudience,
  InAppMessageLayoutType,
  InAppMessageStatus,
  InAppTargetApp,
  NotificationTargetFilter,
  UpdateInAppMessageRequest,
} from '../../api/types'
import { ConfirmModal, Modal } from '../../components/ui/Modal'
import {
  Badge,
  ConflictBanner,
  Empty,
  ErrorAlert,
  Field,
  Icon,
  Loading,
  PageTitle,
  Pagination,
  StatTile,
  StatusBadge,
  Tabs,
} from '../../components/ui/basics'
import { inputCls } from '../../components/ui/helpers'
import { useApiMutation } from '../../components/ui/mutation'
import { formatDateTime, formatPercent, instantToLocalInput, localInputToInstant } from '../../lib/format'
import { useUrlFilters } from '../../lib/hooks'
import { appLabel, audienceLabel, inAppLayoutLabel } from '../../lib/labels'
import { AudienceSelector, DeepLinkField, cleanTargetFilter } from './AudienceSelector'

const FILTER_KEYS = ['status', 'targetApp'] as const
const IN_APP_AUDIENCES: InAppMessageAudience[] = [
  'ALL_USERS',
  'ALL_BUYERS',
  'ALL_MERCHANTS',
  'ALL_COURIERS',
  'SPECIFIC_USERS',
  'SEGMENT',
]
const TRIGGER_PRESETS = ['APP_OPEN', 'HOME_VIEW', 'CHECKOUT_START'] as const

export function InAppMessagesPage() {
  const { values, set, page } = useUrlFilters(FILTER_KEYS)
  const status = (values.status || '') as InAppMessageStatus | ''
  const targetApp = (values.targetApp || '') as InAppTargetApp | ''

  const [editing, setEditing] = useState<'new' | InAppMessage | null>(null)
  const [metricsTarget, setMetricsTarget] = useState<InAppMessage | null>(null)
  const [archiveTarget, setArchiveTarget] = useState<InAppMessage | null>(null)

  const filters = { status: status || undefined, targetApp: targetApp || undefined, page, size: 20 }
  const query = useQuery({
    queryKey: ['in-app-messages', 'list', filters],
    queryFn: () => inAppMessagesApi.list(filters),
    placeholderData: keepPreviousData,
  })

  const activate = useApiMutation((id: string) => inAppMessagesApi.activate(id), {
    invalidate: [['in-app-messages']],
    success: 'Mensagem activada.',
    toastErrors: true,
  })
  const pause = useApiMutation((id: string) => inAppMessagesApi.pause(id), {
    invalidate: [['in-app-messages']],
    success: 'Mensagem colocada em pausa.',
    toastErrors: true,
  })
  const archive = useApiMutation((id: string) => inAppMessagesApi.archive(id), {
    invalidate: [['in-app-messages']],
    success: 'Mensagem arquivada.',
    onSuccess: () => setArchiveTarget(null),
  })

  return (
    <>
      <PageTitle
        title="Mensagens In-App"
        subtitle="Modais, banners, cartões e ecrãs de comunicação apresentados dentro das apps móveis."
        crumbs={[{ label: 'Painel', to: '/' }, { label: 'Comunicação' }, { label: 'Mensagens In-App' }]}
        actions={
          <button type="button" className="btn btn-primary" onClick={() => setEditing('new')}>
            <Icon name="bx-plus" className="me-1" /> Nova mensagem In-App
          </button>
        }
      />

      <div className="card">
        <div className="card-header d-flex flex-wrap align-items-end justify-content-between gap-2 pb-0 border-bottom-0">
          <Tabs
            value={status}
            onChange={(v) => set({ status: v })}
            options={[
              { value: '', label: 'Todas' },
              { value: 'DRAFT', label: 'Rascunhos' },
              { value: 'ACTIVE', label: 'Activas' },
              { value: 'PAUSED', label: 'Pausadas' },
              { value: 'ARCHIVED', label: 'Arquivadas' },
            ]}
          />
          <div className="mb-2">
            <select className="form-select form-select-sm w-auto" value={targetApp} onChange={(e) => set({ targetApp: e.target.value })}>
              <option value="">Todas as apps</option>
              <option value="STORE_APP">Store App</option>
              <option value="DELIVERY_APP">Delivery App</option>
            </select>
          </div>
        </div>

        {query.isLoading ? (
          <Loading />
        ) : query.error ? (
          <div className="p-3">
            <ErrorAlert error={query.error} onRetry={() => void query.refetch()} />
          </div>
        ) : query.data?.items.length === 0 ? (
          <Empty icon="bx-message-square-detail" title="Sem mensagens In-App" />
        ) : (
          <div className="table-responsive">
            <table className="table align-middle mb-0 table-centered">
              <thead className="bg-light-subtle">
                <tr>
                  <th>Mensagem</th>
                  <th>Layout / App</th>
                  <th>Gatilho</th>
                  <th>Audiência</th>
                  <th>Janela</th>
                  <th>Estado</th>
                  <th className="text-end">Acções</th>
                </tr>
              </thead>
              <tbody>
                {query.data?.items.map((m) => (
                  <tr key={m.id}>
                    <td>
                      <div className="fw-medium text-dark">{m.title}</div>
                      <div className="text-muted fs-12 text-truncate-cell">{m.body}</div>
                    </td>
                    <td>
                      <div>{inAppLayoutLabel(m.layoutType)}</div>
                      <div className="text-muted fs-12">{appLabel(m.targetApp)} · Prio {m.priority}</div>
                    </td>
                    <td>
                      <code className="fs-12">{m.triggerEvent}</code>
                      {m.fiamTriggerEvent && (
                        <div>
                          <Badge tone="info" className="mt-1">FIAM: {m.fiamTriggerEvent}</Badge>
                        </div>
                      )}
                    </td>
                    <td className="fs-13">{audienceLabel(m.targetAudience)}</td>
                    <td className="fs-12 text-nowrap">
                      <div>{m.startsAt ? formatDateTime(m.startsAt) : 'Imediata'}</div>
                      <div className="text-muted">{m.endsAt ? `até ${formatDateTime(m.endsAt)}` : 'Sem fim'}</div>
                    </td>
                    <td>
                      <StatusBadge kind="inAppMessage" value={m.status} />
                    </td>
                    <td className="text-end text-nowrap">
                      <div className="d-inline-flex gap-1">
                        <button type="button" className="btn btn-sm btn-light" onClick={() => setMetricsTarget(m)}>
                          Métricas
                        </button>
                        {m.status !== 'ARCHIVED' && (
                          <button type="button" className="btn btn-sm btn-soft-primary" onClick={() => setEditing(m)}>
                            Editar
                          </button>
                        )}
                        {(m.status === 'DRAFT' || m.status === 'PAUSED') && (
                          <button
                            type="button"
                            className="btn btn-sm btn-soft-success"
                            disabled={activate.isPending}
                            onClick={() => activate.mutate(m.id)}
                          >
                            Activar
                          </button>
                        )}
                        {m.status === 'ACTIVE' && (
                          <button
                            type="button"
                            className="btn btn-sm btn-soft-warning"
                            disabled={pause.isPending}
                            onClick={() => pause.mutate(m.id)}
                          >
                            Pausar
                          </button>
                        )}
                        {m.status !== 'ARCHIVED' && (
                          <button
                            type="button"
                            className="btn btn-sm btn-soft-danger"
                            onClick={() => {
                              archive.reset()
                              setArchiveTarget(m)
                            }}
                          >
                            Arquivar
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {query.data && (
          <Pagination
            page={query.data.page}
            totalPages={query.data.totalPages}
            totalItems={query.data.totalItems}
            onChange={(p) => set({ page: String(p) })}
          />
        )}
      </div>

      {editing && (
        <InAppMessageBuilderModal
          key={editing === 'new' ? 'new' : `${editing.id}:${editing.version}`}
          initial={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onReload={async (id) => {
            const latest = await inAppMessagesApi.get(id)
            setEditing(latest)
          }}
        />
      )}

      {metricsTarget && <InAppMetricsModal message={metricsTarget} onClose={() => setMetricsTarget(null)} />}

      <ConfirmModal
        open={!!archiveTarget}
        title="Arquivar mensagem In-App"
        tone="dark"
        confirmLabel="Arquivar"
        message={`A mensagem “${archiveTarget?.title}” deixará de ser apresentada e não poderá ser editada.`}
        pending={archive.isPending}
        error={archive.error}
        onClose={() => setArchiveTarget(null)}
        onConfirm={() => archiveTarget && archive.mutate(archiveTarget.id)}
      />
    </>
  )
}

function InAppMessageBuilderModal({
  initial,
  onClose,
  onReload,
}: {
  initial: InAppMessage | null
  onClose: () => void
  onReload: (id: string) => Promise<void>
}) {
  const isEdit = initial !== null
  const [title, setTitle] = useState(initial?.title ?? '')
  const [body, setBody] = useState(initial?.body ?? '')
  const [imageUrl, setImageUrl] = useState(initial?.imageUrl ?? '')
  const [layoutType, setLayoutType] = useState<InAppMessageLayoutType>(initial?.layoutType ?? 'MODAL')
  const [primaryActionLabel, setPrimaryActionLabel] = useState(initial?.primaryActionLabel ?? '')
  const [primaryDeepLink, setPrimaryDeepLink] = useState(initial?.primaryDeepLink ?? '')
  const [secondaryActionLabel, setSecondaryActionLabel] = useState(initial?.secondaryActionLabel ?? '')
  const [targetApp, setTargetApp] = useState<InAppTargetApp>(initial?.targetApp ?? 'STORE_APP')
  const [targetAudience, setTargetAudience] = useState<InAppMessageAudience>(initial?.targetAudience ?? 'ALL_USERS')
  const [targetFilter, setTargetFilter] = useState<NotificationTargetFilter>(initial?.targetFilter ?? {})
  const [triggerEvent, setTriggerEvent] = useState(initial?.triggerEvent ?? 'APP_OPEN')
  const [fiamTriggerEvent, setFiamTriggerEvent] = useState(initial?.fiamTriggerEvent ?? '')
  const [priority, setPriority] = useState(String(initial?.priority ?? 0))
  const [maxImpressionsPerUser, setMaxImpressionsPerUser] = useState(String(initial?.maxImpressionsPerUser ?? 1))
  const [startsAt, setStartsAt] = useState(instantToLocalInput(initial?.startsAt))
  const [endsAt, setEndsAt] = useState(instantToLocalInput(initial?.endsAt))
  const [touched, setTouched] = useState(false)

  const createMutation = useApiMutation(inAppMessagesApi.create, {
    invalidate: [['in-app-messages']],
    success: 'Mensagem In-App criada como rascunho.',
    onSuccess: onClose,
  })

  const updateMutation = useApiMutation(
    (payload: UpdateInAppMessageRequest) => inAppMessagesApi.update(initial!.id, payload),
    {
      invalidate: [['in-app-messages']],
      refreshOnConflict: false,
      success: 'Mensagem In-App actualizada.',
      onSuccess: onClose,
    },
  )

  const activeMutation = isEdit ? updateMutation : createMutation
  const maxImpNum = Number(maxImpressionsPerUser)
  const prioNum = Number(priority)
  const startsIso = localInputToInstant(startsAt)
  const endsIso = localInputToInstant(endsAt)

  const localErrors = {
    title: !title.trim() ? 'Obrigatório.' : title.trim().length > 150 ? 'Máximo 150 caracteres.' : undefined,
    body: !body.trim() ? 'Obrigatório.' : body.trim().length > 1000 ? 'Máximo 1000 caracteres.' : undefined,
    maxImpressionsPerUser: !Number.isInteger(maxImpNum) || maxImpNum < 1 ? 'Inteiro >= 1.' : undefined,
    priority: !Number.isInteger(prioNum) ? 'Deve ser um inteiro.' : undefined,
    endsAt: startsIso && endsIso && endsIso <= startsIso ? 'Deve ser posterior ao início.' : undefined,
    targetFilter:
      targetAudience === 'SPECIFIC_USERS' && (!targetFilter.userIds || targetFilter.userIds.length === 0)
        ? 'Seleccione pelo menos um utilizador.'
        : undefined,
  }

  const server = activeMutation.error instanceof ApiError ? activeMutation.error.fieldErrors : {}
  const err = (k: keyof typeof localErrors) => server[k] ?? (touched ? localErrors[k] : undefined)

  function handleSave() {
    setTouched(true)
    if (Object.values(localErrors).some(Boolean)) return

    const req: CreateInAppMessageRequest = {
      title: title.trim(),
      body: body.trim(),
      imageUrl: imageUrl.trim() || undefined,
      layoutType,
      primaryActionLabel: primaryActionLabel.trim() || undefined,
      primaryDeepLink: primaryDeepLink.trim() || undefined,
      secondaryActionLabel: secondaryActionLabel.trim() || undefined,
      fiamTriggerEvent: fiamTriggerEvent.trim() || undefined,
      targetApp,
      targetAudience,
      targetFilter: cleanTargetFilter(targetAudience, targetFilter),
      triggerEvent: triggerEvent.trim() || 'APP_OPEN',
      priority: prioNum,
      maxImpressionsPerUser: maxImpNum,
      startsAt: startsIso ?? undefined,
      endsAt: endsIso ?? undefined,
    }

    if (isEdit && initial) {
      updateMutation.mutate({ ...req, version: initial.version })
    } else {
      createMutation.mutate(req)
    }
  }

  const isPresetTrigger = (TRIGGER_PRESETS as readonly string[]).includes(triggerEvent)

  return (
    <Modal
      open
      size="xl"
      title={isEdit ? `Editar mensagem In-App — ${initial.title}` : 'Nova mensagem In-App'}
      onClose={onClose}
      onSubmit={handleSave}
      footer={
        <>
          <button type="button" className="btn btn-light" onClick={onClose} disabled={activeMutation.isPending}>
            Cancelar
          </button>
          <button type="submit" className="btn btn-primary" disabled={activeMutation.isPending}>
            {activeMutation.isPending && <span className="spinner-border spinner-border-sm me-1" />}
            {isEdit ? 'Guardar alterações' : 'Criar rascunho'}
          </button>
        </>
      }
    >
      {isEdit && initial && (
        <ConflictBanner
          error={activeMutation.error}
          onReload={() => {
            activeMutation.reset()
            void onReload(initial.id)
          }}
        />
      )}
      {activeMutation.error !== null &&
        !(activeMutation.error instanceof ApiError && activeMutation.error.code === 'CONCURRENT_MODIFICATION') &&
        Object.keys(server).length === 0 && <ErrorAlert error={activeMutation.error} />}

      <div className="row g-4">
        <div className="col-lg-7">
          <div className="row">
            <div className="col-md-8">
              <Field label="Título" required error={err('title')}>
                <input className={inputCls(err('title'))} maxLength={150} value={title} onChange={(e) => setTitle(e.target.value)} autoFocus />
              </Field>
            </div>
            <div className="col-md-4">
              <Field label="Layout" required>
                <select className="form-select" value={layoutType} onChange={(e) => setLayoutType(e.target.value as InAppMessageLayoutType)}>
                  <option value="MODAL">Modal</option>
                  <option value="BANNER">Banner</option>
                  <option value="CARD">Cartão</option>
                  <option value="FULL_SCREEN">Ecrã inteiro</option>
                </select>
              </Field>
            </div>
          </div>

          <Field label="Corpo da mensagem" required error={err('body')}>
            <textarea className={inputCls(err('body'))} rows={3} maxLength={1000} value={body} onChange={(e) => setBody(e.target.value)} />
          </Field>

          <Field label="URL da imagem (opcional)">
            <input className="form-control" maxLength={500} placeholder="https://…" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} />
          </Field>

          <div className="row">
            <div className="col-md-6">
              <Field label="Botão principal (opcional)">
                <input
                  className="form-control"
                  maxLength={60}
                  placeholder="Ver oferta"
                  value={primaryActionLabel}
                  onChange={(e) => setPrimaryActionLabel(e.target.value)}
                />
              </Field>
            </div>
            <div className="col-md-6">
              <Field label="Botão secundário (opcional)">
                <input
                  className="form-control"
                  maxLength={60}
                  placeholder="Agora não"
                  value={secondaryActionLabel}
                  onChange={(e) => setSecondaryActionLabel(e.target.value)}
                />
              </Field>
            </div>
          </div>

          <DeepLinkField label="Deep link do botão principal (opcional)" value={primaryDeepLink} onChange={setPrimaryDeepLink} />

          <div className="row">
            <div className="col-md-4">
              <Field label="App alvo" required>
                <select className="form-select" value={targetApp} onChange={(e) => setTargetApp(e.target.value as InAppTargetApp)}>
                  <option value="STORE_APP">Store App</option>
                  <option value="DELIVERY_APP">Delivery App</option>
                </select>
              </Field>
            </div>
            <div className="col-md-4">
              <Field label="Gatilho (triggerEvent)">
                <select
                  className="form-select mb-1"
                  value={isPresetTrigger ? triggerEvent : '__CUSTOM__'}
                  onChange={(e) => setTriggerEvent(e.target.value === '__CUSTOM__' ? '' : e.target.value)}
                >
                  <option value="APP_OPEN">APP_OPEN</option>
                  <option value="HOME_VIEW">HOME_VIEW</option>
                  <option value="CHECKOUT_START">CHECKOUT_START</option>
                  <option value="__CUSTOM__">Personalizado…</option>
                </select>
                {!isPresetTrigger && (
                  <input
                    className="form-control form-control-sm"
                    placeholder="EVENTO_CUSTOM"
                    value={triggerEvent}
                    onChange={(e) => setTriggerEvent(e.target.value)}
                  />
                )}
              </Field>
            </div>
            <div className="col-md-4">
              <Field label="Evento FIAM (opcional)">
                <input
                  className="form-control"
                  maxLength={100}
                  placeholder="fiam_event"
                  value={fiamTriggerEvent}
                  onChange={(e) => setFiamTriggerEvent(e.target.value)}
                />
              </Field>
            </div>
          </div>

          <AudienceSelector
            audiences={IN_APP_AUDIENCES}
            audience={targetAudience}
            onAudienceChange={(a) => {
              setTargetAudience(a)
              setTargetFilter({})
            }}
            filter={targetFilter}
            onFilterChange={setTargetFilter}
            error={err('targetFilter')}
          />

          <div className="row">
            <div className="col-md-3">
              <Field label="Prioridade" error={err('priority')}>
                <input type="number" className={inputCls(err('priority'))} value={priority} onChange={(e) => setPriority(e.target.value)} />
              </Field>
            </div>
            <div className="col-md-3">
              <Field label="Máx. impressões / util." error={err('maxImpressionsPerUser')}>
                <input
                  type="number"
                  min={1}
                  className={inputCls(err('maxImpressionsPerUser'))}
                  value={maxImpressionsPerUser}
                  onChange={(e) => setMaxImpressionsPerUser(e.target.value)}
                />
              </Field>
            </div>
            <div className="col-md-3">
              <Field label="Início (Luanda)">
                <input type="datetime-local" className="form-control" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
              </Field>
            </div>
            <div className="col-md-3">
              <Field label="Fim (Luanda)" error={err('endsAt')}>
                <input type="datetime-local" className={inputCls(err('endsAt'))} value={endsAt} onChange={(e) => setEndsAt(e.target.value)} />
              </Field>
            </div>
          </div>
        </div>

        <div className="col-lg-5">
          <div className="text-uppercase text-muted fs-12 fw-semibold mb-2 text-center">Pré-visualização no telemóvel</div>
          <div className="inapp-phone-frame">
            <div className="inapp-phone-bg">
              <div className="inapp-skel-bar w-50 mb-3" />
              <div className="inapp-skel-box mb-2" />
              <div className="inapp-skel-bar w-75 mb-2" />
              <div className="inapp-skel-bar w-100" />
            </div>
            <div className={`inapp-overlay layout-${layoutType}`}>
              <div className="inapp-surface">
                {imageUrl.trim() && (
                  <img src={imageUrl.trim()} alt="" className="inapp-img" />
                )}
                <div className="inapp-content">
                  <div className="fw-bold fs-14 mb-1">{title.trim() || 'Título da mensagem'}</div>
                  <div className="fs-12 text-muted mb-2">{body.trim() || 'Conteúdo apresentado ao utilizador dentro da app.'}</div>
                  <div className="d-flex gap-2 flex-wrap">
                    {primaryActionLabel.trim() && (
                      <span className="btn btn-xs btn-primary py-1 px-2 fs-11">{primaryActionLabel.trim()}</span>
                    )}
                    {secondaryActionLabel.trim() && (
                      <span className="btn btn-xs btn-light border py-1 px-2 fs-11">{secondaryActionLabel.trim()}</span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  )
}

function InAppMetricsModal({ message, onClose }: { message: InAppMessage; onClose: () => void }) {
  const query = useQuery({
    queryKey: ['in-app-messages', 'metrics', message.id],
    queryFn: () => inAppMessagesApi.metrics(message.id),
  })

  const m = query.data
  const ctr = m && m.totalImpressions > 0 ? m.totalClicks / m.totalImpressions : 0

  return (
    <Modal
      open
      size="lg"
      title={`Métricas — ${message.title}`}
      onClose={onClose}
      footer={<button type="button" className="btn btn-light" onClick={onClose}>Fechar</button>}
    >
      {query.isLoading ? (
        <Loading />
      ) : query.error || !m ? (
        <ErrorAlert error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <div className="row g-3">
          <div className="col-sm-6 col-md-4">
            <StatTile icon="bx-user" label="Utilizadores alcançados" value={m.uniqueUsersReached} tone="primary" />
          </div>
          <div className="col-sm-6 col-md-4">
            <StatTile icon="bx-show" label="Impressões totais" value={m.totalImpressions} tone="info" />
          </div>
          <div className="col-sm-6 col-md-4">
            <StatTile icon="bx-pointer" label="Cliques" value={m.totalClicks} tone="success" hint={`CTR: ${formatPercent(ctr, 1)}`} />
          </div>
          <div className="col-sm-6 col-md-4">
            <StatTile icon="bx-x" label="Dispensadas" value={m.totalDismissals} tone="secondary" />
          </div>
          <div className="col-sm-6 col-md-4">
            <StatTile icon="bx-trending-up" label="Taxa de clique (CTR)" value={formatPercent(ctr, 2)} tone="warning" />
          </div>
        </div>
      )}
    </Modal>
  )
}
