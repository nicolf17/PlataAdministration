import { connection } from "next/server";

import { deleteRecurring, saveRecurring } from "@/app/actions/recurring";
import { AddButton } from "@/components/add-button";
import { CategoryIcon } from "@/components/category-icon";
import { ConfirmDeleteButton } from "@/components/confirm-delete-button";
import { EditButton } from "@/components/edit-button";
import { PageHeader } from "@/components/page-header";
import { RecurringFields, RecurringForm } from "@/components/recurring-form";
import { formatDate } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { getRecurring, getTransactionFormData } from "@/lib/queries";

export const instant = false;

export default async function RecurringPage() {
  await connection();
  const [items, { accounts, cards, categories }] = await Promise.all([
    getRecurring(),
    getTransactionFormData(),
  ]);
  const options = { accounts, cards, categories };
  const groups = [
    { title: "Ingresos fijos", group: items.filter(({ type }) => type === "INCOME") },
    { title: "Gastos fijos", group: items.filter(({ type }) => type === "EXPENSE") },
  ].filter(({ group }) => group.length > 0);

  return (
    <>
      <PageHeader
        title="Movimientos fijos"
        description="Lo que pagas o recibes todos los meses. Se registra solo el día que elijas."
      >
        <AddButton label="Agregar movimiento fijo" focusName="description">
          <RecurringForm {...options} />
        </AddButton>
      </PageHeader>

      {groups.length === 0 ? (
        <p className="card px-4 py-10 text-center text-sm text-muted">
          Todavía no tienes movimientos fijos. Agrega tu salario, el arriendo o una suscripción.
        </p>
      ) : null}
      {groups.map(({ title, group }) => (
        <section key={title} className="card mb-3 p-4">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold">{title}</h2>
            <span className="text-xs tabular-nums text-muted">
              {formatMoney(group.reduce((sum, item) => sum + item.amountMinor, 0))} al mes
            </span>
          </div>
        <ul className="divide-y divide-line/60">
          {group.map((item) => (
            <li key={item.id} className="flex items-start gap-3 py-3">
              <CategoryIcon name={item.category.name} color={item.category.color} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] font-medium">{item.description}</p>
                <p className="text-[13px] font-semibold tabular-nums">
                  {formatMoney(item.amountMinor)}
                </p>
                <p className="mt-0.5 text-xs text-muted">
                  Día {item.day} · {item.creditCard?.name ?? item.account?.name ?? "Efectivo"}
                </p>
                <p className="text-xs text-muted">Próximo: {formatDate(item.nextDate)}</p>
              </div>
              <div className="flex shrink-0 gap-2">
                <EditButton action={saveRecurring} id={item.id} label={item.description}>
                  <RecurringFields
                    {...options}
                    initial={{
                      type: item.type,
                      description: item.description,
                      amountMinor: item.amountMinor,
                      day: item.day,
                      categoryId: item.categoryId,
                      payer: item.creditCardId
                        ? `card:${item.creditCardId}`
                        : item.accountId
                          ? `account:${item.accountId}`
                          : "cash",
                    }}
                  />
                </EditButton>
                <ConfirmDeleteButton
                  action={deleteRecurring}
                  id={item.id}
                  label={item.description}
                  description="Deja de registrarse cada mes. Los movimientos ya registrados se conservan."
                />
              </div>
            </li>
          ))}
        </ul>
        </section>
      ))}
    </>
  );
}
