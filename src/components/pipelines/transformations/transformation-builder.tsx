"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Plus, Trash2, Wand2 } from "lucide-react";
import { TransformationType } from "@prisma/client";

interface TransformationRule {
  id: string;
  targetField: string;
  ruleType: TransformationType;
  config: Record<string, any>;
  executionOrder: number;
  isEnabled: boolean;
}

interface TransformationBuilderProps {
  targetFields: string[];
  transformations: TransformationRule[];
  onChange: (transformations: TransformationRule[]) => void;
}

const TRANSFORMATION_TYPES: Record<TransformationType, { label: string; description: string; needsConfig: boolean }> = {
  RENAME: { label: "Rename", description: "Give the field a new name", needsConfig: true },
  TYPE_CAST: { label: "Change Data Type", description: "Convert to a different data type", needsConfig: true },
  DATE_FORMAT: { label: "Format Date", description: "Parse or reformat dates", needsConfig: true },
  STRING_SPLIT: { label: "Split Text", description: "Split text into multiple values", needsConfig: true },
  STRING_MERGE: { label: "Merge Text", description: "Combine multiple fields into one", needsConfig: true },
  TRIM: { label: "Remove Spaces", description: "Remove leading/trailing spaces", needsConfig: false },
  LOWERCASE: { label: "Lowercase", description: "Convert to lowercase", needsConfig: false },
  UPPERCASE: { label: "Uppercase", description: "Convert to UPPERCASE", needsConfig: false },
  HASH: { label: "Hash (One-way)", description: "Hash the value (cannot be reversed)", needsConfig: false },
  ENCRYPT: { label: "Encrypt", description: "Encrypt the value (can be decrypted)", needsConfig: false },
  DECRYPT: { label: "Decrypt", description: "Decrypt an encrypted value", needsConfig: false },
  SUBSTITUTE: { label: "Find & Replace", description: "Replace specific text", needsConfig: true },
  REGEX_REPLACE: { label: "Regex Replace", description: "Replace using regular expressions", needsConfig: true },
  CONDITIONAL: { label: "Conditional Logic", description: "If/then/else logic", needsConfig: true },
  CUSTOM_SQL: { label: "Custom Expression", description: "Use SQL expressions", needsConfig: true },
  LOOKUP: { label: "Lookup Value", description: "Get value from another table", needsConfig: true },
};

export function TransformationBuilder({
  targetFields,
  transformations,
  onChange,
}: TransformationBuilderProps) {
  const [newRule, setNewRule] = useState<Partial<TransformationRule>>({
    ruleType: TransformationType.TRIM,
    isEnabled: true,
    config: {},
  });

  const addTransformation = () => {
    if (!newRule.targetField) return;

    const rule: TransformationRule = {
      id: `transform-${Date.now()}`,
      targetField: newRule.targetField,
      ruleType: newRule.ruleType!,
      config: newRule.config || {},
      executionOrder: transformations.length,
      isEnabled: newRule.isEnabled ?? true,
    };

    onChange([...transformations, rule]);
    setNewRule({
      ruleType: TransformationType.TRIM,
      isEnabled: true,
      config: {},
    });
  };

  const removeTransformation = (id: string) => {
    onChange(transformations.filter((t) => t.id !== id));
  };

  const updateTransformation = (id: string, updates: Partial<TransformationRule>) => {
    onChange(
      transformations.map((t) => (t.id === id ? { ...t, ...updates } : t))
    );
  };

  const renderConfigInput = (ruleType: TransformationType, config: Record<string, any>, onChange: (config: Record<string, any>) => void) => {
    const typeConfig = TRANSFORMATION_TYPES[ruleType];

    switch (ruleType) {
      case TransformationType.RENAME:
        return (
          <div className="space-y-2">
            <Label>New Name</Label>
            <Input
              placeholder="new_field_name"
              value={config.newName || ""}
              onChange={(e) => onChange({ ...config, newName: e.target.value })}
            />
          </div>
        );

      case TransformationType.TYPE_CAST:
        return (
          <div className="space-y-2">
            <Label>Target Type</Label>
            <Select
              value={config.targetType || ""}
              onValueChange={(value) => onChange({ ...config, targetType: value })}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select data type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="string">String</SelectItem>
                <SelectItem value="integer">Integer</SelectItem>
                <SelectItem value="float">Float/Decimal</SelectItem>
                <SelectItem value="boolean">Boolean</SelectItem>
                <SelectItem value="date">Date</SelectItem>
                <SelectItem value="datetime">DateTime</SelectItem>
              </SelectContent>
            </Select>
          </div>
        );

      case TransformationType.DATE_FORMAT:
        return (
          <div className="space-y-2">
            <Label>Format String</Label>
            <Input
              placeholder="YYYY-MM-DD HH:mm:ss"
              value={config.format || ""}
              onChange={(e) => onChange({ ...config, format: e.target.value })}
            />
            <p className="text-xs text-muted-foreground">
              Common formats: YYYY-MM-DD, MM/DD/YYYY, ISO8601
            </p>
          </div>
        );

      case TransformationType.STRING_SPLIT:
        return (
          <div className="space-y-2">
            <Label>Delimiter</Label>
            <Input
              placeholder=","
              value={config.delimiter || ""}
              onChange={(e) => onChange({ ...config, delimiter: e.target.value })}
            />
          </div>
        );

      case TransformationType.STRING_MERGE:
        return (
          <div className="space-y-2">
            <Label>Fields to Merge</Label>
            <Input
              placeholder="first_name,last_name"
              value={config.fields || ""}
              onChange={(e) => onChange({ ...config, fields: e.target.value })}
            />
            <Label>Separator</Label>
            <Input
              placeholder=" "
              value={config.separator || ""}
              onChange={(e) => onChange({ ...config, separator: e.target.value })}
            />
          </div>
        );

      case TransformationType.SUBSTITUTE:
        return (
          <div className="space-y-2">
            <Label>Find</Label>
            <Input
              placeholder="old value"
              value={config.find || ""}
              onChange={(e) => onChange({ ...config, find: e.target.value })}
            />
            <Label>Replace With</Label>
            <Input
              placeholder="new value"
              value={config.replace || ""}
              onChange={(e) => onChange({ ...config, replace: e.target.value })}
            />
          </div>
        );

      case TransformationType.REGEX_REPLACE:
        return (
          <div className="space-y-2">
            <Label>Pattern</Label>
            <Input
              placeholder="\d{3}-\d{3}-\d{4}"
              value={config.pattern || ""}
              onChange={(e) => onChange({ ...config, pattern: e.target.value })}
            />
            <Label>Replacement</Label>
            <Input
              placeholder="$1-$2-$3"
              value={config.replacement || ""}
              onChange={(e) => onChange({ ...config, replacement: e.target.value })}
            />
          </div>
        );

      case TransformationType.CONDITIONAL:
        return (
          <div className="space-y-2">
            <Label>Condition</Label>
            <Textarea
              placeholder="field_name = 'value'"
              value={config.condition || ""}
              onChange={(e) => onChange({ ...config, condition: e.target.value })}
            />
            <Label>Then Value</Label>
            <Input
              placeholder="true value"
              value={config.thenValue || ""}
              onChange={(e) => onChange({ ...config, thenValue: e.target.value })}
            />
            <Label>Else Value</Label>
            <Input
              placeholder="false value"
              value={config.elseValue || ""}
              onChange={(e) => onChange({ ...config, elseValue: e.target.value })}
            />
          </div>
        );

      case TransformationType.CUSTOM_SQL:
        return (
          <div className="space-y-2">
            <Label>SQL Expression</Label>
            <Textarea
              placeholder="CONCAT(first_name, ' ', last_name)"
              value={config.expression || ""}
              onChange={(e) => onChange({ ...config, expression: e.target.value })}
            />
          </div>
        );

      default:
        return (
          <p className="text-sm text-muted-foreground">
            {typeConfig.description}
          </p>
        );
    }
  };

  return (
    <div className="space-y-4">
      {/* Existing Transformations */}
      {transformations.length > 0 && (
        <div className="space-y-3">
          {transformations.map((rule) => (
            <Card key={rule.id}>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle className="text-sm">
                      {rule.targetField} → {TRANSFORMATION_TYPES[rule.ruleType].label}
                    </CardTitle>
                    <CardDescription className="text-xs">
                      {TRANSFORMATION_TYPES[rule.ruleType].description}
                    </CardDescription>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => removeTransformation(rule.id)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </CardHeader>
              {TRANSFORMATION_TYPES[rule.ruleType].needsConfig && (
                <CardContent>
                  {renderConfigInput(
                    rule.ruleType,
                    rule.config,
                    (newConfig) => updateTransformation(rule.id, { config: newConfig })
                  )}
                </CardContent>
              )}
            </Card>
          ))}
        </div>
      )}

      {/* Add New Transformation */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Wand2 className="h-5 w-5" />
            Add Transformation
          </CardTitle>
          <CardDescription>
            Add data transformations to clean or modify your data
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Target Field</Label>
              <Select
                value={newRule.targetField}
                onValueChange={(value) => setNewRule({ ...newRule, targetField: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select field to transform" />
                </SelectTrigger>
                <SelectContent>
                  {targetFields.map((field) => (
                    <SelectItem key={field} value={field}>
                      {field}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Transformation Type</Label>
              <Select
                value={newRule.ruleType}
                onValueChange={(value) =>
                  setNewRule({ ...newRule, ruleType: value as TransformationType })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(TRANSFORMATION_TYPES).map(([type, config]) => (
                    <SelectItem key={type} value={type}>
                      {config.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {newRule.ruleType && TRANSFORMATION_TYPES[newRule.ruleType].needsConfig && (
            <div className="border rounded-lg p-4 bg-muted/50">
              {renderConfigInput(
                newRule.ruleType!,
                newRule.config || {},
                (config) => setNewRule({ ...newRule, config })
              )}
            </div>
          )}

          <Button onClick={addTransformation} disabled={!newRule.targetField}>
            <Plus className="h-4 w-4 mr-2" />
            Add Transformation
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
