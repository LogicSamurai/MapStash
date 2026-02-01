import { NextRequest, NextResponse } from 'next/server';
import { getPipelineValidationService } from '@/server/services/pipeline-validation.service';

// POST /api/pipelines/:pipelineId/validate
// Validate a pipeline before execution
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ pipelineId: string }> }
) {
  try {
    const { pipelineId } = await params;

    console.log(`[Pipeline Validation] Starting validation for pipeline ${pipelineId}`);

    const validationService = getPipelineValidationService();
    const result = await validationService.validatePipeline(pipelineId);

    console.log(`[Pipeline Validation] Validation complete: ${result.summary}`);

    return NextResponse.json({
      success: result.isValid,
      valid: result.isValid,
      summary: result.summary,
      errors: result.errors,
      warnings: result.warnings,
      canExecute: result.isValid,
    });

  } catch (error: any) {
    console.error('Pipeline validation failed:', error);

    return NextResponse.json(
      {
        success: false,
        valid: false,
        error: 'Validation failed',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

// GET /api/pipelines/:pipelineId/validate
// Get validation result (same as POST, for convenience)
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ pipelineId: string }> }
) {
  return POST(request, { params });
}
