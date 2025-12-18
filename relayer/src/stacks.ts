/**
 * ============================================================================
 * Stacks Integration Module
 * ============================================================================
 * Handles all interactions with the Stacks blockchain.
 * Signs and broadcasts transactions to credit collateral.
 */

import {
  makeContractCall,
  broadcastTransaction,
  AnchorMode,
  PostConditionMode,
  uintCV,
  principalCV,
  bufferCV,
  TxBroadcastResult,
  cvToValue,
  fetchCallReadOnlyFunction,
} from '@stacks/transactions';
import { StacksNetwork, StacksMainnet, StacksTestnet } from '@stacks/network';
import { config } from './config';
import logger from './logger';

// Network configuration
function getNetwork(): StacksNetwork {
  switch (config.stacks.network) {
    case 'mainnet':
      return new StacksMainnet();
    case 'testnet':
    default:
      return new StacksTestnet();
  }
}

const network = getNetwork();

/**
 * Credit collateral to a user's vault
 * Called when a BTC deposit is confirmed on Bitcoin mainnet
 */
export async function creditCollateral(
  userAddress: string,
  vaultId: number,
  amountSatoshis: bigint,
  btcTxId: string,
  vout: number
): Promise<TxBroadcastResult> {
  logger.info('Preparing credit-collateral transaction', {
    userAddress,
    vaultId,
    amountSatoshis: amountSatoshis.toString(),
    btcTxId,
    vout,
  });

  // Create the btc-txid buffer (32 bytes txid + 4 bytes vout = 36 bytes)
  const txIdBuffer = Buffer.from(btcTxId, 'hex');
  const voutBuffer = Buffer.alloc(4);
  voutBuffer.writeUInt32LE(vout, 0);
  const combinedBuffer = Buffer.concat([txIdBuffer, voutBuffer]);

  try {
    const txOptions = {
      contractAddress: config.contracts.vaultsAddress,
      contractName: config.contracts.vaultsName,
      functionName: 'credit-collateral',
      functionArgs: [
        principalCV(userAddress),           // user principal
        uintCV(vaultId),                    // vault-id
        uintCV(amountSatoshis),             // amount in satoshis
        bufferCV(combinedBuffer),           // btc-txid:vout (36 bytes)
      ],
      senderKey: config.stacks.relayerPrivateKey,
      network,
      anchorMode: AnchorMode.Any,
      postConditionMode: PostConditionMode.Allow,
      fee: BigInt(10000), // 0.01 STX fee - adjust as needed
    };

    const transaction = await makeContractCall(txOptions);
    logger.info('Transaction created', { txId: transaction.txid() });

    const result = await broadcastTransaction({ transaction, network });
    
    if ('error' in result) {
      logger.error('Transaction broadcast failed', { error: result.error, reason: result.reason });
      throw new Error(`Broadcast failed: ${result.error} - ${result.reason}`);
    }

    logger.info('Transaction broadcast successful', { 
      txId: result.txid,
      userAddress,
      vaultId,
      amount: amountSatoshis.toString(),
    });

    return result;
  } catch (error) {
    logger.error('Failed to credit collateral', { error, userAddress, vaultId });
    throw error;
  }
}

/**
 * Check if a BTC transaction has already been processed
 */
export async function isTxProcessed(btcTxId: string, vout: number): Promise<boolean> {
  try {
    const txIdBuffer = Buffer.from(btcTxId, 'hex');
    const voutBuffer = Buffer.alloc(4);
    voutBuffer.writeUInt32LE(vout, 0);
    const combinedBuffer = Buffer.concat([txIdBuffer, voutBuffer]);

    const result = await fetchCallReadOnlyFunction({
      contractAddress: config.contracts.vaultsAddress,
      contractName: config.contracts.vaultsName,
      functionName: 'is-tx-processed',
      functionArgs: [bufferCV(combinedBuffer)],
      network,
      senderAddress: config.stacks.relayerAddress,
    });

    return cvToValue(result) === true;
  } catch (error) {
    logger.error('Failed to check if tx is processed', { error, btcTxId, vout });
    throw error;
  }
}

/**
 * Get vault information
 */
export async function getVault(vaultId: number): Promise<any> {
  try {
    const result = await fetchCallReadOnlyFunction({
      contractAddress: config.contracts.vaultsAddress,
      contractName: config.contracts.vaultsName,
      functionName: 'get-vault',
      functionArgs: [uintCV(vaultId)],
      network,
      senderAddress: config.stacks.relayerAddress,
    });

    return cvToValue(result);
  } catch (error) {
    logger.error('Failed to get vault', { error, vaultId });
    throw error;
  }
}

/**
 * Get user's vaults
 */
export async function getUserVaults(userAddress: string): Promise<number[]> {
  try {
    const result = await fetchCallReadOnlyFunction({
      contractAddress: config.contracts.vaultsAddress,
      contractName: config.contracts.vaultsName,
      functionName: 'get-user-vaults',
      functionArgs: [principalCV(userAddress)],
      network,
      senderAddress: config.stacks.relayerAddress,
    });

    return cvToValue(result) as number[];
  } catch (error) {
    logger.error('Failed to get user vaults', { error, userAddress });
    throw error;
  }
}

/**
 * Get system parameters
 */
export async function getSystemParams(): Promise<any> {
  try {
    const result = await fetchCallReadOnlyFunction({
      contractAddress: config.contracts.vaultsAddress,
      contractName: config.contracts.vaultsName,
      functionName: 'get-system-params',
      network,
      senderAddress: config.stacks.relayerAddress,
    });

    return cvToValue(result);
  } catch (error) {
    logger.error('Failed to get system params', { error });
    throw error;
  }
}
