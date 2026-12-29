"use client";

import Link from "@/components/link";
import { useState } from "react";

import {
  IconAlert,
  IconArrowUp,
  IconCheck,
  IconInfo,
  IconSparkles,
} from "@/components/icons";
import type {
  Recommendation,
  RecommendationSeverity,
} from "@/lib/recommendations";

const MOBILE_LIMIT = 2;

const STYLES: Record<
  RecommendationSeverity,
  { border: string; chip: string; text: string; Icon: typeof IconInfo }
> = {
  danger: {
    border: "border-danger/30",
    chip: "bg-danger/15",
    text: "text-danger",
    Icon: IconAlert,
  },
  warning: {
    border: "border-warning/30",
    chip: "bg-warning/15",
    text: "text-warning",
    Icon: IconAlert,
  },
  info: {
    border: "border-info/25",
    chip: "bg-info/15",
    text: "text-info",
    Icon: IconInfo,
  },
  success: {
    border: "border-accent/25",
    chip: "bg-accent/15",
    text: "text-accent",
    Icon: IconCheck,
  },
};

export function RecommendationCard({ item }: { item: Recommendation }) {
  const style = STYLES[item.severity];
  const Icon = style.Icon;

  return (
    <article
      className="rounded-2xl bg-surface p-3.5 shadow-sm"
    >
      <div className="flex gap-3">
        <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${style.chip} ${style.text}`}>
          <Icon className="size-4.5" />
        </span>
        <div className="min-w-0">
          <h3 className="text-[13px] font-semibold leading-snug">{item.title}</h3>
          <p className="mt-1 text-[12px] leading-relaxed text-muted">
            {item.detail}
          </p>
          {item.action && item.href ? (
            <Link
              href={item.href}
              className={`btn mt-2.5 min-h-10 px-3 py-1.5 text-xs ${style.border} ${style.text}`}
            >
              {item.action} <IconArrowUp className="size-3 rotate-45" />
            </Link>
          ) : null}
        </div>
      </div>
    </article>
  );
}

export function RecommendationsPanel({
  items,
}: {
  items: Recommendation[];
}) {
  // En el celular se ven las más importantes; el resto, a pedido.
  const [expanded, setExpanded] = useState(false);
  const hidden = items.length - MOBILE_LIMIT;

  return (
    <section className="tips-panel p-4">
      <div className="mb-3.5 flex items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-accent text-on-accent">
          <IconSparkles className="size-5" />
        </span>
        <div className="min-w-0">
          <h2 className="text-base font-bold leading-tight tracking-tight">Recomendaciones</h2>
          <p className="mt-0.5 text-xs text-muted">Según tus últimos 4 meses</p>
        </div>
      </div>
      <div className="grid gap-2">
        {items.map((item, index) => (
          <div key={item.id} className={expanded || index < MOBILE_LIMIT ? "" : "max-md:hidden"}>
            <RecommendationCard item={item} />
          </div>
        ))}
      </div>
      {hidden > 0 ? (
        <button
          type="button"
          onClick={() => setExpanded(!expanded)}
          aria-expanded={expanded}
          className="btn mt-2 w-full border-accent/40 text-accent md:hidden"
        >
          {expanded ? "Ver menos" : `Ver ${hidden} más`}
        </button>
      ) : null}
    </section>
  );
}
