import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticationService } from '@/server/services/authentication.service';
import { AuthMiddleware } from '@/server/middleware/auth.middleware';

// DELETE /api/auth/api-keys/:apiKeyId
// Delete an API key
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ apiKeyId: string }> }
) {
  try {
    // Authenticate
    const authResponse = await AuthMiddleware.requireAuth(request);
    if (authResponse) return authResponse;

    const { apiKeyId } = await params;
    const user = await AuthMiddleware.getUser(request);
    const authService = getAuthenticationService();

    const deleted = await authService.deleteApiKey(user.id, apiKeyId);

    if (!deleted) {
      return NextResponse.json(
        { error: 'API key not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: 'API key deleted successfully',
    });

  } catch (error: any) {
    console.error('Failed to delete API key:', error);

    return NextResponse.json(
      {
        error: 'Failed to delete API key',
        details: error.message,
      },
      { status: 500 }
    );
  }
}
