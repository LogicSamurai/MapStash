import crypto from 'crypto';
import prisma from '@/server/lib/prisma';

/**
 * Authentication Service
 * Handles user authentication, sessions, and API keys
 */
export class AuthenticationService {
  /**
   * Hash a password using bcrypt-like approach (PBKDF2)
   */
  async hashPassword(password: string): Promise<{ hash: string; salt: string }> {
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.pbkdf2Sync(password, salt, 100000, 64, 'sha512').toString('hex');
    return { hash, salt };
  }

  /**
   * Verify a password against a hash
   */
  async verifyPassword(password: string, hash: string, salt: string): Promise<boolean> {
    const verifyHash = crypto.pbkdf2Sync(password, salt, 100000, 64, 'sha512').toString('hex');
    return hash === verifyHash;
  }

  /**
   * Create a new user session
   */
  async createSession(userId: string, userAgent?: string, ipAddress?: string): Promise<string> {
    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

    await prisma.session.create({
      data: {
        userId,
        token,
        userAgent,
        ipAddress,
        expiresAt,
      },
    });

    return token;
  }

  /**
   * Validate a session token
   */
  async validateSession(token: string): Promise<{ valid: boolean; user?: any }> {
    const session = await prisma.session.findUnique({
      where: { token },
      include: { user: true },
    });

    if (!session) {
      return { valid: false };
    }

    // Check if expired
    if (session.expiresAt < new Date()) {
      await prisma.session.delete({ where: { id: session.id } });
      return { valid: false };
    }

    // Check if user is active
    if (!session.user.isActive) {
      return { valid: false };
    }

    // Update last login
    await prisma.user.update({
      where: { id: session.userId },
      data: { lastLoginAt: new Date() },
    });

    return {
      valid: true,
      user: {
        id: session.user.id,
        email: session.user.email,
        name: session.user.name,
        role: session.user.role,
      },
    };
  }

  /**
   * Invalidate a session (logout)
   */
  async invalidateSession(token: string): Promise<void> {
    await prisma.session.deleteMany({ where: { token } });
  }

  /**
   * Invalidate all user sessions
   */
  async invalidateAllUserSessions(userId: string): Promise<void> {
    await prisma.session.deleteMany({ where: { userId } });
  }

  /**
   * Generate an API key
   */
  async generateApiKey(userId: string, name: string, scopes: string[] = ['read', 'write']): Promise<string> {
    const key = `mapstk_${crypto.randomBytes(32).toString('hex')}`;
    const keyPrefix = key.substring(0, 15); // "mapstk_" + 8 chars
    const keyHash = crypto.createHash('sha256').update(key).digest('hex');

    await prisma.apiKey.create({
      data: {
        userId,
        keyPrefix,
        keyHash,
        name,
        scopes,
        expiresAt: null, // No expiration by default
      },
    });

    return key;
  }

  /**
   * Validate an API key
   */
  async validateApiKey(apiKey: string): Promise<{ valid: boolean; user?: any; apiKey?: any }> {
    if (!apiKey.startsWith('mapstk_')) {
      return { valid: false };
    }

    const keyPrefix = apiKey.substring(0, 15);
    const keyHash = crypto.createHash('sha256').update(apiKey).digest('hex');

    const apiKeyRecord = await prisma.apiKey.findFirst({
      where: { keyPrefix },
      include: { user: true },
    });

    if (!apiKeyRecord) {
      return { valid: false };
    }

    // Verify hash
    if (apiKeyRecord.keyHash !== keyHash) {
      return { valid: false };
    }

    // Check if active
    if (!apiKeyRecord.isActive || !apiKeyRecord.user.isActive) {
      return { valid: false };
    }

    // Check expiration
    if (apiKeyRecord.expiresAt && apiKeyRecord.expiresAt < new Date()) {
      return { valid: false };
    }

    // Update last used
    await prisma.apiKey.update({
      where: { id: apiKeyRecord.id },
      data: { lastUsedAt: new Date() },
    });

    return {
      valid: true,
      user: {
        id: apiKeyRecord.user.id,
        email: apiKeyRecord.user.email,
        name: apiKeyRecord.user.name,
        role: apiKeyRecord.user.role,
      },
      apiKey: {
        id: apiKeyRecord.id,
        name: apiKeyRecord.name,
        scopes: apiKeyRecord.scopes,
      },
    };
  }

  /**
   * List API keys for a user
   */
  async listApiKeys(userId: string) {
    return prisma.apiKey.findMany({
      where: { userId },
      select: {
        id: true,
        name: true,
        keyPrefix: true,
        scopes: true,
        isActive: true,
        lastUsedAt: true,
        expiresAt: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Delete an API key
   */
  async deleteApiKey(userId: string, apiKeyId: string): Promise<boolean> {
    const apiKey = await prisma.apiKey.findFirst({
      where: { id: apiKeyId, userId },
    });

    if (!apiKey) {
      return false;
    }

    await prisma.apiKey.delete({ where: { id: apiKeyId } });
    return true;
  }

  /**
   * Authenticate a user with email and password
   */
  async authenticateUser(email: string, password: string): Promise<{ success: boolean; user?: any; error?: string }> {
    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase() },
    });

    if (!user) {
      return { success: false, error: 'Invalid email or password' };
    }

    if (!user.isActive) {
      return { success: false, error: 'Account is inactive' };
    }

    if (!user.passwordHash) {
      return { success: false, error: 'Password login not enabled for this account' };
    }

    const isValid = await this.verifyPassword(password, user.passwordHash, user.salt || '');

    if (!isValid) {
      return { success: false, error: 'Invalid email or password' };
    }

    return {
      success: true,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
    };
  }

  /**
   * Create a new user
   */
  async createUser(email: string, password: string, name?: string, role: 'ADMIN' | 'USER' | 'READ_ONLY' = 'USER'): Promise<{ success: boolean; user?: any; error?: string }> {
    // Check if user exists
    const existing = await prisma.user.findUnique({
      where: { email: email.toLowerCase() },
    });

    if (existing) {
      return { success: false, error: 'User already exists' };
    }

    // Hash password
    const { hash, salt } = await this.hashPassword(password);

    // Create user
    const user = await prisma.user.create({
      data: {
        email: email.toLowerCase(),
        name,
        passwordHash: hash,
        salt,
        role,
      },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        createdAt: true,
      },
    });

    return { success: true, user };
  }

  /**
   * Clean up expired sessions
   */
  async cleanupExpiredSessions(): Promise<number> {
    const result = await prisma.session.deleteMany({
      where: {
        expiresAt: { lt: new Date() },
      },
    });

    return result.count;
  }
}

// Singleton instance
let authenticationServiceInstance: AuthenticationService | null = null;

export function getAuthenticationService(): AuthenticationService {
  if (!authenticationServiceInstance) {
    authenticationServiceInstance = new AuthenticationService();
  }
  return authenticationServiceInstance;
}
