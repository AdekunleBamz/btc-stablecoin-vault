import { useState, useCallback } from 'react'

type TransactionStatus = 'idle' | 'pending' | 'success' | 'error'

interface Transaction {
  id: string
  type: string
  status: TransactionStatus
  hash?: string
  error?: string
}

export const useTransaction = () => {
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [currentTx, setCurrentTx] = useState<Transaction | null>(null)

  const startTransaction = useCallback((type: string) => {
    const tx: Transaction = {
      id: Date.now().toString(),
      type,
      status: 'pending',
    }
    setCurrentTx(tx)
    setTransactions(prev => [...prev, tx])
    return tx.id
  }, [])

  const completeTransaction = useCallback((id: string, hash: string) => {
    setTransactions(prev =>
      prev.map(tx =>
        tx.id === id ? { ...tx, status: 'success', hash } : tx
      )
    )
    setCurrentTx(null)
  }, [])

  const failTransaction = useCallback((id: string, error: string) => {
    setTransactions(prev =>
      prev.map(tx =>
        tx.id === id ? { ...tx, status: 'error', error } : tx
      )
    )
    setCurrentTx(null)
  }, [])

  return {
    transactions,
    currentTx,
    isPending: currentTx?.status === 'pending',
    startTransaction,
    completeTransaction,
    failTransaction,
  }
}
