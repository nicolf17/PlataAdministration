import { requireUserId } from "@/lib/auth";
import { PageHeader } from "@/components/page-header";
import { PasswordForm } from "./password-form";

export const instant = false;

export default async function SecurityPage() {
  await requireUserId();
  return (
    <div className="mx-auto max-w-md">
      <PageHeader title="Seguridad" description="Cambia tu contraseña. Se cerrarán las demás sesiones." />
      <PasswordForm />
    </div>
  );
}
