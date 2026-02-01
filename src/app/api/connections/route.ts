import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/server/lib/prisma';
import { getEncryptionService } from '@/server/services/encryption.service';
import { getConnectionTesterService } from '@/server/services/connection-tester.service';
import { DbType } from '@prisma/client';

export async function GET() {
  try {
    const connections = await prisma.connection.findMany({
      include: {
        credential: true,
      },
      orderBy: {
        createdAt: 'desc',
      },
    });

    // Return connections without decrypted passwords
    const safeConnections = connections.map(conn => ({
      ...conn,
      credential: {
        id: conn.credential.id,
        // Don't return encrypted data
        encryptedSecret: undefined,
        salt: undefined,
        nonce: undefined,
        createdAt: conn.credential.createdAt,
        updatedAt: conn.credential.updatedAt,
      },
    }));

    return NextResponse.json(safeConnections);
  } catch (error) {
    console.error('Failed to fetch connections:', error);
    return NextResponse.json(
      { error: 'Failed to fetch connections' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    console.log('[Connections POST] Creating new connection...');
    const body = await request.json();
    const { name, type, host, port, database, username, password, sslEnabled, properties } = body;

    console.log('[Connections POST] - name:', name);
    console.log('[Connections POST] - type:', type);
    console.log('[Connections POST] - host:', host);
    console.log('[Connections POST] - port:', port);
    console.log('[Connections POST] - database:', database);
    console.log('[Connections POST] - username:', username);
    console.log('[Connections POST] - password length:', password?.length);

    // Validate required fields
    if (!name || !type || !host || !port || !database || !username || password === undefined) {
      console.log('[Connections POST] ❌ Missing required fields');
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    // Test the connection first
    console.log('[Connections POST] Testing connection...');
    const tester = getConnectionTesterService();
    const testResult = await tester.testConnection({
      type: type as DbType,
      host,
      port,
      database,
      username,
      password,
      sslEnabled: sslEnabled || false,
    });

    if (!testResult.success) {
      console.log('[Connections POST] ❌ Connection test failed:', testResult.message);
      return NextResponse.json(
        { error: `Connection test failed: ${testResult.message}` },
        { status: 400 }
      );
    }
    console.log('[Connections POST] ✓ Connection test successful');

    // Encrypt the password
    console.log('[Connections POST] Encrypting password...');
    const encryption = getEncryptionService();
    const { encryptedSecret, salt, nonce } = encryption.encrypt(password);
    console.log('[Connections POST] ✓ Password encrypted');
    console.log('[Connections POST] - Saving to database...');

    // Create credential
    const credential = await prisma.credential.create({
      data: {
        encryptedSecret,
        salt,
        nonce,
      },
    });

    console.log('[Connections POST] ✓ Credential created, ID:', credential.id);
    console.log('[Connections POST] - Stored encryptedSecret length:', encryptedSecret.length);
    console.log('[Connections POST] - Stored salt length:', salt.length);
    console.log('[Connections POST] - Stored nonce length:', nonce.length);

    // Create connection
    const connection = await prisma.connection.create({
      data: {
        name,
        type: type as DbType,
        host,
        port,
        database,
        username,
        credentialId: credential.id,
        sslEnabled: sslEnabled || false,
        properties: properties || null,
        status: 'ACTIVE',
        lastTested: new Date(),
      },
      include: {
        credential: true,
      },
    });

    console.log('[Connections POST] ✓ Connection created, ID:', connection.id);

    // Return connection without decrypted password
    const safeConnection = {
      ...connection,
      credential: {
        id: connection.credential.id,
        createdAt: connection.credential.createdAt,
        updatedAt: connection.credential.updatedAt,
      },
    };

    return NextResponse.json(safeConnection, { status: 201 });
  } catch (error) {
    console.error('Failed to create connection:', error);
    return NextResponse.json(
      { error: 'Failed to create connection' },
      { status: 500 }
    );
  }
}
