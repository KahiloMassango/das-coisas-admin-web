import { useNavigate } from 'react-router'
import { Card, PageTitle } from '../../components/ui/basics'
import { ChangePasswordForm } from './ChangePasswordPage'

export function AccountPasswordPage() {
  const navigate = useNavigate()
  return (
    <>
      <PageTitle title="Alterar palavra-passe" crumbs={[{ label: 'Painel', to: '/' }, { label: 'Conta' }]} />
      <div className="row">
        <div className="col-lg-6 col-xl-5">
          <Card>
            <ChangePasswordForm onDone={() => navigate('/')} />
          </Card>
        </div>
      </div>
    </>
  )
}
