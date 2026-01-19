import React, { useState } from 'react'
import Head from 'next/head'
import { Layout } from '@/components/layout'
import { Card, Button, Input } from '@/components/ui'
import { useWallet, useVault } from '@/hooks'
import { formatUSD, formatBTC } from '@/utils'

export default function RedeemPage() {
  const { isConnected, connect } = useWallet()
  const { vaults, repayDebt, withdrawCollateral } = useVault()
  const [repayAmount, setRepayAmount] = useState('')
  const [withdrawAmount, setWithdrawAmount] = useState('')

  const handleRepay = async () => {
    if (vaults.length > 0) {
      await repayDebt(vaults[0].id, repayAmount)
      setRepayAmount('')
    }
  }

  const handleWithdraw = async () => {
    if (vaults.length > 0) {
      await withdrawCollateral(vaults[0].id, withdrawAmount)
      setWithdrawAmount('')
    }
  }

  if (!isConnected) {
    return (
      <Layout>
        <Head>
          <title>Redeem | BTC Stablecoin Vault</title>
        </Head>
        <div className="max-w-4xl mx-auto px-4 py-16 text-center">
          <h1 className="text-3xl font-bold text-white mb-4">Redeem Collateral</h1>
          <p className="text-gray-400 mb-8">Connect your wallet to redeem</p>
          <Button onClick={connect}>Connect Wallet</Button>
        </div>
      </Layout>
    )
  }

  return (
    <Layout>
      <Head>
        <title>Redeem | BTC Stablecoin Vault</title>
      </Head>
      <div className="max-w-2xl mx-auto px-4 py-8">
        <h1 className="text-3xl font-bold text-white mb-8">Redeem Collateral</h1>
        
        <div className="space-y-6">
          <Card>
            <h2 className="text-xl font-bold text-white mb-4">Repay Debt</h2>
            <p className="text-gray-400 mb-4">
              Repay your USD debt to unlock your BTC collateral
            </p>
            <Input
              label="USD Amount to Repay"
              placeholder="0.00"
              value={repayAmount}
              onChange={(e) => setRepayAmount(e.target.value)}
            />
            <Button onClick={handleRepay} className="w-full mt-4">
              Repay USD
            </Button>
          </Card>

          <Card>
            <h2 className="text-xl font-bold text-white mb-4">Withdraw BTC</h2>
            <p className="text-gray-400 mb-4">
              Withdraw your unlocked BTC collateral
            </p>
            <Input
              label="BTC Amount to Withdraw"
              placeholder="0.00"
              value={withdrawAmount}
              onChange={(e) => setWithdrawAmount(e.target.value)}
            />
            <Button onClick={handleWithdraw} variant="outline" className="w-full mt-4">
              Withdraw BTC
            </Button>
          </Card>
        </div>
      </div>
    </Layout>
  )
}
