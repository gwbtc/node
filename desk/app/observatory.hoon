/-  *observatory
/+  nym=mnemonyms
/*  english  %txt  /fil/wordlists/english/txt
|%
::
+$  state-0
  $:  =protocol
      =peers
  ==
::
+$  state-n
  $%  [%0 state-0]
  ==
::
+$  card  card:agent:gall
--
::
=+  [%0 *state-0]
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
  ?.  =(src.bowl our.bowl)  !!
  ?.  ?=(%observatory-action mak)  ~|(bad-poke/mak !!)
  =/  act  !<(observatory-action vaz)
  ?-  -.act
      %refresh-peer  (refresh-peer p.act)
      %refresh-peers  refresh-peers
  ==
::
++  peek
  |=  poe=(pole @ta)
  ^-  (unit (unit cage))
  ?.  =(src.bowl our.bowl)  !!
  ?+  poe  ~
  ::
      [%x %our ~]
    =/  dom=domain
      ?.  &(=(%pawn (clan:title our.bowl)) (gall-running:scry gw-agent))
        [%azimuth ~]
      [%groundwire %.y (de:ship:me our.bowl)]
    :+  ~  ~
    :-  %observatory-update
    !>
    ^-  observatory-update
    :-  %our
    :*  our.bowl
        (jael-sein:scry our.bowl)
        protocol
        dom
    ==
  ::
  ==
::
++  watch
  |=  poe=(pole @ta)
  ^+  cor
  ?.  =(src.bowl our.bowl)  !!
  ?+  poe  !!
  ::
      [%peers ~]
    %-  emit
    %-  ~(peers make-update ~ src.bowl)
    :-  %all
        peers
  ::
  ==
::
++  leave
  |=  poe=(pole @ta)
  ^+  cor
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
  cor
::
++  agent
  |=  [wir=wire sin=sign:agent:gall]
  ^+  cor
  cor
::
  ::
::
++  me  ~(. me:nym [.y 128 english])
++  gw-agent  %gw-btc
::
++  refresh-peers
  ^+  cor
  =^  pez  protocol
    ^-  [(map ship (pair ?(%peer %chum) ?(%alien %known))) ^protocol]
    ?:  =(%mesa protocol)  [ames-chums:scry protocol]
    =/  cuz  ames-chums:scry
    ?^  cuz  [cuz %mesa]
    :_  %ames
    %-  ~(urn by ames-peers:scry)
    |=  [who=ship kno=?(%alien %known)]
    :-  %peer
        kno
  =/  [verified=(set @p) trusted=(set @p)]
    ?.  (gall-running:scry gw-agent)  [~ ~]
    :-  (~(uni in gw-confidential:scry) ~(key by gw-points:scry))
        ~(key by gw-trusted:scry)
  =/  raw
    ^-  (map ship peer)
    %-  ~(urn by pez)
    |=  [who=ship net=?(%peer %chum) kno=?(%alien %known)]
    ^-  peer
    ?-  kno
        %alien
      ?-  net
          %peer  [%alien-ames ~]
          %chum  [%alien-mesa ~]
      ==
        %known
      =/  dom  (peer-domain who verified trusted)
      ?-  net
          %peer  [%ames dom =+((ames-peer:scry who) ?>(?=(%known -<) ->))]
          %chum  [%mesa dom =+((ames-chum:scry who) ?>(?=(%known -<) ->))]
      ==
    ==
  =/  new
    ^-  ^peers
    %-  ~(urn by raw)
    |=  [who=@p per=peer]
    (sample-peer (~(get by peers) who) per)
  =/  dif
    ^-  ^peers
    %-  ~(rep by new)
    |=  [[who=@p sam=peer-sample] acc=^peers]
    =/  olp  (~(get by peers) who)
    ?~  olp  (~(put by acc) who sam)
    ?:  =([per activity-score]:sam [per activity-score]:u.olp)  acc
    (~(put by acc) who sam)
  =/  removed=?  ?=(^ (~(dif by peers) new))
  =.  peers  new
  ?:  removed  (emit (~(peers make-update ~) %all new))
  ?~  dif  cor
  %-  emit
  %-  ~(peers make-update ~)
  :-  %put
      dif
::
++  peer-domain
  |=  [who=@p verified=(set @p) trusted=(set @p)]
  ^-  domain
  ?.  =(%pawn (clan:title who))  [%azimuth ~]
  =/  ver=?  (~(has in verified) who)
  ?.  |(ver (~(has in trusted) who))  [%azimuth ~]
  [%groundwire ver (de:ship:me who)]
::
++  refresh-peer
  |=  who=@p
  ^+  cor
  =/  olp  (~(got by peers) who)
  =/  dom=domain
    ?-  -.per.olp
      %ames        domain.per.olp
      %mesa        domain.per.olp
      %alien-ames  [%azimuth ~]
      %alien-mesa  [%azimuth ~]
    ==
  =/  nep
    ^-  peer
    ?:  |(?=(%ames -.per.olp) ?=(%alien-ames -.per.olp))
      =/  amz  (ames-peer:scry who)
      ?-  -.amz
          %alien  [%alien-ames ~]
          %known  [%ames dom `peer-state:ames`+.amz]
      ==
    =/  cuz  (ames-chum:scry who)
    ?-  -.cuz
        %alien  [%alien-mesa ~]
        %known  [%mesa dom `fren-state:ames`+.cuz]
    ==
  =/  sam  (sample-peer `olp nep)
  =.  peers  (~(put by peers) who sam)
  ?:  =([per activity-score]:olp [per activity-score]:sam)  cor
  %-  emit
  %-  ~(peers make-update ~)
  :-  %put
  %-  malt
  :~  [who sam]
  ==
::
++  sample-peer
  |=  [old=(unit peer-sample) new=peer]
  ^-  peer-sample
  ?~  old  [new now.bowl 0]
  ?:  (lte now.bowl sampled-at.u.old)  u.old
  =/  elapsed  (sub now.bowl sampled-at.u.old)
  =/  millis  (div (mul 1.000 elapsed) ~s1)
  ?:  =(0 millis)  u.old
  =/  keep  (activity-decay millis)
  =/  prior  (mul keep activity-score.u.old)
  ::  A long gap gives us a new baseline, without credit for its advances.
  ?:  (gth elapsed ~m30)  [new now.bowl (div prior decay-scale)]
  =/  advances  (peer-advances per.u.old new)
  =/  rate  (div (mul (mul advances 60.000) 1.000.000) millis)
  =/  recent  (mul (sub decay-scale keep) rate)
  [new now.bowl (div (add prior recent) decay-scale)]
::
++  decay-scale  1.000.000.000.000
::
::  Apply a 15-minute half-life in fixed point, using the elapsed milliseconds.
++  activity-decay
  |=  millis=@ud
  ^-  @ud
  =/  factor=@ud  999.999.229.837  :: decay-scale * 2^(-1 / 900000), rounded
  =/  keep=@ud  decay-scale
  |-
  ?:  =(0 millis)  keep
  %=  $
    millis  (div millis 2)
    factor  (div (mul factor factor) decay-scale)
    keep    ?:(=(0 (mod millis 2)) keep (div (mul keep factor) decay-scale))
  ==
::
++  peer-advances
  |=  [old=peer new=peer]
  ^-  @ud
  ?:  &(?=(%ames -.old) ?=(%ames -.new))
    ?.  =([life rift]:p.old [life rift]:p.new)  0
    (add (ames-sent snd.p.old snd.p.new) (ames-received rcv.p.old rcv.p.new))
  ?:  &(?=(%mesa -.old) ?=(%mesa -.new))
    ?.  =([life rift]:p.old [life rift]:p.new)  0
    %-  ~(rep by flows.p.new)
    |=  [[sid=side:ames flo=flow-state:ames] total=@ud]
    =/  prev  (~(get by flows.p.old) sid)
    ?~  prev  total
    %+  add  total
    %+  add  (sequence-advance next.snd.u.prev next.snd.flo)
    (sequence-advance last-acked.rcv.u.prev last-acked.rcv.flo)
  0
::
++  ames-sent
  |=  $:  old=(map bone:ames message-pump-state:ames)
          new=(map bone:ames message-pump-state:ames)
      ==
  ^-  @ud
  %-  ~(rep by new)
  |=  [[bon=bone:ames pum=message-pump-state:ames] total=@ud]
  =/  prev  (~(get by old) bon)
  ?~  prev  total
  (add total (sequence-advance next.u.prev next.pum))
::
++  ames-received
  |=  $:  old=(map bone:ames message-sink-state:ames)
          new=(map bone:ames message-sink-state:ames)
      ==
  ^-  @ud
  %-  ~(rep by new)
  |=  [[bon=bone:ames sin=message-sink-state:ames] total=@ud]
  =/  prev  (~(get by old) bon)
  ?~  prev  total
  (add total (sequence-advance last-acked.u.prev last-acked.sin))
::
++  sequence-advance
  |=  [old=@ud new=@ud]
  ^-  @ud
  (sub new (min old new))
::
++  make-update
  |_  for=(unit ship)
  ::
  ++  peers
    |=  dat=peers-update
    ^-  card
    =/  paf  /peers
    %+  fact  paf  [%peers dat]
  ::
  ++  kick  |=(paf=path `card`[%give %kick paf^~ for])
  ++  fact
    |=  [paf=path upd=observatory-update]
    ^-  card
    =;  cag  [%give %fact ?-(for ~ paf^~, ^ ~) cag]
    :-  %observatory-update
    !>  upd
  ::
  --
::
++  scry
  |%
  ::
  ++  gall-running
    |=  dap=term
    .^  ?
        %gu
        /[(scot %p our.bowl)]/[(scot %tas dap)]/[(scot %da now.bowl)]/$
    ==
  ::
  ++  gw-points
    .^  (map @p gw-point)
        %gx
        /[(scot %p our.bowl)]/[(scot %tas gw-agent)]/[(scot %da now.bowl)]/points/noun
    ==
  ::
  ++  gw-trusted
    .^  (map @p @da)
        %gx
        /[(scot %p our.bowl)]/[(scot %tas gw-agent)]/[(scot %da now.bowl)]/trusted/noun
    ==
  ::
  ++  gw-confidential
    .^  (set @p)
        %gx
        /[(scot %p our.bowl)]/[(scot %tas gw-agent)]/[(scot %da now.bowl)]/confidential/noun
    ==
  ::
  ++  gw-attested
    .^  (map @p gw-satpoint)
        %gx
        /[(scot %p our.bowl)]/[(scot %tas gw-agent)]/[(scot %da now.bowl)]/attested/noun
    ==
  ::
  ++  gw-sponsees
    .^  (map @p [life=@ud since=@da])
        %gx
        /[(scot %p our.bowl)]/[(scot %tas gw-agent)]/[(scot %da now.bowl)]/sponsees/noun
    ==
  ::
  ++  gw-declined
    .^  (set @p)
        %gx
        /[(scot %p our.bowl)]/[(scot %tas gw-agent)]/[(scot %da now.bowl)]/declined/noun
    ==
  ::
  ++  gw-custody
    .^  gw-custody-log
        %gx
        /[(scot %p our.bowl)]/[(scot %tas gw-agent)]/[(scot %da now.bowl)]/custody/noun
    ==
  ::
  ++  ames-peers
    =-  (~(del by -) our.bowl)
    .^  (map ship ?(%alien %known))
        %ax
        /[(scot %p our.bowl)]//[(scot %da now.bowl)]/peers
    ==
  ::
  ++  ames-peer
    |=  who=@p
    .^  ship-state:ames
        %ax
        /[(scot %p our.bowl)]//[(scot %da now.bowl)]/peers/[(scot %p who)]
    ==
  ::
  ++  ames-chums
    =-  (~(del by -) our.bowl)
    .^  (map ship (pair ?(%peer %chum) ?(%alien %known)))
        %ax
        /[(scot %p our.bowl)]//[(scot %da now.bowl)]/chums/all
    ==
  ::
  ++  ames-chum
    |=  who=@p
    .^  chum-state:ames
        %ax
        /[(scot %p our.bowl)]//[(scot %da now.bowl)]/chums/[(scot %p who)]
    ==
  ::
  ++  jael-sein
    |=  who=@p
    .^  @p
        %j
        /[(scot %p our.bowl)]/sein/[(scot %da now.bowl)]/[(scot %p who)]
    ==
  ::
  ++  jael-saxo
    |=  who=@p
    .^  (list @p)
        %j
        /[(scot %p our.bowl)]/saxo/[(scot %da now.bowl)]/[(scot %p who)]
    ==
  ::
  --
::
++  init
  ^+  cor
  cor
::
++  save
  ^-  vase
  !>  ~
::
++  load
  |=  vaz=vase
  ^+  cor
  init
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

