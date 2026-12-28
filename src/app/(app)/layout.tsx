import { AppShell } from "@/components/shell/AppShell";
import { requireUser } from "@/lib/auth";
import { getCategories } from "@/lib/queries";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const categories = await getCategories(user.id);

  return (
    <AppShell
      user={{
        id: user.id,
        name: user.name,
        email: user.email,
        currency: user.currency,
        theme: user.theme,
        isDemo: user.isDemo,
        isAdmin: user.isAdmin,
      }}
      categories={categories}
    >
      {children}
    </AppShell>
  );
}
