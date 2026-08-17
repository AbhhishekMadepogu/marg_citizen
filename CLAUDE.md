# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

MARG Citizen — a React Native (0.86, React 19) mobile app ("MARG" = Monitoring Application for Road Governance). Citizens log in via mobile OTP, then report civic issues (potholes, streetlights, garbage, etc.) with a photo, GPS coordinates captured at the moment of the photo, an issue category, and an optional landmark. A History tab lists past reports.

## Commands

```sh
npm start              # Start Metro bundler
npm run android        # Build and run on Android
npm run ios            # Build and run on iOS (run `bundle install` then `bundle exec pod install` in ios/ first)
npm run lint           # ESLint (@react-native/eslint-config)
npm test               # Jest, via @react-native/jest-preset
npx tsc --noEmit       # Type-check only (no build script wraps this)
```

Run a single test file: `npm test -- __tests__/App.test.tsx`. There is currently only one test file.

Any change to a package with native code (e.g. `react-native-image-picker`, `@react-native-community/geolocation`, `react-native-vector-icons`, `react-native-screens`) needs a full native rebuild (`npm run android` / `pod install` + `npm run ios`), not just a Metro reload — a stale build typically shows up as a native module or view-manager error at runtime.

## Architecture

**Auth-gated navigation.** `App.tsx` wraps everything in `AuthProvider` (`src/hooks/useAuth.tsx`) and `AppStack` (`src/navigation/AppStack.tsx`). `AppStack` reads `isBootstrapping`/`isAuthenticated` from `useAuth` and switches between `PreAuthenticationStack` (OTP login) and `PostAuthenticationTabs` (bottom tab navigator: Report Issue, History) — there is no manual `navigation.navigate` between the two; the swap happens automatically when `AuthProvider`'s state changes.

**Auth/session state** lives entirely in `useAuth.tsx` (React Context, no Redux — `src/redux/` exists but is currently empty/unused):
- Access/refresh tokens persist in `AsyncStorage` under `marg_access_token` / `marg_refresh_token`.
- On mount, `AuthProvider` tries to restore a session from stored tokens (`isBootstrapping` gates the initial loading spinner in `AppStack`).
- `requestOtp` → `POST /auth/mobile/otp-request`, `login` → `POST /auth/mobile/login`, `getMe` → `GET /auth/mobile/me`. All calls hit `API_BASE_URL` from `src/utility/constants/apiConfig.ts` — currently hardcoded to a LAN IP (`http://10.2.133.47:8088/api/v1`); update this per dev machine when the backend host changes.
- Login is hardcoded to `login_type: "CITIZEN"`.

**API hooks pattern.** Feature-specific network calls live in their own hook under `src/hooks/`, following `useAuth.tsx`'s shape: local state for loading/error per request, plain `fetch()` (no shared client/axios), and errors surfaced via the shared `extractErrorMessage(response, fallback)` helper in `src/utility/api.ts` (reads a FastAPI-style `{ detail }` body). `useIssue.ts` is the second example: `GET /categories` for issue types and `POST /issues/report` (multipart `FormData`: `category_id`, `lat`, `lng`, optional `address`, `photo` file) for submission. Follow this pattern for new features rather than calling `fetch()` directly from a screen. Note: the `IssueType` shape (`{ id, name }`) returned by `/categories` is an assumption documented in `useIssue.ts` — verify against the real backend response.

**Screen structure** (`src/sections/<preAuthentication|postAuthentication>/<ScreenName>/`): each screen is a folder with `index.tsx` (component) and `styles.ts` (StyleSheet, imported as default `styles`). Follow this split for new screens rather than inlining styles.

**Shared components** live in `src/components/<ComponentName>/` (same `index.tsx` + `styles.ts` split as screens). `Hero` is the first one — the background-image/logo header used at the top of post-auth screens.

**Native permission helpers** live in `src/utility/helper/helper.ts`: `requestLocationPermission`, `requestCameraPermission` (Android needs an explicit `PermissionsAndroid.request` for `CAMERA` once the manifest declares it — `react-native-image-picker` won't request it implicitly), `openAppSettings`, `openLocationSettings`. Used by `ReportIssueScreen`'s capture flow, which fetches GPS position *after* the photo is taken (not before opening the camera), so the coordinates reflect the moment of capture.

**Constants over literals** — always prefer existing constants files instead of inlining values:
- `src/utility/constants/navigationString.ts` — all navigator/screen route names.
- `src/utility/constants/appString.ts` — all user-facing copy, namespaced per screen.
- `src/utility/constants/themeColors.ts` — the full color palette.

**Icons**: four icon families are used by convention — `react-native-vector-icons/Feather` (`Icon`, most screens), `.../FontAwesome5` (`FA5Icon`), `.../MaterialCommunityIcons` (`MCIcon`), and `.../FontAwesome` (used specifically for the bottom tab bar icons in `PostAuthenticationTabs.tsx`). Custom SVG icons (e.g. `src/assets/icons/lock.tsx`) are hand-written React components. `src/assets/icons/margLogo.tsx` just re-exports a PNG via `require`, despite the `.tsx` extension. Sizing commonly uses `moderateScale` from `react-native-size-matters`.

## Known rough edges

- `PostAuthenticationTabs.tsx` imports `ReportIssueScreen`/`HistoryScreen` twice under two names each (`TasksScreen`/`ProfileScreen` are unused leftover aliases from an earlier version of the screens) — pre-existing lint errors (`no-unused-vars`); don't be misled by the stale names.
- `LoginScreen/index.tsx` has two unused imports (`SafeAreaView`, `ICON_SIZE`) — pre-existing lint errors, harmless.
- `package.json` scripts `enable-xiomi` / `enable-lava` are `adb reverse tcp:8081 tcp:8081` bound to specific device serials — personal dev-machine conveniences, not portable across machines.

## Conventions

- Indentation is 4 spaces in `src/` (differs from the 2-space Prettier default elsewhere in the repo — match the surrounding file).
- Prettier: single quotes, trailing commas, `arrowParens: 'avoid'` (see `.prettierrc.js`).
