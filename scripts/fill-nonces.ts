/**
 * Fill missing nonces with detailed error reporting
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

async function main() {
  const network = new StacksMainnet();
  
  console.log('Getting nonce state...');
  const res = await fetch(`${network.coreApiUrl}/extended/v1/address/${DEPLOYER_ADDRESS}/nonces`);
  const data = await res.json();
  console.log('Missing nonces:', data.detected_missing_nonces);
  
  const wallet = await generateWallet({ secretKey: DEPLOYER_MNEMONIC, password: '' });
  const privateKey = wallet.accounts[0].stxPrivateKey;
  
  const missingNonces = data.detected_missing_nonces || [];
  
  for (const nonce of missingNonces.sort((a: number, b: number) => a - b)) {
    console.log(`\n>>> Submitting nonce ${nonce} with 1 STX fee...`);
    
    try {
      // Use Hiro's faucet address as recipient (any valid address works)
      const RECIPIENT = 'SP2C2YFP12AJZB4MABJBAJ55XECVS7E4PMMZ89YZR';
      
      const tx = await makeSTXTokenTransfer({
        recipient: RECIPIENT,
        amount: BigInt(1),
        senderKey: privateKey,
        network,
        anchorMode: AnchorMode.Any,
        fee: BigInt(1000000), // 1 STX
        nonce: BigInt(nonce),
      });
      
      console.log(`   TX ID: ${tx.txid()}`);
      
      const result = await broadcastTransaction(tx, network);
      
      if ('error' in result) {
        console.log(`   Error: ${result.error}`);
        console.log(`   Reason: ${(result as any).reason || 'unknown'}`);
        console.log(`   Reason Data: ${JSON.stringify((result as any).reason_data || {})}`);
      } else {
        console.log(`   ✅ Success: ${result.txid}`);
      }
    } catch (e: any) {
      console.log(`   Exception: ${e.message}`);
    }
    
    await new Promise(r => setTimeout(r, 2000));
  }
  
  console.log('\n\nDone! Check mempool status...');
  
  // Recheck
  const res2 = await fetch(`${network.coreApiUrl}/extended/v1/address/${DEPLOYER_ADDRESS}/nonces`);
  const data2 = await res2.json();
  console.log('Updated missing nonces:', data2.detected_missing_nonces);
}

main().catch(console.error);
