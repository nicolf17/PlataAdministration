"use server";

import { refreshAll, str, type ActionState } from "@/lib/action-utils";
import { getSessionUser } from "@/lib/auth";
import { isOwner, saveMaintenance } from "@/lib/maintenance";

export async function setMaintenance(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await getSessionUser();
  if (!user || !isOwner(user.email)) {
    return { ok: false, message: "Solo quien administra la app puede hacer esto." };
  }
  const on = str(formData, "on") === "1";
  await saveMaintenance(on);
  await refreshAll();
  return {
    ok: true,
    message: on
      ? "Mantenimiento activado. En unos segundos solo tú puedes entrar."
      : "Mantenimiento terminado. En unos segundos todos pueden entrar.",
  };
}
