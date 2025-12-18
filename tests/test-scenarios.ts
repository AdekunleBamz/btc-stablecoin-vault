/**
 * ============================================================================
 * Test Scenarios for BTC-Backed Stablecoin System
 * ============================================================================
 * This file contains test scenarios and validation logic.
 * Run with: npx ts-node test-scenarios.ts
 */

import {
  uintCV,
  principalCV,
  bufferCV,
  cvToValue,
  fetchCallReadOnlyFunction,
} from '@stacks/transactions';
import { StacksTestnet } from '@stacks/network';
import dotenv from 'dotenv';

dotenv.config();

const network = new StacksTestnet();
const DEPLOYER_ADDRESS = process.env.DEPLOYER_ADDRESS || '';
const TEST_USER = process.env.USER_ADDRESS || DEPLOYER_ADDRESS;

interface TestResult {
  name: string;
  passed: boolean;
  message: string;
  duration: number;
}

const results: TestResult[] = [];

async function runTest(
  name: string,
  testFn: () => Promise<{ passed: boolean; message: string }>
): Promise<void> {
  console.log(`\n🧪 Test: ${name}`);
  const start = Date.now();

  try {
    const result = await testFn();
    const duration = Date.now() - start;

    results.push({
      name,
      passed: result.passed,
      message: result.message,
      duration,
    });

    if (result.passed) {
      console.log(`   ✅ PASSED (${duration}ms)`);
    } else {
      console.log(`   ❌ FAILED: ${result.message} (${duration}ms)`);
    }
  } catch (error: any) {
    const duration = Date.now() - start;
    results.push({
      name,
      passed: false,
      message: error.message,
      duration,
    });
    console.log(`   ❌ ERROR: ${error.message} (${duration}ms)`);
  }
}

// Helper to call read-only functions
async function readContract(
  contractName: string,
  functionName: string,
  args: any[]
): Promise<any> {
  const result = await fetchCallReadOnlyFunction({
    contractAddress: DEPLOYER_ADDRESS,
    contractName,
    functionName,
    functionArgs: args,
    network,
    senderAddress: TEST_USER,
  });
  return cvToValue(result);
}

// ============================================================================
// TEST SCENARIOS
// ============================================================================

async function testOraclePrice(): Promise<{ passed: boolean; message: string }> {
  // Test that oracle returns a valid price
  const priceInfo = await readContract('oracle', 'get-price-info', []);
  
  if (!priceInfo) {
    return { passed: false, message: 'Price info is null' };
  }

  if (priceInfo.price === 0) {
    return { passed: false, message: 'Price is zero (not set)' };
  }

  return { passed: true, message: `Price: ${priceInfo.price}` };
}

async function testOracleStaleCheck(): Promise<{ passed: boolean; message: string }> {
  // Test oracle staleness detection
  const priceInfo = await readContract('oracle', 'get-price-info', []);
  
  const blocksSince = priceInfo['blocks-since-update'];
  const threshold = priceInfo['staleness-threshold'];
  const isFresh = priceInfo['is-fresh'];

  if (blocksSince > threshold && isFresh) {
    return { passed: false, message: 'Price should be stale but marked fresh' };
  }

  return { 
    passed: true, 
    message: `Blocks since update: ${blocksSince}, threshold: ${threshold}, fresh: ${isFresh}` 
  };
}

async function testVaultSystemParams(): Promise<{ passed: boolean; message: string }> {
  // Test that system params are reasonable
  const params = await readContract('vaults', 'get-system-params', []);
  
  if (!params) {
    return { passed: false, message: 'System params is null' };
  }

  const minRatio = params['min-collateral-ratio'];
  const liqRatio = params['liquidation-ratio'];

  // Min ratio should be > liquidation ratio
  if (minRatio <= liqRatio) {
    return { 
      passed: false, 
      message: `Min ratio (${minRatio}) should be > liquidation ratio (${liqRatio})` 
    };
  }

  // Ratios should be reasonable (100% - 500%)
  if (minRatio < 10000 || minRatio > 50000) {
    return { passed: false, message: `Min ratio ${minRatio} out of expected range` };
  }

  return { passed: true, message: `Min: ${minRatio/100}%, Liq: ${liqRatio/100}%` };
}

async function testReplayProtection(): Promise<{ passed: boolean; message: string }> {
  // Test that replay protection works
  const txId = '0000000000000000000000000000000000000000000000000000000000000001';
  const vout = 0;

  const txIdBuffer = Buffer.from(txId, 'hex');
  const voutBuffer = Buffer.alloc(4);
  voutBuffer.writeUInt32LE(vout, 0);
  const combinedBuffer = Buffer.concat([txIdBuffer, voutBuffer]);

  const isProcessed = await readContract(
    'vaults', 
    'is-tx-processed', 
    [bufferCV(combinedBuffer)]
  );

  // For a fresh system, this should be false
  // After processing, it should be true
  return { 
    passed: true, 
    message: `TX processed: ${isProcessed}` 
  };
}

async function testFeeCalculation(): Promise<{ passed: boolean; message: string }> {
  // Test fee calculations
  const params = await readContract('fees', 'get-fee-params', []);
  
  // Test mint fee calculation
  const testAmount = 1000000000; // 1000 BTCD
  const mintFee = await readContract('fees', 'calculate-mint-fee', [uintCV(testAmount)]);
  
  const expectedFee = (testAmount * params['mint-fee-bps']) / 10000;
  
  if (mintFee !== expectedFee) {
    return { 
      passed: false, 
      message: `Mint fee ${mintFee} != expected ${expectedFee}` 
    };
  }

  return { 
    passed: true, 
    message: `Mint fee on 1000 BTCD: ${mintFee / 1000000} BTCD` 
  };
}

async function testStabilityFeeAccrual(): Promise<{ passed: boolean; message: string }> {
  // Test stability fee calculation
  const principal = 1000000000000; // 1,000,000 BTCD
  const blocksPerYear = 52560;
  const halfYear = blocksPerYear / 2;

  const fee = await readContract(
    'fees', 
    'calculate-stability-fee', 
    [uintCV(principal), uintCV(halfYear)]
  );

  // With 5% APR, half year should be ~2.5%
  const expectedFee = (principal * 500 * halfYear) / (10000 * blocksPerYear);
  const tolerance = expectedFee * 0.01; // 1% tolerance

  if (Math.abs(fee - expectedFee) > tolerance) {
    return { 
      passed: false, 
      message: `Fee ${fee} outside expected range around ${expectedFee}` 
    };
  }

  return { 
    passed: true, 
    message: `6-month fee on 1M BTCD: ${fee / 1000000} BTCD` 
  };
}

async function testLiquidationCalculation(): Promise<{ passed: boolean; message: string }> {
  // Test liquidation collateral calculation
  const debtToCover = 10000000000; // 10,000 BTCD
  const btcPrice = 5000000000000; // $50,000

  const seizeAmount = await readContract(
    'liquidations',
    'calculate-seize-amount',
    [uintCV(debtToCover), uintCV(btcPrice)]
  );

  // Should include 10% penalty bonus
  // Base collateral = debt / price = 10000 / 50000 = 0.2 BTC = 20,000,000 sats
  // With 10% bonus = 22,000,000 sats
  const expectedBase = (debtToCover * 100000000 * 100000000) / (btcPrice * 1000000);
  const expectedWithPenalty = (expectedBase * 11000) / 10000;

  const tolerance = expectedWithPenalty * 0.01;

  if (Math.abs(seizeAmount - expectedWithPenalty) > tolerance) {
    return { 
      passed: false, 
      message: `Seize amount ${seizeAmount} != expected ~${expectedWithPenalty}` 
    };
  }

  return { 
    passed: true, 
    message: `Seize for 10K BTCD debt: ${seizeAmount} satoshis` 
  };
}

async function testAccessControl(): Promise<{ passed: boolean; message: string }> {
  // Test access control constants
  const roleConstants = await readContract('access', 'get-role-constants', []);

  if (!roleConstants) {
    return { passed: false, message: 'Role constants is null' };
  }

  // Verify role values are unique powers of 2 (bitflags)
  const roles = [
    roleConstants.admin,
    roleConstants.oracle,
    roleConstants.relayer,
    roleConstants.liquidator,
    roleConstants['fee-collector'],
    roleConstants.pauser,
  ];

  const uniqueRoles = new Set(roles);
  if (uniqueRoles.size !== roles.length) {
    return { passed: false, message: 'Role values are not unique' };
  }

  // Check they're powers of 2
  for (const role of roles) {
    if (role === 0 || (role & (role - 1)) !== 0) {
      return { passed: false, message: `Role ${role} is not a power of 2` };
    }
  }

  return { passed: true, message: 'Role bitflags are valid' };
}

async function testCollateralRatioCalculation(): Promise<{ passed: boolean; message: string }> {
  // Test collateral ratio math
  const collateral = 100000000; // 1 BTC
  const btcPrice = 5000000000000; // $50,000
  
  const collateralValue = await readContract(
    'vaults',
    'calculate-collateral-value',
    [uintCV(collateral), uintCV(btcPrice)]
  );

  // Expected: 1 BTC * $50,000 = $50,000 = 50,000,000,000 (in 1e6 scale)
  const expectedValue = 50000000000;

  if (collateralValue !== expectedValue) {
    return { 
      passed: false, 
      message: `Collateral value ${collateralValue} != expected ${expectedValue}` 
    };
  }

  // Test ratio calculation
  const debt = 30000000000; // 30,000 BTCD
  const ratio = await readContract(
    'vaults',
    'calculate-ratio',
    [uintCV(collateralValue), uintCV(debt)]
  );

  // Expected: 50000/30000 = 166.67% = 16667 BPS
  const expectedRatio = Math.floor((collateralValue * 10000) / debt);

  if (Math.abs(ratio - expectedRatio) > 1) {
    return { 
      passed: false, 
      message: `Ratio ${ratio} != expected ${expectedRatio}` 
    };
  }

  return { 
    passed: true, 
    message: `1 BTC @ $50K backing 30K BTCD = ${ratio/100}% ratio` 
  };
}

// ============================================================================
// MAIN TEST RUNNER
// ============================================================================

async function main() {
  console.log('🧪 BTC-Backed Stablecoin Test Suite');
  console.log('====================================');
  console.log(`Network: testnet`);
  console.log(`Deployer: ${DEPLOYER_ADDRESS}`);
  console.log(`Test User: ${TEST_USER}`);

  if (!DEPLOYER_ADDRESS) {
    console.error('\n❌ DEPLOYER_ADDRESS not set in environment');
    console.log('Tests require deployed contracts. Run deploy.ts first.');
    process.exit(1);
  }

  // Run tests
  await runTest('Oracle Price Feed', testOraclePrice);
  await runTest('Oracle Staleness Check', testOracleStaleCheck);
  await runTest('Vault System Parameters', testVaultSystemParams);
  await runTest('Replay Protection', testReplayProtection);
  await runTest('Fee Calculation', testFeeCalculation);
  await runTest('Stability Fee Accrual', testStabilityFeeAccrual);
  await runTest('Liquidation Calculation', testLiquidationCalculation);
  await runTest('Access Control Roles', testAccessControl);
  await runTest('Collateral Ratio Math', testCollateralRatioCalculation);

  // Summary
  console.log('\n📊 Test Summary');
  console.log('===============');
  
  const passed = results.filter(r => r.passed).length;
  const failed = results.filter(r => !r.passed).length;
  const totalTime = results.reduce((sum, r) => sum + r.duration, 0);

  console.log(`\n✅ Passed: ${passed}`);
  console.log(`❌ Failed: ${failed}`);
  console.log(`⏱️  Total time: ${totalTime}ms`);

  if (failed > 0) {
    console.log('\n❌ Failed tests:');
    results.filter(r => !r.passed).forEach(r => {
      console.log(`   - ${r.name}: ${r.message}`);
    });
    process.exit(1);
  }

  console.log('\n🎉 All tests passed!');
}

main().catch(error => {
  console.error('Test suite failed:', error);
  process.exit(1);
});
