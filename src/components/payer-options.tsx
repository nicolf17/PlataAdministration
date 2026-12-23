type Option = { id: string; name: string };

/** Opciones de «¿con qué pagaste?». El efectivo siempre está y no se configura. */
export function PayerOptions({ accounts, cards }: { accounts: Option[]; cards: Option[] }) {
  return (
    <>
      <option value="">Elegir…</option>
      <option value="cash">Efectivo</option>
      {accounts.length > 0 ? (
        <optgroup label="Débito / Ahorros">
          {accounts.map((account) => (
            <option key={account.id} value={`account:${account.id}`}>
              {account.name}
            </option>
          ))}
        </optgroup>
      ) : null}
      {cards.length > 0 ? (
        <optgroup label="Crédito">
          {cards.map((card) => (
            <option key={card.id} value={`card:${card.id}`}>
              {card.name}
            </option>
          ))}
        </optgroup>
      ) : null}
    </>
  );
}
