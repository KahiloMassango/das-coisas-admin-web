import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { ApiError } from '../../api/client'
import { authApi } from '../../api/endpoints'
import { useAuth } from '../../auth/context'
import { ErrorAlert } from '../../components/ui/basics'
import { inputCls } from '../../components/ui/helpers'
import { useToast } from '../../components/ui/toast'
import { AuthShell } from './LoginPage'


/** Password rules (spec 16.0): 8–72 characters, at least one letter and one digit. */
function passwordProblem(pw: string): string | null {
  if (pw.length < 8 || pw.length > 72) return 'Entre 8 e 72 caracteres.'
  if (!/[A-Za-zÀ-ÿ]/.test(pw) || !/\d/.test(pw)) return 'Deve conter pelo menos uma letra e um dígito.'
  return null
}

export function ChangePasswordForm({ onDone }: { onDone: () => void }) {
  const { passwordChanged } = useAuth()
  const toast = useToast()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [touched, setTouched] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const [pending, setPending] = useState(false)

  const nextProblem = passwordProblem(next)
  const mismatch = confirm !== next
  const fields = error instanceof ApiError ? error.fieldErrors : {}

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setTouched(true)
    if (nextProblem || mismatch || !current) return
    setPending(true)
    setError(null)
    try {
      await authApi.changePassword(current, next)
      passwordChanged()
      toast.push('Palavra-passe alterada. As outras sessões foram terminadas.')
      onDone()
    } catch (err) {
      setError(err)
    } finally {
      setPending(false)
    }
  }

  return (
    <form onSubmit={onSubmit} noValidate>
      {error !== null && Object.keys(fields).length === 0 && <ErrorAlert error={error} />}
      <div className="mb-3">
        <label className="form-label">Palavra-passe actual</label>
        <input
          type="password"
          autoComplete="current-password"
          className={inputCls(fields.currentPassword ?? (touched && !current ? 'Obrigatória.' : undefined))}
          value={current}
          onChange={(e) => setCurrent(e.target.value)}
        />
        <div className="invalid-feedback">{fields.currentPassword ?? 'Obrigatória.'}</div>
      </div>
      <div className="mb-3">
        <label className="form-label">Nova palavra-passe</label>
        <input
          type="password"
          autoComplete="new-password"
          className={inputCls(fields.newPassword ?? (touched && nextProblem ? nextProblem : undefined))}
          value={next}
          onChange={(e) => setNext(e.target.value)}
        />
        <div className="invalid-feedback">{fields.newPassword ?? nextProblem}</div>
        <div className="form-text">8 a 72 caracteres, com pelo menos uma letra e um dígito.</div>
      </div>
      <div className="mb-4">
        <label className="form-label">Confirmar nova palavra-passe</label>
        <input
          type="password"
          autoComplete="new-password"
          className={inputCls(touched && mismatch ? 'x' : undefined)}
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
        />
        <div className="invalid-feedback">As palavras-passe não coincidem.</div>
      </div>
      <div className="d-grid">
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending && <span className="spinner-border spinner-border-sm me-1" />}
          Alterar palavra-passe
        </button>
      </div>
    </form>
  )
}

export function ChangePasswordPage() {
  const navigate = useNavigate()
  const { user, logout } = useAuth()
  return (
    <AuthShell
      title="Alterar palavra-passe"
      subtitle={
        user?.mustChangePassword
          ? 'A sua conta usa uma palavra-passe temporária. Defina uma nova para continuar.'
          : 'Defina uma nova palavra-passe para a sua conta.'
      }
    >
      <ChangePasswordForm onDone={() => navigate('/', { replace: true })} />
      <div className="text-center mt-3">
        <button type="button" className="btn btn-link text-muted" onClick={() => void logout()}>
          Terminar sessão
        </button>
      </div>
    </AuthShell>
  )
}
