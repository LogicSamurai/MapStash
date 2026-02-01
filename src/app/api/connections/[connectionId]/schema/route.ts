import { NextRequest, NextResponse } from 'next/server';
import { getSchemaIntrospectionService } from '@/server/services/schema-introspection.service';
import { getEncryptionService } from '@/server/services/encryption.service';
import prisma from '@/server/lib/prisma';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ connectionId: string }> }
) {
  try {
    const { connectionId } = await params;
    console.log('[Schema] Fetching schema for connectionId:', connectionId);

    // Fetch connection with credentials
    const connection = await prisma.connection.findUnique({
      where: { id: connectionId },
      include: { credential: true },
    });

    if (!connection) {
      console.log('[Schema] ❌ Connection not found');
      return NextResponse.json(
        { error: 'Connection not found' },
        { status: 404 }
      );
    }

    console.log('[Schema] ✓ Connection found:', connection.name);
    console.log('[Schema] - Credential ID:', connection.credential.id);
    console.log('[Schema] - Encrypted secret length:', connection.credential.encryptedSecret.length);
    console.log('[Schema] - Salt length:', connection.credential.salt.length);
    console.log('[Schema] - Nonce length:', connection.credential.nonce.length);

    // Decrypt password
    console.log('[Schema] Attempting decryption...');
    const encryption = getEncryptionService();
    const password = encryption.decrypt(
      connection.credential.encryptedSecret,
      connection.credential.salt,
      connection.credential.nonce
    );

    console.log('[Schema] ✓ Decryption successful!');

    // Fetch schema
    const schemaService = getSchemaIntrospectionService();
    const schema = await schemaService.fetchSchema(connectionId, {
      includeSampleRows: true,
      sampleRowsLimit: 10,
    });

    // Cache the schema snapshot
    await prisma.schemaSnapshot.create({
      data: {
        connectionId,
        snapshotData: schema as any,
        isLatest: true,
      },
    });

    // Mark previous snapshots as not latest
    await prisma.schemaSnapshot.updateMany({
      where: {
        connectionId,
        id: { not: undefined },
        isLatest: true,
      },
      data: {
        isLatest: false,
      },
    });

    return NextResponse.json(schema);
  } catch (error) {
    console.error('Failed to fetch schema:', error);

    // Provide helpful error message for decryption failures
    if (error instanceof Error && error.message.includes('Unsupported state')) {
      return NextResponse.json(
        { error: 'Unable to decrypt connection credentials. Please delete and recreate this connection.' },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { error: 'Failed to fetch schema' },
      { status: 500 }
    );
  }
}
