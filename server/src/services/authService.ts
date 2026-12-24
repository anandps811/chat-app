import type { Session } from "../../../shared/contracts.js";
import bcrypt from "bcrypt";
import { randomBytes, createHash } from "node:crypto";
import jwt, { type SignOptions } from "jsonwebtoken";
import User, { type IUser } from "../models/User.js";
import RefreshToken from "../models/RefreshToken.js";
import { env } from "../config/env.js";
import { InvalidCredentialsError, UnauthorizedError } from "../utils/errors.js";
import { withTransaction } from "../utils/transaction.js";
import type { ClientSession } from "mongoose";

export const lifetime = parseInt(env.JWT_REFRESH_EXPIRES_IN, 10) * 86400000;
const digest = (value: string) => createHash("sha256").update(value).digest("hex");
function credentials() {
  const refreshToken = randomBytes(48).toString("hex");
  return {
    refreshToken,
    record: { token: digest(refreshToken), expiresAt: new Date(Date.now() + lifetime) },
  };
}
function issue(user: IUser, sid: string, refreshToken: string): Session {
  const userId = String(user._id);
  const accessToken = jwt.sign({ userId, sid }, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN,
  } as SignOptions);
  return {
    accessToken,
    refreshToken,
    user: { id: userId, name: user.name, email: user.email, bio: user.bio ?? "" },
  };
}
async function start(user: IUser, session: ClientSession | null = null) {
  const { record, refreshToken } = credentials();
  const entry = await new RefreshToken({ ...record, userId: user._id }).save({ session });
  return issue(user, String(entry._id), refreshToken);
}
export async function signupService(
  name: string,
  email: string,
  mobileNumber: string,
  password: string,
) {
  const hash = await bcrypt.hash(password, 12);
  return withTransaction(async (session) => {
    const user = await new User({ name, email, mobileNumber, password: hash }).save({ session });
    return start(user, session);
  });
}
export async function loginService(emailOrPhone: string, password: string) {
  const user = await User.findOne(
    emailOrPhone.includes("@") ? { email: emailOrPhone } : { mobileNumber: emailOrPhone },
  ).select("+password");
  if (!user || !(await bcrypt.compare(password, user.password)))
    throw new InvalidCredentialsError("Incorrect email, phone number or password.");
  return start(user);
}
export async function refreshTokenService(value: string) {
  const { record, refreshToken } = credentials();
  const entry = await RefreshToken.findOneAndUpdate(
    { token: digest(value), expiresAt: { $gt: new Date() } },
    { $set: record },
  );
  const user = entry && (await User.findById(entry.userId));
  if (!entry || !user) throw new UnauthorizedError("Sign in again.");
  return issue(user, String(entry._id), refreshToken);
}
export const logoutService = (value: string) =>
  RefreshToken.findOneAndDelete({ token: digest(value) });
export async function verifyToken(value: string) {
  let payload: string | jwt.JwtPayload;
  try {
    payload = jwt.verify(value, env.JWT_SECRET, { algorithms: ["HS256"] });
  } catch {
    throw new UnauthorizedError("Sign in again.");
  }
  if (
    typeof payload === "string" ||
    !payload.exp ||
    !payload.sid ||
    !payload.userId ||
    !(await RefreshToken.exists({
      _id: payload.sid,
      userId: payload.userId,
      expiresAt: { $gt: new Date() },
    }))
  )
    throw new UnauthorizedError("Sign in again.");
  return { userId: String(payload.userId), sid: String(payload.sid), expires: payload.exp * 1000 };
}
