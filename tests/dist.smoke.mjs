// Loads the built package through its own `exports` map with plain Node, the
// way a consumer does after `npm install`. Bun resolves extensionless and
// directory imports and strips TypeScript from node_modules, so `bun test`
// cannot catch a dist that Node refuses to load (see issue #13).
// Run with `bun run test:dist`, after a build.
import { decode } from 'bitcoin-decoder'

const cases = [
  ['1111111111111111111114oLvT2', 'payment'],
  ['bitcoin:bc1qar0srrr7xfkvy5l643lydnw9re59gtzzwf5mdq?amount=0.001', 'payment']
]

for (const [input, expectedKind] of cases) {
  const result = await decode(input)
  if (!result.valid || result.kind !== expectedKind) {
    throw new Error(
      `dist smoke test: ${input} -> ${JSON.stringify(result)}, expected kind ${expectedKind}`
    )
  }
}
