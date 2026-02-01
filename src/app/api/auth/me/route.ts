import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticationService } from '@/server/services/authentication.service';

// GET /api/auth/me
// Get current authenticated user
export async function GET(request: NextRequest) {
  try {
    const token = request.cookies.get('session_token')?.value;

    if (!token) {
      return NextResponse.json(
        { error: 'Not authenticated' },
        { status: 401 }
      );
    }

    const authService = getAuthenticationService();
    const result = await authService.validateSession(token);

    if (!result.valid) {
      return NextResponse.json(
        { error: 'Invalid or expired session' },
        { status: 401 }
      );
    }

    return NextResponse.json({
      success: true,
      user: result.user,
    });

  } catch (error: any) {
    console.error('Failed to get user:', error);

    return NextResponse.json(
      {
        error: 'Failed to get user',
        details: error.message,
      },
      { status: 500 }
    );
  }
}
