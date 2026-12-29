const CACHE = "plata-static-v13";
const OFFLINE = "/offline.html";
const PRECACHE = [
  OFFLINE,
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  // Que la versión nueva no espere a que se cierren todas las ventanas.
  self.skipWaiting();
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE)),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))
      )
      .then(() => {
        // claim() seguro: dentro de activate, el worker ya está listo para tomar control
        if (self.clients && self.clients.claim) {
          self.clients.claim();
        }
      }),
  );
});

/**
 * Fetch con timeout corto y un reintento rápido.
 * Evita mostrar "sin conexión" por cold starts de Fly.io.
 * Si falla la red, permite que la navegación continúe o devuelve offline gracefully.
 */
async function fetchWithRetry(request, { timeout = 8000, retries = 1 } = {}) {
  let lastError;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const response = await fetch(request, { signal: AbortSignal.timeout(timeout) });
      // Éxito: status 2xx o redirecciones 3xx para navegaciones
      if (request.mode === "navigate") {
        // Al navegar, el navegador entrega las redirecciones como
        // "opaqueredirect" con status 0. Hay que devolverlas tal cual: si no, con
        // la sesión vencida se vería "sin conexión" en vez del login.
        if (response.type === "opaqueredirect") return response;
        // El server contestó: un 404 o un 500 no es "sin conexión". Los 5xx se
        // reintentan una vez por si estaba arrancando.
        if (response.status < 500 || attempt === retries) return response;
      } else {
        if (response.ok) return response;
      }
      lastError = new Error(`HTTP ${response.status}`);
    } catch (error) {
      lastError = error;
    }
    if (attempt < retries) {
      // Reintento corto (800ms) para sobreponerse a cold starts de ~1.5s de Fly.io.
      await new Promise((resolve) => setTimeout(resolve, 800));
    }
  }
  throw lastError;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Navegaciòn: red primero. Si navigator.onLine es falso o falla de verdad, offline.
  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        // Si el navegador reporta que no hay internet, saltamos directo a offline.
        if (!navigator.onLine) {
          const offline = await caches.match(OFFLINE);
          // Retornamos la respuesta offline válida, no error() que bloquea más.
          return offline || new Response("Offline", { status: 503, statusText: "Sin conexión" });
        }
        try {
          const response = await fetchWithRetry(request);
          // Si la respuesta es válida (incluye redirecciones 3xx del middleware),
          // la devolvemos directamente sin caérnos al offline.
          if (response) return response;
          // Si el servidor devolvió 404/500, mostramos offline gracefully.
          const offline = await caches.match(OFFLINE);
          return offline || new Response("Error del servidor", { status: 500, statusText: "Error" });
        } catch {
          // Errores de red reales (TypeError, network denied, etc.)
          // Devolvemos offline gracefully sin lanzar excepciones no capturadas.
          const offline = await caches.match(OFFLINE);
          return offline || new Response("Sin conexión", { status: 503, statusText: "Sin conexión" });
        }
      })(),
    );
    return;
  }

  // Recursos estáticos: cach primero para carga rápida.
  if (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/")
  ) {
    event.respondWith(
      caches.open(CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        try {
          const response = await fetchWithRetry(request, { timeout: 5000, retries: 0 });
          if (response.ok) cache.put(request, response.clone());
          return response;
        } catch {
          // Si falla todo, servimos del cache aunque esté vacío (return Response error)
          return new Response("Resource not cached", { status: 404, statusText: "Not found" });
        }
      }),
    );
  }
});

// Avisos del celular: los manda src/lib/push.ts.
self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    // Contenido ilegible: se muestra igual un aviso genérico, el navegador lo exige.
  }
  event.waitUntil(
    self.registration.showNotification(data.title || "Plata", {
      body: data.body || "",
      tag: data.tag,
      // Al reemplazar uno anterior también suena.
      renotify: Boolean(data.tag),
      icon: "/icons/icon-192.png",
      // Silueta para la barra de estado de Android, que solo usa la forma.
      badge: "/icons/badge-96.png",
      lang: "es",
      data: { url: data.url || "/" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || "/", self.location.origin).href;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const client of windows) {
        try {
          await client.focus();
          await client.navigate(url);
          return;
        } catch {
          // Esa ventana no se puede controlar: se prueba otra o se abre una nueva.
        }
      }
      await self.clients.openWindow(url);
    })(),
  );
});
