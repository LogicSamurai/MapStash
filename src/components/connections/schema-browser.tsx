"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TableIcon, Search, RefreshCw, ArrowLeft, CheckCircle } from "lucide-react";

interface Column {
  name: string;
  type: string;
  nullable: boolean;
  primaryKey: boolean;
  maxLength?: number;
}

interface Table {
  schemaName: string;
  tableName: string;
  tableType: "TABLE" | "VIEW";
  columns: Column[];
  primaryKeys: string[];
  sampleRows?: Record<string, unknown>[];
}

interface SchemaBrowserProps {
  connectionId: string;
  connectionName: string;
}

export function SchemaBrowser({ connectionId, connectionName }: SchemaBrowserProps) {
  const [tables, setTables] = useState<Table[]>([]);
  const [selectedTable, setSelectedTable] = useState<Table | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchSchema = async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`/api/connections/${connectionId}/schema`);
      if (!response.ok) {
        throw new Error("Failed to fetch schema");
      }

      const data = await response.json();
      setTables(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to fetch schema");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSchema();
  }, [connectionId]);

  // Filter tables based on search
  const filteredTables = tables.filter(
    (table) =>
      table.tableName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      table.schemaName.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const getTypeColor = (type: string) => {
    const colors: Record<string, string> = {
      integer: "text-purple-600",
      varchar: "text-blue-600",
      text: "text-green-600",
      timestamp: "text-orange-600",
      boolean: "text-pink-600",
      date: "text-red-600",
      decimal: "text-cyan-600",
    };
    return colors[type.toLowerCase()] || "text-gray-600";
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Schema Browser</h2>
          <p className="text-sm text-muted-foreground mt-1">
            Exploring: <span className="font-medium text-foreground">{connectionName}</span>
          </p>
        </div>
        <Button onClick={fetchSchema} variant="outline" size="sm" className="gap-2">
          <RefreshCw className="h-4 w-4" />
          Refresh
        </Button>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg">
          {error}
        </div>
      )}

      {loading ? (
        <Card>
          <CardContent className="flex items-center justify-center py-16">
            <div className="text-center">
              <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-primary border-r-transparent mb-4"></div>
              <p className="text-sm text-muted-foreground">Loading schema...</p>
            </div>
          </CardContent>
        </Card>
      ) : selectedTable ? (
        <div className="space-y-4">
          <Button
            variant="ghost"
            onClick={() => setSelectedTable(null)}
            className="gap-2"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Tables
          </Button>

          {/* Table Details */}
          <Card>
            <CardHeader>
              <div className="flex items-start justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <TableIcon className="h-5 w-5 text-primary" />
                    {selectedTable.tableName}
                  </CardTitle>
                  <CardDescription>
                    Schema: {selectedTable.schemaName} • Type: {selectedTable.tableType}
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Columns */}
              <div>
                <h3 className="text-sm font-semibold mb-3">
                  Columns ({selectedTable.columns.length})
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b">
                        <th className="text-left py-2 px-3 font-medium text-muted-foreground">
                          Column
                        </th>
                        <th className="text-left py-2 px-3 font-medium text-muted-foreground">
                          Type
                        </th>
                        <th className="text-left py-2 px-3 font-medium text-muted-foreground">
                          Nullable
                        </th>
                        <th className="text-left py-2 px-3 font-medium text-muted-foreground">
                          Key
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedTable.columns.map((column) => (
                        <tr
                          key={column.name}
                          className="border-b hover:bg-muted/50"
                        >
                          <td className="py-2 px-3 font-medium">
                            {column.name}
                          </td>
                          <td className={`py-2 px-3 ${getTypeColor(column.type)}`}>
                            {column.type}
                            {column.maxLength && `(${column.maxLength})`}
                          </td>
                          <td className="py-2 px-3">
                            {column.nullable ? (
                              <span className="text-gray-500">Yes</span>
                            ) : (
                              <span className="text-green-600">No</span>
                            )}
                          </td>
                          <td className="py-2 px-3">
                            {column.primaryKey && (
                              <CheckCircle className="h-4 w-4 text-primary" />
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Sample Data */}
              {selectedTable.sampleRows && selectedTable.sampleRows.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold mb-3">
                    Sample Data (First 10 rows)
                  </h3>
                  <div className="overflow-x-auto border rounded-lg">
                    <table className="w-full text-sm">
                      <thead className="bg-muted">
                        <tr>
                          {Object.keys(selectedTable.sampleRows[0]).map((key) => (
                            <th
                              key={key}
                              className="text-left py-2 px-3 font-medium"
                            >
                              {key}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {selectedTable.sampleRows.map((row, index) => (
                          <tr key={index} className="border-b">
                            {Object.values(row).map((value, cellIndex) => (
                              <td key={cellIndex} className="py-2 px-3">
                                {value === null ? (
                                  <span className="text-gray-400 italic">
                                    NULL
                                  </span>
                                ) : value === "" ? (
                                  <span className="text-gray-400 italic">
                                    empty
                                  </span>
                                ) : (
                                  <span className="truncate max-w-[200px] block">
                                    {String(value)}
                                  </span>
                                )}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      ) : (
        <div>
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search tables..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>

          {/* Tables List */}
          {filteredTables.length === 0 ? (
            <Card>
              <CardContent className="flex flex-col items-center justify-center py-16">
                <TableIcon className="h-12 w-12 text-muted-foreground mb-4" />
                <h3 className="text-lg font-semibold mb-2">
                  No tables found
                </h3>
                <p className="text-sm text-muted-foreground">
                  {searchQuery
                    ? "No tables match your search"
                    : "No tables found in this database"}
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {filteredTables.map((table) => (
                <Card
                  key={`${table.schemaName}.${table.tableName}`}
                  className="hover:shadow-md transition-shadow cursor-pointer"
                  onClick={() => setSelectedTable(table)}
                >
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-2">
                        <TableIcon className="h-5 w-5 text-primary" />
                        <div>
                          <CardTitle className="text-base">
                            {table.tableName}
                          </CardTitle>
                          <CardDescription className="text-xs">
                            {table.tableType} • {table.columns.length} columns
                          </CardDescription>
                        </div>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="flex flex-wrap gap-1">
                      {table.columns.slice(0, 3).map((col) => (
                        <span
                          key={col.name}
                          className="inline-flex items-center px-2 py-0.5 rounded text-xs bg-muted text-muted-foreground"
                          title={`${col.name}: ${col.type}`}
                        >
                          {col.name}
                          {col.primaryKey && (
                            <span className="ml-1 text-yellow-600">
                              🔑
                            </span>
                          )}
                        </span>
                      ))}
                      {table.columns.length > 3 && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-xs bg-muted text-muted-foreground">
                          +{table.columns.length - 3} more
                        </span>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
