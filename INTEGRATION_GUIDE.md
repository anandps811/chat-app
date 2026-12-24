# HTTP and real-time contract

All application paths start with `/api`. Use JSON request bodies. Protected routes expect `Authorization: Bearer <accessToken>`. Errors include a human-readable `message` and validation errors may include field-level `details`.

| Method and path                             | Body or query                       | Result                                                                      |
| ------------------------------------------- | ----------------------------------- | --------------------------------------------------------------------------- |
| POST /auth/signup                           | name, email, mobileNumber, password | 201 with user and accessToken                                               |
| POST /auth/login                            | emailOrPhone, password              | user and accessToken                                                        |
| POST /auth/refresh                          | Refresh credential                  | Rotated session                                                             |
| POST /auth/restore                          | Browser cookie                      | Rotated session or null when absent                                         |
| POST /auth/logout                           | Refresh credential                  | 204 and current session revoked                                             |
| PUT /users/profile                          | One or more of name, email, bio     | Updated user                                                                |
| GET /users/search                           | q                                   | Up to 20 matching names and IDs excluding yourself                          |
| GET /chats                                  |                                     | Visible chats, previews and unread counts                                   |
| POST /chats/:userId                         |                                     | Existing or new chat with the peer                                          |
| GET /chats/:chatId/messages                 | page and limit                      | Chronological messages, newest page first, default 50, maximum 100 per page |
| POST /chats/:chatId/messages                | content                             | 201 with the persisted message                                              |
| PUT /chats/:chatId/read                     |                                     | Current user added to read receipts                                         |
| PUT /chats/:chatId/messages/:messageId/like |                                     | isLiked and likesCount                                                      |
| DELETE /chats/:chatId                       |                                     | Conversation hidden for the caller                                          |

Browsers use credentials mode `include`. Native clients set `X-Client: native` on authentication requests and send the latest `refreshToken` from SecureStore in the refresh or logout body. Never put credentials in URLs. Only one concurrent rotation of a refresh credential can succeed.

Connect Socket.IO to the API origin with `auth.token` set to the access token. Listen for `new-message` and `message-like-toggled`. The server targets authenticated user rooms. Refresh history after reconnection. Use one transport per send to avoid creating two messages. Clients use POST to open chats. The older GET route with a user ID remains for compatibility.

See [contracts](shared/contracts.d.ts), [API tests](server/test/api.mjs) and [browser checks](server/test/browser.js).
