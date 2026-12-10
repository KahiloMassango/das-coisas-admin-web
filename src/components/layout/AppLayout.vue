<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { hasRole } from '../../api/session'
import { useAuth } from '../../auth/auth'
import { Icon } from '../ui'
import AlertsDropdown from './AlertsDropdown.vue'
import Sidebar from './Sidebar.vue'
import { useDropdown } from './useDropdown'

const MOBILE_BREAKPOINT = 1140
const MENU_KEY = 'ldc-admin-menu'
const THEME_KEY = 'ldc-admin-theme'
const YEAR = new Date().getFullYear()

function readPref(key) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function writePref(key, value) {
  try {
    localStorage.setItem(key, value)
  } catch {
    // preferences are best effort
  }
}

const html = document.documentElement
const isMobile = ref(window.innerWidth <= MOBILE_BREAKPOINT)
const condensed = ref(readPref(MENU_KEY) === 'condensed')
const mobileOpen = ref(false)
const theme = ref(html.getAttribute('data-bs-theme') === 'dark' ? 'dark' : 'light')

const onResize = () => {
  isMobile.value = window.innerWidth <= MOBILE_BREAKPOINT
}

onMounted(() => {
  window.addEventListener('resize', onResize)
})

onUnmounted(() => {
  window.removeEventListener('resize', onResize)
  html.classList.remove('sidebar-enable')
  document.body.style.overflow = ''
})

watch(
  [isMobile, condensed],
  ([mob, cond]) => {
    html.setAttribute('data-menu-size', mob ? 'hidden' : cond ? 'condensed' : 'default')
  },
  { immediate: true },
)

watch(
  [isMobile, mobileOpen],
  ([mob, open]) => {
    html.classList.toggle('sidebar-enable', mob && open)
    document.body.style.overflow = mob && open ? 'hidden' : ''
  },
  { immediate: true },
)

watch(
  theme,
  (t) => {
    html.setAttribute('data-bs-theme', t)
    writePref(THEME_KEY, t)
  },
  { immediate: true },
)

function toggleMenu() {
  if (isMobile.value) {
    mobileOpen.value = !mobileOpen.value
  } else {
    const next = !condensed.value
    condensed.value = next
    writePref(MENU_KEY, next ? 'condensed' : 'default')
  }
}

function closeMobile() {
  mobileOpen.value = false
}

function toggleTheme() {
  theme.value = theme.value === 'dark' ? 'light' : 'dark'
}

const route = useRoute()
watch(() => route.path, closeMobile)

const { user, logout } = useAuth()
const { open: userOpen, setOpen: setUserOpen, toggle: toggleUser, elRef: userMenuRef } = useDropdown()
const role = computed(() => (hasRole(user.value, 'SUPER_USER') ? 'Super utilizador' : 'Administrador'))
</script>

<template>
  <div class="wrapper">
    <header class="topbar">
      <div class="container-fluid">
        <div class="navbar-header">
          <div class="d-flex align-items-center">
            <div class="topbar-item">
              <button type="button" class="button-toggle-menu me-2" aria-label="Menu" @click="toggleMenu">
                <Icon name="bx-menu" class="fs-24 align-middle" />
              </button>
            </div>
            <div class="topbar-item d-none d-sm-flex">
              <h4 class="fw-bold topbar-button pe-none text-uppercase mb-0">Backoffice</h4>
            </div>
          </div>
          <div class="d-flex align-items-center gap-1">
            <div class="topbar-item">
              <button type="button" class="topbar-button" aria-label="Alternar tema" @click="toggleTheme">
                <Icon :name="theme === 'dark' ? 'bx-sun' : 'bx-moon'" class="fs-24 align-middle" />
              </button>
            </div>
            <AlertsDropdown />
            <div ref="userMenuRef" class="dropdown topbar-item">
              <button
                type="button"
                class="topbar-button d-flex align-items-center gap-2"
                :aria-expanded="userOpen"
                @click="toggleUser()"
              >
                <span class="avatar-sm rounded-circle bg-primary bg-opacity-10 d-flex align-items-center justify-content-center">
                  <span class="fw-semibold text-primary">{{ (user?.firstName ?? '?').slice(0, 1).toUpperCase() }}</span>
                </span>
                <span class="d-none d-md-flex flex-column text-start lh-sm">
                  <span class="fw-medium text-dark">{{ user?.firstName }}</span>
                  <span class="fs-12 text-muted">{{ role }}</span>
                </span>
              </button>
              <div
                :class="`dropdown-menu dropdown-menu-end${userOpen ? ' show' : ''}`"
                style="right: 0; top: 100%"
              >
                <h6 class="dropdown-header">Olá, {{ user?.firstName }}</h6>
                <RouterLink class="dropdown-item" to="/account/password" @click="setUserOpen(false)">
                  <Icon name="bx-key" class="text-muted fs-18 align-middle me-1" /> Alterar palavra-passe
                </RouterLink>
                <div class="dropdown-divider my-1" />
                <button type="button" class="dropdown-item text-danger" @click="logout()">
                  <Icon name="bx-log-out" class="fs-18 align-middle me-1" /> Terminar sessão
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </header>

    <Sidebar />
    <div v-if="isMobile && mobileOpen" class="offcanvas-backdrop fade show" @click="closeMobile" />

    <div class="page-content">
      <div class="container-fluid">
        <RouterView />
      </div>
      <footer class="footer">
        <div class="container-fluid">
          <div class="row">
            <div class="col-12 text-center text-muted fs-13">
              {{ YEAR }} © Loja das Coisas — Backoffice da plataforma
            </div>
          </div>
        </div>
      </footer>
    </div>
  </div>
</template>
