import { ref, computed, nextTick } from 'vue'
import { splitScriptureWords } from '@/utils/srs'
import {
  TRANSLATIONS,
  ALL_BOOKS,
  parseBibleReference,
  cleanBollsVerseText,
  nivCache,
  BOLLS_TRANSLATION_MAP
} from '@/utils/bibleApi'

export { TRANSLATIONS, ALL_BOOKS, parseBibleReference, cleanBollsVerseText }

export const cleanString = (str) => str.replace(/[^a-zA-Z0-9]/g, '').toLowerCase()

// ==================== WORD CHOICE DISTRACTOR BANK ====================
// Fine-grained grammatical word bank so every option fits the slot's
// part of speech, tense, number, case, capitalization, and punctuation.

const DISTRACTOR_BANK = {
  // Articles & Determiners
  articles: ['the', 'a', 'an', 'this', 'that', 'every', 'each', 'some', 'any', 'no', 'all', 'one'],

  // Pronouns by grammatical case
  subjectPronouns: ['I', 'you', 'he', 'she', 'it', 'we', 'they', 'who'],
  objectPronouns: ['me', 'you', 'him', 'her', 'it', 'us', 'them', 'whom'],
  possessivePronouns: ['my', 'your', 'his', 'her', 'its', 'our', 'their', 'whose'],
  reflexivePronouns: ['myself', 'yourself', 'himself', 'herself', 'itself', 'ourselves', 'themselves'],

  // Prepositions
  prepositions: ['in', 'on', 'at', 'to', 'for', 'with', 'by', 'from', 'of',
    'into', 'through', 'before', 'after', 'above', 'below', 'between',
    'under', 'over', 'upon', 'among', 'against', 'within', 'without', 'toward', 'beyond', 'beside'],

  // Conjunctions
  coordinatingConj: ['and', 'but', 'or', 'nor', 'yet', 'so', 'for'],
  subordinatingConj: ['because', 'although', 'while', 'when', 'if', 'unless', 'until', 'since', 'though', 'whether', 'that', 'as'],

  // Verbs split by tense & form
  beVerbsPresent: ['am', 'is', 'are', 'be', 'being', 'been'],
  beVerbsPast: ['was', 'were', 'became', 'remained', 'stood', 'seemed'],
  modalVerbs: ['will', 'would', 'shall', 'should', 'may', 'might', 'can', 'could', 'must'],

  verbsBase: ['give', 'love', 'know', 'see', 'make', 'come', 'go', 'say', 'take', 'find',
    'tell', 'hear', 'keep', 'bring', 'trust', 'pray', 'seek', 'follow', 'believe', 'praise',
    'forgive', 'serve', 'bless', 'fear', 'walk', 'stand', 'call', 'send', 'lead', 'save',
    'heal', 'teach', 'guide', 'guard', 'deliver', 'comfort', 'strengthen', 'provide', 'protect',
    'redeem', 'restore', 'declare', 'receive', 'overcome', 'have', 'do', 'live', 'rejoice'],

  verbs3rdSing: ['gives', 'loves', 'knows', 'sees', 'makes', 'comes', 'goes', 'says', 'takes', 'finds',
    'tells', 'hears', 'keeps', 'brings', 'trusts', 'prays', 'seeks', 'follows', 'believes', 'praises',
    'forgives', 'serves', 'blesses', 'fears', 'walks', 'stands', 'calls', 'sends', 'leads', 'saves',
    'heals', 'teaches', 'guides', 'guards', 'delivers', 'comforts', 'strengthens', 'provides', 'protects',
    'redeems', 'restores', 'declares', 'receives', 'overcomes', 'has', 'does', 'lives', 'rejoices'],

  verbsPast: ['gave', 'loved', 'knew', 'saw', 'made', 'came', 'went', 'said', 'took', 'found',
    'told', 'heard', 'kept', 'brought', 'trusted', 'prayed', 'sought', 'followed', 'believed', 'praised',
    'forgave', 'served', 'blessed', 'feared', 'walked', 'stood', 'called', 'sent', 'led', 'saved',
    'healed', 'taught', 'guided', 'guarded', 'delivered', 'comforted', 'strengthened', 'provided', 'protected',
    'redeemed', 'restored', 'declared', 'received', 'overcame', 'had', 'did', 'lived', 'created'],

  verbsGerund: ['giving', 'loving', 'knowing', 'seeing', 'making', 'coming', 'going', 'saying',
    'keeping', 'seeking', 'trusting', 'praising', 'forgiving', 'serving', 'blessing', 'walking',
    'standing', 'calling', 'sending', 'leading', 'saving', 'healing', 'teaching', 'guiding',
    'living', 'believing', 'rejoicing', 'praying', 'waiting', 'hoping'],

  // Nouns split by proper / singular / plural
  properNouns: ['God', 'Lord', 'Jesus', 'Christ', 'Spirit', 'Father', 'Son',
    'Almighty', 'Savior', 'Messiah', 'Creator', 'Redeemer', 'Shepherd'],

  singularNouns: ['word', 'name', 'heart', 'soul', 'spirit', 'mind', 'body',
    'love', 'grace', 'mercy', 'faith', 'hope', 'peace', 'joy', 'truth',
    'life', 'death', 'light', 'darkness', 'glory', 'power', 'strength',
    'heaven', 'earth', 'world', 'kingdom', 'people', 'man', 'woman',
    'sin', 'righteousness', 'salvation', 'wisdom', 'knowledge', 'understanding',
    'way', 'path', 'hand', 'face', 'day', 'night', 'time', 'place',
    'son', 'servant', 'king', 'prophet', 'priest', 'angel',
    'house', 'temple', 'city', 'land', 'water', 'bread', 'blood', 'cross',
    'promise', 'covenant', 'blessing', 'prayer', 'worship', 'praise',
    'law', 'scripture', 'testimony', 'creation', 'purpose', 'shepherd'],

  pluralNouns: ['words', 'hearts', 'souls', 'minds', 'nations', 'peoples', 'children',
    'servants', 'kings', 'angels', 'heavens', 'days', 'times', 'ways', 'paths',
    'hands', 'eyes', 'ears', 'prayers', 'blessings', 'promises', 'commandments',
    'scriptures', 'works', 'deeds', 'mercies', 'sins', 'tribes', 'generations'],

  // Adjectives
  adjectives: ['good', 'great', 'new', 'old', 'holy', 'righteous', 'faithful',
    'true', 'just', 'pure', 'perfect', 'eternal', 'everlasting', 'mighty',
    'blessed', 'gracious', 'merciful', 'loving', 'strong', 'gentle', 'humble',
    'wise', 'foolish', 'wicked', 'evil', 'sinful', 'broken', 'whole',
    'first', 'last', 'many', 'few', 'much', 'more', 'most',
    'other', 'own', 'same', 'full', 'right', 'wrong',
    'divine', 'sacred', 'precious', 'glorious', 'heavenly', 'abundant', 'steadfast', 'living'],

  // Adverbs split into negation vs general
  negationAdverbs: ['not', 'never', 'no'],
  generalAdverbs: ['always', 'forever', 'also', 'even', 'still',
    'now', 'then', 'here', 'there', 'only', 'just', 'already', 'ever',
    'truly', 'surely', 'greatly', 'deeply', 'fully', 'freely', 'boldly',
    'abundantly', 'faithfully', 'righteously', 'humbly', 'graciously',
    'therefore', 'indeed', 'moreover', 'however', 'nevertheless', 'likewise']
}

// Preceding-word sets for disambiguating words like "love", "praise", "walk", "light"
const DETERMINER_TRIGGERS = new Set(['the', 'a', 'an', 'this', 'that', 'these', 'those', 'my', 'your', 'his', 'her', 'its', 'our', 'their', 'every', 'each', 'no', 'some', 'any'])
const SUBJECT_VERB_TRIGGERS = new Set(['i', 'you', 'we', 'they', 'who', 'will', 'would', 'shall', 'should', 'may', 'might', 'can', 'could', 'must', 'to', 'not', 'never'])
const THIRD_SING_TRIGGERS = new Set(['he', 'she', 'it', 'god', 'lord', 'jesus', 'christ', 'spirit', 'father', 'son'])

// Split a token into { prefix, core, suffix } preserving punctuation
function splitWordPunctuation(rawWord) {
  const match = rawWord.match(/^([^a-zA-Z0-9']*)([a-zA-Z0-9']+)([^a-zA-Z0-9']*)$/)
  if (!match) return { prefix: '', core: rawWord, suffix: '' }
  return { prefix: match[1], core: match[2], suffix: match[3] }
}

// Apply target word's capitalization pattern and punctuation to a candidate word
function formatOptionLikeTarget(candidate, targetRaw, category) {
  const { prefix, core, suffix } = splitWordPunctuation(targetRaw)
  const candCore = splitWordPunctuation(candidate).core

  let formattedCore = candCore
  if (category === 'properNouns') {
    // Keep proper noun capitalization (or ALL CAPS if target is ALL CAPS)
    if (core.length > 1 && core === core.toUpperCase()) {
      formattedCore = candCore.toUpperCase()
    } else {
      formattedCore = candCore.charAt(0).toUpperCase() + candCore.slice(1)
    }
  } else if (core.length > 1 && core === core.toUpperCase()) {
    formattedCore = candCore.toUpperCase()
  } else if (core[0] && core[0] === core[0].toUpperCase() && core[0] !== core[0].toLowerCase()) {
    formattedCore = candCore.charAt(0).toUpperCase() + candCore.slice(1).toLowerCase()
  } else if (candCore.toLowerCase() === 'i') {
    formattedCore = 'I'
  } else {
    formattedCore = candCore.toLowerCase()
  }

  return `${prefix}${formattedCore}${suffix}`
}

// Context-aware grammatical classifier
function classifyWord(rawWord, prevRawWord = '') {
  const { core } = splitWordPunctuation(rawWord)
  const lower = core.toLowerCase()
  if (!lower) return 'articles'

  const prevLower = splitWordPunctuation(prevRawWord).core.toLowerCase()

  // Find all categories that contain this word
  const matchingCategories = []
  for (const [category, words] of Object.entries(DISTRACTOR_BANK)) {
    if (words.some(w => w.toLowerCase() === lower)) {
      matchingCategories.push(category)
    }
  }

  if (matchingCategories.length === 1) {
    return matchingCategories[0]
  }

  if (matchingCategories.length > 1) {
    // Disambiguate using preceding word context
    if (DETERMINER_TRIGGERS.has(prevLower)) {
      if (matchingCategories.includes('adjectives')) return 'adjectives'
      if (matchingCategories.includes('singularNouns')) return 'singularNouns'
      if (matchingCategories.includes('pluralNouns')) return 'pluralNouns'
    }
    if (SUBJECT_VERB_TRIGGERS.has(prevLower)) {
      if (matchingCategories.includes('verbsBase')) return 'verbsBase'
      if (matchingCategories.includes('beVerbsPresent')) return 'beVerbsPresent'
    }
    if (THIRD_SING_TRIGGERS.has(prevLower)) {
      if (matchingCategories.includes('verbs3rdSing')) return 'verbs3rdSing'
      if (matchingCategories.includes('verbsPast')) return 'verbsPast'
    }
    // Check if capitalized mid-sentence (likely proper noun)
    if (core[0] === core[0].toUpperCase() && matchingCategories.includes('properNouns')) {
      return 'properNouns'
    }
    return matchingCategories[0]
  }

  // Suffix-based morphological fallback for words not in the bank
  if (/(?:ly)$/i.test(lower) && lower.length > 3) return 'generalAdverbs'
  if (/(?:ing)$/i.test(lower) && lower.length > 4) return 'verbsGerund'
  if (/(?:ed)$/i.test(lower) && lower.length > 3) {
    return DETERMINER_TRIGGERS.has(prevLower) ? 'adjectives' : 'verbsPast'
  }
  if (/(?:ness|tion|sion|ment|ity|ence|ance|dom|ship)$/i.test(lower)) return 'singularNouns'
  if (/(?:ous|ful|less|ive|able|ible|al|ial|ent|ant|ic)$/i.test(lower)) return 'adjectives'
  if (/(?:ize|ify|ate)$/i.test(lower) && lower.length > 4) return 'verbsBase'

  // Context fallback for unknown words
  if (SUBJECT_VERB_TRIGGERS.has(prevLower)) return 'verbsBase'
  if (THIRD_SING_TRIGGERS.has(prevLower)) return 'verbs3rdSing'
  if (/s$/i.test(lower) && !/ss$/i.test(lower) && lower.length > 3) {
    return DETERMINER_TRIGGERS.has(prevLower) ? 'pluralNouns' : 'pluralNouns'
  }
  if (prevRawWord && core[0] === core[0].toUpperCase() && core[0] !== core[0].toLowerCase()) {
    return 'properNouns'
  }

  return 'singularNouns'
}

// Nearby grammatical fallbacks (only grammatically compatible categories)
const COMPATIBLE_FALLBACKS = {
  beVerbsPresent: ['modalVerbs'],
  beVerbsPast: ['verbsPast'],
  verbsBase: ['modalVerbs'],
  verbs3rdSing: ['verbsPast'],
  verbsPast: ['verbs3rdSing'],
  singularNouns: ['adjectives'],
  pluralNouns: ['adjectives'],
  adjectives: ['singularNouns'],
  coordinatingConj: ['subordinatingConj'],
  subordinatingConj: ['coordinatingConj'],
  negationAdverbs: ['generalAdverbs'],
  generalAdverbs: ['negationAdverbs']
}

// Generate 5-7 grammatically plausible word options for a given word slot
export function generateWordOptions(correctWord, allVerseWords, wordIndex) {
  const prevWord = wordIndex > 0 ? allVerseWords[wordIndex - 1] : ''
  const category = classifyWord(correctWord, prevWord)
  const correctClean = cleanString(correctWord)

  const options = new Set()
  const seenClean = new Set()
  options.add(correctWord)
  seenClean.add(correctClean)

  const tryAddOption = (rawCandidate) => {
    const formatted = formatOptionLikeTarget(rawCandidate, correctWord, category)
    const candClean = cleanString(formatted)
    if (!candClean || seenClean.has(candClean)) return false
    options.add(formatted)
    seenClean.add(candClean)
    return true
  }

  // 1. Pull up to 2 distractors from other words in the verse that match the EXACT same category
  const verseIndices = allVerseWords
    .map((_, i) => i)
    .filter(i => i !== wordIndex)
    .sort(() => Math.random() - 0.5)

  let verseAdded = 0
  for (const idx of verseIndices) {
    if (verseAdded >= 2 || options.size >= 3) break
    const candPrev = idx > 0 ? allVerseWords[idx - 1] : ''
    if (classifyWord(allVerseWords[idx], candPrev) === category) {
      if (tryAddOption(allVerseWords[idx])) {
        verseAdded++
      }
    }
  }

  // 2. Fill remaining slots up to 6 from the matching grammatical category in DISTRACTOR_BANK
  const bankWords = DISTRACTOR_BANK[category] || DISTRACTOR_BANK.singularNouns
  const shuffledBank = [...bankWords].sort(() => Math.random() - 0.5)
  for (const bankWord of shuffledBank) {
    if (options.size >= 6) break
    tryAddOption(bankWord)
  }

  // 3. If a small closed class (e.g. negationAdverbs) has fewer than 5 items, use compatible fallbacks
  if (options.size < 5) {
    const fallbacks = COMPATIBLE_FALLBACKS[category] || []
    for (const fbCat of fallbacks) {
      const fbWords = [...(DISTRACTOR_BANK[fbCat] || [])].sort(() => Math.random() - 0.5)
      for (const w of fbWords) {
        if (options.size >= 6) break
        tryAddOption(w)
      }
    }
  }

  return [...options].sort(() => Math.random() - 0.5)
}

export function useScriptureMemory() {
  const inputMode = ref('translation') // 'translation' | 'custom'
  const referenceInput = ref('John 3:16')
  const selectedTranslation = ref('niv2011')
  const customText = ref('')
  const isLoading = ref(false)
  const errorMessage = ref('')
  const hasLoadedVerse = ref(false)

  const currentVerse = ref('')
  const currentRef = ref('')
  const currentTab = ref('vanish')

  const selectedTranslationLabel = computed(() => {
    const found = TRANSLATIONS.find(t => t.id === selectedTranslation.value)
    return found ? found.label : selectedTranslation.value
  })

  const selectedTranslationAbbr = computed(() => {
    const found = TRANSLATIONS.find(t => t.id === selectedTranslation.value)
    return found ? (found.abbr || found.name) : selectedTranslation.value
  })

  // ==================== FETCH VERSE ====================
  const fetchVerse = async () => {
    errorMessage.value = ''
    const refQuery = referenceInput.value.trim()

    if (!refQuery) {
      errorMessage.value = inputMode.value === 'custom'
        ? 'Please enter a reference or passage title.'
        : 'Please enter a Bible reference.'
      return false
    }

    isLoading.value = true

    if (inputMode.value === 'custom') {
      const rawCustom = customText.value.trim()
      if (!rawCustom) {
        errorMessage.value = 'Please paste your scripture text.'
        isLoading.value = false
        return false
      }
      currentVerse.value = rawCustom.replace(/\s+/g, ' ')
      currentRef.value = refQuery
      hasLoadedVerse.value = true
      isLoading.value = false
      initializeDashboard()
      return true
    }

    try {
      const parsed = parseBibleReference(refQuery)
      if (!parsed) {
        throw new Error(`Could not parse "${refQuery}". Please enter a reference like "John 3:16" or "Romans 8:28-30".`)
      }

      // 1. NIV (2011) and NIV (1984) via local clean JSON
      if (selectedTranslation.value === 'niv2011' || selectedTranslation.value === 'niv1984') {
        const nivFolder = selectedTranslation.value === 'niv2011' ? 'niv2011' : 'niv1984'
        const cacheKey = `${nivFolder}_${parsed.id}`
        let bookJson = nivCache[cacheKey]

        if (!bookJson) {
          const baseUrl = import.meta.env.BASE_URL || '/'
          const cleanBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`
          const localUrl = `${cleanBase}data/translations/${nivFolder}/${parsed.id}.json`
          const res = await fetch(localUrl)
          if (!res.ok) {
            throw new Error(`Failed to load ${selectedTranslation.value.toUpperCase()} data for ${parsed.name}.`)
          }
          bookJson = await res.json()
          nivCache[cacheKey] = bookJson
        }

        const chapterData = bookJson[String(parsed.chapter)]
        if (!chapterData) {
          throw new Error(`Chapter ${parsed.chapter} not found in ${parsed.name}.`)
        }

        const textParts = []
        if (parsed.isFullChapter) {
          const verseNumbers = Object.keys(chapterData).sort((a, b) => parseInt(a, 10) - parseInt(b, 10))
          for (const vNum of verseNumbers) {
            if (chapterData[vNum]) {
              textParts.push(chapterData[vNum])
            }
          }
        } else {
          for (let v = parsed.startVerse; v <= parsed.endVerse; v++) {
            const vText = chapterData[String(v)]
            if (vText) {
              textParts.push(vText)
            } else {
              throw new Error(`Verse ${parsed.name} ${parsed.chapter}:${v} not found in ${selectedTranslation.value === 'niv2011' ? 'NIV' : 'NIV (1984)'}.`)
            }
          }
        }

        if (textParts.length === 0) {
          throw new Error(`No verses found for ${parsed.refDisplay}.`)
        }

        currentVerse.value = textParts.join(' ').trim().replace(/\s+/g, ' ')
        currentRef.value = parsed.refDisplay
        hasLoadedVerse.value = true
        initializeDashboard()
        return true
      }

      const bollsTrans = BOLLS_TRANSLATION_MAP[selectedTranslation.value]
      if (bollsTrans) {
        const bollsResp = await fetch(`https://bolls.life/get-chapter/${bollsTrans}/${parsed.num}/${parsed.chapter}/`)
        if (!bollsResp.ok) {
          throw new Error(`Could not fetch chapter from scripture service (status ${bollsResp.status}).`)
        }
        const bollsData = await bollsResp.json()
        if (!Array.isArray(bollsData)) {
          throw new Error('Invalid response format from scripture service.')
        }

        let verses = bollsData
        if (!parsed.isFullChapter) {
          verses = bollsData.filter(v => v.verse >= parsed.startVerse && v.verse <= parsed.endVerse)
        }
        if (verses.length === 0) {
          throw new Error(parsed.isFullChapter
            ? `No verses found for ${parsed.name} chapter ${parsed.chapter}.`
            : `Verse range ${parsed.chapter}:${parsed.startVerse}-${parsed.endVerse} not found in ${parsed.name}.`
          )
        }

        const cleanedParts = verses.map(v => cleanBollsVerseText(v.text))
        currentVerse.value = cleanedParts.join(' ').trim().replace(/\s+/g, ' ')
        currentRef.value = parsed.refDisplay
        hasLoadedVerse.value = true
        initializeDashboard()
        return true
      }

      // 3. Fallback for any other translation (e.g. BBE)
      const response = await fetch(`https://bible-api.com/${encodeURIComponent(refQuery)}?translation=${selectedTranslation.value}`)
      if (!response.ok) {
        throw new Error(`Scripture service returned status ${response.status}.`)
      }
      const data = await response.json()
      if (data.error) throw new Error(data.error)
      if (data.verses && data.verses.length > 0) {
        data.text = data.verses.map(v => v.text.trim()).join(' ')
      }
      currentVerse.value = data.text.trim().replace(/\s+/g, ' ')
      currentRef.value = data.reference || parsed.refDisplay
      hasLoadedVerse.value = true
      initializeDashboard()
      return true
    } catch (err) {
      console.error('fetchVerse error:', err)
      errorMessage.value = err.message || "Could not fetch that verse automatically. Ensure the reference is valid, or use 'Paste Custom Text' for other versions."
      return false
    } finally {
      isLoading.value = false
    }
  }

  const initializeDashboard = () => {
    initVanish(0)
    initFill(0.25)
    initWordChoice()
    initFirstLetter()
    initType()
    initTypeFirst()
  }

  // ==================== 1. VANISH MODE ====================
  const vanishPercent = ref(0)
  const vanishWords = ref([])

  const initVanish = (percent) => {
    vanishPercent.value = percent
    const rawWords = currentVerse.value ? splitScriptureWords(currentVerse.value) : []
    const totalWords = rawWords.length
    const numHide = Math.floor(totalWords * percent)

    const hideIndices = new Set()
    while (hideIndices.size < numHide && hideIndices.size < totalWords) {
      hideIndices.add(Math.floor(Math.random() * totalWords))
    }

    vanishWords.value = rawWords.map((word, i) => {
      const isHidden = hideIndices.has(i)
      return {
        word,
        blanked: word.replace(/[a-zA-Z0-9]/g, '_'),
        revealed: !isHidden
      }
    })
  }

  // ==================== 2. FILL MODE ====================
  const fillPercent = ref(0.25)
  const fillWords = ref([])
  const fillFeedback = ref('')
  const fillIsSuccess = ref(false)

  const initFill = (percent) => {
    fillPercent.value = percent
    fillFeedback.value = ''
    fillIsSuccess.value = false

    const rawWords = currentVerse.value ? splitScriptureWords(currentVerse.value) : []
    const totalWords = rawWords.length
    const numHide = Math.floor(totalWords * percent)

    const hideIndices = new Set()
    while (hideIndices.size < numHide && hideIndices.size < totalWords) {
      hideIndices.add(Math.floor(Math.random() * totalWords))
    }

    fillWords.value = rawWords.map((word, i) => {
      const isBlank = hideIndices.has(i)
      if (isBlank) {
        const match = word.match(/^([^a-zA-Z0-9]*)([a-zA-Z0-9]+.*[a-zA-Z0-9]+|[a-zA-Z0-9]+)([^a-zA-Z0-9]*)$/)
        let prefix = ''
        let coreWord = word
        let suffix = ''

        if (match) {
          prefix = match[1]
          coreWord = match[2]
          suffix = match[3]
        }

        return {
          isBlank: true,
          word,
          prefix,
          suffix,
          coreWord,
          targetClean: cleanString(coreWord),
          width: Math.max(3, coreWord.length) + 1,
          userVal: '',
          statusClass: ''
        }
      }
      return {
        isBlank: false,
        word
      }
    })
  }

  const checkFill = () => {
    let allCorrect = true

    fillWords.value.forEach((item) => {
      if (item.isBlank) {
        const userValClean = cleanString(item.userVal || '')
        if (userValClean === item.targetClean) {
          item.statusClass = 'fill-correct'
        } else {
          item.statusClass = 'fill-incorrect shake'
          allCorrect = false
          setTimeout(() => {
            if (item.statusClass.includes('shake')) {
              item.statusClass = 'fill-incorrect'
            }
          }, 400)
        }
      }
    })

    if (allCorrect) {
      fillFeedback.value = 'Perfect! You got all the blanks right.'
      fillIsSuccess.value = true
    } else {
      fillFeedback.value = 'Some words need fixing. Check the red boxes and try again!'
      fillIsSuccess.value = false
    }
  }

  // ==================== 3. WORD CHOICE MODE ====================
  const wordChoiceSlots = ref([])
  const wordChoiceCurrentIndex = ref(0)

  const wordChoiceCompleted = computed(() => {
    if (wordChoiceSlots.value.length === 0) return false
    return wordChoiceSlots.value.every(s => s.status === 'correct')
  })

  const initWordChoice = () => {
    const words = currentVerse.value ? splitScriptureWords(currentVerse.value) : []
    wordChoiceCurrentIndex.value = 0
    wordChoiceSlots.value = words.map((word, idx) => {
      const options = generateWordOptions(word, words, idx)
      return {
        word,
        options,
        status: 'pending', // 'pending' | 'correct' | 'error'
        errorOption: ''
      }
    })
  }

  const guessWordChoice = (slotIndex, option) => {
    const slot = wordChoiceSlots.value[slotIndex]
    if (!slot || slot.status === 'correct') return

    const optClean = cleanString(option)
    const targetClean = cleanString(slot.word)

    if (optClean === targetClean) {
      slot.status = 'correct'
      slot.errorOption = ''
      // Auto-advance to next pending slot
      const nextPending = wordChoiceSlots.value.findIndex((s, i) => i > slotIndex && s.status === 'pending')
      if (nextPending !== -1) {
        wordChoiceCurrentIndex.value = nextPending
      }
    } else {
      slot.status = 'error'
      slot.errorOption = option
      setTimeout(() => {
        if (slot.status === 'error') {
          slot.status = 'pending'
          slot.errorOption = ''
        }
      }, 600)
    }
  }

  const setWordChoiceIndex = (idx) => {
    if (idx >= 0 && idx < wordChoiceSlots.value.length && wordChoiceSlots.value[idx].status !== 'correct') {
      wordChoiceCurrentIndex.value = idx
    }
  }

  // ==================== 4. FIRST LETTER MODE ====================
  const firstLetterWords = ref([])

  const initFirstLetter = () => {
    const rawWords = currentVerse.value ? splitScriptureWords(currentVerse.value) : []
    firstLetterWords.value = rawWords.map((word) => {
      let firstFound = false
      let masked = ''
      for (const char of word) {
        if (/[a-zA-Z0-9]/.test(char)) {
          if (!firstFound) {
            masked += char
            firstFound = true
          } else {
            masked += '_'
          }
        } else {
          masked += char
        }
      }
      return {
        original: word,
        masked,
        revealed: false
      }
    })
  }

  const toggleFirstLetterReveal = (idx) => {
    if (firstLetterWords.value[idx]) {
      firstLetterWords.value[idx].revealed = !firstLetterWords.value[idx].revealed
    }
  }

  // ==================== 5. TYPE FULL MODE ====================
  const typeMode = ref('show')
  const typedChars = ref([])
  const typeBoxRef = ref(null)
  const typeInputRef = ref(null)
  const typeBoxFocused = ref(false)

  let lastTypeProcessTime = 0
  let lastTypeProcessChar = ''

  const initType = () => {
    typeMode.value = 'show'
    typedChars.value = []
  }

  const toggleTypeMode = () => {
    typeMode.value = typeMode.value === 'show' ? 'hide' : 'show'
  }

  const verseAlphaMap = computed(() => {
    const verse = currentVerse.value || ''
    const positions = []
    for (let i = 0; i < verse.length; i++) {
      if (/[a-zA-Z0-9]/.test(verse[i])) {
        positions.push({ verseIndex: i, char: verse[i].toLowerCase() })
      }
    }
    return positions
  })

  const typeDisplayCharacters = computed(() => {
    if (!currentVerse.value) return []

    const verse = currentVerse.value
    const typed = typedChars.value
    const alphaMap = verseAlphaMap.value

    let activeIndex = verse.length
    if (typed.length < alphaMap.length) {
      activeIndex = alphaMap[typed.length].verseIndex
    }

    const result = []
    let typedIdx = 0

    for (let i = 0; i < verse.length; i++) {
      const char = verse[i]
      const isAlphanum = /[a-zA-Z0-9]/.test(char)
      let cssClass = ''

      if (isAlphanum) {
        if (typedIdx < typed.length) {
          const expectedChar = char.toLowerCase()
          const userChar = typed[typedIdx]
          cssClass = userChar === expectedChar ? 'type-char-correct' : 'type-char-error'
          typedIdx++
        } else {
          cssClass = typeMode.value === 'show' ? 'type-char-future' : 'hidden'
        }
      } else {
        if (i <= activeIndex) {
          cssClass = 'type-char-punct'
        } else {
          cssClass = typeMode.value === 'show' ? 'type-char-future' : 'hidden'
        }
      }

      result.push({ char, cssClass })
    }

    return result
  })

  const typeCompleted = computed(() => {
    if (!currentVerse.value) return false
    const alphaMap = verseAlphaMap.value
    if (typedChars.value.length === alphaMap.length && alphaMap.length > 0) {
      return !typeDisplayCharacters.value.some((c) => c.cssClass === 'type-char-error')
    }
    return false
  })

  const checkTypeComplete = () => {
    nextTick(() => {
      if (typeCompleted.value) {
        typeInputRef.value?.blur()
        typeBoxFocused.value = false
      }
    })
  }

  const processTypeChar = (char) => {
    if (!char) return
    char = char.toLowerCase()
    if (!/[a-zA-Z0-9]/.test(char)) return

    const now = Date.now()
    if (now - lastTypeProcessTime < 40 && lastTypeProcessChar === char) {
      return
    }
    lastTypeProcessTime = now
    lastTypeProcessChar = char

    const alphaMap = verseAlphaMap.value
    const currentLen = typedChars.value.length

    if (currentLen > 0 && currentLen <= alphaMap.length) {
      const lastIdx = currentLen - 1
      const lastExpected = alphaMap[lastIdx].char
      const lastTyped = typedChars.value[lastIdx]
      if (lastTyped !== lastExpected) {
        typedChars.value[lastIdx] = char
        checkTypeComplete()
        return
      }
    }

    if (currentLen >= alphaMap.length) return

    typedChars.value.push(char)
    checkTypeComplete()
  }

  const processTypeBackspace = () => {
    const now = Date.now()
    if (now - lastTypeProcessTime < 40 && lastTypeProcessChar === 'Backspace') {
      return
    }
    lastTypeProcessTime = now
    lastTypeProcessChar = 'Backspace'

    if (typedChars.value.length > 0) {
      typedChars.value.pop()
    }
  }

  const handleTypeKeydown = (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return
    const key = event.key
    if (key === 'Backspace') {
      event.preventDefault()
      processTypeBackspace()
      return
    }
    if (key.length !== 1) return
    if (!/[a-zA-Z0-9]/.test(key)) return

    event.preventDefault()
    processTypeChar(key)
  }

  const handleTypeInput = (event) => {
    const inputType = event.inputType
    if (inputType === 'deleteContentBackward') {
      processTypeBackspace()
    } else if (event.data) {
      for (const char of event.data) {
        processTypeChar(char)
      }
    } else if (event.target && event.target.value) {
      for (const char of event.target.value) {
        processTypeChar(char)
      }
    }
    if (event.target) {
      event.target.value = ''
    }
  }

  // ==================== 6. TYPE FIRST LETTERS MODE ====================
  const typeFirstBoxRef = ref(null)
  const typeFirstInputRef = ref(null)
  const typeFirstBoxFocused = ref(false)
  const typeFirstCurrentIndex = ref(0)
  const typeFirstWordStates = ref([])

  let lastTypeFirstProcessTime = 0
  let lastTypeFirstProcessChar = ''

  const getFirstAlpha = (word) => {
    for (const char of word) {
      if (/[a-zA-Z0-9]/.test(char)) return char.toLowerCase()
    }
    return ''
  }

  const initTypeFirst = () => {
    typeFirstCurrentIndex.value = 0
    const rawWords = currentVerse.value ? splitScriptureWords(currentVerse.value) : []
    typeFirstWordStates.value = rawWords.map((word) => ({
      word,
      status: 'pending',
      errorChar: ''
    }))
  }

  const typeFirstCompleted = computed(() => {
    if (typeFirstWordStates.value.length === 0) return false
    return typeFirstWordStates.value.every((w) => w.status === 'correct' || w.status === 'revealed')
  })

  const checkTypeFirstComplete = () => {
    nextTick(() => {
      if (typeFirstCompleted.value) {
        typeFirstInputRef.value?.blur()
        typeFirstBoxFocused.value = false
      }
    })
  }

  const processTypeFirstChar = (char) => {
    if (!char) return
    char = char.toLowerCase()
    if (!/[a-zA-Z0-9]/.test(char)) return
    if (typeFirstCompleted.value) return

    const now = Date.now()
    if (now - lastTypeFirstProcessTime < 40 && lastTypeFirstProcessChar === char) {
      return
    }
    lastTypeFirstProcessTime = now
    lastTypeFirstProcessChar = char

    const idx = typeFirstCurrentIndex.value
    if (idx >= typeFirstWordStates.value.length) return

    const wordObj = typeFirstWordStates.value[idx]
    const expectedChar = getFirstAlpha(wordObj.word)

    if (char === expectedChar) {
      wordObj.status = 'correct'
      typeFirstCurrentIndex.value++
      checkTypeFirstComplete()
    } else {
      wordObj.status = 'error'
      wordObj.errorChar = char
      setTimeout(() => {
        if (wordObj.status === 'error') {
          wordObj.status = 'pending'
          wordObj.errorChar = ''
        }
      }, 400)
    }
  }

  const handleTypeFirstKeydown = (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return
    if (event.key.length !== 1) return
    if (!/[a-zA-Z0-9]/.test(event.key)) return

    event.preventDefault()
    processTypeFirstChar(event.key)
  }

  const handleTypeFirstInput = (event) => {
    if (event.data) {
      for (const char of event.data) {
        processTypeFirstChar(char)
      }
    } else if (event.target && event.target.value) {
      for (const char of event.target.value) {
        processTypeFirstChar(char)
      }
    }
    if (event.target) {
      event.target.value = ''
    }
  }

  const revealCurrentWord = () => {
    if (typeFirstCompleted.value) return
    const idx = typeFirstCurrentIndex.value
    if (idx >= typeFirstWordStates.value.length) return

    typeFirstWordStates.value[idx].status = 'revealed'
    typeFirstCurrentIndex.value++
    checkTypeFirstComplete()
  }

  return {
    // Selection state
    inputMode,
    referenceInput,
    selectedTranslation,
    selectedTranslationLabel,
    selectedTranslationAbbr,
    customText,
    isLoading,
    errorMessage,
    hasLoadedVerse,
    currentVerse,
    currentRef,
    currentTab,

    // Methods
    fetchVerse,
    initializeDashboard,

    // Mode 1: Vanish
    vanishPercent,
    vanishWords,
    initVanish,

    // Mode 2: Fill
    fillPercent,
    fillWords,
    fillFeedback,
    fillIsSuccess,
    initFill,
    checkFill,

    // Mode 3: Word Choice
    wordChoiceSlots,
    wordChoiceCurrentIndex,
    wordChoiceCompleted,
    initWordChoice,
    guessWordChoice,
    setWordChoiceIndex,

    // Mode 4: First Letter
    firstLetterWords,
    initFirstLetter,
    toggleFirstLetterReveal,

    // Mode 5: Type Full
    typeMode,
    typedChars,
    typeBoxRef,
    typeInputRef,
    typeBoxFocused,
    typeDisplayCharacters,
    typeCompleted,
    initType,
    toggleTypeMode,
    handleTypeKeydown,
    handleTypeInput,

    // Mode 6: Type First Letters
    typeFirstBoxRef,
    typeFirstInputRef,
    typeFirstBoxFocused,
    typeFirstCurrentIndex,
    typeFirstWordStates,
    typeFirstCompleted,
    initTypeFirst,
    handleTypeFirstKeydown,
    handleTypeFirstInput,
    revealCurrentWord
  }
}
