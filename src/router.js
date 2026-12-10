import { createRouter, createWebHistory } from 'vue-router'
import { getSession } from './api/session'
import AppLayout from './components/layout/AppLayout.vue'
import NotFoundPage from './components/NotFoundPage.vue'
import ChangePasswordPage from './features/auth/ChangePasswordPage.vue'
import LoginPage from './features/auth/LoginPage.vue'

function safeFrom(raw) {
  const value = Array.isArray(raw) ? raw[0] : raw
  if (typeof value === 'string' && value.startsWith('/') && !value.startsWith('//')) return value
  return null
}

const routes = [
  { path: '/login', component: LoginPage, meta: { public: true } },
  {
    path: '/change-password',
    component: ChangePasswordPage,
    meta: { requiresAuth: true },
  },
  {
    path: '/',
    component: AppLayout,
    meta: { requiresAuth: true },
    children: [
      { path: '', component: () => import('./features/dashboard/DashboardPage.vue') },
      { path: 'analytics', component: () => import('./features/analytics/AnalyticsPage.vue') },
      { path: 'deliveries', component: () => import('./features/deliveries/DeliveriesPage.vue') },
      { path: 'deliveries/:id', component: () => import('./features/deliveries/DeliveryDetailPage.vue') },
      { path: 'orders', component: () => import('./features/orders/OrdersPage.vue') },
      { path: 'orders/:id', component: () => import('./features/orders/OrderDetailPage.vue') },
      { path: 'refunds', component: () => import('./features/refunds/RefundsPage.vue') },
      { path: 'refunds/:id', component: () => import('./features/refunds/RefundsPage.vue') },
      { path: 'merchants', component: () => import('./features/merchants/MerchantsPage.vue') },
      { path: 'merchants/:id', component: () => import('./features/merchants/MerchantDetailPage.vue') },
      { path: 'couriers', component: () => import('./features/couriers/CouriersPage.vue') },
      { path: 'couriers/:id', component: () => import('./features/couriers/CourierDetailPage.vue') },
      { path: 'users', component: () => import('./features/users/UsersPage.vue') },
      { path: 'users/:id', component: () => import('./features/users/UserDetailPage.vue') },
      { path: 'buyers', component: () => import('./features/buyers/BuyersPage.vue') },
      { path: 'engagement/push', component: () => import('./features/engagement/PushCampaignsPage.vue') },
      { path: 'engagement/in-app', component: () => import('./features/engagement/InAppMessagesPage.vue') },
      { path: 'catalog/categories', component: () => import('./features/catalog/CategoriesPage.vue') },
      { path: 'catalog/attributes', component: () => import('./features/catalog/AttributesPage.vue') },
      { path: 'coupons', component: () => import('./features/coupons/CouponsPage.vue') },
      { path: 'campaigns', component: () => import('./features/campaigns/CampaignsPage.vue') },
      { path: 'campaigns/:id', component: () => import('./features/campaigns/CampaignEditorPage.vue') },
      { path: 'reviews', component: () => import('./features/reviews/ReviewsPage.vue') },
      { path: 'settlements', component: () => import('./features/settlements/SettlementsPage.vue') },
      { path: 'delivery-settings', component: () => import('./features/settings/DeliverySettingsPage.vue') },
      { path: 'settings', component: () => import('./features/settings/PlatformSettingsPage.vue') },
      { path: 'account/password', component: () => import('./features/auth/AccountPasswordPage.vue') },
      { path: ':pathMatch(.*)*', component: NotFoundPage },
    ],
  },
]

export const router = createRouter({
  history: createWebHistory(),
  routes,
})

router.beforeEach((to) => {
  const user = getSession()?.user ?? null
  if (to.matched.some((r) => r.meta.requiresAuth)) {
    if (!user) {
      return {
        path: '/login',
        query: to.fullPath && to.fullPath !== '/' ? { from: to.fullPath } : undefined,
      }
    }
    if (user.mustChangePassword && to.path !== '/change-password') {
      return '/change-password'
    }
  }
  if (to.path === '/login' && user) {
    return user.mustChangePassword ? '/change-password' : (safeFrom(to.query.from) || '/')
  }
  return true
})
