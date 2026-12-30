<template>
  <div class="xref-backdrop" @click.self="$emit('close')">
    <div class="xref-modal" role="dialog" aria-modal="true" :aria-label="`Cross-references for ${sourceRef}`">
      <header class="xref-header">
        <div>
          <span class="xref-eyebrow">Cross-References</span>
          <h2 class="xref-title">{{ sourceRef }}</h2>
        </div>
        <button type="button" class="xref-close" @click="$emit('close')" aria-label="Close">✕</button>
      </header>

      <div class="xref-body">
        <p v-if="isLoading" class="xref-state">Loading cross-references…</p>
        <p v-else-if="items.length === 0" class="xref-state">
          No cross-references found for {{ sourceRef }}.
        </p>

        <article v-for="item in items" :key="item.raw" class="xref-card">
          <div class="xref-card-top">
            <strong class="xref-ref">{{ item.display }}</strong>
            <button
              type="button"
              class="xref-open-btn"
              @click="$emit('open-passage', { book: item.book, chapter: item.chapter, verse: item.startVerse })"
            >
              Open →
            </button>
          </div>
          <p v-if="item.loading" class="xref-preview muted">Loading preview…</p>
          <p v-else-if="item.text" class="xref-preview">“{{ item.text }}”</p>
        </article>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { ALL_BOOKS, fetchChapterVerses } from '@/utils/bibleApi'

const props = defineProps({
  book: { type: Object, required: true },
  chapter: { type: Number, required: true },
  verse: { type: Number, required: true },
  translationId: { type: String, default: 'niv2011' }
})

defineEmits(['close', 'open-passage'])

const xrefCache = {}
const bookById = new Map(ALL_BOOKS.map((b) => [b.id, b]))

const isLoading = ref(false)
const items = ref([])

const sourceRef = computed(() => `${props.book.name} ${props.chapter}:${props.verse}`)

const parseTarget = (raw) => {
  const parts = String(raw || '').split(':')
  if (parts.length < 3) return null
  const book = bookById.get(parts[0])
  if (!book) return null
  const chapter = parseInt(parts[1], 10)
  const vParts = parts[2].split('-')
  const startVerse = parseInt(vParts[0], 10)
  const endVerse = vParts[1] ? parseInt(vParts[1], 10) : startVerse
  if (Number.isNaN(chapter) || Number.isNaN(startVerse)) return null
  const display = startVerse === endVerse
    ? `${book.name} ${chapter}:${startVerse}`
    : `${book.name} ${chapter}:${startVerse}-${endVerse}`
  return { raw, book, chapter, startVerse, endVerse, display, text: '', loading: true }
}

const loadCrossRefs = async () => {
  isLoading.value = true
  items.value = []
  try {
    let bookData = xrefCache[props.book.id]
    if (!bookData) {
      const baseUrl = import.meta.env.BASE_URL || '/'
      const cleanBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`
      const res = await fetch(`${cleanBase}data/cross-refs/${props.book.id}.json`)
      bookData = res.ok ? await res.json() : {}
      xrefCache[props.book.id] = bookData
    }
    const rawRefs = bookData[`${props.chapter}:${props.verse}`] || []
    const parsed = rawRefs.map(parseTarget).filter(Boolean)
    items.value = parsed
    isLoading.value = false

    // Fetch live verse previews in parallel
    await Promise.all(
      parsed.map(async (entry) => {
        try {
          const chRes = await fetchChapterVerses(entry.book.id, entry.chapter, props.translationId)
          const snippet = chRes.verses
            .filter((v) => v.verse >= entry.startVerse && v.verse <= entry.endVerse)
            .map((v) => v.text)
            .join(' ')
          entry.text = snippet
        } catch {
          entry.text = ''
        } finally {
          entry.loading = false
        }
      })
    )
  } catch {
    isLoading.value = false
  }
}

onMounted(loadCrossRefs)
watch(() => [props.book.id, props.chapter, props.verse, props.translationId], loadCrossRefs)
</script>

<style scoped>
.xref-backdrop {
  position: fixed;
  inset: 0;
  z-index: 265;
  background: rgba(15, 23, 42, 0.55);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
}

.xref-modal {
  width: 100%;
  max-width: 600px;
  max-height: 88vh;
  background: var(--card-bg);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-xl);
  box-shadow: var(--shadow-xl);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.xref-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  padding: 1.2rem 1.4rem 0.9rem;
  border-bottom: 1px solid var(--border-color);
}

.xref-eyebrow {
  display: block;
  font-size: 0.72rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--accent-color);
}

.xref-title {
  margin: 0.1rem 0 0;
  font-family: var(--heading-font);
  font-size: 1.25rem;
  font-weight: 800;
  color: var(--text-main);
}

.xref-close {
  border: none;
  background: var(--bg-subtle);
  color: var(--text-light);
  width: 32px;
  height: 32px;
  border-radius: 50%;
  cursor: pointer;
}

.xref-body {
  padding: 1rem 1.4rem 1.4rem;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.xref-state {
  margin: 1rem 0;
  text-align: center;
  color: var(--text-light);
}

.xref-card {
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  background: var(--elevated);
  padding: 0.9rem 1.05rem;
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}

.xref-card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.xref-ref {
  font-family: var(--heading-font);
  font-size: 1rem;
  color: var(--text-main);
}

.xref-open-btn {
  border: none;
  background: var(--action-fill);
  color: #fff;
  border-radius: var(--radius-full);
  padding: 0.28rem 0.78rem;
  font-size: 0.78rem;
  font-weight: 700;
  cursor: pointer;
}

.xref-preview {
  margin: 0;
  font-family: var(--scripture-font);
  font-size: 0.96rem;
  line-height: 1.55;
  color: var(--text-main);
}

.xref-preview.muted {
  font-family: var(--body-font);
  color: var(--text-light);
  font-size: 0.85rem;
}
</style>
