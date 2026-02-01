import { AppHeader } from "@/components/layout/app-header";
import { PipelineEditForm } from "@/components/pipelines/pipeline-edit-form";
import { notFound } from "next/navigation";
import prisma from "@/server/lib/prisma";

export default async function EditPipelinePage({
  params,
}: {
  params: Promise<{ pipelineId: string }>;
}) {
  const { pipelineId } = await params;

  const pipeline = await prisma.pipeline.findUnique({
    where: { id: pipelineId },
    include: {
      sourceConnection: {
        select: {
          id: true,
          name: true,
          type: true,
        },
      },
      targetConnection: {
        select: {
          id: true,
          name: true,
          type: true,
        },
      },
      fieldMappings: {
        orderBy: { position: 'asc' },
      },
      transformationRules: {
        orderBy: { executionOrder: 'asc' },
      },
      relatedTables: {
        orderBy: { position: 'asc' },
      },
    },
  });

  if (!pipeline) {
    notFound();
  }

  // Transform pipeline data to match component props
  const transformedPipeline = {
    ...pipeline,
    transformationRules: pipeline.transformationRules.map((rule) => ({
      id: rule.id,
      targetField: rule.targetField,
      ruleType: rule.ruleType,
      config: rule.config as Record<string, any> | null,
    })),
  };

  return (
    <div className="min-h-screen">
      <AppHeader />
      <main className="container py-8 max-w-4xl">
        <PipelineEditForm pipeline={transformedPipeline} />
      </main>
    </div>
  );
}
