import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { ApiError } from '../../api/client'
import { cartSettingsApi, platformSettingsApi } from '../../api/endpoints'
import type { CartSettings, PlatformSetting, SettingCategory } from '../../api/types'
import { ConfirmModal } from '../../components/ui/Modal'
import { Badge, Card, ConflictBanner, Empty, ErrorAlert, Field, Icon, Loading, PageTitle, SearchInput, Tabs } from '../../components/ui/basics'
import { inputCls } from '../../components/ui/helpers'
import { useApiMutation } from '../../components/ui/mutation'
import { formatDateTime } from '../../lib/format'
import { settingCategoryLabel } from '../../lib/labels'
import { SettingHistoryModal } from './SettingHistoryModal'
import { StringListInput } from './StringListInput'

const CATEGORY_ORDER: SettingCategory[] = [
  'DELIVERY',
  'CHECKOUT',
  'MERCHANT_ORDER',
  'HOME',
  'SEARCH',
  'NOTIFICATIONS',
  'CART_REMINDER',
  'WISHLIST',
  'REVIEWS',
  'ANALYTICS',
  'GEO',
]

export function PlatformSettingsPage() {
  const qc = useQueryClient()
  const settingsQuery = useQuery({
    queryKey: ['platform-settings', 'list'],
    queryFn: () => platformSettingsApi.list(),
  })
  const cartQuery = useQuery({ queryKey: ['cart-settings'], queryFn: cartSettingsApi.get })

  const [category, setCategory] = useState<SettingCategory>('DELIVERY')
  const [search, setSearch] = useState('')
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [rowErrors, setRowErrors] = useState<Record<string, string>>({})
  const [historyKey, setHistoryKey] = useState<string | null>(null)
  const [resetTarget, setResetTarget] = useState<PlatformSetting | null>(null)
  const [bulkConfirmOpen, setBulkConfirmOpen] = useState(false)
  const [conflictError, setConflictError] = useState<unknown>(null)

  const settings = useMemo(() => settingsQuery.data ?? [], [settingsQuery.data])

  const categoriesAvailable = useMemo(() => {
    const present = new Set(settings.map((s) => s.category))
    return CATEGORY_ORDER.filter((c) => present.size === 0 || present.has(c))
  }, [settings])

  const activeCategory = categoriesAvailable.includes(category) ? category : (categoriesAvailable[0] ?? 'DELIVERY')

  const filteredSettings = useMemo(() => {
    const q = search.trim().toLowerCase()
    return settings.filter((s) => {
      if (q) {
        return s.key.toLowerCase().includes(q) || s.description.toLowerCase().includes(q)
      }
      return s.category === activeCategory
    })
  }, [settings, search, activeCategory])

  function getDraftValue(s: PlatformSetting): string {
    return drafts[s.key] ?? s.currentValue
  }

  function isDirty(s: PlatformSetting): boolean {
    return s.key in drafts && drafts[s.key] !== s.currentValue
  }

  function setDraftValue(s: PlatformSetting, next: string) {
    setConflictError(null)
    setRowErrors((prev) => {
      if (!prev[s.key]) return prev
      const copy = { ...prev }
      delete copy[s.key]
      return copy
    })
    setDrafts((prev) => {
      if (next === s.currentValue) {
        const copy = { ...prev }
        delete copy[s.key]
        return copy
      }
      return { ...prev, [s.key]: next }
    })
  }

  function clearDrafts(keys: string[]) {
    setDrafts((prev) => {
      const copy = { ...prev }
      for (const k of keys) delete copy[k]
      return copy
    })
  }

  const saveOne = useApiMutation(
    ({ s, value }: { s: PlatformSetting; value: string }) =>
      platformSettingsApi.update(s.key, { value, version: s.version }),
    {
      invalidate: [['platform-settings']],
      refreshOnConflict: false,
      success: (updated) => `Parâmetro ${updated.key} guardado.`,
      onSuccess: (updated) => {
        setConflictError(null)
        clearDrafts([updated.key])
        qc.setQueryData<PlatformSetting[]>(['platform-settings', 'list'], (prev) =>
          prev?.map((item) => (item.key === updated.key ? updated : item)),
        )
      },
      onError: (err, { s }) => {
        if (err instanceof ApiError && err.code === 'CONCURRENT_MODIFICATION') {
          setConflictError(err)
          return
        }
        if (err instanceof ApiError) {
          const msg = err.fieldErrors.value ?? err.fieldErrors[s.key] ?? err.message
          setRowErrors((prev) => ({ ...prev, [s.key]: msg }))
        }
      },
    },
  )

  const bulkSave = useApiMutation(
    ({ items, reason }: { items: { key: string; value: string; version: number }[]; reason?: string }) =>
      platformSettingsApi.bulkUpdate({ items, reason }),
    {
      invalidate: [['platform-settings']],
      refreshOnConflict: false,
      success: (updatedList) => `${updatedList.length} parâmetro(s) guardado(s).`,
      onSuccess: (updatedList) => {
        setConflictError(null)
        clearDrafts(updatedList.map((u) => u.key))
        setBulkConfirmOpen(false)
      },
      onError: (err) => {
        if (err instanceof ApiError && err.code === 'CONCURRENT_MODIFICATION') {
          setBulkConfirmOpen(false)
          setConflictError(err)
        }
      },
    },
  )

  const resetMutation = useApiMutation(
    ({ key, reason }: { key: string; reason?: string }) => platformSettingsApi.reset(key, reason),
    {
      invalidate: [['platform-settings']],
      refreshOnConflict: false,
      success: (updated) => `Parâmetro ${updated.key} reposto para o valor padrão.`,
      onSuccess: (updated) => {
        setConflictError(null)
        clearDrafts([updated.key])
        setResetTarget(null)
      },
      onError: (err) => {
        if (err instanceof ApiError && err.code === 'CONCURRENT_MODIFICATION') {
          setResetTarget(null)
          setConflictError(err)
        }
      },
    },
  )

  const dirtyInView = filteredSettings.filter(isDirty)

  return (
    <>
      <PageTitle
        title="Configurações"
        subtitle="Parâmetros remotos da plataforma (ldc.*) agrupados por domínio, com histórico e reposição."
        crumbs={[{ label: 'Painel', to: '/' }, { label: 'Configurações' }]}
      />

      <Card
        title="Parâmetros da plataforma (ldc.*)"
        actions={
          <div className="d-flex flex-wrap align-items-center gap-2">
            <SearchInput value={search} onChange={setSearch} placeholder="Filtrar chave ou descrição…" />
            {dirtyInView.length > 0 && (
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={() => {
                  bulkSave.reset()
                  setBulkConfirmOpen(true)
                }}
              >
                <Icon name="bx-save" className="me-1" /> Guardar alterações ({dirtyInView.length})
              </button>
            )}
          </div>
        }
      >
        {!search.trim() && (
          <div className="mb-3">
            <Tabs
              value={activeCategory}
              onChange={(c) => setCategory(c)}
              options={categoriesAvailable.map((c) => ({
                value: c,
                label: settingCategoryLabel(c),
                count: settings.filter((s) => s.category === c && s.isOverridden).length || undefined,
              }))}
            />
          </div>
        )}

        <ConflictBanner
          error={conflictError}
          onReload={() => {
            setConflictError(null)
            setRowErrors({})
            void settingsQuery.refetch().then((res) => {
              if (res.data) setDrafts({})
            })
          }}
        />

        {settingsQuery.isLoading ? (
          <Loading />
        ) : settingsQuery.error ? (
          <ErrorAlert error={settingsQuery.error} onRetry={() => void settingsQuery.refetch()} />
        ) : filteredSettings.length === 0 ? (
          <Empty icon="bx-cog" title="Nenhum parâmetro encontrado" />
        ) : (
          <div className="d-flex flex-column gap-3">
            {filteredSettings.map((s) => (
              <SettingRow
                key={s.key}
                setting={s}
                value={getDraftValue(s)}
                dirty={isDirty(s)}
                error={rowErrors[s.key]}
                saving={saveOne.isPending && saveOne.variables?.s.key === s.key}
                onChange={(val) => setDraftValue(s, val)}
                onSave={() => saveOne.mutate({ s, value: getDraftValue(s) })}
                onRevertLocal={() => setDraftValue(s, s.currentValue)}
                onResetDefault={() => {
                  resetMutation.reset()
                  setResetTarget(s)
                }}
                onHistory={() => setHistoryKey(s.key)}
              />
            ))}
          </div>
        )}
      </Card>

      <div className="row">
        <div className="col-lg-6">
          <Card title="Carrinho (legado)">
            {cartQuery.isLoading ? (
              <Loading />
            ) : cartQuery.error || !cartQuery.data ? (
              <ErrorAlert error={cartQuery.error} onRetry={() => void cartQuery.refetch()} />
            ) : (
              <CartSettingsForm key={cartQuery.data.version} settings={cartQuery.data} />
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
              Comissões são definidas por loja (ficha da loja). Parâmetros operacionais acima aplicam-se imediatamente após guardar.
            </p>
          </Card>
        </div>
      </div>

      {historyKey && <SettingHistoryModal settingKey={historyKey} onClose={() => setHistoryKey(null)} />}

      <ConfirmModal
        open={!!resetTarget}
        title="Repor valor padrão"
        tone="warning"
        confirmLabel="Repor padrão"
        textLabel="Motivo da reposição (opcional)"
        message={
          resetTarget && (
            <>
              Repor <code>{resetTarget.key}</code> de <code>{resetTarget.currentValue}</code> para o valor padrão{' '}
              <code>{resetTarget.defaultValue}</code>?
            </>
          )
        }
        pending={resetMutation.isPending}
        error={resetMutation.error}
        onClose={() => setResetTarget(null)}
        onConfirm={(reason) => resetTarget && resetMutation.mutate({ key: resetTarget.key, reason: reason || undefined })}
      />

      <ConfirmModal
        open={bulkConfirmOpen}
        title="Guardar alterações em lote"
        tone="primary"
        confirmLabel={`Guardar ${dirtyInView.length} alteração(ões)`}
        textLabel="Motivo das alterações (opcional)"
        message={
          <div className="border rounded p-2 bg-light-subtle fs-12" style={{ maxHeight: 180, overflowY: 'auto' }}>
            {dirtyInView.map((s) => (
              <div key={s.key} className="mb-1">
                <code>{s.key}</code>: <span className="text-muted">{s.currentValue}</span> → <strong>{getDraftValue(s)}</strong>
              </div>
            ))}
          </div>
        }
        pending={bulkSave.isPending}
        error={bulkSave.error}
        onClose={() => setBulkConfirmOpen(false)}
        onConfirm={(reason) =>
          bulkSave.mutate({
            items: dirtyInView.map((s) => ({ key: s.key, value: getDraftValue(s), version: s.version })),
            reason: reason || undefined,
          })
        }
      />
    </>
  )
}

function SettingRow({
  setting: s,
  value,
  dirty,
  error,
  saving,
  onChange,
  onSave,
  onRevertLocal,
  onResetDefault,
  onHistory,
}: {
  setting: PlatformSetting
  value: string
  dirty: boolean
  error?: string
  saving: boolean
  onChange: (val: string) => void
  onSave: () => void
  onRevertLocal: () => void
  onResetDefault: () => void
  onHistory: () => void
}) {
  return (
    <div className={`border rounded p-3 ${dirty ? 'border-primary bg-primary bg-opacity-10' : ''}`}>
      <div className="row g-3 align-items-start">
        <div className="col-lg-5">
          <div className="d-flex flex-wrap align-items-center gap-2 mb-1">
            <code className="fw-semibold text-dark">{s.key}</code>
            {s.isOverridden && <Badge tone="warning">Personalizado</Badge>}
            <span className="text-muted fs-11">v{s.version}</span>
          </div>
          <p className="text-muted fs-13 mb-1">{s.description}</p>
          <div className="fs-12 text-muted">
            {s.constraints && <span className="me-2">Limites: {s.constraints}</span>}
            {s.isOverridden && (
              <span>
                · Padrão: <code>{s.defaultValue}</code>
              </span>
            )}
          </div>
        </div>

        <div className="col-lg-4">
          <DynamicSettingControl setting={s} value={value} invalid={!!error} onChange={onChange} />
          {error && <div className="invalid-feedback d-block">{error}</div>}
          {s.updatedAt && (
            <div className="text-muted fs-11 mt-1">Actualizado em {formatDateTime(s.updatedAt)}</div>
          )}
        </div>

        <div className="col-lg-3 d-flex flex-wrap justify-content-lg-end gap-1">
          <button type="button" className="btn btn-sm btn-primary" disabled={!dirty || saving} onClick={onSave}>
            {saving && <span className="spinner-border spinner-border-sm me-1" />}
            Guardar
          </button>
          {dirty && (
            <button type="button" className="btn btn-sm btn-light" disabled={saving} onClick={onRevertLocal} title="Descartar alteração">
              Desfazer
            </button>
          )}
          {s.isOverridden && (
            <button type="button" className="btn btn-sm btn-soft-warning" disabled={saving} onClick={onResetDefault}>
              Repor padrão
            </button>
          )}
          <button type="button" className="btn btn-sm btn-light" onClick={onHistory} title="Ver histórico de alterações">
            <Icon name="bx-history" /> Histórico
          </button>
        </div>
      </div>
    </div>
  )
}

function DynamicSettingControl({
  setting: s,
  value,
  invalid,
  onChange,
}: {
  setting: PlatformSetting
  value: string
  invalid: boolean
  onChange: (val: string) => void
}) {
  switch (s.valueType) {
    case 'BOOLEAN':
      return (
        <div className="form-check form-switch pt-1">
          <input
            id={`setting-${s.key}`}
            type="checkbox"
            className="form-check-input"
            checked={value === 'true'}
            onChange={(e) => onChange(e.target.checked ? 'true' : 'false')}
          />
          <label className="form-check-label fs-13" htmlFor={`setting-${s.key}`}>
            {value === 'true' ? 'Activado (true)' : 'Desactivado (false)'}
          </label>
        </div>
      )
    case 'INTEGER':
      return (
        <input
          type="number"
          step="1"
          className={inputCls(invalid ? 'x' : undefined)}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      )
    case 'DECIMAL':
      return (
        <input
          type="number"
          step="any"
          className={inputCls(invalid ? 'x' : undefined)}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      )
    case 'DURATION':
      return (
        <div>
          <input
            className={inputCls(invalid ? 'x' : undefined, 'form-control font-monospace')}
            placeholder="Ex.: 10m, 2h, PT15M"
            value={value}
            onChange={(e) => onChange(e.target.value)}
          />
          <div className="form-text fs-11">Exemplos: <code>10m</code>, <code>2h</code>, <code>PT15M</code></div>
        </div>
      )
    case 'STRING_LIST':
      return <StringListInput value={value} onChange={onChange} invalid={invalid} />
    case 'STRING':
    default:
      return (
        <input
          className={inputCls(invalid ? 'x' : undefined)}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      )
  }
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
