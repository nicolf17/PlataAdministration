# plata.

App de finanzas personales para Colombia, en pesos (COP). Se usa desde el navegador o instalada en el celular.

**En producción:** [plata-administration.vercel.app](https://plata-administration.vercel.app)

## Qué hace

- **Movimientos:** gastos e ingresos con categoría automática, búsqueda, total por día y descarga para Excel.
- **Métodos de pago:** efectivo, cuentas y tarjetas de crédito, con pago de tarjeta y retiro de efectivo.
- **Movimientos fijos:** el arriendo, las suscripciones o el salario se registran solos cada mes.
- **Presupuestos** por categoría y **metas de ahorro**.
- **Panel:** resumen del mes, tendencia, calendario, comparación con el mes anterior y recomendaciones.
- **Avisos** en el celular: recordatorios, pagos de tarjeta y límites.
- **Sin internet:** se pueden anotar movimientos y se envían al volver la conexión.
- **Varias personas:** registro con código por correo, y cada quien ve solo lo suyo.

## Tecnología

| Parte | Tecnología |
| --- | --- |
| Framework | Next.js 16 (App Router, Server Actions) y React 19 |
| Lenguaje | TypeScript |
| Estilos | Tailwind CSS 4 |
| Datos | Prisma 7, con SQLite en local y Turso en producción |
| Validación | Zod |
| Correos | Resend o Brevo |
| Avisos | Web Push y tareas programadas de Vercel |
| Pruebas | `node:test` con `tsx`, ESLint y GitHub Actions |

## Empezar

Requiere **Node.js 22 o superior**.

```bash
npm install
cp .env.example .env      # en Windows: copy .env.example .env
npm run db:setup
npm run dev
```

Abre [http://localhost:3000](http://localhost:3000). `db:setup` crea una cuenta de prueba con datos: `demo@plata.test`.

## Scripts

| Script | Qué hace |
| --- | --- |
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Compila y, si hay Turso configurado, aplica las migraciones pendientes |
| `npm test` | Pruebas |
| `npm run lint` | ESLint |
| `npm run typecheck` | Revisa los tipos |
| `npm run db:setup` | Crea la base local con datos de prueba |
| `npm run db:migrate` | Crea y aplica una migración |
| `npm run db:studio` | Abre Prisma Studio |
| `npm run db:reset` | **Borra** la base local y la vuelve a crear |

## Variables de entorno

Están explicadas en [`.env.example`](.env.example). En producción hacen falta `SESSION_SECRET`, `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`, `CRON_SECRET`, `EMAIL_FROM` y la clave de Resend o de Brevo. `OWNER_EMAIL` y `PRIVACY_EMAIL` son opcionales.

## Publicar

Cada cambio en `main` se publica solo en Vercel. GitHub Actions revisa tipos, ESLint, pruebas y compilación.

## Decisiones de diseño

**La plata se guarda en enteros.** Nunca `float`: todos los montos son `Int` en pesos. Ver `src/lib/money.ts`.

**Una cuenta no es una tarjeta.** Una compra con tarjeta es deuda, no salida de plata.

```text
INCOME   + accountId                     -> ingreso a una cuenta
EXPENSE  + accountId                     -> gasto desde una cuenta
EXPENSE  + creditCardId                  -> compra con tarjeta: sube la deuda
TRANSFER + accountId + creditCardId      -> pago de tarjeta
TRANSFER + accountId + transferAccountId -> paso entre cuentas propias
TRANSFER + accountId, sin destino        -> retiro de efectivo
Sin cuenta de origen ni tarjeta          -> efectivo
```

**Los saldos se calculan, no se guardan.** Salen del saldo inicial y los movimientos, así que no se pueden desincronizar. Ver `src/lib/queries/money-snapshot.ts`.

**Las recomendaciones son reglas, no IA.** Cada una sale de un número que se puede revisar. Ver `src/lib/recommendations.ts`.

## Estructura

```text
prisma/              Modelo, migraciones y datos de prueba
public/              Service worker, íconos y pantalla sin conexión
src/app/             Pantallas, acciones del servidor (actions/) y rutas (api/)
src/components/      Interfaz
src/lib/             Reglas de negocio, consultas (queries/), sesiones y avisos
src/proxy.ts         Protección de rutas, límite de peticiones y mantenimiento
tests/               Pruebas
```

## Licencia

MIT
