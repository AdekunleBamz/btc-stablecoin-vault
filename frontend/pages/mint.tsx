import React, { useState } from 'react'
import Head from 'next/head'
import { Layout } from '@/components/layout'
import { Card, Button, Input } from '@/components/ui'
import { useWallet, usePrice, useVault } from '@/hooks'
import { formatUSD, formatBTC } from '@/utils'

export default function MintPage() {
  const { isConnected, connect } = useWallet()
  const { price } = usePrice()
  const { createVault, depositCollateral, mintDebt } = useVault()
  const [collateralAmount, setCollateralAmount] = useState('')
  const [mintAmount, setMintAmount] = useState('')
  const [step, setStep] = useState(1)

  const handleCreateVault = async () => {
    await createVault()
    setStep(2)
  }

  const handleDeposit = async () => {
    await depositCollateral('new', collateralAmount)
    setStep(3)
  }

  const handleMint = async () => {
    await mintDebt('new', mintAmount)
  }

  if (!isConnected) {
    return (
      <Layout>
        <Head>
          <title>Mint | BTC Stablecoin Vault</title>
        </Head>
        <div className="max-w-4xl mx-auto px-4 py-16 text-center">
          <h1 className="text-3xl font-bold text-white mb-4">Mint Stablecoin</h1>
          <p className="text-gray-400 mb-8">Connect your wallet to mint stablecoins</p>
          <Button onClick={connect}>Connect Wallet</Button>
        </div>
      </Layout>
    )
  }

  return (
    <Layout>
      <Head>
        <title>Mint | BTC Stablecoin Vault</title>
      </Head>
      <div className="max-w-2xl mx-auto px-4 py-8">
        <h1 className="text-3xl font-bold text-white mb-8">Mint Stablecoin</h1>
        
        <div className="space-y-4">
          <div className="flex items-center gap-4 mb-8">
            {[1, 2, 3].map((s) => (
              <div key={s} className="flex items-center gap-2">
                <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                  step >= s ? 'bg-bitcoin text-white' : 'bg-gray-700 text-gray-400'
                }`}>
                  {s}
                </div>
                <span className={step >= s ? 'text-white' : 'text-gray-400'}>
                  {s === 1 ? 'Create Vault' : s === 2 ? 'Deposit' : 'Mint'}
                </span>
              </div>
            ))}
          </div>

          {step === 1 && (
            <Card>
              <h2 className="text-xl font-bold text-white mb-4">Create New Vault</h2>
              <p className="text-gray-400 mb-6">
                Start by creating a new vault to deposit your BTC collateral.
              </p>
              <Button onClick={handleCreateVault} className="w-full">
                Create Vault
              </Button>
            </Card>
          )}

          {step === 2 && (
            <Card>
              <h2 className="text-xl font-bold text-white mb-4">Deposit Collateral</h2>
              <Input
                label="BTC Amount"
                placeholder="0.00"
                value={collateralAmount}
                onChange={(e) => setCollateralAmount(e.target.value)}
              />
              {price && collateralAmount && (
                <p className="text-sm text-gray-400 mt-2">
                  ≈ {formatUSD(parseFloat(collateralAmount) * price.btcPrice)}
                </p>
              )}
              <Button onClick={handleDeposit} className="w-full mt-4">
                Deposit BTC
              </Button>
            </Card>
          )}

          {step === 3 && (
            <Card>
              <h2 className="text-xl font-bold text-white mb-4">Mint Stablecoin</h2>
              <Input
                label="USD Amount"
                placeholder="0.00"
                value={mintAmount}
                onChange={(e) => setMintAmount(e.target.value)}
              />
              <Button onClick={handleMint} className="w-full mt-4">
                Mint USD
              </Button>
            </Card>
          )}
        </div>
      </div>
    </Layout>
  )
}
