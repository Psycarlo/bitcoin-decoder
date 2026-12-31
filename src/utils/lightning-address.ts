import type { ParsedDestination, ParsedLNAddress, WellKnown } from '../types'
import { DecodeError } from '../types'
import { isDomainName } from './host'

const BASE_URL = 'https://'
const FETCH_TIMEOUT_MS = 5000
/** The characters that LUD-16 allows, and `+` for tags. A name of only `.` or
 *  `..` would change the path of the request. */
const USERNAME = /^(?!\.{1,2}$)[a-z0-9._+-]+$/

// Strict on purpose: both parts end up in a URL, where a port, a path or a
// second `@` would send the request to somewhere other than the address shown.
function parse(input: string): ParsedLNAddress {
  const lowerInput = input.toLowerCase()
  const atIndex = lowerInput.indexOf('@')
  const username = lowerInput.slice(0, atIndex)
  const domain = lowerInput.slice(atIndex + 1)

  if (atIndex < 1 || !USERNAME.test(username) || !isDomainName(domain)) {
    throw new DecodeError(
      'Invalid lightning address format',
      'INVALID_LNADDRESS'
    )
  }

  return { username, domain }
}

function endpoint(parsed: ParsedLNAddress): string {
  return `${BASE_URL}${parsed.domain}/.well-known/lnurlp/${parsed.username}`
}

// No request headers: a `Content-Type` on a bodyless GET makes the request
// non-simple, and the CORS preflight it triggers is rejected by hosts that
// only implement GET on the well-known path.
async function fetchBody(url: string): Promise<string> {
  try {
    const response = await fetch(url, {
      method: 'GET',
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS)
    })
    return await response.text()
  } catch (error) {
    if (error instanceof Error && error.name === 'TimeoutError') {
      throw new DecodeError(
        `Lightning address request timed out after ${FETCH_TIMEOUT_MS}ms`,
        'LNADDRESS_UNREACHABLE'
      )
    }
    const message =
      error instanceof Error ? error.message : 'Unknown network error'
    throw new DecodeError(
      `Lightning address fetch failed: ${message}`,
      'LNADDRESS_UNREACHABLE'
    )
  }
}

async function fetchWellKnown(url: string): Promise<WellKnown | null> {
  const body = await fetchBody(url)

  let json: Record<string, unknown> | null
  try {
    json = JSON.parse(body)
  } catch {
    return null
  }

  const { callback, minSendable, maxSendable, commentAllowed, metadata } =
    json ?? {}

  if (!(callback && minSendable && maxSendable)) {
    return null
  }

  return {
    callback,
    minSendable,
    maxSendable,
    commentAllowed,
    metadata
  } as WellKnown
}

async function lightningAddress(input: string): Promise<ParsedDestination> {
  const parsed = parse(input)
  const value = `${parsed.username}@${parsed.domain}`
  const result = await fetchWellKnown(endpoint(parsed))

  if (!result) {
    throw new DecodeError(
      `Lightning address not found: ${input}`,
      'INVALID_LNADDRESS'
    )
  }

  return {
    destination: {
      value,
      protocol: 'lightning',
      type: 'lnaddress'
    }
  }
}

// Resolves to `null` for anything that is not a usable payRequest, including
// an unreachable host. Use `lightningAddress` to tell those cases apart.
async function wellKnown(
  lnaddress: string,
  needsParse = true
): Promise<WellKnown | null> {
  let url = lnaddress

  if (needsParse) {
    try {
      url = endpoint(parse(lnaddress))
    } catch {
      return null
    }
  }

  try {
    return await fetchWellKnown(url)
  } catch {
    return null
  }
}

export { lightningAddress, parse, wellKnown }
