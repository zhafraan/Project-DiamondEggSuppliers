"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Boxes,
  Home,
  LayoutDashboard,
  LogIn,
  ShieldCheck,
  UserCheck,
  Users,
} from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { canManageUsers, isStaffRole } from "@/lib/domain/roles";

interface NavItem {
  href: string;
  label: string;
  icon: typeof Home;
  matchExact?: boolean;
}

interface BottomNavProps {
  variant: "public" | "dashboard";
}

export function BottomNav({ variant }: BottomNavProps) {
  const pathname = usePathname();
  const { profile } = useAuth();

  let items: NavItem[];

  if (variant === "dashboard") {
    items = [
      {
        href: "/dashboard",
        label: "Ringkasan",
        icon: LayoutDashboard,
        matchExact: true,
      },
      {
        href: "/dashboard/stok",
        label: "Stok",
        icon: Boxes,
      },
    ];

    if (canManageUsers(profile?.role)) {
      items.push({
        href: "/dashboard/users",
        label: "User",
        icon: Users,
      });
    }

    items.push({
      href: "/",
      label: "Etalase",
      icon: Home,
      matchExact: true,
    });
  } else if (profile && isStaffRole(profile.role) && profile.isActive) {
    items = [
      {
        href: "/",
        label: "Etalase",
        icon: Home,
        matchExact: true,
      },
      {
        href: "/dashboard",
        label: "Dashboard",
        icon: LayoutDashboard,
        matchExact: true,
      },
      {
        href: "/dashboard/stok",
        label: "Stok",
        icon: Boxes,
      },
    ];
  } else {
    items = [
      {
        href: "/",
        label: "Etalase",
        icon: Home,
        matchExact: true,
      },
      {
        href: "/login",
        label: profile ? "Akun Saya" : "Pembeli",
        icon: profile ? UserCheck : LogIn,
      },
      {
        href: "/staff/login",
        label: "Staff",
        icon: ShieldCheck,
      },
    ];
  }

  return (
    <nav
      aria-label="Navigasi cepat satu tangan"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/98 pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <ul
        className="mx-auto grid max-w-[640px] gap-1 px-2 py-1.5"
        style={{
          gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))`,
        }}
      >
        {items.map((item) => {
          const Icon = item.icon;
          const isActive = item.matchExact
            ? pathname === item.href
            : pathname === item.href || pathname.startsWith(`${item.href}/`);

          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={`flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-[8px] px-2 py-1.5 text-xs transition-colors ${
                  isActive
                    ? "bg-surface-subtle font-semibold text-primary"
                    : "font-medium text-ink-muted hover:bg-canvas hover:text-ink"
                }`}
              >
                <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
