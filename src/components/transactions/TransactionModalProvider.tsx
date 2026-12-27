"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { TxType } from "@/lib/catalog";
import type { Category, TransactionItem } from "@/lib/types";
import { TransactionFormModal } from "./TransactionFormModal";

interface TransactionModalContextValue {
  /** Open the form to add a new transaction, optionally pre-selecting a type. */
  openAdd: (type?: TxType) => void;
  /** Open the form to edit an existing transaction. */
  openEdit: (tx: TransactionItem) => void;
}

const TransactionModalContext = createContext<TransactionModalContextValue | null>(null);

export function TransactionModalProvider({
  categories,
  currency,
  children,
}: {
  categories: Category[];
  currency: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<TransactionItem | null>(null);
  const [initialType, setInitialType] = useState<TxType>("expense");

  const openAdd = useCallback((type: TxType = "expense") => {
    setEditing(null);
    setInitialType(type);
    setOpen(true);
  }, []);

  const openEdit = useCallback((tx: TransactionItem) => {
    setEditing(tx);
    setInitialType(tx.type);
    setOpen(true);
  }, []);

  const value = useMemo(() => ({ openAdd, openEdit }), [openAdd, openEdit]);

  return (
    <TransactionModalContext.Provider value={value}>
      {children}
      {open && (
        <TransactionFormModal
          key={editing?.id ?? `new-${initialType}`}
          onClose={() => setOpen(false)}
          categories={categories}
          currency={currency}
          editing={editing}
          initialType={initialType}
        />
      )}
    </TransactionModalContext.Provider>
  );
}

export function useTransactionModal(): TransactionModalContextValue {
  const ctx = useContext(TransactionModalContext);
  if (!ctx) throw new Error("useTransactionModal must be used inside TransactionModalProvider");
  return ctx;
}
