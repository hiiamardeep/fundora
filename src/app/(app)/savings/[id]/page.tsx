import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ChallengeBoard } from "@/components/savings/ChallengeBoard";
import { requireUser } from "@/lib/auth";
import { getChallengeDetail } from "@/lib/queries";

export const metadata: Metadata = { title: "Savings challenge" };

export default async function ChallengePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireUser();
  const { id } = await params;
  const detail = await getChallengeDetail(user.id, id);
  if (!detail) notFound();

  return <ChallengeBoard challenge={detail} currency={user.currency} />;
}
