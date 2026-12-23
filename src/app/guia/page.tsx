import Link from "next/link";
import { requireUserId } from "@/lib/auth";
import { connection } from "next/server";
import { PageHeader } from "@/components/page-header";

export const instant = false;


const PREGUNTAS = [
  { q: "¿Cómo registro mis ingresos mensuales?", a: "En el onboarding inicial ingresa lo que ganaste este mes. Después regístralos en «Movimientos» como ingresos." },
  { q: "¿Cómo creo categorías de gastos?", a: "Selecciona las categorías que aplican en el onboarding o añade nuevas desde el menú «Categorías». Puedes crearlas de gasto o de ingreso." },
  { q: "¿Cómo funcionan las reglas automáticas?", a: "Al escribir la descripción de un movimiento la categoría se elige sola: Uber o gasolina van a Transporte. Si algo no se reconoce, crea una regla en «Categorías». Siempre puedes cambiar la categoría a mano." },
  { q: "¿Cómo agrego un método de pago?", a: "En el onboarding define tu método principal (ahorro o tarjeta). Después puedes agregar más cuentas o tarjetas desde la sección de métodos de pago." },
  { q: "¿Cómo registro el pago de mi tarjeta?", a: "En «Métodos», dentro de la tarjeta, usa «Pagar tarjeta». Baja la deuda y el saldo de donde salió la plata, y no cuenta como gasto porque la compra ya se registró." },
  { q: "¿Cómo funcionan los límites de presupuesto?", a: "Asigna límites mensuales a cada categoría en el onboarding. Estos se pueden editar, agregar o borrar desde el panel de presupuestos en cualquier momento." },
  { q: "¿Cómo funcionan las metas de ahorro?", a: "En «Metas» defines cuánto quieres juntar y para cuándo, y vas registrando aportes. Es plata apartada: no cambia el saldo de tus cuentas." },
  { q: "¿Cómo veo mis movimientos y transacciones?", a: "Todos los movimientos aparecen en la sección «Movimientos». Puedes filtrar por fecha, categoría o tipo (ingreso/egreso)." },
  { q: "¿Cómo cambio mi contraseña?", a: "Todavía no hay recuperación por correo. Con la sesión abierta puedes cambiarla en «Cambiar contraseña»." },
  { q: "¿Mis datos están seguros y privados?", a: "Sí. Cada cuenta solo ve sus datos y la contraseña se guarda cifrada con hash. La aplicación no comparte tu información con terceros." },
];

export default async function GuidePage() {
  await connection();
  await requireUserId();

  return (
    <>
      <PageHeader
        title="Guía de uso"
        description="Documentación de la aplicación."
      >
        <Link href="/movimientos#nuevo" className="btn btn-primary">
          Movimiento
        </Link>
      </PageHeader>

      <section className="p-4">
        <h2>Bienvenido</h2>
        <p>Guía de ayuda de la aplicación Plata.</p>
      </section>

      <section>
        <h2>Preguntas frecuentes</h2>
        {PREGUNTAS.map(({ q, a }) => (
          <div key={q}>
            <strong>{q}</strong>: {a}
          </div>
        ))}
      </section>
      <Link href="/seguridad" className="btn mt-4">Cambiar contraseña</Link>
    </>
  );
}