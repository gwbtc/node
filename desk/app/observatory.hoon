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
    :+  ~  ~
    :-  %observatory-update
    !>
    ^-  observatory-update
    :-  %our
    :*  our.bowl
        (jael-sein:scry our.bowl)
        protocol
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
  =/  new
    ^-  ^peers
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
      ?-  net
          %peer  [%ames =+((ames-peer:scry who) ?>(?=(%known -<) ->))]
          %chum  [%mesa =+((ames-chum:scry who) ?>(?=(%known -<) ->))]
      ==
    ==
  =/  dif
    ^-  ^peers
    %-  ~(rep by new)
    |=  [[who=@p per=peer] acc=^peers]
    =/  olp  (~(get by peers) who)
    ?~  olp  (~(put by acc) who per)
    ?.  =(per u.olp)  (~(put by acc) who per)
    acc
  =.  peers  new
  ?~  dif  cor
  %-  emit
  %-  ~(peers make-update ~)
  :-  %put
      dif
::
++  refresh-peer
  |=  who=@p
  ^+  cor
  =/  olp  (~(got by peers) who)
  =/  nep
    ^-  peer
    ?:  |(?=(%ames -.olp) ?=(%alien-ames -.olp))
      =/  amz  (ames-peer:scry who)
      ?-  -.amz
          %alien  [%alien-ames ~]
          %known  [%ames `peer-state:ames`+.amz]
      ==
    =/  cuz  (ames-chum:scry who)
    ?-  -.cuz
        %alien  [%alien-mesa ~]
        %known  [%mesa `fren-state:ames`+.cuz]
    ==
  ?:  =(olp nep)  cor
  =.  peers  (~(put by peers) who nep)
  %-  emit
  %-  ~(peers make-update ~)
  :-  %put
  %-  malt
  :~  [who nep]
  ==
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
  ++  gw-points
    .^  (map @p gw-point)
        %gx
        /[(scot %p our.bowl)]/gw-btc/[(scot %da now.bowl)]/points/noun
    ==
  ::
  ++  gw-trusted
    .^  (map @p @da)
        %gx
        /[(scot %p our.bowl)]/gw-btc/[(scot %da now.bowl)]/trusted/noun
    ==
  ::
  ++  gw-confidential
    .^  (set @p)
        %gx
        /[(scot %p our.bowl)]/gw-btc/[(scot %da now.bowl)]/confidential/noun
    ==
  ::
  ++  gw-attested
    .^  (map @p gw-satpoint)
        %gx
        /[(scot %p our.bowl)]/gw-btc/[(scot %da now.bowl)]/attested/noun
    ==
  ::
  ++  gw-sponsees
    .^  (map @p [life=@ud since=@da])
        %gx
        /[(scot %p our.bowl)]/gw-btc/[(scot %da now.bowl)]/sponsees/noun
    ==
  ::
  ++  gw-declined
    .^  (set @p)
        %gx
        /[(scot %p our.bowl)]/gw-btc/[(scot %da now.bowl)]/declined/noun
    ==
  ::
  ++  gw-custody
    .^  gw-custody-log
        %gx
        /[(scot %p our.bowl)]/gw-btc/[(scot %da now.bowl)]/custody/noun
    ==
  ::
  ++  ames-peers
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

