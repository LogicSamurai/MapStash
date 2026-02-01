import { NextResponse } from 'next/server';
import prisma from '@/server/lib/prisma';

// GET /api/dashboard/stats - Get dashboard statistics
export async function GET() {
  try {
    // Get counts
    const [connectionCount, pipelineCount, runCount] = await Promise.all([
      prisma.connection.count(),
      prisma.pipeline.count(),
      prisma.pipelineRun.count(),
    ]);

    // Get pipeline status breakdown
    const pipelineStatusCounts = await prisma.pipeline.groupBy({
      by: ['status'],
      _count: {
        status: true,
      },
    });

    const statusCounts = Object.fromEntries(
      pipelineStatusCounts.map((item) => [item.status, item._count.status])
    );

    // Get recent runs
    const recentRuns = await prisma.pipelineRun.findMany({
      take: 5,
      orderBy: { startedAt: 'desc' },
      include: {
        pipeline: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    // Calculate records per day (last 30 days)
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const recentRunsWithRecords = await prisma.pipelineRun.findMany({
      where: {
        startedAt: {
          gte: thirtyDaysAgo,
        },
        status: 'COMPLETED',
      },
      select: {
        recordsWritten: true,
      },
    });

    const totalRecords = recentRunsWithRecords.reduce(
      (sum, run) => sum + (run.recordsWritten || 0),
      0
    );

    const recordsPerDay = totalRecords / 30;

    return NextResponse.json({
      connections: connectionCount,
      pipelines: {
        total: pipelineCount,
        active: statusCounts.ACTIVE || 0,
        draft: statusCounts.DRAFT || 0,
        paused: statusCounts.PAUSED || 0,
        error: statusCounts.ERROR || 0,
      },
      recordsPerDay: Math.round(recordsPerDay),
      recentRuns: recentRuns.map((run) => ({
        id: run.id,
        pipelineId: run.pipeline.id,
        pipelineName: run.pipeline.name,
        status: run.status,
        startedAt: run.startedAt,
        completedAt: run.completedAt,
        durationMs: run.durationMs,
        recordsWritten: run.recordsWritten,
        errorMessage: run.errorMessage,
      })),
    });
  } catch (error) {
    console.error('Failed to fetch dashboard stats:', error);
    return NextResponse.json(
      { error: 'Failed to fetch dashboard stats' },
      { status: 500 }
    );
  }
}
