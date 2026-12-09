# Campaign Monitor

A React Native app for the operations team of a multi-tenant notification platform. It watches
campaigns as they send, warns when one starts failing, and keeps tenant data behind a fingerprint.

This repository is my answer to **Part 2 (Mobile)** of the Appfuxion take-home, together with
[`ENGINEERING_NOTES.md`](ENGINEERING_NOTES.md) (Part 0) and the system design document,
[`docs/System-Design.docx`](docs/System-Design.docx) (Part 5; also as
[PDF](docs/System-Design.pdf)). It comes with a **mock Campaign Service** that also works as a
simulator, so you can make a campaign fail on purpose and watch the app react.

| Live dashboard | Campaign detail | Notification preview | Failure alert | Biometric lock |
|---|---|---|---|---|
| ![List](docs/screenshots/list.png) | ![Detail](docs/screenshots/detail.png) | ![Preview](docs/screenshots/preview.png) | ![Alert](docs/screenshots/alert.png) | ![Lock](docs/screenshots/lock.png) |

## What it does

| Brief | In the app |
|---|---|
| **F1 Real-time campaign health** | The list of active campaigns refreshes every 5 s and on pull-to-refresh. It shows Sent / Failed / Pending, worst first. Health is shown by colour, icon and word together: green Healthy, **amber At risk (15–20%, an addition)** and red High failure (over 20%). Filter chips carry counts. The detail screen shows the failure rate against the 15% and 20% lines, sending rate against the provider limit, retries and time left. |
| **F2 Push notification previewer** | Title, body and image as Android or iOS draw them, collapsed or expanded, on a 320, 390 or 768 px screen (a tablet card stops at 480 px). It opens pre-filled from a Push campaign, or empty from the bell. |
| **F3 Failure alerts** | A local notification when a campaign goes **above 20%**. It is sent once per crossing and re-arms only after the rate falls back **below 18%**, so a rate hovering at 20% can't spam. Tapping it opens the campaign. |
| **F3 Biometric lock** | The app is covered until the fingerprint or the device PIN is accepted. It locks again after a chosen time in the background, and asks for a screen lock if the phone has none. It is also blank in recent apps, and screenshots are blocked. |
| **Networking** | axios with a 10 s timeout. Every response is parsed with **zod** schemas shared with the server. Every failure becomes one typed error (offline, unreachable, timeout, server, unauthorized…), and each has its own message. |
| **Architecture** | **MVVM:** screen → ViewModel hook → repository → API / cache. TanStack Query holds server state; the rules are pure functions with unit tests. |
| **Offline** | The last campaign list is saved in **SQLite, encrypted with SQLCipher**. The key is in the Android Keystore. The app opens with no signal and says how old the data is. |

## Run it

You need **Node 22+**, **JDK 17**, and **Android Studio** with an emulator (API 33+; tested on
API 36). iOS is optional (Xcode 26; checked on an iPhone 17 simulator, below). The app uses native modules (SQLCipher, biometrics, notifications), so it runs as an
Expo **development build**, not in Expo Go.

```bash
git clone https://github.com/ajoshua738/appfuxion-campaign-monitor.git
cd appfuxion-campaign-monitor
npm install
cp .env.example .env
```

`.env` holds the API key the app sends (the mock's development key) and, optionally, the server
address. Git ignores it; `.env.example` is the template. Expo reads it when Metro starts, so
restart Metro after changing it. The app has no screen for editing either value: they are build
configuration, not user settings.

**1. Start the mock Campaign Service** (in its own terminal):

```bash
npm run mock
```

It listens on port 4000 and prints its addresses. The control panel is at
<http://localhost:4000/admin>.

**2. Build and start the app** on a running emulator (the first build takes a few minutes):

```bash
npm run android
```

The emulator reaches your computer as `10.0.2.2`, which is the default server address. On a
real phone on the same Wi-Fi, set `EXPO_PUBLIC_API_URL=http://<your computer's LAN IP>:4000` in
`.env` and restart Metro. **Settings › About** shows which server the app is using.

**3. Give the emulator a screen lock**, otherwise the app says "Set up a screen lock first".
A PIN is enough:

```bash
adb shell locksettings set-pin 1234
```

To use a fingerprint, enrol one in the emulator's **Settings › Security › Fingerprint**. Each
time it asks you to touch the sensor, run:

```bash
adb -e emu finger touch 1
```

Run the same command to unlock the app with that fingerprint.

### iOS (simulator)

The same code runs on iOS. With Xcode and CocoaPods installed:

```bash
LANG=en_US.UTF-8 npm run ios
```

(CocoaPods needs a UTF-8 shell.) The simulator reaches your computer as `localhost`, which is
the iOS default. Enrol Face ID with **Features › Face ID › Enrolled**, and answer the prompt with
**Matching Face** or **Non-matching Face** from the same menu. On iOS, "Hide screen in recent
apps" blurs the app-switcher snapshot and blocks screen capture.

### Checks

```bash
npm run check
```

That runs the TypeScript compiler (app and server), ESLint and 104 Jest tests.

## Demo script

The simulator panel drives everything the app shows:

![Simulator](docs/screenshots/simulator.png)

1. **Open the app** and unlock it. Android asks to allow notifications: allow them (the alert
   needs them). To see the refusal path instead: **Don't allow** brings our "Failure alerts need
   notifications" dialog; refusing twice makes Android stop asking, and the next start shows
   "Notifications are turned off" with **Open settings**. The list keeps a "Failure alerts are
   off" reminder until they're on. The list shows six campaigns: two red, one amber, two green
   and one scheduled. Pull to refresh.
2. **Failure alert:** in the panel, set **Speed** to 100× and drag **Policy renewal reminder's**
   bad-recipients slider to 45%. Within about a minute it goes from amber to red, and one
   notification arrives: "High failure: Policy renewal reminder". Tap it to open the campaign,
   which now says when the alert was sent.
3. **Offline:** turn on **Server offline** in the panel, or put the emulator in airplane mode.
   The list keeps the saved data and a banner says how old it is. Turn it off again: the list
   goes live by itself. **Response delay 12 s** shows the timeout path; **Server errors** shows
   the retry banner.
4. **Previewer:** open **Flight delay notice** and tap **Preview notification**. Switch
   Android / iOS, Collapsed / Expanded and Small / Phone / Tablet; edit the text and watch it cut
   off where a real notification would.
5. **Lock:** leave the app for over 30 s (or pick **Immediately** in Settings) and come back. It
   asks for the fingerprint again. Open recent apps: the app is blank.
6. **Cold start offline:** stop the mock server, close the app fully, and open it again. It
   opens on the encrypted saved copy, marked offline.

**Reset demo** puts the six campaigns back. **New campaign** at the bottom of the panel makes
any campaign you want. It shows in the app as Scheduled at once and starts sending after the
delay you set (5 minutes by default; 0 starts it now). Give it bad recipients above 20% for one
that alerts. The demo's own scheduled campaign, Loyalty points expiry, starts 5 minutes after the
server starts or the demo is reset. Every control on the panel has a one-line explanation under
it.

## Project layout

```
src/
  app/                 Screens (expo-router: one file per route)
    index.tsx            campaign list (Feature 1)
    campaign/[id].tsx    campaign detail
    preview.tsx          notification previewer (Feature 2)
    settings.tsx
    _layout.tsx          root: lock gate, data layer, error boundary
  features/
    campaigns/         list and detail ViewModels, their pure state functions, components
    preview/           previewer ViewModel, layout rules, notification mock
    alerts/            crossing rule, watcher, alert store, notifications (Feature 3)
    lock/              lock gate, biometric flow, relock policy (Feature 3)
    permission/        notification permission: rules, shared state, dialogs, list reminder
    settings/          persisted settings store, ViewModel
  data/                API client, zod schemas, errors, SQLite cache, repository, React Query
  lib/                 health thresholds, formatting
  ui/                  design tokens and shared components
mock-server/           Fastify mock Campaign Service + simulation engine + control panel
docs/                  system design (Part 5: .docx + PDF), diagrams, screenshots
```

Android terms, for readers coming from Kotlin:

| Here | Android equivalent |
|---|---|
| ViewModel hook (`useCampaignListViewModel`) | `ViewModel` exposing `StateFlow` |
| TanStack Query | Repository + a polling `Flow`, with caching, retry and lifecycle-aware pausing |
| axios + zod | Retrofit + Moshi/kotlinx.serialization |
| expo-sqlite (SQLCipher) | Room with SQLCipher |
| expo-secure-store | EncryptedSharedPreferences / Keystore |
| zustand `persist` | DataStore |
| expo-local-authentication | BiometricPrompt |

## How it was built

Built with Claude Code (AI). The plan, the decisions and how the work was checked are in
[`PLAN.md`](PLAN.md) and [`ENGINEERING_NOTES.md`](ENGINEERING_NOTES.md#6-ai-assistance). Each
commit is one step, and each says what was checked on the emulator.
