import { requireAccess } from "@/lib/access";
import { Sidebar } from "@/components/app/sidebar";
import { CommandMenu } from "@/components/app/command-menu";
import { currentDemoRole } from "@/lib/demo";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const access = await requireAccess();
  return (
    <div className="min-h-dvh">
      <Sidebar perms={access.permissions} name={access.full_name || access.email || ""} roleName={access.role_name ?? ""} email={access.email ?? ""} demoRole={currentDemoRole(access.email)} />
      <CommandMenu perms={access.permissions} />
      <main className="lg:pl-64">
        <div className="mx-auto w-full max-w-[1600px] px-4 py-6 md:px-8 md:py-8">{children}</div>
      </main>
    </div>
  );
}
