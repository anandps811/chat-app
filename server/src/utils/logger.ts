import winston from "winston";
import { env } from "../config/env.js";
export const logger = winston.createLogger({
  level: env.LOG_LEVEL ?? "info",
  format: winston.format.json(),
  transports: [new winston.transports.Console()],
});
