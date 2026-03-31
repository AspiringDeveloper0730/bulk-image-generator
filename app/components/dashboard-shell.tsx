import { ReactNode } from "react";

import Sidebar from "./sidebar";

type DashboardShellProps = {
  children: ReactNode;
};

export default function DashboardShell({ children }: DashboardShellProps) {
  return (
    <main className="min-h-screen bg-[#f1f3f7]">
      <div className="flex min-h-screen">
        <Sidebar />
        <section className="flex-1 p-10">{children}</section>
      </div>
    </main>
  );
}
