import type { Message } from "../../../shared/contracts.js";
import { Types } from "mongoose";
import Chat from "../models/Chat.js";
import User from "../models/User.js";
import { ForbiddenError, NotFoundError, ValidationError } from "../utils/errors.js";
import type { SendMessageInput } from "../validations/chatValidation.js";

export async function access(id: string, userId: string) {
  const chat = await Chat.findById(id).select("participants").lean();
  if (!chat) throw new NotFoundError("Conversation not found.");
  if (!chat.participants.some((p) => String(p) === userId))
    throw new ForbiddenError("Access denied.");
  return chat.participants.map(String);
}
export async function openChat(me: string, peer: string) {
  if (me === peer) throw new ValidationError("Choose another person.");
  if (!(await User.exists({ _id: peer }))) throw new NotFoundError("User not found.");
  const pairKey = [me, peer].sort().join(":");
  const filter = { $or: [{ pairKey }, { participants: { $all: [me, peer], $size: 2 } }] };
  const update = {
    $set: { pairKey },
    $pull: { deletedBy: me },
    $setOnInsert: { participants: [me, peer] },
  };
  try {
    return await Chat.findOneAndUpdate(filter, update, {
      upsert: true,
      returnDocument: "after",
      setDefaultsOnInsert: false,
    })
      .select("participants")
      .lean();
  } catch (e) {
    if (!(e instanceof Error && "code" in e && e.code === 11000)) throw e;
    return Chat.findOneAndUpdate({ pairKey }, { $pull: { deletedBy: me } })
      .select("participants")
      .orFail()
      .lean();
  }
}
export async function send(chatId: string, userId: string, data: SendMessageInput) {
  const participants = await access(chatId, userId);
  const id = new Types.ObjectId();
  const now = new Date();
  const sender = await User.findById(userId).select("name").orFail();
  const result = await Chat.updateOne(
    { _id: chatId, participants: userId },
    {
      $push: { messages: { ...data, _id: id, senderId: userId, readBy: [userId], createdAt: now } },
      $set: { lastMessageAt: now, deletedBy: [] },
    },
  );
  if (!result.matchedCount) throw new NotFoundError("Conversation unavailable.");
  return {
    participants,
    message: {
      ...data,
      id: String(id),
      chatId,
      senderId: userId,
      senderName: sender.name,
      createdAt: now.toISOString(),
      timestamp: now.toISOString(),
      likedBy: [],
      likesCount: 0,
    } satisfies Message & Record<string, unknown>,
  };
}
export async function read(chatId: string, userId: string) {
  await access(chatId, userId);
  await Chat.updateOne(
    { _id: chatId, participants: userId },
    { $addToSet: { "messages.$[m].readBy": userId } },
    { arrayFilters: [{ "m.readBy": { $ne: new Types.ObjectId(userId) } }] },
  );
}
export async function like(chatId: string, messageId: string, userId: string) {
  const participants = await access(chatId, userId);
  const uid = new Types.ObjectId(userId),
    mid = new Types.ObjectId(messageId);
  const likes = { $ifNull: ["$$m.likedBy", []] };
  const chat = await Chat.findOneAndUpdate(
    { _id: chatId, "messages._id": mid, participants: userId },
    [
      {
        $set: {
          messages: {
            $map: {
              input: "$messages",
              as: "m",
              in: {
                $cond: [
                  { $eq: ["$$m._id", mid] },
                  {
                    $mergeObjects: [
                      "$$m",
                      {
                        likedBy: {
                          $cond: [
                            { $in: [uid, likes] },
                            { $setDifference: [likes, [uid]] },
                            { $setUnion: [likes, [uid]] },
                          ],
                        },
                      },
                    ],
                  },
                  "$$m",
                ],
              },
            },
          },
        },
      },
    ],
    { updatePipeline: true, returnDocument: "after" },
  )
    .select({ messages: { $elemMatch: { _id: mid } } })
    .lean();
  const message = chat?.messages[0];
  if (!message) throw new NotFoundError("Message not found.");
  return {
    participants,
    chatId,
    messageId,
    userId,
    isLiked: message.likedBy.map(String).includes(userId),
    likesCount: message.likedBy.length,
  };
}
