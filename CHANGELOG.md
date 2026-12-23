# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.11.0] - 2026-12-23

### Changed

- `BitcoinAddressType` has a new member, `'unknown'`, for addresses with witness versions 2–16. They were labelled `p2tr`, which is version 1 only.
- Nostr profile fetch: a relay that never answers the connection attempt can now use up the whole `timeout` (5 seconds by default).

### Fixed

- VTXO: exit scripts of the v0 hash-locked policies and transition, `hark-forfeit` (v0 and v1), and `server-owned` now match bark's. A VTXO whose `point` does not match its exit chain, or that holds an invalid public key, is rejected with `INVALID_VTXO`.
- PSBT v2: a PSBT without its required fields is rejected with `INVALID_PSBT` instead of decoding with made-up values.
- PSBT: the address and script type of an input are now also read from its non-witness UTXO, and `nonWitnessUtxo` is `true` when both UTXO fields are present.
- BOLT12: offers that are empty or end in the middle of a field are rejected with `INVALID_BOLT12`.
- BOLT12: `lnbcrto1` offers are no longer read as BOLT11 invoices.
- Lightning addresses: a second `@` is rejected with `INVALID_LNADDRESS`. The request for `user@good.com@evil.com` went to `evil.com`.
- Lightning addresses: a response body that times out or breaks off is reported as `LNADDRESS_UNREACHABLE`, and a `null` body as `INVALID_LNADDRESS`.
- Lightning addresses whose name starts like another format, such as `npub1…@npub.cash`, are detected, and the name no longer decides the `network` of a BIP-321 URI. It is read from the first payment method that states one.
- Transaction lookup: `timeout` also covers the response body, a body that is not a transaction returns `TX_FETCH_ERROR`, and a failed miner lookup no longer discards the transaction.
- Nostr profile fetch: an invalid relay URL no longer leaves `decode` pending forever. Invalid relay hints are skipped, and `error` is returned if every relay in `opts.nostr.relays` is invalid.
- Nostr profile fetch: returns `timeout` instead of `not-found` when time runs out before a profile is found, never takes longer than `timeout`, and no longer leaves connections open.
- `bcrt1` and `tb1` addresses with witness versions 2–16 have `network: 'testnet'` instead of `'unknown'`.

## [0.10.0] - 2026-12-04

### Changed

- Build uses `tsdown`, emitting a single `dist/index.js` and `dist/index.d.ts`. `bip-321` is bundled and moved to `devDependencies`; its runtime deps `bitcoinjs-lib` and `light-bolt12-decoder` are now direct dependencies.

### Fixed

- Package now loads in Node.js. `dist/index.js` failed with `ERR_UNSUPPORTED_DIR_IMPORT` because `tsc` emitted extensionless relative imports, and `bip-321` ships raw TypeScript that Node refuses to load from `node_modules`. Thanks [@trackoor](https://github.com/trackoor) ([#13](https://github.com/Psycarlo/bitcoin-decoder/issues/13)).
- Type declarations resolve under `moduleResolution: node16`/`nodenext`; they previously degraded to `any`.
- Nostr profile fetches with default relays no longer wait the full timeout. `wss://relay.nostr.band` is unreachable and was replaced in `DEFAULT_NOSTR_RELAYS` by `wss://purplepag.es` (`NOSTR_RELAYS.purplePages`), a relay that indexes profiles. `NOSTR_RELAYS.nostrBand` is deprecated.

## [0.9.0] - 2026-09-21

### Added

- Error code `LNADDRESS_UNREACHABLE`, distinguishing a well-known endpoint that could not be reached from an address that does not exist.

### Fixed

- Lightning address resolution no longer sends a `Content-Type` header on its bodyless GET; the CORS preflight it triggered was rejected by hosts serving only GET on `/.well-known/lnurlp/`.
- Multi-rail BIP-321 URIs no longer rejected when one rail fails to resolve; only resolvable rails are kept.

## [0.8.0] - 2026-08-16

### Added

- Bark VTXO decoding (encoding version 2) from hex, returned as `DecodedVtxo { kind: 'vtxo', data: VtxoData }`, including full exit-chain reconstruction. Offline, no network calls.
- `decodeVtxo(hex)` and `isVtxo(input)` exports. `decode()` only detects VTXOs when `opts.vtxo` is passed.
- `DecodeOptions` accepts new optional `vtxo` field (backwards compatible).
- Error codes `INVALID_VTXO` and `UNSUPPORTED_VTXO_VERSION`.
- Public exports: `DecodedVtxo`, `VtxoData`, `VtxoPolicy`, `VtxoTransition`, `VtxoGenesisItem`, `VtxoExitStep`, `VtxoTxOut`, `VtxoDecodeOptions`.
- `@noble/curves` runtime dependency.
- `DecodedNostr.encoded`: the lowercase NIP-19 bech32 encoding of the input. Thanks [@David-glitc](https://github.com/David-glitc).

### Changed

- Bech32-encoded destination values return lowercase in `destination.value`. Lightning addresses are lowercased. Legacy base58 addresses and extended keys preserve input casing. Transaction ids and tx hex fields use lowercase. Thanks [@David-glitc](https://github.com/David-glitc) ([#6](https://github.com/Psycarlo/bitcoin-decoder/issues/6)).
- `DecodedData` union now includes `DecodedVtxo`.
- Dependencies bumped: `@noble/hashes` to `^2.3.0`, `@scure/base` to `^2.3.0`, `bip-321` to `^0.0.11`, `nostr-tools` to `^2.24.2`.

## [0.7.0] - 2026-06-27

### Added

- Extended key decoding (BIP-32 / SLIP-132) for `xpub`/`xprv`, `ypub`/`yprv`, `zpub`/`zprv`, `Ypub`/`Yprv`, `Zpub`/`Zprv`, and their testnet variants (`tpub`, `upub`, `vpub`, `Upub`, `Vpub`), returned as `DecodedKey { kind: 'key', key: ExtendedKey }`. Offline base58check parsing, no network calls.
- PSBT decoding (BIP-174 v0 and BIP-370 v2) from base64 or hex, returned as `DecodedPsbt { kind: 'psbt', data: PsbtData }`. Surfaces inputs, outputs, totals, and fee (when every input exposes its UTXO). Offline, no network calls.
- `DecodeOptions` accepts new optional `psbt: { network }` field (default `mainnet`).
- Error codes `INVALID_EXTENDED_KEY` and `INVALID_PSBT`.
- Public exports: `DecodedKey`, `DecodedPsbt`, `ExtendedKey`, `ExtendedKeyType`, `ExtendedKeyScriptType`, `PsbtData`, `PsbtInput`, `PsbtOutput`, `PsbtDecodeOptions`.
- `test:coverage` script and `bip-32`, `slip-132`, `xpub`, `psbt`, `bip-174` package keywords.

### Changed

- **Breaking:** `Destination.destination` field renamed to `value`.
- **Breaking:** `wellKnown()` now returns `null` instead of `false` on failure.
- **Breaking:** removed the `Input` type alias; public types now use `string` directly.
- **Breaking:** removed the default export; import the named `decode` export instead (`import { decode } from 'bitcoin-decoder'`).

## [0.6.2] - 2026-06-23

### Fixed

- Multi-rail BIP-321 URIs no longer rejected when one rail is invalid; only valid rails are kept.
- Ark decode errors now report the real cause instead of always `Invalid bech32m checksum`.

## [0.6.1] - 2026-05-26

### Fixed

- BIP-321 URI-level metadata (`amount`, `label`, `message`) now propagates to every payment rail, not only on-chain.

## [0.6.0] - 2026-05-21

### Added

- Add support for bitcoin transaction decoding.

### Changed

- `DecodeOptions` accepts new optional `transaction` field (backwards compatible).
- `DecodedData` union now includes `DecodedTransaction`.
- CI publish workflow upgraded to Node 24 with npm Trusted Publishing and release attestation; tarball path prefixed with `./`.

## [0.5.0] - 2026-05-21

### Added

- Nostr NIP-19 decoding for `npub`, `nsec`, `note`, `nprofile`, `nevent`, `naddr` inputs, returned as `DecodedNostr { kind: 'nostr', entity }`.
- Optional kind-0 profile fetch over relays via `decode(input, { nostr: { fetchProfile: true } })`; results attached as `ProfileFetchResult` on `npub` and `nprofile` entities.
- `DecodeOptions` parameter on `decode()` with `nostr: { fetchProfile, relays, timeout, verify }`.
- Public exports: `NOSTR_RELAYS`, `DEFAULT_NOSTR_RELAYS`, `NostrRelayUrl`, `DecodedNostr`, `DecodedPayment`, `DecodeOptions`, `NostrDecodeOptions`, `NostrEntity`, `NostrProfile`, `ProfileFetchResult`.
- `INVALID_NIP19` error code.
- `nostr-tools ^2.23.5` runtime dependency.
- `engines.node >= 22` constraint.

### Changed

- `decode()` signature now accepts an optional second `DecodeOptions` argument (backwards compatible: defaults to `{}`).
