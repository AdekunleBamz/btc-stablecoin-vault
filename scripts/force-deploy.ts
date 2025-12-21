/**
 * Force redeploy contracts with higher fees to replace stuck transactions
 */

import {
  makeContractDeploy,
  broadcastTransaction,
  AnchorMode,
  PostConditionMode,
} from '@stacks/transactions';
import { StacksMainnet } from '@stacks/network';
import { generateWallet } from '@stacks/wallet-sdk';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config();

const DEPLOYER_MNEMONIC = process.env.DEPLOYER_PRIVATE_KEY || '';
const DEPLOYER_ADDRESS = process.env.DEPLOYER_ADDRESS || '';
const network = new StacksMainnet();

// Contracts to deploy - only the ones that failed
const CONTRACTS = [
  { name: 'stablecoin', file: 'stablecoin.clar' },
  { name: 'vaults', file: 'vaults.clar' },
  { name: 'liquidations', file: 'liquidations.clar' },
];

async function getPrivateKey(): Promise<string> {
  if (/^[0-9a-fA-F]{64}$/.test(DEPLOYER_MNEMONIC)) return DEPLOYER_MNEMONIC;
  const wallet = await generateWallet({ secretKey: DEPLOYER_MNEMONIC, password: '' });
  return wallet.accounts[0].stxPrivateKey;
}

async function checkContract(name: string): Promise<boolean> {
  try {
    const res = await fetch(`${network.coreApiUrl}/v2/contracts/interface/${DEPLOYER_ADDRESS}/${name}`);
    const text = await res.text();
    return !text.includes('No contract interface data found');
  } catch {
    return false;
  }
}

async function deployContract(
  contractName: string,
  sourceCode: string,
  nonce: bigint,
  privateKey: string,
  fee: bigint
): Promise<{ success: boolean; txId: string; error?: string }> {
  console.log(`\nDeploying ${contractName} (nonce: ${nonce}, fee: ${fee})...`);

  try {
    const deployTx = await makeContractDeploy({
      contractName,
      codeBody: sourceCode,
      senderKey: privateKey,
      network,
      anchorMode: AnchorMode.Any,
      postConditionMode: PostConditionMode.Allow,
      fee,
      nonce,
    });

    console.log(`   TX ID: ${deployTx.txid()}`);

    const result = await broadcastTransaction(deployTx, network);

    if ('error' in result) {
      console.log(`   ❌ Broadcast failed: ${result.error}`);
      if (result.reason) console.log(`   Reason: ${result.reason}`);
      return { success: false, txId: deployTx.txid(), error: result.error };
    }

    console.log(`   ✅ Broadcast successful`);
    return { success: true, txId: result.txid };
  } catch (error: any) {
    console.log(`   ❌ Error: ${error.message}`);
    return { success: false, txId: '', error: error.message };
  }
}

async function main() {
  console.log('='.repeat(50));
  console.log('Force Redeploy Failed Contracts');
  console.log('='.repeat(50));
  console.log(`Deployer: ${DEPLOYER_ADDRESS}`);
  console.log(`Network: mainnet`);

  // Check which contracts need deployment
  console.log('\nChecking existing contracts...');
  const needsDeploy: typeof CONTRACTS = [];
  
  for (const contract of CONTRACTS) {
    const exists = await checkContract(contract.name);
    console.log(`  ${contract.name}: ${exists ? '✓ EXISTS (skip)' : '✗ MISSING (will deploy)'}`);
    if (!exists) needsDeploy.push(contract);
  }

  if (needsDeploy.length === 0) {
    console.log('\n✅ All contracts already deployed!');
    console.log('Run: npx ts-node smart-init.ts');
    return;
  }

  const privateKey = await getPrivateKey();
  console.log('\nPrivate key derived successfully');

  // Get fresh nonce - use possible_next_nonce to avoid conflicts
  const nonceRes = await fetch(`${network.coreApiUrl}/extended/v1/address/${DEPLOYER_ADDRESS}/nonces`);
  const nonceData = await nonceRes.json();
  
  console.log(`\nNonce info:`);
  console.log(`  Last executed: ${nonceData.last_executed_tx_nonce}`);
  console.log(`  Last mempool: ${nonceData.last_mempool_tx_nonce}`);
  console.log(`  Next possible: ${nonceData.possible_next_nonce}`);
  
  let nonce = BigInt(nonceData.possible_next_nonce);
  
  // Use higher fee to prioritize and replace any stuck txs
  const HIGH_FEE = BigInt(500000); // 0.5 STX - much higher to ensure inclusion
  
  console.log(`\nUsing high fee: ${HIGH_FEE} microSTX (0.5 STX) per contract`);

  const results: any[] = [];

  for (const contract of needsDeploy) {
    const contractPath = path.join(__dirname, '..', 'contracts', contract.file);
    
    if (!fs.existsSync(contractPath)) {
      console.log(`\n❌ File not found: ${contractPath}`);
      continue;
    }

    const sourceCode = fs.readFileSync(contractPath, 'utf8');
    const result = await deployContract(contract.name, sourceCode, nonce, privateKey, HIGH_FEE);
    results.push({ name: contract.name, ...result });

    if (result.success) {
      nonce++;
      await new Promise(r => setTimeout(r, 2000));
    }
  }

  // Summary
  console.log('\n' + '='.repeat(50));
  console.log('Deployment Summary');
  console.log('='.repeat(50));

  const successful = results.filter(r => r.success);
  const failed = results.filter(r => !r.success);

  if (successful.length > 0) {
    console.log(`\n✅ Successful: ${successful.length}`);
    successful.forEach(r => console.log(`   - ${r.name}: ${r.txId}`));
  }

  if (failed.length > 0) {
    console.log(`\n❌ Failed: ${failed.length}`);
    failed.forEach(r => console.log(`   - ${r.name}: ${r.error}`));
  }

  console.log('\n📋 Next steps:');
  console.log('1. Wait for transactions to confirm (~10-30 min)');
  console.log('2. Run: npx ts-node smart-init.ts');
  console.log(`\nMonitor: https://explorer.hiro.so/address/${DEPLOYER_ADDRESS}`);
}

main().catch(console.error);
