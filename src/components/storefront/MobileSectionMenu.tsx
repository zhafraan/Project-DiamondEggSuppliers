"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Menu, X } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";

const SECTION_LINKS = [
  { href: "#produk", label: "Produk" },
  { href: "#manfaat-telur", label: "Manfaat Telur" },
  { href: "#tentang-kami", label: "Tentang Kami" },
  { href: "#kontak-kami", label: "Kontak" },
];

export function MobileSectionMenu() {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const { profile } = useAuth();

  useEffect(() => {
    if (!open) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    function handlePointerDown(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handlePointerDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handlePointerDown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="lg:hidden">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="mobile-section-nav"
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-border bg-surface px-3.5 text-xs font-semibold text-ink shadow-[var(--shadow-control)] transition-colors hover:bg-surface-subtle active:bg-surface-subtle"
      >
        {open ? (
          <X className="h-4 w-4 text-primary" aria-hidden="true" />
        ) : (
          <Menu className="h-4 w-4 text-primary" aria-hidden="true" />
        )}
        <span>{open ? "Tutup" : "Menu"}</span>
      </button>

      {open && (
        <div
          id="mobile-section-nav"
          className="absolute inset-x-0 top-full z-50 border-b border-border bg-surface px-4 py-3 shadow-[0_14px_32px_rgba(0,64,36,0.12)] sm:px-6"
        >
          <nav
            aria-label="Navigasi bagian halaman mobile"
            className="mx-auto max-w-[1200px]"
          >
            <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {SECTION_LINKS.map((item) => (
                <li key={item.href}>
                  <a
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className="flex min-h-[44px] items-center justify-center rounded-[10px] border border-border/80 bg-canvas px-3 text-sm font-semibold text-ink transition-colors hover:bg-surface-subtle hover:text-primary active:bg-surface-subtle"
                  >
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>

            {!profile && (
              <div className="mt-3 grid grid-cols-2 gap-2 border-t border-border/80 pt-3 md:hidden">
                <Link
                  href="/login"
                  onClick={() => setOpen(false)}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-border bg-surface px-4 text-sm font-semibold text-ink transition-colors hover:bg-surface-subtle"
                >
                  Masuk
                </Link>
                <Link
                  href="/pesan"
                  onClick={() => setOpen(false)}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-primary px-4 text-sm font-semibold text-white shadow-[var(--shadow-control)] transition-colors hover:bg-primary-hover"
                >
                  Pesan Telur
                </Link>
              </div>
            )}
          </nav>
        </div>
      )}
    </div>
  );
}
