import { AppHeader } from "@/components/layout/app-header";
import { SchemaBrowser } from "@/components/connections/schema-browser";
import { notFound } from "next/navigation";
import prisma from "@/server/lib/prisma";

export default async function SchemaPage({
  params,
}: {
  params: Promise<{ connectionId: string }>;
}) {
  const { connectionId } = await params;
  const connection = await prisma.connection.findUnique({
    where: { id: connectionId },
    select: {
      id: true,
      name: true,
      type: true,
      host: true,
      port: true,
      database: true,
    },
  });

  if (!connection) {
    notFound();
  }

  return (
    <div className="min-h-screen">
      <AppHeader />
      <main className="container py-8">
        <SchemaBrowser connectionId={connectionId} connectionName={connection.name} />
      </main>
    </div>
  );
}
