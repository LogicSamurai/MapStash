"use client";

import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AlertCircle, Download, RefreshCw, Info } from "lucide-react";
import { toast } from "sonner";

interface FailedRecord {
  record?: any;
  error?: string;
  reason?: string;
  field?: string;
}

interface FailedRecordsModalProps {
  open: boolean;
  onClose: () => void;
  pipelineId: string;
  runId: string;
  recordsFailed: number;
}

export function FailedRecordsModal({
  open,
  onClose,
  pipelineId,
  runId,
  recordsFailed,
}: FailedRecordsModalProps) {
  const [loading, setLoading] = useState(false);
  const [failedRecords, setFailedRecords] = useState<FailedRecord[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSimulated, setIsSimulated] = useState(false);

  useEffect(() => {
    if (open && recordsFailed > 0) {
      fetchFailedRecords();
    }
  }, [open, runId]);

  const fetchFailedRecords = async () => {
    setLoading(true);
    try {
      const response = await fetch(
        `/api/pipelines/${pipelineId}/runs/${runId}/failed-records`
      );

      if (response.ok) {
        const data = await response.json();
        setFailedRecords(data.failedRecords || []);
        setErrorMessage(data.errorMessage || null);
        setIsSimulated(data.isSimulated || false);
      } else {
        const error = await response.json();
        toast.error(error.error || "Failed to fetch failed records");
      }
    } catch (error) {
      console.error("Failed to fetch failed records:", error);
      toast.error("Failed to fetch failed records");
    } finally {
      setLoading(false);
    }
  };

  const downloadFailedRecords = () => {
    const data = {
      runId,
      pipelineId,
      totalFailed: recordsFailed,
      errorMessage,
      failedRecords,
      isSimulated,
    };

    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `failed-records-${runId}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    toast.success("Failed records downloaded");
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[80vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <AlertCircle className="h-5 w-5 text-red-500" />
            Failed Records Details
          </DialogTitle>
          <DialogDescription>
            {recordsFailed} record{recordsFailed !== 1 ? "s" : ""} failed during
            this run
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-auto">
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <RefreshCw className="h-6 w-6 animate-spin text-muted-foreground" />
              <span className="ml-2 text-muted-foreground">Loading...</span>
            </div>
          ) : failedRecords.length === 0 ? (
            <div className="text-center py-8">
              <AlertCircle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <p className="text-muted-foreground">
                No detailed failure information is available for this run.
              </p>
              {errorMessage && (
                <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg">
                  <p className="text-sm font-medium text-red-800">Error:</p>
                  <p className="text-sm text-red-700 mt-1">{errorMessage}</p>
                </div>
              )}
              <div className="mt-4 p-4 bg-blue-50 border border-blue-200 rounded-lg flex items-start gap-3 text-left">
                <Info className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
                <div className="text-sm text-blue-800">
                  <p className="font-medium mb-1">Pipeline Execution Mode</p>
                  <p className="text-blue-700">
                    This is currently running in <strong>simulation mode</strong>.
                    In production with Logstash integration, detailed error information
                    for each failed record would be captured automatically.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <>
              {isSimulated && (
                <div className="mb-4 p-3 bg-amber-50 border border-amber-200 rounded-lg flex items-start gap-3">
                  <Info className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5" />
                  <div className="text-sm text-amber-800">
                    <p className="font-medium">Simulated Failure Data</p>
                    <p className="text-amber-700">
                      The failures shown below are simulated examples for demonstration
                      purposes. In production, actual failure details from Logstash
                      would be displayed here.
                    </p>
                  </div>
                </div>
              )}
              <Tabs defaultValue="list" className="w-full">
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="list">List View</TabsTrigger>
                  <TabsTrigger value="json">JSON View</TabsTrigger>
                </TabsList>

                <TabsContent value="list" className="mt-4">
                  <div className="space-y-3">
                    {failedRecords.map((record, idx) => (
                      <div
                        key={idx}
                        className="border rounded-lg p-4 bg-red-50 border-red-200"
                      >
                        <div className="flex items-start justify-between mb-2">
                          <Badge variant="destructive">Record #{idx + 1}</Badge>
                          {record.reason && (
                            <Badge variant="outline">{record.reason}</Badge>
                          )}
                        </div>

                        {record.field && (
                          <p className="text-sm text-muted-foreground mb-2">
                            Field: <span className="font-medium">{record.field}</span>
                          </p>
                        )}

                        {record.error && (
                          <p className="text-sm text-red-700 mb-2">{record.error}</p>
                        )}

                        {record.record && (
                          <details className="mt-2">
                            <summary className="text-sm cursor-pointer text-muted-foreground hover:text-foreground">
                              View Record Data
                            </summary>
                            <pre className="mt-2 text-xs bg-white p-3 rounded border overflow-auto max-h-40">
                              {JSON.stringify(record.record, null, 2)}
                            </pre>
                          </details>
                        )}
                      </div>
                    ))}
                  </div>
                </TabsContent>

                <TabsContent value="json" className="mt-4">
                  <pre className="bg-slate-950 text-slate-50 p-4 rounded-lg text-xs overflow-auto max-h-[60vh]">
                    {JSON.stringify(failedRecords, null, 2)}
                  </pre>
                </TabsContent>
              </Tabs>
            </>
          )}
        </div>

        <div className="flex justify-between pt-4 border-t">
          <Button
            variant="outline"
            onClick={fetchFailedRecords}
            disabled={loading}
          >
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
          <div className="flex gap-2">
            {failedRecords.length > 0 && (
              <Button variant="outline" onClick={downloadFailedRecords}>
                <Download className="h-4 w-4 mr-2" />
                Download JSON
              </Button>
            )}
            <Button variant="default" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
