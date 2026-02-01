"use client";

import { useState, useEffect } from "react";
import { Plus, Database, List, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatsCard } from "@/components/dashboard/stats-card";
import { RecentPipelineRuns } from "@/components/dashboard/recent-pipeline-runs";
import { Database as DatabaseIcon, Zap, FileText } from "lucide-react";
import Link from "next/link";

interface DashboardStats {
  connections: number;
  pipelines: {
    total: number;
    active: number;
    draft: number;
    paused: number;
    error: number;
  };
  recordsPerDay: number;
}

export function Dashboard() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const response = await fetch("/api/dashboard/stats");
        if (response.ok) {
          const data = await response.json();
          setStats(data);
        }
      } catch (error) {
        console.error("Failed to fetch dashboard stats:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchStats();
  }, []);

  const formatRecordsPerDay = (num: number) => {
    if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`;
    if (num >= 1000) return `${(num / 1000).toFixed(1)}K`;
    return num.toString();
  };

  if (loading) {
    return (
      <div className="container py-8">
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      </div>
    );
  }

  return (
    <div className="container py-8">
      <div className="space-y-8">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
            <p className="text-muted-foreground mt-1">
              Monitor your data integration pipelines
            </p>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid gap-4 md:grid-cols-3">
          <StatsCard
            title="Connections"
            value={stats?.connections || 0}
            icon={DatabaseIcon}
            description="Active database connections"
          />
          <StatsCard
            title="Pipelines"
            value={stats?.pipelines.total || 0}
            icon={Zap}
            description={`${stats?.pipelines.active || 0} active, ${stats?.pipelines.draft || 0} draft`}
          />
          <StatsCard
            title="Records/Day"
            value={stats ? formatRecordsPerDay(stats.recordsPerDay) : "0"}
            icon={FileText}
            description="Last 30 days average"
          />
        </div>

        {/* Recent Pipeline Runs */}
        <RecentPipelineRuns />

        {/* Quick Actions */}
        <div className="flex flex-wrap gap-3 pt-4">
          <Button size="lg" className="gap-2" asChild>
            <Link href="/pipelines/new">
              <Plus className="h-4 w-4" />
              New Pipeline
            </Link>
          </Button>
          <Button size="lg" variant="outline" className="gap-2" asChild>
            <Link href="/pipelines">
              <List className="h-4 w-4" />
              View All Pipelines
            </Link>
          </Button>
          <Button size="lg" variant="outline" className="gap-2" asChild>
            <Link href="/connections">
              <Database className="h-4 w-4" />
              Manage Connections
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
