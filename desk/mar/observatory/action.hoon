/-  obs=observatory
|_  act=observatory-action:obs
::
++  grab
  |%
  ++  noun  observatory-action:obs
  ++  json
    |=  jon=^json
    =,  dejs:format
    ^-  observatory-action:obs
    |^  %.  jon
        %-  of
        :~  refresh-peer+refresh-peer
            refresh-peers+refresh-peers
        ==
    ++  refresh-peer
      |=  val=json
      ^-  @p
      (slav %p (so val))
    ++  refresh-peers
      |=  val=json
      ^-  ~
      ?>  ?=(~ val)
      ~
    --
  --
++  grow
  |%
  ++  noun  act
  ++  json
    ^-  ^json
    =/  val=^json
      ?-  -.act
        %refresh-peer   [%s (scot %p p.act)]
        %refresh-peers  ~
      ==
    [%o (~(put by *(map @t ^json)) -.act val)]
  --
++  grad  %noun
--
