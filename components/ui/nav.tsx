"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarDays,
  DoorOpen,
  Home,
  LayoutGrid,
  Package,
  ShieldCheck,
  UserRound,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { UserRole } from "@/lib/types";

export interface NavItem {
  href: string;
  label: string;
  icon: "home" | "rooms" | "events" | "assets" | "reception" | "showcase" | "admin" | "me";
  staffOnly?: boolean;
  adminOnly?: boolean;
}

const ICONS = {
  home: Home,
  rooms: DoorOpen,
  events: CalendarDays,
  assets: Package,
  reception: Users,
  showcase: LayoutGrid,
  admin: ShieldCheck,
  me: UserRound,
};

export const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Home", icon: "home" },
  { href: "/rooms", label: "Rooms", icon: "rooms" },
  { href: "/events", label: "Events", icon: "events" },
  { href: "/assets", label: "Assets", icon: "assets" },
  { href: "/reception", label: "Reception", icon: "reception", staffOnly: true },
  { href: "/showcase", label: "Showcase", icon: "showcase" },
  { href: "/admin", label: "Admin", icon: "admin", adminOnly: true },
];

export function visibleNav(role: UserRole): NavItem[] {
  return NAV_ITEMS.filter((item) => {
    if (item.adminOnly) return role === "admin";
    if (item.staffOnly) return role === "staff" || role === "admin";
    return true;
  });
}

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function SidebarNav({ role }: { role: UserRole }) {
  const pathname = usePathname();
  const items = visibleNav(role);

  return (
    <nav className="space-y-1" aria-label="Main">
      {items.map((item) => {
        const Icon = ICONS[item.icon];
        const active = isActive(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-[var(--radius-control)] px-3 py-2.5 text-sm font-medium transition-colors",
              active
                ? "bg-hub-green text-white"
                : "text-ink/80 hover:bg-hub-green-soft hover:text-hub-green",
            )}
          >
            <Icon className="h-[18px] w-[18px]" strokeWidth={active ? 2.2 : 1.9} />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

const MOBILE: NavItem[] = [
  { href: "/", label: "Home", icon: "home" },
  { href: "/rooms", label: "Rooms", icon: "rooms" },
  { href: "/events", label: "Events", icon: "events" },
  { href: "/assets", label: "Assets", icon: "assets" },
  { href: "/me", label: "Me", icon: "me" },
];

export function BottomNav() {
  const pathname = usePathname();
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 backdrop-blur lg:hidden"
      aria-label="Primary"
    >
      <ul className="mx-auto flex max-w-lg items-stretch justify-between px-2 pb-[env(safe-area-inset-bottom)]">
        {MOBILE.map((item) => {
          const Icon = ICONS[item.icon];
          const active =
            item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          return (
            <li key={item.href} className="flex-1">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 py-2 text-[10px] font-medium",
                  active ? "text-hub-green" : "text-muted",
                )}
              >
                <Icon className="h-5 w-5" strokeWidth={active ? 2.3 : 1.9} />
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
