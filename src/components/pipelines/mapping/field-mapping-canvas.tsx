"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowRight, CheckCircle, Wand2, TableIcon } from "lucide-react";

interface Column {
  name: string;
  type: string;
  nullable: boolean;
  primaryKey: boolean;
}

interface SourceTable {
  schemaName: string;
  tableName: string;
  columns: Column[];
}

interface TargetTable {
  schemaName: string;
  tableName: string;
  columns: Column[];
}

interface FieldMapping {
  sourceField: string;
  targetField: string;
  isMapped: boolean;
}

interface RelatedTable {
  schemaName: string;
  tableName: string;
  joinColumn: string;
  referencedColumn: string;
  joinType: "INNER" | "LEFT" | "RIGHT";
}

interface FieldMappingCanvasProps {
  sourceConnectionId: string;
  sourceSchema: string;
  sourceTable: string;
  relatedTables: RelatedTable[];
  targetConnectionId: string;
  targetSchema: string;
  targetTable: string;
  onMappingsChange: (mappings: FieldMapping[]) => void;
}

interface SourceColumnWithTable {
  name: string;
  type: string;
  nullable: boolean;
  primaryKey: boolean;
  tableName: string; // Which table this column comes from
  isFromRelatedTable: boolean; // Whether this is from a joined table
}

export function FieldMappingCanvas({
  sourceConnectionId,
  sourceSchema,
  sourceTable,
  relatedTables,
  targetConnectionId,
  targetSchema,
  targetTable,
  onMappingsChange,
}: FieldMappingCanvasProps) {
  const [sourceColumns, setSourceColumns] = useState<SourceColumnWithTable[]>([]);
  const [targetColumns, setTargetColumns] = useState<Column[]>([]);
  const [allSourceTables, setAllSourceTables] = useState<Record<string, SourceTable>>({});
  const [mappings, setMappings] = useState<Record<string, string>>({});
  const [selectedSource, setSelectedSource] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Fetch source and target table schemas
  useEffect(() => {
    const fetchSchemas = async () => {
      setLoading(true);
      try {
        // Fetch source schema (all tables)
        const sourceRes = await fetch(`/api/connections/${sourceConnectionId}/schema`);
        if (sourceRes.ok) {
          const sourceSchemaData = await sourceRes.json();
          const tablesMap: Record<string, SourceTable> = {};

          sourceSchemaData.forEach((table: SourceTable) => {
            tablesMap[`${table.schemaName}.${table.tableName}`] = table;
          });

          setAllSourceTables(tablesMap);

          // Get main source table columns
          const mainTable = tablesMap[`${sourceSchema}.${sourceTable}`];
          if (mainTable) {
            const mainColumns: SourceColumnWithTable[] = mainTable.columns.map((col) => ({
              ...col,
              tableName: sourceTable,
              isFromRelatedTable: false,
            }));
            setSourceColumns(mainColumns);
          }
        }

        // Fetch target table columns
        const targetRes = await fetch(`/api/connections/${targetConnectionId}/schema`);
        if (targetRes.ok) {
          const targetSchemaData = await targetRes.json();
          const table = targetSchemaData.find(
            (t: any) => t.schemaName === targetSchema && t.tableName === targetTable
          );
          if (table) {
            setTargetColumns(table.columns);
          }
        }
      } catch (error) {
        console.error("Failed to fetch schemas:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchSchemas();
  }, [sourceConnectionId, sourceSchema, sourceTable, targetConnectionId, targetSchema, targetTable]);

  // Update source columns when related tables change
  useEffect(() => {
    if (!allSourceTables[`${sourceSchema}.${sourceTable}`]) return;

    const mainTable = allSourceTables[`${sourceSchema}.${sourceTable}`];
    const columns: SourceColumnWithTable[] = mainTable.columns.map((col) => ({
      ...col,
      tableName: sourceTable,
      isFromRelatedTable: false,
    }));

    // Add columns from related tables
    relatedTables.forEach((relatedTable) => {
      const tableKey = `${relatedTable.schemaName}.${relatedTable.tableName}`;
      const relatedTableData = allSourceTables[tableKey];

      if (relatedTableData) {
        const relatedColumns = relatedTableData.columns.map((col) => ({
          ...col,
          tableName: relatedTable.tableName,
          isFromRelatedTable: true,
        }));
        columns.push(...relatedColumns);
      }
    });

    setSourceColumns(columns);
  }, [relatedTables, allSourceTables, sourceSchema, sourceTable]);

  // Auto-match fields by name
  const autoMatch = () => {
    const autoMappings: Record<string, string> = {};
    sourceColumns.forEach((sourceCol) => {
      const matchingTarget = targetColumns.find(
        (targetCol) =>
          targetCol.name.toLowerCase() === sourceCol.name.toLowerCase() ||
          targetCol.name.toLowerCase().replace(/_/g, "") ===
            sourceCol.name.toLowerCase().replace(/_/g, "")
      );
      if (matchingTarget) {
        // Use table.column format for related table columns
        const sourceField = sourceCol.isFromRelatedTable
          ? `${sourceCol.tableName}.${sourceCol.name}`
          : sourceCol.name;
        autoMappings[sourceField] = matchingTarget.name;
      }
    });
    setMappings(autoMappings);
    updateMappings(autoMappings);
  };

  // Handle clicking on a source field
  const handleSourceClick = (column: SourceColumnWithTable) => {
    const fieldId = column.isFromRelatedTable
      ? `${column.tableName}.${column.name}`
      : column.name;

    if (selectedSource === fieldId) {
      setSelectedSource(null); // Deselect
    } else {
      setSelectedSource(fieldId); // Select new
    }
  };

  // Handle clicking on a target field
  const handleTargetClick = (fieldName: string) => {
    if (selectedSource) {
      // Create mapping
      const newMappings = { ...mappings };
      // Remove any existing mapping to this target
      Object.keys(newMappings).forEach((key) => {
        if (newMappings[key] === fieldName) {
          delete newMappings[key];
        }
      });
      newMappings[selectedSource] = fieldName;
      setMappings(newMappings);
      updateMappings(newMappings);
      setSelectedSource(null);
    }
  };

  // Remove a mapping
  const removeMapping = (sourceField: string) => {
    const newMappings = { ...mappings };
    delete newMappings[sourceField];
    setMappings(newMappings);
    updateMappings(newMappings);
  };

  // Update parent with mappings
  const updateMappings = (mappingObj: Record<string, string>) => {
    const mappingArray: FieldMapping[] = Object.entries(mappingObj).map(
      ([sourceField, targetField]) => ({
        sourceField,
        targetField,
        isMapped: true,
      })
    );
    onMappingsChange(mappingArray);
  };

  const mappedCount = Object.keys(mappings).length;
  const unmappedSources = sourceColumns.filter(
    (col) => {
      const fieldId = col.isFromRelatedTable
        ? `${col.tableName}.${col.name}`
        : col.name;
      return !mappings[fieldId];
    }
  ).length;

  // Group columns by table
  const columnsByTable: Record<string, SourceColumnWithTable[]> = {};
  sourceColumns.forEach((col) => {
    if (!columnsByTable[col.tableName]) {
      columnsByTable[col.tableName] = [];
    }
    columnsByTable[col.tableName].push(col);
  });

  if (loading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center py-16">
          <div className="text-center">
            <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-primary border-r-transparent mb-4"></div>
            <p className="text-sm text-muted-foreground">Loading table schemas...</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* Actions Bar */}
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-muted-foreground">
            Connect source fields to target fields by clicking on them
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={autoMatch} className="gap-2">
            <Wand2 className="h-4 w-4" />
            Auto-Match
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              setMappings({});
              updateMappings({});
            }}
          >
            Clear All
          </Button>
        </div>
      </div>

      {/* Mapping Status */}
      <div className="bg-muted p-4 rounded-lg">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div>
              <span className="text-sm font-medium">Mapped:</span>{" "}
              <span className="text-sm text-green-600 font-semibold">
                {mappedCount}
              </span>
            </div>
            <div>
              <span className="text-sm font-medium">Unmapped:</span>{" "}
              <span className="text-sm text-muted-foreground">{unmappedSources}</span>
            </div>
          </div>
          {relatedTables.length > 0 && (
            <div className="flex items-center gap-2">
              <Badge variant="secondary">
                {relatedTables.length} related table{relatedTables.length > 1 ? "s" : ""}
              </Badge>
            </div>
          )}
          {mappedCount > 0 && (
            <div className="flex items-center gap-2 text-sm text-green-600">
              <CheckCircle className="h-4 w-4" />
              <span>{mappedCount} fields ready</span>
            </div>
          )}
        </div>
      </div>

      {/* Mapping Canvas */}
      <div className="grid grid-cols-2 gap-6">
        {/* Source Fields */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              Source Fields
              <span className="text-sm font-normal text-muted-foreground ml-2">
                ({Object.keys(columnsByTable).length} table{Object.keys(columnsByTable).length > 1 ? "s" : ""})
              </span>
            </CardTitle>
            <CardDescription>Click a field to select it</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {Object.entries(columnsByTable).map(([tableName, cols]) => (
                <div key={tableName}>
                  <div className="flex items-center gap-2 mb-2 pb-1 border-b">
                    <TableIcon className="h-4 w-4 text-primary" />
                    <span className="text-sm font-medium">
                      {tableName}
                      {tableName !== sourceTable && (
                        <Badge variant="secondary" className="ml-2 text-xs">
                          Joined via FK
                        </Badge>
                      )}
                    </span>
                  </div>
                  <div className="space-y-1 pl-2">
                    {cols.map((column) => {
                      const fieldId = column.isFromRelatedTable
                        ? `${column.tableName}.${column.name}`
                        : column.name;
                      const isMapped = !!mappings[fieldId];
                      const isSelected = selectedSource === fieldId;

                      return (
                        <div
                          key={fieldId}
                          onClick={() => handleSourceClick(column)}
                          className={`p-2 rounded-lg cursor-pointer transition-colors text-sm ${
                            isSelected
                              ? "bg-primary text-primary-foreground"
                              : isMapped
                              ? "bg-green-50 border border-green-200"
                              : "bg-muted hover:bg-muted/80"
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              {column.primaryKey && (
                                <span className="text-yellow-600" title="Primary Key">
                                  🔑
                                </span>
                              )}
                              <span className="font-medium">{column.name}</span>
                            </div>
                            <div className="flex items-center gap-2 text-xs">
                              <span className="opacity-70">{column.type}</span>
                              {isMapped && (
                                <span className="text-green-600">✓ → {mappings[fieldId]}</span>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Arrow */}
        <div className="hidden lg:flex items-center justify-center">
          <ArrowRight className="h-8 w-8 text-muted-foreground" />
        </div>

        {/* Target Fields */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              {targetTable}
              <span className="text-sm font-normal text-muted-foreground ml-2">
                (Target)
              </span>
            </CardTitle>
            <CardDescription>
              {selectedSource
                ? `Click a field to map "${selectedSource}"`
                : "Select a source field first"}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-1">
              {targetColumns.map((column) => {
                const isTargetMapped = Object.values(mappings).includes(
                  column.name
                );
                return (
                  <div
                    key={column.name}
                    onClick={() => handleTargetClick(column.name)}
                    className={`p-3 rounded-lg cursor-pointer transition-colors ${
                      isTargetMapped
                        ? "bg-blue-50 border border-blue-200"
                        : "bg-muted hover:bg-muted/80"
                    } ${!selectedSource ? "opacity-50 cursor-not-allowed" : ""}`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        {column.primaryKey && (
                          <span className="text-yellow-600" title="Primary Key">
                            🔑
                          </span>
                        )}
                        <span className="font-medium">{column.name}</span>
                      </div>
                      <div className="flex items-center gap-2 text-xs">
                        <span className="opacity-70">{column.type}</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Mappings Summary */}
      {mappedCount > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Field Mappings Summary</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {Object.entries(mappings).map(([source, target]) => (
                <div
                  key={source}
                  className="flex items-center justify-between p-2 bg-muted rounded"
                >
                  <span className="font-medium">{source}</span>
                  <ArrowRight className="h-4 w-4 text-muted-foreground" />
                  <span className="font-medium">{target}</span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => removeMapping(source)}
                    className="text-red-600 hover:text-red-700"
                  >
                    Remove
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
