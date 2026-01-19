import { useState, useEffect, useCallback } from 'react'

interface PriceData {
  btcPrice: number
  change24h: number
  lastUpdated: Date
}

export const usePrice = () => {
  const [price, setPrice] = useState<PriceData | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const fetchPrice = useCallback(async () => {
    setIsLoading(true)
    try {
      // Placeholder for oracle call
      setPrice({
        btcPrice: 43250.00,
        change24h: 2.5,
        lastUpdated: new Date(),
      })
    } catch (err) {
      setError('Failed to fetch price')
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchPrice()
    const interval = setInterval(fetchPrice, 30000)
    return () => clearInterval(interval)
  }, [fetchPrice])

  return { price, isLoading, error, refetch: fetchPrice }
}
