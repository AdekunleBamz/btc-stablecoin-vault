import React from 'react'
import { Card, Badge } from '../ui'

interface VaultCardProps {
  vaultId: string
  collateral: string
  debt: string
  ratio: number
  status: 'healthy' | 'warning' | 'danger'
}

export const VaultCard: React.FC<VaultCardProps> = ({
  vaultId,
  collateral,
  debt,
  ratio,
  status,
}) => {
  const statusConfig = {
    healthy: { variant: 'success' as const, label: 'Healthy' },
    warning: { variant: 'warning' as const, label: 'At Risk' },
    danger: { variant: 'error' as const, label: 'Danger' },
  }

  return (
    <Card hover className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <span className="text-sm text-gray-400">Vault #{vaultId}</span>
        <Badge variant={statusConfig[status].variant}>
          {statusConfig[status].label}
        </Badge>
      </div>
      
      <div className="grid grid-cols-2 gap-4">
        <div>
          <p className="text-xs text-gray-400">Collateral</p>
          <p className="text-lg font-bold text-white">{collateral} BTC</p>
        </div>
        <div>
          <p className="text-xs text-gray-400">Debt</p>
          <p className="text-lg font-bold text-white">{debt} USD</p>
        </div>
      </div>
      
      <div>
        <p className="text-xs text-gray-400">Collateral Ratio</p>
        <div className="flex items-center gap-2">
          <div className="flex-1 bg-gray-700 rounded-full h-2">
            <div
              className={`h-2 rounded-full ${
                status === 'healthy' ? 'bg-green-500' :
                status === 'warning' ? 'bg-yellow-500' : 'bg-red-500'
              }`}
              style={{ width: `${Math.min(ratio, 100)}%` }}
            />
          </div>
          <span className="text-sm font-medium text-white">{ratio}%</span>
        </div>
      </div>
    </Card>
  )
}
