# Bible Station Application Specification (`spec.md`)

This document serves as the single source of truth for the architecture, design system, component hierarchy, functional requirements, routing, and deployment configuration for **Bible Station**.

---

## 1. Architecture Overview

Bible Station is a single-page application (SPA) built using **Vue 3** and **Vite**, with client-side routing managed by **Vue Router 4**.

```mermaid
graph TD
    App["App.vue (Global Layout)"]
    App --> Nav["Navbar.vue (Hidden on /memory/mobile)"]
    App --> RouterView["<router-view />"]
    App --> Footer["AppFooter.vue (Hidden on /memory/mobile)"]
    
    RouterView --> Home["HomeView.vue (/)"]
    RouterView --> Devotionals["DevotionalsView.vue (/devotionals)"]
    RouterView --> Memory["MemoryView.vue (/memory)"]
    RouterView --> PhoneMemory["PhoneMemoryView.vue (/memory/mobile)"]
    RouterView --> Feelings["VersesForFeelingsView.vue (/verses-for-feelings)"]
    RouterView --> ThroughBible["ThroughTheBibleView.vue (/throughthebible)"]
    
    Devotionals -.-> DevData["src/data/devotionalsData.js"]
    Feelings -.-> FeelData["src/data/feelingsWheelData.js"]
    Memory -.-> MemoryEngine["useScriptureMemory Composable"]
    PhoneMemory -.-> MemoryEngine
    ThroughBible -.-> TtbEngine["useThroughTheBible Composable"]
    MemoryEngine -.-> BibleAPI["src/utils/bibleApi.js (Local NIV & bolls.life)"]
    TtbEngine -.-> BibleAPI
    TtbEngine -.-> SupabaseSync["Supabase Sync (optional)"]
```

### Key Technical Specs
- **Framework**: Vue 3 (Composition API / Single File Components `<script setup>`)
- **Build Tool**: Vite
- **Routing**: Vue Router 4 using HTML5 Web History (`createWebHistory(import.meta.env.BASE_URL)`). Clean direct URLs without hashtags (`/devotionals`, `/memory`, `/memory/mobile`, `/verses-for-feelings`, `/throughthebible`). `HomeView` is eagerly loaded and secondary views are lazy-loaded via dynamic `import()` for smaller initial bundles. `/phonememory` and `/phone-memory` redirect to `/memory/mobile`, and `/memory` automatically redirects mobile devices (by user agent or viewport ≤ 767px) to `/memory/mobile`.
- **GitHub Pages Fallback**: Single-Page Application redirect via `public/404.html` and `index.html` to support direct deep linking and page reloads on static GitHub Pages hosting.
- **Styling**: Vanilla CSS utilizing CSS Custom Properties (Design Tokens) and native CSS `light-dark()` with Light / System / Dark theme support, zero heavy CSS frameworks. Self-hosted variable fonts (`@fontsource-variable/nunito` and `@fontsource-variable/source-serif-4`) and `@lucide/vue` icons.

---

## 2. Design System & Style Tokens

### 2.1 Color Palette (Light & Dark Adaptive)
- Uses CSS `color-scheme: light dark` with `:root[data-theme="light"]` / `:root[data-theme="dark"]` overrides persisted in `localStorage` under `bible_station_appearance_mode` (applied before first paint in `index.html`).
- `--bg-color: light-dark(#f3f5fa, #10131d)` (Primary page background)
- `--bg-subtle: light-dark(#e7ecf6, #252c40)` (Subtle background & gradient start)
- `--text-main: light-dark(#19233c, #f3f5ff)` (Primary body text)
- `--text-light: light-dark(#56637b, #b2bdd5)` (Secondary text, subtitles, meta)
- `--accent-color: light-dark(#4055b5, #98acff)` (Primary Accent: indigo/periwinkle)
- `--secondary-color: light-dark(#107565, #62cfb8)` (Secondary Accent: teal/sage)
- `--primary-color: var(--accent-color)`
- `--action-fill: linear-gradient(100deg, #3d57bd, #5240a8)` (Primary button/CTA gradient fill)
- `--disclaimer-bg: var(--bg-subtle)` (Callout container background)
- `--card-bg: light-dark(#fff, #1b2030)` (Card surface)
- `--elevated: light-dark(#fff, #282f44)` (Elevated controls/inputs)
- `--border-color: light-dark(#dce2ef, #343d56)` (Standard border)
- `--success-color: light-dark(#166534, #86efac)` / `--success-bg: light-dark(#dcfce7, #143322)`
- `--error-color: light-dark(#991b1b, #fca5a5)` / `--error-bg: light-dark(#fee2e2, #3b181a)`
- `--warning-color: light-dark(#92400e, #fcd34d)` / `--warning-bg: light-dark(#fef3c7, #362a14)`

### 2.2 Elevation & Shape Tokens
- `--shadow-xs` through `--shadow-xl`: Subtle multi-stop box-shadows with neutral `rgba(0, 0, 0, ...)`
- `--shadow-glow: 0 4px 16px -2px rgba(37, 99, 235, 0.15)`: Soft glow for primary button hover
- `--radius-sm: 10px`, `--radius-md: 14px`, `--radius-lg: 20px`, `--radius-xl: 24px`, `--radius-full: 9999px` (pill)
- `--transition-fast: 0.15s`, `--transition-base: 0.2s`, `--transition-smooth: 0.3s` (all using `cubic-bezier(0.4, 0, 0.2, 1)`)

### 2.3 Typography
- **Heading & Display Font**: `ui-rounded, 'Nunito Variable', system-ui, sans-serif` — aliased as `var(--heading-font)` (self-hosted via `@fontsource-variable/nunito`)
- **UI & Navigation Font**: `system-ui, sans-serif` — aliased as `var(--body-font)`
- **Scripture & Devotional Text Font**: `'Source Serif 4 Variable', Georgia, serif` — aliased as `var(--scripture-font)` (self-hosted via `@fontsource-variable/source-serif-4`)
- **Icons**: `@lucide/vue` icon components throughout navigation, home, memory, and feelings views.

### 2.4 Animations
- **Fade In**: `@keyframes fadeIn { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }` (0.35s, cubic-bezier)
- **Shake**: `@keyframes shake { 0%, 100% { transform: translateX(0); } 25% { transform: translateX(-4px); } 50% { transform: translateX(4px); } 75% { transform: translateX(-4px); } }`
- **Page Transitions**: Smooth 0.25s opacity + translateY fade with cubic-bezier easing

---

## 3. Global Navigation & Layout

### 3.1 Navigation Bar (`src/components/Navbar.vue`)
- Positioned at the top of standard site views (hidden automatically on `/memory/mobile` to provide a dedicated standalone mobile web app experience).
- **Surface**: Uses `--card-bg` with `--border-color` bottom border.
- **Brand Logo**: `BookOpen` Lucide icon inside an `--action-fill` rounded square next to "Bible Station" in `--heading-font`, linking to `/`.
- **Favicons**: `public/Light.png` (default/light) and `public/Dark.png` (`prefers-color-scheme: dark`).
- **Navigation Links** (with Lucide icons):
  1. `Home` (`/`)
  2. `Bible` dropdown containing:
     - `Read` (`/throughthebible`)
     - `Memorize` (`/memory`, also highlighted when on `/memory/mobile`)
     - `Search` (`/search`)
  3. `Community` (`/community`)
  4. `Journey` (`/journey`, shown in the navbar only when signed in)
- **Unlisted Routes**: `/devotionals`, `/verses-for-feelings`, and `/memory/mobile` are not listed in the global navigation bar or Home page cards, while remaining live and accessible directly by URL.
- **Appearance Switcher**: Segmented 3-button toggle (`Light`, `System`, `Dark` with `Sun`, `Monitor`, `Moon` icons) that sets `document.documentElement.dataset.theme` and persists to `localStorage` (`bible_station_appearance_mode`).
- **Unlisted Routes**: `/devotionals` and `/memory/mobile` are not listed in the global navigation bar; `/devotionals` remains live and accessible by direct URL, and `/memory/mobile` is linked from `/memory` and accessible by direct URL.
- **Active Route Highlighting**: Active link indicated with pill-shaped highlight (`color-mix(in srgb, var(--accent-color) 11%, transparent)`) and `--accent-color` text.
- **Mobile Responsiveness**: Below `760px`, navigation links wrap onto a dedicated horizontal row beneath the brand and appearance toggle; below `540px`, links stack icon above compact label.

### 3.2 Footer (`src/components/AppFooter.vue`)
- Positioned at the bottom of the page content on standard site views (hidden on `/memory/mobile`) with streamlined padding and no top border.
- Displays copyright notice: `© 2026 Bible Station. All Rights Reserved.`

---

## 4. Views & Route Specifications

### 4.1 Home View (`/` -> `src/views/HomeView.vue`)
- **Featured Scripture Card**:
  - Full-width hero card with deterministic procedural SVG landscape backdrop (`src/components/VerseLandscape.vue`, mirrored identically on iOS `StationLandscape` and Android `Modifier.stationLandscape()`), adapting its sky, sun/crescent moon, stars, clouds, birds, mountain ridges, lake ripples, and pine banks to real local time of day (Sunrise 5–8am, Daytime 9am–4pm, Sunset 5–7pm, Night/Moon 8pm–4am).
  - Cycles through 5 featured NIV verses with Previous/Next buttons, live-region updates (`aria-live="polite"`), and a Copy button with clipboard confirmation feedback.
- **Tools Grid** (3-column responsive layout on desktop, stacked horizontal rows on mobile):
  - Card 1: **Through the Bible** (`BookOpenText` icon, `/throughthebible`).
  - Card 2: **Scripture Memory** (`Brain` icon, `/memory`).
  - Card 3: **Community** (`Users` icon, `/community`).

### 4.2 Devotionals View (`/devotionals` -> `src/views/DevotionalsView.vue`)
- **Navigation Visibility**: Unlisted from `Navbar.vue` and `HomeView.vue`, while remaining live and accessible directly at `/devotionals`.
- **Header**: Title "Devotionals".
- **Disclaimer Banner**: Explains that posts are for encouragement, passion for God's word.
- **Post List**: Dynamically rendered from `src/data/devotionalsData.js`.
- **Pagination** (10 posts per page):
  - Page state managed via `?page=N` query parameter (default: page 1).
  - Pagination controls rendered below posts: Previous arrow, numbered page buttons, Next arrow.
  - Active page highlighted with `--accent-color` background.
  - Browser back/forward navigation supported via `router.replace` and route query watcher.
- **Copy Link Button**:
  - Inline chain-link SVG icon to the right of each post title.
  - On click: copies URL `<base>/devotionals?post=<id>` to clipboard.
  - Shows brief "Copied!" tooltip (2-second fade animation).
  - Styled with `--text-light` default, `--accent-color` on hover.
- **Deep Linking** (`?post=<id>`):
  - On mount, checks for `post` query parameter.
  - Looks up the devotional's index in the full array and computes the correct page (`Math.floor(index / 10) + 1`).
  - Navigates to the computed page and scrolls the matching `<article>` element into view.
  - Applies a brief highlight flash animation (box-shadow pulse) on the target post.
  - Links remain stable even when new devotionals shift content across pages.
- **Post Schema**:
  - `id`: string (kebab-case slug, used for deep linking and DOM element id)
  - `title`: string
  - `author`: string
  - `date`: string
  - `verseQuote`: string
  - `verseCite`: string
  - `paragraphs`: string[]

### 4.3 Scripture Memorizer View (`/memory` -> `src/views/MemoryView.vue`)
- **Header**: Title "Scripture Memorizer", subtitle, mobile link, and top action pills for **Saved Verses** (`SavedVersesDrawer.vue` with saved count badge) and **Cross-Device Sync** (`SyncAccountModal.vue` with live sync status indicator).
- **Saved Verses & Progress Sync (`src/composables/useMemorySync.js`)**:
  - Save any loaded translation verse or custom passage with **+ Save Verse** in the dashboard header.
  - Tracks per-verse memorization status (`learning`, `maintaining`, `mastered` — legacy `reviewing` values normalize to `maintaining`), completed interactive modes (`fill`, `word-choice`, `type`, `type-first`), `reviewCount`, `lastReviewedAt`, and optional SM-2 spaced repetition state (`srs`: `{ dueAt, intervalDays, ease, reps, lapses, lastRating, history }`).
  - **Smart Scripture Review (`src/utils/srs.js`, `TodaysReviewCard.vue`, `ReviewSessionModal.vue`)**:
    - Automatically schedules saved verses using an SM-2 / Anki-style algorithm with 4 ratings: **Again** (10m, re-queued in session), **Hard**, **Good**, **Easy**.
    - Automatically derives status from review interval (`<7d` Learning, `7–29d` Maintaining, `≥30d` with `≥3` reps Mastered), while still allowing manual status overrides.
    - Displays a **Today's Review** card with due verse count, estimated review minutes, due list, and **Start Review** modal. On iOS and Android, users can also enable an optional daily review reminder notification in Settings.
  - Persists immediately to `localStorage` (`bible_station_memory_v1`) and syncs automatically to Supabase (`scripture_memory_progress` table with RLS in `supabase/schema.sql`) when `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are configured and the user is signed in.
  - `SavedVersesDrawer.vue` allows filtering by status (`All`, `Learning`, `Reviewing`, `Mastered`), loading any saved verse into practice, marking reviews, updating status, and removing verses.
- **Configuration Card**:
  - **Input Mode Segmented Selector**: Prominent top toggle allowing users to seamlessly switch between two dedicated source modes:
    - **Bible Translation** (default): For reference lookup with supported translations.
    - **Paste Custom Text**: For practicing with any custom translation, study notes, or passage not present in the catalog.
  - **Bible Translation Mode**:
    - Reference input: Text field supporting single verses (e.g. `John 3:16`), verse ranges (e.g. `Romans 8:28-30`), and full chapters (e.g. `1 John 1`, `Psalm 23`).
    - Searchable Translation dropdown (instant search by full name, abbreviation like 'NASB', or year; ordered from most to least common with NIV first and default):
      - `niv2011`: New International Version (NIV, default)
      - `kjv`: King James Version (KJV)
      - `esv`: English Standard Version (ESV)
      - `nlt`: New Living Translation (NLT)
      - `nkjv`: New King James Version (NKJV)
      - `csb`: Christian Standard Bible (CSB)
      - `nasb`: New American Standard Bible (NASB - 1995)
      - `niv1984`: New International Version (NIV - 1984)
      - `amp`: Amplified Bible (AMP)
      - `net`: New English Translation (NET)
      - `web`: World English Bible (WEB)
      - `asv`: American Standard Version (ASV)
      - `bbe`: Bible in Basic English (BBE)
    - Pinned Dropdown Footer: *"Can't find your translation? Paste custom text →"* button for direct access.
    - Dropdown Empty Search State: When a search returns no matching translations, offers a direct *"Paste custom text instead →"* action.
    - Contextual Helper Line: Helpful note underneath the dropdown (*"Can't find your translation? Paste custom text instead"*).
  - **Paste Custom Text Mode**:
    - Reference / Title input: Text field for passage title or reference (e.g. `John 3:16` or `Romans 8:28`).
    - Custom Scripture Textarea: Multi-line text field allowing immediate pasting of any text.
    - "Switch to Bible Translations" action to return to translation lookup anytime.
  - Load Verse button: Fetches verses or full chapters via client-side reference parsing, sourcing clean text from local NIV datasets (`public/data/translations/niv2011/` and `public/data/translations/niv1984/`) or scripture services (`bolls.life` for NASB 1995, ESV, KJV, ASV, etc., and `bible-api.com`), or uses custom text. Raw API text is passed through `cleanBollsVerseText` to strip section headings, footnote superscripts (`<sup>...</sup>`), footnote bodies (`<f>...</f>`), Strong's concordance references (`<S>...</S>` found in KJV and ASV), and stray HTML tags, followed by whitespace normalization, before initializing the memory dashboard.
- **Interactive Game Dashboard** (6 Modes):
  - **Responsive Mode Navigation**:
    - **Desktop (> 768px)**: Horizontal tab pill bar (`.desktop-tabs`) with active state highlights.
    - **Mobile (≤ 768px)**: Dedicated custom-styled dropdown menu (`.mobile-tabs-dropdown`) featuring an accessible `<select>` with custom chevron and 16px font (preventing iOS auto-zoom), cleanly adapting to smartphone viewports.
  - **Mobile Virtual Keyboard Integration**:
    - "Type Full" and "Type First Letters" modes embed an invisible `<input>` (`.invisible-typing-input`) overlaid across the display box.
    - Tapping the display box, tapping the focus hint ("Click or tap here to start typing…"), or switching modes programmatically summons the mobile on-screen keyboard without browser security blocks.
    - Dual event handling: captures desktop physical keystrokes via `@keydown` and mobile virtual keystrokes via `@input` with deduplication protection.
    - Input automatically blurs on victory completion, gracefully dismissing the mobile keyboard so the celebration message is fully visible.
  1. **Vanish Mode**:
     - Toolbar buttons: `0%`, `25%`, `50%`, `75%`, `100%`.
     - Randomly blanks out selected % of words with underscores.
     - Clicking a hidden word reveals it interactively.
  2. **Fill in the Blanks Mode**:
     - Toolbar buttons: `25%`, `50%`, `75%`, `100%`.
     - Replaces selected words with inline text inputs.
     - "Check Answers" button: Compares sanitized strings (`cleanString`), turns correct words green, shakes and turns incorrect words red, displays status feedback message.
  3. **Word Choice Mode**:
     - Verse progress display showing solved words in green and pending word slots (`—` or `?` for the active slot); clicking any pending slot jumps to it.
     - For the active word slot, displays 5–7 grammatically matched option buttons generated via `generateWordOptions()` using fine-grained grammatical categories (pronoun case, verb tense/form, proper/singular/plural nouns, coordinating/subordinating conjunctions, adjectives, negation/general adverbs), preceding-word context disambiguation, punctuation/capitalization matching, and same-category words from the verse.
     - Selecting the correct word fills the slot and auto-advances to the next pending slot; selecting an incorrect word triggers red shake feedback.
     - Displays completion message ("Perfect! You chose every word correctly.") when all slots are solved.
     - "Reset Word Choice" button restarts the challenge.
  4. **First Letter Mode**:
     - Displays the first alphanumeric character of each word, replacing remaining characters with `_`.
     - Clicking/tapping a word toggles inline reveal of the full word (works on both desktop and mobile).
  5. **Type Full Mode**:
     - Inline typing directly in the verse display box (no separate textarea).
     - Keystrokes captured via native invisible input overlay supporting physical desktop keyboards (`@keydown`) and mobile virtual keyboards (`@input`).
     - Automatically skips spaces and punctuation in typing matching logic.
     - "Hide Verse (Type from Memory)" / "Show Verse to Learn" toggle.
     - Character styling: typed correct (bold green), typed incorrect (red background), upcoming chars (muted grey or hidden depending on mode), punctuation (slate).
     - **Error correction**: incorrect characters are shown in red; typing the correct letter replaces the wrong one in-place (no Backspace required, though Backspace is also supported).
     - Blinking cursor indicator (`|`) at the current typing position when the box is focused.
     - "Click or tap here to start typing…" overlay hint when the box is unfocused and no characters have been typed.
     - Full completion celebration message ("Perfect! You typed the verse perfectly.") when 100% typed correctly, auto-dismissing virtual keyboard.
  6. **Type First Letters Mode**:
     - Memory-only word-level first-letter typing challenge: user types only the first letter of each word.
     - Inline keystroke capture on the display box with physical and mobile virtual keyboard support.
     - Correct letter instantly reveals the full word in green and advances to the next word.
     - Incorrect letter flashes red (400ms) without revealing the correct letter; word resets to pending.
     - Blinking cursor and "Click or tap here to start typing…" focus hint (same pattern as Type Full).
     - "Show Next Word" hint button reveals the current word (styled in italic teal accent) and maintains mobile keyboard focus.
     - Full completion celebration message ("Perfect! You completed the verse!") when all words are completed, auto-dismissing virtual keyboard.

### 4.4 Verses for Feelings View (`/verses-for-feelings` -> `src/views/VersesForFeelingsView.vue`)
- **Header**: Clean header with title "Scripture for Every Season", subtitle inviting users to explore the Feelings Wheel and receive encouragement directly from God's Word, and size/search toolbar.
- **Feelings Wheel (Centerpiece SVG)**:
  - Standard concentric circular Feelings Wheel displaying all 3 tiers simultaneously (Full Wheel View):
    - **Center Hub (`r = 74`)**: Displays hovered or selected feeling details (tier classification, emotion name, and "Click to view verse" prompt), default prompt ("How are you feeling?" with dove icon), and quick reset action on click.
    - **Ring 1: Core Emotions (`r: 80–155`)**: 7 primary emotions (Happy, Sad, Disgusted, Angry, Fearful, Bad, Surprised) with custom harmonious hues from the Quiet Modern palette. Font size: 14.5px bold.
    - **Ring 2: Secondary Emotions (`r: 162–242`)**: 41 secondary sub-feelings. Font size: 12px semibold.
    - **Ring 3: Tertiary Emotions (`r: 248–356`)**: 82 deeper sub-sub-feelings. Radial depth expanded to 356 (+20% radial length from 88px to 108px), accommodating long labels (such as *Out of Control*, *Insignificant*, *Disillusioned*). Font size: 10.6px with interactive hover magnification pop (12px).
    - **High-Contrast Typography & Legibility**: SVG text features `paint-order: stroke fill` with crisp dark outlines (`stroke: rgba(0,0,0,0.6); stroke-width: 2.2px; stroke-linejoin: round;`) and `text-rendering: optimizeLegibility`, ensuring clear readability across bright yellows, amber, and pastel tones.
  - **Wheel Size Controls**: Dedicated size selector in the header toolbar offering `Standard` (640px), `Large` (860px, default), and `Extra Large` (1000px) with `localStorage` persistence, tailoring the wheel to both standard laptop displays and large widescreen desktop monitors. Automatically hidden on mobile viewports (`≤ 640px`) where the wheel fluidly spans full screen width.
  - **Large-Screen Responsive Container Expansion**: `.wheel-main-container` expands dynamically to `1060px` at `≥ 1024px` and `1200px` at `≥ 1280px`, providing widescreen users with a prominent view while keeping text cards (scripture display box, categories browse accordion) centered at an optimal 820px reading line-length.
  - **Center Hub Hover Inspection**: Hovering over any slice on desktop dynamically previews the emotion's tier and name in the center hub and highlights its hierarchical branch. Moving away reverts to the selected emotion or default prompt after a debounced 250ms grace period.
  - **Touch & Mobile Optimization**:
    - Direct tap on any feeling (core, secondary, or tertiary) selects the emotion, loads its encouraging NIV scripture, and smoothly scrolls to the scripture card.
    - **Center Hub**: Tapping or clicking the center hub resets the selection.
    - **Responsive Scaling**: Fluid SVG viewBox scaling down to 320px mobile viewports with accessible ≥44px touch targets.
  - **Search & Filter**: Real-time feelings autocomplete search box filtering across all 130 emotions, displaying emotional paths and instant wheel navigation.
  - **Breadcrumbs Trail**: Interactive breadcrumb bar showing `Current Branch: Core › Secondary › Tertiary` with clickable chips to navigate the emotional hierarchy (selection reset is performed directly by tapping or clicking the wheel's center hub).
- **Dynamic Scripture Display Box**:
  - Displays selected verse text and citation. When no feeling is yet selected, a gentle welcome invitation card invites exploration ("Find Encouragement from God's Word").
  - Border accent, subtle shadow glow, and button styles adapt dynamically to the selected emotion's core color family.
  - Feeling badge chip displaying full hierarchical path (e.g. `Sad › Lonely › Abandoned`).
  - "Get Another Verse for '[Feeling]'" button cycles through multiple curated NIV 2011 verses with an active counter (e.g. `Verse 1 of 8`).
  - "Copy Verse" button with instant clipboard confirmation (`✓ Copied!`).
  - Direct deep link to practice the passage in the Scripture Memorizer (`/memory?ref=...&translation=niv2011`). Both desktop (`MemoryView`) and mobile (`PhoneMemoryView`) automatically detect query parameters on mount and on query change, executing `fetchVerse()` so all 6 memorization modes are immediately initialized with the selected feeling's verse.
  - Smoothly scrolls into view upon selection.
- **Accessible Categories Accordion**: Expandable grid below the wheel displaying all 130 feelings categorized under their 7 core families for fast browsing or screen reader accessibility.
- **Data Source**: `src/data/feelingsWheelData.js` containing 130 indexed emotion keys with pre-calculated radial geometry, hierarchical trees, and hundreds of verified modern NIV (2011) scriptures.

### 4.5 Mobile Scripture Memorizer Web App (`/memory/mobile` -> `src/views/PhoneMemoryView.vue`)
- **Mobile Route & Redirects**: Accessible at `biblestation.org/memory/mobile` (or `/memory/mobile`), linked from the mobile callout banner on `/memory` ("Using a mobile device? Switch to our mobile-friendly page!"). Visiting `/memory` on a mobile device automatically redirects to `/memory/mobile`, and legacy `/phonememory` and `/phone-memory` routes redirect to `/memory/mobile`.
- **Unified Site Experience & Navigation**:
  - Global `Navbar` with brand logo and responsive hamburger navigation menu is displayed at the top (`height: 64px; z-index: 100`), ensuring the mobile memory page feels completely cohesive with the rest of the website.
  - Global `AppFooter` is conditionally hidden (`v-if="!route.meta.isPhoneApp"`), preserving maximum vertical screen real estate for interactive typing and memory controls.
  - Safe-area insets (`env(safe-area-inset-bottom)`) integrated into layout padding for edge-to-edge mobile devices.
- **Top Mobile App Bar**:
  - Sticky glass-morphism header (`rgba(250, 250, 250, 0.95)`, `backdrop-filter: blur(12px)`) positioned at `top: 64px; z-index: 40` to seamlessly dock directly below the site navbar.
  - Interactive active-passage badge displaying current reference and translation pill (e.g. `Deuteronomy 31:6 · NIV`). Tapping opens the verse bottom sheet.
  - Compact action buttons for **Saved** (`SavedVersesDrawer.vue` with count badge), **Sync** (`SyncAccountModal.vue` with status dot), and **Change** (`.change-verse-btn`) providing immediate access to saved verses, cross-device sync, and the verse picker.
  - Practice card header includes **+ Save / Saved ✓** button and status selector (`Learning`, `Reviewing`, `Mastered`), sharing the same `useMemorySync.js` state, `localStorage` (`bible_station_memory_v1`), and Supabase `scripture_memory_progress` sync as desktop `/memory`.
- **Thumb-Friendly Horizontal Mode Switcher**:
  - Horizontally scrollable strip (`.mode-nav`) featuring 5 modes (`Vanish`, `Blanks`, `Word Choice`, `1st Letter`, `Type 1st`). ("Type Full" is intentionally omitted from the mobile view.)
  - Active pill highlighting in primary Accent Blue (`#2563eb`), full pill radius, and smooth tactile feedback.
- **Ergonomic Bottom Sheet Verse Drawer**:
  - Triggered by tapping "Change" or the verse reference tag.
  - Modal sheet animated from the screen bottom (`transform: translateY`) with backdrop blur and grab handle.
  - **Mode Toggle**: Seamlessly switch between "Bible Translation" (reference lookup + translation picker) and "Paste Custom Text" (title + custom textarea).
  - Automatically loads and closes on submission with inline validation banners.
- **Calibrated Phone Touch Practice Modes**:
  - Powered by shared composable `src/composables/useScriptureMemory.js`:
    1. **Vanish**: Large touch-friendly percentage pills (`0%`, `25%`, `50%`, `75%`, `100%`), 1.15rem Source Serif 4 typography, tap-to-reveal word interaction.
    2. **Fill in the Blanks**: Percentage selectors, 16px text input fields to prevent mobile browser auto-zoom, and instant "Check Answers" validation.
    3. **Word Choice**: Verse progress display with tappable slots, 5–7 plausible word option chips per slot with 44px+ touch targets and active scale states, error shake feedback, victory banner, and reset control.
    4. **First Letter**: Masked scripture hints with relaxed letter spacing, tap to toggle word peek.
    5. **Type First Letters**: Word-level first-letter challenge with "Show Next Word" hint button, error flash, and completion victory banner.
- **Local Storage Persistence**:
  - Automatically caches the user's active verse reference, translation, and mode into `localStorage` (`biblestation_phone_memory_v1`), allowing seamless resumption when re-opening the web app from a mobile home screen bookmark.

### 4.6 Read Through the Bible View (`/throughthebible` -> `src/views/ThroughTheBibleView.vue`)
- **Navigation Visibility**: Listed in `Navbar.vue` as `Read Through the Bible` and linked from `HomeView.vue`; page `<h1>` header is `"Read Through the Bible"`.
- **Top Status Bar**:
  - Always displays the **"Number of read-throughs"** status counter (`readThroughCount`).
  - Translation selector sharing the exact 13 translations and APIs (`src/utils/bibleApi.js`) used by the Scripture Memorizer, dynamically resizing its width to fit the full label of the currently selected translation.
  - Bookmarks drawer button, Cross-Device Sync button (`SyncAccountModal.vue`), and "Edit Progress" button.
- **Interactive Bible Progress Dashboard**:
  - Overall Bible progress bar (`%`, `X / 1,189 chapters`, `Y / 66 books`), Old Testament / New Testament split bars, and "Continue Reading" button pointing to the next unread chapter.
  - Filterable Book Explorer (`All Books`, `Old Testament`, `New Testament`, `Uncompleted Books`, search input) with per-book progress bars and expandable chapter grids to open any chapter or toggle individual chapters/books read. Selecting `Uncompleted Books` displays only books that are not yet completed in canonical Bible order.
- **Onboarding Wizard (`src/components/ThroughTheBibleOnboarding.vue`)**:
  - Appears on first visit (`!onboarded`), featuring a top quick-actions banner with **"Just starting? Start fresh"** (one-click zero-progress start) and **"Sign in to sync"** (opens `SyncAccountModal.vue` and automatically closes onboarding if the signed-in account is already onboarded), plus the 2-step form for past read-throughs and checking off books or individual chapters.
- **Chapter Guide & Dual-Mode Reader (`src/components/ChapterReaderModal.vue`)**:
  - **Pre-Reading Digest**: Displays the chapter's curated **Summary** and **Historical Context** (covering all 66 books and 1,189 chapters, lazy-loaded from `public/data/chapter-guides/<BOOK_ID>.json`) before reading.
  - **Reader Mode Toggle**: Allows switching anytime between **Verse-by-Verse** (one verse per page, bottom chapter progress bar, Previous/Next arrow buttons, Left/Right arrow key navigation) and **Full Chapter** (scrollable full-chapter view). **Position is preserved across mode switches (Web, iOS & Android)**: the reader keeps a single current verse — Verse-by-Verse sets it from the displayed verse, Full Chapter sets it from the top-most visible verse while scrolling — and switching modes opens the other view on that same verse (Full Chapter scrolls it to the top). Changing translation mid-chapter also keeps the current verse; opening a different chapter starts at verse 1 (or the requested resume verse).
  - **Bookmarking**: Users can bookmark/unbookmark any verse in either mode and manage saved verses in `src/components/BookmarksDrawer.vue`.
- **Completion Celebration Pop-up**:
  - Triggered when all 1,189 chapters (66 books) are completed, displaying *"Congratulations! You have completed your read-through of the Bible!"*, *"Times read: [N]"*, and a **"Read Again"** button that increments `readThroughCount` and resets current progress.
- **Cross-Device Sync (`src/utils/supabaseClient.js`, `src/composables/useThroughTheBible.js`, `supabase/schema.sql`)**:
  - Persists immediately to `localStorage` (`bible_station_ttb_v1`) and syncs automatically to Supabase (`through_the_bible_progress` table with RLS) when `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are configured and the user is signed in.
  - Uses singleton reactive state, single-registration auth/visibility listeners, sync-flushed preference watchers (so pulled translation/mode updates do not bump local `updatedAt`), and in-flight pull deduplication to automatically pull remote progress on page load, auth refresh, and tab/app resume.

---

## 5. Branching, Governance & CI/CD Deployment

### 5.1 Branching Strategy & Main Protection
- **Rule of Branch Isolation**: Never commit or push directly to `main` without explicit user permission.
- **Feature Branches**: All feature additions, bug fixes, refactors, and document changes must be developed on dedicated branches using semantic naming:
  - `feat/<feature-name>`: New user-facing or technical features
  - `fix/<bug-name>`: Bug fixes and performance patches
  - `docs/<doc-topic>`: Specification, README, and governance updates
  - `chore/<task-name>`: Tooling, dependency, and configuration changes
- **Merge Approval**: Merging into `main` requires explicit user review and approval after local verification.

### 5.2 GitHub Actions Workflow (`.github/workflows/deploy.yml`)
- Triggered on:
  - `push` to branch `main`
  - `workflow_dispatch` (manual trigger)
- Configuration:
  - Runner: `ubuntu-latest`
  - Node version: `20`
  - Build command: `npm ci && npm run build`
  - Output directory: `dist`
  - Actions used:
    - `actions/checkout@v4`
    - `actions/setup-node@v4`
    - `actions/configure-pages@v5`
    - `actions/upload-pages-artifact@v3`
    - `actions/deploy-pages@v4`

### 5.3 Custom Domain & Clean Direct URL Routing (No Hash Routing)
- **Custom Domain**: `biblestation.org` — configured via `public/CNAME` which Vite copies into `dist/` on every build, ensuring the custom domain setting persists across GitHub Pages deployments.
- **Vite Base**: `base: '/'` — the site is served from the root of the custom domain.
- **History Mode**: `createWebHistory(import.meta.env.BASE_URL)`
- **SPA Fallback Script**:
  - `public/404.html` captures the current path and query string, redirecting to the index with query parameter `?/...`. Uses `pathSegmentsToKeep = 0` since the custom domain serves from root (no subpath).
  - `index.html` inspects `window.location.search`, replaces URL history state before Vue Router initializes, delivering clean URL paths without visible hashtags or page reloads.

---

## 6. Reading Plans (Synced Across Web, iOS & Android)

### 6.1 Placement & Integration
- Embedded directly inside the **Read Through the Bible** section on the website (`/throughthebible` with a `Books & Chapters` / `Reading Plans` section switcher, plus `/reading-plans` redirect alias to `/throughthebible?tab=plans`) and inside the **Read Bible** tab on both iOS and Android apps.
- Checking off a chapter or day in a Reading Plan also marks those chapters read in **Through the Bible**.
- Opening any chapter from a Reading Plan launches the platform's existing Chapter Reader.

### 6.2 Pre-made Plans (9 Total, Zero Repeats)
All 9 plans cover every one of the 1,189 Bible chapters exactly once with zero repeats and balanced daily reading lengths:
- **Durations**: Bible in a Year (`365` days), Bible in 6 Months (`180` days), Bible in 2 Months (`60` days).
- **Styles per duration**:
  - **In Order (Canonical)**: Genesis 1 through Revelation 22.
  - **Chronological**: Historically ordered 147-segment sequence covering Job with the patriarchs, Davidic Psalms interleaved with 1–2 Samuel, prophets placed alongside Kings/Chronicles, harmonized Gospels, and Epistles woven into Acts.
  - **Traditional (OT + NT + Psalms/Proverbs)**: Three independent tracks (`OT` excluding Psalms/Proverbs, `NT`, and `PSA + PRO`) evenly distributed across the plan days with no repeated chapters.

### 6.3 Automatic & Custom Plan Builders
- **Automatic Plan**: Reads either **all unread chapters** (from Through the Bible progress) or the **full Bible**, ordered **In Order**, **Chronological**, or **Traditional**, over a user-chosen number of days. Displays a live pace preview before creation (e.g., `"About 5 chapters each day"`) alongside the total chapter count, days, and estimated reading minutes per day (no words/day figure is shown).
- **Traditional Distribution Algorithm (Premade & Automatic)**:
  1. Splits the candidate chapter pool (canonical order, excluding already-read chapters for `Unread Chapters`) into three tracks and assigns them sequentially in order: **Psalms & Proverbs (`PSA` + `PRO`)**, then **Old Testament** (excluding `PSA` + `PRO`), then **New Testament**.
  2. For each group (`M` chapters across `D` days), selects `M` day slots by picking days with the lowest current word count first, spreading tied days evenly (e.g., 10 chapters across 20 tied days → every other day), and incrementing each selected day's working word count by the group's **average words per chapter** (allowing a lighter day to be picked multiple times before a heavy day).
  3. Sorts the selected day slots chronologically (`Day 1 → Day D`), assigns the group's chapters in canonical order, and updates each day's **actual** word count using the real word weights of the assigned chapters before moving to the next group.
  4. Displays each day's chapters in `OT, NT, Psalms/Proverbs` order with zero repeats.
- **Custom Plan**: Allows selecting any subset of books (no full-Bible requirement), choosing the number of days, and selecting chapter ordering (**Bible Order** or **Chronological Order**) from the order menu. The pace preview displays the chapter count, days, and estimated reading minutes per day (without a words/day figure).

### 6.4 Chapter-Length Balancing Algorithm
- Uses exact NIV 2011 chapter word counts (`727,563` total words; range `29` words in Psalm 117 to `2,320` words in Psalm 119; median `583` words) generated by `scripts/generate_chapter_weights.py` and bundled identically in:
  - Web: `src/data/readingPlanData.js`
  - iOS: `Bible Station/Services/ReadingPlanData.swift`
  - Android: `app/src/main/java/org/biblestation/app/data/ReadingPlanData.kt`
- Deterministic contiguous partitioning (`balancePartition`) never splits a chapter across days, choosing the boundary that minimizes absolute deviation from `remainingWeight / remainingDays` (handling long chapters such as Psalm 119 or Numbers 7 gracefully).
- For tracks where `chapterCount < numDays` (such as NT or Psalms/Proverbs in a 365-day Traditional plan), `distributeEvenly` spreads chapters uniformly across the plan duration without repeating any chapter.

### 6.5 Plan Management (Delete & Catch Up)
- **Delete Any Plan**: Users can delete any reading plan—including unfinished plans and when only one plan exists—via a **Delete Plan** button on the active plan card as well as **Delete** controls inside the saved plans switcher (`plans.length > 1`). Deletion always requires explicit confirmation (styled in-app confirmation modal on Web; native alert dialog on iOS and Android) stating that chapters already marked read in **Through the Bible** remain marked read.
- **Catch Up**: When an active plan is behind schedule (its earliest incomplete day's scheduled date is before today), a **Catch Up to Day N** button appears on the active plan card. Activating it shifts `startDate` to `today - (firstUnreadDay - 1) days`, moves the day spotlight to that unread day, leaves completed items intact, and syncs via the existing `reading_plans_progress` payload without schema changes.

### 6.6 Supabase Sync Schema
Table `public.reading_plans_progress` (defined in `supabase/schema.sql`) with RLS policies for `select`, `insert`, and `update` scoped to `auth.uid() = user_id`:
- `user_id uuid primary key references auth.users(id) on delete cascade`
- `plans jsonb not null default '[]'::jsonb` (pre-made plans store `presetId` with empty `days` array and regenerate deterministically locally to minimize payload size; auto/custom plans store compact `["GEN:1", ...]` day arrays)
- `active_plan_id text default null`
- `updated_at timestamptz not null default now()`
- Local storage keys: `bible_station_plans_v1` (`localStorage` on web, `UserDefaults` on iOS, `SharedPreferences` on Android).

---

## 7. Spiritual Progress Insights ("Your Journey") & Streaks

### 7.1 Activity Log & Streak Algorithm
- Local storage key: `bible_station_activity_v1` (`{ activity: { "YYYY-MM-DD": { chapters, reviews } }, totalMemoryReviews, updatedAt }`).
- Supabase table `public.user_activity_progress` (in `supabase/schema.sql`) with RLS policies scoped to `auth.uid() = user_id`. Sync merges per-day using `max(local, remote)` so multi-device usage never loses active days.
- **Streak Rules**: Any day with `≥1` chapter read **or** `≥1` memory review counts as active. Includes **1 automatic grace day per ISO week (Mon–Sun)** that bridges a single missed day without incrementing the streak count. Tracks both `currentStreak` and `longestStreak` with encouraging, guilt-free copy.

### 7.2 Your Journey Screen (`/journey` -> `src/views/JourneyView.vue`, iOS `JourneyView.swift`, Android `JourneyScreen.kt`)
- Headline cards: **Day Streak** (with flame icon and best streak), **Chapters Read** (lifetime across read-throughs), and **Verses Mastered** (counting individual verses inside mastered ranges, e.g., `Psalm 23:1-6` = 6 verses).
- **Bible Completion** progress bar (`%`), **Books Completed** (`X / 66`), **Read Throughs**, **Memory Reviews**, and a calm 14-day rhythm strip.

---

## 8. Read-to-Memorize, Personal Study Bible & Translation Comparison

### 8.1 Multi-Select Verse Actions (`ChapterReaderModal.vue`, iOS `ChapterReaderView.swift`, Android `ChapterReaderScreen.kt`)
- In **Full Chapter** mode, tapping verses selects one or multiple verses and opens a floating action bar; in **Verse-by-Verse** mode, a compact action strip operates on the current verse.
- **Actions**: **Copy**, **Bookmark**, **Highlight** (5 colors: yellow, green, blue, pink, purple), **Memorize** (opens the selected passage directly in Memorize while preserving the current reader translation), **Share**, **Add Note**, and **Compare Translations**.

### 8.2 Highlights, Verse Notes & Chapter Reflections ("My Study Bible")
- Local storage key: `bible_station_study_v1`. Supabase table `public.study_notes_progress` (`highlights`, `notes`, `reflections`, `tags`, `updated_at`) with RLS policies and per-item `updatedAt` merge using `deleted: true` tombstones.
- Highlights render across all translations in both reader modes. Verse notes and chapter reflections support custom tags.
- **My Study Bible** (`/notes` -> `StudyBibleView.vue`, iOS `StudyBibleView.swift`, Android `StudyBibleScreen.kt`) provides full-text search and filters by type, highlight color, tag, and book, with one-tap deep linking back into the chapter reader.

### 8.3 Translation Comparison (`CompareTranslationsModal.vue`, `src/utils/textDiff.js`)
- Vertically stacks the selected passage across chosen translations (defaults to NIV, ESV, KJV, NLT, NASB, CSB; toggleable across all 13).
- Uses word-level LCS diffing (`diffVerseWords`) to optionally highlight wording differences against a chosen base translation, with per-translation **Copy** and **Memorize** actions.

---

## 9. Today Dashboard (iOS & Android Only), Personalization & Reading History

### 9.1 Today Dashboard (Native Mobile Only)
- First tab (`Today`) on iOS (`TodayView.swift`) and Android (`TodayScreen.kt`), omitted from the website.
- Displays time-of-day greeting (with optional display name), formatted date, streak badge (linking to Your Journey), **Today's Reading** card from the active reading plan (or last-read fallback), **Scripture Memory** card with due count and **Start Review**, quick actions (**Memorize** / **Read Chapter**), and **Recently Read** strip.

### 9.2 Personalization & Reading Settings (`/settings` -> `SettingsView.vue`, iOS & Android `SyncAndSettingsSheet`)
- Local key: `bible_station_settings_v1`. Synced to Supabase `public.profiles` (`user_id`, `display_name`, `settings jsonb`, `updated_at`) with RLS.
- **Themes**: `System`, `Light`, `Dark`, **Sepia** (`#f4ecd8`), and **OLED Black** (`#000000`).
- **Accent Colors**: 6 presets (`indigo`, `teal`, `sage`, `rose`, `amber`, `slate`).
- **Reader Typography**: Font family (`Serif` / `Sans`), 5 font sizes (`1..5`), and 3 line spacings (`compact`, `normal`, `relaxed`).
- **Pre-Reading Guide Toggle**: `autoShowChapterGuide` (default `true`); turning it off jumps straight into Scripture text while keeping the `Context` button accessible.

### 9.3 Reading History
- Stores the last 30 visited chapters (`readingHistory` inside `profiles.settings`, merged across devices by newest `visitedAt`) and displays a **Recently Read** strip in Read Through the Bible (and Today on mobile).

---

## 10. Bible-Wide Search (`/search` -> `SearchView.vue`, iOS `SearchView.swift`, Android `SearchScreen.kt`)

- Full-text keyword and exact-phrase search (`src/utils/bibleSearch.js`, `BibleSearchService.swift`, `BibleSearchService.kt`) with ranking (exact phrase > tight word proximity > canonical order) and highlighted snippet terms.
- **Filters**: Old/New Testament, specific book, exact phrase (or `"quoted"` queries), translation (all 13: NIV 2011/1984 offline everywhere; downloaded translations offline on iOS/Android; other translations online via bolls.life `/v2/find/`), and **Saved Verses Only** (searches Saved Memory Verses, Bookmarks, and Highlights).
- **Result Actions**: **Read** (jumps to chapter & verse), **Memorize** (preserves translation), **Copy**, and **Compare Translations**.

---

## 11. Recite from Memory (iOS & Android Only), Chapter Memorization & Weak Words

### 11.1 Recite from Memory — 6th Mode (Native Mobile Only)
- Uses native speech recognition (`SFSpeechRecognizer` + `AVAudioEngine` on iOS with mic/speech Info.plist descriptions; `SpeechRecognizer` + `RECORD_AUDIO` on Android).
- Word-level Levenshtein alignment tolerant of common homophones and fillers; renders wrong words as ~~said~~ **expected**, displays accuracy % and word counts, and records accuracy history (`SavedVerse.reciteHistory`).
- Practices one verse at a time (multi-verse passages and chapters step verse-by-verse with Previous/Next controls), with hide/show passage, reveal next word, and graceful error/permission fallbacks. Recite misses are intentionally excluded from `SavedVerse.weakWords`.

### 11.2 Chapter Memorization (`ChapterMemorizerModal.vue`, iOS `ChapterMemorizeSheet.swift`, Android `ChapterMemorizeSheet.kt`)
- Progressive cumulative learning: pick any book, chapter, and translation, then advance through Stage 1 (v. 1) → Stage 2 (vv. 1–2) → … → full chapter, launching any stage directly into the practice modes.

### 11.3 Practice Weak Words (`WeakWordsMode.vue`, iOS `WeakWordsModeView.swift`, Android `WeakWordsModeView.kt`)
- Tracks per-word miss counts from non-Recite practice modes in `SavedVerse.weakWords` (synced inside `scripture_memory_progress.saved_verses`) and blanks out the words missed most often, decrementing counts as the user masters them.
- **Em-Dash / En-Dash Tokenization**: Words joined by em-dashes (`—`) or en-dashes (`–`) (e.g. `touched—this` in 1 John 1:1) are split into two separate word tokens across all Scripture Memory modes.
- **Daily Review Eligibility**: Only `maintaining` and `mastered` verses are scheduled in Today's Review (`learning` verses are excluded until ready for spaced review).
- **Create Account Form**: Includes optional display name, email validation, password visibility toggle, minimum 8-character strength checks, and required confirm-password matching.

---

## 12. Study Resources (Cross-References, Parallel Passages & Study Questions)

### 12.1 Cross-References (`CrossRefsModal.vue`, `public/data/cross-refs/<BOOK>.json`)
- Powered by the public-domain OpenBible.info dataset (153,313 links across 29,238 verses in all 66 books, bundled offline on iOS & Android and lazy-loaded per book on Web).
- Accessible from the reader verse action bar (**Cross-Refs**), displaying live verse text previews in the active translation with one-tap navigation.

### 12.2 Parallel Passages (`ParallelPassagesModal.vue`, `src/data/parallelPassages.js`)
- 46 curated parallel account groups spanning the four Gospels, 1–2 Samuel / 1–2 Kings ↔ 1–2 Chronicles, Ten Commandments, Psalm 18 ↔ 2 Samuel 22, and prophetic parallels.
- Displays a **Parallels** pill on the Chapter Guide (Summary & Historical Context) screen whenever the active chapter belongs to a parallel group (hidden during regular reading views), opening a side-by-side (desktop) or stacked (mobile) comparison with direct chapter navigation.

### 12.3 Study & Reflection Questions (`public/data/study-questions/<BOOK>.json`)
- 3 hand-crafted, chapter-specific discussion and reflection questions for every one of the 1,189 Bible chapters (3,567 questions total), **off by default** (`settings.showStudyQuestions = false`) and enabled in Settings.
- Rendered at the end of each chapter in the reader with a direct **Journal Answers** action opening the Chapter Reflection editor.

---

## 13. Community Features (`/community` -> `CommunityView.vue`, iOS `CommunityView.swift`, Android `CommunityScreen.kt`)

### 13.1 Supabase Schema (`supabase/community.sql` & `supabase/schema.sql`)
- Tables: `public.community_groups` (`reading` | `memory` | `accountability`), `public.community_members`, and `public.shared_collections`, with RLS policies and `security definer` RPCs (`create_community_group`, `join_community_group`, `create_shared_collection`, `get_shared_collection`).

### 13.2 Group Types & Shared Collections
- **Family / Group Reading Plans (`reading`)**: Share a reading plan (copied from an existing plan or pre-made plan) via a 6-character invite code; members check off daily chapters (syncing with Through the Bible) and view each other's daily status and overall progress.
- **Scripture Memory Groups (`memory`)**: Share verses into a group list, import any group verse into personal Saved Verses, and view a friendly encouragement board of unique verses mastered and streaks.
- **Accountability Partners (`accountability`)**: 2-member partnership (enforced server-side) displaying each partner's streak, whether they were in the Word today, and daily chapters/reviews.
- **Shared Verse Collections**: Bundle selected Saved Verses into a shareable 6-character code; anyone signed in can preview and import individual verses or the full collection.

### 13.3 Deduplicated Mastered Verse Counting
- `countMasteredVerses` deduplicates individual verse keys (`BOOKID:chapter:verse`) across all mastered passages (e.g., `Psalm 1:1-4` + `Psalm 1:2` counts as **4** unique verses, not 5) and expands full-chapter references using exact 1,189-chapter verse counts (`src/data/chapterVerseCounts.js`, `chapter_verse_counts.json` on iOS/Android — e.g., `1 John 1` expands to all **10** verses and deduplicates with `1 John 1:9`).
