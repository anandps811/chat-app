import { z } from "zod";
const phone = z
  .string()
  .trim()
  .regex(/^\d{10}$/, "Enter a 10-digit phone number.");
export const createUserSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().toLowerCase().max(254).email(),
  mobileNumber: phone,
  password: z
    .string()
    .min(8)
    .refine((v) => Buffer.byteLength(v) <= 72, "Use at most 72 bytes.")
    .regex(
      /^(?=.*[A-Z])(?=.*[a-z])(?=.*\d)(?=.*[^a-zA-Z0-9])/,
      "Include uppercase, lowercase, a number and a symbol.",
    ),
});
export const loginSchema = z.object({
  emailOrPhone: z
    .string()
    .trim()
    .toLowerCase()
    .max(254)
    .pipe(z.union([z.string().email(), phone])),
  password: z.string().min(1).max(100),
});
