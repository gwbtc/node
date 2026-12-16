/-  *bitcoin-client,
    b-net=bitcoin-network
/+  b-val=bitcoin-validation,
    b-ser=bitcoin-serialization,
    b-fil=bitcoin-compact-block-filters
|%
+$  earth-peers  (map earth-address earth-peer-state)
+$  earth-peer-state
  $:  got-version=_|
      wtxidrelay=_|
      handshake-done=_|
      starting-height=block-height
      =services:b-net
      connection-opened=time
      =last-heard
      =ping-average
      =outbound-ping
      buffer=hexb
  ==
+$  outbound-ping  (unit [=time nonce=@ux])
::
+$  pending-block-hash-reqs    (jug block-hash pending-block-hash-req)
+$  pending-block-height-reqs  (jug block-height pending-block-height-req)
+$  pending-block-hash-req
  $%  [%block-filter ~]
      [%block ~]
      [%transaction =txid]
  ==
+$  pending-block-height-req
  $%  [%block-header ~]
      [%filter-header ~]
      [%block-filter ~]
      [%block ~]
  ==
::
+$  header-sync-req
  %-  unit
  $:  who=earth-address
      when=time
      for=?(%filter-header %block-header)
      at=block-hash
  ==
::
+$  tx-inv-broadcast-queue  (list transaction)
+$  tx-broadcast-cache      (map txid transaction)
::
+$  best-block  [=block-hash =block-height =chainwork]
+$  bh-index    ((mop block-height block-hash) lth)
::
+$  best-filter-header  [=block-height =block-hash]
+$  filter-headers      (map block-hash filter-header:b-fil)
+$  filter-cache        (map block-height filter:b-fil)
::
+$  block-cache         (map block-height block)
::
+$  state-3
  $:  =network:b-net
      =protocol-version:b-net
      =services:b-net
      =config
      =earth-peers
      =earth-addresses
      =earth-blacklist
      next-blacklist-timer=time
      =pending-block-hash-reqs
      =pending-block-height-reqs
      =header-sync-req
      =tx-inv-broadcast-queue
      =tx-broadcast-cache
      =best-block
      =bh-index
      =best-filter-header
      =filter-headers
      =filter-cache
      =block-headers
      =block-cache
      activate-mempool=_|
      next-mempool-timer=time
      =mempool
  ==
::
+$  state-2
  $:  =network:b-net
      =protocol-version:b-net
      =services:b-net
      =config
      =earth-peers
      =earth-addresses
      =earth-blacklist
      next-blacklist-timer=time
      =pending-block-hash-reqs
      =pending-block-height-reqs
      =header-sync-req
      =tx-inv-broadcast-queue
      =tx-broadcast-cache
      =best-block
      =bh-index
      =best-filter-header
      =filter-headers
      =filter-cache
      =block-headers
      =block-cache
  ==
::
++  state-1
  =<  state
  |%
  +$  state
    $:  =network:b-net
        =protocol-version:b-net
        =services:b-net
        config=*
        =earth-peers
        =earth-addresses
        =earth-blacklist
        =pending-block-hash-reqs
        pending-block-height-reqs=pending-block-height-reqs:state-0
        =header-sync-req
        =tx-inv-broadcast-queue
        =tx-broadcast-cache
        =best-block
        =bh-index
        =best-filter-header
        =filter-headers
        =filter-cache
        =block-headers
        =block-cache
    ==
  +$  filter-cache  [size=@ud dat=(map block-hash filter:b-fil)]
  +$  block-cache   [size=@ud dat=(map block-hash hexb)]
  --
::
++  state-0
  =<  state
  |%
  +$  state
    $:  =network:b-net
        =protocol-version:b-net
        =services:b-net
        net-params=*
        =earth-peers
        =earth-addresses
        =blacklist
        =pending-block-hash-reqs
        =pending-block-height-reqs
        =header-sync-req
        =tx-inv-broadcast-queue
        =tx-broadcast-cache
        =best-block
        =bh-index
        =best-filter-header
        =filter-headers
        =filters
        =block-headers
    ==
  +$  earth-peers  (map earth-address earth-peer-state)
  +$  earth-peer-state
    $:  handshake-done=_|
        wtxidrelay=_|
        starting-height=block-height
        =services:b-net
        connection-opened=time
        =last-heard
        =ping-average
        =outbound-ping
        buffer=hexb
    ==
  +$  blacklist  (map earth-address time)
  +$  earth-addresses  (map earth-address earth-address-info)
  +$  earth-address-info
    $:  =address-provenance
        =last-heard
        =services:b-net
        =ping-average
    ==
  +$  filters  (map block-hash filter:b-fil)
  +$  pending-block-height-reqs
    %+  jug  block-height
    $%  [%block-header ~]
        [%block-filter ~]
        [%block ~]
    ==
  --
+$  state-n
  $%  [%3 state-3]
      [%2 state-2]
      [%1 state-1]
      [%0 state-0]
  ==
+$  card  card:agent:gall
--
::
=+  [%3 *state-3]
=*  state  -
=>
::
|_  [=bowl:gall cards=(list card)]
++  cor   .
++  abet  :-  (flop cards)  state
++  emit  |=  =card  cor(cards [card cards])
++  emil  |=  caz=(list card)  cor(cards (welp (flop caz) cards))
::
++  poke
  |=  [mak=mark vaz=vase]
  ^+  cor
  ?>  =(src.bowl our.bowl)
  ?:  ?=(%log-info mak)
  ::
    ~&       [%network network]
    ~&       [%services services]
    ~&       [%protocol-version protocol-version]
    ~&       [%config config]
    ~&  >    [%is-synced is-fully-synced]
    ~&  >    [%best-block best-block]
    ~&  >    [%bh-index ~(wyt in bh-index)]
    ~&  >    [%headers ~(wyt in block-headers)]
    ~&  >>   [%best-filter-header best-filter-header]
    ~&  >>   [%filter-headers ~(wyt in filter-headers)]
    ~&  >>>  [%pending-block-hash-reqs pending-block-hash-reqs]
    ~&  >>>  [%pending-block-height-reqs pending-block-height-reqs]
    ~&  >>>  [%tx-inv-broadcast-queue (lent tx-inv-broadcast-queue)]
    ~&  >>>  [%tx-broadcast-cache ~(wyt in tx-broadcast-cache)]
    ~&   >   [%earth-addresses ~(wyt in earth-addresses)]
    ~&   >   [%earth-blacklist ~(wyt in earth-blacklist)]
    ~&   >   [%total-earth-peers ~(wyt in earth-peers)]
    ~&   >   [%live-earth-peers (lent (skim ~(tap by earth-peers) |=([k=earth-address v=earth-peer-state] handshake-done.v)))]
    ~&   >   [%priority-peers get-priority-peer-count]
    ~&  >>   [%filter-cache ~(wyt in filter-cache)]
    ~&  >>   [%block-cache ~(wyt in block-cache)]
    ~&  >>>  [%mempool activate-mempool ~(wyt in mempool)]
    cor
  ::
  ?:  ?=(%bitcoin-client-connect-peer mak)          :: TODO: remove this once the boot script no longer needs it
    =/  erp  !<(earth-address vaz)
    %+  poke
        %bitcoin-client-action
    !>
    ^-  bitcoin-client-action
    :-  %connect-peer
        erp
  ::
  ?.  ?=(%bitcoin-client-action mak)  ~|(bad-poke/mak !!)
  =/  act  !<(bitcoin-client-action vaz)
  ?-  -.act
  ::
      %broadcast-transaction
    =*  txn  p.act
    ?:  .?(tx-inv-broadcast-queue)
      %_  cor
          tx-inv-broadcast-queue  (snoc tx-inv-broadcast-queue txn)
      ==
    ?.  have-live-peers
      =.  tx-inv-broadcast-queue  txn^~
      %-  emit
          set-tx-inv-broadcast-queue-timer
    %-  broadcast-tx-inv
        txn
  ::
      %connect-peer
    =*  erp  p.act
    ?.  ?|  ?=(%ipv4 net-id.erp)
            ?=(%ipv6 net-id.erp)
        ==
      ~&  >>>  [%need-ipv4-or-ipv6 erp]
      !!
    =.  cor  (add-address-from-userspace erp)
    ?:  (~(has by earth-peers) erp)
      ~&  >>  [%already-connected erp]
      cor
    %-  connect-to-peer
        erp
  ::
      %disconnect-peer
    =*  erp  p.act
    %^  disconnect-peer  &
        ~
        erp
  ::
      %ban-peer
    =*  erp  earth-address.p.act
    =/  ban  [reason.p.act expiration.p.act]
    ?:  (~(has by earth-peers) erp)
      %^  disconnect-peer  &
          ban
          erp
    %+  blacklist-address
        erp
        ban
  ::
      %unban-peer
    =*  erp  p.act
    ?.  (~(has by earth-blacklist) erp)  cor
    =.  earth-blacklist  (~(del by earth-blacklist) erp)
    =.  cor
      %-  emit
      %-  ~(blacklist make-update ~)
      :-  %del
          erp
    %-  add-address-from-userspace
        erp
  ::
      %add-address
    =*  erp  p.act
    %-  add-address-from-userspace
        erp
  ::
      %del-address
    =*  erp  p.act
    =?  cor  (~(has by earth-peers) erp)
      %^  disconnect-peer  &
          ~
          erp
    %-  del-address
        erp
  ::
      %configure
    =/  old-config  config
    |-
    ?~  p.act
      ?:  =(old-config config)  cor
      %-  emit
      %~  config
          make-update
          ~
    =*  fig  i.p.act
    =.  cor
      ?-  -.fig
      ::
          %verb                   cor(verb.config p.fig)
          %target-addresses       cor(target-addresses.config p.fig)
          %target-priority-peers  cor(target-priority-peers.config p.fig)
          %target-peers
        ?:  (lte p.fig target-peers.config)
          %_  cor
              target-peers.config  p.fig
          ==
        =.  target-peers.config  p.fig
        connect-to-more-peers
      ::
          %filter-cache-range
        ?:  (gte p.fig filter-cache-range.config)
          %_  cor
              filter-cache-range.config  p.fig
          ==
        ?:  =(0 p.fig)
          %_  cor
              filter-cache-range.config  p.fig
              filter-cache               ~
          ==
        =/  het  (sub block-height.best-block (dec filter-cache-range.config))
        =/  num  (sub filter-cache-range.config p.fig)
        |-
        ?:  =(0 num)
          %_  cor
              filter-cache-range.config  p.fig
          ==
        %=  $
            num           (dec num)
            het           +(het)
            filter-cache  (~(del by filter-cache) het)
        ==
      ::
          %block-cache-range
        ?:  (gte p.fig block-cache-range.config)
          %_  cor
              block-cache-range.config  p.fig
          ==
        ?:  =(0 p.fig)
          %_  cor
              block-cache-range.config  p.fig
              block-cache               ~
          ==
        =/  het  (sub block-height.best-block (dec block-cache-range.config))
        =/  num  (sub block-cache-range.config p.fig)
        |-
        ?:  =(0 num)
          %_  cor
              block-cache-range.config  p.fig
          ==
        %=  $
            num          (dec num)
            het          +(het)
            block-cache  (~(del by block-cache) het)
        ==
      ::
          %mempool
      ?:  =(activate-mempool p.fig)  cor
      =.  activate-mempool  p.fig
      =.  cor  refresh-peers
      %-  emit
      %~  mempool-is-active  make-update  ~
      ::
          %mempool-max-txs
      =.  mempool-max-txs.config  p.fig
      =/  mem  ~(tap by mempool)
      =/  siz  (lent mem)
      ?:  (lte siz p.fig)  cor
      =/  kil  (sub siz p.fig)
      =^  del  mempool
        =.  mem
          %+  sort  mem
          |=  [a=[k=wtxid v=mempool-entry] b=[k=wtxid v=mempool-entry]]
          %+  lth
              time.v.a
              time.v.b
        :_  (~(gas by *^mempool) (slag kil mem))
        %-  silt
        %+  turn  (scag kil mem)
        |=  [wtx=wtxid mempool-entry]
        :-  wtx
            %evicted
      %-  emit
      %-  res:~(mempool make-update ~)
      :-  %del
          del
      ::
      ==
    %=  $
        p.act  t.p.act
    ==
  ::
  ==
::
++  peek
  |=  poe=(pole @ta)
  ^-  (unit (unit cage))
  ?>  =(src.bowl our.bowl)
  ?+  poe  ~
  ::
      [%x %config ~]
    :+  ~  ~
    :-  %bitcoin-client-update
    !>
    ^-  bitcoin-client-update
    :-  %config
        config
  ::
      [%x %network ~]
    :+  ~  ~
    :-  %bitcoin-client-network
    !>  network
  ::
      [%x %is-synced ~]
    :+  ~  ~
    :-  %bitcoin-client-update
    !>
    ^-  bitcoin-client-update
    :-  %is-synced
        is-fully-synced
  ::
      [%x %best-block ~]
    :+  ~  ~
    :-  %bitcoin-client-update
    !>
    ^-  bitcoin-client-update
    :-  %best-block
    :+  %new
        block-height.best-block
        block-hash.best-block
  ::
      [%x %best-filter-header ~]
    :+  ~  ~
    :-  %bitcoin-client-update
    !>
    ^-  bitcoin-client-update
    :-  %best-filter-header
        best-filter-header
  ::
      [%x %block-header %hash block-hash=@ta ~]
    =/  haz  (slav %ux block-hash.poe)
    =/  dat
      =/  hed  (~(get by block-headers) haz)
      ?~  hed  ~
      ?.  (main-chain-has-hash-at-height haz block-height.u.hed)  ~
      :_  block-header.u.hed
      %:  make-block-info
          block-height.u.hed
          haz
          chainwork.u.hed
      ==
    :+  ~  ~
    :-  %bitcoin-client-update
    !>
    ^-  bitcoin-client-update
    :-  %block-header-by-hash
        dat
  ::
      [%x %block-header %height block-height=@ta ~]
    =/  het  (slav %ud block-height.poe)
    =/  haz  (get:on-bh-index bh-index het)
    ?~  haz  ~^~
    =/  hed  (~(get by block-headers) u.haz)
    ?~  hed  ~^~
    =/  dat
      :_  block-header.u.hed
      %:  make-block-info
          het
          u.haz
          chainwork.u.hed
      ==
    :+  ~  ~
    :-  %bitcoin-client-update
    !>
    ^-  bitcoin-client-update
    :-  %block-header-by-height
        dat
  ::
      [%x %filter-header %hash block-hash=@ta ~]
    =/  haz  (slav %ux block-hash.poe)
    =/  fed  (~(get by filter-headers) haz)
    :+  ~  ~
    :-  %bitcoin-client-update
    !>
    ^-  bitcoin-client-update
    :-  %filter-header-by-hash
    ?~  fed
        ~
        u.fed
  ::
      [%x %filter-header %height block-height=@ta ~]
    =/  het  (slav %ud block-height.poe)
    =/  haz  (get:on-bh-index bh-index het)
    ?~  haz  ~^~
    =/  fed  (~(get by filter-headers) u.haz)
    ?~  fed  ~^~
    :+  ~  ~
    :-  %bitcoin-client-update
    !>
    ^-  bitcoin-client-update
    :-  %filter-header-by-height
        u.fed
  ::
      [%x %peers ~]
    :+  ~  ~
    :-  %bitcoin-client-update
    !>
    ^-  bitcoin-client-update
    :-  %peers
    :-  %all
    %-  ~(urn by earth-peers)
    |=  [erp=earth-address erd=earth-peer-state]
    %-  make-earth-peer-info
        erd
  ::
  ==
::
++  watch
  |=  poe=(pole @ta)
  ^+  cor
  ?>  =(src.bowl our.bowl)
  ?+  poe  !!
  ::
      [%config ~]
    %-  emit
    %~  config  make-update  ~^src.bowl
  ::
      [%is-synced ~]
    %-  emit
    %~  is-synced  make-update  ~^src.bowl
  ::
      [%best-block ~]
    %-  emit
    %-  ~(best-block make-update ~^src.bowl)
    :+  %new
        block-height.best-block
        block-hash.best-block
  ::
      [%block-header %hash block-hash=@ta ~]
    =/  haz  (slav %ux block-hash.poe)
    =/  dat
      =/  hed  (~(get by block-headers) haz)
      ?~  hed  ~
      ?.  (main-chain-has-hash-at-height haz block-height.u.hed)  ~
      :_  block-header.u.hed
      %:  make-block-info
          block-height.u.hed
          haz
          chainwork.u.hed
      ==
    %-  emil
    %-  ~(res ~(block-header-by-hash make-update ~^src.bowl) haz)
        dat
  ::
      [%block-header %height block-height=@ta ~]
    =/  het  (slav %ud block-height.poe)
    ?:  (lte het block-height.best-block)
      =/  haz  (got:on-bh-index bh-index het)
      =/  hed  (~(got by block-headers) haz)
      %-  emil
      %-  ~(res ~(block-header-by-height make-update ~^src.bowl) het)
      :_  block-header.hed
      %:  make-block-info
          het
          haz
          chainwork.hed
      ==
    =/  req  [%block-header ~]
    ?:  (~(has ju pending-block-height-reqs) het req)  cor
    %_  cor
        pending-block-height-reqs  (~(put ju pending-block-height-reqs) het req)
    ==
  ::
      [%filter-header %hash block-hash=@ta ~]
    =/  haz  (slav %ux block-hash.poe)
    =/  fed  (~(get by filter-headers) haz)
    %-  emil
    %-  ~(res ~(filter-header-by-hash make-update ~^src.bowl) haz)
    ?~  fed
        ~
        u.fed
  ::
      [%filter-header %height block-height=@ta ~]
    =/  het  (slav %ud block-height.poe)
    ?:  (lte het block-height.best-filter-header)
      =/  haz  (got:on-bh-index bh-index het)
      =/  fed  (~(got by filter-headers) haz)
      %-  emil
      %-  ~(res ~(filter-header-by-height make-update ~^src.bowl) het)
          fed
    =/  req  [%filter-header ~]
    ?:  (~(has ju pending-block-height-reqs) het req)  cor
    %_  cor
        pending-block-height-reqs  (~(put ju pending-block-height-reqs) het req)
    ==
  ::
      [%block-filter %hash block-hash=@ta ~]
    =/  haz  (slav %ux block-hash.poe)
    =/  hed  (~(get by block-headers) haz)
    ?~  hed
      %-  emil
      %-  ~(res ~(block-filter-by-hash make-update ~^src.bowl) haz)
          ~
    ?.  (main-chain-has-hash-at-height haz block-height.u.hed)
      %-  emil
      %-  ~(res ~(block-filter-by-hash make-update ~^src.bowl) haz)
          ~
    =/  fil  (~(get by filter-cache) block-height.u.hed)
    ?^  fil
      %-  emil
      %-  ~(res ~(block-filter-by-hash make-update ~^src.bowl) haz)
      :_  u.fil
      %:  make-block-info
          block-height.u.hed
          haz
          chainwork.u.hed
      ==
    =/  req  [%block-filter ~]
    ?:  (~(has ju pending-block-hash-reqs) haz req)  cor
    =.  pending-block-hash-reqs  (~(put ju pending-block-hash-reqs) haz req)
    =.  cor  (emit (set-pending-block-hash-req-timer haz req))
    =/  som  (get-some-peer |)
    ?~  som  cor
    %-  emit
    %-  ~(send tcp u.som)
    %-  ~(write ne:b-ser network)
    :~  (make-getcfilters-message block-height.u.hed haz)
    ==
  ::
      [%block-filter %height block-height=@ta ~]
    =/  het  (slav %ud block-height.poe)
    ?:  (lte het block-height.best-block)
      =/  haz  (got:on-bh-index bh-index het)
      =/  hed  (~(got by block-headers) haz)
      =/  fil  (~(get by filter-cache) het)
      ?^  fil
        %-  emil
        %-  ~(res ~(block-filter-by-height make-update ~^src.bowl) het)
        :_  u.fil
        %:  make-block-info
            het
            haz
            chainwork.hed
        ==
      =/  req  [%block-filter ~]
      ?:  (~(has ju pending-block-height-reqs) het req)  cor
      =.  pending-block-height-reqs  (~(put ju pending-block-height-reqs) het req)
      =.  cor  (emit (set-pending-block-height-req-timer het req))
      =/  som  (get-some-peer |)
      ?~  som  cor
      %-  emit
      %-  ~(send tcp u.som)
      %-  ~(write ne:b-ser network)
      :~  (make-getcfilters-message het haz)
      ==
    =/  req  [%block-filter ~]
    ?:  (~(has ju pending-block-height-reqs) het req)  cor
    %_  cor
        pending-block-height-reqs  (~(put ju pending-block-height-reqs) het req)
    ==
  ::
      [%block %hash block-hash=@ta ~]
    =/  haz  (slav %ux block-hash.poe)
    =/  hed  (~(get by block-headers) haz)
    ?~  hed
      %-  emil
      %-  ~(res ~(block-by-hash make-update ~^src.bowl) haz)
          ~
    ?.  (main-chain-has-hash-at-height haz block-height.u.hed)
      %-  emil
      %-  ~(res ~(block-by-hash make-update ~^src.bowl) haz)
          ~
    =/  bok  (~(get by block-cache) block-height.u.hed)
    ?^  bok
      %-  emil
      %-  ~(res ~(block-by-hash make-update ~^src.bowl) haz)
      :_  u.bok
      %:  make-block-info
          block-height.u.hed
          haz
          chainwork.u.hed
      ==
    =/  req  [%block ~]
    ?:  (~(has ju pending-block-hash-reqs) haz req)  cor
    =.  pending-block-hash-reqs  (~(put ju pending-block-hash-reqs) haz req)
    =.  cor  (emit (set-pending-block-hash-req-timer haz req))
    =/  som  (get-some-peer |)
    ?~  som  cor
    %-  emit
    %-  ~(send tcp u.som)
    %-  ~(write ne:b-ser network)
    :~  [%getdata [%msg-witness-block haz] ~]
    ==
  ::
      [%block %height block-height=@ta ~]
    =/  het  (slav %ud block-height.poe)
    ?:  (lte het block-height.best-block)
      =/  haz  (got:on-bh-index bh-index het)
      =/  hed  (~(got by block-headers) haz)
      =/  bok  (~(get by block-cache) het)
      ?^  bok
        %-  emil
        %-  ~(res ~(block-by-height make-update ~^src.bowl) het)
        :_  u.bok
        %:  make-block-info
            block-height.hed
            haz
            chainwork.hed
        ==
      =/  req  [%block ~]
      ?:  (~(has ju pending-block-height-reqs) het req)  cor
      =.  pending-block-height-reqs  (~(put ju pending-block-height-reqs) het req)
      =.  cor  (emit (set-pending-block-height-req-timer het req))
      =/  som  (get-some-peer |)
      ?~  som  cor
      %-  emit
      %-  ~(send tcp u.som)
      %-  ~(write ne:b-ser network)
      :~  [%getdata [%msg-witness-block haz] ~]
      ==
    =/  req  [%block ~]
    ?:  (~(has ju pending-block-height-reqs) het req)  cor
    %_  cor
        pending-block-height-reqs  (~(put ju pending-block-height-reqs) het req)
    ==
  ::
      [%transaction block-hash=@ta txid=@ta ~]
    =/  haz  (slav %ux block-hash.poe)
    =/  tid  (slav %ux txid.poe)
    =/  hed  (~(get by block-headers) haz)
    ?~  hed
      %-  emil
      %-  ~(res ~(transaction make-update ~^src.bowl) haz tid)
          ~
    ?.  (main-chain-has-hash-at-height haz block-height.u.hed)
      %-  emil
      %-  ~(res ~(transaction make-update ~^src.bowl) haz tid)
          ~
    =/  bok  (~(get by block-cache) block-height.u.hed)
    ?^  bok
      =/  txn  (get-transaction-from-block tid u.bok)
      %-  emil
      %-  ~(res ~(transaction make-update ~^src.bowl) haz tid)
      ?~  txn  ~
      :_  txn
      %:  make-block-info
          block-height.u.hed
          haz
          chainwork.u.hed
      ==
    =/  req  [%transaction tid]
    ?:  (~(has ju pending-block-hash-reqs) haz req)  cor
    =.  pending-block-hash-reqs  (~(put ju pending-block-hash-reqs) haz req)
    =.  cor  (emit (set-pending-block-hash-req-timer haz req))
    =/  som  (get-some-peer |)
    ?~  som  cor
    %-  emit
    %-  ~(send tcp u.som)
    %-  ~(write ne:b-ser network)
    :~  [%getdata [%msg-witness-block haz] ~]
    ==
  ::
      [%mempool-is-active ~]
    %-  emit
    %~  mempool-is-active  make-update  ~^src.bowl
  ::
      [%mempool ~]
    ?.  activate-mempool  !!
    %-  emit
    %-  res:~(mempool make-update ~^src.bowl)
    :-  %all
        mempool
  ::
      [%mempool %wtxid wtxid=@ta ~]
    ?.  activate-mempool  !!
    =/  wtx  (slav %ux wtxid.poe)
    =/  mem  (~(get by mempool) wtx)
    ?~  mem  cor
    %-  emit
    %-  ~(res ~(mempool-by-wtxid make-update ~^src.bowl) wtx)
    :-  wtx
        u.mem
  ::
      [%mempool %script-hash script-hash=@ta ~]
    ?.  activate-mempool  !!
    =/  haz  (slav %ux script-hash.poe)
    =/  mes  (find-script-hash-in-mempool haz)
    %-  emil
    %+  turn  mes
    |=  [wtx=wtxid mem=mempool-entry]
    ^-  card
    %-  ~(res ~(mempool-by-script-hash make-update ~^src.bowl) haz)
    :-  wtx
        mem
  ::
      [%peers ~]
    %-  emit
    %-  ~(peers make-update ~^src.bowl)
    :-  %all
    %-  ~(urn by earth-peers)
    |=  [erp=earth-address erd=earth-peer-state]
    %-  make-earth-peer-info
        erd
  ::
      [%addresses ~]
    %-  emit
    %-  ~(addresses make-update ~^src.bowl)
    :-  %all
        earth-addresses
  ::
      [%blacklist ~]
    %-  emit
    %-  ~(blacklist make-update ~^src.bowl)
    :-  %all
        earth-blacklist
  ::
  ==
::
++  leave
  |=  poe=(pole @ta)
  ^+  cor
  :: TODO: clean up pending req state on leave
  cor
::
++  fail
  |=  [tem=term tan=tang]
  ^+  cor
  cor
::
++  arvo
  |=  [wir=(pole @ta) sin=sign-arvo]
  ^+  cor
  ?+  wir  cor
  ::
      [%tcp earth-peer=*]
    ?.  ?=(%mach -.sin)  cor
    =/  erp  (de-earth-peer-path earth-peer.wir)
    =/  erd  (~(got by earth-peers) erp)
    ?+  +<.sin  cor
    ::
        %received
      ?>  =(wir name.sin)
      =^  mes  buffer.erd  (~(read ne:b-ser network) octs.sin buffer.erd)
      =?  last-heard.erd  .?(mes)  [~ now.bowl]
      =.  cor  (update-peer erp erd)
      |-
      ?~  mes  cor
      =.  cor
        =+  (mole |.((handle-message erp i.mes)))
        ?~  -
            cor
            u
      %=  $
          mes  t.mes
      ==
    ::
        %connected
      ~?  verb.config  [%tcp-connected erp]
      ?>  =(wir name.sin)
      %-  emil
      :-  (set-peer-handshake-timeout-timer erp)
      :_  ~
      %-  ~(send tcp erp)
      %-  ~(write ne:b-ser network)
      :~  make-version-message
      ==
    ::
        %closed
      ~?  verb.config  [%tcp-closed erp p.sin]
      ?>  =(wir name.sin)
      ?-  -.p.sin
      ::
          %peer   (disconnect-peer | ~ erp)
          %close  (disconnect-peer | ~ erp)
          %local  (disconnect-peer | ~ erp)
      ::
          %connect
        ?-  p.p.sin
            %taken    (disconnect-peer | ~ erp)
            %invalid  (disconnect-peer | ~ erp)
            %refused  (disconnect-peer | ['tcp error: refused' ~ ~d3] erp)
            %timeout  (disconnect-peer | ['tcp error: timeout' ~ ~d3] erp)
        ==
      ::
      ==
    ::
    ==
  ::
      [%timer %peer-handshake-timeout earth-peer=*]
    =/  erp  (de-earth-peer-path earth-peer.wir)
    =/  erd  (~(get by earth-peers) erp)
    ?~  erd  cor
    ?.  ?=([%behn %wake *] sin)  cor
    ?:  handshake-done.u.erd  cor
    %^  disconnect-peer  &
        ['handshake timeout' ~ ~d1]
        erp
  ::
      [%timer %peer-ping earth-peer=*]
    =/  erp  (de-earth-peer-path earth-peer.wir)
    =/  erd  (~(get by earth-peers) erp)
    ?~  erd  cor
    ?.  ?=([%behn %wake *] sin)  cor
    :: if the previous ping hasn't been answered, disconnect and ban
    ?:  .?(outbound-ping.u.erd)
      %^  disconnect-peer  &
          ['ping timeout' ~^~d3]
          erp
    %-  send-ping
        erp
  ::
      [%timer %tx-inv-broadcast-queue ~]
    ?.  have-live-peers
      %-  emit
          set-tx-inv-broadcast-queue-timer
    =/  txs  tx-inv-broadcast-queue
    |-
    ?~  txs
      %_  cor
          tx-inv-broadcast-queue  ~
      ==
    =.  cor  (broadcast-tx-inv i.txs)
    %=  $
        txs  t.txs
    ==
  ::
      [%timer %tx-broadcast-cache txid-or-wtxid=@ta ~]
    =/  tid  (slav %ux txid-or-wtxid.wir)
    %_  cor
        tx-broadcast-cache  (~(del by tx-broadcast-cache) tid)
    ==
  ::
      [%timer %pending-req %block %hash block-hash=@ta ~]
    =/  haz  (slav %ux block-hash.wir)
    :: TODO: make less janky
    ?~  (~(del in (~(get ju pending-block-hash-reqs) haz)) [%block-filter ~])  cor
    =.  cor  (emit (set-pending-block-hash-req-timer haz [%block ~]))
    =/  som  (get-some-peer &)
    ?~  som  cor
    %-  emit
    %-  ~(send tcp u.som)
    %-  ~(write ne:b-ser network)
    :~  [%getdata [%msg-witness-block haz] ~]
    ==
  ::
      [%timer %pending-req %block-filter %hash block-hash=@ta ~]
    =/  haz  (slav %ux block-hash.wir)
    =/  hed  (~(got by block-headers) haz)
    =/  req  [%block-filter ~]
    ?.  (~(has ju pending-block-hash-reqs) haz req)  cor
    =.  cor  (emit (set-pending-block-hash-req-timer haz req))
    =/  som  (get-some-peer &)
    ?~  som  cor
    %-  emit
    %-  ~(send tcp u.som)
    %-  ~(write ne:b-ser network)
    :~  (make-getcfilters-message block-height.hed haz)
    ==
  ::
      [%timer %pending-req %block %height block-height=@ta ~]
    =/  het  (slav %ud block-height.wir)
    =/  haz  (got:on-bh-index bh-index het)
    :: TODO: make less janky
    ?~  (~(del in (~(get ju pending-block-height-reqs) het)) [%block-filter ~])  cor
    =.  cor  (emit (set-pending-block-height-req-timer het [%block ~]))
    =/  som  (get-some-peer &)
    ?~  som  cor
    %-  emit
    %-  ~(send tcp u.som)
    %-  ~(write ne:b-ser network)
    :~  [%getdata [%msg-witness-block haz] ~]
    ==
  ::
      [%timer %pending-req %block-filter %height block-height=@ta ~]
    =/  het  (slav %ud block-height.wir)
    =/  haz  (got:on-bh-index bh-index het)
    =/  hed  (~(got by block-headers) haz)
    =/  req  [%block-filter ~]
    ?.  (~(has ju pending-block-height-reqs) het req)  cor
    =.  cor  (emit (set-pending-block-height-req-timer het req))
    =/  som  (get-some-peer &)
    ?~  som  cor
    %-  emit
    %-  ~(send tcp u.som)
    %-  ~(write ne:b-ser network)
    :~  (make-getcfilters-message het haz)
    ==
  ::
      [%timer %header-sync-retry req-type=@ta hash=@ta earth-peer=*]
    =/  erp  (de-earth-peer-path earth-peer.wir)
    =/  haz  (slav %ux hash.wir)
    =*  for  req-type.wir
    ?:  is-fully-synced  cor
    ?~  header-sync-req  cor
    :: if the latest sync req is different,
    :: then we've already sent a subsequent one
    ?.  ?&  =(erp who.u.header-sync-req)
            =(haz at.u.header-sync-req)
            =(for for.u.header-sync-req)
        ==
        cor
    ~?  verb.config  %retrying-header-sync
        continue-syncing-headers
  ::
      [%timer %blacklist-cleanup ~]
    =^  caz  earth-blacklist
      %-  ~(rep by earth-blacklist)
      |=  $:  [key=earth-address val=earth-blacklist-info]
              caz=(list card)
              acc=^earth-blacklist
          ==
      ?:  ?&  ?=(^ expiration.val)
              (gte (sub now.bowl when.val) u.expiration.val)
          ==
        :_  acc
        :_  caz
        %-  ~(blacklist make-update ~)
        :-  %del
            key
      :-  caz
      %+  ~(put by acc)
          key
          val
    =.  cor  schedule-blacklist-cleanup
    %-  emil
        caz
  ::
      [%timer %mempool-cleanup ~]
    =^  del  mempool
      %-  ~(rep by mempool)
      |=  $:  [key=wtxid val=mempool-entry]
              del=(set [wtxid %evicted])
              acc=^mempool
          ==
      ?:  (gte (sub now.bowl time.val) mempool-expiry-duration.config)
        :_  acc
        %-  ~(put in del)
        :-  key
            %evicted
      :-  del
      %+  ~(put by acc)
          key
          val
    =?  cor  |(activate-mempool .?(mempool))  schedule-mempool-cleanup
    %-  emit
    %-  res:~(mempool make-update ~)
    :-  %del
        del
  ::
  ==
::
++  agent
  |=  [wir=(pole @ta) sin=sign:agent:gall]
  ^+  cor
  !!
::
  ::
::
++  now-t  (scot %da now.bowl)
::
++  on-bh-index  ((on block-height block-hash) lth)
::
++  params
  |%
  ++  max-block-locator-size  101
  --
::
++  have-live-peers
  ^-  ?
  %-  ~(any by earth-peers)
  |=  erd=earth-peer-state
      handshake-done.erd
::
++  is-fully-synced
  ^-  ?
  ?&  have-live-peers
      block-headers-are-synced
      filter-headers-are-synced
  ==
::
++  block-headers-are-synced
  ^-  ?
  =*  haz  block-hash.best-block
  =*  het  block-height.best-block
  =/  hed  (~(got by block-headers) haz)
  =/  tim  (de-earth-time time.block-header.hed)
  =/  hes
    %+  murn  ~(tap by earth-peers)
    |=  [erp=earth-address erd=earth-peer-state]
    ?.  handshake-done.erd  ~
    :-  ~
        starting-height.erd
  ?.  .?(hes)  |
  =/  med
    %+  snag  (div (lent hes) 2)
    %+  sort
        hes
        gth
  ?&  (gte tim (sub now.bowl ~d1))
      (gte het med)
  ==
::
++  filter-headers-are-synced
  ^-  ?
  .=  block-hash.best-block
      block-hash.best-filter-header
::
++  main-chain-has-hash-at-height
  |=  [haz=block-hash het=block-height]
  ^-  ?
  =/  taz  (get:on-bh-index bh-index het)
  ?~  taz  |
  .=  haz
      u.taz
::
++  height-is-in-cache-range
  |=  [het=@ud range=@ud]
  ^-  ?
  ?:  (gth het block-height.best-block)  |
  ?:  =(0 range)  |
  =.  range  (dec range)
  %+  gte
      het
  ?:  (gte range block-height.best-block)  0
  %+  sub
      block-height.best-block
      range
::
++  get-transaction-from-block
  |=  [tar=txid bok=block]
  ^-  $@(~ [index=@ud =txid =wtxid =transaction])
  =/  ind  0
  |-
  ?~  txs.bok  ~
  =/  tid  (make-txid:b-ser i.txs.bok)
  ?:  =(tid tar)
    =/  wid  (make-wtxid:b-ser i.txs.bok)
    :*  ind
        tid
        wid
        i.txs.bok
    ==
  %=  $
      ind      +(ind)
      txs.bok  t.txs.bok
  ==
::
++  calc-transaction-weight
  |=  txn=transaction
  ^-  weight
  =/  leg  en-abet:(en-legacy-transaction:en:b-ser txn)
  =/  seg  en-abet:(en-transaction:en:b-ser txn)
  %+  add
      (sub wid.seg wid.leg)
      (mul wid.leg 4)
::
++  find-script-hash-in-mempool
  |=  haz=script-hash
  ^-  (list [wtxid mempool-entry])
  %-  ~(rep by mempool)
  |=  [[key=wtxid val=mempool-entry] acc=(list [wtxid mempool-entry])]
  ?.  (transaction-has-script-hash haz transaction.val)  acc
  :_  acc
  :-  key
      val
::
++  transaction-has-script-hash
  |=  [haz=script-hash txn=transaction]
  ^-  ?
  %+  lien  outputs.txn
  |=  out=transaction-output
  .=  haz
  %-  shay
      script-pubkey.out
::
++  make-mempool-short-ids
  |=  [nonce=@ud hed=block-header]
  ^-  (map short-id=@ux =wtxid)
  =/  key
    ^-  @ux
    =/  en-core  (en-block-header:en:b-ser hed)
    =.  en-core  (en-prep:en-core 8 nonce)
    %+  end  [3 16]
    %-  shay
        en-abet:en-core
  %-  ~(rep by mempool)
  |=  [[wtx=wtxid mem=mempool-entry] acc=(map @ux wtxid)]
  :: compact block version 2 uses wtxid
  =/  sid
    %+  end  [3 6]
    =<  dat
    %+  siphash
        [16 key]
        [32 wtx]
  %+  ~(put by acc)
      sid
      wtx
::
++  siphash                                  :: NOTE: move to independant library
  |=  [k=byts m=byts]
  ^-  byts
  |^
  ?>  =(wid.k 16)
  ?>  (lte (met 3 dat.k) wid.k)
  ?>  (lte (met 3 dat.m) wid.m)
  (fin (comp m (init dat.k)))
  :: Initialise internal state
  ::
  ++  init
    |=  k=@
    ^-  [@ @ @ @]
    =/  k0=@  (end [6 1] k)
    =/  k1=@  (cut 6 [1 1] k)
    :^    (mix k0 0x736f.6d65.7073.6575)
        (mix k1 0x646f.7261.6e64.6f6d)
      (mix k0 0x6c79.6765.6e65.7261)
    (mix k1 0x7465.6462.7974.6573)
  ::
  :: Compression rounds
  ++  comp
    |=  [m=byts v=[v0=@ v1=@ v2=@ v3=@]]
    ^-  [@ @ @ @]
    =/  len=@ud  (div wid.m 8)
    =/  last=@  (lsh [3 7] (mod wid.m 256))
    =|  i=@ud
    =|  w=@
    |-
    =.  w  (cut 6 [i 1] dat.m)
    ?:  =(i len)
      =.  v3.v  (mix v3.v (mix last w))
      =.  v  (rnd (rnd v))
      =.  v0.v  (mix v0.v (mix last w))
      v
    %=  $
      v  =.  v3.v  (mix v3.v w)
         =.  v  (rnd (rnd v))
         =.  v0.v  (mix v0.v w)
         v
      i  (add i 1)
    ==
  ::
  :: Finalisation rounds
  ++  fin
    |=  v=[v0=@ v1=@ v2=@ v3=@]
    ^-  byts
    =.  v2.v  (mix v2.v 0xff)
    =.  v  (rnd (rnd (rnd (rnd v))))
    :-  8
    :(mix v0.v v1.v v2.v v3.v)
  ::
  :: Sipround
  ++  rnd
    |=  [v0=@ v1=@ v2=@ v3=@]
    ^-  [@ @ @ @]
    =.  v0  (~(sum fe 6) v0 v1)
    =.  v2  (~(sum fe 6) v2 v3)
    =.  v1  (~(rol fe 6) 0 13 v1)
    =.  v3  (~(rol fe 6) 0 16 v3)
    =.  v1  (mix v1 v0)
    =.  v3  (mix v3 v2)
    =.  v0  (~(rol fe 6) 0 32 v0)
    =.  v2  (~(sum fe 6) v2 v1)
    =.  v0  (~(sum fe 6) v0 v3)
    =.  v1  (~(rol fe 6) 0 17 v1)
    =.  v3  (~(rol fe 6) 0 21 v3)
    =.  v1  (mix v1 v2)
    =.  v3  (mix v3 v0)
    =.  v2  (~(rol fe 6) 0 32 v2)
    [v0 v1 v2 v3]
  --
::
++  make-block-info
  |=  [het=block-height haz=block-hash wok=chainwork]
  ^-  block-info
  =/  taz  (get:on-bh-index bh-index het)
  =/  con
    ^-  confirmations
    ?~  taz  ~
    ?.  =(haz u.taz)  ~
    :-  ~
    %+  sub
        +(block-height.best-block)
        het
  =/  nex
    ^-  next-block-hash
    ?~  taz  ~
    ?.  =(haz u.taz)  ~
    %+  get:on-bh-index
        bh-index
        +(het)
  :*  haz
      het
      con
      nex
      wok
  ==
::
++  make-block-locator
  ^-  block-locator:b-net
  :-  protocol-version
  =/  het  block-height.best-block
  =/  len  0
  =/  les  1
  |-
  ^-  (list block-hash)
  ?:  =(len max-block-locator-size:params)  ~
  =/  haz  (get:on-bh-index bh-index het)
  ?~  haz  ~
  :-  u.haz
  =.  len  +(len)
  ?:  =(0 het)  ~
  =?  les  (gte 10 len)  (mul 2 les)
  %=  $
      het  ?:((lth les het) (sub het les) 0)
  ==
::
++  make-earth-peer-info
  |=  erd=earth-peer-state
  ^-  earth-peer-info
  :*  handshake-done.erd
      wtxidrelay.erd
      services.erd
      connection-opened.erd
      last-heard.erd
      ping-average.erd
  ==
::
++  make-update
  |_  for=(unit ship)
  ::
  ++  config
    ^-  card
    =/  dat  `config:update`^config
    %+  fact  /config  [%config dat]
  ::
  ++  is-synced
    ^-  card
    =/  dat  `is-synced:update`is-fully-synced
    =/  paf  /is-synced
    %+  fact  paf  [%is-synced dat]
  ::
  ++  best-block
    |=  dat=best-block:update
    ^-  card
    =/  paf  /best-block
    %+  fact  paf  [%best-block dat]
  ::
  ++  block-header-by-hash
    |_  haz=block-hash
    ++  sub  /block-header/hash/[(scot %ux haz)]
    ++  end  (kick sub)
    ++  res
      |=  dat=block-header-by-hash:update
      ^-  (list card)
      :~  (fact sub %block-header-by-hash dat)
          end
      ==
    --
  ::
  ++  block-header-by-height
    |_  het=block-height
    ++  sub  /block-header/height/[(scot %ud het)]
    ++  end  (kick sub)
    ++  res
      |=  dat=block-header-by-height:update
      ^-  (list card)
      :~  (fact sub %block-header-by-height dat)
          end
      ==
    --
  ::
  ++  filter-header-by-hash
    |_  haz=block-hash
    ++  sub  /filter-header/hash/[(scot %ux haz)]
    ++  end  (kick sub)
    ++  res
      |=  dat=filter-header-by-hash:update
      ^-  (list card)
      :~  (fact sub %filter-header-by-hash dat)
          end
      ==
    --
  ::
  ++  filter-header-by-height
    |_  het=block-height
    ++  sub  /filter-header/height/[(scot %ud het)]
    ++  end  (kick sub)
    ++  res
      |=  dat=filter-header-by-height:update
      ^-  (list card)
      :~  (fact sub %filter-header-by-height dat)
          end
      ==
    --
  ::
  ++  block-filter-by-hash
    |_  haz=block-hash
    ++  sub  /block-filter/hash/[(scot %ux haz)]
    ++  end  (kick sub)
    ++  res
      |=  dat=block-filter-by-hash:update
      ^-  (list card)
      :~  (fact sub %block-filter-by-hash dat)
          end
      ==
    --
  ::
  ++  block-filter-by-height
    |_  het=block-height
    ++  sub  /block-filter/height/[(scot %ud het)]
    ++  end  (kick sub)
    ++  res
      |=  dat=block-filter-by-height:update
      ^-  (list card)
      :~  (fact sub %block-filter-by-height dat)
          end
      ==
    --
  ::
  ++  block-by-hash
    |_  haz=block-hash
    ++  sub  /block/hash/[(scot %ux haz)]
    ++  end  (kick sub)
    ++  res
      |=  dat=block-by-hash:update
      ^-  (list card)
      :~  (fact sub %block-by-hash dat)
          end
      ==
    --
  ::
  ++  block-by-height
    |_  het=block-height
    ++  sub  /block/height/[(scot %ud het)]
    ++  end  (kick sub)
    ++  res
      |=  dat=block-by-height:update
      ^-  (list card)
      :~  (fact sub %block-by-height dat)
          end
      ==
    --
  ::
  ++  transaction
    |_  [haz=block-hash tid=txid]
    ++  sub  /transaction/[(scot %ux haz)]/[(scot %ux tid)]
    ++  end  (kick sub)
    ++  res
      |=  dat=transaction:update
      ^-  (list card)
      :~  (fact sub %transaction dat)
          end
      ==
    --
  ::
  ++  mempool-is-active
    ^-  card
    =/  dat  `mempool-is-active:update`activate-mempool
    =/  paf  /mempool-is-active
    %+  fact  paf  [%mempool-is-active dat]
  ::
  ++  mempool
    |%
    ++  sub  /mempool
    ++  end  (kick sub)
    ++  res
      |=  dat=mempool:update
      %^  fact  sub  %mempool  dat
    --
  ::
  ++  mempool-by-wtxid
    |_  wtx=wtxid
    ++  sub  /mempool/wtxid/[(scot %ux wtx)]
    ++  end  (kick sub)
    ++  res
      |=  dat=mempool-by-wtxid:update
      %^  fact  sub  %mempool-by-wtxid  dat
    --
  ::
  ++  mempool-by-script-hash
    |_  haz=script-hash
    ++  sub  /mempool/script-hash/[(scot %ux haz)]
    ++  end  (kick sub)
    ++  res
      |=  dat=mempool-by-script-hash:update
      %^  fact  sub  %mempool-by-script-hash  dat
    --
  ::
  ++  peers
    |=  dat=peers:update
    ^-  card
    =/  paf  /peers
    %+  fact  paf  [%peers dat]
  ::
  ++  addresses
    |=  dat=addresses:update
    ^-  card
    =/  paf  /addresses
    %+  fact  paf  [%addresses dat]
  ::
  ++  blacklist
    |=  dat=blacklist:update
    ^-  card
    =/  paf  /blacklist
    %+  fact  paf  [%blacklist dat]
  ::
  ++  kick  |=(paf=path `card`[%give %kick paf^~ for])
  ++  fact
    |=  [paf=path upd=bitcoin-client-update]
    ^-  card
    =;  cag  [%give %fact ?-(for ~ paf^~, ^ ~) cag]
    :-  %bitcoin-client-update
    !>  upd
  ::
  --
::
++  schedule-blacklist-cleanup
  ^+  cor
  =.  next-blacklist-timer  (add now.bowl blacklist-cleanup-interval.config)
  %-  emit
      set-blacklist-cleanup-timer
::
++  schedule-mempool-cleanup
  ^+  cor
  =.  next-mempool-timer  (add now.bowl mempool-cleanup-interval.config)
  %-  emit
      set-mempool-cleanup-timer
::
++  timer
  |_  wir=wire
  ++  set
    |=  dur=@dr
    =/  wen  (add now.bowl dur)
    ^-  card
    :*  %pass  wir  %arvo  %b  %wait  wen
    ==
  ++  end
    |=  wen=time
    ^-  card
    :*  %pass  wir  %arvo  %b  %rest  wen
    ==
  --
::
++  set-peer-handshake-timeout-timer
  |=  erp=earth-address
  ^-  card
  %.  peer-handshake-timeout.config
  %~  set
      timer
  %+  weld  /timer/peer-handshake-timeout  (en-earth-peer-path erp)
::
++  set-ping-timer
  |=  erp=earth-address
  ^-  card
  %.  ping-interval.config
  %~  set
      timer
  %+  weld  /timer/peer-ping  (en-earth-peer-path erp)
::
++  set-blacklist-cleanup-timer
  ^-  card
  %.  blacklist-cleanup-interval.config
  %~  set
      timer
      /timer/blacklist-cleanup
::
++  end-blacklist-cleanup-timer
  ^-  card
  %.  next-blacklist-timer
  %~  end
      timer
      /timer/blacklist-cleanup
::
++  set-mempool-cleanup-timer
  ^-  card
  %.  mempool-cleanup-interval.config
  %~  set
      timer
      /timer/mempool-cleanup
::
++  end-mempool-cleanup-timer
  ^-  card
  %.  next-mempool-timer
  %~  end
      timer
      /timer/mempool-cleanup
::
++  set-tx-inv-broadcast-queue-timer
  ^-  card
  %.  tx-inv-broadcast-retry-interval.config
  %~  set
      timer
      /timer/tx-inv-broadcast-queue
::
++  set-tx-broadcast-cache-timer
  |=  tid=txid
  ^-  card
  %.  tx-broadcast-cache-expiration.config
  %~  set
      timer
      /timer/tx-broadcast-cache/[(scot %ux tid)]
::
++  set-pending-block-hash-req-timer
  |=  [haz=block-hash req=pending-block-hash-req]
  ^-  card
  %.  pending-req-retry-interval.config
  %~  set
      timer
  ?+  -.req
    /timer/pending-req/block/hash/[(scot %ux haz)]
      %block-filter
    /timer/pending-req/block-filter/hash/[(scot %ux haz)]
  ==
::
++  set-pending-block-height-req-timer
  |=  [het=block-height req=pending-block-height-req]
  ^-  card
  %.  pending-req-retry-interval.config
  %~  set
      timer
  ?+  -.req
    /timer/pending-req/block/height/[(scot %ud het)]
      %block-filter
    /timer/pending-req/block-filter/height/[(scot %ud het)]
  ==
::
++  set-header-sync-retry-timer
  |=  syc=^header-sync-req
  ^-  card
  %.  header-sync-retry-interval.config
  %~  set
      timer
  %+  weld
      /timer/header-sync-retry
  %-  en-header-sync-retry-path
      syc
::
++  end-header-sync-retry-timer
  |=  syc=^header-sync-req
  ^-  card
  ?>  ?=(^ syc)
  %.  (add when.u.syc header-sync-retry-interval.config)
  %~  end
      timer
  %+  weld
      /timer/header-sync-retry
  %-  en-header-sync-retry-path
      syc
::
++  en-earth-time
  |=  tim=time
  %+  div
      (sub tim ~1970.1.1)
      ~s1
::
++  de-earth-time
  |=  ert=@ud
  %-  from-unix:chrono:userlib
      ert
::
++  en-header-sync-retry-path
  |=  syc=^header-sync-req
  ^-  path
  ?>  ?=(^ syc)
  %+  weld
      `path`/[for.u.syc]/[(scot %ux at.u.syc)]
  %-  en-earth-peer-path
      who.u.syc
::
++  en-earth-peer-path
  |=  erp=earth-address
  ^-  path
  /[net-id.erp]/[(scot %ux address.erp)]/[(scot %ud port.erp)]
::
++  de-earth-peer-path
  |=  paf=path
  ^-  earth-address
  ?>  ?=([@ @ @ ~] paf)
  :*  (network-address-id:b-net i.paf)
      (slav %ux i.t.paf)
      (slav %ud i.t.t.paf)
  ==
::
++  peer-services-are-sufficient
  |=  ser=services:b-net
  ^-  ?
  =*  req  required-peer-services.config
  ?&  ?:(node-network.req node-network.ser &)
      ?:(node-bloom.req node-bloom.ser &)
      ?:(node-witness.req node-witness.ser &)
      ?:(node-compact-filters.req node-compact-filters.ser &)
      ?:(node-network-limited.req node-network-limited.ser &)
      ?:(node-p2p-v2.req node-p2p-v2.ser &)
  ==
::
++  is-priority-peer
  |=  erd=earth-peer-state
  ^-  ?
  ?~  ping-average.erd  |
  =/  tim  (sub now.bowl connection-opened.erd)
  ?:  (lth tim priority-peer-minimum-uptime.config)  |
  %+  lte
      u.ping-average.erd
      get-current-priority-peer-ping-threshold
::
++  get-current-priority-peer-ping-threshold
  ^-  @dr
  =/  percent-of-median  125
  =/  pis
    %+  murn  ~(tap by earth-peers)
    |=  [erp=earth-address erd=earth-peer-state]
        ping-average.erd
  =/  med
    ?.  .?(pis)  *@dr
    %+  snag
        (div (lent pis) 2)
    %+  sort
        pis
        gth
  %+  max
      (div (mul med percent-of-median) 100)
      priority-peer-base-ping-average.config
::
++  get-priority-peer-count
  ^-  @ud
  %-  ~(rep by earth-peers)
  |=  [[erp=earth-address erd=earth-peer-state] num=@ud]
  ?.  (is-priority-peer erd)  num
  .+  num
::
++  get-priority-peer-addresses
  ^-  (set earth-address)
  %-  ~(rep by earth-addresses)
  |=  [[erp=earth-address ard=earth-address-info] ads=(set earth-address)]
  ?.  ?=(%priority address-rank.ard)  ads
  %-  ~(put in ads)
      erp
::
++  get-n-new-addresses
  |=  num=@ud
  ^-  (list earth-address)
  =/  priority-peer-count  get-priority-peer-count
  =/  num-priority-peers-needed
    ?:  (gte priority-peer-count target-priority-peers.config)  0
    %+  sub
        target-priority-peers.config
        priority-peer-count
  =/  ads  (~(dif in ~(key by earth-addresses)) ~(key by earth-peers))
  =/  rng  ~(. og eny.bowl)
  =/  priority-ads  (~(int in ads) get-priority-peer-addresses)
  =/  priority-siz  ~(wyt in priority-ads)
  =/  regular-ads   (~(dif in ads) priority-ads)
  =/  regular-siz   ~(wyt in regular-ads)
  |-
  ?:  =(0 num)  ~
  ?:  ?|  =(0 num-priority-peers-needed)
          =(0 priority-siz)
      ==
    ?:  =(0 regular-siz)  ~
    =^  ind  rng  (rads:rng regular-siz)
    =/  adr  (snag ind ~(tap in regular-ads))
    :-  adr
    %=  $
        num          (dec num)
        regular-siz  (dec regular-siz)
        regular-ads  (~(del in regular-ads) adr)
    ==
  =^  ind  rng  (rads:rng priority-siz)
  =/  adr  (snag ind ~(tap in priority-ads))
  :-  adr
  %=  $
      num           (dec num)
      priority-siz  (dec priority-siz)
      priority-ads  (~(del in priority-ads) adr)
  ==
::
++  get-some-peer
  |=  get-priority=?
  ^-  (unit earth-address)
  =/  pes
    %+  skim  ~(tap by earth-peers)
    |=  [erp=earth-address erd=earth-peer-state]
        handshake-done.erd
  =?  pes  get-priority
    =;  pri
      ?~  pri
          pes
          pri
    %+  skim  pes
    |=  [erp=earth-address erd=earth-peer-state]
    %-  is-priority-peer
        erd
  =/  siz  (lent pes)
  ?:  =(0 siz)  ~
  =/  ind  (~(rad og eny.bowl) siz)
  :-  ~
  =<  p
  %+  snag
      ind
      pes
::
++  connect-to-peer
  |=  erp=earth-address
  ^+  cor
  ~?  verb.config  ['connecting to:' erp]
  ?<  (~(has by earth-peers) erp)
  ?>  |(?=(%ipv4 net-id.erp) ?=(%ipv6 net-id.erp))
  =/  ard  (~(got by earth-addresses) erp)
  =/  erd
    %*  p
        p=*earth-peer-state
        connection-opened  now.bowl
        last-heard         last-heard.ard
        services           services.ard
    ==
  =.  earth-peers  (~(put by earth-peers) erp erd)
  =.  cor
    %-  emit
    %-  ~(peers make-update ~)
    :+  %put
        erp
    %-  make-earth-peer-info
        erd
  %-  emit
  %~  open
      tcp
      erp
::
++  connect-to-more-peers
  ^+  cor
  =*  target  target-peers.config
  =/  num-peers  ~(wyt in earth-peers)
  ?:  (gte num-peers target)  cor
  =/  ads  (get-n-new-addresses (sub target num-peers))
  |-
  ?~  ads  cor
  =.  cor  (connect-to-peer i.ads)
  %=  $
      ads  t.ads
  ==
::
++  update-peer
  |=  [erp=earth-address erd=earth-peer-state]
  ^+  cor
  =/  old  (~(got by earth-peers) erp)
  =.  earth-peers  (~(put by earth-peers) erp erd)
  ?:  ?&  =(handshake-done.erd handshake-done.old)
          =(wtxidrelay.erd wtxidrelay.old)
          =(services.erd services.old)
          =(last-heard.erd last-heard.old)
          =(ping-average.erd ping-average.old)
      ==
    cor
  %-  emit
  %-  ~(peers make-update ~)
  :+  %put
      erp
  %-  make-earth-peer-info
      erd
::
++  disconnect-peer
  |=  [close-tcp=? ban=$@(~ [reason=@t expiration=(unit @dr)]) erp=earth-address]
  ^+  cor
  =/  was-synced  is-fully-synced
  =/  erd  (~(get by earth-peers) erp)
  ?~  erd  cor
  =.  earth-peers  (~(del by earth-peers) erp)
  =?  cor  close-tcp  (emit ~(close tcp erp))
  =.  cor
    ?^  ban  (blacklist-address erp ban)
    =/  ard  (~(got by earth-addresses) erp)
    =.  services.ard  services.u.erd
    =.  last-heard.ard  last-heard.u.erd
    =.  address-rank.ard
      ?-  (is-priority-peer u.erd)
          %&  %priority
          %|  %known
      ==
    =.  earth-addresses  (~(put by earth-addresses) erp ard)
    %-  emit
    %-  ~(addresses make-update ~)
    :+  %put
        erp
        ard
  =.  cor
    %-  emit
    %-  ~(peers make-update ~)
    :-  %del
        erp
  =.  cor  connect-to-more-peers
  ?:  have-live-peers  cor
  ?.  was-synced  cor
  %-  emit
  %~  is-synced  make-update  ~
::
++  refresh-peers
  ^+  cor
  =/  pez  ~(tap by earth-peers)
  |-
  ?~  pez  cor
  =.  cor  (disconnect-peer & ~ p.i.pez)
  %=  $
      pez  t.pez
  ==
::
++  del-address
  |=  erp=earth-address
  ^+  cor
  ?.  (~(has by earth-addresses) erp)  cor
  =.  earth-addresses  (~(del by earth-addresses) erp)
  %-  emit
  %-  ~(addresses make-update ~)
  :-  %del
      erp
::
++  blacklist-address
  |=  [erp=earth-address reason=@t expiration=(unit @dr)]
  ^+  cor
  ?:  (~(has by earth-blacklist) erp)  cor
  =.  cor  (del-address erp)
  =/  ban  [now.bowl reason expiration]
  =.  earth-blacklist  (~(put by earth-blacklist) erp ban)
  %-  emit
  %-  ~(blacklist make-update ~)
  :+  %put
      erp
      ban
::
++  make-version-message
  ^-  message:b-net
  :-  %version
  =/  ver  *version-payload:b-net
  %_  ver
      version     protocol-version
      services    services
      time        (en-earth-time now.bowl)
      user-agent  'urbit'
      relay       activate-mempool
  ==
::
++  make-getcfheaders-message
  ^-  message:b-net
  =/  start  +(block-height.best-filter-header)
  =/  stop
    =/  het  (add start 1.999)
    ?:  (gte het block-height.best-block)  block-hash.best-block
    %+  got:on-bh-index
        bh-index
        het
  [%getcfheaders 0 start stop]
::
++  make-getcfilters-message
  |=  [start=block-height stop=block-hash]
  ^-  message:b-net
  [%getcfilters 0 start stop]
::
++  update-ping-average
  |=  [avg=ping-average new=@dr]
  ^-  ping-average
  ~?  verb.config  ['ping' new]
  :-  ~
  =/  old
    %+  fall
        avg
    .+  get-current-priority-peer-ping-threshold
  %+  div
      (add old new)
      2
::
++  send-ping
  |=  erp=earth-address
  ^+  cor
  =/  erd  (~(got by earth-peers) erp)
  =/  nun  (~(rad og eny.bowl) (lsh [3 8] 1))
  =.  outbound-ping.erd  [~ now.bowl nun]
  =.  cor  (update-peer erp erd)
  %-  emil
  :-  (set-ping-timer erp)
  :_  ~
  %-  ~(send tcp erp)
  %-  ~(write ne:b-ser network)
  :~  [%ping nun]
  ==
::
++  continue-syncing-headers
  ^+  cor
  =/  som  (get-some-peer &)
  ?~  som  cor
  ?:  block-headers-are-synced
    =.  header-sync-req
      :*  ~
          u.som
          now.bowl
          %filter-header
          block-hash.best-filter-header
      ==
    =.  cor
      %-  emit
      %-  set-header-sync-retry-timer
          header-sync-req
    %-  emit
    %-  ~(send tcp u.som)
    %-  ~(write ne:b-ser network)
    :~  make-getcfheaders-message
    ==
  =.  header-sync-req
    :*  ~
        u.som
        now.bowl
        %block-header
        block-hash.best-block
    ==
  =.  cor
    %-  emit
    %-  set-header-sync-retry-timer
        header-sync-req
  %-  emit
  %-  ~(send tcp u.som)
  %-  ~(write ne:b-ser network)
  :~  [%getheaders make-block-locator ~]
  ==
::
++  broadcast-tx-inv
  |=  txn=transaction
  ^+  cor
  =/  tid  (make-txid:b-ser txn)
  =/  wid  (make-wtxid:b-ser txn)
  =.  tx-broadcast-cache
    %-  ~(gas by tx-broadcast-cache)
    :~  [tid txn]
        [wid txn]
    ==
  =/  pes
    %+  skim  ~(tap by earth-peers)
    |=  [erp=earth-address erd=earth-peer-state]
        handshake-done.erd
  ?.  .?(pes)  cor
  %-  emil
  :+  (set-tx-broadcast-cache-timer tid)
      (set-tx-broadcast-cache-timer wid)
  %+  turn  pes
  |=  [erp=earth-address erd=earth-peer-state]
  %-  ~(send tcp erp)
  %-  ~(write ne:b-ser network)
  =/  inv
    ?-  wtxidrelay.erd
        %.y  [%msg-wtx wid]
        %.n  [%msg-tx tid]
    ==
  :~  [%inv inv ~]
  ==
::
++  add-address-from-userspace
  |=  erp=earth-address
  ^+  cor
  ?:  (~(has by earth-addresses) erp)  cor
  =/  ard
    %*  p
        p=*earth-address-info
        address-provenance  [%userspace ~]
    ==
  =.  earth-addresses
    %+  ~(put by earth-addresses)
        erp
        ard
  %-  emit
  %-  ~(addresses make-update ~)
  :+  %put
      erp
      ard
::
++  handle-addrv2
  |=  [erp=earth-address ads=(list address-v2:b-net)]
  ^+  cor
  =.  cor
    =/  len  ~(wyt in earth-addresses)
    =/  replaceable-addrs
      %+  skip  ~(tap by earth-addresses)
      |=  [erp=earth-address ard=earth-address-info]
      ?|  ?=(%priority address-rank.ard)
          ?=(%userspace -.address-provenance.ard)
          (~(has by earth-peers) erp)
      ==
    =.  replaceable-addrs
      %+  sort  replaceable-addrs
      |=  [a=[* earth-address-info] b=[* earth-address-info]]
      ?~  last-heard.a  &
      ?~  last-heard.b  |
      %+  lth
          u.last-heard.a
          u.last-heard.b
    |-
    ?~  ads  cor
    =*  adr  i.ads
    =/  new  [id.adr address.adr port.adr]
    ?.  ?&  (peer-services-are-sufficient services.adr)
            |(?=(%ipv4 id.adr) ?=(%ipv6 id.adr))
            !(~(has by earth-blacklist) new)
        ==
      %=  $
          ads  t.ads
      ==
    =/  pre  (~(get by earth-addresses) new)
    =/  ard
      ^-  $@(~ earth-address-info)
      =/  tim  (de-earth-time time.adr)
      ?~  pre
        %*  p
            p=*earth-address-info
            address-provenance  [%network erp]
            last-heard          [~ tim]
            services            services.adr
        ==
      ?.  ?&  ?=(%network -.address-provenance.u.pre)
              ?=(%unknown address-rank.u.pre)
              |(?=(~ last-heard.u.pre) (gth tim u.last-heard.u.pre))
          ==
        ~
      %_  u.pre
          address-provenance  [%network erp]
          last-heard          [~ tim]
          services            services.adr
      ==
    ?~  ard
      %=  $
          ads  t.ads
      ==
    =/  evict-old-address
      ?&  ?=(~ pre)
          (gte len target-addresses.config)
      ==
    ?:  &(evict-old-address ?=(~ replaceable-addrs))
      %=  $
          ads  t.ads
      ==
    =?  cor  evict-old-address
      ?~  replaceable-addrs  cor
      %-  del-address
          p.i.replaceable-addrs
    =?  replaceable-addrs  evict-old-address
      ?~  replaceable-addrs  ~
          t.replaceable-addrs
    =.  cor
      =.  earth-addresses
        %+  ~(put by earth-addresses)
            new
            ard
      %-  emit
      %-  ~(addresses make-update ~)
      :+  %put
          new
          ard
    =?  len  &(?=(~ pre) !evict-old-address)  +(len)
    %=  $
        ads  t.ads
    ==
  =.  cor  connect-to-more-peers
  =/  num-addrs  ~(wyt in earth-addresses)
  ?:  (gte num-addrs target-addresses.config)  cor
  =/  som  (get-some-peer |)
  ?~  som  cor
  %-  emit
  %-  ~(send tcp u.som)
  %-  ~(write ne:b-ser network)
  :~  [%getaddr ~]
  ==
::
++  handle-message
  |=  [erp=earth-address msg=message:b-net]
  ^+  cor
  =/  erd  (~(got by earth-peers) erp)
  ?+  -.msg  cor  :: TODO: add a case for all messages where the handshake is checked at a minimum
  ::
      %version
    ~?  verb.config  msg
    ?:  handshake-done.erd
      %^  disconnect-peer  &
          ['version message after handshake' ~^~d10]
          erp
    ?:  got-version.erd
      %^  disconnect-peer  &
          ['redundant version message' ~^~d10]
          erp
    ?:  (lth version.msg minimum-peer-protocol-version.config)
      %^  disconnect-peer  &
          ['incompatible protocol version' ~^~d3]
          erp
    ?.  (peer-services-are-sufficient services.msg)
      %^  disconnect-peer  &
          ['insufficient services' ~^~d3]
          erp
    =:  got-version.erd      &
        services.erd         services.msg
        starting-height.erd  starting-height.msg
      ==
    =.  cor  (update-peer erp erd)
    %-  emit
    %-  ~(send tcp erp)
    %-  ~(write ne:b-ser network)
    :+  [%sendheaders ~]
        [%sendaddrv2 ~]
    ?.  activate-mempool  ~
    :~  [%wtxidrelay ~]
        [%sendcmpct | 2]
    ==
  ::
      %wtxidrelay
    ~?  verb.config  msg
    ?:  handshake-done.erd
      %^  disconnect-peer  &
          ['wtxidrelay message after handshake' ~^~d10]
          erp
    ?.  got-version.erd
      %^  disconnect-peer  &
          ['wtxidrelay message before version message' ~^~d10]
          erp
    =.  wtxidrelay.erd  &
    %+  update-peer  erp  erd
  ::
      %verack
    ~?  verb.config  msg
    ?:  handshake-done.erd
      %^  disconnect-peer  &
          ['verack message after handshake' ~^~d10]
          erp
    ?.  got-version.erd
      %^  disconnect-peer  &
          ['verack message before version message' ~^~d10]
          erp
    =.  handshake-done.erd  &
    =.  cor  (update-peer erp erd)
    =.  cor
      %-  emit
      %-  ~(send tcp erp)
      %-  ~(write ne:b-ser network)
      :+  [%verack ~]
          [%getheaders make-block-locator ~]
      ?:  (gte ~(wyt in earth-addresses) target-addresses.config)  ~
      :~  [%getaddr ~]
      ==
    %-  send-ping
        erp
  ::
      %ping
    ?.  handshake-done.erd
      %^  disconnect-peer  &
          ['ping message before handshake' ~^~d10]
          erp
    %-  emit
    %-  ~(send tcp erp)
    %-  ~(write ne:b-ser network)
    :~  [%pong nonce.msg]
    ==
  ::
      %pong
    ?.  handshake-done.erd
      %^  disconnect-peer  &
          ['pong message before handshake' ~^~d10]
          erp
    ?~  outbound-ping.erd  cor
    ?.  =(nonce.msg nonce.u.outbound-ping.erd)  cor
    =.  ping-average.erd
      %+  update-ping-average
          ping-average.erd
      %+  sub
          now.bowl
          time.u.outbound-ping.erd
    %+  update-peer
        erp
    %=  erd
        outbound-ping  ~
    ==
  ::
      %addr
    ~?  verb.config  [%addr (lent addresses.msg)]
    ?.  handshake-done.erd
      %^  disconnect-peer  &
          ['addr message before handshake' ~^~d10]
          erp
    ?:  =(~ addresses.msg)
      %^  disconnect-peer  &
          ['addr message with null addresses' ~^~d10]
          erp
    %+  handle-addrv2  erp
    %+  turn  addresses.msg
    |=  adr=address-v1:b-net
    ^-  address-v2:b-net
    :*  time.adr
        services.adr
        %ipv6
        `@`ip.adr
        port.adr
    ==
  ::
      %addrv2
    ~?  verb.config  [%addrv2 (lent addresses.msg)]
    ?.  handshake-done.erd
      %^  disconnect-peer  &
          ['addrv2 message before handshake' ~^~d10]
          erp
    ?:  =(~ addresses.msg)
      %^  disconnect-peer  &
          ['addrv2 message with null addresses' ~^~d10]
          erp
    %+  handle-addrv2
        erp
        addresses.msg
  ::
      %inv
    ~?  verb.config  %inv
    ?.  handshake-done.erd
      %^  disconnect-peer  &
          ['inv message before handshake' ~^~d10]
          erp
    =/  inv
      =-  %_  -
              msg-block  (flop msg-block)
              msg-tx     (flop msg-tx)
              msg-wtx    (flop msg-wtx)
          ==
      %+  roll  inventory.msg
      |=  $:  [type=inventory-type:b-net hash=@ux]
          $=  acc
          $:  msg-block=(list block-hash)
              msg-tx=(list txid)
              msg-wtx=(list wtxid)
          ==  ==
      ?+  type  acc
          :: %msg-block  acc(msg-block [hash msg-block])
          %msg-tx     acc(msg-tx [hash msg-tx.acc])
          %msg-wtx    acc(msg-wtx [hash msg-wtx.acc])
      ==
    ?^  msg-tx.inv
      %^  disconnect-peer  &
          ['sent msg-tx instead of msg-wtx' ~^~d10]
          erp
    =?  cor  .?(msg-wtx.inv)
      =/  dat
        ^-  inventory:b-net
        %+  murn  msg-wtx.inv
        |=  wtx=wtxid
        ?:  (~(has by mempool) wtx)  ~
        :+  ~
            %msg-wtx
            wtx
      %-  emit
      %-  ~(send tcp erp)
      %-  ~(write ne:b-ser network)
      :~  [%getdata dat]
      ==
    cor
  ::
      %getdata
    ?.  handshake-done.erd
      %^  disconnect-peer  &
          ['getdata message before handshake' ~^~d10]
          erp
    |-
    ?~  inventory.msg  cor
    =*  inv  i.inventory.msg
    =.  cor
      ?.  ?|  ?=(%msg-tx type.inv)
              ?=(%msg-wtx type.inv)
              ?=(%msg-witness-tx type.inv)
          ==
        cor
      :: serve a tx that was previously announced by inv
      %-  emit
      %-  ~(send tcp erp)
      %-  ~(write ne:b-ser network)
      :_  ~
      =/  txn  (~(get by tx-broadcast-cache) hash.inv)
      ?~  txn  [%notfound inv ~]
      :-  %tx
      ?.  ?=(%msg-tx type.inv)  u.txn
      %_  u.txn
          flag  0
      ==
    %=  $
        inventory.msg  t.inventory.msg
    ==
  ::
      %cmpctblock
    =/  haz  (make-block-hash:b-ser block-header.msg)
    ?>  =(haz block-hash.best-block)
    =/  dis  (make-mempool-short-ids nonce.msg block-header.msg)
    =/  matches
      %+  murn  shortids.msg
      |=  shortid=@ux
      %-  ~(get by dis)
          shortid
    =^  del  mempool
      =/  del  *(set [wtxid %confirmed])
      |-
      ?~  matches  [del mempool]
      %=  $
          matches  t.matches
          mempool  (~(del by mempool) i.matches)
          del      (~(put in del) [i.matches %confirmed])
      ==
    %-  emit
    %-  res:~(mempool make-update ~)
    :-  %del
        del
  ::
      %tx
    ?.  activate-mempool  cor
    =*  txn  transaction.msg
    =/  wtx  (make-wtxid:b-ser txn)
    ?:  (~(has by mempool) wtx)  cor
    =/  new
      ^-  mempool-entry
      :*  now.bowl
          (make-txid:b-ser txn)
          (calc-transaction-weight txn)
          txn
      ==
    =.  mempool  (~(put by mempool) wtx new)
    =.  cor
      =/  ous
        %~  tap  in
        %+  roll  outputs.txn
        |=  [out=transaction-output acc=(set script-hash)]
        %-  ~(put in acc)
        %-  shay
            script-pubkey.out
      %-  emil
      :+  (res:~(mempool make-update ~) [%put wtx new])
          (~(res ~(mempool-by-wtxid make-update ~) wtx) wtx new)
      %+  turn  ous
      |=  haz=script-hash
          (~(res ~(mempool-by-script-hash make-update ~) haz) wtx new)
    ?.  (gth ~(wyt in mempool) mempool-max-txs.config)  cor
    =/  old
      =<  wtxid.old
      %-  ~(rep by mempool)
      |=  [[key=wtxid val=mempool-entry] old=[=wtxid =mempool-entry]]
      ?:  (lte time.val time.mempool-entry.old)  old
      :-  key
          val
    =.  mempool  (~(del by mempool) old)
    =.  cor
      %-  emit
      %-  res:~(mempool make-update ~)
      :-  %del
          (silt [old %evicted] ~)
    cor
  ::
      %block
    ?.  handshake-done.erd
      %^  disconnect-peer  &
          ['block message before handshake' ~^~d10]
          erp
    :: find a known, valid header corresponding to this block,
    :: and verify this block's transactions against that header's merkle root
    =*  bok  block.msg
    =/  haz  (make-block-hash:b-ser -.bok)
    =/  hed  (~(got by block-headers) haz)
    =*  het  block-height.hed
    =*  wok  chainwork.hed
    =/  mer  (make-merkle-root:b-val +.bok)
    ?.  =(mer merkle-root.block-header.hed)
      ~?  verb.config  %block-merkle-root-verification-fail
      %^  disconnect-peer  &
          ['block failed merkle root verification' ~^~d10]
          erp
    =?  block-cache  (height-is-in-cache-range het block-cache-range.config)
      %+  ~(put by block-cache)
          het
          bok
    :: update any subscriptions pending this block
    =/  hash-reqs  ~(tap in (~(get ju pending-block-hash-reqs) haz))
    =.  cor
      |-
      ?~  hash-reqs  cor
      =.  cor
        ?+  -.i.hash-reqs  cor
        ::
            %block
          =.  pending-block-hash-reqs
            %+  ~(del ju pending-block-hash-reqs)
                haz
                i.hash-reqs
          %-  emil
          %-  ~(res ~(block-by-hash make-update ~) haz)
          :_  bok
          %:  make-block-info
              het
              haz
              wok
          ==
        ::
            %transaction
          =.  pending-block-hash-reqs
            %+  ~(del ju pending-block-hash-reqs)
                haz
                i.hash-reqs
          =/  txn  (get-transaction-from-block txid.i.hash-reqs bok)
          %-  emil
          %-  ~(res ~(transaction make-update ~) haz txid.i.hash-reqs)
          ?~  txn  ~
          :_  txn
          %:  make-block-info
              het
              haz
              wok
          ==
        ::
        ==
      %=  $
          hash-reqs  t.hash-reqs
      ==
    =/  height-reqs  ~(tap in (~(get ju pending-block-height-reqs) het))
    =.  cor
      |-
      ?~  height-reqs  cor
      =.  cor
        ?+  -.i.height-reqs  cor
        ::
            %block
          =.  pending-block-height-reqs
            %+  ~(del ju pending-block-height-reqs)
                het
                i.height-reqs
          %-  emil
          %-  ~(res ~(block-by-height make-update ~) het)
          :_  bok
          %:  make-block-info
              het
              haz
              wok
          ==
        ::
        ==
      %=  $
          height-reqs  t.height-reqs
      ==
    cor
  ::
      %cfilter
    ?.  handshake-done.erd
      %^  disconnect-peer  &
          ['cfilter message before handshake' ~^~d10]
          erp
    ?>  =(0 filter-type.msg)
    :: verify this filter against our filter headers
    =*  fil  filter.msg
    =*  haz  block-hash.msg
    =/  hed  (~(got by block-headers) haz)
    =*  het  block-height.hed
    =*  wok  chainwork.hed
    ?>  =(haz (got:on-bh-index bh-index block-height.hed))
    =/  prev-height
      ^-  (unit block-height)
      ?:  =(0 block-height.hed)  ~
      :-  ~
      %-  dec
          block-height.hed
    =/  prev-hash
      ^-  (unit block-hash)
      ?~  prev-height  ~
      :-  ~
      %+  got:on-bh-index
          bh-index
          u.prev-height
    =/  prev-filter-header
      ?~  prev-hash  0x0
      %-  ~(got by filter-headers)
          u.prev-hash
    =/  this-filter-header
      %-  ~(got by filter-headers)
          haz
    =/  fed
      %+  make-filter-header:b-fil
          prev-filter-header
      %-  make-filter-hash:b-fil
          fil
    ?.  =(fed this-filter-header)
      ~?  verb.config  %block-filter-verification-fail
      %^  disconnect-peer  &
          ['cfilter failed verification' ~^~d10]
          erp
    =?  filter-cache  (height-is-in-cache-range het filter-cache-range.config)
      %+  ~(put by filter-cache)
          het
          fil
    :: update any subscriptions pending this block filter
    =/  hash-reqs  ~(tap in (~(get ju pending-block-hash-reqs) haz))
    =.  cor
      |-
      ?~  hash-reqs  cor
      =.  cor
        ?+  -.i.hash-reqs  cor
        ::
            %block-filter
          =.  pending-block-hash-reqs
            %+  ~(del ju pending-block-hash-reqs)
                haz
                i.hash-reqs
          %-  emil
          %-  ~(res ~(block-filter-by-hash make-update ~) haz)
          :_  fil
          %:  make-block-info
              het
              haz
              wok
          ==
        ::
        ==
      %=  $
          hash-reqs  t.hash-reqs
      ==
    =/  height-reqs  ~(tap in (~(get ju pending-block-height-reqs) het))
    =.  cor
      |-
      ?~  height-reqs  cor
      =.  cor
        ?+  -.i.height-reqs  cor
        ::
            %block-filter
          =.  pending-block-height-reqs
            %+  ~(del ju pending-block-height-reqs)
                het
                i.height-reqs
          %-  emil
          %-  ~(res ~(block-filter-by-height make-update ~) het)
          :_  fil
          %:  make-block-info
              het
              haz
              wok
          ==
        ::
        ==
      %=  $
          height-reqs  t.height-reqs
      ==
    cor
  ::
      %cfheaders
    ~?  verb.config  [%filter-headers-from erp]
    ?.  handshake-done.erd
      %^  disconnect-peer  &
          ['cfheaders message before handshake' ~^~d10]
          erp
    =/  len  (lent filter-hashes.msg)
    =/  tip  (~(got by filter-headers) block-hash.best-filter-header)
    =/  til  (got:on-bh-index bh-index (add block-height.best-filter-header len))
    ?>  =(0 filter-type.msg)
    ?>  =(tip previous-filter-header.msg)  :: TODO: follow up on mismatch
    ?>  =(til stop-hash.msg)
    =/  pre  previous-filter-header.msg
    =/  het  +(block-height.best-filter-header)
    =/  is-sync-response
      ?&  ?=(^ header-sync-req)
          ?=(%filter-header for.u.header-sync-req)
          =(block-hash.best-filter-header at.u.header-sync-req)
          =(erp who.u.header-sync-req)
      ==
    =?  cor  is-sync-response
      =/  syc  header-sync-req
      =.  header-sync-req  ~
      %-  emit
      %-  end-header-sync-retry-timer
          syc
    =/  was-synced  is-fully-synced
    |-
    ?~  filter-hashes.msg
      ?.  is-fully-synced  continue-syncing-headers
      ?:  was-synced  cor
      %-  emit
      %~  is-synced  make-update  ~
    =/  haz  (got:on-bh-index bh-index het)
    =/  fed  (make-filter-header:b-fil pre i.filter-hashes.msg)
    =:  best-filter-header  [het haz]
        filter-headers      (~(put by filter-headers) haz fed)
      ==
    =/  height-reqs  ~(tap in (~(get ju pending-block-height-reqs) het))
    =.  cor
      |-
      ?~  height-reqs  cor
      =.  cor
        ?+  -.i.height-reqs  cor
        ::
            %filter-header
          =.  pending-block-height-reqs
            %+  ~(del ju pending-block-height-reqs)
                het
                i.height-reqs
          %-  emil
          %-  ~(res ~(filter-header-by-height make-update ~) het)
              fed
        ::
            %block-filter
          =/  som  (get-some-peer |)
          ?~  som  cor
          =/  req  [%block-filter ~]
          =.  cor  (emit (set-pending-block-height-req-timer het req))
          %-  emit
          %-  ~(send tcp u.som)
          %-  ~(write ne:b-ser network)
          :~  (make-getcfilters-message het haz)
          ==
        ::
        ==
      %=  $
          height-reqs  t.height-reqs
      ==
    %=  $
        filter-hashes.msg   t.filter-hashes.msg
        pre                 fed
        het                 +(het)
    ==
  ::
      %headers
    ~?  verb.config  [%headers-from erp]
    ?.  handshake-done.erd
      %^  disconnect-peer  &
          ['headers message before handshake' ~^~d10]
          erp
    =/  is-sync-response
      ?&  ?=(^ header-sync-req)
          ?=(%block-header for.u.header-sync-req)
          =(block-hash.best-block at.u.header-sync-req)
          =(erp who.u.header-sync-req)
      ==
    =?  cor  is-sync-response
      =/  syc  header-sync-req
      =.  header-sync-req  ~
      %-  emit
      %-  end-header-sync-retry-timer
          syc
    =/  was-synced  is-fully-synced
    |-
    ?~  headers.msg    :: TODO: increase known height of this peer if now greater
      ?:  is-fully-synced  cor
      =?  cor  was-synced
        :: if we were synced and now aren't, it is because of a reorg
        %-  emit
        %~  is-synced  make-update  ~
      continue-syncing-headers
    =*  hed  i.headers.msg
    =/  val  (~(validate-block-header he:b-val now.bowl network block-headers) hed)
    ?-  -.val
    ::
        %redundant
      ?.  .?(t.headers.msg)
        ~?  verb.config  %redundant-headers
        ?:  |(?=(^ header-sync-req) is-fully-synced)  cor
        continue-syncing-headers
      %=  $
          headers.msg  t.headers.msg
      ==
    ::
        %orphan
      ~?  verb.config  [%orphan-block-header block-hash.val hed]
      :: TODO: save orphan headers per peer while unsynced and then process them when synced becomes true
      =.  cor
        %-  emit
        %-  ~(send tcp erp)
        %-  ~(write ne:b-ser network)
        :~  [%getheaders make-block-locator ~]
        ==
      ?:  |(?=(^ header-sync-req) is-fully-synced)  cor
      continue-syncing-headers
    ::
        %invalid
      ~?  verb.config  [%invalid-block-header block-hash.val validation-checks.val hed]
      =.  cor
        %^  disconnect-peer  &
            ['invalid block header' ~^~d10]
            erp
      ?:  |(?=(^ header-sync-req) is-fully-synced)  cor
      continue-syncing-headers
    ::
        %valid
      =*  haz  block-hash.val
      =*  het  block-height.val
      =*  wok  chainwork.val
      =.  block-headers
        %+  ~(put by block-headers)
            haz
            [het wok hed]
      =/  is-new-best-block  (gth wok chainwork.best-block)
      =/  is-extending-best  =(block-hash.best-block previous-block-hash.hed)
      =/  is-reorg  &(is-new-best-block !is-extending-best)
      ?.  is-reorg
        =?  cor  is-new-best-block  :: TODO: if not extending best, a follow up request should be sent to *that* peer
          =.  best-block  [haz het wok]
          =.  bh-index    (put:on-bh-index bh-index het haz)
          =.  cor
            %-  emit
            %-  ~(best-block make-update ~)
            :+  %new
                het
                haz
          =.  filter-cache
            ?:  =(0 filter-cache-range.config)  ~
            ?:  (gth filter-cache-range.config block-height.best-block)  filter-cache
            %-  ~(del by filter-cache)
            %+  sub
                block-height.best-block
                filter-cache-range.config
          =.  block-cache
            ?:  =(0 block-cache-range.config)  ~
            ?:  (gth block-cache-range.config block-height.best-block)  block-cache
            %-  ~(del by block-cache)
            %+  sub
                block-height.best-block
                block-cache-range.config
          =/  height-reqs  ~(tap in (~(get ju pending-block-height-reqs) het))
          =.  cor
            |-
            ?~  height-reqs  cor
            =.  cor
              ?+  -.i.height-reqs  cor
              ::
                  %block-header
                =.  pending-block-height-reqs
                  %+  ~(del ju pending-block-height-reqs)
                      het
                      i.height-reqs
                %-  emil
                %-  ~(res ~(block-header-by-height make-update ~) het)
                :_  hed
                %:  make-block-info
                    het
                    haz
                    wok
                ==
              ::
                  %block
                =/  som  (get-some-peer |)
                ?~  som  cor
                =/  req  [%block ~]
                =.  cor  (emit (set-pending-block-height-req-timer het req))
                %-  emit
                %-  ~(send tcp u.som)
                %-  ~(write ne:b-ser network)
                :~  [%getdata [%msg-witness-block haz] ~]
                ==
              ::
              ==
            %=  $
                height-reqs  t.height-reqs
            ==
          =?  cor  &(activate-mempool =(~ t.headers.msg) block-headers-are-synced)
            %-  emit
            %-  ~(send tcp erp)
            %-  ~(write ne:b-ser network)
            :~  [%getdata [%msg-cmpct-block block-hash.best-block] ~]  :: TODO: pending req state for compact blocks
            ==
          cor
        %=  $
            headers.msg  t.headers.msg
        ==
      :: reorg case
      :: - roll back bh-index to the last common block,
      ::   and graft on the new best branch.
      :: - handle changing the best-filter-header
      :: - clear affected block and filter cache entries
      :: - update affected subscriptions
      ::
      =/  new-best-block  `^best-block`[haz het wok]
      =/  [last-common-block=[=block-height =block-hash] new-best-branch=^bh-index]
        =/  new-set
          %-  ~(gas in *(set [block-height block-hash]))
          :~  [block-height.new-best-block block-hash.new-best-block]
          ==
        =/  old-set
          %-  ~(gas in *(set [block-height block-hash]))
          :~  [block-height.best-block block-hash.best-block]
          ==
        =/  new-hash  previous-block-hash.hed
        =/  old-hash
          =<  previous-block-hash.block-header
              (~(got by block-headers) block-hash.best-block)
        |-
        =/  int  (~(int in old-set) new-set)
        ?^  int
          =*  last-common  n.int
          =/  new-branch  (gas:on-bh-index *^bh-index ~(tap in new-set))
          :-  last-common
          %^  lot:on-bh-index
              new-branch
              [~ -.last-common]
              ~
        =/  new-head  (~(got by block-headers) new-hash)
        =/  old-head  (~(got by block-headers) old-hash)
        %=  $
            new-set   (~(put in new-set) block-height.new-head new-hash)
            old-set   (~(put in old-set) block-height.old-head old-hash)
            new-hash  previous-block-hash.block-header.new-head
            old-hash  previous-block-hash.block-header.old-head
        ==
      =/  stale-branch
        %^  lot:on-bh-index  bh-index
            [~ block-height.last-common-block]
            ~
      =.  bh-index
        %^  lot:on-bh-index  bh-index
            ~
        :-  ~
        =<  key.head
        %-  pop:on-bh-index
            stale-branch
      =.  bh-index
        %+  uni:on-bh-index
            bh-index
            new-best-branch
      =.  best-block  new-best-block
      =.  best-filter-header
        =/  las  last-common-block
        |-
        =/  fed  (~(get by filter-headers) block-hash.las)
        ?~  fed  best-filter-header
        =.  best-filter-header  las
        =/  nex  +(block-height.las)
        =/  nax  (get:on-bh-index bh-index nex)
        ?~  nax  best-filter-header
        %=  $
            las  [nex u.nax]
        ==
      =.  cor
        =/  sal  (tap:on-bh-index stale-branch)
        |-
        ?~  sal  cor
        %=  $
            sal           t.sal
            filter-cache  (~(del by filter-cache) key.i.sal)
            block-cache   (~(del by block-cache) key.i.sal)
        ==
      =.  cor
        %-  emit
        %-  ~(best-block make-update ~)
        :+  %reorg-rollback
            last-common-block
        %-  flop
        %-  tap:on-bh-index
            stale-branch
      =.  cor
        %-  emil
        %-  ~(rep by pending-block-hash-reqs)
        |=  [[key=block-hash val=(set pending-block-hash-req)] acc=(list card)]
        %+  weld  acc
        %+  turn  ~(tap in val)
        |=  req=pending-block-hash-req
        ?-  -.req
            %block-filter  ~(end ~(block-filter-by-hash make-update ~) key)
            %block         ~(end ~(block-by-hash make-update ~) key)
            %transaction   ~(end ~(transaction make-update ~) key txid.req)
        ==
      =.  pending-block-hash-reqs  ~
      =.  cor
        %-  emil
        %-  ~(rep by pending-block-height-reqs)
        |=  [[key=block-height val=(set pending-block-height-req)] acc=(list card)]
        %+  weld  acc
        %+  turn  ~(tap in val)
        |=  req=pending-block-height-req
        ?-  -.req
            %block-header   ~(end ~(block-header-by-height make-update ~) key)
            %filter-header  ~(end ~(filter-header-by-height make-update ~) key)
            %block-filter   ~(end ~(block-filter-by-height make-update ~) key)
            %block          ~(end ~(block-by-height make-update ~) key)
        ==
      =.  pending-block-height-reqs  ~
      =.  cor
        %-  emil
        %+  turn  (tap:on-bh-index new-best-branch)
        |=  [key=block-height val=block-hash]
        %-  ~(best-block make-update ~)
        :+  %new
            key
            val
      %=  $
          headers.msg  t.headers.msg
      ==
    ::
    ==
  ::
  ==
::
++  tcp
  |_  erp=earth-address
  ::
  ++  wire
    ?>  ?|  ?=(%ipv4 net-id.erp)
            ?=(%ipv6 net-id.erp)
        ==
    %+  weld
        /tcp
    %-  en-earth-peer-path
        erp
  ::
  ++  open
    ^-  card
    =/  wir  wire
    =/  ady
      ?+  net-id.erp  !!
          %ipv4  [%if `@if``@`address.erp port.erp]
          %ipv6  [%is `@is``@`address.erp port.erp]
      ==
    :*  %pass  wir  %arvo  %m
        %connect  wir  ady
    ==
  ::
  ++  close
    ^-  card
    =/  wir  wire
    :*  %pass  wir  %arvo  %m
        %close  wir
    ==
  ::
  ++  send
    |=  dat=octs
    ^-  card
    =/  wir  wire
    :*  %pass  wir  %arvo  %m
        %send  wir  dat
    ==
  ::
  --
::
  ::
::
++  init-config                                            :: TODO: find optimal default config values
  %*  p
      p=*^config
      verb                                         |
      target-addresses                             500
      target-peers                                 10
      target-priority-peers                        5
      minimum-peer-protocol-version                70.016
      node-network.required-peer-services          &
      node-witness.required-peer-services          &
      node-compact-filters.required-peer-services  &
      priority-peer-base-ping-average              (div ~s1 2)
      priority-peer-minimum-uptime                 ~m1
      peer-handshake-timeout                       ~s7
      ping-interval                                ~m2
      pending-req-retry-interval                   ~s5
      header-sync-retry-interval                   ~s5
      tx-inv-broadcast-retry-interval              ~s15
      tx-broadcast-cache-expiration                ~s30
      blacklist-cleanup-interval                   ~d1
      filter-cache-range                           100.000
      block-cache-range                            144
      mempool-cleanup-interval                     ~h1
      mempool-expiry-duration                      ~h4
      mempool-max-txs                              80.000
  ==
::
++  init
  ^+  cor
  :: %mainnet by default
  :: in order to use a test network, change the parameter below.
  :: (if the agent was already running, you must nuke it and rebuild)
  =.  network  %mainnet
  =/  gen  (genesis-block-header:b-val network)
  =/  val  (~(validate-block-header he:b-val now.bowl network block-headers) gen)
  ?>  ?=(%valid -.val)
  =*  haz  block-hash.val
  =*  het  block-height.val
  =*  wok  chainwork.val
  =.  config  init-config
  =.  cor  schedule-blacklist-cleanup
  =?  cor  activate-mempool  schedule-mempool-cleanup
  %_  cor
      services       services(node-witness &)
  ::
      best-block     [haz het wok]
      bh-index       (put:on-bh-index bh-index het haz)
      block-headers  (~(put by block-headers) haz het wok gen)
  ::
      best-filter-header  [het haz]
      filter-headers      (~(put by filter-headers) haz genesis-filter-header:b-fil)
  ==
::
++  save
  ^-  vase
  !>  state
::
++  load
  |=  vaz=vase
  ^+  cor
  =/  old  !<(state-n vaz)
  =?  old  ?=(%0 -.old)  (state-0-to-1 old)
  =?  old  ?=(%1 -.old)  (state-1-to-2 old)
  =?  old  ?=(%2 -.old)  (state-2-to-3 old)
  ?>       ?=(%3 -.old)
  =.  state  old
  =.  cor  connect-to-more-peers
  =.  cor  (emit end-blacklist-cleanup-timer)
  =.  cor  schedule-blacklist-cleanup
  =?  cor  .?(mempool)  (emit end-mempool-cleanup-timer)
  =?  cor  .?(mempool)  schedule-mempool-cleanup
  cor
::
++  state-2-to-3
  |=  [%2 old=state-2]
  :-  %3
  ^-  state-3
  :*  network.old
      protocol-version.old
      services.old
      init-config
      earth-peers.old
      earth-addresses.old
      earth-blacklist.old
      next-blacklist-timer.old
      pending-block-hash-reqs.old
      pending-block-height-reqs.old
      header-sync-req.old
      tx-inv-broadcast-queue.old
      tx-broadcast-cache.old
      best-block.old
      bh-index.old
      best-filter-header.old
      filter-headers.old
      filter-cache.old
      block-headers.old
      block-cache.old
      |
      *@da
      *^mempool
  ==
::
++  state-1-to-2
  |=  [%1 old=state-1]
  :-  %2
  ^-  state-2
  :*  network.old
      protocol-version.old
      services.old
      init-config
      earth-peers.old
      earth-addresses.old
      earth-blacklist.old
      *@da
      pending-block-hash-reqs.old
      pending-block-height-reqs.old
      header-sync-req.old
      tx-inv-broadcast-queue.old
      tx-broadcast-cache.old
      best-block.old
      bh-index.old
      best-filter-header.old
      filter-headers.old
      ~
      block-headers.old
      ~
  ==
::
++  state-0-to-1
  |=  [%0 old=state-0]
  :-  %1
  ^-  state-1
  =/  new-earth-peers
    ^-  ^earth-peers
    %-  ~(urn by earth-peers.old)
    |=  [erp=earth-address erd=earth-peer-state:state-0]
    ^-  earth-peer-state
    :*  got-version=handshake-done.erd
        wtxidrelay.erd
        handshake-done.erd
        starting-height.erd
        services.erd
        connection-opened.erd
        last-heard.erd
        ping-average.erd
        outbound-ping.erd
        buffer.erd
    ==
  =/  new-earth-addresses
    ^-  ^earth-addresses
    %-  ~(urn by earth-addresses.old)
    |=  [erp=earth-address ard=earth-address-info:state-0]
    ^-  earth-address-info
    =/  rank
      ?:  ?=(%userspace -.address-provenance.ard)  %priority
      ?-  ping-average.ard
          ^  %known
          ~  %unknown
      ==
    :*  address-provenance.ard
        rank
        last-heard.ard
        services.ard
    ==
  =/  new-earth-blacklist
    ^-  ^earth-blacklist
    %-  ~(urn by blacklist.old)
    |=  [erp=earth-address wen=time]
    ^-  earth-blacklist-info
    :*  wen
        'N/A (migrated from state-0)'
        [~ ~d3]
    ==
  :*  network.old
      protocol-version.old
      services.old
      **
      new-earth-peers
      new-earth-addresses
      new-earth-blacklist
      pending-block-hash-reqs.old
      pending-block-height-reqs.old
      header-sync-req.old
      tx-inv-broadcast-queue.old
      tx-broadcast-cache.old
      best-block.old
      bh-index.old
      best-filter-header.old
      filter-headers.old
      *filter-cache:state-1
      block-headers.old
      *block-cache:state-1
  ==
::
--
::
^-  agent:gall
|_  =bowl:gall
+*  this  .
    cor  ~(. +> [bowl ~])
::
++  on-init
  ^-  (quip card _this)
  =^  cards  state  abet:init:cor
  :-  cards  this
::
++  on-save
  ^-  vase
  =<  save  cor
::
++  on-load
  |=  =vase
  ^-  (quip card _this)
  =^  cards  state  abet:(load:cor vase)
  :-  cards  this
::
++  on-poke
  |=  [=mark =vase]
  ^-  (quip card _this)
  =^  cards  state  abet:(poke:cor mark vase)
  :-  cards  this
::
++  on-watch
  |=  =path
  ^-  (quip card _this)
  =^  cards  state  abet:(watch:cor path)
  :-  cards  this
::
++  on-leave
  |=  =path
  ^-  (quip card _this)
  =^  cards  state  abet:(leave:cor path)
  :-  cards  this
::
++  on-peek
  |=  =path
  ^-  (unit (unit cage))
  %-  peek:cor  path
::
++  on-agent
  |=  [=wire =sign:agent:gall]
  ^-  (quip card _this)
  =^  cards  state  abet:(agent:cor wire sign)
  :-  cards  this
::
++  on-arvo
  |=  [=wire sign=sign-arvo]
  ^-  (quip card _this)
  =^  cards  state  abet:(arvo:cor wire sign)
  :-  cards  this
::
++  on-fail
  |=  [=term =tang]
  ^-  (quip card _this)
  =^  cards  state  abet:(fail:cor term tang)
  :-  cards  this
--

