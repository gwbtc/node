# node

The `%node` desk: `%bitcoin-client`, a Bitcoin light client, and its explorer.

## Install

`/desk` is the whole desk: copy it into a mounted desk and commit.

```sh
cp -r desk/* /path/to/pier/node/
```

`/desk` also holds `%node`'s Bitcoin data model, which other desks import from
here:

- `/sur/bitcoin/common.hoon`: transactions, blocks, `$network`, `$block-id`
- `/sur/bitcoin/network.hoon`: P2P messages
- `/sur/bitcoin/client.hoon`: the `%bitcoin-client` API
- `/sur/bitcoin/wallet.hoon`: addresses, BIP32 keys, PSBTs
- `/lib/bitcoin/*.hoon` and `/lib/bip/*.hoon`: serialization, BIP158
  filters, addresses, script, taproot, BIP173 and BIP174

Chain types hold bytes as `$hexb`, first wire byte low; wallet and script
code holds them as `$byts`, first byte high. `+hexb-to-byts` and
`+byts-to-hexb` in `/lib/bitcoin/utils.hoon` convert.

`/lib/bip32.hoon` is vendored from `gwbtc/urbit`'s `pkg/base-dev` at
`4ffe4db`, for the address tests.
