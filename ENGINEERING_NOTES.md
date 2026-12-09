# Engineering notes

**Track:** Mobile, non-junior. This repository answers Part 0 (this file), Part 2 (the React
Native app) and Part 5 (the system design, [`docs/System-Design.docx`](docs/System-Design.docx)). The app is an internal
operations tool. It watches every tenant's campaigns as they send, warns when one starts
failing, and keeps that cross-tenant data behind the device's biometrics.

The sections follow the brief:

1. [Architecture decisions and trade-offs](#1-architecture-decisions-and-trade-offs)
2. [How it scales](#2-how-it-scales)
3. [Failure scenarios](#3-failure-scenarios)
4. [Known limitations](#4-known-limitations)
5. [What changes in production](#5-what-changes-in-production)
6. [AI assistance](#6-ai-assistance)

---

## 1. Architecture decisions and trade-offs

### The shape

```
Screen (src/app/*)                 renders state, forwards taps; no logic
  └─ ViewModel hook (use…ViewModel) combines queries + UI state into one object
       └─ pure state function       listState / detailState / previewSpec / alertRules / lockPolicy
       └─ TanStack Query            server state: polling, retry, caching, pausing
            └─ Repository           fetch from the API, save to the cache, read the cache back
                 ├─ API client      axios + zod; every failure becomes one AppError
                 └─ Campaign cache  SQLite (SQLCipher) behind an interface; in-memory for tests
```

This is **MVVM**, with React hooks as the ViewModels. The rules that decide what a screen shows
are **pure functions** with no React and no I/O: what the list shows, when to alert, when to
relock, how a notification lays out. That makes them easy to test with plain unit tests: 104
tests run in a few seconds, and most of them exercise these functions.

### Decisions

| Decision | Why | What it costs / the alternative |
|---|---|---|
| **React Native with Expo, as a development build** | The brief prefers React Native. Expo gives maintained native modules for everything Part 2 needs (SQLCipher, biometrics, notifications, secure storage, FLAG_SECURE). The `android/` folder is generated from `app.json` and not committed, so native setup is code-reviewed config. | It can't run in Expo Go, so reviewers build once (a few minutes). Native code is a config plugin away rather than hand-edited. |
| **TanStack Query for server state; zustand only for preferences** | The data is server data. Polling, retry with backoff, stale-while-error, deduplication, and pausing in the background or offline (wired to `AppState` and NetInfo) are its core features, so none of it is hand-written. One cache feeds every screen, so a detail screen never refetches what the list already has. | A second state library for the handful of local preferences. Redux would hold both, with more code and no gain here. |
| **Polling every 5 s, not a socket** | The brief's Campaign Service is request/response. Polling is simple to reason about, needs nothing new on the server, and stops when the app is in the background. | Up to 5 s of delay, and requests while the screen is open. Part 5 replaces it with server push (§5). |
| **zod schemas shared by the app and the mock server** | It is the `Codable` of this stack: a response is parsed, not trusted. The server is type-checked against the same file, so the two cannot drift apart. A contract break shows as "the server sent data the app can't read" rather than as `undefined` deep in a component. | A runtime parse on every response. It is negligible at these sizes. |
| **One typed error (`AppError`) with a `retryable` flag** | Each failure gets its own message and its own retry rule. Timeouts, 5xx and unreachable are retried with backoff (1, 2, 4 s; three tries). A wrong key, a 404 or a contract break are never retried, because retrying can't fix them. | — |
| **SQLite encrypted with SQLCipher; key in the Android Keystore** | The cache holds every tenant's campaigns. A random 256-bit key per install is kept in SecureStore (`WHEN_UNLOCKED_THIS_DEVICE_ONLY`); I checked that the database file has no readable text. Android backup is off. | If the key is lost, the cache is dropped and rebuilt, which is acceptable because it only holds what the server can send again. The key is not tied to biometric authentication (§4). |
| **The cache is a copy, not the source of truth** | Startup loads the saved list into the query cache **with the time it was really fetched**. A cold start with no network opens on data that says "Saved at 9:12, 20 min ago". It never pretends to be live. | No offline edits, but the app has nothing to edit. |
| **Alerts evaluated on the phone, from the foreground poll** | The brief asks for a *local* notification. The watcher subscribes to the query cache, so it checks every fresh list whichever screen is open. | No alerts while the app is closed. That is the main limitation (§4), and Part 5's answer is server push. |
| **The crossing rule, with hysteresis** | It alerts when a campaign goes **above 20%**, once. It re-arms only **below 18%**, so a rate hovering at 20.0 ± 0.1 can't alert on every poll. It ignores the first 50 processed messages, where 2 failures out of 5 reads as 40%. Alert state is in SQLite, so a restart doesn't re-alert. | 18% and 50 are judgement calls; production would make them per-tenant settings. |
| **The lock is an overlay, not a gate around the app** | The app stays mounted under an opaque lock screen and is hidden from TalkBack. Polling and alerts carry on while locked, a notification tap navigates underneath, and unlocking lands where you left off. | The tree exists while locked. It is never visible and never announced, and FLAG_SECURE keeps it out of recent apps and screenshots. |
| **Device PIN as the biometric fallback; refuse when there is no lock** | A failed fingerprint has a way in that is still the owner's. A phone with no PIN, pattern or fingerprint can't prove anything, so the app asks for a screen lock rather than opening. | A phone without a screen lock can't use the app. That is intended. |
| **Amber "At risk" (15–20%), an addition** | Red at 20% is the brief's rule. Amber gives operators warning before the alert fires. Status is always colour **and** icon **and** word, never colour alone. | One more state to explain; the legend on the detail screen does that. |
| **A mock server that is also a simulator** | Fastify, the same schemas, and an engine that models the Part 3 constraints: 100 sends/min per channel shared fairly between campaigns, 15–25% transient failures retried with backoff, and permanently bad recipients. A control panel can make any campaign fail, slow the server, or take it offline. Every failure path in §3 can be shown on demand. | It is a model, not the real service. |

### Smaller choices

- **expo-router** routes are files, so a notification or link
  (`campaignmonitor://campaign/<id>`) opens a screen with no extra wiring.
- **FlashList** (recycling, like RecyclerView) for the list.
- **React Compiler** is on, so components memoize without hand-written `useMemo`.
- **Settings** go through zustand `persist` (like DataStore). The API key does not: it is in
  SecureStore.
- **Every control that waits shows that it is waiting:**
  - a skeleton for the first load
  - a spinner in Retry and Test connection
  - "Retrying…" in the stale banner
  - pull-to-refresh

---

## 2. How it scales

The app has three scaling questions: how much data, how many devices, and how many tenants.

**Data on the device**
- The list asks only for active campaigns (scheduled or running), in pages of 100.
- FlashList renders only what is on screen.
- The health maths is O(n) per poll, and n is the number of *active* campaigns: hundreds, not
  millions.
- At larger numbers the next steps are server-side filtering (tenant, health) and search,
  rather than more client work.

**Load on the server**
- One open app costs one list request every 5 s: 0.2 requests per second.
- Nothing is requested while the app is in the background or offline. Failures back off
  rather than hammer.
- 500 operators with the app open is about 100 small reads per second. That is cheap if the
  list is served from a read model or cache rather than computed from the notifications
  table.
- Beyond that, three changes cut it sharply:
  - conditional requests (`ETag` / `If-None-Match`)
  - deltas (`?updatedSince=`)
  - a push channel (§5)

**Many tenants**
- The app is cross-tenant by design, since it is for internal operations, so the list scales
  with *active* campaigns across tenants.
- The design that keeps this bounded is in Part 5:
  - per-tenant fairness in sending
  - a campaign summary table updated by the workers, not counted on read

**Alerts**
- Evaluating the rule on each phone doesn't scale in one important sense: every phone does the
  same work, and only while open.
- The production design moves evaluation to one server-side alerting service that pushes to
  devices (§5 and Part 5).

---

## 3. Failure scenarios

Each of these was produced on the emulator with the simulator or `adb`, or covered by a test,
or both.

| Scenario | What the app does |
|---|---|
| **No network** | NetInfo pauses requests. A dark banner reads "You're offline. Showing campaigns saved at 9:12, 4 min ago", and the list stays usable. Reconnecting refetches by itself. |
| **Server unreachable, timing out (10 s), or 5xx** | Retried three times with 1, 2, 4 s backoff. Then an amber banner says what failed and how old the data is, with a Retry that shows it is working. If there is no data at all, a full-screen error names the problem and the server address, with Try again and a link to Settings. |
| **Wrong API key (401)** | Not retried. "The server turned the app away. Check the API key in Settings." |
| **Campaign deleted, or a stale link (404)** | "This campaign isn't available". This wins over an old saved copy, so a deleted campaign is never shown as if it existed. |
| **Server sends something unexpected** | zod rejects it: "invalid data", not retried, and the last good data stays. Saved rows from an older app version that no longer match the schema are skipped one by one, not all at once. |
| **Cold start with no network** | The saved copy opens, marked offline, with its true age. |
| **Encryption key lost or database unreadable** | The cache is deleted and rebuilt (it only holds server data). If SQLite can't open at all, the app runs on an in-memory cache. |
| **Two writes at once on one SQLite connection** | *Found while testing:* the cache saving a poll and the alert store saving overlapped, and failed with "cannot start a transaction within a transaction". All writes now queue per connection (`writeQueue.ts`, tested). |
| **Startup itself fails** (Keystore not ready) | "Campaign Monitor couldn't start", with Try again, instead of a blank screen behind the splash for ever. |
| **A render crash** | A root error boundary shows "Something went wrong", with Try again and no tenant data. |
| **Failure rate hovering around 20%** | One alert. It re-arms only below 18%. |
| **A noisy start** (2 failures in the first 5 messages) | No alert before 50 processed messages. |
| **App restarted after alerting** | Alert state is in SQLite, so the same crossing doesn't alert again. |
| **Posting the notification fails** | It isn't marked as sent, so the next poll tries again. |
| **Notification permission denied** (Android 13+) | Asked in context on the list ("Allow alerts / Not now"), not at launch. Once it is permanently denied, the button opens Android settings. Settings re-reads the permission when the app returns. |
| **Phone has no screen lock** | "Set up a screen lock first", with Open security settings and Check again. The app does not open. |
| **Fingerprint not recognised, lockout, prompt closed** | The system prompt handles retries. A lockout points to the PIN. Closing the prompt leaves the lock screen with an Unlock button and no error. |
| **The unlock prompt itself throws** | The app stays locked and says the prompt couldn't be shown. A broken prompt can never open the app. |
| **PIN entry backgrounds the app** | The PIN screen is a separate Activity. App-state changes while it is up are ignored, so it can't trigger a relock loop. |
| **Configuration change** (font size) | The Activity is recreated and the app relocks. That is the safe outcome. |
| **Large text** (Android font scale 2.0) | Checked on the list, detail and settings. One clipped header now wraps. Every control is touchable over at least 44 dp (smaller chips and buttons use `hitSlop`). |
| **Preview image fails to load** | It shows "Image couldn't load" in place of the picture. A non-http address is named under the field. |
| **Wrong server address typed** | Validated ("Start with http:// or https://"). Test connection checks reachability **and** the key without saving. A new address applies at once and refetches everything. |

---

## 4. Known limitations

- **No alerts while the app is closed.** Android limits background work (WorkManager's 15-minute
  floor, Doze). A local-notification design can't promise timely alerts with the app closed, so
  I didn't fake it. The fix is server push (§5).
- **Polling, not push.** Updates are up to 5 s late, and an open screen keeps the radio busy.
- **Only active campaigns.** A campaign that completes leaves the list. There is no history,
  search or per-tenant filter yet.
- **The failure rate is cumulative.** A campaign that failed badly early and has since recovered
  still reads high. A windowed rate (last 10 minutes) would show recovery; it needs server
  support.
- **Authentication is a static API key.** A development key ships as the default. There is no
  user identity, role, or per-user tenant scope.
- **The lock guards the UI, not the key.** The database key is protected by the Keystore, but it
  is not bound to biometric authentication (`setUserAuthenticationRequired`). On a compromised,
  rooted device the data is as safe as the Keystore, not the fingerprint.
- **Plain HTTP in development.** Debug builds allow cleartext for the local mock. Release builds
  block it (Android's default), so they need HTTPS. There is no certificate pinning.
- **iOS was not run.** The code is cross-platform and the Face ID string is configured, but I
  built and tested on Android only.
- **The previewer is an approximation.** It follows stock Android and iOS layouts; OEM skins
  (Samsung One UI, MIUI) differ.
- **Testing:** 104 unit and component tests, plus scripted checks on the emulator. There are no
  end-to-end tests (Maestro), and no tests on physical devices.

---

## 5. What changes in production

1. **Alerts move to the server.**
   - An alerting service evaluates the crossing rule once, on the stream of campaign counters,
     with per-tenant thresholds.
   - It sends through FCM / APNs to operators who subscribed to that tenant or campaign.
   - The app keeps its local rule only to de-duplicate and to show alert history.
   - This works with the app closed, and every phone sees the same alert.
2. **Live data by subscription.** Server-sent events or a WebSocket while a screen is open,
   falling back to polling with `ETag` / `?updatedSince=` deltas.
3. **Real authentication.**
   - SSO with OIDC + PKCE, with short-lived access tokens in SecureStore and silent refresh.
   - Roles (viewer, operator, admin) and a tenant scope enforced **by the API**, not the app.
   - The static key goes.
4. **Transport and data security.**
   - HTTPS only, with certificate pinning.
   - The database key is bound to biometric authentication, so the data itself needs the
     fingerprint.
   - Remote wipe through MDM for managed devices.
5. **Observability.**
   - Crash reporting (Sentry) with source maps.
   - Metrics for poll latency, error kinds and alert delivery time (server sent → shown).
   - Logs kept free of recipient data. Today they hold only campaign ids and paths.
6. **Delivery.**
   - EAS Build, with signed release builds in CI.
   - Maestro flows on an emulator for the demo script above.
   - OTA updates (expo-updates) for JS-only fixes, behind staged rollout.
7. **Product.** Search, tenant filter, campaign history, a windowed failure rate, per-tenant
   thresholds, and actions such as pausing a campaign or retrying failures (Part 3's
   `/retry-failures`), each behind a role.

The whole platform, including how the server side meets 10 million notifications a day, is in
the [Part 5 document](docs/System-Design.docx).

---

## 6. AI assistance

**The code, the mock server, the tests and these documents were written by an AI coding agent,
Claude Code, working under my direction.** I am an Android (Kotlin) engineer. The brief prefers
React Native, so I used the agent to build in a stack I hadn't shipped before, and asked it to
explain each choice in Android terms (the table at the end of the README).

**How the work was run**
- **Plan first.** Before any code we agreed the stack, the screens and the step order in
  [`PLAN.md`](PLAN.md). The agent made clickable UI mockups of every screen for me to approve.
- **Additions I chose.**
  - the amber state
  - a simulator instead of a static mock, so a demo can force failures
  - loading, error and retry states on every screen
  - this repo committing under my personal account
- **Step by step.** The work went in numbered steps (0–12; step 11, the iOS check, was skipped),
  each one commit with a description of what was built and what was checked.
- **Reviewed one at a time.** I reviewed steps 0–4 (setup, foundation, mock server, data layer,
  campaign list) in the running app before allowing the next. My review caught a misaligned
  simulator control panel.
- **Built in one run.** Steps 5–12 (detail, settings, previewer, alerts, lock, hardening,
  documents) were built in one continuous run at my request. Each was checked on the emulator,
  and its commit records how.

**How AI output was checked, rather than trusted**
- **Types and contracts.** TypeScript strict mode with `noUncheckedIndexedAccess`, and zod at
  every network boundary.
- **Tests.** `npm run check` (types, lint, tests) before every commit.
- **The running app.** Every feature was exercised on the Android emulator with scripted `adb`
  input and screenshots:
  - the fingerprint and PIN driven with `adb emu finger` and `locksettings`
  - the alert counted in `dumpsys notification`
  - FLAG_SECURE confirmed in `dumpsys window`
  - the database file checked for readable text (there is none)

**What those checks caught**
- **A fairness bug in the simulator.** With fewer send tokens than campaigns, the first campaign
  always won. Caught by a test; the engine now rotates who goes first each tick.
- **The SQLite transaction collision.** Two writes overlapped on one connection (§3). Caught on
  the emulator, not by tests, which use the in-memory cache.
- **A header row** on the detail screen that collided and ran off the card at 200% font size.
- **Lint rules flagging setState inside effects.** Two effects were restructured.
- **A test that left React Query timers open,** so Jest never exited.
