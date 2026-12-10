import { useState, type ChangeEvent } from 'react'
import { ApiError } from '../../api/client'
import { couriersApi } from '../../api/endpoints'
import type {
  AdminChangeCourierPasswordRequest,
  AdminChangeCourierPasswordResponse,
  AdminUpdateCourierRequest,
  CourierAvailability,
  CourierDetail,
  VehicleType,
} from '../../api/types'
import { Modal } from '../../components/ui/Modal'
import { ConflictBanner, CopyButton, ErrorAlert, Field, Icon } from '../../components/ui/basics'
import { inputCls } from '../../components/ui/helpers'
import { useApiMutation } from '../../components/ui/mutation'
import { fullName } from '../../lib/format'

const PHONE_RE = /^(\+244)?9\d{8}$/
const PASSWORD_HAS_LETTER = /[A-Za-z]/
const PASSWORD_HAS_DIGIT = /\d/

interface CourierFormState {
  firstName: string
  lastName: string
  phoneNumber: string
  email: string
  whatsappNumber: string
  imageUrl: string
  vehicleType: VehicleType
  vehiclePlate: string
  availability: CourierAvailability
}

function initialCourierForm(c: CourierDetail): CourierFormState {
  return {
    firstName: c.firstName ?? '',
    lastName: c.lastName ?? '',
    phoneNumber: c.phoneNumber ?? '',
    email: c.email ?? '',
    whatsappNumber: c.whatsappNumber ?? '',
    imageUrl: c.imageUrl ?? '',
    vehicleType: c.vehicleType,
    vehiclePlate: c.vehiclePlate ?? '',
    availability: c.availability,
  }
}

export function EditCourierModal({
  open,
  courier,
  onClose,
  onReload,
}: {
  open: boolean
  courier: CourierDetail
  onClose: () => void
  onReload: () => void
}) {
  const [initial] = useState(() => initialCourierForm(courier))
  const [form, setForm] = useState<CourierFormState>(() => initialCourierForm(courier))
  const [touched, setTouched] = useState(false)

  const mutation = useApiMutation((body: AdminUpdateCourierRequest) => couriersApi.update(courier.id, body), {
    invalidate: [['couriers'], ['deliveries']],
    refreshOnConflict: false,
    success: 'Dados do estafeta actualizados.',
    onSuccess: onClose,
  })

  const set = <K extends keyof CourierFormState>(k: K, v: CourierFormState[K]) => setForm((f) => ({ ...f, [k]: v }))
  const update = (k: keyof CourierFormState) => (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    set(k, e.target.value as CourierFormState[typeof k])

  const normalizedPhone = form.phoneNumber.replace(/\s+/g, '')
  const local: Partial<Record<keyof CourierFormState, string>> = {
    firstName: !form.firstName.trim() ? 'Obrigatório.' : undefined,
    lastName: !form.lastName.trim() ? 'Obrigatório.' : undefined,
    phoneNumber: !PHONE_RE.test(normalizedPhone) ? 'Telemóvel angolano: 9XXXXXXXX ou +2449XXXXXXXX.' : undefined,
  }

  const server = mutation.error instanceof ApiError ? mutation.error.fieldErrors : {}
  const err = (k: keyof CourierFormState) => server[k] ?? (touched ? local[k] : undefined)

  function buildPayload(): AdminUpdateCourierRequest {
    const body: AdminUpdateCourierRequest = { version: courier.version }
    if (form.firstName.trim() !== initial.firstName.trim()) body.firstName = form.firstName.trim()
    if (form.lastName.trim() !== initial.lastName.trim()) body.lastName = form.lastName.trim()
    if (normalizedPhone !== initial.phoneNumber.replace(/\s+/g, '')) body.phoneNumber = normalizedPhone
    if (form.email.trim() !== initial.email.trim()) body.email = form.email.trim()
    if (form.whatsappNumber.trim() !== initial.whatsappNumber.trim()) body.whatsappNumber = form.whatsappNumber.trim()
    if (form.imageUrl.trim() !== initial.imageUrl.trim()) body.imageUrl = form.imageUrl.trim()
    if (form.vehicleType !== initial.vehicleType) body.vehicleType = form.vehicleType
    if (form.vehiclePlate.trim().toUpperCase() !== initial.vehiclePlate.trim().toUpperCase()) {
      body.vehiclePlate = form.vehiclePlate.trim().toUpperCase()
    }
    if (form.availability !== initial.availability) body.availability = form.availability
    return body
  }

  return (
    <Modal
      open={open}
      size="lg"
      title={`Editar Estafeta — ${fullName(courier.firstName, courier.lastName)}`}
      onClose={onClose}
      onSubmit={() => {
        setTouched(true)
        if (!Object.values(local).some(Boolean)) mutation.mutate(buildPayload())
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
        <div className="col-sm-6">
          <Field label="Telemóvel" required error={err('phoneNumber')}>
            <input type="tel" className={inputCls(err('phoneNumber'))} value={form.phoneNumber} onChange={update('phoneNumber')} />
          </Field>
        </div>
        <div className="col-sm-6">
          <Field label="Email" error={err('email')}>
            <input type="email" className={inputCls(err('email'))} maxLength={150} value={form.email} onChange={update('email')} />
          </Field>
        </div>
        <div className="col-sm-6">
          <Field label="WhatsApp" error={err('whatsappNumber')}>
            <input className={inputCls(err('whatsappNumber'))} maxLength={30} value={form.whatsappNumber} onChange={update('whatsappNumber')} />
          </Field>
        </div>
        <div className="col-sm-6">
          <Field label="URL da fotografia" error={err('imageUrl')}>
            <input className={inputCls(err('imageUrl'))} maxLength={500} value={form.imageUrl} onChange={update('imageUrl')} />
          </Field>
        </div>
        <div className="col-sm-4">
          <Field label="Veículo" required error={err('vehicleType')}>
            <select className={inputCls(err('vehicleType'), 'form-select')} value={form.vehicleType} onChange={update('vehicleType')}>
              <option value="BICYCLE">Bicicleta</option>
              <option value="MOTORCYCLE">Mota</option>
              <option value="CAR">Carro</option>
              <option value="VAN">Carrinha</option>
            </select>
          </Field>
        </div>
        <div className="col-sm-4">
          <Field label="Matrícula" error={err('vehiclePlate')}>
            <input
              className={inputCls(err('vehiclePlate'), 'form-control text-uppercase')}
              maxLength={20}
              value={form.vehiclePlate}
              onChange={(e) => set('vehiclePlate', e.target.value.toUpperCase())}
            />
          </Field>
        </div>
        <div className="col-sm-4">
          <Field
            label="Disponibilidade"
            error={err('availability')}
            hint={
              courier.status === 'SUSPENDED'
                ? 'Estafeta suspenso não pode ficar em serviço.'
                : courier.activeDeliveryCount > 0
                  ? `${courier.activeDeliveryCount} entrega(s) activa(s).`
                  : undefined
            }
          >
            <select className={inputCls(err('availability'), 'form-select')} value={form.availability} onChange={update('availability')}>
              <option value="ON_DUTY">Em serviço</option>
              <option value="OFF_DUTY">Fora de serviço</option>
            </select>
          </Field>
        </div>
      </div>
    </Modal>
  )
}

export function ResetCourierPasswordModal({
  open,
  courier,
  onClose,
}: {
  open: boolean
  courier: CourierDetail
  onClose: () => void
}) {
  const [mode, setMode] = useState<'auto' | 'custom'>('auto')
  const [newPassword, setNewPassword] = useState('')
  const [requirePasswordChange, setRequirePasswordChange] = useState(true)
  const [touched, setTouched] = useState(false)
  const [result, setResult] = useState<AdminChangeCourierPasswordResponse | null>(null)

  const mutation = useApiMutation(
    (body: AdminChangeCourierPasswordRequest) => couriersApi.changePassword(courier.id, body),
    {
      invalidate: [['couriers']],
      onSuccess: (res) => {
        if (res.temporaryPassword) {
          setResult(res)
        } else {
          onClose()
        }
      },
      success: (res) => (res.temporaryPassword ? 'Palavra-passe temporária gerada.' : 'Palavra-passe do estafeta redefinida.'),
    },
  )

  const customError =
    mode === 'custom' &&
    (newPassword.length < 8 ||
      newPassword.length > 72 ||
      !PASSWORD_HAS_LETTER.test(newPassword) ||
      !PASSWORD_HAS_DIGIT.test(newPassword))
      ? 'Entre 8 e 72 caracteres, com pelo menos uma letra e um dígito.'
      : undefined

  const server = mutation.error instanceof ApiError ? mutation.error.fieldErrors : {}
  const passwordErr = server.newPassword ?? (touched ? customError : undefined)

  if (result?.temporaryPassword) {
    return (
      <Modal
        open={open}
        title="Palavra-passe temporária gerada"
        onClose={onClose}
        footer={
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Concluir
          </button>
        }
      >
        <p>
          Nova palavra-passe temporária para <strong>{fullName(courier.firstName, courier.lastName)}</strong> ({courier.phoneNumber}):
        </p>
        <div className="alert alert-warning">
          <Icon name="bx-error" className="me-1" />
          Esta palavra-passe é mostrada <strong>apenas uma vez</strong> e não fica guardada no navegador.
          {result.mustChangePassword && ' O estafeta terá de a alterar no próximo início de sessão.'}
        </div>
        <div className="d-flex align-items-center justify-content-between gap-2 p-3 bg-light rounded border">
          <span className="temp-password">{result.temporaryPassword}</span>
          <CopyButton value={result.temporaryPassword} />
        </div>
      </Modal>
    )
  }

  return (
    <Modal
      open={open}
      title="Redefinir Senha do Estafeta"
      onClose={onClose}
      onSubmit={() => {
        setTouched(true)
        if (customError) return
        mutation.mutate({
          newPassword: mode === 'custom' ? newPassword : undefined,
          requirePasswordChange,
        })
      }}
      footer={
        <>
          <button type="button" className="btn btn-light" onClick={onClose} disabled={mutation.isPending}>
            Cancelar
          </button>
          <button type="submit" className="btn btn-warning" disabled={mutation.isPending}>
            {mutation.isPending && <span className="spinner-border spinner-border-sm me-1" />}
            Redefinir senha
          </button>
        </>
      }
    >
      {mutation.error !== null && Object.keys(server).length === 0 && <ErrorAlert error={mutation.error} />}

      <div className="mb-3">
        <label className="form-label">Modo</label>
        <div className="d-flex flex-column gap-2">
          <label className="form-check border rounded p-2 px-4 cursor-pointer">
            <input
              type="radio"
              name="pwd-mode"
              className="form-check-input"
              checked={mode === 'auto'}
              onChange={() => setMode('auto')}
            />
            <span className="fw-medium">Gerar palavra-passe temporária automática</span>
            <span className="d-block text-muted fs-12">O servidor gera uma senha segura de 12 caracteres mostrada apenas uma vez.</span>
          </label>
          <label className="form-check border rounded p-2 px-4 cursor-pointer">
            <input
              type="radio"
              name="pwd-mode"
              className="form-check-input"
              checked={mode === 'custom'}
              onChange={() => setMode('custom')}
            />
            <span className="fw-medium">Definir palavra-passe personalizada</span>
            <span className="d-block text-muted fs-12">8 a 72 caracteres, com pelo menos uma letra e um dígito.</span>
          </label>
        </div>
      </div>

      {mode === 'custom' && (
        <Field label="Nova palavra-passe" required error={passwordErr}>
          <input
            type="password"
            className={inputCls(passwordErr)}
            maxLength={72}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            autoFocus
          />
        </Field>
      )}

      <div className="form-check form-switch">
        <input
          id="courier-require-pwd-change"
          type="checkbox"
          className="form-check-input"
          checked={requirePasswordChange}
          onChange={(e) => setRequirePasswordChange(e.target.checked)}
        />
        <label className="form-check-label" htmlFor="courier-require-pwd-change">
          Exigir alteração da palavra-passe no próximo início de sessão
        </label>
      </div>
    </Modal>
  )
}
