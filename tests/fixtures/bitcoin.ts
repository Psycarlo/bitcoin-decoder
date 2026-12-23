export const bitcoinAddresses = {
  mainnet: {
    p2pkh: {
      valid: '1111111111111111111114oLvT2',
      invalid: {
        checksum: '1111111111111111111114oLvT0',
        length: '111111111116xtCH8'
      }
    },
    p2sh: {
      valid: '31h1vYVSYuKP6AhS86fbRdMw9XHieotbST',
      invalid: {
        checksum: '31h1vYVSYuKP6AhS86fbRdMw9XHieotbSo'
      }
    },
    p2wpkh: {
      valid: '',
      invalid: {
        programLength: 'bc1qqqqqqqqqqqqqqqqqqqqqqqqqqqv8de0q'
      }
    },
    p2wsh: {
      valid: 'bc1qrp33g0q5c5txsp9arysrx4k6zdkfs4nce4xj0gdcccefvpysxf3qccfmv3'
    },
    p2tr: {
      valid: 'bc1p00000000xxxhdqfw0zgkc0h00u9702naqf3k98kw554epmmkannqlvr5n0',
      uppercase:
        'BC1P00000000XXXHDQFW0ZGKC0H00U9702NAQF3K98KW554EPMMKANNQLVR5N0',
      invalid: {
        checksum:
          'bc1p00000000xxxhdqfw0zgkc0h00u9702naqf3k98kw554epmmkannqlvr5n1',
        programLength: 'bc1pqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqmmente'
      }
    },
    futureWitness: {
      v2: 'bc1zw508d6qejxtdg4y5r3zarvaryvaxxpcs',
      v15: 'bc10qyp40l5u7z6zvx055lnyxrqnl3wkwcpjpdtsmkx9mq',
      v15Uppercase: 'BC10QYP40L5U7Z6ZVX055LNYXRQNL3WKWCPJPDTSMKX9MQ',
      v16: 'bc1sw50qgdz25j'
    }
  },
  testnet: {
    p2pkh: {
      valid: 'mfWxJ45yp2SFn7UciZyNpvDKrzbhyfKrY8',
      invalid: {
        checksum: 'mfWxJ45yp2SFn7UciZyNpvDKrzbhyfKrY7'
      }
    },
    p2sh: {
      valid: '2MsFDzHRUAMpjHxKyoEHU3aMCMsVtMqs1PV',
      invalid: {
        checksum: '2MsFDzHRUAMpjHxKyoEHU3aMCMsVtMqs1PT'
      }
    },
    p2wpkh: {
      valid: 'tb1qur637t05mfk6483kpxtvqufxdz54mg0et6hs8n',
      uppercase: 'TB1QUR637T05MFK6483KPXTVQUFXDZ54MG0ET6HS8N',
      invalid: {
        checksum: 'tb1qur637t05mfk6483kpxtvqufxdz54mg0et6hs8d'
      }
    },
    p2wsh: {},
    p2tr: {
      valid: 'tb1p0000ctmd96wsfakv098sxm9vmm9nu4zjadw8fw84j3zt8fa0kmzqpyqkc8',
      uppercase:
        'TB1P0000CTMD96WSFAKV098SXM9VMM9NU4ZJADW8FW84J3ZT8FA0KMZQPYQKC8',
      issue6: 'TB1PWQJCRXKP6Q2WDYVFRSJ5DKY9RLUAR99M6JEJ4NCKCPJ9C56TYVVQASAYDG',
      invalid: {
        checksum:
          'tb1p0000ctmd96wsfakv098sxm9vmm9nu4zjadw8fw84j3zt8fa0kmzqpyqkc7'
      }
    },
    futureWitness: { v2: 'tb1zw508d6qejxtdg4y5r3zarvaryv5p829g' }
  },
  signet: {
    p2pkh: {
      valid: {
        m: 'mfWxJ45yp2SFn7UciZyNpvDKrzbhyfKrY8',
        n: 'n1112uCfL9kZTLSPCFUPb2n6rcM2bH5fgp'
      },
      invalid: 'mfWxJ45yp2SFn7UciZyNpvDKrzbhyfKrY7'
    },
    p2sh: {
      valid: '2MsFGdp8z5FD49fDu8teN12xMgr9697A62w',
      invalid: '2MsFGdp8z5FD49fDu8teN12xMgr9697A62f'
    },
    p2wpkh: {},
    p2wsh: {},
    p2tr: {
      valid: 'tb1p000020hlv9gcu70xuzzp0umrapl25489x5c4kyja6jznypanjyhqgz3rzw',
      invalid: 'tb1p000020hlv9gcu70xuzzp0umrapl25489x5c4kyja6jznypanjyhqgz3rzz'
    }
  },
  regtest: {
    p2pkh: {
      valid: {
        m: 'mnMWQXeANLiFGrqUy7daap8ESAKwsksgFR',
        n: 'myRR9KtA2h9nkTiygRoL6T983s8dG6XUHJ'
      }
    },
    p2sh: {
      valid: '2N22oYH5ocP5L9ebTGGHh8tHf6cnBCqxrAn'
    },
    p2wpkh: {
      valid: 'bcrt1qdfvpr5kj8wfm8ee8jhkhfux9dwp66cavld2nqe',
      uppercase: 'BCRT1QDFVPR5KJ8WFM8EE8JHKHFUX9DWP66CAVLD2NQE'
    },
    p2wsh: {
      valid: 'bcrt1qed5wxnx0spa94c8cq9aqfem5ky3cqps5kqnpjs24t69ejvcqhrvsyezduv',
      uppercase:
        'BCRT1QED5WXNX0SPA94C8CQ9AQFEM5KY3CQPS5KQNPJS24T69EJVCQHRVSYEZDUV'
    },
    p2tr: {
      valid: 'bcrt1pspfm8tpmp66sj3783k5n4el99j69my3qpfd8c9aczftx7jttpk5qp7earw',
      uppercase:
        'BCRT1PSPFM8TPMP66SJ3783K5N4EL99J69MY3QPFD8C9ACZFTX7JTTPK5QP7EARW'
    },
    futureWitness: { v2: 'bcrt1zw508d6qejxtdg4y5r3zarvaryv2wuatf' }
  }
}
