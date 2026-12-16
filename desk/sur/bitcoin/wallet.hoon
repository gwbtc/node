::  sur/bitcoin/wallet.hoon
::
::  Bitcoin keys, addresses and PSBTs, over the chain types in
::  sur/bitcoin/common.hoon.  byte strings here are $byts, first byte
::  high, the order the address, script and BIP libraries work in.
::
/-  *bitcoin-common
|%
::  $bits: a bit string, first bit high
+$  bits  [wid=@ud dat=@ub]
::
+$  xpub    @ta
+$  vbytes  @ud
::
::  $address: a base58 or bech32 address
+$  address
  $%  [%base58 @uc]
      [%bech32 cord]
  ==
::
::  $hdkey: a BIP32 key and the path that derived it
::
::    .fprint is the master key's fingerprint, .bipt the BIP44/49/84
::    purpose, .chyg the change branch (0 receive, 1 change) and .idx
::    the address index.
::
+$  hdkey   [=fprint pubkey=byts =network =bipt =chyg =idx]
+$  fprint  byts
+$  bipt    ?(%44 %49 %84)
+$  chyg    ?(%0 %1)
+$  idx     @ud
::
::  $utxo: an unspent output the wallet holds
+$  utxo  [=vout =txid height=@ value=sats recvd=(unit @da)]
::
::  +psbt: BIP174 partially signed transactions
++  psbt
  |%
  +$  base64  cord
  +$  in      [=utxo rawtx=byts =hdkey]
  +$  out     [=address hk=(unit hdkey)]
  +$  target  ?(%input %output)
  +$  keyval  [key=byts val=byts]
  +$  map     (list keyval)
  --
--
