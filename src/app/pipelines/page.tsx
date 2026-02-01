"use client";

import { useState, useEffect } from "react";
import { AppHeader } from "@/components/layout/app-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Plus, Play, Trash2, Edit, ArrowRight, Loader2 } from "lucide-react";
import { DbType, PipelineStatus } from "@prisma/client";
import Link from "next/link";
import { toast } from "sonner";

interface Pipeline {
  id: string;
  name: string;
  description: string | null;
  status: PipelineStatus;
  sourceConnection: {
    id: string;
    name: string;
    type: DbType;
  };
  targetConnection: {
    id: string;
    name: string;
    type: DbType;
  };
  sourceSchema: string;
  sourceTable: string;
  targetSchema: string;
  targetTable: string;
  lastRunAt: Date | null;
  nextRunAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  _count: {
    runs: number;
  };
}

const getDbIcon = (type: DbType) => {
  switch (type) {
    case "MYSQL":
      return "🐬";
    case "POSTGRESQL":
      return "🐘";
    case "MSSQL":
      return "🔷";
    default:
      return "💾";
  }
};

const getStatusBadge = (status: PipelineStatus) => {
  switch (status) {
    case "ACTIVE":
      return <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">Active</span>;
    case "DRAFT":
      return <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-800">Draft</span>;
    case "PAUSED":
      return <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">Paused</span>;
    case "ERROR":
      return <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800">Error</span>;
    case "ARCHIVED":
      return <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-600">Archived</span>;
  }
};

function formatDateTime(dateString: Date | null): string {
  if (!dateString) return "Never";
  const date = new Date(dateString);
  // Use ISO format for consistency between server and client
  const datePart = date.toISOString().split('T')[0];
  const timePart = date.toTimeString().split(' ')[0].substring(0, 8);
  return `${datePart} ${timePart}`;
}

export default function PipelinesPage() {
  const [pipelines, setPipelines] = useState<Pipeline[]>([]);
  const [loading, setLoading] = useState(true);
  const [runningPipeline, setRunningPipeline] = useState<string | null>(null);

  const fetchPipelines = async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/pipelines");
      if (response.ok) {
        const data = await response.json();
        setPipelines(data);
      }
    } catch (error) {
      console.error("Failed to fetch pipelines:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPipelines();
  }, []);

  const deletePipeline = async (pipelineId: string) => {
    if (!confirm("Are you sure you want to delete this pipeline?")) return;

    try {
      const response = await fetch(`/api/pipelines/${pipelineId}`, {
        method: "DELETE",
      });
      if (response.ok) {
        fetchPipelines();
      }
    } catch (error) {
      console.error("Failed to delete pipeline:", error);
    }
  };

  const runPipeline = async (pipelineId: string, pipelineName: string) => {
    setRunningPipeline(pipelineId);
    try {
      const response = await fetch(`/api/pipelines/${pipelineId}/run`, {
        method: "POST",
      });

      if (response.ok) {
        const data = await response.json();
        toast.success(`Pipeline "${pipelineName}" executed successfully!`, {
          description: `${data.run.recordsWritten} records processed`,
        });
        fetchPipelines(); // Refresh to show updated last run time
      } else {
        const error = await response.json();
        toast.error(error.error || "Failed to run pipeline");
      }
    } catch (error) {
      console.error("Failed to run pipeline:", error);
      toast.error("Failed to run pipeline");
    } finally {
      setRunningPipeline(null);
    }
  };

  return (
    <div className="min-h-screen">
      <AppHeader />
      <main className="container py-8">
        <div className="space-y-8">
          {/* Header */}
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold tracking-tight">Data Pipelines</h1>
              <p className="text-muted-foreground mt-1">
                Create and manage your data synchronization pipelines
              </p>
            </div>
            <Link href="/pipelines/new">
              <Button className="gap-2">
                <Plus className="h-4 w-4" />
                Create Pipeline
              </Button>
            </Link>
          </div>

          {/* Loading State */}
          {loading ? (
            <Card>
              <CardContent className="flex items-center justify-center py-16">
                <div className="text-center">
                  <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-primary border-r-transparent mb-4"></div>
                  <p className="text-sm text-muted-foreground">Loading pipelines...</p>
                </div>
              </CardContent>
            </Card>
          ) : pipelines.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-16">
                <div className="text-6xl mb-4">🔄</div>
                <h3 className="text-lg font-semibold mb-2">No pipelines yet</h3>
                <p className="text-sm text-muted-foreground mb-4">
                  Create your first data pipeline to start syncing data
                </p>
                <Link href="/pipelines/new">
                  <Button>
                    <Plus className="h-4 w-4 mr-2" />
                    Create Pipeline
                  </Button>
                </Link>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4">
              {pipelines.map((pipeline) => (
                <Card key={pipeline.id} className="hover:shadow-md transition-shadow">
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
                          <CardTitle className="text-xl">{pipeline.name}</CardTitle>
                          {getStatusBadge(pipeline.status)}
                        </div>
                        {pipeline.description && (
                          <CardDescription className="mb-3">
                            {pipeline.description}
                          </CardDescription>
                        )}
                        <div className="flex items-center gap-4 text-sm">
                          <div className="flex items-center gap-2">
                            <span className="text-xl">{getDbIcon(pipeline.sourceConnection.type)}</span>
                            <span className="font-medium">{pipeline.sourceConnection.name}</span>
                            <span className="text-muted-foreground">
                              {pipeline.sourceSchema}.{pipeline.sourceTable}
                            </span>
                          </div>
                          <ArrowRight className="h-4 w-4 text-muted-foreground" />
                          <div className="flex items-center gap-2">
                            <span className="text-xl">{getDbIcon(pipeline.targetConnection.type)}</span>
                            <span className="font-medium">{pipeline.targetConnection.name}</span>
                            <span className="text-muted-foreground">
                              {pipeline.targetSchema}.{pipeline.targetTable}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center justify-between">
                      <div className="text-sm text-muted-foreground">
                        {pipeline._count.runs > 0 ? (
                          <>
                            <span className="font-medium text-foreground">{pipeline._count.runs} runs</span>
                            <span className="mx-2">•</span>
                            Last run: <span className="font-medium text-foreground">{formatDateTime(pipeline.lastRunAt)}</span>
                          </>
                        ) : (
                          <span>Never run</span>
                        )}
                      </div>
                      <div className="flex gap-2">
                        <Link href={`/pipelines/${pipeline.id}`}>
                          <Button variant="outline" size="sm">
                            <Edit className="h-4 w-4 mr-1" />
                            View
                          </Button>
                        </Link>
                        <Button
                          variant="default"
                          size="sm"
                          onClick={() => runPipeline(pipeline.id, pipeline.name)}
                          disabled={runningPipeline === pipeline.id}
                        >
                          {runningPipeline === pipeline.id ? (
                            <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                          ) : (
                            <Play className="h-4 w-4 mr-1" />
                          )}
                          {runningPipeline === pipeline.id ? "Running..." : "Run"}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-red-600 hover:text-red-700"
                          onClick={() => deletePipeline(pipeline.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
