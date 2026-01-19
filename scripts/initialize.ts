/**
 * ============================================================================
 * Post-Deployment Initialization Script
 * ============================================================================
 * Initializes the BTC-backed stablecoin system after contract deployment.
 * Execute with: npx ts-node initialize.ts
 */

import {
  makeContractCall,
  broadcastTransaction,
  AnchorMode,
  PostConditionMode,
  principalCV,
  uintCV,
} from '@stacks/transactions';
import { StacksNetwork, StacksTestnet, StacksMainnet } from '@stacks/network';
import { generateWallet } from '@stacks/wallet-sdk';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

// ES Module __dirname equivalent
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config();

// Configuration
const NETWORK = process.env.STACKS_NETWORK || 'mainnet';
const DEPLOYER_MNEMONIC = process.env.DEPLOYER_PRIVATE_KEY || '';
const DEPLOYER_ADDRESS = process.env.DEPLOYER_ADDRESS || '';

if (!DEPLOYER_MNEMONIC || !DEPLOYER_ADDRESS) {
  console.error('DEPLOYER_PRIVATE_KEY or DEPLOYER_ADDRESS not set');
  process.exit(1);
}

// Network setup
function getNetwork(): StacksNetwork {
  return NETWORK === 'mainnet' ? new StacksMainnet() : new StacksTestnet();
}

const network = getNetwork();

// Contract addresses
const CONTRACTS = {
  access: `${DEPLOYER_ADDRESS}.access`,
  oracle: `${DEPLOYER_ADDRESS}.oracle`,
  stablecoin: `${DEPLOYER_ADDRESS}.stablecoin`,
  fees: `${DEPLOYER_ADDRESS}.fees`,
  vaults: `${DEPLOYER_ADDRESS}.vaults`,
  liquidations: `${DEPLOYER_ADDRESS}.liquidations`,
};

// Derive private key from mnemonic
async function getPrivateKey(): Promise<string> {
  if (/^[0-9a-fA-F]{64}$/.test(DEPLOYER_MNEMONIC)) {
    return DEPLOYER_MNEMONIC;
  }
  const wallet = await generateWallet({
    secretKey: DEPLOYER_MNEMONIC,
    password: '',
  });
  return wallet.accounts[0].stxPrivateKey;
}

async function getAccountNonce(): Promise<bigint> {
  const response = await fetch(
    `${network.coreApiUrl}/extended/v1/address/${DEPLOYER_ADDRESS}/nonces`
  );
  const data = await response.json();
  return BigInt(data.possible_next_nonce);
}

interface CallResult {
  name: string;
  txId: string;
  success: boolean;
  error?: string;
}

async function contractCall(
  contractAddress: string,
  contractName: string,
  functionName: string,
  functionArgs: any[],
  nonce: bigint,
  privateKey: string,
  description: string
): Promise<CallResult> {
  console.log(`\n${description}...`);
  console.log(`   Calling ${contractName}.${functionName}()`);

  try {
    const tx = await makeContractCall({
      contractAddress,
      contractName,
      functionName,
      functionArgs,
      senderKey: privateKey,
      network,
      anchorMode: AnchorMode.Any,
      postConditionMode: PostConditionMode.Allow,
      fee: BigInt(50000), // 0.05 STX
      nonce,
    });

    console.log(`   Transaction ID: ${tx.txid()}`);

    const result = await broadcastTransaction(tx, network);

    if ('error' in result) {
      console.error(`   Broadcast failed: ${result.error}`);
      return { name: description, txId: tx.txid(), success: false, error: result.error };
    }

    console.log(`   Broadcast successful: ${result.txid}`);
    return { name: description, txId: result.txid, success: true };
  } catch (error: any) {
    console.error(`   Failed: ${error.message}`);
    return { name: description, txId: '', success: false, error: error.message };
  }
}

async function main() {
  console.log('BTC-Backed Stablecoin System Initialization');
  console.log('============================================');
  console.log(`Network: ${NETWORK}`);
  console.log(`Deployer: ${DEPLOYER_ADDRESS}`);
  console.log(`API URL: ${network.coreApiUrl}`);

  console.log('\nContract Addresses:');
  Object.entries(CONTRACTS).forEach(([name, addr]) => {
    console.log(`   ${name}: ${addr}`);
  });

  const privateKey = await getPrivateKey();
  console.log('\nPrivate key derived successfully');

  const results: CallResult[] = [];
  let nonce = await getAccountNonce();

  // Step 1: Initialize access control
  results.push(
    await contractCall(
      DEPLOYER_ADDRESS,
      'access',
      'initialize',
      [],
      nonce++,
      privateKey,
      'Step 1: Initialize access control'
    )
  );
  await new Promise(resolve => setTimeout(resolve, 1500));

  // Step 2: Add oracle publisher (deployer as initial publisher)
  results.push(
    await contractCall(
      DEPLOYER_ADDRESS,
      'oracle',
      'add-publisher',
      [principalCV(DEPLOYER_ADDRESS)],
      nonce++,
      privateKey,
      'Step 2: Add oracle publisher'
    )
  );
  await new Promise(resolve => setTimeout(resolve, 1500));

  // Step 3: Set initial BTC price (e.g., $100,000 = 100000 * 1e8)
  const initialBtcPrice = BigInt(100000 * 100000000); // $100,000 with 8 decimals
  results.push(
    await contractCall(
      DEPLOYER_ADDRESS,
      'oracle',
      'update-price',
      [uintCV(initialBtcPrice)],
      nonce++,
      privateKey,
      'Step 3: Set initial BTC price ($100,000)'
    )
  );
  await new Promise(resolve => setTimeout(resolve, 1500));

  // Step 4: Add vaults contract as stablecoin minter
  results.push(
    await contractCall(
      DEPLOYER_ADDRESS,
      'stablecoin',
      'add-minter',
      [principalCV(CONTRACTS.vaults)],
      nonce++,
      privateKey,
      'Step 4: Add vaults as stablecoin minter'
    )
  );
  await new Promise(resolve => setTimeout(resolve, 1500));

  // Step 5: Add liquidations contract as stablecoin minter
  results.push(
    await contractCall(
      DEPLOYER_ADDRESS,
      'stablecoin',
      'add-minter',
      [principalCV(CONTRACTS.liquidations)],
      nonce++,
      privateKey,
      'Step 5: Add liquidations as stablecoin minter'
    )
  );
  await new Promise(resolve => setTimeout(resolve, 1500));

  // Step 6: Set relayer address (deployer as initial relayer for Chainhook)
  results.push(
    await contractCall(
      DEPLOYER_ADDRESS,
      'vaults',
      'set-relayer',
      [principalCV(DEPLOYER_ADDRESS)],
      nonce++,
      privateKey,
      'Step 6: Set relayer address'
    )
  );

  // Summary
  console.log('\n============================================');
  console.log('Initialization Summary');
  console.log('============================================');

  const successful = results.filter(r => r.success);
  const failed = results.filter(r => !r.success);

  console.log(`\nSuccessful: ${successful.length}`);
  successful.forEach(r => {
    console.log(`   ✓ ${r.name}`);
    console.log(`     TX: ${r.txId}`);
  });

  if (failed.length > 0) {
    console.log(`\nFailed: ${failed.length}`);
    failed.forEach(r => {
      console.log(`   ✗ ${r.name}: ${r.error}`);
    });
  }

  // Save initialization info
  const initInfo = {
    network: NETWORK,
    deployer: DEPLOYER_ADDRESS,
    timestamp: new Date().toISOString(),
    contracts: CONTRACTS,
    transactions: results.map(r => ({
      step: r.name,
      txId: r.txId,
      success: r.success,
      error: r.error,
    })),
  };

  const initPath = path.join(__dirname, 'initialization.json');
  fs.writeFileSync(initPath, JSON.stringify(initInfo, null, 2));
  console.log(`\nInitialization info saved to: ${initPath}`);

  console.log('\n============================================');
  console.log('System Status');
  console.log('============================================');
  console.log(`
Your BTC-backed stablecoin system is now initialized!

Contract Addresses:
  Access:       ${CONTRACTS.access}
  Oracle:       ${CONTRACTS.oracle}
  Stablecoin:   ${CONTRACTS.stablecoin}
  Fees:         ${CONTRACTS.fees}
  Vaults:       ${CONTRACTS.vaults}
  Liquidations: ${CONTRACTS.liquidations}

Initial Configuration:
  - BTC Price: $100,000 (update via oracle.update-price)
  - Relayer: ${DEPLOYER_ADDRESS}
  - Oracle Publisher: ${DEPLOYER_ADDRESS}
  - Minters: vaults, liquidations contracts

Next Steps:
  1. Wait for all transactions to confirm (~10-30 min)
  2. Deploy Chainhook to monitor BTC deposits
  3. Start the relayer service to process webhook events
  4. Update oracle price regularly (or integrate price feed)
  5. Users can now create vaults and mint stablecoins!
`);
}

main().catch(console.error);
