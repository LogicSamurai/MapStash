"use client";

import { useState, useEffect } from "react";
import { AppHeader } from "@/components/layout/app-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ConnectionForm } from "@/components/connections/connection-form";
import { Plus, Database, Server, Trash2, TestTube } from "lucide-react";
import { DbType, ConnectionStatus } from "@prisma/client";
import Link from "next/link";
import { toast } from "sonner";

interface Connection {
  id: string;
  name: string;
  type: DbType;
  host: string;
  port: number;
  database: string;
  username: string;
  status: ConnectionStatus;
  lastTested: string | null;
  createdAt: string;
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

const getStatusBadge = (status: ConnectionStatus) => {
  switch (status) {
    case "ACTIVE":
      return <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">Active</span>;
    case "INACTIVE":
      return <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-800">Inactive</span>;
    case "ERROR":
      return <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800">Error</span>;
    case "TESTING":
      return <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">Testing</span>;
  }
};

function formatLastTested(dateString: string | null): string {
  if (!dateString) return "Never";

  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);

  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins}m ago`;

  const diffHours = Math.floor(diffMins / 360000);
  if (diffHours < 24) return `${diffHours}h ago`;

  const diffDays = Math.floor(diffMs / 86400000);
  if (diffDays < 7) return `${diffDays}d ago`;

  return date.toLocaleDateString();
}

export default function ConnectionsPage() {
  const [showForm, setShowForm] = useState(false);
  const [connections, setConnections] = useState<Connection[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchConnections = async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/connections");
      if (response.ok) {
        const data = await response.json();
        setConnections(data);
      }
    } catch (error) {
      console.error("Failed to fetch connections:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchConnections();
  }, []);

  const deleteConnection = async (connectionId: string, connectionName: string) => {
    if (!confirm(`Are you sure you want to delete "${connectionName}"? This action cannot be undone.`)) {
      return;
    }

    try {
      const response = await fetch(`/api/connections/${connectionId}`, {
        method: "DELETE",
      });

      if (response.ok) {
        toast.success("Connection deleted successfully");
        fetchConnections();
      } else {
        const error = await response.json();
        toast.error(error.error || "Failed to delete connection");
      }
    } catch (error) {
      console.error("Failed to delete connection:", error);
      toast.error("Failed to delete connection");
    }
  };

  if (showForm) {
    return (
      <div className="min-h-screen">
        <AppHeader />
        <main className="container py-8">
          <div className="mb-6">
            <button
              onClick={() => setShowForm(false)}
              className="text-sm text-muted-foreground hover:text-foreground"
            >
              ← Back to Connections
            </button>
          </div>
          <ConnectionForm
            onSuccess={() => {
              setShowForm(false);
              fetchConnections();
            }}
            onCancel={() => setShowForm(false)}
          />
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <AppHeader />
      <main className="container py-8">
        <div className="space-y-8">
          {/* Header */}
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold tracking-tight">Database Connections</h1>
              <p className="text-muted-foreground mt-1">
                Manage your database connections for data pipelines
              </p>
            </div>
            <Button onClick={() => setShowForm(true)} className="gap-2">
              <Plus className="h-4 w-4" />
              Add Connection
            </Button>
          </div>

          {/* Loading State */}
          {loading ? (
            <Card>
              <CardContent className="flex items-center justify-center py-16">
                <div className="text-center">
                  <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-primary border-r-transparent mb-4"></div>
                  <p className="text-sm text-muted-foreground">Loading connections...</p>
                </div>
              </CardContent>
            </Card>
          ) : connections.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-16">
                <Database className="h-12 w-12 text-muted-foreground mb-4" />
                <h3 className="text-lg font-semibold mb-2">No connections yet</h3>
                <p className="text-sm text-muted-foreground mb-4">
                  Add your first database connection to get started
                </p>
                <Button onClick={() => setShowForm(true)}>
                  <Plus className="h-4 w-4 mr-2" />
                  Add Connection
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4">
              {connections.map((connection) => (
                <Card key={connection.id} className="hover:shadow-md transition-shadow">
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <span className="text-3xl">{getDbIcon(connection.type)}</span>
                        <div>
                          <CardTitle className="text-lg">{connection.name}</CardTitle>
                          <CardDescription className="flex items-center gap-2 mt-1">
                            <span>{connection.type}</span>
                            <span>•</span>
                            <span>{connection.username}@{connection.host}:{connection.port}</span>
                          </CardDescription>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {getStatusBadge(connection.status)}
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center justify-between">
                      <div className="text-sm text-muted-foreground">
                        Database: <span className="font-medium text-foreground">{connection.database}</span>
                        <span className="mx-2">•</span>
                        Last tested: <span className="font-medium text-foreground">{formatLastTested(connection.lastTested)}</span>
                      </div>
                      <div className="flex gap-2">
                        <Button variant="outline" size="sm">
                          <TestTube className="h-4 w-4 mr-1" />
                          Test
                        </Button>
                        <Button variant="ghost" size="sm" asChild>
                          <Link href={`/connections/${connection.id}/schema`}>
                            <Server className="h-4 w-4 mr-1" />
                            Browse Schema
                          </Link>
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-red-600 hover:text-red-700"
                          onClick={() => deleteConnection(connection.id, connection.name)}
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
