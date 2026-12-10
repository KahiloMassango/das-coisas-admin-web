import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState, type ReactNode } from 'react'
import { useNavigate, useParams } from 'react-router'
import { ApiError } from '../../api/client'
import { campaignsApi } from '../../api/endpoints'
import type { Campaign, CampaignValidation, LayoutVariant, PreviewResponse, ResolveParams, ValidationIssue } from '../../api/types'
import { ConfirmModal } from '../../components/ui/Modal'
import { Badge, Card, ConflictBanner, CopyButton, ErrorAlert, Icon, Loading, PageTitle, Spinner, StatusBadge, Tabs } from '../../components/ui/basics'
import { useApiMutation } from '../../components/ui/mutation'
import { formatDateTime, localInputToInstant, shortId } from '../../lib/format'
import { sectionLabel, themeLabel, variantLabel } from '../../lib/labels'
import { BannersEditor } from './BannersEditor'
import { CampaignDetailsFields } from './CampaignDetailsForm'
import { detailsFrom, detailsProblems, detailsToRequest } from './campaignDetails'
import { PhonePreview } from './PhonePreview'
import { SectionsEditor } from './SectionsEditor'

export function CampaignEditorPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const query = useQuery({ queryKey: ['campaigns', 'detail', id], queryFn: () => campaignsApi.get(id) })
  const [validation, setValidation] = useState<CampaignValidation | null>(null)
  const [liveErrors, setLiveErrors] = useState<ValidationIssue[] | null>(null)
  const [confirm, setConfirm] = useState<'publish' | 'archive' | null>(null)
  const [openedAt] = useState(() => Date.now())

  const invalidate = [['campaigns'], ['campaign-resolve', id]]
  const validate = useApiMutation(() => campaignsApi.validate(id), { onSuccess: setValidation, toastErrors: true })
  const publish = useApiMutation(() => campaignsApi.publish(id), {
    invalidate,
    // 409 CAMPAIGN_INVALID carries details.errors: show them in the validation card.
    onError: (err) => {
      if (err instanceof ApiError && err.code === 'CAMPAIGN_INVALID' && Array.isArray(err.details.errors)) {
        setValidation({ errors: err.details.errors as ValidationIssue[], warnings: [] })
        setConfirm(null)
      }
    },
    success: (c) => (c.status === 'SCHEDULED' ? `Campanha agendada para ${formatDateTime(c.startsAt)}.` : 'Campanha publicada.'),
    onSuccess: () => {
      setConfirm(null)
      setValidation(null)
    },
  })
  const archive = useApiMutation(() => campaignsApi.archive(id), {
    invalidate,
    success: 'Campanha arquivada.',
    onSuccess: () => setConfirm(null),
  })
  const duplicate = useApiMutation(() => campaignsApi.duplicate(id), {
    invalidate: [['campaigns']],
    success: 'Duplicada como novo rascunho.',
    toastErrors: true,
    onSuccess: (c) => navigate(`/campaigns/${c.id}`),
  })

  if (query.isLoading) return <Loading />
  if (query.error || !query.data) return <ErrorAlert error={query.error} onRetry={() => void query.refetch()} />
  const c = query.data
  const editable = c.status !== 'ARCHIVED'
  const isDraft = c.status === 'DRAFT'
  const scheduled = !c.isDefault && c.startsAt && new Date(c.startsAt).getTime() > openedAt

  return (
    <>
      <PageTitle
        title={c.name}
        subtitle={
          <span className="d-inline-flex flex-wrap gap-2 align-items-center">
            <StatusBadge kind="campaign" value={c.status} />
            {c.isDefault && <Badge tone="primary">layout padrão</Badge>}
            <span>{themeLabel(c.theme)}</span>
            <span>· layout v{c.layoutVersion}</span>
            <span>· v{c.version}</span>
            <span>
              · actualizada em {formatDateTime(c.updatedAt)}
              {c.updatedById ? ` por ${shortId(c.updatedById)}` : ''}
            </span>
          </span>
        }
        crumbs={[{ label: 'Painel', to: '/' }, { label: 'Campanhas', to: '/campaigns' }, { label: c.name }]}
        actions={
          <>
            <button type="button" className="btn btn-light" onClick={() => duplicate.mutate(undefined)} disabled={duplicate.isPending}>
              <Icon name="bx-duplicate" className="me-1" /> Duplicar
            </button>
            {(c.status === 'PUBLISHED' || c.status === 'SCHEDULED') && (
              <button type="button" className="btn btn-dark" onClick={() => { archive.reset(); setConfirm('archive') }}>
                <Icon name="bx-archive" className="me-1" /> Arquivar
              </button>
            )}
            {editable && (
              <button type="button" className="btn btn-soft-primary" onClick={() => validate.mutate(undefined)} disabled={validate.isPending}>
                {validate.isPending ? <Spinner small /> : <Icon name="bx-check-circle" className="me-1" />} Validar
              </button>
            )}
            {isDraft && (
              <button type="button" className="btn btn-success" onClick={() => { publish.reset(); setConfirm('publish') }}>
                <Icon name="bx-send" className="me-1" /> {scheduled ? 'Agendar' : 'Publicar'}
              </button>
            )}
          </>
        }
      />

      {c.status === 'PUBLISHED' && (
        <div className="alert alert-warning">
          <Icon name="bx-error" className="me-1" />
          A editar o layout activo em produção. As alterações serão publicadas imediatamente após validação.
        </div>
      )}
      {c.status === 'SCHEDULED' && (
        <div className="alert alert-info">
          <Icon name="bx-time-five" className="me-1" />
          A editar uma campanha agendada. As alterações são validadas antes de serem guardadas.
        </div>
      )}
      {c.status === 'ARCHIVED' && (
        <div className="alert alert-secondary">
          <Icon name="bx-lock-alt" className="me-1" />
          Campanhas arquivadas não são editáveis. Para alterar esta campanha, duplique-a como novo rascunho.
        </div>
      )}

      <div className="row">
        <div className="col-xxl-7">
          <DetailsCard
            key={`${c.version}:${c.updatedAt}`}
            campaign={c}
            editable={editable}
            onReload={() => void query.refetch()}
            onLiveErrors={setLiveErrors}
          />
          {liveErrors && liveErrors.length > 0 && (
            <div className="alert alert-danger mb-3" role="alert">
              <div className="d-flex align-items-center justify-content-between mb-2">
                <strong>
                  <Icon name="bx-error-circle" className="me-1" />
                  Edição rejeitada pela validação ({liveErrors.length} erro(s)):
                </strong>
                <button type="button" className="btn-close" aria-label="Fechar" onClick={() => setLiveErrors(null)} />
              </div>
              <ul className="mb-0 ps-3 fs-13">
                {liveErrors.map((issue, idx) => (
                  <li key={idx}>
                    <span className="fw-medium">{issue.message}</span>
                    {(issue.code || issueWhere(issue)) && (
                      <span className="text-muted ms-1 fs-12">
                        ({[issue.code, issueWhere(issue)].filter(Boolean).join(' · ')})
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <SectionsEditorContainer
            campaign={c}
            editable={editable}
            onReload={() => void query.refetch()}
            onLiveErrors={setLiveErrors}
          />
          <BannersEditorContainer
            campaign={c}
            editable={editable}
            onReload={() => void query.refetch()}
            onLiveErrors={setLiveErrors}
          />
        </div>
        <div className="col-xxl-5">
          {validation && <ValidationCard result={validation} onClose={() => setValidation(null)} />}
          <PreviewCard campaign={c} />
        </div>
      </div>

      <ConfirmModal
        open={confirm === 'publish'}
        title={scheduled ? 'Agendar campanha' : 'Publicar campanha'}
        tone="success"
        confirmLabel={scheduled ? 'Agendar' : 'Publicar agora'}
        message={
          <>
            {c.isDefault
              ? 'Este layout passa a ser o padrão e substitui o layout padrão publicado.'
              : scheduled
                ? `A campanha fica agendada e entra em vigor a ${formatDateTime(c.startsAt)} (até ${formatDateTime(c.endsAt)}).`
                : `A campanha entra em vigor imediatamente, até ${formatDateTime(c.endsAt)}.`}{' '}
            A página inicial da Store App muda sem actualização da app. A publicação é bloqueada se a validação tiver erros.
          </>
        }
        pending={publish.isPending}
        error={publish.error instanceof ApiError && publish.error.code === 'CAMPAIGN_INVALID' ? null : publish.error}
        onClose={() => setConfirm(null)}
        onConfirm={() => publish.mutate(undefined)}
      />
      <ConfirmModal
        open={confirm === 'archive'}
        title="Arquivar campanha"
        tone="dark"
        confirmLabel="Arquivar"
        message="A campanha deixa de ser servida. Campanhas arquivadas não podem ser editadas (apenas duplicadas)."
        pending={archive.isPending}
        error={archive.error}
        onClose={() => setConfirm(null)}
        onConfirm={() => archive.mutate(undefined)}
      />
    </>
  )
}

function extractCampaignErrors(err: unknown): ValidationIssue[] | null {
  if (err instanceof ApiError && err.code === 'CAMPAIGN_INVALID' && Array.isArray(err.details.errors)) {
    return err.details.errors as ValidationIssue[]
  }
  return null
}

function DetailsCard({
  campaign,
  editable,
  onReload,
  onLiveErrors,
}: {
  campaign: Campaign
  editable: boolean
  onReload: () => void
  onLiveErrors: (errors: ValidationIssue[] | null) => void
}) {
  const qc = useQueryClient()
  const [value, setValue] = useState(() => detailsFrom(campaign))
  const [touched, setTouched] = useState(false)
  const original = JSON.stringify(detailsFrom(campaign))
  const dirty = JSON.stringify(value) !== original

  const save = useApiMutation(() => campaignsApi.update(campaign.id, { ...detailsToRequest(value), version: campaign.version }), {
    invalidate: [['campaigns'], ['campaign-resolve', campaign.id]],
    refreshOnConflict: false,
    success: 'Detalhes guardados.',
    onSuccess: (updated) => {
      onLiveErrors(null)
      qc.setQueryData(['campaigns', 'detail', campaign.id], updated)
    },
    onError: (err) => {
      const issues = extractCampaignErrors(err)
      if (issues) onLiveErrors(issues)
    },
  })

  const isInvalidError = save.error instanceof ApiError && save.error.code === 'CAMPAIGN_INVALID'
  const isConflictError = save.error instanceof ApiError && save.error.code === 'CONCURRENT_MODIFICATION'

  return (
    <Card
      title="Detalhes"
      actions={
        editable && (
          <button
            type="button"
            className="btn btn-sm btn-primary"
            disabled={!dirty || save.isPending}
            onClick={() => {
              setTouched(true)
              if (Object.keys(detailsProblems(value)).length === 0) save.mutate(undefined)
            }}
          >
            {save.isPending && <span className="spinner-border spinner-border-sm me-1" />}
            Guardar detalhes
          </button>
        )
      }
    >
      <ConflictBanner
        error={save.error}
        onReload={() => {
          save.reset()
          onReload()
        }}
      />
      <CampaignDetailsFields
        value={value}
        onChange={setValue}
        touched={touched}
        error={isInvalidError || isConflictError ? null : save.error}
        disabled={!editable}
      />
      <div className="text-muted fs-12 mt-3">
        Criada {formatDateTime(campaign.createdAt)} · actualizada {formatDateTime(campaign.updatedAt)}
        {campaign.updatedById && ` por ${shortId(campaign.updatedById)}`}
        {campaign.publishedAt && ` · publicada ${formatDateTime(campaign.publishedAt)}`}
      </div>
    </Card>
  )
}

function SectionsEditorContainer({
  campaign,
  editable,
  onReload,
  onLiveErrors,
}: {
  campaign: Campaign
  editable: boolean
  onReload: () => void
  onLiveErrors: (errors: ValidationIssue[] | null) => void
}) {
  const qc = useQueryClient()
  const save = useApiMutation((sections: Campaign['sections']) => campaignsApi.replaceSections(campaign.id, sections, campaign.version), {
    invalidate: [['campaigns', 'detail', campaign.id], ['campaign-resolve', campaign.id]],
    refreshOnConflict: false,
    success: 'Secções guardadas.',
    onSuccess: (updated) => {
      onLiveErrors(null)
      qc.setQueryData(['campaigns', 'detail', campaign.id], updated)
    },
    onError: (err) => {
      const issues = extractCampaignErrors(err)
      if (issues) onLiveErrors(issues)
    },
  })
  const isInvalidError = save.error instanceof ApiError && save.error.code === 'CAMPAIGN_INVALID'
  const isConflictError = save.error instanceof ApiError && save.error.code === 'CONCURRENT_MODIFICATION'
  return (
    <>
      <ConflictBanner
        error={save.error}
        onReload={() => {
          save.reset()
          onReload()
        }}
      />
      <SectionsEditor
        key={`${campaign.version}:${JSON.stringify(campaign.sections)}`}
        sections={campaign.sections}
        editable={editable}
        pending={save.isPending}
        error={isInvalidError || isConflictError ? null : save.error}
        onSave={(s) => save.mutate(s)}
      />
    </>
  )
}

function BannersEditorContainer({
  campaign,
  editable,
  onReload,
  onLiveErrors,
}: {
  campaign: Campaign
  editable: boolean
  onReload: () => void
  onLiveErrors: (errors: ValidationIssue[] | null) => void
}) {
  const qc = useQueryClient()
  const save = useApiMutation((banners: Campaign['banners']) => campaignsApi.replaceBanners(campaign.id, banners, campaign.version), {
    invalidate: [['campaigns', 'detail', campaign.id], ['campaign-resolve', campaign.id]],
    refreshOnConflict: false,
    success: 'Banners guardados.',
    onSuccess: (updated) => {
      onLiveErrors(null)
      qc.setQueryData(['campaigns', 'detail', campaign.id], updated)
    },
    onError: (err) => {
      const issues = extractCampaignErrors(err)
      if (issues) onLiveErrors(issues)
    },
  })
  const isInvalidError = save.error instanceof ApiError && save.error.code === 'CAMPAIGN_INVALID'
  const isConflictError = save.error instanceof ApiError && save.error.code === 'CONCURRENT_MODIFICATION'
  return (
    <>
      <ConflictBanner
        error={save.error}
        onReload={() => {
          save.reset()
          onReload()
        }}
      />
      <BannersEditor
        key={`${campaign.version}:${JSON.stringify(campaign.banners)}`}
        banners={campaign.banners}
        editable={editable}
        pending={save.isPending}
        error={isInvalidError || isConflictError ? null : save.error}
        onSave={(b) => save.mutate(b)}
      />
    </>
  )
}

function issueWhere(i: ValidationIssue): string {
  const parts: string[] = []
  if (i.variant) parts.push(variantLabel(i.variant))
  if (i.sectionType) parts.push(sectionLabel(i.sectionType))
  if (i.bannerPosition !== null && i.bannerPosition !== undefined) parts.push(`banner #${i.bannerPosition + 1}`)
  return parts.join(' · ')
}

function ValidationCard({ result, onClose }: { result: CampaignValidation; onClose: () => void }) {
  const ok = result.errors.length === 0
  return (
    <Card
      title={
        <span className={ok ? 'text-success' : 'text-danger'}>
          <Icon name={ok ? 'bx-check-circle' : 'bx-error-circle'} className="me-1" />
          {ok ? 'Pronta a publicar' : `${result.errors.length} erro(s) bloqueiam a publicação`}
        </span>
      }
      actions={
        <button type="button" className="btn-close" aria-label="Fechar" onClick={onClose} />
      }
    >
      {result.errors.length === 0 && result.warnings.length === 0 && <p className="mb-0 text-muted">Sem erros nem avisos.</p>}
      {[...result.errors.map((i) => ['danger', i] as const), ...result.warnings.map((i) => ['warning', i] as const)].map(([tone, i], idx) => (
        <div key={idx} className={`alert alert-${tone} py-2 mb-2 fs-13`}>
          <div className="fw-medium">{i.message}</div>
          <div className="fs-12 opacity-75">
            {i.code}
            {issueWhere(i) && ` · ${issueWhere(i)}`}
          </div>
        </div>
      ))}
    </Card>
  )
}

function PreviewCard({ campaign }: { campaign: Campaign }) {
  const [tab, setTab] = useState<'web' | 'qr'>('web')
  return (
    <Card title="Pré-visualização" actions={<Tabs value={tab} onChange={setTab} options={[{ value: 'web', label: 'Web' }, { value: 'qr', label: 'No telemóvel (QR)' }]} />}>
      {tab === 'web' ? <WebPreview campaign={campaign} /> : <QrPreview campaign={campaign} />}
    </Card>
  )
}

function SimulationControls({
  variant,
  setVariant,
  at,
  setAt,
  children,
}: {
  variant: LayoutVariant | ''
  setVariant: (v: LayoutVariant | '') => void
  at: string
  setAt: (v: string) => void
  children?: ReactNode
}) {
  return (
    <div className="row g-2 mb-3">
      <div className="col-sm-6">
        <label className="form-label fs-13 mb-1">Variante simulada</label>
        <select className="form-select form-select-sm" value={variant} onChange={(e) => setVariant(e.target.value as LayoutVariant | '')}>
          <option value="">Automática</option>
          <option value="CONTROL">{variantLabel('CONTROL')}</option>
          <option value="VARIANT_B">{variantLabel('VARIANT_B')}</option>
        </select>
      </div>
      <div className="col-sm-6">
        <label className="form-label fs-13 mb-1">Momento simulado (Luanda)</label>
        <input type="datetime-local" className="form-control form-control-sm" value={at} onChange={(e) => setAt(e.target.value)} />
      </div>
      {children}
    </div>
  )
}

function WebPreview({ campaign }: { campaign: Campaign }) {
  const [variant, setVariant] = useState<LayoutVariant | ''>('')
  const [at, setAt] = useState('')
  const [appVersion, setAppVersion] = useState('')
  const [userId, setUserId] = useState('')
  const [params, setParams] = useState<ResolveParams>({})

  const resolve = useQuery({
    queryKey: ['campaign-resolve', campaign.id, params],
    queryFn: () => campaignsApi.resolve(campaign.id, params),
    retry: false,
  })

  return (
    <>
      <SimulationControls variant={variant} setVariant={setVariant} at={at} setAt={setAt}>
        <div className="col-sm-4">
          <label className="form-label fs-13 mb-1">Versão da app</label>
          <input type="number" min={1} className="form-control form-control-sm" placeholder="mais recente" value={appVersion} onChange={(e) => setAppVersion(e.target.value)} />
        </div>
        <div className="col-sm-8">
          <label className="form-label fs-13 mb-1">ID de utilizador (opcional)</label>
          <input className="form-control form-control-sm" placeholder="UUID do comprador" value={userId} onChange={(e) => setUserId(e.target.value.trim())} />
        </div>
        <div className="col-12 d-flex gap-2">
          <button
            type="button"
            className="btn btn-sm btn-soft-primary"
            onClick={() =>
              setParams({
                variant: variant || undefined,
                at: localInputToInstant(at) ?? undefined,
                appVersion: appVersion ? Number(appVersion) : undefined,
                userId: userId || undefined,
              })
            }
          >
            <Icon name="bx-refresh" className={resolve.isFetching ? 'bx-spin' : ''} /> Actualizar pré-visualização
          </button>
          <span className="text-muted fs-12 align-self-center">Mostra a versão guardada da campanha.</span>
        </div>
      </SimulationControls>
      {resolve.isLoading ? (
        <Loading />
      ) : resolve.error ? (
        <ErrorAlert error={resolve.error} onRetry={() => void resolve.refetch()} />
      ) : resolve.data ? (
        <PhonePreview data={resolve.data} />
      ) : null}
    </>
  )
}

function QrPreview({ campaign }: { campaign: Campaign }) {
  const [variant, setVariant] = useState<LayoutVariant | ''>('')
  const [at, setAt] = useState('')
  const [preview, setPreview] = useState<PreviewResponse | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const create = useApiMutation(() => campaignsApi.preview(campaign.id, variant || null, localInputToInstant(at)), { onSuccess: setPreview })

  useEffect(() => {
    if (!preview) return
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [preview])

  const remaining = preview ? Math.max(0, Math.floor((new Date(preview.expiresAt).getTime() - now) / 1000)) : 0

  return (
    <>
      <p className="text-muted fs-13">
        Gera um token de pré-visualização (30 min). Abra a Store App com uma conta de administrador e leia o QR: a página inicial mostra
        esta campanha com a faixa “PRÉ-VISUALIZAÇÃO” e sem registo de analytics.
      </p>
      <SimulationControls variant={variant} setVariant={setVariant} at={at} setAt={setAt} />
      {create.error !== null && <ErrorAlert error={create.error} />}
      <button type="button" className="btn btn-primary mb-3" disabled={create.isPending} onClick={() => create.mutate(undefined)}>
        {create.isPending ? <Spinner small /> : <Icon name="bx-qr" className="me-1" />} Gerar QR de pré-visualização
      </button>
      {preview && (
        <div className="text-center border rounded p-3">
          <img src={`data:image/png;base64,${preview.qrCodePngBase64}`} alt="QR de pré-visualização" width={220} height={220} className="mb-2" />
          <div className="d-flex align-items-center justify-content-center gap-2 mb-2">
            <code className="fs-12 text-break">{preview.deepLink}</code>
            <CopyButton value={preview.deepLink} />
          </div>
          <div className={remaining > 0 ? 'text-muted fs-13' : 'text-danger fs-13'}>
            {remaining > 0
              ? `Expira em ${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')} (${formatDateTime(preview.expiresAt)})`
              : 'Token expirado — gere um novo.'}
          </div>
        </div>
      )}
    </>
  )
}
