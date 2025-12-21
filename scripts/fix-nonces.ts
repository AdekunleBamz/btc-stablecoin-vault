/**
 * Fix stuck nonces by submitting transactions for missing nonces
 */

import {
  makeSTXTokenTransfer,
  broadcastTransaction,
  AnchorMode,
} from '@stacks/transactions';
import { StacksMainnet } from '@stacks/network';
import { generateWallet } from '@stacks/wallet-sdk';
import dotenv from 'dotenv';

dotenv.config();

const DEPLOYER_MNEMONIC = process.env.DEPLOYER_PRIVATE_KEY || '';
const DEPLOYER_ADDRESS = process.env.DEPLOYER_ADDRESS || '';
const network = new StacksMainnet();

async function getPrivateKey(): Promise<string> {
  if (/^[0-9a-fA-F]{64}$/.test(DEPLOYER_MNEMONIC)) return DEPLOYER_MNEMONIC;
  const wallet = await generateWallet({ secretKey: DEPLOYER_MNEMONIC, password: '' });
  return wallet.accounts[0].stxPrivateKey;
}

async function sendDummyTx(nonce: bigint, privateKey: string): Promise<boolean> {
  console.log(`Sending dummy tx for nonce ${nonce}...`);
  
  try {
    const tx = await makeSTXTokenTransfer({
      recipient: DEPLOYER_ADDRESS, // Send to self
      amount: BigInt(1), // 1 microSTX
      senderKey: privateKey,
      network,
      anchorMode: AnchorMode.Any,
      fee: BigInt(500000), // High fee to prioritize
      nonce,
    });

    const result = await broadcastTransaction(tx, network);
    
    if ('error' in result) {
      console.log(`   ❌ Failed: ${result.error}`);
      return false;
    }
    
    console.log(`   ✅ TX: ${result.txid}`);
    return true;
  } catch (e: any) {
    console.log(`   ❌ Error: ${e.message}`);
    return false;
  }
}

async function main() {
  console.log('='.repeat(50));
  console.log('Fix Stuck Nonces');
  console.log('='.repeat(50));

  // Get current nonce state
  const res = await fetch(`${network.coreApiUrl}/extended/v1/address/${DEPLOYER_ADDRESS}/nonces`);
  const data = await res.json();
  
  console.log(`\nCurrent nonce state:`);
  console.log(`  Last executed: ${data.last_executed_tx_nonce}`);
  console.log(`  Last mempool: ${data.last_mempool_tx_nonce}`);
  console.log(`  Missing nonces: ${JSON.stringify(data.detected_missing_nonces)}`);

  const missingNonces: number[] = data.detected_missing_nonces || [];
  
  if (missingNonces.length === 0) {
    console.log('\n✅ No missing nonces! Transactions should process normally.');
    return;
  }

  const privateKey = await getPrivateKey();
  console.log('\nPrivate key derived successfully');
  
  console.log(`\nSubmitting dummy transactions for ${missingNonces.length} missing nonces...`);
  
  // Sort nonces and fill them in order
  missingNonces.sort((a, b) => a - b);
  
  for (const nonce of missingNonces) {
    await sendDummyTx(BigInt(nonce), privateKey);
    await new Promise(r => setTimeout(r, 1500));
  }

  console.log('\n' + '='.repeat(50));
  console.log('Done!');
  console.log('='.repeat(50));
  console.log('\nMissing nonces have been filled.');
  console.log('Wait for these to confirm, then all pending txs should process.');
  console.log(`\nMonitor: https://explorer.hiro.so/address/${DEPLOYER_ADDRESS}`);
}

main().catch(console.error);
