import Link from "@/components/link";
import { connection } from "next/server";
import type { ComponentType, SVGProps } from "react";

import {
  IconChevronRight,
  IconDashboard,
  IconFlag,
  IconInfo,
  IconRepeat,
  IconTag,
  IconTarget,
  IconTransactions,
  IconWallet,
} from "@/components/icons";
import { PageHeader } from "@/components/page-header";
import { requireUserId } from "@/lib/auth";

export const instant = false;

type Icon = ComponentType<SVGProps<SVGSVGElement>>;

const STEPS = [
  {
    title: "Agrega tus métodos de pago",
    text: "Tus cuentas de ahorros y tarjetas de crédito. El efectivo ya viene incluido.",
    href: "/cuentas",
    action: "Ir a Métodos",
  },
  {
    title: "Revisa tus categorías",
    text: "Crea las que uses, de gasto y de ingreso. El emoji se pone solo según el nombre.",
    href: "/categorias",
    action: "Ir a Categorías",
  },
  {
    title: "Registra un movimiento",
    text: "Monto, descripción y con qué pagaste. La categoría se detecta sola.",
    href: "/movimientos#nuevo",
    action: "Registrar",
  },
  {
    title: "Ponle un límite a tus gastos",
    text: "Define cuánto quieres gastar al mes por categoría y te avisamos si te acercas.",
    href: "/presupuestos",
    action: "Ir a Presupuesto",
  },
];

const TOPICS: Array<{
  title: string;
  Icon: Icon;
  href: string;
  items: Array<{ q: string; a: string }>;
}> = [
  {
    title: "Movimientos",
    Icon: IconTransactions,
    href: "/movimientos",
    items: [
      {
        q: "¿Cómo registro un gasto o un ingreso?",
        a: "Toca «Nuevo» (abajo en el celular, en el menú lateral en el computador): se abre sobre la pantalla en la que estés. Elige Gasto o Ingreso, escribe el monto y la descripción, y di con qué pagaste o dónde entró la plata.",
      },
      {
        q: "¿Cómo registro varios o repito uno?",
        a: "«Guardar y agregar otro» deja listo el siguiente. Para repetir uno que ya hiciste, tócale el lápiz y usa «Repetir con fecha de hoy».",
      },
      {
        q: "¿Cómo se elige la categoría?",
        a: "Se detecta por la descripción: «Uber» o «gasolina» van a Transporte, si tienes esa categoría. Si no acierta, cámbiala a mano. Es obligatoria para guardar.",
      },
      {
        q: "¿Cómo corrijo o borro un movimiento?",
        a: "En la lista de Movimientos, el lápiz lo edita. En el computador la caneca lo borra; en el celular, «Eliminar» está dentro de la edición. Si te equivocas, toca «Deshacer» en el aviso que sale en el centro.",
      },
      {
        q: "¿Cómo busco un movimiento?",
        a: "En Movimientos, escribe el nombre, la categoría o el monto. Filtra el mes que ves; con «Buscar en todos los meses» revisa todo tu historial. También puedes filtrar por método de pago.",
      },
      {
        q: "¿Puedo llevar mis movimientos a Excel?",
        a: "Sí. En Movimientos, «Descargar para Excel» baja un archivo con todos los del mes que estés viendo.",
      },
    ],
  },
  {
    title: "Métodos de pago",
    Icon: IconWallet,
    href: "/cuentas",
    items: [
      {
        q: "¿Por qué una compra con tarjeta no baja mi saldo?",
        a: "Porque queda como deuda de la tarjeta. Tu saldo baja cuando la pagas.",
      },
      {
        q: "¿Cómo registro el pago de mi tarjeta?",
        a: "En Métodos, dentro de la tarjeta, usa «Pagar tarjeta». Baja la deuda y la cuenta de donde salió la plata. No cuenta como gasto: la compra ya se registró.",
      },
      {
        q: "¿Cómo anoto que saqué plata del cajero?",
        a: "En Métodos, en la tarjeta de Efectivo, usa «Retiré efectivo». Pasa la plata de tu cuenta al efectivo sin contarla como gasto.",
      },
      {
        q: "¿Me avisa cuándo pagar la tarjeta?",
        a: "Sí. Si tienes deuda, desde cinco días antes del día de pago aparece un aviso en las recomendaciones del Panel.",
      },
      {
        q: "¿Y si el saldo no coincide con mi banco?",
        a: "Toca el lápiz de la cuenta y escribe el saldo real. Se ajusta sin crear un movimiento.",
      },
      {
        q: "¿Qué es «Lo que tienes en total»?",
        a: "Lo que tienes en cuentas y efectivo, menos lo que debes en tarjetas.",
      },
    ],
  },
  {
    title: "Categorías y reglas",
    Icon: IconTag,
    href: "/categorias",
    items: [
      {
        q: "¿Para qué sirven las reglas automáticas?",
        a: "Para enseñarle lo que no reconoce. Por ejemplo, «don pepe» → Alimentación: cada vez que escribas ese texto, se elige esa categoría.",
      },
      {
        q: "¿Qué pasa si borro una categoría?",
        a: "Sus movimientos no se borran: quedan sin categoría y puedes asignarles otra al editarlos. Sí se borran sus presupuestos y sus reglas. Siempre debe quedar al menos una de gasto y una de ingreso.",
      },
    ],
  },
  {
    title: "Presupuesto",
    Icon: IconTarget,
    href: "/presupuestos",
    items: [
      {
        q: "¿Cómo funcionan los límites?",
        a: "Pones un límite por categoría y se repite cada mes hasta que lo cambies o lo quites. Desde el 80 % aparece un aviso en el Panel, y otro si te pasas.",
      },
      {
        q: "Si cambio un límite, ¿se altera el historial?",
        a: "No. El cambio vale desde el mes que estés viendo en adelante. Si editas un mes que ya pasó, solo cambia ese mes.",
      },
    ],
  },
  {
    title: "Movimientos fijos",
    Icon: IconRepeat,
    href: "/fijos",
    items: [
      {
        q: "¿Para qué sirven?",
        a: "Para lo que pagas o recibes todos los meses, como el arriendo, Netflix o tu salario. Eliges el día y se registra solo; si no entras ese día, aparece con su fecha cuando vuelvas.",
      },
      {
        q: "¿Y si un mes cambia el valor?",
        a: "Edita ese movimiento en la lista. Si cambia para siempre, edita el movimiento fijo: vale desde el próximo.",
      },
    ],
  },
  {
    title: "Metas de ahorro",
    Icon: IconFlag,
    href: "/metas",
    items: [
      {
        q: "¿Cómo uso una meta?",
        a: "Define cuánto quieres juntar y, si quieres, para cuándo. Registra aportes y te decimos cuánto poner al mes para llegar.",
      },
      {
        q: "¿Los aportes mueven mi plata?",
        a: "No. Son un apartado para llevar la cuenta; el saldo de tus cuentas no cambia.",
      },
    ],
  },
  {
    title: "Panel",
    Icon: IconDashboard,
    href: "/",
    items: [
      {
        q: "¿Cómo leo la tendencia y el calendario?",
        a: "«Cómo va tu plata» muestra lo que tienes en total día a día. En el calendario, un color más fuerte es un día de más gasto: toca el día para ver sus gastos.",
      },
      {
        q: "¿Cómo se compara con el mes anterior?",
        a: "En el mes en curso, los dos meses se comparan hasta el mismo día. Así ves si de verdad vas gastando más.",
      },
    ],
  },
  {
    title: "Tu cuenta",
    Icon: IconInfo,
    href: "/seguridad",
    items: [
      {
        q: "¿Cómo cambio mi contraseña?",
        a: "Con la sesión abierta, en «Seguridad».",
      },
      {
        q: "¿Y si olvido mi contraseña?",
        a: "En la pantalla de ingreso toca «¿Olvidaste tu contraseña?». Te llega un código al correo para poner una nueva.",
      },
      {
        q: "¿Cómo la instalo en el celular?",
        a: "En «Más» toca «Instalar». En iPhone, desde Safari: Compartir y luego «Agregar a inicio». En Android, desde Chrome: los tres puntos y luego «Instalar app».",
      },
      {
        q: "¿Cómo se actualiza la app?",
        a: "Sola: al volver a ella con internet carga la última versión. No hace falta borrarla ni reinstalarla.",
      },
      {
        q: "¿Puedo usarla sin internet?",
        a: "Puedes anotar gastos e ingresos: quedan en tu dispositivo y se envían solos cuando vuelve la conexión y abres Plata. Para ver saldos y movimientos sí necesitas internet.",
      },
      {
        q: "¿Y si dejé mi cuenta abierta en otro dispositivo?",
        a: "En «Seguridad», toca «Cerrar sesión en los demás». La de este dispositivo sigue abierta.",
      },
      {
        q: "¿Cómo elimino mi cuenta?",
        a: "En «Seguridad», abajo del todo. Te pide la contraseña y borra todos tus datos para siempre.",
      },
      {
        q: "¿Cómo recibo avisos en el celular?",
        a: "En «Más» (o en el menú lateral), toca «Activar avisos». En la mañana y en la tarde te recuerdan registrar tus movimientos, y en la noche solo si ese día no anotaste nada. En la mañana también avisan tres días antes de pagar una tarjeta y el mismo día, y cuando un presupuesto llega al 80 % o se pasa. En iPhone, primero agrega Plata a la pantalla de inicio.",
      },
      {
        q: "¿Cómo cambio entre modo claro y oscuro?",
        a: "Con el botón de sol o luna: arriba en el celular, en el menú lateral en el computador. Se recuerda en cada dispositivo.",
      },
      {
        q: "¿Quién puede ver mis datos?",
        a: "Dentro de la app, cada usuario ve solo lo suyo. Tu contraseña se guarda cifrada con hash, nunca en texto.",
      },
    ],
  },
];

export default async function GuidePage() {
  await connection();
  await requireUserId();

  return (
    <>
      <PageHeader
        title="Guía de uso"
        description="Empieza en cuatro pasos y resuelve tus dudas por tema."
      />

      <h2 className="mb-2 text-sm font-semibold">Primeros pasos</h2>
      <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {STEPS.map((step, index) => (
          <li key={step.href} className="card flex flex-col p-4">
            <div className="flex items-center gap-3 lg:flex-col lg:items-start">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-accent text-sm font-bold text-on-accent">
                {index + 1}
              </span>
              <h3 className="text-[15px] font-semibold leading-tight">{step.title}</h3>
            </div>
            <p className="mt-2 flex-1 text-[13px] leading-relaxed text-muted">{step.text}</p>
            <Link
              href={step.href}
              className="-mb-2 mt-1 inline-flex min-h-11 items-center gap-1 self-start pr-3 text-[13px] font-semibold text-accent hover:underline"
            >
              {step.action}
              <IconChevronRight className="size-4" />
            </Link>
          </li>
        ))}
      </ol>

      <h2 className="mb-2 mt-8 text-sm font-semibold">Preguntas por tema</h2>
      <div className="grid items-start gap-3 lg:grid-cols-2">
        {TOPICS.map(({ title, Icon, href, items }) => (
          <section key={title} className="card overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-line/70 px-4 py-3">
              <h3 className="flex items-center gap-2.5 text-[15px] font-semibold">
                <span className="grid size-8 place-items-center rounded-lg bg-accent-soft text-accent">
                  <Icon className="size-4" />
                </span>
                {title}
              </h3>
              <Link
                href={href}
                aria-label={`Abrir ${title}`}
                className="-my-2 -mr-3 inline-flex min-h-11 items-center px-3 text-xs font-semibold text-info hover:underline"
              >
                Abrir
              </Link>
            </div>
            <div className="divide-y divide-line/60">
              {items.map(({ q, a }) => (
                <details key={q} className="group">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-[13px] font-medium hover:bg-surface-2/60">
                    {q}
                    <IconChevronRight className="size-4 shrink-0 text-muted transition-transform group-open:rotate-90" />
                  </summary>
                  <p className="px-4 pb-4 text-[13px] leading-relaxed text-muted">{a}</p>
                </details>
              ))}
            </div>
          </section>
        ))}
      </div>
    </>
  );
}
