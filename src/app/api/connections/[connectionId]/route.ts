import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/server/lib/prisma';

// DELETE /api/connections/:id - Delete a connection
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ connectionId: string }> }
) {
  try {
    const { connectionId } = await params;

    // Check if connection is used in any pipelines
    const pipelineCount = await prisma.pipeline.count({
      where: {
        OR: [
          { sourceConnectionId: connectionId },
          { targetConnectionId: connectionId },
        ],
      },
    });

    if (pipelineCount > 0) {
      return NextResponse.json(
        {
          error: `Cannot delete connection: it is being used by ${pipelineCount} pipeline(s). Please delete the pipelines first.`
        },
        { status: 400 }
      );
    }

    // Delete the credential and connection (cascade delete)
    await prisma.connection.delete({
      where: { id: connectionId },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Failed to delete connection:', error);
    return NextResponse.json(
      { error: 'Failed to delete connection' },
      { status: 500 }
    );
  }
}
