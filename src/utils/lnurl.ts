import { bech32 } from '@scure/base'
import type {
  LightningDecodeOptions,
  ParsedDestination,
  WellKnown
} from '../types'
import { DecodeError } from '../types'
import { isHostName, isIpv4Address } from './host'
import { normalizeDestinationValue } from './normalize'
import { fetchPublicPayRequest } from './pay-request'

const LNURL_PREFIX = 'lnurl'
const MAX_PORT = 65_535
/** Captures the host and the port. Nothing may come before the host: in
 *  `https://good.com@evil.com`, `good.com` is only URL userinfo. Not `new URL()`,
 *  which reads a host out of `https:///evil.com` and similar, and which React
 *  Native only implements in part. */
const HTTPS_URL = /^https:\/\/([a-z0-9._-]+)(?::(\d{1,5}))?(?:[/?#]|$)/i

type ParsedLnurl = {
  value: string
  url: string
  /** Without the port. */
  hostname: string
  host: string
}

function decodeUrl(value: string): string {
  try {
    const { prefix, words } = bech32.decode(
      value as `${string}1${string}`,
      2000
    )

    if (prefix !== LNURL_PREFIX) {
      throw new DecodeError(
        `Invalid HRP: expected "${LNURL_PREFIX}", got "${prefix}"`,
        'INVALID_LNURL'
      )
    }

    return new TextDecoder().decode(new Uint8Array(bech32.fromWords(words)))
  } catch (error) {
    if (error instanceof DecodeError) {
      throw error
    }
    throw new DecodeError('Invalid LNURL encoding', 'INVALID_LNURL')
  }
}

function parse(input: string): ParsedLnurl {
  const value = normalizeDestinationValue(input)
  const url = decodeUrl(value)
  const [, rawHost = '', port] = HTTPS_URL.exec(url) ?? []
  const hostname = rawHost.toLowerCase()

  const isValidHost = isHostName(hostname) || isIpv4Address(hostname)
  const isValidPort = port === undefined || Number(port) <= MAX_PORT
  if (!(isValidHost && isValidPort)) {
    throw new DecodeError('LNURL does not contain a valid URL', 'INVALID_LNURL')
  }

  const host = port === undefined ? hostname : `${hostname}:${port}`
  return { value, url, hostname, host }
}

async function resolve(
  { hostname, url }: ParsedLnurl,
  timeout?: number
): Promise<WellKnown> {
  const result = await fetchPublicPayRequest(hostname, url, timeout)

  if (result.status === 'unreachable') {
    throw new DecodeError(
      `LNURL endpoint unreachable: ${result.message}`,
      'LNURL_UNREACHABLE'
    )
  }
  if (result.status === 'invalid') {
    throw new DecodeError(
      'LNURL endpoint did not return a pay request',
      'INVALID_LNURL'
    )
  }
  return result.data
}

async function lnurl(
  input: string,
  opts: LightningDecodeOptions = {}
): Promise<ParsedDestination> {
  const parsed = parse(input)
  const payRequest = opts.resolve
    ? await resolve(parsed, opts.timeout)
    : undefined

  return {
    destination: {
      value: parsed.value,
      protocol: 'lightning',
      type: 'lnurl',
      host: parsed.host,
      url: parsed.url,
      ...(payRequest && { payRequest })
    }
  }
}

export { LNURL_PREFIX, lnurl }
