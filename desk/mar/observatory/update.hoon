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
  [%n (decimal-cord num)]
::
++  decimal-cord
  |=(num=@ud (crip ((d-co:co 1) num)))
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
      ['domain' (domain-json domain.dat)]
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
  |=  [who=@p sam=peer-sample:obs]
  ^-  json
  %-  object
  :~  ['patp' (ship-json who)]
      ['peer' (peer-json per.sam)]
      ['activity-score' (activity-json activity-score.sam)]
  ==
::
++  activity-json
  |=  score=@ud
  ^-  json
  =/  whole  (div score 1.000.000)
  =/  fraction  (decimal-cord (add 1.000.000 (mod score 1.000.000)))
  [%n (rap 3 ~[(decimal-cord whole) '.' (cut 3 [1 6] fraction)])]
::
::  Keep session keys, message payloads and authentication chains in nouns.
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
        ['state' (ames-json domain.per p.per)]
    ==
      %mesa
    %-  object
    :~  ['type' [%s 'mesa']]
        ['state' (mesa-json domain.per p.per)]
    ==
  ==
::
++  domain-json
  |=  dom=domain:obs
  ^-  json
  ?-  -.dom
      %azimuth
    (object ~[['type' [%s 'azimuth']]])
      %groundwire
    %-  object
    :~  ['type' [%s 'groundwire']]
        ['verified' [%b verified.dom]]
        ['nym' [%s nym.dom]]
    ==
  ==
::
++  ames-json
  |=  [dom=domain:obs per=peer-state:ames]
  ^-  json
  %-  object
  :~  ['domain' (domain-json dom)]
      ['life' (decimal life.per)]
      ['rift' (decimal rift.per)]
      ['sponsor' (ship-json sponsor.per)]
      ['route' ?~(route.per ~ (ames-route-json u.route.per))]
      ['qos' (qos-json qos.per)]
      ['sending' (object (turn ~(tap by snd.per) ames-sending-json))]
      ['receiving' (object (turn ~(tap by rcv.per) ames-receiving-json))]
      ['by-bone' (by-bone-json by-bone.ossuary.per)]
      ['halted' (bones-json halt.per)]
      ['corked' (decimal ~(wyt in corked.per))]
  ==
::
++  ames-sending-json
  |=  [bon=bone:ames pum=message-pump-state:ames]
  ^-  [@t json]
  [(decimal-cord bon) (object ~[['next' (decimal next.pum)]])]
::
++  ames-receiving-json
  |=  [bon=bone:ames sin=message-sink-state:ames]
  ^-  [@t json]
  [(decimal-cord bon) (object ~[['last-acked' (decimal last-acked.sin)]])]
::
++  by-bone-json
  |=  bones=(map bone:ames duct)
  ^-  json
  %-  object
  %+  turn  ~(tap by bones)
  |=  [bon=bone:ames duc=duct]
  [(decimal-cord bon) [%a (turn duc wire-json)]]
::
++  wire-json
  |=  wir=wire
  ^-  json
  [%a (turn wir |=(segment=@ta [%s segment]))]
::
++  mesa-json
  |=  [dom=domain:obs per=fren-state:ames]
  ^-  json
  %-  object
  :~  ['domain' (domain-json dom)]
      ['life' (decimal life.per)]
      ['rift' (decimal rift.per)]
      ['sponsor' (ship-json sponsor.per)]
      ['lane' ?~(lane.per ~ (mesa-route-json u.lane.per))]
      ['qos' (qos-json qos.per)]
      ['flows' (object (turn ~(tap by flows.per) mesa-flow-json))]
      ['by-bone' (by-bone-json by-bone.ossuary.per)]
      ['corked' (decimal ~(wyt in corked.per))]
  ==
::
++  mesa-flow-json
  |=  [[bon=bone:ames dir=dire:ames] flo=flow-state:ames]
  ^-  [@t json]
  :-  (rap 3 ~[(decimal-cord bon) '/' (scot %tas dir)])
  %-  object
  :~  ['next' (decimal next.snd.flo)]
      ['last-acked' (decimal last-acked.rcv.flo)]
      ['halt' [%b halt.flo]]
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
::
++  mesa-route-json
  |=  [hop=@ lan=lane:pact:ames]
  ^-  json
  (object ~[['hop' (decimal hop)] ['lane' (mesa-lane-json lan)]])
::
++  mesa-lane-json
  |=  lan=lane:pact:ames
  ^-  json
  ?@  lan
    (object ~[['type' [%s 'ship']] ['ship' (ship-json `@p`lan)]])
  %-  object
  :~  ['type' [%s ?:(?=(%if -.lan) 'ipv4' 'ipv6')]]
      ['address' [%s (scot -.lan p.lan)]]
      ['port' (decimal q.lan)]
  ==
--
