import { randomUUID } from "node:crypto";

import { redirect } from "next/navigation";
import { connection } from "next/server";

import { Announce } from "@/components/notice";
import { getSessionUser } from "@/lib/auth";
import { LoginForm } from "./login-form";

// La página depende de `searchParams` (?salida=1) y de la cookie de sesión:
// no hay shell "instantáneo" que mostrar antes de resolver las dos cosas.
export const instant = false;

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ salida?: string; registroExitoso?: string }>;
}) {
  const params = await searchParams;
  await connection();
  const accountDeleted = params.salida === "cuenta";
  const loggedOut = params.salida === "1" || accountDeleted;

  // Acá se decide con la base, no con la firma del token: si la sesión es real,
  // la persona ya está adentro y no tiene sentido mostrarle el formulario.
  if (!loggedOut) {
    const user = await getSessionUser();
    if (user && user.onboardingCompleted) {
      // Usuario con onboarding completado: redirigir al panel
      redirect("/");
    } else if (user && !user.onboardingCompleted) {
      // Usuario nuevo: redirigir al onboarding
      redirect("/onboarding");
    }
  }

  const message = accountDeleted
    ? "Tu cuenta y tus datos se eliminaron."
    : loggedOut
      ? "Sesión cerrada."
      : params.registroExitoso === "true"
        ? "¡Registro exitoso! Ya puedes iniciar sesión."
        : null;

  return (
    <>
      {message ? <Announce id={randomUUID()} message={message} /> : null}
      <LoginForm />
    </>
  );
}
