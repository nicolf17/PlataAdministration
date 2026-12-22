"use client";

export type MovementType = "EXPENSE" | "INCOME" | "TRANSFER";

// Color y signo propios: el tipo se entiende sin tener que leer con cuidado.
const STYLES: Record<MovementType, { label: string; sign: string; on: string }> = {
  EXPENSE: { label: "Gasto", sign: "−", on: "border-danger bg-danger/15 text-danger" },
  INCOME: { label: "Ingreso", sign: "+", on: "border-accent bg-accent-soft text-accent" },
  TRANSFER: { label: "Transferencia", sign: "⇄", on: "border-info bg-info/15 text-info" },
};

export function TypeToggle<T extends MovementType>({
  options,
  value,
  onChange,
}: {
  options: T[];
  value: T;
  onChange: (next: T) => void;
}) {
  return (
    <div role="group" aria-label="Tipo" className="flex gap-2">
      {options.map((option) => {
        const { label, sign, on } = STYLES[option];
        const active = option === value;
        return (
          <button
            key={option}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option)}
            className={`flex flex-1 flex-col items-center rounded-xl border-2 px-1 py-2 text-[13px] font-semibold transition-colors sm:flex-row sm:justify-center sm:gap-2 ${
              active ? on : "border-line text-muted hover:bg-surface-2 hover:text-foreground"
            }`}
          >
            <span aria-hidden className="text-lg leading-none">{sign}</span>
            {label}
          </button>
        );
      })}
    </div>
  );
}
