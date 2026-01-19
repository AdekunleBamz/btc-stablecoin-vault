export interface WalletInfo {
  address: string
  publicKey: string
  network: NetworkType
}

export type NetworkType = 'mainnet' | 'testnet' | 'devnet'

export interface WalletBalance {
  stx: string
  btc: string
  tokens: TokenBalance[]
}

export interface TokenBalance {
  symbol: string
  name: string
  balance: string
  decimals: number
  contractAddress: string
}

export interface WalletConnection {
  isConnected: boolean
  isConnecting: boolean
  error: string | null
  wallet: WalletInfo | null
}

export interface SignedTransaction {
  txId: string
  signature: string
  publicKey: string
}

export interface WalletEvent {
  type: 'connect' | 'disconnect' | 'accountChange' | 'networkChange'
  data?: unknown
}
