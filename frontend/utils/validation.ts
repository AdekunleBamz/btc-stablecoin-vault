export const isValidAmount = (value: string): boolean => {
  if (!value) return false
  const num = parseFloat(value)
  return !isNaN(num) && num > 0 && isFinite(num)
}

export const isValidAddress = (address: string): boolean => {
  if (!address) return false
  return address.startsWith('SP') || address.startsWith('ST')
}

export const isWithinRange = (value: number, min: number, max: number): boolean => {
  return value >= min && value <= max
}

export const validateDeposit = (
  amount: string,
  maxAmount?: string
): { valid: boolean; error?: string } => {
  if (!isValidAmount(amount)) {
    return { valid: false, error: 'Please enter a valid amount' }
  }
  if (maxAmount && parseFloat(amount) > parseFloat(maxAmount)) {
    return { valid: false, error: 'Amount exceeds available balance' }
  }
  return { valid: true }
}

export const validateMint = (
  amount: string,
  maxMintable: string,
  minDebt: number
): { valid: boolean; error?: string } => {
  if (!isValidAmount(amount)) {
    return { valid: false, error: 'Please enter a valid amount' }
  }
  const num = parseFloat(amount)
  if (num < minDebt) {
    return { valid: false, error: `Minimum debt is ${minDebt} USD` }
  }
  if (num > parseFloat(maxMintable)) {
    return { valid: false, error: 'Amount exceeds maximum mintable' }
  }
  return { valid: true }
}
