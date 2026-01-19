import { useState, useCallback, useEffect } from 'react'

interface WalletState {
  isConnected: boolean
  address: string | null
  balance: string | null
  network: string | null
}

export const useWallet = () => {
  const [wallet, setWallet] = useState<WalletState>({
    isConnected: false,
    address: null,
    balance: null,
    network: null,
  })
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const connect = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    try {
      // Placeholder for Stacks wallet connection
      setWallet({
        isConnected: true,
        address: 'SP2J6ZY48GV1EZ5V2V5RB9MP66SW86PYKKNRV9EJ7',
        balance: '0.5',
        network: 'mainnet',
      })
    } catch (err) {
      setError('Failed to connect wallet')
    } finally {
      setIsLoading(false)
    }
  }, [])

  const disconnect = useCallback(() => {
    setWallet({
      isConnected: false,
      address: null,
      balance: null,
      network: null,
    })
  }, [])

  return {
    ...wallet,
    isLoading,
    error,
    connect,
    disconnect,
  }
}
