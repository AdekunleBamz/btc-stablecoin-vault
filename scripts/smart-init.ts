/**
 * Wait for contracts to deploy, then initialize
 */

import {
  makeContractCall,
  broadcastTransaction,
  AnchorMode,
  PostConditionMode,
  principalCV,
  uintCV,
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

const CONTRACTS = {
  access: `${DEPLOYER_ADDRESS}.access`,
  oracle: `${DEPLOYER_ADDRESS}.oracle`,
  stablecoin: `${DEPLOYER_ADDRESS}.stablecoin`,
  fees: `${DEPLOYER_ADDRESS}.fees`,
  vaults: `${DEPLOYER_ADDRESS}.vaults`,
  liquidations: `${DEPLOYER_ADDRESS}.liquidations`,
};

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

async function waitForContracts(): Promise<boolean> {
  const required = ['stablecoin', 'vaults', 'liquidations'];
  console.log('\nChecking contract deployment status...');
  
  for (const name of required) {
    const exists = await checkContract(name);
    console.log(`  ${name}: ${exists ? '✓ DEPLOYED' : '⏳ PENDING'}`);
    if (!exists) return false;
  }
  return true;
}

async function getAccountNonce(): Promise<bigint> {
  const res = await fetch(`${network.coreApiUrl}/extended/v1/address/${DEPLOYER_ADDRESS}/nonces`);
  const data = await res.json();
  return BigInt(data.possible_next_nonce);
}

async function callContract(
  contractName: string,
  functionName: string,
  args: any[],
  nonce: bigint,
  privateKey: string,
  description: string
): Promise<{ success: boolean; txId: string }> {
  console.log(`\n${description}...`);
  try {
    const tx = await makeContractCall({
      contractAddress: DEPLOYER_ADDRESS,
      contractName,
      functionName,
      functionArgs: args,
      senderKey: privateKey,
      network,
      anchorMode: AnchorMode.Any,
      postConditionMode: PostConditionMode.Allow,
      fee: BigInt(50000),
      nonce,
    });
    
    const result = await broadcastTransaction(tx, network);
    if ('error' in result) {
      console.log(`   ❌ Failed: ${result.error}`);
      return { success: false, txId: tx.txid() };
    }
    console.log(`   ✅ TX: ${result.txid}`);
    return { success: true, txId: result.txid };
  } catch (e: any) {
    console.log(`   ❌ Error: ${e.message}`);
    return { success: false, txId: '' };
  }
}

async function main() {
  console.log('='.repeat(50));
  console.log('BTC Stablecoin - Smart Initialize');
  console.log('='.repeat(50));
  console.log(`Deployer: ${DEPLOYER_ADDRESS}`);

  // Check if contracts are deployed
  const ready = await waitForContracts();
  
  if (!ready) {
    console.log('\n⏳ Contracts not yet deployed on-chain.');
    console.log('   Please wait for pending transactions to confirm.');
    console.log('   This typically takes 10-30 minutes on mainnet.');
    console.log('\n   Run this script again after confirmations.');
    console.log('\n   Monitor at: https://explorer.hiro.so/address/' + DEPLOYER_ADDRESS);
    process.exit(0);
  }

  console.log('\n✅ All contracts deployed! Running initialization...\n');

  const privateKey = await getPrivateKey();
  let nonce = await getAccountNonce();
  const results: any[] = [];

  // Step 1: Update oracle price (post-price-now doesn't require init)
  const price = BigInt(100000 * 100000000); // $100,000
  results.push(await callContract('oracle', 'post-price-now', [uintCV(price)], nonce++, privateKey, 
    'Step 1: Set BTC price ($100,000)'));
  await new Promise(r => setTimeout(r, 1000));

  // Step 2: Add vaults as stablecoin minter
  results.push(await callContract('stablecoin', 'add-minter', [principalCV(CONTRACTS.vaults)], nonce++, privateKey,
    'Step 2: Add vaults as minter'));
  await new Promise(r => setTimeout(r, 1000));

  // Step 3: Add liquidations as stablecoin minter
  results.push(await callContract('stablecoin', 'add-minter', [principalCV(CONTRACTS.liquidations)], nonce++, privateKey,
    'Step 3: Add liquidations as minter'));
  await new Promise(r => setTimeout(r, 1000));

  // Step 4: Set relayer
  results.push(await callContract('vaults', 'set-relayer', [principalCV(DEPLOYER_ADDRESS)], nonce++, privateKey,
    'Step 4: Set relayer address'));

  // Summary
  console.log('\n' + '='.repeat(50));
  console.log('Initialization Summary');
  console.log('='.repeat(50));
  
  const successful = results.filter(r => r.success).length;
  const failed = results.filter(r => !r.success).length;
  
  console.log(`\nSuccessful: ${successful}`);
  console.log(`Failed: ${failed}`);
  
  if (failed === 0) {
    console.log('\n🎉 System initialization complete!');
    console.log('\nYour BTC-backed stablecoin system is ready.');
    console.log('Next: Deploy Chainhook and start the relayer service.');
  } else {
    console.log('\n⚠️  Some initialization steps failed.');
    console.log('Wait for transactions to confirm and run again.');
  }
}

main().catch(console.error);
