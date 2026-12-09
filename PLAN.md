# Build plan: Campaign Monitor (Appfuxion take-home, Mobile track)

This file is the shared plan for building this project. Each step says what it builds and how
we know it's done. We work through the steps in order, review each one, and update this file
when the plan changes.

**Deadline:** Wednesday 10 December 2026, 23:59. Aim to submit by 20:00 to leave a buffer.

---

## 1. What we're building

The assessment describes a multi-tenant notification platform. Companies (**tenants**: banks,
airlines, shops) send **campaigns** (one message template, one channel, a CSV of recipients) by
Email, SMS or Push. Providers are unreliable (15–25% of send attempts fail) and rate-limited
(100 sends/min per channel).

**Our app is for the platform's own operations staff**, the on-call people who watch *every*
tenant's campaigns and need to know when one is going wrong. It is not a customer-facing app.

### Deliverables (Mobile Frontend track, non-junior)

| Part | What | Where |
|---|---|---|
| Part 0 | `ENGINEERING_NOTES.md`: decisions, scaling, failure scenarios, limits, production changes, AI use. **Heavily graded.** | repo root |
| Part 2 | The React Native app: Features 1, 2 and 3 (Feature 3 is required, since this isn't a junior submission) | this repo |
| Part 5 | System design for the **whole platform** (Word document + architecture diagram), with a mobile section | `docs/` |
| Submission | Public repo, README with run instructions, the two documents | GitHub |

### Part 2 requirements → where each one is built

| Requirement | Step |
|---|---|
| F1 Live dashboard of active campaigns (Sent / Failed / Pending) | 4 |
| F1 Pull-to-refresh | 4 |
| F1 Colour status (green HEALTHY, red HIGH_FAILURE, plus our amber AT_RISK) | 3, 4 |
| F2 Preview screen: title, body, optional rich media as a system push | 7 |
| F2 Different screen widths and collapsed/expanded states | 7 |
| F3 Local notification when failure rate > 20% | 8 |
| F3 Biometric lock before the app opens | 9 |
| Networking: standard library with typed JSON parsing | 3 |
| State management: a modern architecture (we use MVVM) | 3–4 |
| Offline: local DB caches the campaign list | 3 |

---

## 2. Decisions already made

- **Android first.** Everything is built and checked on the Android emulator. iOS is checked
  at the end if there's time (step 11).
- **Expo SDK 58** (React Native 0.88, React 19, TypeScript strict), run as a **development
  build** (`npx expo run:android`), not Expo Go.
- **A mock server is our backend and our simulator** (step 2). A control panel lets anyone
  force failures, outages, slow responses and errors during a demo.
- **Health levels.** Failure rate = `failed / (sent + failed)`, i.e. final failures among the
  recipients processed so far. Thresholds live in one constants file.

  | Level | Failure rate | UI | Alert |
  |---|---|---|---|
  | HEALTHY | < 15% | green + check icon | no |
  | AT_RISK | 15–20% | amber + triangle icon | no |
  | HIGH_FAILURE | > 20% | red + alert icon | yes, once per crossing |

- **Look:** our own neutral design system, a calm light console. Inter for text, Space Grotesk
  for headings, greys everywhere except the status colours. Mockups:
  https://claude.ai/artifact/Ez7AD9gYEaoF5U1r1B5wsj (a clickable prototype; start from Lock).
- **Git:** commits as `ajoshua738 <adrianjoshua738@gmail.com>` in this repo only. One commit per
  step (more if a step is big), each with a title and a description. Push after the step is
  reviewed. Comments only where the code doesn't explain itself.

### Stack

| Layer | Library | Android equivalent |
|---|---|---|
| Navigation | expo-router (typed routes, deep links) | Navigation component |
| Server state | @tanstack/react-query (cache, polling, retry, refetch on reconnect) | Repository + StateFlow |
| App state | zustand | shared ViewModel |
| HTTP | axios | Retrofit + OkHttp |
| JSON validation | zod (one schema shared by the app and the mock server) | Gson data classes |
| Offline DB | expo-sqlite with SQLCipher encryption | Room |
| Secrets | expo-secure-store | Keystore / EncryptedSharedPreferences |
| Connectivity | @react-native-community/netinfo | ConnectivityManager |
| Biometrics | expo-local-authentication | BiometricPrompt |
| Notifications | expo-notifications | NotificationManager |
| Hide from app switcher | expo-screen-capture | FLAG_SECURE |
| Lists | @shopify/flash-list | RecyclerView |
| Images | expo-image | Glide |
| Animation / shimmer | react-native-reanimated | Shimmer |
| Tests | jest-expo, @testing-library/react-native (Maestro if time allows) | JUnit / Espresso |
| Mock server | Node + TypeScript, Fastify, zod | — |

Every library goes in with `npx expo install` so its version matches SDK 58. If one doesn't
fit, we discuss the swap before making it.

### Architecture (MVVM)

```
Screen (View)  ──uses──▶  useXxxViewModel() hook  ──uses──▶  campaignRepository
 src/app/...               src/features/*/            src/data/
                           derived UI state,           offline-first:
                           actions                     API → SQLite → UI
                                                         │          │
                                                   api client    SQLite DAO
                                                   (axios+zod)   (encrypted)
```

- **Screens** only render and forward user actions.
- **ViewModel hooks** combine React Query state with derived values (health, filters,
  "stale since") and expose actions.
- **The repository** decides where data comes from: network first, and on failure the cached
  copy with its timestamp.
- **Pure logic** (health calculation, alert crossing detection) lives in plain functions with
  unit tests.

### Repo layout (target)

```
src/
  app/            routes: (lock gate), index (list), campaign/[id], preview, settings
  features/       campaigns/, preview/, alerts/, security/, settings/: ViewModels + components
  data/           api/ (client, errors), db/ (DAO, migrations), repository, schemas
  ui/             theme tokens, shared components (Card, StatusChip, Banner, Skeleton…)
  lib/            pure helpers (health, format, time)
mock-server/      Fastify server, simulation engine, admin page
docs/             system design (.docx), diagrams, screenshots
```

---

## 3. Steps

Every step ends the same way: `npx tsc --noEmit`, `npx expo lint` and the tests pass; the
change is checked on the Android emulator (screenshot where it shows); it's committed; and we
stop for your review before the next step.

### Step 0: Setup ✅ done (Tue 8 Dec)
- Toolchain checked; watchman and CocoaPods installed.
- Expo app scaffolded; template build runs on the emulator.
- Repo-only git identity; pushed to `github.com/ajoshua738/appfuxion-campaign-monitor`.
- `CLAUDE.md` working rules; UI mockups on the canvas.

### Step 1: Project foundation ✅ done (Tue 8 Dec)
- Clear out the template screens (`npm run reset-project`); rename the app id to
  `com.ajoshua.campaignmonitor` and the display name to "Campaign Monitor".
- TypeScript strict, path alias `@/`, ESLint + Prettier, Jest (jest-expo) with one smoke test.
- Theme tokens taken from the mockups (colours, type, spacing, radii), plus the fonts
  (Inter, Space Grotesk).
- The folder structure above, with empty route files for each screen.

**Done when:** the app opens to a blank "Campaigns" screen in the right fonts and colours,
and typecheck, lint and tests pass.

### Step 2: API contract + mock server (the simulator) ✅ done (Tue 8 Dec)

As built:
- `src/data/schemas.ts` also has `etaSeconds` and `completedAt`. `pendingCount` = total −
  sent − failed, and includes `retryingCount`.
- **Two kinds of failure:**
  - *transient* provider errors (15–25% per attempt, retried with 30 s then 60 s backoff,
    3 attempts max)
  - *bad recipients* (permanent, never retried)

  The panel's slider sets the bad-recipient share, which is how a demo pushes a campaign red.
- **Simulated time runs 10× by default** (`SIM_SPEED`; the panel offers 1×, 10× and 100×). The
  100/min limit is per simulated minute.
- Run it with `npm run mock`. The panel is at `http://localhost:4000/admin`, the API key is
  `dev-campaign-monitor-key`, and the emulator reaches it at `http://10.0.2.2:4000`.

Original plan:
- **Shared contract** (`src/data/schemas.ts`, zod), used by both the app and the server:
  - `Campaign { id, tenantId, tenantName, name, channel: EMAIL|SMS|PUSH, status:
    SCHEDULED|RUNNING|COMPLETED|FAILED, totalRecipients, sentCount, failedCount, pendingCount,
    retryingCount, throughputPerMin, template { title, body, imageUrl? }, createdAt,
    startedAt, updatedAt }`
  - list response with paging; error body `{ code, message }`.
- **API**, on port 4000: `GET /campaigns`, `GET /campaigns/:id` and `GET /health`, behind a
  static bearer API key (shows API protection; the key goes in SecureStore).
- **Simulation engine**, ticking every second:
  - per-channel token bucket at 100 sends/min
  - per-attempt failure 15–25% and 50–200 ms provider latency, as in the spec
  - retries with exponential backoff, up to 3 attempts; a recipient is FAILED after the last one
  - the campaign status moves RUNNING → COMPLETED
- **Control panel** at `/admin`, plus `/sim/*` endpoints:
  - create a campaign; set one campaign's failure rate (e.g. force 35%)
  - channel outage (all sends fail); API latency (e.g. 4 s); API error rate (500s); API offline
  - pause/resume; reset to the seed demo scenario (5 campaigns: 2 red, 1 amber, 2 green)
- Unit tests for the engine: the rate limit holds, retries stop at the max, counts always add
  up to the total.

**Done when:** `npm run mock` starts it, `curl` returns campaigns that change over time, and
the admin page can push a campaign over 20%.

### Step 3: Data layer (networking, offline, state) ✅ done (Tue 8 Dec)

As built:
- **Offline-first through React Query:**
  - at startup the encrypted SQLite copy seeds the query cache, stamped with its *real* sync
    time, behind the splash screen
  - a failed refresh keeps that data on screen and sets `error`, so screens get
    data + error + age in one place
- **`AppError` kinds:**
  - `offline` (device) vs `unreachable` (server)
  - `timeout`, `server`, `unauthorized`, `not_found`, `request`, `invalid_data`, `unknown`
  - only `unreachable`, `timeout`, `server` and `unknown` are retried
- **Cache safety:**
  - if the database can't be opened with its key (key wiped), it's rebuilt, because it's
    only a cache
  - if SQLite fails entirely, an in-memory cache keeps the app working
  - `allowBackup` is off, so tenant data doesn't go into cloud backups
- **The list fetches `SCHEDULED` + `RUNNING`** (`ACTIVE_STATUSES` in `api.ts`).
- **Logs:** dev logs go through Metro, which loses its stream if the emulator drops network.
  Use `adb logcat | grep ReactNativeJS` to keep watching.

Original plan:
- **API client** (axios):
  - the base URL comes from settings; 10 s timeout; the auth header is added by an interceptor
  - every response is parsed with zod
  - errors become one typed `AppError`: `offline | timeout | server | unauthorized | invalid_data`
- **SQLite cache:**
  - encrypted with SQLCipher, key in SecureStore; a schema version with migrations
  - DAO: `upsertCampaigns`, `getCampaigns`, `getCampaign`, `getLastSyncedAt`
  - alert bookkeeping table (used in step 8)
- **Repository**, offline-first: fetch → save → return. On failure, return the cache plus its
  timestamp plus the error, so the UI can say "showing data from 12:01".
- **React Query setup:**
  - retry with exponential backoff, but never on 4xx
  - polling every 5 s while the app is in the foreground, paused in the background (AppState)
  - refetch on reconnect (NetInfo)
- **Pure functions + tests:** `failureRate()`, `healthOf()`, sorting worst first.

**Done when:** unit tests cover the health maths, error mapping and the repository's
fallback; a temporary debug log shows campaigns arriving and being cached.

### Step 4: Feature 1, campaign list ✅ done (Tue 8 Dec)

As built:
- **The contract gained `scheduledFor`.** Scheduled campaigns show a grey "Scheduled" chip
  with their start time, sit below the running ones, and are left out of the health filters.
- **The screen's logic is a pure function** (`features/campaigns/listState.ts`: status,
  items, counts, freshness), unit-tested. The ViewModel hook wraps it with the query,
  the filter and pull-to-refresh.
- **Only a pull shows the refresh spinner.** Background polling is silent.
- **Banners:**
  - dark "You're offline. Showing campaigns saved at…"
  - amber "Couldn't refresh: … Showing data from…", with a Retry that reads "Retrying…"
    while it works
- **Errors with nothing saved** get a full screen with Try again (busy while it runs) and
  "Check server settings". Wording depends on the error kind: offline, API key, or server.
  *(Changed later: "Check server settings" is gone with the editable server; see step 6.)*
- **The skeleton pulses** rather than sweeping (no gradient library), and stays still with
  reduced motion.
- Shared UI added in `src/ui/`: `Icon` (react-native-svg, the mockup shapes), `Button`
  (busy state), `Banner`, `Skeleton`, `StateMessage`.

Original plan:
- ViewModel `useCampaignListViewModel`: data, health per campaign, filter state, counts per
  filter, worst-first sort, `isRefreshing`, `staleSince`, `error`.
- UI as in the mockups:
  - cards (name, tenant · channel, status chip with icon + label, sent/failed/pending bar,
    counts, failure %)
  - filter chips; "Live · updated hh:mm:ss"
- **States:** first-load shimmer skeleton; pull-to-refresh; empty; error with nothing cached
  (Retry + "Check server settings"); offline banner over cached data; "couldn't refresh"
  banner when stale.
- FlashList; tapping a card opens the detail screen.

**Done when:** every list state in the mockups can be produced by the simulator (offline, slow,
errors, empty, a campaign going amber then red).

### Step 5: Campaign detail ✅ done (Wed 9 Dec)

As built:
- `features/campaigns/detailState.ts` (pure, tested): loading / error / notFound / ready.
  A server 404 wins over an old saved copy.
- The offline and stale banners are now one shared `FreshnessBanner`.
- The failure bar's scale is 0–30%, with markers at 15% and 20% and a legend.
- "Preview notification" shows only for Push campaigns.
- This step also installed the native modules for steps 7–9 (expo-notifications,
  expo-local-authentication, expo-screen-capture, expo-image), so the app was rebuilt once.

Original plan:
- `campaign/[id]` with its own polling:
  - header, status chip
  - failure-rate bar with the 15% and 20% markers
  - the four counts; sending rate vs limit; waiting to retry; time left
  - "alert sent at…" note
  - "Preview notification" button (Push campaigns)
- Loading skeleton, error with retry, not-found state; works from cache when offline.

**Done when:** it matches the mockup, and a deep link `campaignmonitor://campaign/<id>` opens it.

### Step 6: Settings + app state ✅ done (Wed 9 Dec)

> **Changed later (Wed 9 Dec):** the server address and API key are no longer editable in
> Settings. They come from a git-ignored `.env` (template: `.env.example`), and Settings shows
> the address read-only under About. An editable address let anyone holding the phone redirect
> it, and the key with it. The alerts on/off switch and the "At risk from" row are gone too:
> alerts are always on, and Settings shows only whether notifications are allowed. Settings is
> now Notifications, Security & data, and About.

As built:
- `features/settings/settingsStore.ts`: zustand `persist` on `expo-sqlite/kv-store`, holding
  the server address, alerts on/off, lock timeout and hide-in-recents. Startup waits for it,
  so the first request already uses the saved server.
- **The API key can be changed in Settings.** It is stored in SecureStore and kept in memory
  (`data/config.ts`).
- **Test connection** checks `/health` and then a one-row `/campaigns` read, so it confirms
  the key too. Saving a new address refetches everything from it straight away.
- **Notification permission** is re-read whenever the app returns to the foreground.
  "Allow" shows the system dialog; when that has been refused for good, the button opens
  Android settings instead.
- **Clear offline copy** asks for confirmation first.

Original plan:
- Zustand store, persisted: server URL, alerts on/off, lock timeout.
- Server URL field with "Test connection" (calls `/health`, shows latency or the error).
- Notification permission status, with "Allow in Android settings".
- "Hide screen in recent apps" switch; offline copy info and "Clear".

**Done when:** changing the server URL switches the data source without restarting the app.

### Step 7: Feature 2, push notification previewer ✅ done (Wed 9 Dec)

As built:
- `features/preview/previewSpec.ts` (pure, tested) decides lines shown, picture size and card
  width for each platform × state × width; `NotificationMock` draws it.
- The chosen device width is drawn true to size and scaled down when it is wider than the
  phone (a 768 tablet shows at ~49%, with a note), so the 480 px card cap is visible.
- Opens from a Push campaign's detail (pre-filled, with "Reset to the campaign's message")
  or empty from the bell on the list.
- Title 50 / body 240 character limits with counts; a bad image address is named; an image
  that fails to load shows "Image couldn't load" in its place.

Original plan:
- Title / body / image fields with character counts, then a live preview.
- Platform Android | iOS; Collapsed | Expanded; width Small 320 | Phone 390 | Tablet 768 (card
  capped at 480 on tablets); a hint saying how much text each state shows.
- Opens pre-filled from a campaign's template; also usable empty.
- Images through expo-image with a placeholder and an error state.

**Done when:** all 12 combinations render correctly, and long text truncates the way real
notifications do.

### Step 8: Feature 3a, failure alerts ✅ done (Wed 9 Dec)

As built:
- `features/alerts/alertRules.ts` (pure, tested): alert above 20%; **re-arm below 18%, not
  20%**, so a rate wobbling at 20.0 ± 0.1 can't alert on every poll; and no alert before 50
  processed messages (2 of the first 5 failing is 40%, but it isn't a signal).
- `alertWatcher.ts` subscribes to React Query's cache, so it checks every fresh list
  whichever screen is open, one check at a time. A failed post isn't recorded, so the next
  poll retries it. State is in SQLite (migration v2, `alert_state`).
- **Found while testing:** the cache and the alert store share one SQLite connection, and
  overlapping transactions failed with "cannot start a transaction within a transaction".
  Every write now goes through `data/writeQueue.ts`.
- The channel is "Campaign alerts", high importance, private on the lock screen. Permission
  is asked on the list with "Allow alerts / Not now" (or "Open settings" once blocked).
- Tapping opens the campaign, from a cold start too; the detail screen says "Failure alert
  sent at …".

> **Changed later (Wed 9 Dec):** permission is now asked with Android's prompt after the first
> unlock of each cold start; a refusal gets a "why it's needed" dialog, or "Notifications are
> turned off" with Open settings once Android won't ask; the list keeps a reminder that can't
> be dismissed (`features/permission/`). An alert tap now opens the list with the campaign on
> top, so Back returns to the list.
- Verified: pushed "Policy renewal reminder" to 45% bad recipients, which gave exactly one
  notification at 20.1%, none on later polls, and none after a restart. The tap opened it.
- Not done: background checks while the app is closed (see Part 5: server push is the real
  answer).

Original plan:
- An alert watcher runs on every fresh campaign list (foreground polling).
- **Crossing rule:** notify when a campaign goes from ≤ 20% to > 20%; re-arm only after it
  drops back to ≤ 20%. State is kept in SQLite so restarts don't re-alert.
- Android notification channel "Campaign alerts" (high importance); permission asked in
  context (Android 13+), with the denied state handled.
- Tapping the notification deep-links to the campaign detail.
- Stretch: expo-background-task for checks while the app is closed (limited by the OS, like
  WorkManager's 15 min minimum). The real fix is server push, covered in Part 5.

**Done when:** using the simulator to push a campaign over 20% gives exactly one notification;
tapping it opens the campaign.

### Step 9: Feature 3b, biometric lock + screen privacy ✅ done (Wed 9 Dec)

As built:
- `features/lock/LockGate.tsx` covers the app with an opaque lock screen and hides the app
  from TalkBack (`no-hide-descendants`). The app stays mounted underneath, so polling, alerts
  and an alert tap's navigation carry on, and unlocking lands where you were.
- `useAppLock`: always locked on a cold start; `getEnrolledLevelAsync` NONE means "Set up a
  screen lock first", with Open security settings / Check again. Otherwise BiometricPrompt
  with the device PIN as fallback. The PIN screen is its own Activity, so AppState changes
  while it is up are ignored.
- `lockPolicy.ts` (pure, tested): the relock timeout, and the message for each result.
  Cancel says nothing; a lockout says to use the PIN.
- FLAG_SECURE through expo-screen-capture follows the Settings switch.
- Verified on the emulator:
  - with no screen lock: the setup screen
  - PIN 1234: a wrong PIN is refused, the right one unlocks
  - enrolled fingerprint 1: finger 2 is refused, finger 1 unlocks
  - 5 s in the background stays unlocked; 35 s relocks
  - screencap is black with privacy on and works with it off

Original plan:
- A lock gate before any data shows (in the root layout):
  - biometric prompt, with the device PIN as fallback
  - "Set up a screen lock first" when nothing is enrolled
  - "Not recognised, try again" on failure
- Locks again after the timeout in the background (AppState).
- FLAG_SECURE through expo-screen-capture: the screen is hidden in recent apps and screenshots
  are blocked (with a toggle).

**Done when:** tested on the emulator with an enrolled fingerprint (`adb -e emu finger touch
1`) and with none enrolled.

### Step 10: Hardening and quality ✅ done (Wed 9 Dec)

As built:
- **Error boundary:** a root `ErrorBoundary` in `_layout.tsx` shows "Something went wrong"
  with Try again, and no tenant data.
- **Startup:** a failed startup (Keystore or database) shows "couldn't start" with Try
  again, instead of a blank screen for ever. An alert watcher that fails to start no
  longer stops the app.
- **Promises that could reject unhandled:** each now has a catch and a message:
  - unlock prompt: stays locked and says so
  - notification permission and opening system settings
  - saving the API key: nothing is half-saved *(gone later: the key is build config now)*
  - clearing the offline copy
- **Accessibility:** checked at Android font scale 2.0 on the list, detail and settings. One
  real clip, the failure-rate header row, now wraps. The filter chips scroll sideways.
- **Logs:** dev-only, and they hold campaign ids and request paths, never recipient data.
- **Plain HTTP:** allowed only in the debug manifests. Release builds block cleartext
  (Android default), so they need an https server.
- **Tests:** LockGate component tests, covering hidden until unlocked, not recognised, no
  screen lock, and the prompt throwing; the write queue; 104 tests in total.
- Font-scale changes recreate the Activity, so the app relocks. That is the secure outcome.
- Not done: Maestro E2E flows.

Original plan:
- Error boundary with a fallback screen; no unhandled promise rejections.
- Accessibility: labels on icon buttons, status never shown by colour alone, font scaling up
  to 200% without clipping, 44 px touch targets, reduced motion respected.
- Performance: no list re-render storms (React Compiler is on), and polling stops in the
  background.
- Logs never contain recipient data (masked); plain HTTP allowed only in development.
- Tests: component tests for the list states and the lock gate; fill any unit-test gaps.
  Maestro E2E flows if time allows.

**Done when:** a full demo run with the simulator shows no crashes or warnings, and every
check passes.

### Step 11: iOS check (if time) ✅ done (Wed 9 Dec, simulator)

As built:
- Ran on an iPhone 17 simulator (iOS 26.2). Checked:
  - passcode fallback, then Face ID with a non-matching face, then a matching one
  - list, detail, previewer and the permission flow
  - the alert, which fires once notifications are allowed
  - deep links
- **Found:** an alert posted before notification permission was dropped by the system but
  recorded as sent. The app now holds it until permission is given (both platforms).
- iOS screen privacy: capture blocked, and the app-switcher snapshot blurred
  (`enableAppSwitcherProtectionAsync`).
- A multiline field's text touched its bottom border on iOS; padded.
- Not confirmed: tapping the notification itself on iOS (the simulator's lock screen got in
  the way). Deep links, which the tap uses, work.
- `npm run ios` needs `LANG=en_US.UTF-8` for CocoaPods.

Original plan:
- `npx expo run:ios` on the simulator; fix platform differences (Face ID usage text,
  notification permissions, safe areas).

### Step 12: Documents and submission ✅ done (Wed 9 Dec)

As built:
- `README.md`: what it does against the brief, how to run it (mock server, dev build, screen
  lock), the demo script and layout. (An Android glossary was there at first, later removed.) Screenshots in `docs/screenshots/`.
- `ENGINEERING_NOTES.md`: the six Part 0 sections, with the AI-use section stating exactly
  what was reviewed step by step and what was built in one run.
- `docs/System-Design.docx` (+ PDF): 11 pages, two diagrams on landscape pages (sources in
  `docs/diagrams/`), covering every Part 5 heading plus a mobile section.
- Left for the owner: read the AI-use section and add their own review, then submit.

Original plan:
- **README:** what it is, prerequisites, how to run the mock server + app, the demo script
  (which simulator buttons show which feature), screenshots.
- **`ENGINEERING_NOTES.md` (Part 0):**
  - architecture and trade-offs
  - how it scales
  - failure scenarios handled
  - known limitations
  - what changes in production
  - **AI use: built end to end with Claude Code**, with what was reviewed by hand
- **Part 5 system design (.docx in `docs/`):**
  - architecture diagram
  - scaling to 10M notifications/day with many tenants
  - reliability: provider down, retry storms, partial outages
  - data: DB scaling, partitioning, retention
  - observability metrics
  - security: tenant isolation, API protection
  - a mobile section: how the app gets data, server-push alerts, offline, auth
- Optional: a GitHub release with the APK, and a hosted mock server, so reviewers can try it
  without building.
- Final check: repo public, clean clone runs from the README, then submit.

---

## 4. Schedule

| When | Steps |
|---|---|
| Tue 8 Dec (rest of day) | 1, 2, 3 |
| Wed 9 Dec | 4, 5, 6, 7, 8, 9 |
| Thu 10 Dec | 10, 11, 12; submit by 20:00 (hard limit 23:59) |

**If we fall behind, cut in this order:** iOS check (11) → Maestro tests → background alert
task → hosted server/APK release → tablet width in the previewer. Never cut: Part 0 notes,
Part 5 document, the three features, the error/loading/offline states.

## 5. Demo script (filled in during step 12; the README's demo script is the current one)

1. Start the mock server and the app; unlock with the fingerprint.
2. List shows 6 campaigns; pull to refresh.
3. Admin panel: set speed to 100× and push "Policy renewal reminder" (amber) to 45% bad
   recipients → it goes red within about a minute → alert notification → tap → detail.
4. Admin panel: Server offline → offline banner over cached data → back online → live again.
5. Detail → Preview notification → switch platform, state and width.
6. Background the app for 30 s → it asks for the fingerprint again.

## 6. Risks to watch

- **SQLCipher with expo-sqlite on SDK 58:** check in step 3. Fallback: unencrypted cache,
  noted as a limitation.
- **FlashList** compatibility with RN 0.88: fallback to FlatList.
- **CocoaPods is read-only since Dec 2026:** only matters for the iOS step.
- **Emulator biometrics** need a fingerprint enrolled in the emulator's settings first.
