import { NextRequest, NextResponse } from 'next/server';
import { getAuthenticationService } from '@/server/services/authentication.service';

/**
 * Authentication Middleware
 * Validates session tokens or API keys
 */
export class AuthMiddleware {
  private static authDisabledWarningShown = false;
  /**
   * Check if authentication is disabled
   */
  private static isAuthDisabled(): boolean {
    return process.env.DISABLE_AUTHENTICATION === 'true';
  }

  /**
   * Show warning if authentication is disabled (called once on startup)
   */
  static showAuthWarningIfNeeded(): void {
    if (this.isAuthDisabled() && !this.authDisabledWarningShown) {
      console.warn('\n' + '='.repeat(70));
      console.warn('⚠️  WARNING: AUTHENTICATION IS DISABLED');
      console.warn('='.repeat(70));
      console.warn('');
      console.warn('Authentication has been DISABLED (DISABLE_AUTHENTICATION=true)');
      console.warn('');
      console.warn('This means:');
      console.warn('  • No login required - anyone with network access has full control');
      console.warn('  • No user accountability - all actions are anonymous');
      console.warn('  • No audit trail - cannot track who did what');
      console.warn('  • All users have ADMIN privileges');
      console.warn('');
      console.warn('⚠️  NEVER disable authentication in production!');
      console.warn('⚠️  Only use this for local development or personal projects!');
      console.warn('');
      console.warn('To enable authentication, set DISABLE_AUTHENTICATION="false" in .env');
      console.warn('='.repeat(70) + '\n');
      this.authDisabledWarningShown = true;
    }
  }

  /**
   * Authenticate a request using session token or API key
   */
  static async authenticate(request: NextRequest): Promise<{
    authenticated: boolean;
    user?: any;
    method?: 'session' | 'api_key';
    error?: string;
  }> {
    // If authentication is disabled, return a default admin user
    if (this.isAuthDisabled()) {
      return {
        authenticated: true,
        user: {
          id: 'default-user',
          email: 'local-user@mapstash.dev',
          name: 'Local User',
          role: 'ADMIN',
        },
        method: 'session',
      };
    }

    const authService = getAuthenticationService();

    // Try API key authentication first (for programmatic access)
    const apiKey = request.headers.get('x-api-key');
    if (apiKey) {
      const result = await authService.validateApiKey(apiKey);
      if (result.valid) {
        return {
          authenticated: true,
          user: result.user,
          method: 'api_key',
        };
      }
      return {
        authenticated: false,
        error: 'Invalid API key',
      };
    }

    // Try session authentication (for UI access)
    const token = request.cookies.get('session_token')?.value;
    if (token) {
      const result = await authService.validateSession(token);
      if (result.valid) {
        return {
          authenticated: true,
          user: result.user,
          method: 'session',
        };
      }
      return {
        authenticated: false,
        error: 'Invalid or expired session',
      };
    }

    return {
      authenticated: false,
      error: 'No authentication credentials provided',
    };
  }

  /**
   * Require authentication - return error if not authenticated
   */
  static async requireAuth(request: NextRequest): Promise<NextResponse | null> {
    // If authentication is disabled, allow access
    if (this.isAuthDisabled()) {
      return null;
    }

    const authResult = await this.authenticate(request);

    if (!authResult.authenticated) {
      return NextResponse.json(
        {
          error: 'Authentication required',
          message: authResult.error,
        },
        { status: 401 }
      );
    }

    return null; // Authenticated successfully
  }

  /**
   * Require specific role
   */
  static async requireRole(request: NextRequest, allowedRoles: string[]): Promise<NextResponse | null> {
    // If authentication is disabled, default user has ADMIN role
    if (this.isAuthDisabled()) {
      return null; // Default user is ADMIN, so always allow
    }

    const authResponse = await this.requireAuth(request);
    if (authResponse) return authResponse;

    const authResult = await this.authenticate(request);
    if (!authResult.authenticated || !allowedRoles.includes(authResult.user?.role)) {
      return NextResponse.json(
        {
          error: 'Insufficient permissions',
          message: `This endpoint requires one of the following roles: ${allowedRoles.join(', ')}`,
        },
        { status: 403 }
      );
    }

    return null;
  }

  /**
   * Get authenticated user from request
   */
  static async getUser(request: NextRequest): Promise<any | null> {
    const authResult = await this.authenticate(request);
    return authResult.authenticated ? authResult.user : null;
  }
}

/**
 * Rate Limiting Middleware
 * Simple in-memory rate limiting (for production, use Redis)
 */
export class RateLimitMiddleware {
  private static requests = new Map<string, { count: number; resetTime: number }>();
  private static readonly CLEANUP_INTERVAL = 60 * 1000; // 1 minute

  /**
   * Rate limit a request
   * @param identifier Unique identifier (user ID, IP address, etc.)
   * @param limit Max requests per window
   * @param windowMs Time window in milliseconds
   */
  static async rateLimit(
    request: NextRequest,
    limit: number = 100,
    windowMs: number = 60 * 1000
  ): Promise<NextResponse | null> {
    // Get identifier from user or IP
    const authResult = await AuthMiddleware.authenticate(request);
    const identifier = authResult.authenticated
      ? authResult.user.id
      : request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
        || request.headers.get('x-real-ip')
        || 'unknown';

    const now = Date.now();
    const record = this.requests.get(identifier);

    // Clean up expired records periodically
    if (Math.random() < 0.01) { // 1% chance to clean up
      this.cleanup();
    }

    // Check if window has expired
    if (!record || now > record.resetTime) {
      this.requests.set(identifier, {
        count: 1,
        resetTime: now + windowMs,
      });
      return null; // Allow request
    }

    // Check if limit exceeded
    if (record.count >= limit) {
      return NextResponse.json(
        {
          error: 'Rate limit exceeded',
          message: `Too many requests. Limit: ${limit} per ${windowMs / 1000} seconds.`,
          retryAfter: Math.ceil((record.resetTime - now) / 1000),
        },
        {
          status: 429,
          headers: {
            'Retry-After': Math.ceil((record.resetTime - now) / 1000).toString(),
            'X-RateLimit-Limit': limit.toString(),
            'X-RateLimit-Remaining': '0',
            'X-RateLimit-Reset': record.resetTime.toString(),
          },
        }
      );
    }

    // Increment counter
    record.count++;
    this.requests.set(identifier, record);

    return null; // Allow request
  }

  /**
   * Clean up expired rate limit records
   */
  private static cleanup(): void {
    const now = Date.now();
    for (const [key, record] of this.requests.entries()) {
      if (now > record.resetTime) {
        this.requests.delete(key);
      }
    }
  }

  /**
   * Get rate limit info for a user/IP
   */
  static getRateLimitInfo(request: NextRequest): { limit: number; remaining: number; reset: number } {
    const identifier = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
      || request.headers.get('x-real-ip')
      || 'unknown';
    const record = this.requests.get(identifier);

    if (!record) {
      return { limit: 100, remaining: 100, reset: Date.now() + 60000 };
    }

    return {
      limit: 100,
      remaining: Math.max(0, 100 - record.count),
      reset: record.resetTime,
    };
  }
}
