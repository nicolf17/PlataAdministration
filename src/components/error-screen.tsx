"use client";

/** Lo que se ve cuando una pantalla falla. `onRetry` vuelve a pedirla al servidor. */
export function ErrorScreen({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert" className="mx-auto flex min-h-[60dvh] max-w-md flex-col items-center justify-center px-6 py-10 text-center">
      <h1 className="text-xl font-semibold tracking-tight">Algo falló</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        No pudimos mostrar esta pantalla. Lo que ya guardaste sigue ahí. Revisa tu internet y vuelve a intentarlo.
      </p>
      <div className="mt-5 flex flex-wrap justify-center gap-2">
        <button type="button" onClick={onRetry} className="btn btn-primary">
          Volver a intentar
        </button>
        {/* Tras un error conviene recargar la app entera. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/" className="btn btn-ghost">
          Ir al panel
        </a>
      </div>
    </div>
  );
}
