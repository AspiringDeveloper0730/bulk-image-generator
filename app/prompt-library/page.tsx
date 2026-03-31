import DashboardShell from "../components/dashboard-shell";

export default function PromptLibraryPage() {
  return (
    <DashboardShell>
      <div className="mx-auto max-w-6xl rounded-xl border border-black/10 bg-white p-6">
        <h1 className="text-2xl font-semibold">Prompt Library</h1>
        <p className="mt-2 text-sm text-zinc-600">
          Prompt library page route is connected.
        </p>
      </div>
    </DashboardShell>
  );
}
