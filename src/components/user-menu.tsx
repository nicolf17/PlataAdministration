"use client";

import { useActionState } from "react";

import { logout } from "@/app/actions/auth";
import { IconLogout } from "@/components/icons";
import { type ActionState } from "@/lib/action-utils";

export function UserMenu() {
  const [, formAction, pending] = useActionState<ActionState, FormData>(logout, null);

  return (
    <form action={formAction}>
      <button type="submit" disabled={pending} className="btn btn-ghost btn-menu">
        <IconLogout className="size-4 shrink-0" />
        {pending ? "Cerrando…" : "Cerrar sesión"}
      </button>
    </form>
  );
}
