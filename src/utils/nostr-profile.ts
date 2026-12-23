import { SimplePool } from 'nostr-tools/pool'
import type { Event } from 'nostr-tools/pure'
import { verifyEvent } from 'nostr-tools/pure'
import { normalizeURL } from 'nostr-tools/utils'
import { DEFAULT_NOSTR_RELAYS } from '../constants/nostr-relays'
import type { NostrProfile, ProfileFetchResult } from '../types'

const DEFAULT_TIMEOUT_MS = 5000
/** The longest delay that `setTimeout` accepts. It fires a longer one at once. */
const MAX_TIMEOUT_MS = 2 ** 31 - 1
const PROFILE_KIND = 0

type FetchProfileParams = {
  pubkey: string
  /** Relays chosen by the caller. */
  relays?: string[]
  /** Relays suggested by the entity itself, which anyone can write. */
  relayHints?: string[]
  timeout?: number
  verify?: boolean
}

function asString(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined
}

function asBoolean(value: unknown): boolean | undefined {
  return typeof value === 'boolean' ? value : undefined
}

function parseProfileContent(content: string): NostrProfile | undefined {
  let json: Record<string, unknown>
  try {
    const parsed = JSON.parse(content)
    if (
      parsed === null ||
      typeof parsed !== 'object' ||
      Array.isArray(parsed)
    ) {
      return undefined
    }
    json = parsed as Record<string, unknown>
  } catch {
    return undefined
  }

  return {
    name: asString(json.name),
    displayName: asString(json.display_name) ?? asString(json.displayName),
    about: asString(json.about),
    picture: asString(json.picture),
    banner: asString(json.banner),
    nip05: asString(json.nip05),
    lud06: asString(json.lud06),
    lud16: asString(json.lud16),
    website: asString(json.website),
    bot: asBoolean(json.bot)
  }
}

function pickNewest(events: Event[]): Event | undefined {
  let newest: Event | undefined
  for (const event of events) {
    if (!newest || event.created_at > newest.created_at) {
      newest = event
    }
  }
  return newest
}

function dedupe(values: string[]): string[] {
  return Array.from(new Set(values))
}

/** Given a URL that it cannot parse, `SimplePool` throws where the error cannot
 *  be caught, and its query never settles. */
function isRelayUrl(url: string): boolean {
  try {
    normalizeURL(url)
    return true
  } catch {
    return false
  }
}

/** `SimplePool` waits forever when it is given a limit of 0 or `NaN`. */
function normalizeTimeout(timeout: number): number {
  return timeout > 0 ? Math.min(timeout, MAX_TIMEOUT_MS) : DEFAULT_TIMEOUT_MS
}

async function fetchProfile({
  pubkey,
  relays = [],
  relayHints = [],
  timeout = DEFAULT_TIMEOUT_MS,
  verify = true
}: FetchProfileParams): Promise<ProfileFetchResult> {
  const requested = [...relays, ...relayHints.filter(isRelayUrl)]
  const relayList = dedupe(
    requested.length > 0 ? requested : DEFAULT_NOSTR_RELAYS
  ).filter(isRelayUrl)
  if (relayList.length === 0) {
    return { status: 'error', message: 'No valid relay URL' }
  }

  const maxWait = normalizeTimeout(timeout)
  const pool = new SimplePool()
  // The pool applies its limits to connecting and to querying separately, does
  // not report when one is reached, and leaves a socket that is still connecting
  // open. Closing the pool ends the query with the events received so far.
  pool.maxWaitForConnection = maxWait
  let timedOut = false
  const timer = setTimeout(() => {
    timedOut = true
    pool.close(relayList)
  }, maxWait)

  let events: Event[]
  try {
    events = await pool.querySync(
      relayList,
      { kinds: [PROFILE_KIND], authors: [pubkey], limit: 1 },
      { maxWait }
    )
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Unknown relay error'
    return { status: 'error', message }
  } finally {
    clearTimeout(timer)
    pool.close(relayList)
  }

  if (events.length === 0) {
    return { status: timedOut ? 'timeout' : 'not-found' }
  }

  const newest = pickNewest(events)
  if (!newest) {
    return { status: 'not-found' }
  }

  if (verify && !verifyEvent(newest)) {
    return { status: 'error', message: 'Invalid event signature' }
  }

  const profile = parseProfileContent(newest.content)
  if (!profile) {
    return { status: 'error', message: 'Invalid profile JSON' }
  }

  return { status: 'ok', data: profile }
}

export { fetchProfile }
