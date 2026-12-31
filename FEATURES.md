# Features

What `bitcoin-decoder` can currently decode.

## On-chain

- [x] P2PKH addresses (legacy, `1...` / `m...` / `n...`)
- [x] P2SH addresses (`3...` / `2...`)
- [x] P2WPKH addresses (bech32, `bc1q...` / `tb1q...` / `bcrt1q...`)
- [x] P2WSH addresses (bech32, 32-byte witness program)
- [x] P2TR addresses (bech32m, witness v1)
- [x] Future witness versions v2–v16 (bech32m, 2–40 byte program), with `addressType: 'unknown'`

## Destination normalization

- [x] Bech32 payment strings return lowercase in `destination.value`
- [x] NIP-19 inputs return lowercase in `encoded`
- [x] Lightning addresses (`user@domain`) return lowercase
- [x] Legacy base58 on-chain addresses and extended keys preserve input casing
- [x] Transaction ids and in-tx addresses return lowercase hex / normalized bech32

## Lightning

- [x] BOLT11 invoices (`lnbc`, `lntb`, `lntbs`, `lnbcrt`)
- [x] `lightning:` URI prefix
- [x] BOLT12 offers (`lno1`, `lnbcrto1`, `lnto1`)
- [x] BOLT12 offers without checksum (e.g. Phoenix wallet)
- [x] LNURL (bech32-encoded, HTTPS), with its `url` and `host`
- [x] Lightning addresses (`user@domain`, LUD-16), with their `url` and `host`
- [x] Offline by default, with an optional LUD-06 pay request lookup, returned as `payRequest` (`decode(input, { lightning: { resolve: true } })`)

## Ark

- [x] Ark addresses (`ark1...` mainnet, `tark1...` testnet, versions 0 and 1)

## VTXO (bark)

- [x] Bark VTXO blobs, hex-encoded (`decodeVtxo(hex)`, or `decode(hex, { vtxo: {} })`)
- [x] Encoding version 2 only — version 1 is rejected with `UNSUPPORTED_VTXO_VERSION`
- [x] Header: amount, expiry height, server pubkey, exit delta, anchor outpoint, point, `vtxoId`
- [x] All 4 genesis transitions: `cosigned`, `arkoor`, `hash-locked-cosigned`, `hash-locked-cosigned-v1`
- [x] All 12 policies: `pubkey`, `checkpoint`, `expiry`, `server-owned`, HTLC send/receive (v0 + v1), hArk leaf/forfeit (v0 + v1)
- [x] Per-level signing status via the all-zero signature sentinel; `isFullySigned`
- [x] Full exit-chain reconstruction: MuSig2 (BIP-327) key aggregation, taproot tweaking, tapscript leaves, per-level txid and hex
- [x] Derived: `totalFees`, `chainDepth`, `isVirtualUtxo`
- [x] Structural validation: output index bounds, empty genesis, taptweak scalar, trailing bytes, truncation
- [x] Offline — no network calls, no CSPRNG (works in React Native without polyfills)
- [x] Network-agnostic: mainnet, signet and regtest VTXOs share one encoding
- [x] `kind: 'vtxo'` result; errors `INVALID_VTXO`, `UNSUPPORTED_VTXO_VERSION`

Verified against bark's own deterministic test vectors: every reconstructed
exit chain terminates at the VTXO's encoded `point`.

## Unified URIs

- [x] BIP-321 `bitcoin:` URIs with multiple payment methods
- [x] BIP-321 payment method priority: Lightning > Ark > On-chain
- [x] BIP-321 lightning param as BOLT11 or Lightning address
- [x] BIP-321 offer (BOLT12) param
- [x] BIP-321 Ark param
- [x] BIP-321 amount param and other metadata
- [x] BIP-321 fragment (everything after `#`) is ignored

## Network detection

- [x] Mainnet (`bc1`, `1`, `3`, `lnbc`, `lno1`, `ark1`)
- [x] Testnet (`tb1`, `m`, `n`, `2`, `lntb`, `tark1`)
- [x] Signet (`tb1` addresses, `lntbs` invoices)
- [x] Regtest (`bcrt1`, `lnbcrt`, `lnbcrto1`, `lnto1`)
- [x] Detection across on-chain, BOLT11, BOLT12, and Ark prefixes

Note: `Network` type collapses signet and regtest into `testnet`.

## Nostr

- [x] NIP-19 `npub` (public key)
- [x] NIP-19 `nsec` (secret key)
- [x] NIP-19 `note` (event id)
- [x] NIP-19 `nprofile` (pubkey + relay hints)
- [x] NIP-19 `nevent` (event id + relay hints, optional author and kind)
- [x] NIP-19 `naddr` (parameterized replaceable event coordinate)
- [x] Optional kind-0 profile fetch over relays for `npub` and `nprofile` (`decode(input, { nostr: { fetchProfile: true } })`)
- [x] Configurable relays, timeout, and schnorr signature verification via `NostrDecodeOptions`
- [x] Default public relay set exported as `DEFAULT_NOSTR_RELAYS` / `NOSTR_RELAYS`

## Transactions

- [x] Bitcoin transaction id (64-char hex) — offline validation + lowercase normalization
- [x] Optional full transaction lookup via esplora-compatible HTTP endpoint (`decode(txid, { transaction: { fetch: true } })`)
- [x] Networks: mainnet, testnet (testnet4), signet, regtest (regtest requires explicit `endpoint`)
- [x] Default endpoints to mempool.space; configurable via `endpoint` (esplora, blockstream.info, self-hosted, Tor)
- [x] Fields: confirmation status, block height/hash/time, fee (sats), fee rate (sat/vB), size, vsize, weight, version, locktime, totalInput, totalOutput
- [x] Inputs: prevout txid+vout, prevout value/address/scriptPubKeyType, sequence, witness, coinbase detection
- [x] Outputs: value (sats), address, addressType, scriptPubKeyType (`p2pk`, `p2pkh`, `p2sh`, `v0_p2wpkh`, `v0_p2wsh`, `v1_p2tr`, `op_return`, `multisig`, `unknown`)
- [x] Optional miner pool name via mempool.space `/v1/block` extras (`fetchMiner: true`)
- [x] Errors: `INVALID_TXID`, `TX_NOT_FOUND`, `TX_FETCH_ERROR`, `TX_TIMEOUT`

## Extended keys (BIP-32 / SLIP-132)

- [x] `xpub` / `xprv` (BIP-44, P2PKH) — mainnet
- [x] `ypub` / `yprv` (BIP-49, P2WPKH-in-P2SH) — mainnet
- [x] `zpub` / `zprv` (BIP-84, P2WPKH) — mainnet
- [x] `Ypub` / `Yprv` (multisig P2WSH-in-P2SH) — mainnet
- [x] `Zpub` / `Zprv` (multisig P2WSH) — mainnet
- [x] `tpub`/`tprv`, `upub`/`uprv`, `vpub`/`vprv`, `Upub`/`Uprv`, `Vpub`/`Vprv` — testnet
- [x] Fields: type, isPrivate, network, scriptType, depth, parentFingerprint, childNumber, index, hardened, chainCode, key
- [x] Key fingerprint `hash160(pubkey)[:4]` for public keys
- [x] Offline — base58check validation, no network calls
- [x] `kind: 'key'` result; error `INVALID_EXTENDED_KEY`

## PSBT (BIP-174 / BIP-370)

- [x] base64 and hex serialization
- [x] PSBT v0 (BIP-174) via the global unsigned transaction
- [x] PSBT v2 (BIP-370) via global input/output counts + per-record fields
- [x] Inputs: outpoint (txid/vout), partial signature count, sighash type, witness/non-witness UTXO flags
- [x] Input value + address derived from witness UTXO or non-witness UTXO
- [x] Outputs: value (sats), address, addressType, scriptPubKeyType
- [x] Totals: totalOutput; totalInput and fee when every input exposes its UTXO
- [x] Configurable address network via `decode(psbt, { psbt: { network } })` (default mainnet)
- [x] Offline — no network calls
- [x] `kind: 'psbt'` result; error `INVALID_PSBT`

## Metadata

- [x] Amount in sats (BOLT11, BIP-321)
- [x] Description / label / message (BOLT11, BOLT12, BIP-321)
- [x] Nostr profile metadata (name, displayName, about, picture, banner, nip05, lud06, lud16, website, bot)
- [x] Transaction fee, fee rate, totals, inputs/outputs (see Transactions)
