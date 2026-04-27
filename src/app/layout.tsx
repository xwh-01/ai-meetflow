import type { Metadata } from "next";
import { Manrope, Space_Grotesk } from "next/font/google";

import MeetingSidebar from "@/components/meeting-sidebar";

import "@/app/globals.css";

const bodyFont = Manrope({
  subsets: ["latin"],
  variable: "--font-body"
});

const displayFont = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-display"
});

export const metadata: Metadata = {
  title: "MeetFlow | AI 会议助手",
  description: "MeetFlow 可以把会议文本或音频整理成摘要、关键决策和行动项，并保存历史记录供演示与导出。"
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body className={`${bodyFont.variable} ${displayFont.variable}`}>
        <div className="mx-auto grid min-h-screen w-full max-w-[1200px] grid-cols-1 gap-4 p-4 md:grid-cols-[280px_1fr] md:p-6">
          <MeetingSidebar />
          <main className="rounded-3xl border border-slate-200/80 bg-white/75 p-4 shadow-[0_12px_30px_rgba(15,23,42,0.08)] backdrop-blur-sm md:p-6">
            {children}
          </main>
        </div>
      </body>
    </html>
  );
}
