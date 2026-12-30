import { ref, computed } from 'vue'
import { supabase, isSupabaseConfigured } from '@/utils/supabaseClient'

const STORAGE_KEY = 'bible_station_study_v1'

export const HIGHLIGHT_COLORS = [
  { id: 'yellow', label: 'Yellow', swatch: '#eab308' },
  { id: 'green', label: 'Green', swatch: '#22c55e' },
  { id: 'blue', label: 'Blue', swatch: '#3b82f6' },
  { id: 'pink', label: 'Pink', swatch: '#ec4899' },
  { id: 'purple', label: 'Purple', swatch: '#a855f7' }
]

const highlights = ref({}) // { "JHN:3:16": { color, bookId, bookName, chapter, verse, text, updatedAt, deleted? } }
const notes = ref({}) // { "JHN:3:16": { text, tags, bookId, bookName, chapter, verse, verseText?, createdAt, updatedAt, deleted? } }
const reflections = ref({}) // { "JHN:3": { text, tags, bookId, bookName, chapter, updatedAt, deleted? } }
const tags = ref([]) // string[]
const updatedAt = ref(null)

const user = ref(null)
const syncStatus = ref(isSupabaseConfigured ? 'idle' : 'local-only')

let localLoaded = false
let authListenerInitialized = false
let syncTimer = null
let suppressNextSync = false

export const makeVerseKey = (bookId, chapter, verse) => `${bookId}:${chapter}:${verse}`
export const makeChapterKey = (bookId, chapter) => `${bookId}:${chapter}`

const loadLocal = () => {
  if (localLoaded) return
  localLoaded = true
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return
    const parsed = JSON.parse(raw)
    if (parsed.highlights && typeof parsed.highlights === 'object') highlights.value = parsed.highlights
    if (parsed.notes && typeof parsed.notes === 'object') notes.value = parsed.notes
    if (parsed.reflections && typeof parsed.reflections === 'object') reflections.value = parsed.reflections
    if (Array.isArray(parsed.tags)) tags.value = parsed.tags
    if (parsed.updatedAt) updatedAt.value = parsed.updatedAt
  } catch (err) {
    console.error('Failed to load study notes:', err)
  }
}

const serialize = () => ({
  highlights: highlights.value,
  notes: notes.value,
  reflections: reflections.value,
  tags: tags.value,
  updatedAt: updatedAt.value || new Date().toISOString()
})

const saveLocal = () => {
  updatedAt.value = new Date().toISOString()
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(serialize()))
  } catch (err) {
    console.error('Failed to save study notes:', err)
  }
}

const parseTime = (iso) => {
  if (!iso) return 0
  const t = new Date(iso).getTime()
  return Number.isNaN(t) ? 0 : t
}

const mergeItemMap = (localMap, remoteMap) => {
  const merged = {}
  const keys = new Set([...Object.keys(localMap || {}), ...Object.keys(remoteMap || {})])
  for (const k of keys) {
    const l = localMap?.[k]
    const r = remoteMap?.[k]
    if (l && !r) merged[k] = l
    else if (!l && r) merged[k] = r
    else if (l && r) {
      merged[k] = parseTime(r.updatedAt) >= parseTime(l.updatedAt) ? r : l
    }
  }
  return merged
}

const pushToSupabase = async () => {
  if (!supabase || !user.value) return
  syncStatus.value = 'syncing'
  try {
    const payload = {
      user_id: user.value.id,
      highlights: highlights.value,
      notes: notes.value,
      reflections: reflections.value,
      tags: tags.value,
      updated_at: updatedAt.value || new Date().toISOString()
    }
    const { error } = await supabase
      .from('study_notes_progress')
      .upsert(payload, { onConflict: 'user_id' })
    if (error) throw error
    syncStatus.value = 'synced'
  } catch (err) {
    console.error('Supabase study notes push error:', err)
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
      .from('study_notes_progress')
      .select('*')
      .eq('user_id', user.value.id)
      .maybeSingle()

    if (error) throw error

    if (!data) {
      const hasLocal =
        Object.keys(highlights.value).length > 0 ||
        Object.keys(notes.value).length > 0 ||
        Object.keys(reflections.value).length > 0
      if (hasLocal) {
        await pushToSupabase()
      } else {
        syncStatus.value = 'synced'
      }
      return
    }

    const mergedHighlights = mergeItemMap(highlights.value, data.highlights || {})
    const mergedNotes = mergeItemMap(notes.value, data.notes || {})
    const mergedReflections = mergeItemMap(reflections.value, data.reflections || {})
    const mergedTags = Array.from(
      new Set([...(tags.value || []), ...(Array.isArray(data.tags) ? data.tags : [])])
    ).sort((a, b) => a.localeCompare(b))

    suppressNextSync = true
    highlights.value = mergedHighlights
    notes.value = mergedNotes
    reflections.value = mergedReflections
    tags.value = mergedTags
    updatedAt.value = new Date().toISOString()
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(serialize()))
    } catch {}
    suppressNextSync = false

    await pushToSupabase()
  } catch (err) {
    console.error('Supabase study notes pull error:', err)
    syncStatus.value = 'error'
  }
}

export function useStudyNotes() {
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

  const registerTags = (incomingTags = []) => {
    const clean = incomingTags
      .map((t) => String(t || '').trim())
      .filter(Boolean)
    if (clean.length === 0) return
    const next = Array.from(new Set([...tags.value, ...clean])).sort((a, b) => a.localeCompare(b))
    tags.value = next
  }

  const getHighlight = (bookId, chapter, verse) => {
    const item = highlights.value[makeVerseKey(bookId, chapter, verse)]
    return item && !item.deleted ? item : null
  }

  const setHighlight = ({ bookId, bookName, chapter, verse, text, color }) => {
    const key = makeVerseKey(bookId, chapter, verse)
    const now = new Date().toISOString()
    highlights.value = {
      ...highlights.value,
      [key]: { color, bookId, bookName, chapter, verse, text, updatedAt: now, deleted: false }
    }
    scheduleSync()
  }

  const removeHighlight = (bookId, chapter, verse) => {
    const key = makeVerseKey(bookId, chapter, verse)
    const existing = highlights.value[key]
    if (!existing) return
    highlights.value = {
      ...highlights.value,
      [key]: { ...existing, deleted: true, updatedAt: new Date().toISOString() }
    }
    scheduleSync()
  }

  const getNote = (bookId, chapter, verse) => {
    const item = notes.value[makeVerseKey(bookId, chapter, verse)]
    return item && !item.deleted ? item : null
  }

  const saveNote = ({ bookId, bookName, chapter, verse, verseText, text, tags: noteTags = [] }) => {
    const key = makeVerseKey(bookId, chapter, verse)
    const cleanText = String(text || '').trim()
    const now = new Date().toISOString()
    if (!cleanText) {
      deleteNote(bookId, chapter, verse)
      return
    }
    const cleanTags = Array.from(new Set(noteTags.map((t) => String(t || '').trim()).filter(Boolean)))
    registerTags(cleanTags)
    const existing = notes.value[key]
    notes.value = {
      ...notes.value,
      [key]: {
        text: cleanText,
        tags: cleanTags,
        bookId,
        bookName,
        chapter,
        verse,
        verseText: verseText || existing?.verseText || '',
        createdAt: existing?.createdAt || now,
        updatedAt: now,
        deleted: false
      }
    }
    scheduleSync()
  }

  const deleteNote = (bookId, chapter, verse) => {
    const key = makeVerseKey(bookId, chapter, verse)
    const existing = notes.value[key]
    if (!existing) return
    notes.value = {
      ...notes.value,
      [key]: { ...existing, deleted: true, updatedAt: new Date().toISOString() }
    }
    scheduleSync()
  }

  const getReflection = (bookId, chapter) => {
    const item = reflections.value[makeChapterKey(bookId, chapter)]
    return item && !item.deleted ? item : null
  }

  const saveReflection = ({ bookId, bookName, chapter, text, tags: reflTags = [] }) => {
    const key = makeChapterKey(bookId, chapter)
    const cleanText = String(text || '').trim()
    const now = new Date().toISOString()
    if (!cleanText) {
      deleteReflection(bookId, chapter)
      return
    }
    const cleanTags = Array.from(new Set(reflTags.map((t) => String(t || '').trim()).filter(Boolean)))
    registerTags(cleanTags)
    reflections.value = {
      ...reflections.value,
      [key]: {
        text: cleanText,
        tags: cleanTags,
        bookId,
        bookName,
        chapter,
        updatedAt: now,
        deleted: false
      }
    }
    scheduleSync()
  }

  const deleteReflection = (bookId, chapter) => {
    const key = makeChapterKey(bookId, chapter)
    const existing = reflections.value[key]
    if (!existing) return
    reflections.value = {
      ...reflections.value,
      [key]: { ...existing, deleted: true, updatedAt: new Date().toISOString() }
    }
    scheduleSync()
  }

  const activeHighlights = computed(() =>
    Object.values(highlights.value)
      .filter((h) => h && !h.deleted)
      .sort((a, b) => parseTime(b.updatedAt) - parseTime(a.updatedAt))
  )

  const activeNotes = computed(() =>
    Object.values(notes.value)
      .filter((n) => n && !n.deleted)
      .sort((a, b) => parseTime(b.updatedAt) - parseTime(a.updatedAt))
  )

  const activeReflections = computed(() =>
    Object.values(reflections.value)
      .filter((r) => r && !r.deleted)
      .sort((a, b) => parseTime(b.updatedAt) - parseTime(a.updatedAt))
  )

  const allUsedTags = computed(() => {
    const set = new Set(tags.value || [])
    for (const n of activeNotes.value) (n.tags || []).forEach((t) => set.add(t))
    for (const r of activeReflections.value) (r.tags || []).forEach((t) => set.add(t))
    return Array.from(set).sort((a, b) => a.localeCompare(b))
  })

  return {
    highlights,
    notes,
    reflections,
    tags: allUsedTags,
    activeHighlights,
    activeNotes,
    activeReflections,
    syncStatus,
    initSync,
    pullFromSupabase,
    getHighlight,
    setHighlight,
    removeHighlight,
    getNote,
    saveNote,
    deleteNote,
    getReflection,
    saveReflection,
    deleteReflection
  }
}
