# Kavach Fitness mobile app

Expo (React Native) app for members, trainers, partners (gym owners) and staff. It uses the same REST API as the website, so there is no separate backend to run.

Stack: Expo SDK 58, Expo Router, TypeScript (strict), TanStack Query, react-hook-form with zod, `expo-secure-store` for the refresh token, Outfit and Bebas Neue fonts. No analytics or tracking SDKs.

This folder is a standalone project. It is not an npm workspace, so install it on its own.

## Setup

Node 22 or newer.

```bash
cd mobile
npm install
cp .env.example .env.local   # optional, the defaults point at the live API
npm start
```

| Variable | Default | What it is |
| --- | --- | --- |
| `EXPO_PUBLIC_API_URL` | `https://vajra-fitness-gym-management.vercel.app/api` | API base URL |
| `EXPO_PUBLIC_SITE_URL` | `https://vajra-fitness-gym-management.vercel.app` | Website, used for the partner signup link |

`EXPO_PUBLIC_` values end up inside the app bundle. Never put secrets in them.

To use a local API from a phone, point `EXPO_PUBLIC_API_URL` at your computer's LAN address (for example `http://192.168.1.20:5000/api`), not `localhost`.

## Running on a phone

**Expo Go.** Install Expo Go from the Play Store or App Store, run `npm start`, scan the QR code. Every module the app uses ships with Expo Go, so this is the quickest way to try it.

**Development build.** Closer to the real app (your own icon, name and bundle id):

```bash
npx eas-cli@latest build --profile development --platform android
```

Install the build on the phone, then run `npm start` and open the project from the dev client.

## Android app without the Play Store

People can install the APK from `/download` on the website. GitHub builds it:

1. Once only, add two repository secrets on GitHub (Settings, Secrets and variables, Actions): `ANDROID_KEYSTORE_BASE64` and `ANDROID_KEYSTORE_PASSWORD`. The key alias is `kavach`.
2. Push a tag such as `mobile-v1.0.0`. The Android workflow builds and signs the app and replaces the file in the `apps` release.

Keep the keystore and its password backed up. Android refuses an update signed with a different key, so people would have to uninstall first. Installed copies don't update themselves; people download the new file.

There is no equivalent for iPhone. iPhone users add the website to their home screen until the app is on the App Store.

## Building for the stores

`eas.json` has three profiles:

- `development`: dev client, internal distribution.
- `preview`: installable APK for testers.
- `production`: store builds, version number managed by EAS.

```bash
npx eas-cli@latest login
npx eas-cli@latest build --profile production --platform all
npx eas-cli@latest submit --platform android   # or ios
```

## Push notifications

Push works in a real build, not in Expo Go on Android and not in a simulator. It stays off until these are done once:

1. `npx eas-cli@latest init` writes the project id to `app.json`.
2. Android: create a Firebase project for `in.kavachfitness.app`, then upload its FCM V1 service account key with `npx eas-cli@latest credentials`. Never commit the key.
3. iOS: EAS creates the push key when you build with your Apple Developer account.

## Before the first store release

- Decide the bundle id. `in.kavachfitness.app` can't change after the first upload.
- Account deletion URL for the Play Console: `<site>/delete-account`. Privacy policy: `<site>/privacy`.
- Data safety form: name, email, phone, fitness info (weight, height, body fat), purchase history and a device token, all for app functionality. No ads or tracking.
- Give the reviewers a demo member login and a demo gym owner login.
- Screenshots from a real phone.

## Checks

```bash
npm run typecheck                         # tsc --noEmit
npm test                                  # vitest: refresh logic, error messages, formatting
npx expo install --check                  # SDK compatible versions
npx expo export --platform android        # bundles the JS, catches import errors
```

## How it maps to the API

Every request sends `X-Client: mobile`. With that header the API returns the refresh token in the response body instead of a cookie.

- The access token (15 minutes) is kept in memory only. The refresh token goes in the OS keychain or keystore through SecureStore.
- On a 401 the client calls `POST /auth/refresh` with `{ refreshToken }` and retries. The refresh token rotates on every use and presenting an old one ends the session, so parallel requests share a single refresh call (`src/api/client.ts`).
- Sign out calls `POST /auth/logout` with the refresh token and clears it locally even when offline.
- A changed password ends every session on the server, so the app asks you to sign in again.

| Screen | Endpoints |
| --- | --- |
| Sign in, sign up, forgot password | `POST /auth/login`, `/auth/register/member`, `/auth/register/trainer`, `/auth/forgot-password`, gym picker `GET /gym` |
| Session | `GET /auth/me`, `POST /auth/refresh`, `POST /auth/logout` |
| Profile | `PUT /auth/profile`, `PUT /auth/password` |
| Member home, workouts, attendance, payments | `/members/my-profile`, `/members/enroll`, `/memberships/my`, `/fees/member/:id`, `/workouts/member/:id`, `/attendance/my` |
| Trainer clients, bookings, workouts | `/members/gym/:gymId`, `/bookings/trainer/my`, `PATCH /bookings/:id`, `/workouts/gym/:gymId`, `POST /workouts/member/:id` |
| Member classes, personal training, progress, nutrition | `/classes/gym/:gymId`, `POST /classes/:id/book`, `/bookings/trainers`, `/bookings/slots`, `/bookings`, `/progress`, `/nutrition` |
| Partner reminders, bookings, plans, team, expenses | `/reminders/gym/:gymId`, `/bookings/gym/:gymId`, `/plans/admin/gym/:gymId`, `/staff/gym/:gymId`, `/expenses/gym/:gymId` |
| Notifications, delete account | `/notifications`, `/notifications/push-token`, `POST /auth/delete-account` |
| Partner today, members, fees, check-in | `/gym/:gymId/stats`, `/attendance/gym/:gymId`, `/enquiries/gym/:gymId`, `/fees/gym/:gymId`, `/members/gym/:gymId`, `/members/:id` |
| Partner enquiries, profit and loss, shop, supplier orders | `/enquiries`, `/reports/gym/:gymId/business`, `/inventory/gym/:gymId/products`, `/sales`, `/purchases` |
| Staff check-in, members | `/members/gym/:gymId`, `GET` and `POST /attendance/gym/:gymId` |

Trainers waiting for approval see an "awaiting approval" screen. An expired gym subscription makes the API read-only; the app shows a plain message when a change is refused.

Online fee payment, editing plans, products and staff, and placing supplier orders stay on the website for now. Gym owners register on the website too (`/partner/register`).

## Project layout

```
app/              screens (Expo Router): (auth), member, trainer, partner, staff, detail screens
src/api/          HTTP client, session storage, endpoint functions, types
src/components/   shared UI
src/screens/      screens shared by more than one role (profile, check-in, members)
src/providers/    auth and theme
src/lib/          formatting, validation, roles
src/theme.ts      colours, type scale, spacing
assets/           icons and splash, generated from frontend/public/favicon.svg
```

## What the owner needs to supply

- An Expo account (free) to run EAS builds.
- A Google Play developer account and an Apple Developer Program membership to publish.
- The bundle id. `app.json` uses `in.kavachfitness.app` for both iOS and Android as a placeholder. Replace it with a reverse domain you own before the first store build; it cannot be changed after publishing.
- A review of the icons and splash in `assets/`. They were generated from the web favicon and are fine for testing, but check them against the store guidelines.
- A decision on the domain: `kavachfitness.in` is not registered yet, so the privacy policy URL and bundle id cannot use it.
- Store listing text, screenshots and a privacy policy URL.
