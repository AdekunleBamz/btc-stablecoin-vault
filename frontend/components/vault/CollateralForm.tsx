import React, { useState } from 'react'
import { Card, Button, Input } from '../ui'

interface CollateralFormProps {
  onDeposit: (amount: string) => void
  onWithdraw: (amount: string) => void
  maxDeposit?: string
  maxWithdraw?: string
}

export const CollateralForm: React.FC<CollateralFormProps> = ({
  onDeposit,
  onWithdraw,
  maxDeposit,
  maxWithdraw,
}) => {
  const [depositAmount, setDepositAmount] = useState('')
  const [withdrawAmount, setWithdrawAmount] = useState('')

  const handleDeposit = () => {
    if (depositAmount) {
      onDeposit(depositAmount)
      setDepositAmount('')
    }
  }

  const handleWithdraw = () => {
    if (withdrawAmount) {
      onWithdraw(withdrawAmount)
      setWithdrawAmount('')
    }
  }

  return (
    <Card className="space-y-6">
      <h3 className="text-lg font-bold text-white">Manage Collateral</h3>
      
      <div className="space-y-4">
        <div>
          <Input
            label="Deposit BTC"
            placeholder="0.00"
            value={depositAmount}
            onChange={(e) => setDepositAmount(e.target.value)}
          />
          {maxDeposit && (
            <button
              onClick={() => setDepositAmount(maxDeposit)}
              className="text-xs text-bitcoin mt-1"
            >
              Max: {maxDeposit} BTC
            </button>
          )}
          <Button onClick={handleDeposit} className="w-full mt-2">
            Deposit
          </Button>
        </div>
        
        <div className="border-t border-gray-700 pt-4">
          <Input
            label="Withdraw BTC"
            placeholder="0.00"
            value={withdrawAmount}
            onChange={(e) => setWithdrawAmount(e.target.value)}
          />
          {maxWithdraw && (
            <button
              onClick={() => setWithdrawAmount(maxWithdraw)}
              className="text-xs text-bitcoin mt-1"
            >
              Max: {maxWithdraw} BTC
            </button>
          )}
          <Button variant="outline" onClick={handleWithdraw} className="w-full mt-2">
            Withdraw
          </Button>
        </div>
      </div>
    </Card>
  )
}
