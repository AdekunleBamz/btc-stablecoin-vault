import React from 'react'
import { Card } from '../ui'

interface VaultStatsProps {
  totalCollateral: string
  totalDebt: string
  vaultCount: number
  avgRatio: number
}

export const VaultStats: React.FC<VaultStatsProps> = ({
  totalCollateral,
  totalDebt,
  vaultCount,
  avgRatio,
}) => {
  return (
    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
      <Card>
        <p className="text-sm text-gray-400">Total Collateral</p>
        <p className="text-2xl font-bold text-bitcoin">{totalCollateral} BTC</p>
      </Card>
      
      <Card>
        <p className="text-sm text-gray-400">Total Debt</p>
        <p className="text-2xl font-bold text-white">{totalDebt} USD</p>
      </Card>
      
      <Card>
        <p className="text-sm text-gray-400">Active Vaults</p>
        <p className="text-2xl font-bold text-white">{vaultCount}</p>
      </Card>
      
      <Card>
        <p className="text-sm text-gray-400">Avg Ratio</p>
        <p className="text-2xl font-bold text-green-400">{avgRatio}%</p>
      </Card>
    </div>
  )
}
