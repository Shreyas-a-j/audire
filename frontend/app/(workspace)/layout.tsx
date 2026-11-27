import type { ReactNode } from "react";
import { AppShell } from "../../components/app-shell";
import { WorkspaceProvider } from "../../components/workspace-provider";
import { redirect } from "next/navigation";
import { getDemoSession, getSnapshot } from "../../lib/server";
export const dynamic = "force-dynamic";
export default async function WorkspaceLayout({
  children,
}: {
  children: ReactNode;
}) {
  if (!(await getDemoSession())) redirect("/");
  const snapshot = await getSnapshot();
  return (
    <WorkspaceProvider snapshot={snapshot}>
      <AppShell>{children}</AppShell>
    </WorkspaceProvider>
  );
}
