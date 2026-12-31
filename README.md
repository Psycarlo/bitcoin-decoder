![bitcoin-decoder](https://github.com/Psycarlo/bitcoin-decoder/blob/main/hero.png)

<p align="center">
  <a href="https://bitcoin.psycarlo.com" target="_blank" rel="noopener"><img src="https://www.shieldcn.dev/badge/Homepage-link-2563eb.svg?variant=branded&size=sm&theme=amber&mode=light&color=27272a" alt="Homepage" /></a>
  <img src="https://www.shieldcn.dev/npm/bitcoin-decoder.svg?variant=secondary&size=sm" alt="npm Version" />
  <img src="https://www.shieldcn.dev/github/license/Psycarlo/bitcoin-decoder.svg?variant=ghost&size=sm" alt="License" />
</p>

## Installation

```bash
npm install bitcoin-decoder
```

## Quick Start

```typescript
import { decode } from "bitcoin-decoder";

const result = await decode("1111111111111111111114oLvT2");
```

## Privacy

`decode` works offline by default. Three lookups are opt-in. Each one shows your IP, and what you look up, to the server that it asks:

| Option | Server |
| --- | --- |
| `opts.lightning.resolve` | The host of the Lightning address (also inside BIP-321 URIs) or LNURL |
| `opts.transaction.fetch` | mempool.space, or your own with `opts.transaction.endpoint` |
| `opts.nostr.fetchProfile` | Public relays, or your own with `opts.nostr.relays` |

`wellKnown` always contacts the host.

Without `opts.lightning.resolve`, `valid` only means well formed: a Lightning address may not exist, and an LNURL may be for a login or a withdrawal. The destination has the `host` and `url` that paying it contacts first, so an app can show them before it asks. With `resolve`, it also has the `payRequest`:

```typescript
const result = await decode("user@example.com");
// destination: { type: "lnaddress", host: "example.com", url: "https://example.com/.well-known/lnurlp/user", ... }

const resolved = await decode("user@example.com", { lightning: { resolve: true } });
// destination: { ..., payRequest: { callback, minSendable, maxSendable, ... } }
```

## Features

See [FEATURES.md](FEATURES.md) for the full list of supported formats.

## Contributing

Thinking of opening a pull request? See our [contribution guide](CONTRIBUTING.md) for dependencies, style guidelines, and code hygiene expectations.

## License

Released under the **MIT** license.
