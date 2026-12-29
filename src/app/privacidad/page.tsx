import type { Metadata } from "next";
import type { ReactNode } from "react";

import { PageHeader } from "@/components/page-header";

export const instant = false;

export const metadata: Metadata = { title: "Política de privacidad — Plata" };

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-[15px] font-semibold text-foreground">{title}</h2>
      <div className="mt-1.5 space-y-2">{children}</div>
    </section>
  );
}

const LIST = "list-disc space-y-1 pl-5";

export default function PrivacyPage() {
  // Sin la variable se da el correo que la persona ya conoce, sin publicarlo.
  const contact = process.env.PRIVACY_EMAIL;
  return (
    <div className="mx-auto max-w-2xl pb-6">
      <PageHeader title="Política de privacidad" description="Vigente desde el 29 de diciembre de 2026." />
      <div className="card space-y-6 p-4 text-[13px] leading-relaxed text-muted sm:p-6">
        <Section title="Quién responde por tus datos">
          <p>
            Nicolás López Forero, creador de Plata, es responsable del tratamiento de tus datos personales según la Ley
            1581 de 2012 de Colombia.
          </p>
          <p>
            Para cualquier consulta o reclamo,{" "}
            {contact ? (
              <>
                escribe a{" "}
                <a href={`mailto:${contact}`} className="font-semibold text-accent underline">
                  {contact}
                </a>
                .
              </>
            ) : (
              "responde al correo en el que te llegó tu código de registro."
            )}
          </p>
        </Section>

        <Section title="Qué datos guardamos">
          <ul className={LIST}>
            <li>Tu nombre y tu correo.</li>
            <li>Tu contraseña, protegida de forma que nadie puede leerla, ni siquiera nosotros.</li>
            <li>
              Lo que anotas: movimientos, cuentas, tarjetas (nombre, cupo y fechas), categorías, límites, metas y
              movimientos fijos.
            </li>
            <li>Las sesiones que tienes abiertas y, si activas los avisos, lo necesario para enviarlos a tu celular.</li>
          </ul>
          <p>
            No nos conectamos a tu banco. No pedimos números de tarjeta, claves bancarias ni tu documento: no los
            escribas en la app.
          </p>
        </Section>

        <Section title="Para qué los usamos">
          <ul className={LIST}>
            <li>Mostrarte tus cuentas, cálculos y recomendaciones.</li>
            <li>Confirmar tu correo y ayudarte a recuperar la contraseña.</li>
            <li>Enviarte recordatorios, solo si los activas.</li>
            <li>Proteger la app de accesos y usos indebidos.</li>
          </ul>
          <p>No vendemos tus datos, no mostramos publicidad y no usamos herramientas de seguimiento.</p>
        </Section>

        <Section title="Quién más los procesa">
          <p>Usamos proveedores que tratan datos solo para que Plata funcione:</p>
          <ul className={LIST}>
            <li>Vercel, donde está alojada la app.</li>
            <li>Turso, donde está la base de datos.</li>
            <li>Un servicio de envío de correos (Brevo o Resend), que recibe tu nombre y tu correo.</li>
            <li>El servicio de avisos de tu navegador o celular, como el de Google o Apple, si los activas.</li>
          </ul>
          <p>
            Sus servidores pueden estar fuera de Colombia, por ejemplo en Estados Unidos. Al crear tu cuenta autorizas
            ese envío.
          </p>
          <p>
            Quien administra Plata puede entrar a la base de datos para mantenerla o resolver un problema. También
            entregaríamos datos si una autoridad lo exige por ley.
          </p>
        </Section>

        <Section title="Cuánto tiempo los guardamos">
          <p>
            Mientras tengas tu cuenta. Puedes eliminarla cuando quieras en «Seguridad»: se borran tu cuenta y todo lo
            que anotaste. Las copias de respaldo de los proveedores pueden tardar un poco más en borrarse.
          </p>
        </Section>

        <Section title="Qué queda en tu dispositivo">
          <p>
            Una cookie para mantener tu sesión abierta y algunas preferencias, como el modo oscuro. Lo que anotas sin
            internet se guarda ahí hasta que se envía.
          </p>
        </Section>

        <Section title="Tus derechos">
          <ul className={LIST}>
            <li>Conocer, actualizar y corregir tus datos.</li>
            <li>Pedir prueba de la autorización que diste y saber cómo se han usado.</li>
            <li>Retirar la autorización o pedir que se borren.</li>
            <li>Consultarlos gratis.</li>
            <li>Presentar una queja ante la Superintendencia de Industria y Comercio (SIC).</li>
          </ul>
          <p>
            Respondemos las consultas en máximo 10 días hábiles y los reclamos en máximo 15, contados desde el día
            siguiente a recibirlos.
          </p>
        </Section>

        <Section title="Menores de edad">
          <p>Plata es para mayores de 18 años.</p>
        </Section>

        <Section title="Cambios">
          <p>Si cambiamos algo importante de esta política, te lo avisaremos en la app o por correo.</p>
        </Section>
      </div>
    </div>
  );
}
