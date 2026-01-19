import { MINIMUM_COLLATERAL_RATIO, LIQUIDATION_RATIO } from './constants'

export const calculateCollateralRatio = (
  collateralBTC: number,
  debtUSD: number,
  btcPrice: number
): number => {
  if (debtUSD === 0) return Infinity
  const collateralValue = collateralBTC * btcPrice
  return (collateralValue / debtUSD) * 100
}

export const calculateMaxMintable = (
  collateralBTC: number,
  btcPrice: number,
  currentDebt: number = 0
): number => {
  const collateralValue = collateralBTC * btcPrice
  const maxDebt = (collateralValue / MINIMUM_COLLATERAL_RATIO) * 100
  return Math.max(0, maxDebt - currentDebt)
}

export const calculateMinCollateral = (
  debtUSD: number,
  btcPrice: number
): number => {
  if (btcPrice === 0) return Infinity
  return (debtUSD * MINIMUM_COLLATERAL_RATIO) / (btcPrice * 100)
}

export const calculateLiquidationPrice = (
  collateralBTC: number,
  debtUSD: number
): number => {
  if (collateralBTC === 0) return 0
  return (debtUSD * LIQUIDATION_RATIO) / (collateralBTC * 100)
}

export const getVaultStatus = (ratio: number): 'healthy' | 'warning' | 'danger' => {
  if (ratio >= MINIMUM_COLLATERAL_RATIO) return 'healthy'
  if (ratio >= LIQUIDATION_RATIO) return 'warning'
  return 'danger'
}

export const calculateWithdrawable = (
  collateralBTC: number,
  debtUSD: number,
  btcPrice: number
): number => {
  if (debtUSD === 0) return collateralBTC
  const minRequired = calculateMinCollateral(debtUSD, btcPrice)
  return Math.max(0, collateralBTC - minRequired)
}
