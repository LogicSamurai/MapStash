import { AppHeader } from "@/components/layout/app-header";
import { PipelineWizardClient } from "@/components/pipelines/pipeline-wizard-client";

export default function NewPipelinePage() {
  return (
    <div className="min-h-screen">
      <AppHeader />
      <main className="container py-8">
        <PipelineWizardClient />
      </main>
    </div>
  );
}
