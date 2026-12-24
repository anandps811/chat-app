import type { Request, RequestHandler } from "express";
import { verifyToken } from "../services/authService.js";
export interface AuthRequest extends Request {
  user?: { userId: string; id: string };
}
export const authenticateToken: RequestHandler = async (req, res, next) => {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    res.status(401).json({ message: "Sign in required." });
    return;
  }
  const { userId } = await verifyToken(header.slice(7));
  (req as AuthRequest).user = { id: userId, userId };
  next();
};
