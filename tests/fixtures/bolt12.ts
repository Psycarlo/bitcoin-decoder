export const bolt12Offers = {
  mainnet: {
    valid:
      'lno1pqps7sjqpgz9getnwsgwuquxfmcztl0gldv8mxy3sm8x5jscdz27u39fy6luxu8zcdn9j73l3upsh07rk5jt5kkev5xadp5d3hulrgyv0m3u4h20h2gz7tzntd45huszqgxxjs85lxz5rc0r3uwfrwgk92pp2a5rdpx9cjrjvjhqyc5x5dkyvqpnclwrc8k5z8atcvvptlwv9dty80qt7378lxt0nhpezz8m9zxzulxftqf399m279led8889uy3rssvlwgmwqpfvg8m5qksdsz8pnhhyvlcgkplzvngwftzjd32qps35mql888hd6sqx2g5k9al75w4p4apqa9gay0gwsquw2pjaqhvuvvmws7k5wan4fae3c3tnt33qh85lekwevhqvaqw5nk2hc',
    metadata: {
      description: 'Test'
    }
  },
  testnet: {},
  signet: {},
  regtest: {},
  // Malformed offers from the BOLT12 spec's test vectors (offers-test.json).
  malformed: [
    { name: 'empty', offer: 'lno1' },
    { name: 'truncated at type', offer: 'lno1pg' },
    { name: 'truncated in length', offer: 'lno1pt7s' },
    { name: 'truncated after length', offer: 'lno1pgpq' },
    { name: 'truncated in description', offer: 'lno1pgpyz' },
    { name: 'length of 8 bytes', offer: 'lno1ptlsqqqqqqqqqqqpgy' }
  ]
}
