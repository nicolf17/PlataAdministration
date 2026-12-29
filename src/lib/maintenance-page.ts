import { STATUS_PATH } from "@/lib/app-status";
import { THEME_SCRIPT } from "@/lib/theme";

/**
 * Pantalla de mantenimiento. Va completa en un solo texto para que se vea aunque
 * el resto de la app no funcione. Vuelve sola a la app cuando termina.
 */
export const MAINTENANCE_HTML = `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex">
<title>En mantenimiento · Plata</title>
<script>${THEME_SCRIPT}</script>
<style>
:root{color-scheme:dark;--bg:#070b10;--surface:#0d141d;--line:#1d2a38;--text:#e8eef6;--muted:#8ba0b4;--accent:#34d399;--soft:#0f2c23}
:root[data-theme=light]{color-scheme:light;--bg:#f3f6f9;--surface:#fff;--line:#d5dde6;--text:#0f1b2a;--muted:#526477;--accent:#047857;--soft:#d8f3e8}
*{box-sizing:border-box}
html,body{height:100%}
body{margin:0;padding:max(20px,env(safe-area-inset-top)) 16px max(20px,env(safe-area-inset-bottom));display:flex;background:var(--bg);color:var(--text);font:14px/1.55 ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif;-webkit-text-size-adjust:100%}
main{margin:auto;width:100%;max-width:24rem;padding:32px 24px 24px;text-align:center;background:var(--surface);border:1px solid var(--line);border-radius:22px;animation:in .45s cubic-bezier(.2,.9,.3,1.2)}
.icon{width:72px;height:72px;margin:0 auto 20px;display:grid;place-items:center;border-radius:22px;background:var(--soft);color:var(--accent)}
.icon svg{width:36px;height:36px;animation:turn 6s linear infinite}
h1{margin:0 0 8px;font-size:20px;letter-spacing:-.02em}
p{margin:0;color:var(--muted)}
button{width:100%;min-height:46px;margin-top:22px;border:1px solid var(--line);border-radius:13px;background:none;color:var(--text);font:inherit;font-weight:600;cursor:pointer}
a{display:inline-block;margin-top:8px;padding:12px;color:var(--muted);font-size:12px}
@keyframes in{from{opacity:0;transform:scale(.94)}}
@keyframes turn{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){main,.icon svg{animation:none}}
</style>
</head>
<body>
<main>
<div class="icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="6.5"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1"/></svg></div>
<h1>Estamos en mantenimiento</h1>
<p>Estamos mejorando Plata y volvemos pronto. Tus datos están guardados y esta pantalla se quita sola.</p>
<button type="button" onclick="location.reload()">Volver a intentar</button>
<a href="/login?admin=1">Soy quien administra</a>
</main>
<script>
(function(){
  function check(){
    if(document.visibilityState!=="visible")return;
    fetch("${STATUS_PATH}",{cache:"no-store"}).then(function(r){return r.ok?r.json():null}).then(function(s){if(s&&!s.m)location.reload()}).catch(function(){});
  }
  setInterval(check,30000);
  document.addEventListener("visibilitychange",check);
})();
</script>
</body>
</html>
`;
