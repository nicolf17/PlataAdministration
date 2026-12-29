import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Suspense } from "react";

import { AppUpdate } from "@/components/app-update";
import { FieldAlerts } from "@/components/field-alerts";
import { ErrorBoundary } from "@/components/error-boundary";
import { ErrorDiagnostics } from "@/components/error-diagnostics";
import { PwaRegister } from "@/components/pwa-register";
import { Shell } from "@/components/shell";

import { INSTALL_SCRIPT } from "@/lib/install";
import { THEME_BAR, THEME_SCRIPT } from "@/lib/theme";

import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Plata — finanzas personales",
  description:
    "Lleva tus cuentas, ingresos, gastos y presupuestos. Recomendaciones explicables, sin planillas.",
  applicationName: "Plata",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Plata",
    // "black-translucent" hacía que la app se dibujara POR DEBAJO de la barra
    // de estado: el header quedaba comido arriba y se veía como difuminado.
    statusBarStyle: "black",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      {
        url: "/icons/apple-touch-icon.png",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  },
};

export const viewport: Viewport = {
  themeColor: THEME_BAR.dark,
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="es"
      // El script de abajo agrega data-theme antes de que React hidrate.
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`
      }
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT + ";" + INSTALL_SCRIPT }} />
      </head>
      <body className="min-h-full">
        <ErrorDiagnostics />
        <ErrorBoundary>
          <Suspense fallback={null}>
            <Shell>{children}</Shell>
          </Suspense>
        </ErrorBoundary>
        <FieldAlerts />
        <PwaRegister />
        <AppUpdate />
      </body>
    </html>
  );
}