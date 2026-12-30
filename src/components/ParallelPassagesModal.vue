<template>
  <div class="par-backdrop" @click.self="$emit('close')">
    <div class="par-modal" role="dialog" aria-modal="true" aria-label="Parallel Passages">
      <header class="par-header">
        <div>
          <span class="par-eyebrow">Parallel Accounts</span>
          <h2 class="par-title">{{ activeGroup?.title || 'Parallel Passages' }}</h2>
        </div>
        <button type="button" class="par-close" @click="$emit('close')" aria-label="Close">✕</button>
      </header>

      <div v-if="groups.length > 1" class="par-group-tabs">
        <button
          v-for="g in groups"
          :key="g.id"
          type="button"
          class="par-tab"
          :class="{ active: g.id === selectedGroupId }"
          @click="selectedGroupId = g.id"
        >
          {{ g.title }}
        </button>
      </div>

      <div class="par-grid" v-if="activeGroup">
        <article v-for="p in passageCards" :key="p.key" class="par-card" :class="{ current: p.isCurrent }">
          <div class="par-card-top">
            <div>
              <strong class="par-ref">{{ p.display }}</strong>
              <span v-if="p.isCurrent" class="par-current-badge">Current</span>
            </div>
            <button
              v-if="!p.isCurrent"
              type="button"
              class="par-open-btn"
              @click="$emit('open-passage', { book: p.book, chapter: p.chapter, verse: p.startVerse })"
            >
              Open →
            </button>
          </div>
          <p v-if="loadingMap[p.key]" class="par-loading">Loading passage…</p>
          <div v-else class="par-verses">
            <p v-for="v in loadedVerses[p.key] || []" :key="v.verse" class="par-verse-line">
              <sup class="par-vnum">{{ v.verse }}</sup> {{ v.text }}
            </p>
          </div>
        </article>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import { ALL_BOOKS, fetchChapterVerses } from '@/utils/bibleApi'

const props = defineProps({
  groups: { type: Array, required: true },
  currentBookId: { type: String, required: true },
  currentChapter: { type: Number, required: true },
  translationId: { type: String, default: 'niv2011' }
})

defineEmits(['close', 'open-passage'])

const bookById = new Map(ALL_BOOKS.map((b) => [b.id, b]))
const selectedGroupId = ref(props.groups[0]?.id || '')
const loadedVerses = ref({})
const loadingMap = ref({})

const activeGroup = computed(() =>
  props.groups.find((g) => g.id === selectedGroupId.value) || props.groups[0] || null
)

const passageCards = computed(() => {
  if (!activeGroup.value) return []
  return activeGroup.value.passages
    .map((p) => {
      const book = bookById.get(p.bookId)
      if (!book) return null
      const key = `${p.bookId}:${p.chapter}:${p.startVerse}-${p.endVerse}`
      const display = p.startVerse === p.endVerse
        ? `${book.name} ${p.chapter}:${p.startVerse}`
        : `${book.name} ${p.chapter}:${p.startVerse}–${p.endVerse}`
      return {
        ...p,
        book,
        key,
        display,
        isCurrent: p.bookId === props.currentBookId && p.chapter === props.currentChapter
      }
    })
    .filter(Boolean)
})

const loadActiveGroup = async () => {
  for (const card of passageCards.value) {
    if (loadedVerses.value[card.key] || loadingMap.value[card.key]) continue
    loadingMap.value = { ...loadingMap.value, [card.key]: true }
    try {
      const res = await fetchChapterVerses(card.bookId, card.chapter, props.translationId)
      loadedVerses.value = {
        ...loadedVerses.value,
        [card.key]: res.verses.filter((v) => v.verse >= card.startVerse && v.verse <= card.endVerse)
      }
    } catch {
      loadedVerses.value = { ...loadedVerses.value, [card.key]: [] }
    } finally {
      loadingMap.value = { ...loadingMap.value, [card.key]: false }
    }
  }
}

onMounted(loadActiveGroup)
watch(selectedGroupId, loadActiveGroup)
watch(() => props.translationId, () => {
  loadedVerses.value = {}
  loadActiveGroup()
})
</script>

<style scoped>
.par-backdrop {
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

.par-modal {
  width: 100%;
  max-width: 980px;
  max-height: 90vh;
  background: var(--card-bg);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-xl);
  box-shadow: var(--shadow-xl);
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.par-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  padding: 1.2rem 1.4rem 0.9rem;
  border-bottom: 1px solid var(--border-color);
}

.par-eyebrow {
  display: block;
  font-size: 0.72rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--accent-color);
}

.par-title {
  margin: 0.1rem 0 0;
  font-family: var(--heading-font);
  font-size: 1.3rem;
  font-weight: 800;
  color: var(--text-main);
}

.par-close {
  border: none;
  background: var(--bg-subtle);
  color: var(--text-light);
  width: 32px;
  height: 32px;
  border-radius: 50%;
  cursor: pointer;
}

.par-group-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
  padding: 0.75rem 1.4rem;
  border-bottom: 1px solid var(--border-color);
}

.par-tab {
  border: 1px solid var(--border-color);
  background: var(--bg-subtle);
  color: var(--text-light);
  border-radius: var(--radius-full);
  padding: 0.3rem 0.75rem;
  font-size: 0.8rem;
  font-weight: 700;
  cursor: pointer;
}

.par-tab.active {
  background: color-mix(in srgb, var(--accent-color) 16%, transparent);
  border-color: var(--accent-color);
  color: var(--accent-color);
}

.par-grid {
  padding: 1rem 1.4rem 1.4rem;
  overflow-y: auto;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 0.9rem;
}

.par-card {
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  background: var(--elevated);
  padding: 0.95rem 1.05rem;
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.par-card.current {
  border-color: var(--accent-color);
}

.par-card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.5rem;
}

.par-ref {
  font-family: var(--heading-font);
  font-size: 1rem;
  color: var(--text-main);
}

.par-current-badge {
  margin-left: 0.4rem;
  font-size: 0.7rem;
  font-weight: 700;
  padding: 0.12rem 0.45rem;
  border-radius: var(--radius-full);
  background: color-mix(in srgb, var(--accent-color) 14%, transparent);
  color: var(--accent-color);
}

.par-open-btn {
  border: none;
  background: var(--action-fill);
  color: #fff;
  border-radius: var(--radius-full);
  padding: 0.25rem 0.7rem;
  font-size: 0.76rem;
  font-weight: 700;
  cursor: pointer;
}

.par-loading {
  color: var(--text-light);
  font-size: 0.88rem;
}

.par-verses {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.par-verse-line {
  margin: 0;
  font-family: var(--scripture-font);
  font-size: 0.96rem;
  line-height: 1.55;
  color: var(--text-main);
}

.par-vnum {
  font-family: var(--body-font);
  font-size: 0.72rem;
  font-weight: 700;
  color: var(--accent-color);
  margin-right: 0.2rem;
}
</style>
