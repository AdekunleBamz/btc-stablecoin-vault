/**
 * ============================================================================
 * Demo Flow Script
 * ============================================================================
 * Demonstrates the full flow of the stablecoin system:
 * 1. Open a vault
 * 2. Credit collateral (simulated Chainhook)
 * 3. Mint stablecoins
 * 4. Repay debt
 * 5. Withdraw collateral
 * 6. Close vault
 */

import {
  makeContractCall,
  broadcastTransaction,
  AnchorMode,
  PostConditionMode,
  uintCV,
  principalCV,
  bufferCV,
  cvToValue,
  fetchCallReadOnlyFunction,
} from '@stacks/transactions';
import { StacksNetwork, StacksTestnet, StacksMainnet } from '@stacks/network';
import dotenv from 'dotenv';
import * as fs from 'fs';
import * as path from 'path';

dotenv.config();

// Configuration
const NETWORK = process.env.STACKS_NETWORK || 'testnet';
const USER_KEY = process.env.USER_PRIVATE_KEY || process.env.DEPLOYER_PRIVATE_KEY || '';
const USER_ADDRESS = process.env.USER_ADDRESS || process.env.DEPLOYER_ADDRESS || '';
const DEPLOYER_ADDRESS = process.env.DEPLOYER_ADDRESS || '';

// Load deployment info
let deploymentInfo: any = {};
const deploymentPath = path.join(__dirname, 'deployment.json');
if (fs.existsSync(deploymentPath)) {
  deploymentInfo = JSON.parse(fs.readFileSync(deploymentPath, 'utf8'));
}

function getNetwork(): StacksNetwork {
  return NETWORK === 'mainnet' ? new StacksMainnet() : new StacksTestnet();
}

const network = getNetwork();

// Helper to wait for transaction
async function waitForTx(txId: string, maxAttempts = 30): Promise<boolean> {
  console.log(`   ⏳ Waiting for transaction ${txId}...`);
  
  for (let i = 0; i < maxAttempts; i++) {
    await new Promise(resolve => setTimeout(resolve, 10000)); // 10 second intervals
    
    try {
      const response = await fetch(`${network.coreApiUrl}/extended/v1/tx/${txId}`);
      const data = await response.json();
      
      if (data.tx_status === 'success') {
        console.log(`   ✅ Transaction confirmed!`);
        return true;
      } else if (data.tx_status === 'abort_by_response' || data.tx_status === 'abort_by_post_condition') {
        console.log(`   ❌ Transaction failed: ${data.tx_status}`);
        return false;
      }
      
      console.log(`   ... status: ${data.tx_status}`);
    } catch {
      // Continue waiting
    }
  }
  
  console.log(`   ⚠️ Transaction not confirmed after ${maxAttempts} attempts`);
  return false;
}

// Get nonce
async function getAccountNonce(address: string): Promise<bigint> {
  const response = await fetch(
    `${network.coreApiUrl}/extended/v1/address/${address}/nonces`
  );
  const data = await response.json();
  return BigInt(data.possible_next_nonce);
}

// Contract call helper
async function callContract(
  contractAddress: string,
  contractName: string,
  functionName: string,
  args: any[],
  senderKey: string,
  nonce: bigint
): Promise<{ txId: string; success: boolean }> {
  const txOptions = {
    contractAddress,
    contractName,
    functionName,
    functionArgs: args,
    senderKey,
    network,
    anchorMode: AnchorMode.Any,
    postConditionMode: PostConditionMode.Allow,
    fee: BigInt(50000),
    nonce,
  };

  const tx = await makeContractCall(txOptions);
  const result = await broadcastTransaction({ transaction: tx, network });

  if ('error' in result) {
    return { txId: tx.txid(), success: false };
  }

  return { txId: result.txid, success: true };
}

// Read-only call helper
async function readContract(
  contractAddress: string,
  contractName: string,
  functionName: string,
  args: any[]
): Promise<any> {
  const result = await fetchCallReadOnlyFunction({
    contractAddress,
    contractName,
    functionName,
    functionArgs: args,
    network,
    senderAddress: USER_ADDRESS,
  });

  return cvToValue(result);
}

// ============================================================================
// Demo Flow
// ============================================================================

async function demo() {
  console.log('🎬 BTC-Backed Stablecoin Demo Flow');
  console.log('==================================');
  console.log(`Network: ${NETWORK}`);
  console.log(`User: ${USER_ADDRESS}`);
  console.log(`Deployer: ${DEPLOYER_ADDRESS}\n`);

  if (!USER_KEY) {
    console.error('❌ USER_PRIVATE_KEY not set');
    process.exit(1);
  }

  let nonce = await getAccountNonce(USER_ADDRESS);
  const vaultsContract = DEPLOYER_ADDRESS;
  const vaultsName = 'vaults';

  // ============================================================================
  // Step 1: Open a Vault
  // ============================================================================
  console.log('\n📦 Step 1: Opening a new vault...');
  
  const openResult = await callContract(
    vaultsContract,
    vaultsName,
    'open-vault',
    [],
    USER_KEY,
    nonce
  );

  if (!openResult.success) {
    console.error('   ❌ Failed to open vault');
    return;
  }

  console.log(`   Transaction: ${openResult.txId}`);
  const openConfirmed = await waitForTx(openResult.txId);
  
  if (!openConfirmed) {
    console.log('   ⚠️ Continuing anyway for demo...');
  }

  nonce++;

  // Get user's vaults
  console.log('\n   Fetching user vaults...');
  try {
    const userVaults = await readContract(
      vaultsContract,
      vaultsName,
      'get-user-vaults',
      [principalCV(USER_ADDRESS)]
    );
    console.log(`   User vaults: ${JSON.stringify(userVaults)}`);
  } catch (e: any) {
    console.log(`   Could not fetch vaults: ${e.message}`);
  }

  // Assume vault ID 1 for demo
  const vaultId = 1;

  // ============================================================================
  // Step 2: Credit Collateral (Simulated Chainhook Call)
  // ============================================================================
  console.log('\n💰 Step 2: Crediting collateral (simulated BTC deposit)...');
  console.log('   Note: In production, this is called by the Chainhook relayer');

  // This would normally be called by the relayer
  // For demo, we'll call deposit-collateral instead if user has wrapped BTC
  // Or we need to be the relayer to call credit-collateral

  // Simulated values
  const collateralAmount = BigInt(100000000); // 1 BTC in satoshis
  const btcTxId = '0000000000000000000000000000000000000000000000000000000000000001';
  const vout = 0;

  // Create btc-txid buffer (32 bytes txid + 4 bytes vout)
  const txIdBuffer = Buffer.from(btcTxId, 'hex');
  const voutBuffer = Buffer.alloc(4);
  voutBuffer.writeUInt32LE(vout, 0);
  const combinedBuffer = Buffer.concat([txIdBuffer, voutBuffer]);

  console.log(`   Vault ID: ${vaultId}`);
  console.log(`   Amount: ${collateralAmount.toString()} satoshis (1 BTC)`);
  console.log(`   BTC TxID: ${btcTxId.slice(0, 16)}...`);

  // Note: credit-collateral can only be called by relayer
  // For demo purposes, showing the call structure
  console.log('   ⚠️ Skipping actual credit-collateral call (requires relayer authorization)');
  console.log('   In production flow:');
  console.log('   1. User sends BTC to custody address');
  console.log('   2. Chainhook detects deposit after 6 confirmations');
  console.log('   3. Relayer calls credit-collateral on Stacks');

  // ============================================================================
  // Step 3: Check Vault Status
  // ============================================================================
  console.log('\n📊 Step 3: Checking vault status...');

  try {
    const vaultInfo = await readContract(
      vaultsContract,
      vaultsName,
      'get-vault-info',
      [uintCV(vaultId)]
    );
    
    if (vaultInfo) {
      console.log('   Vault Info:');
      console.log(`   - Owner: ${vaultInfo.owner}`);
      console.log(`   - Collateral: ${vaultInfo.collateral} satoshis`);
      console.log(`   - Debt: ${vaultInfo.debt} BTCD`);
      console.log(`   - Collateral Value (USD): ${vaultInfo['collateral-value-usd']}`);
      console.log(`   - Collateral Ratio: ${vaultInfo['collateral-ratio']} BPS`);
      console.log(`   - Liquidatable: ${vaultInfo['is-liquidatable']}`);
      console.log(`   - Status: ${vaultInfo.status}`);
    } else {
      console.log('   Vault not found');
    }
  } catch (e: any) {
    console.log(`   Could not fetch vault info: ${e.message}`);
  }

  // ============================================================================
  // Step 4: Mint Stablecoins
  // ============================================================================
  console.log('\n🏦 Step 4: Minting stablecoins...');
  console.log('   Note: Requires collateral to be deposited first');

  const mintAmount = BigInt(10000000000); // 10,000 BTCD (1e6 decimals)
  
  console.log(`   Vault ID: ${vaultId}`);
  console.log(`   Mint Amount: ${mintAmount.toString()} (10,000 BTCD)`);

  // Would call: vaults.mint(vault-id, stable-amount)
  // Skipping actual call since we don't have collateral credited
  console.log('   ⚠️ Skipping mint call (requires collateral first)');

  // ============================================================================
  // Step 5: Repay Debt
  // ============================================================================
  console.log('\n💳 Step 5: Repaying debt...');
  console.log('   Note: Requires stablecoins to be minted first');

  const repayAmount = BigInt(5000000000); // 5,000 BTCD
  
  console.log(`   Vault ID: ${vaultId}`);
  console.log(`   Repay Amount: ${repayAmount.toString()} (5,000 BTCD)`);
  console.log('   ⚠️ Skipping repay call (requires minted stablecoins)');

  // ============================================================================
  // Step 6: Withdraw Collateral
  // ============================================================================
  console.log('\n📤 Step 6: Withdrawing collateral...');
  console.log('   Note: Must maintain minimum collateral ratio');

  const withdrawAmount = BigInt(10000000); // 0.1 BTC
  
  console.log(`   Vault ID: ${vaultId}`);
  console.log(`   Withdraw Amount: ${withdrawAmount.toString()} satoshis (0.1 BTC)`);
  console.log('   ⚠️ Skipping withdraw call (requires collateral first)');

  // ============================================================================
  // Step 7: Close Vault
  // ============================================================================
  console.log('\n🔒 Step 7: Closing vault...');
  console.log('   Note: Requires zero debt to close');

  console.log(`   Vault ID: ${vaultId}`);
  console.log('   ⚠️ Skipping close call (requires zero debt)');

  // ============================================================================
  // System Status
  // ============================================================================
  console.log('\n📈 System Status:');

  try {
    const systemParams = await readContract(
      vaultsContract,
      vaultsName,
      'get-system-params',
      []
    );
    
    console.log('   System Parameters:');
    console.log(`   - Min Collateral Ratio: ${systemParams['min-collateral-ratio']} BPS (${systemParams['min-collateral-ratio'] / 100}%)`);
    console.log(`   - Liquidation Ratio: ${systemParams['liquidation-ratio']} BPS (${systemParams['liquidation-ratio'] / 100}%)`);
    console.log(`   - Total Collateral: ${systemParams['total-collateral']} satoshis`);
    console.log(`   - Total Debt: ${systemParams['total-debt']} BTCD`);
    console.log(`   - Vault Count: ${systemParams['vault-count']}`);
    console.log(`   - Paused: ${systemParams.paused}`);
  } catch (e: any) {
    console.log(`   Could not fetch system params: ${e.message}`);
  }

  // ============================================================================
  // Summary
  // ============================================================================
  console.log('\n🎉 Demo Complete!');
  console.log('================\n');
  console.log('This demo showed the structure of the stablecoin system.');
  console.log('For a full end-to-end test:\n');
  console.log('1. Deploy all contracts using: npm run deploy');
  console.log('2. Initialize access control and set roles');
  console.log('3. Start the Chainhook relayer service');
  console.log('4. Send BTC to the custody address with OP_RETURN memo');
  console.log('5. Wait for confirmations and collateral credit');
  console.log('6. Mint stablecoins against your collateral');
  console.log('7. Monitor vault health and repay/withdraw as needed');
}

demo().catch(console.error);
