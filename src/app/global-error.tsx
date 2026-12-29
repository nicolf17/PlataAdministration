"use client";

import { useEffect } from "react";

import { ErrorScreen } from "@/components/error-screen";

import "./globals.css";

/** Falla la app entera, con el layout incluido: arma su propio documento. */
export default function GlobalError({ error }: { error: unknown }) {
  useEffect(() => {
    console.error("[plata] falló la app:", error);
  }, [error]);
  return (
    <html lang="es">
      <body className="min-h-full">
        <title>Algo falló · Plata</title>
        <ErrorScreen onRetry={() => window.location.reload()} />
      </body>
    </html>
  );
}
