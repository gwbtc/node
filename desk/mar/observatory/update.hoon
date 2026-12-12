/-  obs=observatory
|_  upd=observatory-update:obs
::
++  grab
  |%
  ++  noun  observatory-update:obs
  --
++  grow
  |%
  ++  noun  upd
  ++  json
    ^-  ^json
    ?-  -.upd
      %our    (object ~[['our' (our-json p.upd)]])
      %peers  (object ~[['peers' (peers-json p.upd)]])
    ==
  --
++  grad  %noun
::
++  object
  |=  fields=(list [@t json])
  ^-  json
  [%o (~(gas by *(map @t json)) fields)]
::
++  decimal
  |=  num=@ud
  ^-  json
  [%n (crip ((d-co:co 1) num))]
::
++  ship-json
  |=  who=@p
  ^-  json
  [%s (scot %p who)]
::
++  protocol-json
  |=  pro=protocol:obs
  ^-  json
  ?-  pro
      %ames  [%s 'ames']
      %mesa  [%s 'mesa']
  ==
::
++  our-json
  |=  dat=our-update:obs
  ^-  json
  %-  object
  :~  ['our' (ship-json our.dat)]
      ['sponsor' (ship-json sponsor.dat)]
      ['protocol' (protocol-json protocol.dat)]
  ==
::
++  peers-json
  |=  dat=peers-update:obs
  ^-  json
  ?-  -.dat
      %all
    %-  object
    :~  ['type' [%s 'all']]
        ['peers' [%a (turn ~(tap by p.dat) peer-item-json)]]
    ==
      %put
    %-  object
    :~  ['type' [%s 'put']]
        ['peers' [%a (turn ~(tap by p.dat) peer-item-json)]]
    ==
  ==
::
++  peer-item-json
  |=  [who=@p per=peer:obs]
  ^-  json
  (object ~[['patp' (ship-json who)] ['peer' (peer-json per)]])
::
::  Keep session keys, messages, ducts and authentication chains in nouns.
++  peer-json
  |=  per=peer:obs
  ^-  json
  ?-  -.per
      %alien-ames
    (object ~[['type' [%s 'alien-ames']]])
      %alien-mesa
    (object ~[['type' [%s 'alien-mesa']]])
      %ames
    %-  object
    :~  ['type' [%s 'ames']]
        ['state' (ames-json +.per)]
    ==
      %mesa
    %-  object
    :~  ['type' [%s 'mesa']]
        ['state' (mesa-json +.per)]
    ==
  ==
::
++  ames-json
  |=  per=peer-state:ames
  ^-  json
  %-  object
  :~  ['life' (decimal life.per)]
      ['rift' (decimal rift.per)]
      ['sponsor' (ship-json sponsor.per)]
      ['pass' [%s (scot %ux pass.per)]]
      ['public-keys' (public-keys-json public-keys.per)]
      ['qos' (qos-json qos.per)]
      ['route' ?~(route.per ~ (ames-route-json u.route.per))]
      :-  'flows'
      %-  object
      :~  ['sending' (decimal ~(wyt by snd.per))]
          ['receiving' (decimal ~(wyt by rcv.per))]
          ['remote-scries' (decimal ~(wyt by keens.per))]
          ['closing' (bones-json closing.per)]
          ['corked' (bones-json corked.per)]
          ['halted' (bones-json halt.per)]
          ['nacks' (decimal ~(wyt in nax.per))]
      ==
  ==
::
++  mesa-json
  |=  per=fren-state:ames
  ^-  json
  %-  object
  :~  ['life' (decimal life.per)]
      ['rift' (decimal rift.per)]
      ['sponsor' (ship-json sponsor.per)]
      ['pass' [%s (scot %ux pass.per)]]
      ['public-keys' (public-keys-json public-keys.per)]
      ['qos' (qos-json qos.per)]
      :-  'flows'
      %-  object
      :~  ['active' (decimal ~(wyt by flows.per))]
          ['corked' (decimal ~(wyt in corked.per))]
          ['remote-scries' (decimal ~(wyt by pit.per))]
      ==
  ==
::
++  public-keys-json
  |=  keys=[cry=@ux sgn=@ux]
  ^-  json
  %-  object
  :~  ['cry' [%s (scot %ux cry.keys)]]
      ['sgn' [%s (scot %ux sgn.keys)]]
  ==
::
++  timestamp
  |=  date=@da
  ^-  json
  ?:  (lth date ~1970.1.1)  ~
  (decimal (div (sub date ~1970.1.1) ~s1))
::
++  qos-json
  |=  qua=qos:ames
  ^-  json
  =/  tim  (timestamp last-contact.qua)
  %-  object
  :~  ['status' [%s (scot %tas -.qua)]]
      ['last-contact' ?:(?=(%unborn -.qua) ~ tim)]
      ['tracking-started' ?:(?=(%unborn -.qua) tim ~)]
  ==
::
++  bones-json
  |=  bones=(set bone:ames)
  ^-  json
  [%a (turn ~(tap in bones) decimal)]
::
++  ames-route-json
  |=  rut=[direct=? lane=lane:ames]
  ^-  json
  %-  object
  :~  ['direct' [%b direct.rut]]
      ['lane' (ames-lane-json lane.rut)]
  ==
::
++  ames-lane-json
  |=  lan=lane:ames
  ^-  json
  ?-  -.lan
    %&  (object ~[['type' [%s 'ship']] ['ship' (ship-json p.lan)]])
    %|  (object ~[['type' [%s 'address']] ['address' [%s (scot %ux p.lan)]]])
  ==
--
