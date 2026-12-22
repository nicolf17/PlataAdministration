import { redirect } from "next/navigation";

import { getSessionUser } from "@/lib/auth";
import { OnboardingForm } from "./onboarding-form";

export const instant = false;

export default async function OnboardingPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.onboardingCompleted) redirect("/");
  return <OnboardingForm />;
}
