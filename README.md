# node

The `%node` desk: `%bitcoin-client`, a Bitcoin light client, and its explorer.

## Build

```sh
zig build                          # assemble the desk in zig-out/
zig build -Ddesk=/path/to/pier/node  # then replace a mounted desk with it
```

`/desk` does not build alone. `build.zig` adds the Bitcoin types `%node` shares
with `%gw-btc` (`/sur/bitcoin-common.hoon`, `/sur/bitcoin-network.hoon` and
`/sur/light-client.hoon`), fetched from `gwbtc/groundwire` at a pinned commit.
Change those types in `gwbtc/groundwire`, then bump the commit in `build.zig`.
