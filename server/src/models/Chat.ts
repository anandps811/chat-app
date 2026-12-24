import mongoose, { Schema, type Document, type Types } from "mongoose";

const messageSubSchema = new Schema(
  {
    senderId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    content: String,
    imageUrl: String,
    voiceMessageUrl: String,
    voiceMessageDuration: Number,
    readBy: [{ type: Schema.Types.ObjectId, ref: "User" }],
    likedBy: [{ type: Schema.Types.ObjectId, ref: "User" }],
  },
  { timestamps: true },
);

export interface IChat extends Document {
  pairKey?: string;
  participants: Types.ObjectId[];
  lastMessageAt?: Date;
  deletedBy?: Types.ObjectId[];
  messages: Types.DocumentArray<mongoose.InferSchemaType<typeof messageSubSchema>>;
}

const chatSchema = new Schema<IChat>(
  {
    pairKey: { type: String, unique: true, sparse: true },
    participants: [{ type: Schema.Types.ObjectId, ref: "User", required: true }],
    lastMessageAt: Date,
    deletedBy: [{ type: Schema.Types.ObjectId, ref: "User" }],
    messages: [messageSubSchema],
  },
  { timestamps: true },
);

chatSchema.index({ participants: 1 });
chatSchema.index({ lastMessageAt: -1 });

export default mongoose.model<IChat>("Chat", chatSchema);
