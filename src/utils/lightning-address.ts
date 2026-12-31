import type {
  LightningDecodeOptions,
  ParsedDestination,
  ParsedLNAddress,
  WellKnown
} from '../types'
import { DecodeError } from '../types'
import { isDomainName } from './host'
import { fetchPayRequest, fetchPublicPayRequest } from './pay-request'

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

/** LUD-16: `http` for onion domains, `https` for any other. */
function endpoint({ username, domain }: ParsedLNAddress): string {
  const scheme = domain.endsWith('.onion') ? 'http' : 'https'
  return `${scheme}://${domain}/.well-known/lnurlp/${username}`
}

async function resolve(
  parsed: ParsedLNAddress,
  timeout?: number
): Promise<WellKnown> {
  const result = await fetchPublicPayRequest(
    parsed.domain,
    endpoint(parsed),
    timeout
  )

  if (result.status === 'unreachable') {
    throw new DecodeError(
      `Lightning address fetch failed: ${result.message}`,
      'LNADDRESS_UNREACHABLE'
    )
  }
  if (result.status === 'invalid') {
    throw new DecodeError(
      `Lightning address not found: ${parsed.username}@${parsed.domain}`,
      'INVALID_LNADDRESS'
    )
  }
  return result.data
}

async function lightningAddress(
  input: string,
  opts: LightningDecodeOptions = {}
): Promise<ParsedDestination> {
  const parsed = parse(input)
  const payRequest = opts.resolve
    ? await resolve(parsed, opts.timeout)
    : undefined

  return {
    destination: {
      value: `${parsed.username}@${parsed.domain}`,
      protocol: 'lightning',
      type: 'lnaddress',
      host: parsed.domain,
      url: endpoint(parsed),
      ...(payRequest && { payRequest })
    }
  }
}

/**
 * Request the LUD-06 payment details of a Lightning address. Always contacts
 * the host, which then sees the user's IP, also when it is a local name such as
 * `*.local`.
 *
 * Resolves to `null` for anything that is not a usable pay request, including an
 * unreachable host. Use `decode` with `lightning.resolve` to tell those apart.
 *
 * @param lnaddress - A Lightning address, or a URL when `needsParse` is false.
 */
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

  const result = await fetchPayRequest(url)
  return result.status === 'ok' ? result.data : null
}

export { lightningAddress, parse, wellKnown }
