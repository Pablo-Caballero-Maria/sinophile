import type { Metadata, Viewport } from "next";
import { Providers } from "@/components/layout/Providers";
import { AppShell } from "@/components/layout/Shell";
import { VercelTelemetry } from "@/components/layout/VercelTelemetry";
import { THEME_COLORS } from "@/lib/settings/theme";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "sinophile · aprende chino", template: "%s · sinophile" },
  description:
    "Practica tu vocabulario de chino mandarín con ejercicios al azar: leer, escribir hanzi, escuchar, hablar, traducir y pinyin, y un diccionario.",
  applicationName: "sinophile",
  appleWebApp: { capable: true, title: "sinophile", statusBarStyle: "default" },
  icons: { icon: "/icon.svg", apple: "/apple-icon.png" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  // The light theme's; applyTheme (lib/settings/theme.ts) switches it with the theme.
  themeColor: THEME_COLORS.light,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" data-theme="light" className="scheme-light dark:scheme-dark" suppressHydrationWarning>
      <body
        className={
          // Chinese text always takes Simplified-Chinese glyphs; with reduced motion, animations and
          // transitions end at once.
          "min-h-dvh bg-bg text-fg antialiased [&_:lang(zh)]:font-hanzi " +
          "motion-reduce:**:[transition-duration:0.01ms]! motion-reduce:**:[animation-duration:0.01ms]!"
        }
      >
        <Providers>
          <AppShell>{children}</AppShell>
        </Providers>
        <VercelTelemetry />
      </body>
    </html>
  );
}
