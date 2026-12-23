"use client";

import NextLink from "next/link";
import { useState, type ComponentProps } from "react";

/**
 * Enlace que precarga su pantalla recién cuando se le va a dar clic (al pasar
 * el cursor o apoyar el dedo). El de Next precarga todos los que se ven: eran
 * decenas de peticiones por pantalla, y otra vez después de cada guardado.
 */
export default function Link({ prefetch, onMouseEnter, onTouchStart, ...props }: ComponentProps<typeof NextLink>) {
  const [intent, setIntent] = useState(false);
  return (
    <NextLink
      {...props}
      prefetch={prefetch ?? (intent ? null : false)}
      onMouseEnter={(event) => {
        setIntent(true);
        onMouseEnter?.(event);
      }}
      onTouchStart={(event) => {
        setIntent(true);
        onTouchStart?.(event);
      }}
    />
  );
}
