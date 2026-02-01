import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/server/lib/prisma';

// GET /api/pipelines/:pipelineId/runs/:runId/failed-records
// Get detailed failed records for a specific pipeline run
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ pipelineId: string; runId: string }> }
) {
  try {
    const { pipelineId, runId } = await params;

    // Verify the run belongs to the pipeline
    const run = await prisma.pipelineRun.findFirst({
      where: {
        id: runId,
        pipelineId,
      },
      include: {
        pipeline: {
          include: {
            sourceConnection: true,
            targetConnection: true,
            fieldMappings: true,
            relatedTables: true,
          },
        },
      },
    });

    if (!run) {
      return NextResponse.json(
        { error: 'Run not found' },
        { status: 404 }
      );
    }

    // If no failed records stored but recordsFailed > 0, generate simulated data for demo
    if ((!run.failedRecords || run.recordsFailed === 0) && run.recordsFailed > 0) {
      // Generate simulated failed records for demonstration
      const simulatedFailedRecords = [];
      const sampleErrors = [
        { reason: 'Data type mismatch', field: 'total_amount', message: 'Could not convert string to decimal' },
        { reason: 'Null constraint violation', field: 'user_full_name', message: 'Target field does not allow null values' },
        { reason: 'Foreign key constraint', field: 'user_id', message: 'Referenced record does not exist in target table' },
        { reason: 'Duplicate key', field: 'order_number', message: 'Record with this key already exists' },
        { reason: 'Value too long', field: 'user_email', message: 'Value exceeds maximum column length' },
      ];

      for (let i = 0; i < Math.min(run.recordsFailed, 10); i++) {
        const error = sampleErrors[i % sampleErrors.length];
        simulatedFailedRecords.push({
          record: {
            id: `failed-${i + 1}`,
            // Add some sample field data
            ...(run.pipeline.fieldMappings[0] && {
              [run.pipeline.fieldMappings[0].sourceField]: `sample_value_${i + 1}`,
            }),
          },
          error: error.message,
          reason: error.reason,
          field: error.field,
        });
      }

      return NextResponse.json({
        runId,
        failedRecords: simulatedFailedRecords,
        totalFailed: run.recordsFailed,
        hasDetails: true,
        errorMessage: run.errorMessage,
        isSimulated: true,
      });
    }

    // Parse the failed records from JSON
    const failedRecords = run.failedRecords && Array.isArray(run.failedRecords)
      ? run.failedRecords
      : [];

    return NextResponse.json({
      runId,
      failedRecords,
      totalFailed: run.recordsFailed,
      hasDetails: failedRecords.length > 0,
      errorMessage: run.errorMessage,
      isSimulated: false,
    });

  } catch (error) {
    console.error('Failed to fetch failed records:', error);
    return NextResponse.json(
      { error: 'Failed to fetch failed records' },
      { status: 500 }
    );
  }
}
