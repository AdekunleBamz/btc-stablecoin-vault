/**
 * ============================================================================
 * Configuration Module
 * ============================================================================
 * Centralized configuration management for the relayer service.
 * Loads and validates environment variables.
 */

import dotenv from 'dotenv';
import path from 'path';

// Load environment variables
dotenv.config({ path: path.resolve(__dirname, '../.env') });

export interface Config {
  server: {
    port: number;
    host: string;
    nodeEnv: string;
  };
  chainhook: {
    authToken: string;
  };
  stacks: {
    network: 'mainnet' | 'testnet' | 'devnet';
    apiUrl: string;
    relayerPrivateKey: string;
    relayerAddress: string;
  };
  contracts: {
    vaultsAddress: string;
    vaultsName: string;
  };
  bitcoin: {
    network: 'mainnet' | 'testnet';
    custodyAddress: string;
    taprootCustodyAddress: string;
    requiredConfirmations: number;
  };
  rateLimit: {
    windowMs: number;
    maxRequests: number;
  };
  logging: {
    level: string;
    format: string;
  };
  emergencyPause: boolean;
}

function getEnvVar(name: string, defaultValue?: string): string {
  const value = process.env[name] || defaultValue;
  if (value === undefined) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function getEnvVarInt(name: string, defaultValue?: number): number {
  const value = process.env[name];
  if (value === undefined) {
    if (defaultValue !== undefined) return defaultValue;
    throw new Error(`Missing required environment variable: ${name}`);
  }
  const parsed = parseInt(value, 10);
  if (isNaN(parsed)) {
    throw new Error(`Invalid integer value for ${name}: ${value}`);
  }
  return parsed;
}

function getEnvVarBool(name: string, defaultValue: boolean = false): boolean {
  const value = process.env[name];
  if (value === undefined) return defaultValue;
  return value.toLowerCase() === 'true';
}

export function loadConfig(): Config {
  const stacksNetwork = getEnvVar('STACKS_NETWORK', 'testnet') as 'mainnet' | 'testnet' | 'devnet';
  const btcNetwork = getEnvVar('BTC_NETWORK', 'testnet') as 'mainnet' | 'testnet';
  
  const apiUrls: Record<string, string> = {
    mainnet: 'https://api.mainnet.hiro.so',
    testnet: 'https://api.testnet.hiro.so',
    devnet: 'http://localhost:3999',
  };

  const custodyAddresses: Record<string, string> = {
    mainnet: getEnvVar('CUSTODY_ADDRESS', ''),
    testnet: getEnvVar('TESTNET_CUSTODY_ADDRESS', ''),
  };

  return {
    server: {
      port: getEnvVarInt('PORT', 3000),
      host: getEnvVar('HOST', '0.0.0.0'),
      nodeEnv: getEnvVar('NODE_ENV', 'development'),
    },
    chainhook: {
      authToken: getEnvVar('CHAINHOOK_AUTH_TOKEN', 'dev-token'),
    },
    stacks: {
      network: stacksNetwork,
      apiUrl: getEnvVar(`STACKS_API_URL_${stacksNetwork.toUpperCase()}`, apiUrls[stacksNetwork]),
      relayerPrivateKey: getEnvVar('RELAYER_PRIVATE_KEY', ''),
      relayerAddress: getEnvVar('RELAYER_ADDRESS', ''),
    },
    contracts: {
      vaultsAddress: getEnvVar('VAULTS_CONTRACT_ADDRESS', ''),
      vaultsName: getEnvVar('VAULTS_CONTRACT_NAME', 'vaults'),
    },
    bitcoin: {
      network: btcNetwork,
      custodyAddress: custodyAddresses[btcNetwork],
      taprootCustodyAddress: getEnvVar('TAPROOT_CUSTODY_ADDRESS', ''),
      requiredConfirmations: getEnvVarInt('REQUIRED_CONFIRMATIONS', 6),
    },
    rateLimit: {
      windowMs: getEnvVarInt('RATE_LIMIT_WINDOW_MS', 60000),
      maxRequests: getEnvVarInt('RATE_LIMIT_MAX_REQUESTS', 100),
    },
    logging: {
      level: getEnvVar('LOG_LEVEL', 'info'),
      format: getEnvVar('LOG_FORMAT', 'json'),
    },
    emergencyPause: getEnvVarBool('EMERGENCY_PAUSE_ENABLED', false),
  };
}

export const config = loadConfig();
