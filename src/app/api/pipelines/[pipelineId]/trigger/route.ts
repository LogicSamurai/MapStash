import { NextRequest, NextResponse } from 'next/server';
import { getPipelineSchedulerService } from '@/server/services/pipeline-scheduler.service';

// POST /api/pipelines/:pipelineId/trigger
// Trigger manual execution of a pipeline
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ pipelineId: string }> }
) {
  try {
    const { pipelineId } = await params;

    console.log(`[Pipeline Trigger] Manual trigger requested for pipeline ${pipelineId}`);

    const scheduler = getPipelineSchedulerService();
    const result = await scheduler.triggerPipeline(pipelineId);

    if (!result.success) {
      return NextResponse.json(
        {
          error: result.message,
        },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      message: result.message,
      runId: result.runId,
    });

  } catch (error: any) {
    console.error('Failed to trigger pipeline:', error);

    return NextResponse.json(
      {
        error: 'Failed to trigger pipeline',
        details: error.message,
      },
      { status: 500 }
    );
  }
}
