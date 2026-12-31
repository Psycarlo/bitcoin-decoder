import type { DecodedData, DecodeOptions, NostrEntity } from './types'
import { DecodeError } from './types'
import { ARK_PREFIXES, ark } from './utils/ark'
import { bip321 } from './utils/bip-321'
import { BITCOIN_ADDRESS_PREFIXES, bitcoin } from './utils/bitcoin'
import { bolt11 } from './utils/bolt11'
import { bolt12 } from './utils/bolt12'
import { extendedKey, isExtendedKey } from './utils/extended-key'
import { lightningAddress } from './utils/lightning-address'
import { LNURL_PREFIX, lnurl } from './utils/lnurl'
import { getNetwork } from './utils/network'
import { normalizeHex } from './utils/normalize'
import { NOSTR_PREFIXES, nostr } from './utils/nostr'
import { fetchProfile } from './utils/nostr-profile'
import { isPsbt, psbt } from './utils/psbt'
import { fetchTransactionData, isTxId } from './utils/transaction'
import { isVtxo, vtxo } from './utils/vtxo'

const BIP321_PREFIX = 'bitcoin:'
const LIGHTNING_PREFIX = 'lightning:'
const BOLT11_PREFIXES = ['lnbcrt', 'lntbs', 'lnbc', 'lntb']
const BOLT12_PREFIXES = ['lnbcrto1', 'lnto1', 'lno1']

type SuccessData = Extract<DecodedData, { valid: true; kind: 'payment' }>
type SuccessPayload = Omit<SuccessData, 'valid' | 'kind'>

function decodeBolt11(input: string, invoice: string): SuccessPayload {
  const parsedDestination = bolt11(invoice)
  const destination = parsedDestination.destination

  return {
    input,
    destination,
    destinations: [destination],
    network: getNetwork(invoice) || 'unknown',
    metadata: parsedDestination.metadata
  }
}

function decodeBolt12(input: string, offer: string): SuccessPayload {
  const parsedDestination = bolt12(offer)
  const destination = parsedDestination.destination

  return {
    input,
    destination,
    destinations: [destination],
    network: getNetwork(offer) || 'unknown',
    metadata: parsedDestination.metadata
  }
}

async function decodeLightningAddress(
  input: string,
  opts: DecodeOptions
): Promise<SuccessPayload> {
  const parsedDestination = await lightningAddress(input, opts.lightning)
  const destination = parsedDestination.destination

  return {
    input,
    destination,
    destinations: [destination],
    network: 'unknown'
  }
}

async function decodeLnurl(
  input: string,
  opts: DecodeOptions
): Promise<SuccessPayload> {
  const parsedDestination = await lnurl(input, opts.lightning)
  const destination = parsedDestination.destination

  return {
    input,
    destination,
    destinations: [destination],
    network: 'unknown'
  }
}

function decodeArk(input: string): SuccessPayload {
  const parsedDestination = ark(input)
  const destination = parsedDestination.destination

  return {
    input,
    destination,
    destinations: [destination],
    network: getNetwork(input) || 'unknown'
  }
}

async function decodeBip321(
  input: string,
  opts: DecodeOptions
): Promise<SuccessPayload> {
  const parsedDestinations = await bip321(input, opts.lightning)

  const first = parsedDestinations[0]
  if (!first) {
    throw new DecodeError(
      `No supported payment methods in BIP-321 URI: ${input}`,
      'NO_PAYMENT_METHODS'
    )
  }

  const destination = first.destination
  const destinations = parsedDestinations.map((pd) => pd.destination)
  // The first rail may be one that states no network, like a Lightning address.
  const network = destinations
    .map(({ value }) => getNetwork(value))
    .find((candidate) => candidate !== undefined)

  return {
    input,
    destination,
    destinations,
    network: network ?? 'unknown',
    metadata: first.metadata
  }
}

function decodeBitcoin(input: string): SuccessPayload {
  const parsedDestination = bitcoin(input)
  const destination = parsedDestination.destination

  return {
    input,
    destination,
    destinations: [destination],
    network: getNetwork(input) || 'unknown'
  }
}

async function decodeInput(
  input: string,
  opts: DecodeOptions
): Promise<SuccessPayload> {
  const lowerInput = input.toLowerCase()

  if (lowerInput.startsWith(BIP321_PREFIX)) {
    return decodeBip321(input, opts)
  }

  if (lowerInput.startsWith(LIGHTNING_PREFIX)) {
    return decodeBolt11(input, input.slice(LIGHTNING_PREFIX.length))
  }

  if (input.includes('@')) {
    return await decodeLightningAddress(input, opts)
  }

  // Before BOLT11, whose `lnbcrt` prefix also matches `lnbcrto1` offers.
  if (BOLT12_PREFIXES.some((prefix) => lowerInput.startsWith(prefix))) {
    return decodeBolt12(input, input)
  }

  if (BOLT11_PREFIXES.some((prefix) => lowerInput.startsWith(prefix))) {
    return decodeBolt11(input, input)
  }

  if (lowerInput.startsWith(LNURL_PREFIX)) {
    return await decodeLnurl(input, opts)
  }

  if (ARK_PREFIXES.some((prefix) => lowerInput.startsWith(prefix))) {
    return decodeArk(input)
  }

  if (
    BITCOIN_ADDRESS_PREFIXES.some((prefix) => lowerInput.startsWith(prefix))
  ) {
    return decodeBitcoin(input)
  }

  throw new DecodeError(`Unknown input format: ${input}`, 'UNKNOWN_FORMAT')
}

function getErrorCode(error: unknown): DecodedData & { valid: false } {
  if (error instanceof DecodeError) {
    return {
      valid: false,
      input: '',
      errorMessage: error.message,
      errorCode: error.code
    }
  }
  const message = error instanceof Error ? error.message : String(error)
  return {
    valid: false,
    input: '',
    errorMessage: message,
    errorCode: 'UNKNOWN_FORMAT'
  }
}

function isNostrInput(lowerInput: string): boolean {
  return NOSTR_PREFIXES.some((prefix) => lowerInput.startsWith(`${prefix}1`))
}

async function enrichWithProfile(
  entity: NostrEntity,
  opts: DecodeOptions
): Promise<NostrEntity> {
  const nostrOpts = opts.nostr
  if (!nostrOpts?.fetchProfile) {
    return entity
  }

  if (entity.type === 'npub') {
    const profile = await fetchProfile({
      pubkey: entity.data.hex,
      relays: nostrOpts.relays,
      timeout: nostrOpts.timeout,
      verify: nostrOpts.verify
    })
    return { type: 'npub', data: { ...entity.data, profile } }
  }

  if (entity.type === 'nprofile') {
    const profile = await fetchProfile({
      pubkey: entity.data.pubkey,
      relays: nostrOpts.relays,
      relayHints: entity.data.relays,
      timeout: nostrOpts.timeout,
      verify: nostrOpts.verify
    })
    return { type: 'nprofile', data: { ...entity.data, profile } }
  }

  return entity
}

/**
 * Decode any bitcoin-related string: on-chain addresses, Lightning invoices,
 * offers, LNURL, Lightning addresses, Ark addresses, BIP-321 URIs, Nostr
 * NIP-19 entities, extended keys, PSBTs, and transaction ids.
 *
 * The format is auto-detected from the input. This function never throws —
 * failures are returned as `{ valid: false, errorCode, errorMessage }`.
 *
 * Everything decodes offline by default. Three lookups are opt-in: payment
 * details of a Lightning address or LNURL (`opts.lightning.resolve`), Nostr
 * profile fetch (`opts.nostr.fetchProfile`) and transaction lookup
 * (`opts.transaction.fetch`). Without `opts.lightning.resolve`, `valid` only
 * means well formed: a Lightning address may not exist, and an LNURL may be for
 * a login or a withdrawal.
 *
 * @param input - The raw string to decode.
 * @param opts - Optional Lightning / Nostr / transaction / PSBT decode options.
 * @returns A discriminated union. Narrow on `valid` first, then `kind`.
 *
 * @example
 * ```ts
 * import { decode } from 'bitcoin-decoder'
 *
 * const result = await decode('bc1q...')
 * if (!result.valid) {
 *   console.error(result.errorCode, result.errorMessage)
 * } else if (result.kind === 'payment') {
 *   console.log(result.destination.value, result.network)
 * }
 * ```
 *
 * @example
 * ```ts
 * // Opt in to a network lookup
 * const tx = await decode(txid, { transaction: { fetch: true } })
 * ```
 */
async function decode(
  input: string,
  opts: DecodeOptions = {}
): Promise<DecodedData> {
  try {
    // Only payment inputs contain `@`. The name of a Lightning address can look
    // like a Nostr entity or an extended key, as in `npub1…@npub.cash`.
    if (input.includes('@')) {
      return {
        valid: true,
        kind: 'payment',
        ...(await decodeInput(input, opts))
      }
    }
    const lowerInput = input.toLowerCase()
    if (isNostrInput(lowerInput)) {
      const entity = await enrichWithProfile(nostr(input), opts)
      return {
        valid: true,
        kind: 'nostr',
        input,
        encoded: lowerInput,
        entity
      }
    }
    if (isExtendedKey(input)) {
      return { valid: true, kind: 'key', input, key: extendedKey(input) }
    }
    if (isPsbt(input)) {
      return { valid: true, kind: 'psbt', input, data: psbt(input, opts.psbt) }
    }
    // VTXOs are bare hex with no prefix or magic bytes, so they are only
    // sniffed when the caller opts in. `decodeVtxo` is always available.
    if (opts.vtxo && isVtxo(input)) {
      return { valid: true, kind: 'vtxo', input, data: vtxo(input) }
    }
    if (isTxId(input)) {
      const txid = normalizeHex(input)
      if (!opts.transaction?.fetch) {
        return { valid: true, kind: 'transaction', input, txid }
      }
      const data = await fetchTransactionData(txid, opts.transaction)
      return { valid: true, kind: 'transaction', input, txid, data }
    }
    return {
      valid: true,
      kind: 'payment',
      ...(await decodeInput(input, opts))
    }
  } catch (error) {
    return { ...getErrorCode(error), input }
  }
}

export { decode }
export { MEMPOOL_ENDPOINTS } from './constants/mempool-endpoints'
export type { NostrRelayUrl } from './constants/nostr-relays'
export { DEFAULT_NOSTR_RELAYS, NOSTR_RELAYS } from './constants/nostr-relays'
export type {
  DecodedData,
  DecodedKey,
  DecodedNostr,
  DecodedPayment,
  DecodedPsbt,
  DecodedTransaction,
  DecodedVtxo,
  DecodeOptions,
  Destination,
  ExtendedKey,
  ExtendedKeyScriptType,
  ExtendedKeyType,
  LightningDecodeOptions,
  Metadata,
  Network,
  NostrDecodeOptions,
  NostrEntity,
  NostrProfile,
  ParsedLNAddress,
  ProfileFetchResult,
  PsbtData,
  PsbtDecodeOptions,
  PsbtInput,
  PsbtOutput,
  ScriptPubKeyType,
  TransactionData,
  TransactionDecodeOptions,
  TransactionNetwork,
  TxInput,
  TxMiner,
  TxOutput,
  TxPrevout,
  TxStatus,
  VtxoData,
  VtxoDecodeOptions,
  VtxoExitStep,
  VtxoGenesisItem,
  VtxoPolicy,
  VtxoTransition,
  VtxoTxOut,
  WellKnown
} from './types'
export { wellKnown } from './utils/lightning-address'
export { isVtxo, vtxo as decodeVtxo } from './utils/vtxo'
