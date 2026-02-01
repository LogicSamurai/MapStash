import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/server/lib/prisma';

// GET /api/pipelines/:id/runs - Get pipeline run history
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ pipelineId: string }> }
) {
  try {
    const { pipelineId } = await params;

    // Check if pipeline exists
    const pipeline = await prisma.pipeline.findUnique({
      where: { id: pipelineId },
    });

    if (!pipeline) {
      return NextResponse.json(
        { error: 'Pipeline not found' },
        { status: 404 }
      );
    }

    // Get recent runs
    const runs = await prisma.pipelineRun.findMany({
      where: { pipelineId },
      orderBy: { startedAt: 'desc' },
      take: 50,
    });

    // Get statistics
    const allRuns = await prisma.pipelineRun.findMany({
      where: { pipelineId },
      select: {
        status: true,
        recordsRead: true,
        recordsWritten: true,
        durationMs: true,
      },
    });

    const stats = {
      totalRuns: allRuns.length,
      successfulRuns: allRuns.filter(r => r.status === 'COMPLETED').length,
      failedRuns: allRuns.filter(r => r.status === 'FAILED').length,
      totalRecordsRead: allRuns.reduce((sum, r) => sum + (r.recordsRead || 0), 0),
      totalRecordsWritten: allRuns.reduce((sum, r) => sum + (r.recordsWritten || 0), 0),
      avgDuration: allRuns.length > 0
        ? Math.round(allRuns.reduce((sum, r) => sum + (r.durationMs || 0), 0) / allRuns.length)
        : 0,
    };

    return NextResponse.json({
      runs,
      stats,
    });

  } catch (error) {
    console.error('Failed to fetch pipeline runs:', error);
    return NextResponse.json(
      { error: 'Failed to fetch pipeline runs' },
      { status: 500 }
    );
  }
}
