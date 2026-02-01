import crypto from 'crypto';

const ALGORITHM = 'aes-256-gcm';
const KEY_LENGTH = 32;
const IV_LENGTH = 16;
const SALT_LENGTH = 64;
const TAG_LENGTH = 16;

/**
 * Encryption service for securing sensitive data like database passwords
 * Uses AES-256-GCM for authenticated encryption
 */
export class EncryptionService {
  private secretKey: Buffer;

  constructor() {
    const key = process.env.ENCRYPTION_KEY;
    if (!key) {
      throw new Error('ENCRYPTION_KEY environment variable is not set');
    }
    // Ensure the key is exactly 32 bytes for AES-256
    this.secretKey = crypto.scryptSync(key, 'salt', KEY_LENGTH);
    console.log('[Encryption] Service initialized with key length:', key.length);
  }

  /**
   * Encrypt a plaintext value
   * @param plaintext - The value to encrypt
   * @returns Object containing encrypted secret, salt, nonce, and tag
   */
  encrypt(plaintext: string): {
    encryptedSecret: string;
    salt: string;
    nonce: string;
  } {
    console.log('[Encryption] Encrypt called, plaintext length:', plaintext.length);

    // Generate a unique salt and nonce for each encryption
    const salt = crypto.randomBytes(SALT_LENGTH);
    const nonce = crypto.randomBytes(IV_LENGTH);

    // Derive a key from the master key and salt
    const derivedKey = crypto.scryptSync(
      this.secretKey,
      salt,
      KEY_LENGTH
    );

    // Create cipher with AES-256-GCM
    const cipher = crypto.createCipheriv(ALGORITHM, derivedKey, nonce);

    // Encrypt the plaintext
    let encrypted = cipher.update(plaintext, 'utf8', 'hex');
    encrypted += cipher.final('hex');

    // Get the authentication tag
    const tag = cipher.getAuthTag();

    // Combine encrypted data with auth tag
    const encryptedSecret = encrypted + tag.toString('hex');

    const result = {
      encryptedSecret,
      salt: salt.toString('hex'),
      nonce: nonce.toString('hex'),
    };

    console.log('[Encryption] ✓ Encryption successful');
    console.log('[Encryption] - encryptedSecret length:', result.encryptedSecret.length);
    console.log('[Encryption] - salt length:', result.salt.length);
    console.log('[Encryption] - nonce length:', result.nonce.length);

    return result;
  }

  /**
   * Decrypt an encrypted value
   * @param encryptedSecret - The encrypted value
   * @param salt - The salt used during encryption
   * @param nonce - The nonce used during encryption
   * @returns The decrypted plaintext
   */
  decrypt(
    encryptedSecret: string,
    salt: string,
    nonce: string
  ): string {
    console.log('[Encryption] Decrypt called');
    console.log('[Encryption] - encryptedSecret length:', encryptedSecret.length);
    console.log('[Encryption] - salt length:', salt.length);
    console.log('[Encryption] - nonce length:', nonce.length);

    // Convert hex strings back to buffers
    const saltBuffer = Buffer.from(salt, 'hex');
    const nonceBuffer = Buffer.from(nonce, 'hex');

    console.log('[Encryption] - saltBuffer length:', saltBuffer.length);
    console.log('[Encryption] - nonceBuffer length:', nonceBuffer.length);

    // Derive the same key from the master key and salt
    const derivedKey = crypto.scryptSync(
      this.secretKey,
      saltBuffer,
      KEY_LENGTH
    );

    console.log('[Encryption] - derivedKey length:', derivedKey.length);

    const encryptedBuffer = Buffer.from(encryptedSecret, 'hex');
    console.log('[Encryption] - encryptedBuffer length:', encryptedBuffer.length);

    // Try decryption with tag (new format)
    if (encryptedBuffer.length >= TAG_LENGTH) {
      try {
        const tag = encryptedBuffer.subarray(-TAG_LENGTH);
        const actualEncrypted = encryptedBuffer.subarray(0, -TAG_LENGTH);

        console.log('[Encryption] Trying new format (with tag)...');
        console.log('[Encryption] - tag length:', tag.length);
        console.log('[Encryption] - actualEncrypted length:', actualEncrypted.length);

        const decipher = crypto.createDecipheriv(ALGORITHM, derivedKey, nonceBuffer);
        decipher.setAuthTag(tag);

        let decrypted = decipher.update(actualEncrypted);
        decrypted = Buffer.concat([decrypted, decipher.final()]);

        const result = decrypted.toString('utf8');
        console.log('[Encryption] ✓ Decryption successful (new format), result length:', result.length);
        return result;
      } catch (tagError) {
        console.log('[Encryption] New format decryption failed, trying old format...');
      }
    }

    // Try decryption without tag (old format - for backward compatibility)
    console.log('[Encryption] Trying old format (without tag)...');
    const decipher = crypto.createDecipheriv(ALGORITHM, derivedKey, nonceBuffer);
    // Don't set auth tag - just decrypt directly

    let decrypted = decipher.update(encryptedBuffer);
    decrypted = Buffer.concat([decrypted, decipher.final()]);

    const result = decrypted.toString('utf8');
    console.log('[Encryption] ✓ Decryption successful (old format), result length:', result.length);
    return result;
  }

  /**
   * Hash a value using SHA-256 (for non-reversible operations like API keys)
   * @param value - The value to hash
   * @returns The hashed value
   */
  hash(value: string): string {
    return crypto.createHash('sha256').update(value).digest('hex');
  }

  /**
   * Generate a secure random token
   * @param bytes - Number of bytes to generate (default: 32)
   * @returns Hex-encoded random token
   */
  generateToken(bytes: number = 32): string {
    return crypto.randomBytes(bytes).toString('hex');
  }

  /**
   * Verify if a plaintext matches encrypted data
   * @param plaintext - The plaintext to verify
   * @param encryptedSecret - The encrypted value
   * @param salt - The salt used during encryption
   * @param nonce - The nonce used during encryption
   * @returns True if the plaintext matches the decrypted value
   */
  verify(
    plaintext: string,
    encryptedSecret: string,
    salt: string,
    nonce: string
  ): boolean {
    try {
      const decrypted = this.decrypt(encryptedSecret, salt, nonce);
      return decrypted === plaintext;
    } catch {
      return false;
    }
  }
}

// Singleton instance
let encryptionServiceInstance: EncryptionService | null = null;

export function getEncryptionService(): EncryptionService {
  if (!encryptionServiceInstance) {
    encryptionServiceInstance = new EncryptionService();
  }
  return encryptionServiceInstance;
}
