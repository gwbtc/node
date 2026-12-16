# node

The `%node` desk: `%bitcoin-client`, a Bitcoin light client, and its explorer.

## Build

```sh
zig build                          # assemble the desk in zig-out/
zig build -Ddesk=/path/to/pier/node  # then replace a mounted desk with it
```

`/desk` holds `%node`'s Bitcoin data model, which other desks import from
here through their own `build.zig`:

- `/sur/bitcoin/common.hoon`: transactions, blocks, `$network`, `$block-id`
- `/sur/bitcoin/network.hoon`: P2P messages
- `/sur/bitcoin/client.hoon`: the `%bitcoin-client` API
- `/sur/bitcoin/wallet.hoon`: addresses, BIP32 keys, PSBTs
- `/lib/bitcoin/*.hoon` and `/lib/bip/*.hoon`: serialization, BIP158
  filters, addresses, script, taproot, BIP173 and BIP174

Chain types hold bytes as `$hexb`, first wire byte low; wallet and script
code holds them as `$byts`, first byte high. `+hexb-to-byts` and
`+byts-to-hexb` in `/lib/bitcoin/utils.hoon` convert.

`build.zig` adds `/lib/bip32.hoon` from `gwbtc/urbit` at a pinned commit.
