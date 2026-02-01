import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticationService } from '@/server/services/authentication.service';
import { AuthMiddleware } from '@/server/middleware/auth.middleware';

// GET /api/auth/api-keys
// List API keys for current user
export async function GET(request: NextRequest) {
  try {
    // Authenticate
    const authResponse = await AuthMiddleware.requireAuth(request);
    if (authResponse) return authResponse;

    const user = await AuthMiddleware.getUser(request);
    const authService = getAuthenticationService();
    const apiKeys = await authService.listApiKeys(user.id);

    return NextResponse.json({
      success: true,
      apiKeys,
    });

  } catch (error: any) {
    console.error('Failed to list API keys:', error);

    return NextResponse.json(
      {
        error: 'Failed to list API keys',
        details: error.message,
      },
      { status: 500 }
    );
  }
}

// POST /api/auth/api-keys
// Create a new API key
export async function POST(request: NextRequest) {
  try {
    // Authenticate
    const authResponse = await AuthMiddleware.requireAuth(request);
    if (authResponse) return authResponse;

    const body = await request.json();
    const { name, scopes } = body;

    if (!name) {
      return NextResponse.json(
        { error: 'Name is required' },
        { status: 400 }
      );
    }

    const user = await AuthMiddleware.getUser(request);
    const authService = getAuthenticationService();
    const apiKey = await authService.generateApiKey(user.id, name, scopes);

    return NextResponse.json({
      success: true,
      apiKey,
      message: 'API key created. Save it now - you won\'t be able to see it again!',
    });

  } catch (error: any) {
    console.error('Failed to create API key:', error);

    return NextResponse.json(
      {
        error: 'Failed to create API key',
        details: error.message,
      },
      { status: 500 }
    );
  }
}
