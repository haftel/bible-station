import { ref, computed, watch } from 'vue'
import { ALL_BOOKS, TOTAL_CHAPTERS } from '@/utils/bibleApi'
import { supabase, isSupabaseConfigured } from '@/utils/supabaseClient'
import { useActivity } from '@/composables/useActivity'

const STORAGE_KEY = 'bible_station_ttb_v1'

const createDefaultState = () => ({
  onboarded: false,
  readThroughCount: 0,
  completedChapters: {}, // { GEN: [1, 2, ...], ... }
  bookmarks: [], // [{ id, bookId, bookName, chapter, verse, text, translation, createdAt }]
  selectedTranslation: 'niv2011',
  readerMode: 'verse', // 'verse' | 'chapter'
  lastRead: null, // { bookId, chapter }
  updatedAt: null
})

function loadLocalState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return createDefaultState()
    const parsed = JSON.parse(raw)
    return {
      ...createDefaultState(),
      ...parsed,
      completedChapters: parsed.completedChapters && typeof parsed.completedChapters === 'object'
        ? parsed.completedChapters
        : {},
      bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : []
    }
  } catch {
    return createDefaultState()
  }
}

const initial = loadLocalState()

const onboarded = ref(initial.onboarded)
const readThroughCount = ref(initial.readThroughCount || 0)
const completedChapters = ref(initial.completedChapters)
const bookmarks = ref(initial.bookmarks)
const selectedTranslation = ref(initial.selectedTranslation || 'niv2011')
const readerMode = ref(initial.readerMode === 'chapter' ? 'chapter' : 'verse')
const lastRead = ref(initial.lastRead || null)
const updatedAt = ref(initial.updatedAt || null)

const showCompletionModal = ref(false)

// Supabase Auth & Sync state
const user = ref(null)
const syncStatus = ref(isSupabaseConfigured ? 'idle' : 'local-only') // 'local-only' | 'idle' | 'syncing' | 'synced' | 'error'
const syncError = ref('')
let syncTimer = null
let suppressNextSync = false
let authListenerInitialized = false
let visibilityListenerInitialized = false
let inFlightPull = null
let lastPullAt = 0

export function useThroughTheBible() {

  // ==================== COMPUTED PROGRESS ====================
  const totalChaptersRead = computed(() => {
    let count = 0
    for (const book of ALL_BOOKS) {
      const chs = completedChapters.value[book.id]
      if (Array.isArray(chs)) {
        count += chs.length
      }
    }
    return count
  })

  const overallPercent = computed(() => {
    if (TOTAL_CHAPTERS === 0) return 0
    return Math.min(100, Math.round((totalChaptersRead.value / TOTAL_CHAPTERS) * 1000) / 10)
  })

  const completedBooksCount = computed(() => {
    return ALL_BOOKS.filter(book => {
      const chs = completedChapters.value[book.id]
      return Array.isArray(chs) && chs.length >= book.chapters
    }).length
  })

  const otProgress = computed(() => {
    let read = 0
    let total = 0
    for (const book of ALL_BOOKS) {
      if (book.testament === 'OT') {
        total += book.chapters
        const chs = completedChapters.value[book.id]
        if (Array.isArray(chs)) read += chs.length
      }
    }
    return {
      read,
      total,
      percent: total ? Math.round((read / total) * 1000) / 10 : 0
    }
  })

  const ntProgress = computed(() => {
    let read = 0
    let total = 0
    for (const book of ALL_BOOKS) {
      if (book.testament === 'NT') {
        total += book.chapters
        const chs = completedChapters.value[book.id]
        if (Array.isArray(chs)) read += chs.length
      }
    }
    return {
      read,
      total,
      percent: total ? Math.round((read / total) * 1000) / 10 : 0
    }
  })

  const nextRecommendedChapter = computed(() => {
    if (lastRead.value) {
      const lastBook = ALL_BOOKS.find(b => b.id === lastRead.value.bookId)
      if (lastBook) {
        if (!isChapterRead(lastBook.id, lastRead.value.chapter)) {
          return { book: lastBook, chapter: lastRead.value.chapter }
        }
        if (lastRead.value.chapter < lastBook.chapters) {
          return { book: lastBook, chapter: lastRead.value.chapter + 1 }
        }
      }
    }
    for (const book of ALL_BOOKS) {
      const chs = new Set(completedChapters.value[book.id] || [])
      for (let c = 1; c <= book.chapters; c++) {
        if (!chs.has(c)) {
          return { book, chapter: c }
        }
      }
    }
    return { book: ALL_BOOKS[0], chapter: 1 }
  })

  // ==================== HELPERS ====================
  const isChapterRead = (bookId, chapter) => {
    const chs = completedChapters.value[bookId]
    return Array.isArray(chs) && chs.includes(chapter)
  }

  const isBookCompleted = (bookId) => {
    const book = ALL_BOOKS.find(b => b.id === bookId)
    if (!book) return false
    const chs = completedChapters.value[bookId]
    return Array.isArray(chs) && chs.length >= book.chapters
  }

  const getBookProgress = (bookId) => {
    const book = ALL_BOOKS.find(b => b.id === bookId)
    if (!book) return { read: 0, total: 0, percent: 0 }
    const chs = completedChapters.value[bookId]
    const read = Array.isArray(chs) ? chs.length : 0
    return {
      read,
      total: book.chapters,
      percent: Math.round((read / book.chapters) * 100)
    }
  }

  const checkForBibleCompletion = (prevCount) => {
    if (prevCount < TOTAL_CHAPTERS && totalChaptersRead.value >= TOTAL_CHAPTERS) {
      showCompletionModal.value = true
    }
  }

  // ==================== PERSISTENCE & SYNC ====================
  const serializeState = () => ({
    onboarded: onboarded.value,
    readThroughCount: readThroughCount.value,
    completedChapters: completedChapters.value,
    bookmarks: bookmarks.value,
    selectedTranslation: selectedTranslation.value,
    readerMode: readerMode.value,
    lastRead: lastRead.value,
    updatedAt: updatedAt.value || new Date().toISOString()
  })

  const saveLocal = () => {
    updatedAt.value = new Date().toISOString()
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(serializeState()))
    } catch (err) {
      console.error('Failed to save local progress:', err)
    }
  }

  const pushToSupabase = async () => {
    if (syncTimer) {
      clearTimeout(syncTimer)
      syncTimer = null
    }
    if (!supabase || !user.value) return
    syncStatus.value = 'syncing'
    syncError.value = ''
    try {
      const payload = {
        user_id: user.value.id,
        read_through_count: readThroughCount.value,
        completed_chapters: completedChapters.value,
        bookmarks: bookmarks.value,
        selected_translation: selectedTranslation.value,
        reader_mode: readerMode.value,
        last_read: lastRead.value,
        onboarded: onboarded.value,
        updated_at: updatedAt.value || new Date().toISOString()
      }
      const { error } = await supabase
        .from('through_the_bible_progress')
        .upsert(payload, { onConflict: 'user_id' })

      if (error) throw error
      syncStatus.value = 'synced'
    } catch (err) {
      console.error('Supabase sync push error:', err)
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
    if (inFlightPull) return inFlightPull

    inFlightPull = (async () => {
      syncStatus.value = 'syncing'
      syncError.value = ''
      try {
        const { data, error } = await supabase
          .from('through_the_bible_progress')
          .select('*')
          .eq('user_id', user.value.id)
          .maybeSingle()

        if (error) throw error

        if (!data) {
          // First time syncing this account: push local state up
          await pushToSupabase()
          return
        }

        const remoteTime = data.updated_at ? new Date(data.updated_at).getTime() : 0
        const localTime = updatedAt.value ? new Date(updatedAt.value).getTime() : 0

        if (remoteTime >= localTime || !onboarded.value) {
          suppressNextSync = true
          try {
            onboarded.value = Boolean(data.onboarded)
            readThroughCount.value = data.read_through_count ?? 0
            completedChapters.value = data.completed_chapters && typeof data.completed_chapters === 'object'
              ? data.completed_chapters
              : {}
            bookmarks.value = Array.isArray(data.bookmarks) ? data.bookmarks : []
            selectedTranslation.value = data.selected_translation || 'niv2011'
            readerMode.value = data.reader_mode === 'chapter' ? 'chapter' : 'verse'
            lastRead.value = data.last_read || null
            updatedAt.value = data.updated_at || new Date().toISOString()
            localStorage.setItem(STORAGE_KEY, JSON.stringify(serializeState()))
          } finally {
            suppressNextSync = false
          }
        } else {
          await pushToSupabase()
        }
        syncStatus.value = 'synced'
      } catch (err) {
        console.error('Supabase sync pull error:', err)
        syncStatus.value = 'error'
        syncError.value = err.message || 'Could not load cloud progress'
      } finally {
        lastPullAt = Date.now()
        inFlightPull = null
      }
    })()

    return inFlightPull
  }

  // Initialize Supabase auth listener and tab-resume sync
  const initSync = async () => {
    if (!supabase) return
    const { data: { session } } = await supabase.auth.getSession()
    user.value = session?.user ?? null
    if (user.value) {
      await pullFromSupabase()
    }

    if (!authListenerInitialized) {
      authListenerInitialized = true
      supabase.auth.onAuthStateChange(async (event, sessionData) => {
        user.value = sessionData?.user ?? null
        if (!user.value) {
          syncStatus.value = 'idle'
          return
        }
        if (event === 'INITIAL_SESSION') return
        await pullFromSupabase()
      })
    }

    if (!visibilityListenerInitialized && typeof window !== 'undefined') {
      visibilityListenerInitialized = true
      const pullOnResume = () => {
        if (document.visibilityState === 'hidden') return
        if (!user.value || syncTimer || inFlightPull) return
        if (Date.now() - lastPullAt < 2000) return
        pullFromSupabase()
      }
      document.addEventListener('visibilitychange', pullOnResume)
      window.addEventListener('focus', pullOnResume)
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

  const { recordChapterRead } = useActivity()

  // ==================== ACTIONS ====================
  const markChapterRead = (bookId, chapter) => {
    const prevCount = totalChaptersRead.value
    const nextMap = { ...completedChapters.value }
    const existing = new Set(nextMap[bookId] || [])
    const alreadyRead = existing.has(chapter)
    existing.add(chapter)
    nextMap[bookId] = Array.from(existing).sort((a, b) => a - b)
    completedChapters.value = nextMap
    lastRead.value = { bookId, chapter }
    if (!alreadyRead) {
      recordChapterRead()
    }
    scheduleSync()
    checkForBibleCompletion(prevCount)
  }

  const toggleChapterRead = (bookId, chapter) => {
    const prevCount = totalChaptersRead.value
    const nextMap = { ...completedChapters.value }
    const existing = new Set(nextMap[bookId] || [])
    let markedNow = false
    if (existing.has(chapter)) {
      existing.delete(chapter)
    } else {
      existing.add(chapter)
      markedNow = true
    }
    if (existing.size === 0) {
      delete nextMap[bookId]
    } else {
      nextMap[bookId] = Array.from(existing).sort((a, b) => a - b)
    }
    completedChapters.value = nextMap
    if (markedNow) {
      recordChapterRead()
    }
    scheduleSync()
    checkForBibleCompletion(prevCount)
  }

  const toggleBookRead = (bookId, markAll) => {
    const book = ALL_BOOKS.find(b => b.id === bookId)
    if (!book) return
    const prevCount = totalChaptersRead.value
    const nextMap = { ...completedChapters.value }
    const shouldMark = typeof markAll === 'boolean' ? markAll : !isBookCompleted(bookId)
    if (shouldMark) {
      nextMap[bookId] = Array.from({ length: book.chapters }, (_, i) => i + 1)
    } else {
      delete nextMap[bookId]
    }
    completedChapters.value = nextMap
    scheduleSync()
    checkForBibleCompletion(prevCount)
  }

  const completeOnboarding = ({ previousReadThroughs, initialCompletedChapters }) => {
    const prevCount = totalChaptersRead.value
    readThroughCount.value = Math.max(0, parseInt(previousReadThroughs, 10) || 0)
    completedChapters.value = { ...initialCompletedChapters }
    onboarded.value = true
    scheduleSync()
    checkForBibleCompletion(prevCount)
  }

  const startReadAgain = () => {
    readThroughCount.value += 1
    completedChapters.value = {}
    lastRead.value = null
    showCompletionModal.value = false
    scheduleSync()
  }

  const isVerseBookmarked = (bookId, chapter, verse) => {
    const id = `${bookId}:${chapter}:${verse}`
    return bookmarks.value.some(b => b.id === id)
  }

  const toggleBookmark = ({ bookId, bookName, chapter, verse, text, translation }) => {
    const id = `${bookId}:${chapter}:${verse}`
    const idx = bookmarks.value.findIndex(b => b.id === id)
    if (idx >= 0) {
      bookmarks.value = bookmarks.value.filter(b => b.id !== id)
    } else {
      bookmarks.value = [
        {
          id,
          bookId,
          bookName,
          chapter,
          verse,
          text,
          translation,
          createdAt: new Date().toISOString()
        },
        ...bookmarks.value
      ]
    }
    scheduleSync()
  }

  const removeBookmark = (id) => {
    bookmarks.value = bookmarks.value.filter(b => b.id !== id)
    scheduleSync()
  }

  watch([selectedTranslation, readerMode], () => {
    scheduleSync()
  }, { flush: 'sync' })

  return {
    onboarded,
    readThroughCount,
    completedChapters,
    bookmarks,
    selectedTranslation,
    readerMode,
    lastRead,
    showCompletionModal,
    totalChaptersRead,
    overallPercent,
    completedBooksCount,
    otProgress,
    ntProgress,
    nextRecommendedChapter,
    user,
    syncStatus,
    syncError,
    isSupabaseConfigured,
    initSync,
    pullFromSupabase,
    signInWithEmail,
    signUpWithEmail,
    signOut,
    isChapterRead,
    isBookCompleted,
    getBookProgress,
    markChapterRead,
    toggleChapterRead,
    toggleBookRead,
    completeOnboarding,
    startReadAgain,
    isVerseBookmarked,
    toggleBookmark,
    removeBookmark
  }
}
