import { parseBibleReference } from '@/utils/bibleApi'
import { getChapterVerseCount } from '@/data/chapterVerseCounts'

export const REVIEW_RATINGS = [
  { id: 'again', label: 'Again', tone: 'error' },
  { id: 'hard', label: 'Hard', tone: 'warning' },
  { id: 'good', label: 'Good', tone: 'accent' },
  { id: 'easy', label: 'Easy', tone: 'success' }
]

const DAY_MS = 86400 * 1000
const MIN_EASE = 1.3
const DEFAULT_EASE = 2.5
const MAX_HISTORY = 50

export const normalizeStatus = (status) => {
  if (status === 'mastered') return 'mastered'
  if (status === 'maintaining' || status === 'reviewing') return 'maintaining'
  return 'learning'
}

export const statusLabel = (status) => {
  const norm = normalizeStatus(status)
  if (norm === 'mastered') return 'Mastered'
  if (norm === 'maintaining') return 'Maintaining'
  return 'Learning'
}

export const defaultSrs = (now = new Date()) => ({
  dueAt: now.toISOString(),
  intervalDays: 0,
  ease: DEFAULT_EASE,
  reps: 0,
  lapses: 0,
  lastRating: null,
  history: []
})

/**
 * SM-2 / Anki-style spaced repetition step.
 */
export const scheduleReview = (currentSrs, rating, now = new Date()) => {
  const base = currentSrs && typeof currentSrs === 'object' ? currentSrs : defaultSrs(now)
  let intervalDays = Number(base.intervalDays) || 0
  let ease = Number(base.ease) || DEFAULT_EASE
  let reps = Number(base.reps) || 0
  let lapses = Number(base.lapses) || 0

  switch (rating) {
    case 'again':
      intervalDays = 10 / 1440 // 10 minutes
      ease = Math.max(MIN_EASE, Number((ease - 0.2).toFixed(2)))
      reps = 0
      lapses += 1
      break
    case 'hard':
      intervalDays = reps === 0 ? 0.5 : Math.max(1, Math.round(intervalDays * 1.2))
      ease = Math.max(MIN_EASE, Number((ease - 0.15).toFixed(2)))
      reps = Math.max(1, reps)
      break
    case 'good':
      if (reps === 0) intervalDays = 1
      else if (reps === 1) intervalDays = 3
      else intervalDays = Math.max(1, Math.round(intervalDays * ease))
      reps += 1
      break
    case 'easy':
      if (reps === 0) intervalDays = 4
      else if (reps === 1) intervalDays = 6
      else intervalDays = Math.max(1, Math.round(intervalDays * ease * 1.3))
      ease = Number((ease + 0.15).toFixed(2))
      reps += 1
      break
    default:
      return base
  }

  const nowMs = now.getTime()
  const dueAt = new Date(nowMs + intervalDays * DAY_MS).toISOString()
  const prevHistory = Array.isArray(base.history) ? base.history : []
  const history = [...prevHistory, { at: now.toISOString(), rating }].slice(-MAX_HISTORY)

  return {
    dueAt,
    intervalDays,
    ease,
    reps,
    lapses,
    lastRating: rating,
    history
  }
}

export const deriveStatusFromSrs = (srs) => {
  if (!srs) return 'learning'
  const intervalDays = Number(srs.intervalDays) || 0
  const reps = Number(srs.reps) || 0
  if (intervalDays >= 30 && reps >= 3) return 'mastered'
  if (intervalDays >= 7) return 'maintaining'
  return 'learning'
}

export const isVerseDue = (verse, now = new Date()) => {
  if (!verse) return false
  // Do not include verses the user is still learning in daily review
  if (normalizeStatus(verse.status) === 'learning') return false
  if (!verse.srs || !verse.srs.dueAt) return true
  const dueMs = new Date(verse.srs.dueAt).getTime()
  if (Number.isNaN(dueMs)) return true
  return dueMs <= now.getTime()
}

export const getDueVerses = (verses, now = new Date()) => {
  if (!Array.isArray(verses)) return []
  return verses
    .filter((v) => isVerseDue(v, now))
    .sort((a, b) => {
      const aDue = a.srs?.dueAt ? new Date(a.srs.dueAt).getTime() : 0
      const bDue = b.srs?.dueAt ? new Date(b.srs.dueAt).getTime() : 0
      return aDue - bDue
    })
}

export const getNextDueDate = (verses) => {
  if (!Array.isArray(verses) || verses.length === 0) return null
  let earliest = null
  for (const v of verses) {
    if (normalizeStatus(v.status) === 'learning') continue
    if (!v.srs?.dueAt) continue
    const ms = new Date(v.srs.dueAt).getTime()
    if (!Number.isNaN(ms) && (earliest === null || ms < earliest)) {
      earliest = ms
    }
  }
  return earliest ? new Date(earliest) : null
}

/**
 * Splits scripture text into word tokens while separating words joined by em-dashes (—) or en-dashes (–).
 */
export const splitScriptureWords = (text) =>
  String(text || '')
    .replace(/([^\s\u2014\u2013])([\u2014\u2013])([^\s\u2014\u2013])/g, '$1$2 $3')
    .trim()
    .split(/\s+/)
    .filter(Boolean)

export const formatInterval = (days) => {
  if (days < 1 / 24) {
    const mins = Math.max(1, Math.round(days * 1440))
    return `${mins}m`
  }
  if (days < 1) {
    const hrs = Math.max(1, Math.round(days * 24))
    return `${hrs}h`
  }
  if (days < 30) {
    const d = Math.round(days)
    return `${d}d`
  }
  if (days < 365) {
    const mo = Math.max(1, Math.round(days / 30))
    return `${mo}mo`
  }
  const yr = (days / 365).toFixed(1).replace(/\.0$/, '')
  return `${yr}y`
}

export const estimatedReviewMinutes = (verses) => {
  if (!Array.isArray(verses) || verses.length === 0) return 0
  let totalWords = 0
  for (const v of verses) {
    const words = String(v.text || '').trim().split(/\s+/).filter(Boolean).length
    totalWords += words
  }
  // ~40 wpm recall pace + 10s per card
  const minutes = totalWords / 40 + verses.length * (10 / 60)
  return Math.max(1, Math.round(minutes))
}

/**
 * Counts individual verses in a passage reference (e.g., "Psalm 23:1-6" -> 6, "John 3:16" -> 1).
 */
export const countIndividualVerses = (reference) => {
  const parsed = parseBibleReference(reference)
  if (!parsed) return 1
  if (parsed.isFullChapter) {
    return getChapterVerseCount(parsed.id, parsed.chapter) || 1
  }
  if (parsed.startVerse) {
    const end = parsed.endVerse || parsed.startVerse
    return Math.max(1, end - parsed.startVerse + 1)
  }
  return 1
}

/**
 * Counts unique individual verses across all mastered passages.
 * "Psalm 1:1-4" + "Psalm 1:2" = 4; full chapters like "1 John 1" expand to all 10 verses.
 */
export const countMasteredVerses = (verses) => {
  if (!Array.isArray(verses)) return 0
  const keys = new Set()
  for (const v of verses) {
    if (normalizeStatus(v.status) !== 'mastered') continue
    const parsed = parseBibleReference(v.reference)
    if (!parsed) {
      keys.add(`custom:${String(v.reference || '').trim().toLowerCase().replace(/\s+/g, ' ')}`)
      continue
    }
    if (parsed.isFullChapter) {
      const total = getChapterVerseCount(parsed.id, parsed.chapter)
      if (total > 0) {
        for (let n = 1; n <= total; n++) {
          keys.add(`${parsed.id}:${parsed.chapter}:${n}`)
        }
      } else {
        keys.add(`${parsed.id}:${parsed.chapter}:*`)
      }
      continue
    }
    const start = parsed.startVerse
    const end = Math.max(start, parsed.endVerse || start)
    for (let n = start; n <= end; n++) {
      keys.add(`${parsed.id}:${parsed.chapter}:${n}`)
    }
  }
  return keys.size
}

/**
 * Returns local YYYY-MM-DD key for a Date.
 */
export const toLocalDateKey = (date = new Date()) => {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

const parseLocalDateKey = (key) => {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

const addDaysLocal = (date, delta) => {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + delta)
}

/**
 * ISO week key (YYYY-Www) so grace day is capped at 1 per Mon-Sun week.
 */
export const getIsoWeekKey = (date) => {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()))
  const dayNum = d.getUTCDay() || 7
  d.setUTCDate(d.getUTCDate() + 4 - dayNum)
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1))
  const weekNo = Math.ceil(((d - yearStart) / DAY_MS + 1) / 7)
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`
}

export const isDayActive = (entry) => {
  if (!entry || typeof entry !== 'object') return false
  return (Number(entry.chapters) || 0) >= 1 || (Number(entry.reviews) || 0) >= 1
}

/**
 * Calculates currentStreak and longestStreak with 1 automatic grace day per ISO week (Mon-Sun).
 * Grace days bridge a 1-day gap without incrementing the streak count itself.
 */
export const calculateStreaks = (activityMap = {}, today = new Date()) => {
  const todayDate = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  const todayKey = toLocalDateKey(todayDate)
  const yesterdayDate = addDaysLocal(todayDate, -1)
  const yesterdayKey = toLocalDateKey(yesterdayDate)

  const activeSet = new Set()
  for (const [k, v] of Object.entries(activityMap || {})) {
    if (isDayActive(v)) activeSet.add(k)
  }

  if (activeSet.size === 0) {
    return { currentStreak: 0, longestStreak: 0, activeToday: false }
  }

  const activeToday = activeSet.has(todayKey)

  // Walk backwards from today (if active) or yesterday
  let currentStreak = 0
  let cursor = activeToday ? todayDate : (activeSet.has(yesterdayKey) ? yesterdayDate : null)
  if (cursor) {
    const graceUsedByWeek = new Map()
    while (true) {
      const k = toLocalDateKey(cursor)
      if (activeSet.has(k)) {
        currentStreak += 1
        cursor = addDaysLocal(cursor, -1)
      } else {
        const weekKey = getIsoWeekKey(cursor)
        const used = graceUsedByWeek.get(weekKey) || 0
        const prevKey = toLocalDateKey(addDaysLocal(cursor, -1))
        if (used < 1 && activeSet.has(prevKey)) {
          graceUsedByWeek.set(weekKey, used + 1)
          cursor = addDaysLocal(cursor, -1)
        } else {
          break
        }
      }
    }
  }

  // Compute longest streak scanning chronologically from earliest active date to today
  const sortedKeys = Array.from(activeSet).sort()
  const startDate = parseLocalDateKey(sortedKeys[0])
  let longestStreak = 0
  let run = 0
  let graceUsedByWeek = new Map()
  let scan = startDate

  while (scan <= todayDate) {
    const k = toLocalDateKey(scan)
    if (activeSet.has(k)) {
      run += 1
      if (run > longestStreak) longestStreak = run
    } else if (run > 0) {
      const weekKey = getIsoWeekKey(scan)
      const used = graceUsedByWeek.get(weekKey) || 0
      const nextKey = toLocalDateKey(addDaysLocal(scan, 1))
      if (used < 1 && activeSet.has(nextKey)) {
        graceUsedByWeek.set(weekKey, used + 1)
      } else {
        run = 0
        graceUsedByWeek = new Map()
      }
    }
    scan = addDaysLocal(scan, 1)
  }

  longestStreak = Math.max(longestStreak, currentStreak)
  return { currentStreak, longestStreak, activeToday }
}
