"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";

const SECTIONS = [
  { href: "/plan", label: "PLAN" },
  { href: "/goal", label: "GOAL" },
  { href: "/stats", label: "STATS" },
  { href: "/weeks", label: "WEEKS" },
] as const;

export function NavBar() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-20 border-b border-border-subtle bg-canvas/95 backdrop-blur">
      <div className="mx-auto flex h-16 w-full max-w-[1440px] items-center gap-6 px-4 md:px-8">
        <Link href="/plan" className="flex items-center gap-2.5">
          <span className="size-10 shrink-0 overflow-hidden rounded-lg">
            <Image
              src="/assets/capyplanner_logo.png"
              alt=""
              width={40}
              height={40}
              className="size-10 scale-[2]"
              priority
            />
          </span>
          <span className="text-[20px] font-semibold tracking-[-0.01em] text-ink">
            CapyPlanner
          </span>
        </Link>

        <nav aria-label="Main sections" className="flex items-center gap-1">
          {SECTIONS.map((section) => {
            const isActive = pathname.startsWith(section.href);

            return (
              <Link
                key={section.href}
                href={section.href}
                aria-current={isActive ? "page" : undefined}
                className={`rounded-full px-3.5 py-1.5 font-mono text-[12px] font-medium tracking-[0.03em] transition-colors ${
                  isActive
                    ? "bg-primary text-white"
                    : "text-ink-secondary hover:bg-subtle hover:text-primary"
                }`}
              >
                {section.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
