import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { randomBytes } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { MongoMemoryReplSet } from "mongodb-memory-server-core";
import { io } from "socket.io-client";
import { createServer } from "node:net";

test("sessions, private chats and live delivery", { timeout: 180000 }, async (t) => {
  const db = await MongoMemoryReplSet.create({
    binary: { version: "7.0.24" },
    replSet: { count: 1 },
  });
  const probe = createServer().listen(0, "127.0.0.1");
  await once(probe, "listening");
  const port = probe.address().port;
  probe.close();
  const base = `http://127.0.0.1:${port}`;
  const server = spawn(process.execPath, ["dist/index.js"], {
    stdio: "inherit",
    env: {
      ...process.env,
      NODE_ENV: "production",
      ALLOWED_ORIGINS: "https://chat.example.org",
      MONGODB_URI: db.getUri(),
      PORT: String(port),
      JWT_SECRET: randomBytes(32).toString("hex"),
    },
  });
  t.after(async () => {
    if (server.exitCode === null) {
      server.kill();
      await once(server, "exit");
    }
    await db.stop();
  });
  for (let i = 0; i < 100; i++) {
    if (
      await fetch(`${base}/health`)
        .then((r) => r.ok)
        .catch(() => false)
    )
      break;
    await delay(100);
  }
  assert.equal((await fetch(`${base}/health`)).status, 200);
  const call = async (
    path,
    status,
    session,
    body,
    method = body ? "POST" : "GET",
    native = false,
  ) => {
    const r = await fetch(`${base}/api/${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(native ? { "X-Client": "native" } : {}),
        ...(session
          ? { Authorization: `Bearer ${session.accessToken}`, Cookie: session.cookie ?? "" }
          : {}),
      },
      body: JSON.stringify(body),
    });
    if (path === "auth/signup" && status === 201 && !native)
      assert.match(r.headers.get("set-cookie"), /HttpOnly; Secure; SameSite=Lax/);
    const data = status === 204 ? {} : await r.json();
    assert.equal(r.status, status, `${path} ${data.message}`);
    return { ...data, cookie: r.headers.get("set-cookie")?.split(";")[0] };
  };
  const password = `Test!${randomBytes(12).toString("hex")}5`;
  const account = (n) => ({
    name: `Person ${n}`,
    email: `${n}@example.org`,
    mobileNumber: `900000000${n}`,
    password,
  });
  const blocked = await fetch(`${base}/api/chats`, {
    headers: { Origin: "https://outside.example.org" },
  });
  assert.equal(blocked.status, 403);
  const malformed = await fetch(`${base}/api/auth/signup`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{",
  });
  assert.equal(malformed.status, 400);
  await call("chats", 401);
  await call("auth/login", 401, null, { emailOrPhone: "unknown@example.org", password });
  await call("missing", 404);

  await call("auth/signup", 400, null, { ...account(1), name: "  " });
  const a = await call("auth/signup", 201, null, account(1));
  assert.ok(a.cookie && !a.refreshToken && !a.user.password);
  await call("auth/signup", 409, null, account(1));
  const b = await call("auth/signup", 201, null, account(2), "POST", true);
  const c = await call("auth/signup", 201, null, account(3));
  const other = await call("auth/login", 200, null, { emailOrPhone: "1@EXAMPLE.ORG", password });
  const fresh = await call("auth/refresh", 200, a, {});
  await call("auth/refresh", 401, a, {});
  const nativeSession = await call(
    "auth/refresh",
    200,
    b,
    { refreshToken: b.refreshToken },
    "POST",
    true,
  );
  assert.equal((await call("users/search?q=%5B", 200, a)).users.length, 0);
  assert.equal((await call("users/profile", 200, a, { bio: "Hello" }, "PUT")).user.bio, "Hello");
  await call(`chats/${a.user.id}`, 400, a, {});
  const pair = await Promise.all([
    call(`chats/${b.user.id}`, 200, a, {}),
    call(`chats/${a.user.id}`, 200, b, {}),
  ]);
  const id = pair[0].chat._id;
  assert.equal(pair[1].chat._id, id);
  const path = `chats/${id}/messages`;
  await call(path, 403, c);
  await call(path, 403, c, { content: "No" });
  await call(`${path}?page=0`, 400, b);
  await call("chats/invalid/messages", 400, b);
  await call("users/profile", 400, a, { name: "   " }, "PUT");

  await call(path, 400, a, { content: "  " });
  const socket = io(base, {
    reconnection: false,
    auth: { token: b.accessToken },
    transports: ["websocket"],
  });
  t.after(() => socket.close());
  await once(socket, "connect", { signal: AbortSignal.timeout(5000) });
  socket.emit("join-chat", id);
  let deliveries = 0;
  socket.on("new-message", () => deliveries++);
  const incoming = once(socket, "new-message", { signal: AbortSignal.timeout(5000) });
  const { message } = await call(path, 201, a, { content: " Hi " });
  assert.equal((await incoming)[0].message.id, message.id);
  assert.equal((await call("chats", 200, b)).chats[0].unreadCount, 1);
  assert.equal((await call(path, 200, b)).messages[0].content, "Hi");
  await call(`chats/${id}/read`, 200, b, {}, "PUT");
  assert.equal((await call("chats", 200, b)).chats[0].unreadCount, 0);
  assert.equal((await call(`${path}/${message.id}/like`, 200, b, {}, "PUT")).likesCount, 1);
  assert.equal(deliveries, 1);
  await call(`chats/${id}`, 200, b, undefined, "DELETE");
  assert.equal((await call("chats", 200, b)).chats.length, 0);
  await call(path, 201, a, { content: "Another" });
  assert.equal((await call("chats", 200, b)).chats.length, 1);
  const page = await call(`${path}?page=2&limit=1`, 200, b);
  assert.equal(page.messages[0].id, message.id);
  const socketMsg = once(socket, "new-message", { signal: AbortSignal.timeout(5000) });
  socket.emit("send-message", { chatId: id, content: "From mobile" });
  assert.equal((await socketMsg)[0].message.content, "From mobile");
  const disconnected = once(socket, "disconnect", { signal: AbortSignal.timeout(5000) });
  await call(
    "auth/logout",
    204,
    nativeSession,
    { refreshToken: nativeSession.refreshToken },
    "POST",
    true,
  );
  await disconnected;
  await call("chats", 401, b);
  await call("auth/logout", 204, fresh, {});
  await call("chats", 401, fresh);
  await call("chats", 200, other);
});
