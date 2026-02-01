"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Table,
  Columns,
  Key,
  Link2,
  Search,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Download,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

interface Column {
  name: string;
  type: string;
  nullable: boolean;
  primaryKey: boolean;
  foreignKey?: {
    referencedTable: string;
    referencedColumn: string;
  };
}

interface TableNode {
  name: string;
  columns: Column[];
  x: number;
  y: number;
  width: number;
  height: number;
}

interface Relationship {
  fromTable: string;
  fromColumn: string;
  toTable: string;
  toColumn: string;
}

interface InteractiveSchemaCanvasProps {
  tables: TableNode[];
  relationships: Relationship[];
  onTableClick?: (tableName: string) => void;
  onColumnClick?: (tableName: string, columnName: string) => void;
  refreshable?: boolean;
  onRefresh?: () => void;
}

export function InteractiveSchemaCanvas({
  tables,
  relationships,
  onTableClick,
  onColumnClick,
  refreshable = false,
  onRefresh,
}: InteractiveSchemaCanvasProps) {
  const [scale, setScale] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [searchQuery, setSearchQuery] = useState("");
  const [hoveredTable, setHoveredTable] = useState<string | null>(null);
  const [selectedTable, setSelectedTable] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const canvasRef = useRef<HTMLDivElement>(null);
  const draggedTableRef = useRef<string | null>(null);

  // Auto-layout tables in a grid
  const layoutTables = useCallback(() => {
    const tableWidth = 300;
    const tableHeight = 200;
    const padding = 100;
    const columnsPerRow = Math.ceil(Math.sqrt(tables.length));

    return tables.map((table, index) => ({
      ...table,
      x: (index % columnsPerRow) * (tableWidth + padding),
      y: Math.floor(index / columnsPerRow) * (tableHeight + padding),
      width: tableWidth,
      height: tableHeight,
    }));
  }, [tables]);

  const laidOutTables = layoutTables();

  // Filter tables by search
  const filteredTables = searchQuery
    ? laidOutTables.filter(
        (table) =>
          table.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          table.columns.some((col) =>
            col.name.toLowerCase().includes(searchQuery.toLowerCase())
          )
      )
    : laidOutTables;

  // Canvas pan handlers
  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.target === canvasRef.current) {
      setIsDragging(true);
      setDragStart({ x: e.clientX - position.x, y: e.clientY - position.y });
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (isDragging) {
      setPosition({ x: e.clientX - dragStart.x, y: e.clientY - dragStart.y });
    }
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  // Zoom handlers
  const handleZoomIn = () => setScale((s) => Math.min(s + 0.1, 2));
  const handleZoomOut = () => setScale((s) => Math.max(s - 0.1, 0.5));
  const handleReset = () => {
    setScale(1);
    setPosition({ x: 0, y: 0 });
  };

  // Refresh handler
  const handleRefresh = async () => {
    if (onRefresh) {
      setIsRefreshing(true);
      await onRefresh();
      setIsRefreshing(false);
    }
  };

  // Table drag handlers
  const handleTableMouseDown = (e: React.MouseEvent, tableName: string) => {
    e.stopPropagation();
    draggedTableRef.current = tableName;
  };

  const handleTableMouseMove = (e: React.MouseEvent) => {
    if (draggedTableRef.current) {
      const table = laidOutTables.find((t) => t.name === draggedTableRef.current);
      if (table) {
        // Update table position (would need state management for persistence)
      }
    }
  };

  const handleTableMouseUp = () => {
    draggedTableRef.current = null;
  };

  return (
    <div className="relative w-full h-full bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-950 dark:to-slate-900 overflow-hidden">
      {/* Toolbar */}
      <div className="absolute top-4 left-4 right-4 z-10 flex items-center gap-2 bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm p-3 rounded-lg shadow-lg border border-slate-200 dark:border-slate-700">
        <div className="flex items-center gap-2 flex-1">
          <Search className="h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search tables or columns..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="max-w-sm"
          />
        </div>

        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            onClick={handleZoomOut}
            disabled={scale <= 0.5}
          >
            <ZoomOut className="h-4 w-4" />
          </Button>
          <span className="text-sm font-medium min-w-[60px] text-center">
            {Math.round(scale * 100)}%
          </span>
          <Button
            variant="ghost"
            size="icon"
            onClick={handleZoomIn}
            disabled={scale >= 2}
          >
            <ZoomIn className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="icon" onClick={handleReset}>
            <Maximize2 className="h-4 w-4" />
          </Button>
        </div>

        <div className="w-px h-6 bg-slate-300 dark:bg-slate-600" />

        {refreshable && (
          <Button
            variant="ghost"
            size="icon"
            onClick={handleRefresh}
            disabled={isRefreshing}
          >
            <RefreshCw
              className={`h-4 w-4 ${isRefreshing ? "animate-spin" : ""}`}
            />
          </Button>
        )}

        <Button variant="ghost" size="icon">
          <Download className="h-4 w-4" />
        </Button>
      </div>

      {/* Canvas */}
      <div
        ref={canvasRef}
        className="absolute inset-0 cursor-grab active:cursor-grabbing"
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        style={{
          backgroundImage:
            "radial-gradient(circle, #cbd5e1 1px, transparent 1px)",
          backgroundSize: "20px 20px",
        }}
      >
        <motion.div
          className="absolute"
          animate={{
            x: position.x,
            y: position.y,
            scale,
          }}
          transition={{ type: "spring", stiffness: 300, damping: 30 }}
        >
          {/* Relationships (SVG lines) */}
          <svg className="absolute inset-0 w-full h-full pointer-events-none">
            {relationships.map((rel, index) => {
              const fromTable = laidOutTables.find((t) => t.name === rel.fromTable);
              const toTable = laidOutTables.find((t) => t.name === rel.toTable);

              if (!fromTable || !toTable) return null;

              const fromX = fromTable.x + fromTable.width;
              const fromY = fromTable.y + 50; // Approximate column height
              const toX = toTable.x;
              const toY = toTable.y + 50;

              const midX = (fromX + toX) / 2;

              return (
                <g key={index}>
                  <path
                    d={`M ${fromX} ${fromY} C ${midX} ${fromY}, ${midX} ${toY}, ${toX} ${toY}`}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={
                      hoveredTable === rel.fromTable || hoveredTable === rel.toTable
                        ? 3
                        : 2
                    }
                    className={`text-slate-400 dark:text-slate-600 ${
                      hoveredTable === rel.fromTable || hoveredTable === rel.toTable
                        ? "!text-blue-500"
                        : ""
                    }`}
                  />
                  <circle
                    cx={fromX}
                    cy={fromY}
                    r="4"
                    className="fill-blue-500"
                  />
                  <circle
                    cx={toX}
                    cy={toY}
                    r="4"
                    className="fill-blue-500"
                  />
                </g>
              );
            })}
          </svg>

          {/* Tables */}
          <AnimatePresence>
            {filteredTables.map((table) => (
              <motion.div
                key={table.name}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                onMouseDown={(e) => handleTableMouseDown(e, table.name)}
                onMouseMove={handleTableMouseMove}
                onMouseUp={handleTableMouseUp}
                onMouseEnter={() => setHoveredTable(table.name)}
                onMouseLeave={() => setHoveredTable(null)}
                onClick={() => {
                  setSelectedTable(table.name);
                  onTableClick?.(table.name);
                }}
                style={{
                  position: "absolute",
                  left: table.x,
                  top: table.y,
                  width: table.width,
                }}
              >
                <div
                  className={`bg-white dark:bg-slate-800 rounded-lg shadow-lg border-2 transition-all ${
                    selectedTable === table.name
                      ? "border-blue-500 shadow-xl"
                      : hoveredTable === table.name
                      ? "border-blue-300 dark:border-blue-700 shadow-md"
                      : "border-slate-200 dark:border-slate-700"
                  }`}
                >
                  {/* Table Header */}
                  <div className="flex items-center gap-2 px-4 py-3 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-blue-950 dark:to-indigo-950 border-b border-slate-200 dark:border-slate-700 rounded-t-lg">
                    <Table className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                    <h3 className="font-semibold text-slate-900 dark:text-slate-100 flex-1">
                      {table.name}
                    </h3>
                    <Badge variant="secondary" className="text-xs">
                      {table.columns.length} cols
                    </Badge>
                  </div>

                  {/* Columns */}
                  <div className="p-3 space-y-1 max-h-[300px] overflow-y-auto">
                    {table.columns.map((column) => (
                      <motion.div
                        key={column.name}
                        className={`flex items-center gap-2 px-3 py-2 rounded-md text-sm cursor-pointer transition-colors ${
                          column.primaryKey
                            ? "bg-amber-50 dark:bg-amber-950/30"
                            : column.foreignKey
                            ? "bg-blue-50 dark:bg-blue-950/30"
                            : "hover:bg-slate-50 dark:hover:bg-slate-700/50"
                        }`}
                        onClick={(e) => {
                          e.stopPropagation();
                          onColumnClick?.(table.name, column.name);
                        }}
                        whileHover={{ x: 4 }}
                      >
                        {column.primaryKey && (
                          <Key className="h-3 w-3 text-amber-600 dark:text-amber-400 flex-shrink-0" />
                        )}
                        {column.foreignKey && !column.primaryKey && (
                          <Link2 className="h-3 w-3 text-blue-600 dark:text-blue-400 flex-shrink-0" />
                        )}
                        {!column.primaryKey && !column.foreignKey && (
                          <Columns className="h-3 w-3 text-slate-400 flex-shrink-0" />
                        )}

                        <span className="flex-1 font-medium text-slate-900 dark:text-slate-100">
                          {column.name}
                        </span>

                        <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                          {column.type}
                        </span>

                        {column.nullable && (
                          <span className="text-xs text-slate-400">nullable</span>
                        )}
                      </motion.div>
                    ))}
                  </div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </motion.div>
      </div>

      {/* Legend */}
      <div className="absolute bottom-4 left-4 bg-white/80 dark:bg-slate-800/80 backdrop-blur-sm p-4 rounded-lg shadow-lg border border-slate-200 dark:border-slate-700">
        <h4 className="text-sm font-semibold mb-2 text-slate-900 dark:text-slate-100">
          Legend
        </h4>
        <div className="space-y-1 text-xs">
          <div className="flex items-center gap-2">
            <Key className="h-3 w-3 text-amber-600" />
            <span className="text-slate-700 dark:text-slate-300">Primary Key</span>
          </div>
          <div className="flex items-center gap-2">
            <Link2 className="h-3 w-3 text-blue-600" />
            <span className="text-slate-700 dark:text-slate-300">Foreign Key</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-8 h-[2px] bg-slate-400" />
            <span className="text-slate-700 dark:text-slate-300">Relationship</span>
          </div>
        </div>
      </div>
    </div>
  );
}
