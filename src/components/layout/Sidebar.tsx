import { useQuery } from '@tanstack/react-query'
import { NavLink } from 'react-router'
import { merchantsApi, refundsApi } from '../../api/endpoints'
import { Icon } from '../ui/basics'

interface NavEntry {
  to: string
  label: string
  icon: string
  end?: boolean
  badge?: number
}

function useAttentionCounts() {
  const pendingMerchants = useQuery({
    queryKey: ['merchants', 'list', { status: 'PENDING', size: 1 }],
    queryFn: () => merchantsApi.list({ status: 'PENDING', size: 1 }),
    staleTime: 60_000,
  })
  const manualRefunds = useQuery({
    queryKey: ['refunds', 'list', { status: 'MANUAL_REQUIRED', size: 1 }],
    queryFn: () => refundsApi.list({ status: 'MANUAL_REQUIRED', size: 1 }),
    staleTime: 60_000,
  })
  return {
    merchants: pendingMerchants.data?.totalItems ?? 0,
    refunds: manualRefunds.data?.totalItems ?? 0,
  }
}

export function Sidebar() {
  const counts = useAttentionCounts()

  const groups: { title: string; items: NavEntry[] }[] = [
    {
      title: 'Geral',
      items: [
        { to: '/', label: 'Painel', icon: 'bx-grid-alt', end: true },
        { to: '/analytics', label: 'Análises', icon: 'bx-line-chart' },
      ],
    },
    {
      title: 'Operações',
      items: [
        { to: '/deliveries', label: 'Entregas', icon: 'bxs-truck' },
        { to: '/orders', label: 'Encomendas', icon: 'bx-receipt' },
        { to: '/refunds', label: 'Reembolsos', icon: 'bx-undo', badge: counts.refunds },
      ],
    },
    {
      title: 'Contas',
      items: [
        { to: '/merchants', label: 'Lojas', icon: 'bx-store', badge: counts.merchants },
        { to: '/couriers', label: 'Estafetas', icon: 'bx-cycling' },
        { to: '/users', label: 'Utilizadores', icon: 'bx-user' },
        { to: '/buyers', label: 'Clientes', icon: 'bx-group' },
      ],
    },
    {
      title: 'Catálogo',
      items: [
        { to: '/catalog/categories', label: 'Categorias', icon: 'bx-category' },
        { to: '/catalog/attributes', label: 'Atributos', icon: 'bx-palette' },
      ],
    },
    {
      title: 'Marketing',
      items: [
        { to: '/campaigns', label: 'Campanhas', icon: 'bx-layout' },
        { to: '/coupons', label: 'Cupões', icon: 'bx-purchase-tag' },
        { to: '/reviews', label: 'Avaliações', icon: 'bx-star' },
      ],
    },
    {
      title: 'Comunicação',
      items: [
        { to: '/engagement/push', label: 'Push FCM', icon: 'bx-bell' },
        { to: '/engagement/in-app', label: 'Mensagens In-App', icon: 'bx-message-square-detail' },
      ],
    },
    {
      title: 'Finanças',
      items: [{ to: '/settlements', label: 'Liquidações', icon: 'bx-wallet' }],
    },
    {
      title: 'Configuração',
      items: [
        { to: '/delivery-settings', label: 'Preços de entrega', icon: 'bx-calculator' },
        { to: '/settings', label: 'Configurações', icon: 'bx-cog' },
      ],
    },
  ]

  return (
    <div className="main-nav">
      <div className="logo-box">
        <NavLink to="/" className="brand" aria-label="Loja das Coisas — painel">
          <span className="brand-mark">LdC</span>
          <span className="brand-name">Loja das Coisas</span>
        </NavLink>
      </div>
      <div className="scrollbar sidebar-scroll">
        <ul className="navbar-nav" id="navbar-nav">
          {groups.map((g) => (
            <SidebarGroup key={g.title} title={g.title} items={g.items} />
          ))}
        </ul>
      </div>
    </div>
  )
}

function SidebarGroup({ title, items }: { title: string; items: NavEntry[] }) {
  return (
    <>
      <li className="menu-title">{title}</li>
      {items.map((item) => (
        <li key={item.to} className="nav-item">
          <NavLink to={item.to} end={item.end} className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}>
            <span className="nav-icon">
              <Icon name={item.icon} />
            </span>
            <span className="nav-text">{item.label}</span>
            {!!item.badge && <span className="badge bg-danger rounded-pill ms-auto nav-badge">{item.badge}</span>}
          </NavLink>
        </li>
      ))}
    </>
  )
}
