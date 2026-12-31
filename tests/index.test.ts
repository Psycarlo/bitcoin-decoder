// @ts-nocheck
import { afterEach, beforeEach, describe, expect, it, spyOn } from 'bun:test'
import { bech32 } from '@scure/base'
import { serve } from 'bun'
import { nprofileEncode } from 'nostr-tools/nip19'
import { SimplePool } from 'nostr-tools/pool'
import { decode, wellKnown } from '../src'
import { DEFAULT_NOSTR_RELAYS } from '../src/constants/nostr-relays'
import { ArkAddresses } from './fixtures/ark'
import { bip321URIs } from './fixtures/bip-321'
import { bitcoinAddresses } from './fixtures/bitcoin'
import { bolt11Invoices } from './fixtures/bolt11'
import { bolt12Offers } from './fixtures/bolt12'
import { extendedKeys } from './fixtures/extended-key'
import { lightningAddresses } from './fixtures/lightning-address'
import { lnurls } from './fixtures/lnurl'
import { nostrEntities } from './fixtures/nostr'
import { nostrProfileFixtures } from './fixtures/nostr-profile'
import { psbts } from './fixtures/psbt'

const RESOLVE = { lightning: { resolve: true } }

const PAY_REQUEST = {
  tag: 'payRequest',
  callback: 'https://example.com/api/lnurlp/user/',
  minSendable: 1000,
  maxSendable: 100_000_000
}

function encodeLnurl(url: string): string {
  const words = bech32.toWords(new TextEncoder().encode(url))
  return bech32.encode('lnurl', words, 2000)
}

function collectStrings(value: unknown): string[] {
  if (typeof value === 'string') {
    return [value]
  }
  return value && typeof value === 'object'
    ? Object.values(value).flatMap(collectStrings)
    : []
}

describe('Bitcoin Decode', () => {
  it('sends no request for any input by default', async () => {
    const fetchSpy = spyOn(globalThis, 'fetch').mockRejectedValue(
      new Error('decode sent a request')
    )
    const relaySpy = spyOn(SimplePool.prototype, 'querySync')
    const inputs = collectStrings([
      ArkAddresses,
      bip321URIs,
      bitcoinAddresses,
      bolt11Invoices,
      bolt12Offers,
      extendedKeys,
      lightningAddresses,
      lnurls,
      nostrEntities,
      psbts,
      'a16f3ce4dd5deb92d98ef5cf8afeaf0775ebca408f708b2146c4fb42b41e14be'
    ])

    for (const input of inputs) {
      await decode(input)
    }
    const requests = fetchSpy.mock.calls.length + relaySpy.mock.calls.length
    fetchSpy.mockRestore()
    relaySpy.mockRestore()

    expect(inputs.length).toBeGreaterThan(50)
    expect(requests).toBe(0)
  })

  describe('Bolt11', () => {
    it('should decode a testnet bolt11 invoice', async () => {
      const input = bolt11Invoices.testnet.valid
      const result = await decode(input)

      expect(result.valid).toBe(true)
      if (!result.valid) {
        return
      }
      expect(result.input).toBe(input)
      expect(result.destination.value).toBe(input)
      expect(result.destination.type).toBe('bolt11')
      expect(result.destination.protocol).toBe('lightning')
      expect(result.network).toBe('testnet')
      expect(result.metadata?.amount).toBe(
        bolt11Invoices.testnet.metadata.amount
      )
      expect(result.metadata?.description).toBe(
        bolt11Invoices.testnet.metadata.description
      )
    })

    it('should decode a mainnet bolt11 invoice', async () => {
      const input = bolt11Invoices.mainnet.valid
      const result = await decode(input)

      expect(result.valid).toBe(true)
      if (!result.valid) {
        return
      }
      expect(result.input).toBe(input)
      expect(result.destination.value).toBe(input)
      expect(result.destination.type).toBe('bolt11')
      expect(result.destination.protocol).toBe('lightning')
      expect(result.network).toBe('mainnet')
      expect(result.metadata?.amount).toBe(
        bolt11Invoices.mainnet.metadata.amount
      )
      expect(result.metadata?.description).toBe(
        bolt11Invoices.mainnet.metadata.description
      )
    })
  })

  describe('Bolt12', () => {
    it('should decode a regtest bolt12 offer', async () => {
      const input = bolt12Offers.mainnet.valid.replace('lno1', 'lnbcrto1')
      const result = await decode(input)

      expect(result).toMatchObject({
        valid: true,
        network: 'testnet',
        destination: { type: 'bolt12', value: input }
      })
    })

    it('should decode a mainnet bolt12 offer', async () => {
      const input = bolt12Offers.mainnet.valid
      const result = await decode(input)

      expect(result.valid).toBe(true)
      if (!result.valid) {
        return
      }
      expect(result.input).toBe(input)
      expect(result.destination.value).toBe(input)
      expect(result.destination.type).toBe('bolt12')
      expect(result.destination.protocol).toBe('lightning')
      expect(result.network).toBe('mainnet')
      expect(result.metadata?.description).toBe(
        bolt12Offers.mainnet.metadata.description
      )
    })

    for (const { name, offer } of bolt12Offers.malformed) {
      it(`should reject a malformed offer: ${name}`, async () => {
        const result = await decode(offer)

        expect(result.valid).toBe(false)
        if (result.valid) {
          return
        }
        expect(result.errorCode).toBe('INVALID_BOLT12')
      })
    }
  })

  describe('Lightning addresses', () => {
    describe('decode', () => {
      it('should decode a valid lightning address (medusa)', async () => {
        const input = lightningAddresses.valid.medusa
        const result = await decode(input)

        expect(result.valid).toBe(true)
        if (!result.valid) {
          return
        }
        expect(result.input).toBe(input)
        expect(result.destination.value).toBe(input)
        expect(result.destination.type).toBe('lnaddress')
        expect(result.destination.protocol).toBe('lightning')
        expect(result.destination.host).toBe('medusa.bz')
        expect(result.destination.url).toBe(
          'https://medusa.bz/.well-known/lnurlp/psycarlo'
        )
        expect(result.destination).not.toHaveProperty('payRequest')
      })

      it('should decode a valid lightning address (wos)', async () => {
        const input = lightningAddresses.valid.wos
        const result = await decode(input)

        expect(result.valid).toBe(true)
        if (!result.valid) {
          return
        }
        expect(result.input).toBe(input)
        expect(result.destination.value).toBe(input)
        expect(result.destination.type).toBe('lnaddress')
        expect(result.destination.protocol).toBe('lightning')
      })

      it('should normalize uppercase lightning address', async () => {
        const input = 'Psycarlo@Medusa.BZ'
        const result = await decode(input)

        expect(result.valid).toBe(true)
        if (!result.valid) {
          return
        }
        expect(result.input).toBe(input)
        expect(result.destination.value).toBe('psycarlo@medusa.bz')
      })

      it('should use http for an onion domain', async () => {
        const result = await decode('user@example.onion')

        expect(result.destination.url).toBe(
          'http://example.onion/.well-known/lnurlp/user'
        )
      })

      it('should return invalid for a lightning address without domain', async () => {
        const result = await decode('user@')

        expect(result.valid).toBe(false)
        if (result.valid) {
          return
        }
        expect(result.errorCode).toBe('INVALID_LNADDRESS')
      })

      it('should return invalid for a lightning address without TLD', async () => {
        const result = await decode('user@domain')

        expect(result.valid).toBe(false)
        if (result.valid) {
          return
        }
        expect(result.errorCode).toBe('INVALID_LNADDRESS')
      })

      it.each([
        'a.b-c_d+tag@example.com',
        'user@pay.example.co.uk',
        'user@xn--bcher-kva.example',
        'user@my_shop.example.com',
        'user@umbrel.local'
      ])('should decode %s', async (input) => {
        const result = await decode(input)

        expect(result).toMatchObject({
          valid: true,
          destination: { type: 'lnaddress', value: input }
        })
      })

      it.each([
        '@example.com',
        'user@',
        'user name@example.com',
        'user/../../admin@example.com',
        'user?x=1@example.com',
        'user%2f@example.com',
        '..@example.com',
        '₿user@example.com',
        'user@example.com:8080',
        'user@example.com/path',
        'user@example.com?x=1',
        'user@example.com#x',
        'user@example.com\\path',
        'user@example..com',
        'user@example.com.',
        'user@bücher.example',
        'user@127.0.0.1',
        'user@127.1',
        'user@0x7f.0x1',
        `user@${'a'.repeat(64)}.com`,
        `user@${'a.'.repeat(126)}com`
      ])('should reject %s', async (input) => {
        const result = await decode(input)

        expect(result).toMatchObject({
          valid: false,
          errorCode: 'INVALID_LNADDRESS'
        })
      })

      it.each([
        'npub1alice@example.com',
        'lnbc@example.com',
        'lno1@example.com',
        'lnurl@example.com',
        'ark1@example.com'
      ])('should decode %s although its name starts like another format', async (input) => {
        const result = await decode(input)

        expect(result).toMatchObject({
          valid: true,
          kind: 'payment',
          network: 'unknown',
          destination: { type: 'lnaddress', value: input }
        })
      })
    })

    describe('well-known request', () => {
      afterEach(() => {
        spyOn(globalThis, 'fetch').mockRestore()
      })

      it('should send no request headers, so no CORS preflight is triggered', async () => {
        const fetchSpy = spyOn(globalThis, 'fetch').mockResolvedValue(
          Response.json(PAY_REQUEST)
        )

        await decode('user@example.com', RESOLVE)

        const init = fetchSpy.mock.calls[0]?.[1]
        expect(init?.method).toBe('GET')
        expect(init?.headers).toBeUndefined()
      })

      it('should accept an address whose host returns a pay request', async () => {
        const fetchSpy = spyOn(globalThis, 'fetch').mockResolvedValue(
          Response.json(PAY_REQUEST)
        )

        const result = await decode('User@Example.com', RESOLVE)

        const { tag: _tag, ...payRequest } = PAY_REQUEST
        expect(result).toMatchObject({
          valid: true,
          destination: {
            type: 'lnaddress',
            value: 'user@example.com',
            payRequest
          }
        })
        expect(fetchSpy).toHaveBeenCalledTimes(1)
        expect(fetchSpy.mock.calls[0]?.[0]).toBe(
          'https://example.com/.well-known/lnurlp/user'
        )
      })

      it.each([
        'user@umbrel.local',
        'user@app.localhost',
        'user@node.internal',
        'user@node.lan',
        'user@node.home.arpa'
      ])('should not send a request for %s', async (input) => {
        const fetchSpy = spyOn(globalThis, 'fetch').mockResolvedValue(
          Response.json(PAY_REQUEST)
        )

        const result = await decode(input, RESOLVE)

        expect(result).toMatchObject({
          valid: false,
          errorCode: 'LNADDRESS_UNREACHABLE'
        })
        expect(fetchSpy).not.toHaveBeenCalled()
      })

      it('should stop waiting after opts.lightning.timeout', async () => {
        const server = serve({
          port: 0,
          fetch: () => new Promise(() => undefined)
        })
        const { fetch } = globalThis
        spyOn(globalThis, 'fetch').mockImplementation((_url, init) =>
          fetch(server.url, init)
        )

        const result = await decode('user@example.com', {
          lightning: { resolve: true, timeout: 20 }
        })
        await server.stop(true)

        expect(result).toMatchObject({
          valid: false,
          errorCode: 'LNADDRESS_UNREACHABLE',
          errorMessage: expect.stringContaining('timed out after 20ms')
        })
      })

      it.each([
        [undefined, 5000],
        [0, 5000],
        [-1, 5000],
        [Number.NaN, 5000],
        [20.5, 21],
        [Number.POSITIVE_INFINITY, 2 ** 31 - 1]
      ])('should turn a timeout of %p into %p ms', async (timeout, expected) => {
        spyOn(globalThis, 'fetch').mockResolvedValue(Response.json(PAY_REQUEST))
        const timeoutSpy = spyOn(AbortSignal, 'timeout')

        await decode('user@example.com', {
          lightning: { resolve: true, timeout }
        })
        const limits = timeoutSpy.mock.calls.map(([limit]) => limit)
        timeoutSpy.mockRestore()

        expect(limits).toEqual([expected])
      })

      it('should report an unreachable host as LNADDRESS_UNREACHABLE', async () => {
        spyOn(globalThis, 'fetch').mockRejectedValue(
          new TypeError('Failed to fetch')
        )

        const result = await decode('user@example.com', RESOLVE)

        expect(result.valid).toBe(false)
        if (result.valid) {
          return
        }
        expect(result.errorCode).toBe('LNADDRESS_UNREACHABLE')
      })

      it('should report a timeout as LNADDRESS_UNREACHABLE', async () => {
        const timeout = new Error('The operation timed out')
        timeout.name = 'TimeoutError'
        spyOn(globalThis, 'fetch').mockRejectedValue(timeout)

        const result = await decode('user@example.com', RESOLVE)

        expect(result.valid).toBe(false)
        if (result.valid) {
          return
        }
        expect(result.errorCode).toBe('LNADDRESS_UNREACHABLE')
      })

      it('should report a reachable host with a bad payload as INVALID_LNADDRESS', async () => {
        spyOn(globalThis, 'fetch').mockResolvedValue(
          Response.json({ tag: 'payRequest' })
        )

        const result = await decode('user@example.com', RESOLVE)

        expect(result.valid).toBe(false)
        if (result.valid) {
          return
        }
        expect(result.errorCode).toBe('INVALID_LNADDRESS')
      })

      it.each([
        { ...PAY_REQUEST, tag: 'withdrawRequest' },
        { ...PAY_REQUEST, tag: undefined },
        { ...PAY_REQUEST, callback: undefined },
        { ...PAY_REQUEST, minSendable: undefined },
        { ...PAY_REQUEST, maxSendable: undefined },
        { status: 'ERROR', reason: 'User not found' }
      ])('should report a response that is no pay request as INVALID_LNADDRESS: %j', async (body) => {
        spyOn(globalThis, 'fetch').mockResolvedValue(Response.json(body))

        const result = await decode('user@example.com', RESOLVE)

        expect(result).toMatchObject({
          valid: false,
          errorCode: 'INVALID_LNADDRESS'
        })
      })

      it('should report a timeout while reading the body as LNADDRESS_UNREACHABLE', async () => {
        const body = new ReadableStream({
          start(controller) {
            controller.error(new DOMException('timed out', 'TimeoutError'))
          }
        })
        spyOn(globalThis, 'fetch').mockResolvedValue(new Response(body))

        const result = await decode('user@example.com', RESOLVE)

        expect(result.valid).toBe(false)
        if (result.valid) {
          return
        }
        expect(result.errorCode).toBe('LNADDRESS_UNREACHABLE')
        expect(result.errorMessage).toContain('timed out after')
      })

      it('should report a JSON null body as INVALID_LNADDRESS', async () => {
        spyOn(globalThis, 'fetch').mockResolvedValue(Response.json(null))

        const result = await decode('user@example.com', RESOLVE)

        expect(result.valid).toBe(false)
        if (result.valid) {
          return
        }
        expect(result.errorCode).toBe('INVALID_LNADDRESS')
      })

      it('should report a non-JSON body as INVALID_LNADDRESS', async () => {
        spyOn(globalThis, 'fetch').mockResolvedValue(
          new Response('<html></html>')
        )

        const result = await decode('user@example.com', RESOLVE)

        expect(result.valid).toBe(false)
        if (result.valid) {
          return
        }
        expect(result.errorCode).toBe('INVALID_LNADDRESS')
      })

      it('should reject a second @ without contacting any host', async () => {
        const fetchSpy = spyOn(globalThis, 'fetch').mockResolvedValue(
          Response.json(PAY_REQUEST)
        )

        const result = await decode('user@good.com@evil.com', RESOLVE)

        expect(fetchSpy).not.toHaveBeenCalled()
        expect(result.valid).toBe(false)
        if (result.valid) {
          return
        }
        expect(result.errorCode).toBe('INVALID_LNADDRESS')
      })

      it('should resolve to the payment details from wellKnown', async () => {
        spyOn(globalThis, 'fetch').mockResolvedValue(
          Response.json({ ...PAY_REQUEST, commentAllowed: 100, metadata: '[]' })
        )

        const result = await wellKnown('user@example.com')

        const { tag: _tag, ...details } = PAY_REQUEST
        expect(result).toEqual({
          ...details,
          commentAllowed: 100,
          metadata: '[]'
        })
      })

      it('should resolve to null from wellKnown when the host is unreachable', async () => {
        spyOn(globalThis, 'fetch').mockRejectedValue(
          new TypeError('Failed to fetch')
        )

        const result = await wellKnown('user@example.com')

        expect(result).toBeNull()
      })
    })
  })

  describe('Payment request', () => {
    it('should decode a lightning: prefixed bolt11 invoice', async () => {
      const invoice = bolt11Invoices.mainnet.valid
      const input = `lightning:${invoice}`
      const result = await decode(input)

      expect(result.valid).toBe(true)
      if (!result.valid) {
        return
      }
      expect(result.input).toBe(input)
      expect(result.destination.value).toBe(invoice)
      expect(result.destination.type).toBe('bolt11')
      expect(result.destination.protocol).toBe('lightning')
      expect(result.network).toBe('mainnet')
      expect(result.metadata?.amount).toBe(1000)
      expect(result.metadata?.description).toBe('Test')
    })
  })

  describe('LNURL', () => {
    it('should decode a valid LNURL (medusa)', async () => {
      const input = lnurls.valid.medusa
      const result = await decode(input)

      expect(result.valid).toBe(true)
      if (!result.valid) {
        return
      }
      expect(result.input).toBe(input)
      expect(result.destination.value).toBe(input.toLowerCase())
      expect(result.destination.type).toBe('lnurl')
      expect(result.destination.protocol).toBe('lightning')
      expect(result.destination.host).toBe('wallet.medusa.bz')
      expect(result.destination.url).toBe(
        'https://wallet.medusa.bz/lnurlp/9hTbYx'
      )
    })

    it.each([
      ['https://Example.com', 'example.com'],
      ['HTTPS://EXAMPLE.COM/pay', 'example.com'],
      ['https://example.com:8443/pay?id=1', 'example.com:8443'],
      ['https://my_shop.example.com/pay', 'my_shop.example.com'],
      ['https://localhost:3000/pay', 'localhost:3000'],
      ['https://192.168.1.10/pay', '192.168.1.10'],
      ['https://example.com/pay?to=user@evil.com', 'example.com']
    ])('should read the host of %s', async (url, host) => {
      const result = await decode(encodeLnurl(url))

      expect(result).toMatchObject({
        valid: true,
        destination: { type: 'lnurl', host, url }
      })
    })

    it('should reject an LNURL with a wrong checksum', async () => {
      const result = await decode(`${encodeLnurl('https://example.com')}q`)

      expect(result).toMatchObject({ valid: false, errorCode: 'INVALID_LNURL' })
    })

    it('should reject an LNURL with invalid padding', async () => {
      const words = bech32.toWords(new TextEncoder().encode('https://a.com'))
      const lastWord = words.pop()
      const result = await decode(
        bech32.encode('lnurl', [...words, lastWord + 1])
      )

      expect(result).toMatchObject({ valid: false, errorCode: 'INVALID_LNURL' })
    })

    it('should reject another bech32 string that starts like an LNURL', async () => {
      const words = bech32.toWords(new TextEncoder().encode('https://a.com'))
      const result = await decode(bech32.encode('lnurlx', words))

      expect(result).toMatchObject({ valid: false, errorCode: 'INVALID_LNURL' })
    })

    it.each([
      'http://example.com/pay',
      'https://',
      'https:///example.com/pay',
      'https://good.com@evil.com/pay',
      'https://good.com:443@evil.com/pay',
      'https://good.com\\@evil.com/pay',
      'https://good.com\t.evil.com/pay',
      'https://good..com/pay',
      'https://good.com:65536/pay',
      'https://good.com.1/pay',
      'https://010.0.0.1/pay',
      'https://127.1/pay',
      'https://256.1.1.1/pay',
      'https://2130706433/pay',
      'https://0x7f.0x1/pay',
      'https://[::1]/pay',
      'https://bücher.example/pay',
      'not a url'
    ])('should reject an LNURL that holds %j', async (url) => {
      const result = await decode(encodeLnurl(url))

      expect(result).toMatchObject({ valid: false, errorCode: 'INVALID_LNURL' })
    })

    describe('resolve', () => {
      const url = 'https://example.com/pay?id=1'

      afterEach(() => {
        spyOn(globalThis, 'fetch').mockRestore()
      })

      it('should accept an LNURL whose endpoint returns a pay request', async () => {
        const fetchSpy = spyOn(globalThis, 'fetch').mockResolvedValue(
          Response.json(PAY_REQUEST)
        )

        const result = await decode(encodeLnurl(url), RESOLVE)

        const { tag: _tag, ...payRequest } = PAY_REQUEST
        expect(result).toMatchObject({
          valid: true,
          destination: { type: 'lnurl', payRequest }
        })
        expect(fetchSpy.mock.calls.map(([target]) => target)).toEqual([url])
      })

      it('should send the request to the port of an LNURL', async () => {
        const urlWithPort = 'https://example.com:8443/pay'
        const fetchSpy = spyOn(globalThis, 'fetch').mockResolvedValue(
          Response.json(PAY_REQUEST)
        )

        const result = await decode(encodeLnurl(urlWithPort), RESOLVE)

        expect(result.valid).toBe(true)
        expect(fetchSpy.mock.calls.map(([target]) => target)).toEqual([
          urlWithPort
        ])
      })

      it.each([
        { tag: 'withdrawRequest', callback: 'https://example.com', k1: '00' },
        { status: 'ERROR', reason: 'Not found' },
        null
      ])('should reject an endpoint that returns %j', async (body) => {
        spyOn(globalThis, 'fetch').mockResolvedValue(Response.json(body))

        const result = await decode(encodeLnurl(url), RESOLVE)

        expect(result).toMatchObject({
          valid: false,
          errorCode: 'INVALID_LNURL'
        })
      })

      it('should stop waiting after opts.lightning.timeout', async () => {
        spyOn(globalThis, 'fetch').mockResolvedValue(Response.json(PAY_REQUEST))
        const timeoutSpy = spyOn(AbortSignal, 'timeout')

        await decode(encodeLnurl(url), {
          lightning: { resolve: true, timeout: 20 }
        })
        const limits = timeoutSpy.mock.calls.map(([limit]) => limit)
        timeoutSpy.mockRestore()

        expect(limits).toEqual([20])
      })

      it('should report an unreachable endpoint as LNURL_UNREACHABLE', async () => {
        spyOn(globalThis, 'fetch').mockRejectedValue(
          new TypeError('Failed to fetch')
        )

        const result = await decode(encodeLnurl(url), RESOLVE)

        expect(result).toMatchObject({
          valid: false,
          errorCode: 'LNURL_UNREACHABLE',
          errorMessage: 'LNURL endpoint unreachable: Failed to fetch'
        })
      })

      it.each([
        'https://localhost:3000/pay',
        'https://umbrel.local/pay',
        'https://box.localdomain/pay',
        'https://192.168.1.10/pay'
      ])('should not send a request to %s', async (localUrl) => {
        const fetchSpy = spyOn(globalThis, 'fetch').mockResolvedValue(
          Response.json(PAY_REQUEST)
        )

        const result = await decode(encodeLnurl(localUrl), RESOLVE)

        expect(result).toMatchObject({
          valid: false,
          errorCode: 'LNURL_UNREACHABLE'
        })
        expect(fetchSpy).not.toHaveBeenCalled()
      })
    })
  })

  describe('BIP-321', () => {
    it('should decode a BIP-321 URI with lightning parameter', async () => {
      const lightning = bolt11Invoices.testnet.uppercase
      const input = `bitcoin:?amount=0.00001&label=Byte%20Store&message=Kibbles%20'n%20Bits&lightning=${lightning}`
      const result = await decode(input)

      expect(result.valid).toBe(true)
      if (!result.valid) {
        return
      }
      expect(result.input).toBe(input)
      expect(result.destination.value).toBe(lightning.toLowerCase())
      expect(result.destination.type).toBe('bolt11')
      expect(result.destination.protocol).toBe('lightning')
      expect(result.network).toBe('testnet')
      expect(result.metadata?.amount).toBe(1000)
      expect(result.metadata?.description).toBe('Ark Store #38')
    })

    it('should normalize uppercase on-chain address in BIP-321 URI', async () => {
      const input = bip321URIs.onChainUppercase
      const result = await decode(input)

      expect(result.valid).toBe(true)
      if (!result.valid) {
        return
      }
      expect(result.input).toBe(input)
      expect(result.destination.value).toBe(
        bitcoinAddresses.testnet.p2wpkh.valid
      )
      expect(result.destination.type).toBe('bitcoin-address')
      expect(result.destination.addressType).toBe('p2wpkh')
      expect(result.network).toBe('testnet')
      expect(result.metadata?.amount).toBe(100_000)
    })

    it('should decode a BIP-321 URI with lightning address and ark', async () => {
      const input = bip321URIs.lightningAddressWithArk
      const result = await decode(input)

      expect(result.valid).toBe(true)
      if (!result.valid) {
        return
      }
      expect(result.input).toBe(input)
      expect(result.destination.value).toBe('psycarlo@medusa.bz')
      expect(result.destination.type).toBe('lnaddress')
      expect(result.destination.protocol).toBe('lightning')
      expect(result.destinations).toHaveLength(2)
      expect(result.destinations[1]?.type).toBe('ark-address')
      expect(result.destinations[1]?.protocol).toBe('ark')
    })

    it('should propagate URI metadata to an ark-first destination', async () => {
      const arkAddr = ArkAddresses.testnet.valid.bark
      const input = `bitcoin:?ark=${arkAddr}&amount=0.0001&label=Coffee&message=Thanks`
      const result = await decode(input)

      expect(result.valid).toBe(true)
      if (!result.valid) {
        return
      }
      expect(result.destination.type).toBe('ark-address')
      expect(result.metadata?.amount).toBe(10_000)
      expect(result.metadata?.description).toBe('Thanks')
    })

    it('should let BOLT11 invoice amount win over URI amount', async () => {
      const lightning = bolt11Invoices.testnet.uppercase
      const input = `bitcoin:?amount=0.5&lightning=${lightning}`
      const result = await decode(input)

      expect(result.valid).toBe(true)
      if (!result.valid) {
        return
      }
      expect(result.destination.type).toBe('bolt11')
      expect(result.metadata?.amount).toBe(1000)
      expect(result.metadata?.description).toBe('Ark Store #38')
    })

    it('should propagate URI amount when both ark and lightning are present', async () => {
      const arkAddr = ArkAddresses.testnet.valid.bark
      const input = `bitcoin:?ark=${arkAddr}&amount=0.00042`
      const result = await decode(input)

      expect(result.valid).toBe(true)
      if (!result.valid) {
        return
      }
      expect(result.destination.type).toBe('ark-address')
      expect(result.metadata?.amount).toBe(42_000)
    })

    it('should decode a BIP-321 URI with bolt12 offer parameter', async () => {
      const offer = bolt12Offers.mainnet.valid
      const input = `bitcoin:?lno=${offer}`
      const result = await decode(input)

      expect(result.valid).toBe(true)
      if (!result.valid) {
        return
      }
      expect(result.input).toBe(input)
      expect(result.destination.value).toBe(offer)
      expect(result.destination.type).toBe('bolt12')
      expect(result.destination.protocol).toBe('lightning')
      expect(result.network).toBe('mainnet')
    })

    it('should not read a network from the name in a BIP-321 URI', async () => {
      for (const name of ['mike', 'nora', '1bob', 'arkansas']) {
        const result = await decode(`bitcoin:?lightning=${name}@example.com`)
        expect(result).toMatchObject({ valid: true, network: 'unknown' })
      }
    })

    it('should read the network of a BIP-321 URI from a rail that states it', async () => {
      const onchain = bitcoinAddresses.testnet.p2pkh.valid

      const result = await decode(
        `bitcoin:${onchain}?lightning=user@example.com`
      )

      expect(result).toMatchObject({
        valid: true,
        destination: { type: 'lnaddress' },
        network: 'testnet'
      })
    })

    describe('unresolvable rails', () => {
      const onchain = bitcoinAddresses.mainnet.p2tr.valid

      afterEach(() => {
        spyOn(globalThis, 'fetch').mockRestore()
      })

      it('should keep the on-chain rail when the lightning address is unreachable', async () => {
        spyOn(globalThis, 'fetch').mockRejectedValue(
          new TypeError('Failed to fetch')
        )
        const input = `bitcoin:${onchain}?lightning=user@example.com`

        const result = await decode(input, RESOLVE)

        expect(result.valid).toBe(true)
        if (!result.valid || result.kind !== 'payment') {
          return
        }
        expect(result.destinations).toHaveLength(1)
        expect(result.destinations[0]?.type).toBe('bitcoin-address')
      })

      it('should keep the on-chain rail when the lightning address is not found', async () => {
        spyOn(globalThis, 'fetch').mockResolvedValue(
          Response.json({ tag: 'payRequest' })
        )
        const input = `bitcoin:${onchain}?lightning=user@example.com`

        const result = await decode(input, RESOLVE)

        expect(result.valid).toBe(true)
        if (!result.valid || result.kind !== 'payment') {
          return
        }
        expect(result.destinations).toHaveLength(1)
        expect(result.destinations[0]?.type).toBe('bitcoin-address')
      })

      it('should keep a lightning address that was not resolved', async () => {
        const result = await decode(
          `bitcoin:${onchain}?lightning=user@example.com`
        )

        expect(result.destinations.map(({ type }) => type)).toEqual([
          'lnaddress',
          'bitcoin-address'
        ])
      })

      it('should drop a malformed lightning address', async () => {
        const result = await decode(
          `bitcoin:${onchain}?lightning=user@example.com/path`
        )

        expect(result.destinations.map(({ type }) => type)).toEqual([
          'bitcoin-address'
        ])
      })

      it('should still fail when no rail resolves', async () => {
        spyOn(globalThis, 'fetch').mockRejectedValue(
          new TypeError('Failed to fetch')
        )

        const result = await decode(
          'bitcoin:?lightning=user@example.com',
          RESOLVE
        )

        expect(result.valid).toBe(false)
        if (result.valid) {
          return
        }
        expect(result.errorMessage).toContain('Lightning address fetch failed')
      })
    })

    describe('fragment', () => {
      const onchain = bitcoinAddresses.mainnet.p2tr.valid
      const invoice = bolt11Invoices.mainnet.valid

      it('should ignore payment methods after a #', async () => {
        const result = await decode(
          `bitcoin:${onchain}?amount=0.001#&lightning=${invoice}`
        )

        expect(result.destinations.map(({ value }) => value)).toEqual([onchain])
        expect(result.metadata?.amount).toBe(100_000)
      })

      it('should ignore a # right after the address', async () => {
        const result = await decode(`bitcoin:${onchain}#note`)

        expect(result).toMatchObject({
          valid: true,
          destination: { value: onchain }
        })
      })

      it('should keep an encoded # in the description', async () => {
        const result = await decode(
          `bitcoin:${onchain}?message=Order%20%2342&lightning=${invoice}`
        )

        expect(result.destinations).toHaveLength(2)
        expect(result.destination.value).toBe(invoice)
        expect(result.destinations[1]?.value).toBe(onchain)
      })
    })
  })

  describe('Bitcoin addresses', () => {
    it.each([
      [bitcoinAddresses.mainnet.futureWitness.v2, 'mainnet'],
      [bitcoinAddresses.mainnet.futureWitness.v15, 'mainnet'],
      [bitcoinAddresses.mainnet.futureWitness.v16, 'mainnet'],
      [bitcoinAddresses.testnet.futureWitness.v2, 'testnet'],
      [bitcoinAddresses.regtest.futureWitness.v2, 'testnet']
    ])('should not label the future witness address %s as P2TR', async (input, network) => {
      const result = await decode(input)

      expect(result).toMatchObject({
        valid: true,
        network,
        destination: { type: 'bitcoin-address', addressType: 'unknown' }
      })
    })

    describe('Mainnet', () => {
      it('should decode a valid P2PKH address', async () => {
        const input = bitcoinAddresses.mainnet.p2pkh.valid
        const result = await decode(input)

        expect(result.valid).toBe(true)
        if (!result.valid) {
          return
        }
        expect(result.input).toBe(input)
        expect(result.destination.value).toBe(input)
        expect(result.destination.type).toBe('bitcoin-address')
        expect(result.destination.addressType).toBe('p2pkh')
        expect(result.destination.protocol).toBe('on-chain')
        expect(result.network).toBe('mainnet')
      })

      it('should return invalid for a P2PKH address with bad checksum', async () => {
        const input = bitcoinAddresses.mainnet.p2pkh.invalid.checksum
        const result = await decode(input)

        expect(result.valid).toBe(false)
        if (result.valid) {
          return
        }
        expect(result.input).toBe(input)
        expect(result.errorCode).toBe('INVALID_CHECKSUM')
        expect(result.errorMessage).toBeDefined()
      })

      it('should decode a valid P2SH address', async () => {
        const input = bitcoinAddresses.mainnet.p2sh.valid
        const result = await decode(input)

        expect(result.valid).toBe(true)
        if (!result.valid) {
          return
        }
        expect(result.input).toBe(input)
        expect(result.destination.value).toBe(input)
        expect(result.destination.type).toBe('bitcoin-address')
        expect(result.destination.addressType).toBe('p2sh')
        expect(result.destination.protocol).toBe('on-chain')
        expect(result.network).toBe('mainnet')
      })

      it('should return invalid for a P2SH address with bad checksum', async () => {
        const input = bitcoinAddresses.mainnet.p2sh.invalid.checksum
        const result = await decode(input)

        expect(result.valid).toBe(false)
        if (result.valid) {
          return
        }
        expect(result.input).toBe(input)
        expect(result.errorCode).toBe('INVALID_CHECKSUM')
        expect(result.errorMessage).toBeDefined()
      })

      it('should normalize uppercase witness address', async () => {
        const input = bitcoinAddresses.mainnet.futureWitness.v15Uppercase
        const result = await decode(input)

        expect(result.valid).toBe(true)
        if (!result.valid) {
          return
        }
        expect(result.input).toBe(input)
        expect(result.destination.value).toBe(input.toLowerCase())
        expect(result.destination.addressType).toBe('unknown')
        expect(result.network).toBe('mainnet')
      })

      it('should decode a valid P2WSH address', async () => {
        const input = bitcoinAddresses.mainnet.p2wsh.valid
        const result = await decode(input)

        expect(result).toMatchObject({
          valid: true,
          network: 'mainnet',
          destination: {
            value: input,
            type: 'bitcoin-address',
            addressType: 'p2wsh',
            protocol: 'on-chain'
          }
        })
      })

      it('should decode a valid P2TR address', async () => {
        const input = bitcoinAddresses.mainnet.p2tr.valid
        const result = await decode(input)

        expect(result.valid).toBe(true)
        if (!result.valid) {
          return
        }
        expect(result.input).toBe(input)
        expect(result.destination.value).toBe(input)
        expect(result.destination.type).toBe('bitcoin-address')
        expect(result.destination.addressType).toBe('p2tr')
        expect(result.destination.protocol).toBe('on-chain')
        expect(result.network).toBe('mainnet')
      })

      it('should normalize uppercase P2TR address', async () => {
        const input = bitcoinAddresses.mainnet.p2tr.uppercase
        const result = await decode(input)

        expect(result.valid).toBe(true)
        if (!result.valid) {
          return
        }
        expect(result.input).toBe(input)
        expect(result.destination.value).toBe(input.toLowerCase())
        expect(result.destination.addressType).toBe('p2tr')
        expect(result.network).toBe('mainnet')
      })

      it('should return invalid for a P2TR address with bad checksum', async () => {
        const input = bitcoinAddresses.mainnet.p2tr.invalid.checksum
        const result = await decode(input)

        expect(result.valid).toBe(false)
        if (result.valid) {
          return
        }
        expect(result.input).toBe(input)
        expect(result.errorCode).toBe('INVALID_CHECKSUM')
        expect(result.errorMessage).toBeDefined()
      })
    })

    describe('Testnet', () => {
      it('should decode a valid P2PKH address', async () => {
        const input = bitcoinAddresses.testnet.p2pkh.valid
        const result = await decode(input)

        expect(result.valid).toBe(true)
        if (!result.valid) {
          return
        }
        expect(result.input).toBe(input)
        expect(result.destination.value).toBe(input)
        expect(result.destination.type).toBe('bitcoin-address')
        expect(result.destination.addressType).toBe('p2pkh')
        expect(result.destination.protocol).toBe('on-chain')
        expect(result.network).toBe('testnet')
      })

      it('should return invalid for a P2PKH address with bad checksum', async () => {
        const input = bitcoinAddresses.testnet.p2pkh.invalid.checksum
        const result = await decode(input)

        expect(result.valid).toBe(false)
        if (result.valid) {
          return
        }
        expect(result.input).toBe(input)
        expect(result.errorCode).toBe('INVALID_CHECKSUM')
        expect(result.errorMessage).toBeDefined()
      })

      it('should decode a valid P2SH address', async () => {
        const input = bitcoinAddresses.testnet.p2sh.valid
        const result = await decode(input)

        expect(result.valid).toBe(true)
        if (!result.valid) {
          return
        }
        expect(result.input).toBe(input)
        expect(result.destination.value).toBe(input)
        expect(result.destination.type).toBe('bitcoin-address')
        expect(result.destination.addressType).toBe('p2sh')
        expect(result.destination.protocol).toBe('on-chain')
        expect(result.network).toBe('testnet')
      })

      it('should return invalid for a P2SH address with bad checksum', async () => {
        const input = bitcoinAddresses.testnet.p2sh.invalid.checksum
        const result = await decode(input)

        expect(result.valid).toBe(false)
        if (result.valid) {
          return
        }
        expect(result.input).toBe(input)
        expect(result.errorCode).toBe('INVALID_CHECKSUM')
        expect(result.errorMessage).toBeDefined()
      })

      it('should decode a valid P2WPKH address', async () => {
        const input = bitcoinAddresses.testnet.p2wpkh.valid
        const result = await decode(input)

        expect(result.valid).toBe(true)
        if (!result.valid) {
          return
        }
        expect(result.input).toBe(input)
        expect(result.destination.value).toBe(input)
        expect(result.destination.type).toBe('bitcoin-address')
        expect(result.destination.addressType).toBe('p2wpkh')
        expect(result.destination.protocol).toBe('on-chain')
        expect(result.network).toBe('testnet')
      })

      it('should normalize uppercase P2WPKH address', async () => {
        const input = bitcoinAddresses.testnet.p2wpkh.uppercase
        const result = await decode(input)

        expect(result.valid).toBe(true)
        if (!result.valid) {
          return
        }
        expect(result.input).toBe(input)
        expect(result.destination.value).toBe(input.toLowerCase())
        expect(result.destination.addressType).toBe('p2wpkh')
        expect(result.network).toBe('testnet')
      })

      it('should return invalid for a P2WPKH address with bad checksum', async () => {
        const input = bitcoinAddresses.testnet.p2wpkh.invalid.checksum
        const result = await decode(input)

        expect(result.valid).toBe(false)
        if (result.valid) {
          return
        }
        expect(result.input).toBe(input)
        expect(result.errorCode).toBe('INVALID_CHECKSUM')
        expect(result.errorMessage).toBeDefined()
      })

      it('should decode a valid P2TR address', async () => {
        const input = bitcoinAddresses.testnet.p2tr.valid
        const result = await decode(input)

        expect(result.valid).toBe(true)
        if (!result.valid) {
          return
        }
        expect(result.input).toBe(input)
        expect(result.destination.value).toBe(input)
        expect(result.destination.type).toBe('bitcoin-address')
        expect(result.destination.addressType).toBe('p2tr')
        expect(result.destination.protocol).toBe('on-chain')
        expect(result.network).toBe('testnet')
      })

      it('should normalize uppercase P2TR address', async () => {
        const input = bitcoinAddresses.testnet.p2tr.uppercase
        const result = await decode(input)

        expect(result.valid).toBe(true)
        if (!result.valid) {
          return
        }
        expect(result.input).toBe(input)
        expect(result.destination.value).toBe(input.toLowerCase())
        expect(result.destination.addressType).toBe('p2tr')
        expect(result.network).toBe('testnet')
      })

      it('should normalize issue #6 uppercase P2TR address', async () => {
        const input = bitcoinAddresses.testnet.p2tr.issue6
        const result = await decode(input)

        expect(result.valid).toBe(true)
        if (!result.valid) {
          return
        }
        expect(result.input).toBe(input)
        expect(result.destination.value).toBe(input.toLowerCase())
        expect(result.destination.addressType).toBe('p2tr')
        expect(result.network).toBe('testnet')
      })

      it('should return invalid for a P2TR address with bad checksum', async () => {
        const input = bitcoinAddresses.testnet.p2tr.invalid.checksum
        const result = await decode(input)

        expect(result.valid).toBe(false)
        if (result.valid) {
          return
        }
        expect(result.input).toBe(input)
        expect(result.errorCode).toBe('INVALID_CHECKSUM')
        expect(result.errorMessage).toBeDefined()
      })
    })

    describe('Signet', () => {
      it('should decode a valid P2PKH address (m prefix)', async () => {
        const input = bitcoinAddresses.signet.p2pkh.valid.m
        const result = await decode(input)

        expect(result.valid).toBe(true)
        if (!result.valid) {
          return
        }
        expect(result.input).toBe(input)
        expect(result.destination.value).toBe(input)
        expect(result.destination.type).toBe('bitcoin-address')
        expect(result.destination.addressType).toBe('p2pkh')
        expect(result.destination.protocol).toBe('on-chain')
        expect(result.network).toBe('testnet')
      })

      it('should decode a valid P2PKH address (n prefix)', async () => {
        const input = bitcoinAddresses.signet.p2pkh.valid.n
        const result = await decode(input)

        expect(result.valid).toBe(true)
        if (!result.valid) {
          return
        }
        expect(result.input).toBe(input)
        expect(result.destination.value).toBe(input)
        expect(result.destination.type).toBe('bitcoin-address')
        expect(result.destination.addressType).toBe('p2pkh')
        expect(result.destination.protocol).toBe('on-chain')
        expect(result.network).toBe('testnet')
      })

      it('should return invalid for a P2PKH address with bad checksum', async () => {
        const input = bitcoinAddresses.signet.p2pkh.invalid
        const result = await decode(input)

        expect(result.valid).toBe(false)
        if (result.valid) {
          return
        }
        expect(result.input).toBe(input)
        expect(result.errorCode).toBe('INVALID_CHECKSUM')
        expect(result.errorMessage).toBeDefined()
      })

      it('should decode a valid P2SH address', async () => {
        const input = bitcoinAddresses.signet.p2sh.valid
        const result = await decode(input)

        expect(result.valid).toBe(true)
        if (!result.valid) {
          return
        }
        expect(result.input).toBe(input)
        expect(result.destination.value).toBe(input)
        expect(result.destination.type).toBe('bitcoin-address')
        expect(result.destination.addressType).toBe('p2sh')
        expect(result.destination.protocol).toBe('on-chain')
        expect(result.network).toBe('testnet')
      })

      it('should decode a valid P2TR address', async () => {
        const input = bitcoinAddresses.signet.p2tr.valid
        const result = await decode(input)

        expect(result.valid).toBe(true)
        if (!result.valid) {
          return
        }
        expect(result.input).toBe(input)
        expect(result.destination.value).toBe(input)
        expect(result.destination.type).toBe('bitcoin-address')
        expect(result.destination.addressType).toBe('p2tr')
        expect(result.destination.protocol).toBe('on-chain')
        expect(result.network).toBe('testnet')
      })

      it('should return invalid for a P2TR address with bad checksum', async () => {
        const input = bitcoinAddresses.signet.p2tr.invalid
        const result = await decode(input)

        expect(result.valid).toBe(false)
        if (result.valid) {
          return
        }
        expect(result.input).toBe(input)
        expect(result.errorCode).toBe('INVALID_CHECKSUM')
        expect(result.errorMessage).toBeDefined()
      })
    })

    describe('Regtest', () => {
      it('should decode a valid P2PKH address (m prefix)', async () => {
        const input = bitcoinAddresses.regtest.p2pkh.valid.m
        const result = await decode(input)

        expect(result.valid).toBe(true)
        if (!result.valid) {
          return
        }
        expect(result.input).toBe(input)
        expect(result.destination.value).toBe(input)
        expect(result.destination.type).toBe('bitcoin-address')
        expect(result.destination.addressType).toBe('p2pkh')
        expect(result.destination.protocol).toBe('on-chain')
        expect(result.network).toBe('testnet')
      })

      it('should decode a valid P2PKH address (n prefix)', async () => {
        const input = bitcoinAddresses.regtest.p2pkh.valid.n
        const result = await decode(input)

        expect(result.valid).toBe(true)
        if (!result.valid) {
          return
        }
        expect(result.input).toBe(input)
        expect(result.destination.value).toBe(input)
        expect(result.destination.type).toBe('bitcoin-address')
        expect(result.destination.addressType).toBe('p2pkh')
        expect(result.destination.protocol).toBe('on-chain')
        expect(result.network).toBe('testnet')
      })

      it('should decode a valid P2SH address', async () => {
        const input = bitcoinAddresses.regtest.p2sh.valid
        const result = await decode(input)

        expect(result.valid).toBe(true)
        if (!result.valid) {
          return
        }
        expect(result.input).toBe(input)
        expect(result.destination.value).toBe(input)
        expect(result.destination.type).toBe('bitcoin-address')
        expect(result.destination.addressType).toBe('p2sh')
        expect(result.destination.protocol).toBe('on-chain')
        expect(result.network).toBe('testnet')
      })

      it('should decode a valid P2WPKH address', async () => {
        const input = bitcoinAddresses.regtest.p2wpkh.valid
        const result = await decode(input)

        expect(result.valid).toBe(true)
        if (!result.valid) {
          return
        }
        expect(result.input).toBe(input)
        expect(result.destination.value).toBe(input)
        expect(result.destination.type).toBe('bitcoin-address')
        expect(result.destination.addressType).toBe('p2wpkh')
        expect(result.destination.protocol).toBe('on-chain')
        expect(result.network).toBe('testnet')
      })

      it('should normalize uppercase P2WPKH address', async () => {
        const input = bitcoinAddresses.regtest.p2wpkh.uppercase
        const result = await decode(input)

        expect(result.valid).toBe(true)
        if (!result.valid) {
          return
        }
        expect(result.input).toBe(input)
        expect(result.destination.value).toBe(input.toLowerCase())
        expect(result.destination.addressType).toBe('p2wpkh')
        expect(result.network).toBe('testnet')
      })

      it('should decode a valid P2WSH address', async () => {
        const input = bitcoinAddresses.regtest.p2wsh.valid
        const result = await decode(input)

        expect(result.valid).toBe(true)
        if (!result.valid) {
          return
        }
        expect(result.input).toBe(input)
        expect(result.destination.value).toBe(input)
        expect(result.destination.type).toBe('bitcoin-address')
        expect(result.destination.addressType).toBe('p2wsh')
        expect(result.destination.protocol).toBe('on-chain')
        expect(result.network).toBe('testnet')
      })

      it('should normalize uppercase P2WSH address', async () => {
        const input = bitcoinAddresses.regtest.p2wsh.uppercase
        const result = await decode(input)

        expect(result.valid).toBe(true)
        if (!result.valid) {
          return
        }
        expect(result.input).toBe(input)
        expect(result.destination.value).toBe(input.toLowerCase())
        expect(result.destination.addressType).toBe('p2wsh')
        expect(result.network).toBe('testnet')
      })

      it('should decode a valid P2TR address', async () => {
        const input = bitcoinAddresses.regtest.p2tr.valid
        const result = await decode(input)

        expect(result.valid).toBe(true)
        if (!result.valid) {
          return
        }
        expect(result.input).toBe(input)
        expect(result.destination.value).toBe(input)
        expect(result.destination.type).toBe('bitcoin-address')
        expect(result.destination.addressType).toBe('p2tr')
        expect(result.destination.protocol).toBe('on-chain')
        expect(result.network).toBe('testnet')
      })

      it('should normalize uppercase P2TR address', async () => {
        const input = bitcoinAddresses.regtest.p2tr.uppercase
        const result = await decode(input)

        expect(result.valid).toBe(true)
        if (!result.valid) {
          return
        }
        expect(result.input).toBe(input)
        expect(result.destination.value).toBe(input.toLowerCase())
        expect(result.destination.addressType).toBe('p2tr')
        expect(result.network).toBe('testnet')
      })
    })

    it('should return invalid for a P2PKH address with wrong decoded length', async () => {
      const input = bitcoinAddresses.mainnet.p2pkh.invalid.length
      const result = await decode(input)

      expect(result.valid).toBe(false)
      if (result.valid) {
        return
      }
      expect(result.input).toBe(input)
      expect(result.errorCode).toBe('PAYLOAD_TOO_SHORT')
      expect(result.errorMessage).toBeDefined()
    })

    it('should return invalid for a P2WPKH address with wrong program length', async () => {
      const input = bitcoinAddresses.mainnet.p2wpkh.invalid.programLength
      const result = await decode(input)

      expect(result.valid).toBe(false)
      if (result.valid) {
        return
      }
      expect(result.input).toBe(input)
      expect(result.errorCode).toBe('PAYLOAD_TOO_SHORT')
      expect(result.errorMessage).toBeDefined()
    })

    it('should return invalid for a P2TR address with wrong program length', async () => {
      const input = bitcoinAddresses.mainnet.p2tr.invalid.programLength
      const result = await decode(input)

      expect(result.valid).toBe(false)
      if (result.valid) {
        return
      }
      expect(result.input).toBe(input)
      expect(result.errorCode).toBe('PAYLOAD_TOO_SHORT')
      expect(result.errorMessage).toBeDefined()
    })
  })

  describe('Ark addresses', () => {
    it('should decode a testnet ark (bark) address', async () => {
      const input = ArkAddresses.testnet.valid.bark
      const result = await decode(input)

      expect(result.valid).toBe(true)
      if (!result.valid) {
        return
      }
      expect(result.input).toBe(input)
      expect(result.destination.value).toBe(input)
      expect(result.destination.type).toBe('ark-address')
      expect(result.destination.protocol).toBe('ark')
      expect(result.network).toBe('testnet')
    })

    it('should decode a testnet ark (arkade) address', async () => {
      const input = ArkAddresses.testnet.valid.arkade
      const result = await decode(input)

      expect(result.valid).toBe(true)
      if (!result.valid) {
        return
      }
      expect(result.input).toBe(input)
      expect(result.destination.value).toBe(input)
      expect(result.destination.type).toBe('ark-address')
      expect(result.destination.protocol).toBe('ark')
      expect(result.network).toBe('testnet')
    })

    it('should normalize uppercase ark address', async () => {
      const input = ArkAddresses.testnet.valid.barkUppercase
      const result = await decode(input)

      expect(result.valid).toBe(true)
      if (!result.valid) {
        return
      }
      expect(result.input).toBe(input)
      expect(result.destination.value).toBe(ArkAddresses.testnet.valid.bark)
      expect(result.destination.type).toBe('ark-address')
      expect(result.network).toBe('testnet')
    })

    it('should return invalid for an ark address with bad checksum', async () => {
      const input = ArkAddresses.testnet.invalid.checksum
      const result = await decode(input)

      expect(result.valid).toBe(false)
      if (result.valid) {
        return
      }
      expect(result.input).toBe(input)
      expect(result.errorCode).toBe('INVALID_CHECKSUM')
      expect(result.errorMessage).toBeDefined()
    })

    it('should return invalid for an incomplete testnet ark address', async () => {
      const input = ArkAddresses.testnet.invalid.incomplete
      const result = await decode(input)

      expect(result.valid).toBe(false)
      if (result.valid) {
        return
      }
      expect(result.input).toBe(input)
      expect(result.errorCode).toBe('INVALID_CHECKSUM')
      expect(result.errorMessage).toBeDefined()
    })
  })

  describe('Nostr (NIP-19)', () => {
    it('should decode an npub', async () => {
      const input = nostrEntities.npub.valid
      const result = await decode(input)

      expect(result.valid).toBe(true)
      if (!result.valid) {
        return
      }
      expect(result.kind).toBe('nostr')
      expect(result.input).toBe(input)
      expect(result.encoded).toBe(input)
      expect(result.entity.type).toBe('npub')
      expect(result.entity.data.hex).toBe(nostrEntities.npub.pubkeyHex)
    })

    it('should normalize uppercase npub', async () => {
      const input =
        'NPUB1XTSCYA34G58TK0Z605FVR788K263GSU6CY9X0MHNM87ECHRGUFZSEVKK5S'
      const result = await decode(input)

      expect(result.valid).toBe(true)
      if (!result.valid) {
        return
      }
      expect(result.input).toBe(input)
      expect(result.encoded).toBe(nostrEntities.npub.valid)
      expect(result.entity.data.hex).toBe(nostrEntities.npub.pubkeyHex)
    })

    it('should decode an nsec', async () => {
      const input = nostrEntities.nsec.valid
      const result = await decode(input)

      expect(result.valid).toBe(true)
      if (!result.valid) {
        return
      }
      expect(result.kind).toBe('nostr')
      expect(result.entity.type).toBe('nsec')
      expect(result.entity.data.hex).toBe(nostrEntities.nsec.privkeyHex)
    })

    it('should decode a note', async () => {
      const input = nostrEntities.note.valid
      const result = await decode(input)

      expect(result.valid).toBe(true)
      if (!result.valid) {
        return
      }
      expect(result.kind).toBe('nostr')
      expect(result.entity.type).toBe('note')
      expect(result.entity.data.hex).toBe(nostrEntities.note.eventIdHex)
    })

    it('should decode an nprofile with relays', async () => {
      const input = nostrEntities.nprofile.valid
      const result = await decode(input)

      expect(result.valid).toBe(true)
      if (!result.valid) {
        return
      }
      expect(result.kind).toBe('nostr')
      expect(result.entity.type).toBe('nprofile')
      expect(result.entity.data.pubkey).toBe(nostrEntities.nprofile.pubkeyHex)
      expect(result.entity.data.relays).toEqual(nostrEntities.nprofile.relays)
    })

    it('should decode an nevent with author and kind', async () => {
      const input = nostrEntities.nevent.valid
      const result = await decode(input)

      expect(result.valid).toBe(true)
      if (!result.valid) {
        return
      }
      expect(result.kind).toBe('nostr')
      expect(result.entity.type).toBe('nevent')
      expect(result.entity.data.id).toBe(nostrEntities.nevent.idHex)
      expect(result.entity.data.author).toBe(nostrEntities.nevent.authorHex)
      expect(result.entity.data.kind).toBe(nostrEntities.nevent.kind)
      expect(result.entity.data.relays).toEqual(nostrEntities.nevent.relays)
    })

    it('should decode an naddr', async () => {
      const input = nostrEntities.naddr.valid
      const result = await decode(input)

      expect(result.valid).toBe(true)
      if (!result.valid) {
        return
      }
      expect(result.kind).toBe('nostr')
      expect(result.entity.type).toBe('naddr')
      expect(result.entity.data.identifier).toBe(nostrEntities.naddr.identifier)
      expect(result.entity.data.author).toBe(nostrEntities.naddr.authorHex)
      expect(result.entity.data.kind).toBe(nostrEntities.naddr.kind)
      expect(result.entity.data.relays).toEqual(nostrEntities.naddr.relays)
    })

    it('should return invalid for an npub with bad checksum', async () => {
      const input = nostrEntities.invalid.checksum
      const result = await decode(input)

      expect(result.valid).toBe(false)
      if (result.valid) {
        return
      }
      expect(result.errorCode).toBe('INVALID_NIP19')
    })
  })

  describe('Nostr profile fetch (mocked)', () => {
    let querySpy: ReturnType<typeof spyOn>
    let closeSpy: ReturnType<typeof spyOn>

    beforeEach(() => {
      querySpy = spyOn(SimplePool.prototype, 'querySync')
      closeSpy = spyOn(SimplePool.prototype, 'close').mockImplementation(
        () => undefined
      )
    })

    afterEach(() => {
      querySpy.mockRestore()
      closeSpy.mockRestore()
    })

    it('skips profile fetch by default', async () => {
      const result = await decode(nostrProfileFixtures.npub)

      expect(result.valid).toBe(true)
      if (!result.valid || result.kind !== 'nostr') {
        return
      }
      if (result.entity.type !== 'npub') {
        return
      }
      expect(result.entity.data.profile).toBeUndefined()
      expect(querySpy).not.toHaveBeenCalled()
    })

    it('returns ok status with parsed profile for npub', async () => {
      querySpy.mockResolvedValue([nostrProfileFixtures.validEvent])

      const result = await decode(nostrProfileFixtures.npub, {
        nostr: { fetchProfile: true }
      })

      expect(result.valid).toBe(true)
      if (!result.valid || result.kind !== 'nostr') {
        return
      }
      if (result.entity.type !== 'npub') {
        return
      }
      const profile = result.entity.data.profile
      expect(profile?.status).toBe('ok')
      if (profile?.status !== 'ok') {
        return
      }
      expect(profile.data.name).toBe('alice')
      expect(profile.data.displayName).toBe('Alice')
      expect(profile.data.nip05).toBe('alice@example.com')
      expect(profile.data.lud16).toBe('alice@wallet.example')
      expect(profile.data.website).toBe('https://alice.example')
      expect(profile.data.bot).toBe(false)
    })

    it('returns not-found when relays yield no events', async () => {
      querySpy.mockResolvedValue([])

      const result = await decode(nostrProfileFixtures.npub, {
        nostr: { fetchProfile: true }
      })

      expect(result.valid).toBe(true)
      if (!result.valid || result.kind !== 'nostr') {
        return
      }
      if (result.entity.type !== 'npub') {
        return
      }
      expect(result.entity.data.profile?.status).toBe('not-found')
    })

    it('returns error when pool throws', async () => {
      querySpy.mockRejectedValue(new Error('boom'))

      const result = await decode(nostrProfileFixtures.npub, {
        nostr: { fetchProfile: true }
      })

      expect(result.valid).toBe(true)
      if (!result.valid || result.kind !== 'nostr') {
        return
      }
      if (result.entity.type !== 'npub') {
        return
      }
      const profile = result.entity.data.profile
      expect(profile?.status).toBe('error')
      if (profile?.status === 'error') {
        expect(profile.message).toBe('boom')
      }
    })

    it('returns error when content is malformed JSON', async () => {
      querySpy.mockResolvedValue([nostrProfileFixtures.malformedContent])

      const result = await decode(nostrProfileFixtures.npub, {
        nostr: { fetchProfile: true, verify: false }
      })

      expect(result.valid).toBe(true)
      if (!result.valid || result.kind !== 'nostr') {
        return
      }
      if (result.entity.type !== 'npub') {
        return
      }
      const profile = result.entity.data.profile
      expect(profile?.status).toBe('error')
      if (profile?.status === 'error') {
        expect(profile.message).toBe('Invalid profile JSON')
      }
    })

    it('rejects events with bad signatures when verify is true', async () => {
      querySpy.mockResolvedValue([nostrProfileFixtures.badSig])

      const result = await decode(nostrProfileFixtures.npub, {
        nostr: { fetchProfile: true, verify: true }
      })

      expect(result.valid).toBe(true)
      if (!result.valid || result.kind !== 'nostr') {
        return
      }
      if (result.entity.type !== 'npub') {
        return
      }
      const profile = result.entity.data.profile
      expect(profile?.status).toBe('error')
      if (profile?.status === 'error') {
        expect(profile.message).toBe('Invalid event signature')
      }
    })

    it('selects newest event when multiple are returned', async () => {
      querySpy.mockResolvedValue([
        nostrProfileFixtures.oldEvent,
        nostrProfileFixtures.newerEvent,
        nostrProfileFixtures.validEvent
      ])

      const result = await decode(nostrProfileFixtures.npub, {
        nostr: { fetchProfile: true, verify: false }
      })

      expect(result.valid).toBe(true)
      if (!result.valid || result.kind !== 'nostr') {
        return
      }
      if (result.entity.type !== 'npub') {
        return
      }
      const profile = result.entity.data.profile
      expect(profile?.status).toBe('ok')
      if (profile?.status === 'ok') {
        expect(profile.data.name).toBe('newest-alice')
      }
    })

    it.each([
      { hints: ['wss://'], expected: DEFAULT_NOSTR_RELAYS },
      {
        hints: ['wss://bad host', 'wss://relay.example.com'],
        expected: ['wss://relay.example.com']
      }
    ])('ignores the invalid relay hints of an nprofile: $hints', async ({
      hints,
      expected
    }) => {
      querySpy.mockResolvedValue([nostrProfileFixtures.validEvent])

      const nprofile = nprofileEncode({
        pubkey: nostrProfileFixtures.pubkey,
        relays: hints
      })
      const result = await decode(nprofile, { nostr: { fetchProfile: true } })

      expect(result).toMatchObject({
        valid: true,
        entity: { data: { relays: hints, profile: { status: 'ok' } } }
      })
      expect(querySpy.mock.calls[0]?.[0]).toEqual(expected)
    })

    it.each([
      [0, 5000],
      [-1, 5000],
      [Number.NaN, 5000],
      [Number.POSITIVE_INFINITY, 2 ** 31 - 1]
    ])('turns a timeout of %p into %p ms', async (timeout, maxWait) => {
      querySpy.mockResolvedValue([])

      const result = await decode(nostrProfileFixtures.npub, {
        nostr: { fetchProfile: true, timeout }
      })

      expect(result).toMatchObject({
        valid: true,
        entity: { data: { profile: { status: 'not-found' } } }
      })
      expect(querySpy.mock.calls[0]?.[2]).toEqual({ maxWait })
    })

    it('returns error when every relay of the caller is invalid', async () => {
      const result = await decode(nostrProfileFixtures.npub, {
        nostr: { fetchProfile: true, relays: ['wss://', 'not a url'] }
      })

      expect(result).toMatchObject({
        valid: true,
        entity: {
          data: { profile: { status: 'error', message: 'No valid relay URL' } }
        }
      })
      expect(querySpy).not.toHaveBeenCalled()
    })
  })

  describe('Nostr profile fetch (local relay)', () => {
    it('returns timeout when a relay connects and never answers', async () => {
      const closed = Promise.withResolvers<void>()
      const server = serve({
        port: 0,
        fetch: (request, self) =>
          self.upgrade(request) ? undefined : new Response(null),
        websocket: { message: () => undefined, close: () => closed.resolve() }
      })

      try {
        const result = await decode(nostrProfileFixtures.npub, {
          nostr: {
            fetchProfile: true,
            relays: [`ws://localhost:${server.port}`],
            timeout: 500
          }
        })

        expect(result).toMatchObject({
          valid: true,
          entity: { data: { profile: { status: 'timeout' } } }
        })
        await closed.promise
      } finally {
        await server.stop(true)
      }
    })
  })

  describe('Transaction', () => {
    const TXID =
      'a16f3ce4dd5deb92d98ef5cf8afeaf0775ebca408f708b2146c4fb42b41e14be'
    const ESPLORA_TX_JSON = {
      txid: TXID,
      version: 1,
      locktime: 0,
      vin: [
        {
          txid: 'f4184fc596403b9d638783cf57adfe4c75c605f6356fbc91338530e9831e9e16',
          vout: 1,
          prevout: {
            scriptpubkey_type: 'p2pk',
            scriptpubkey_address: undefined,
            value: 5_000_000_000
          },
          sequence: 4_294_967_295,
          is_coinbase: false
        }
      ],
      vout: [
        {
          scriptpubkey_type: 'p2pk',
          scriptpubkey_address: undefined,
          value: 1_000_000_000
        },
        {
          scriptpubkey_type: 'p2pk',
          scriptpubkey_address: undefined,
          value: 3_000_000_000
        }
      ],
      size: 275,
      weight: 1100,
      fee: 0,
      status: {
        confirmed: true,
        block_height: 181,
        block_hash:
          '00000000dc55860c8a29c58d45209318fa9e9dc2c1833a7226d86bc465afc6e5',
        block_time: 1_231_740_133
      }
    }
    const COINBASE_TXID =
      '8c14f0db3df150123e6f3dbbf30f8b955a8249b62ac1d1ff16284aefa3d06d87'
    const COINBASE_TX_JSON = {
      txid: COINBASE_TXID,
      version: 1,
      locktime: 0,
      vin: [
        {
          txid: '0000000000000000000000000000000000000000000000000000000000000000',
          vout: 4_294_967_295,
          prevout: null,
          sequence: 4_294_967_295,
          is_coinbase: true
        }
      ],
      vout: [
        {
          scriptpubkey_type: 'p2pk',
          scriptpubkey_address: undefined,
          value: 5_000_000_000
        }
      ],
      size: 135,
      weight: 540,
      fee: 0,
      status: {
        confirmed: true,
        block_height: 100_000,
        block_hash:
          '000000000003ba27aa200b1cecaad478d2b00432346c3f1f3986da1afd33e506',
        block_time: 1_293_623_863
      }
    }
    const MINER_BLOCK_JSON = {
      extras: { pool: { id: 1, name: 'TestPool', slug: 'testpool' } }
    }

    function mockFetchOk(body: unknown) {
      return spyOn(globalThis, 'fetch').mockResolvedValue(
        new Response(JSON.stringify(body), { status: 200 })
      )
    }

    function mockFetchSequence(bodies: unknown[]) {
      const spy = spyOn(globalThis, 'fetch')
      for (const body of bodies) {
        spy.mockResolvedValueOnce(
          new Response(JSON.stringify(body), { status: 200 })
        )
      }
      return spy
    }

    afterEach(() => {
      ;(
        globalThis.fetch as unknown as { mockRestore?: () => void }
      ).mockRestore?.()
    })

    it('decodes txid offline (no fetch) and echoes it back lowercased', async () => {
      const result = await decode(TXID.toUpperCase())

      expect(result.valid).toBe(true)
      if (!result.valid || result.kind !== 'transaction') {
        return
      }
      expect(result.txid).toBe(TXID)
      expect(result.data).toBeUndefined()
    })

    it('treats non-64-hex strings as non-tx (unknown format)', async () => {
      const result = await decode('zzz_not_a_txid')

      expect(result.valid).toBe(false)
      if (result.valid) {
        return
      }
      expect(result.errorCode).toBe('UNKNOWN_FORMAT')
    })

    it('fetches transaction data when fetch=true and hits default mainnet endpoint', async () => {
      const fetchSpy = mockFetchOk(ESPLORA_TX_JSON)

      const result = await decode(TXID, { transaction: { fetch: true } })

      expect(result.valid).toBe(true)
      if (!result.valid || result.kind !== 'transaction') {
        return
      }
      expect(result.data).toBeDefined()
      expect(result.data?.network).toBe('mainnet')
      expect(result.data?.fee).toBe(0)
      expect(result.data?.totalInput).toBe(5_000_000_000)
      expect(result.data?.totalOutput).toBe(4_000_000_000)
      expect(result.data?.vsize).toBe(275)
      expect(fetchSpy).toHaveBeenCalledTimes(1)
      const url = fetchSpy.mock.calls[0][0] as string
      expect(url).toBe(`https://mempool.space/api/tx/${TXID}`)
    })

    it('uses testnet4 endpoint when network=testnet', async () => {
      const fetchSpy = mockFetchOk(ESPLORA_TX_JSON)

      await decode(TXID, {
        transaction: { fetch: true, network: 'testnet' }
      })

      const url = fetchSpy.mock.calls[0][0] as string
      expect(url).toBe(`https://mempool.space/testnet4/api/tx/${TXID}`)
    })

    it('uses signet endpoint when network=signet', async () => {
      const fetchSpy = mockFetchOk(ESPLORA_TX_JSON)

      await decode(TXID, {
        transaction: { fetch: true, network: 'signet' }
      })

      const url = fetchSpy.mock.calls[0][0] as string
      expect(url).toBe(`https://mempool.space/signet/api/tx/${TXID}`)
    })

    it('uses custom endpoint when provided and strips trailing slash', async () => {
      const fetchSpy = mockFetchOk(ESPLORA_TX_JSON)

      await decode(TXID, {
        transaction: {
          fetch: true,
          endpoint: 'http://localhost:3000/api/'
        }
      })

      const url = fetchSpy.mock.calls[0][0] as string
      expect(url).toBe(`http://localhost:3000/api/tx/${TXID}`)
    })

    it('returns TX_FETCH_ERROR when regtest has no endpoint', async () => {
      const result = await decode(TXID, {
        transaction: { fetch: true, network: 'regtest' }
      })

      expect(result.valid).toBe(false)
      if (result.valid) {
        return
      }
      expect(result.errorCode).toBe('TX_FETCH_ERROR')
    })

    it('decodes coinbase: isCoinbase=true, no prevout, totalInput=0', async () => {
      mockFetchOk(COINBASE_TX_JSON)

      const result = await decode(COINBASE_TXID, {
        transaction: { fetch: true }
      })

      expect(result.valid).toBe(true)
      if (!result.valid || result.kind !== 'transaction') {
        return
      }
      expect(result.data?.inputs[0].isCoinbase).toBe(true)
      expect(result.data?.inputs[0].prevout).toBeUndefined()
      expect(result.data?.totalInput).toBe(0)
    })

    it('fetches miner pool when fetchMiner=true and tx is confirmed', async () => {
      const fetchSpy = mockFetchSequence([ESPLORA_TX_JSON, MINER_BLOCK_JSON])

      const result = await decode(TXID, {
        transaction: { fetch: true, fetchMiner: true }
      })

      expect(result.valid).toBe(true)
      if (!result.valid || result.kind !== 'transaction') {
        return
      }
      expect(result.data?.miner).toEqual({ name: 'TestPool', slug: 'testpool' })
      expect(fetchSpy).toHaveBeenCalledTimes(2)
      const blockUrl = fetchSpy.mock.calls[1][0] as string
      expect(blockUrl).toBe(
        `https://mempool.space/api/v1/block/${ESPLORA_TX_JSON.status.block_hash}`
      )
    })

    it('omits miner when fetchMiner=true and block pool is missing', async () => {
      mockFetchSequence([ESPLORA_TX_JSON, { extras: {} }])

      const result = await decode(TXID, {
        transaction: { fetch: true, fetchMiner: true }
      })

      expect(result.valid).toBe(true)
      if (!result.valid || result.kind !== 'transaction') {
        return
      }
      expect(result.data?.miner).toBeUndefined()
    })

    it('returns TX_NOT_FOUND on 404 from indexer', async () => {
      spyOn(globalThis, 'fetch').mockResolvedValue(
        new Response('Not Found', { status: 404 })
      )

      const result = await decode(TXID, { transaction: { fetch: true } })

      expect(result.valid).toBe(false)
      if (result.valid) {
        return
      }
      expect(result.errorCode).toBe('TX_NOT_FOUND')
    })

    it('returns TX_FETCH_ERROR on non-200/404 indexer response', async () => {
      spyOn(globalThis, 'fetch').mockResolvedValue(
        new Response('Server Error', { status: 500 })
      )

      const result = await decode(TXID, { transaction: { fetch: true } })

      expect(result.valid).toBe(false)
      if (result.valid) {
        return
      }
      expect(result.errorCode).toBe('TX_FETCH_ERROR')
    })

    it('returns TX_TIMEOUT when AbortController fires', async () => {
      spyOn(globalThis, 'fetch').mockImplementation((_url, init) => {
        return new Promise((_resolve, reject) => {
          const signal = (init as RequestInit | undefined)?.signal
          signal?.addEventListener('abort', () => {
            const err = new Error('aborted')
            err.name = 'AbortError'
            reject(err)
          })
        })
      })

      const result = await decode(TXID, {
        transaction: { fetch: true, timeout: 10 }
      })

      expect(result.valid).toBe(false)
      if (result.valid) {
        return
      }
      expect(result.errorCode).toBe('TX_TIMEOUT')
    })

    it('returns TX_TIMEOUT when the response body stalls', async () => {
      // A real server: the abort has to reach the body stream, not just fetch.
      const server = serve({
        port: 0,
        fetch: () =>
          new Response(
            new ReadableStream({
              start(controller) {
                controller.enqueue(new TextEncoder().encode('{"txid":'))
              }
            })
          )
      })

      try {
        const result = await decode(TXID, {
          transaction: { fetch: true, endpoint: server.url.href, timeout: 50 }
        })

        expect(result.valid).toBe(false)
        if (result.valid) {
          return
        }
        expect(result.errorCode).toBe('TX_TIMEOUT')
      } finally {
        await server.stop(true)
      }
    })

    for (const body of [null, {}, []]) {
      it(`returns TX_FETCH_ERROR when the indexer answers ${JSON.stringify(body)}`, async () => {
        mockFetchSequence([body])

        const result = await decode(TXID, { transaction: { fetch: true } })

        expect(result.valid).toBe(false)
        if (result.valid) {
          return
        }
        expect(result.errorCode).toBe('TX_FETCH_ERROR')
      })
    }

    it('keeps the transaction when the miner lookup times out', async () => {
      const abortError = new DOMException('aborted', 'AbortError')
      mockFetchSequence([ESPLORA_TX_JSON]).mockImplementationOnce(
        (_url, init) =>
          new Promise((_resolve, reject) => {
            init.signal.addEventListener('abort', () => reject(abortError))
          })
      )

      const result = await decode(TXID, {
        transaction: { fetch: true, fetchMiner: true, timeout: 10 }
      })

      expect(result.valid).toBe(true)
      if (!result.valid || result.kind !== 'transaction') {
        return
      }
      expect(result.data?.fee).toBe(ESPLORA_TX_JSON.fee)
      expect(result.data?.miner).toBeUndefined()
    })
  })

  describe('Extended keys', () => {
    const cases = [
      extendedKeys.zpub,
      extendedKeys.xpub,
      extendedKeys.xprv,
      extendedKeys.ypub,
      extendedKeys.zprv,
      extendedKeys.Zpub,
      extendedKeys.tpub,
      extendedKeys.vpub,
      extendedKeys.Uprv
    ]

    for (const fixture of cases) {
      it(`should decode ${fixture.type}`, async () => {
        const result = await decode(fixture.valid)

        expect(result.valid).toBe(true)
        if (!result.valid || result.kind !== 'key') {
          return
        }
        expect(result.input).toBe(fixture.valid)
        expect(result.key.type).toBe(fixture.type)
        expect(result.key.scriptType).toBe(fixture.scriptType)
        expect(result.key.network).toBe(fixture.network)
        expect(result.key.isPrivate).toBe(fixture.isPrivate)
      })
    }

    it('should expose full BIP-32 fields for a public key', async () => {
      const fixture = extendedKeys.zpub
      const result = await decode(fixture.valid)

      expect(result.valid).toBe(true)
      if (!result.valid || result.kind !== 'key') {
        return
      }
      expect(result.key.depth).toBe(fixture.depth)
      expect(result.key.parentFingerprint).toBe(fixture.parentFingerprint)
      expect(result.key.childNumber).toBe(fixture.childNumber)
      expect(result.key.index).toBe(0)
      expect(result.key.hardened).toBe(false)
      expect(result.key.chainCode).toBe(fixture.chainCode)
      expect(result.key.key).toBe(fixture.key)
      expect(result.key.fingerprint).toBe(fixture.fingerprint)
    })

    it('should not expose a fingerprint for private keys', async () => {
      const result = await decode(extendedKeys.xprv.valid)

      expect(result.valid).toBe(true)
      if (!result.valid || result.kind !== 'key') {
        return
      }
      expect(result.key.fingerprint).toBeUndefined()
    })

    it('should reject an extended key with a bad checksum', async () => {
      const result = await decode(extendedKeys.invalidChecksum)

      expect(result.valid).toBe(false)
      if (result.valid) {
        return
      }
      expect(result.errorCode).toBe('INVALID_EXTENDED_KEY')
    })
  })

  describe('PSBT', () => {
    it('should decode a BIP-174 creator PSBT (base64)', async () => {
      const fixture = psbts.creator
      const result = await decode(fixture.valid)

      expect(result.valid).toBe(true)
      if (!result.valid || result.kind !== 'psbt') {
        return
      }
      expect(result.data.version).toBe(fixture.version)
      expect(result.data.txVersion).toBe(fixture.txVersion)
      expect(result.data.locktime).toBe(fixture.locktime)
      expect(result.data.inputCount).toBe(fixture.inputCount)
      expect(result.data.outputCount).toBe(fixture.outputCount)
      expect(result.data.totalOutput).toBe(fixture.totalOutput)
      expect(result.data.outputs[0].address).toBe(fixture.outputs[0].address)
      expect(result.data.outputs[0].value).toBe(fixture.outputs[0].value)
      expect(result.data.outputs[1].address).toBe(fixture.outputs[1].address)
      // No UTXO data, so the input value and fee are unknown.
      expect(result.data.totalInput).toBeUndefined()
      expect(result.data.fee).toBeUndefined()
    })

    it('should decode the same PSBT supplied as hex', async () => {
      const { hex } = await import('@scure/base')
      const { base64 } = await import('@scure/base')
      const hexInput = hex.encode(base64.decode(psbts.creator.valid))
      const result = await decode(hexInput)

      expect(result.valid).toBe(true)
      if (!result.valid || result.kind !== 'psbt') {
        return
      }
      expect(result.data.outputCount).toBe(2)
    })

    it('should derive input value and fee from a witness UTXO', async () => {
      const fixture = psbts.withWitnessUtxo
      const result = await decode(fixture.valid)

      expect(result.valid).toBe(true)
      if (!result.valid || result.kind !== 'psbt') {
        return
      }
      expect(result.data.inputs[0].witnessUtxo).toBe(true)
      expect(result.data.inputs[0].value).toBe(fixture.inputValue)
      expect(result.data.totalInput).toBe(fixture.totalInput)
      expect(result.data.totalOutput).toBe(fixture.totalOutput)
      expect(result.data.fee).toBe(fixture.fee)
    })

    it('should read the spent output from a non-witness UTXO', async () => {
      const fixture = psbts.withNonWitnessUtxo
      const result = await decode(fixture.valid)

      expect(result.valid).toBe(true)
      if (!result.valid || result.kind !== 'psbt') {
        return
      }
      const [input] = result.data.inputs
      expect(input.witnessUtxo).toBe(false)
      expect(input.nonWitnessUtxo).toBe(true)
      expect(input.address).toBe(fixture.address)
      expect(input.addressType).toBe('p2wpkh')
      expect(input.scriptPubKeyType).toBe('v0_p2wpkh')
      expect(result.data.totalInput).toBe(fixture.totalInput)
      expect(result.data.fee).toBe(fixture.fee)
    })

    it('should report both UTXO fields when both are present', async () => {
      const fixture = psbts.withBothUtxos
      const result = await decode(fixture.valid)

      expect(result.valid).toBe(true)
      if (!result.valid || result.kind !== 'psbt') {
        return
      }
      const [input] = result.data.inputs
      expect(input.witnessUtxo).toBe(true)
      expect(input.nonWitnessUtxo).toBe(true)
      expect(input.address).toBe(fixture.address)
      expect(result.data.fee).toBe(fixture.fee)
    })

    it('should decode a BIP-370 v2 PSBT', async () => {
      const fixture = psbts.v2
      const result = await decode(fixture.valid)

      expect(result.valid).toBe(true)
      if (!result.valid || result.kind !== 'psbt') {
        return
      }
      expect(result.data.version).toBe(2)
      expect(result.data.inputs[0].txid).toBe(fixture.txid)
      expect(result.data.outputCount).toBe(fixture.outputCount)
      expect(result.data.fee).toBe(fixture.fee)
    })

    it('should decode a v2 silent payment output without a script', async () => {
      const fixture = psbts.v2SilentPayment
      const result = await decode(fixture.valid)

      expect(result.valid).toBe(true)
      if (!result.valid || result.kind !== 'psbt') {
        return
      }
      expect(result.data.totalOutput).toBe(fixture.totalOutput)
      expect(result.data.outputs[0].address).toBeUndefined()
      expect(result.data.outputs[0].scriptPubKeyType).toBe('unknown')
    })

    for (const { field, psbt } of psbts.v2MissingField) {
      it(`should reject a v2 PSBT missing its ${field}`, async () => {
        const result = await decode(psbt)

        expect(result.valid).toBe(false)
        if (result.valid) {
          return
        }
        expect(result.errorCode).toBe('INVALID_PSBT')
        expect(result.errorMessage).toContain(field)
      })
    }

    it('should encode output addresses for the requested network', async () => {
      const result = await decode(psbts.creator.valid, {
        psbt: { network: 'testnet' }
      })

      expect(result.valid).toBe(true)
      if (!result.valid || result.kind !== 'psbt') {
        return
      }
      const first = result.data.outputs[0].address ?? ''
      expect(first.startsWith('m') || first.startsWith('n')).toBe(true)
    })

    it('should reject a malformed PSBT', async () => {
      const result = await decode(psbts.invalid)

      expect(result.valid).toBe(false)
      if (result.valid) {
        return
      }
      expect(result.errorCode).toBe('INVALID_PSBT')
    })
  })
})
