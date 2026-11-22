"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const navItems = [
  { href: "/", label: "Home" },
  { href: "/resources", label: "Notes" },
  { href: "/pyqs", label: "PYQs" },
  { href: "/exam-prep", label: "Exam Prep" },
  { href: "/status", label: "Status" },
];

function isActive(pathname, href) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function SiteHeader() {
  const pathname = usePathname() || "/";

  return (
    <header className="sticky top-0 z-30 border-b-[3px] border-[var(--border)] bg-[var(--brand)]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <Link href="/" className="group flex items-center gap-2.5">
          <span className="retro-btn inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--surface)] text-base font-extrabold text-[var(--foreground)]">
            C
          </span>
          <div className="leading-tight">
            <p className="font-pixel text-[11px] text-white drop-shadow-[2px_2px_0_#303841] sm:text-xs">CAMPUS</p>
            <p className="text-xs font-bold text-white/90">MU BSc CS / IT</p>
          </div>
        </Link>
        <nav aria-label="Primary" className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {navItems.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`retro-btn rounded-lg px-3 py-1.5 text-sm font-extrabold ${
                  active
                    ? "bg-[var(--coin)] text-white"
                    : "bg-[var(--surface)] text-[var(--foreground)] hover:bg-white"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
