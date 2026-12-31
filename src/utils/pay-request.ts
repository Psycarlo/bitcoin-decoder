import type { WellKnown } from '../types'
import { isPublicDomainName } from './host'
import { normalizeTimeout } from './timeout'

const PAY_REQUEST_TAG = 'payRequest'

type PayRequestResult =
  | { status: 'ok'; data: WellKnown }
  | { status: 'invalid' }
  | { status: 'unreachable'; message: string }

function parsePayRequest(body: string): WellKnown | null {
  let json: Record<string, unknown> | null
  try {
    json = JSON.parse(body)
  } catch {
    return null
  }

  const { tag, callback, minSendable, maxSendable, commentAllowed, metadata } =
    json ?? {}

  if (!(tag === PAY_REQUEST_TAG && callback && minSendable && maxSendable)) {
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

function describeFailure(error: unknown, timeout: number): string {
  if (error instanceof Error && error.name === 'TimeoutError') {
    return `timed out after ${timeout}ms`
  }
  return error instanceof Error ? error.message : 'Unknown network error'
}

// No request headers: a `Content-Type` on a bodyless GET makes the request
// non-simple, and the CORS preflight it triggers is rejected by hosts that
// only implement GET on the well-known path.
async function fetchPayRequest(
  url: string,
  timeout?: number
): Promise<PayRequestResult> {
  const limit = normalizeTimeout(timeout)

  let body: string
  try {
    const response = await fetch(url, {
      method: 'GET',
      signal: AbortSignal.timeout(limit)
    })
    body = await response.text()
  } catch (error) {
    return { status: 'unreachable', message: describeFailure(error, limit) }
  }

  const data = parsePayRequest(body)
  return data ? { status: 'ok', data } : { status: 'invalid' }
}

/** For a URL that comes from decoded text, which anyone can write. Refuses IP
 *  addresses and local names, so that the text cannot name a device in the
 *  user's own network. A redirect or a DNS record can still lead to one. */
async function fetchPublicPayRequest(
  hostname: string,
  url: string,
  timeout?: number
): Promise<PayRequestResult> {
  if (!isPublicDomainName(hostname)) {
    return {
      status: 'unreachable',
      message: `${hostname} is not a public domain name`
    }
  }
  return await fetchPayRequest(url, timeout)
}

export { fetchPayRequest, fetchPublicPayRequest }
