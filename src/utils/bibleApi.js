/**
 * Shared Bible translations, book metadata, reference parser, and chapter/verse fetching.
 * Used by both Scripture Memorizer and Through the Bible.
 */

export const TRANSLATIONS = [
  { id: 'niv2011', label: 'New International Version (NIV)', name: 'New International Version', abbr: 'NIV', year: '2011' },
  { id: 'kjv', label: 'King James Version (KJV)', name: 'King James Version', abbr: 'KJV' },
  { id: 'esv', label: 'English Standard Version (ESV)', name: 'English Standard Version', abbr: 'ESV' },
  { id: 'nlt', label: 'New Living Translation (NLT)', name: 'New Living Translation', abbr: 'NLT' },
  { id: 'nkjv', label: 'New King James Version (NKJV)', name: 'New King James Version', abbr: 'NKJV' },
  { id: 'csb', label: 'Christian Standard Bible (CSB)', name: 'Christian Standard Bible', abbr: 'CSB' },
  { id: 'nasb', label: 'New American Standard Bible (NASB - 1995)', name: 'New American Standard Bible', abbr: 'NASB', year: '1995' },
  { id: 'niv1984', label: 'New International Version (NIV - 1984)', name: 'New International Version', abbr: 'NIV', year: '1984' },
  { id: 'amp', label: 'Amplified Bible (AMP)', name: 'Amplified Bible', abbr: 'AMP' },
  { id: 'net', label: 'New English Translation (NET)', name: 'New English Translation', abbr: 'NET' },
  { id: 'web', label: 'World English Bible (WEB)', name: 'World English Bible', abbr: 'WEB' },
  { id: 'asv', label: 'American Standard Version (ASV)', name: 'American Standard Version', abbr: 'ASV' },
  { id: 'bbe', label: 'Bible in Basic English (BBE)', name: 'Bible in Basic English', abbr: 'BBE' }
]

export const ALL_BOOKS = [
  { id: 'GEN', num: 1, name: 'Genesis', chapters: 50, testament: 'OT', aliases: ['gen', 'genesis', 'ge', 'gn'] },
  { id: 'EXO', num: 2, name: 'Exodus', chapters: 40, testament: 'OT', aliases: ['ex', 'exo', 'exod', 'exodus'] },
  { id: 'LEV', num: 3, name: 'Leviticus', chapters: 27, testament: 'OT', aliases: ['lev', 'leviticus', 'le', 'lv'] },
  { id: 'NUM', num: 4, name: 'Numbers', chapters: 36, testament: 'OT', aliases: ['num', 'numbers', 'nu', 'nm', 'nb'] },
  { id: 'DEU', num: 5, name: 'Deuteronomy', chapters: 34, testament: 'OT', aliases: ['deut', 'deu', 'deuteronomy', 'dt'] },
  { id: 'JOS', num: 6, name: 'Joshua', chapters: 24, testament: 'OT', aliases: ['josh', 'jos', 'joshua'] },
  { id: 'JDG', num: 7, name: 'Judges', chapters: 21, testament: 'OT', aliases: ['judg', 'jdg', 'judges', 'jgs'] },
  { id: 'RUT', num: 8, name: 'Ruth', chapters: 4, testament: 'OT', aliases: ['ruth', 'rut', 'rth'] },
  { id: '1SA', num: 9, name: '1 Samuel', chapters: 31, testament: 'OT', aliases: ['1sam', '1 sam', '1 samuel', '1sa', '1 s', '1s'] },
  { id: '2SA', num: 10, name: '2 Samuel', chapters: 24, testament: 'OT', aliases: ['2sam', '2 sam', '2 samuel', '2sa', '2 s', '2s'] },
  { id: '1KI', num: 11, name: '1 Kings', chapters: 22, testament: 'OT', aliases: ['1ki', '1 ki', '1 kings', '1k', '1 k'] },
  { id: '2KI', num: 12, name: '2 Kings', chapters: 25, testament: 'OT', aliases: ['2ki', '2 ki', '2 kings', '2k', '2 k'] },
  { id: '1CH', num: 13, name: '1 Chronicles', chapters: 29, testament: 'OT', aliases: ['1ch', '1 ch', '1 chron', '1 chronicles', '1chr'] },
  { id: '2CH', num: 14, name: '2 Chronicles', chapters: 36, testament: 'OT', aliases: ['2ch', '2 ch', '2 chron', '2 chronicles', '2chr'] },
  { id: 'EZR', num: 15, name: 'Ezra', chapters: 10, testament: 'OT', aliases: ['ezr', 'ezra'] },
  { id: 'NEH', num: 16, name: 'Nehemiah', chapters: 13, testament: 'OT', aliases: ['neh', 'nehemiah'] },
  { id: 'EST', num: 17, name: 'Esther', chapters: 10, testament: 'OT', aliases: ['est', 'esth', 'esther'] },
  { id: 'JOB', num: 18, name: 'Job', chapters: 42, testament: 'OT', aliases: ['job', 'jb'] },
  { id: 'PSA', num: 19, name: 'Psalms', chapters: 150, testament: 'OT', aliases: ['ps', 'psa', 'psalm', 'psalms', 'psm', 'pss'] },
  { id: 'PRO', num: 20, name: 'Proverbs', chapters: 31, testament: 'OT', aliases: ['pro', 'prov', 'proverbs', 'prv'] },
  { id: 'ECC', num: 21, name: 'Ecclesiastes', chapters: 12, testament: 'OT', aliases: ['ecc', 'eccl', 'ecclesiastes', 'qoh'] },
  { id: 'SNG', num: 22, name: 'Song of Solomon', chapters: 8, testament: 'OT', aliases: ['song', 'sng', 'song of solomon', 'song of songs', 'sos', 'canticle'] },
  { id: 'ISA', num: 23, name: 'Isaiah', chapters: 66, testament: 'OT', aliases: ['isa', 'is', 'isaiah'] },
  { id: 'JER', num: 24, name: 'Jeremiah', chapters: 52, testament: 'OT', aliases: ['jer', 'jeremiah', 'jr'] },
  { id: 'LAM', num: 25, name: 'Lamentations', chapters: 5, testament: 'OT', aliases: ['lam', 'lamentations'] },
  { id: 'EZK', num: 26, name: 'Ezekiel', chapters: 48, testament: 'OT', aliases: ['ezk', 'ezek', 'ezekiel'] },
  { id: 'DAN', num: 27, name: 'Daniel', chapters: 12, testament: 'OT', aliases: ['dan', 'daniel', 'dn'] },
  { id: 'HOS', num: 28, name: 'Hosea', chapters: 14, testament: 'OT', aliases: ['hos', 'hosea'] },
  { id: 'JOL', num: 29, name: 'Joel', chapters: 3, testament: 'OT', aliases: ['jol', 'joel', 'jl'] },
  { id: 'AMO', num: 30, name: 'Amos', chapters: 9, testament: 'OT', aliases: ['amo', 'amos', 'am'] },
  { id: 'OBA', num: 31, name: 'Obadiah', chapters: 1, testament: 'OT', aliases: ['oba', 'obad', 'obadiah', 'ob'] },
  { id: 'JON', num: 32, name: 'Jonah', chapters: 4, testament: 'OT', aliases: ['jon', 'jonah', 'jnh'] },
  { id: 'MIC', num: 33, name: 'Micah', chapters: 7, testament: 'OT', aliases: ['mic', 'micah'] },
  { id: 'NAM', num: 34, name: 'Nahum', chapters: 3, testament: 'OT', aliases: ['nam', 'nah', 'nahum'] },
  { id: 'HAB', num: 35, name: 'Habakkuk', chapters: 3, testament: 'OT', aliases: ['hab', 'habakkuk'] },
  { id: 'ZEP', num: 36, name: 'Zephaniah', chapters: 3, testament: 'OT', aliases: ['zep', 'zeph', 'zephaniah'] },
  { id: 'HAG', num: 37, name: 'Haggai', chapters: 2, testament: 'OT', aliases: ['hag', 'haggai'] },
  { id: 'ZEC', num: 38, name: 'Zechariah', chapters: 14, testament: 'OT', aliases: ['zec', 'zech', 'zechariah'] },
  { id: 'MAL', num: 39, name: 'Malachi', chapters: 4, testament: 'OT', aliases: ['mal', 'malachi'] },
  { id: 'MAT', num: 40, name: 'Matthew', chapters: 28, testament: 'NT', aliases: ['mat', 'matt', 'matthew', 'mt'] },
  { id: 'MRK', num: 41, name: 'Mark', chapters: 16, testament: 'NT', aliases: ['mrk', 'mk', 'mark'] },
  { id: 'LUK', num: 42, name: 'Luke', chapters: 24, testament: 'NT', aliases: ['luk', 'lk', 'luke'] },
  { id: 'JHN', num: 43, name: 'John', chapters: 21, testament: 'NT', aliases: ['jhn', 'jn', 'john'] },
  { id: 'ACT', num: 44, name: 'Acts', chapters: 28, testament: 'NT', aliases: ['act', 'acts'] },
  { id: 'ROM', num: 45, name: 'Romans', chapters: 16, testament: 'NT', aliases: ['rom', 'ro', 'rm', 'romans'] },
  { id: '1CO', num: 46, name: '1 Corinthians', chapters: 16, testament: 'NT', aliases: ['1co', '1 co', '1 cor', '1 corinthians', '1cor'] },
  { id: '2CO', num: 47, name: '2 Corinthians', chapters: 13, testament: 'NT', aliases: ['2co', '2 co', '2 cor', '2 corinthians', '2cor'] },
  { id: 'GAL', num: 48, name: 'Galatians', chapters: 6, testament: 'NT', aliases: ['gal', 'galatians'] },
  { id: 'EPH', num: 49, name: 'Ephesians', chapters: 6, testament: 'NT', aliases: ['eph', 'ephesians'] },
  { id: 'PHP', num: 50, name: 'Philippians', chapters: 4, testament: 'NT', aliases: ['php', 'phil', 'philippians'] },
  { id: 'COL', num: 51, name: 'Colossians', chapters: 4, testament: 'NT', aliases: ['col', 'colossians'] },
  { id: '1TH', num: 52, name: '1 Thessalonians', chapters: 5, testament: 'NT', aliases: ['1th', '1 th', '1 thess', '1 thessalonians', '1thess'] },
  { id: '2TH', num: 53, name: '2 Thessalonians', chapters: 3, testament: 'NT', aliases: ['2th', '2 th', '2 thess', '2 thessalonians', '2thess'] },
  { id: '1TI', num: 54, name: '1 Timothy', chapters: 6, testament: 'NT', aliases: ['1ti', '1 ti', '1 tim', '1 timothy', '1tim'] },
  { id: '2TI', num: 55, name: '2 Timothy', chapters: 4, testament: 'NT', aliases: ['2ti', '2 ti', '2 tim', '2 timothy', '2tim'] },
  { id: 'TIT', num: 56, name: 'Titus', chapters: 3, testament: 'NT', aliases: ['tit', 'titus'] },
  { id: 'PHM', num: 57, name: 'Philemon', chapters: 1, testament: 'NT', aliases: ['phm', 'philem', 'philemon'] },
  { id: 'HEB', num: 58, name: 'Hebrews', chapters: 13, testament: 'NT', aliases: ['heb', 'hebrews'] },
  { id: 'JAS', num: 59, name: 'James', chapters: 5, testament: 'NT', aliases: ['jas', 'james', 'jm'] },
  { id: '1PE', num: 60, name: '1 Peter', chapters: 5, testament: 'NT', aliases: ['1pe', '1 pe', '1 pet', '1 peter', '1pet'] },
  { id: '2PE', num: 61, name: '2 Peter', chapters: 3, testament: 'NT', aliases: ['2pe', '2 pe', '2 pet', '2 peter', '2pet'] },
  { id: '1JN', num: 62, name: '1 John', chapters: 5, testament: 'NT', aliases: ['1jn', '1 jn', '1 john', '1john'] },
  { id: '2JN', num: 63, name: '2 John', chapters: 1, testament: 'NT', aliases: ['2jn', '2 jn', '2 john', '2john'] },
  { id: '3JN', num: 64, name: '3 John', chapters: 1, testament: 'NT', aliases: ['3jn', '3 jn', '3 john', '3john'] },
  { id: 'JUD', num: 65, name: 'Jude', chapters: 1, testament: 'NT', aliases: ['jud', 'jude', 'jd'] },
  { id: 'REV', num: 66, name: 'Revelation', chapters: 22, testament: 'NT', aliases: ['rev', 'revelation', 'rv'] }
]

export const TOTAL_CHAPTERS = ALL_BOOKS.reduce((sum, b) => sum + b.chapters, 0) // 1189

const aliasLookup = {}
for (const b of ALL_BOOKS) {
  for (const a of b.aliases) {
    aliasLookup[a.toLowerCase()] = b
    aliasLookup[a.replace(/\s+/g, '').toLowerCase()] = b
  }
}

export const parseBibleReference = (str) => {
  if (!str) return null
  let clean = str.trim().replace(/\s+/g, ' ')
  clean = clean.replace(/\s*\(?(?:NIV|KJV|ESV|NLT|NKJV|CSB|NASB|AMP|NET|WEB|ASV|BBE|NIV2011|NIV1984)\)?\s*$/i, '').trim()
  const m = clean.match(/^((?:[1-3]\s+)?[a-zA-Z\s]+?)\s*(\d+)(?:[\s:]+(\d+)(?:\s*-\s*(\d+))?)?$/)
  if (!m) return null
  const rawBook = m[1].trim().toLowerCase().replace(/\./g, '')
  const book = aliasLookup[rawBook] || aliasLookup[rawBook.replace(/\s+/g, '')]
  if (!book) return null
  const chapter = parseInt(m[2], 10)
  const hasVerse = !!m[3]
  const isFullChapter = !hasVerse
  const startVerse = hasVerse ? parseInt(m[3], 10) : 1
  const endVerse = hasVerse ? (m[4] ? parseInt(m[4], 10) : startVerse) : null
  const refDisplay = isFullChapter
    ? `${book.name} ${chapter}`
    : (startVerse === endVerse
        ? `${book.name} ${chapter}:${startVerse}`
        : `${book.name} ${chapter}:${startVerse}-${endVerse}`)
  return { id: book.id, num: book.num, name: book.name, chapter, startVerse, endVerse, isFullChapter, refDisplay }
}

export const cleanBollsVerseText = (rawText) => {
  if (!rawText) return ''
  const parts = rawText.split(/<br\s*\/?>/i)
  let i = 0
  while (i < parts.length - 1) {
    const current = parts[i].trim()
    const next = parts[i + 1].trim()
    const endsWithPunct = /[.,;:'"!?”)\]]$/.test(current)
    const nextStartsUpper = /^[A-Z“"‘'0-9]/.test(next)
    if (!endsWithPunct && nextStartsUpper) {
      i++
    } else {
      break
    }
  }
  let text = parts.slice(i).join(' ')
  text = text.replace(/<sup[^>]*>[\s\S]*?<\/sup>/gi, '')
  text = text.replace(/<S[^>]*>[\s\S]*?<\/S>/gi, '')
  text = text.replace(/<f[^>]*>[\s\S]*?<\/f>/gi, '')
  text = text.replace(/^<b>.*?<\/b>\s*/i, '')
  text = text.replace(/<[^>]*>?/gm, '')
  return text.replace(/\s+/g, ' ').trim()
}

export const nivCache = {}

export const BOLLS_TRANSLATION_MAP = {
  esv: 'ESV',
  csb: 'CSB17',
  nasb: 'NASB',
  nkjv: 'NKJV',
  nlt: 'NLT',
  net: 'NET',
  amp: 'AMP',
  kjv: 'KJV',
  asv: 'ASV',
  web: 'WEB'
}

/**
 * Fetches structured verses [{ verse: number, text: string }] for a full chapter
 * using the exact same local datasets and APIs as the Scripture Memory Tool.
 */
export async function fetchChapterVerses(bookId, chapter, translationId = 'niv2011') {
  const book = ALL_BOOKS.find(b => b.id === bookId)
  if (!book) {
    throw new Error(`Unknown book ID: ${bookId}`)
  }

  // 1. NIV (2011) and NIV (1984) via local clean JSON
  if (translationId === 'niv2011' || translationId === 'niv1984') {
    const nivFolder = translationId === 'niv2011' ? 'niv2011' : 'niv1984'
    const cacheKey = `${nivFolder}_${book.id}`
    let bookJson = nivCache[cacheKey]

    if (!bookJson) {
      const baseUrl = import.meta.env.BASE_URL || '/'
      const cleanBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`
      const localUrl = `${cleanBase}data/translations/${nivFolder}/${book.id}.json`
      const res = await fetch(localUrl)
      if (!res.ok) {
        throw new Error(`Failed to load ${translationId.toUpperCase()} data for ${book.name}.`)
      }
      bookJson = await res.json()
      nivCache[cacheKey] = bookJson
    }

    const chapterData = bookJson[String(chapter)]
    if (!chapterData) {
      throw new Error(`Chapter ${chapter} not found in ${book.name}.`)
    }

    const verseNumbers = Object.keys(chapterData)
      .map(n => parseInt(n, 10))
      .filter(n => !Number.isNaN(n))
      .sort((a, b) => a - b)

    const verses = verseNumbers
      .map(vNum => ({
        verse: vNum,
        text: (chapterData[String(vNum)] || '').trim().replace(/\s+/g, ' ')
      }))
      .filter(v => v.text.length > 0)

    if (verses.length === 0) {
      throw new Error(`No verses found for ${book.name} ${chapter}.`)
    }

    return { book, chapter, translationId, verses }
  }

  // 2. Bolls.life translations
  const bollsTrans = BOLLS_TRANSLATION_MAP[translationId]
  if (bollsTrans) {
    const bollsResp = await fetch(`https://bolls.life/get-chapter/${bollsTrans}/${book.num}/${chapter}/`)
    if (!bollsResp.ok) {
      throw new Error(`Could not fetch chapter from scripture service (status ${bollsResp.status}).`)
    }
    const bollsData = await bollsResp.json()
    if (!Array.isArray(bollsData) || bollsData.length === 0) {
      throw new Error(`No verses found for ${book.name} chapter ${chapter}.`)
    }

    const verses = bollsData
      .map(v => ({
        verse: v.verse,
        text: cleanBollsVerseText(v.text)
      }))
      .filter(v => v.text.length > 0)

    return { book, chapter, translationId, verses }
  }

  // 3. Fallback (e.g. BBE via bible-api.com)
  const refQuery = `${book.name} ${chapter}`
  const response = await fetch(`https://bible-api.com/${encodeURIComponent(refQuery)}?translation=${translationId}`)
  if (!response.ok) {
    throw new Error(`Scripture service returned status ${response.status}.`)
  }
  const data = await response.json()
  if (data.error) throw new Error(data.error)

  const verses = Array.isArray(data.verses) && data.verses.length > 0
    ? data.verses.map(v => ({
        verse: v.verse,
        text: v.text.trim().replace(/\s+/g, ' ')
      }))
    : [{ verse: 1, text: (data.text || '').trim().replace(/\s+/g, ' ') }]

  return { book, chapter, translationId, verses }
}
