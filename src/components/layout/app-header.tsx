import { Database, Zap, Settings } from "lucide-react";
import Link from "next/link";

export function AppHeader() {
  return (
    <header className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container flex h-16 items-center justify-between">
        <Link href="/" className="flex items-center gap-2 font-bold text-xl hover:opacity-80 transition-opacity">
          <Zap className="h-6 w-6 text-primary" />
          <span>MAPSTASH</span>
        </Link>

        <nav className="flex items-center gap-6">
          <Link
            href="/"
            className="text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            Dashboard
          </Link>
          <Link
            href="/connections"
            className="text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            Connections
          </Link>
          <Link
            href="/pipelines"
            className="text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            Pipelines
          </Link>
          <Link
            href="/settings"
            className="text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            Settings
          </Link>

          <div className="flex items-center gap-2 border-l pl-6">
            <div className="h-8 w-8 rounded-full bg-primary flex items-center justify-center text-primary-foreground text-sm font-medium">
              U
            </div>
          </div>
        </nav>
      </div>
    </header>
  );
}
