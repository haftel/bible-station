<template>
  <div class="ttb-modal-backdrop" @click.self="$emit('close')">
    <div class="ttb-sync-modal" role="dialog" aria-modal="true" aria-labelledby="sync-modal-title">
      <div class="ttb-sync-header">
        <h2 id="sync-modal-title" class="ttb-sync-title">Cross-Device Sync</h2>
        <button type="button" class="ttb-icon-btn" @click="$emit('close')" aria-label="Close">✕</button>
      </div>

      <div class="ttb-sync-body">
        <div v-if="!isSupabaseConfigured" class="ttb-sync-info">
          <p><strong>Local Mode Active</strong></p>
          <p class="ttb-muted">
            Your progress is currently saved in this browser's local storage. To sync automatically between your computers and phone, connect a free Supabase project by adding
            <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> to your environment / GitHub Actions secrets and running <code>supabase/schema.sql</code>.
          </p>
        </div>

        <div v-else-if="user" class="ttb-signed-in">
          <div class="ttb-user-badge">
            <span class="ttb-status-dot"></span>
            <div>
              <div class="ttb-user-email">{{ user.email }}</div>
              <div class="ttb-user-sub">Sync status: {{ syncStatus }}</div>
            </div>
          </div>

          <p v-if="syncError" class="ttb-form-error">{{ syncError }}</p>

          <p class="ttb-muted">
            {{ syncDescription }}
          </p>

          <div class="ttb-sync-actions">
            <button type="button" class="ttb-btn-secondary" @click="$emit('sync-now')">Sync Now</button>
            <button type="button" class="ttb-btn-danger" @click="$emit('sign-out')">Sign Out</button>
          </div>
        </div>

        <form v-else class="ttb-auth-form" @submit.prevent="handleSubmit">
          <p class="ttb-muted">
            {{ signInDescription }}
          </p>

          <div class="ttb-auth-tabs">
            <button type="button" class="ttb-auth-tab" :class="{ active: mode === 'signin' }" @click="switchMode('signin')">Sign In</button>
            <button type="button" class="ttb-auth-tab" :class="{ active: mode === 'signup' }" @click="switchMode('signup')">Create Account</button>
          </div>

          <label v-if="mode === 'signup'" class="ttb-field">
            <span>Display Name <span class="ttb-opt">(optional)</span></span>
            <input v-model="displayNameInput" type="text" autocomplete="name" placeholder="e.g. Jared" />
          </label>

          <label class="ttb-field">
            <span>Email</span>
            <input v-model="email" type="email" required autocomplete="email" placeholder="you@example.com" />
          </label>

          <label class="ttb-field">
            <span>Password</span>
            <div class="ttb-pass-wrap">
              <input
                v-model="password"
                :type="showPassword ? 'text' : 'password'"
                required
                :minlength="mode === 'signup' ? 8 : 6"
                :autocomplete="mode === 'signup' ? 'new-password' : 'current-password'"
                :placeholder="mode === 'signup' ? 'At least 8 characters' : 'Your password'"
              />
              <button type="button" class="ttb-pass-toggle" @click="showPassword = !showPassword">
                {{ showPassword ? 'Hide' : 'Show' }}
              </button>
            </div>
          </label>

          <div v-if="mode === 'signup'" class="ttb-pass-rules">
            <span :class="{ met: password.length >= 8 }">• At least 8 characters</span>
            <span :class="{ met: /[a-zA-Z]/.test(password) && /\d/.test(password) }">• Includes a letter &amp; number</span>
          </div>

          <label v-if="mode === 'signup'" class="ttb-field">
            <span>Confirm Password</span>
            <input
              v-model="confirmPassword"
              :type="showPassword ? 'text' : 'password'"
              required
              autocomplete="new-password"
              placeholder="Re-enter your password"
            />
            <span v-if="confirmPassword && confirmPassword !== password" class="ttb-inline-warn">
              Passwords do not match.
            </span>
          </label>

          <p v-if="formError" class="ttb-form-error">{{ formError }}</p>
          <p v-if="formSuccess" class="ttb-form-success">{{ formSuccess }}</p>

          <button type="submit" class="ttb-btn-primary" :disabled="submitting || !canSubmit">
            {{ submitting ? 'Please wait...' : (mode === 'signin' ? 'Sign In & Sync' : 'Create Account') }}
          </button>
        </form>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useSettings } from '@/composables/useSettings'

const { setDisplayName } = useSettings()

const props = defineProps({
  isSupabaseConfigured: { type: Boolean, default: false },
  user: { type: Object, default: null },
  syncStatus: { type: String, default: 'idle' },
  syncError: { type: String, default: '' },
  syncDescription: {
    type: String,
    default: 'Your read-through count, completed chapters, and bookmarks automatically sync across every device signed into this account.'
  },
  signInDescription: {
    type: String,
    default: 'Sign in or create an account to sync your reading progress, bookmarks, and read-through count between your computers and phone.'
  },
  signInFn: { type: Function, required: true },
  signUpFn: { type: Function, required: true }
})

const emit = defineEmits(['close', 'sign-out', 'sync-now'])

const mode = ref('signin')
const displayNameInput = ref('')
const email = ref('')
const password = ref('')
const confirmPassword = ref('')
const showPassword = ref(false)
const submitting = ref(false)
const formError = ref('')
const formSuccess = ref('')

const switchMode = (next) => {
  mode.value = next
  formError.value = ''
  formSuccess.value = ''
}

const isValidEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim())

const canSubmit = computed(() => {
  if (!isValidEmail(email.value)) return false
  if (mode.value === 'signin') return password.value.length >= 6
  return password.value.length >= 8 && confirmPassword.value === password.value
})

const handleSubmit = async () => {
  formError.value = ''
  formSuccess.value = ''
  const trimmedEmail = email.value.trim()
  if (!isValidEmail(trimmedEmail)) {
    formError.value = 'Please enter a valid email address.'
    return
  }
  if (mode.value === 'signup') {
    if (password.value.length < 8) {
      formError.value = 'Password must be at least 8 characters long.'
      return
    }
    if (password.value !== confirmPassword.value) {
      formError.value = 'Passwords do not match.'
      return
    }
  }
  submitting.value = true
  try {
    if (mode.value === 'signin') {
      await props.signInFn(trimmedEmail, password.value)
      emit('close')
    } else {
      const data = await props.signUpFn(trimmedEmail, password.value)
      if (displayNameInput.value.trim()) {
        setDisplayName(displayNameInput.value.trim())
      }
      if (data.session) {
        emit('close')
      } else {
        formSuccess.value = 'Account created! Please check your email inbox to verify your account, then sign in.'
      }
    }
  } catch (err) {
    formError.value = err.message || 'Authentication failed.'
  } finally {
    submitting.value = false
  }
}
</script>

<style scoped>
.ttb-modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.55);
  backdrop-filter: blur(4px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
  z-index: 1000;
}

.ttb-sync-modal {
  background: var(--card-bg);
  border-radius: var(--radius-xl);
  width: 100%;
  max-width: 440px;
  box-shadow: var(--shadow-xl);
  border: 1px solid var(--border-color);
  overflow: hidden;
}

.ttb-sync-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 1.2rem 1.4rem;
  border-bottom: 1px solid var(--border-color);
}

.ttb-sync-title {
  margin: 0;
  font-size: 1.2rem;
  font-family: var(--heading-font);
}

.ttb-icon-btn {
  width: 32px;
  height: 32px;
  border-radius: var(--radius-full);
  border: 1px solid var(--border-color);
  background: transparent;
  cursor: pointer;
  color: var(--text-light);
}

.ttb-sync-body {
  padding: 1.4rem;
}

.ttb-muted {
  font-size: 0.9rem;
  color: var(--text-light);
  line-height: 1.6;
}

.ttb-user-badge {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.85rem 1rem;
  background: var(--bg-subtle);
  border-radius: var(--radius-md);
  margin-bottom: 1rem;
}

.ttb-status-dot {
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: #107565;
}

.ttb-user-email {
  font-weight: 600;
  color: var(--text-main);
}

.ttb-user-sub {
  font-size: 0.8rem;
  color: var(--text-light);
}

.ttb-sync-actions {
  display: flex;
  gap: 0.75rem;
  margin-top: 1rem;
}

.ttb-auth-tabs {
  display: flex;
  gap: 0.5rem;
  margin-bottom: 1rem;
}

.ttb-auth-tab {
  flex: 1;
  padding: 0.5rem;
  border-radius: var(--radius-md);
  border: 1px solid var(--border-color);
  background: var(--bg-color);
  font-weight: 600;
  font-size: 0.88rem;
  cursor: pointer;
  color: var(--text-light);
}

.ttb-auth-tab.active {
  background: var(--action-fill);
  border-color: var(--accent-color);
  color: #fff;
}

.ttb-auth-form {
  display: flex;
  flex-direction: column;
  gap: 0.9rem;
}

.ttb-field {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  font-size: 0.88rem;
  font-weight: 600;
}

.ttb-field input {
  padding: 0.6rem 0.85rem;
  border: 1px solid var(--border-color);
  border-radius: var(--radius-md);
  font-size: 0.95rem;
}

.ttb-form-error {
  margin: 0;
  font-size: 0.85rem;
  color: var(--error-color);
  background: var(--error-bg);
  padding: 0.5rem 0.75rem;
  border-radius: var(--radius-sm);
}

.ttb-form-success {
  margin: 0;
  font-size: 0.85rem;
  color: var(--success-color);
  background: var(--success-bg);
  padding: 0.5rem 0.75rem;
  border-radius: var(--radius-sm);
}

.ttb-btn-primary {
  background: var(--action-fill);
  color: #fff;
  border: none;
  padding: 0.7rem 1.2rem;
  border-radius: var(--radius-md);
  font-weight: 600;
  cursor: pointer;
}

.ttb-btn-secondary {
  flex: 1;
  background: var(--bg-color);
  border: 1px solid var(--border-color);
  padding: 0.6rem 1rem;
  border-radius: var(--radius-md);
  font-weight: 600;
  cursor: pointer;
}

.ttb-btn-danger {
  background: var(--error-bg);
  color: var(--error-color);
  border: 1px solid var(--error-bg);
  padding: 0.6rem 1rem;
  border-radius: var(--radius-md);
  font-weight: 600;
  cursor: pointer;
}
.ttb-opt {
  font-weight: 400;
  color: var(--text-light);
}

.ttb-pass-wrap {
  display: flex;
  align-items: center;
  gap: 0.4rem;
}

.ttb-pass-wrap input {
  flex: 1;
}

.ttb-pass-toggle {
  border: 1px solid var(--border-color);
  background: var(--bg-subtle);
  color: var(--text-light);
  border-radius: var(--radius-sm);
  padding: 0.45rem 0.65rem;
  font-size: 0.78rem;
  font-weight: 600;
  cursor: pointer;
}

.ttb-pass-rules {
  display: flex;
  flex-wrap: wrap;
  gap: 0.65rem;
  font-size: 0.78rem;
  color: var(--text-light);
}

.ttb-pass-rules .met {
  color: var(--success-color);
  font-weight: 600;
}

.ttb-inline-warn {
  font-size: 0.78rem;
  color: var(--error-color);
}
</style>
