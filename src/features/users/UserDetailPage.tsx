import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ApiError } from '../../api/client'
import { usersApi } from '../../api/endpoints'
import type { AdminUserDetail } from '../../api/types'
import { useAuth } from '../../auth/context'
import { ConfirmModal } from '../../components/ui/Modal'
import {
  Badge,
  Card,
  CopyButton,
  Empty,
  ErrorAlert,
  Icon,
  KeyValue,
  Loading,
  PageTitle,
  Pagination,
  StatTile,
  StatusBadge,
  Tabs,
} from '../../components/ui/basics'
import { useApiMutation } from '../../components/ui/mutation'
import { formatDateTime, formatIban, formatMoney, formatPercent, fullName, shortId } from '../../lib/format'
import { appLabel, paymentMethodLabel, roleLabel, vehicleLabel } from '../../lib/labels'

type DetailTab = 'overview' | 'orders' | 'reviews'

export function UserDetailPage() {
  const { id = '' } = useParams()
  const { user: currentUser } = useAuth()
  const [tab, setTab] = useState<DetailTab>('overview')
  const [ordersPage, setOrdersPage] = useState(0)
  const [reviewsPage, setReviewsPage] = useState(0)
  const [confirmToggle, setConfirmToggle] = useState(false)

  const query = useQuery({
    queryKey: ['users', 'detail', id],
    queryFn: () => usersApi.get(id),
    retry: (count, err) => !(err instanceof ApiError && err.status === 404) && count < 2,
  })

  const statusMutation = useApiMutation((isActive: boolean) => usersApi.updateStatus(id, isActive), {
    invalidate: [['users']],
    success: (u) => (u.isActive ? 'Utilizador activado.' : 'Utilizador desactivado.'),
    onSuccess: () => setConfirmToggle(false),
  })

  if (query.isLoading) return <Loading />
  if (query.error instanceof ApiError && query.error.status === 404) {
    return (
      <Card>
        <Empty icon="bx-user-x" title="Utilizador não encontrado">
          <Link to="/users" className="btn btn-sm btn-primary mt-2">
            Voltar aos utilizadores
          </Link>
        </Empty>
      </Card>
    )
  }
  if (query.error || !query.data) return <ErrorAlert error={query.error} onRetry={() => void query.refetch()} />

  const u = query.data
  const displayName = fullName(u.firstName, u.lastName)
  const isSelf = currentUser?.id === u.id

  return (
    <>
      <PageTitle
        title={displayName === '—' ? u.phoneNumber : displayName}
        subtitle={
          <span className="d-inline-flex flex-wrap align-items-center gap-2">
            <StatusBadge kind="active" value={u.isActive} />
            {u.roles.map((r) => (
              <Badge key={r} tone="secondary">
                {roleLabel(r)}
              </Badge>
            ))}
            {u.mustChangePassword && <Badge tone="warning">Alteração de senha obrigatória</Badge>}
          </span>
        }
        crumbs={[{ label: 'Painel', to: '/' }, { label: 'Utilizadores', to: '/users' }, { label: displayName === '—' ? shortId(u.id) : displayName }]}
        actions={
          <button
            type="button"
            className={`btn ${u.isActive ? 'btn-danger' : 'btn-success'}`}
            disabled={isSelf}
            title={isSelf ? 'Não pode alterar o estado da sua própria conta.' : undefined}
            onClick={() => {
              statusMutation.reset()
              setConfirmToggle(true)
            }}
          >
            <Icon name={u.isActive ? 'bx-block' : 'bx-check-circle'} className="me-1" />
            {u.isActive ? 'Desactivar conta' : 'Activar conta'}
          </button>
        }
      />

      <div className="row g-3 mb-3">
        <div className="col-6 col-md-3">
          <StatTile
            icon="bx-receipt"
            label="Encomendas"
            value={u.activity.totalOrders}
            tone="primary"
            hint={`${u.activity.paidOrders} pagas · ${u.activity.completedOrders} concluídas`}
          />
        </div>
        <div className="col-6 col-md-3">
          <StatTile
            icon="bx-wallet"
            label="Total gasto"
            value={formatMoney(u.activity.totalSpent)}
            tone="success"
            hint={u.activity.lastOrderAt ? `Última: ${formatDateTime(u.activity.lastOrderAt)}` : 'Sem encomendas'}
          />
        </div>
        <div className="col-6 col-md-3">
          <StatTile
            icon="bx-x-circle"
            label="Canceladas"
            value={u.activity.cancelledOrders}
            tone={u.activity.cancelledOrders > 0 ? 'danger' : 'secondary'}
            hint={`${u.activity.activeCartItemCount} artigo(s) no carrinho`}
          />
        </div>
        <div className="col-6 col-md-3">
          <StatTile
            icon="bx-star"
            label="Avaliações"
            value={u.activity.reviewCount}
            tone="info"
            hint={`${u.activity.wishlistCount} favoritos · ${u.activity.followedStoresCount} lojas seguidas`}
          />
        </div>
      </div>

      <div className="row g-3 mb-3">
        <div className="col-xl-4">
          <Card title="Conta">
            <div className="d-flex align-items-center gap-3 mb-3">
              {u.imageUrl ? (
                <img src={u.imageUrl} alt="" className="avatar-md rounded-circle border object-fit-cover" />
              ) : (
                <div className="avatar-md rounded-circle bg-primary bg-opacity-10 d-flex align-items-center justify-content-center">
                  <span className="fw-bold text-primary">{(u.firstName ?? u.phoneNumber ?? '?').slice(0, 1).toUpperCase()}</span>
                </div>
              )}
              <div className="min-w-0">
                <div className="fw-semibold text-dark">{displayName}</div>
                <div className="d-flex align-items-center gap-2 mt-1">
                  <code className="fs-12 text-muted">{shortId(u.id)}</code>
                  <CopyButton value={u.id} label="UUID" />
                </div>
              </div>
            </div>
            <KeyValue
              items={[
                [
                  'Telefone',
                  <span key="p" className="d-inline-flex align-items-center gap-1">
                    {u.phoneNumber}
                    <Icon name={u.phoneVerified ? 'bx-check-circle' : 'bx-x-circle'} className={u.phoneVerified ? 'text-success' : 'text-muted'} />
                  </span>,
                ],
                [
                  'Email',
                  u.email ? (
                    <span key="e" className="d-inline-flex align-items-center gap-1">
                      {u.email}
                      <Icon name={u.emailVerified ? 'bx-check-circle' : 'bx-x-circle'} className={u.emailVerified ? 'text-success' : 'text-muted'} />
                    </span>
                  ) : (
                    '—'
                  ),
                ],
                ['WhatsApp', u.whatsappNumber],
                ['Último acesso', formatDateTime(u.lastLogin)],
                ['Registado em', formatDateTime(u.createdAt)],
                ['Actualizado em', formatDateTime(u.updatedAt)],
              ]}
            />
          </Card>

          {u.merchantProfile && (
            <Card
              title="Perfil de Comerciante"
              actions={
                <Link to={`/merchants/${u.merchantProfile.merchantProfileId}`} className="btn btn-sm btn-soft-primary">
                  Abrir loja
                </Link>
              }
            >
              <KeyValue
                items={[
                  ['Loja', u.merchantProfile.storeName],
                  ['Slug', u.merchantProfile.slug],
                  ['Estado', <StatusBadge key="ms" kind="merchant" value={u.merchantProfile.status} />],
                  ['Comissão', formatPercent(u.merchantProfile.commissionRate, 2)],
                  ['IBAN', u.merchantProfile.iban ? <code key="mib">{formatIban(u.merchantProfile.iban)}</code> : 'Não configurado'],
                ]}
              />
            </Card>
          )}

          {u.courierProfile && (
            <Card
              title="Perfil de Estafeta"
              actions={
                <Link to={`/couriers/${u.courierProfile.courierProfileId}`} className="btn btn-sm btn-soft-primary">
                  Abrir estafeta
                </Link>
              }
            >
              <KeyValue
                items={[
                  ['Veículo', vehicleLabel(u.courierProfile.vehicleType)],
                  ['Matrícula', u.courierProfile.vehiclePlate],
                  ['Estado', <StatusBadge key="cs" kind="courier" value={u.courierProfile.status} />],
                  ['Disponibilidade', <StatusBadge key="ca" kind="availability" value={u.courierProfile.availability} />],
                ]}
              />
            </Card>
          )}
        </div>

        <div className="col-xl-8">
          <div className="card">
            <div className="card-header pb-0 border-bottom-0">
              <Tabs
                value={tab}
                onChange={setTab}
                options={[
                  { value: 'overview', label: 'Resumo / Moradas & Dispositivos' },
                  { value: 'orders', label: 'Encomendas', count: u.activity.totalOrders },
                  { value: 'reviews', label: 'Avaliações', count: u.activity.reviewCount },
                ]}
              />
            </div>
            <div className="card-body">
              {tab === 'overview' && <UserOverviewTab user={u} />}
              {tab === 'orders' && <UserOrdersTab userId={u.id} page={ordersPage} onPageChange={setOrdersPage} />}
              {tab === 'reviews' && <UserReviewsTab userId={u.id} page={reviewsPage} onPageChange={setReviewsPage} />}
            </div>
          </div>
        </div>
      </div>

      <ConfirmModal
        open={confirmToggle}
        title={u.isActive ? 'Desactivar utilizador' : 'Activar utilizador'}
        tone={u.isActive ? 'danger' : 'success'}
        confirmLabel={u.isActive ? 'Desactivar' : 'Activar'}
        message={
          u.isActive
            ? `A conta de ${displayName === '—' ? u.phoneNumber : displayName} deixará de poder iniciar sessão.`
            : `A conta de ${displayName === '—' ? u.phoneNumber : displayName} voltará a poder iniciar sessão.`
        }
        pending={statusMutation.isPending}
        error={statusMutation.error}
        onClose={() => setConfirmToggle(false)}
        onConfirm={() => statusMutation.mutate(!u.isActive)}
      />
    </>
  )
}

function UserOverviewTab({ user: u }: { user: AdminUserDetail }) {
  return (
    <div className="d-flex flex-column gap-4">
      <div>
        <h6 className="fw-semibold mb-2">Moradas guardadas ({u.addresses.length})</h6>
        {u.addresses.length === 0 ? (
          <p className="text-muted fs-13 mb-0">Nenhuma morada guardada.</p>
        ) : (
          <div className="row g-2">
            {u.addresses.map((a) => (
              <div key={a.userAddressId} className="col-md-6">
                <div className="border rounded p-3 h-100">
                  <div className="d-flex align-items-center justify-content-between gap-2 mb-1">
                    <strong>{a.label || a.neighborhood}</strong>
                    {a.isDefault && <Badge tone="primary">Padrão</Badge>}
                  </div>
                  <div className="fs-13">{a.recipientName} · {a.recipientPhone}</div>
                  <div className="text-muted fs-12 mt-1">
                    {[a.street, a.building, a.neighborhood, a.municipality, a.province].filter(Boolean).join(', ')}
                  </div>
                  {a.reference && <div className="text-muted fs-12">Ref.: {a.reference}</div>}
                  <div className="mt-2 fs-12">
                    <a
                      href={`https://www.openstreetmap.org/?mlat=${a.latitude}&mlon=${a.longitude}#map=17/${a.latitude}/${a.longitude}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {a.latitude.toFixed(5)}, {a.longitude.toFixed(5)} <Icon name="bx-link-external" />
                    </a>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div>
        <h6 className="fw-semibold mb-2">Dispositivos registados ({u.devices.length})</h6>
        {u.devices.length === 0 ? (
          <p className="text-muted fs-13 mb-0">Nenhum dispositivo registado.</p>
        ) : (
          <div className="table-responsive border rounded">
            <table className="table table-sm align-middle mb-0">
              <thead className="bg-light-subtle">
                <tr>
                  <th>Aplicação</th>
                  <th>Plataforma</th>
                  <th>Versão</th>
                  <th>Fuso horário</th>
                  <th>Última actividade</th>
                </tr>
              </thead>
              <tbody>
                {u.devices.map((d) => (
                  <tr key={d.id}>
                    <td className="fw-medium">{appLabel(d.app)}</td>
                    <td>{d.platform}</td>
                    <td>{d.appVersion ?? '—'}</td>
                    <td>{d.timezone}</td>
                    <td className="text-nowrap fs-13">{formatDateTime(d.lastSeenAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="row g-3">
        <div className="col-md-6">
          <h6 className="fw-semibold mb-2">Interesses ({u.interests.length})</h6>
          {u.interests.length === 0 ? (
            <p className="text-muted fs-13 mb-0">Sem categorias de interesse registadas.</p>
          ) : (
            <div className="d-flex flex-wrap gap-1">
              {u.interests.map((i) => (
                <Badge key={i.categoryId} tone="primary">
                  {i.categoryName}
                </Badge>
              ))}
            </div>
          )}
        </div>
        <div className="col-md-6">
          <h6 className="fw-semibold mb-2">Preferências de notificação</h6>
          {u.notificationPreferences ? (
            <KeyValue
              items={[
                ['Push de marketing', u.notificationPreferences.marketingPush ? 'Sim' : 'Não'],
                ['Baixas de preço', u.notificationPreferences.priceDropPush ? 'Sim' : 'Não'],
                ['Lembrete de carrinho', u.notificationPreferences.cartReminderPush ? 'Sim' : 'Não'],
                ['Pedido de avaliação', u.notificationPreferences.reviewPromptPush ? 'Sim' : 'Não'],
                ['Horas de silêncio', `${u.notificationPreferences.quietHoursStart} – ${u.notificationPreferences.quietHoursEnd}`],
              ]}
            />
          ) : (
            <p className="text-muted fs-13 mb-0">Sem preferências registadas.</p>
          )}
        </div>
      </div>
    </div>
  )
}

function UserOrdersTab({ userId, page, onPageChange }: { userId: string; page: number; onPageChange: (p: number) => void }) {
  const navigate = useNavigate()
  const query = useQuery({
    queryKey: ['users', 'orders', userId, page],
    queryFn: () => usersApi.orders(userId, { page, size: 20 }),
    placeholderData: keepPreviousData,
  })

  if (query.isLoading) return <Loading />
  if (query.error) return <ErrorAlert error={query.error} onRetry={() => void query.refetch()} />
  if (!query.data || query.data.items.length === 0) return <Empty icon="bx-receipt" title="Sem encomendas" />

  return (
    <>
      <div className="table-responsive">
        <table className="table align-middle mb-0 table-hover table-clickable">
          <thead className="bg-light-subtle">
            <tr>
              <th>Encomenda</th>
              <th>Lojas</th>
              <th>Pagamento</th>
              <th>Estado</th>
              <th className="text-end">Total</th>
              <th>Data</th>
            </tr>
          </thead>
          <tbody>
            {query.data.items.map((o) => (
              <tr key={o.id} onClick={() => navigate(`/orders/${o.id}`)}>
                <td className="fw-medium text-dark">
                  {o.orderNumber}
                  <div className="text-muted fs-12">{o.itemCount} artigo(s)</div>
                </td>
                <td>{o.storeNames.join(', ') || '—'}</td>
                <td>
                  <div>{paymentMethodLabel(o.paymentMethod)}</div>
                  <StatusBadge kind="orderPayment" value={o.paymentStatus} />
                </td>
                <td>
                  <StatusBadge kind="orderFulfillment" value={o.fulfillmentStatus} />
                </td>
                <td className="text-end text-nowrap fw-semibold">{formatMoney(o.grandTotal)}</td>
                <td className="text-nowrap fs-13">{formatDateTime(o.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination page={query.data.page} totalPages={query.data.totalPages} totalItems={query.data.totalItems} onChange={onPageChange} />
    </>
  )
}

function UserReviewsTab({ userId, page, onPageChange }: { userId: string; page: number; onPageChange: (p: number) => void }) {
  const query = useQuery({
    queryKey: ['users', 'reviews', userId, page],
    queryFn: () => usersApi.reviews(userId, { page, size: 20 }),
    placeholderData: keepPreviousData,
  })

  if (query.isLoading) return <Loading />
  if (query.error) return <ErrorAlert error={query.error} onRetry={() => void query.refetch()} />
  if (!query.data || query.data.items.length === 0) return <Empty icon="bx-star" title="Sem avaliações" />

  return (
    <>
      <div className="table-responsive">
        <table className="table align-middle mb-0">
          <thead className="bg-light-subtle">
            <tr>
              <th>Produto</th>
              <th>Loja</th>
              <th>Classificação</th>
              <th>Estado</th>
              <th>Data</th>
            </tr>
          </thead>
          <tbody>
            {query.data.items.map((r) => (
              <tr key={r.id}>
                <td>
                  <div className="fw-medium text-dark">{r.productName}</div>
                  {r.variantLabel && <div className="text-muted fs-12">{r.variantLabel}</div>}
                </td>
                <td>
                  <Link to={`/merchants/${r.merchantProfileId}`}>{r.storeName}</Link>
                </td>
                <td className="text-nowrap">
                  <span className="text-warning">{'★'.repeat(r.rating)}</span>
                  <span className="text-muted">{'★'.repeat(Math.max(0, 5 - r.rating))}</span>
                </td>
                <td>
                  <StatusBadge kind="review" value={r.status} />
                  {r.hiddenReason && <div className="text-muted fs-12">{r.hiddenReason}</div>}
                </td>
                <td className="text-nowrap fs-13">{formatDateTime(r.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination page={query.data.page} totalPages={query.data.totalPages} totalItems={query.data.totalItems} onChange={onPageChange} />
    </>
  )
}
