"use client";

import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import {
  Activity,
  Database,
  Clock,
  Zap,
  AlertTriangle,
  TrendingUp,
  TrendingDown,
  Server,
  HardDrive,
  Microchip,
  Cpu,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface MetricCard {
  title: string;
  value: string | number;
  unit?: string;
  trend?: "up" | "down" | "neutral";
  trendValue?: string;
  icon: React.ReactNode;
  color: "blue" | "green" | "amber" | "red";
}

interface SystemMetrics {
  cpu: number;
  memory: number;
  disk: number;
  network: { in: number; out: number };
}

interface PipelineMetrics {
  total: number;
  running: number;
  completed: number;
  failed: number;
  avgDuration: number;
  totalRecords: number;
}

interface PerformanceDashboardProps {
  timeRange?: "1h" | "24h" | "7d" | "30d";
  refreshInterval?: number;
}

export function PerformanceDashboard({
  timeRange = "24h",
  refreshInterval = 5000,
}: PerformanceDashboardProps) {
  const [systemMetrics, setSystemMetrics] = useState<SystemMetrics>({
    cpu: 45,
    memory: 62,
    disk: 58,
    network: { in: 125, out: 89 },
  });

  const [pipelineMetrics, setPipelineMetrics] = useState<PipelineMetrics>({
    total: 156,
    running: 3,
    completed: 148,
    failed: 5,
    avgDuration: 245000,
    totalRecords: 2450000,
  });

  const [selectedTimeRange, setSelectedTimeRange] = useState(timeRange);
  const [isLive, setIsLive] = useState(true);

  // Simulate real-time updates
  useEffect(() => {
    if (!isLive) return;

    const interval = setInterval(() => {
      setSystemMetrics((prev) => ({
        cpu: Math.max(10, Math.min(95, prev.cpu + (Math.random() - 0.5) * 20)),
        memory: Math.max(20, Math.min(95, prev.memory + (Math.random() - 0.5) * 10)),
        disk: Math.max(30, Math.min(90, prev.disk + (Math.random() - 0.5) * 5)),
        network: {
          in: Math.max(0, prev.network.in + (Math.random() - 0.5) * 50),
          out: Math.max(0, prev.network.out + (Math.random() - 0.5) * 30),
        },
      }));
    }, refreshInterval);

    return () => clearInterval(interval);
  }, [isLive, refreshInterval]);

  const formatBytes = (bytes: number) => {
    if (bytes < 1024) return `${bytes.toFixed(1)} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const formatDuration = (ms: number) => {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const hours = Math.floor(minutes / 60);

    if (hours > 0) return `${hours}h ${minutes % 60}m`;
    if (minutes > 0) return `${minutes}m ${seconds % 60}s`;
    return `${seconds}s`;
  };

  const metricCards: MetricCard[] = [
    {
      title: "Active Pipelines",
      value: pipelineMetrics.running,
      icon: <Activity className="h-5 w-5" />,
      color: "blue",
      trend: "neutral",
    },
    {
      title: "Success Rate",
      value: ((pipelineMetrics.completed / pipelineMetrics.total) * 100).toFixed(1),
      unit: "%",
      icon: <TrendingUp className="h-5 w-5" />,
      color: "green",
      trend: "up",
      trendValue: "+2.5%",
    },
    {
      title: "Avg Duration",
      value: formatDuration(pipelineMetrics.avgDuration),
      icon: <Clock className="h-5 w-5" />,
      color: "amber",
      trend: "down",
      trendValue: "-12%",
    },
    {
      title: "Records Processed",
      value: pipelineMetrics.totalRecords.toLocaleString(),
      icon: <Database className="h-5 w-5" />,
      color: "blue",
      trend: "up",
      trendValue: "+156K",
    },
    {
      title: "CPU Usage",
      value: systemMetrics.cpu.toFixed(0),
      unit: "%",
      icon: <Cpu className="h-5 w-5" />,
      color: systemMetrics.cpu > 80 ? "red" : systemMetrics.cpu > 60 ? "amber" : "green",
    },
    {
      title: "Memory Usage",
      value: systemMetrics.memory.toFixed(0),
      unit: "%",
      icon: <Microchip className="h-5 w-5" />,
      color: systemMetrics.memory > 80 ? "red" : systemMetrics.memory > 60 ? "amber" : "green",
    },
  ];

  const colorClasses = {
    blue: {
      bg: "bg-blue-50 dark:bg-blue-950/30",
      text: "text-blue-600 dark:text-blue-400",
      border: "border-blue-200 dark:border-blue-800",
    },
    green: {
      bg: "bg-green-50 dark:bg-green-950/30",
      text: "text-green-600 dark:text-green-400",
      border: "border-green-200 dark:border-green-800",
    },
    amber: {
      bg: "bg-amber-50 dark:bg-amber-950/30",
      text: "text-amber-600 dark:text-amber-400",
      border: "border-amber-200 dark:border-amber-800",
    },
    red: {
      bg: "bg-red-50 dark:bg-red-950/30",
      text: "text-red-600 dark:text-red-400",
      border: "border-red-200 dark:border-red-800",
    },
  };

  return (
    <div className="w-full h-full bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-950 dark:to-slate-900 p-6">
      {/* Header */}
      <div className="mb-8">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-3xl font-bold text-slate-900 dark:text-slate-100">
              Performance Dashboard
            </h1>
            <p className="text-slate-600 dark:text-slate-400">
              Real-time system and pipeline metrics
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 px-4 py-2 bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
              <motion.div
                className="h-2 w-2 bg-green-500 rounded-full"
                animate={{ scale: [1, 1.2, 1], opacity: [1, 0.5, 1] }}
                transition={{ duration: 2, repeat: Infinity }}
              />
              <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                {isLive ? "Live" : "Paused"}
              </span>
            </div>
            <Select value={selectedTimeRange} onValueChange={(value) => setSelectedTimeRange(value as typeof selectedTimeRange)}>
              <SelectTrigger className="w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="1h">Last Hour</SelectItem>
                <SelectItem value="24h">Last 24h</SelectItem>
                <SelectItem value="7d">Last 7 Days</SelectItem>
                <SelectItem value="30d">Last 30 Days</SelectItem>
              </SelectContent>
            </Select>
            <Button
              variant={isLive ? "default" : "outline"}
              onClick={() => setIsLive(!isLive)}
            >
              {isLive ? "Pause" : "Resume"}
            </Button>
          </div>
        </div>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
        {metricCards.map((metric, idx) => {
          const colors = colorClasses[metric.color];
          return (
            <motion.div
              key={metric.title}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.05 }}
            >
              <Card className={`p-6 border-2 ${colors.border} hover:shadow-lg transition-all`}>
                <div className="flex items-start justify-between mb-4">
                  <div className={`p-3 rounded-lg ${colors.bg} ${colors.text}`}>
                    {metric.icon}
                  </div>
                  {metric.trend && (
                    <Badge
                      variant="outline"
                      className={
                        metric.trend === "up"
                          ? "text-green-600 border-green-600"
                          : metric.trend === "down"
                          ? "text-red-600 border-red-600"
                          : ""
                      }
                    >
                      {metric.trend === "up" && <TrendingUp className="h-3 w-3 mr-1" />}
                      {metric.trend === "down" && <TrendingDown className="h-3 w-3 mr-1" />}
                      {metric.trendValue}
                    </Badge>
                  )}
                </div>
                <div>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mb-1">
                    {metric.title}
                  </p>
                  <p className="text-2xl font-bold text-slate-900 dark:text-slate-100">
                    {metric.value}
                    {metric.unit && (
                      <span className="text-base font-normal text-slate-500 ml-1">
                        {metric.unit}
                      </span>
                    )}
                  </p>
                </div>
              </Card>
            </motion.div>
          );
        })}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        {/* Throughput Chart */}
        <Card className="p-6">
          <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
            Records Throughput
          </h3>
          <div className="h-64 flex items-center gap-1">
            {Array.from({ length: 60 }).map((_, idx) => (
              <motion.div
                key={idx}
                className="flex-1 bg-gradient-to-t from-blue-600 to-blue-400 rounded-t-sm"
                initial={{ height: 0 }}
                animate={{
                  height: `${20 + Math.random() * 80}%`,
                }}
                transition={{
                  duration: 0.5,
                  delay: idx * 0.01,
                  repeat: Infinity,
                  repeatType: "reverse",
                }}
              />
            ))}
          </div>
          <div className="flex justify-between mt-2 text-xs text-slate-500">
            <span>60 minutes ago</span>
            <span>Now</span>
          </div>
        </Card>

        {/* Pipeline Status Distribution */}
        <Card className="p-6">
          <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4">
            Pipeline Status
          </h3>
          <div className="space-y-4">
            {[
              { label: "Completed", value: pipelineMetrics.completed, color: "bg-green-500" },
              { label: "Running", value: pipelineMetrics.running, color: "bg-blue-500" },
              { label: "Failed", value: pipelineMetrics.failed, color: "bg-red-500" },
            ].map((item) => (
              <div key={item.label}>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    {item.label}
                  </span>
                  <span className="text-sm text-slate-500">{item.value}</span>
                </div>
                <div className="h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                  <motion.div
                    className={`h-full ${item.color}`}
                    initial={{ width: 0 }}
                    animate={{
                      width: `${(item.value / pipelineMetrics.total) * 100}%`,
                    }}
                    transition={{ duration: 1, ease: "easeOut" }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Alerts & Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Alerts */}
        <Card className="p-6 lg:col-span-1">
          <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4 flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-amber-500" />
            Recent Alerts
          </h3>
          <div className="space-y-3">
            {[
              { level: "error", message: "Pipeline 'User Sync' failed", time: "2m ago" },
              { level: "warning", message: "High CPU usage detected", time: "15m ago" },
              { level: "info", message: "Pipeline 'Orders ETL' completed", time: "1h ago" },
            ].map((alert, idx) => (
              <motion.div
                key={idx}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: idx * 0.1 }}
                className={`p-3 rounded-lg border ${
                  alert.level === "error"
                    ? "bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-800"
                    : alert.level === "warning"
                    ? "bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800"
                    : "bg-blue-50 dark:bg-blue-950/30 border-blue-200 dark:border-blue-800"
                }`}
              >
                <div className="flex items-start gap-2">
                  <div className="flex-1">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      {alert.message}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">{alert.time}</p>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>
        </Card>

        {/* Resource Usage */}
        <Card className="p-6 lg:col-span-2">
          <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100 mb-4 flex items-center gap-2">
            <Server className="h-5 w-5 text-slate-500" />
            Resource Usage
          </h3>
          <div className="space-y-6">
            {/* CPU */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  CPU
                </span>
                <span className="text-sm text-slate-500">{systemMetrics.cpu.toFixed(1)}%</span>
              </div>
              <div className="h-3 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                <motion.div
                  className={`h-full ${
                    systemMetrics.cpu > 80
                      ? "bg-red-500"
                      : systemMetrics.cpu > 60
                      ? "bg-amber-500"
                      : "bg-green-500"
                  }`}
                  animate={{ width: `${systemMetrics.cpu}%` }}
                  transition={{ duration: 0.5 }}
                />
              </div>
            </div>

            {/* Memory */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Memory
                </span>
                <span className="text-sm text-slate-500">{systemMetrics.memory.toFixed(1)}%</span>
              </div>
              <div className="h-3 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                <motion.div
                  className={`h-full ${
                    systemMetrics.memory > 80
                      ? "bg-red-500"
                      : systemMetrics.memory > 60
                      ? "bg-amber-500"
                      : "bg-green-500"
                  }`}
                  animate={{ width: `${systemMetrics.memory}%` }}
                  transition={{ duration: 0.5 }}
                />
              </div>
            </div>

            {/* Disk */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                  Disk
                </span>
                <span className="text-sm text-slate-500">{systemMetrics.disk.toFixed(1)}%</span>
              </div>
              <div className="h-3 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                <motion.div
                  className={`h-full ${
                    systemMetrics.disk > 80
                      ? "bg-red-500"
                      : systemMetrics.disk > 60
                      ? "bg-amber-500"
                      : "bg-green-500"
                  }`}
                  animate={{ width: `${systemMetrics.disk}%` }}
                  transition={{ duration: 0.5 }}
                />
              </div>
            </div>

            {/* Network */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <TrendingDown className="h-4 w-4 text-green-600" />
                  <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    Network In
                  </span>
                </div>
                <p className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  {formatBytes(systemMetrics.network.in)}/s
                </p>
              </div>
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <TrendingUp className="h-4 w-4 text-blue-600" />
                  <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                    Network Out
                  </span>
                </div>
                <p className="text-lg font-bold text-slate-900 dark:text-slate-100">
                  {formatBytes(systemMetrics.network.out)}/s
                </p>
              </div>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
