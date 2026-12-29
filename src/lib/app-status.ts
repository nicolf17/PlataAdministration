/** Versión publicada: la fija next.config.ts al compilar. Vacía si no se conoce. */
export const APP_VERSION = process.env.PLATA_VERSION ?? "";

/** La responde src/proxy.ts. `m`: en mantenimiento para quien pregunta. */
export const STATUS_PATH = "/api/estado";
export type AppStatus = { v: string; m: boolean };

export const MAINTENANCE_MESSAGE =
  "Estamos en mantenimiento. No se guardó: inténtalo de nuevo en un rato.";
