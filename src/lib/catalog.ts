export type TxType = "income" | "expense";

export type PaymentMethod =
  | "upi"
  | "cash"
  | "debit_card"
  | "credit_card"
  | "bank_transfer"
  | "wallet"
  | "other";

export interface PaymentMethodInfo {
  value: PaymentMethod;
  label: string;
  short: string;
  icon: string;
}

export const PAYMENT_METHODS: PaymentMethodInfo[] = [
  { value: "upi", label: "UPI", short: "UPI", icon: "smartphone" },
  { value: "cash", label: "Cash", short: "Cash", icon: "banknote" },
  { value: "debit_card", label: "Debit Card", short: "Debit", icon: "credit-card" },
  { value: "credit_card", label: "Credit Card", short: "Credit", icon: "credit-card" },
  { value: "bank_transfer", label: "Bank Transfer", short: "Bank", icon: "landmark" },
  { value: "wallet", label: "Wallet", short: "Wallet", icon: "wallet" },
  { value: "other", label: "Other", short: "Other", icon: "ellipsis" },
];

export const PAYMENT_METHOD_VALUES = PAYMENT_METHODS.map((p) => p.value) as [PaymentMethod, ...PaymentMethod[]];

export function paymentMethodInfo(value: string): PaymentMethodInfo {
  return PAYMENT_METHODS.find((p) => p.value === value) ?? PAYMENT_METHODS[PAYMENT_METHODS.length - 1];
}

export interface CategoryIconOption {
  key: string;
  label: string;
}

export const CATEGORY_ICON_OPTIONS: CategoryIconOption[] = [
  { key: "utensils", label: "Food" },
  { key: "bus", label: "Transport" },
  { key: "shopping-bag", label: "Shopping" },
  { key: "receipt", label: "Bills" },
  { key: "home", label: "Home" },
  { key: "graduation-cap", label: "Education" },
  { key: "film", label: "Entertainment" },
  { key: "heart-pulse", label: "Health" },
  { key: "plane", label: "Travel" },
  { key: "sparkles", label: "Personal care" },
  { key: "briefcase", label: "Salary" },
  { key: "laptop", label: "Freelance" },
  { key: "store", label: "Business" },
  { key: "percent", label: "Interest" },
  { key: "trending-up", label: "Investments" },
  { key: "coins", label: "Money" },
  { key: "gift", label: "Gifts" },
  { key: "coffee", label: "Coffee" },
  { key: "dumbbell", label: "Fitness" },
  { key: "baby", label: "Kids" },
  { key: "paw", label: "Pets" },
  { key: "phone", label: "Phone" },
  { key: "wifi", label: "Internet" },
  { key: "car", label: "Car" },
  { key: "fuel", label: "Fuel" },
  { key: "shirt", label: "Clothing" },
  { key: "book", label: "Books" },
  { key: "music", label: "Music" },
  { key: "piggy-bank", label: "Savings" },
  { key: "landmark", label: "Bank" },
  { key: "heart", label: "Family" },
  { key: "star", label: "Favourite" },
  { key: "ellipsis", label: "Other" },
];

export const CATEGORY_ICON_KEYS = new Set(CATEGORY_ICON_OPTIONS.map((o) => o.key));

export const GOAL_ICONS = [
  "🎯", "💻", "🛡️", "✈️", "🎓", "📱", "🏠", "🚗",
  "💍", "🎸", "🏋️", "🐾", "🎁", "🌴", "📚", "💰",
];

export const GOAL_COLORS = [
  { key: "emerald", label: "Emerald", hex: "#19A576" },
  { key: "ocean", label: "Ocean", hex: "#3B9BD6" },
  { key: "violet", label: "Violet", hex: "#8B7CF6" },
  { key: "amber", label: "Amber", hex: "#E2A022" },
  { key: "rose", label: "Rose", hex: "#E96F95" },
  { key: "slate", label: "Slate", hex: "#7B8AA3" },
];

export const GOAL_COLOR_KEYS = new Set(GOAL_COLORS.map((c) => c.key));
export const GOAL_ICON_SET = new Set(GOAL_ICONS);

export function goalColorHex(key: string): string {
  return GOAL_COLORS.find((c) => c.key === key)?.hex ?? GOAL_COLORS[0].hex;
}

export interface DefaultCategory {
  type: TxType;
  name: string;
  icon: string;
}

export const DEFAULT_CATEGORIES: DefaultCategory[] = [
  // Income
  { type: "income", name: "Salary", icon: "briefcase" },
  { type: "income", name: "Freelance", icon: "laptop" },
  { type: "income", name: "Business", icon: "store" },
  { type: "income", name: "Interest", icon: "percent" },
  { type: "income", name: "Investment Income", icon: "trending-up" },
  { type: "income", name: "Other", icon: "coins" },
  // Expenses
  { type: "expense", name: "Food & Groceries", icon: "utensils" },
  { type: "expense", name: "Transportation", icon: "bus" },
  { type: "expense", name: "Shopping", icon: "shopping-bag" },
  { type: "expense", name: "Bills & Utilities", icon: "receipt" },
  { type: "expense", name: "Rent", icon: "home" },
  { type: "expense", name: "Education", icon: "graduation-cap" },
  { type: "expense", name: "Entertainment", icon: "film" },
  { type: "expense", name: "Health", icon: "heart-pulse" },
  { type: "expense", name: "Travel", icon: "plane" },
  { type: "expense", name: "Personal Care", icon: "sparkles" },
  { type: "expense", name: "Other", icon: "ellipsis" },
];
