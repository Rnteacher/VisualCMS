/**
 * Icon registry — X7K-Fix.
 *
 * The SINGLE boundary that imports the one installed icon library
 * (`lucide-react`). It maps each curated, allowlisted icon id
 * (`foundation-widgets.ICON_NAMES`) to a real imported library component.
 *
 * Security / scope rules (enforced by assertions):
 *   - Exactly one icon library (`lucide-react`); no additional icon packages.
 *   - No remote/runtime icon fetching — every icon is a static import.
 *   - No raw SVG/HTML/path-data input; ids come only from the allowlist.
 *   - Invalid ids fall back to a safe default icon.
 *
 * The mapping is keyed by `IconName`, so it is impossible to register an icon
 * id that is not in the curated allowlist (the type would not compile).
 */

import type { LucideIcon } from "lucide-react";
import {
  ArrowRight,
  ArrowLeft,
  Check,
  Plus,
  ExternalLink,
  Mail,
  Phone,
  MapPin,
  Play,
  Star,
  Heart,
  Users,
  Lightbulb,
  BookOpen,
  Image,
  Calendar,
  Home,
  Menu,
  Search,
  ChevronDown,
  ChevronUp,
  ChevronRight,
  ChevronLeft,
  Globe,
  MessageCircle,
  Camera,
  ThumbsUp,
  PlaySquare,
  Music,
  Briefcase,
  Code,
} from "lucide-react";
import {
  DEFAULT_ICON_NAME,
  isIconName,
  type IconCategory,
  type IconName,
} from "./foundation-widgets";
import type { SocialLinkPlatform } from "./schema";

export type IconRegistryEntry = {
  id: IconName;
  /** The imported library component for this id. */
  Icon: LucideIcon;
  /** Optional grouping for the picker UI (not security-relevant). */
  category: IconCategory;
};

export const ICON_REGISTRY: Record<IconName, IconRegistryEntry> = {
  arrowRight: { id: "arrowRight", Icon: ArrowRight, category: "navigation" },
  arrowLeft: { id: "arrowLeft", Icon: ArrowLeft, category: "navigation" },
  chevronDown: { id: "chevronDown", Icon: ChevronDown, category: "navigation" },
  chevronUp: { id: "chevronUp", Icon: ChevronUp, category: "navigation" },
  chevronRight: { id: "chevronRight", Icon: ChevronRight, category: "navigation" },
  chevronLeft: { id: "chevronLeft", Icon: ChevronLeft, category: "navigation" },
  menu: { id: "menu", Icon: Menu, category: "navigation" },
  home: { id: "home", Icon: Home, category: "navigation" },
  externalLink: { id: "externalLink", Icon: ExternalLink, category: "navigation" },

  check: { id: "check", Icon: Check, category: "action" },
  plus: { id: "plus", Icon: Plus, category: "action" },
  search: { id: "search", Icon: Search, category: "action" },
  play: { id: "play", Icon: Play, category: "action" },

  mail: { id: "mail", Icon: Mail, category: "communication" },
  phone: { id: "phone", Icon: Phone, category: "communication" },
  mapPin: { id: "mapPin", Icon: MapPin, category: "communication" },
  globe: { id: "globe", Icon: Globe, category: "communication" },

  image: { id: "image", Icon: Image, category: "media" },
  calendar: { id: "calendar", Icon: Calendar, category: "media" },
  bookOpen: { id: "bookOpen", Icon: BookOpen, category: "media" },

  star: { id: "star", Icon: Star, category: "general" },
  heart: { id: "heart", Icon: Heart, category: "general" },
  users: { id: "users", Icon: Users, category: "general" },
  lightbulb: { id: "lightbulb", Icon: Lightbulb, category: "general" },
};

/**
 * Social-link platform → lucide icon mapping (X7O-A).
 *
 * This lucide version ships NO brand icons (Instagram/Facebook/etc. are absent),
 * and the phase forbids adding a second icon package. So each curated platform
 * maps to a GENERIC allowlisted lucide icon; platform identity is reinforced by
 * the visible label (text fallback). Keyed by `SocialLinkPlatform`, so it is
 * impossible to register a platform outside the curated allowlist. No raw SVG.
 */
export const SOCIAL_PLATFORM_ICONS: Record<SocialLinkPlatform, LucideIcon> = {
  website: Globe,
  email: Mail,
  phone: Phone,
  whatsapp: MessageCircle,
  instagram: Camera,
  facebook: ThumbsUp,
  youtube: PlaySquare,
  tiktok: Music,
  linkedin: Briefcase,
  github: Code,
};

/** Resolves a platform to its generic icon. Falls back to Globe. Never throws. */
export function getSocialPlatformIcon(platform: string): LucideIcon {
  return (
    SOCIAL_PLATFORM_ICONS[platform as SocialLinkPlatform] ??
    SOCIAL_PLATFORM_ICONS.website
  );
}

/**
 * Resolves an icon id to its registry entry, falling back safely to the default
 * icon for any missing/invalid/non-allowlisted id. Never throws.
 */
export function getIconEntry(id: string | undefined): IconRegistryEntry {
  if (isIconName(id)) return ICON_REGISTRY[id];
  return ICON_REGISTRY[DEFAULT_ICON_NAME];
}

/** All registry entries in display order (allowlist order). */
export function listIconEntries(): IconRegistryEntry[] {
  return Object.values(ICON_REGISTRY);
}
