import type { Metadata } from "next";
import { Be_Vietnam_Pro, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { NavBar } from "@/components/app-shell/NavBar";
import { CapyBotPanel } from "@/features/capybot/components/CapyBotPanel";
import { capybotConfigured } from "@/features/capybot/config";

const beVietnamPro = Be_Vietnam_Pro({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600"],
  variable: "--font-be-vietnam-pro",
});

const jetBrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["500"],
  variable: "--font-jetbrains-mono",
});

export const metadata: Metadata = {
  title: "CapyPlanner",
  description: "A quiet personal planner for goals, weeks, and steady progress.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${beVietnamPro.variable} ${jetBrainsMono.variable}`}>
      <body className="min-h-dvh bg-canvas">
        <NavBar />
        <main className="mx-auto w-full max-w-[1440px] px-4 py-6 md:px-8">{children}</main>
        <CapyBotPanel configured={capybotConfigured()} />
      </body>
    </html>
  );
}
