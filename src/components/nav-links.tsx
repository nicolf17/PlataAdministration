"use client";

import Link from "@/components/link";
import { usePathname } from "next/navigation";

import {
  IconDashboard,
  IconFlag,
  IconRepeat,
  IconTag,
  IconTarget,
  IconTransactions,
  IconWallet,
} from "@/components/icons";
import { MoreMenu } from "@/components/more-menu";
import { NewMovementButton } from "@/components/new-movement-button";

const ITEMS = [
  { href: "/", label: "Panel", Icon: IconDashboard },
  { href: "/movimientos", label: "Movimientos", Icon: IconTransactions },
  { href: "/presupuestos", label: "Presupuesto", Icon: IconTarget },
  { href: "/fijos", label: "Movimientos fijos", Icon: IconRepeat },
  { href: "/metas", label: "Metas", Icon: IconFlag },
  { href: "/cuentas", label: "Métodos", Icon: IconWallet },
  { href: "/categorias", label: "Categorías", Icon: IconTag },
];

function NavLink({
  item: { href, label, Icon },
  variant,
}: {
  item: (typeof ITEMS)[number];
  variant: "sidebar" | "mobile";
}) {
  const pathname = usePathname();
  const active = href === "/" ? pathname === "/" : pathname.startsWith(href);

  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={[
        "flex items-center rounded-xl transition-colors",
        variant === "sidebar"
          ? "gap-3 px-3 py-2.5 text-sm"
          : "bar-label min-w-0 flex-col gap-0.5 px-1 py-2",
        active
          ? "bg-accent-soft text-accent"
          : "text-muted hover:bg-surface-2 hover:text-foreground",
      ].join(" ")}
    >
      <Icon className={variant === "sidebar" ? "size-4.5" : "size-5"} />
      <span className="max-w-full truncate font-medium">{label}</span>
    </Link>
  );
}

export function NavLinks() {
  return (
    <nav className="flex flex-col gap-1">
      {ITEMS.map((item) => (
        <NavLink key={item.href} item={item} variant="sidebar" />
      ))}
    </nav>
  );
}

/** Barra inferior del celular: lo diario a un toque y el resto en «Más». */
export function BottomNav({ name, email }: { name: string; email: string }) {
  return (
    <nav className="grid grid-cols-[minmax(44px,1fr)_minmax(0,auto)_minmax(44px,1fr)_minmax(0,auto)_minmax(44px,1fr)] items-end px-1">
      <NavLink item={ITEMS[0]} variant="mobile" />
      <NavLink item={ITEMS[1]} variant="mobile" />
      <NewMovementButton variant="bar" />
      <NavLink item={ITEMS[2]} variant="mobile" />
      <MoreMenu name={name} email={email} />
    </nav>
  );
}
