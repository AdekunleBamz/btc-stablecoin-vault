/**
 * ============================================================================
 * Contract Deployment Script
 * ============================================================================
 * Deploys all contracts for the BTC-backed stablecoin system.
 * Execute with: npx ts-node deploy.ts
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

// ES Module __dirname equivalent
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config();

// Configuration
const NETWORK = process.env.STACKS_NETWORK || 'mainnet';
const DEPLOYER_MNEMONIC = process.env.DEPLOYER_PRIVATE_KEY || '';
const DEPLOYER_ADDRESS = process.env.DEPLOYER_ADDRESS || '';

if (!DEPLOYER_MNEMONIC) {
  console.error('DEPLOYER_PRIVATE_KEY (mnemonic) not set in environment');
  process.exit(1);
}

// Derive private key from mnemonic
async function getPrivateKey(): Promise<string> {
  // Check if it's already a hex key (64 chars)
  if (/^[0-9a-fA-F]{64}$/.test(DEPLOYER_MNEMONIC)) {
    return DEPLOYER_MNEMONIC;
  }
  
  // Otherwise treat as mnemonic
  const wallet = await generateWallet({
    secretKey: DEPLOYER_MNEMONIC,
    password: '',
  });
  
  return wallet.accounts[0].stxPrivateKey;
}

// Network setup
function getNetwork(): StacksNetwork {
  return NETWORK === 'mainnet' ? new StacksMainnet() : new StacksTestnet();
}

const network = getNetwork();

// Contract deployment order (dependencies first)
const CONTRACTS = [
  { name: 'access', file: 'access.clar' },
  { name: 'oracle', file: 'oracle.clar' },
  { name: 'stablecoin', file: 'stablecoin.clar' },
  { name: 'fees', file: 'fees.clar' },
  { name: 'vaults', file: 'vaults.clar' },
  { name: 'liquidations', file: 'liquidations.clar' },
];

interface DeploymentResult {
  contractName: string;
  txId: string;
  success: boolean;
  error?: string;
}

async function deployContract(
  contractName: string,
  sourceCode: string,
  nonce: bigint,
  privateKey: string
): Promise<DeploymentResult> {
  console.log(`\nDeploying ${contractName}...`);

  try {
    const deployTx = await makeContractDeploy({
      contractName,
      codeBody: sourceCode,
      senderKey: privateKey,
      network,
      anchorMode: AnchorMode.Any,
      postConditionMode: PostConditionMode.Allow,
      fee: BigInt(100000), // 0.1 STX
      nonce,
    });

    console.log(`   Transaction ID: ${deployTx.txid()}`);

    const result = await broadcastTransaction(deployTx, network);

    if ('error' in result) {
      console.error(`   Broadcast failed: ${result.error}`);
      return {
        contractName,
        txId: deployTx.txid(),
        success: false,
        error: result.error,
      };
    }

    console.log(`   Broadcast successful: ${result.txid}`);
    return {
      contractName,
      txId: result.txid,
      success: true,
    };
  } catch (error: any) {
    console.error(`   Deployment failed: ${error.message}`);
    return {
      contractName,
      txId: '',
      success: false,
      error: error.message,
    };
  }
}

async function getAccountNonce(): Promise<bigint> {
  const response = await fetch(
    `${network.coreApiUrl}/extended/v1/address/${DEPLOYER_ADDRESS}/nonces`
  );
  const data = await response.json();
  return BigInt(data.possible_next_nonce);
}

async function main() {
  console.log('BTC-Backed Stablecoin Contract Deployment');
  console.log('============================================');
  console.log(`Network: ${NETWORK}`);
  console.log(`Deployer: ${DEPLOYER_ADDRESS}`);
  console.log(`API URL: ${network.coreApiUrl}`);

  // Derive private key from mnemonic
  console.log('Deriving private key from mnemonic...');
  const privateKey = await getPrivateKey();
  console.log('Private key derived successfully');

  const results: DeploymentResult[] = [];
  let nonce = await getAccountNonce();

  for (const contract of CONTRACTS) {
    const contractPath = path.join(__dirname, '..', 'contracts', contract.file);
    
    if (!fs.existsSync(contractPath)) {
      console.error(`Contract file not found: ${contractPath}`);
      results.push({
        contractName: contract.name,
        txId: '',
        success: false,
        error: 'File not found',
      });
      continue;
    }

    const sourceCode = fs.readFileSync(contractPath, 'utf8');
    const result = await deployContract(contract.name, sourceCode, nonce, privateKey);
    results.push(result);

    if (result.success) {
      nonce++;
      // Wait a bit between deployments
      await new Promise(resolve => setTimeout(resolve, 2000));
    }
  }

  // Summary
  console.log('\n📋 Deployment Summary');
  console.log('=====================');
  
  const successful = results.filter(r => r.success);
  const failed = results.filter(r => !r.success);

  console.log(`\n✅ Successful: ${successful.length}`);
  successful.forEach(r => {
    console.log(`   - ${r.contractName}: ${r.txId}`);
  });

  if (failed.length > 0) {
    console.log(`\n❌ Failed: ${failed.length}`);
    failed.forEach(r => {
      console.log(`   - ${r.contractName}: ${r.error}`);
    });
  }

  // Generate deployment info
  const deploymentInfo = {
    network: NETWORK,
    deployer: DEPLOYER_ADDRESS,
    timestamp: new Date().toISOString(),
    contracts: results.reduce((acc, r) => {
      acc[r.contractName] = {
        address: `${DEPLOYER_ADDRESS}.${r.contractName}`,
        txId: r.txId,
        success: r.success,
      };
      return acc;
    }, {} as Record<string, any>),
  };

  const deploymentPath = path.join(__dirname, 'deployment.json');
  fs.writeFileSync(deploymentPath, JSON.stringify(deploymentInfo, null, 2));
  console.log(`\n💾 Deployment info saved to: ${deploymentPath}`);

  console.log('\n🎉 Deployment complete!');
  console.log('\nNext steps:');
  console.log('1. Wait for transactions to confirm');
  console.log('2. Initialize access control: call access.initialize()');
  console.log('3. Set contract references in vaults.set-contracts()');
  console.log('4. Add oracle publisher: call oracle.add-publisher()');
  console.log('5. Set relayer address: call vaults.set-relayer()');
  console.log('6. Add stablecoin minter: call stablecoin.add-minter()');
}

main().catch(console.error);
