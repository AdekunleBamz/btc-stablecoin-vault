export const NETWORK = process.env.NEXT_PUBLIC_NETWORK || 'mainnet'

export const CONTRACT_ADDRESS = process.env.NEXT_PUBLIC_CONTRACT_ADDRESS || ''

export const MINIMUM_COLLATERAL_RATIO = 150

export const LIQUIDATION_RATIO = 120

export const STABILITY_FEE = 0.5

export const MIN_DEBT = 100

export const MAX_DEBT = 1000000

export const BTC_DECIMALS = 8

export const USD_DECIMALS = 6

export const PRICE_FEED_INTERVAL = 30000

export const TX_CONFIRMATION_BLOCKS = 1

export const EXPLORER_URL = NETWORK === 'mainnet'
  ? 'https://explorer.stacks.co'
  : 'https://explorer.testnet.stacks.co'
