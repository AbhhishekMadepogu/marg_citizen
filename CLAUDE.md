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

Any change to a package with native code (e.g. `react-native-image-picker`, `@react-native-community/geolocation`, `react-native-vector-icons`, `react-native-screens`, `react-native-config`) needs a full native rebuild (`npm run android` / `pod install` + `npm run ios`), not just a Metro reload — a stale build typically shows up as a native module or view-manager error at runtime.

### Android build variants (dev / qa / prod)

Android has three product flavors, each with its own app name, applicationId, and API host — configured in `android/app/build.gradle` (`productFlavors`) and via `react-native-config`, which injects the matching root `.env.dev` / `.env.qa` / `.env.prod` file (`API_BASE_URL`) into `Config.API_BASE_URL` (`react-native-config`), read by `src/utility/constants/apiConfig.ts`.

| Flavor | Script (run on device/emulator) | APK script | Output APK | App name | applicationId |
|---|---|---|---|---|---|
| dev  | `npm run android:dev`  | `npm run build-apk:dev`  | `android/app/build/outputs/apk/dev/release/dev-release.apk`   | dev-marg | `com.marg_citizen.dev` |
| qa   | `npm run android:qa`   | `npm run build-apk:qa`   | `android/app/build/outputs/apk/qa/release/qa-release.apk`     | qa-marg  | `com.marg_citizen.qa`  |
| prod | `npm run android:prod` | `npm run build-apk:prod` | `android/app/build/outputs/apk/prod/release/prod-release.apk` | marg     | `com.marg_citizen`     |

Each output APK is named `<flavor>-<buildType>.apk` (e.g. `dev-debug.apk`) rather than Gradle's generic `app-<flavor>-<buildType>.apk`, via the `applicationVariants.all { ... outputFileName = ... }` hook at the bottom of `android/app/build.gradle`.

Because dev/qa carry an `applicationIdSuffix`, all three can be installed side by side on one device. `react-native-config`'s flavor detection (`android/dotenv.gradle`) inspects the Gradle task names of a single invocation, so never assemble two flavors in the same `gradlew` command (e.g. `assembleDevRelease assembleQaRelease` together) — it'll pick one `.env` file for both; each npm script already runs Gradle once per flavor, so this only matters if invoking Gradle directly.

## Architecture

**Auth-gated navigation.** `App.tsx` wraps everything in `QueryClientProvider` (TanStack Query; client + AppState→`focusManager` wiring in `src/utility/queryClient.ts`), then `AuthProvider` (`src/hooks/useAuth.tsx`) and `AppStack` (`src/navigation/AppStack.tsx`). `AppStack` reads `isBootstrapping`/`isAuthenticated` from `useAuth` and switches between `PreAuthenticationStack` (OTP login) and `PostAuthenticationTabs` (bottom tab navigator: Report Issue, History) — there is no manual `navigation.navigate` between the two; the swap happens automatically when `AuthProvider`'s state changes.

**Auth/session state** lives entirely in `useAuth.tsx` (React Context, no Redux — `src/redux/` exists but is currently empty/unused):
- Access/refresh tokens persist in `AsyncStorage` under `marg_access_token` / `marg_refresh_token`.
- On mount, `AuthProvider` tries to restore a session from stored tokens (`isBootstrapping` gates the initial loading spinner in `AppStack`).
- `requestOtp` → `POST /auth/mobile/otp-request`, `login` → `POST /auth/mobile/login`, `getMe` → `GET /auth/mobile/me`. All calls hit `API_BASE_URL` from `src/utility/constants/apiConfig.ts`, which reads `Config.API_BASE_URL` (`react-native-config`) from the `.env.<dev|qa|prod>` file matching the running Android build variant — see "Android build variants" below. The dev value defaults to a LAN IP (`http://10.2.133.47:8088/api/v1`); update `.env.dev` per dev machine when the backend host changes.
- Login is hardcoded to `login_type: "CITIZEN"`.
- OTP request, login and token refresh are `useMutation`s inside the provider (their `isPending` is exposed as `isRequestingOtp` / `isLoggingIn` / `isRefreshingToken`); the current user is the `queryKeys.me` query, seeded via `getMe()` (`queryClient.query`). `logout()` calls `queryClient.clear()` so no cached data survives into another citizen's session.

**API hooks pattern (TanStack Query).** Every network call goes through TanStack Query — `useQuery` for reads, `useMutation` for writes — wrapped in a feature hook under `src/hooks/`; screens never call `fetch()` directly. Query keys live in `src/utility/constants/queryKeys.ts`. Authenticated requests use `authFetch` from `useAuth` (attaches the bearer token, refreshes + retries once on 401); errors are thrown as `Error` with the message from the shared `extractErrorMessage(response, fallback)` helper in `src/utility/api.ts` (reads a FastAPI-style `{ detail }` body), so screens render `error.message`. `useIssue.ts` exports `useIssueTypes` (`GET /categories`), `useMyReports` (`GET /issues/my-reports`) and `useReportIssue` (`POST /issues/report`, multipart `FormData`: `category_id`, `lat`, `lng`, optional `address`, `photo` file — invalidates `myReports` on success). Screens derive "loading" as `isFetching && !data` (not `isPending`) so a retry after an error shows the loading state again. Note: the `IssueType` shape (`{ id, name }`) returned by `/categories` is an assumption documented in `useIssue.ts` — verify against the real backend response.

**Screen structure** (`src/sections/<preAuthentication|postAuthentication>/<ScreenName>/`): each screen is a folder with `index.tsx` (component) and `styles.ts` (StyleSheet, imported as default `styles`). Follow this split for new screens rather than inlining styles.

**Shared components** live in `src/components/<ComponentName>/` (same `index.tsx` + `styles.ts` split as screens). `Hero` is the first one — the background-image/logo header used at the top of post-auth screens. Loading placeholders: `Skeleton` is a shimmer block sized entirely by its `style` (native-driver `Animated` loop, no gradient library); `ReportCardSkeleton` composes it into History's card shape; `ReportPhoto` shows a `Skeleton` until its image loads.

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
