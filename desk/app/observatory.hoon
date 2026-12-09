/-  *observatory
/+  nym=mnemonyms
/*  english  %txt  /fil/wordlists/english/txt
|%
::
+$  state-0
  $:  ~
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
  ?+  mak  ~|(bad-poke/mak !!)
  ::
      %handle-http-request
    =+  !<  [rid=@ta req=inbound-request:eyre]  vaz
    ?+  method.request.req  !!
    ::
        %'GET'
      %-  emil
      %^  make-direct-http-cards  rid  [200 ['Content-Type' 'text/html'] ~]
      :-  ~
      %-  as-octt:mimes:html
      %-  en-xml:html  web-page
    ::
    ==
  ::
  ==
::
++  peek
  |=  poe=(pole @ta)
  ^-  (unit (unit cage))
  ?+  poe  ~
  ::
      [%x %our ~]
    =/  dat
      ^-  our-data
      :_  gw-custody:scry
          [our.bowl (de:ship:me our.bowl) &]
    :+  ~  ~
    :-  %observatory-our
    !>  dat
  ::
      [%x %comets ~]
    =/  cuz  gw-confidential:scry
    =/  tru  gw-trusted:scry
    =/  all  (~(uni in cuz) ~(key by tru))
    =.  all  (~(put in all) our.bowl)
    =/  dat
      ^-  comets
      %+  turn  ~(tap in all)
      |=  who=@p
      ^-  [comet sponsor=(unit comet)]
      :-  [who (de:ship:me who) (~(has in cuz) who)]
      =/  sax  (jael-saxo:scry who)
      ?~  sax  ~
      ?~  t.sax  ~
      :-  ~
          [i.t.sax (de:ship:me i.t.sax) (~(has in cuz) i.t.sax)]
    :+  ~  ~
    :-  %observatory-comets
    !>  dat
  ::
      [%x %peer patp=@ ~]
    =/  who  (slaw %p patp.poe)
    ?~  who  [~ ~]
    =/  per  (ames-peer:scry u.who)
    ?.  ?=(%known -.per)  [~ ~]
    :+  ~  ~
    :-  %observatory-peer
    !>  +.per
  ::
  ==
::
++  watch
  |=  poe=(pole @ta)
  ^+  cor
  cor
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
  ?+  wir  cor
  ::
      [%file-update ~]
    ?.  ?=([%clay %writ *] sin)  cor
    :: ~&  'updating observatory ui'
    %-  emil
    :~  set-js-cache
        set-css-cache
        watch-ui-files
    ==
  ::
  ==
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
  ++  ames-peer
    |=  who=@p
    .^  ship-state:ames
        %ax
        /[(scot %p our.bowl)]//[(scot %da now.bowl)]/peers/[(scot %p who)]
    ==
  ::
  ++  ames-chum
    |=  who=@p
    .^  chum-state:ames
        %ax
        /[(scot %p our.bowl)]//[(scot %da now.bowl)]/chums/[(scot %p who)]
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
++  web-page
  ^-  manx
  =/  title
    ^-  tape
    %+  fall
        (mole |.((trip (de:ship:me our.bowl))))
        (cite:title our.bowl)
  ;html(our +:(scow %p our.bowl))
    ;head
      ;meta(charset "utf-8");
      ;meta(name "viewport", content "width=device-width, initial-scale=1");
      ;title: {title}
      ;link(href "observatory.css", rel "stylesheet");
    ==
    ;body
      ;script(src "observatory.js");
    ==
  ==
::
++  bek  /[(scot %p p.byk.bowl)]/[q.byk.bowl]/[(scot %da now.bowl)]
::
++  set-css-cache
  ^-  card
  =;  css  [%pass /set-response/css %arvo %e %set-response '/observatory.css' ~ css]
  ^-  cache-entry:eyre
  :-  &
  :-  %payload
  :-  [200 ['Content-Type' 'text/css'] ~]
  :-  ~
  %-  as-octs:mimes:html
  .^  @t
      %cx
      (weld bek /fil/observatory/css)
  ==
::
++  set-js-cache
  ^-  card
  =;  js   [%pass /set-response/js %arvo %e %set-response '/observatory.js' ~ js]
  ^-  cache-entry:eyre
  :-  &
  :-  %payload
  :-  [200 ['Content-Type' 'application/javascript'] ~]
  :-  ~
  %-  as-octs:mimes:html
  .^  @t
      %cx
      (weld bek /fil/observatory/js)
  ==
::
++  watch-ui-files
  ^-  card
  [%pass /file-update %arvo %c %warp our.bowl q.byk.bowl [~ %next %z da+now.bowl /fil/observatory]]
::
++  make-direct-http-cards
  |=  [rid=@ta hed=response-header.simple-payload:http dat=(unit octs)]
  ^-  (list card)
  :~  [%give %fact ~[/http-response/[rid]] [%http-response-header !>(hed)]]
      [%give %fact ~[/http-response/[rid]] [%http-response-data !>(dat)]]
      [%give %kick ~[/http-response/[rid]] ~]
  ==
::
++  bind-eyre-url
  |=  url=path
  ^-  card
  :*  %pass  /bind-eyre-url  %arvo  %e  %connect  [~ url]  dap.bowl
  ==
::
  ::
::
++  init
  ^+  cor
  %-  emil
  :~  (bind-eyre-url /observatory)
      set-js-cache
      set-css-cache
      watch-ui-files
  ==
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

