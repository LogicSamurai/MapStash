import { NextRequest, NextResponse } from 'next/server';
import { getPipelineSchedulerService } from '@/server/services/pipeline-scheduler.service';

// GET /api/scheduler/status
// Get scheduler status
export async function GET(request: NextRequest) {
  try {
    const scheduler = getPipelineSchedulerService();
    const status = scheduler.getStatus();

    return NextResponse.json({
      running: true,
      ...status,
    });

  } catch (error: any) {
    console.error('Failed to get scheduler status:', error);

    return NextResponse.json(
      {
        error: 'Failed to get scheduler status',
        details: error.message,
      },
      { status: 500 }
    );
  }
}
