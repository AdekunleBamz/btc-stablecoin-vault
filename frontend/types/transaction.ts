export type TransactionStatus = 'idle' | 'pending' | 'broadcasting' | 'confirmed' | 'failed'

export interface Transaction {
  id: string
  type: TransactionType
  status: TransactionStatus
  hash?: string
  blockHeight?: number
  timestamp: Date
  amount?: string
  fee?: string
  error?: string
}

export type TransactionType = 
  | 'create-vault'
  | 'deposit-collateral'
  | 'withdraw-collateral'
  | 'mint-debt'
  | 'repay-debt'
  | 'liquidate'

export interface TransactionReceipt {
  txId: string
  success: boolean
  blockHeight: number
  events: TransactionEvent[]
}

export interface TransactionEvent {
  type: string
  data: Record<string, unknown>
}

export interface PendingTransaction {
  txId: string
  type: TransactionType
  startedAt: Date
}
