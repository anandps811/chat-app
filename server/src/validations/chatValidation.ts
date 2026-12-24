import { z } from "zod";
import mongoose from "mongoose";

/**
 * Validation for MongoDB ObjectId
 */
const objectIdSchema = z
  .string()
  .refine((val) => mongoose.Types.ObjectId.isValid(val), { message: "Invalid ID format" })
  .transform((v) => v.toLowerCase());

/**
 * Validation for chat ID parameter
 */
export const chatIdParamSchema = z.object({
  chatId: objectIdSchema,
});

/**
 * Validation for user ID parameter
 */
export const userIdParamSchema = z.object({
  userId: objectIdSchema,
});

/**
 * Validation for message ID parameter
 */
export const messageIdParamSchema = z.object({
  messageId: objectIdSchema,
});

/**
 * Validation for chat and message IDs
 */
export const chatMessageIdParamsSchema = z.object({
  chatId: objectIdSchema,
  messageId: objectIdSchema,
});

/**
 * Validation for pagination query parameters
 */
export const paginationQuerySchema = z.object({
  page: z
    .string()
    .regex(/^\d+$/)
    .transform(Number)
    .pipe(z.number().int().min(1).max(100000))
    .optional()
    .default(1),
  limit: z
    .string()
    .regex(/^\d+$/)
    .transform(Number)
    .pipe(z.number().int().min(1).max(100))
    .optional()
    .default(50),
});

/**
 * Validation for send message request body
 */
export const sendMessageSchema = z
  .object({
    content: z
      .string()
      .trim()
      .max(5000, "Message content must not exceed 5000 characters")
      .optional(),
    imageUrl: z.string().max(2048).startsWith("https://").url("Invalid image URL").optional(),
    voiceMessageUrl: z
      .string()
      .max(2048)
      .startsWith("https://")
      .url("Invalid voice message URL")
      .optional(),
    voiceMessageDuration: z
      .number()
      .int()
      .min(0)
      .max(3600, "Voice message duration must not exceed 3600 seconds")
      .optional(),
  })
  .refine((data) => data.content || data.imageUrl || data.voiceMessageUrl, {
    message: "Message content, image, or voice message is required",
    path: ["content"],
  });

export type SendMessageInput = z.infer<typeof sendMessageSchema>;

/**
 * Validation for update profile request body
 */
export const updateProfileSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Name must be at least 2 characters")
      .max(100, "Name must not exceed 100 characters")
      .optional(),
    email: z.string().trim().email("Invalid email address").max(254).toLowerCase().optional(),
    bio: z.string().trim().max(500, "Bio must not exceed 500 characters").optional(),
  })
  .refine((data) => Object.keys(data).length > 0, "Provide a profile field.");

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

/**
 * Validation for search users query parameter
 */
export const searchUsersQuerySchema = z.object({
  q: z
    .string()
    .trim()
    .min(1, "Search query is required")
    .max(100, "Search query must not exceed 100 characters")
    .trim(),
});

export type SearchUsersQuery = z.infer<typeof searchUsersQuerySchema>;
