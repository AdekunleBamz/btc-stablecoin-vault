import React, { createContext, useContext, useState, useCallback, ReactNode } from 'react'

interface WalletState {
  isConnected: boolean
  address: string | null
  balance: string | null
  network: string | null
}

interface WalletContextType extends WalletState {
  connect: () => Promise<void>
  disconnect: () => void
  isLoading: boolean
  error: string | null
}

const WalletContext = createContext<WalletContextType | undefined>(undefined)

export const WalletProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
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
      setWallet({
        isConnected: true,
        address: 'SP2J6ZY48GV1EZ5V2V5RB9MP66SW86PYKKNRV9EJ7',
        balance: '0.5',
        network: 'mainnet',
      })
    } catch (err) {
      setError('Failed to connect')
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

  return (
    <WalletContext.Provider value={{ ...wallet, connect, disconnect, isLoading, error }}>
      {children}
    </WalletContext.Provider>
  )
}

export const useWalletContext = () => {
  const context = useContext(WalletContext)
  if (!context) {
    throw new Error('useWalletContext must be used within WalletProvider')
  }
  return context
}
