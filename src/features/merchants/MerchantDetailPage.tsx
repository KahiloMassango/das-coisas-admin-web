import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { ApiError } from '../../api/client'
import { merchantsApi } from '../../api/endpoints'
import { hasRole } from '../../api/session'
import type { MerchantDetail, MerchantStatus } from '../../api/types'
import { useAuth } from '../../auth/context'
import { ConfirmModal, Modal } from '../../components/ui/Modal'
import { Badge, Card, CopyButton, ErrorAlert, Icon, KeyValue, Loading, PageTitle, StatusBadge } from '../../components/ui/basics'
import { inputCls } from '../../components/ui/helpers'
import { useApiMutation } from '../../components/ui/mutation'
import { formatDateTime, formatIban, formatPercent, fullName, normalizeIban, toNumber } from '../../lib/format'
import { personTypeLabel, weekdayLabel } from '../../lib/labels'
import { MerchantEditModal } from './MerchantEditModal'

interface Transition {
  to: MerchantStatus
  label: string
  icon: string
  tone: 'success' | 'danger' | 'warning'
  reasonRequired: boolean
  reasonLabel: string
  message: string
}

/** Spec 7.4: PENDING → APPROVED | REJECTED, APPROVED → SUSPENDED, SUSPENDED → APPROVED. */
function transitionsFor(status: MerchantStatus): Transition[] {
  switch (status) {
    case 'PENDING':
      return [
        { to: 'APPROVED', label: 'Aprovar', icon: 'bx-check-circle', tone: 'success', reasonRequired: false, reasonLabel: 'Nota de aprovação (opcional)', message: 'A loja passa a poder publicar produtos e receber encomendas.' },
        { to: 'REJECTED', label: 'Rejeitar', icon: 'bx-x', tone: 'danger', reasonRequired: true, reasonLabel: 'Motivo da rejeição', message: 'O comerciante é notificado e pode corrigir e voltar a submeter.' },
      ]
    case 'APPROVED':
      return [
        { to: 'SUSPENDED', label: 'Suspender', icon: 'bx-pause-circle', tone: 'danger', reasonRequired: true, reasonLabel: 'Motivo da suspensão', message: 'Os produtos da loja deixam de aparecer na pesquisa e na página inicial.' },
      ]
    case 'SUSPENDED':
      return [
        { to: 'APPROVED', label: 'Reactivar', icon: 'bx-play-circle', tone: 'success', reasonRequired: false, reasonLabel: 'Nota (opcional)', message: 'A loja volta a ficar visível e a receber encomendas.' },
      ]
    default:
      return []
  }
}

export function MerchantDetailPage() {
  const { id = '' } = useParams()
  const { user } = useAuth()
  const isSuper = hasRole(user, 'SUPER_USER')
  const [transition, setTransition] = useState<Transition | null>(null)
  const [commissionOpen, setCommissionOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)

  const query = useQuery({ queryKey: ['merchants', 'detail', id], queryFn: () => merchantsApi.get(id) })

  const statusMutation = useApiMutation(
    ({ to, reason }: { to: MerchantStatus; reason: string }) => merchantsApi.updateStatus(id, to, reason),
    {
      invalidate: [['merchants']],
      success: (m) => `Estado da loja actualizado: ${m.status}.`,
      onSuccess: () => setTransition(null),
    },
  )

  if (query.isLoading) return <Loading />
  if (query.error || !query.data) return <ErrorAlert error={query.error} onRetry={() => void query.refetch()} />
  const m = query.data

  return (
    <>
      <PageTitle
        title={m.storeName}
        subtitle={
          <span className="d-inline-flex align-items-center gap-2">
            <StatusBadge kind="merchant" value={m.status} />
            {m.slug && <span>/{m.slug}</span>}
          </span>
        }
        crumbs={[{ label: 'Painel', to: '/' }, { label: 'Lojas', to: '/merchants' }, { label: m.storeName }]}
        actions={
          <>
            <button type="button" className="btn btn-primary" onClick={() => setEditOpen(true)}>
              <Icon name="bx-edit" className="me-1" /> Editar loja
            </button>
            {transitionsFor(m.status).map((t) => (
              <button key={t.to} type="button" className={`btn btn-${t.tone}`} onClick={() => { statusMutation.reset(); setTransition(t) }}>
                <Icon name={t.icon} className="me-1" />
                {t.label}
              </button>
            ))}
          </>
        }
      />

      {m.status === 'REJECTED' && m.rejectionReason && (
        <div className="alert alert-danger">
          <strong>Motivo da rejeição:</strong> {m.rejectionReason}
        </div>
      )}
      {m.status === 'SUSPENDED' && m.rejectionReason && (
        <div className="alert alert-dark">
          <strong>Motivo da suspensão:</strong> {m.rejectionReason}
        </div>
      )}
      {m.approvalNote && <div className="alert alert-info">Nota: {m.approvalNote}</div>}

      <div className="row">
        <div className="col-xl-8">
          <Card title="Dados da loja">
            <div className="d-flex gap-3 mb-3">
              {m.logoUrl ? (
                <img src={m.logoUrl} alt="" className="avatar-lg rounded border object-fit-cover" />
              ) : (
                <div className="avatar-lg rounded bg-light d-flex align-items-center justify-content-center">
                  <Icon name="bx-store" className="fs-32 text-muted" />
                </div>
              )}
              <div className="min-w-0">
                <h5 className="mb-1">{m.storeName}</h5>
                <p className="text-muted mb-0 fs-13">{m.description || 'Sem descrição.'}</p>
              </div>
            </div>
            <div className="row">
              <div className="col-md-6">
                <KeyValue
                  items={[
                    ['Tipo', personTypeLabel(m.personType)],
                    ['NIF', m.nif],
                    ['Telefone', m.phoneNumber],
                    ['WhatsApp', m.whatsappNumber],
                    ['Email', m.email],
                  ]}
                />
              </div>
              <div className="col-md-6">
                <KeyValue
                  items={[
                    ['A aceitar encomendas', m.isAcceptingOrders ? 'Sim' : 'Não'],
                    ['Avaliação', `${toNumber(m.averageRating)?.toFixed(2) ?? '—'} (${m.reviewCount})`],
                    ['Seguidores', m.followerCount],
                    ['Submetida em', formatDateTime(m.submittedAt)],
                    ['Aprovada em', formatDateTime(m.approvedAt)],
                  ]}
                />
              </div>
            </div>
          </Card>

          <div className="row">
            <div className="col-md-6">
              <Card title="Endereço de recolha" className="h-100">
                {m.pickupAddress ? (
                  <KeyValue
                    items={[
                      ['Província', m.pickupAddress.province],
                      ['Município', m.pickupAddress.municipality],
                      ['Bairro', m.pickupAddress.neighborhood],
                      ['Rua', m.pickupAddress.street],
                      ['Edifício', m.pickupAddress.building],
                      ['Referência', m.pickupAddress.reference],
                      [
                        'Coordenadas',
                        m.pickupAddress.latitude !== null && m.pickupAddress.longitude !== null ? (
                          <a
                            href={`https://www.openstreetmap.org/?mlat=${m.pickupAddress.latitude}&mlon=${m.pickupAddress.longitude}#map=17/${m.pickupAddress.latitude}/${m.pickupAddress.longitude}`}
                            target="_blank"
                            rel="noreferrer"
                          >
                            {m.pickupAddress.latitude}, {m.pickupAddress.longitude} <Icon name="bx-link-external" />
                          </a>
                        ) : (
                          '—'
                        ),
                      ],
                    ]}
                  />
                ) : (
                  <p className="text-muted mb-0">Ainda não definido.</p>
                )}
              </Card>
            </div>
            <div className="col-md-6">
              <Card title="Horário de funcionamento" className="h-100">
                {m.openingHours.length === 0 ? (
                  <p className="text-muted mb-0">Sem horário definido.</p>
                ) : (
                  <KeyValue
                    items={[...m.openingHours]
                      .sort((a, b) => a.dayOfWeek - b.dayOfWeek || a.opensAt.localeCompare(b.opensAt))
                      .map((h) => [weekdayLabel(h.dayOfWeek), `${h.opensAt.slice(0, 5)} – ${h.closesAt.slice(0, 5)}`])}
                  />
                )}
              </Card>
            </div>
          </div>
        </div>

        <div className="col-xl-4">
          <Card
            title="Comissão"
            actions={
              isSuper ? (
                <button type="button" className="btn btn-sm btn-soft-primary" onClick={() => setCommissionOpen(true)}>
                  <Icon name="bx-edit" /> Alterar
                </button>
              ) : undefined
            }
          >
            <h2 className="mb-1">{formatPercent(m.commissionRate, 2)}</h2>
            <p className="text-muted fs-13 mb-0">
              Aplica-se a encomendas futuras; encomendas existentes mantêm a taxa calculada no checkout.
              {!isSuper && ' Apenas super utilizadores podem alterar a comissão.'}
            </p>
          </Card>
          <Card
            title="Dados Bancários (IBAN)"
            actions={
              m.iban ? (
                <CopyButton value={normalizeIban(m.iban)} label="Copiar IBAN" />
              ) : (
                <Badge tone="warning">IBAN não configurado</Badge>
              )
            }
          >
            <KeyValue
              items={[
                ['IBAN', m.iban ? <code key="iban">{formatIban(m.iban)}</code> : '—'],
                ['Titular da conta', m.ibanHolderName],
                ['Banco', m.bankName],
              ]}
            />
          </Card>
          <Card title="Responsável">
            <KeyValue
              items={[
                ['Nome', fullName(m.ownerFirstName, m.ownerLastName)],
                ['Telefone', m.ownerPhoneNumber],
                ['Email', m.ownerEmail],
              ]}
            />
          </Card>
          <Card title="Atalhos">
            <div className="d-grid gap-2">
              <Link className="btn btn-light text-start" to={`/settlements?merchantId=${m.id}`}>
                <Icon name="bx-wallet" className="me-1" /> Liquidações da loja
              </Link>
              <Link className="btn btn-light text-start" to={`/reviews?merchantId=${m.id}`}>
                <Icon name="bx-star" className="me-1" /> Avaliações dos produtos
              </Link>
            </div>
          </Card>
          <p className="text-muted fs-12">
            Criada em {formatDateTime(m.createdAt)} · actualizada em {formatDateTime(m.updatedAt)} · v{m.version}
          </p>
        </div>
      </div>

      <ConfirmModal
        open={!!transition}
        title={transition ? `${transition.label} loja` : ''}
        message={transition?.message}
        confirmLabel={transition?.label}
        tone={transition?.tone}
        textLabel={transition?.reasonLabel}
        textRequired={transition?.reasonRequired}
        pending={statusMutation.isPending}
        error={statusMutation.error}
        onClose={() => setTransition(null)}
        onConfirm={(reason) => transition && statusMutation.mutate({ to: transition.to, reason })}
      />

      {isSuper && <CommissionModal open={commissionOpen} merchant={m} onClose={() => setCommissionOpen(false)} />}
      {editOpen && (
        <MerchantEditModal
          key={`${m.id}:${m.version}`}
          open={editOpen}
          merchant={m}
          onClose={() => setEditOpen(false)}
          onReload={() => void query.refetch()}
        />
      )}
    </>
  )
}

function CommissionModal({ open, merchant, onClose }: { open: boolean; merchant: MerchantDetail; onClose: () => void }) {
  const current = (toNumber(merchant.commissionRate) ?? 0) * 100
  const [percent, setPercent] = useState(String(Number(current.toFixed(2))))
  const mutation = useApiMutation((rate: string) => merchantsApi.updateCommission(merchant.id, rate), {
    invalidate: [['merchants']],
    success: 'Comissão actualizada.',
    onSuccess: onClose,
  })
  const value = Number(percent.replace(',', '.'))
  const invalid = !Number.isFinite(value) || value < 0 || value > 50 || percent.trim() === ''
  const serverField = mutation.error instanceof ApiError ? mutation.error.fieldErrors.commissionRate : undefined

  return (
    <Modal
      open={open}
      title="Alterar comissão"
      onClose={onClose}
      onSubmit={() => !invalid && mutation.mutate((value / 100).toFixed(4))}
      footer={
        <>
          <button type="button" className="btn btn-light" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="btn btn-primary" disabled={invalid || mutation.isPending}>
            Guardar
          </button>
        </>
      }
    >
      <label className="form-label">Taxa de comissão (%)</label>
      <div className="input-group">
        <input
          type="number"
          step="0.01"
          min={0}
          max={50}
          className={inputCls(invalid ? 'x' : serverField)}
          value={percent}
          onChange={(e) => setPercent(e.target.value)}
          autoFocus
        />
        <span className="input-group-text">%</span>
        <div className="invalid-feedback">{serverField ?? 'Entre 0 e 50 %.'}</div>
      </div>
      <div className="form-text">Entre 0 % e 50 %. Afecta apenas as próximas encomendas desta loja.</div>
      {mutation.error !== null && !serverField && <div className="mt-3"><ErrorAlert error={mutation.error} /></div>}
    </Modal>
  )
}
