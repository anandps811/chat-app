import type { ErrorRequestHandler, RequestHandler } from "express";
import { ZodError } from "zod";
import mongoose from "mongoose";
import { AppError } from "../utils/errors.js";
import { logger } from "../utils/logger.js";

export const errorHandler: ErrorRequestHandler = (err: unknown, req, res, next) => {
  if (res.headersSent) {
    next(err);
    return;
  }
  if (err instanceof AppError) {
    res.status(err.statusCode).json({ message: err.message });
    return;
  }
  if (err instanceof ZodError) {
    const details = err.issues.map((i) => ({ field: i.path.join("."), message: i.message }));
    res.status(400).json({ message: details[0]?.message, details });
    return;
  }
  if (err instanceof Error && "code" in err && err.code === 11000) {
    res.status(409).json({ message: "That email or phone number is already registered." });
    return;
  }
  if (err instanceof mongoose.Error.ValidationError || err instanceof mongoose.Error.CastError) {
    res.status(400).json({ message: "Invalid input." });
    return;
  }
  if (
    err instanceof Error &&
    "status" in err &&
    typeof err.status === "number" &&
    [400, 413, 415].includes(err.status)
  ) {
    res
      .status(err.status)
      .json({ message: err.status === 413 ? "Request too large." : "Invalid request body." });
    return;
  }
  logger.error("Request failed", {
    method: req.method,
    path: req.path,
    error: err instanceof Error ? err.name : "Unknown",
  });
  res.status(500).json({ message: "Could not complete your request. Please try again." });
};
export const notFoundHandler: RequestHandler = (_req, res) => {
  res.status(404).json({ message: "Route not found." });
};
