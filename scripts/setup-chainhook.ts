/**
 * ============================================================================
 * Chainhook Setup Script
 * ============================================================================
 * Registers Chainhook predicates with the Chainhook service.
 */

import * as fs from 'fs';
import * as path from 'path';
import dotenv from 'dotenv';

dotenv.config();

const CHAINHOOK_API_URL = process.env.CHAINHOOK_API_URL || 'http://localhost:20456';
const RELAYER_WEBHOOK_URL = process.env.RELAYER_WEBHOOK_URL || 'http://localhost:3000';
const CHAINHOOK_AUTH_TOKEN = process.env.CHAINHOOK_AUTH_TOKEN || 'dev-token';
const CUSTODY_ADDRESS = process.env.CUSTODY_ADDRESS || '';
const TESTNET_CUSTODY_ADDRESS = process.env.TESTNET_CUSTODY_ADDRESS || '';
const TAPROOT_CUSTODY_ADDRESS = process.env.TAPROOT_CUSTODY_ADDRESS || '';

interface ChainhookSpec {
  name: string;
  version: number;
  chain: string;
  networks: Record<string, any>;
}

async function registerPredicate(spec: ChainhookSpec): Promise<void> {
  console.log(`\n📝 Registering predicate: ${spec.name}`);

  try {
    const response = await fetch(`${CHAINHOOK_API_URL}/v1/chainhooks`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${CHAINHOOK_AUTH_TOKEN}`,
      },
      body: JSON.stringify(spec),
    });

    if (!response.ok) {
      const error = await response.text();
      console.error(`   ❌ Failed: ${response.status} - ${error}`);
      return;
    }

    const result = await response.json();
    console.log(`   ✅ Registered successfully`);
    console.log(`   UUID: ${result.uuid || result.chainhook_uuid}`);
  } catch (error: any) {
    console.error(`   ❌ Error: ${error.message}`);
  }
}

function loadAndProcessSpec(filename: string): ChainhookSpec | null {
  const filepath = path.join(__dirname, '..', 'chainhook', filename);
  
  if (!fs.existsSync(filepath)) {
    console.error(`File not found: ${filepath}`);
    return null;
  }

  let content = fs.readFileSync(filepath, 'utf8');

  // Replace environment variables
  content = content
    .replace(/\$\{RELAYER_WEBHOOK_URL\}/g, RELAYER_WEBHOOK_URL)
    .replace(/\$\{CHAINHOOK_AUTH_TOKEN\}/g, CHAINHOOK_AUTH_TOKEN)
    .replace(/\$\{CUSTODY_ADDRESS\}/g, CUSTODY_ADDRESS)
    .replace(/\$\{TESTNET_CUSTODY_ADDRESS\}/g, TESTNET_CUSTODY_ADDRESS)
    .replace(/\$\{TAPROOT_CUSTODY_ADDRESS\}/g, TAPROOT_CUSTODY_ADDRESS);

  try {
    return JSON.parse(content);
  } catch (error: any) {
    console.error(`Failed to parse ${filename}: ${error.message}`);
    return null;
  }
}

async function listPredicates(): Promise<void> {
  console.log('\n📋 Current predicates:');

  try {
    const response = await fetch(`${CHAINHOOK_API_URL}/v1/chainhooks`, {
      headers: {
        'Authorization': `Bearer ${CHAINHOOK_AUTH_TOKEN}`,
      },
    });

    if (!response.ok) {
      console.error(`   Failed to list: ${response.status}`);
      return;
    }

    const result = await response.json();
    
    if (result.length === 0) {
      console.log('   No predicates registered');
      return;
    }

    for (const predicate of result) {
      console.log(`   - ${predicate.name} (${predicate.uuid})`);
    }
  } catch (error: any) {
    console.error(`   Error: ${error.message}`);
  }
}

async function main() {
  console.log('🔗 Chainhook Setup');
  console.log('==================');
  console.log(`Chainhook API: ${CHAINHOOK_API_URL}`);
  console.log(`Relayer Webhook: ${RELAYER_WEBHOOK_URL}`);

  // Validation
  if (!CUSTODY_ADDRESS && !TESTNET_CUSTODY_ADDRESS) {
    console.error('\n❌ No custody address configured!');
    console.log('Set CUSTODY_ADDRESS or TESTNET_CUSTODY_ADDRESS in .env');
    process.exit(1);
  }

  // List existing predicates
  await listPredicates();

  // Register predicates
  const specs = [
    'bitcoin-deposit.chainhook.json',
    'bitcoin-deposit-taproot.chainhook.json',
    'bitcoin-deposit-memo.chainhook.json',
  ];

  for (const specFile of specs) {
    const spec = loadAndProcessSpec(specFile);
    if (spec) {
      await registerPredicate(spec);
    }
  }

  // List predicates after registration
  await listPredicates();

  console.log('\n✅ Chainhook setup complete!');
  console.log('\nNext steps:');
  console.log('1. Ensure Chainhook service is running');
  console.log('2. Start the relayer service: cd relayer && npm start');
  console.log('3. Send BTC to the custody address to test');
}

main().catch(console.error);
