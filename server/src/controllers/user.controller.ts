import type { Request, Response } from "express";
import User from "../models/User.js";
import type { AuthRequest } from "../middleware/authMiddleware.js";

import { UnauthorizedError, NotFoundError, ValidationError } from "../utils/errors.js";
import { updateProfileSchema, searchUsersQuerySchema } from "../validations/chatValidation.js";

/**
 * Update user profile
 */
export const updateProfile = async (req: Request, res: Response) => {
  const authReq = req as AuthRequest;
  const currentUserId = authReq.user?.userId;

  if (!currentUserId) {
    throw new UnauthorizedError("Authentication required. Please log in to access this resource.");
  }

  // Validate body
  const bodyValidation = updateProfileSchema.safeParse(req.body);
  if (!bodyValidation.success) {
    throw new ValidationError(
      bodyValidation.error.issues[0]?.message ||
        "Invalid profile data. Please check the provided information and try again.",
    );
  }
  const { name, email, bio } = bodyValidation.data;

  const user = await User.findById(currentUserId);
  if (!user) {
    throw new NotFoundError(
      "User account not found. Your account may have been deleted. Please contact support.",
    );
  }

  // Update fields if provided
  if (name !== undefined) user.name = name;
  if (email !== undefined) user.email = email;
  if (bio !== undefined) user.bio = bio;

  await user.save();

  res.json({
    user: {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      bio: user.bio ?? "",
    },
  });
};

/**
 * Search users
 */
export const searchUsers = async (req: Request, res: Response) => {
  const authReq = req as AuthRequest;
  const currentUserId = authReq.user?.userId;

  if (!currentUserId) {
    throw new UnauthorizedError("Authentication required. Please log in to access this resource.");
  }

  // Validate query params
  const { q } = searchUsersQuerySchema.parse(req.query);
  const literal = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  // Search users by name, email, or mobile number (excluding current user)
  const users = await User.find({
    $and: [
      { _id: { $ne: currentUserId } },
      {
        $or: [
          { name: { $regex: literal, $options: "i" } },
          { email: q.toLowerCase() },
          { mobileNumber: q },
        ],
      },
    ],
  })
    .select("name")
    .limit(20)
    .lean();

  res.json({
    users: users.map((user) => ({
      id: user._id.toString(),
      name: user.name,
    })),
  });
};
