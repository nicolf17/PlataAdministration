export const THEME_KEY = "plata-theme";

/** Color de la barra del navegador; igual a --color-background de cada tema. */
export const THEME_BAR = { dark: "#070b10", light: "#f3f6f9" } as const;

/** Corre antes de pintar: evita el destello oscuro al cargar en modo claro. */
export const THEME_SCRIPT = `try{if(localStorage.getItem("${THEME_KEY}")==="light")document.documentElement.dataset.theme="light"}catch{}`;
