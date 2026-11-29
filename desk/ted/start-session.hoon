::  start-session: open a separate web session on this ship and return its
::  cookie, for an MCP client or any other HTTP client.
::  /spider/node/json/start-session/json
::
/-  spider
/+  strandio
=,  strand=strand:spider
^-  thread:spider
|=  arg=vase
=/  m  (strand ,vase)
^-  form:m
|^
;<  =bowl:spider  bind:m  get-bowl:strandio
=/  our=@ta  (scot %p our.bowl)
=/  now=@ta  (scot %da now.bowl)
=/  code=@p  .^(@p %j /[our]/code/[now]/[our])
::  the plain-HTTP port Eyre listens on
::
=/  ports  .^([insecure=@ud secure=(unit @ud)] %e /[our]/ports/[now])
=/  local=@t
  ?:  =(80 insecure.ports)  'http://localhost'
  (cat 3 'http://localhost:' (crip (a-co:co insecure.ports)))
=/  =request:http
  :^  %'POST'  (cat 3 local '/~/login')
    ~['content-type'^'application/x-www-form-urlencoded']
  `(as-octs:mimes:html (cat 3 'password=' (rsh 3 (scot %p code))))
;<  ~  bind:m  (send-request:strandio request)
;<  rep=client-response:iris  bind:m  take-client-response:strandio
?>  ?=(%finished -.rep)
=*  head  response-header.rep
=/  set=(unit @t)
  ?:  (gte status-code.head 400)  ~
  (get-header:http 'set-cookie' headers.head)
?~  set
  (fail (crip "the ship's login answered {(a-co:co status-code.head)}, not a session"))
::
=/  cookie=tape  (scag (fall (find ";" (trip u.set)) (lent (trip u.set))) (trip u.set))
=/  sid=tape  (slag +((fall (find "=" cookie) (lent cookie))) cookie)
?.  =("urbauth-" (scag 8 cookie))
  (fail 'the ship sent an unexpected cookie')
%-  pure:m
!>  ^-  json
%-  pairs:enjs:format
:~  cookie+s+(crip cookie)
    sid+s+(crip sid)
    ship+s+(scot %p our.bowl)
    local+s+local
==
::
++  fail
  |=  why=@t
  (pure:m !>(`json`(pairs:enjs:format ~[error+s+why])))
--
