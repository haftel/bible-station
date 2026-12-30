<script setup>
import { computed, onMounted } from 'vue'
import { BookOpen, BookOpenText, Brain, Heart, House, Monitor, Moon, Search, Settings, Sun, TrendingUp, Users } from '@lucide/vue'
import { useMemorySync } from '@/composables/useMemorySync'
import { useSettings } from '@/composables/useSettings'

const { user, initSync } = useMemorySync()
const { settings, initSync: initSettingsSync, updateSettings } = useSettings()
onMounted(() => {
  initSync()
  initSettingsSync()
})

const links = computed(() => {
  const base = [
    ['/', 'Home', House],
    ['/memory', 'Memory', Brain],
    ['/throughthebible', 'Reading', BookOpenText],
    ['/search', 'Search', Search],
  ]
  if (user.value) {
    base.push(['/journey', 'Journey', TrendingUp])
    base.push(['/community', 'Community', Users])
  }
  base.push(['/verses-for-feelings', 'Feelings', Heart])
  return base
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
        <router-link v-for="[path, label, icon] in links" :key="path" :to="path"
          :class="{ selected: $route.path === '/memory/mobile' && path === '/memory' }">
          <component :is="icon" :size="18" />{{ label }}
        </router-link>
      </nav>
      <div class="right-controls">
        <div class="modes" role="group" aria-label="Appearance">
          <button v-for="[mode, icon] in modes" :key="mode" :title="`Use ${mode} appearance`"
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
.bar { background: var(--card-bg); border-bottom: 1px solid var(--border-color); }
.inner, nav, a, .modes { display: flex; align-items: center; }
.inner { max-width: 1184px; margin: auto; padding: 17px 32px; justify-content: space-between; gap: 12px; }
a { text-decoration: none; color: var(--text-light); gap: 8px; }
.brand { font: 800 23px var(--heading-font); letter-spacing: -.7px; color: var(--text-main); gap: 11px; }
.brand span { display: grid; place-items: center; background: var(--action-fill); color: white; width: 41px; height: 41px; border-radius: 13px; }
nav { gap: 5px; }
nav a { padding: 9px 16px; border-radius: 24px; font-size: 15px; font-weight: 600; }
nav a:hover, .modes button:hover { color: var(--accent-color); }
.router-link-active:not(.brand), .selected { background: color-mix(in srgb, var(--accent-color) 11%, transparent); color: var(--accent-color); }
.modes { padding: 4px; background: var(--bg-color); border: 1px solid var(--border-color); border-radius: 24px; }
.right-controls { display: flex; align-items: center; gap: 8px; }
.settings-icon-btn { display: grid; place-items: center; width: 38px; height: 38px; border-radius: 50%; border: 1px solid var(--border-color); background: var(--bg-color); color: var(--text-light); }
.settings-icon-btn:hover, .settings-icon-btn.router-link-active { color: var(--accent-color); border-color: var(--accent-color); }
button { display: grid; place-items: center; border: none; background: transparent; color: var(--text-light); border-radius: 18px; width: 34px; height: 30px; cursor: pointer; }
button[aria-pressed=true] { color: var(--accent-color); background: var(--elevated); box-shadow: var(--shadow-sm); }
@media(min-width: 761px) and (max-width: 925px) {
  .inner { padding: 14px 24px; }
  nav a { padding: 9px; font-size: 14px; gap: 5px; }
  .brand { font-size: 20px; gap: 8px; }
}
@media(max-width: 760px) {
  .inner { padding: 12px 16px; flex-wrap: wrap; }
  nav { order: 3; width: 100%; justify-content: space-evenly; }
}
@media(max-width: 540px) {
  .brand { font-size: 19px; gap: 7px; }
  .brand span { width: 35px; height: 35px; }
  nav a { flex-direction: column; padding: 6px 0; flex: 1; font-size: 12px; gap: 2px; border-radius: 14px; }
  button { width: 31px; }
}
</style>
