import { NextRequest, NextResponse } from 'next/server';
import { getEncryptionService } from '@/server/services/encryption.service';

export async function GET(request: NextRequest) {
  try {
    console.log('[Test Crypto] Testing encryption/decryption...');

    const encryption = getEncryptionService();
    const testPassword = 'test_password_123';

    console.log('[Test Crypto] Original password:', testPassword);

    // Test encryption
    const { encryptedSecret, salt, nonce } = encryption.encrypt(testPassword);

    console.log('[Test Crypto] ✓ Encryption successful');
    console.log('[Test Crypto] - encryptedSecret length:', encryptedSecret.length);
    console.log('[Test Crypto] - salt length:', salt.length);
    console.log('[Test Crypto] - nonce length:', nonce.length);

    // Test decryption
    const decrypted = encryption.decrypt(encryptedSecret, salt, nonce);

    console.log('[Test Crypto] ✓ Decryption successful');
    console.log('[Test Crypto] - Decrypted password:', decrypted);

    const success = decrypted === testPassword;

    return NextResponse.json({
      success,
      message: success ? 'Encryption/decryption is working correctly!' : 'Decryption failed - passwords do not match',
      original: testPassword,
      decrypted,
      lengths: {
        encryptedSecret: encryptedSecret.length,
        salt: salt.length,
        nonce: nonce.length,
      }
    });
  } catch (error) {
    console.error('[Test Crypto] ❌ Error:', error);
    return NextResponse.json(
      {
        error: 'Encryption test failed',
        details: error instanceof Error ? error.message : String(error)
      },
      { status: 500 }
    );
  }
}
