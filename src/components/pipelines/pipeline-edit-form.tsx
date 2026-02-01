"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ArrowLeft, Loader2 } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { WriteMode } from "@prisma/client";

interface PipelineEditFormProps {
  pipeline: {
    id: string;
    name: string;
    description: string | null;
    sourceConnectionId: string;
    sourceSchema: string;
    sourceTable: string;
    targetConnectionId: string;
    targetSchema: string;
    targetTable: string;
    writeMode: WriteMode;
    sourceConnection: {
      id: string;
      name: string;
      type: string;
    };
    targetConnection: {
      id: string;
      name: string;
      type: string;
    };
    fieldMappings: Array<{
      id: string;
      sourceField: string;
      targetField: string;
      sourceTable: string;
    }>;
    transformationRules: Array<{
      id: string;
      targetField: string;
      ruleType: string;
      config: Record<string, any> | null;
    }>;
  };
}

export function PipelineEditForm({ pipeline }: PipelineEditFormProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const [formData, setFormData] = useState({
    name: pipeline.name,
    description: pipeline.description || "",
  });

  const handleSubmit = async (e: { preventDefault: () => void }) => {
    e.preventDefault();
    setLoading(true);

    try {
      const response = await fetch(`/api/pipelines/${pipeline.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      if (response.ok) {
        toast.success("Pipeline updated successfully!");
        router.push(`/pipelines/${pipeline.id}`);
      } else {
        const error = await response.json();
        toast.error(error.error || "Failed to update pipeline");
      }
    } catch (error) {
      console.error("Failed to update pipeline:", error);
      toast.error("Failed to update pipeline");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Link href={`/pipelines/${pipeline.id}`}>
          <Button variant="ghost" size="sm">
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Pipeline
          </Button>
        </Link>
        <div>
          <h1 className="text-3xl font-bold">Edit Pipeline</h1>
          <p className="text-muted-foreground">Update pipeline configuration</p>
        </div>
      </div>

      {/* Basic Info Form */}
      <form onSubmit={handleSubmit}>
        <Card>
          <CardHeader>
            <CardTitle>Pipeline Details</CardTitle>
            <CardDescription>Update the basic information for this pipeline</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="name">Pipeline Name</Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g., User Sync Pipeline"
                required
              />
            </div>
            <div>
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Describe what this pipeline does..."
                rows={3}
              />
            </div>
          </CardContent>
        </Card>

        {/* Source & Target Info */}
        <Card className="mt-6">
          <CardHeader>
            <CardTitle>Data Flow</CardTitle>
            <CardDescription>
              Source and target connections cannot be changed after creation
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-4 p-4 bg-muted rounded-lg">
              <div className="flex-1">
                <p className="text-sm text-muted-foreground">Source</p>
                <p className="font-medium">{pipeline.sourceConnection.name}</p>
                <p className="text-sm text-muted-foreground">
                  {pipeline.sourceSchema}.{pipeline.sourceTable}
                </p>
              </div>
              <div className="text-2xl">→</div>
              <div className="flex-1">
                <p className="text-sm text-muted-foreground">Target</p>
                <p className="font-medium">{pipeline.targetConnection.name}</p>
                <p className="text-sm text-muted-foreground">
                  {pipeline.targetSchema}.{pipeline.targetTable}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Field Mappings Summary */}
        <Card className="mt-6">
          <CardHeader>
            <CardTitle>Field Mappings</CardTitle>
            <CardDescription>
              {pipeline.fieldMappings.length} fields mapped
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {pipeline.fieldMappings.slice(0, 5).map((mapping) => (
                <div
                  key={mapping.id}
                  className="flex items-center justify-between p-3 border rounded-lg"
                >
                  <div className="flex items-center gap-4 flex-1">
                    <div className="flex-1">
                      <span className="text-sm text-muted-foreground">Source</span>
                      <p className="font-medium">{mapping.sourceField}</p>
                    </div>
                    <div className="text-muted-foreground">→</div>
                    <div className="flex-1">
                      <span className="text-sm text-muted-foreground">Target</span>
                      <p className="font-medium">{mapping.targetField}</p>
                    </div>
                  </div>
                </div>
              ))}
              {pipeline.fieldMappings.length > 5 && (
                <p className="text-sm text-muted-foreground text-center py-2">
                  ...and {pipeline.fieldMappings.length - 5} more mappings
                </p>
              )}
            </div>
            <p className="text-sm text-muted-foreground mt-4">
              To modify field mappings, please delete and recreate the pipeline.
            </p>
          </CardContent>
        </Card>

        {/* Actions */}
        <div className="flex gap-4 mt-6">
          <Button type="submit" disabled={loading}>
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Saving...
              </>
            ) : (
              "Save Changes"
            )}
          </Button>
          <Link href={`/pipelines/${pipeline.id}`}>
            <Button type="button" variant="outline">
              Cancel
            </Button>
          </Link>
        </div>
      </form>
    </div>
  );
}
