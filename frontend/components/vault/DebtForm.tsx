import React, { useState } from 'react'
import { Card, Button, Input } from '../ui'

interface DebtFormProps {
  onMint: (amount: string) => void
  onRepay: (amount: string) => void
  maxMint?: string
  currentDebt?: string
}

export const DebtForm: React.FC<DebtFormProps> = ({
  onMint,
  onRepay,
  maxMint,
  currentDebt,
}) => {
  const [mintAmount, setMintAmount] = useState('')
  const [repayAmount, setRepayAmount] = useState('')

  const handleMint = () => {
    if (mintAmount) {
      onMint(mintAmount)
      setMintAmount('')
    }
  }

  const handleRepay = () => {
    if (repayAmount) {
      onRepay(repayAmount)
      setRepayAmount('')
    }
  }

  return (
    <Card className="space-y-6">
      <h3 className="text-lg font-bold text-white">Manage Debt</h3>
      
      <div className="space-y-4">
        <div>
          <Input
            label="Mint Stablecoin"
            placeholder="0.00"
            value={mintAmount}
            onChange={(e) => setMintAmount(e.target.value)}
          />
          {maxMint && (
            <button
              onClick={() => setMintAmount(maxMint)}
              className="text-xs text-bitcoin mt-1"
            >
              Max mintable: {maxMint} USD
            </button>
          )}
          <Button onClick={handleMint} className="w-full mt-2">
            Mint USD
          </Button>
        </div>
        
        <div className="border-t border-gray-700 pt-4">
          <Input
            label="Repay Debt"
            placeholder="0.00"
            value={repayAmount}
            onChange={(e) => setRepayAmount(e.target.value)}
          />
          {currentDebt && (
            <button
              onClick={() => setRepayAmount(currentDebt)}
              className="text-xs text-bitcoin mt-1"
            >
              Current debt: {currentDebt} USD
            </button>
          )}
          <Button variant="outline" onClick={handleRepay} className="w-full mt-2">
            Repay
          </Button>
        </div>
      </div>
    </Card>
  )
}
