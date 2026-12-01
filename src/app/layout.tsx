import type { Metadata, Viewport } from "next";
import { ThemeProvider } from "next-themes";
import { Toaster } from "sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { PwaRegister } from "@/components/app/pwa-register";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Dala Bilinredning", template: "%s · Dala Bilinredning" },
  description: "Offert- och fordonsplattform för Dala Bilinredning AB",
  icons: { icon: "/icon.png", apple: "/brand/apple-icon.png" },
  applicationName: "Dala Bilinredning",
  appleWebApp: { capable: true, title: "Dala Bilinredning", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#1b2433" }, { media: "(prefers-color-scheme: dark)", color: "#0f141c" }],
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="sv" suppressHydrationWarning>
      <body>
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          <TooltipProvider>{children}</TooltipProvider>
          <Toaster richColors position="top-right" closeButton />
        </ThemeProvider>
        <PwaRegister />
      </body>
    </html>
  );
}
