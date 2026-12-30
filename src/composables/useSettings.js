import { ref, computed } from 'vue'
import { supabase, isSupabaseConfigured } from '@/utils/supabaseClient'

const STORAGE_KEY = 'bible_station_settings_v1'
const LEGACY_THEME_KEY = 'bible_station_appearance_mode'

export const APPEARANCE_OPTIONS = [
  { id: 'system', label: 'System' },
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
  { id: 'sepia', label: 'Sepia' },
  { id: 'oled', label: 'OLED Black' }
]

export const ACCENT_OPTIONS = [
  { id: 'indigo', label: 'Indigo', swatch: '#4055b5' },
  { id: 'teal', label: 'Teal', swatch: '#0f766e' },
  { id: 'sage', label: 'Sage', swatch: '#4d7c5b' },
  { id: 'rose', label: 'Rose', swatch: '#be123c' },
  { id: 'amber', label: 'Amber', swatch: '#b45309' },
  { id: 'slate', label: 'Slate', swatch: '#475569' }
]

export const FONT_SIZE_MAP = {
  1: '0.95rem',
  2: '1.05rem',
  3: '1.18rem',
  4: '1.34rem',
  5: '1.52rem'
}

export const LINE_SPACING_MAP = {
  compact: '1.45',
  normal: '1.7',
  relaxed: '2.0'
}

const DEFAULT_SETTINGS = () => ({
  appearance: 'system',
  accentColor: 'indigo',
  fontFamily: 'serif',
  fontSize: 3,
  lineSpacing: 'normal',
  autoShowChapterGuide: true,
  showStudyQuestions: false,
  readingHistory: []
})

const displayName = ref('')
const settings = ref(DEFAULT_SETTINGS())
const updatedAt = ref(null)
const user = ref(null)
const syncStatus = ref(isSupabaseConfigured ? 'idle' : 'local-only')

let localLoaded = false
let authListenerInitialized = false
let syncTimer = null
let suppressNextSync = false

export const applyDomSettings = (s) => {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  const app = s.appearance || 'system'
  if (app === 'system') {
    delete root.dataset.theme
  } else {
    root.dataset.theme = app
  }
  const accent = s.accentColor || 'indigo'
  if (accent === 'indigo') {
    delete root.dataset.accent
  } else {
    root.dataset.accent = accent
  }

  root.style.setProperty(
    '--reader-font-family',
    s.fontFamily === 'sans' ? 'var(--body-font)' : 'var(--scripture-font)'
  )
  root.style.setProperty('--reader-font-size', FONT_SIZE_MAP[s.fontSize] || FONT_SIZE_MAP[3])
  root.style.setProperty('--reader-line-height', LINE_SPACING_MAP[s.lineSpacing] || LINE_SPACING_MAP.normal)

  try {
    localStorage.setItem(LEGACY_THEME_KEY, app)
  } catch {}
}

const loadLocal = () => {
  if (localLoaded) return
  localLoaded = true
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (typeof parsed.displayName === 'string') displayName.value = parsed.displayName
      if (parsed.settings && typeof parsed.settings === 'object') {
        settings.value = { ...DEFAULT_SETTINGS(), ...parsed.settings }
      }
      if (parsed.updatedAt) updatedAt.value = parsed.updatedAt
    } else {
      const legacyTheme = localStorage.getItem(LEGACY_THEME_KEY)
      if (legacyTheme && ['system', 'light', 'dark', 'sepia', 'oled'].includes(legacyTheme)) {
        settings.value.appearance = legacyTheme
      }
    }
  } catch (err) {
    console.error('Failed to load settings:', err)
  }
  applyDomSettings(settings.value)
}

const serialize = () => ({
  displayName: displayName.value,
  settings: settings.value,
  updatedAt: updatedAt.value || new Date().toISOString()
})

const saveLocal = () => {
  updatedAt.value = new Date().toISOString()
  applyDomSettings(settings.value)
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(serialize()))
  } catch (err) {
    console.error('Failed to save settings:', err)
  }
}

const mergeHistory = (localHist = [], remoteHist = []) => {
  const byKey = new Map()
  for (const item of [...(localHist || []), ...(remoteHist || [])]) {
    if (!item || !item.bookId || !item.chapter) continue
    const k = `${item.bookId}:${item.chapter}`
    const prev = byKey.get(k)
    const tNew = new Date(item.visitedAt || 0).getTime() || 0
    const tOld = prev ? (new Date(prev.visitedAt || 0).getTime() || 0) : -1
    if (!prev || tNew >= tOld) {
      byKey.set(k, item)
    }
  }
  return Array.from(byKey.values())
    .sort((a, b) => (new Date(b.visitedAt || 0).getTime() || 0) - (new Date(a.visitedAt || 0).getTime() || 0))
    .slice(0, 30)
}

const pushToSupabase = async () => {
  if (!supabase || !user.value) return
  syncStatus.value = 'syncing'
  try {
    const payload = {
      user_id: user.value.id,
      display_name: displayName.value || '',
      settings: settings.value,
      updated_at: updatedAt.value || new Date().toISOString()
    }
    const { error } = await supabase
      .from('profiles')
      .upsert(payload, { onConflict: 'user_id' })
    if (error) throw error
    syncStatus.value = 'synced'
  } catch (err) {
    console.error('Supabase profile push error:', err)
    syncStatus.value = 'error'
  }
}

const scheduleSync = () => {
  saveLocal()
  if (suppressNextSync || !supabase || !user.value) return
  if (syncTimer) clearTimeout(syncTimer)
  syncTimer = setTimeout(() => {
    pushToSupabase()
  }, 600)
}

const pullFromSupabase = async () => {
  if (!supabase || !user.value) return
  syncStatus.value = 'syncing'
  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('user_id', user.value.id)
      .maybeSingle()

    if (error) throw error

    if (!data) {
      await pushToSupabase()
      return
    }

    const remoteTime = data.updated_at ? new Date(data.updated_at).getTime() : 0
    const localTime = updatedAt.value ? new Date(updatedAt.value).getTime() : 0
    const mergedHistory = mergeHistory(settings.value.readingHistory, data.settings?.readingHistory)

    suppressNextSync = true
    if (remoteTime >= localTime) {
      displayName.value = typeof data.display_name === 'string' ? data.display_name : displayName.value
      settings.value = {
        ...DEFAULT_SETTINGS(),
        ...(data.settings || {}),
        readingHistory: mergedHistory
      }
      updatedAt.value = data.updated_at || new Date().toISOString()
    } else {
      settings.value = {
        ...settings.value,
        readingHistory: mergedHistory
      }
    }
    applyDomSettings(settings.value)
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(serialize()))
    } catch {}
    suppressNextSync = false

    if (localTime > remoteTime || mergedHistory.length !== (data.settings?.readingHistory?.length || 0)) {
      await pushToSupabase()
    } else {
      syncStatus.value = 'synced'
    }
  } catch (err) {
    console.error('Supabase profile pull error:', err)
    syncStatus.value = 'error'
  }
}

export function useSettings() {
  loadLocal()

  const initSync = async () => {
    if (!supabase) return
    const { data: { session } } = await supabase.auth.getSession()
    user.value = session?.user ?? null
    if (user.value) {
      await pullFromSupabase()
    }
    if (!authListenerInitialized) {
      authListenerInitialized = true
      supabase.auth.onAuthStateChange(async (_event, sessionData) => {
        user.value = sessionData?.user ?? null
        if (user.value) {
          await pullFromSupabase()
        } else {
          syncStatus.value = 'idle'
        }
      })
    }
  }

  const updateSettings = (patch) => {
    settings.value = { ...settings.value, ...patch }
    scheduleSync()
  }

  const setDisplayName = (name) => {
    displayName.value = String(name || '').trim()
    scheduleSync()
  }

  const recordChapterVisit = (bookId, bookName, chapter) => {
    if (!bookId || !chapter) return
    const entry = {
      bookId,
      bookName,
      chapter,
      visitedAt: new Date().toISOString()
    }
    const filtered = (settings.value.readingHistory || []).filter(
      (h) => !(h.bookId === bookId && h.chapter === chapter)
    )
    settings.value = {
      ...settings.value,
      readingHistory: [entry, ...filtered].slice(0, 30)
    }
    scheduleSync()
  }

  const readingHistory = computed(() => settings.value.readingHistory || [])

  return {
    displayName,
    settings,
    readingHistory,
    syncStatus,
    initSync,
    pullFromSupabase,
    updateSettings,
    setDisplayName,
    recordChapterVisit
  }
}
