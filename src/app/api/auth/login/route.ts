import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticationService } from '@/server/services/authentication.service';

// POST /api/auth/login
// Login with email and password
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { email, password } = body;

    if (!email || !password) {
      return NextResponse.json(
        { error: 'Email and password are required' },
        { status: 400 }
      );
    }

    const authService = getAuthenticationService();
    const result = await authService.authenticateUser(email, password);

    if (!result.success) {
      return NextResponse.json(
        { error: result.error },
        { status: 401 }
      );
    }

    // Create session
    const userAgent = request.headers.get('user-agent') || undefined;
    const ipAddress = request.headers.get('x-forwarded-for') || undefined;
    const token = await authService.createSession(result.user.id, userAgent, ipAddress);

    // Set cookie
    const response = NextResponse.json({
      success: true,
      user: result.user,
      token,
    });

    response.cookies.set('session_token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 24 * 7, // 7 days
      path: '/',
    });

    return response;

  } catch (error: any) {
    console.error('Login failed:', error);

    return NextResponse.json(
      {
        error: 'Login failed',
        details: error.message,
      },
      { status: 500 }
    );
  }
}
