import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router'
import { ApiError } from '../../api/client'
import { cartSettingsApi } from '../../api/endpoints'
import type { CartSettings } from '../../api/types'
import { Card, ErrorAlert, Field, Icon, Loading, PageTitle } from '../../components/ui/basics'
import { inputCls } from '../../components/ui/helpers'
import { useApiMutation } from '../../components/ui/mutation'
import { formatDateTime } from '../../lib/format'

export function PlatformSettingsPage() {
  const query = useQuery({ queryKey: ['cart-settings'], queryFn: cartSettingsApi.get })

  return (
    <>
      <PageTitle
        title="Plataforma"
        subtitle="Definições globais configuráveis pelo backoffice."
        crumbs={[{ label: 'Painel', to: '/' }, { label: 'Configuração' }, { label: 'Plataforma' }]}
      />
      <div className="row">
        <div className="col-lg-6">
          <Card title="Carrinho">
            {query.isLoading ? (
              <Loading />
            ) : query.error || !query.data ? (
              <ErrorAlert error={query.error} onRetry={() => void query.refetch()} />
            ) : (
              <CartSettingsForm key={query.data.version} settings={query.data} />
            )}
          </Card>
        </div>
        <div className="col-lg-6">
          <Card title="Outras definições">
            <div className="d-grid gap-2">
              <Link to="/delivery-settings" className="btn btn-light text-start">
                <Icon name="bx-calculator" className="me-1" /> Preços de entrega e simulador
              </Link>
              <Link to="/coupons" className="btn btn-light text-start">
                <Icon name="bx-purchase-tag" className="me-1" /> Cupões da plataforma
              </Link>
            </div>
            <p className="text-muted fs-13 mt-3 mb-0">
              Comissões são definidas por loja (ficha da loja, apenas super utilizadores). Prazos de reserva, confirmação e limites de
              estafetas são configuração do servidor (<code>ldc.*</code>).
            </p>
          </Card>
        </div>
      </div>
    </>
  )
}

/** Keyed by `version` so it restarts from the server value after each save. */
function CartSettingsForm({ settings }: { settings: CartSettings }) {
  const [max, setMax] = useState(() => String(settings.maxItemsPerCart))
  const save = useApiMutation((value: number) => cartSettingsApi.update(value, settings.version), {
    invalidate: [['cart-settings']],
    success: 'Definições do carrinho guardadas.',
  })

  const n = Number(max)
  const localErr = !Number.isInteger(n) || n < 1 || n > 500 ? 'Inteiro entre 1 e 500.' : undefined
  const serverErr = save.error instanceof ApiError ? save.error.fieldErrors.maxItemsPerCart : undefined
  const err = serverErr ?? localErr

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        if (!localErr) save.mutate(n)
      }}
    >
      {save.error !== null && !serverErr && <ErrorAlert error={save.error} />}
      <Field label="Máximo de artigos por carrinho" error={err} hint="Soma das quantidades de todas as linhas do carrinho.">
        <input type="number" min={1} max={500} className={inputCls(err)} value={max} onChange={(e) => setMax(e.target.value)} />
      </Field>
      <div className="d-flex align-items-center gap-2">
        <button type="submit" className="btn btn-primary" disabled={save.isPending || !!localErr || n === settings.maxItemsPerCart}>
          Guardar
        </button>
        <span className="text-muted fs-12 ms-auto">
          Versão {settings.version} · {formatDateTime(settings.updatedAt)}
        </span>
      </div>
    </form>
  )
}
