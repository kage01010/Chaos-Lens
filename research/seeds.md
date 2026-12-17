# Deterministic input, variable elapsed time

Browser scheduling is outside the fixture's control. To make the mock service repeatable, every isolated server initializes a 32-bit linear congruential generator. For each incoming operation it chooses a jittered base delay of 30–50 ms. Additional condition delays are applied after that draw. Requests rejected by Chromium before reaching the service do not advance the stream.

The two reordered search runs dd6300fe and c2f7037f both recorded service delays of 655 ms and 31 ms in request order. The measured first-request lifetimes were 678 and 672 ms. The same seed therefore reproduced the service inputs while leaving transport and scheduler variation visible.

The correction in search uses a query revision and tolerates either completion order. Repeating an uncontrolled timing window until it happens to pass would conceal the race. Record the seed, condition schedule, input order and outcome together. Different request counts can shift every subsequent draw.
