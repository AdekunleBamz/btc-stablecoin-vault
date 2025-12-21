;; ============================================================================
;; STABLECOIN.CLAR - SIP-010 USD-Pegged Stablecoin Token
;; ============================================================================
;; A USD-pegged stablecoin backed by Bitcoin collateral.
;; Implements the SIP-010 fungible token standard.
;; Only authorized contracts (vaults) can mint and burn tokens.
;; ============================================================================

;; ============================================================================
;; TRAIT IMPLEMENTATION
;; ============================================================================

;; Implement SIP-010 fungible token trait
(impl-trait 'SP3FBR2AGK5H9QBDH3EEN6DF8EK8JY7RX8QJ5SVTE.sip-010-trait-ft-standard.sip-010-trait)

;; ============================================================================
;; CONSTANTS
;; ============================================================================

;; Error codes
(define-constant ERR-NOT-AUTHORIZED (err u3000))
(define-constant ERR-INSUFFICIENT-BALANCE (err u3001))
(define-constant ERR-INVALID-AMOUNT (err u3002))
(define-constant ERR-SYSTEM-PAUSED (err u3003))
(define-constant ERR-TRANSFER-FAILED (err u3004))
(define-constant ERR-BURN-EXCEEDS-BALANCE (err u3005))
(define-constant ERR-NOT-TOKEN-OWNER (err u3006))

;; Token metadata
(define-constant TOKEN-NAME "BTCDollar")
(define-constant TOKEN-SYMBOL "BTCD")
(define-constant TOKEN-DECIMALS u6) ;; 6 decimals like USDC
(define-constant TOKEN-URI (some u"https://btcdollar.io/metadata.json"))

;; Scale for token amounts (1e6)
(define-constant TOKEN-SCALE u1000000)

;; ============================================================================
;; DATA STORAGE
;; ============================================================================

;; Total supply of tokens
(define-data-var total-supply uint u0)

;; Token balances
(define-map balances principal uint)

;; Allowances for transferFrom pattern
(define-map allowances {owner: principal, spender: principal} uint)

;; Authorized minters (vaults contract and potentially liquidation contract)
(define-map authorized-minters principal bool)

;; Contract owner for initial setup
(define-data-var contract-owner principal tx-sender)

;; Pause state
(define-data-var paused bool false)

;; ============================================================================
;; SIP-010 REQUIRED FUNCTIONS
;; ============================================================================

;; Get the token name
(define-read-only (get-name)
  (ok TOKEN-NAME))

;; Get the token symbol
(define-read-only (get-symbol)
  (ok TOKEN-SYMBOL))

;; Get the number of decimals
(define-read-only (get-decimals)
  (ok TOKEN-DECIMALS))

;; Get the token URI
(define-read-only (get-token-uri)
  (ok TOKEN-URI))

;; Get the total supply
(define-read-only (get-total-supply)
  (ok (var-get total-supply)))

;; Get balance of an account
(define-read-only (get-balance (account principal))
  (ok (default-to u0 (map-get? balances account))))

;; Transfer tokens
(define-public (transfer (amount uint) (sender principal) (recipient principal) (memo (optional (buff 34))))
  (begin
    ;; Check not paused
    (asserts! (not (var-get paused)) ERR-SYSTEM-PAUSED)
    
    ;; Check valid amount
    (asserts! (> amount u0) ERR-INVALID-AMOUNT)
    
    ;; Check authorization - must be sender or authorized
    (asserts! (is-eq tx-sender sender) ERR-NOT-TOKEN-OWNER)
    
    ;; Execute transfer
    (try! (transfer-internal amount sender recipient))
    
    ;; Print transfer event (memo is optional, use none if not provided)
    (print {event: "transfer", from: sender, to: recipient, amount: amount, memo: memo})
    
    (ok true)))

;; ============================================================================
;; INTERNAL TRANSFER
;; ============================================================================

(define-private (transfer-internal (amount uint) (sender principal) (recipient principal))
  (let (
    (sender-balance (default-to u0 (map-get? balances sender)))
    (recipient-balance (default-to u0 (map-get? balances recipient)))
  )
    ;; Check sufficient balance
    (asserts! (>= sender-balance amount) ERR-INSUFFICIENT-BALANCE)
    
    ;; Update balances
    (map-set balances sender (- sender-balance amount))
    (map-set balances recipient (+ recipient-balance amount))
    
    (ok true)))

;; ============================================================================
;; MINTING (Restricted to Vaults Contract)
;; ============================================================================

;; Mint new tokens to a recipient
;; Only callable by authorized minters (vaults contract)
(define-public (mint (amount uint) (recipient principal))
  (begin
    ;; Check authorization
    (asserts! (is-authorized-minter tx-sender) ERR-NOT-AUTHORIZED)
    
    ;; Check not paused
    (asserts! (not (var-get paused)) ERR-SYSTEM-PAUSED)
    
    ;; Check valid amount
    (asserts! (> amount u0) ERR-INVALID-AMOUNT)
    
    ;; Mint tokens
    (try! (mint-internal amount recipient))
    
    (print {event: "mint", to: recipient, amount: amount, minter: tx-sender})
    (ok true)))

;; Internal mint function
(define-private (mint-internal (amount uint) (recipient principal))
  (let ((recipient-balance (default-to u0 (map-get? balances recipient))))
    ;; Validate amount (establishes error type for try! compatibility)
    (asserts! (> amount u0) ERR-INVALID-AMOUNT)
    ;; Update balance
    (map-set balances recipient (+ recipient-balance amount))
    ;; Update total supply
    (var-set total-supply (+ (var-get total-supply) amount))
    (ok true)))

;; ============================================================================
;; BURNING (Restricted to Vaults Contract)
;; ============================================================================

;; Burn tokens from an account
;; Only callable by authorized minters (vaults contract)
(define-public (burn (amount uint) (owner principal))
  (begin
    ;; Check authorization
    (asserts! (is-authorized-minter tx-sender) ERR-NOT-AUTHORIZED)
    
    ;; Check not paused
    (asserts! (not (var-get paused)) ERR-SYSTEM-PAUSED)
    
    ;; Check valid amount
    (asserts! (> amount u0) ERR-INVALID-AMOUNT)
    
    ;; Burn tokens
    (try! (burn-internal amount owner))
    
    (print {event: "burn", from: owner, amount: amount, burner: tx-sender})
    (ok true)))

;; Internal burn function
(define-private (burn-internal (amount uint) (owner principal))
  (let ((owner-balance (default-to u0 (map-get? balances owner))))
    ;; Check sufficient balance
    (asserts! (>= owner-balance amount) ERR-BURN-EXCEEDS-BALANCE)
    
    ;; Update balance
    (map-set balances owner (- owner-balance amount))
    ;; Update total supply
    (var-set total-supply (- (var-get total-supply) amount))
    (ok true)))

;; ============================================================================
;; ALLOWANCE FUNCTIONS (Extended SIP-010)
;; ============================================================================

;; Approve spender to transfer up to amount
(define-public (approve (spender principal) (amount uint))
  (begin
    (asserts! (not (var-get paused)) ERR-SYSTEM-PAUSED)
    
    (map-set allowances {owner: tx-sender, spender: spender} amount)
    
    (print {event: "approval", owner: tx-sender, spender: spender, amount: amount})
    (ok true)))

;; Get allowance
(define-read-only (get-allowance (owner principal) (spender principal))
  (ok (default-to u0 (map-get? allowances {owner: owner, spender: spender}))))

;; Transfer from (using allowance)
(define-public (transfer-from (amount uint) (owner principal) (recipient principal))
  (let (
    (current-allowance (default-to u0 (map-get? allowances {owner: owner, spender: tx-sender})))
  )
    ;; Check not paused
    (asserts! (not (var-get paused)) ERR-SYSTEM-PAUSED)
    
    ;; Check valid amount
    (asserts! (> amount u0) ERR-INVALID-AMOUNT)
    
    ;; Check allowance
    (asserts! (>= current-allowance amount) ERR-NOT-AUTHORIZED)
    
    ;; Execute transfer
    (try! (transfer-internal amount owner recipient))
    
    ;; Update allowance
    (map-set allowances {owner: owner, spender: tx-sender} (- current-allowance amount))
    
    (print {event: "transfer-from", from: owner, to: recipient, amount: amount, spender: tx-sender})
    (ok true)))

;; ============================================================================
;; MINTER AUTHORIZATION
;; ============================================================================

;; Add an authorized minter (contract owner only)
(define-public (add-minter (minter principal))
  (begin
    (asserts! (is-eq tx-sender (var-get contract-owner)) ERR-NOT-AUTHORIZED)
    (map-set authorized-minters minter true)
    (print {event: "minter-added", minter: minter})
    (ok true)))

;; Remove an authorized minter (contract owner only)
(define-public (remove-minter (minter principal))
  (begin
    (asserts! (is-eq tx-sender (var-get contract-owner)) ERR-NOT-AUTHORIZED)
    (map-delete authorized-minters minter)
    (print {event: "minter-removed", minter: minter})
    (ok true)))

;; Check if principal is authorized minter
(define-read-only (is-authorized-minter (minter principal))
  (default-to false (map-get? authorized-minters minter)))

;; ============================================================================
;; ADMIN FUNCTIONS
;; ============================================================================

;; Transfer ownership
(define-public (transfer-ownership (new-owner principal))
  (begin
    (asserts! (is-eq tx-sender (var-get contract-owner)) ERR-NOT-AUTHORIZED)
    (var-set contract-owner new-owner)
    (print {event: "ownership-transferred", previous: tx-sender, new-owner: new-owner})
    (ok true)))

;; Pause the contract
(define-public (pause)
  (begin
    (asserts! (is-eq tx-sender (var-get contract-owner)) ERR-NOT-AUTHORIZED)
    (var-set paused true)
    (print {event: "paused", by: tx-sender})
    (ok true)))

;; Unpause the contract
(define-public (unpause)
  (begin
    (asserts! (is-eq tx-sender (var-get contract-owner)) ERR-NOT-AUTHORIZED)
    (var-set paused false)
    (print {event: "unpaused", by: tx-sender})
    (ok true)))

;; Get contract info
(define-read-only (get-contract-info)
  {
    name: TOKEN-NAME,
    symbol: TOKEN-SYMBOL,
    decimals: TOKEN-DECIMALS,
    total-supply: (var-get total-supply),
    owner: (var-get contract-owner),
    paused: (var-get paused),
    scale: TOKEN-SCALE
  })

;; ============================================================================
;; UTILITY FUNCTIONS
;; ============================================================================

;; Scale amount from external decimals to internal
(define-read-only (scale-amount (amount uint) (from-decimals uint))
  (let ((scale-diff (if (> TOKEN-DECIMALS from-decimals)
                        (pow u10 (- TOKEN-DECIMALS from-decimals))
                        u1)))
    (if (> TOKEN-DECIMALS from-decimals)
        (* amount scale-diff)
        (/ amount (pow u10 (- from-decimals TOKEN-DECIMALS))))))

;; Get token scale
(define-read-only (get-token-scale)
  TOKEN-SCALE)
