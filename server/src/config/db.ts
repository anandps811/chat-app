import mongoose from "mongoose";
import { env } from "./env.js";
import Chat from "../models/Chat.js";
import User from "../models/User.js";
import RefreshToken from "../models/RefreshToken.js";
export async function connectDatabase() {
  await mongoose.connect(env.MONGODB_URI, {
    maxPoolSize: env.MONGODB_MAX_POOL_SIZE,
    serverSelectionTimeoutMS: env.MONGODB_SERVER_SELECTION_TIMEOUT_MS,
  });
  if (env.NODE_ENV === "production") {
    const topology = await mongoose.connection.db?.admin().command({ hello: 1 });
    if (!topology?.setName && topology?.msg !== "isdbgrid")
      throw Error("Production requires MongoDB replica set or mongos");
  }
  await Promise.all([Chat.init(), User.init(), RefreshToken.init()]);
}
export const isDatabaseConnected = () => mongoose.connection.readyState === 1;
