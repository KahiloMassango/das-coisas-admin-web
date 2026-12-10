import { useQuery } from '@tanstack/react-query'
import { platformSettingsApi } from '../../api/endpoints'
import { Modal } from '../../components/ui/Modal'
import { Badge, Empty, ErrorAlert, KeyValue, Loading } from '../../components/ui/basics'
import { formatDateTime, shortId } from '../../lib/format'

export function SettingHistoryModal({ settingKey, onClose }: { settingKey: string; onClose: () => void }) {
  const query = useQuery({
    queryKey: ['platform-settings', 'detail', settingKey],
    queryFn: () => platformSettingsApi.get(settingKey),
  })

  return (
    <Modal
      open
      size="lg"
      title={
        <span>
          Histórico — <code>{settingKey}</code>
        </span>
      }
      onClose={onClose}
      footer={
        <button type="button" className="btn btn-light" onClick={onClose}>
          Fechar
        </button>
      }
    >
      {query.isLoading ? (
        <Loading />
      ) : query.error || !query.data ? (
        <ErrorAlert error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <>
          <div className="p-3 bg-light-subtle rounded border mb-3">
            <p className="fs-13 mb-2">{query.data.setting.description}</p>
            <KeyValue
              items={[
                ['Valor actual', <code key="cur">{query.data.setting.currentValue}</code>],
                ['Valor padrão', <code key="def">{query.data.setting.defaultValue}</code>],
                ['Restrições', query.data.setting.constraints || '—'],
                ['Estado', query.data.setting.isOverridden ? <Badge key="ov" tone="warning">Personalizado</Badge> : <Badge key="df" tone="secondary">Padrão</Badge>],
                ['Versão', `v${query.data.setting.version}`],
              ]}
            />
          </div>

          <h6 className="fw-semibold mb-2">Alterações recentes</h6>
          {query.data.recentAudit.length === 0 ? (
            <Empty icon="bx-history" title="Sem alterações registadas" />
          ) : (
            <div className="table-responsive border rounded">
              <table className="table table-sm align-middle mb-0">
                <thead className="bg-light-subtle">
                  <tr>
                    <th>Data</th>
                    <th>Alteração</th>
                    <th>Autor</th>
                    <th>Motivo</th>
                  </tr>
                </thead>
                <tbody>
                  {query.data.recentAudit.map((a) => (
                    <tr key={a.id}>
                      <td className="text-nowrap fs-12">{formatDateTime(a.changedAt)}</td>
                      <td className="fs-12">
                        <code className="text-muted">{a.oldValue ?? '—'}</code> → <code>{a.newValue}</code>
                      </td>
                      <td className="fs-12">
                        <code>{shortId(a.changedById)}</code>
                      </td>
                      <td className="fs-12">{a.reason || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </Modal>
  )
}
