import { currentSid, requireUserId } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { PageHeader } from "@/components/page-header";
import { DeleteAccount } from "./delete-account";
import { PasswordForm } from "./password-form";
import { SessionsCard } from "./sessions-card";

export const instant = false;

export default async function SecurityPage() {
  const userId = await requireUserId();
  const others = await prisma.session.count({
    where: { userId, sid: { not: (await currentSid()) ?? "" }, expiresAt: { gt: new Date() } },
  });
  return (
    <div className="mx-auto max-w-md">
      <PageHeader title="Seguridad" description="Al cambiar tu contraseña se cierran las demás sesiones." />
      <PasswordForm />
      <SessionsCard others={others} />
      <DeleteAccount />
    </div>
  );
}
