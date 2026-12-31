import type { Metadata } from "next";
import "./fonts.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "AdIntelix | Competitive Advertising Intelligence",
  description: "AI-powered competitive advertising intelligence, creative brief scoring, ad fatigue detection, and tenant-isolated analytics.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className="h-full antialiased"
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col bg-background text-foreground font-sans selection:bg-[#e5ecf2] selection:text-[#2a485e]" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
