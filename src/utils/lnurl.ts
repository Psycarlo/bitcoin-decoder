import { bech32 } from '@scure/base'
import type { ParsedDestination } from '../types'
import { DecodeError } from '../types'
import { isHostName, isIpv4Address } from './host'
import { normalizeDestinationValue } from './normalize'

const LNURL_PREFIX = 'lnurl'
const FETCH_TIMEOUT_MS = 5000
const MAX_PORT = 65_535
/** Captures the host and the port. Nothing may come before the host: in
 *  `https://good.com@evil.com`, `good.com` is only URL userinfo. Not `new URL()`,
 *  which reads a host out of `https:///evil.com` and similar, and which React
 *  Native only implements in part. */
const HTTPS_URL = /^https:\/\/([a-z0-9._-]+)(?::(\d{1,5}))?(?:[/?#]|$)/i

function hasPlainHost(url: string): boolean {
  const [, rawHost = '', port] = HTTPS_URL.exec(url) ?? []
  const hostname = rawHost.toLowerCase()
  const isValidPort = port === undefined || Number(port) <= MAX_PORT

  return isValidPort && (isHostName(hostname) || isIpv4Address(hostname))
}

async function lnurl(input: string): Promise<ParsedDestination> {
  const normalized = normalizeDestinationValue(input)
  let words: number[]

  try {
    const decoded = bech32.decode(normalized as `${string}1${string}`, 2000)

    if (decoded.prefix !== LNURL_PREFIX) {
      throw new DecodeError(
        `Invalid HRP: expected "${LNURL_PREFIX}", got "${decoded.prefix}"`,
        'INVALID_LNURL'
      )
    }

    words = decoded.words
  } catch (error) {
    if (error instanceof DecodeError) {
      throw error
    }
    throw new DecodeError('Invalid LNURL encoding', 'INVALID_LNURL')
  }

  const bytes = bech32.fromWords(words)
  const url = new TextDecoder().decode(new Uint8Array(bytes))

  if (!hasPlainHost(url)) {
    throw new DecodeError('LNURL does not contain a valid URL', 'INVALID_LNURL')
  }

  try {
    const response = await fetch(url, {
      method: 'GET',
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS)
    })
    const json = (await response.json()) as Record<string, unknown>

    if (!json.callback) {
      throw new DecodeError(
        'LNURL endpoint returned invalid response',
        'INVALID_LNURL'
      )
    }
  } catch (error) {
    if (error instanceof DecodeError) {
      throw error
    }
    throw new DecodeError(`LNURL endpoint unreachable: ${url}`, 'INVALID_LNURL')
  }

  return {
    destination: {
      value: normalized,
      protocol: 'lightning',
      type: 'lnurl'
    }
  }
}

export { lnurl, LNURL_PREFIX }
