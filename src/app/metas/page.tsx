import Link from "@/components/link";
import { connection } from "next/server";

import { deleteGoal } from "@/app/actions/goals";
import { AddButton } from "@/components/add-button";
import { ConfirmDeleteButton } from "@/components/confirm-delete-button";
import { ContributionForm, GoalForm } from "@/components/goal-form";
import { IconPencil } from "@/components/icons";
import { PageHeader } from "@/components/page-header";
import { ProgressBar } from "@/components/progress-bar";
import { formatDate, parseInputDate } from "@/lib/dates";
import { formatMoney, formatPercent } from "@/lib/money";
import { getGoals } from "@/lib/queries";

export const instant = false;

export default async function GoalsPage({
  searchParams,
}: {
  searchParams: Promise<{ editar?: string }>;
}) {
  const params = await searchParams;
  await connection();
  const goals = await getGoals();
  const editing = goals.find((goal) => goal.id === params.editar);

  return (
    <>
      <PageHeader
        title="Metas de ahorro"
        description="Aparta plata para lo que quieres. Los aportes no mueven el saldo de tus cuentas."
      >
        <AddButton
          key={editing?.id ?? "nueva"}
          label="Agregar meta"
          focusName="name"
          editingHref={editing ? "/metas" : undefined}
        >
          <GoalForm editing={editing} />
        </AddButton>
      </PageHeader>

      {goals.length === 0 ? (
        <p className="card p-8 text-center text-sm text-muted">
          Todavía no tienes metas. Crea la primera con «Agregar meta».
        </p>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          {goals.map((goal) => (
            <article key={goal.id} className="card min-w-0 p-4">
              <div className="mb-3 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="truncate text-sm font-semibold">{goal.name}</h2>
                  <p className="text-xs text-muted">
                    {goal.targetDate
                      ? `Para el ${formatDate(parseInputDate(goal.targetDate))}`
                      : "Sin fecha límite"}
                  </p>
                </div>
                <div className="flex shrink-0 gap-2">
                <Link
                  href={`/metas?editar=${goal.id}`}
                  scroll={false}
                  aria-label={`Editar ${goal.name}`}
                  title={`Editar ${goal.name}`}
                  className="icon-btn icon-btn-edit"
                >
                  <IconPencil className="size-4" />
                </Link>
                <ConfirmDeleteButton
                  action={deleteGoal}
                  id={goal.id}
                  label={goal.name}
                  description="Se borran la meta y sus aportes. El saldo de tus cuentas no cambia."
                />
                </div>
              </div>

              <div className="mb-1.5 flex items-baseline justify-between gap-2 text-xs tabular-nums text-muted">
                <span>
                  <span className="text-[15px] font-semibold text-foreground">
                    {formatMoney(goal.savedMinor)}
                  </span>{" "}
                  de {formatMoney(goal.targetMinor)}
                </span>
                <span>{formatPercent(goal.ratio)}</span>
              </div>
              {/* Pasarse de la meta es bueno: se topa en 1 para que no salga en rojo. */}
              <ProgressBar ratio={Math.min(1, goal.ratio)} />

              <p
                className={`mt-2 text-xs ${
                  goal.done ? "text-accent" : goal.overdue ? "text-warning" : "text-muted"
                }`}
              >
                {goal.done
                  ? "¡Meta cumplida!"
                  : goal.overdue
                    ? `Pasó la fecha y faltan ${formatMoney(goal.remainingMinor)}.`
                    : goal.monthlyMinor
                      ? `Faltan ${formatMoney(goal.remainingMinor)}: aporta ${formatMoney(goal.monthlyMinor)} al mes para llegar.`
                      : `Faltan ${formatMoney(goal.remainingMinor)}.`}
              </p>

              <ContributionForm goalId={goal.id} goalName={goal.name} />
            </article>
          ))}
        </div>
      )}
    </>
  );
}
