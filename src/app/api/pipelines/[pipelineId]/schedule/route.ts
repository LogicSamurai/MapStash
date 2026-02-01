import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import prisma from '@/server/lib/prisma';
import { getPipelineSchedulerService } from '@/server/services/pipeline-scheduler.service';

// GET /api/pipelines/:pipelineId/schedule
// Get pipeline schedule
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ pipelineId: string }> }
) {
  try {
    const { pipelineId } = await params;

    const pipeline = await prisma.pipeline.findUnique({
      where: { id: pipelineId },
      select: {
        id: true,
        name: true,
        schedule: true,
        nextRunAt: true,
        status: true,
      },
    });

    if (!pipeline) {
      return NextResponse.json(
        { error: 'Pipeline not found' },
        { status: 404 }
      );
    }

    const scheduler = getPipelineSchedulerService();
    const status = scheduler.getStatus();

    const isScheduled = status.pipelines.includes(pipelineId);

    return NextResponse.json({
      pipelineId: pipeline.id,
      pipelineName: pipeline.name,
      schedule: pipeline.schedule,
      nextRunAt: pipeline.nextRunAt,
      isActive: pipeline.status === 'ACTIVE',
      isCurrentlyScheduled: isScheduled,
      schedulerStatus: status,
    });

  } catch (error: any) {
    console.error('Failed to get pipeline schedule:', error);

    return NextResponse.json(
      {
        error: 'Failed to get pipeline schedule',
        details: error.message,
      },
      { status: 500 }
    );
  }
}

// PUT /api/pipelines/:pipelineId/schedule
// Update pipeline schedule
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ pipelineId: string }> }
) {
  try {
    const { pipelineId } = await params;
    const body = await request.json();

    const { cron, intervalMinutes, enabled } = body;

    // Validate input
    if (!cron && !intervalMinutes && enabled !== false) {
      return NextResponse.json(
        { error: 'Either cron expression or intervalMinutes must be provided' },
        { status: 400 }
      );
    }

    // Fetch pipeline
    const pipeline = await prisma.pipeline.findUnique({
      where: { id: pipelineId },
    });

    if (!pipeline) {
      return NextResponse.json(
        { error: 'Pipeline not found' },
        { status: 404 }
      );
    }

    // Update pipeline schedule
    const scheduleData: any = {};
    if (cron) scheduleData.cron = cron;
    if (intervalMinutes) scheduleData.intervalMinutes = intervalMinutes;
    if (enabled !== undefined) scheduleData.enabled = enabled;

    const updatedPipeline = await prisma.pipeline.update({
      where: { id: pipelineId },
      data: {
        schedule: Object.keys(scheduleData).length > 0 ? scheduleData : null,
        status: (enabled === false || (!cron && !intervalMinutes)) ? 'PAUSED' : 'ACTIVE',
      },
    });

    // Update scheduler
    const scheduler = getPipelineSchedulerService();

    if (enabled !== false && (cron || intervalMinutes)) {
      await scheduler.schedulePipeline(pipelineId, scheduleData);
    } else {
      scheduler.unschedulePipeline(pipelineId);
    }

    return NextResponse.json({
      success: true,
      pipeline: updatedPipeline,
      message: 'Pipeline schedule updated successfully',
    });

  } catch (error: any) {
    console.error('Failed to update pipeline schedule:', error);

    return NextResponse.json(
      {
        error: 'Failed to update pipeline schedule',
        details: error.message,
      },
      { status: 500 }
    );
  }
}

// DELETE /api/pipelines/:pipelineId/schedule
// Remove pipeline schedule
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ pipelineId: string }> }
) {
  try {
    const { pipelineId } = await params;

    // Update pipeline
    const pipeline = await prisma.pipeline.update({
      where: { id: pipelineId },
      data: {
        schedule: Prisma.JsonNull,
        nextRunAt: null,
      },
    });

    // Unschedule in scheduler
    const scheduler = getPipelineSchedulerService();
    scheduler.unschedulePipeline(pipelineId);

    return NextResponse.json({
      success: true,
      pipeline,
      message: 'Pipeline schedule removed successfully',
    });

  } catch (error: any) {
    console.error('Failed to remove pipeline schedule:', error);

    return NextResponse.json(
      {
        error: 'Failed to remove pipeline schedule',
        details: error.message,
      },
      { status: 500 }
    );
  }
}
