import React from 'react'
import Link from 'next/link'

export const Footer: React.FC = () => {
  return (
    <footer className="w-full border-t border-gray-800 bg-vault/50 mt-auto">
      <div className="max-w-7xl mx-auto px-4 py-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          <div>
            <h3 className="text-lg font-bold text-white mb-4">BTC Vault</h3>
            <p className="text-gray-400 text-sm">
              Decentralized stablecoin protocol backed by Bitcoin on the Stacks blockchain.
            </p>
          </div>
          
          <div>
            <h4 className="text-sm font-semibold text-white mb-3">Protocol</h4>
            <ul className="space-y-2">
              <li><Link href="/vault" className="text-gray-400 hover:text-white text-sm">Vault</Link></li>
              <li><Link href="/mint" className="text-gray-400 hover:text-white text-sm">Mint</Link></li>
              <li><Link href="/redeem" className="text-gray-400 hover:text-white text-sm">Redeem</Link></li>
            </ul>
          </div>
          
          <div>
            <h4 className="text-sm font-semibold text-white mb-3">Resources</h4>
            <ul className="space-y-2">
              <li><a href="#" className="text-gray-400 hover:text-white text-sm">Documentation</a></li>
              <li><a href="#" className="text-gray-400 hover:text-white text-sm">GitHub</a></li>
              <li><a href="#" className="text-gray-400 hover:text-white text-sm">Audit</a></li>
            </ul>
          </div>
          
          <div>
            <h4 className="text-sm font-semibold text-white mb-3">Community</h4>
            <ul className="space-y-2">
              <li><a href="#" className="text-gray-400 hover:text-white text-sm">Discord</a></li>
              <li><a href="#" className="text-gray-400 hover:text-white text-sm">Twitter</a></li>
              <li><a href="#" className="text-gray-400 hover:text-white text-sm">Forum</a></li>
            </ul>
          </div>
        </div>
        
        <div className="mt-8 pt-8 border-t border-gray-800 text-center text-gray-400 text-sm">
          © 2024 BTC Stablecoin Vault. All rights reserved.
        </div>
      </div>
    </footer>
  )
}
