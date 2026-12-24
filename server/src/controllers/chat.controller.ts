import type { RequestHandler, Request } from "express";
import { Types } from "mongoose";
import Chat from "../models/Chat.js";
import { access, openChat, send, read, like } from "../services/chatService.js";
import { publish, publishLike, isUserOnline } from "../config/socket.js";
import {
  chatIdParamSchema,
  userIdParamSchema,
  chatMessageIdParamsSchema,
  paginationQuerySchema,
  sendMessageSchema,
} from "../validations/chatValidation.js";
import type { AuthRequest } from "../middleware/authMiddleware.js";
import { UnauthorizedError } from "../utils/errors.js";

function current(req: Request) {
  const user = (req as AuthRequest).user;
  if (!user) throw new UnauthorizedError("Sign in required.");
  return user.userId;
}
export const getOrCreateChat: RequestHandler = async (req, res) => {
  const { userId } = userIdParamSchema.parse(req.params);
  res.json({ chat: await openChat(current(req), userId) });
};
export const getUserChats: RequestHandler = async (req, res) => {
  const me = new Types.ObjectId(current(req));
  const chats = await Chat.aggregate([
    { $match: { participants: me, deletedBy: { $ne: me } } },
    { $sort: { lastMessageAt: -1, updatedAt: -1 } },
    {
      $project: {
        timestamp: { $ifNull: ["$lastMessageAt", "$updatedAt"] },
        userId: { $first: { $setDifference: ["$participants", [me]] } },
        last: { $last: "$messages" },
        unreadCount: {
          $size: {
            $filter: {
              input: { $ifNull: ["$messages", []] },
              as: "m",
              cond: {
                $and: [
                  { $ne: ["$$m.senderId", me] },
                  { $not: [{ $in: [me, { $ifNull: ["$$m.readBy", []] }] }] },
                ],
              },
            },
          },
        },
      },
    },
    {
      $lookup: {
        from: "users",
        localField: "userId",
        foreignField: "_id",
        as: "peer",
        pipeline: [{ $project: { name: 1 } }],
      },
    },
    { $unwind: "$peer" },
    {
      $project: {
        id: "$_id",
        chatId: "$_id",
        userId: 1,
        name: "$peer.name",
        timestamp: 1,
        unreadCount: 1,
        lastMessage: { $ifNull: ["$last.content", ""] },
      },
    },
  ]);
  res.json({ chats: chats.map((c) => ({ ...c, isOnline: isUserOnline(String(c.userId)) })) });
};
export const getChatMessages: RequestHandler = async (req, res) => {
  const { chatId } = chatIdParamSchema.parse(req.params);
  const { page, limit } = paginationQuerySchema.parse(req.query);
  await access(chatId, current(req));
  const messages = await Chat.aggregate([
    { $match: { _id: new Types.ObjectId(chatId) } },
    {
      $project: {
        items: {
          $slice: [{ $reverseArray: { $ifNull: ["$messages", []] } }, (page - 1) * limit, limit],
        },
      },
    },
    { $unwind: "$items" },
    { $replaceRoot: { newRoot: "$items" } },
    {
      $lookup: {
        from: "users",
        localField: "senderId",
        foreignField: "_id",
        as: "sender",
        pipeline: [{ $project: { name: 1 } }],
      },
    },
    {
      $project: {
        id: "$_id",
        chatId: { $literal: chatId },
        senderId: 1,
        senderName: { $first: "$sender.name" },
        content: 1,
        imageUrl: 1,
        voiceMessageUrl: 1,
        voiceMessageDuration: 1,
        createdAt: 1,
        timestamp: "$createdAt",
        likedBy: { $ifNull: ["$likedBy", []] },
        likesCount: { $size: { $ifNull: ["$likedBy", []] } },
      },
    },
  ]);
  res.json({ messages: messages.reverse() });
};
export const sendMessage: RequestHandler = async (req, res) => {
  const { chatId } = chatIdParamSchema.parse(req.params);
  const result = await send(chatId, current(req), sendMessageSchema.parse(req.body));
  publish(result);
  res.status(201).json({ message: result.message });
};
export const markMessagesAsRead: RequestHandler = async (req, res) => {
  const { chatId } = chatIdParamSchema.parse(req.params);
  await read(chatId, current(req));
  res.json({ success: true });
};
export const toggleMessageLikeController: RequestHandler = async (req, res) => {
  const { chatId, messageId } = chatMessageIdParamsSchema.parse(req.params);
  const result = await like(chatId, messageId, current(req));
  publishLike(result);
  res.json({ success: true, isLiked: result.isLiked, likesCount: result.likesCount });
};
export const deleteChat: RequestHandler = async (req, res) => {
  const { chatId } = chatIdParamSchema.parse(req.params),
    me = current(req);
  await access(chatId, me);
  await Chat.updateOne({ _id: chatId }, { $addToSet: { deletedBy: me } });
  res.json({ success: true });
};
