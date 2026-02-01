"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Link2, TableIcon, Loader2 } from "lucide-react";

interface ForeignKey {
  columnName: string;
  referencedSchema: string;
  referencedTable: string;
  referencedColumn: string;
}

interface TableInfo {
  schemaName: string;
  tableName: string;
  columns: Array<{
    name: string;
    type: string;
    nullable: boolean;
    primaryKey: boolean;
  }>;
  foreignKeys: ForeignKey[];
}

interface SelectedRelatedTable {
  schemaName: string;
  tableName: string;
  joinColumn: string; // The FK column in main table
  referencedColumn: string; // The PK column in related table
  joinType: "INNER" | "LEFT" | "RIGHT";
  alias?: string; // Optional alias for the joined table
}

interface RelatedTablesSelectorProps {
  sourceConnectionId: string;
  sourceSchema: string;
  sourceTable: string;
  onChange: (relatedTables: SelectedRelatedTable[]) => void;
  value: SelectedRelatedTable[];
}

export function RelatedTablesSelector({
  sourceConnectionId,
  sourceSchema,
  sourceTable,
  onChange,
  value,
}: RelatedTablesSelectorProps) {
  const [tables, setTables] = useState<Record<string, TableInfo>>({});
  const [loading, setLoading] = useState(true);
  const [mainTableInfo, setMainTableInfo] = useState<TableInfo | null>(null);

  useEffect(() => {
    const fetchTables = async () => {
      setLoading(true);
      try {
        const response = await fetch(`/api/connections/${sourceConnectionId}/schema`);
        if (response.ok) {
          const schema = await response.json();
          const tablesMap: Record<string, TableInfo> = {};
          let mainInfo: TableInfo | null = null;

          schema.forEach((table: TableInfo) => {
            tablesMap[`${table.schemaName}.${table.tableName}`] = table;
            if (table.schemaName === sourceSchema && table.tableName === sourceTable) {
              mainInfo = table;
            }
          });

          setTables(tablesMap);
          setMainTableInfo(mainInfo);
        }
      } catch (error) {
        console.error("Failed to fetch schema:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchTables();
  }, [sourceConnectionId, sourceSchema, sourceTable]);

  const getRelatedTableInfo = (fk: ForeignKey) => {
    const key = `${fk.referencedSchema}.${fk.referencedTable}`;
    return tables[key];
  };

  const handleToggleTable = (fk: ForeignKey) => {
    const existingIndex = value.findIndex(
      (t) => t.tableName === fk.referencedTable && t.schemaName === fk.referencedSchema
    );

    if (existingIndex >= 0) {
      // Remove table
      onChange(value.filter((_, i) => i !== existingIndex));
    } else {
      // Add table
      onChange([
        ...value,
        {
          schemaName: fk.referencedSchema,
          tableName: fk.referencedTable,
          joinColumn: fk.columnName,
          referencedColumn: fk.referencedColumn,
          joinType: "INNER",
        },
      ]);
    }
  };

  const handleJoinTypeChange = (fk: ForeignKey, joinType: "INNER" | "LEFT" | "RIGHT") => {
    onChange(
      value.map((t) =>
        t.tableName === fk.referencedTable && t.schemaName === fk.referencedSchema
          ? { ...t, joinType }
          : t
      )
    );
  };

  const isSelected = (fk: ForeignKey) => {
    return value.some(
      (t) => t.tableName === fk.referencedTable && t.schemaName === fk.referencedSchema
    );
  };

  if (loading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-16">
          <div className="text-center">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground mx-auto mb-4" />
            <p className="text-sm text-muted-foreground">Loading table relationships...</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const foreignKeys = mainTableInfo?.foreignKeys || [];

  return (
    <div className="space-y-6">
      {/* Main Table Info */}
      <Card className="bg-primary/5 border-primary/20">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <TableIcon className="h-5 w-5 text-primary" />
            Source Table: {sourceTable}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground mb-2">
            {mainTableInfo?.columns.length || 0} columns • {foreignKeys.length} foreign key{foreignKeys.length !== 1 ? "s" : ""}
          </p>
          {mainTableInfo?.columns && (
            <div className="flex flex-wrap gap-2">
              {mainTableInfo.columns.map((col) => (
                <Badge
                  key={col.name}
                  variant={col.primaryKey ? "default" : "secondary"}
                  className={col.primaryKey ? "bg-primary" : ""}
                >
                  {col.name}
                  {col.primaryKey && " 🔑"}
                </Badge>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Foreign Key Relationships */}
      {foreignKeys.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Link2 className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">No Foreign Keys Found</h3>
            <p className="text-sm text-muted-foreground text-center">
              This table doesn't have any foreign key relationships.<br />
              You can still map fields from this table directly.
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Available Related Tables</CardTitle>
            <CardDescription>
              Select tables to join via foreign keys. Fields from joined tables will be available for mapping.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {foreignKeys.map((fk, index) => {
                const relatedTable = getRelatedTableInfo(fk);
                const selected = isSelected(fk);
                const currentJoinType = value.find(
                  (t) => t.tableName === fk.referencedTable && t.schemaName === fk.referencedSchema
                )?.joinType || "INNER";

                return (
                  <div
                    key={index}
                    className={`border rounded-lg p-4 transition-colors ${
                      selected ? "border-primary bg-primary/5" : "border-border hover:bg-muted/50"
                    }`}
                  >
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex items-start gap-3 flex-1">
                        <Checkbox
                          id={`fk-${index}`}
                          checked={selected}
                          onCheckedChange={() => handleToggleTable(fk)}
                        />
                        <div className="flex-1">
                          <Label
                            htmlFor={`fk-${index}`}
                            className="font-medium cursor-pointer flex items-center gap-2"
                          >
                            <TableIcon className="h-4 w-4 text-primary" />
                            {fk.referencedTable}
                          </Label>
                          <div className="mt-2 text-sm">
                            <div className="flex items-center gap-2 text-muted-foreground">
                              <code className="bg-muted px-2 py-0.5 rounded text-xs">
                                {sourceTable}.{fk.columnName}
                              </code>
                              <span>→</span>
                              <code className="bg-muted px-2 py-0.5 rounded text-xs">
                                {fk.referencedTable}.{fk.referencedColumn}
                              </code>
                            </div>
                          </div>
                        </div>
                      </div>

                      {selected && (
                        <Select
                          value={currentJoinType}
                          onValueChange={(val) => handleJoinTypeChange(fk, val as "INNER" | "LEFT" | "RIGHT")}
                        >
                          <SelectTrigger className="w-32">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="INNER">INNER JOIN</SelectItem>
                            <SelectItem value="LEFT">LEFT JOIN</SelectItem>
                            <SelectItem value="RIGHT">RIGHT JOIN</SelectItem>
                          </SelectContent>
                        </Select>
                      )}
                    </div>

                    {selected && relatedTable && (
                      <div className="mt-3 pt-3 border-t">
                        <p className="text-xs text-muted-foreground mb-2">
                          Available columns from <strong>{fk.referencedTable}</strong>:
                        </p>
                        <div className="flex flex-wrap gap-1">
                          {relatedTable.columns.map((col) => (
                            <Badge key={col.name} variant="outline" className="text-xs">
                              {col.name}
                              {col.primaryKey && " 🔑"}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {value.length > 0 && (
              <div className="mt-6 p-4 bg-muted rounded-lg">
                <p className="text-sm font-medium mb-2">
                  {value.length} related table{value.length !== 1 ? "s" : ""} selected
                </p>
                <div className="space-y-1">
                  {value.map((table, index) => (
                    <div key={index} className="text-sm flex items-center gap-2">
                      <Badge variant="default" className="bg-primary">
                        {table.tableName}
                      </Badge>
                      <span className="text-muted-foreground">
                        {table.joinType} JOIN on {sourceTable}.{table.joinColumn} = {table.tableName}.{table.referencedColumn}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
