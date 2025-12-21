# Chainhook Configuration Status

## ✅ Issues Fixed

### 1. Missing UUID Fields
All three chainhook predicates were missing the required `uuid` field.
- **Fixed**: Added unique UUIDs to all predicates

### 2. Unsupported P2TR Predicate
`bitcoin-deposit-taproot.chainhook.json` used unsupported `p2tr` predicate type.
- **Fixed**: Changed to use `descriptor` with `tr()` expression for Taproot support

### 3. Invalid Field
Removed Stacks-specific `decode_clarity_values` field from Bitcoin predicates.

## 📋 Chainhook Predicates

### bitcoin-deposit.chainhook.json
- **UUID**: `btc-deposit-monitor-001`
- **Type**: P2PKH (Pay-to-Public-Key-Hash)
- **Networks**: mainnet, testnet
- **Endpoint**: `/api/chainhook/btc-deposit`
- **Status**: ✅ Valid structure

### bitcoin-deposit-memo.chainhook.json
- **UUID**: `btc-deposit-memo-001`
- **Type**: OP_RETURN (with memo)
- **Networks**: mainnet
- **Endpoint**: `/api/chainhook/btc-deposit-memo`
- **Pattern**: Starts with `425443445f` (hex for "BTCD_")
- **Status**: ✅ Valid structure

### bitcoin-deposit-taproot.chainhook.json
- **UUID**: `btc-deposit-taproot-001`
- **Type**: Descriptor (Taproot)
- **Networks**: mainnet
- **Endpoint**: `/api/chainhook/btc-deposit`
- **Status**: ✅ Valid structure (requires public key substitution)

## 🔧 Required Environment Variables

Before running chainhook service, set these variables:

```bash
# Relayer endpoint
export RELAYER_WEBHOOK_URL="http://localhost:3000"

# Authentication token (must match relayer's CHAINHOOK_AUTH_TOKEN)
export CHAINHOOK_AUTH_TOKEN="your-secure-token"

# Bitcoin custody addresses
export CUSTODY_ADDRESS="bc1q..."  # Mainnet P2PKH/P2WPKH
export TESTNET_CUSTODY_ADDRESS="tb1q..."  # Testnet
export TAPROOT_CUSTODY_PUBKEY="02f9308a..."  # 66-char hex public key
```

## 🚀 Starting Chainhook Service

### Option 1: With environment variable substitution

```bash
# Substitute variables in predicates
envsubst < chainhook/bitcoin-deposit.chainhook.json > /tmp/bitcoin-deposit.json
envsubst < chainhook/bitcoin-deposit-memo.chainhook.json > /tmp/bitcoin-deposit-memo.json
envsubst < chainhook/bitcoin-deposit-taproot.chainhook.json > /tmp/bitcoin-deposit-taproot.json

# Start chainhook service
chainhook service start --config-path Chainhook.toml --predicate-path /tmp/
```

### Option 2: Dynamic registration via API

```bash
# Start chainhook service first
chainhook service start --config-path Chainhook.toml

# Register predicates via HTTP API
curl -X POST http://localhost:20456/v1/chainhooks \
  -H "Content-Type: application/json" \
  -d @bitcoin-deposit.json
```

## 🔍 Relayer Integration

The relayer has the following endpoints configured:

### Chainhook Endpoints (Protected)
- `POST /api/chainhook/btc-deposit` - Handles P2PKH and Taproot deposits
- `POST /api/chainhook/btc-deposit-memo` - Handles deposits with OP_RETURN memo

### Admin Endpoints
- `POST /api/admin/register-mapping` - Register BTC to Stacks address mapping
- `GET /api/status` - Get relayer status
- `GET /api/pending` - View pending deposits

### Health Check
- `GET /health` - Service health status

## ✅ Validation Results

All predicates pass structure validation when tested with actual values:
- ✅ P2PKH predicate: Valid
- ✅ OP_RETURN predicate: Valid
- ✅ Taproot descriptor predicate: Valid

## ⚠️ Next Steps

1. Set environment variables in your deployment
2. Start the relayer service: `cd relayer && npm start`
3. Start chainhook with substituted predicates
4. Monitor logs for incoming Bitcoin transactions
5. Register user mappings for known addresses
