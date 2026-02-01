import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticationService } from '@/server/services/authentication.service';

// POST /api/auth/register
// Register a new user
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { email, password, name } = body;

    if (!email || !password) {
      return NextResponse.json(
        { error: 'Email and password are required' },
        { status: 400 }
      );
    }

    if (password.length < 8) {
      return NextResponse.json(
        { error: 'Password must be at least 8 characters' },
        { status: 400 }
      );
    }

    const authService = getAuthenticationService();
    const result = await authService.createUser(email, password, name, 'USER');

    if (!result.success) {
      return NextResponse.json(
        { error: result.error },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      user: result.user,
      message: 'User created successfully',
    });

  } catch (error: any) {
    console.error('Registration failed:', error);

    return NextResponse.json(
      {
        error: 'Registration failed',
        details: error.message,
      },
      { status: 500 }
    );
  }
}
