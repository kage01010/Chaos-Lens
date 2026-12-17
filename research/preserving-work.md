# A saved label can hide an empty editor

Interrupted Save types a known draft and switches Chromium offline immediately before a save attempt. The control eb01c5d9 reported Saved at 444 ms and preserved the draft. That establishes that the workflow and expectation can succeed without disruption.

In e66095e8 the POST started at 390 ms and failed after 16 ms. The fixture reported Saved at 406 ms. Connectivity returned at 870 ms. The final editor value was empty. Reading the fixture code explains the discrepancy. Its error branch clears the field, clears the pending flag and reports success. The timeline by itself only establishes the observed sequence.

The corrected implementation keeps the pending revision and a session draft. In 2ce894da it reported Waiting to reconnect at 428 ms. Its post-reconnection request returned HTTP 200 and the final assertion read My important document.

A status label alone cannot establish preservation. Check user-visible data separately from the acknowledgement signal. This fixture tests tab-local recovery with a synthetic service. A durable storage guarantee would require an independent server read after restart.
