import mongoose from "mongoose";
import { env } from "../config/env.js";
export async function withTransaction<T>(
  work: (session: mongoose.ClientSession | null) => Promise<T>,
) {
  const topology = await mongoose.connection.db?.admin().command({ hello: 1 });
  if (topology?.setName || topology?.msg === "isdbgrid")
    return mongoose.connection.transaction(work);
  if (env.NODE_ENV === "production") throw Error("Signup requires a replica set");
  return work(null);
}
