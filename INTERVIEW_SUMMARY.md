# Chatly project walkthrough

## Portfolio description

Built a TypeScript messaging app for web, iOS and Android with React, Expo, Express, MongoDB and Socket.IO. Shared session and inbox logic across clients, implemented per-device session revocation and tested live chat between two browser contexts.

## Demo

1. Start the API and web app using the [setup guide](README.md). Use separate browser profiles for two accounts.
2. Search for the second account and start a conversation. Send a message, switch to the recipient and show the unread count clearing.
3. Like the message, reply, and reload to show persistent history. Hide the conversation, then send another message from the other profile.
4. Show the [API tests](server/test/api.mjs) for simultaneous conversation creation, access checks and session rotation.

## Design choices to discuss

- A unique participant-pair key handles concurrent chat creation. Atomic MongoDB updates return the intended message or reaction even when both users write.
- Browser cookies and native SecureStore protect long-lived session credentials. Both clients keep access tokens in memory.
- One shared TypeScript store handles pagination, stale responses and live events. The web and native apps render platform-specific controls.
- Embedded history simplifies small chats but limits growth. A larger deployment would use a message collection indexed by chat and cursor, a shared Socket.IO adapter and distributed rate limiting.

Use only the claims you can demonstrate. No production usage or throughput metrics have been measured.
