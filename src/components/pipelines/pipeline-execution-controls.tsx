"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Play, RefreshCw, Eye, Database } from "lucide-react";
import { toast } from "sonner";
import { FailedRecordsModal } from "./failed-records-modal";
import { DataPreviewModal } from "./data-preview-modal";

interface PipelineRun {
  id: string;
  status: string;
  startedAt: string;
  completedAt: string | null;
  recordsRead: number;
  recordsWritten: number;
  recordsFailed: number;
  durationMs: number | null;
  errorMessage: string | null;
}

interface PipelineExecutionControlsProps {
  pipelineId: string;
  pipelineName?: string;
  initialRuns: PipelineRun[];
}

export function PipelineExecutionControls({
  pipelineId,
  pipelineName = "Pipeline",
  initialRuns,
}: PipelineExecutionControlsProps) {
  const [runs, setRuns] = useState<PipelineRun[]>(initialRuns);
  const [loading, setLoading] = useState(false);

  // Modal states
  const [failedRecordsModalOpen, setFailedRecordsModalOpen] = useState(false);
  const [selectedRunId, setSelectedRunId] = useState<string | null>(null);
  const [selectedRunFailedCount, setSelectedRunFailedCount] = useState(0);
  const [dataPreviewModalOpen, setDataPreviewModalOpen] = useState(false);

  const runPipeline = async () => {
    setLoading(true);
    try {
      const response = await fetch(`/api/pipelines/${pipelineId}/run`, {
        method: "POST",
      });

      if (response.ok) {
        const data = await response.json();
        toast.success(data.message || "Pipeline started successfully");

        // Refresh runs
        const runsResponse = await fetch(`/api/pipelines/${pipelineId}/runs`);
        if (runsResponse.ok) {
          const runsData = await runsResponse.json();
          setRuns(runsData.runs);
        }
      } else {
        const error = await response.json();
        toast.error(error.error || "Failed to run pipeline");
      }
    } catch (error) {
      console.error("Failed to run pipeline:", error);
      toast.error("Failed to run pipeline");
    } finally {
      setLoading(false);
    }
  };

  const refreshRuns = async () => {
    try {
      const response = await fetch(`/api/pipelines/${pipelineId}/runs`);
      if (response.ok) {
        const data = await response.json();
        setRuns(data.runs);
        toast.success("Run history updated");
      }
    } catch (error) {
      console.error("Failed to refresh runs:", error);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "COMPLETED":
        return "bg-green-100 text-green-800";
      case "FAILED":
        return "bg-red-100 text-red-800";
      case "RUNNING":
        return "bg-blue-100 text-blue-800";
      case "PENDING":
        return "bg-gray-100 text-gray-800";
      default:
        return "bg-gray-100 text-gray-600";
    }
  };

  const formatDate = (dateString: string | null) => {
    if (!dateString) return "N/A";
    const date = new Date(dateString);
    // Use UTC for consistent formatting across server and client
    const year = date.getUTCFullYear();
    const month = String(date.getUTCMonth() + 1).padStart(2, '0');
    const day = String(date.getUTCDate()).padStart(2, '0');
    const hours = String(date.getUTCHours()).padStart(2, '0');
    const minutes = String(date.getUTCMinutes()).padStart(2, '0');
    const seconds = String(date.getUTCSeconds()).padStart(2, '0');
    return `${year}-${month}-${day} ${hours}:${minutes}:${seconds} UTC`;
  };

  const formatDuration = (ms: number | null) => {
    if (!ms) return "Running...";
    if (ms < 1000) return `${ms}ms`;
    if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
    return `${(ms / 60000).toFixed(1)}m`;
  };

  const openFailedRecordsModal = (runId: string, failedCount: number) => {
    setSelectedRunId(runId);
    setSelectedRunFailedCount(failedCount);
    setFailedRecordsModalOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Action Buttons */}
      <div className="flex gap-2">
        <Button onClick={runPipeline} disabled={loading}>
          <Play className="h-4 w-4 mr-2" />
          {loading ? "Starting..." : "Run Now"}
        </Button>
        <Button variant="outline" onClick={refreshRuns}>
          <RefreshCw className="h-4 w-4 mr-2" />
          Refresh
        </Button>
        <Button variant="outline" onClick={() => setDataPreviewModalOpen(true)}>
          <Database className="h-4 w-4 mr-2" />
          Verify Data
        </Button>
      </div>

      {/* Recent Runs */}
      <Card>
        <CardHeader>
          <CardTitle>Execution History</CardTitle>
          <CardDescription>{runs.length} runs recorded</CardDescription>
        </CardHeader>
        <CardContent>
          {runs.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">
              No runs yet. Click "Run Now" to start the pipeline.
            </p>
          ) : (
            <div className="space-y-3">
              {runs.map((run) => (
                <div
                  key={run.id}
                  className="flex items-start justify-between p-4 border rounded-lg hover:bg-muted/50 transition-colors"
                >
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <Badge className={getStatusColor(run.status)}>
                        {run.status}
                      </Badge>
                      <span className="text-sm text-muted-foreground">
                        {formatDate(run.startedAt)}
                      </span>
                    </div>
                    <div className="flex gap-4 text-sm">
                      <span>
                        <span className="text-muted-foreground">Read:</span>{" "}
                        <span className="font-medium">{run.recordsRead.toLocaleString()}</span>
                      </span>
                      <span>
                        <span className="text-muted-foreground">Written:</span>{" "}
                        <span className="font-medium">{run.recordsWritten.toLocaleString()}</span>
                      </span>
                      {run.recordsFailed > 0 && (
                        <span className="text-red-600">
                          <span className="text-muted-foreground">Failed:</span>{" "}
                          <span className="font-medium">{run.recordsFailed.toLocaleString()}</span>
                        </span>
                      )}
                      <span>
                        <span className="text-muted-foreground">Duration:</span>{" "}
                        <span className="font-medium">{formatDuration(run.durationMs)}</span>
                      </span>
                    </div>
                    {run.errorMessage && (
                      <p className="text-sm text-red-600 mt-1">{run.errorMessage}</p>
                    )}
                  </div>
                  <div className="flex gap-2">
                    {run.recordsFailed > 0 && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openFailedRecordsModal(run.id, run.recordsFailed)}
                      >
                        <Eye className="h-4 w-4 mr-2" />
                        View Failures
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Failed Records Modal */}
      {selectedRunId && (
        <FailedRecordsModal
          open={failedRecordsModalOpen}
          onClose={() => setFailedRecordsModalOpen(false)}
          pipelineId={pipelineId}
          runId={selectedRunId}
          recordsFailed={selectedRunFailedCount}
        />
      )}

      {/* Data Preview Modal */}
      <DataPreviewModal
        open={dataPreviewModalOpen}
        onClose={() => setDataPreviewModalOpen(false)}
        pipelineId={pipelineId}
        pipelineName={pipelineName}
      />
    </div>
  );
}
