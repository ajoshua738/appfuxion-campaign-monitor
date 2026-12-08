@AGENTS.md

# CLAUDE.md: appfuxion-campaign-monitor

Adrian's take-home assessment for Appfuxion, **Mobile Frontend track**: Part 0
(`ENGINEERING_NOTES.md`), Part 2 (the React Native "Campaign Monitoring & Alerting App") and
Part 5 (a system design document in Microsoft Word with an architecture diagram). Non-junior,
so Part 2 Feature 3 (failure alerts plus biometric lock) is in scope too.
**Due 10 December 2026, 23:59.**

## How we work

**`PLAN.md` is the build plan**: every step, what "done" means, the schedule and the cut
order. Follow it step by step and update it when a decision changes. UI mockups (a clickable
prototype): https://claude.ai/artifact/Ez7AD9gYEaoF5U1r1B5wsj

- **Step by step, and Adrian reviews each part before the next one starts.** Build one piece,
  explain it in Android terms (he knows Kotlin, MVVM, coroutines, Room, Retrofit, Glide, and is
  new to React Native), then stop for his review. Do not run ahead into the next feature.
- **Commits:** one per step (split a big step), each with a short title plus a description of
  what and why. Push only after Adrian has reviewed the step. Comments short and only where the
  code doesn't explain itself.
- **Android first.** Build and verify everything on the Android emulator. iOS (simulator) is
  checked only at the end, if there is time.
- The whole project is AI-built with Claude Code, and the assessment asks us to say so.
  `ENGINEERING_NOTES.md` has to say it plainly, and Adrian must be able to defend every
  decision, so explain the *why* as we go.

## Git and GitHub: this repo only uses the personal account

- Commits in this repo are authored as `ajoshua738 <adrianjoshua738@gmail.com>`, set in this
  repo's **local** git config. Never change the global git config; every other repo on this Mac
  uses the work identity (`adrianmodefair`).
- The remote is **github.com/ajoshua738** (public repo). Before any commit, check that
  `git config --local user.name` reads `ajoshua738` (don't read or print the email in
  commands; a privacy hook blocks it).
- `gh` on this Mac is logged in as the work account. Never use `gh` to create the repo or act
  on the personal account. Pushing works because `adrianmodefair` is a collaborator on the
  personal repo.

## Stack

Expo SDK 58 (React Native 0.88, React 19, TypeScript), expo-router (routes in `src/app/`).
Run it as a **development build**, not Expo Go, because biometrics and notifications need
native modules:

```bash
npx expo run:android      # build + install + Metro (Android emulator Medium_Phone_API_36)
npx expo run:ios          # same for the iOS simulator (CocoaPods)
npx expo start --dev-client   # Metro only, when the app is already installed
npm run check             # typecheck + lint + tests: must pass before every commit
```

Design tokens live in `src/ui/theme.ts`. Use `AppText` and the tokens, never raw colours or
font names. Fonts are embedded natively (expo-font plugin), so after changing fonts or the
app id run `npx expo prebuild --clean --platform android` before building.

`android/` and `ios/` are generated (Continuous Native Generation) and git-ignored. Configure
native behaviour in `app.json`, never by hand.
