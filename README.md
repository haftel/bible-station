# Bible Station 📖

**Bible Station** is a modern Single Page Application (SPA) built with **Vue 3** and **Vite**, designed to help believers hide God's word in their hearts and find biblical encouragement for every season of life.

Live Site: [https://biblestation.org](https://biblestation.org)

---

## ✨ Features

- **🌐 Single Page Application with Global Navigation**: Fast, smooth client-side routing across all sections with clean direct URLs (`Home`, `Bible` dropdown for `Read` / `Memorize` / `Search`, `Community`, and signed-in `Journey`), appearance switcher, and `/settings`. (`/devotionals` and `/verses-for-feelings` remain live by direct URL.)
- **🏠 Home & Welcome**: Overview of the mission, quick feature access cards, and inspiring hero scripture banner.
- **📜 Devotionals**: Thoughtful devotional reflections and scripture applications, paginated (10 per page) with shareable deep links to individual posts.
- **🧠 Scripture Memory Tool**: Interactive scripture memorization suite with whole chapter and single verse/range support (e.g., `1 John 1`, `Psalm 23`, `John 3:16`), a dedicated segmented mode switcher separating **Bible Translation** lookup from **Paste Custom Text** for maximum discoverability, and searchable translation selector (instant search by full name or abbreviation e.g. NASB, KJV with helper actions for unlisted translations). Automated clean text fetching (sanitized of verse numbers, section headings, Strong's concordance tags, and footnote markers) for **New International Version (NIV, default)**, **New International Version (NIV - 1984)**, **New American Standard Bible (NASB - 1995)**, **King James Version (KJV)**, **American Standard Version (ASV)**, alongside ESV, CSB, NKJV, NLT, NET, AMP, WEB, BBE and Custom text paste, offering a responsive practice mode switcher (desktop tabs and mobile dropdown) and 6 distinct practice modes:
  1. **Vanish Mode**: Eraser slider (0% to 100%) with interactive click-to-reveal word blanks.
  2. **Fill in the Blanks**: Customizable blank percentage (25% to 100%) with automated answer validation and visual feedback.
  3. **Word Choice Mode**: Contextual multiple-choice challenge where each word slot presents 5–7 grammatically matched options (matching part of speech, verb tense/form, pronoun case, noun number, capitalization, and punctuation) to rebuild the verse sequentially.
  4. **First Letter Mode**: Displays initial letters with word length placeholders and hover tooltip cheats.
  5. **Type Full Mode**: Letter-by-letter live comparison typing engine with color-coded feedback, memory challenge toggle, and mobile virtual keyboard support.
  6. **Type First Letters Mode**: Type only the first letter of each word to reveal it with mobile software keyboard support — incorrect guesses flash red without showing the answer, with a "Show Next Word" hint button for when you're stumped.
  7. **Smart Scripture Review & Saved Verses (Supabase Sync)**: Spaced repetition (SM-2 / Anki-style) with a **Today's Review** card, **Again / Hard / Good / Easy** recall ratings, automatic `Learning` / `Maintaining` / `Mastered` status progression, completed practice mode tracking, **Chapter Memorization** (progressive cumulative stages), **Practice Weak Words**, and cross-device sync via `localStorage` and Supabase. (iOS & Android also include **Recite from Memory** speech recognition mode.)
- **📈 Your Journey (`/journey`)**: Encouraging spiritual progress dashboard tracking daily streaks (with 1 automatic grace day per week), lifetime chapters read, individual verses mastered (counting each verse inside mastered ranges), Bible completion %, books completed, read-throughs, and memory reviews.
- **🕊️ Feelings Wheel & Scripture for Every Season**: Comprehensive standard Feelings Wheel displaying all 3 concentric tiers simultaneously (7 core emotions &rarr; 41 secondary feelings &rarr; 82 deeper sub-feelings) mapping 130 emotions to verified NIV (2011) encouragement scriptures. Features rich center hub hover inspection with tier and feeling details, direct one-click/one-tap feeling selection, customizable wheel sizing controls (Standard 640px, Large 860px, Extra Large 1000px with persistent user preferences, automatically hidden on mobile screens for clean viewport fitting), large-screen container scaling (up to 1200px), expanded outer tier geometry (+20% radial depth) with high-contrast text outlines and hover magnification, instant real-time feelings search, clickable breadcrumb navigation, dynamic core-themed verse cards with multi-verse cycling, one-click copy, direct Scripture Memorizer practice links with automatic verse pre-loading, and an accessible categorical browse view.
- **📱 Mobile Scripture Memorizer Web App (`/memory/mobile`)**: Dedicated mobile phone web app experience designed specifically for smartphones. Accessible via direct URL (`biblestation.org/memory/mobile`, with `/phonememory` and mobile visits to `/memory` automatically redirecting there) or via the mobile-friendly link on `/memory`, featuring:
  - Unified site navbar with responsive hamburger navigation menu for seamless cross-site navigation.
  - Sticky mobile toolbar with passage reference badge and instant "Change Verse" bottom sheet trigger.
  - Ergonomic slide-up bottom sheet drawer with translation selection, reference lookup, and custom text pasting.
  - Thumb-friendly horizontal mode switcher for 5 memory modes (Vanish, Blanks, Word Choice, 1st Letter, Type 1st).
  - Touch-optimized interaction design (16px inputs to prevent iOS browser zoom, 44px+ touch targets, seamless mobile virtual keyboard typing, and celebration dismiss).
  - Local storage persistence to automatically save and restore the last practiced verse across visits, plus **Saved Verses** drawer and **Cross-Device Sync** to keep memorized verses and progress synced with desktop `/memory`.
- **📖 Read Through the Bible (`/throughthebible`)**: Digestible book-by-book, chapter-by-chapter Bible reading tracker featuring:
  - **Pre-Reading Chapter Guides**: Curated chapter-by-chapter summaries and historical context across all 66 books (1,189 chapters) before reading (can be turned off in Settings while keeping `Context` accessible anytime).
  - **Dual Reading Modes**: Toggle seamlessly between **Verse-by-Verse** (one verse per page, bottom progress bar, arrow buttons + Left/Right keyboard navigation) and **Full Chapter** reading, with verse bookmarking in both modes. Your place is kept when switching modes (the current verse in Verse-by-Verse becomes the top of Full Chapter, and vice versa).
  - **Multi-Select Verse Actions & Read-to-Memorize**: Select one or more verses while reading to **Copy**, **Bookmark**, **Highlight** (5 colors), **Memorize** (opens directly in Scripture Memory preserving the translation), **Share**, **Add Note**, **Compare Translations** (stacked view across all 13 translations with word-level difference highlighting), or view **Cross-References**.
  - **My Study Bible (`/notes`)**: Searchable personal study library for all highlights, verse notes, chapter reflections, and custom tags, synced across devices via Supabase (`study_notes_progress`).
  - **Study Resources**: Verse **Cross-References** (153k+ OpenBible.info links with live previews), **Parallel Passages** (46 Gospel & Old Testament parallel groups on the Chapter Guide), and opt-in **Study & Reflection Questions** for all 1,189 chapters (enable in Settings).
  - **Personalization & Reading History (`/settings`)**: Synced reading settings (`profiles` table) including **Sepia** and **OLED Black** themes, 6 custom accent colors, adjustable font family/size/line spacing, an option to skip the pre-reading summary/context card, and a **Recently Read** history strip.
  - **Progress Tracking & Onboarding**: Interactive overall, OT/NT, and per-book progress bars, a filterable Book Explorer (`All Books`, `Old Testament`, `New Testament`, `Uncompleted Books`, plus search), quick **"Start fresh"** or **"Sign in to sync"** onboarding options alongside initial setup for past read-throughs and already-read books/chapters, an always-visible **"Number of read-throughs"** counter, and a completion celebration pop-up with **"Read Again"** reset.
  - **Dynamic-Width Translation Selector**: Switch between 13 Bible translations with a selector pill that automatically adjusts its width to display the full selected translation name.
  - **Cross-Device Sync (Supabase)**: Instant local storage persistence with optional Supabase account sync across computers and phones, automatically pulling updates on load and when returning to the tab or app.
  - **Reading Plans**: Pre-made (365/180/60-day In Order, Chronological, and Traditional), **Automatic** (Unread or Full Bible in **In Order**, **Chronological**, or **Traditional** order with zero repeats and no already-read chapters), and **Custom** book-subset plans with length-balanced daily schedules, estimated reading time, shared group plan creation, delete confirmation, **Missed Reading Options** catch-up tools, and Supabase sync.
- **🔍 Bible-Wide Search (`/search`, iOS & Android)**: Full-text keyword and exact-phrase search across Scripture (offline NIV everywhere, downloaded translations offline on mobile, online bolls.life for other translations) or your Saved Verses/Bookmarks/Highlights, with Testament, book, translation, and exact-phrase filters, plus one-tap Read, Memorize, Copy, and Compare actions.
- **🤝 Community (`/community`, iOS & Android)**: Family/group reading plans, Scripture memory groups, 2-person accountability partnerships, and shareable verse collections synced via Supabase (`supabase/community.sql`).

---

## 🛠️ Technology Stack

- **Framework**: [Vue 3](https://vuejs.org/) (Composition API, `<script setup>`)
- **Build Tool**: [Vite](https://vitejs.dev/)
- **Routing**: [Vue Router 4](https://router.vuejs.org/) (HTML5 Web History with lazy-loaded route chunks & SPA fallback for GitHub Pages)
- **Icons**: [`@lucide/vue`](https://lucide.dev/)
- **Typography**: Self-hosted [`@fontsource-variable/nunito`](https://fontsource.org/) and [`@fontsource-variable/source-serif-4`](https://fontsource.org/)
- **Styling**: Vanilla CSS with CSS Custom Properties, `light-dark()` color tokens, and Light / System / Dark theme switching
- **CI/CD**: GitHub Actions deploying to **GitHub Pages** on commits to `main`

---

## 📂 Project Structure

```text
bible-station/
├── .github/
│   └── workflows/
│       └── deploy.yml            # Automated GitHub Pages CI/CD workflow
├── public/
│   ├── 404.html                  # SPA redirect handler for GitHub Pages deep linking
│   ├── CNAME                     # Custom domain config (biblestation.org)
│   ├── data/
│   │   ├── chapter-guides/       # Per-book chapter summaries & historical context JSONs (66 books, 1,189 chapters)
│   │   ├── cross-refs/           # Per-book OpenBible.info cross-reference JSONs (153k+ links)
│   │   ├── study-questions/      # Per-book study & reflection questions JSONs (1,189 chapters)
│   │   └── translations/         # Local NIV 2011 & NIV 1984 Bible JSON datasets
│   ├── Dark.png                  # Dark-mode favicon
│   ├── Light.png                 # Light-mode favicon
│   └── favicon.svg               # Legacy SVG bible icon favicon
├── src/
│   ├── assets/
│   │   └── styles/
│   │       └── main.css          # Light/Dark/Sepia/OLED & accent color tokens, fonts, reset & utilities
│   ├── components/
│   │   ├── Navbar.vue            # Global top navigation bar (Bible dropdown, Community, Journey, Settings)
│   │   ├── ChapterReaderModal.vue # Dual-mode reader with verse actions, highlights, notes, cross-refs, parallels & study questions
│   │   ├── CompareTranslationsModal.vue # Stacked translation comparison with word-level diff highlighting
│   │   ├── CrossRefsModal.vue    # Live verse cross-references viewer
│   │   ├── ParallelPassagesModal.vue # Gospel & OT parallel accounts viewer
│   │   ├── NoteEditorModal.vue   # Verse note & chapter reflection editor with custom tags
│   │   ├── TodaysReviewCard.vue  # Smart Scripture Review due-verse summary card
│   │   ├── ReviewSessionModal.vue # SM-2 spaced repetition review modal
│   │   ├── ChapterMemorizerModal.vue # Progressive cumulative chapter memorization
│   │   ├── WeakWordsMode.vue     # Practice weak words mode
│   │   ├── ReadingPlansPanel.vue # Reading plans dashboard, missed-reading options & shared group creation
│   │   ├── CreateReadingPlanModal.vue # Automatic & Custom plan builder with shared group toggle
│   │   ├── SyncAccountModal.vue  # Sign In & Create Account modal (email, strength check, confirm password)
│   │   ├── VerseLandscape.vue    # Procedural SVG landscape backdrop for Home featured scripture card
│   │   └── AppFooter.vue         # Global application footer
│   ├── composables/
│   │   ├── useScriptureMemory.js # Core scripture memory engine
│   │   ├── useMemorySync.js      # Saved verses, SRS scheduling & Supabase sync
│   │   ├── useThroughTheBible.js # Bible reading progress, bookmarks & Supabase sync
│   │   ├── useReadingPlans.js    # Reading plan CRUD, catch-up & Supabase sync
│   │   ├── useActivity.js        # Daily activity log, streaks & Supabase sync
│   │   ├── useStudyNotes.js      # Highlights, verse notes, chapter reflections, tags & Supabase sync
│   │   ├── useSettings.js        # Themes, accent colors, typography, guide/question toggles & reading history
│   │   └── useCommunity.js       # Groups, accountability partners & shared collections
│   ├── data/
│   │   ├── devotionalsData.js    # Devotional articles data
│   │   ├── feelingsWheelData.js  # Standard 3-tier feelings taxonomy (130 emotions) & verified NIV 2011 scriptures
│   │   ├── feelingsData.js       # Base feelings categories and 240 modern NIV scripture texts
│   │   ├── parallelPassages.js   # 46 curated Gospel & OT parallel passage groups
│   │   └── readingPlanData.js    # Pre-made plan definitions, chapter weights & chronological segments
│   ├── utils/
│   │   ├── bibleApi.js           # 13 translations, book metadata, reference parser & chapter fetcher
│   │   ├── bibleSearch.js        # Bible-wide full-text & phrase search engine
│   │   ├── readingPlanGenerator.js # Length-balanced plan generator & missed-reading calculator
│   │   ├── srs.js                # SM-2 spaced repetition scheduler, deduplicated mastered verse counter & streak math
│   │   ├── textDiff.js           # Word-level LCS diffing for Translation Comparison
│   │   └── supabaseClient.js     # Optional Supabase client bootstrap
│   ├── router/
│   │   └── index.js              # Vue Router configuration
│   ├── views/
│   │   ├── HomeView.vue          # Landing page & featured scripture hero
│   │   ├── ThroughTheBibleView.vue # Through the Bible & Reading Plans (/throughthebible)
│   │   ├── MemoryView.vue        # Interactive scripture memorizer & Smart Review (/memory)
│   │   ├── PhoneMemoryView.vue   # Dedicated mobile web app scripture memorizer (/memory/mobile)
│   │   ├── SearchView.vue        # Bible-wide search (/search)
│   │   ├── StudyBibleView.vue    # My Study Bible — highlights, notes & reflections (/notes)
│   │   ├── JourneyView.vue       # Your Journey spiritual progress insights (/journey)
│   │   ├── CommunityView.vue     # Groups, accountability partners & shared collections (/community)
│   │   ├── SettingsView.vue      # Reading personalization, themes & toggles (/settings)
│   │   ├── DevotionalsView.vue   # Devotionals feed (/devotionals, unlisted)
│   │   └── VersesForFeelingsView.vue # Feelings wheel (/verses-for-feelings, unlisted)
│   ├── App.vue                   # Root application component
│   └── main.js                   # Application entrypoint
├── supabase/
│   ├── schema.sql                # Full Supabase schema (progress, memory, plans, activity, study notes, profiles, community)
│   └── community.sql             # Standalone Phase 8 Community tables, RPCs & RLS policies
├── GEMINI.md                     # AI Agent Constitutional Rules & Guidelines
├── index.html                    # HTML entry point with SPA redirect decoder
├── package.json                  # Project dependencies and npm scripts
├── spec.md                       # Comprehensive Application Specification
├── vite.config.js                # Vite build and path alias configuration
└── README.md                     # Project documentation
```

---

## 🚀 Getting Started

### Prerequisites
- Node.js (version 20.x recommended)
- npm (version 10.x or higher)

### Fonts & Icons
- **Nunito Variable** (`@fontsource-variable/nunito`) and **Source Serif 4 Variable** (`@fontsource-variable/source-serif-4`) are bundled locally via npm (no external Google Fonts requests required).
- **Lucide Icons** (`@lucide/vue`) are bundled locally for UI and navigation iconography.

### Installation

```bash
# Clone the repository
git clone git@github.com:haftel/bible-station.git
cd bible-station

# Install dependencies
npm install
```

### Development Server

```bash
# Start local development server with Hot Module Replacement (HMR)
npm run dev
```

### Production Build

```bash
# Compile and optimize for production
npm run build

# Locally preview the production build
npm run preview
```

---

### Cross-Device Sync & Community Setup (Optional — Supabase)

To sync reading progress, reading plans, saved memory verses & spaced repetition schedules, streaks & activity, personal highlights/notes/reflections, reading settings & history, and Community features across Web, iOS, and Android:
1. Create a free project at [supabase.com](https://supabase.com).
2. Open the **SQL Editor** in Supabase and run [`supabase/schema.sql`](supabase/schema.sql) (which includes `through_the_bible_progress`, `scripture_memory_progress`, `reading_plans_progress`, `user_activity_progress`, `study_notes_progress`, `profiles`, and the Community tables/RPCs from [`supabase/community.sql`](supabase/community.sql)).
3. Copy your Project URL and `anon` public key from **Project Settings → API**:
   - For local development, create a `.env.local` file with `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
   - For GitHub Pages deployment, add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` as **Repository Secrets** in GitHub (**Settings → Secrets and variables → Actions**).

---

## 🌿 Contribution & Branching Workflow

To maintain production stability on `main`:
1. **Never commit directly to `main` without explicit user permission.**
2. Always create and work on a dedicated branch:
   ```bash
   git checkout -b feat/your-feature-name
   # or fix/..., docs/..., chore/...
   ```
3. Run and verify local builds (`npm run build`).
4. Update `spec.md` and `README.md` concurrently.
5. Request review and permission before merging into `main`.

---

## 🚢 Deployment (GitHub Pages)

Deployments are fully automated via GitHub Actions on every commit to the `main` branch.

1. The pipeline (`.github/workflows/deploy.yml`) checks out the code, runs on Node.js 20, executes `npm ci` and `npm run build`.
2. The generated production assets in `dist/` are packaged and published to GitHub Pages.
3. Clean deep links (such as `/devotionals` and `/memory`) are supported seamlessly using the `404.html` SPA routing fallback.
4. The custom domain `biblestation.org` is preserved across deploys via the `public/CNAME` file.

---

## 📅 Reading Plans (Cross-Device Sync)

Available inside **Read Through the Bible** (`/throughthebible` → **Reading Plans** tab, or `/reading-plans`) on the website and inside the **Read Bible** tab on both the iOS and Android apps:

- **9 Pre-made Plans** (all 1,189 chapters, zero repeats, balanced by chapter word count): **Bible in a Year (365d)**, **Bible in 6 Months (180d)**, and **Bible in 2 Months (60d)** — each in **In Order**, **Chronological**, and **Traditional** (OT + NT + evenly spaced Psalms & Proverbs) styles.
- **Automatic Plan Creator**: Build a length-balanced plan from **unread chapters** or the **full Bible**, ordered canonically, chronologically, or traditionally, with a live daily pace preview (chapters/day and estimated minutes/day).
- **Custom Plan Creator**: Pick any subset of books, choose your duration, and optionally sort chosen chapters in **Bible Order** or **Chronological Order**.
- **Shared Group Plans**: Any created plan can optionally be shared immediately as a **Community Group Reading Plan** with a unique 6-character invite code.
- **Two-Way Progress**: Checking off chapters or days in a Reading Plan also marks them read in Through the Bible.
- **Plan Management**: Delete any reading plan (even unfinished or your sole active plan) with a confirmation dialog that preserves Through the Bible read marks, and use **Missed Reading Options** anytime previous days have unread chapters to read both today, shift dates, or redistribute unread chapters.
- **Cloud Sync**: Run the `reading_plans_progress` SQL block in `supabase/schema.sql` inside your Supabase project's SQL Editor to enable sync across web, iOS, and Android.

---

## 📋 Governance & Specifications

- **[spec.md](spec.md)**: Exhaustive functional and technical specification detailing all system behavior, components, and game algorithms.
- **[GEMINI.md](GEMINI.md)**: Constitutional rules and operational mandates governing AI coding agents on this codebase.

---

## 📄 License

&copy; 2026 Bible Station. All Rights Reserved.