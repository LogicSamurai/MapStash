import { NextRequest, NextResponse } from 'next/server';
import { getConnectionTesterService } from '@/server/services/connection-tester.service';
import { getEncryptionService } from '@/server/services/encryption.service';
import { DbType } from '@prisma/client';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { type, host, port, database, username, password, sslEnabled } = body;

    // Validate required fields
    if (!type || !host || !port || !database || !username || !password === undefined) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    // Test the connection
    const tester = getConnectionTesterService();
    const result = await tester.testConnection({
      type: type as DbType,
      host,
      port,
      database,
      username,
      password,
      sslEnabled: sslEnabled || false,
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error('Connection test error:', error);
    return NextResponse.json(
      { error: 'Failed to test connection' },
      { status: 500 }
    );
  }
}
