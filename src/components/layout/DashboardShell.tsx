"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  BarChart3,
  Boxes,
  ClipboardList,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Settings,
  ShoppingBag,
  Users,
} from "lucide-react";
import { RoleGuard } from "@/components/auth/RoleGuard";
import { BottomNav } from "@/components/layout/BottomNav";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { useAuth } from "@/components/providers/AuthProvider";
import {
  canManageStoreSettings,
  canManageUsers,
  getRoleLabel,
} from "@/lib/domain/roles";
import type { UserRole } from "@/types/domain";

interface DashboardShellProps {
  allowedRoles: readonly UserRole[];
  children: ReactNode;
}

export function DashboardShell({
  allowedRoles,
  children,
}: DashboardShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { profile, signOut } = useAuth();
  const [signingOut, setSigningOut] = useState(false);

  const showSettings = canManageStoreSettings(profile?.role);

  const navItems = [
    {
      href: "/dashboard",
      label: "Ringkasan",
      icon: LayoutDashboard,
      exact: true,
      visible: true,
    },
    {
      href: "/dashboard/kasir",
      label: "Kasir Kios",
      icon: ShoppingBag,
      exact: false,
      visible: true,
    },
    {
      href: "/dashboard/pesanan",
      label: "Pesanan & Kurir",
      icon: ClipboardList,
      exact: false,
      visible: true,
    },
    {
      href: "/dashboard/stok",
      label: "Stok Real-Time",
      icon: Boxes,
      exact: false,
      visible: true,
    },
    {
      href: "/dashboard/laporan",
      label: "Laporan",
      icon: BarChart3,
      exact: false,
      visible: true,
    },
    {
      href: "/dashboard/users",
      label: "Daftar User",
      icon: Users,
      exact: false,
      visible: canManageUsers(profile?.role),
    },
    {
      href: "/dashboard/pengaturan",
      label: "Pengaturan",
      icon: Settings,
      exact: false,
      visible: showSettings,
    },
  ].filter((item) => item.visible);

  async function handleLogout() {
    setSigningOut(true);
    try {
      await signOut();
      router.push("/staff/login");
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <RoleGuard allowedRoles={allowedRoles}>
        <div className="flex min-h-screen flex-col">
          <header className="border-b border-border bg-surface">
            <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-3 px-4 py-3 sm:px-6">
              <Link
                href="/dashboard"
                className="flex min-h-[44px] min-w-0 items-center gap-3 rounded-[8px] pr-2"
              >
                <Image
                  src="/images/diamond-egg-mark.jpg"
                  alt="Diamond Egg Suppliers"
                  width={36}
                  height={36}
                  className="h-9 w-9 shrink-0 rounded-[8px] object-cover"
                />
                <div className="min-w-0">
                  <p className="truncate font-display text-sm font-bold leading-tight text-primary sm:text-base">
                    Diamond Egg Suppliers
                  </p>
                  <p className="truncate text-xs text-ink-muted">
                    Portal Operasional Staff
                  </p>
                </div>
              </Link>

              <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
                <NotificationBell />

                {showSettings && (
                  <Link
                    href="/dashboard/pengaturan"
                    aria-label="Pengaturan Toko"
                    className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[8px] border transition-colors md:hidden ${
                      pathname === "/dashboard/pengaturan"
                        ? "border-primary/30 bg-surface-subtle text-primary"
                        : "border-border bg-surface text-ink hover:bg-surface-subtle"
                    }`}
                  >
                    <Settings className="h-5 w-5" aria-hidden="true" />
                  </Link>
                )}

                <Link
                  href="/"
                  className="hidden min-h-[44px] items-center gap-1.5 rounded-[8px] border border-border bg-surface px-3 text-xs font-semibold text-ink transition-colors hover:bg-surface-subtle lg:inline-flex"
                >
                  <span>Etalase</span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>

                {profile && (
                  <div className="hidden text-right sm:block">
                    <p className="max-w-[160px] truncate text-xs font-semibold text-ink">
                      {profile.name || profile.email}
                    </p>
                    <span className="inline-block rounded-full bg-surface-subtle px-2 py-0.5 text-[11px] font-semibold text-primary">
                      {getRoleLabel(profile.role)}
                    </span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  disabled={signingOut}
                  aria-label={signingOut ? "Keluar..." : "Keluar"}
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-[8px] border border-border bg-surface px-3 text-xs font-semibold text-ink shadow-[var(--shadow-control)] transition-colors hover:bg-surface-subtle disabled:opacity-60 sm:px-3.5 sm:text-sm"
                >
                  <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="hidden sm:inline">
                    {signingOut ? "Keluar..." : "Keluar"}
                  </span>
                </button>
              </div>
            </div>

            <nav
              aria-label="Navigasi dashboard desktop"
              className="hidden border-t border-border/70 bg-surface md:block"
            >
              <div className="mx-auto flex max-w-[1200px] items-center gap-1 overflow-x-auto px-4 py-1.5 sm:px-6">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = item.exact
                    ? pathname === item.href
                    : pathname === item.href ||
                      pathname.startsWith(`${item.href}/`);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={isActive ? "page" : undefined}
                      className={`inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-[8px] px-3.5 text-sm transition-colors ${
                        isActive
                          ? "bg-surface-subtle font-semibold text-primary"
                          : "font-medium text-ink-muted hover:bg-canvas hover:text-ink"
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </nav>
          </header>

          <main
            id="main-content"
            className="mx-auto w-full max-w-[1200px] flex-1 px-4 pt-6 pb-24 sm:px-6 md:pb-12"
          >
            {children}
          </main>

          <BottomNav variant="dashboard" />
        </div>
      </RoleGuard>
    </div>
  );
}
