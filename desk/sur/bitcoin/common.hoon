::  sur/bitcoin/common.hoon
::
::  Bitcoin consensus data: transactions, blocks and the atoms inside
::  them.  %node defines these; %gw-btc imports this file, pinned by
::  commit, through its build.zig.
::
::  a $hexb holds bytes in wire order: the first byte on the wire is
::  the LOW byte of .dat, as in an $octs.  this is the order
::  /lib/bitcoin/serialization.hoon reads and writes.  wallet and
::  script code in /lib/bitcoin/utils.hoon keeps the other order, a
::  $byts with the first byte HIGH; +hexb-to-byts:bitcoin-utils
::  converts between them.
::
|%
::  $hexb: a byte string, first wire byte low
+$  hexb  [wid=@ud dat=@ux]
::
::  $network: the chains %node can follow
+$  network
  $?  %mainnet
      %regtest
  ==
::
+$  block-height   @ud
+$  block-hash     @ux
+$  txid           @ux
+$  wtxid          @ux
+$  vout           @ud
+$  outpoint       [=txid =vout]
+$  script-sig     hexb
+$  script-pubkey  hexb
+$  script-hash    @ux
+$  weight         @ud
+$  sats           @ud
+$  fee            sats
::
::  $block-id: a block by hash and height
::
::    hash first, so the noun matches the [hax num] pair %gw-btc kept
::    in its state before this type existed.
::
+$  block-id  [=block-hash =block-height]
::
+$  transaction
  $:  version=@ux
      flag=@ud
      inputs=(list transaction-input)
      outputs=(list transaction-output)
      locktime=@ud
  ==
+$  transaction-input
  $:  =txid
      =vout
      =script-sig
      sequence=@ux
      witness=witness-stack
  ==
+$  transaction-output
  $:  value=sats
      =script-pubkey
  ==
+$  witness-stack        (list hexb)
+$  transaction-witness  (list witness-stack)
::
::  $tx: a transaction with its txid, which it does not carry itself
+$  tx  [id=txid transaction]
::
+$  chainwork  @ux
::
+$  block-headers
  %+  map
      block-hash
  $:  =block-height
      =chainwork
      =block-header
  ==
+$  block-header
  $:  version=@ux
      previous-block-hash=@ux
      merkle-root=@ux
      time=@ud
      bits=@ux
      nonce=@ux
  ==
::
+$  block
  $:  block-header
      txs=(list transaction)
  ==
::
+$  merkle-block
  $:  block-header
      partial-merkle-tree
  ==
+$  partial-merkle-tree
  $:  total-txs=@ud
      hashes=(list @ux)
      flags=(list flag)
  ==
::
--

