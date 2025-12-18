/**
 * ============================================================================
 * Chainhook Event Handler Module
 * ============================================================================
 * Processes incoming Chainhook events for Bitcoin deposits.
 * Validates, parses, and triggers Stacks contract calls.
 */

import { config } from './config';
import logger from './logger';
import { creditCollateral, isTxProcessed, getUserVaults } from './stacks';

// ============================================================================
// Type Definitions
// ============================================================================

export interface ChainhookPayload {
  chainhook: {
    uuid: string;
    predicate: {
      scope: string;
      operation: string;
    };
  };
  apply: ApplyBlock[];
  rollback?: ApplyBlock[];
}

export interface ApplyBlock {
  block_identifier: {
    index: number;
    hash: string;
  };
  parent_block_identifier: {
    index: number;
    hash: string;
  };
  timestamp: number;
  transactions: BitcoinTransaction[];
}

export interface BitcoinTransaction {
  transaction_identifier: {
    hash: string;
  };
  operations: any[];
  metadata: {
    inputs: TxInput[];
    outputs: TxOutput[];
    proof?: string;
  };
}

export interface TxInput {
  previous_output: {
    txid: string;
    vout: number;
  };
  script_sig: string;
  sequence: number;
  witness?: string[];
}

export interface TxOutput {
  value: number;
  script_pubkey: string;
  script_pubkey_type: string;
  address?: string;
}

export interface ParsedDeposit {
  txId: string;
  vout: number;
  amount: bigint;
  toAddress: string;
  fromAddresses: string[];
  blockHeight: number;
  blockHash: string;
  timestamp: number;
  opReturnData?: string;
  stacksAddress?: string;
  vaultId?: number;
}

// ============================================================================
// In-Memory State (Replace with Database in Production)
// ============================================================================

// Track pending deposits waiting for confirmations
const pendingDeposits = new Map<string, {
  deposit: ParsedDeposit;
  firstSeenBlock: number;
  confirmations: number;
}>();

// Track processed transactions to prevent duplicates
const processedTxs = new Set<string>();

// User address mappings (in production, use database or on-chain registry)
// Maps Bitcoin addresses to Stacks addresses and vault IDs
const userMappings = new Map<string, { stacksAddress: string; vaultId: number }>();

// ============================================================================
// Event Handlers
// ============================================================================

/**
 * Handle incoming Chainhook Bitcoin deposit event
 */
export async function handleBtcDeposit(payload: ChainhookPayload): Promise<void> {
  logger.info('Received Chainhook payload', {
    uuid: payload.chainhook.uuid,
    applyBlocks: payload.apply.length,
    rollbackBlocks: payload.rollback?.length || 0,
  });

  // Handle rollbacks first
  if (payload.rollback && payload.rollback.length > 0) {
    await handleRollback(payload.rollback);
  }

  // Process new blocks
  for (const block of payload.apply) {
    await processBlock(block);
  }
}

/**
 * Handle incoming deposit with OP_RETURN memo
 */
export async function handleBtcDepositWithMemo(payload: ChainhookPayload): Promise<void> {
  logger.info('Received Chainhook memo payload', {
    uuid: payload.chainhook.uuid,
  });

  for (const block of payload.apply) {
    await processBlockWithMemo(block);
  }
}

/**
 * Process a Bitcoin block for deposits
 */
async function processBlock(block: ApplyBlock): Promise<void> {
  const blockHeight = block.block_identifier.index;
  const blockHash = block.block_identifier.hash;
  
  logger.info('Processing block', { blockHeight, blockHash });

  for (const tx of block.transactions) {
    const deposits = parseDepositsFromTx(tx, block);
    
    for (const deposit of deposits) {
      await handleDeposit(deposit);
    }
  }

  // Update confirmations for pending deposits
  await updatePendingConfirmations(blockHeight);
}

/**
 * Process block looking for OP_RETURN memos
 */
async function processBlockWithMemo(block: ApplyBlock): Promise<void> {
  for (const tx of block.transactions) {
    const deposits = parseDepositsWithMemo(tx, block);
    
    for (const deposit of deposits) {
      await handleDeposit(deposit);
    }
  }
}

/**
 * Parse deposits from a transaction
 */
function parseDepositsFromTx(tx: BitcoinTransaction, block: ApplyBlock): ParsedDeposit[] {
  const deposits: ParsedDeposit[] = [];
  const txId = tx.transaction_identifier.hash;
  const outputs = tx.metadata.outputs;
  const inputs = tx.metadata.inputs;

  // Get sender addresses from inputs
  const fromAddresses: string[] = [];
  // In a real implementation, you would resolve input addresses from previous outputs

  for (let vout = 0; vout < outputs.length; vout++) {
    const output = outputs[vout];
    
    // Check if output is to our custody address
    if (isCustodyOutput(output)) {
      deposits.push({
        txId,
        vout,
        amount: BigInt(output.value),
        toAddress: output.address || '',
        fromAddresses,
        blockHeight: block.block_identifier.index,
        blockHash: block.block_identifier.hash,
        timestamp: block.timestamp,
      });
    }
  }

  return deposits;
}

/**
 * Parse deposits with OP_RETURN memo for Stacks address
 */
function parseDepositsWithMemo(tx: BitcoinTransaction, block: ApplyBlock): ParsedDeposit[] {
  const deposits: ParsedDeposit[] = [];
  const txId = tx.transaction_identifier.hash;
  const outputs = tx.metadata.outputs;

  // Find OP_RETURN output with memo
  let opReturnData: string | undefined;
  let stacksAddress: string | undefined;
  let vaultId: number | undefined;

  for (const output of outputs) {
    if (output.script_pubkey_type === 'op_return') {
      opReturnData = output.script_pubkey;
      
      // Parse the OP_RETURN data
      // Format: BTCD_<stacks_address>_<vault_id>
      // Hex: 425443445f... (BTCD_ prefix)
      const decoded = parseOpReturnMemo(opReturnData);
      if (decoded) {
        stacksAddress = decoded.stacksAddress;
        vaultId = decoded.vaultId;
      }
    }
  }

  // Find custody outputs
  for (let vout = 0; vout < outputs.length; vout++) {
    const output = outputs[vout];
    
    if (isCustodyOutput(output) && stacksAddress) {
      deposits.push({
        txId,
        vout,
        amount: BigInt(output.value),
        toAddress: output.address || '',
        fromAddresses: [],
        blockHeight: block.block_identifier.index,
        blockHash: block.block_identifier.hash,
        timestamp: block.timestamp,
        opReturnData,
        stacksAddress,
        vaultId,
      });
    }
  }

  return deposits;
}

/**
 * Parse OP_RETURN memo to extract Stacks address and vault ID
 * Expected format: BTCD_<stacks_address>_<vault_id>
 */
function parseOpReturnMemo(hexData: string): { stacksAddress: string; vaultId: number } | null {
  try {
    // Remove 'OP_RETURN ' prefix if present
    const cleanHex = hexData.replace(/^OP_RETURN\s*/i, '').replace(/^6a[0-9a-f]{2}/i, '');
    const decoded = Buffer.from(cleanHex, 'hex').toString('utf8');
    
    // Expected format: BTCD_ST...address_123
    const match = decoded.match(/^BTCD_([A-Z0-9]+)_(\d+)$/);
    if (match) {
      return {
        stacksAddress: match[1],
        vaultId: parseInt(match[2], 10),
      };
    }
    
    return null;
  } catch {
    return null;
  }
}

/**
 * Check if output is to our custody address
 */
function isCustodyOutput(output: TxOutput): boolean {
  const custodyAddresses = [
    config.bitcoin.custodyAddress,
    config.bitcoin.taprootCustodyAddress,
  ].filter(Boolean);

  return custodyAddresses.includes(output.address || '');
}

/**
 * Handle a parsed deposit
 */
async function handleDeposit(deposit: ParsedDeposit): Promise<void> {
  const depositKey = `${deposit.txId}:${deposit.vout}`;
  
  logger.info('Processing deposit', {
    txId: deposit.txId,
    vout: deposit.vout,
    amount: deposit.amount.toString(),
    blockHeight: deposit.blockHeight,
  });

  // Check if already processed
  if (processedTxs.has(depositKey)) {
    logger.info('Deposit already processed locally', { depositKey });
    return;
  }

  // Check if already processed on-chain
  try {
    const onChainProcessed = await isTxProcessed(deposit.txId, deposit.vout);
    if (onChainProcessed) {
      logger.info('Deposit already processed on-chain', { depositKey });
      processedTxs.add(depositKey);
      return;
    }
  } catch (error) {
    logger.warn('Could not check on-chain status', { error, depositKey });
  }

  // Resolve Stacks address and vault ID
  const userInfo = await resolveUserInfo(deposit);
  if (!userInfo) {
    logger.warn('Could not resolve user info for deposit', { 
      depositKey,
      fromAddresses: deposit.fromAddresses,
    });
    return;
  }

  deposit.stacksAddress = userInfo.stacksAddress;
  deposit.vaultId = userInfo.vaultId;

  // Add to pending if not enough confirmations
  const existingPending = pendingDeposits.get(depositKey);
  if (existingPending) {
    // Update confirmations
    existingPending.confirmations = deposit.blockHeight - existingPending.firstSeenBlock + 1;
    logger.info('Updated pending deposit confirmations', {
      depositKey,
      confirmations: existingPending.confirmations,
    });
  } else {
    // Add new pending deposit
    pendingDeposits.set(depositKey, {
      deposit,
      firstSeenBlock: deposit.blockHeight,
      confirmations: 1,
    });
    logger.info('Added new pending deposit', { depositKey });
  }

  // Check if we have enough confirmations
  const pending = pendingDeposits.get(depositKey)!;
  if (pending.confirmations >= config.bitcoin.requiredConfirmations) {
    await processConfirmedDeposit(pending.deposit);
  }
}

/**
 * Update confirmations for all pending deposits
 */
async function updatePendingConfirmations(currentBlockHeight: number): Promise<void> {
  for (const [key, pending] of pendingDeposits.entries()) {
    pending.confirmations = currentBlockHeight - pending.firstSeenBlock + 1;
    
    if (pending.confirmations >= config.bitcoin.requiredConfirmations) {
      await processConfirmedDeposit(pending.deposit);
    }
  }
}

/**
 * Process a deposit that has enough confirmations
 */
async function processConfirmedDeposit(deposit: ParsedDeposit): Promise<void> {
  const depositKey = `${deposit.txId}:${deposit.vout}`;
  
  if (!deposit.stacksAddress || deposit.vaultId === undefined) {
    logger.error('Cannot process deposit without user info', { depositKey });
    return;
  }

  logger.info('Processing confirmed deposit', {
    depositKey,
    stacksAddress: deposit.stacksAddress,
    vaultId: deposit.vaultId,
    amount: deposit.amount.toString(),
  });

  try {
    // Call Stacks contract to credit collateral
    const result = await creditCollateral(
      deposit.stacksAddress,
      deposit.vaultId,
      deposit.amount,
      deposit.txId,
      deposit.vout
    );

    logger.info('Successfully credited collateral', {
      depositKey,
      txId: result.txid,
    });

    // Mark as processed
    processedTxs.add(depositKey);
    pendingDeposits.delete(depositKey);

  } catch (error) {
    logger.error('Failed to credit collateral', { error, depositKey });
    // Keep in pending for retry
  }
}

/**
 * Resolve user info from deposit
 * Priority: 1) OP_RETURN memo, 2) Pre-registered mapping, 3) Derived address
 */
async function resolveUserInfo(deposit: ParsedDeposit): Promise<{ stacksAddress: string; vaultId: number } | null> {
  // 1. Check if already parsed from OP_RETURN
  if (deposit.stacksAddress && deposit.vaultId !== undefined) {
    return { 
      stacksAddress: deposit.stacksAddress, 
      vaultId: deposit.vaultId 
    };
  }

  // 2. Check pre-registered mapping (for known deposit addresses)
  for (const fromAddr of deposit.fromAddresses) {
    const mapping = userMappings.get(fromAddr);
    if (mapping) {
      return mapping;
    }
  }

  // 3. In production, could check an on-chain registry or off-chain database
  // For now, return null if no mapping found
  return null;
}

/**
 * Handle block rollback (reorg)
 */
async function handleRollback(blocks: ApplyBlock[]): Promise<void> {
  logger.warn('Handling block rollback', { 
    blocks: blocks.map(b => b.block_identifier.index) 
  });

  for (const block of blocks) {
    for (const tx of block.transactions) {
      for (let vout = 0; vout < tx.metadata.outputs.length; vout++) {
        const key = `${tx.transaction_identifier.hash}:${vout}`;
        
        // Remove from processed if it was in the rolled back block
        // Note: This is a simplified handling. In production, you'd need
        // to also handle the on-chain state reversal.
        pendingDeposits.delete(key);
        processedTxs.delete(key);
      }
    }
  }
}

// ============================================================================
// User Registration (For Known Address Mapping)
// ============================================================================

/**
 * Register a Bitcoin address mapping to Stacks address and vault
 * In production, this should be secured with signature verification
 */
export function registerUserMapping(
  btcAddress: string, 
  stacksAddress: string, 
  vaultId: number
): void {
  userMappings.set(btcAddress, { stacksAddress, vaultId });
  logger.info('Registered user mapping', { btcAddress, stacksAddress, vaultId });
}

/**
 * Remove a user mapping
 */
export function removeUserMapping(btcAddress: string): void {
  userMappings.delete(btcAddress);
  logger.info('Removed user mapping', { btcAddress });
}

/**
 * Get all user mappings (admin/debug)
 */
export function getUserMappings(): Map<string, { stacksAddress: string; vaultId: number }> {
  return new Map(userMappings);
}

// ============================================================================
// Status & Monitoring
// ============================================================================

/**
 * Get relayer status
 */
export function getRelayerStatus(): {
  pendingDeposits: number;
  processedTxs: number;
  userMappings: number;
} {
  return {
    pendingDeposits: pendingDeposits.size,
    processedTxs: processedTxs.size,
    userMappings: userMappings.size,
  };
}

/**
 * Get pending deposit details
 */
export function getPendingDeposits(): Array<{
  key: string;
  deposit: ParsedDeposit;
  confirmations: number;
  requiredConfirmations: number;
}> {
  return Array.from(pendingDeposits.entries()).map(([key, data]) => ({
    key,
    deposit: data.deposit,
    confirmations: data.confirmations,
    requiredConfirmations: config.bitcoin.requiredConfirmations,
  }));
}
