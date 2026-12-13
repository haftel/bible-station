<template>
  <div class="ttb-drawer-backdrop" @click.self="$emit('close')">
    <aside class="ttb-drawer" role="dialog" aria-modal="true" aria-label="Bookmarked Verses">
      <div class="ttb-drawer-header">
        <div>
          <h2 class="ttb-drawer-title">Bookmarked Verses</h2>
          <span class="ttb-drawer-sub">{{ bookmarks.length }} saved</span>
        </div>
        <button type="button" class="ttb-icon-btn" @click="$emit('close')" aria-label="Close">✕</button>
      </div>

      <div class="ttb-drawer-body">
        <div v-if="bookmarks.length === 0" class="ttb-empty-bookmarks">
          <p>No bookmarked verses yet.</p>
          <p class="ttb-muted">Tap the bookmark icon while reading any chapter to save your favorite verses here.</p>
        </div>

        <div v-else class="ttb-bookmark-list">
          <article v-for="bm in bookmarks" :key="bm.id" class="ttb-bookmark-item">
            <div class="ttb-bookmark-top">
              <strong class="ttb-bookmark-ref">{{ bm.bookName }} {{ bm.chapter }}:{{ bm.verse }}</strong>
              <span class="ttb-bookmark-trans">{{ (bm.translation || 'niv2011').toUpperCase() }}</span>
            </div>
            <p class="ttb-bookmark-text">“{{ bm.text }}”</p>
            <div class="ttb-bookmark-actions">
              <button type="button" class="ttb-text-btn" @click="$emit('open-bookmark', bm)">
                Open in Reader →
              </button>
              <button type="button" class="ttb-remove-btn" @click="$emit('remove', bm.id)">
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
defineProps({
  bookmarks: { type: Array, default: () => [] }
})

defineEmits(['close', 'open-bookmark', 'remove'])
</script>

<style scoped>
.ttb-drawer-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.45);
  backdrop-filter: blur(3px);
  display: flex;
  justify-content: flex-end;
  z-index: 1000;
}

.ttb-drawer {
  width: 100%;
  max-width: 420px;
  background: var(--bg-color, #fafafa);
  height: 100%;
  display: flex;
  flex-direction: column;
  box-shadow: var(--shadow-xl);
  border-left: 1px solid var(--border-color);
}

.ttb-drawer-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 1.25rem 1.4rem;
  background: var(--card-bg, #fff);
  border-bottom: 1px solid var(--border-color);
}

.ttb-drawer-title {
  margin: 0;
  font-size: 1.2rem;
  font-family: var(--heading-font);
}

.ttb-drawer-sub {
  font-size: 0.82rem;
  color: var(--text-light);
}

.ttb-icon-btn {
  width: 34px;
  height: 34px;
  border-radius: var(--radius-full);
  border: 1px solid var(--border-color);
  background: transparent;
  cursor: pointer;
  color: var(--text-light);
}

.ttb-drawer-body {
  flex: 1;
  overflow-y: auto;
  padding: 1.15rem;
}

.ttb-empty-bookmarks {
  text-align: center;
  padding: 3rem 1rem;
  color: var(--text-main);
}

.ttb-muted {
  color: var(--text-light);
  font-size: 0.9rem;
}

.ttb-bookmark-list {
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
}

.ttb-bookmark-item {
  background: var(--card-bg, #fff);
  border: 1px solid var(--border-color);
  border-radius: var(--radius-lg);
  padding: 1rem 1.1rem;
  box-shadow: var(--shadow-xs);
}

.ttb-bookmark-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 0.45rem;
}

.ttb-bookmark-ref {
  color: var(--accent-color);
  font-size: 0.92rem;
}

.ttb-bookmark-trans {
  font-size: 0.72rem;
  font-weight: 700;
  color: var(--text-light);
  background: var(--bg-subtle);
  padding: 0.15rem 0.5rem;
  border-radius: var(--radius-full);
}

.ttb-bookmark-text {
  margin: 0 0 0.75rem;
  font-family: var(--scripture-font);
  font-size: 0.98rem;
  line-height: 1.6;
  color: var(--text-main);
}

.ttb-bookmark-actions {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.ttb-text-btn {
  background: none;
  border: none;
  padding: 0;
  color: var(--accent-color);
  font-weight: 600;
  font-size: 0.85rem;
  cursor: pointer;
}

.ttb-remove-btn {
  background: none;
  border: none;
  padding: 0;
  color: var(--text-light);
  font-size: 0.82rem;
  cursor: pointer;
}

.ttb-remove-btn:hover {
  color: var(--error-color);
}
</style>
