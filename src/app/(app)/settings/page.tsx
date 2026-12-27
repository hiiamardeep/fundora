import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/PageHeader";
import { SettingsView } from "@/components/settings/SettingsView";
import { requireUser } from "@/lib/auth";
import { getCategories, getCategoryUsageCount } from "@/lib/queries";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const user = await requireUser();
  const categories = await getCategories(user.id);
  const counts = await Promise.all(
    categories.map((category) => getCategoryUsageCount(user.id, category.id)),
  );
  const usage: Record<string, number> = {};
  categories.forEach((category, index) => {
    usage[category.id] = counts[index];
  });

  return (
    <div className="animate-rise-in">
      <PageHeader
        title="Settings"
        subtitle="Make Fundora feel like yours — your profile, how it looks, how it nudges you, and your data."
      />
      <SettingsView user={user} categories={categories} usage={usage} />
    </div>
  );
}
