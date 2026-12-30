<template>
  <div class="note-backdrop" @click.self="$emit('close')">
    <div class="note-modal" role="dialog" aria-modal="true" :aria-label="title">
      <header class="note-header">
        <div>
          <span class="note-eyebrow">{{ isReflection ? 'Chapter Reflection' : 'Personal Note' }}</span>
          <h3 class="note-title">{{ title }}</h3>
        </div>
        <button type="button" class="note-close" @click="$emit('close')" aria-label="Close">✕</button>
      </header>

      <blockquote v-if="versePreview" class="note-verse-preview">
        “{{ versePreview }}”
      </blockquote>

      <div class="note-body">
        <label class="note-label" for="note-textarea">
          {{ isReflection ? 'What stood out to you in this chapter?' : 'Your note' }}
        </label>
        <textarea
          id="note-textarea"
          v-model="draftText"
          class="note-textarea"
          rows="5"
          :placeholder="isReflection ? 'Write your chapter reflection, prayer, or takeaway...' : 'Write your thoughts, cross-references, or study observations...'"
        ></textarea>

        <div class="note-tags-section">
          <span class="note-label">Tags</span>
          <div class="note-tag-list">
            <button
              v-for="tag in availableTagList"
              :key="tag"
              type="button"
              class="note-tag-chip"
              :class="{ active: selectedTags.includes(tag) }"
              @click="toggleTag(tag)"
            >
              #{{ tag }}
            </button>
          </div>
          <div class="note-add-tag-row">
            <input
              v-model="newTagInput"
              type="text"
              class="note-tag-input"
              placeholder="Add custom tag (e.g. grace, prayer)"
              @keydown.enter.prevent="addCustomTag"
            />
            <button type="button" class="note-tag-add-btn" @click="addCustomTag">Add</button>
          </div>
        </div>
      </div>

      <footer class="note-footer">
        <button
          v-if="hasExisting"
          type="button"
          class="note-delete-btn"
          @click="$emit('delete')"
        >
          Delete
        </button>
        <div class="note-footer-right">
          <button type="button" class="note-cancel-btn" @click="$emit('close')">Cancel</button>
          <button type="button" class="note-save-btn" @click="handleSave">
            Save {{ isReflection ? 'Reflection' : 'Note' }}
          </button>
        </div>
      </footer>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'

const props = defineProps({
  title: { type: String, required: true },
  versePreview: { type: String, default: '' },
  initialText: { type: String, default: '' },
  initialTags: { type: Array, default: () => [] },
  allTags: { type: Array, default: () => [] },
  isReflection: { type: Boolean, default: false }
})

const emit = defineEmits(['close', 'save', 'delete'])

const draftText = ref(props.initialText || '')
const selectedTags = ref([...(props.initialTags || [])])
const newTagInput = ref('')

const hasExisting = computed(() => Boolean((props.initialText || '').trim()))

const availableTagList = computed(() => {
  const set = new Set([...(props.allTags || []), ...selectedTags.value])
  return Array.from(set).sort((a, b) => a.localeCompare(b))
})

const toggleTag = (tag) => {
  if (selectedTags.value.includes(tag)) {
    selectedTags.value = selectedTags.value.filter((t) => t !== tag)
  } else {
    selectedTags.value = [...selectedTags.value, tag]
  }
}

const addCustomTag = () => {
  const clean = newTagInput.value.trim().replace(/^#/, '')
  if (!clean) return
  if (!selectedTags.value.includes(clean)) {
    selectedTags.value = [...selectedTags.value, clean]
  }
  newTagInput.value = ''
}

const handleSave = () => {
  emit('save', {
    text: draftText.value,
    tags: selectedTags.value
  })
}
</script>

<style scoped>
.note-backdrop {
  position: fixed;
  inset: 0;
  z-index: 260;
  background: rgba(15, 23, 42, 0.55);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
}

.note-modal {
  width: 100%;
  max-width: 560px;
  max-height: 90vh;
  overflow-y: auto;
  background: var(--card-bg);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-xl);
  box-shadow: var(--shadow-xl);
  padding: 1.35rem 1.5rem;
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.note-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
}

.note-eyebrow {
  display: block;
  font-size: 0.72rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--accent-color);
}

.note-title {
  margin: 0.1rem 0 0;
  font-family: var(--heading-font);
  font-size: 1.25rem;
  font-weight: 800;
  color: var(--text-main);
}

.note-close {
  border: none;
  background: var(--bg-subtle);
  color: var(--text-light);
  width: 32px;
  height: 32px;
  border-radius: 50%;
  cursor: pointer;
}

.note-verse-preview {
  margin: 0;
  padding: 0.8rem 1rem;
  border-left: 3px solid var(--accent-color);
  background: var(--bg-subtle);
  border-radius: var(--radius-sm);
  font-family: var(--scripture-font);
  font-size: 0.96rem;
  line-height: 1.55;
  color: var(--text-main);
}

.note-body {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.note-label {
  font-size: 0.84rem;
  font-weight: 700;
  color: var(--text-light);
}

.note-textarea {
  width: 100%;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  background: var(--elevated);
  color: var(--text-main);
  padding: 0.8rem 0.95rem;
  font-family: var(--body-font);
  font-size: 0.96rem;
  line-height: 1.55;
  resize: vertical;
  box-sizing: border-box;
}

.note-tags-section {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  margin-top: 0.25rem;
}

.note-tag-list {
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}

.note-tag-chip {
  border: 1px solid var(--border-color);
  background: var(--bg-subtle);
  color: var(--text-light);
  border-radius: var(--radius-full);
  padding: 0.25rem 0.65rem;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
}

.note-tag-chip.active {
  background: color-mix(in srgb, var(--accent-color) 16%, transparent);
  border-color: var(--accent-color);
  color: var(--accent-color);
}

.note-add-tag-row {
  display: flex;
  gap: 0.5rem;
}

.note-tag-input {
  flex: 1;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-sm);
  background: var(--elevated);
  color: var(--text-main);
  padding: 0.45rem 0.7rem;
  font-size: 0.88rem;
}

.note-tag-add-btn {
  border: 1px solid var(--border-color);
  background: var(--bg-subtle);
  color: var(--text-main);
  border-radius: var(--radius-sm);
  padding: 0.45rem 0.85rem;
  font-size: 0.86rem;
  font-weight: 600;
  cursor: pointer;
}

.note-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding-top: 0.5rem;
  border-top: 1px solid var(--border-color);
}

.note-footer-right {
  display: flex;
  gap: 0.5rem;
  margin-left: auto;
}

.note-delete-btn {
  border: none;
  background: var(--error-bg);
  color: var(--error-color);
  border-radius: var(--radius-full);
  padding: 0.55rem 1rem;
  font-size: 0.88rem;
  font-weight: 700;
  cursor: pointer;
}

.note-cancel-btn {
  border: 1px solid var(--border-color);
  background: transparent;
  color: var(--text-light);
  border-radius: var(--radius-full);
  padding: 0.55rem 1rem;
  font-size: 0.88rem;
  font-weight: 600;
  cursor: pointer;
}

.note-save-btn {
  border: none;
  background: var(--action-fill);
  color: #fff;
  border-radius: var(--radius-full);
  padding: 0.55rem 1.2rem;
  font-size: 0.9rem;
  font-weight: 700;
  cursor: pointer;
}
</style>
