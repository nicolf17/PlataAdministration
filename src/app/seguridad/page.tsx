import { currentSid, getSessionUser, requireUserId } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { inMaintenance, isOwner } from "@/lib/maintenance";
import Link from "@/components/link";
import { PageHeader } from "@/components/page-header";
import { DeleteAccount } from "./delete-account";
import { MaintenanceCard } from "./maintenance-card";
import { PasswordForm } from "./password-form";
import { SessionsCard } from "./sessions-card";

export const instant = false;

export default async function SecurityPage() {
  const userId = await requireUserId();
  const others = await prisma.session.count({
    where: { userId, sid: { not: (await currentSid()) ?? "" }, expiresAt: { gt: new Date() } },
  });
  const owner = isOwner((await getSessionUser())?.email ?? "");
  return (
    <div className="mx-auto max-w-md">
      <PageHeader title="Seguridad" description="Al cambiar tu contraseña se cierran las demás sesiones." />
      <PasswordForm />
      <SessionsCard others={others} />
      {owner ? <MaintenanceCard on={await inMaintenance()} /> : null}
      <DeleteAccount />
      <Link
        href="/privacidad"
        className="mt-2 inline-flex min-h-11 items-center text-xs font-semibold text-info hover:underline"
      >
        Política de privacidad
      </Link>
    </div>
  );
}
