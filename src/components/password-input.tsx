"use client";

import { useState } from "react";

/** Campo de contraseña con un ojo para verla u ocultarla. */
export function PasswordInput(props: { autoComplete: string; minLength?: number }) {
  const [showPassword, setShowPassword] = useState(false);

  return (
    <div className="relative">
      <input
        id="password"
        name="password"
        type={showPassword ? "text" : "password"}
        required
        className="input pr-12"
        {...props}
      />
      <button
        type="button"
        onClick={() => setShowPassword((show) => !show)}
        aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
        aria-pressed={showPassword}
        className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-r-xl text-muted hover:text-foreground"
      >
        <svg className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
          <circle cx="12" cy="12" r="3" />
          {showPassword ? <path d="M3 3l18 18" /> : null}
        </svg>
      </button>
    </div>
  );
}
