"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Trash2 } from "lucide-react";
import { CategoryIcon } from "@/components/CategoryIcon";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/providers/ToastProvider";
import { useTransactionModal } from "./TransactionModalProvider";
import { apiFetch, errorMessage } from "@/lib/client";
import { paymentMethodInfo } from "@/lib/catalog";
import { formatDate } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/cn";
import type { TransactionItem } from "@/lib/types";

export function TransactionRows({
  items,
  currency,
  dense = false,
}: {
  items: TransactionItem[];
  currency: string;
  dense?: boolean;
}) {
  const router = useRouter();
  const toast = useToast();
  const { openEdit } = useTransactionModal();
  const [deleting, setDeleting] = useState<TransactionItem | null>(null);

  return (
    <>
      <ul className="divide-y divide-line">
        {items.map((tx) => {
          const income = tx.type === "income";
          const meta = paymentMethodInfo(tx.paymentMethod);
          return (
            <li
              key={tx.id}
              className={cn(
                "group grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-2.5 gap-y-0.5 sm:flex sm:gap-3",
                dense ? "py-2.5" : "py-3",
              )}
            >
              <span
                className={cn(
                  "icon-badge row-span-2 h-9 w-9 shrink-0 sm:row-span-1 sm:h-10 sm:w-10",
                  income ? "bg-accent-soft text-accent-ink" : "bg-surface-3 text-ink-2",
                )}
              >
                <CategoryIcon icon={tx.categoryIcon} size={18} />
              </span>

              <div className="contents sm:block sm:min-w-0 sm:flex-1">
                <p className="col-start-2 row-start-1 min-w-0 truncate text-[13.5px] font-bold leading-tight text-ink">
                  {tx.categoryName}
                </p>
                <p className="col-start-2 row-start-2 min-w-0 truncate text-[11.5px] leading-tight text-muted sm:mt-1">
                  {tx.note ? (
                    <>
                      <span className="text-ink-2">{tx.note}</span>
                      <span className="mx-1.5 opacity-50">·</span>
                    </>
                  ) : null}
                  {formatDate(tx.date, "short")}
                  <span className="mx-1.5 opacity-50">·</span>
                  {meta.short}
                </p>
              </div>

              <p
                className={cn(
                  "num col-start-3 row-start-1 shrink-0 justify-self-end text-[13.5px] font-extrabold tabular-nums sm:text-sm",
                  income ? "text-income" : "text-ink",
                )}
              >
                {income ? "+" : "−"}
                {formatMoney(tx.amountMinor, currency)}
              </p>

              <div className="col-start-3 row-start-2 flex shrink-0 items-center justify-self-end gap-0.5 sm:gap-0.5">
                <button
                  type="button"
                  onClick={() => openEdit(tx)}
                  aria-label={`Edit ${tx.categoryName} ${formatMoney(tx.amountMinor, currency)}`}
                  title="Edit"
                  className="flex h-7 w-7 items-center justify-center rounded-full text-muted transition hover:bg-surface-3 hover:text-ink sm:h-8 sm:w-8"
                >
                  <Pencil size={14.5} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setDeleting(tx)}
                  aria-label={`Delete ${tx.categoryName} ${formatMoney(tx.amountMinor, currency)}`}
                  title="Delete"
                  className="flex h-7 w-7 items-center justify-center rounded-full text-muted transition hover:bg-danger-soft hover:text-danger sm:h-8 sm:w-8"
                >
                  <Trash2 size={14.5} aria-hidden="true" />
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      <ConfirmDialog
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title="Delete this transaction?"
        description={
          deleting
            ? `This will permanently remove the ${formatMoney(deleting.amountMinor, currency)} ${deleting.type} under ${deleting.categoryName} on ${formatDate(deleting.date, "medium")}. This can't be undone.`
            : undefined
        }
        confirmLabel="Delete transaction"
        onConfirm={async () => {
          if (!deleting) return;
          try {
            await apiFetch(`/api/transactions/${deleting.id}`, { method: "DELETE" });
            toast.success("Transaction deleted.");
            setDeleting(null);
            router.refresh();
          } catch (err) {
            throw new Error(errorMessage(err));
          }
        }}
      />
    </>
  );
}
