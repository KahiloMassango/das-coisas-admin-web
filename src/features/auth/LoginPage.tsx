import { useState, type FormEvent, type ReactNode } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router'
import { ApiError } from '../../api/client'
import { useAuth } from '../../auth/context'
import { ErrorAlert, Icon } from '../../components/ui/basics'

export function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <div className="auth-page d-flex align-items-center justify-content-center min-vh-100 p-3">
      <div className="card shadow-sm auth-card w-100">
        <div className="card-body p-4 p-md-5">
          <div className="brand auth-brand mb-4">
            <span className="brand-mark">LdC</span>
            <span className="brand-name">Loja das Coisas</span>
          </div>
          <h2 className="fw-bold fs-24">{title}</h2>
          <p className="text-muted mt-1 mb-4">{subtitle}</p>
          {children}
        </div>
      </div>
    </div>
  )
}

export function LoginPage() {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const [pending, setPending] = useState(false)

  const from = (location.state as { from?: string } | null)?.from ?? '/'
  if (user) return <Navigate to={user.mustChangePassword ? '/change-password' : from} replace />

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setPending(true)
    try {
      const u = await login(phone.replace(/\s+/g, ''), password)
      navigate(u.mustChangePassword ? '/change-password' : from, { replace: true })
    } catch (err) {
      setError(err)
    } finally {
      setPending(false)
    }
  }

  const fieldErrors = error instanceof ApiError ? error.fieldErrors : {}

  return (
    <AuthShell title="Iniciar sessão" subtitle="Backoffice da plataforma Loja das Coisas. Acesso reservado a administradores.">
      <form onSubmit={onSubmit} noValidate>
        {error !== null && Object.keys(fieldErrors).length === 0 && <ErrorAlert error={error} />}
        <div className="mb-3">
          <label className="form-label" htmlFor="login-phone">
            Número de telefone
          </label>
          <input
            id="login-phone"
            type="tel"
            autoComplete="username"
            className={`form-control${fieldErrors.phoneNumber ? ' is-invalid' : ''}`}
            placeholder="+244 9XX XXX XXX"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            required
            autoFocus
          />
          <div className="invalid-feedback">{fieldErrors.phoneNumber}</div>
        </div>
        <div className="mb-4">
          <label className="form-label" htmlFor="login-password">
            Palavra-passe
          </label>
          <div className="input-group">
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              className={`form-control${fieldErrors.password ? ' is-invalid' : ''}`}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <button
              type="button"
              className="btn btn-light"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Ocultar palavra-passe' : 'Mostrar palavra-passe'}
            >
              <Icon name={showPassword ? 'bx-hide' : 'bx-show'} />
            </button>
            <div className="invalid-feedback">{fieldErrors.password}</div>
          </div>
        </div>
        <div className="d-grid">
          <button className="btn btn-primary" type="submit" disabled={pending || !phone || !password}>
            {pending && <span className="spinner-border spinner-border-sm me-1" />}
            Entrar
          </button>
        </div>
      </form>
    </AuthShell>
  )
}
