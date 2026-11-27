import type { ReactNode } from "react";
import { AppShell } from "../../components/app-shell";
import { WorkspaceProvider } from "../../components/workspace-provider";
import { getSnapshot } from "../../lib/server";
export const dynamic = "force-dynamic";
export default async function WorkspaceLayout({
  children,
}: {
  children: ReactNode;
}) {
  const snapshot = await getSnapshot();
  return (
    <WorkspaceProvider snapshot={snapshot}>
      <AppShell>{children}</AppShell>
    </WorkspaceProvider>
  );
}
