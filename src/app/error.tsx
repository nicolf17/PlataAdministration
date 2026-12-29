"use client";

import { useEffect } from "react";

import { ErrorScreen } from "@/components/error-screen";

/** Falla una pantalla: el menú sigue funcionando. */
export default function PageError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error("[plata] falló la pantalla:", error);
  }, [error]);
  return <ErrorScreen onRetry={retry} />;
}
