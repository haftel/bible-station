<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import {
  BookOpen,
  BookOpenText,
  Brain,
  ChevronDown,
  House,
  Monitor,
  Moon,
  Search,
  Settings,
  Sun,
  TrendingUp,
  Users
} from '@lucide/vue'
import { useMemorySync } from '@/composables/useMemorySync'
import { useSettings } from '@/composables/useSettings'

const route = useRoute()
const { user, initSync } = useMemorySync()
const { settings, initSync: initSettingsSync, updateSettings } = useSettings()

const bibleMenuOpen = ref(false)
const bibleMenuRef = ref(null)

const bibleLinks = [
  ['/throughthebible', 'Read', BookOpenText],
  ['/memory', 'Memorize', Brain],
  ['/search', 'Search', Search],
]

const isBibleActive = computed(() => {
  const p = route.path
  return p === '/throughthebible' || p === '/memory' || p === '/memory/mobile' || p === '/search' || p === '/notes'
})

const closeBibleMenu = () => {
  bibleMenuOpen.value = false
}

const onDocClick = (e) => {
  if (bibleMenuRef.value && !bibleMenuRef.value.contains(e.target)) {
    bibleMenuOpen.value = false
  }
}

const onKeyDown = (e) => {
  if (e.key === 'Escape') bibleMenuOpen.value = false
}

watch(() => route.fullPath, closeBibleMenu)

onMounted(() => {
  initSync()
  initSettingsSync()
  document.addEventListener('click', onDocClick)
  document.addEventListener('keydown', onKeyDown)
})

onUnmounted(() => {
  document.removeEventListener('click', onDocClick)
  document.removeEventListener('keydown', onKeyDown)
})

const modes = [['light', Sun], ['system', Monitor], ['dark', Moon]]
const appearance = computed(() => settings.value.appearance || 'system')
function select(mode) {
  updateSettings({ appearance: mode })
}
</script>

<template>
  <header class="bar">
    <div class="inner">
      <router-link class="brand" to="/">
        <span><BookOpen :size="26" /></span>Bible Station
      </router-link>
      <nav aria-label="Main">
        <router-link to="/">
          <House :size="18" />Home
        </router-link>

        <div ref="bibleMenuRef" class="nav-dropdown">
          <button
            type="button"
            class="nav-trigger"
            :class="{ selected: isBibleActive }"
            :aria-expanded="bibleMenuOpen"
            aria-haspopup="menu"
            @click.stop="bibleMenuOpen = !bibleMenuOpen"
          >
            <BookOpenText :size="18" />
            <span>Bible</span>
            <ChevronDown :size="15" class="chevron" :class="{ open: bibleMenuOpen }" />
          </button>

          <div v-if="bibleMenuOpen" class="dropdown-menu" role="menu">
            <router-link
              v-for="[path, label, icon] in bibleLinks"
              :key="path"
              :to="path"
              role="menuitem"
              class="dropdown-item"
              :class="{ selected: route.path === '/memory/mobile' && path === '/memory' }"
              @click="closeBibleMenu"
            >
              <component :is="icon" :size="17" />
              <span>{{ label }}</span>
            </router-link>
          </div>
        </div>

        <router-link to="/community">
          <Users :size="18" />Community
        </router-link>

        <router-link v-if="user" to="/journey">
          <TrendingUp :size="18" />Journey
        </router-link>
      </nav>
      <div class="right-controls">
        <div class="modes" role="group" aria-label="Appearance">
          <button v-for="[mode, icon] in modes" :key="mode" class="mode-btn" :title="`Use ${mode} appearance`"
            :aria-label="`Use ${mode} appearance`" :aria-pressed="appearance === mode" @click="select(mode)">
            <component :is="icon" :size="17" />
          </button>
        </div>
        <router-link to="/settings" class="settings-icon-btn" title="Reading & Personalization Settings" aria-label="Settings">
          <Settings :size="18" />
        </router-link>
      </div>
    </div>
  </header>
</template>

<style scoped>
.bar { background: var(--card-bg); border-bottom: 1px solid var(--border-color); position: relative; z-index: 100; }
.inner, nav, a, .modes, .nav-trigger { display: flex; align-items: center; }
.inner { max-width: 1184px; margin: auto; padding: 17px 32px; justify-content: space-between; gap: 12px; }
a { text-decoration: none; color: var(--text-light); gap: 8px; }
.brand { font: 800 23px var(--heading-font); letter-spacing: -.7px; color: var(--text-main); gap: 11px; }
.brand span { display: grid; place-items: center; background: var(--action-fill); color: white; width: 41px; height: 41px; border-radius: 13px; }
nav { gap: 5px; }
nav > a, .nav-trigger {
  padding: 9px 16px;
  border-radius: 24px;
  font: 600 15px var(--body-font);
  color: var(--text-light);
  border: none;
  background: transparent;
  cursor: pointer;
  gap: 8px;
}
nav > a:hover, .nav-trigger:hover, .mode-btn:hover { color: var(--accent-color); }
.router-link-active:not(.brand), .selected {
  background: color-mix(in srgb, var(--accent-color) 11%, transparent);
  color: var(--accent-color);
}

.nav-dropdown { position: relative; }
.chevron { transition: transform 0.15s ease; }
.chevron.open { transform: rotate(180deg); }
.dropdown-menu {
  position: absolute;
  top: calc(100% + 8px);
  left: 0;
  min-width: 176px;
  padding: 6px;
  background: var(--card-bg);
  border: 1px solid var(--border-color);
  border-radius: 16px;
  box-shadow: var(--shadow-lg);
  display: flex;
  flex-direction: column;
  gap: 2px;
  z-index: 200;
}
.dropdown-item {
  padding: 9px 12px;
  border-radius: 11px;
  font-size: 14.5px;
  font-weight: 600;
  color: var(--text-main);
  gap: 10px;
}
.dropdown-item:hover {
  background: var(--bg-subtle);
  color: var(--accent-color);
}
.dropdown-item.router-link-active, .dropdown-item.selected {
  background: color-mix(in srgb, var(--accent-color) 11%, transparent);
  color: var(--accent-color);
}

.modes { padding: 4px; background: var(--bg-color); border: 1px solid var(--border-color); border-radius: 24px; }
.right-controls { display: flex; align-items: center; gap: 8px; }
.settings-icon-btn { display: grid; place-items: center; width: 38px; height: 38px; border-radius: 50%; border: 1px solid var(--border-color); background: var(--bg-color); color: var(--text-light); }
.settings-icon-btn:hover, .settings-icon-btn.router-link-active { color: var(--accent-color); border-color: var(--accent-color); }
.mode-btn { display: grid; place-items: center; border: none; background: transparent; color: var(--text-light); border-radius: 18px; width: 34px; height: 30px; cursor: pointer; }
.mode-btn[aria-pressed=true] { color: var(--accent-color); background: var(--elevated); box-shadow: var(--shadow-sm); }

@media(min-width: 761px) and (max-width: 925px) {
  .inner { padding: 14px 24px; }
  nav > a, .nav-trigger { padding: 9px 12px; font-size: 14px; gap: 5px; }
  .brand { font-size: 20px; gap: 8px; }
}
@media(max-width: 760px) {
  .inner { padding: 12px 16px; flex-wrap: wrap; }
  nav { order: 3; width: 100%; justify-content: space-evenly; }
}
@media(max-width: 540px) {
  .brand { font-size: 19px; gap: 7px; }
  .brand span { width: 35px; height: 35px; }
  nav > a, .nav-trigger { flex-direction: column; padding: 6px 8px; font-size: 12px; gap: 2px; border-radius: 14px; }
  .nav-trigger .chevron { display: none; }
  .dropdown-menu { left: 50%; transform: translateX(-50%); }
  .mode-btn { width: 31px; }
}
</style>
