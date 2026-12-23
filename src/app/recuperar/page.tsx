import { redirect } from "next/navigation";

import { getSessionUser } from "@/lib/auth";
import { RecoverForm } from "./recover-form";

export const instant = false;

export default async function RecoverPage() {
  if (await getSessionUser()) redirect("/seguridad");
  return <RecoverForm />;
}
