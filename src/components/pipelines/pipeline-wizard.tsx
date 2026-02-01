"use client";

import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { FieldMappingCanvas } from "./mapping/field-mapping-canvas";
import { TransformationBuilder } from "./transformations/transformation-builder";
import { RelatedTablesSelector } from "./related-tables-selector";

interface PipelineWizardProps {
  connections: Array<{
    id: string;
    name: string;
    type: string;
  }>;
}

type WizardStep = "details" | "source" | "relatedTables" | "target" | "mapping" | "transformations" | "review";

export function PipelineWizard({ connections }: PipelineWizardProps) {
  const router = useRouter();
  const [currentStep, setCurrentStep] = useState<WizardStep>("details");
  const [loading, setLoading] = useState(false);

  // Pipeline data
  const [pipelineData, setPipelineData] = useState({
    name: "",
    description: "",
    sourceConnectionId: "",
    sourceSchema: "public",
    sourceTable: "",
    targetConnectionId: "",
    targetSchema: "public",
    targetTable: "",
    writeMode: "INSERT",
    fieldMappings: [] as Array<{ sourceField: string; targetField: string; isMapped: boolean }>,
    transformationRules: [] as Array<{ targetField: string; ruleType: string; config: Record<string, any> }>,
    relatedTables: [] as Array<{
      schemaName: string;
      tableName: string;
      joinColumn: string;
      referencedColumn: string;
      joinType: "INNER" | "LEFT" | "RIGHT";
    }>,
  });

  const steps: { id: WizardStep; title: string; description: string }[] = [
    { id: "details", title: "Pipeline Details", description: "Name and describe your pipeline" },
    { id: "source", title: "Source Data", description: "Choose where to get data from" },
    { id: "relatedTables", title: "Related Tables", description: "Join tables via foreign keys" },
    { id: "target", title: "Target Data", description: "Choose where to send data" },
    { id: "mapping", title: "Map Fields", description: "Connect your data fields" },
    { id: "transformations", title: "Transformations", description: "Add data transformations" },
    { id: "review", title: "Review & Launch", description: "Review and create your pipeline" },
  ];

  const currentStepIndex = steps.findIndex((s) => s.id === currentStep);

  const canProceed = () => {
    switch (currentStep) {
      case "details":
        return pipelineData.name.trim().length > 0;
      case "source":
        return pipelineData.sourceConnectionId && pipelineData.sourceTable;
      case "relatedTables":
        return true; // Related tables are optional, can always proceed
      case "target":
        return (
          pipelineData.targetConnectionId &&
          pipelineData.targetTable &&
          pipelineData.sourceConnectionId !== pipelineData.targetConnectionId
        );
      case "mapping":
        return true; // Will validate mappings exist
      case "transformations":
        return true; // Transformations are optional, can always proceed
      case "review":
        return true;
      default:
        return false;
    }
  };

  const handleNext = () => {
    if (currentStep === "review") {
      handleCreatePipeline();
    } else if (canProceed()) {
      const nextIndex = Math.min(currentStepIndex + 1, steps.length - 1);
      setCurrentStep(steps[nextIndex].id);
    }
  };

  const handleBack = () => {
    const prevIndex = Math.max(currentStepIndex - 1, 0);
    setCurrentStep(steps[prevIndex].id);
  };

  const handleCreatePipeline = async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/pipelines", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...pipelineData,
          fieldMappings: pipelineData.fieldMappings.map((m, index) => {
            // Parse table.column format for related table fields
            const parts = m.sourceField.split(".");
            const isFromRelatedTable = parts.length > 1;

            return {
              sourceTable: isFromRelatedTable ? parts[0] : pipelineData.sourceTable,
              sourceField: isFromRelatedTable ? parts[1] : m.sourceField,
              targetField: m.targetField,
              mappingType: "DIRECT",
              position: index,
              isMapped: m.isMapped,
            };
          }),
          transformationRules: pipelineData.transformationRules.map((t, index) => ({
            targetField: t.targetField,
            ruleType: t.ruleType,
            config: t.config,
            executionOrder: index,
            isEnabled: true,
          })),
          relatedTables: pipelineData.relatedTables.map((rt, index) => ({
            connectionId: pipelineData.sourceConnectionId,
            schemaName: rt.schemaName,
            tableName: rt.tableName,
            joinCondition: {
              [pipelineData.sourceTable]: {
                [rt.joinColumn]: `${rt.tableName}.${rt.referencedColumn}`,
              },
            },
            joinType: rt.joinType,
            isEnabled: true,
            position: index,
          })),
        }),
      });

      if (response.ok) {
        const pipeline = await response.json();
        toast.success("Pipeline created successfully!");
        router.push(`/pipelines/${pipeline.id}`);
      } else {
        const error = await response.json();
        toast.error(error.error || "Failed to create pipeline");
      }
    } catch (error) {
      console.error("Failed to create pipeline:", error);
      toast.error("Failed to create pipeline");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto">
      {/* Progress Steps */}
      <div className="mb-8">
        <div className="flex items-center justify-between">
          {steps.map((step, index) => (
            <div key={step.id} className="flex items-center flex-1">
              <div className="flex flex-col items-center flex-1">
                <div
                  className={`w-10 h-10 rounded-full flex items-center justify-center font-medium ${
                    index <= currentStepIndex
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground"
                  }`}
                >
                  {index + 1}
                </div>
                <div className="text-xs mt-2 text-center hidden sm:block">
                  <div className="font-medium">{step.title}</div>
                </div>
              </div>
              {index < steps.length - 1 && (
                <div
                  className={`h-0.5 flex-1 mx-2 ${
                    index < currentStepIndex ? "bg-primary" : "bg-muted"
                  }`}
                />
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Step Content */}
      <Card>
        <CardHeader>
          <CardTitle>{steps[currentStepIndex].title}</CardTitle>
          <CardDescription>{steps[currentStepIndex].description}</CardDescription>
        </CardHeader>
        <CardContent>
          {currentStep === "details" && (
            <div className="space-y-4">
              <div>
                <Label htmlFor="name">Pipeline Name *</Label>
                <Input
                  id="name"
                  placeholder="e.g., User Sync Pipeline"
                  value={pipelineData.name}
                  onChange={(e) =>
                    setPipelineData({ ...pipelineData, name: e.target.value })
                  }
                />
              </div>
              <div>
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  placeholder="Describe what this pipeline does..."
                  value={pipelineData.description}
                  onChange={(e) =>
                    setPipelineData({ ...pipelineData, description: e.target.value })
                  }
                  rows={3}
                />
              </div>
            </div>
          )}

          {currentStep === "source" && (
            <SourceStep
              connections={connections}
              data={pipelineData}
              onChange={setPipelineData}
            />
          )}

          {currentStep === "relatedTables" && (
            <RelatedTablesStep
              sourceConnectionId={pipelineData.sourceConnectionId}
              sourceSchema={pipelineData.sourceSchema}
              sourceTable={pipelineData.sourceTable}
              relatedTables={pipelineData.relatedTables}
              onChange={(relatedTables) => setPipelineData({ ...pipelineData, relatedTables })}
            />
          )}

          {currentStep === "target" && (
            <TargetStep
              connections={connections}
              data={pipelineData}
              onChange={setPipelineData}
            />
          )}

          {currentStep === "mapping" && (
            <MappingStep
              sourceConnectionId={pipelineData.sourceConnectionId}
              sourceSchema={pipelineData.sourceSchema}
              sourceTable={pipelineData.sourceTable}
              relatedTables={pipelineData.relatedTables}
              targetConnectionId={pipelineData.targetConnectionId}
              targetSchema={pipelineData.targetSchema}
              targetTable={pipelineData.targetTable}
              onMappingsChange={(mappings) => setPipelineData({ ...pipelineData, fieldMappings: mappings })}
            />
          )}

          {currentStep === "transformations" && (
            <TransformationStep
              targetFields={pipelineData.fieldMappings.map((m) => m.targetField)}
              transformations={pipelineData.transformationRules}
              onChange={(transformations) => setPipelineData({ ...pipelineData, transformationRules: transformations })}
            />
          )}

          {currentStep === "review" && (
            <ReviewStep pipelineData={pipelineData} connections={connections} />
          )}

          {/* Navigation Buttons */}
          <div className="flex items-center justify-between mt-6 pt-6 border-t">
            <Button
              variant="outline"
              onClick={handleBack}
              disabled={currentStepIndex === 0 || loading}
            >
              <ChevronLeft className="h-4 w-4 mr-1" />
              Back
            </Button>
            <Button onClick={handleNext} disabled={!canProceed() || loading}>
              {loading
                ? "Creating..."
                : currentStep === "review"
                ? "Create Pipeline"
                : "Continue"}
              <ChevronRight className="h-4 w-4 ml-1" />
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

// Source Selection Step Component
function SourceStep({
  connections,
  data,
  onChange,
}: {
  connections: Array<{ id: string; name: string; type: string }>;
  data: any;
  onChange: (data: any) => void;
}) {
  const [tables, setTables] = useState<Array<{ tableName: string }>>([]);
  const [loadingTables, setLoadingTables] = useState(false);

  const selectedConnection = connections.find((c) => c.id === data.sourceConnectionId);

  const loadTables = async (connectionId: string) => {
    setLoadingTables(true);
    try {
      const response = await fetch(`/api/connections/${connectionId}/schema`);
      if (response.ok) {
        const schema = await response.json();
        setTables(schema);
      }
    } catch (error) {
      console.error("Failed to load tables:", error);
    } finally {
      setLoadingTables(false);
    }
  };

  const handleConnectionChange = (connectionId: string) => {
    onChange({ ...data, sourceConnectionId: connectionId, sourceTable: "" });
    setTables([]);
    loadTables(connectionId);
  };

  return (
    <div className="space-y-4">
      <div>
        <Label>Source Connection *</Label>
        <div className="grid gap-2 mt-2">
          {connections.map((conn) => (
            <button
              key={conn.id}
              onClick={() => handleConnectionChange(conn.id)}
              className={`p-4 border rounded-lg text-left transition-colors ${
                data.sourceConnectionId === conn.id
                  ? "border-primary bg-primary/5"
                  : "hover:bg-muted"
              }`}
            >
              <div className="flex items-center gap-3">
                <span className="text-2xl">
                  {conn.type === "MYSQL" ? "🐬" : conn.type === "POSTGRESQL" ? "🐘" : "💾"}
                </span>
                <div>
                  <div className="font-medium">{conn.name}</div>
                  <div className="text-sm text-muted-foreground">{conn.type}</div>
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>

      {selectedConnection && (
        <>
          <div>
            <Label htmlFor="sourceSchema">Schema</Label>
            <Input
              id="sourceSchema"
              value={data.sourceSchema}
              onChange={(e) =>
                onChange({ ...data, sourceSchema: e.target.value })
              }
            />
          </div>
          <div>
            <Label htmlFor="sourceTable">Table *</Label>
            {loadingTables ? (
              <div className="text-sm text-muted-foreground">Loading tables...</div>
            ) : (
              <select
                id="sourceTable"
                className="w-full p-2 border rounded-md"
                value={data.sourceTable}
                onChange={(e) =>
                  onChange({ ...data, sourceTable: e.target.value })
                }
              >
                <option value="">Select a table...</option>
                {tables.map((table) => (
                  <option key={table.tableName} value={table.tableName}>
                    {table.tableName}
                  </option>
                ))}
              </select>
            )}
          </div>
        </>
      )}
    </div>
  );
}

// Target Selection Step Component
function TargetStep({
  connections,
  data,
  onChange,
}: {
  connections: Array<{ id: string; name: string; type: string }>;
  data: any;
  onChange: (data: any) => void;
}) {
  const [tables, setTables] = useState<Array<{ tableName: string }>>([]);
  const [loadingTables, setLoadingTables] = useState(false);

  const selectedConnection = connections.find((c) => c.id === data.targetConnectionId);

  const loadTables = async (connectionId: string) => {
    setLoadingTables(true);
    try {
      const response = await fetch(`/api/connections/${connectionId}/schema`);
      if (response.ok) {
        const schema = await response.json();
        setTables(schema);
      }
    } catch (error) {
      console.error("Failed to load tables:", error);
    } finally {
      setLoadingTables(false);
    }
  };

  const handleConnectionChange = (connectionId: string) => {
    onChange({ ...data, targetConnectionId: connectionId, targetTable: "" });
    setTables([]);
    loadTables(connectionId);
  };

  return (
    <div className="space-y-4">
      <div>
        <Label>Target Connection *</Label>
        <div className="grid gap-2 mt-2">
          {connections.map((conn) => (
            <button
              key={conn.id}
              onClick={() => handleConnectionChange(conn.id)}
              className={`p-4 border rounded-lg text-left transition-colors ${
                data.targetConnectionId === conn.id
                  ? "border-primary bg-primary/5"
                  : "hover:bg-muted"
              }`}
            >
              <div className="flex items-center gap-3">
                <span className="text-2xl">
                  {conn.type === "MYSQL" ? "🐬" : conn.type === "POSTGRESQL" ? "🐘" : "💾"}
                </span>
                <div>
                  <div className="font-medium">{conn.name}</div>
                  <div className="text-sm text-muted-foreground">{conn.type}</div>
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>

      {selectedConnection && (
        <>
          <div>
            <Label htmlFor="targetSchema">Schema</Label>
            <Input
              id="targetSchema"
              value={data.targetSchema}
              onChange={(e) =>
                onChange({ ...data, targetSchema: e.target.value })
              }
            />
          </div>
          <div>
            <Label htmlFor="targetTable">Table *</Label>
            {loadingTables ? (
              <div className="text-sm text-muted-foreground">Loading tables...</div>
            ) : (
              <select
                id="targetTable"
                className="w-full p-2 border rounded-md"
                value={data.targetTable}
                onChange={(e) =>
                  onChange({ ...data, targetTable: e.target.value })
                }
              >
                <option value="">Select a table...</option>
                {tables.map((table) => (
                  <option key={table.tableName} value={table.tableName}>
                    {table.tableName}
                  </option>
                ))}
              </select>
            )}
          </div>
          <div>
            <Label htmlFor="writeMode">Write Mode</Label>
            <select
              id="writeMode"
              className="w-full p-2 border rounded-md"
              value={data.writeMode}
              onChange={(e) => onChange({ ...data, writeMode: e.target.value })}
            >
              <option value="INSERT">Insert new records</option>
              <option value="UPDATE">Update existing records</option>
              <option value="UPSERT">Insert or update (UPSERT)</option>
              <option value="REPLACE">Replace all data</option>
            </select>
          </div>
        </>
      )}
    </div>
  );
}

// Mapping Step Component
function MappingStep({
  sourceConnectionId,
  sourceSchema,
  sourceTable,
  relatedTables,
  targetConnectionId,
  targetSchema,
  targetTable,
  onMappingsChange,
}: {
  sourceConnectionId: string;
  sourceSchema: string;
  sourceTable: string;
  relatedTables: Array<{
    schemaName: string;
    tableName: string;
    joinColumn: string;
    referencedColumn: string;
    joinType: "INNER" | "LEFT" | "RIGHT";
  }>;
  targetConnectionId: string;
  targetSchema: string;
  targetTable: string;
  onMappingsChange: (mappings: Array<{ sourceField: string; targetField: string; isMapped: boolean }>) => void;
}) {
  return (
    <FieldMappingCanvas
      sourceConnectionId={sourceConnectionId}
      sourceSchema={sourceSchema}
      sourceTable={sourceTable}
      relatedTables={relatedTables}
      targetConnectionId={targetConnectionId}
      targetSchema={targetSchema}
      targetTable={targetTable}
      onMappingsChange={onMappingsChange}
    />
  );
}

// Review Step Component
function ReviewStep({
  pipelineData,
  connections,
}: {
  pipelineData: any;
  connections: Array<{ id: string; name: string; type: string }>;
}) {
  const sourceConnection = connections.find((c) => c.id === pipelineData.sourceConnectionId);
  const targetConnection = connections.find((c) => c.id === pipelineData.targetConnectionId);

  const writeModeLabels: Record<string, string> = {
    INSERT: "Insert new records",
    UPDATE: "Update existing records",
    UPSERT: "Insert or update (UPSERT)",
    REPLACE: "Replace all data",
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="font-medium mb-2">Pipeline Details</h3>
        <div className="bg-muted p-4 rounded-lg">
          <p className="font-medium">{pipelineData.name}</p>
          {pipelineData.description && (
            <p className="text-sm text-muted-foreground mt-1">{pipelineData.description}</p>
          )}
        </div>
      </div>

      <div>
        <h3 className="font-medium mb-2">Data Flow</h3>
        <div className="bg-muted p-4 rounded-lg">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 flex-1">
              <span className="text-2xl">
                {sourceConnection?.type === "MYSQL" ? "🐬" : sourceConnection?.type === "POSTGRESQL" ? "🐘" : "💾"}
              </span>
              <div>
                <div className="font-medium">{sourceConnection?.name}</div>
                <div className="text-sm text-muted-foreground">
                  {pipelineData.sourceSchema}.{pipelineData.sourceTable}
                </div>
              </div>
            </div>
            <div className="text-2xl">→</div>
            <div className="flex items-center gap-2 flex-1">
              <span className="text-2xl">
                {targetConnection?.type === "MYSQL" ? "🐬" : targetConnection?.type === "POSTGRESQL" ? "🐘" : "💾"}
              </span>
              <div>
                <div className="font-medium">{targetConnection?.name}</div>
                <div className="text-sm text-muted-foreground">
                  {pipelineData.targetSchema}.{pipelineData.targetTable}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div>
        <h3 className="font-medium mb-2">Field Mappings</h3>
        <div className="bg-muted p-4 rounded-lg">
          <p className="text-sm mb-2">{pipelineData.fieldMappings.length} fields mapped</p>
          <div className="space-y-1">
            {pipelineData.fieldMappings.slice(0, 5).map((m: any, i: number) => (
              <div key={i} className="text-sm flex justify-between">
                <span>{m.sourceField}</span>
                <span className="text-muted-foreground">→</span>
                <span>{m.targetField}</span>
              </div>
            ))}
            {pipelineData.fieldMappings.length > 5 && (
              <p className="text-sm text-muted-foreground">
                ...and {pipelineData.fieldMappings.length - 5} more
              </p>
            )}
          </div>
        </div>
      </div>

      {pipelineData.transformationRules.length > 0 && (
        <div>
          <h3 className="font-medium mb-2">Transformations</h3>
          <div className="bg-muted p-4 rounded-lg">
            <p className="text-sm mb-2">{pipelineData.transformationRules.length} transformations</p>
            <div className="space-y-1">
              {pipelineData.transformationRules.map((t: any, i: number) => (
                <div key={i} className="text-sm">
                  <span className="font-medium">{t.targetField}</span>: {t.ruleType}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <div>
        <h3 className="font-medium mb-2">Settings</h3>
        <div className="bg-muted p-4 rounded-lg text-sm space-y-1">
          <p>Write Mode: <span className="font-medium">{writeModeLabels[pipelineData.writeMode] || pipelineData.writeMode}</span></p>
        </div>
      </div>
    </div>
  );
}

// Transformation Step Component
function TransformationStep({
  targetFields,
  transformations,
  onChange,
}: {
  targetFields: string[];
  transformations: Array<{ targetField: string; ruleType: string; config: Record<string, any> }>;
  onChange: (transformations: Array<{ targetField: string; ruleType: string; config: Record<string, any> }>) => void;
}) {
  // Add missing properties to transformations before passing to TransformationBuilder
  const fullTransformations = transformations.map((t, index) => ({
    ...t,
    id: `transform-${index}`,
    executionOrder: index,
    isEnabled: true,
    ruleType: t.ruleType as any, // Cast to any to avoid type checking issues
  }));

  const handleChange = (newTransformations: any[]) => {
    // Strip the extra properties when passing back
    onChange(newTransformations.map(({ targetField, ruleType, config }) => ({ targetField, ruleType, config })));
  };

  return (
    <TransformationBuilder
      targetFields={targetFields}
      transformations={fullTransformations}
      onChange={handleChange}
    />
  );
}

// Related Tables Step Component
function RelatedTablesStep({
  sourceConnectionId,
  sourceSchema,
  sourceTable,
  relatedTables,
  onChange,
}: {
  sourceConnectionId: string;
  sourceSchema: string;
  sourceTable: string;
  relatedTables: Array<{
    schemaName: string;
    tableName: string;
    joinColumn: string;
    referencedColumn: string;
    joinType: "INNER" | "LEFT" | "RIGHT";
  }>;
  onChange: (relatedTables: Array<{
    schemaName: string;
    tableName: string;
    joinColumn: string;
    referencedColumn: string;
    joinType: "INNER" | "LEFT" | "RIGHT";
  }>) => void;
}) {
  return (
    <RelatedTablesSelector
      sourceConnectionId={sourceConnectionId}
      sourceSchema={sourceSchema}
      sourceTable={sourceTable}
      value={relatedTables}
      onChange={onChange}
    />
  );
}
