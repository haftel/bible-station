import { ref, computed } from 'vue'
import { supabase, isSupabaseConfigured } from '@/utils/supabaseClient'
import { calculateStreaks, toLocalDateKey, isDayActive } from '@/utils/srs'

const STORAGE_KEY = 'bible_station_activity_v1'

const activity = ref({}) // { "YYYY-MM-DD": { chapters: number, reviews: number } }
const totalMemoryReviews = ref(0)
const updatedAt = ref(null)
const user = ref(null)
const syncStatus = ref(isSupabaseConfigured ? 'idle' : 'local-only')

let localLoaded = false
let authListenerInitialized = false
let syncTimer = null
let suppressNextSync = false

const loadLocal = () => {
  if (localLoaded) return
  localLoaded = true
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return
    const parsed = JSON.parse(raw)
    if (parsed.activity && typeof parsed.activity === 'object') {
      activity.value = parsed.activity
    }
    if (typeof parsed.totalMemoryReviews === 'number') {
      totalMemoryReviews.value = parsed.totalMemoryReviews
    }
    if (parsed.updatedAt) {
      updatedAt.value = parsed.updatedAt
    }
  } catch (err) {
    console.error('Failed to load activity log:', err)
  }
}

const serialize = () => ({
  activity: activity.value,
  totalMemoryReviews: totalMemoryReviews.value,
  updatedAt: updatedAt.value || new Date().toISOString()
})

const saveLocal = () => {
  updatedAt.value = new Date().toISOString()
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(serialize()))
  } catch (err) {
    console.error('Failed to save activity log:', err)
  }
}

const mergeActivityMaps = (localMap, remoteMap) => {
  const merged = {}
  const keys = new Set([...Object.keys(localMap || {}), ...Object.keys(remoteMap || {})])
  for (const k of keys) {
    const l = localMap?.[k] || {}
    const r = remoteMap?.[k] || {}
    merged[k] = {
      chapters: Math.max(Number(l.chapters) || 0, Number(r.chapters) || 0),
      reviews: Math.max(Number(l.reviews) || 0, Number(r.reviews) || 0)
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
      activity: activity.value,
      total_memory_reviews: totalMemoryReviews.value,
      updated_at: updatedAt.value || new Date().toISOString()
    }
    const { error } = await supabase
      .from('user_activity_progress')
      .upsert(payload, { onConflict: 'user_id' })
    if (error) throw error
    syncStatus.value = 'synced'
  } catch (err) {
    console.error('Supabase activity push error:', err)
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
      .from('user_activity_progress')
      .select('*')
      .eq('user_id', user.value.id)
      .maybeSingle()

    if (error) throw error

    if (!data) {
      if (Object.keys(activity.value).length > 0 || totalMemoryReviews.value > 0) {
        await pushToSupabase()
      } else {
        syncStatus.value = 'synced'
      }
      return
    }

    const mergedActivity = mergeActivityMaps(activity.value, data.activity || {})
    const mergedReviews = Math.max(totalMemoryReviews.value, Number(data.total_memory_reviews) || 0)

    suppressNextSync = true
    activity.value = mergedActivity
    totalMemoryReviews.value = mergedReviews
    updatedAt.value = new Date().toISOString()
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(serialize()))
    } catch {}
    suppressNextSync = false

    // Push merged result back if local had newer/extra days
    await pushToSupabase()
  } catch (err) {
    console.error('Supabase activity pull error:', err)
    syncStatus.value = 'error'
  }
}

export function useActivity() {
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

  const recordChapterRead = (date = new Date()) => {
    const key = toLocalDateKey(date)
    const prev = activity.value[key] || { chapters: 0, reviews: 0 }
    activity.value = {
      ...activity.value,
      [key]: { ...prev, chapters: (Number(prev.chapters) || 0) + 1 }
    }
    scheduleSync()
  }

  const recordMemoryReview = (date = new Date()) => {
    const key = toLocalDateKey(date)
    const prev = activity.value[key] || { chapters: 0, reviews: 0 }
    activity.value = {
      ...activity.value,
      [key]: { ...prev, reviews: (Number(prev.reviews) || 0) + 1 }
    }
    totalMemoryReviews.value += 1
    scheduleSync()
  }

  const streaks = computed(() => calculateStreaks(activity.value))
  const currentStreak = computed(() => streaks.value.currentStreak)
  const longestStreak = computed(() => streaks.value.longestStreak)
  const activeToday = computed(() => streaks.value.activeToday)

  const recentDays = computed(() => {
    const days = []
    const today = new Date()
    for (let i = 13; i >= 0; i--) {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i)
      const key = toLocalDateKey(d)
      const entry = activity.value[key] || { chapters: 0, reviews: 0 }
      days.push({
        key,
        weekday: d.toLocaleDateString(undefined, { weekday: 'narrow' }),
        label: d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        active: isDayActive(entry),
        chapters: Number(entry.chapters) || 0,
        reviews: Number(entry.reviews) || 0,
        isToday: i === 0
      })
    }
    return days
  })

  return {
    activity,
    totalMemoryReviews,
    currentStreak,
    longestStreak,
    activeToday,
    recentDays,
    syncStatus,
    initSync,
    pullFromSupabase,
    recordChapterRead,
    recordMemoryReview
  }
}
