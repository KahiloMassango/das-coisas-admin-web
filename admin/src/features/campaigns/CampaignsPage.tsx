import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { campaignsApi } from '../../api/endpoints'
import type { CampaignStatus } from '../../api/types'
import { Modal } from '../../components/ui/Modal'
import { Badge, Empty, ErrorAlert, Icon, Loading, PageTitle, Pagination, StatusBadge, Tabs } from '../../components/ui/basics'
import { useApiMutation } from '../../components/ui/mutation'
import { formatDateTime } from '../../lib/format'
import { useUrlFilters } from '../../lib/hooks'
import { themeLabel } from '../../lib/labels'
import { CampaignDetailsFields } from './CampaignDetailsForm'
import { detailsFrom, detailsProblems, detailsToRequest, useDetailsState } from './campaignDetails'

const FILTER_KEYS = ['status'] as const

export function CampaignsPage() {
  const navigate = useNavigate()
  const { values, set, page } = useUrlFilters(FILTER_KEYS)
  const status = (values.status || '') as CampaignStatus | ''
  const [createOpen, setCreateOpen] = useState(false)

  const filters = { status: status || undefined, page, size: 20 }
  const query = useQuery({ queryKey: ['campaigns', 'list', filters], queryFn: () => campaignsApi.list(filters), placeholderData: keepPreviousData })

  const duplicate = useApiMutation((id: string) => campaignsApi.duplicate(id), {
    invalidate: [['campaigns']],
    success: 'Campanha duplicada como novo rascunho.',
    toastErrors: true,
    onSuccess: (c) => navigate(`/campaigns/${c.id}`),
  })

  return (
    <>
      <PageTitle
        title="Campanhas"
        subtitle="Layouts da página inicial da Store App: tema, secções por variante A/B e banners — sem actualizar a app."
        crumbs={[{ label: 'Painel', to: '/' }, { label: 'Campanhas' }]}
        actions={
          <button type="button" className="btn btn-primary" onClick={() => setCreateOpen(true)}>
            <Icon name="bx-plus" className="me-1" /> Nova campanha
          </button>
        }
      />
      <div className="card">
        <div className="card-header pb-0 border-bottom-0">
          <Tabs
            value={status}
            onChange={(v) => set({ status: v })}
            options={[
              { value: '', label: 'Todas' },
              { value: 'DRAFT', label: 'Rascunhos' },
              { value: 'SCHEDULED', label: 'Agendadas' },
              { value: 'PUBLISHED', label: 'Publicadas' },
              { value: 'ARCHIVED', label: 'Arquivadas' },
            ]}
          />
        </div>
        {query.isLoading ? (
          <Loading />
        ) : query.error ? (
          <div className="p-3">
            <ErrorAlert error={query.error} onRetry={() => void query.refetch()} />
          </div>
        ) : query.data?.items.length === 0 ? (
          <Empty icon="bx-layout" title="Nenhuma campanha" />
        ) : (
          <div className="table-responsive">
            <table className="table align-middle mb-0 table-hover table-centered table-clickable">
              <thead className="bg-light-subtle">
                <tr>
                  <th>Campanha</th>
                  <th>Tema</th>
                  <th>Estado</th>
                  <th>Janela</th>
                  <th className="text-end">Prioridade</th>
                  <th className="text-end">Layout</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {query.data?.items.map((c) => (
                  <tr key={c.id} onClick={() => navigate(`/campaigns/${c.id}`)}>
                    <td>
                      <div className="fw-medium text-dark">
                        {c.name} {c.isDefault && <Badge tone="primary">padrão</Badge>}
                      </div>
                      <div className="text-muted fs-12">Actualizada {formatDateTime(c.updatedAt)}</div>
                    </td>
                    <td>{themeLabel(c.theme)}</td>
                    <td>
                      <StatusBadge kind="campaign" value={c.status} />
                      {c.publishedAt && <div className="text-muted fs-12">Publicada {formatDateTime(c.publishedAt)}</div>}
                    </td>
                    <td className="fs-13 text-nowrap">
                      {c.isDefault ? (
                        <span className="text-muted">Sem datas</span>
                      ) : (
                        <>
                          <div>{formatDateTime(c.startsAt)}</div>
                          <div className="text-muted">até {formatDateTime(c.endsAt)}</div>
                        </>
                      )}
                    </td>
                    <td className="text-end">{c.priority}</td>
                    <td className="text-end">v{c.layoutVersion}</td>
                    <td className="text-end">
                      <button
                        type="button"
                        className="btn btn-sm btn-light"
                        title="Duplicar como rascunho"
                        disabled={duplicate.isPending}
                        onClick={(e) => {
                          e.stopPropagation()
                          duplicate.mutate(c.id)
                        }}
                      >
                        <Icon name="bx-duplicate" />
                      </button>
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
      {createOpen && <CreateCampaignModal onClose={() => setCreateOpen(false)} onCreated={(id) => navigate(`/campaigns/${id}`)} />}
    </>
  )
}

function CreateCampaignModal({ onClose, onCreated }: { onClose: () => void; onCreated: (id: string) => void }) {
  const state = useDetailsState(detailsFrom(null))
  const mutation = useApiMutation(campaignsApi.create, {
    invalidate: [['campaigns']],
    success: 'Rascunho criado. Adicione secções e banners.',
    onSuccess: (c) => onCreated(c.id),
  })
  return (
    <Modal
      open
      size="lg"
      title="Nova campanha"
      onClose={onClose}
      onSubmit={() => {
        state.setTouched(true)
        if (Object.keys(detailsProblems(state.value)).length === 0) mutation.mutate(detailsToRequest(state.value))
      }}
      footer={
        <>
          <button type="button" className="btn btn-light" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="btn btn-primary" disabled={mutation.isPending}>
            Criar rascunho
          </button>
        </>
      }
    >
      <CampaignDetailsFields value={state.value} onChange={state.setValue} touched={state.touched} error={mutation.error} />
    </Modal>
  )
}
