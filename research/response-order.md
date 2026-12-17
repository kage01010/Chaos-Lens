# When successful requests break search

The search box asks for oak and then ocean. A conventional success handler renders the returned result and clears the loading state. That design silently assumes request order agrees with completion order.

Run Stale Search Results. The service adds 620 ms to the first query. In buggy run dd6300fe the two requests began at 354 and 480 ms. Their measured lifetimes were 678 and 46 ms. Both returned HTTP 200. The newer request finished around 526 ms, then the older one finished around 1032 ms. The final output was OAK.

In corrected run c2f7037f the fixture assigned each query an increasing revision. It rendered OCEAN and marked the old response ignored at 1011 ms. The same revision check guards the loading state on error. The user intent belongs to the latest query even when an earlier request is still alive.

The preset schedules one inversion. It does not cover cache hits or multiple independent text fields. A useful follow-up would reverse the error order and verify that an old rejection cannot replace a newer success.
