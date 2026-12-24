import type { Request, RequestHandler, Response } from "express";
import {
  signupService,
  loginService,
  refreshTokenService,
  logoutService,
  lifetime,
} from "../services/authService.js";
import { createUserSchema, loginSchema } from "../validations/userValidation.js";
import { env } from "../config/env.js";
import { UnauthorizedError } from "../utils/errors.js";
import { disconnectSession } from "../config/socket.js";

function respond(req: Request, res: Response, session: Awaited<ReturnType<typeof loginService>>) {
  res.set("Cache-Control", "no-store");
  if (req.get("X-Client") === "native") return res.json(session);
  const { refreshToken, ...body } = session;
  res.cookie("refreshToken", refreshToken, {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: lifetime,
    path: "/",
  });
  return res.json(body);
}
function token(req: Request) {
  const value =
    req.get("X-Client") === "native" ? req.body?.refreshToken : req.cookies?.refreshToken;
  if (typeof value !== "string" || !value) throw new UnauthorizedError("Sign in required.");
  return value;
}
export const signup: RequestHandler = async (req, res) => {
  const { name, email, mobileNumber, password } = createUserSchema.parse(req.body);
  const session = await signupService(name, email, mobileNumber, password);
  respond(req, res.status(201), session);
};
export const login: RequestHandler = async (req, res) => {
  const { emailOrPhone, password } = loginSchema.parse(req.body);
  respond(req, res, await loginService(emailOrPhone, password));
};
export const refreshToken: RequestHandler = async (req, res) => {
  if (req.path === "/restore" && !req.cookies?.refreshToken) {
    res.json(null);
    return;
  }
  respond(req, res, await refreshTokenService(token(req)));
};
export const logout: RequestHandler = async (req, res) => {
  const entry = await logoutService(token(req));
  if (entry) disconnectSession(String(entry._id));
  res.clearCookie("refreshToken", { path: "/" });
  res.sendStatus(204);
};
