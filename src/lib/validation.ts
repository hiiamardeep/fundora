import { z } from "zod";
import {
  CATEGORY_ICON_KEYS,
  GOAL_COLOR_KEYS,
  GOAL_ICON_SET,
  PAYMENT_METHOD_VALUES,
} from "./catalog";
import { MONTH_RE, isValidDateStr } from "./dates";

const dateString = z
  .string()
  .refine(
    (v) => isValidDateStr(v) && v >= "2000-01-01" && v <= "2100-12-31",
    "Choose a valid date.",
  );

const amountText = z
  .string({ error: "Enter an amount." })
  .trim()
  .min(1, "Enter an amount.")
  .max(24, "That amount is too large.");

const optionalAmountText = z
  .string()
  .trim()
  .max(24, "That amount is too large.")
  .optional()
  .default("");

const text = (label: string, min: number, max: number) =>
  z
    .string({ error: `${label} is required.` })
    .trim()
    .min(min, min <= 1 ? `${label} is required.` : `${label} should be at least ${min} characters.`)
    .max(max, `${label} should be at most ${max} characters.`);

const emailField = z
  .string({ error: "Email is required." })
  .trim()
  .toLowerCase()
  .min(3, "Enter a valid email address.")
  .max(254, "Enter a valid email address.")
  .regex(/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, "Enter a valid email address.");

export const registerSchema = z.object({
  name: text("Name", 2, 60),
  email: emailField,
  password: z
    .string({ error: "Password is required." })
    .min(8, "Password should be at least 8 characters.")
    .max(100, "Password is too long."),
});

export const loginSchema = z.object({
  email: emailField,
  password: z.string({ error: "Password is required." }).min(1, "Password is required.").max(100),
});

export const transactionSchema = z.object({
  type: z.enum(["income", "expense"], { error: "Choose income or expense." }),
  amount: amountText,
  categoryId: z.string({ error: "Choose a category." }).min(1, "Choose a category.").max(64),
  date: dateString,
  paymentMethod: z.enum(PAYMENT_METHOD_VALUES, { error: "Choose a payment method." }),
  note: z.string().trim().max(160, "Note should be at most 160 characters.").optional().default(""),
});

export const categoryCreateSchema = z.object({
  type: z.enum(["income", "expense"], { error: "Choose a category type." }),
  name: text("Category name", 2, 32),
  icon: z
    .string()
    .refine((v) => CATEGORY_ICON_KEYS.has(v), "Choose an icon for the category."),
});

export const categoryUpdateSchema = z.object({
  name: text("Category name", 2, 32),
  icon: z
    .string()
    .refine((v) => CATEGORY_ICON_KEYS.has(v), "Choose an icon for the category."),
});

export const budgetSchema = z.object({
  month: z.string().regex(MONTH_RE, "Choose a valid month."),
  overallLimit: optionalAmountText,
  savingsTarget: optionalAmountText,
  categories: z
    .array(
      z.object({
        categoryId: z.string().min(1).max(64),
        limit: optionalAmountText,
      }),
    )
    .max(100)
    .optional()
    .default([]),
});

export const budgetCopySchema = z.object({
  month: z.string().regex(MONTH_RE, "Choose a valid month."),
});

export const challengeCreateSchema = z.object({
  template: z.string().min(1, "Choose a challenge template.").max(20),
  name: z.string().trim().max(60, "Challenge name should be at most 60 characters.").optional().default(""),
  theme: z.string().max(30).optional(),
  target: optionalAmountText,
  tileCount: z.coerce.number().int().min(5, "Choose at least 5 tiles.").max(100, "Choose at most 100 tiles.").optional(),
});

export const challengeTileSchema = z.object({
  tileId: z.string().min(1).max(64),
  saved: z.boolean(),
});

export const challengeActionSchema = z.object({
  action: z.enum(["pause", "resume", "reset", "delete"]),
});

export const goalSchema = z.object({
  name: text("Goal name", 2, 50),
  target: amountText,
  targetDate: z.union([z.string(), z.null()]).optional().default(null),
  icon: z.string().refine((v) => GOAL_ICON_SET.has(v), "Choose a goal icon."),
  color: z.string().refine((v) => GOAL_COLOR_KEYS.has(v), "Choose a goal colour."),
});

export const goalEntrySchema = z.object({
  amount: amountText,
  direction: z.enum(["contribution", "withdrawal"], { error: "Choose contribution or withdrawal." }),
  date: dateString,
  note: z.string().trim().max(120, "Note should be at most 120 characters.").optional().default(""),
});

export const settingsSchema = z.object({
  name: text("Name", 2, 60).optional(),
  email: emailField.optional(),
  currency: z.string().max(8).optional(),
  theme: z.enum(["light", "dark", "system"]).optional(),
  notify50: z.boolean().optional(),
  notify80: z.boolean().optional(),
  notify100: z.boolean().optional(),
});

export const passwordSchema = z.object({
  currentPassword: z.string({ error: "Enter your current password." }).min(1, "Enter your current password.").max(100),
  newPassword: z
    .string({ error: "Enter a new password." })
    .min(8, "New password should be at least 8 characters.")
    .max(100, "New password is too long."),
});

export const deleteAccountSchema = z.object({
  password: z.string({ error: "Enter your password to confirm." }).min(1, "Enter your password to confirm.").max(100),
});
