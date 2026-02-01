import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticationService } from '@/server/services/authentication.service';

// POST /api/auth/logout
// Logout and invalidate session
export async function POST(request: NextRequest) {
  try {
    const token = request.cookies.get('session_token')?.value;

    if (token) {
      const authService = getAuthenticationService();
      await authService.invalidateSession(token);
    }

    const response = NextResponse.json({
      success: true,
      message: 'Logged out successfully',
    });

    // Clear cookie
    response.cookies.set('session_token', '', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 0,
      path: '/',
    });

    return response;

  } catch (error: any) {
    console.error('Logout failed:', error);

    return NextResponse.json(
      {
        error: 'Logout failed',
        details: error.message,
      },
      { status: 500 }
    );
  }
}
