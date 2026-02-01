import { AppHeader } from "@/components/layout/app-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PipelineExecutionControls } from "@/components/pipelines/pipeline-execution-controls";
import { notFound } from "next/navigation";
import prisma from "@/server/lib/prisma";
import { ArrowLeft, Edit, Database } from "lucide-react";
import Link from "next/link";
import { PipelineStatus, WriteMode } from "@prisma/client";

export default async function PipelineDetailPage({
  params,
}: {
  params: Promise<{ pipelineId: string }>;
}) {
  const { pipelineId } = await params;

  const pipeline = await prisma.pipeline.findUnique({
    where: { id: pipelineId },
    include: {
      sourceConnection: {
        select: {
          id: true,
          name: true,
          type: true,
          host: true,
          port: true,
          database: true,
        },
      },
      targetConnection: {
        select: {
          id: true,
          name: true,
          type: true,
          host: true,
          port: true,
          database: true,
        },
      },
      fieldMappings: {
        orderBy: { position: 'asc' },
      },
      transformationRules: {
        orderBy: { executionOrder: 'asc' },
      },
      relatedTables: {
        orderBy: { position: 'asc' },
      },
      runs: {
        orderBy: { startedAt: 'desc' },
        take: 5,
      },
    },
  });

  if (!pipeline) {
    notFound();
  }

  const statusColors: Record<PipelineStatus, string> = {
    DRAFT: "bg-gray-100 text-gray-800",
    ACTIVE: "bg-green-100 text-green-800",
    PAUSED: "bg-yellow-100 text-yellow-800",
    ARCHIVED: "bg-gray-100 text-gray-600",
    ERROR: "bg-red-100 text-red-800",
  };

  const writeModeLabels: Record<WriteMode, string> = {
    INSERT: "Insert new records",
    UPDATE: "Update existing records",
    UPSERT: "Insert or update (UPSERT)",
    REPLACE: "Replace all data",
  };

  return (
    <div className="min-h-screen">
      <AppHeader />
      <main className="container py-8">
        <div className="mb-6">
          <Link href="/pipelines">
            <Button variant="ghost" size="sm">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Pipelines
            </Button>
          </Link>
        </div>

        <div className="flex items-start justify-between mb-6">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <h1 className="text-3xl font-bold">{pipeline.name}</h1>
              <Badge className={statusColors[pipeline.status]}>
                {pipeline.status}
              </Badge>
            </div>
            {pipeline.description && (
              <p className="text-muted-foreground">{pipeline.description}</p>
            )}
          </div>
          <div className="flex gap-2">
            <Button variant="outline" asChild>
              <Link href={`/pipelines/${pipelineId}/edit`}>
                <Edit className="h-4 w-4 mr-2" />
                Edit
              </Link>
            </Button>
          </div>
        </div>

        {/* Execution Controls */}
        <PipelineExecutionControls
          pipelineId={pipelineId}
          pipelineName={pipeline.name}
          initialRuns={pipeline.runs.map((run) => ({
            ...run,
            startedAt: run.startedAt.toISOString(),
            completedAt: run.completedAt?.toISOString() || null,
          }))}
        />

        <div className="grid gap-6">
          {/* Source & Target */}
          <div className="grid md:grid-cols-2 gap-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Database className="h-5 w-5" />
                  Source
                </CardTitle>
                <CardDescription>
                  {pipeline.sourceConnection.name}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Type:</span>
                    <span className="font-medium">{pipeline.sourceConnection.type}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Host:</span>
                    <span className="font-medium">
                      {pipeline.sourceConnection.host}:{pipeline.sourceConnection.port}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Database:</span>
                    <span className="font-medium">{pipeline.sourceConnection.database}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Schema:</span>
                    <span className="font-medium">{pipeline.sourceSchema}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Table:</span>
                    <span className="font-medium">{pipeline.sourceTable}</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Database className="h-5 w-5" />
                  Target
                </CardTitle>
                <CardDescription>
                  {pipeline.targetConnection.name}
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Type:</span>
                    <span className="font-medium">{pipeline.targetConnection.type}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Host:</span>
                    <span className="font-medium">
                      {pipeline.targetConnection.host}:{pipeline.targetConnection.port}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Database:</span>
                    <span className="font-medium">{pipeline.targetConnection.database}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Schema:</span>
                    <span className="font-medium">{pipeline.targetSchema}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Table:</span>
                    <span className="font-medium">{pipeline.targetTable}</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Settings */}
          <Card>
            <CardHeader>
              <CardTitle>Pipeline Settings</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid md:grid-cols-3 gap-4 text-sm">
                <div>
                  <span className="text-muted-foreground">Write Mode:</span>
                  <p className="font-medium">{writeModeLabels[pipeline.writeMode]}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Error Handling:</span>
                  <p className="font-medium">{pipeline.errorHandling}</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Status:</span>
                  <p className="font-medium">{pipeline.status}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Field Mappings */}
          <Card>
            <CardHeader>
              <CardTitle>Field Mappings</CardTitle>
              <CardDescription>
                {pipeline.fieldMappings.length} fields mapped
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {pipeline.fieldMappings.map((mapping) => (
                  <div
                    key={mapping.id}
                    className="flex items-center justify-between p-3 border rounded-lg"
                  >
                    <div className="flex items-center gap-4 flex-1">
                      <div className="flex-1">
                        <span className="text-sm text-muted-foreground">Source</span>
                        <p className="font-medium">{mapping.sourceField}</p>
                      </div>
                      <div className="text-muted-foreground">→</div>
                      <div className="flex-1">
                        <span className="text-sm text-muted-foreground">Target</span>
                        <p className="font-medium">{mapping.targetField}</p>
                      </div>
                    </div>
                    <Badge variant="outline">{mapping.mappingType}</Badge>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Related Tables */}
          {pipeline.relatedTables.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Related Tables</CardTitle>
                <CardDescription>
                  {pipeline.relatedTables.length} additional tables joined
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  {pipeline.relatedTables.map((table) => (
                    <div
                      key={table.id}
                      className="flex items-center justify-between p-3 border rounded-lg"
                    >
                      <div>
                        <p className="font-medium">{table.tableName}</p>
                        <p className="text-sm text-muted-foreground">
                          {table.schemaName} • {table.joinType}
                        </p>
                      </div>
                      <Badge variant={table.isEnabled ? "default" : "secondary"}>
                        {table.isEnabled ? "Enabled" : "Disabled"}
                      </Badge>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </main>
    </div>
  );
}
