import React, { useEffect } from 'react'
import Head from 'next/head'
import { Layout } from '@/components/layout'
import { VaultCard, VaultStats, CollateralForm, DebtForm } from '@/components/vault'
import { useVault, useWallet, usePrice } from '@/hooks'
import { Button, Spinner } from '@/components/ui'

export default function VaultPage() {
  const { isConnected, connect } = useWallet()
  const { vaults, isLoading, fetchVaults, depositCollateral, withdrawCollateral, mintDebt, repayDebt } = useVault()
  const { price } = usePrice()

  useEffect(() => {
    if (isConnected) {
      fetchVaults()
    }
  }, [isConnected, fetchVaults])

  if (!isConnected) {
    return (
      <Layout>
        <Head>
          <title>Vault | BTC Stablecoin Vault</title>
        </Head>
        <div className="max-w-4xl mx-auto px-4 py-16 text-center">
          <h1 className="text-3xl font-bold text-white mb-4">Manage Your Vault</h1>
          <p className="text-gray-400 mb-8">Connect your wallet to manage your vault</p>
          <Button onClick={connect}>Connect Wallet</Button>
        </div>
      </Layout>
    )
  }

  return (
    <Layout>
      <Head>
        <title>Vault | BTC Stablecoin Vault</title>
      </Head>
      <div className="max-w-7xl mx-auto px-4 py-8">
        <h1 className="text-3xl font-bold text-white mb-8">My Vaults</h1>
        
        {isLoading ? (
          <div className="flex justify-center py-16">
            <Spinner size="lg" />
          </div>
        ) : (
          <>
            <VaultStats
              totalCollateral="2.3"
              totalDebt="45000"
              vaultCount={vaults.length}
              avgRatio={150}
            />
            
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mt-8">
              <div className="lg:col-span-2 space-y-4">
                {vaults.map((vault) => (
                  <VaultCard key={vault.id} {...vault} />
                ))}
              </div>
              
              <div className="space-y-4">
                <CollateralForm
                  onDeposit={(amount) => depositCollateral('1', amount)}
                  onWithdraw={(amount) => withdrawCollateral('1', amount)}
                  maxDeposit="10"
                  maxWithdraw="1.5"
                />
                <DebtForm
                  onMint={(amount) => mintDebt('1', amount)}
                  onRepay={(amount) => repayDebt('1', amount)}
                  maxMint="30000"
                  currentDebt="25000"
                />
              </div>
            </div>
          </>
        )}
      </div>
    </Layout>
  )
}
