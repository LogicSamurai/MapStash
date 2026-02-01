"use client";

import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Table,
  ArrowRight,
  Play,
  Pause,
  RotateCcw,
  Download,
  Filter,
  CheckCircle,
  XCircle,
  Clock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface DataRow {
  [key: string]: any;
}

interface RealTimeDataPreviewProps {
  pipelineId: string;
  sourceData?: DataRow[];
  transformedData?: DataRow[];
  isRunning?: boolean;
  recordsProcessed?: number;
  recordsFailed?: number;
  onRefresh?: () => void;
}

export function RealTimeDataPreview({
  pipelineId,
  sourceData = [],
  transformedData = [],
  isRunning = false,
  recordsProcessed = 0,
  recordsFailed = 0,
  onRefresh,
}: RealTimeDataPreviewProps) {
  const [isPlaying, setIsPlaying] = useState(true);
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [filterText, setFilterText] = useState("");
  const [selectedTab, setSelectedTab] = useState("source");
  const [sortColumn, setSortColumn] = useState<string | null>(null);
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");
  const [liveData, setLiveData] = useState<DataRow[]>(transformedData);
  const [highlightedRows, setHighlightedRows] = useState<Set<number>>(new Set());

  // Simulate real-time data updates
  useEffect(() => {
    if (!autoRefresh || !isRunning) return;

    const interval = setInterval(() => {
      // Simulate new record coming in
      const newRecord: DataRow = {
        id: recordsProcessed + 1,
        timestamp: new Date().toISOString(),
        status: Math.random() > 0.9 ? "failed" : "success",
        ...transformedData[0],
      };

      setLiveData((prev) => {
        const updated = [newRecord, ...prev].slice(0, 100); // Keep last 100
        setHighlightedRows((prev) => new Set([...prev, 0]));
        setTimeout(() => {
          setHighlightedRows((prev) => {
            const next = new Set(prev);
            next.delete(0);
            return next;
          });
        }, 2000);
        return updated;
      });
    }, 2000);

    return () => clearInterval(interval);
  }, [autoRefresh, isRunning, recordsProcessed, transformedData]);

  // Sort data
  const sortedData = useCallback(() => {
    if (!sortColumn) return liveData;

    return [...liveData].sort((a, b) => {
      const aVal = a[sortColumn];
      const bVal = b[sortColumn];

      if (aVal === bVal) return 0;

      const comparison = aVal > bVal ? 1 : -1;
      return sortDirection === "asc" ? comparison : -comparison;
    });
  }, [liveData, sortColumn, sortDirection])();

  // Filter data
  const filteredData = sortedData.filter((row) => {
    if (!filterText) return true;
    return Object.values(row).some((val) =>
      String(val).toLowerCase().includes(filterText.toLowerCase())
    );
  });

  // Get columns from data
  const columns = liveData.length > 0 ? Object.keys(liveData[0]) : [];

  // Handle sort
  const handleSort = (column: string) => {
    if (sortColumn === column) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc");
    } else {
      setSortColumn(column);
      setSortDirection("asc");
    }
  };

  // Export data
  const handleExport = () => {
    const dataStr = JSON.stringify(filteredData, null, 2);
    const dataBlob = new Blob([dataStr], { type: "application/json" });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `pipeline-${pipelineId}-preview.json`;
    link.click();
  };

  return (
    <div className="w-full h-full bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-950 dark:to-slate-900">
      {/* Header */}
      <div className="bg-white dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700">
        <div className="container mx-auto px-6 py-4">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                Real-Time Data Preview
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Watch your data flow through the pipeline
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-2 px-4 py-2 bg-blue-50 dark:bg-blue-950/30 rounded-lg">
                <CheckCircle className="h-4 w-4 text-green-600" />
                <span className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  {recordsProcessed} processed
                </span>
                {recordsFailed > 0 && (
                  <>
                    <span className="text-slate-400">|</span>
                    <XCircle className="h-4 w-4 text-red-600" />
                    <span className="text-sm font-medium text-red-600">
                      {recordsFailed} failed
                    </span>
                  </>
                )}
              </div>
              <Button variant="outline" size="icon" onClick={onRefresh}>
                <RotateCcw className="h-4 w-4" />
              </Button>
              <Button variant="outline" size="icon" onClick={handleExport}>
                <Download className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Controls */}
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2">
              <Button
                variant={autoRefresh ? "default" : "outline"}
                size="sm"
                onClick={() => setAutoRefresh(!autoRefresh)}
              >
                {autoRefresh ? (
                  <Pause className="h-4 w-4 mr-2" />
                ) : (
                  <Play className="h-4 w-4 mr-2" />
                )}
                {autoRefresh ? "Live" : "Start Live"}
              </Button>
              {isRunning && autoRefresh && (
                <motion.div
                  className="h-2 w-2 bg-green-500 rounded-full"
                  animate={{ scale: [1, 1.2, 1], opacity: [1, 0.5, 1] }}
                  transition={{ duration: 1.5, repeat: Infinity }}
                />
              )}
            </div>

            <div className="flex-1">
              <div className="relative">
                <Filter className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <Input
                  placeholder="Filter records..."
                  value={filterText}
                  onChange={(e) => setFilterText(e.target.value)}
                  className="pl-10"
                />
              </div>
            </div>

            <Select
              value={String(liveData.length)}
              onValueChange={(val) => console.log("Show", val, "rows")}
            >
              <SelectTrigger className="w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="10">10 rows</SelectItem>
                <SelectItem value="50">50 rows</SelectItem>
                <SelectItem value="100">100 rows</SelectItem>
                <SelectItem value="all">All rows</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="container mx-auto px-6 py-6">
        <Tabs value={selectedTab} onValueChange={setSelectedTab}>
          <TabsList className="mb-4">
            <TabsTrigger value="source" className="flex items-center gap-2">
              <Table className="h-4 w-4" />
              Source Data
              <Badge variant="secondary">{sourceData.length}</Badge>
            </TabsTrigger>
            <TabsTrigger value="transformed" className="flex items-center gap-2">
              <ArrowRight className="h-4 w-4" />
              Transformed
              <Badge variant="secondary">{filteredData.length}</Badge>
            </TabsTrigger>
            <TabsTrigger value="errors" className="flex items-center gap-2">
              <XCircle className="h-4 w-4" />
              Errors
              {recordsFailed > 0 && (
                <Badge variant="destructive">{recordsFailed}</Badge>
              )}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="source">
            <DataTable
              data={sourceData}
              columns={columns}
              onSort={handleSort}
              sortColumn={sortColumn}
              sortDirection={sortDirection}
            />
          </TabsContent>

          <TabsContent value="transformed">
            <DataTable
              data={filteredData}
              columns={columns}
              onSort={handleSort}
              sortColumn={sortColumn}
              sortDirection={sortDirection}
              highlightedRows={highlightedRows}
            />
          </TabsContent>

          <TabsContent value="errors">
            <Card className="p-8 text-center">
              <XCircle className="h-12 w-12 text-red-500 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-2">
                {recordsFailed > 0
                  ? `${recordsFailed} records failed to process`
                  : "No errors yet"}
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                {recordsFailed > 0
                  ? "Check the error details below for more information"
                  : "All records are processing successfully"}
              </p>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

interface DataTableProps {
  data: DataRow[];
  columns: string[];
  onSort: (column: string) => void;
  sortColumn: string | null;
  sortDirection: "asc" | "desc";
  highlightedRows?: Set<number>;
}

function DataTable({
  data,
  columns,
  onSort,
  sortColumn,
  sortDirection,
  highlightedRows = new Set(),
}: DataTableProps) {
  if (data.length === 0) {
    return (
      <Card className="p-12 text-center">
        <Table className="h-12 w-12 text-slate-400 mx-auto mb-4" />
        <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-2">
          No data available
        </h3>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Start the pipeline to see data flowing through
        </p>
      </Card>
    );
  }

  return (
    <Card className="overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-slate-50 dark:bg-slate-800">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider">
                #
              </th>
              {columns.map((column) => (
                <th
                  key={column}
                  className="px-4 py-3 text-left text-xs font-semibold text-slate-600 dark:text-slate-400 uppercase tracking-wider cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                  onClick={() => onSort(column)}
                >
                  <div className="flex items-center gap-2">
                    {column}
                    {sortColumn === column && (
                      <motion.span
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                      >
                        {sortDirection === "asc" ? "↑" : "↓"}
                      </motion.span>
                    )}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="bg-white dark:bg-slate-900 divide-y divide-slate-200 dark:divide-slate-700">
            <AnimatePresence>
              {data.map((row, idx) => (
                <motion.tr
                  key={idx}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: 20 }}
                  className={highlightedRows.has(idx) ? "bg-blue-50 dark:bg-blue-950/30" : ""}
                  transition={{ delay: idx * 0.02 }}
                >
                  <td className="px-4 py-3 text-sm text-slate-600 dark:text-slate-400 font-mono">
                    {idx + 1}
                  </td>
                  {columns.map((column) => (
                    <td
                      key={column}
                      className="px-4 py-3 text-sm text-slate-900 dark:text-slate-100"
                    >
                      {formatCellValue(row[column])}
                    </td>
                  ))}
                </motion.tr>
              ))}
            </AnimatePresence>
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function formatCellValue(value: any): string {
  if (value === null) return "—";
  if (value === undefined) return "—";
  if (typeof value === "boolean") return value ? "✓" : "✗";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}
