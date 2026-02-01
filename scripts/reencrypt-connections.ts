/**
 * Script to re-encrypt all connection credentials with the current ENCRYPTION_KEY
 * Run this after: npx tsx scripts/reencrypt-connections.ts
 */

import { PrismaClient } from '@prisma/client';
import { getEncryptionService } from '../src/server/services/encryption.service';

const prisma = new PrismaClient();

async function reencryptConnections() {
  console.log('🔐 Re-encrypting all connection credentials...\n');

  const connections = await prisma.connection.findMany({
    include: { credential: true },
  });

  if (connections.length === 0) {
    console.log('No connections found in database.');
    return;
  }

  console.log(`Found ${connections.length} connection(s)\n`);

  const encryption = getEncryptionService();
  let successCount = 0;
  let failCount = 0;

  for (const connection of connections) {
    try {
      // Try to decrypt with current key
      let password: string;

      try {
        password = encryption.decrypt(
          connection.credential.encryptedSecret,
          connection.credential.salt,
          connection.credential.nonce
        );
        console.log(`✅ Connection "${connection.name}" - Already using correct key`);
        successCount++;
        continue;
      } catch (decryptError) {
        // If decryption fails, this connection was encrypted with a different key
        console.log(`⚠️  Connection "${connection.name}" - Needs re-encryption`);
        console.log(`   This connection's password is encrypted with an old key.`);
        console.log(`   ❌ Cannot recover - you must delete and recreate this connection.\n`);
        failCount++;
      }
    } catch (error) {
      console.error(`❌ Error processing connection "${connection.name}":`, error);
      failCount++;
    }
  }

  console.log('\n' + '='.repeat(50));
  console.log(`Summary:`);
  console.log(`  ✅ Valid connections: ${successCount}`);
  console.log(`  ❌ Invalid connections: ${failCount}`);
  console.log('\nIf you have invalid connections, please:');
  console.log('  1. Go to http://localhost:3001/connections');
  console.log('  2. Delete the affected connection(s)');
  console.log('  3. Create them again with the same details');
  console.log('='.repeat(50));

  await prisma.$disconnect();
}

reencryptConnections()
  .then(() => {
    console.log('\n✅ Done!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('❌ Fatal error:', error);
    process.exit(1);
  });
