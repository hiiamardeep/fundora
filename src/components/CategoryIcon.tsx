import {
  Baby,
  Banknote,
  BookOpen,
  Briefcase,
  Bus,
  Car,
  Coffee,
  Coins,
  CreditCard,
  Dumbbell,
  Ellipsis,
  Film,
  Fuel,
  Gift,
  GraduationCap,
  Heart,
  HeartPulse,
  Home,
  Landmark,
  Laptop,
  Music,
  PawPrint,
  Percent,
  Phone,
  PiggyBank,
  Plane,
  Receipt,
  Shirt,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Star,
  Store,
  TrendingUp,
  Utensils,
  Wallet,
  Wifi,
  type LucideIcon,
} from "lucide-react";

const CATEGORY_ICONS: Record<string, LucideIcon> = {
  utensils: Utensils,
  bus: Bus,
  "shopping-bag": ShoppingBag,
  receipt: Receipt,
  home: Home,
  "graduation-cap": GraduationCap,
  film: Film,
  "heart-pulse": HeartPulse,
  plane: Plane,
  sparkles: Sparkles,
  briefcase: Briefcase,
  laptop: Laptop,
  store: Store,
  percent: Percent,
  "trending-up": TrendingUp,
  coins: Coins,
  gift: Gift,
  coffee: Coffee,
  dumbbell: Dumbbell,
  baby: Baby,
  paw: PawPrint,
  phone: Phone,
  wifi: Wifi,
  car: Car,
  fuel: Fuel,
  shirt: Shirt,
  book: BookOpen,
  music: Music,
  "piggy-bank": PiggyBank,
  landmark: Landmark,
  heart: Heart,
  star: Star,
  ellipsis: Ellipsis,
};

const PAYMENT_ICONS: Record<string, LucideIcon> = {
  smartphone: Smartphone,
  banknote: Banknote,
  "credit-card": CreditCard,
  landmark: Landmark,
  wallet: Wallet,
  ellipsis: Ellipsis,
};

export function CategoryIcon({
  icon,
  size = 18,
  strokeWidth = 1.9,
  className,
}: {
  icon: string;
  size?: number;
  strokeWidth?: number;
  className?: string;
}) {
  const Icon = CATEGORY_ICONS[icon] ?? Ellipsis;
  return <Icon size={size} strokeWidth={strokeWidth} className={className} aria-hidden="true" />;
}

export function PaymentIcon({
  icon,
  size = 14,
  className,
}: {
  icon: string;
  size?: number;
  className?: string;
}) {
  const Icon = PAYMENT_ICONS[icon] ?? Ellipsis;
  return <Icon size={size} strokeWidth={1.9} className={className} aria-hidden="true" />;
}
