import React from 'react'
import Link from 'next/link'
import { Button } from '../ui'

interface HeaderProps {
  isConnected?: boolean
  address?: string
  onConnect?: () => void
  onDisconnect?: () => void
}

export const Header: React.FC<HeaderProps> = ({
  isConnected = false,
  address,
  onConnect,
  onDisconnect,
}) => {
  const truncateAddress = (addr: string) => {
    return `${addr.slice(0, 6)}...${addr.slice(-4)}`
  }

  return (
    <header className="w-full border-b border-gray-800 bg-vault/80 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2">
          <span className="text-2xl">₿</span>
          <span className="text-xl font-bold text-white">Vault</span>
        </Link>
        
        <nav className="hidden md:flex items-center gap-6">
          <Link href="/vault" className="text-gray-300 hover:text-white transition-colors">
            Vault
          </Link>
          <Link href="/mint" className="text-gray-300 hover:text-white transition-colors">
            Mint
          </Link>
          <Link href="/redeem" className="text-gray-300 hover:text-white transition-colors">
            Redeem
          </Link>
        </nav>

        <div>
          {isConnected ? (
            <Button variant="outline" onClick={onDisconnect}>
              {address ? truncateAddress(address) : 'Connected'}
            </Button>
          ) : (
            <Button onClick={onConnect}>Connect Wallet</Button>
          )}
        </div>
      </div>
    </header>
  )
}
