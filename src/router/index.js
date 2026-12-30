import { createRouter, createWebHistory } from 'vue-router'
import HomeView from '@/views/HomeView.vue'

const isMobileDevice = () => {
  if (typeof window === 'undefined') return false
  const uaMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent || '')
  return uaMobile || window.innerWidth <= 767
}

const routes = [
  {
    path: '/',
    name: 'Home',
    component: HomeView,
    meta: { title: 'Bible Station - Scripture Memory & Encouragement' }
  },
  {
    path: '/devotionals',
    name: 'Devotionals',
    component: () => import('@/views/DevotionalsView.vue'),
    meta: { title: 'Devotionals - Bible Station' }
  },
  {
    path: '/memory',
    name: 'Memory',
    component: () => import('@/views/MemoryView.vue'),
    meta: { title: 'Scripture Memorizer - Bible Station' },
    beforeEnter: (to) => {
      if (isMobileDevice()) {
        return { path: '/memory/mobile', query: to.query, replace: true }
      }
    }
  },
  {
    path: '/memory/mobile',
    name: 'MobileMemory',
    component: () => import('@/views/PhoneMemoryView.vue'),
    meta: {
      title: 'Scripture Memorizer - Mobile',
      isPhoneApp: true
    }
  },
  {
    path: '/phonememory',
    redirect: to => ({ path: '/memory/mobile', query: to.query })
  },
  {
    path: '/phone-memory',
    redirect: to => ({ path: '/memory/mobile', query: to.query })
  },
  {
    path: '/verses-for-feelings',
    name: 'VersesForFeelings',
    component: () => import('@/views/VersesForFeelingsView.vue'),
    meta: { title: 'Scripture for Every Season - Bible Station' }
  },
  {
    path: '/throughthebible',
    name: 'ThroughTheBible',
    component: () => import('@/views/ThroughTheBibleView.vue'),
    meta: { title: 'Read Through the Bible - Bible Station' }
  },
  {
    path: '/reading-plans',
    redirect: { path: '/throughthebible', query: { tab: 'plans' } }
  },
  {
    path: '/journey',
    name: 'Journey',
    component: () => import('@/views/JourneyView.vue'),
    meta: { title: 'Your Journey - Bible Station' }
  },
  {
    path: '/notes',
    name: 'StudyBible',
    component: () => import('@/views/StudyBibleView.vue'),
    meta: { title: 'My Study Bible - Bible Station' }
  },
  {
    path: '/settings',
    name: 'Settings',
    component: () => import('@/views/SettingsView.vue'),
    meta: { title: 'Settings - Bible Station' }
  },
  {
    path: '/search',
    name: 'Search',
    component: () => import('@/views/SearchView.vue'),
    meta: { title: 'Bible Search - Bible Station' }
  },
  {
    path: '/community',
    name: 'Community',
    component: () => import('@/views/CommunityView.vue'),
    meta: { title: 'Community - Bible Station' }
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: '/'
  }
]

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
  scrollBehavior(to, from, savedPosition) {
    if (savedPosition) {
      return savedPosition
    }
    // Let the DevotionalsView component handle its own scrolling for deep links
    if (to.query.post) {
      return false
    }
    return { top: 0 }
  }
})

router.afterEach((to) => {
  if (to.meta.title) {
    document.title = to.meta.title
  }
})

export default router
