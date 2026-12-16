|%
::
+$  protocol  ?(%mesa %ames)
::
+$  observatory-action
  $%  [%refresh-peer p=@p]
      [%refresh-peers ~]
  ==
::
+$  observatory-update
  $%  [%our p=our-update]
      [%peers p=peers-update]
  ==
::
+$  our-update
  $:  our=@p
      sponsor=@p
      =protocol
      =domain
  ==
::
+$  peers-update
  $%  [%all p=peers]
      [%put p=peers]
  ==
::
+$  peers  (map @p peer-sample)
::
+$  peer-sample
  $:  per=peer
      sampled-at=@da
      activity-score=@ud  :: millionths of a message per minute
  ==
::
+$  peer
  $%  [%alien-ames ~]
      [%alien-mesa ~]
      [%ames =domain p=peer-state:ames]
      [%mesa =domain p=fren-state:ames]
    ==
::
+$  domain
  $%  [%azimuth ~]
      [%groundwire verified=? nym=@t]
  ==
::
+$  gw-comets  (list [gw-comet sponsor=(unit gw-comet)])
::
+$  gw-comet
  $:  patp=@p
      nym=@t
      verified=_|
  ==
::
+$  fief
  $%  [%turf p=(list turf) q=@udE]
      [%if p=@ifF q=@udE]
      [%is p=@isH q=@udE]
  ==
::
+$  gw-satpoint  [txid=@ux vout=@ud off=@ud]
::
+$  gw-manager  $%([%sont gw-satpoint] [%pass =pass])
::
+$  gw-network
  $:  rift=@ud
      life=@ud
      =pass
      sponsor=[has=? who=@p]
      escape=(unit @p)
      fief=(unit fief)
  ==
::
+$  gw-point
  $:  own=[sont=gw-satpoint mang=(unit gw-manager)]
      net=gw-network
      seen=(unit @ux)
  ==
::
+$  gw-custody-log  (list gw-custody-entry)
::
+$  gw-custody-entry  [txid=@ux height=@ud opening=(unit gw-opening)]
::
+$  gw-snapshot  [life=@ud rift=@ud key=@ sponsor=(unit @p) fief=(unit fief)]
::
+$  gw-opening
  $:  internal-key=@ux
      snapshot=gw-snapshot
      spawn-opening=(unit [spawn=gw-satpoint start-height=@ud])
  ==
::
--

