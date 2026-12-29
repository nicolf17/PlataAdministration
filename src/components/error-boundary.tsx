"use client";

import { Component, type ErrorInfo, type ReactNode } from "react";

import { ErrorScreen } from "@/components/error-screen";

/** Lo que falla por fuera de una pantalla, como el menú. Lo demás lo ataja app/error.tsx. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    console.error("[plata] Error capturado por ErrorBoundary:", error, info.componentStack);
  }

  render() {
    // Recargar y no volver a pintar: lo que falló vino así del servidor.
    return this.state.failed ? <ErrorScreen onRetry={() => window.location.reload()} /> : this.props.children;
  }
}
