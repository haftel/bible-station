import { ALL_BOOKS } from '@/utils/bibleApi'
import { CHAPTER_WEIGHTS, CHRONO_SEGMENTS, PREMADE_PLANS } from '@/data/readingPlanData'

const BOOK_INDEX = Object.fromEntries(ALL_BOOKS.map((b, i) => [b.id, i]))
const BOOK_BY_ID = Object.fromEntries(ALL_BOOKS.map(b => [b.id, b]))

export function chapterKey(bookId, chapter) {
  return `${bookId}:${chapter}`
}

export function parseChapterKey(key) {
  const [bookId, ch] = String(key).split(':')
  return { bookId, chapter: parseInt(ch, 10) }
}

export function getChapterWeight(bookId, chapter) {
  const arr = CHAPTER_WEIGHTS[bookId]
  if (!arr || chapter < 1 || chapter > arr.length) return 580
  return arr[chapter - 1]
}

export function getCanonicalChapters() {
  const out = []
  for (const book of ALL_BOOKS) {
    for (let c = 1; c <= book.chapters; c++) {
      out.push({ bookId: book.id, chapter: c })
    }
  }
  return out
}

export function getChronologicalChapters() {
  const out = []
  for (const [bookId, start, end] of CHRONO_SEGMENTS) {
    for (let c = start; c <= end; c++) {
      out.push({ bookId, chapter: c })
    }
  }
  return out
}

const CHRONO_ORDER_MAP = (() => {
  const map = new Map()
  const list = getChronologicalChapters()
  list.forEach((item, idx) => map.set(chapterKey(item.bookId, item.chapter), idx))
  return map
})()

export function sortChapters(chapters, order = 'canonical') {
  const copy = [...chapters]
  if (order === 'chronological') {
    copy.sort((a, b) => {
      const ia = CHRONO_ORDER_MAP.get(chapterKey(a.bookId, a.chapter)) ?? 99999
      const ib = CHRONO_ORDER_MAP.get(chapterKey(b.bookId, b.chapter)) ?? 99999
      return ia - ib
    })
  } else {
    copy.sort((a, b) => {
      const ba = BOOK_INDEX[a.bookId] ?? 999
      const bb = BOOK_INDEX[b.bookId] ?? 999
      if (ba !== bb) return ba - bb
      return a.chapter - b.chapter
    })
  }
  return copy
}

export function getUnreadChapters(completedChapters = {}, order = 'canonical') {
  const base = order === 'chronological' ? getChronologicalChapters() : getCanonicalChapters()
  return base.filter(({ bookId, chapter }) => {
    const chs = completedChapters[bookId]
    return !(Array.isArray(chs) && chs.includes(chapter))
  })
}

/**
 * Deterministic length-balanced contiguous partitioning.
 * Never splits a chapter across days; handles very long chapters by placing them
 * on whichever day minimizes deviation from the remaining daily word-count target.
 */
export function balancePartition(items, numDays) {
  const n = items.length
  if (n === 0 || numDays <= 0) return []
  const days = Math.min(Math.floor(numDays), n)
  const weights = items.map(x => getChapterWeight(x.bookId, x.chapter))
  let remainingWeight = weights.reduce((s, w) => s + w, 0)

  const result = []
  let idx = 0
  for (let d = 0; d < days; d++) {
    const remainingDays = days - d
    if (remainingDays === 1) {
      result.push(items.slice(idx))
      break
    }
    const target = remainingWeight / remainingDays
    const dayItems = []
    let dayWeight = 0
    while (idx < n) {
      const maxTakeEnd = n - (remainingDays - 1)
      if (idx >= maxTakeEnd) break
      const w = weights[idx]
      if (dayItems.length === 0) {
        dayItems.push(items[idx])
        dayWeight += w
        idx++
      } else if (Math.abs(dayWeight + w - target) <= Math.abs(dayWeight - target)) {
        dayItems.push(items[idx])
        dayWeight += w
        idx++
      } else {
        break
      }
    }
    result.push(dayItems)
    remainingWeight -= dayWeight
  }
  return result
}

/**
 * Evenly distribute items across numDays without repeating any chapter.
 * When items.length >= numDays, uses length-balanced partitioning.
 */
export function distributeEvenly(items, numDays) {
  const result = Array.from({ length: numDays }, () => [])
  const m = items.length
  if (m === 0 || numDays <= 0) return result
  if (m >= numDays) return balancePartition(items, numDays)
  for (let i = 0; i < m; i++) {
    const dayIdx = Math.min(numDays - 1, Math.floor(((i + 0.5) * numDays) / m))
    result[dayIdx].push(items[i])
  }
  return result
}

/**
 * Distribute a group of chapters across numDays by repeatedly selecting the
 * day(s) with the lowest current word count. Ties are spread evenly across the
 * tied days. Working word counts increment by the group's average chapter word
 * count so a lower-word day may be picked multiple times before a heavy day.
 * Selected slots are then sorted chronologically and assigned in chapter order.
 * Finally, actualWordCounts is updated using the real weights of assigned chapters.
 */
function distributeGroupByWordCount(items, numDays, actualWordCounts) {
  const result = Array.from({ length: numDays }, () => [])
  const m = items.length
  if (m === 0 || numDays <= 0) return result

  const totalWords = items.reduce((sum, x) => sum + getChapterWeight(x.bookId, x.chapter), 0)
  const avgWordCount = totalWords / m
  const workingCounts = actualWordCounts.slice()
  const slots = []
  let remaining = m
  const eps = 1e-6

  while (remaining > 0) {
    let minWords = Infinity
    for (let d = 0; d < numDays; d++) {
      if (workingCounts[d] < minWords) minWords = workingCounts[d]
    }
    const tied = []
    for (let d = 0; d < numDays; d++) {
      if (Math.abs(workingCounts[d] - minWords) < eps) tied.push(d)
    }

    if (tied.length <= remaining) {
      for (const d of tied) {
        slots.push(d)
        workingCounts[d] += avgWordCount
      }
      remaining -= tied.length
    } else {
      for (let i = 0; i < remaining; i++) {
        const pick = Math.min(tied.length - 1, Math.floor(((i + 0.5) * tied.length) / remaining))
        const d = tied[pick]
        slots.push(d)
        workingCounts[d] += avgWordCount
      }
      remaining = 0
    }
  }

  slots.sort((a, b) => a - b)
  for (let i = 0; i < m; i++) {
    const d = slots[i]
    const item = items[i]
    result[d].push(item)
    actualWordCounts[d] += getChapterWeight(item.bookId, item.chapter)
  }
  return result
}

export function generateTraditionalDays(numDays, chapters = null) {
  if (numDays <= 0) return []
  const source = Array.isArray(chapters) ? sortChapters(chapters, 'canonical') : getCanonicalChapters()
  const otItems = []
  const ntItems = []
  const wisdomItems = []
  for (const item of source) {
    const book = BOOK_BY_ID[item.bookId]
    if (!book) continue
    if (book.testament === 'OT') {
      if (book.id === 'PSA' || book.id === 'PRO') {
        wisdomItems.push(item)
      } else {
        otItems.push(item)
      }
    } else {
      ntItems.push(item)
    }
  }

  // Assign in order: 1. Psalms & Proverbs, 2. Old Testament, 3. New Testament
  const actualWordCounts = Array(numDays).fill(0)
  const wisdomDays = distributeGroupByWordCount(wisdomItems, numDays, actualWordCounts)
  const otDays = distributeGroupByWordCount(otItems, numDays, actualWordCounts)
  const ntDays = distributeGroupByWordCount(ntItems, numDays, actualWordCounts)

  // Display order within each day: OT, NT, Psalms/Proverbs
  return Array.from({ length: numDays }, (_, i) => [
    ...(otDays[i] || []),
    ...(ntDays[i] || []),
    ...(wisdomDays[i] || [])
  ])
}

export function generatePremadePlanDays(presetId) {
  const def = PREMADE_PLANS.find(p => p.id === presetId)
  if (!def) return []
  let rawDays
  if (def.style === 'chronological') {
    rawDays = balancePartition(getChronologicalChapters(), def.totalDays)
  } else if (def.style === 'traditional') {
    rawDays = generateTraditionalDays(def.totalDays)
  } else {
    rawDays = balancePartition(getCanonicalChapters(), def.totalDays)
  }
  return rawDays.map(list => list.map(x => chapterKey(x.bookId, x.chapter)))
}

export function getPlanDays(plan) {
  if (!plan) return []
  if (Array.isArray(plan.days) && plan.days.length > 0) {
    return plan.days
  }
  if (plan.type === 'premade' && plan.presetId) {
    return generatePremadePlanDays(plan.presetId)
  }
  return Array.isArray(plan.days) ? plan.days : []
}

export function formatAverageChaptersText(chapterCount, days) {
  if (!chapterCount || !days || days <= 0) return '0 chapters each day'
  const avg = chapterCount / days
  if (avg >= 1) {
    const rounded = avg >= 10 ? Math.round(avg) : Math.round(avg * 10) / 10
    const label = Number.isInteger(rounded) ? `${rounded}` : `${rounded.toFixed(1)}`
    return `About ${label} chapter${rounded === 1 ? '' : 's'} each day`
  }
  const every = Math.round((days / chapterCount) * 10) / 10
  return `About 1 chapter every ${every} days`
}

export function getDayWordCount(keys) {
  return (keys || []).reduce((sum, key) => {
    const { bookId, chapter } = parseChapterKey(key)
    return sum + getChapterWeight(bookId, chapter)
  }, 0)
}

export function estimateReadingMinutes(wordCount) {
  if (!wordCount || wordCount <= 0) return 0
  return Math.max(1, Math.round(wordCount / 225))
}

/**
 * Formats an array of chapter keys like ["GEN:1","GEN:2","GEN:3","PSA:1"]
 * into a concise human label like "Genesis 1–3, Psalms 1".
 */
export function formatDaySummary(keys) {
  if (!keys || keys.length === 0) return 'Rest day'
  const groups = []
  for (const key of keys) {
    const { bookId, chapter } = parseChapterKey(key)
    const last = groups[groups.length - 1]
    if (last && last.bookId === bookId && chapter === last.end + 1) {
      last.end = chapter
    } else {
      groups.push({ bookId, start: chapter, end: chapter })
    }
  }
  return groups.map(g => {
    const name = BOOK_BY_ID[g.bookId]?.name || g.bookId
    return g.start === g.end ? `${name} ${g.start}` : `${name} ${g.start}–${g.end}`
  }).join(', ')
}

export function getTodayDateString() {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function addDaysToDateString(dateStr, deltaDays) {
  if (!dateStr) return null
  const [y, m, d] = dateStr.split('-').map(Number)
  if (!y || !m || !d) return null
  const dt = new Date(y, m - 1, d + deltaDays)
  const ry = dt.getFullYear()
  const rm = String(dt.getMonth() + 1).padStart(2, '0')
  const rd = String(dt.getDate()).padStart(2, '0')
  return `${ry}-${rm}-${rd}`
}

export function getStartDateForDayOnToday(dayNumber, todayStr = getTodayDateString()) {
  return addDaysToDateString(todayStr, -(Math.max(1, dayNumber) - 1)) || todayStr
}

export function isPlanBehindToday(plan, todayStr = getTodayDateString()) {
  if (!plan || !plan.startDate) return false
  const days = getPlanDays(plan)
  if (!days.length) return false
  const completedSet = new Set(plan.completedItems || [])
  const hasUnread = days.some(list => list.length > 0 && list.some(k => !completedSet.has(k)))
  if (!hasUnread) return false
  const suggestedDay = getSuggestedDayNumber(plan)
  const scheduledDateStr = addDaysToDateString(plan.startDate, suggestedDay - 1)
  return Boolean(scheduledDateStr && scheduledDateStr < todayStr)
}

export function daysBetweenDateStrings(startStr, endStr) {
  if (!startStr || !endStr) return null
  const [sy, sm, sd] = startStr.split('-').map(Number)
  const [ey, em, ed] = endStr.split('-').map(Number)
  if (!sy || !sm || !sd || !ey || !em || !ed) return null
  const startUtc = Date.UTC(sy, sm - 1, sd)
  const endUtc = Date.UTC(ey, em - 1, ed)
  return Math.round((endUtc - startUtc) / 86400000)
}

export function getTodayPlanDayIndex(plan, todayStr = getTodayDateString()) {
  if (!plan || !plan.startDate) return null
  return daysBetweenDateStrings(plan.startDate, todayStr)
}

export function getMissedReadingInfo(plan, todayStr = getTodayDateString()) {
  const daysSinceStart = getTodayPlanDayIndex(plan, todayStr)
  if (daysSinceStart === null || daysSinceStart <= 0) return null
  const days = getPlanDays(plan)
  if (!days.length) return null
  const doneSet = new Set(plan.completedItems || [])

  const pastEnd = Math.min(daysSinceStart, days.length)
  const missedPastKeys = []
  let firstUnreadDayIdx = null
  for (let i = 0; i < pastEnd; i++) {
    const unreadInDay = (days[i] || []).filter(k => !doneSet.has(k))
    if (unreadInDay.length > 0) {
      if (firstUnreadDayIdx === null) firstUnreadDayIdx = i
      missedPastKeys.push(...unreadInDay)
    }
  }
  if (!missedPastKeys.length || firstUnreadDayIdx === null) return null

  const yesterdayIdx = daysSinceStart - 1
  let missedYesterdayCompletely = true
  if (yesterdayIdx >= 0 && yesterdayIdx < days.length) {
    const yKeys = days[yesterdayIdx] || []
    const yDone = yKeys.filter(k => doneSet.has(k)).length
    missedYesterdayCompletely = yKeys.length === 0 ? true : yDone === 0
  }

  let todayUnreadCount = 0
  if (daysSinceStart < days.length) {
    todayUnreadCount = (days[daysSinceStart] || []).filter(k => !doneSet.has(k)).length
  }

  let allUnreadCount = missedPastKeys.length
  if (daysSinceStart < days.length) {
    for (let i = daysSinceStart; i < days.length; i++) {
      allUnreadCount += (days[i] || []).filter(k => !doneSet.has(k)).length
    }
  }

  const remainingDaysCount = Math.max(1, days.length - daysSinceStart)
  const redistributedAverageText = formatAverageChaptersText(allUnreadCount, remainingDaysCount)
  const daysBehind = Math.max(1, daysSinceStart - firstUnreadDayIdx)

  return {
    planId: plan.id,
    planTitle: plan.title,
    missedYesterdayCompletely,
    daysBehind,
    missedPastKeys,
    combinedTodayChapterCount: missedPastKeys.length + todayUnreadCount,
    remainingDaysCount,
    allUnreadChapterCount: allUnreadCount,
    redistributedAverageText
  }
}

export function getPlanDayDate(startDateStr, dayNumber) {
  if (!startDateStr) return null
  const [y, m, d] = startDateStr.split('-').map(Number)
  if (!y || !m || !d) return null
  const dt = new Date(y, m - 1, d + (dayNumber - 1))
  return dt.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

export function getSuggestedDayNumber(plan) {
  const days = getPlanDays(plan)
  if (!days.length) return 1
  const completedSet = new Set(plan.completedItems || [])
  // First incomplete day
  for (let i = 0; i < days.length; i++) {
    const list = days[i]
    if (list.length > 0 && list.some(k => !completedSet.has(k))) {
      return i + 1
    }
  }
  return days.length
}
