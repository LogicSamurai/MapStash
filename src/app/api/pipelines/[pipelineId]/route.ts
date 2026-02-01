import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/server/lib/prisma';

// GET /api/pipelines/:id - Get single pipeline
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ pipelineId: string }> }
) {
  try {
    const { pipelineId } = await params;
    const pipeline = await prisma.pipeline.findUnique({
      where: { id: pipelineId },
      include: {
        sourceConnection: {
          select: {
            id: true,
            name: true,
            type: true,
            host: true,
            port: true,
            database: true,
          },
        },
        targetConnection: {
          select: {
            id: true,
            name: true,
            type: true,
            host: true,
            port: true,
            database: true,
          },
        },
        fieldMappings: {
          orderBy: {
            position: 'asc',
          },
        },
        transformationRules: {
          orderBy: {
            executionOrder: 'asc',
          },
        },
        relatedTables: {
          orderBy: {
            position: 'asc',
          },
        },
        runs: {
          orderBy: {
            startedAt: 'desc',
          },
          take: 10,
        },
      },
    });

    if (!pipeline) {
      return NextResponse.json(
        { error: 'Pipeline not found' },
        { status: 404 }
      );
    }

    return NextResponse.json(pipeline);
  } catch (error) {
    console.error('Failed to fetch pipeline:', error);
    return NextResponse.json(
      { error: 'Failed to fetch pipeline' },
      { status: 500 }
    );
  }
}

// PUT /api/pipelines/:id - Update pipeline
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ pipelineId: string }> }
) {
  try {
    const { pipelineId } = await params;
    const body = await request.json();

    // Update pipeline basic info
    const pipeline = await prisma.pipeline.update({
      where: { id: pipelineId },
      data: {
        name: body.name,
        description: body.description,
        sourceConnectionId: body.sourceConnectionId,
        sourceSchema: body.sourceSchema,
        sourceTable: body.sourceTable,
        sourceQuery: body.sourceQuery,
        targetConnectionId: body.targetConnectionId,
        targetSchema: body.targetSchema,
        targetTable: body.targetTable,
        writeMode: body.writeMode,
        schedule: body.schedule,
        batchConfig: body.batchConfig,
        errorHandling: body.errorHandling,
        status: body.status,
      },
      include: {
        sourceConnection: true,
        targetConnection: true,
        fieldMappings: true,
        transformationRules: true,
        relatedTables: true,
      },
    });

    return NextResponse.json(pipeline);
  } catch (error) {
    console.error('Failed to update pipeline:', error);
    return NextResponse.json(
      { error: 'Failed to update pipeline' },
      { status: 500 }
    );
  }
}

// DELETE /api/pipelines/:id - Delete pipeline
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ pipelineId: string }> }
) {
  try {
    const { pipelineId } = await params;
    await prisma.pipeline.delete({
      where: { id: pipelineId },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Failed to delete pipeline:', error);
    return NextResponse.json(
      { error: 'Failed to delete pipeline' },
      { status: 500 }
    );
  }
}
