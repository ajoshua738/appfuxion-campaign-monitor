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
| **TanStack Query for server state; zustand for small local state (preferences, notification permission)** | The data is server data. Polling, retry with backoff, stale-while-error, deduplication, and pausing in the background or offline (wired to `AppState` and NetInfo) are its core features, so none of it is hand-written. One cache feeds every screen, so a detail screen never refetches what the list already has. | A second state library for a handful of local values. Redux would hold both, with more code and no gain here. |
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
- **Settings** go through zustand `persist` (like DataStore).
- **The server address and API key are build configuration, not settings.** They come from a
  git-ignored `.env`, read when Metro starts, like `BuildConfig` fields from `secrets.properties`.
  The app has no screen to change them: an editable address would let anyone holding the phone
  point it at their own server and collect the key. Settings shows the address read-only.
- **Every control that waits shows that it is waiting:**
  - a skeleton for the first load
  - a spinner in Retry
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
| **Server unreachable, timing out (10 s), or 5xx** | Retried three times with 1, 2, 4 s backoff. Then an amber banner says what failed and how old the data is, with a Retry that shows it is working. If there is no data at all, a full-screen error names the problem and the server address, with Try again. |
| **Wrong or missing API key (401)** | Not retried. "The server turned the app away." A development build adds which `.env` value to check; a release build says to contact the platform team, since an operator can't fix build config. |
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
| **Notification permission not granted yet** | *Found on iOS:* the system dropped the alert silently and the app recorded it as sent, so it would never fire after permission was given. The app now checks permission first and holds the alert; it fires on the first poll after "Allow". |
| **Notification permission denied** (Android 13+, iOS) | Alerts are the point of the app, so there is no alerts switch and no dismissable prompt. After the first unlock of each cold start (not every return from the background), the app shows Android's prompt. Every refusal of that prompt is explained once: while Android can still ask, a dialog says why it's needed and offers one more try; once it can't (two refusals on Android 11+, one on iOS, and switching notifications off in system settings counts as one), the dialog says so and **Open settings** goes straight to the app's notification page. Until notifications are on, the list shows a reminder that can't be dismissed, and Settings shows **Turn on**. Coming back with them on clears both by itself. expo-notifications caches "can't ask again" from the last refusal, and that goes stale if the person allows and later disallows in Settings, so the app always tries the prompt first: when Android won't show it, the answer comes back at once and the settings dialog follows. |
| **Phone has no screen lock** | "Set up a screen lock first", with Open security settings and Check again. The app does not open. |
| **Fingerprint not recognised, lockout, prompt closed** | The system prompt handles retries. A lockout points to the PIN. Closing the prompt leaves the lock screen with an Unlock button and no error. |
| **The unlock prompt itself throws** | The app stays locked and says the prompt couldn't be shown. A broken prompt can never open the app. |
| **PIN entry backgrounds the app** | The PIN screen is a separate Activity. App-state changes while it is up are ignored, so it can't trigger a relock loop. |
| **Configuration change** (font size) | The Activity is recreated and the app relocks. That is the safe outcome. |
| **Large text** (Android font scale 2.0) | Checked on the list, detail and settings. One clipped header now wraps. Every control is touchable over at least 44 dp (smaller chips and buttons use `hitSlop`). |
| **Preview image fails to load** | It shows "Image couldn't load" in place of the picture. A non-http address is named under the field. |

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
- **Authentication is a static API key.** It is kept out of git (`.env`), but anything built into
  an app can be extracted from the APK, just as `secrets.properties` values can from a
  `BuildConfig`. No place on the phone makes a shared secret safe, so production replaces it
  with per-user sign-in tokens (§5). There is no user identity, role, or per-user tenant scope.
- **The lock guards the UI, not the key.** The database key is protected by the Keystore, but it
  is not bound to biometric authentication (`setUserAuthenticationRequired`). On a compromised,
  rooted device the data is as safe as the Keystore, not the fingerprint.
- **Plain HTTP in development.** Debug builds allow cleartext for the local mock. Release builds
  block it (Android's default), so they need HTTPS. There is no certificate pinning.
- **iOS was checked on the simulator, not a device.** The lock (Face ID and passcode), list,
  detail, previewer, alerts, deep links and the notification permission flow ran on an
  iPhone 17 simulator (iOS 26.2). Two things were not confirmed there: tapping the notification
  (the simulator's lock screen doesn't pass the tap through), and **Open settings** landing on
  the app's own notification page (Apple's link, but the simulator opened Settings at the top
  and didn't list the app; the dialog's steps say where to go in that case). Android was tested
  end to end.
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

**I used AI for all of this submission.** The app, the mock server, the tests, the diagrams and
these documents were written by Claude Code (Anthropic's coding agent), working under my
direction. My background is native Android in Kotlin (MVVM, coroutines, Room, Retrofit). The
brief prefers React Native, which I had not shipped before, so I treated the agent as a senior
pair who writes the code while I own the decisions and the review. I had it explain each choice
in Android terms as we went.

### What I decided

- **The plan before any code.** We agreed the stack, the screens, the order of work and what
  "done" means for each step, written down in [`PLAN.md`](PLAN.md) so we both worked from it.
- **The look, before the code.** The agent produced clickable mockups of every screen. I chose
  the direction (a calm, light operations console; worst campaigns first, with filter chips)
  before anything was built.
- **Scope beyond the brief:**
  - an amber **At risk** state between healthy and the 20% alert
  - a mock server that is also a **simulator**, so anyone running the demo can push a campaign
    over 20%, take the server offline or slow it down
  - the edge cases I expect from a non-junior app: loading skeletons, error and retry states on
    every screen, offline behaviour, and security (encrypted cache, biometric lock, screen
    privacy)
- **How it was delivered.** Android first, iOS last; one commit per step, each with a title and
  a description of what was built and how it was checked.

### How I reviewed it

- **Steps 0–4** (setup, foundation, mock server, data layer, campaign list): one step at a time,
  in the running app, before allowing the next. My review sent back the simulator's control
  panel, whose controls were misaligned.
- **Steps 5–12** (detail, settings, previewer, alerts, lock, hardening, iOS check, documents):
  built in one continuous run at my request, to fit the deadline. I then reviewed them together,
  in the running app and in the diffs, before submitting.
- **What that review changed.** Using the app myself, I sent back: a server address and API key
  that anyone holding the phone could edit (now build config in a git-ignored `.env`); an
  alerts on/off switch for an app whose point is alerts (removed); a dismissable permission
  prompt (replaced by the ask / explain / open-settings flow in §3); an alert tap that stacked
  campaigns so Back skipped the list; and a "Fail campaign" control in the simulator that no
  real tenant has. Each went back as its own commit.

### How the AI's work was checked, rather than trusted

- **Types and contracts.** TypeScript in strict mode (`noUncheckedIndexedAccess` included), and
  zod parsing at every network boundary, with the schemas shared by the app and the server.
- **Tests.** `npm run check` (types, lint, 104 tests) before every commit.
- **The running app.** Every feature was exercised on the Android emulator with scripted `adb`
  input and screenshots, then on the iOS simulator, not just reasoned about:
  - the fingerprint and PIN driven with `adb emu finger` and `locksettings`
  - alerts counted in `dumpsys notification`, to prove "exactly one"
  - FLAG_SECURE confirmed in `dumpsys window`
  - the database file checked for readable text (there is none)
  - on iOS, Face ID driven with simulator match / no-match events

### What those checks caught

- **A fairness bug in the simulator.** With fewer send tokens than campaigns, the first campaign
  always won. A test caught it; the engine now rotates who goes first each tick.
- **A SQLite transaction collision.** Two writes overlapped on one connection and the cache was
  rebuilt (§3). It showed on the emulator, not in tests, because tests use the in-memory cache.
  The lesson I take from it: the agent's unit tests were good, but only the real device showed
  this bug.
- **Alerts lost before permission.** On iOS the log said "sent" for a phone that hadn't allowed
  notifications: the system drops them silently, and the app had recorded them as sent. Now an
  alert waits for permission and fires on the first poll after it is given (§3).
- **A half-read offline copy.** Settings once said "1 campaigns" when six were saved: it read
  the cache on the same connection while a poll was replacing it, and saw the table right after
  the DELETE. Cache reads now wait in the same queue as writes.
- **A header row** on the detail screen that ran off the card at 200% font size.
- **Smaller ones:** lint rules flagging state updates inside effects (two effects restructured),
  and a test that left timers open so Jest never exited.

### Where AI was weakest

It was confident about platform details that turned out wrong: it assumed a library shipped a
build plugin that doesn't exist, and wrote effects that React 19's lint rules reject. Both were
caught at once by the build and the linter. The bugs that mattered were caught only by running
the app, so running it after every step, not just the tests, is how I'd use it again.
