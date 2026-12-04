import { defineConfig } from 'tsdown'

export default defineConfig({
  entry: ['src/index.ts'],
  format: 'esm',
  platform: 'neutral',
  dts: true,
  clean: true,
  deps: {
    // bip-321 publishes raw TypeScript, which Node refuses to load from
    // node_modules, so it is inlined. Its own runtime deps are listed in
    // `dependencies` and stay external.
    onlyBundle: ['bip-321']
  }
})
