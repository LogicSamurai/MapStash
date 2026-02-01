import { AppHeader } from "@/components/layout/app-header";
import { Dashboard } from "@/components/dashboard/dashboard";

export default function Home() {
  return (
    <div className="min-h-screen">
      <AppHeader />
      <main>
        <Dashboard />
      </main>
    </div>
  );
}
