# BTC-Backed Stablecoin System (BTCD)

A decentralized, over-collateralized stablecoin pegged to USD, backed by Bitcoin on the Stacks blockchain. This system uses Chainhook to monitor Bitcoin mainnet deposits and automatically credit collateral to user vaults.

## 🏗️ Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────┐
│                         BITCOIN MAINNET                              │
│  ┌─────────────┐                                                     │
│  │ User sends  │ ──► Custody Address (multisig/taproot)              │
│  │ BTC deposit │     with OP_RETURN memo                             │
│  └─────────────┘                                                     │
└─────────────────────────────────────────────────────────────────────┘
                                │
                                ▼
┌─────────────────────────────────────────────────────────────────────┐
│                           CHAINHOOK                                  │
│  • Monitors Bitcoin for deposits to custody address                  │
│  • Waits for N confirmations (default: 6)                           │
│  • Sends webhook to Relayer service                                  │
└─────────────────────────────────────────────────────────────────────┘
                                │
                                ▼
┌─────────────────────────────────────────────────────────────────────┐
│                        RELAYER SERVICE                               │
│  • Receives Chainhook webhooks                                       │
│  • Parses deposit info (amount, user address from OP_RETURN)        │
│  • Calls Stacks contract to credit collateral                        │
│  • Prevents replay attacks (txid:vout tracking)                      │
└─────────────────────────────────────────────────────────────────────┘
                                │
                                ▼
┌─────────────────────────────────────────────────────────────────────┐
│                      STACKS BLOCKCHAIN                               │
│                                                                      │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐              │
│  │  access.clar │  │  oracle.clar │  │   fees.clar  │              │
│  │  (roles/     │  │  (BTC/USD    │  │  (stability  │              │
│  │   pause)     │  │   price)     │  │   fees)      │              │
│  └──────────────┘  └──────────────┘  └──────────────┘              │
│                                                                      │
│  ┌──────────────┐  ┌────────────────────────────────┐              │
│  │ stablecoin   │  │         vaults.clar            │              │
│  │    .clar     │◄─│  • open/close vault            │              │
│  │  (SIP-010    │  │  • deposit/withdraw collateral │              │
│  │   token)     │  │  • mint/repay stablecoin       │              │
│  └──────────────┘  │  • credit-collateral (relayer) │              │
│         ▲          └────────────────────────────────┘              │
│         │                        │                                  │
│         │          ┌─────────────▼─────────────┐                   │
│         └──────────│   liquidations.clar       │                   │
│                    │   • liquidate vaults      │                   │
│                    │   • auction mechanism     │                   │
│                    └───────────────────────────┘                   │
└─────────────────────────────────────────────────────────────────────┘
```

## 📋 System Components

### Smart Contracts (Clarity 4)

| Contract | Description |
|----------|-------------|
| `access.clar` | Role-based access control, emergency pause, parameter management |
| `oracle.clar` | BTC/USD price feed with staleness checks and circuit breaker |
| `stablecoin.clar` | SIP-010 fungible token for BTCD stablecoin |
| `fees.clar` | Stability fee accrual, mint/redeem fees, liquidation penalties |
| `vaults.clar` | Core vault lifecycle management, collateral crediting |
| `liquidations.clar` | Liquidation mechanics, auction system |

### Off-Chain Components

| Component | Description |
|-----------|-------------|
| Chainhook Specs | Bitcoin event predicates for deposit monitoring |
| Relayer Service | Node.js/TypeScript webhook handler |
| Scripts | Deployment, demo, and setup utilities |

## ⚙️ System Parameters

### Vault Parameters
- **Minimum Collateral Ratio**: 150% (15000 BPS)
- **Liquidation Ratio**: 130% (13000 BPS)
- **Minimum Debt**: 1 BTCD

### Fee Parameters
- **Stability Fee APR**: 5% (500 BPS)
- **Mint Fee**: 0.5% (50 BPS)
- **Redeem Fee**: 0.5% (50 BPS)
- **Liquidation Penalty**: 10% (1000 BPS)

### Oracle Parameters
- **Staleness Threshold**: 144 blocks (~1 day)
- **Price Scale**: 1e8 (8 decimal places)
- **Max Deviation**: 10% per update

### Precision & Units
- **BTC Collateral**: Satoshis (1e8)
- **BTCD Stablecoin**: 6 decimals (1e6)
- **USD Price**: 8 decimals (1e8)
- **Basis Points**: 10000 = 100%

## 🚀 Quick Start

### Prerequisites
- Node.js 18+
- npm or yarn
- Stacks wallet with STX for fees
- Access to Chainhook service (or run locally)

### 1. Clone and Install

```bash
cd ~/btc-stablecoin-vault

# Install relayer dependencies
cd relayer && npm install && cd ..

# Install script dependencies
cd scripts && npm install && cd ..

# Install test dependencies
cd tests && npm install && cd ..
```

### 2. Configure Environment

```bash
# Copy example configs
cp relayer/.env.example relayer/.env
cp scripts/.env.example scripts/.env

# Edit with your values
nano relayer/.env
nano scripts/.env
```

Required configuration:
- `DEPLOYER_PRIVATE_KEY` - Stacks wallet private key for deployment
- `DEPLOYER_ADDRESS` - Corresponding Stacks address
- `RELAYER_PRIVATE_KEY` - Relayer wallet private key
- `CUSTODY_ADDRESS` - Bitcoin address for deposits
- `CHAINHOOK_AUTH_TOKEN` - Shared secret for webhook auth

### 3. Deploy Contracts

```bash
cd scripts
npx ts-node deploy.ts
```

This deploys all contracts in order:
1. access.clar
2. oracle.clar
3. stablecoin.clar
4. fees.clar
5. vaults.clar
6. liquidations.clar

### 4. Initialize System

After deployment, run initialization transactions:

```bash
# These are manual steps - create a setup script or use Stacks CLI

# 1. Initialize access control
# stx call <deployer>.access initialize <admin-address>

# 2. Grant relayer role
# stx call <deployer>.access grant-role <relayer-address> 4

# 3. Add oracle publisher
# stx call <deployer>.oracle add-publisher <oracle-address>

# 4. Add vaults as stablecoin minter
# stx call <deployer>.stablecoin add-minter <deployer>.vaults

# 5. Set contract references in vaults
# stx call <deployer>.vaults set-contracts <oracle> <stablecoin> <fees> <liquidations>

# 6. Set relayer address
# stx call <deployer>.vaults set-relayer <relayer-address>
```

### 5. Setup Chainhook

```bash
cd scripts
npx ts-node setup-chainhook.ts
```

### 6. Start Relayer Service

```bash
cd relayer
npm start
```

The relayer will:
- Listen on port 3000 (configurable)
- Accept webhooks at `/api/chainhook/btc-deposit`
- Credit collateral when BTC deposits are confirmed

## 💰 User Flow

### Depositing BTC and Minting Stablecoins

1. **Open a Vault**
   ```
   vaults::open-vault() → vault-id
   ```

2. **Send BTC to Custody Address**
   - Include OP_RETURN with format: `BTCD_<stacks-address>_<vault-id>`
   - Example: `BTCD_ST1PQHQKV0RJXZFY1DGX8MNSNYVE3VGZJSRTPGZGM_1`
   - Alternative: Register your BTC address with the relayer

3. **Wait for Confirmations**
   - Chainhook monitors for 6 confirmations (configurable)
   - Relayer automatically credits your vault

4. **Mint Stablecoins**
   ```
   vaults::mint(vault-id, stable-amount) → amount
   ```
   - Must maintain 150% collateral ratio

### Repaying and Withdrawing

1. **Repay Debt**
   ```
   vaults::repay(vault-id, stable-amount) → remaining-debt
   ```

2. **Withdraw Collateral**
   ```
   vaults::withdraw-collateral(vault-id, amount) → remaining-collateral
   ```
   - Must maintain minimum collateral ratio

3. **Close Vault** (requires zero debt)
   ```
   vaults::close-vault(vault-id) → true
   ```

## ⚠️ Liquidation

When a vault's collateral ratio falls below 130%:

1. **Anyone can liquidate**
   ```
   liquidations::liquidate(vault-id, max-repay) → {debt-repaid, collateral-received, penalty-bonus}
   ```

2. **Liquidator receives**
   - Collateral worth debt repaid + 10% penalty bonus
   - Maximum 50% of vault can be liquidated at once

3. **Alternative: Auction Mode**
   ```
   liquidations::start-auction(vault-id)
   liquidations::bid(auction-id, bid-amount)
   liquidations::settle-auction(auction-id)
   ```

## 🔒 Security Considerations

### Chainhook Relayer Security
- **Authentication**: Bearer token on all webhooks
- **Replay Protection**: txid:vout stored on-chain
- **Confirmation Threshold**: 6 blocks minimum
- **Rate Limiting**: Configurable request limits
- **Emergency Pause**: System-wide pause capability

### Smart Contract Security
- **Role-Based Access**: Only relayer can credit collateral
- **Price Oracle Safety**: Staleness checks, deviation limits, circuit breaker
- **Collateral Ratio Enforcement**: All operations check ratios
- **Minimum Debt**: Prevents dust attacks

### Trust Assumptions
1. **Custody Address**: Must be secure (multisig/MPC recommended)
2. **Oracle Publisher**: Must provide accurate prices
3. **Relayer**: Must be available and honest
4. **Chainhook**: Must deliver events correctly

## 📊 Monitoring

### Health Endpoints

```bash
# Check relayer health
curl http://localhost:3000/health

# Get system status
curl http://localhost:3000/api/status

# View pending deposits
curl http://localhost:3000/api/pending
```

### Contract Queries

```clarity
;; Get vault info
(contract-call? .vaults get-vault-info vault-id)

;; Check if liquidatable
(contract-call? .vaults is-liquidatable vault-id)

;; Get system health
(contract-call? .vaults get-system-health)

;; Get oracle price
(contract-call? .oracle get-price-info)
```

## 🧪 Testing

### Run Test Suite

```bash
cd tests
npx ts-node test-scenarios.ts
```

### Test Scenarios Covered
1. ✅ Happy path: deposit → mint → repay → withdraw → close
2. ✅ Price drop: vault liquidation flow
3. ✅ Oracle staleness: operations blocked
4. ✅ Replay protection: duplicate tx rejected
5. ✅ Edge cases: partial repay, over-withdraw, min ratio

### Local Development

For local testing with Clarinet:

```bash
clarinet check          # Syntax check contracts
clarinet test           # Run unit tests
clarinet console        # Interactive REPL
clarinet integrate      # Start devnet
```

## 📁 Project Structure

```
btc-stablecoin-vault/
├── contracts/
│   ├── access.clar         # Role & pause management
│   ├── oracle.clar         # Price feed
│   ├── stablecoin.clar     # SIP-010 token
│   ├── fees.clar           # Fee calculations
│   ├── vaults.clar         # Vault operations
│   └── liquidations.clar   # Liquidation logic
├── chainhook/
│   ├── bitcoin-deposit.chainhook.json
│   ├── bitcoin-deposit-taproot.chainhook.json
│   └── bitcoin-deposit-memo.chainhook.json
├── relayer/
│   ├── src/
│   │   ├── index.ts        # Express server
│   │   ├── chainhook.ts    # Event handlers
│   │   ├── stacks.ts       # Contract calls
│   │   ├── config.ts       # Configuration
│   │   └── logger.ts       # Logging
│   ├── package.json
│   └── .env.example
├── scripts/
│   ├── deploy.ts           # Contract deployment
│   ├── demo-flow.ts        # Demo walkthrough
│   ├── setup-chainhook.ts  # Chainhook registration
│   └── .env.example
├── tests/
│   ├── test-scenarios.ts   # Integration tests
│   └── package.json
└── README.md
```

## 🔧 Configuration Reference

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `STACKS_NETWORK` | mainnet/testnet | testnet |
| `DEPLOYER_PRIVATE_KEY` | Deployment wallet key | - |
| `RELAYER_PRIVATE_KEY` | Relayer wallet key | - |
| `CUSTODY_ADDRESS` | BTC deposit address | - |
| `CHAINHOOK_AUTH_TOKEN` | Webhook auth token | - |
| `REQUIRED_CONFIRMATIONS` | BTC confirmations | 6 |
| `PORT` | Relayer port | 3000 |

### Contract Parameters

All parameters can be updated by admin:

```clarity
;; Vault parameters
(contract-call? .vaults set-min-collateral-ratio new-ratio)
(contract-call? .vaults set-liquidation-ratio new-ratio)

;; Fee parameters
(contract-call? .fees set-stability-fee new-apr)
(contract-call? .fees set-mint-fee new-fee)
(contract-call? .fees set-liquidation-penalty new-penalty)

;; Oracle parameters
(contract-call? .oracle set-staleness-threshold new-threshold)
(contract-call? .oracle set-price-bounds new-min new-max)
```

## 📜 License

MIT License - See LICENSE file for details.

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Run tests
5. Submit a pull request

## ⚠️ Disclaimer

This is an MVP implementation for educational purposes. Before production use:
- Conduct thorough security audits
- Implement proper custody solution
- Add comprehensive monitoring
- Consider decentralized oracle solutions
- Review all trust assumptions
