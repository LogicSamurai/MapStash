"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CheckCircle2, Loader2, XCircle, Clock } from "lucide-react";
import Link from "next/link";

interface PipelineRun {
  id: string;
  pipelineId: string;
  pipelineName: string;
  status: string;
  startedAt: string;
  completedAt: string | null;
  durationMs: number | null;
  recordsWritten: number | null;
  errorMessage: string | null;
}

export function RecentPipelineRuns() {
  const [runs, setRuns] = useState<PipelineRun[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchRuns = async () => {
      try {
        const response = await fetch("/api/dashboard/stats");
        if (response.ok) {
          const data = await response.json();
          setRuns(data.recentRuns || []);
        }
      } catch (error) {
        console.error("Failed to fetch recent runs:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchRuns();
  }, []);

  const formatDuration = (ms: number | null) => {
    if (!ms) return "Running...";
    if (ms < 1000) return `${ms}ms`;
    if (ms < 60000) return `${(ms / 1000).toFixed(0)}s`;
    return `${(ms / 60000).toFixed(1)}m`;
  };

  const formatTimeAgo = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);

    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    return date.toISOString().split('T')[0];
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "COMPLETED":
        return <CheckCircle2 className="h-5 w-5 text-green-500" />;
      case "RUNNING":
        return <Loader2 className="h-5 w-5 text-blue-500 animate-spin" />;
      case "FAILED":
        return <XCircle className="h-5 w-5 text-red-500" />;
      default:
        return <Clock className="h-5 w-5 text-gray-500" />;
    }
  };

  const getStatusText = (run: PipelineRun) => {
    switch (run.status) {
      case "COMPLETED":
        return `Completed ${formatTimeAgo(run.startedAt)}`;
      case "RUNNING":
        return "Running...";
      case "FAILED":
        return `Failed ${formatTimeAgo(run.startedAt)}${run.errorMessage ? " • " + run.errorMessage : ""}`;
      default:
        return formatTimeAgo(run.startedAt);
    }
  };

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Recent Pipeline Runs</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Recent Pipeline Runs</CardTitle>
      </CardHeader>
      <CardContent>
        {runs.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-8">
            No pipeline runs yet. Run a pipeline to see activity here.
          </p>
        ) : (
          <div className="space-y-3">
            {runs.map((run) => (
              <div
                key={run.id}
                className="flex items-center justify-between py-2 px-3 rounded-lg hover:bg-muted/50 transition-colors"
              >
                <div className="flex items-center gap-3">
                  {getStatusIcon(run.status)}
                  <div>
                    <Link
                      href={`/pipelines/${run.pipelineId}`}
                      className="font-medium text-sm hover:underline"
                    >
                      {run.pipelineName}
                    </Link>
                    <p className="text-xs text-muted-foreground">
                      {getStatusText(run)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {run.status === "COMPLETED" && (
                    <span className="text-xs text-muted-foreground">
                      {run.recordsWritten?.toLocaleString()} records • {formatDuration(run.durationMs)}
                    </span>
                  )}
                  {run.status === "RUNNING" && (
                    <span className="text-xs text-blue-600 font-medium">Running</span>
                  )}
                  {run.status === "FAILED" && (
                    <span className="text-xs text-red-600 font-medium">Failed</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
