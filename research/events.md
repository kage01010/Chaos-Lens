# Recording order across asynchronous channels

A terminal error is often less useful than the sequence preceding it. The recorder gives each callback a sequence number and a monotonic offset. It opens a request span at submission and closes the span when Chromium reports success or failure. This preserves both start order and elapsed time.

For Slow Backend, buggy run d98eca4b sent one request at 447 ms and received HTTP 503. Processing remained visible. Corrected run 90aba1fb observed two 503 responses and a third request starting at 837 ms. The service reported a 567 ms delay. The fixture emitted Retry succeeded and Completed at 1409 ms. Their sequence numbers distinguish the two callbacks even though their rounded offsets match.

The corrected task loop explicitly retries before finalizing state. Console and network messages can be delivered on different channels. Close timestamps alone do not establish a happens-before relation. Correlate them with the implementation and the assertion target before assigning cause.
