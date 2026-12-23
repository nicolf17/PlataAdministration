import type { AccountType } from "@/generated/prisma/client";

export type TransactionType = "INCOME" | "EXPENSE" | "TRANSFER";

export type TransactionRow = {
  id: string;
  date: Date;
  type: TransactionType;
  amountMinor: number;
  description: string;
  notes: string | null;
  accountName: string | null;
  transferAccountName: string | null;
  cardName: string | null;
  categoryName: string | null;
  categoryColor: string | null;
};

export type CategorySlice = {
  id: string;
  name: string;
  color: string;
  parentId: string | null;
  spentMinor: number;
  share: number;
};

export type BudgetProgress = {
  id: string;
  categoryId: string;
  categoryName: string;
  color: string;
  limitMinor: number;
  spentMinor: number;
  ratio: number;
};

export type CashSnapshot = {
  spentMinor: number;
  incomeMinor: number;
  balanceMinor: number;
};

export type AccountSnapshot = {
  id: string;
  name: string;
  type: AccountType;
  balanceMinor: number;
};

export type CardSnapshot = {
  id: string;
  name: string;
  limitMinor: number;
  closingDay: number;
  dueDay: number;
  debtMinor: number;
  /** Pagado de más (ej. se borró una compra ya pagada): es plata a favor. */
  creditMinor: number;
  utilization: number;
};

export type MoneySnapshot = {
  cash: CashSnapshot;
  accounts: AccountSnapshot[];
  cards: CardSnapshot[];
  accountsMinor: number;
  debtMinor: number;
  netWorthMinor: number;
};

