import Link from "next/link";
import { connection } from "next/server";

import {
  IconArrowDown,
  IconArrowUp,
  IconChevronRight,
  IconFlag,
  IconInfo,
  IconPlus,
  IconTarget,
  IconWallet,
} from "@/components/icons";
import { BalanceTrend } from "@/components/balance-trend";
import { CategoryIcon } from "@/components/category-icon";
import { MonthComparison } from "@/components/month-comparison";
import { MonthPicker } from "@/components/month-picker";
import { PageHeader } from "@/components/page-header";
import { ProgressBar } from "@/components/progress-bar";
import { RecommendationsPanel } from "@/components/recommendation-card";
import { SpendingCalendar } from "@/components/spending-calendar";
import { StatCard } from "@/components/stat-card";
import { Toast } from "@/components/toast";
import { RecentList } from "@/components/transaction-list";
import { currentMonthKey, isValidMonthKey, monthLabel, monthRange } from "@/lib/dates";
import { ACCOUNT_TYPE_LABEL } from "@/lib/labels";
import { formatMoney, formatPercent } from "@/lib/money";
import { getDashboard, getGoals } from "@/lib/queries";

export const instant = false;

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ mes?: string; ingreso?: string }>;
}) {
  const params = await searchParams;
  await connection();
  const month = isValidMonthKey(params.mes) ? params.mes : currentMonthKey();
  const [data, goals] = await Promise.all([getDashboard(month), getGoals()]);

  const topCategories = data.categories.slice(0, 8);
  const maxSpend = topCategories[0]?.spentMinor ?? 1;
  const budgets = data.budgets.slice(0, 4);
  const monthName = monthLabel(month).split(" ")[0];
  const firstWeekday = (monthRange(month).start.getUTCDay() + 6) % 7;

  return (
    <>
      {/* La action de login redirige con ?ingreso=1: la bienvenida se muestra
          acá, ya en el panel, en vez de retener a la persona en el login. */}
      {params.ingreso === "1" ? <Toast message="Sesión iniciada." /> : null}

      <PageHeader
        title="Panel"
        description={`Resumen de ${monthLabel(month)}`}
      >
        <MonthPicker month={month} basePath="/" />
        <Link href="/movimientos#nuevo" className="btn btn-primary">
          <IconPlus className="size-4" />
          Nuevo movimiento
        </Link>
      </PageHeader>

      {/* Usuario nuevo: sin cuentas ni movimientos el panel está vacío y no
          explica por dónde empezar. Este atajo lleva a la guía paso a paso. */}
      {data.state.accounts.length === 0 && data.txCount === 0 ? (
        <section className="card mb-4 flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-accent-soft text-accent">
              <IconInfo className="size-4.5" />
            </span>
            <div>
              <h2 className="text-[13px] font-semibold">Primera vez en Plata</h2>
              <p className="mt-0.5 text-[12px] leading-relaxed text-muted">
                La guía te lleva en orden: métodos de pago, categorías, ingresos,
                gastos y presupuestos. Son seis pasos cortos.
              </p>
            </div>
          </div>
          <Link href="/guia" className="btn shrink-0">
            Ver la guía
            <IconChevronRight className="size-4" />
          </Link>
        </section>
      ) : null}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Ingresos"
          value={formatMoney(data.incomeMinor)}
          hint={`${data.txCount} ${data.txCount === 1 ? "movimiento" : "movimientos"} este mes`}
          tone="positive"
          icon={<IconArrowDown className="size-4" />}
        />
        <StatCard
          label="Gastos"
          value={formatMoney(data.expenseMinor)}
          hint={
            data.incomeMinor > 0
              ? `${formatPercent(data.expenseMinor / data.incomeMinor)} de tus ingresos`
              : "Sin ingresos registrados"
          }
          tone="negative"
          icon={<IconArrowUp className="size-4" />}
        />
        <StatCard
          label="Balance del mes"
          value={formatMoney(data.savedMinor)}
          hint={`Tasa de ahorro ${formatPercent(data.savingsRate)}`}
          tone={data.savedMinor < 0 ? "negative" : "positive"}
        />
        <StatCard
          label="Patrimonio neto"
          value={formatMoney(data.state.netWorthMinor)}
          hint={`${formatMoney(data.state.cashMinor)} en cuentas · ${formatMoney(
            data.state.cash.balanceMinor,
          )} en efectivo · ${formatMoney(data.state.debtMinor)} en tarjetas`}
          tone={data.state.netWorthMinor < 0 ? "negative" : "accent"}
        />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <div className="min-w-0 space-y-4 lg:col-span-2">
          <RecommendationsPanel items={data.recommendations} />

          <section className="card p-4">
            <h2 className="mb-3 text-sm font-semibold">Tendencia del patrimonio</h2>
            <BalanceTrend
              key={month}
              points={data.insights.balance}
              daysInMonth={data.insights.days.length}
              monthName={monthName}
            />
          </section>

          <section className="card p-4">
            <h2 className="mb-1 text-sm font-semibold">Calendario de gastos</h2>
            <SpendingCalendar
              key={month}
              days={data.insights.days}
              firstWeekday={firstWeekday}
              monthName={monthName}
            />
          </section>

          <section className="card p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold">Últimos movimientos</h2>
              <Link
                href={`/movimientos?mes=${month}`}
                className="text-xs font-medium text-muted hover:text-foreground"
              >
                {monthLabel(month)}
              </Link>
            </div>
            <RecentList rows={data.recent} />
          </section>

          <section className="card p-4">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-semibold">Gastos por categoría</h2>
              <Link
                href={`/movimientos?mes=${month}`}
                className="text-xs font-medium text-muted hover:text-foreground"
              >
                Ver movimientos
              </Link>
            </div>

            {topCategories.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted">
                Todavía no hay gastos este mes.
              </p>
            ) : (
              <ul className="space-y-3">
                {topCategories.map((category) => (
                  <li key={category.id}>
                    <div className="mb-1.5 flex items-baseline justify-between gap-2">
                      <span className="flex min-w-0 items-center gap-2 text-[12px]">
                        <CategoryIcon name={category.name} color={category.color} />
                        <span className="truncate">{category.name}</span>
                      </span>
                      <span className="shrink-0 text-xs tabular-nums text-muted">
                        {formatMoney(category.spentMinor)} ·{" "}
                        {formatPercent(category.share)}
                      </span>
                    </div>
                    <ProgressBar
                      ratio={category.spentMinor / maxSpend}
                      color={category.color}
                    />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="min-w-0 space-y-4">
          <MonthComparison insights={data.insights} />

          <section className="card p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-semibold">
                <IconWallet className="size-4 text-muted" />
                Cuentas
              </h2>
              <Link
                href="/cuentas"
                className="text-xs font-medium text-muted hover:text-foreground"
              >
                Gestionar
              </Link>
            </div>

            <ul className="space-y-2.5">
              <li className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-medium">Efectivo</p>
                  <p className="text-xs text-muted">
                    Automático · sin tope
                  </p>
                </div>
                <span
                  className={`shrink-0 text-[13px] font-semibold tabular-nums ${
                    data.state.cash.balanceMinor < 0 ? "text-danger" : ""
                  }`}
                >
                  {formatMoney(data.state.cash.balanceMinor)}
                </span>
              </li>

              {data.state.accounts.map((account) => (
                <li
                  key={account.id}
                  className="flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[13px] font-medium">
                      {account.name}
                    </p>
                    {ACCOUNT_TYPE_LABEL[account.type] !== account.name ? (
                      <p className="text-xs text-muted">
                        {ACCOUNT_TYPE_LABEL[account.type]}
                      </p>
                    ) : null}
                  </div>
                  <span
                    className={`shrink-0 text-[13px] font-semibold tabular-nums ${
                      account.balanceMinor < 0 ? "text-danger" : ""
                    }`}
                  >
                    {formatMoney(account.balanceMinor)}
                  </span>
                </li>
              ))}
            </ul>
          </section>

          <section className="card p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-semibold">
                <IconFlag className="size-4 text-muted" />
                Metas
              </h2>
              <Link
                href="/metas"
                className="text-xs font-semibold text-info hover:text-info/80"
              >
                {goals.length === 0 ? "Crear" : "Ver todas"}
              </Link>
            </div>

            {goals.length === 0 ? (
              <p className="text-[12px] text-muted">Todavía no tienes metas de ahorro.</p>
            ) : (
              <ul className="space-y-3">
                {goals.slice(0, 3).map((goal) => (
                  <li key={goal.id}>
                    <div className="mb-1.5 flex items-baseline justify-between gap-2">
                      <span className="truncate text-[12px]">{goal.name}</span>
                      <span className="shrink-0 text-xs tabular-nums text-muted">
                        {formatPercent(goal.ratio)}
                      </span>
                    </div>
                    <ProgressBar ratio={Math.min(1, goal.ratio)} />
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold">Tarjetas</h2>
              <span className="text-xs text-muted">
                {formatMoney(data.state.debtMinor)} de deuda
              </span>
            </div>

            {data.state.cards.length === 0 ? (
              <p className="text-[12px] text-muted">No hay tarjetas cargadas.</p>
            ) : (
              <ul className="space-y-3">
                {data.state.cards.map((card) => (
                  <li key={card.id}>
                    <div className="mb-1.5 flex items-baseline justify-between gap-2">
                      <span className="truncate text-[12px]">{card.name}</span>
                      <span className="shrink-0 text-xs tabular-nums text-muted">
                        {formatPercent(card.utilization)} del cupo
                      </span>
                    </div>
                    <ProgressBar
                      ratio={card.utilization}
                      color={card.utilization >= 0.8 ? "#f87171" : "#60a5fa"}
                    />
                    <p className="mt-1 text-xs text-muted">
                      {formatMoney(card.debtMinor)} de{" "}
                      {formatMoney(card.limitMinor)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-sm font-semibold">
                <IconTarget className="size-4 text-muted" />
                Presupuesto
              </h2>
              <Link
                href={`/presupuestos?mes=${month}`}
                className="text-xs font-semibold text-info hover:text-info/80"
              >
                Editar
              </Link>
            </div>

            {budgets.length === 0 ? (
              <p className="text-[12px] text-muted">
                Todavía no definiste presupuestos.
              </p>
            ) : (
              <ul className="space-y-3">
                {budgets.map((budget) => (
                  <li key={budget.id}>
                    <div className="mb-1.5 flex items-baseline justify-between gap-2">
                      <span className="flex min-w-0 items-center gap-2 text-[12px]">
                        <CategoryIcon name={budget.categoryName} color={budget.color} />
                        <span className="truncate">{budget.categoryName}</span>
                      </span>
                      <span
                        className={`shrink-0 text-xs tabular-nums ${
                          budget.ratio > 1 ? "text-danger" : "text-muted"
                        }`}
                      >
                        {formatPercent(budget.ratio)}
                      </span>
                    </div>
                    <ProgressBar ratio={budget.ratio} color={budget.color} />
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
