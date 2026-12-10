import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { lazy, Suspense, type ComponentType } from 'react'
import { BrowserRouter, Link, Route, Routes } from 'react-router'
import { ApiError } from './api/client'
import { AuthProvider, RequireAuth } from './auth/AuthProvider'
import { AppLayout } from './components/layout/AppLayout'
import { Empty, Loading } from './components/ui/basics'
import { ToastProvider } from './components/ui/ToastProvider'
import { ChangePasswordPage } from './features/auth/ChangePasswordPage'
import { LoginPage } from './features/auth/LoginPage'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15_000,
      retry: (count, err) => !(err instanceof ApiError && err.status >= 400 && err.status < 500) && count < 2,
    },
  },
})

/** Code-split a named page export. */
function page<M extends Record<string, unknown>>(loader: () => Promise<M>, name: keyof M) {
  return lazy(async () => ({ default: (await loader())[name] as ComponentType }))
}

const DashboardPage = page(() => import('./features/dashboard/DashboardPage'), 'DashboardPage')
const AnalyticsPage = page(() => import('./features/analytics/AnalyticsPage'), 'AnalyticsPage')
const MerchantsPage = page(() => import('./features/merchants/MerchantsPage'), 'MerchantsPage')
const MerchantDetailPage = page(() => import('./features/merchants/MerchantDetailPage'), 'MerchantDetailPage')
const CouriersPage = page(() => import('./features/couriers/CouriersPage'), 'CouriersPage')
const CourierDetailPage = page(() => import('./features/couriers/CourierDetailPage'), 'CourierDetailPage')
const BuyersPage = page(() => import('./features/buyers/BuyersPage'), 'BuyersPage')
const UsersPage = page(() => import('./features/users/UsersPage'), 'UsersPage')
const UserDetailPage = page(() => import('./features/users/UserDetailPage'), 'UserDetailPage')
const PushCampaignsPage = page(() => import('./features/engagement/PushCampaignsPage'), 'PushCampaignsPage')
const InAppMessagesPage = page(() => import('./features/engagement/InAppMessagesPage'), 'InAppMessagesPage')
const DeliveriesPage = page(() => import('./features/deliveries/DeliveriesPage'), 'DeliveriesPage')
const DeliveryDetailPage = page(() => import('./features/deliveries/DeliveryDetailPage'), 'DeliveryDetailPage')
const DeliverySettingsPage = page(() => import('./features/settings/DeliverySettingsPage'), 'DeliverySettingsPage')
const PlatformSettingsPage = page(() => import('./features/settings/PlatformSettingsPage'), 'PlatformSettingsPage')
const OrdersPage = page(() => import('./features/orders/OrdersPage'), 'OrdersPage')
const OrderDetailPage = page(() => import('./features/orders/OrderDetailPage'), 'OrderDetailPage')
const RefundsPage = page(() => import('./features/refunds/RefundsPage'), 'RefundsPage')
const SettlementsPage = page(() => import('./features/settlements/SettlementsPage'), 'SettlementsPage')
const CategoriesPage = page(() => import('./features/catalog/CategoriesPage'), 'CategoriesPage')
const AttributesPage = page(() => import('./features/catalog/AttributesPage'), 'AttributesPage')
const CouponsPage = page(() => import('./features/coupons/CouponsPage'), 'CouponsPage')
const CampaignsPage = page(() => import('./features/campaigns/CampaignsPage'), 'CampaignsPage')
const CampaignEditorPage = page(() => import('./features/campaigns/CampaignEditorPage'), 'CampaignEditorPage')
const ReviewsPage = page(() => import('./features/reviews/ReviewsPage'), 'ReviewsPage')
const AccountPasswordPage = page(() => import('./features/auth/AccountPasswordPage'), 'AccountPasswordPage')

function NotFound() {
  return (
    <div className="card">
      <Empty icon="bx-error" title="Página não encontrada">
        <Link to="/">Voltar ao painel</Link>
      </Empty>
    </div>
  )
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <BrowserRouter>
          <AuthProvider>
            <Suspense fallback={<Loading />}>
              <Routes>
                <Route path="/login" element={<LoginPage />} />
                <Route element={<RequireAuth />}>
                  <Route path="/change-password" element={<ChangePasswordPage />} />
                  <Route element={<AppLayout />}>
                    <Route index element={<DashboardPage />} />
                    <Route path="analytics" element={<AnalyticsPage />} />
                    <Route path="deliveries" element={<DeliveriesPage />} />
                    <Route path="deliveries/:id" element={<DeliveryDetailPage />} />
                    <Route path="orders" element={<OrdersPage />} />
                    <Route path="orders/:id" element={<OrderDetailPage />} />
                    <Route path="refunds" element={<RefundsPage />} />
                    <Route path="refunds/:id" element={<RefundsPage />} />
                    <Route path="merchants" element={<MerchantsPage />} />
                    <Route path="merchants/:id" element={<MerchantDetailPage />} />
                    <Route path="couriers" element={<CouriersPage />} />
                    <Route path="couriers/:id" element={<CourierDetailPage />} />
                    <Route path="users" element={<UsersPage />} />
                    <Route path="users/:id" element={<UserDetailPage />} />
                    <Route path="buyers" element={<BuyersPage />} />
                    <Route path="engagement/push" element={<PushCampaignsPage />} />
                    <Route path="engagement/in-app" element={<InAppMessagesPage />} />
                    <Route path="catalog/categories" element={<CategoriesPage />} />
                    <Route path="catalog/attributes" element={<AttributesPage />} />
                    <Route path="coupons" element={<CouponsPage />} />
                    <Route path="campaigns" element={<CampaignsPage />} />
                    <Route path="campaigns/:id" element={<CampaignEditorPage />} />
                    <Route path="reviews" element={<ReviewsPage />} />
                    <Route path="settlements" element={<SettlementsPage />} />
                    <Route path="delivery-settings" element={<DeliverySettingsPage />} />
                    <Route path="settings" element={<PlatformSettingsPage />} />
                    <Route path="account/password" element={<AccountPasswordPage />} />
                    <Route path="*" element={<NotFound />} />
                  </Route>
                </Route>
              </Routes>
            </Suspense>
          </AuthProvider>
        </BrowserRouter>
      </ToastProvider>
    </QueryClientProvider>
  )
}
