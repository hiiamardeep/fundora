import type { Metadata } from "next";
import { LedgerView } from "@/components/transactions/LedgerView";
import { requireUser } from "@/lib/auth";
import { getCategories } from "@/lib/queries";
import type { SearchParams } from "@/lib/params";

export const metadata: Metadata = { title: "Transactions" };

export default async function TransactionsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const user = await requireUser();
  const sp = await searchParams;
  const categories = await getCategories(user.id);
  return <LedgerView user={user} categories={categories} sp={sp} basePath="/transactions" />;
}
