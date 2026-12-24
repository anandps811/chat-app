# Chatly for iOS and Android

Expo SDK 58, React Native 0.88 and strict TypeScript. The app has a small state-driven navigation flow for authentication, conversations, a thread and profile editing. Android hardware back closes the current screen. There are no deep links or file-based routes.

`store.ts` connects Expo SecureStore and Socket.IO to the shared HTTP and inbox code in `../shared`. `Account.tsx` contains sign-in, registration and profile forms. `App.tsx` renders the conversation list and thread. `ui.tsx` supplies controls and styling. Metro watches the sibling shared directory.

## Run

Start the [API](../README.md) first. From this directory, use Node 24.3+ and run

```sh
npm ci
npm start
```

Use a compatible Expo Go or development build. Run `npm run android` for the Android emulator or `npm run ios` for the iOS Simulator on macOS. The app uses the following addresses in development.

| Target           | API address                                                                                                                                                                                                                            |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Android emulator | `http://10.0.2.2:3001/api`                                                                                                                                                                                                             |
| iOS Simulator    | `http://localhost:3001/api`                                                                                                                                                                                                            |
| Physical phone   | Set `EXPO_PUBLIC_API_BASE_URL` in `mobile/.env` to a reachable URL such as `http://192.168.1.20:3001/api` on a trusted development LAN. Replace the IP with your computer's address. Use HTTPS if the device blocks cleartext traffic. |

For a custom endpoint, copy `.env.example` to `.env`, edit it and restart with `npm start -- --clear`. The URL is bundled into the app. Keep secrets on the server. The API host must also accept WebSocket connections at `/socket.io`. The Expo development tunnel only forwards Metro.

## Check and release

```sh
npm run typecheck
npx expo install --check
npx expo export --platform all
```

The export produces JavaScript bundles. For store distribution configure an HTTPS API endpoint, unique iOS bundle identifier and Android package name, artwork, version codes, signing credentials and an EAS project. Run EAS from this directory with the whole repository available, including `shared/`. Review the two npm overrides for fingerprint matching and plist parsing when upgrading Expo.

Test a real iPhone and Android phone before release. Check cold start, keyboard resizing, safe areas, accessibility font sizes, background and resume, poor connectivity, expired sessions, logout and message delivery between devices. SecureStore persists the refresh token. Conversation data and draft text are held in memory. There is no offline outbox or background notification service. Review the public-release requirements in the root README.
