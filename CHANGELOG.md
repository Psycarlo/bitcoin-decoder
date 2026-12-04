# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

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
