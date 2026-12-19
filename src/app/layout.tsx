import type { Metadata, Viewport } from "next";
// Compiled from globals.css (npm run css). Imported pre-built so the app runs with either bundler.
import "./styles.generated.css";

export const metadata: Metadata = {
  title: "ক্ষেতসাথী",
  description: "ক্ষেতসাথী (KhetSaathi): a voice-first Bengali field companion that remembers each farmer's plots, crops, sprays and damage, and gives one timed next step.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#166534",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="bn" suppressHydrationWarning>
      <body className="min-h-screen antialiased" suppressHydrationWarning>{children}</body>
    </html>
  );
}
