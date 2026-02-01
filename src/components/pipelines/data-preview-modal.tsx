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
import { Database, ArrowRight, RefreshCw, Download, CheckCircle2, AlertCircle } from "lucide-react";
import { toast } from "sonner";

interface FieldMapping {
  sourceField: string;
  targetField: string;
  mappingType: string;
}

interface DataPreviewModalProps {
  open: boolean;
  onClose: () => void;
  pipelineId: string;
  pipelineName: string;
}

export function DataPreviewModal({
  open,
  onClose,
  pipelineId,
  pipelineName,
}: DataPreviewModalProps) {
  const [loading, setLoading] = useState(false);
  const [sourcePreview, setSourcePreview] = useState<any[]>([]);
  const [transformedPreview, setTransformedPreview] = useState<any[]>([]);
  const [fieldMappings, setFieldMappings] = useState<FieldMapping[]>([]);
  const [targetCount, setTargetCount] = useState<number>(0);
  const [relatedTablesCount, setRelatedTablesCount] = useState<number>(0);
  const [transformationsCount, setTransformationsCount] = useState<number>(0);

  useEffect(() => {
    if (open) {
      fetchPreview();
    }
  }, [open, pipelineId]);

  const fetchPreview = async () => {
    setLoading(true);
    try {
      const response = await fetch(
        `/api/pipelines/${pipelineId}/preview?limit=10`
      );

      if (response.ok) {
        const data = await response.json();
        setSourcePreview(data.sourcePreview || []);
        setTransformedPreview(data.transformedPreview || []);
        setFieldMappings(data.fieldMappings || []);
        setTargetCount(data.targetTableRecordCount || 0);
        setRelatedTablesCount(data.relatedTablesCount || 0);
        setTransformationsCount(data.transformationRulesCount || 0);
      } else {
        const error = await response.json();
        toast.error(error.error || "Failed to fetch data preview");
      }
    } catch (error) {
      console.error("Failed to fetch data preview:", error);
      toast.error("Failed to fetch data preview");
    } finally {
      setLoading(false);
    }
  };

  const downloadPreview = () => {
    const data = {
      pipelineId,
      pipelineName,
      timestamp: new Date().toISOString(),
      sourcePreview,
      transformedPreview,
      fieldMappings,
      targetTableRecordCount: targetCount,
    };

    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `data-preview-${pipelineId}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    toast.success("Data preview downloaded");
  };

  const renderTable = (data: any[], title: string) => {
    if (data.length === 0) {
      return (
        <div className="text-center py-8 text-muted-foreground">
          No data available
        </div>
      );
    }

    const columns = Object.keys(data[0]);

    return (
      <div className="overflow-auto max-h-[400px]">
        <table className="w-full text-sm">
          <thead className="bg-slate-100 sticky top-0">
            <tr>
              {columns.map((col) => (
                <th
                  key={col}
                  className="px-3 py-2 text-left font-medium border-b"
                >
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.map((row, idx) => (
              <tr key={idx} className="border-b hover:bg-slate-50">
                {columns.map((col) => (
                  <td key={col} className="px-3 py-2">
                    {row[col] === null ? (
                      <span className="text-slate-400 italic">null</span>
                    ) : typeof row[col] === "object" ? (
                      <span className="text-xs">
                        {JSON.stringify(row[col])}
                      </span>
                    ) : (
                      String(row[col])
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-6xl max-h-[85vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Database className="h-5 w-5" />
            Data Transformation Preview
          </DialogTitle>
          <DialogDescription>
            See how your data is being transformed from source to target
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-auto">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <RefreshCw className="h-6 w-6 animate-spin text-muted-foreground" />
              <span className="ml-2 text-muted-foreground">
                Loading data preview...
              </span>
            </div>
          ) : (
            <>
              {/* Summary Cards */}
              <div className="grid grid-cols-4 gap-4 mb-6">
                <div className="bg-slate-50 p-4 rounded-lg border">
                  <div className="text-2xl font-bold">{fieldMappings.length}</div>
                  <div className="text-xs text-muted-foreground">Fields Mapped</div>
                </div>
                <div className="bg-blue-50 p-4 rounded-lg border border-blue-200">
                  <div className="text-2xl font-bold text-blue-700">
                    {relatedTablesCount}
                  </div>
                  <div className="text-xs text-blue-600">
                    Related Tables
                  </div>
                </div>
                <div className="bg-purple-50 p-4 rounded-lg border border-purple-200">
                  <div className="text-2xl font-bold text-purple-700">
                    {transformationsCount}
                  </div>
                  <div className="text-xs text-purple-600">
                    Transformations
                  </div>
                </div>
                <div className="bg-green-50 p-4 rounded-lg border border-green-200">
                  <div className="text-2xl font-bold text-green-700">
                    {targetCount.toLocaleString()}
                  </div>
                  <div className="text-xs text-green-600">
                    Records in Target
                  </div>
                </div>
              </div>

              {/* Field Mappings Summary */}
              {fieldMappings.length > 0 && (
                <div className="mb-6 p-4 bg-slate-50 rounded-lg border">
                  <div className="text-sm font-medium mb-3">
                    Field Mappings ({fieldMappings.length})
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                    {fieldMappings.map((mapping, idx) => (
                      <div
                        key={idx}
                        className="flex items-center gap-2 text-xs bg-white p-2 rounded border"
                      >
                        <span className="font-medium text-blue-700 truncate">
                          {mapping.sourceField}
                        </span>
                        <ArrowRight className="h-3 w-3 text-slate-400 flex-shrink-0" />
                        <span className="font-medium text-green-700 truncate">
                          {mapping.targetField}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Data Comparison */}
              <Tabs defaultValue="source" className="w-full">
                <TabsList className="grid w-full grid-cols-3">
                  <TabsTrigger value="source">Source Data</TabsTrigger>
                  <TabsTrigger value="transformed">
                    Transformed Data
                  </TabsTrigger>
                  <TabsTrigger value="compare">Side by Side</TabsTrigger>
                </TabsList>

                <TabsContent value="source" className="mt-4">
                  <div className="border rounded-lg overflow-hidden">
                    <div className="bg-blue-50 px-4 py-2 border-b flex items-center gap-2">
                      <Database className="h-4 w-4 text-blue-600" />
                      <span className="text-sm font-medium">
                        Source Data Preview (first {sourcePreview.length}{" "}
                        rows)
                      </span>
                    </div>
                    <div className="p-4">{renderTable(sourcePreview, "Source")}</div>
                  </div>
                </TabsContent>

                <TabsContent value="transformed" className="mt-4">
                  <div className="border rounded-lg overflow-hidden">
                    <div className="bg-green-50 px-4 py-2 border-b flex items-center gap-2">
                      <CheckCircle2 className="h-4 w-4 text-green-600" />
                      <span className="text-sm font-medium">
                        Transformed Data Preview (first{" "}
                        {transformedPreview.length} rows)
                      </span>
                    </div>
                    <div className="p-4">
                      {renderTable(transformedPreview, "Transformed")}
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="compare" className="mt-4">
                  <div className="space-y-4">
                    {sourcePreview.map((sourceRow, idx) => (
                      <div
                        key={idx}
                        className="border rounded-lg overflow-hidden"
                      >
                        <div className="bg-slate-100 px-4 py-2 border-b">
                          <span className="text-sm font-medium">
                            Record #{idx + 1}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 divide-x">
                          <div className="p-4">
                            <div className="text-xs text-muted-foreground mb-2">
                              SOURCE
                            </div>
                            <pre className="text-xs bg-slate-50 p-3 rounded overflow-auto max-h-60">
                              {JSON.stringify(sourceRow, null, 2)}
                            </pre>
                          </div>
                          <div className="p-4">
                            <div className="text-xs text-muted-foreground mb-2">
                              TRANSFORMED
                            </div>
                            <pre className="text-xs bg-green-50 p-3 rounded overflow-auto max-h-60">
                              {JSON.stringify(transformedPreview[idx] || {}, null, 2)}
                            </pre>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </TabsContent>
              </Tabs>

              {/* Info Notice */}
              <div className="mt-6 p-4 bg-blue-50 border border-blue-200 rounded-lg flex items-start gap-3">
                <AlertCircle className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
                <div className="text-sm text-blue-800">
                  <p className="font-medium mb-1">Data Verification</p>
                  <p className="text-blue-700">
                    This preview shows the first 10 records from the source
                    database and how they will be transformed. The target table
                    currently has{" "}
                    <span className="font-bold">{targetCount.toLocaleString()}</span>{" "}
                    records. In production mode, this would reflect actual data
                    inserted by the pipeline.
                  </p>
                </div>
              </div>
            </>
          )}
        </div>

        <div className="flex justify-between pt-4 border-t">
          <Button
            variant="outline"
            onClick={fetchPreview}
            disabled={loading}
          >
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
          <div className="flex gap-2">
            <Button variant="outline" onClick={downloadPreview}>
              <Download className="h-4 w-4 mr-2" />
              Download JSON
            </Button>
            <Button variant="default" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
