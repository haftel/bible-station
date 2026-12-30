<template>
  <div class="mem-drawer-backdrop" @click.self="$emit('close')">
    <aside class="mem-drawer" role="dialog" aria-modal="true" aria-label="Saved Memory Verses">
      <div class="mem-drawer-header">
        <div>
          <h2 class="mem-drawer-title">Saved Memory Verses</h2>
          <span class="mem-drawer-sub">{{ verses.length }} {{ verses.length === 1 ? 'verse' : 'verses' }} saved</span>
        </div>
        <button type="button" class="mem-icon-btn" @click="$emit('close')" aria-label="Close">✕</button>
      </div>

      <div class="mem-filter-bar" role="tablist" aria-label="Filter saved verses by status">
        <button
          v-for="filter in filters"
          :key="filter.id"
          type="button"
          class="mem-filter-pill"
          :class="{ 'is-active': activeFilter === filter.id }"
          @click="activeFilter = filter.id"
        >
          <span>{{ filter.label }}</span>
          <span class="mem-filter-count">{{ counts[filter.id] ?? 0 }}</span>
        </button>
      </div>

      <div class="mem-drawer-body">
        <div v-if="filteredVerses.length === 0" class="mem-empty-state">
          <p v-if="verses.length === 0">No saved verses yet.</p>
          <p v-else>No verses in "{{ activeFilterLabel }}".</p>
          <p class="mem-muted">
            Load any verse or custom passage and tap <strong>Save Verse</strong> to track your memorization progress across devices.
          </p>
        </div>

        <div v-else class="mem-verse-list">
          <article v-for="verse in filteredVerses" :key="verse.id" class="mem-verse-item">
            <div class="mem-verse-top">
              <div class="mem-verse-title-group">
                <strong class="mem-verse-ref">{{ verse.reference }}</strong>
                <span class="mem-verse-trans">
                  {{ verse.inputMode === 'custom' ? 'CUSTOM' : (verse.translationId || 'niv2011').toUpperCase() }}
                </span>
              </div>
              <select
                :value="normalizeStatus(verse.status)"
                class="mem-status-select"
                :class="`status-${normalizeStatus(verse.status)}`"
                aria-label="Memorization status"
                @change="$emit('update-status', verse.id, $event.target.value)"
              >
                <option value="learning">Learning</option>
                <option value="maintaining">Maintaining</option>
                <option value="mastered">Mastered</option>
              </select>
            </div>

            <p class="mem-verse-text">“{{ verse.text }}”</p>

            <div class="mem-verse-meta">
              <span>{{ verse.reviewCount || 0 }} {{ (verse.reviewCount || 0) === 1 ? 'review' : 'reviews' }}</span>
              <span v-if="verse.modesCompleted && verse.modesCompleted.length">
                • {{ verse.modesCompleted.length }} {{ verse.modesCompleted.length === 1 ? 'mode' : 'modes' }} completed
              </span>
              <span v-if="verse.lastReviewedAt">
                • Last: {{ formatDate(verse.lastReviewedAt) }}
              </span>
            </div>

            <div class="mem-verse-actions">
              <button type="button" class="mem-primary-link" @click="$emit('practice', verse)">
                Practice →
              </button>
              <button type="button" class="mem-secondary-link" @click="$emit('mark-reviewed', verse.id)">
                Mark Reviewed
              </button>
              <button type="button" class="mem-remove-btn" @click="$emit('remove', verse.id)">
                Remove
              </button>
            </div>
          </article>
        </div>
      </div>
    </aside>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { normalizeStatus } from '@/utils/srs'

const props = defineProps({
  verses: { type: Array, default: () => [] },
  counts: {
    type: Object,
    default: () => ({ all: 0, learning: 0, maintaining: 0, mastered: 0 })
  }
})

defineEmits(['close', 'practice', 'update-status', 'mark-reviewed', 'remove'])

const activeFilter = ref('all')

const filters = [
  { id: 'all', label: 'All' },
  { id: 'learning', label: 'Learning' },
  { id: 'maintaining', label: 'Maintaining' },
  { id: 'mastered', label: 'Mastered' }
]

const activeFilterLabel = computed(() => {
  return filters.find(f => f.id === activeFilter.value)?.label || 'All'
})

const filteredVerses = computed(() => {
  if (activeFilter.value === 'all') return props.verses
  return props.verses.filter(v => normalizeStatus(v.status) === activeFilter.value)
})

const formatDate = (iso) => {
  if (!iso) return ''
  try {
    const d = new Date(iso)
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
  } catch {
    return ''
  }
}
</script>

<style scoped>
.mem-drawer-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.45);
  backdrop-filter: blur(3px);
  display: flex;
  justify-content: flex-end;
  z-index: 1000;
}

.mem-drawer {
  width: 100%;
  max-width: 440px;
  background: var(--bg-color);
  height: 100%;
  display: flex;
  flex-direction: column;
  box-shadow: var(--shadow-xl);
  border-left: 1px solid var(--border-color);
}

.mem-drawer-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 1.2rem 1.4rem;
  background: var(--card-bg);
  border-bottom: 1px solid var(--border-color);
}

.mem-drawer-title {
  margin: 0;
  font-size: 1.2rem;
  font-family: var(--heading-font);
  color: var(--text-main);
}

.mem-drawer-sub {
  font-size: 0.82rem;
  color: var(--text-light);
}

.mem-icon-btn {
  width: 34px;
  height: 34px;
  border-radius: var(--radius-full);
  border: 1px solid var(--border-color);
  background: transparent;
  cursor: pointer;
  color: var(--text-light);
}

.mem-filter-bar {
  display: flex;
  gap: 0.4rem;
  padding: 0.75rem 1.15rem;
  background: var(--card-bg);
  border-bottom: 1px solid var(--border-color);
  overflow-x: auto;
}

.mem-filter-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.32rem 0.7rem;
  border-radius: var(--radius-full);
  border: 1px solid var(--border-color);
  background: var(--bg-color);
  color: var(--text-light);
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
}

.mem-filter-pill.is-active {
  background: var(--action-fill);
  border-color: var(--accent-color);
  color: #fff;
}

.mem-filter-count {
  font-size: 0.75rem;
  opacity: 0.85;
}

.mem-drawer-body {
  flex: 1;
  overflow-y: auto;
  padding: 1.15rem;
}

.mem-empty-state {
  text-align: center;
  padding: 3rem 1rem;
  color: var(--text-main);
}

.mem-muted {
  color: var(--text-light);
  font-size: 0.9rem;
  line-height: 1.5;
}

.mem-verse-list {
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
}

.mem-verse-item {
  background: var(--card-bg);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  padding: 1rem 1.1rem;
}

.mem-verse-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.5rem;
  margin-bottom: 0.55rem;
}

.mem-verse-title-group {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  min-width: 0;
}

.mem-verse-ref {
  color: var(--accent-color);
  font-size: 0.95rem;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.mem-verse-trans {
  font-size: 0.72rem;
  font-weight: 700;
  color: var(--text-light);
  background: var(--bg-subtle);
  padding: 0.15rem 0.45rem;
  border-radius: var(--radius-sm);
}

.mem-status-select {
  font-size: 0.75rem;
  font-weight: 600;
  padding: 0.2rem 0.5rem;
  border-radius: var(--radius-full);
  border: 1px solid var(--border-color);
  background: var(--bg-color);
  color: var(--text-main);
  cursor: pointer;
}

.mem-status-select.status-mastered {
  background: var(--success-bg);
  border-color: #a8dab5;
  color: var(--success-color);
}

.mem-status-select.status-maintaining,
.mem-status-select.status-reviewing {
  background: var(--bg-subtle);
  border-color: var(--border-color);
  color: var(--accent-color);
}

.mem-verse-text {
  font-family: Georgia, serif;
  font-size: 0.94rem;
  line-height: 1.55;
  color: var(--text-main);
  margin: 0 0 0.65rem;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.mem-verse-meta {
  font-size: 0.78rem;
  color: var(--text-light);
  margin-bottom: 0.75rem;
}

.mem-verse-actions {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.6rem;
  border-top: 1px solid var(--border-color);
  padding-top: 0.65rem;
}

.mem-primary-link {
  background: transparent;
  border: none;
  color: var(--accent-color);
  font-weight: 700;
  font-size: 0.85rem;
  cursor: pointer;
  padding: 0;
}

.mem-secondary-link {
  background: var(--bg-color);
  border: 1px solid var(--border-color);
  color: var(--text-main);
  font-weight: 600;
  font-size: 0.78rem;
  padding: 0.28rem 0.6rem;
  border-radius: var(--radius-sm);
  cursor: pointer;
}

.mem-remove-btn {
  background: transparent;
  border: none;
  color: var(--text-light);
  font-size: 0.82rem;
  cursor: pointer;
  padding: 0;
  margin-left: auto;
}

.mem-remove-btn:hover {
  color: var(--error-color);
}
</style>
