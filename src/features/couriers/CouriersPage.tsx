import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useEffect, useState, type ChangeEvent } from 'react'
import { useNavigate } from 'react-router'
import { ApiError } from '../../api/client'
import { couriersApi } from '../../api/endpoints'
import type { CourierAvailability, CourierStatus, CreateCourierResponse, VehicleType } from '../../api/types'
import { Modal } from '../../components/ui/Modal'
import { CopyButton, Empty, ErrorAlert, Field, Icon, Loading, PageTitle, Pagination, SearchInput, StatusBadge } from '../../components/ui/basics'
import { inputCls } from '../../components/ui/helpers'
import { useApiMutation } from '../../components/ui/mutation'
import { formatDateTime, fullName } from '../../lib/format'
import { useDebounced, useUrlFilters } from '../../lib/hooks'
import { vehicleLabel } from '../../lib/labels'

const FILTER_KEYS = ['status', 'availability', 'q'] as const
const PHONE_RE = /^(\+244)?9\d{8}$/

export function CouriersPage() {
  const navigate = useNavigate()
  const { values, set, page } = useUrlFilters(FILTER_KEYS)
  const [search, setSearch] = useState(values.q)
  const q = useDebounced(search)
  const [createOpen, setCreateOpen] = useState(false)

  useEffect(() => {
    if (q !== values.q) set({ q })
  }, [q, values.q, set])

  const filters = {
    status: (values.status || undefined) as CourierStatus | undefined,
    availability: (values.availability || undefined) as CourierAvailability | undefined,
    q: q || undefined,
    page,
    size: 20,
  }
  const query = useQuery({
    queryKey: ['couriers', 'list', filters],
    queryFn: () => couriersApi.list(filters),
    placeholderData: keepPreviousData,
  })

  return (
    <>
      <PageTitle
        title="Estafetas"
        subtitle="Contas de estafetas da plataforma (criadas apenas pelo backoffice)."
        crumbs={[{ label: 'Painel', to: '/' }, { label: 'Estafetas' }]}
        actions={
          <button type="button" className="btn btn-primary" onClick={() => setCreateOpen(true)}>
            <Icon name="bx-plus" className="me-1" /> Novo estafeta
          </button>
        }
      />
      <div className="card">
        <div className="card-header d-flex flex-wrap gap-2 align-items-center">
          <select className="form-select form-select-sm w-auto" value={values.status} onChange={(e) => set({ status: e.target.value })}>
            <option value="">Todos os estados</option>
            <option value="ACTIVE">Activos</option>
            <option value="SUSPENDED">Suspensos</option>
          </select>
          <select
            className="form-select form-select-sm w-auto"
            value={values.availability}
            onChange={(e) => set({ availability: e.target.value })}
          >
            <option value="">Qualquer disponibilidade</option>
            <option value="ON_DUTY">Em serviço</option>
            <option value="OFF_DUTY">Fora de serviço</option>
          </select>
          <div className="ms-auto">
            <SearchInput value={search} onChange={setSearch} placeholder="Nome ou telefone…" />
          </div>
        </div>
        {query.isLoading ? (
          <Loading />
        ) : query.error ? (
          <div className="p-3">
            <ErrorAlert error={query.error} onRetry={() => void query.refetch()} />
          </div>
        ) : query.data?.items.length === 0 ? (
          <Empty icon="bx-cycling" title="Nenhum estafeta encontrado" />
        ) : (
          <div className="table-responsive">
            <table className="table align-middle mb-0 table-hover table-centered table-clickable">
              <thead className="bg-light-subtle">
                <tr>
                  <th>Nome</th>
                  <th>Telefone</th>
                  <th>Veículo</th>
                  <th>Estado</th>
                  <th>Disponibilidade</th>
                  <th>Última localização</th>
                  <th>Criado</th>
                </tr>
              </thead>
              <tbody>
                {query.data?.items.map((c) => (
                  <tr key={c.id} onClick={() => navigate(`/couriers/${c.id}`)}>
                    <td>
                      <div className="fw-medium text-dark">{fullName(c.firstName, c.lastName)}</div>
                      {c.mustChangePassword && <span className="badge badge-soft-warning fs-11">Palavra-passe temporária</span>}
                    </td>
                    <td>{c.phoneNumber}</td>
                    <td>
                      {vehicleLabel(c.vehicleType)}
                      {c.vehiclePlate && <span className="text-muted fs-12 ms-1">· {c.vehiclePlate}</span>}
                    </td>
                    <td>
                      <StatusBadge kind="courier" value={c.status} />
                    </td>
                    <td>
                      <StatusBadge kind="availability" value={c.availability} />
                    </td>
                    <td className="text-nowrap">{formatDateTime(c.lastLocationAt)}</td>
                    <td className="text-nowrap">{formatDateTime(c.createdAt)}</td>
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
      {createOpen && <CreateCourierModal onClose={() => setCreateOpen(false)} onOpen={(id) => navigate(`/couriers/${id}`)} />}
    </>
  )
}

function CreateCourierModal({ onClose, onOpen }: { onClose: () => void; onOpen: (id: string) => void }) {
  const [form, setForm] = useState({ firstName: '', lastName: '', phoneNumber: '', vehicleType: 'MOTORCYCLE' as VehicleType, vehiclePlate: '' })
  const [touched, setTouched] = useState(false)
  const [created, setCreated] = useState<CreateCourierResponse | null>(null)
  const mutation = useApiMutation(couriersApi.create, {
    invalidate: [['couriers']],
    onSuccess: (res) => setCreated(res),
  })

  const phone = form.phoneNumber.replace(/\s+/g, '')
  const local = {
    firstName: !form.firstName.trim() ? 'Obrigatório.' : undefined,
    lastName: !form.lastName.trim() ? 'Obrigatório.' : undefined,
    phoneNumber: !PHONE_RE.test(phone) ? 'Telemóvel angolano: 9XXXXXXXX ou +2449XXXXXXXX.' : undefined,
  }
  const server = mutation.error instanceof ApiError ? mutation.error.fieldErrors : {}
  const err = (k: keyof typeof local | 'vehicleType' | 'vehiclePlate') =>
    server[k] ?? (touched ? (local as Record<string, string | undefined>)[k] : undefined)

  const update = (k: keyof typeof form) => (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }))

  if (created) {
    return (
      <Modal
        open
        title="Estafeta criado"
        onClose={onClose}
        footer={
          <>
            <button type="button" className="btn btn-light" onClick={onClose}>
              Fechar
            </button>
            <button type="button" className="btn btn-primary" onClick={() => onOpen(created.courier.id)}>
              Abrir ficha
            </button>
          </>
        }
      >
        <p>
          A conta de <strong>{fullName(created.courier.firstName, created.courier.lastName)}</strong> ({created.courier.phoneNumber}) foi criada.
        </p>
        <div className="alert alert-warning">
          <Icon name="bx-error" className="me-1" />
          Esta palavra-passe temporária é mostrada <strong>apenas uma vez</strong>. Entregue-a ao estafeta; no primeiro acesso
          será obrigado a alterá-la.
        </div>
        <div className="d-flex align-items-center justify-content-between gap-2 p-3 bg-light rounded">
          <span className="temp-password">{created.temporaryPassword}</span>
          <CopyButton value={created.temporaryPassword} />
        </div>
      </Modal>
    )
  }

  return (
    <Modal
      open
      title="Novo estafeta"
      onClose={onClose}
      onSubmit={() => {
        setTouched(true)
        if (Object.values(local).some(Boolean)) return
        mutation.mutate({
          firstName: form.firstName.trim(),
          lastName: form.lastName.trim(),
          phoneNumber: phone,
          vehicleType: form.vehicleType,
          vehiclePlate: form.vehiclePlate.trim() || null,
        })
      }}
      footer={
        <>
          <button type="button" className="btn btn-light" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="btn btn-primary" disabled={mutation.isPending}>
            {mutation.isPending && <span className="spinner-border spinner-border-sm me-1" />}
            Criar conta
          </button>
        </>
      }
    >
      {mutation.error !== null && Object.keys(server).length === 0 && <ErrorAlert error={mutation.error} />}
      <div className="row">
        <div className="col-sm-6">
          <Field label="Nome" required error={err('firstName')}>
            <input className={inputCls(err('firstName'))} maxLength={100} value={form.firstName} onChange={update('firstName')} autoFocus />
          </Field>
        </div>
        <div className="col-sm-6">
          <Field label="Apelido" required error={err('lastName')}>
            <input className={inputCls(err('lastName'))} maxLength={100} value={form.lastName} onChange={update('lastName')} />
          </Field>
        </div>
      </div>
      <Field label="Telemóvel" required error={err('phoneNumber')} hint="Usado como nome de utilizador no Delivery App.">
        <input
          type="tel"
          className={inputCls(err('phoneNumber'))}
          placeholder="9XX XXX XXX"
          value={form.phoneNumber}
          onChange={update('phoneNumber')}
        />
      </Field>
      <div className="row">
        <div className="col-sm-6">
          <Field label="Veículo" required error={err('vehicleType')}>
            <select className={inputCls(err('vehicleType'), 'form-select')} value={form.vehicleType} onChange={update('vehicleType')}>
              <option value="MOTORCYCLE">Mota</option>
              <option value="CAR">Carro</option>
              <option value="BICYCLE">Bicicleta</option>
              <option value="VAN">Carrinha</option>
            </select>
          </Field>
        </div>
        <div className="col-sm-6">
          <Field label="Matrícula" error={err('vehiclePlate')}>
            <input className={inputCls(err('vehiclePlate'))} maxLength={20} value={form.vehiclePlate} onChange={update('vehiclePlate')} />
          </Field>
        </div>
      </div>
    </Modal>
  )
}
