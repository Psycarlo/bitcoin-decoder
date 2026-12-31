import {
  type BIP321ParseResult,
  type PaymentMethod,
  parseBIP321
} from 'bip-321'
import type {
  LightningDecodeOptions,
  Metadata,
  ParsedDestination
} from '../types'
import { ark } from './ark'
import { bitcoin } from './bitcoin'
import { bolt11 } from './bolt11'
import { bolt12 } from './bolt12'
import { lightningAddress } from './lightning-address'

const SATS_PER_BTC = 100_000_000

type SupportedPaymentType = 'onchain' | 'lightning' | 'offer' | 'ark'

/** Priority order: Lightning (0) > Ark (1) > On-chain (2) */
const PROTOCOL_PRIORITY: Record<SupportedPaymentType, number> = {
  lightning: 0,
  offer: 0,
  ark: 1,
  onchain: 2
}

const SUPPORTED_TYPES = new Set<string>(Object.keys(PROTOCOL_PRIORITY))

function isSupportedType(type: string): type is SupportedPaymentType {
  return SUPPORTED_TYPES.has(type)
}

function getMetadata(result: BIP321ParseResult): Metadata | undefined {
  const amount = result.amount
    ? Math.round(result.amount * SATS_PER_BTC)
    : undefined
  const description = result.message ?? result.label

  if (amount === undefined && description === undefined) {
    return undefined
  }

  return { amount, description }
}

/** Merge URI-level metadata with rail-embedded metadata.
 *  Embedded values (BOLT11/BOLT12) are authoritative when defined and override
 *  the URI hint. Undefined embedded fields fall back to URI values. */
function mergeMetadata(
  uri?: Metadata,
  embedded?: Metadata
): Metadata | undefined {
  const amount = embedded?.amount ?? uri?.amount
  const description = embedded?.description ?? uri?.description

  if (amount === undefined && description === undefined) {
    return undefined
  }

  return { amount, description }
}

async function mapPaymentMethod(
  paymentMethod: PaymentMethod & { type: SupportedPaymentType },
  lightningOpts?: LightningDecodeOptions,
  metadata?: Metadata
): Promise<ParsedDestination> {
  if (paymentMethod.type === 'lightning') {
    if (paymentMethod.value.includes('@')) {
      const parsed = await lightningAddress(paymentMethod.value, lightningOpts)
      return { ...parsed, metadata: mergeMetadata(metadata, parsed.metadata) }
    }
    const parsed = bolt11(paymentMethod.value)
    return { ...parsed, metadata: mergeMetadata(metadata, parsed.metadata) }
  }

  if (paymentMethod.type === 'offer') {
    const parsed = bolt12(paymentMethod.value)
    return { ...parsed, metadata: mergeMetadata(metadata, parsed.metadata) }
  }

  if (paymentMethod.type === 'ark') {
    const parsed = ark(paymentMethod.value)
    return { ...parsed, metadata }
  }

  const parsed = bitcoin(paymentMethod.value)
  return { ...parsed, metadata }
}

type ParseOutcome = {
  destinations: ParsedDestination[]
  failures: string[]
}

function reasonToMessage(reason: unknown): string {
  return reason instanceof Error ? reason.message : String(reason)
}

async function parse(
  result: BIP321ParseResult,
  lightningOpts?: LightningDecodeOptions
): Promise<ParseOutcome> {
  const metadata = getMetadata(result)

  const settled = await Promise.allSettled(
    result.paymentMethods
      .filter(
        (method): method is PaymentMethod & { type: SupportedPaymentType } =>
          (method.valid ||
            method.type === 'offer' ||
            (method.type === 'lightning' && method.value.includes('@'))) &&
          isSupportedType(method.type)
      )
      .sort((a, b) => PROTOCOL_PRIORITY[a.type] - PROTOCOL_PRIORITY[b.type])
      .map((method) => mapPaymentMethod(method, lightningOpts, metadata))
  )

  const destinations: ParsedDestination[] = []
  const failures: string[] = []

  for (const outcome of settled) {
    if (outcome.status === 'fulfilled') {
      destinations.push(outcome.value)
    } else {
      failures.push(reasonToMessage(outcome.reason))
    }
  }

  return { destinations, failures }
}

/** A `#` ends the query of a URI. `bip-321` reads past it, and would return
 *  payment methods that other wallets do not see. */
function withoutFragment(uri: string): string {
  const start = uri.indexOf('#')
  return start === -1 ? uri : uri.slice(0, start)
}

async function bip321(
  input: string,
  lightningOpts?: LightningDecodeOptions
): Promise<ParsedDestination[]> {
  const result = parseBIP321(withoutFragment(input))

  // A rail that fails to resolve must not take the URI down with it: a
  // multi-rail URI stays payable over whichever rail survived. Only fail when
  // none does.
  const { destinations, failures } = await parse(result, lightningOpts)

  if (destinations.length === 0) {
    const errors = [...result.errors, ...failures]
    throw new Error(`Invalid BIP-321 URI: ${errors.join(', ')}`)
  }

  return destinations
}

export { bip321 }
