"use client";

import { Plus } from "lucide-react";
import { Button, type ButtonSize, type ButtonVariant } from "@/components/ui/Button";
import type { TxType } from "@/lib/catalog";
import { useTransactionModal } from "./TransactionModalProvider";

export function AddTransactionButton({
  type = "expense",
  label,
  variant = "primary",
  size = "md",
  className,
}: {
  type?: TxType;
  label?: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
}) {
  const { openAdd } = useTransactionModal();
  const text = label ?? (type === "income" ? "Add income" : "Add expense");
  return (
    <Button variant={variant} size={size} className={className} onClick={() => openAdd(type)}>
      <Plus size={16} strokeWidth={2.4} aria-hidden="true" />
      {text}
    </Button>
  );
}
