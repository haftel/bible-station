import { ref, computed } from 'vue'
import { supabase, isSupabaseConfigured } from '@/utils/supabaseClient'
import {
  scheduleReview,
  deriveStatusFromSrs,
  getDueVerses,
  getNextDueDate,
  estimatedReviewMinutes,
  normalizeStatus,
  defaultSrs
} from '@/utils/srs'
import { useActivity } from '@/composables/useActivity'

const STORAGE_KEY = 'bible_station_memory_v1'

const savedVerses = ref([])
const updatedAt = ref(null)

const user = ref(null)
const syncStatus = ref(isSupabaseConfigured ? 'idle' : 'local-only') // 'local-only' | 'idle' | 'syncing' | 'synced' | 'error'
const syncError = ref('')

let syncTimer = null
let suppressNextSync = false
let localLoaded = false
let authListenerInitialized = false

const normalizeRef = (refStr) => String(refStr || '').trim().toLowerCase().replace(/\s+/g, ' ')

const loadLocal = () => {
  if (localLoaded) return
  localLoaded = true
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return
    const parsed = JSON.parse(raw)
    if (Array.isArray(parsed.savedVerses)) {
      savedVerses.value = parsed.savedVerses.map((v) => ({
        ...v,
        status: normalizeStatus(v.status)
      }))
    }
    if (parsed.updatedAt) {
      updatedAt.value = parsed.updatedAt
    }
  } catch (err) {
    console.error('Failed to load saved memory verses:', err)
  }
}

const serializeState = () => ({
  savedVerses: savedVerses.value,
  updatedAt: updatedAt.value || new Date().toISOString()
})

const saveLocal = () => {
  updatedAt.value = new Date().toISOString()
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(serializeState()))
  } catch (err) {
    console.error('Failed to save memory verses locally:', err)
  }
}

const pushToSupabase = async () => {
  if (!supabase || !user.value) return
  syncStatus.value = 'syncing'
  syncError.value = ''
  try {
    const payload = {
      user_id: user.value.id,
      saved_verses: savedVerses.value,
      updated_at: updatedAt.value || new Date().toISOString()
    }
    const { error } = await supabase
      .from('scripture_memory_progress')
      .upsert(payload, { onConflict: 'user_id' })

    if (error) throw error
    syncStatus.value = 'synced'
  } catch (err) {
    console.error('Supabase memory sync push error:', err)
    syncStatus.value = 'error'
    syncError.value = err.message || 'Sync failed'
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
  syncError.value = ''
  try {
    const { data, error } = await supabase
      .from('scripture_memory_progress')
      .select('*')
      .eq('user_id', user.value.id)
      .maybeSingle()

    if (error) throw error

    if (!data) {
      if (savedVerses.value.length > 0) {
        await pushToSupabase()
      } else {
        syncStatus.value = 'synced'
      }
      return
    }

    const remoteTime = data.updated_at ? new Date(data.updated_at).getTime() : 0
    const localTime = updatedAt.value ? new Date(updatedAt.value).getTime() : 0

    if (remoteTime >= localTime || savedVerses.value.length === 0) {
      suppressNextSync = true
      savedVerses.value = Array.isArray(data.saved_verses)
        ? data.saved_verses.map((v) => ({ ...v, status: normalizeStatus(v.status) }))
        : []
      updatedAt.value = data.updated_at || new Date().toISOString()
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(serializeState()))
      } catch (err) {
        console.error('Failed to cache pulled memory verses:', err)
      }
      suppressNextSync = false
    } else {
      await pushToSupabase()
    }
    syncStatus.value = 'synced'
  } catch (err) {
    console.error('Supabase memory sync pull error:', err)
    syncStatus.value = 'error'
    syncError.value = err.message || 'Could not load cloud verses'
  }
}

export function useMemorySync() {
  loadLocal()
  const { recordMemoryReview } = useActivity()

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

  const signInWithEmail = async (email, password) => {
    if (!supabase) throw new Error('Supabase is not configured.')
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw error
    user.value = data.user
    await pullFromSupabase()
    return data
  }

  const signUpWithEmail = async (email, password) => {
    if (!supabase) throw new Error('Supabase is not configured.')
    const { data, error } = await supabase.auth.signUp({ email, password })
    if (error) throw error
    if (data.user && data.session) {
      user.value = data.user
      await pushToSupabase()
    }
    return data
  }

  const signOut = async () => {
    if (!supabase) return
    await supabase.auth.signOut()
    user.value = null
    syncStatus.value = 'idle'
  }

  const findMatchingVerse = ({ reference, inputMode, translationId, text }) => {
    const normRef = normalizeRef(reference)
    if (!normRef) return null
    return savedVerses.value.find((v) => {
      if (normalizeRef(v.reference) !== normRef) return false
      if (v.inputMode !== inputMode) return false
      if (inputMode === 'translation') {
        return v.translationId === translationId
      }
      return v.text.trim() === String(text || '').trim()
    }) || null
  }

  const isVerseSaved = (params) => Boolean(findMatchingVerse(params))

  const saveVerse = ({ reference, text, inputMode, translationId }) => {
    const cleanRef = String(reference || '').trim()
    const cleanText = String(text || '').trim()
    if (!cleanRef || !cleanText) return null

    const existing = findMatchingVerse({ reference: cleanRef, inputMode, translationId, text: cleanText })
    const now = new Date().toISOString()

    if (existing) {
      savedVerses.value = savedVerses.value.map((v) =>
        v.id === existing.id ? { ...v, text: cleanText, updatedAt: now } : v
      )
      scheduleSync()
      return existing
    }

    const newVerse = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      reference: cleanRef,
      text: cleanText,
      inputMode: inputMode === 'custom' ? 'custom' : 'translation',
      translationId: inputMode === 'custom' ? 'custom' : (translationId || 'niv2011'),
      status: 'learning',
      modesCompleted: [],
      reviewCount: 0,
      lastReviewedAt: null,
      srs: defaultSrs(new Date(now)),
      createdAt: now,
      updatedAt: now
    }

    savedVerses.value = [newVerse, ...savedVerses.value]
    scheduleSync()
    return newVerse
  }

  const removeSavedVerse = (id) => {
    savedVerses.value = savedVerses.value.filter((v) => v.id !== id)
    scheduleSync()
  }

  const updateVerseStatus = (id, status) => {
    if (!['learning', 'maintaining', 'reviewing', 'mastered'].includes(status)) return
    const normalized = normalizeStatus(status)
    const now = new Date().toISOString()
    savedVerses.value = savedVerses.value.map((v) =>
      v.id === id ? { ...v, status: normalized, updatedAt: now } : v
    )
    scheduleSync()
  }

  const reviewVerse = (id, rating) => {
    const nowDate = new Date()
    const now = nowDate.toISOString()
    let updatedVerse = null
    savedVerses.value = savedVerses.value.map((v) => {
      if (v.id !== id) return v
      const nextSrs = scheduleReview(v.srs, rating, nowDate)
      const nextStatus = deriveStatusFromSrs(nextSrs)
      updatedVerse = {
        ...v,
        srs: nextSrs,
        status: nextStatus,
        reviewCount: (v.reviewCount || 0) + 1,
        lastReviewedAt: now,
        updatedAt: now
      }
      return updatedVerse
    })
    if (updatedVerse) {
      recordMemoryReview(nowDate)
      scheduleSync()
    }
    return updatedVerse
  }

  const markVerseReviewed = (id) => {
    const nowDate = new Date()
    const now = nowDate.toISOString()
    savedVerses.value = savedVerses.value.map((v) =>
      v.id === id
        ? {
            ...v,
            reviewCount: (v.reviewCount || 0) + 1,
            lastReviewedAt: now,
            updatedAt: now
          }
        : v
    )
    recordMemoryReview(nowDate)
    scheduleSync()
  }

  const recordWeakWord = (verseParams, word) => {
    const clean = String(word || '').toLowerCase().replace(/[^a-z0-9]/g, '')
    if (!clean) return
    const match = findMatchingVerse(verseParams)
    if (!match) return
    const now = new Date().toISOString()
    const nextWeak = { ...(match.weakWords || {}) }
    nextWeak[clean] = (Number(nextWeak[clean]) || 0) + 1
    savedVerses.value = savedVerses.value.map((v) =>
      v.id === match.id ? { ...v, weakWords: nextWeak, updatedAt: now } : v
    )
    scheduleSync()
  }

  const recordWeakWordMastered = (verseParams, word) => {
    const clean = String(word || '').toLowerCase().replace(/[^a-z0-9]/g, '')
    if (!clean) return
    const match = findMatchingVerse(verseParams)
    if (!match || !match.weakWords || !match.weakWords[clean]) return
    const now = new Date().toISOString()
    const nextWeak = { ...(match.weakWords || {}) }
    const nextCount = (Number(nextWeak[clean]) || 0) - 1
    if (nextCount <= 0) delete nextWeak[clean]
    else nextWeak[clean] = nextCount
    savedVerses.value = savedVerses.value.map((v) =>
      v.id === match.id ? { ...v, weakWords: nextWeak, updatedAt: now } : v
    )
    scheduleSync()
  }

  const recordModeCompleted = (verseParams, modeId) => {
    const match = findMatchingVerse(verseParams)
    if (!match) return
    const nowDate = new Date()
    const now = nowDate.toISOString()
    const existingModes = Array.isArray(match.modesCompleted) ? match.modesCompleted : []
    const nextModes = existingModes.includes(modeId) ? existingModes : [...existingModes, modeId]

    savedVerses.value = savedVerses.value.map((v) =>
      v.id === match.id
        ? {
            ...v,
            modesCompleted: nextModes,
            reviewCount: (v.reviewCount || 0) + 1,
            lastReviewedAt: now,
            updatedAt: now
          }
        : v
    )
    recordMemoryReview(nowDate)
    scheduleSync()
  }

  const savedCounts = computed(() => {
    const counts = { all: savedVerses.value.length, learning: 0, maintaining: 0, reviewing: 0, mastered: 0 }
    for (const v of savedVerses.value) {
      const s = normalizeStatus(v.status)
      if (s === 'mastered') counts.mastered++
      else if (s === 'maintaining') {
        counts.maintaining++
        counts.reviewing++
      } else counts.learning++
    }
    return counts
  })

  const dueVerses = computed(() => getDueVerses(savedVerses.value))
  const estimatedDueMinutes = computed(() => estimatedReviewMinutes(dueVerses.value))
  const nextDueDate = computed(() => getNextDueDate(savedVerses.value))

  return {
    savedVerses,
    savedCounts,
    dueVerses,
    estimatedDueMinutes,
    nextDueDate,
    user,
    syncStatus,
    syncError,
    isSupabaseConfigured,
    initSync,
    pullFromSupabase,
    signInWithEmail,
    signUpWithEmail,
    signOut,
    findMatchingVerse,
    isVerseSaved,
    saveVerse,
    removeSavedVerse,
    updateVerseStatus,
    reviewVerse,
    markVerseReviewed,
    recordWeakWord,
    recordWeakWordMastered,
    recordModeCompleted
  }
}
