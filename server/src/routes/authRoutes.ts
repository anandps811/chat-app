import { Router } from "express";
import { signup, login, refreshToken, logout } from "../controllers/auth.controller.js";
import { authLimiter, refreshLimiter } from "../middleware/rateLimiter.js";

const router = Router();

// Authentication routes with rate limiting
router.post("/signup", authLimiter, signup);
router.post("/login", authLimiter, login);
router.post("/refresh", refreshLimiter, refreshToken);
router.post("/restore", refreshLimiter, refreshToken);
router.post("/logout", logout);

export default router;
