<template>
  <main class="settings-page">
    <header class="settings-header">
      <div>
        <h1 class="settings-title">Reading &amp; Personalization</h1>
        <p class="settings-subtitle">Customize themes, accent colors, fonts, and reading preferences. Synced across devices.</p>
      </div>
    </header>

    <!-- Display Name -->
    <section class="settings-card">
      <h2 class="settings-section-title">Profile</h2>
      <label class="settings-field">
        <span class="settings-label">Your Name (optional)</span>
        <input
          :value="displayName"
          type="text"
          class="settings-input"
          placeholder="e.g. Jared"
          @input="setDisplayName($event.target.value)"
        />
        <span class="settings-hint">Used for personalized greetings on the mobile app and community groups.</span>
      </label>
    </section>

    <!-- Theme & Accent -->
    <section class="settings-card">
      <h2 class="settings-section-title">Theme &amp; Accent</h2>

      <div class="settings-group">
        <span class="settings-label">Appearance</span>
        <div class="settings-pill-row">
          <button
            v-for="opt in APPEARANCE_OPTIONS"
            :key="opt.id"
            type="button"
            class="settings-pill"
            :class="{ active: settings.appearance === opt.id }"
            @click="updateSettings({ appearance: opt.id })"
          >
            {{ opt.label }}
          </button>
        </div>
      </div>

      <div class="settings-group">
        <span class="settings-label">Accent Color</span>
        <div class="settings-accent-row">
          <button
            v-for="acc in ACCENT_OPTIONS"
            :key="acc.id"
            type="button"
            class="settings-accent-btn"
            :class="{ active: settings.accentColor === acc.id }"
            @click="updateSettings({ accentColor: acc.id })"
          >
            <span class="settings-accent-dot" :style="{ background: acc.swatch }"></span>
            <span>{{ acc.label }}</span>
          </button>
        </div>
      </div>
    </section>

    <!-- Reader Typography -->
    <section class="settings-card">
      <h2 class="settings-section-title">Reader Typography</h2>

      <div class="settings-group">
        <span class="settings-label">Scripture Font</span>
        <div class="settings-pill-row">
          <button
            type="button"
            class="settings-pill"
            :class="{ active: settings.fontFamily === 'serif' }"
            @click="updateSettings({ fontFamily: 'serif' })"
          >
            Serif (Classic)
          </button>
          <button
            type="button"
            class="settings-pill"
            :class="{ active: settings.fontFamily === 'sans' }"
            @click="updateSettings({ fontFamily: 'sans' })"
          >
            Sans-Serif (Clean)
          </button>
        </div>
      </div>

      <div class="settings-group">
        <span class="settings-label">Font Size</span>
        <div class="settings-pill-row">
          <button
            v-for="sz in [1, 2, 3, 4, 5]"
            :key="sz"
            type="button"
            class="settings-pill"
            :class="{ active: settings.fontSize === sz }"
            @click="updateSettings({ fontSize: sz })"
          >
            {{ ['XS', 'S', 'M', 'L', 'XL'][sz - 1] }}
          </button>
        </div>
      </div>

      <div class="settings-group">
        <span class="settings-label">Line Spacing</span>
        <div class="settings-pill-row">
          <button
            v-for="sp in ['compact', 'normal', 'relaxed']"
            :key="sp"
            type="button"
            class="settings-pill"
            :class="{ active: settings.lineSpacing === sp }"
            @click="updateSettings({ lineSpacing: sp })"
          >
            {{ sp.charAt(0).toUpperCase() + sp.slice(1) }}
          </button>
        </div>
      </div>

      <div class="settings-preview">
        <span class="settings-preview-ref">Psalm 23:1–2</span>
        <p class="settings-preview-text">
          The Lord is my shepherd, I lack nothing. He makes me lie down in green pastures, he leads me beside quiet waters.
        </p>
      </div>
    </section>

    <!-- Reading Experience -->
    <section class="settings-card">
      <h2 class="settings-section-title">Reading Experience</h2>
      <label class="settings-toggle-row">
        <div>
          <strong class="settings-toggle-title">Show summary &amp; context before reading chapter</strong>
          <p class="settings-hint">When turned off, opening a chapter jumps straight into the Scripture text. You can still tap Context anytime.</p>
        </div>
        <input
          type="checkbox"
          :checked="settings.autoShowChapterGuide"
          @change="updateSettings({ autoShowChapterGuide: $event.target.checked })"
        />
      </label>

      <label class="settings-toggle-row">
        <div>
          <strong class="settings-toggle-title">Show study questions after each chapter</strong>
          <p class="settings-hint">Displays reflection and study questions at the end of every chapter to deepen your reading.</p>
        </div>
        <input
          type="checkbox"
          :checked="Boolean(settings.showStudyQuestions)"
          @change="updateSettings({ showStudyQuestions: $event.target.checked })"
        />
      </label>
    </section>
  </main>
</template>

<script setup>
import { onMounted } from 'vue'
import { useSettings, APPEARANCE_OPTIONS, ACCENT_OPTIONS } from '@/composables/useSettings'

const {
  displayName,
  settings,
  initSync,
  updateSettings,
  setDisplayName
} = useSettings()

onMounted(() => {
  initSync()
})
</script>

<style scoped>
.settings-page {
  max-width: 760px;
  margin: 0 auto;
  padding: 2rem 1.25rem 3.5rem;
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
}

.settings-title {
  margin: 0;
  font-family: var(--heading-font);
  font-size: 2rem;
  font-weight: 800;
  color: var(--text-main);
}

.settings-subtitle {
  margin: 0.25rem 0 0;
  color: var(--text-light);
}

.settings-card {
  background: var(--card-bg);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-lg);
  padding: 1.35rem 1.5rem;
  box-shadow: var(--shadow-xs);
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.settings-section-title {
  margin: 0;
  font-family: var(--heading-font);
  font-size: 1.15rem;
  font-weight: 800;
  color: var(--text-main);
}

.settings-field,
.settings-group {
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}

.settings-label {
  font-size: 0.85rem;
  font-weight: 700;
  color: var(--text-light);
}

.settings-input {
  max-width: 340px;
  padding: 0.6rem 0.85rem;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border-color);
  background: var(--elevated);
  color: var(--text-main);
  font-size: 0.96rem;
}

.settings-hint {
  margin: 0;
  font-size: 0.82rem;
  color: var(--text-light);
}

.settings-pill-row,
.settings-accent-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.45rem;
}

.settings-pill,
.settings-accent-btn {
  border: 1px solid var(--border-color);
  background: var(--elevated);
  color: var(--text-main);
  border-radius: var(--radius-full);
  padding: 0.42rem 0.9rem;
  font-size: 0.86rem;
  font-weight: 600;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
}

.settings-pill.active,
.settings-accent-btn.active {
  background: color-mix(in srgb, var(--accent-color) 15%, transparent);
  border-color: var(--accent-color);
  color: var(--accent-color);
  font-weight: 700;
}

.settings-accent-dot {
  width: 14px;
  height: 14px;
  border-radius: 50%;
}

.settings-preview {
  padding: 1rem 1.15rem;
  border-radius: var(--radius-md);
  background: var(--bg-subtle);
  border: 1px solid var(--border-color);
}

.settings-preview-ref {
  display: block;
  font-size: 0.78rem;
  font-weight: 700;
  color: var(--accent-color);
  margin-bottom: 0.35rem;
}

.settings-preview-text {
  margin: 0;
  font-family: var(--reader-font-family, var(--scripture-font));
  font-size: var(--reader-font-size, 1.18rem);
  line-height: var(--reader-line-height, 1.7);
  color: var(--text-main);
}

.settings-toggle-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  cursor: pointer;
}

.settings-toggle-title {
  display: block;
  color: var(--text-main);
  font-size: 0.95rem;
  margin-bottom: 0.2rem;
}

.settings-toggle-row input[type="checkbox"] {
  width: 20px;
  height: 20px;
  accent-color: var(--accent-color);
  flex-shrink: 0;
}
</style>
