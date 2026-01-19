/**
 * ============================================================================
 * Redeploy Failed Contracts
 * ============================================================================
 * Redeploys contracts that failed in the initial deployment.
 * Execute with: npx ts-node redeploy.ts
 */

import {
  makeContractDeploy,
  broadcastTransaction,
  AnchorMode,
  PostConditionMode,
} from '@stacks/transactions';
import { StacksNetwork, StacksTestnet, StacksMainnet } from '@stacks/network';
import { generateWallet } from '@stacks/wallet-sdk';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config();

const NETWORK = process.env.STACKS_NETWORK || 'mainnet';
const DEPLOYER_MNEMONIC = process.env.DEPLOYER_PRIVATE_KEY || '';
const DEPLOYER_ADDRESS = process.env.DEPLOYER_ADDRESS || '';

if (!DEPLOYER_MNEMONIC) {
  console.error('DEPLOYER_PRIVATE_KEY not set');
  process.exit(1);
}

function getNetwork(): StacksNetwork {
  return NETWORK === 'mainnet' ? new StacksMainnet() : new StacksTestnet();
}

const network = getNetwork();

// Only contracts that need to be redeployed
const CONTRACTS_TO_REDEPLOY = [
  { name: 'stablecoin', file: 'stablecoin.clar' },
  { name: 'vaults', file: 'vaults.clar' },
  { name: 'liquidations', file: 'liquidations.clar' },
];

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

async function deployContract(
  contractName: string,
  sourceCode: string,
  nonce: bigint,
  privateKey: string
): Promise<{ success: boolean; txId: string; error?: string }> {
  console.log(`\nDeploying ${contractName}...`);

  try {
    const deployTx = await makeContractDeploy({
      contractName,
      codeBody: sourceCode,
      senderKey: privateKey,
      network,
      anchorMode: AnchorMode.Any,
      postConditionMode: PostConditionMode.Allow,
      fee: BigInt(150000), // 0.15 STX (slightly higher for complex contracts)
      nonce,
    });

    console.log(`   Transaction ID: ${deployTx.txid()}`);

    const result = await broadcastTransaction(deployTx, network);

    if ('error' in result) {
      console.error(`   Broadcast failed: ${result.error}`);
      return { success: false, txId: deployTx.txid(), error: result.error };
    }

    console.log(`   Broadcast successful: ${result.txid}`);
    return { success: true, txId: result.txid };
  } catch (error: any) {
    console.error(`   Deployment failed: ${error.message}`);
    return { success: false, txId: '', error: error.message };
  }
}

async function main() {
  console.log('Redeploying Failed Contracts');
  console.log('============================');
  console.log(`Network: ${NETWORK}`);
  console.log(`Deployer: ${DEPLOYER_ADDRESS}`);

  const privateKey = await getPrivateKey();
  console.log('Private key derived successfully');

  const results: any[] = [];
  let nonce = await getAccountNonce();

  for (const contract of CONTRACTS_TO_REDEPLOY) {
    const contractPath = path.join(__dirname, '..', 'contracts', contract.file);
    
    if (!fs.existsSync(contractPath)) {
      console.error(`Contract file not found: ${contractPath}`);
      continue;
    }

    const sourceCode = fs.readFileSync(contractPath, 'utf8');
    const result = await deployContract(contract.name, sourceCode, nonce, privateKey);
    results.push({ name: contract.name, ...result });

    if (result.success) {
      nonce++;
      await new Promise(resolve => setTimeout(resolve, 2000));
    }
  }

  console.log('\n============================');
  console.log('Redeployment Summary');
  console.log('============================');

  const successful = results.filter(r => r.success);
  const failed = results.filter(r => !r.success);

  console.log(`\nSuccessful: ${successful.length}`);
  successful.forEach(r => console.log(`   - ${r.name}: ${r.txId}`));

  if (failed.length > 0) {
    console.log(`\nFailed: ${failed.length}`);
    failed.forEach(r => console.log(`   - ${r.name}: ${r.error}`));
  }

  // Save results
  fs.writeFileSync(
    path.join(__dirname, 'redeploy-results.json'),
    JSON.stringify({ timestamp: new Date().toISOString(), results }, null, 2)
  );
}

main().catch(console.error);
