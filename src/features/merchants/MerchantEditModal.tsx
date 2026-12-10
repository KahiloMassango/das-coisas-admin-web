import { useState, type ChangeEvent } from 'react'
import { ApiError } from '../../api/client'
import { merchantsApi } from '../../api/endpoints'
import type { AdminUpdateMerchantRequest, MerchantDetail } from '../../api/types'
import { Modal } from '../../components/ui/Modal'
import { ConflictBanner, ErrorAlert, Field } from '../../components/ui/basics'
import { inputCls } from '../../components/ui/helpers'
import { useApiMutation } from '../../components/ui/mutation'
import { formatIban, isValidAngolanIban, normalizeIban, toNumber } from '../../lib/format'

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const ANGOLAN_BANKS = [
  'BAI',
  'BFA',
  'BIC',
  'Banco Sol',
  'Banco Millennium Atlântico',
  'Standard Bank Angola',
  'BPC',
  'Banco Keve',
]

interface FormState {
  storeName: string
  slug: string
  personType: 'INDIVIDUAL' | 'COMPANY'
  nif: string
  description: string
  logoUrl: string
  coverUrl: string
  phoneNumber: string
  whatsappNumber: string
  email: string
  isAcceptingOrders: boolean
  commissionPercent: string
  approvalNote: string
  rejectionReason: string
  iban: string
  ibanHolderName: string
  bankName: string
  ownerFirstName: string
  ownerLastName: string
  ownerPhoneNumber: string
  ownerEmail: string
}

function initialForm(m: MerchantDetail): FormState {
  const pct = (toNumber(m.commissionRate) ?? 0) * 100
  return {
    storeName: m.storeName ?? '',
    slug: m.slug ?? '',
    personType: m.personType === 'COMPANY' ? 'COMPANY' : 'INDIVIDUAL',
    nif: m.nif ?? '',
    description: m.description ?? '',
    logoUrl: m.logoUrl ?? '',
    coverUrl: m.coverUrl ?? '',
    phoneNumber: m.phoneNumber ?? '',
    whatsappNumber: m.whatsappNumber ?? '',
    email: m.email ?? '',
    isAcceptingOrders: m.isAcceptingOrders,
    commissionPercent: String(Number(pct.toFixed(2))),
    approvalNote: m.approvalNote ?? '',
    rejectionReason: m.rejectionReason ?? '',
    iban: m.iban ? normalizeIban(m.iban) : '',
    ibanHolderName: m.ibanHolderName ?? '',
    bankName: m.bankName ?? '',
    ownerFirstName: m.ownerFirstName ?? '',
    ownerLastName: m.ownerLastName ?? '',
    ownerPhoneNumber: m.ownerPhoneNumber ?? '',
    ownerEmail: m.ownerEmail ?? '',
  }
}

export function MerchantEditModal({
  open,
  merchant,
  onClose,
  onReload,
}: {
  open: boolean
  merchant: MerchantDetail
  onClose: () => void
  onReload: () => void
}) {
  const [initial] = useState(() => initialForm(merchant))
  const [form, setForm] = useState<FormState>(() => initialForm(merchant))
  const [touched, setTouched] = useState(false)

  const mutation = useApiMutation((body: AdminUpdateMerchantRequest) => merchantsApi.update(merchant.id, body), {
    invalidate: [['merchants']],
    refreshOnConflict: false,
    success: 'Dados da loja actualizados.',
    onSuccess: onClose,
  })

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setForm((f) => ({ ...f, [k]: v }))
  const update = (k: keyof FormState) => (e: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    set(k, e.target.value as FormState[typeof k])

  const normalizedIban = normalizeIban(form.iban)
  const commissionValue = Number(form.commissionPercent.replace(',', '.'))

  const local: Partial<Record<keyof FormState | 'commissionRate', string>> = {
    storeName: !form.storeName.trim() ? 'Obrigatório.' : undefined,
    slug: form.slug.trim() && !SLUG_RE.test(form.slug.trim()) ? 'Apenas letras minúsculas, números e hífenes.' : undefined,
    commissionRate:
      form.commissionPercent.trim() === '' || !Number.isFinite(commissionValue) || commissionValue < 0 || commissionValue > 50
        ? 'Entre 0 e 50 %.'
        : undefined,
    iban: normalizedIban && !isValidAngolanIban(normalizedIban) ? 'IBAN angolano inválido: AO06 seguido de 21 dígitos.' : undefined,
    ibanHolderName: form.ibanHolderName.trim().length > 150 ? 'Máximo 150 caracteres.' : undefined,
    bankName: form.bankName.trim().length > 100 ? 'Máximo 100 caracteres.' : undefined,
  }

  const server = mutation.error instanceof ApiError ? mutation.error.fieldErrors : {}
  const err = (field: keyof typeof local) => server[field] ?? (touched ? local[field] : undefined)
  const slugChanged = form.slug.trim() !== initial.slug.trim()

  function buildPayload(): AdminUpdateMerchantRequest {
    const body: AdminUpdateMerchantRequest = { version: merchant.version }
    const setIfChanged = (key: keyof FormState & keyof AdminUpdateMerchantRequest) => {
      const nextVal = String(form[key]).trim()
      if (nextVal !== String(initial[key]).trim()) {
        ;(body as Record<string, unknown>)[key] = nextVal
      }
    }
    const strFields: (keyof FormState & keyof AdminUpdateMerchantRequest)[] = [
      'storeName',
      'slug',
      'nif',
      'description',
      'logoUrl',
      'coverUrl',
      'phoneNumber',
      'whatsappNumber',
      'email',
      'approvalNote',
      'rejectionReason',
      'ibanHolderName',
      'bankName',
      'ownerFirstName',
      'ownerLastName',
      'ownerPhoneNumber',
      'ownerEmail',
    ]
    for (const k of strFields) setIfChanged(k)
    if (form.personType !== initial.personType) body.personType = form.personType
    if (form.isAcceptingOrders !== initial.isAcceptingOrders) body.isAcceptingOrders = form.isAcceptingOrders
    if (normalizedIban !== normalizeIban(initial.iban)) body.iban = normalizedIban
    if (form.commissionPercent !== initial.commissionPercent) {
      body.commissionRate = (commissionValue / 100).toFixed(4)
    }
    return body
  }

  const hasLocalErrors = Object.values(local).some(Boolean)

  return (
    <Modal
      open={open}
      size="xl"
      title={`Editar loja — ${merchant.storeName}`}
      onClose={onClose}
      onSubmit={() => {
        setTouched(true)
        if (!hasLocalErrors) mutation.mutate(buildPayload())
      }}
      footer={
        <>
          <button type="button" className="btn btn-light" onClick={onClose} disabled={mutation.isPending}>
            Cancelar
          </button>
          <button type="submit" className="btn btn-primary" disabled={mutation.isPending}>
            {mutation.isPending && <span className="spinner-border spinner-border-sm me-1" />}
            Guardar alterações
          </button>
        </>
      }
    >
      <ConflictBanner
        error={mutation.error}
        onReload={() => {
          mutation.reset()
          onReload()
        }}
      />
      {mutation.error !== null &&
        !(mutation.error instanceof ApiError && mutation.error.code === 'CONCURRENT_MODIFICATION') &&
        Object.keys(server).length === 0 && <ErrorAlert error={mutation.error} />}

      <h6 className="text-uppercase text-muted fs-12 mb-2">Identidade e perfil</h6>
      <div className="row">
        <div className="col-md-6">
          <Field label="Nome da loja" required error={err('storeName')}>
            <input className={inputCls(err('storeName'))} maxLength={150} value={form.storeName} onChange={update('storeName')} autoFocus />
          </Field>
        </div>
        <div className="col-md-6">
          <Field
            label="Slug (URL público)"
            error={err('slug')}
            hint={
              slugChanged ? (
                <span className="text-warning">
                  Alterar o slug modifica o URL público da loja e pode quebrar ligações partilhadas.
                </span>
              ) : (
                'Apenas minúsculas, números e hífenes (ex.: minha-loja).'
              )
            }
          >
            <input
              className={inputCls(err('slug'))}
              maxLength={120}
              value={form.slug}
              onChange={(e) => set('slug', e.target.value.toLowerCase())}
            />
          </Field>
        </div>
        <div className="col-md-4">
          <Field label="Tipo de entidade" error={err('personType')}>
            <select className={inputCls(err('personType'), 'form-select')} value={form.personType} onChange={update('personType')}>
              <option value="INDIVIDUAL">Pessoa singular</option>
              <option value="COMPANY">Empresa</option>
            </select>
          </Field>
        </div>
        <div className="col-md-4">
          <Field label="NIF" error={err('nif')}>
            <input className={inputCls(err('nif'))} maxLength={40} value={form.nif} onChange={update('nif')} />
          </Field>
        </div>
        <div className="col-md-4 d-flex align-items-center">
          <div className="form-check form-switch mt-2">
            <input
              id="merchant-accepting-orders"
              type="checkbox"
              className="form-check-input"
              checked={form.isAcceptingOrders}
              onChange={(e) => set('isAcceptingOrders', e.target.checked)}
            />
            <label className="form-check-label" htmlFor="merchant-accepting-orders">
              A aceitar encomendas
            </label>
          </div>
        </div>
        <div className="col-12">
          <Field label="Descrição" error={err('description')}>
            <textarea className={inputCls(err('description'))} rows={2} maxLength={1000} value={form.description} onChange={update('description')} />
          </Field>
        </div>
        <div className="col-md-6">
          <Field label="URL do logótipo" error={err('logoUrl')}>
            <input className={inputCls(err('logoUrl'))} maxLength={500} value={form.logoUrl} onChange={update('logoUrl')} />
          </Field>
        </div>
        <div className="col-md-6">
          <Field label="URL da capa" error={err('coverUrl')}>
            <input className={inputCls(err('coverUrl'))} maxLength={500} value={form.coverUrl} onChange={update('coverUrl')} />
          </Field>
        </div>
      </div>

      <hr className="my-2" />
      <h6 className="text-uppercase text-muted fs-12 mb-2 mt-3">Contacto da loja</h6>
      <div className="row">
        <div className="col-md-4">
          <Field label="Telefone" error={err('phoneNumber')}>
            <input className={inputCls(err('phoneNumber'))} maxLength={30} value={form.phoneNumber} onChange={update('phoneNumber')} />
          </Field>
        </div>
        <div className="col-md-4">
          <Field label="WhatsApp" error={err('whatsappNumber')}>
            <input className={inputCls(err('whatsappNumber'))} maxLength={30} value={form.whatsappNumber} onChange={update('whatsappNumber')} />
          </Field>
        </div>
        <div className="col-md-4">
          <Field label="Email" error={err('email')}>
            <input type="email" className={inputCls(err('email'))} maxLength={150} value={form.email} onChange={update('email')} />
          </Field>
        </div>
      </div>

      <hr className="my-2" />
      <h6 className="text-uppercase text-muted fs-12 mb-2 mt-3">Dados Bancários (IBAN)</h6>
      <div className="row">
        <div className="col-md-5">
          <Field
            label="IBAN"
            error={err('iban')}
            hint={normalizedIban ? `Pré-visualização: ${formatIban(normalizedIban)}` : 'Formato: AO06 + 21 dígitos.'}
          >
            <input
              className={inputCls(err('iban'), 'form-control font-monospace')}
              placeholder="AO06000600000000000000000"
              maxLength={35}
              value={form.iban}
              onChange={(e) => set('iban', e.target.value.toUpperCase())}
            />
          </Field>
        </div>
        <div className="col-md-4">
          <Field label="Titular da conta" error={err('ibanHolderName')}>
            <input className={inputCls(err('ibanHolderName'))} maxLength={150} value={form.ibanHolderName} onChange={update('ibanHolderName')} />
          </Field>
        </div>
        <div className="col-md-3">
          <Field label="Banco" error={err('bankName')}>
            <input
              list="angolan-banks-list"
              className={inputCls(err('bankName'))}
              maxLength={100}
              placeholder="BAI, BFA, BIC…"
              value={form.bankName}
              onChange={update('bankName')}
            />
            <datalist id="angolan-banks-list">
              {ANGOLAN_BANKS.map((b) => (
                <option key={b} value={b} />
              ))}
            </datalist>
          </Field>
        </div>
      </div>

      <hr className="my-2" />
      <h6 className="text-uppercase text-muted fs-12 mb-2 mt-3">Comissão e moderação</h6>
      <div className="row">
        <div className="col-md-4">
          <Field label="Taxa de comissão (%)" error={err('commissionRate')} hint="Entre 0% e 50%.">
            <div className="input-group">
              <input
                type="number"
                step="0.01"
                min={0}
                max={50}
                className={inputCls(err('commissionRate'))}
                value={form.commissionPercent}
                onChange={update('commissionPercent')}
              />
              <span className="input-group-text">%</span>
            </div>
          </Field>
        </div>
        <div className="col-md-4">
          <Field label="Nota de aprovação" error={err('approvalNote')}>
            <input className={inputCls(err('approvalNote'))} maxLength={500} value={form.approvalNote} onChange={update('approvalNote')} />
          </Field>
        </div>
        <div className="col-md-4">
          <Field label="Motivo de rejeição / suspensão" error={err('rejectionReason')}>
            <input className={inputCls(err('rejectionReason'))} maxLength={500} value={form.rejectionReason} onChange={update('rejectionReason')} />
          </Field>
        </div>
      </div>

      <hr className="my-2" />
      <h6 className="text-uppercase text-muted fs-12 mb-2 mt-3">Responsável</h6>
      <div className="row">
        <div className="col-md-3">
          <Field label="Nome" error={err('ownerFirstName')}>
            <input className={inputCls(err('ownerFirstName'))} maxLength={100} value={form.ownerFirstName} onChange={update('ownerFirstName')} />
          </Field>
        </div>
        <div className="col-md-3">
          <Field label="Apelido" error={err('ownerLastName')}>
            <input className={inputCls(err('ownerLastName'))} maxLength={100} value={form.ownerLastName} onChange={update('ownerLastName')} />
          </Field>
        </div>
        <div className="col-md-3">
          <Field label="Telefone" error={err('ownerPhoneNumber')}>
            <input className={inputCls(err('ownerPhoneNumber'))} maxLength={30} value={form.ownerPhoneNumber} onChange={update('ownerPhoneNumber')} />
          </Field>
        </div>
        <div className="col-md-3">
          <Field label="Email" error={err('ownerEmail')}>
            <input type="email" className={inputCls(err('ownerEmail'))} maxLength={150} value={form.ownerEmail} onChange={update('ownerEmail')} />
          </Field>
        </div>
      </div>
    </Modal>
  )
}
