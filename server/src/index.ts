import "dotenv/config";
import express, { type Request, type Response } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { createServer } from "node:http";
import authRoutes from "./routes/authRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import chatRoutes from "./routes/chatRoutes.js";
import { connectDatabase, isDatabaseConnected } from "./config/db.js";
import mongoose from "mongoose";
import { env, origins } from "./config/env.js";
import { initializeSocket } from "./config/socket.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import { securityHeaders } from "./middleware/security.js";
import { generalLimiter } from "./middleware/rateLimiter.js";
import { logger } from "./utils/logger.js";

const app = express();
const httpServer = createServer(app);
const PORT = env.PORT;

// Security headers - must be applied early
app.use(securityHeaders);

app.set("trust proxy", env.TRUST_PROXY_HOPS);
app.use((req, res, next) => {
  const origin = req.get("origin");
  if (origin && !origins.includes(origin)) {
    res.status(403).json({ message: "Origin denied" });
    return;
  }
  next();
});
app.use(cors({ origin: origins, credentials: true }));
// Parse cookies - must be before routes
app.use(cookieParser());

// Parse JSON request bodies
app.use(express.json());

// Apply general rate limiting to all routes
app.use("/api", generalLimiter);

app.get("/", (_req: Request, res: Response) => {
  res.json({ message: "Chat app Backend API is running!" });
});

app.get("/health", (_req: Request, res: Response) => {
  const ok = isDatabaseConnected();
  res.status(ok ? 200 : 503).json({ status: ok ? "ok" : "unavailable" });
});

// Authentication routes
app.use("/api/auth", authRoutes);
// User profile and search routes
app.use("/api/users", userRoutes);
// Chat routes
app.use("/api/chats", chatRoutes);

// 404 handler - must be after all routes
app.use(notFoundHandler);

// Centralized error handler - must be last
app.use(errorHandler);

const startServer = async () => {
  try {
    await connectDatabase();

    // Initialize Socket.IO
    const io = initializeSocket(httpServer);
    const shutdown = async () => {
      setTimeout(() => process.exit(1), 10000).unref();
      await io.close();
      await mongoose.disconnect();
    };
    process.once("SIGINT", shutdown);
    process.once("SIGTERM", shutdown);

    httpServer.listen(Number(PORT), "0.0.0.0", () => {
      logger.info(`Server is running on http://localhost:${PORT}`);
      logger.info(`Socket.IO server initialized`);
      logger.info(`Environment: ${env.NODE_ENV}`);
    });
  } catch (error) {
    logger.error("Failed to start server", { error });
    process.exit(1);
  }
};

startServer();

export default app;
