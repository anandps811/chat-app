import type { Server as HTTPServer } from "node:http";
import { Server } from "socket.io";
import { z } from "zod";
import { origins } from "./env.js";
import { verifyToken } from "../services/authService.js";
import { send, access, like, read } from "../services/chatService.js";
import {
  chatIdParamSchema,
  chatMessageIdParamsSchema,
  sendMessageSchema,
} from "../validations/chatValidation.js";

let io: Server;
export const disconnectSession = (id: string) => io.in(`session:${id}`).disconnectSockets();
export const isUserOnline = (id: string) => io.sockets.adapter.rooms.has(`user:${id}`);
export function publish({ participants, message }: Awaited<ReturnType<typeof send>>) {
  const target = io.to(participants.map((id) => `user:${id}`));
  target.emit("new-message", { message });
  target.emit("chat-updated", {
    chatId: message.chatId,
    lastMessage: message.content,
    timestamp: message.timestamp,
  });
}
export function publishLike({ participants, ...result }: Awaited<ReturnType<typeof like>>) {
  io.to(participants.map((id) => `user:${id}`)).emit("message-like-toggled", result);
}
export function initializeSocket(server: HTTPServer) {
  io = new Server(server, {
    cors: { origin: origins, credentials: true },
    maxHttpBufferSize: 32768,
    allowRequest: (req, cb) =>
      cb(
        null,
        !req.headers.origin ||
          origins.includes(req.headers.origin) ||
          req.headers.origin === `https://${req.headers.host}` ||
          req.headers.origin === `http://${req.headers.host}`,
      ),
  });
  io.use(async (socket, next) => {
    try {
      socket.data.session = await verifyToken(socket.handshake.auth.token);
      next();
    } catch {
      next(new Error("Sign in again."));
    }
  });
  io.on("connection", (socket) => {
    const { userId, sid, expires } = socket.data.session as Awaited<ReturnType<typeof verifyToken>>;
    socket.join([`session:${sid}`, `user:${userId}`]);
    const timer = setTimeout(() => socket.disconnect(true), Math.max(0, expires - Date.now()));
    socket.on("disconnect", () => clearTimeout(timer));
    let windowStart = Date.now(),
      count = 0;
    const on = (name: string, action: (data: unknown) => Promise<void>) =>
      socket.on(name, async (data) => {
        if (Date.now() - windowStart >= 60000) {
          windowStart = Date.now();
          count = 0;
        }
        if (++count > 180 || Date.now() >= expires) {
          socket.disconnect(true);
          return;
        }
        try {
          await action(data);
        } catch {
          socket.emit("error", { message: "Could not complete this action." });
        }
      });
    on("join-chat", async (data) => {
      const { chatId } = chatIdParamSchema.parse({ chatId: data });
      await access(chatId, userId);
      await socket.join(`chat:${chatId}`);
    });
    on("leave-chat", async (data) => {
      await socket.leave(`chat:${chatIdParamSchema.parse({ chatId: data }).chatId}`);
    });
    on("typing", async (data) => {
      const { chatId, isTyping } = chatIdParamSchema.extend({ isTyping: z.boolean() }).parse(data);
      if (socket.rooms.has(`chat:${chatId}`))
        socket.to(`chat:${chatId}`).emit("user-typing", { chatId, isTyping, userId });
    });
    on("mark-read", async (data) => {
      const { chatId } = chatIdParamSchema.parse(data);
      await read(chatId, userId);
      socket.to(`chat:${chatId}`).emit("messages-read", { chatId, userId });
    });
    on("send-message", async (data) => {
      const { chatId } = chatIdParamSchema.parse(data);
      const result = await send(chatId, userId, sendMessageSchema.parse(data));
      publish(result);
      socket.emit("message-sent", { messageId: result.message.id, chatId });
    });
    on("toggle-message-like", async (data) => {
      const { chatId, messageId } = chatMessageIdParamsSchema.parse(data);
      publishLike(await like(chatId, messageId, userId));
    });
  });
  return io;
}
