import {
  ALL_BOOKS,
  BOLLS_TRANSLATION_MAP,
  cleanBollsVerseText,
  nivCache,
  parseBibleReference
} from '@/utils/bibleApi'

const bookByNum = new Map(ALL_BOOKS.map((b) => [b.num, b]))
const bookById = new Map(ALL_BOOKS.map((b) => [b.id, b]))

export const normalizeSearchText = (str) =>
  String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

export const parseSearchQuery = (rawQuery, exactPhraseFlag = false) => {
  const trimmed = String(rawQuery || '').trim()
  const isQuoted = trimmed.length >= 2 && trimmed.startsWith('"') && trimmed.endsWith('"')
  const exactPhrase = Boolean(exactPhraseFlag || isQuoted)
  const clean = normalizeSearchText(isQuoted ? trimmed.slice(1, -1) : trimmed)
  const words = clean ? clean.split(' ').filter(Boolean) : []
  return { raw: trimmed, clean, words, exactPhrase }
}

/**
 * Scores how well verseText matches the parsed query.
 * Returns 0 if no match, higher integer for better matches (exact phrase > tight proximity > all words).
 */
export const scoreVerseMatch = (verseText, parsedQuery) => {
  if (!parsedQuery.clean || parsedQuery.words.length === 0) return 0
  const norm = normalizeSearchText(verseText)
  if (!norm) return 0

  if (parsedQuery.exactPhrase) {
    const idx = norm.indexOf(parsedQuery.clean)
    if (idx === -1) return 0
    return 1000 - Math.min(idx, 200)
  }

  // Exact phrase bonus even in all-words mode
  const phraseIdx = norm.indexOf(parsedQuery.clean)
  if (phraseIdx !== -1) {
    return 900 - Math.min(phraseIdx, 200)
  }

  const tokens = norm.split(' ')
  let minPos = Infinity
  let maxPos = -1
  for (const w of parsedQuery.words) {
    const pos = tokens.findIndex((t) => t === w || t.startsWith(w))
    if (pos === -1) return 0
    if (pos < minPos) minPos = pos
    if (pos > maxPos) maxPos = pos
  }

  const span = Math.max(1, maxPos - minPos + 1)
  return Math.max(10, 500 - span * 5)
}

/**
 * Splits display text into [{ text, match }] parts for highlighting matched terms.
 */
export const highlightSnippetParts = (text, parsedQuery) => {
  const str = String(text || '')
  if (!str || !parsedQuery.words.length) return [{ text: str, match: false }]

  const escaped = parsedQuery.words
    .filter((w) => w.length >= 2)
    .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  if (escaped.length === 0) return [{ text: str, match: false }]

  const splitRegex = new RegExp(`(${escaped.join('|')})`, 'gi')
  const matchRegex = new RegExp(`^(?:${escaped.join('|')})$`, 'i')
  const parts = str.split(splitRegex).filter((p) => p.length > 0)
  return parts.map((p) => ({
    text: p,
    match: matchRegex.test(p)
  }))
}

const loadLocalBook = async (translationId, bookId) => {
  const cacheKey = `${translationId}_${bookId}`
  if (nivCache[cacheKey]) return nivCache[cacheKey]
  const baseUrl = import.meta.env.BASE_URL || '/'
  const cleanBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`
  const res = await fetch(`${cleanBase}data/translations/${translationId}/${bookId}.json`)
  if (!res.ok) return null
  const json = await res.json()
  nivCache[cacheKey] = json
  return json
}

/**
 * Main Bible-wide search entry point.
 */
export async function searchBible({
  query,
  testament = 'all', // 'all' | 'OT' | 'NT'
  bookId = '',
  exactPhrase = false,
  translationId = 'niv2011',
  savedOnly = false,
  savedContext = null, // { savedVerses, bookmarks, highlights }
  maxResults = 150
}) {
  const parsed = parseSearchQuery(query, exactPhrase)
  if (!parsed.clean) {
    return { results: [], totalMatches: 0, note: '' }
  }

  // 1. Saved Verses / Bookmarks / Highlights only
  if (savedOnly) {
    const candidates = []
    const seen = new Set()

    for (const v of savedContext?.savedVerses || []) {
      const refParsed = parseBibleReference(v.reference)
      const b = refParsed ? bookById.get(refParsed.id) : null
      const key = `sv:${v.id}`
      if (seen.has(key)) continue
      seen.add(key)
      candidates.push({
        id: key,
        bookId: b?.id || '',
        bookName: b?.name || v.reference,
        testament: b?.testament || '',
        chapter: refParsed?.chapter || 1,
        verse: refParsed?.startVerse || 1,
        reference: v.reference,
        text: v.text,
        translationId: v.translationId || translationId,
        sourceTag: 'Saved Memory'
      })
    }

    for (const bm of savedContext?.bookmarks || []) {
      const b = bookById.get(bm.bookId)
      const key = `bm:${bm.bookId}:${bm.chapter}:${bm.verse}`
      if (seen.has(key)) continue
      seen.add(key)
      candidates.push({
        id: key,
        bookId: bm.bookId,
        bookName: bm.bookName || b?.name || bm.bookId,
        testament: b?.testament || '',
        chapter: bm.chapter,
        verse: bm.verse,
        reference: `${bm.bookName || b?.name || bm.bookId} ${bm.chapter}:${bm.verse}`,
        text: bm.text,
        translationId: bm.translation || translationId,
        sourceTag: 'Bookmark'
      })
    }

    for (const hl of savedContext?.highlights || []) {
      const b = bookById.get(hl.bookId)
      const key = `hl:${hl.bookId}:${hl.chapter}:${hl.verse}`
      if (seen.has(key)) continue
      seen.add(key)
      candidates.push({
        id: key,
        bookId: hl.bookId,
        bookName: hl.bookName || b?.name || hl.bookId,
        testament: b?.testament || '',
        chapter: hl.chapter,
        verse: hl.verse,
        reference: `${hl.bookName || b?.name || hl.bookId} ${hl.chapter}:${hl.verse}`,
        text: hl.text,
        translationId,
        sourceTag: 'Highlight'
      })
    }

    const matches = []
    for (const c of candidates) {
      if (testament !== 'all' && c.testament && c.testament !== testament) continue
      if (bookId && c.bookId && c.bookId !== bookId) continue
      const score = scoreVerseMatch(c.text, parsed)
      if (score > 0) matches.push({ ...c, score })
    }
    matches.sort((a, b) => b.score - a.score)
    return { results: matches.slice(0, maxResults), totalMatches: matches.length, note: '' }
  }

  // Filter target books
  const targetBooks = ALL_BOOKS.filter((b) => {
    if (bookId && b.id !== bookId) return false
    if (testament !== 'all' && b.testament !== testament) return false
    return true
  })

  // 2. Local offline NIV 2011 / NIV 1984
  if (translationId === 'niv2011' || translationId === 'niv1984') {
    const matches = []
    const BATCH = 11
    for (let i = 0; i < targetBooks.length; i += BATCH) {
      const slice = targetBooks.slice(i, i + BATCH)
      const loaded = await Promise.all(slice.map((b) => loadLocalBook(translationId, b.id)))
      for (let j = 0; j < slice.length; j++) {
        const book = slice[j]
        const data = loaded[j]
        if (!data) continue
        const chapNums = Object.keys(data).map(Number).sort((a, b) => a - b)
        for (const ch of chapNums) {
          const chObj = data[String(ch)]
          if (!chObj) continue
          const vNums = Object.keys(chObj).map(Number).sort((a, b) => a - b)
          for (const vNum of vNums) {
            const text = String(chObj[String(vNum)] || '').trim()
            if (!text) continue
            const score = scoreVerseMatch(text, parsed)
            if (score > 0) {
              matches.push({
                id: `${translationId}:${book.id}:${ch}:${vNum}`,
                bookId: book.id,
                bookName: book.name,
                bookNum: book.num,
                chapter: ch,
                verse: vNum,
                reference: `${book.name} ${ch}:${vNum}`,
                text,
                translationId,
                score,
                sourceTag: null
              })
            }
          }
        }
      }
    }

    matches.sort((a, b) => b.score - a.score || a.bookNum - b.bookNum || a.chapter - b.chapter || a.verse - b.verse)
    return { results: matches.slice(0, maxResults), totalMatches: matches.length, note: '' }
  }

  // 3. Online bolls.life search for non-NIV translations
  const bollsCode = BOLLS_TRANSLATION_MAP[translationId]
  if (!bollsCode) {
    return {
      results: [],
      totalMatches: 0,
      note: `Full-text search is not indexed for ${translationId.toUpperCase()} online. Try NIV, ESV, KJV, NLT, NKJV, CSB, or NASB.`
    }
  }

  const allowedBookNums = new Set(targetBooks.map((b) => b.num))
  const url = `https://bolls.life/v2/find/${bollsCode}?search=${encodeURIComponent(parsed.clean)}&match_case=false&match_whole=false&limit=300`
  const resp = await fetch(url)
  if (!resp.ok) {
    throw new Error(`Search service returned status ${resp.status}.`)
  }
  const json = await resp.json()
  const rawList = Array.isArray(json?.results) ? json.results : (Array.isArray(json) ? json : [])

  const matches = []
  for (const item of rawList) {
    const bNum = Number(item.book)
    if (!allowedBookNums.has(bNum)) continue
    const book = bookByNum.get(bNum)
    if (!book) continue
    const text = cleanBollsVerseText(item.text || '')
    if (!text) continue
    const score = scoreVerseMatch(text, parsed)
    if (score > 0) {
      matches.push({
        id: `${translationId}:${book.id}:${item.chapter}:${item.verse}`,
        bookId: book.id,
        bookName: book.name,
        bookNum: book.num,
        chapter: Number(item.chapter),
        verse: Number(item.verse),
        reference: `${book.name} ${item.chapter}:${item.verse}`,
        text,
        translationId,
        score,
        sourceTag: null
      })
    }
  }

  matches.sort((a, b) => b.score - a.score || a.bookNum - b.bookNum || a.chapter - b.chapter || a.verse - b.verse)
  return { results: matches.slice(0, maxResults), totalMatches: matches.length, note: '' }
}
