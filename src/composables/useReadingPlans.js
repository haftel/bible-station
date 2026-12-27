import { ref, computed } from 'vue'
import { supabase, isSupabaseConfigured } from '@/utils/supabaseClient'
import { PREMADE_PLANS } from '@/data/readingPlanData'
import {
  chapterKey,
  parseChapterKey,
  distributeEvenly,
  addDaysToDateString,
  getPlanDays,
  getStartDateForDayOnToday,
  getSuggestedDayNumber,
  getTodayDateString,
  getTodayPlanDayIndex
} from '@/utils/readingPlanGenerator'

const STORAGE_KEY = 'bible_station_plans_v1'

const createDefaultState = () => ({
  plans: [],
  activePlanId: null,
  updatedAt: null
})

function loadLocalState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return createDefaultState()
    const parsed = JSON.parse(raw)
    return {
      plans: Array.isArray(parsed.plans) ? parsed.plans : [],
      activePlanId: parsed.activePlanId || null,
      updatedAt: parsed.updatedAt || null
    }
  } catch {
    return createDefaultState()
  }
}

const initial = loadLocalState()
const plans = ref(initial.plans)
const activePlanId = ref(initial.activePlanId)
const updatedAt = ref(initial.updatedAt)

const syncStatus = ref(isSupabaseConfigured ? 'idle' : 'local-only')
const syncError = ref('')
let syncTimer = null
let inFlightPull = null
let lastPullAt = 0

function makeId(prefix = 'plan') {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

export function useReadingPlans() {
  const activePlan = computed(() => {
    if (!plans.value.length) return null
    return plans.value.find(p => p.id === activePlanId.value) || plans.value[0]
  })

  const serializeState = () => ({
    plans: plans.value,
    activePlanId: activePlanId.value,
    updatedAt: updatedAt.value || new Date().toISOString()
  })

  const saveLocal = () => {
    updatedAt.value = new Date().toISOString()
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(serializeState()))
    } catch (err) {
      console.error('Failed to save reading plans locally:', err)
    }
  }

  const pushToSupabase = async () => {
    if (syncTimer) {
      clearTimeout(syncTimer)
      syncTimer = null
    }
    if (!supabase) return
    const { data: { session } } = await supabase.auth.getSession()
    const user = session?.user
    if (!user) return

    syncStatus.value = 'syncing'
    syncError.value = ''
    try {
      const payload = {
        user_id: user.id,
        plans: plans.value,
        active_plan_id: activePlanId.value,
        updated_at: updatedAt.value || new Date().toISOString()
      }
      const { error } = await supabase
        .from('reading_plans_progress')
        .upsert(payload, { onConflict: 'user_id' })
      if (error) throw error
      syncStatus.value = 'synced'
    } catch (err) {
      console.error('Reading plans sync push error:', err)
      syncStatus.value = 'error'
      syncError.value = err.message || 'Sync failed'
    }
  }

  const scheduleSync = () => {
    saveLocal()
    if (!supabase) return
    if (syncTimer) clearTimeout(syncTimer)
    syncTimer = setTimeout(() => {
      pushToSupabase()
    }, 600)
  }

  const pullFromSupabase = async () => {
    if (!supabase) return
    if (inFlightPull) return inFlightPull

    inFlightPull = (async () => {
      const { data: { session } } = await supabase.auth.getSession()
      const user = session?.user
      if (!user) {
        syncStatus.value = 'idle'
        return
      }
      syncStatus.value = 'syncing'
      syncError.value = ''
      try {
        const { data, error } = await supabase
          .from('reading_plans_progress')
          .select('*')
          .eq('user_id', user.id)
          .maybeSingle()

        if (error) throw error

        if (!data) {
          if (plans.value.length > 0) {
            await pushToSupabase()
          } else {
            syncStatus.value = 'synced'
          }
          return
        }

        const remoteTime = data.updated_at ? new Date(data.updated_at).getTime() : 0
        const localTime = updatedAt.value ? new Date(updatedAt.value).getTime() : 0

        if (remoteTime >= localTime || plans.value.length === 0) {
          plans.value = Array.isArray(data.plans) ? data.plans : []
          activePlanId.value = data.active_plan_id || (plans.value[0]?.id ?? null)
          updatedAt.value = data.updated_at || new Date().toISOString()
          localStorage.setItem(STORAGE_KEY, JSON.stringify(serializeState()))
        } else {
          await pushToSupabase()
        }
        syncStatus.value = 'synced'
      } catch (err) {
        console.error('Reading plans sync pull error:', err)
        syncStatus.value = 'error'
        syncError.value = err.message || 'Could not load reading plans'
      } finally {
        lastPullAt = Date.now()
        inFlightPull = null
      }
    })()

    return inFlightPull
  }

  const maybePullOnResume = () => {
    if (!supabase || syncTimer || inFlightPull) return
    if (Date.now() - lastPullAt < 2000) return
    pullFromSupabase()
  }

  // ==================== HELPERS ====================
  const getPlanStats = (plan) => {
    if (!plan) return { completedChapters: 0, totalChapters: 0, completedDays: 0, totalDays: 0, percent: 0 }
    const days = getPlanDays(plan)
    const doneSet = new Set(plan.completedItems || [])
    let totalChapters = 0
    let completedChapters = 0
    let completedDays = 0
    for (const dayList of days) {
      totalChapters += dayList.length
      if (dayList.length === 0) continue
      let allDone = true
      for (const k of dayList) {
        if (doneSet.has(k)) completedChapters++
        else allDone = false
      }
      if (allDone) completedDays++
    }
    const percent = totalChapters > 0 ? Math.min(100, Math.round((completedChapters / totalChapters) * 1000) / 10) : 0
    const nonEmptyDays = days.filter(d => d.length > 0).length
    return { completedChapters, totalChapters, completedDays, totalDays: nonEmptyDays, percent }
  }

  // ==================== ACTIONS ====================
  const startPremadePlan = (presetId, startDate = getTodayDateString()) => {
    const def = PREMADE_PLANS.find(p => p.id === presetId)
    if (!def) return null
    const now = new Date().toISOString()
    const newPlan = {
      id: makeId('premade'),
      title: def.title,
      description: def.description,
      type: 'premade',
      presetId: def.id,
      order: def.style,
      totalDays: def.totalDays,
      startDate,
      days: [], // Generated deterministically from presetId to keep sync payload tiny
      completedItems: [],
      createdAt: now,
      updatedAt: now
    }
    plans.value = [newPlan, ...plans.value]
    activePlanId.value = newPlan.id
    scheduleSync()
    return newPlan
  }

  const createPlan = ({ title, description = '', type = 'custom', order = 'canonical', days = [], startDate = getTodayDateString() }) => {
    const now = new Date().toISOString()
    const cleanDays = days.map(d => Array.isArray(d) ? d : []).filter((d, idx) => d.length > 0 || idx < days.length)
    const newPlan = {
      id: makeId(type),
      title: (title || 'My Reading Plan').trim(),
      description: description.trim(),
      type,
      presetId: null,
      order,
      totalDays: cleanDays.length,
      startDate,
      days: cleanDays,
      completedItems: [],
      createdAt: now,
      updatedAt: now
    }
    plans.value = [newPlan, ...plans.value]
    activePlanId.value = newPlan.id
    scheduleSync()
    return newPlan
  }

  const setActivePlan = (planId) => {
    if (plans.value.some(p => p.id === planId)) {
      activePlanId.value = planId
      scheduleSync()
    }
  }

  const deletePlan = (planId) => {
    plans.value = plans.value.filter(p => p.id !== planId)
    if (activePlanId.value === planId) {
      activePlanId.value = plans.value[0]?.id ?? null
    }
    scheduleSync()
  }

  const catchUpPlan = (planId) => {
    const idx = plans.value.findIndex(p => p.id === planId)
    if (idx < 0) return null
    const plan = plans.value[idx]
    const targetDay = getSuggestedDayNumber(plan)
    const newStartDate = getStartDateForDayOnToday(targetDay)
    const nextPlans = [...plans.value]
    nextPlans[idx] = {
      ...plan,
      startDate: newStartDate,
      updatedAt: new Date().toISOString()
    }
    plans.value = nextPlans
    scheduleSync()
    return targetDay
  }

  const togglePlanChapter = (planId, bookId, chapter, markChapterReadFn) => {
    const key = chapterKey(bookId, chapter)
    const idx = plans.value.findIndex(p => p.id === planId)
    if (idx < 0) return
    const plan = plans.value[idx]
    const set = new Set(plan.completedItems || [])
    const nowCompleted = !set.has(key)
    if (nowCompleted) {
      set.add(key)
      if (typeof markChapterReadFn === 'function') {
        markChapterReadFn(bookId, chapter)
      }
    } else {
      set.delete(key)
    }
    const nextPlan = {
      ...plan,
      completedItems: Array.from(set),
      updatedAt: new Date().toISOString()
    }
    const nextPlans = [...plans.value]
    nextPlans[idx] = nextPlan
    plans.value = nextPlans
    scheduleSync()
  }

  const markPlanChapterComplete = (planId, bookId, chapter, markChapterReadFn) => {
    const key = chapterKey(bookId, chapter)
    const idx = plans.value.findIndex(p => p.id === planId)
    if (idx < 0) return
    const plan = plans.value[idx]
    const set = new Set(plan.completedItems || [])
    if (set.has(key)) return
    set.add(key)
    if (typeof markChapterReadFn === 'function') {
      markChapterReadFn(bookId, chapter)
    }
    const nextPlans = [...plans.value]
    nextPlans[idx] = { ...plan, completedItems: Array.from(set), updatedAt: new Date().toISOString() }
    plans.value = nextPlans
    scheduleSync()
  }

  const togglePlanDay = (planId, dayKeys, markChapterReadFn) => {
    if (!Array.isArray(dayKeys) || dayKeys.length === 0) return
    const idx = plans.value.findIndex(p => p.id === planId)
    if (idx < 0) return
    const plan = plans.value[idx]
    const set = new Set(plan.completedItems || [])
    const allDone = dayKeys.every(k => set.has(k))
    if (allDone) {
      dayKeys.forEach(k => set.delete(k))
    } else {
      dayKeys.forEach(k => {
        set.add(k)
        if (typeof markChapterReadFn === 'function') {
          const { bookId, chapter } = parseChapterKey(k)
          markChapterReadFn(bookId, chapter)
        }
      })
    }
    const nextPlans = [...plans.value]
    nextPlans[idx] = { ...plan, completedItems: Array.from(set), updatedAt: new Date().toISOString() }
    plans.value = nextPlans
    scheduleSync()
  }

  const isChapterCompleteInPlan = (planId, bookId, chapter) => {
    const plan = plans.value.find(p => p.id === planId)
    if (!plan) return false
    return (plan.completedItems || []).includes(chapterKey(bookId, chapter))
  }

  const combineMissedDaysIntoToday = (planId, todayStr = getTodayDateString()) => {
    const idx = plans.value.findIndex(p => p.id === planId)
    if (idx < 0) return null
    const plan = plans.value[idx]
    const daysSinceStart = getTodayPlanDayIndex(plan, todayStr)
    if (daysSinceStart === null || daysSinceStart <= 0) return null

    const editableDays = getPlanDays(plan).map(d => [...d])
    if (!editableDays.length) return null
    const doneSet = new Set(plan.completedItems || [])

    const pastEnd = Math.min(daysSinceStart, editableDays.length)
    const missedKeys = []
    for (let i = 0; i < pastEnd; i++) {
      const unread = editableDays[i].filter(k => !doneSet.has(k))
      if (unread.length > 0) {
        missedKeys.push(...unread)
        editableDays[i] = editableDays[i].filter(k => doneSet.has(k))
      }
    }
    if (!missedKeys.length) return null

    let nextStartDate = plan.startDate
    let targetDayIndex
    if (daysSinceStart < editableDays.length) {
      const existing = editableDays[daysSinceStart]
      const existingSet = new Set(existing)
      const toPrepend = missedKeys.filter(k => !existingSet.has(k))
      editableDays[daysSinceStart] = [...toPrepend, ...existing]
      targetDayIndex = daysSinceStart
    } else {
      editableDays.push(missedKeys)
      targetDayIndex = editableDays.length - 1
      nextStartDate = getStartDateForDayOnToday(targetDayIndex + 1, todayStr)
    }

    const nextPlans = [...plans.value]
    nextPlans[idx] = {
      ...plan,
      startDate: nextStartDate,
      days: editableDays,
      totalDays: editableDays.length,
      updatedAt: new Date().toISOString()
    }
    plans.value = nextPlans
    scheduleSync()
    return targetDayIndex + 1
  }

  const shiftPlanDatesForCatchUp = (planId, daysToShift = null) => {
    const idx = plans.value.findIndex(p => p.id === planId)
    if (idx < 0) return null
    const plan = plans.value[idx]
    if (typeof daysToShift === 'number' && plan.startDate) {
      const newStartDate = addDaysToDateString(plan.startDate, daysToShift)
      if (newStartDate) {
        const nextPlans = [...plans.value]
        nextPlans[idx] = {
          ...plan,
          startDate: newStartDate,
          updatedAt: new Date().toISOString()
        }
        plans.value = nextPlans
        scheduleSync()
        return getSuggestedDayNumber(nextPlans[idx])
      }
    }
    return catchUpPlan(planId)
  }

  const redistributeUnreadChapters = (planId, todayStr = getTodayDateString()) => {
    const idx = plans.value.findIndex(p => p.id === planId)
    if (idx < 0) return null
    const plan = plans.value[idx]
    const daysSinceStart = getTodayPlanDayIndex(plan, todayStr)
    if (daysSinceStart === null || daysSinceStart <= 0) return null

    const editableDays = getPlanDays(plan).map(d => [...d])
    if (!editableDays.length) return null
    const doneSet = new Set(plan.completedItems || [])

    const unreadItems = []
    const seenKeys = new Set()

    const pastEnd = Math.min(daysSinceStart, editableDays.length)
    for (let i = 0; i < pastEnd; i++) {
      for (const key of editableDays[i]) {
        if (!doneSet.has(key) && !seenKeys.has(key)) {
          seenKeys.add(key)
          unreadItems.push(parseChapterKey(key))
        }
      }
      editableDays[i] = editableDays[i].filter(k => doneSet.has(k))
    }

    let nextStartDate = plan.startDate
    let targetDayIndex
    if (daysSinceStart < editableDays.length) {
      targetDayIndex = daysSinceStart
      for (let i = daysSinceStart; i < editableDays.length; i++) {
        for (const key of editableDays[i]) {
          if (!doneSet.has(key) && !seenKeys.has(key)) {
            seenKeys.add(key)
            unreadItems.push(parseChapterKey(key))
          }
        }
      }
      const remainingCount = Math.max(1, editableDays.length - daysSinceStart)
      const distributed = distributeEvenly(unreadItems, remainingCount)
        .map(day => day.map(item => chapterKey(item.bookId, item.chapter)))
      for (let offset = 0; offset < remainingCount; offset++) {
        editableDays[daysSinceStart + offset] = distributed[offset] || []
      }
    } else {
      editableDays.push(unreadItems.map(item => chapterKey(item.bookId, item.chapter)))
      targetDayIndex = editableDays.length - 1
      nextStartDate = getStartDateForDayOnToday(targetDayIndex + 1, todayStr)
    }

    const nextPlans = [...plans.value]
    nextPlans[idx] = {
      ...plan,
      startDate: nextStartDate,
      days: editableDays,
      totalDays: editableDays.length,
      updatedAt: new Date().toISOString()
    }
    plans.value = nextPlans
    scheduleSync()
    return targetDayIndex + 1
  }

  /**
   * When a user finishes a chapter in the reader from a Reading Plan,
   * mark it complete in the active plan too.
   */
  const syncReadFromReader = (bookId, chapter) => {
    const plan = activePlan.value
    if (!plan) return
    const key = chapterKey(bookId, chapter)
    const days = getPlanDays(plan)
    const inPlan = days.some(d => d.includes(key))
    if (inPlan && !(plan.completedItems || []).includes(key)) {
      markPlanChapterComplete(plan.id, bookId, chapter)
    }
  }

  return {
    plans,
    activePlanId,
    activePlan,
    syncStatus,
    syncError,
    pullFromSupabase,
    pushToSupabase,
    maybePullOnResume,
    getPlanStats,
    startPremadePlan,
    createPlan,
    setActivePlan,
    deletePlan,
    catchUpPlan,
    combineMissedDaysIntoToday,
    shiftPlanDatesForCatchUp,
    redistributeUnreadChapters,
    isChapterCompleteInPlan,
    togglePlanChapter,
    markPlanChapterComplete,
    togglePlanDay,
    syncReadFromReader
  }
}
