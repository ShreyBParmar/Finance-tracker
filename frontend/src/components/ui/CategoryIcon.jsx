import {
  Briefcase,
  Building2,
  Car,
  Coffee,
  Film,
  Gift,
  GraduationCap,
  HeartPulse,
  Home,
  Laptop,
  Plane,
  PlusCircle,
  Receipt,
  ShoppingBag,
  Tag,
  TrendingUp,
  Utensils,
  Wallet,
  Zap,
} from "lucide-react";

const ICON_MAP = {
  briefcase: Briefcase,
  laptop: Laptop,
  "building-2": Building2,
  "trending-up": TrendingUp,
  gift: Gift,
  "plus-circle": PlusCircle,
  utensils: Utensils,
  car: Car,
  "shopping-bag": ShoppingBag,
  home: Home,
  "graduation-cap": GraduationCap,
  "heart-pulse": HeartPulse,
  film: Film,
  zap: Zap,
  plane: Plane,
  receipt: Receipt,
  coffee: Coffee,
  wallet: Wallet,
  tag: Tag,
};

export function CategoryIcon({ name = "tag", color = "#64748b", className = "h-4 w-4" }) {
  const Icon = ICON_MAP[name] || Tag;
  return <Icon className={className} style={{ color }} />;
}
