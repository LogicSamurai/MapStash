"use client";

import { useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Database,
  ArrowRight,
  Settings,
  Play,
  Save,
  Plus,
  Trash2,
  Edit,
  Check,
  X,
  Sparkles,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { InteractiveSchemaCanvas } from "@/components/schema/interactive-schema-canvas";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface FieldMapping {
  id: string;
  sourceField: string;
  sourceTable: string;
  targetField: string;
  transformation?: string;
}

interface PipelineBuilderProps {
  sourceConnection: any;
  targetConnection: any;
  sourceTable: string;
  targetTable: string;
  initialMappings?: FieldMapping[];
  onSave?: (mappings: FieldMapping[]) => void;
  onRun?: () => void;
}

export function VisualPipelineBuilder({
  sourceConnection,
  targetConnection,
  sourceTable,
  targetTable,
  initialMappings = [],
  onSave,
  onRun,
}: PipelineBuilderProps) {
  const [mappings, setMappings] = useState<FieldMapping[]>(initialMappings);
  const [selectedMapping, setSelectedMapping] = useState<string | null>(null);
  const [showTransformDialog, setShowTransformDialog] = useState(false);
  const [currentStep, setCurrentStep] = useState(1);
  const [isAutoMapping, setIsAutoMapping] = useState(false);

  // Mock data - would come from API
  const sourceFields = [
    { name: "id", type: "int", primaryKey: true },
    { name: "full_name", type: "varchar", nullable: false },
    { name: "email", type: "varchar", nullable: false },
    { name: "created_at", type: "timestamp", nullable: false },
  ];

  const targetFields = [
    { name: "user_id", type: "int", primaryKey: true },
    { name: "name", type: "varchar", nullable: false },
    { name: "contact_email", type: "varchar", nullable: false },
    { name: "signup_date", type: "timestamp", nullable: false },
  ];

  // Auto-map fields with similar names
  const handleAutoMap = () => {
    setIsAutoMapping(true);
    setTimeout(() => {
      const autoMapped: FieldMapping[] = sourceFields.map((field, idx) => ({
        id: `mapping-${idx}`,
        sourceField: field.name,
        sourceTable,
        targetField: targetFields[idx]?.name || "",
      }));
      setMappings(autoMapped);
      setIsAutoMapping(false);
    }, 800);
  };

  // Add new mapping
  const handleAddMapping = () => {
    const newMapping: FieldMapping = {
      id: `mapping-${Date.now()}`,
      sourceField: sourceFields[0]?.name || "",
      sourceTable,
      targetField: targetFields[0]?.name || "",
    };
    setMappings([...mappings, newMapping]);
  };

  // Remove mapping
  const handleRemoveMapping = (id: string) => {
    setMappings(mappings.filter((m) => m.id !== id));
    if (selectedMapping === id) setSelectedMapping(null);
  };

  // Update mapping
  const handleUpdateMapping = (id: string, updates: Partial<FieldMapping>) => {
    setMappings(mappings.map((m) => (m.id === id ? { ...m, ...updates } : m)));
  };

  const steps = [
    { title: "Source", icon: Database, description: "Select source table" },
    { title: "Target", icon: Database, description: "Select target table" },
    { title: "Map", icon: ArrowRight, description: "Map fields" },
    { title: "Transform", icon: Sparkles, description: "Apply transformations" },
    { title: "Review", icon: Check, description: "Review & run" },
  ];

  return (
    <div className="w-full h-full bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-950 dark:to-slate-900">
      {/* Header with progress */}
      <div className="bg-white dark:bg-slate-800 border-b border-slate-200 dark:border-slate-700">
        <div className="container mx-auto px-6 py-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
                Create Data Pipeline
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Configure your data integration with ease
              </p>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => onSave?.(mappings)}>
                <Save className="h-4 w-4 mr-2" />
                Save Draft
              </Button>
              <Button onClick={onRun} className="bg-gradient-to-r from-blue-600 to-indigo-600">
                <Play className="h-4 w-4 mr-2" />
                Run Pipeline
              </Button>
            </div>
          </div>

          {/* Progress Steps */}
          <div className="flex items-center justify-between">
            {steps.map((step, idx) => {
              const StepIcon = step.icon;
              const isCompleted = idx < currentStep - 1;
              const isCurrent = idx === currentStep - 1;

              return (
                <motion.div
                  key={step.title}
                  className="flex-1 flex items-center"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.1 }}
                >
                  <div className="flex items-center gap-3">
                    <motion.div
                      className={`relative w-10 h-10 rounded-full flex items-center justify-center border-2 transition-all ${
                        isCompleted
                          ? "bg-green-500 border-green-500"
                          : isCurrent
                          ? "bg-blue-500 border-blue-500"
                          : "bg-white dark:bg-slate-700 border-slate-300 dark:border-slate-600"
                      }`}
                      whileHover={{ scale: 1.1 }}
                      onClick={() => setCurrentStep(idx + 1)}
                      style={{ cursor: "pointer" }}
                    >
                      {isCompleted ? (
                        <Check className="h-5 w-5 text-white" />
                      ) : (
                        <StepIcon
                          className={`h-5 w-5 ${
                            isCurrent ? "text-white" : "text-slate-400"
                          }`}
                        />
                      )}
                    </motion.div>
                    <div className="flex-1">
                      <p
                        className={`text-sm font-semibold ${
                          isCurrent ? "text-blue-600" : "text-slate-600 dark:text-slate-400"
                        }`}
                      >
                        {step.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-500">
                        {step.description}
                      </p>
                    </div>
                  </div>
                  {idx < steps.length - 1 && (
                    <motion.div
                      className="flex-1 h-0.5 mx-4 bg-slate-200 dark:bg-slate-700"
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: isCompleted ? 1 : 0 }}
                          transition={{ delay: idx * 0.1 + 0.2 }}
                        style={{ transformOrigin: "left" }}
                      />
                    )}
                  </motion.div>
            );
            })}
          </div>
        </div>
      </div>

      {/* Content Area */}
      <div className="container mx-auto px-6 py-8">
        <AnimatePresence mode="wait">
          {currentStep === 3 && (
            <motion.div
              key="mapping"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-6"
            >
              {/* Action Bar */}
              <div className="flex items-center justify-between bg-white dark:bg-slate-800 p-4 rounded-lg shadow-sm border border-slate-200 dark:border-slate-700">
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                    Field Mappings
                  </h2>
                  <Badge variant="secondary">{mappings.length} mapped</Badge>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    onClick={handleAutoMap}
                    disabled={isAutoMapping}
                  >
                    <Sparkles className="h-4 w-4 mr-2" />
                    {isAutoMapping ? "Auto-mapping..." : "Auto-Match"}
                  </Button>
                  <Button onClick={handleAddMapping}>
                    <Plus className="h-4 w-4 mr-2" />
                    Add Mapping
                  </Button>
                </div>
              </div>

              {/* Mapping Canvas */}
              <div className="grid grid-cols-2 gap-8">
                {/* Source Fields */}
                <Card className="p-6">
                  <div className="flex items-center gap-2 mb-4">
                    <Database className="h-5 w-5 text-blue-600" />
                    <h3 className="font-semibold text-slate-900 dark:text-slate-100">
                      Source: {sourceTable}
                    </h3>
                  </div>
                  <div className="space-y-2">
                    {sourceFields.map((field, idx) => (
                      <motion.div
                        key={field.name}
                        className={`p-3 rounded-lg border-2 cursor-pointer transition-all ${
                          selectedMapping === mappings[idx]?.id
                            ? "border-blue-500 bg-blue-50 dark:bg-blue-950/30"
                            : "border-slate-200 dark:border-slate-700 hover:border-blue-300"
                        }`}
                        whileHover={{ scale: 1.02 }}
                        onClick={() => setSelectedMapping(mappings[idx]?.id)}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-medium text-slate-900 dark:text-slate-100">
                            {field.name}
                          </span>
                          <Badge variant="outline" className="text-xs">
                            {field.type}
                          </Badge>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                </Card>

                {/* Target Fields */}
                <Card className="p-6">
                  <div className="flex items-center gap-2 mb-4">
                    <Database className="h-5 w-5 text-green-600" />
                    <h3 className="font-semibold text-slate-900 dark:text-slate-100">
                      Target: {targetTable}
                    </h3>
                  </div>
                  <div className="space-y-2">
                    {targetFields.map((field) => (
                      <motion.div
                        key={field.name}
                        className="p-3 rounded-lg border-2 border-slate-200 dark:border-slate-700 hover:border-green-300 transition-all"
                        whileHover={{ scale: 1.02 }}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-medium text-slate-900 dark:text-slate-100">
                            {field.name}
                          </span>
                          <Badge variant="outline" className="text-xs">
                            {field.type}
                          </Badge>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                </Card>
              </div>

              {/* Mappings List */}
              <Card className="p-6">
                <h3 className="font-semibold text-slate-900 dark:text-slate-100 mb-4">
                  Current Mappings
                </h3>
                <div className="space-y-2">
                  <AnimatePresence>
                    {mappings.map((mapping, idx) => (
                      <motion.div
                        key={mapping.id}
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, x: 20 }}
                        className={`flex items-center gap-3 p-3 rounded-lg border-2 transition-all ${
                          selectedMapping === mapping.id
                            ? "border-blue-500 bg-blue-50 dark:bg-blue-950/30"
                            : "border-slate-200 dark:border-slate-700"
                        }`}
                        onClick={() => setSelectedMapping(mapping.id)}
                      >
                        <div className="flex-1">
                          <div className="flex items-center gap-2 text-sm">
                            <span className="font-medium text-blue-600">
                              {mapping.sourceField}
                            </span>
                            <ArrowRight className="h-4 w-4 text-slate-400" />
                            <span className="font-medium text-green-600">
                              {mapping.targetField}
                            </span>
                          </div>
                        </div>
                        {mapping.transformation && (
                          <Badge variant="secondary" className="text-xs">
                            <Zap className="h-3 w-3 mr-1" />
                            {mapping.transformation}
                          </Badge>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={(e) => {
                            e.stopPropagation();
                            setShowTransformDialog(true);
                          }}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRemoveMapping(mapping.id);
                          }}
                        >
                          <Trash2 className="h-4 w-4 text-red-500" />
                        </Button>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              </Card>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Transformation Dialog */}
      <Dialog open={showTransformDialog} onOpenChange={setShowTransformDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Transformation</DialogTitle>
            <DialogDescription>
              Apply data transformations to the mapped field
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {[
              { label: "Lowercase", value: "lowercase" },
              { label: "Uppercase", value: "uppercase" },
              { label: "Trim", value: "trim" },
              { label: "Date Format", value: "date_format" },
              { label: "Type Cast", value: "type_cast" },
            ].map((transform) => (
              <motion.button
                key={transform.value}
                className="w-full p-3 text-left rounded-lg border-2 border-slate-200 dark:border-slate-700 hover:border-blue-500 transition-all"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => {
                  if (selectedMapping) {
                    handleUpdateMapping(selectedMapping, {
                      transformation: transform.value,
                    });
                  }
                  setShowTransformDialog(false);
                }}
              >
                <div className="flex items-center justify-between">
                  <span className="font-medium text-slate-900 dark:text-slate-100">
                    {transform.label}
                  </span>
                  <Zap className="h-4 w-4 text-slate-400" />
                </div>
              </motion.button>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
