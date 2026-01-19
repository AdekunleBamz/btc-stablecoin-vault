export interface Vault {
  id: string
  owner: string
  collateral: string
  debt: string
  ratio: number
  status: VaultStatus
  createdAt: Date
  updatedAt: Date
}

export type VaultStatus = 'healthy' | 'warning' | 'danger' | 'liquidated'

export interface VaultAction {
  type: 'deposit' | 'withdraw' | 'mint' | 'repay'
  amount: string
  timestamp: Date
  txHash?: string
}

export interface VaultStats {
  totalCollateral: string
  totalDebt: string
  vaultCount: number
  avgRatio: number
  totalValueLocked: string
}

export interface CreateVaultParams {
  initialCollateral?: string
  initialDebt?: string
}

export interface VaultOperationResult {
  success: boolean
  txHash?: string
  error?: string
}
